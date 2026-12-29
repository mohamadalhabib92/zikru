-- Lot 1 / P0-9 — Cercles de proches : 16 ans révolus, date déclarée par la personne.
-- ADDITIVE et réversible (voir supabase/rollbacks/20261228120000_circle_age_16.sql).
-- N’applique rien toute seule sur la base hébergée.
-- Les membres déjà dans un cercle restent. Les nouvelles entrées dans un cercle (kind = circle)
-- exigent une date de naissance et 16 ans révolus. Les classes gardent leurs règles actuelles.
-- La date n’est pas lisible par les autres comptes (droit SELECT retiré sur la colonne).

alter table public.profiles add column if not exists birth_date date;
alter table public.profiles drop constraint if exists profiles_birth_date_check;
alter table public.profiles add constraint profiles_birth_date_check
  check (birth_date is null or (birth_date >= date '1900-01-01' and birth_date <= current_date));

-- Un GRANT SELECT sur la table couvre toutes les colonnes : on le retire, puis on rend les colonnes hors date.
revoke select on public.profiles from authenticated, anon;
grant select (id, display_name, lang, is_minor, created_at, updated_at) on public.profiles to authenticated;

create or replace function private.circle_age_ok(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = uid
      and p.birth_date is not null
      and p.birth_date <= (current_date - interval '16 years')
  );
$$;

create or replace function private.assert_circle_age(uid uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if uid is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if private.is_minor(uid) then
    raise exception 'Les comptes enfants restent dans leur famille' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = uid and p.birth_date is not null) then
    raise exception 'Indiquez votre date de naissance pour rejoindre un cercle' using errcode = 'ZKA16';
  end if;
  if not private.circle_age_ok(uid) then
    raise exception 'Les cercles sont réservés aux personnes de 16 ans ou plus' using errcode = 'ZKA16';
  end if;
end $$;

create or replace function public.set_birth_date(p_birth_date date) returns date
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if p_birth_date is null or p_birth_date < date '1900-01-01' or p_birth_date > current_date then
    raise exception 'Date de naissance invalide' using errcode = 'check_violation';
  end if;
  update public.profiles set birth_date = p_birth_date where id = me;
  return p_birth_date;
end $$;

create or replace function public.my_birth_date() returns date
language sql stable security definer set search_path = '' as $$
  select p.birth_date from public.profiles p where p.id = (select auth.uid());
$$;

revoke all on function private.circle_age_ok(uuid), private.assert_circle_age(uuid) from public, anon, authenticated;
revoke all on function public.set_birth_date(date), public.my_birth_date() from public, anon;
grant execute on function public.set_birth_date(date), public.my_birth_date() to authenticated;

create or replace function private.circle_members_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cap int; n int; k text;
begin
  perform 1 from public.circles where id = new.circle_id for update;
  cap := private.group_member_cap(new.circle_id);
  select count(*) into n from public.circle_members where circle_id = new.circle_id;
  if n >= cap then
    raise exception 'Ce groupe est complet (% membres maximum, créateur inclus)', cap
      using errcode = 'ZKG01',
            detail = jsonb_build_object('reason', 'group_full', 'limit_key', 'max_group_members_created', 'limit', cap, 'members', n)::text,
            hint = 'Le propriétaire du groupe peut retirer un membre, ou la limite pourra évoluer.';
  end if;
  if private.is_minor(new.user_id) and not private.minor_may_join_class(new.user_id, new.circle_id) then
    raise exception 'Les comptes enfants restent dans leur famille' using errcode = '42501';
  end if;
  select c.kind into k from public.circles c where c.id = new.circle_id;
  if k = 'circle' then perform private.assert_circle_age(new.user_id); end if;
  return new;
end $$;

create or replace function private.create_circle(p_name text, p_description text, p_rules text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); cid uuid; lim int;
begin
  if me is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  perform private.assert_circle_age(me);
  perform private.assert_may_create_group();
  lim := private.user_limit_int(me, 'max_groups_created', 20);
  if lim is not null and (select count(*) from public.circles where created_by = me and kind = 'circle') >= lim then
    raise exception 'Limite de % groupes créés atteinte', lim using errcode = 'ZKG02',
      detail = jsonb_build_object('reason', 'groups_created_limit', 'limit_key', 'max_groups_created', 'limit', lim)::text; end if;
  insert into public.circles (name, description, rules, created_by)
    values (trim(p_name), nullif(trim(p_description), ''), nullif(trim(p_rules), ''), me) returning id into cid;
  insert into public.circle_members (circle_id, user_id, display_name, role, rules_accepted_at) values (cid, me, trim(p_display_name), 'founder', now());
  insert into public.sharing_preferences (user_id, scope_type, circle_id, mode) values (me, 'circle', cid, 'participation');
  return cid;
end $$;

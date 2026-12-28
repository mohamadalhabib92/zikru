-- Annule 20261228120000_circle_age_16.sql. À jouer seulement sur une base de test.
-- Remet les fonctions telles qu’après 20261110140000_appels_url_classes.sql.
-- Ne supprime aucune ligne de membre. La colonne birth_date est retirée.

create or replace function private.circle_members_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cap int; n int;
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
  return new;
end $$;

create or replace function private.create_circle(p_name text, p_description text, p_rules text, p_display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); cid uuid; lim int;
begin
  if me is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if private.is_minor(me) then raise exception 'Les comptes enfants restent dans leur famille' using errcode = '42501'; end if;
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

drop function if exists public.my_birth_date();
drop function if exists public.set_birth_date(date);
drop function if exists private.assert_circle_age(uuid);
drop function if exists private.circle_age_ok(uuid);

alter table public.profiles drop constraint if exists profiles_birth_date_check;
alter table public.profiles drop column if exists birth_date;
grant select on public.profiles to authenticated;

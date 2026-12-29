-- Compte de démonstration App Review. NON APPLIQUÉE au Supabase hébergé.
-- Aucun e-mail ni mot de passe dans ce fichier. Mohamed crée le compte dans Auth,
-- pose le mot de passe hors dépôt, puis appelle private.seed_review_demo.
-- Réversible : private.unseed_review_demo. Les autres comptes ne sont pas modifiés.

create table if not exists private.review_demo_circles (
  email text primary key,
  circle_id uuid not null references public.circles(id) on delete cascade,
  peer_email text not null
);
alter table private.review_demo_circles enable row level security;
revoke all on private.review_demo_circles from public, anon, authenticated;

create or replace function private.seed_review_demo(p_email text, p_peer_email text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  demo_id uuid;
  peer_id uuid;
  cid uuid;
  demo_email text := lower(trim(p_email));
  peer_email text := lower(trim(p_peer_email));
begin
  if demo_email is null or demo_email = '' or peer_email is null or peer_email = '' or demo_email = peer_email then
    raise exception 'e-mails de démonstration invalides' using errcode = '22023';
  end if;
  select id into demo_id from auth.users where lower(email) = demo_email;
  select id into peer_id from auth.users where lower(email) = peer_email;
  if demo_id is null or peer_id is null then
    raise exception 'créez d’abord les deux comptes Auth (démo et pair), sans mot de passe dans le dépôt' using errcode = 'P0002';
  end if;
  insert into public.profiles (id, display_name) values (demo_id, 'Révision')
    on conflict (id) do update set display_name = excluded.display_name;
  insert into public.profiles (id, display_name) values (peer_id, 'Membre démo')
    on conflict (id) do update set display_name = excluded.display_name;
  -- Les cercles exigent 16 ans révolus (Lot 1). Les comptes de révision sont des adultes de démonstration.
  update public.profiles
    set birth_date = date '1990-01-01'
    where id in (demo_id, peer_id) and birth_date is null;

  select circle_id into cid from private.review_demo_circles where email = demo_email;
  if cid is null then
    insert into public.circles (name, description, rules, created_by, kind)
    values ('Cercle de démonstration', 'Cercle déjà rempli pour la révision.', 'Messages courts, sans lien.', demo_id, 'circle')
    returning id into cid;
    insert into private.review_demo_circles (email, circle_id, peer_email) values (demo_email, cid, peer_email);
  end if;

  insert into public.circle_members (circle_id, user_id, display_name, role, rules_accepted_at)
  values (cid, demo_id, 'Révision', 'founder', now())
  on conflict (circle_id, user_id) do update set display_name = excluded.display_name, role = 'founder';
  insert into public.circle_members (circle_id, user_id, display_name, role, rules_accepted_at)
  values (cid, peer_id, 'Membre démo', 'member', now())
  on conflict (circle_id, user_id) do update set display_name = excluded.display_name;

  if not exists (select 1 from public.shared_goals where circle_id = cid and title = 'Objectif de démonstration') then
    insert into public.shared_goals (scope_type, circle_id, title, target, created_by)
    values ('circle', cid, 'Objectif de démonstration', 33, demo_id);
  end if;
  return cid;
end $$;

create or replace function private.unseed_review_demo(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  demo_email text := lower(trim(p_email));
  cid uuid;
begin
  select circle_id into cid from private.review_demo_circles where email = demo_email;
  if cid is not null then
    delete from public.circles where id = cid;
  end if;
  delete from private.review_demo_circles where email = demo_email;
end $$;

revoke all on function private.seed_review_demo(text, text) from public, anon, authenticated;
revoke all on function private.unseed_review_demo(text) from public, anon, authenticated;

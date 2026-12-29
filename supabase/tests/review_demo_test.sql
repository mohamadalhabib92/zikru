-- Compte de démonstration : cercle rempli, puis retrait. Aucun mot de passe.
create schema if not exists tests;

insert into auth.users (id, email, raw_user_meta_data) values
  ('30000000-0000-4000-8000-000000000001', 'review-demo@example.test', '{"display_name":"Révision"}'),
  ('30000000-0000-4000-8000-000000000002', 'review-peer@example.test', '{"display_name":"Pair"}');

do $$
declare cid uuid;
begin
  cid := private.seed_review_demo('Review-Demo@example.test', 'review-peer@example.test');
  assert cid is not null, 'cercle créé';
  assert (select count(*) from public.circle_members where circle_id = cid) = 2, 'cercle déjà rempli';
  assert (select birth_date from public.profiles where id = '30000000-0000-4000-8000-000000000001') = date '1990-01-01', 'démo adulte pour le cercle';
  assert (select birth_date from public.profiles where id = '30000000-0000-4000-8000-000000000002') = date '1990-01-01', 'pair adulte pour le cercle';
  assert (select count(*) from public.shared_goals where circle_id = cid) = 1, 'objectif de démonstration';
  assert private.seed_review_demo('review-demo@example.test', 'review-peer@example.test') = cid, 'relance idempotente';
  perform private.unseed_review_demo('review-demo@example.test');
  assert (select count(*) from public.circles where id = cid) = 0, 'cercle retiré';
  assert (select count(*) from private.review_demo_circles) = 0, 'suivi retiré';
end $$;

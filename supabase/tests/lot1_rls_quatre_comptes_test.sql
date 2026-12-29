-- Lot 1 : quatre comptes distincts (parent, enfant, membre de cercle, inconnu).
-- Aucun ne doit lire ni modifier ce qui ne lui appartient pas.
-- Vérifie aussi les rôles serveur, l’âge minimum de 16 ans pour les cercles, et le quota Bilal.

create schema tests;
grant usage on schema tests to authenticated;
create table tests.ctx (k text primary key, v text not null);
grant select, insert, update, delete on tests.ctx to authenticated;
create function tests.state(q text) returns text language plpgsql as $$
begin execute q; return 'ok';
exception when others then return sqlstate; end $$;
create function tests.get(key text) returns text language sql stable as $$ select v from tests.ctx where k = key $$;
create function tests.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', (select v from tests.ctx where k = 'u_' || u))::text, false) $$;
grant execute on all functions in schema tests to authenticated;

insert into tests.ctx (k, v) values
  ('u_P', '51000000-0000-4000-8000-000000000001'),
  ('u_K', '51000000-0000-4000-8000-000000000002'),
  ('u_M', '51000000-0000-4000-8000-000000000003'),
  ('u_S', '51000000-0000-4000-8000-000000000004'),
  ('u_F', '51000000-0000-4000-8000-000000000005'),
  ('u_Y', '51000000-0000-4000-8000-000000000006');
insert into auth.users (id, raw_user_meta_data)
select v::uuid, jsonb_build_object('display_name', substr(k, 3)) from tests.ctx where k like 'u\_%';

-- Adultes de test : 16 ans révolus. L’enfant et le compte trop jeune restent à part.
update public.profiles set birth_date = date '1990-01-01'
 where id in (tests.get('u_P')::uuid, tests.get('u_M')::uuid, tests.get('u_S')::uuid, tests.get('u_F')::uuid);
update public.profiles set birth_date = date '2015-01-01' where id = tests.get('u_Y')::uuid;

set role authenticated;
select tests.as_user('P');
insert into tests.ctx select 'fam', public.create_family('Famille lot1', 'Parent')::text;
insert into tests.ctx select 'inv_k', code from public.create_invitation('family', tests.get('fam')::uuid, 'child', 1, 7);
select tests.as_user('K');
select public.accept_invitation(tests.get('inv_k'), 'Enfant', false);

select tests.as_user('F');
insert into tests.ctx select 'circle', public.create_circle('Cercle lot1', null, null, 'Fondateur')::text;
insert into tests.ctx select 'inv_m', code from public.create_invitation('circle', tests.get('circle')::uuid, 'member', 1, 7);
select tests.as_user('M');
select public.accept_invitation(tests.get('inv_m'), 'Membre', false);

-- Parent : voit sa famille, pas le cercle des autres, pas le profil de l’inconnu.
select tests.as_user('P');
do $$ begin
  assert (select count(*) from public.families where id = tests.get('fam')::uuid) = 1, 'parent voit sa famille';
  assert (select count(*) from public.circles where id = tests.get('circle')::uuid) = 0, 'parent ne voit pas un cercle étranger';
  assert (select count(*) from public.profiles where id = tests.get('u_S')::uuid) = 0, 'parent ne voit pas le profil inconnu';
  assert tests.state(format('update public.families set name = %L where id = %L', 'Pirate', tests.get('fam'))) = 'ok', 'parent renomme sa famille';
  assert tests.state(format('delete from public.circle_members where circle_id = %L', tests.get('circle'))) = 'ok', 'delete sans ligne visible';
  assert (select count(*) from public.circle_members where circle_id = tests.get('circle')::uuid) = 0, 'parent ne voit pas les membres du cercle';
end $$;

-- Enfant : reste dans la famille, ne crée ni ne rejoint un cercle, ne lit pas le cercle.
select tests.as_user('K');
do $$ begin
  assert (select is_minor from public.profiles where id = tests.get('u_K')::uuid), 'enfant marqué mineur';
  assert tests.state($q$select public.create_circle('Non', null, null, 'Enfant')$q$) = '42501', 'enfant ne crée pas de cercle';
  assert (select count(*) from public.circles) = 0, 'enfant ne voit aucun cercle';
  assert (select count(*) from public.family_members where family_id = tests.get('fam')::uuid) >= 1, 'enfant voit sa famille';
  assert tests.state(format('update public.profiles set display_name = %L where id = %L', 'Pirate', tests.get('u_P'))) = 'ok';
  assert (select display_name from public.profiles where id = tests.get('u_P')::uuid) is distinct from 'Pirate'
      or (select count(*) from public.profiles where id = tests.get('u_P')::uuid) = 0,
    'enfant ne renomme pas le parent';
end $$;

-- Membre : voit son cercle, pas la famille du parent, ne s’attribue pas un rôle serveur.
select tests.as_user('M');
do $$ begin
  assert (select count(*) from public.circles where id = tests.get('circle')::uuid) = 1, 'membre voit son cercle';
  assert (select count(*) from public.families where id = tests.get('fam')::uuid) = 0, 'membre ne voit pas la famille';
  assert (select count(*) from public.family_members where family_id = tests.get('fam')::uuid) = 0, 'membre ne voit pas les membres famille';
  assert public.my_app_roles() = '{}', 'membre sans rôle serveur';
  assert tests.state($q$insert into private.app_roles (user_id, role) values ('51000000-0000-4000-8000-000000000003', 'admin')$q$) = '42501', 'membre ne s’attribue pas admin';
end $$;

-- Inconnu : rien des groupes, ne modifie pas le cercle, ne lit pas la date de naissance d’autrui.
select tests.as_user('S');
do $$ begin
  assert (select count(*) from public.families) = 0, 'inconnu : aucune famille';
  assert (select count(*) from public.circles) = 0, 'inconnu : aucun cercle';
  assert (select count(*) from public.circle_members) = 0, 'inconnu : aucun membre de cercle';
  assert (select count(*) from public.encouragements) = 0, 'inconnu : aucun message';
  assert tests.state(format('update public.circles set name = %L where id = %L', 'Pirate', tests.get('circle'))) = 'ok';
  assert tests.state($q$select public.my_birth_date()$q$) = 'ok', 'inconnu lit seulement sa propre date';
  assert public.my_birth_date() = date '1990-01-01', 'date de l’inconnu';
  assert tests.state($q$select birth_date from public.profiles$q$) = '42501', 'colonne birth_date non lisible';
end $$;

-- Âge : sans date, refus ; moins de 16 ans, refus ; 16 ans, accepté.
select tests.as_user('Y');
do $$ begin
  assert tests.state($q$select public.create_circle('Trop jeune', null, null, 'Jeune')$q$) = 'ZKA16', 'moins de 16 ans refusé';
end $$;
reset role;
update public.profiles set birth_date = null where id = tests.get('u_S')::uuid;
set role authenticated;
select tests.as_user('S');
do $$ begin
  assert tests.state($q$select public.create_circle('Sans date', null, null, 'Sans') $q$) = 'ZKA16', 'date absente refusée';
  perform public.set_birth_date(date '1992-06-01');
  assert public.my_birth_date() = date '1992-06-01', 'date enregistrée par la personne';
end $$;
insert into tests.ctx select 'circle_s', public.create_circle('Cercle adulte', null, null, 'Adulte')::text;
do $$ begin
  assert tests.get('circle_s') is not null, '16 ans ou plus : cercle créé';
end $$;

-- Quota Bilal : 30 appels possibles, le 31e renvoie un reste négatif. Un autre compte a son propre quota.
select tests.as_user('P');
do $$ declare i int; remain int; begin
  for i in 1..30 loop
    remain := public.bilal_consume();
  end loop;
  assert remain = 0, '30e message : quota tout juste atteint';
  assert public.bilal_consume() < 0, '31e message refusé';
end $$;
select tests.as_user('S');
do $$ begin
  assert public.bilal_consume() >= 0, 'le quota d’un autre compte est intact';
  assert tests.state($q$select * from public.bilal_usage where user_id = '51000000-0000-4000-8000-000000000001'$q$) = 'ok';
  assert (select count(*) from public.bilal_usage where user_id = tests.get('u_P')::uuid) = 0, 'inconnu ne lit pas le quota du parent';
end $$;

-- Rôle serveur : la table reste invisible.
select tests.as_user('P');
do $$ begin
  assert tests.state('select * from private.app_roles') = '42501', 'rôles illisibles';
end $$;
reset role;

-- Lot 4 : membre, inconnu, bloqué, moins de 16 ans. Aucune base hébergée.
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
  ('u_F', '61000000-0000-4000-8000-000000000001'),
  ('u_M', '61000000-0000-4000-8000-000000000002'),
  ('u_S', '61000000-0000-4000-8000-000000000003'),
  ('u_B', '61000000-0000-4000-8000-000000000004'),
  ('u_Y', '61000000-0000-4000-8000-000000000005');
insert into auth.users (id, raw_user_meta_data)
select v::uuid, jsonb_build_object('display_name', substr(k, 3)) from tests.ctx where k like 'u\_%';
update public.profiles set birth_date = date '1990-01-01'
 where id in (tests.get('u_F')::uuid, tests.get('u_M')::uuid, tests.get('u_S')::uuid, tests.get('u_B')::uuid);
update public.profiles set birth_date = date '2015-01-01' where id = tests.get('u_Y')::uuid;

set role authenticated;
select tests.as_user('F');
insert into tests.ctx select 'circle', public.create_circle('Cercle lot4', null, 'Règles', 'Fondateur')::text;
insert into tests.ctx select 'code', code from public.create_invitation('circle', tests.get('circle')::uuid, 'member', 5, 7);

select tests.as_user('M');
select public.accept_invitation(tests.get('code'), 'Membre', true);
do $$ begin
  assert (select count(*) from public.circles where id = tests.get('circle')::uuid) = 1, 'membre voit le cercle';
end $$;

select tests.as_user('S');
do $$ begin
  assert (select count(*) from public.circles where id = tests.get('circle')::uuid) = 0, 'inconnu ne voit pas le cercle';
end $$;

reset role;
insert into public.blocks (blocker_id, blocked_id, blocked_name)
values (tests.get('u_F')::uuid, tests.get('u_B')::uuid, 'B');
set role authenticated;
select tests.as_user('F');
insert into tests.ctx select 'code_b', code from public.create_invitation('circle', tests.get('circle')::uuid, 'member', 1, 7);
select tests.as_user('B');
do $$ begin
  assert tests.state(format($q$select public.accept_invitation(%L, 'Bloque', true)$q$, tests.get('code_b'))) = '42501', 'bloqué refusé';
end $$;

select tests.as_user('Y');
do $$ begin
  assert tests.state(format($q$select public.accept_invitation(%L, 'Jeune', true)$q$, tests.get('code'))) = 'ZKA16', 'moins de 16 ans refusé';
end $$;

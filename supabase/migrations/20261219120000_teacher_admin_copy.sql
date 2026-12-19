-- Messages d’erreur enseignant : formulation Zikru. Aucune table, clé, ni ligne n’est réécrite.
-- NON APPLIQUÉE au Supabase hébergé. Ne pas lancer ce fichier sur la production depuis cet agent.

create or replace function public.grant_teacher(p_user uuid, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null or not private.has_role('admin') then raise exception 'Réservé à l’administration Zikru' using errcode = '42501'; end if;
  if p_user is null or p_user = me then raise exception 'On ne s’accorde pas le rôle soi-même' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Compte introuvable' using errcode = 'P0002'; end if;
  insert into private.teacher_grants (user_id, granted_by, note)
    values (p_user, me, nullif(left(trim(coalesce(p_note, '')), 500), ''))
  on conflict (user_id) do update set revoked_at = null, granted_by = me, granted_at = now(), note = excluded.note;
end $$;

create or replace function public.revoke_teacher(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null or not private.has_role('admin') then raise exception 'Réservé à l’administration Zikru' using errcode = '42501'; end if;
  update private.teacher_grants set revoked_at = now() where user_id = p_user and revoked_at is null;
end $$;

revoke all on function public.grant_teacher(uuid, text), public.revoke_teacher(uuid) from public, anon;
grant execute on function public.grant_teacher(uuid, text), public.revoke_teacher(uuid) to authenticated;

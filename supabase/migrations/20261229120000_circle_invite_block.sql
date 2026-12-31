-- Lot 4 : une invitation de cercle ne fait pas entrer une personne bloquée par l’auteur de l’invitation,
-- ni l’inverse. Réversible. NON APPLIQUÉE sur le Supabase hébergé.
-- Reprend private.accept_invitation de 20261110140000, avec ce seul refus en plus.

create or replace function private.accept_invitation(p_code text, p_display_name text, p_accept_rules boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); i public.invitations; nm text := left(trim(coalesce(p_display_name, '')), 60);
begin
  if me is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  perform private.rate_hit('invite_attempt', 30, 3600);
  if nm = '' then raise exception 'Indiquez votre prénom' using errcode = 'check_violation'; end if;
  select * into i from public.invitations where code_hash = private.code_hash(p_code) for update;
  if not found or i.revoked_at is not null or i.expires_at < now() or i.uses >= i.max_uses then
    return jsonb_build_object('error', 'invalid');
  end if;
  if exists (select 1 from public.invitation_redemptions where invitation_id = i.id and user_id = me) then
    raise exception 'Invitation déjà utilisée par ce compte' using errcode = 'check_violation';
  end if;
  if i.scope_type = 'family' then
    if exists (select 1 from public.family_members where family_id = i.family_id and user_id = me) then
      raise exception 'Vous faites déjà partie de cette famille' using errcode = 'check_violation'; end if;
    if i.role = 'child' and exists (select 1 from public.family_members where user_id = me and role in ('parent','adult')) then
      raise exception 'Ce compte est adulte dans une autre famille' using errcode = 'check_violation'; end if;
    insert into public.family_members (family_id, user_id, display_name, role, managed_by)
      values (i.family_id, me, nm, i.role, case when i.role = 'child' then i.created_by end);
    insert into public.sharing_preferences (user_id, scope_type, family_id, mode) values (me, 'family', i.family_id, 'counter')
      on conflict (user_id, family_id, circle_id) do nothing;
    if i.role = 'child' then
      insert into public.parental_controls (child_member_id, family_id, updated_by)
        select m.id, i.family_id, i.created_by from public.family_members m where m.family_id = i.family_id and m.user_id = me;
    end if;
  else
    if exists (
      select 1 from public.blocks b
      where (b.blocker_id = i.created_by and b.blocked_id = me)
         or (b.blocker_id = me and b.blocked_id = i.created_by)
    ) then
      raise exception 'Invitation indisponible' using errcode = '42501';
    end if;
    if private.is_minor(me) and not private.minor_may_join_class(me, i.circle_id) then
      raise exception 'Les comptes enfants restent dans leur famille' using errcode = '42501'; end if;
    if i.role = 'moderator' and private.is_minor(me) then
      raise exception 'Un enfant ne peut pas être modérateur' using errcode = '42501'; end if;
    if exists (select 1 from public.circles where id = i.circle_id and rules is not null) and not coalesce(p_accept_rules, false) then
      raise exception 'Le règlement du cercle doit être accepté' using errcode = 'check_violation'; end if;
    if exists (select 1 from public.circle_members where circle_id = i.circle_id and user_id = me) then
      raise exception 'Vous faites déjà partie de ce cercle' using errcode = 'check_violation'; end if;
    insert into public.circle_members (circle_id, user_id, display_name, role, rules_accepted_at)
      values (i.circle_id, me, nm, i.role, now());
    insert into public.sharing_preferences (user_id, scope_type, circle_id, mode) values (me, 'circle', i.circle_id, 'participation')
      on conflict (user_id, family_id, circle_id) do nothing;
  end if;
  insert into public.invitation_redemptions (invitation_id, user_id) values (i.id, me);
  update public.invitations set uses = uses + 1 where id = i.id;
  return jsonb_build_object('scope_type', i.scope_type, 'id', coalesce(i.family_id, i.circle_id));
end $$;

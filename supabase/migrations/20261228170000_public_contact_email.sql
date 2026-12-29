-- Contact public unique. Ne pas appliquer sur la base hébergée sans accord de Mohamed.
-- L’historique 20261030120000_moderation_retention.sql reste inchangé.

update public.app_config
set
  value = '"contact@zikru.app"',
  description = 'Contact public Zikru affiché dans l''app.'
where key = 'moderation.contact_email';

create or replace function private.moderation_contact() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'email',
    coalesce(private.config('moderation.contact_email') #>> '{}', 'contact@zikru.app')
  );
$$;

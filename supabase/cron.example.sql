-- =============================================================================
--  Planification quotidienne des rappels d'expiration (facultatif)
--  1. Remplacez <PROJECT_REF> et <CRON_SECRET> ci-dessous.
--  2. Exécutez ce bloc dans Supabase › SQL Editor.
--  (Alternative sans SQL : Integrations › Cron › Create job › « Supabase Edge Function »)
-- =============================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'carnet-rappels-documents',
  '17 7 * * *',                       -- tous les jours à 7 h 17 (UTC)
  $$
  select net.http_post(
    url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/expiry-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<CRON_SECRET>'),
    body    := '{}'::jsonb
  );
  $$
);

-- Pour arrêter : select cron.unschedule('carnet-rappels-documents');

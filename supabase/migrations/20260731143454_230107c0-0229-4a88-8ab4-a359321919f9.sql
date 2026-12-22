select cron.unschedule('daily-app-emails') where exists (select 1 from cron.job where jobname = 'daily-app-emails');

select cron.schedule(
  'daily-app-emails',
  '0 12 * * *',
  $$
  select net.http_post(
    url := 'https://project--0aea85f6-af98-4e89-9cd3-d6b54a435658.lovable.app/api/public/emails/daily',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'email_queue_service_role_key' limit 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
-- Agendador dos e-mails diários (lembrete de fim de acesso e reengajamento).
-- Mesmo horário do agendamento da Lovable: todo dia às 12h UTC (9h em Brasília).
-- Criado INATIVO: é ligado na virada do domínio, junto com o desligamento
-- dos e-mails da Lovable, para ninguém receber e-mail em dobro.
-- O segredo fica no Vault (nome email_cron_secret), igual ao EMAIL_CRON_SECRET do Worker.

select cron.unschedule('daily-app-emails')
where exists (select 1 from cron.job where jobname = 'daily-app-emails');

select cron.schedule(
  'daily-app-emails',
  '0 12 * * *',
  $$
  select net.http_post(
    url := 'https://botaodoagora.com/api/public/emails/daily',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'email_cron_secret' limit 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);

select cron.alter_job(
  (select jobid from cron.job where jobname = 'daily-app-emails'),
  active := false
);

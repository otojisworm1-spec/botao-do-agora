-- Etapa 6 / auditoria de segurança: permissões do banco.
-- Só mexe em permissões e políticas. Nenhum dado é alterado.

-- ============================================================
-- Item 1: funções internas não podem ser chamadas por visitantes
-- nem por usuários comuns (o projeto novo libera funções por padrão).
-- ============================================================
revoke execute on function public.apply_event_to_statistics() from anon, authenticated;
revoke execute on function public.delete_email(text, bigint) from anon, authenticated;
revoke execute on function public.email_queue_dispatch() from anon, authenticated;
revoke execute on function public.email_queue_wake() from anon, authenticated;
revoke execute on function public.enqueue_email(text, jsonb) from anon, authenticated;
revoke execute on function public.handle_new_user() from anon, authenticated;
revoke execute on function public.move_to_dlq(text, text, bigint, jsonb) from anon, authenticated;
revoke execute on function public.read_email_batch(text, integer, integer) from anon, authenticated;
revoke execute on function public.refresh_user_statistics() from anon, authenticated;
-- has_role continua disponível para usuários logados (as políticas dependem dela).
revoke execute on function public.has_role(uuid, public.app_role) from anon;
-- Funções de análise do painel: só usuários logados (os dados já são filtrados pelo RLS de admin).
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname like 'analytics\_%'
  loop
    execute format('revoke execute on function %s from anon', f.sig);
  end loop;
end $$;
revoke execute on function public.set_updated_at() from anon, authenticated;
revoke execute on function public.validate_interval_row() from anon, authenticated;

-- ============================================================
-- Item 4: o contador de uso do assistente só pode ser lido pelo usuário.
-- Quem grava é o servidor (service role).
-- ============================================================
drop policy if exists "own usage write" on public.assistant_usage;

-- ============================================================
-- Item 5: histórico de atividades. O usuário cria e lê os próprios registros,
-- mas não edita nem apaga (o limite diário do plano gratuito depende dele).
-- ============================================================
drop policy if exists "Events own all" on public.activity_events;
create policy "Events own read" on public.activity_events
  for select to authenticated using (auth.uid() = user_id);
create policy "Events own insert" on public.activity_events
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Media events own all" on public.media_activity_events;
create policy "Media events own read" on public.media_activity_events
  for select to authenticated using (auth.uid() = user_id);
create policy "Media events own insert" on public.media_activity_events
  for insert to authenticated with check (auth.uid() = user_id);

-- ============================================================
-- Item 6: o usuário só edita os campos pessoais do próprio perfil.
-- Campos internos (e-mail, ofertas, desafio, controle de envios) só pelo servidor.
-- ============================================================
revoke insert, update on public.profiles from authenticated, anon;
grant insert (id, first_name, last_name, full_name, username, phone, age, gender, avatar_url,
              transactional_emails_enabled, engagement_emails_enabled,
              engagement_email_consent_at, engagement_email_unsubscribed_at,
              onboarding_completed_at, updated_at)
  on public.profiles to authenticated;
grant update (id, first_name, last_name, full_name, username, phone, age, gender, avatar_url,
              transactional_emails_enabled, engagement_emails_enabled,
              engagement_email_consent_at, engagement_email_unsubscribed_at,
              onboarding_completed_at, updated_at)
  on public.profiles to authenticated;

-- ============================================================
-- Item 7: conteúdo das atividades.
-- Roteiros dos áudios: só para quem está logado.
-- Atividades de texto: as Premium só para quem tem Premium.
-- ============================================================
drop policy if exists "activity_items readable when published" on public.activity_items;
create policy "activity_items readable when published" on public.activity_items
  for select to authenticated
  using ((is_active and status = 'ready') or public.has_role(auth.uid(), 'admin'));

-- Mesma regra de src/lib/plans.ts (getUserPlan): assinatura ativa, plano premium/pro/plus,
-- e o acesso anual expira em current_period_end.
create or replace function public.current_user_is_premium()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = auth.uid()
      and s.status in ('active', 'trialing')
      and lower(coalesce(s.plan_code, '')) in ('premium', 'pro', 'plus')
      and not (coalesce(s.price_id, '') like 'premium\_annual%'
               and s.current_period_end is not null
               and s.current_period_end < now())
  );
$$;
revoke execute on function public.current_user_is_premium() from public, anon;
grant execute on function public.current_user_is_premium() to authenticated, service_role;

drop policy if exists "Activities read auth" on public.activities;
create policy "Activities read auth" on public.activities
  for select to authenticated
  using (
    (is_active and (
      plan_codes && array['free']::text[]
      or (public.current_user_is_premium() and plan_codes && array['premium', 'pro', 'plus']::text[])
    ))
    or public.has_role(auth.uid(), 'admin')
  );

-- ============================================================
-- Item 13: desafios e recompensas. O usuário só lê; o servidor grava.
-- ============================================================
drop policy if exists "own user_challenges" on public.user_challenges;
create policy "own user_challenges read" on public.user_challenges
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "own user_challenge_days" on public.user_challenge_days;
create policy "own user_challenge_days read" on public.user_challenge_days
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "own user_rewards" on public.user_rewards;
create policy "own user_rewards read" on public.user_rewards
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "own challenge_invites" on public.challenge_invites;
create policy "own challenge_invites read" on public.challenge_invites
  for select to authenticated using (auth.uid() = user_id);

-- Complemento do item 1: estas funções ainda herdavam a permissão padrão de PUBLIC.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p
           where p.pronamespace = 'public'::regnamespace
             and (p.proname like 'analytics\_%' or p.proname = 'validate_interval_row')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end $$;

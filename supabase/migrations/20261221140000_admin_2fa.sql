-- Etapa 6 / novo /admin: área de admin exige papel de admin E 2FA (sessão aal2).
-- Mesmo com a senha roubada, sem o código do app autenticador o banco não libera nada de admin.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and exists (
      select 1 from public.user_roles r
      where r.user_id = auth.uid() and r.role = 'admin'::public.app_role
    );
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- Todas as políticas que liberavam algo para admin passam a exigir is_admin().
alter policy "Activities read auth" on public.activities using (((is_active AND ((plan_codes && ARRAY['free'::text]) OR (public.current_user_is_premium() AND (plan_codes && ARRAY['premium'::text, 'pro'::text, 'plus'::text])))) OR public.is_admin()));
alter policy "Admins manage activities" on public.activities using (public.is_admin()) with check (public.is_admin());
alter policy "audit admin insert" on public.activity_audit_log with check (public.is_admin());
alter policy "audit admin read" on public.activity_audit_log using (public.is_admin());
alter policy "Admins manage cats" on public.activity_categories using (public.is_admin()) with check (public.is_admin());
alter policy "Cats readable" on public.activity_categories using (((is_public = true) OR public.is_admin()));
alter policy "flow steps manageable by admins" on public.activity_flow_steps using (public.is_admin()) with check (public.is_admin());
alter policy "flow steps readable by authenticated" on public.activity_flow_steps using ((public.is_admin() OR (EXISTS ( SELECT 1
   FROM public.activity_flows f
  WHERE ((f.id = activity_flow_steps.flow_id) AND f.is_active)))));
alter policy "flows manageable by admins" on public.activity_flows using (public.is_admin()) with check (public.is_admin());
alter policy "flows readable by authenticated" on public.activity_flows using ((is_active OR public.is_admin()));
alter policy "activity_items admin manage" on public.activity_items using (public.is_admin()) with check (public.is_admin());
alter policy "activity_items readable when published" on public.activity_items using (((is_active AND (status = 'ready'::text)) OR public.is_admin()));
alter policy "subcategories manageable by admins" on public.activity_subcategories using (public.is_admin()) with check (public.is_admin());
alter policy "subcategories readable by authenticated" on public.activity_subcategories using ((is_active OR public.is_admin()));
alter policy "app_settings admin manage" on public.app_settings using (public.is_admin()) with check (public.is_admin());
alter policy "challenge_days admin" on public.challenge_days using (public.is_admin()) with check (public.is_admin());
alter policy "challenge_days readable" on public.challenge_days using ((public.is_admin() OR (EXISTS ( SELECT 1
   FROM public.challenges c
  WHERE ((c.id = challenge_days.challenge_id) AND c.is_active)))));
alter policy "admin read challenge_invites" on public.challenge_invites using (public.is_admin());
alter policy "challenges admin" on public.challenges using (public.is_admin()) with check (public.is_admin());
alter policy "challenges readable" on public.challenges using ((is_active OR public.is_admin()));
alter policy "Dyn admin manage" on public.dynamic_ui_elements using (public.is_admin()) with check (public.is_admin());
alter policy "Dyn read" on public.dynamic_ui_elements using ((is_active OR public.is_admin()));
alter policy email_logs_admin_read on public.email_logs using (public.is_admin());
alter policy email_settings_admin_write on public.email_settings using (public.is_admin()) with check (public.is_admin());
alter policy email_settings_read_admin on public.email_settings using (public.is_admin());
alter policy "Admins manage event definitions" on public.event_definitions using (public.is_admin()) with check (public.is_admin());
alter policy "Authenticated read event definitions" on public.event_definitions using ((is_active OR public.is_admin()));
alter policy "Admins read all events" on public.event_logs using (public.is_admin());
alter policy "Admins manage intervals" on public.intervals using (public.is_admin()) with check (public.is_admin());
alter policy "Authenticated can read active intervals" on public.intervals using ((is_active OR public.is_admin()));
alter policy "languages admin manage" on public.languages using (public.is_admin()) with check (public.is_admin());
alter policy "menu system items admin manage" on public.menu_system_items using (public.is_admin()) with check (public.is_admin());
alter policy "menu system items readable" on public.menu_system_items using ((is_visible OR public.is_admin()));
alter policy "pdf admin all" on public.pdf_activities using (public.is_admin()) with check (public.is_admin());
alter policy "pdf read active" on public.pdf_activities using ((is_active OR public.is_admin()));
alter policy "Admins manage plans" on public.plans using (public.is_admin()) with check (public.is_admin());
alter policy "Admins read all profiles" on public.profiles using (public.is_admin());
alter policy "rewards admin" on public.rewards using (public.is_admin()) with check (public.is_admin());
alter policy "rewards readable" on public.rewards using ((is_active OR public.is_admin()));
alter policy "Admins read all subs" on public.subscriptions using (public.is_admin());
alter policy "admin read user_challenge_days" on public.user_challenge_days using (public.is_admin());
alter policy "admin read user_challenges" on public.user_challenges using (public.is_admin());
alter policy "admin read user_rewards" on public.user_rewards using (public.is_admin());
alter policy "Admins read all sessions" on public.user_sessions using (public.is_admin());
alter policy "Admins read all statistics" on public.user_statistics using (public.is_admin());
alter policy "activities audio admin delete" on storage.objects using (((bucket_id = 'activities'::text) AND public.is_admin()));
alter policy "activities audio admin insert" on storage.objects with check (((bucket_id = 'activities'::text) AND public.is_admin()));
alter policy "activities audio admin update" on storage.objects using (((bucket_id = 'activities'::text) AND public.is_admin()));
alter policy "activities audio readable by admins" on storage.objects using (((bucket_id = 'activities'::text) AND public.is_admin()));
alter policy "activity pdfs admin delete" on storage.objects using (((bucket_id = 'activity-pdfs'::text) AND public.is_admin()));
alter policy "activity pdfs admin insert" on storage.objects with check (((bucket_id = 'activity-pdfs'::text) AND public.is_admin()));
alter policy "activity pdfs admin select" on storage.objects using (((bucket_id = 'activity-pdfs'::text) AND public.is_admin()));
alter policy "activity pdfs admin update" on storage.objects using (((bucket_id = 'activity-pdfs'::text) AND public.is_admin()));

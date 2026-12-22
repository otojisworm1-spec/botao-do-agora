import { createFileRoute } from '@tanstack/react-router'

/**
 * Daily email job (called by a scheduler with the shared secret):
 *  - "seu acesso termina em 3 dias" for subscriptions with a real end date
 *  - re-engagement emails at 15 / 30 / 60 days of inactivity
 * Each stage is sent once per inactivity cycle; returning to the app resets it.
 */
const STAGES = [
  { stage: 15, template: 'reengagement-15', min: 15, max: 29 },
  { stage: 30, template: 'reengagement-30', min: 30, max: 59 },
  { stage: 60, template: 'reengagement-60', min: 60, max: 3650 },
] as const

export const Route = createFileRoute('/api/public/emails/daily')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.EMAIL_CRON_SECRET
        const provided =
          request.headers.get('x-cron-secret') ??
          request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
        const authorized =
          (!!secret && provided === secret) ||
          (!!serviceKey && provided === serviceKey)
        if (!authorized) {
          return new Response('Unauthorized', { status: 401 })
        }

        const { createServiceClient, sendAppEmail } = await import('@/lib/emails.server')
        const db = createServiceClient()
        const now = new Date()
        const counts = { ending: 0, reengagement: 0 }

        // 1. Access ending in 3 days — only when there is a real end date.
        const from = new Date(now.getTime() + 2 * 86400000).toISOString()
        const to = new Date(now.getTime() + 3 * 86400000).toISOString()
        const { data: ending } = await db
          .from('subscriptions')
          .select('user_id, plan_code, current_period_end, cancel_at_period_end')
          .eq('cancel_at_period_end', true)
          .not('current_period_end', 'is', null)
          .gte('current_period_end', from)
          .lte('current_period_end', to)

        for (const sub of (ending ?? []) as Array<{
          user_id: string
          plan_code: string | null
          current_period_end: string | null
        }>) {
          const res = await sendAppEmail({
            templateName: 'subscription-ending',
            userId: sub.user_id,
            supabase: db,
            idempotencyKey: `sub_ending_${sub.user_id}_${sub.current_period_end}`,
            templateData: {
              planName: sub.plan_code,
              endDate: sub.current_period_end,
            },
          })
          if (res.sent) counts.ending += 1
        }

        // 2. Re-engagement stages.
        for (const stage of STAGES) {
          const { data: users } = await db
            .from('user_statistics')
            .select('user_id, days_since_last_activity, last_activity_at')
            .gte('days_since_last_activity', stage.min)
            .lte('days_since_last_activity', stage.max)
            .limit(500)

          for (const row of (users ?? []) as Array<{
            user_id: string
            last_activity_at: string | null
          }>) {
            const { data: profile } = await db
              .from('profiles')
              .select(
                'id, email, first_name, engagement_emails_enabled, last_reengagement_email_stage',
              )
              .eq('id', row.user_id)
              .maybeSingle()

            const p = profile as {
              email: string | null
              first_name: string | null
              engagement_emails_enabled: boolean
              last_reengagement_email_stage: number | null
            } | null
            if (!p || !p.email || !p.engagement_emails_enabled) continue
            if ((p.last_reengagement_email_stage ?? 0) >= stage.stage) continue

            const res = await sendAppEmail({
              templateName: stage.template,
              userId: row.user_id,
              recipientEmail: p.email,
              supabase: db,
              // The cycle marker keeps a later inactivity cycle sendable again.
              idempotencyKey: `reeng_${stage.stage}_${row.user_id}_${row.last_activity_at ?? 'na'}`,
              templateData: {
                firstName: p.first_name,
                offerActive: false,
              },
            })
            if (!res.sent) continue
            counts.reengagement += 1

            const patch: Record<string, unknown> = {
              last_reengagement_email_stage: stage.stage,
              last_reengagement_email_sent_at: now.toISOString(),
            }
            await db.from('profiles').update(patch as never).eq('id', row.user_id)
          }
        }

        // 3. Users who came back reset the re-engagement cycle.
        const { data: active } = await db
          .from('user_statistics')
          .select('user_id')
          .lt('days_since_last_activity', 15)
          .limit(2000)
        const returned = (active ?? []).map((r: { user_id: string }) => r.user_id)
        if (returned.length) {
          await db
            .from('profiles')
            .update({ last_reengagement_email_stage: null } as never)
            .in('id', returned)
            .not('last_reengagement_email_stage', 'is', null)
        }

        return Response.json({ ok: true, ...counts })
      },
    },
  },
})

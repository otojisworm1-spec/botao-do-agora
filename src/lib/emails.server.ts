import * as React from 'react'
import { render } from '@react-email/render'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { TEMPLATES } from '@/lib/email-templates/registry'
import {
  DEFAULT_EMAIL_SETTINGS,
  type EmailSettings,
} from '@/lib/email-templates/_brand'

const FROM_DOMAIN = 'botaodoagora.com'

export function createServiceClient(): SupabaseClient {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Missing Supabase service configuration')
  return createClient(url, key, { auth: { persistSession: false } })
}

export async function loadEmailSettings(
  supabase: SupabaseClient,
): Promise<EmailSettings> {
  const { data } = await supabase.from('email_settings').select('*').maybeSingle()
  return { ...DEFAULT_EMAIL_SETTINGS, ...((data ?? {}) as Partial<EmailSettings>) }
}

function generateToken(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function resolveUnsubscribeToken(
  supabase: SupabaseClient,
  email: string,
): Promise<string | null> {
  const { data: existing } = await supabase
    .from('email_unsubscribe_tokens')
    .select('token, used_at')
    .eq('email', email)
    .maybeSingle()
  if (existing?.token && !existing.used_at) return existing.token
  if (existing) return null
  const token = generateToken()
  await supabase
    .from('email_unsubscribe_tokens')
    .upsert({ token, email }, { onConflict: 'email', ignoreDuplicates: true })
  const { data: stored } = await supabase
    .from('email_unsubscribe_tokens')
    .select('token')
    .eq('email', email)
    .maybeSingle()
  return stored?.token ?? null
}


type ResendSend = {
  from: string
  to: string
  replyTo?: string | null
  subject: string
  html: string
  text: string
  idempotencyKey: string
  unsubscribeUrl?: string | null
  tag: string
}

/** Envia um e-mail pela API do Resend. A chave fica só no servidor (RESEND_API_KEY). */
async function sendViaResend(
  msg: ResendSend,
): Promise<{ ok: true; id: string | null } | { ok: false; id: null; error: string }> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return { ok: false, id: null, error: 'RESEND_API_KEY ausente' }
  const headers: Record<string, string> = {}
  if (msg.unsubscribeUrl) {
    headers['List-Unsubscribe'] = `<${msg.unsubscribeUrl}>`
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click'
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': msg.idempotencyKey.slice(0, 256),
    },
    body: JSON.stringify({
      from: msg.from,
      to: [msg.to],
      ...(msg.replyTo && { reply_to: msg.replyTo }),
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      headers,
      tags: [{ name: 'template', value: msg.tag.replace(/[^a-zA-Z0-9_-]/g, '_') }],
    }),
  })
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    console.error('Resend error', res.status, detail.slice(0, 300))
    return { ok: false, id: null, error: `resend_${res.status}` }
  }
  const body = (await res.json().catch(() => ({}))) as { id?: string }
  return { ok: true, id: body.id ?? null }
}

export type SendResult =
  | { sent: true }
  | { sent: false; reason: 'duplicate' | 'suppressed' | 'opted_out' | 'no_recipient' | 'error' }

export interface SendAppEmailInput {
  templateName: keyof typeof TEMPLATES | string
  /** Recipient; resolved from the profile when omitted. */
  recipientEmail?: string | null
  userId?: string | null
  /** Prevents duplicates: one send per key. */
  idempotencyKey: string
  templateData?: Record<string, unknown>
  supabase?: SupabaseClient
}

/**
 * Renders and enqueues an app email from the backend (service role).
 * Essential emails ignore the engagement preference; engagement emails respect it.
 */
export async function sendAppEmail(input: SendAppEmailInput): Promise<SendResult> {
  const supabase = input.supabase ?? createServiceClient()
  const entry = TEMPLATES[input.templateName as string]
  if (!entry) {
    console.error('Unknown email template', { template: input.templateName })
    return { sent: false, reason: 'error' }
  }

  try {
    // Idempotency: never send the same logical email twice.
    const { data: existingLog } = await supabase
      .from('email_logs')
      .select('id')
      .eq('idempotency_key', input.idempotencyKey)
      .maybeSingle()
    if (existingLog) return { sent: false, reason: 'duplicate' }

    type EmailProfile = {
      email: string | null
      first_name: string | null
      transactional_emails_enabled: boolean
      engagement_emails_enabled: boolean
    }
    let profile: EmailProfile | null = null

    if (input.userId) {
      const { data } = await supabase
        .from('profiles')
        .select(
          'email, first_name, transactional_emails_enabled, engagement_emails_enabled',
        )
        .eq('id', input.userId)
        .maybeSingle()
      profile = (data as EmailProfile | null) ?? null
    }

    const recipient = (input.recipientEmail ?? profile?.email ?? '').toLowerCase()
    if (!recipient) return { sent: false, reason: 'no_recipient' }

    const isEngagement = entry.category === 'engagement'
    if (isEngagement && profile && profile.engagement_emails_enabled === false) {
      return { sent: false, reason: 'opted_out' }
    }

    const { data: suppressed } = await supabase
      .from('suppressed_emails')
      .select('id')
      .eq('email', recipient)
      .maybeSingle()
    if (suppressed) return { sent: false, reason: 'suppressed' }

    const settings = await loadEmailSettings(supabase)
    const unsubscribeToken = await resolveUnsubscribeToken(supabase, recipient)
    const unsubscribeUrl =
      isEngagement && unsubscribeToken
        ? `${settings.app_url.replace(/\/$/, '')}/unsubscribe?token=${unsubscribeToken}`
        : null

    const data = {
      firstName: profile?.first_name ?? null,
      ...(input.templateData ?? {}),
      unsubscribeUrl,
      settings,
    }

    const element = React.createElement(entry.component, data)
    const html = await render(element)
    const plainText = await render(element, { plainText: true })
    const subject =
      typeof entry.subject === 'function' ? entry.subject(data) : entry.subject

    const messageId = crypto.randomUUID()

    await supabase.from('email_logs').insert({
      email_type: input.templateName as string,
      recipient_email: recipient,
      user_id: input.userId ?? null,
      idempotency_key: input.idempotencyKey,
      status: 'pending',
      provider_message_id: messageId,
      metadata: { category: entry.category ?? 'transactional' },
    })

    // Envio direto pelo Resend (substitui a fila de e-mails da Lovable).
    const fromAddress = `${settings.sender_name} <${settings.sender_email.split('@')[0]}@${FROM_DOMAIN}>`
    const sendResult = await sendViaResend({
      from: fromAddress,
      to: recipient,
      replyTo: settings.support_email,
      subject,
      html,
      text: plainText,
      idempotencyKey: input.idempotencyKey,
      unsubscribeUrl,
      tag: input.templateName as string,
    })

    await supabase.from('email_send_log').insert({
      message_id: sendResult.id ?? messageId,
      template_name: input.templateName as string,
      recipient_email: recipient,
      status: sendResult.ok ? 'sent' : 'failed',
      ...(!sendResult.ok && { error_message: sendResult.error }),
    })

    if (!sendResult.ok) {
      await supabase
        .from('email_logs')
        .update({ status: 'failed', error_message: sendResult.error })
        .eq('idempotency_key', input.idempotencyKey)
      return { sent: false, reason: 'error' }
    }

    await supabase
      .from('email_logs')
      .update({
        status: 'sent',
        sent_at: new Date().toISOString(),
        provider_message_id: sendResult.id ?? messageId,
      })
      .eq('idempotency_key', input.idempotencyKey)

    return { sent: true }
  } catch (error) {
    console.error('sendAppEmail error', { template: input.templateName, error })
    return { sent: false, reason: 'error' }
  }
}

import type { ComponentType } from 'react'
import { WelcomeEmail } from './welcome'
import { SubscriptionActiveEmail } from './subscription-active'
import { SubscriptionRenewedEmail } from './subscription-renewed'
import { SubscriptionCanceledEmail } from './subscription-canceled'
import { SubscriptionEndingEmail } from './subscription-ending'
import { SubscriptionExpiredEmail } from './subscription-expired'
import { PaymentFailedEmail } from './payment-failed'
import { Reengagement15Email } from './reengagement-15'
import { Reengagement30Email } from './reengagement-30'
import { Reengagement60Email } from './reengagement-60'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
  /** 'engagement' respects the user's follow-up email preference. */
  category?: 'transactional' | 'engagement'
}

const preview = { firstName: 'Ana' }

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  welcome: {
    component: WelcomeEmail,
    subject: 'Boas-vindas ao Botão do Agora',
    displayName: 'Boas-vindas',
    previewData: preview,
    category: 'transactional',
  },
  'subscription-active': {
    component: SubscriptionActiveEmail,
    subject: 'Sua assinatura está ativa — Botão do Agora',
    displayName: 'Assinatura confirmada',
    previewData: { ...preview, planName: 'premium', renewalDate: '2026-03-10' },
    category: 'transactional',
  },
  'subscription-renewed': {
    component: SubscriptionRenewedEmail,
    subject: 'Assinatura renovada — Botão do Agora',
    displayName: 'Renovação confirmada',
    previewData: { ...preview, planName: 'premium', renewalDate: '2026-04-10' },
    category: 'transactional',
  },
  'payment-failed': {
    component: PaymentFailedEmail,
    subject: 'Não conseguimos processar seu pagamento',
    displayName: 'Falha no pagamento',
    previewData: { ...preview, planName: 'plus' },
    category: 'transactional',
  },
  'subscription-canceled': {
    component: SubscriptionCanceledEmail,
    subject: 'Cancelamento registrado — Botão do Agora',
    displayName: 'Cancelamento',
    previewData: { ...preview, planName: 'plus', endDate: '2026-03-01' },
    category: 'transactional',
  },
  'subscription-ending': {
    component: SubscriptionEndingEmail,
    subject: 'Seu acesso termina em 3 dias',
    displayName: 'Fim de acesso em 3 dias',
    previewData: { ...preview, planName: 'plus', endDate: '2026-03-01' },
    category: 'transactional',
  },
  'subscription-expired': {
    component: SubscriptionExpiredEmail,
    subject: 'Seu acesso terminou — Botão do Agora',
    displayName: 'Assinatura expirada',
    previewData: { ...preview, planName: 'plus' },
    category: 'transactional',
  },
  'reengagement-15': {
    component: Reengagement15Email,
    subject: 'Que tal dois minutos para respirar?',
    displayName: 'Reengajamento — 15 dias',
    previewData: preview,
    category: 'engagement',
  },
  'reengagement-30': {
    component: Reengagement30Email,
    subject: 'Uma condição especial para você retomar',
    displayName: 'Reengajamento — 30 dias',
    previewData: { ...preview, offerActive: true },
    category: 'engagement',
  },
  'reengagement-60': {
    component: Reengagement60Email,
    subject: 'Seu espaço continua aqui',
    displayName: 'Reengajamento — 60 dias',
    previewData: preview,
    category: 'engagement',
  },
}

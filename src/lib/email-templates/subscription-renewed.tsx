import * as React from 'react'
import { Text } from '@react-email/components'
import {
  DEFAULT_EMAIL_SETTINGS,
  EmailLayout,
  type EmailSettings,
  formatDate,
  formatPlan,
  greetName,
  text,
} from './_brand'

export interface RenewedProps {
  firstName?: string | null
  planName?: string | null
  renewalDate?: string | null
  settings?: EmailSettings
}

export const SubscriptionRenewedEmail = ({
  firstName,
  planName,
  renewalDate,
  settings = DEFAULT_EMAIL_SETTINGS,
}: RenewedProps) => {
  const date = formatDate(renewalDate)
  return (
    <EmailLayout
      settings={settings}
      preview="Sua assinatura foi renovada"
      title="Renovação confirmada"
      cta={{ label: 'Abrir o app', url: settings.app_url }}
    >
      <Text style={text}>{greetName(firstName)}</Text>
      <Text style={text}>
        Sua assinatura do plano {formatPlan(planName)} foi renovada com
        sucesso. Seu acesso continua ativo, sem interrupções.
      </Text>
      <Text style={text}>
        {date
          ? `A próxima renovação está prevista para ${date}.`
          : 'Você pode consultar os detalhes da sua assinatura no seu perfil, dentro do app.'}
      </Text>
    </EmailLayout>
  )
}

export default SubscriptionRenewedEmail

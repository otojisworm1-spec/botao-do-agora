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

export interface SubscriptionProps {
  firstName?: string | null
  planName?: string | null
  renewalDate?: string | null
  settings?: EmailSettings
}

export const SubscriptionActiveEmail = ({
  firstName,
  planName,
  renewalDate,
  settings = DEFAULT_EMAIL_SETTINGS,
}: SubscriptionProps) => {
  const plan = formatPlan(planName)
  const date = formatDate(renewalDate)
  return (
    <EmailLayout
      settings={settings}
      preview="Sua assinatura está ativa"
      title="Assinatura confirmada"
      cta={{ label: 'Ir para o app', url: settings.app_url }}
    >
      <Text style={text}>{greetName(firstName)}</Text>
      <Text style={text}>
        Seu pagamento foi confirmado e o plano {plan} já está ativo na sua
        conta. Todos os recursos incluídos estão liberados agora mesmo.
      </Text>
      <Text style={text}>
        {date
          ? `A próxima cobrança está prevista para ${date}.`
          : 'Você pode acompanhar os detalhes da sua assinatura no seu perfil, dentro do app.'}
      </Text>
    </EmailLayout>
  )
}

export default SubscriptionActiveEmail

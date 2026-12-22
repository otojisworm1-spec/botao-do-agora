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

export interface CanceledProps {
  firstName?: string | null
  planName?: string | null
  endDate?: string | null
  settings?: EmailSettings
}

export const SubscriptionCanceledEmail = ({
  firstName,
  planName,
  endDate,
  settings = DEFAULT_EMAIL_SETTINGS,
}: CanceledProps) => {
  const date = formatDate(endDate)
  return (
    <EmailLayout
      settings={settings}
      preview="Sua assinatura foi cancelada"
      title="Cancelamento registrado"
      cta={{ label: 'Reativar assinatura', url: `${settings.app_url}/perfil` }}
    >
      <Text style={text}>{greetName(firstName)}</Text>
      <Text style={text}>
        Confirmamos o cancelamento da sua assinatura do plano{' '}
        {formatPlan(planName)}.
      </Text>
      <Text style={text}>
        {date
          ? `Você continua com acesso completo até ${date}. Depois dessa data, sua conta passa para o plano gratuito.`
          : 'Sua conta passa para o plano gratuito ao fim do período já pago — e os exercícios essenciais continuam disponíveis.'}
      </Text>
      <Text style={text}>
        Se mudar de ideia, é só reativar quando quiser. Estaremos aqui.
      </Text>
    </EmailLayout>
  )
}

export default SubscriptionCanceledEmail

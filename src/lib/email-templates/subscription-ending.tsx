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

export interface EndingProps {
  firstName?: string | null
  planName?: string | null
  endDate?: string | null
  settings?: EmailSettings
}

export const SubscriptionEndingEmail = ({
  firstName,
  planName,
  endDate,
  settings = DEFAULT_EMAIL_SETTINGS,
}: EndingProps) => {
  const date = formatDate(endDate)
  return (
    <EmailLayout
      settings={settings}
      preview="Seu acesso termina em breve"
      title="Seu acesso termina em 3 dias"
      cta={{ label: 'Manter meu acesso', url: `${settings.app_url}/perfil` }}
    >
      <Text style={text}>{greetName(firstName)}</Text>
      <Text style={text}>
        {date
          ? `Seu acesso ao plano ${formatPlan(planName)} termina em ${date}.`
          : `Seu acesso ao plano ${formatPlan(planName)} termina em três dias.`}
      </Text>
      <Text style={text}>
        Se quiser continuar com os exercícios guiados completos, é só reativar
        antes disso — leva menos de um minuto.
      </Text>
    </EmailLayout>
  )
}

export default SubscriptionEndingEmail

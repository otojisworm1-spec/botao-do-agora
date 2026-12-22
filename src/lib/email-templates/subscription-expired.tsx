import * as React from 'react'
import { Text } from '@react-email/components'
import {
  DEFAULT_EMAIL_SETTINGS,
  EmailLayout,
  type EmailSettings,
  formatPlan,
  greetName,
  text,
} from './_brand'

export interface ExpiredProps {
  firstName?: string | null
  planName?: string | null
  settings?: EmailSettings
}

export const SubscriptionExpiredEmail = ({
  firstName,
  planName,
  settings = DEFAULT_EMAIL_SETTINGS,
}: ExpiredProps) => (
  <EmailLayout
    settings={settings}
    preview="Seu acesso ao plano terminou"
    title="Seu acesso terminou"
    cta={{ label: 'Reativar assinatura', url: `${settings.app_url}/perfil` }}
  >
    <Text style={text}>{greetName(firstName)}</Text>
    <Text style={text}>
      O período do plano {formatPlan(planName)} chegou ao fim e sua conta passou
      para o plano gratuito. Os exercícios essenciais continuam com você.
    </Text>
    <Text style={text}>
      Quando quiser retomar tudo o que estava usando, a reativação é imediata.
    </Text>
  </EmailLayout>
)

export default SubscriptionExpiredEmail

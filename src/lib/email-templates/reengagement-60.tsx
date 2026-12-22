import * as React from 'react'
import { Text } from '@react-email/components'
import {
  DEFAULT_EMAIL_SETTINGS,
  EmailLayout,
  type EmailSettings,
  greetName,
  text,
} from './_brand'

export interface ReengagementProps {
  firstName?: string | null
  unsubscribeUrl?: string | null
  settings?: EmailSettings
}

export const Reengagement60Email = ({
  firstName,
  unsubscribeUrl,
  settings = DEFAULT_EMAIL_SETTINGS,
}: ReengagementProps) => (
  <EmailLayout
    settings={settings}
    preview="Seu espaço continua aqui, quando você quiser"
    title="A porta continua aberta"
    cta={{ label: 'Voltar quando quiser', url: `${settings.app_url}/inicio` }}
    unsubscribeUrl={unsubscribeUrl ?? null}
  >
    <Text style={text}>{greetName(firstName)}</Text>
    <Text style={text}>
      Já faz um tempo que não nos vemos, e tudo bem. Este é o nosso último
      lembrete: seu histórico, seu diário e seus exercícios seguem guardados na
      sua conta.
    </Text>
    <Text style={text}>
      Se um dia a ansiedade apertar de novo, você sabe onde nos encontrar.
    </Text>
  </EmailLayout>
)

export default Reengagement60Email

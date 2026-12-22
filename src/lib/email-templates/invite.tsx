import * as React from 'react'
import { Text } from '@react-email/components'
import {
  DEFAULT_EMAIL_SETTINGS,
  EmailLayout,
  type EmailSettings,
  text,
} from './_brand'

interface InviteEmailProps {
  siteName?: string
  siteUrl?: string
  confirmationUrl: string
  settings?: EmailSettings
}

export const InviteEmail = ({
  confirmationUrl,
  settings = DEFAULT_EMAIL_SETTINGS,
}: InviteEmailProps) => (
  <EmailLayout
    settings={settings}
    preview="Você recebeu um convite para o Botão do Agora"
    title="Você foi convidado"
    cta={{ label: 'Aceitar convite', url: confirmationUrl }}
  >
    <Text style={text}>
      Você recebeu um convite para usar o {settings.sender_name}, um apoio
      simples para momentos de ansiedade. Toque no botão abaixo para criar a
      sua conta.
    </Text>
    <Text style={text}>
      Se você não esperava este convite, pode ignorar esta mensagem.
    </Text>
  </EmailLayout>
)

export default InviteEmail

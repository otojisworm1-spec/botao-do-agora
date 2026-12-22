import * as React from 'react'
import { Text } from '@react-email/components'
import {
  DEFAULT_EMAIL_SETTINGS,
  EmailLayout,
  type EmailSettings,
  text,
} from './_brand'

interface MagicLinkEmailProps {
  siteName?: string
  confirmationUrl: string
  settings?: EmailSettings
}

export const MagicLinkEmail = ({
  confirmationUrl,
  settings = DEFAULT_EMAIL_SETTINGS,
}: MagicLinkEmailProps) => (
  <EmailLayout
    settings={settings}
    preview="Seu link de acesso ao Botão do Agora"
    title="Seu link de acesso"
    cta={{ label: 'Entrar agora', url: confirmationUrl }}
  >
    <Text style={text}>
      Toque no botão abaixo para entrar no {settings.sender_name}. Por
      segurança, este link expira em pouco tempo.
    </Text>
    <Text style={text}>
      Se você não pediu este acesso, é só ignorar esta mensagem.
    </Text>
  </EmailLayout>
)

export default MagicLinkEmail

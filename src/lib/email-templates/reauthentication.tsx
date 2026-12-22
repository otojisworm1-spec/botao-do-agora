import * as React from 'react'
import { Text } from '@react-email/components'
import {
  DEFAULT_EMAIL_SETTINGS,
  EmailLayout,
  type EmailSettings,
  text,
} from './_brand'

interface ReauthenticationEmailProps {
  token: string
  settings?: EmailSettings
}

export const ReauthenticationEmail = ({
  token,
  settings = DEFAULT_EMAIL_SETTINGS,
}: ReauthenticationEmailProps) => (
  <EmailLayout
    settings={settings}
    preview="Seu código de verificação"
    title="Confirme que é você"
  >
    <Text style={text}>Use o código abaixo para confirmar sua identidade:</Text>
    <Text style={code}>{token}</Text>
    <Text style={text}>
      O código expira em poucos minutos. Se você não fez esta solicitação, pode
      ignorar esta mensagem.
    </Text>
  </EmailLayout>
)

export default ReauthenticationEmail

const code = {
  fontFamily: 'Courier, monospace',
  fontSize: '28px',
  letterSpacing: '0.2em',
  fontWeight: 700 as const,
  color: '#0F2B33',
  margin: '0 0 18px',
}

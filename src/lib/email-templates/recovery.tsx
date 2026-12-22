import * as React from 'react'
import { Text } from '@react-email/components'
import {
  DEFAULT_EMAIL_SETTINGS,
  EmailLayout,
  type EmailSettings,
  text,
} from './_brand'

interface RecoveryEmailProps {
  siteName?: string
  confirmationUrl: string
  settings?: EmailSettings
}

export const RecoveryEmail = ({
  confirmationUrl,
  settings = DEFAULT_EMAIL_SETTINGS,
}: RecoveryEmailProps) => (
  <EmailLayout
    settings={settings}
    preview="Link para redefinir a sua senha"
    title="Redefinir sua senha"
    cta={{ label: 'Criar nova senha', url: confirmationUrl }}
  >
    <Text style={text}>
      Recebemos um pedido para redefinir a senha da sua conta no{' '}
      {settings.sender_name}. Toque no botão abaixo para escolher uma nova
      senha.
    </Text>
    <Text style={text}>
      Se não foi você, pode ignorar este e-mail com tranquilidade — sua senha
      continua a mesma.
    </Text>
  </EmailLayout>
)

export default RecoveryEmail

import * as React from 'react'
import { Link, Text } from '@react-email/components'
import {
  DEFAULT_EMAIL_SETTINGS,
  EmailLayout,
  type EmailSettings,
  link,
  text,
} from './_brand'

interface SignupEmailProps {
  siteName?: string
  siteUrl?: string
  recipient?: string
  confirmationUrl: string
  settings?: EmailSettings
}

export const SignupEmail = ({
  recipient,
  confirmationUrl,
  settings = DEFAULT_EMAIL_SETTINGS,
}: SignupEmailProps) => (
  <EmailLayout
    settings={settings}
    preview="Confirme seu e-mail para começar a usar o Botão do Agora"
    title="Confirme seu e-mail"
    cta={{ label: 'Confirmar meu e-mail', url: confirmationUrl }}
  >
    <Text style={text}>
      Que bom ter você aqui. Falta só um passo para liberar o seu acesso ao{' '}
      {settings.sender_name}.
    </Text>
    <Text style={text}>
      {recipient ? (
        <>
          Confirme o endereço{' '}
          <Link href={`mailto:${recipient}`} style={link}>
            {recipient}
          </Link>{' '}
          tocando no botão abaixo.
        </>
      ) : (
        <>Confirme o seu endereço de e-mail tocando no botão abaixo.</>
      )}
    </Text>
    <Text style={text}>
      Se você não criou uma conta, é só ignorar esta mensagem.
    </Text>
  </EmailLayout>
)

export default SignupEmail

import * as React from 'react'
import { Link, Text } from '@react-email/components'
import {
  DEFAULT_EMAIL_SETTINGS,
  EmailLayout,
  type EmailSettings,
  link,
  text,
} from './_brand'

interface EmailChangeEmailProps {
  siteName?: string
  oldEmail?: string
  email?: string
  newEmail?: string
  confirmationUrl: string
  settings?: EmailSettings
}

export const EmailChangeEmail = ({
  oldEmail,
  newEmail,
  confirmationUrl,
  settings = DEFAULT_EMAIL_SETTINGS,
}: EmailChangeEmailProps) => (
  <EmailLayout
    settings={settings}
    preview="Confirme a alteração do seu e-mail"
    title="Confirme seu novo e-mail"
    cta={{ label: 'Confirmar alteração', url: confirmationUrl }}
  >
    <Text style={text}>
      {oldEmail && newEmail ? (
        <>
          Recebemos um pedido para alterar o e-mail da sua conta de{' '}
          <Link href={`mailto:${oldEmail}`} style={link}>
            {oldEmail}
          </Link>{' '}
          para{' '}
          <Link href={`mailto:${newEmail}`} style={link}>
            {newEmail}
          </Link>
          .
        </>
      ) : (
        <>
          Recebemos um pedido para alterar o e-mail da sua conta no{' '}
          {settings.sender_name}.
        </>
      )}
    </Text>
    <Text style={text}>Toque no botão abaixo para confirmar a alteração.</Text>
    <Text style={text}>
      Se não foi você, proteja sua conta trocando a senha e fale com o nosso
      suporte.
    </Text>
  </EmailLayout>
)

export default EmailChangeEmail

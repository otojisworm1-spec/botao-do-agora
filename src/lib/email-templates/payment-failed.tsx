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

export interface PaymentFailedProps {
  firstName?: string | null
  planName?: string | null
  settings?: EmailSettings
}

export const PaymentFailedEmail = ({
  firstName,
  planName,
  settings = DEFAULT_EMAIL_SETTINGS,
}: PaymentFailedProps) => (
  <EmailLayout
    settings={settings}
    preview="Não conseguimos processar seu pagamento"
    title="Houve um problema com o pagamento"
    cta={{ label: 'Atualizar pagamento', url: `${settings.app_url}/perfil` }}
  >
    <Text style={text}>{greetName(firstName)}</Text>
    <Text style={text}>
      A cobrança do plano {formatPlan(planName)} não foi aprovada pela sua
      operadora. Isso costuma acontecer por limite, cartão vencido ou dados
      desatualizados.
    </Text>
    <Text style={text}>
      Atualize sua forma de pagamento para manter o acesso sem interrupções. Se
      precisar de ajuda, é só responder este e-mail.
    </Text>
  </EmailLayout>
)

export default PaymentFailedEmail

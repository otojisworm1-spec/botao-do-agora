import * as React from 'react'
import { Text } from '@react-email/components'
import {
  DEFAULT_EMAIL_SETTINGS,
  EmailLayout,
  type EmailSettings,
  greetName,
  text,
} from './_brand'

export interface Reengagement30Props {
  firstName?: string | null
  unsubscribeUrl?: string | null
  offerActive?: boolean
  settings?: EmailSettings
}

export const Reengagement30Email = ({
  firstName,
  unsubscribeUrl,
  offerActive: _offerActive = false,
  settings = DEFAULT_EMAIL_SETTINGS,
}: Reengagement30Props) => (
  <EmailLayout
    settings={settings}
    preview="Seu espaço continua aqui"
    title="Sentimos sua falta por aqui"
    cta={{
      label: 'Abrir o app',
      url: settings.app_url,
    }}
    unsubscribeUrl={unsubscribeUrl ?? null}
  >
    <Text style={text}>{greetName(firstName)}</Text>
    <Text style={text}>
      Faz cerca de um mês desde a sua última prática. Recomeçar não precisa ser
      difícil: um exercício curto já é o suficiente para hoje.
    </Text>
    <Text style={text}>
      Seu espaço continua aqui, exatamente como você deixou.
    </Text>
  </EmailLayout>
)

export default Reengagement30Email

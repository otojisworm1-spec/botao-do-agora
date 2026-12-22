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

export const Reengagement15Email = ({
  firstName,
  unsubscribeUrl,
  settings = DEFAULT_EMAIL_SETTINGS,
}: ReengagementProps) => (
  <EmailLayout
    settings={settings}
    preview="Dois minutos para voltar ao presente"
    title="Que tal uma pausa agora?"
    cta={{ label: 'Fazer um exercício', url: settings.app_url }}
    unsubscribeUrl={unsubscribeUrl ?? null}
  >
    <Text style={text}>{greetName(firstName)}</Text>
    <Text style={text}>
      Faz alguns dias que você não abre o Botão do Agora. Sem cobrança — a
      gente só queria lembrar que dois minutos de respiração já ajudam a baixar
      a intensidade de um dia difícil.
    </Text>
    <Text style={text}>Quando quiser, é só tocar no botão.</Text>
  </EmailLayout>
)

export default Reengagement15Email

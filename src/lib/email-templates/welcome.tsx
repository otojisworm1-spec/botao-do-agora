import * as React from 'react'
import { Text } from '@react-email/components'
import {
  DEFAULT_EMAIL_SETTINGS,
  EmailLayout,
  type EmailSettings,
  greetName,
  text,
} from './_brand'

export interface WelcomeProps {
  firstName?: string | null
  settings?: EmailSettings
}

export const WelcomeEmail = ({
  firstName,
  settings = DEFAULT_EMAIL_SETTINGS,
}: WelcomeProps) => (
  <EmailLayout
    settings={settings}
    preview="Sua conta está pronta. Respire, você já pode começar."
    title="Boas-vindas ao Botão do Agora"
    cta={{ label: 'Abrir o app', url: settings.app_url }}
  >
    <Text style={text}>{greetName(firstName)}</Text>
    <Text style={text}>
      Sua conta está confirmada. A partir de agora, sempre que a ansiedade
      apertar, você tem um lugar simples para voltar ao presente: toque no botão
      e receba um exercício guiado, no seu tempo.
    </Text>
    <Text style={text}>
      Comece com uma prática curta de respiração — bastam dois minutos para
      sentir a diferença.
    </Text>
  </EmailLayout>
)

export default WelcomeEmail

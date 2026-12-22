import * as React from 'react'
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components'

export interface EmailSettings {
  sender_name: string
  sender_email: string
  support_email: string
  app_url: string
  privacy_url: string
  support_url: string
  brand_color: string
  company_line: string
  logo_url: string | null
}

export const DEFAULT_EMAIL_SETTINGS: EmailSettings = {
  sender_name: 'Botão do Agora',
  sender_email: 'app@botaodoagora.com',
  support_email: 'app@botaodoagora.com',
  app_url: 'https://botaodoagora.com',
  privacy_url: 'https://botaodoagora.com/privacidade',
  support_url: 'https://botaodoagora.com/suporte',
  brand_color: '#22B8CF',
  company_line:
    'Produto licenciado por R Raulino Ltda. — CNPJ 63.409.695/0001-80.',
  logo_url: null,
}

/** Nome de tratamento que nunca exibe variável crua. */
export function greetName(firstName?: string | null): string {
  const name = (firstName ?? '').trim()
  return name ? `Olá, ${name}!` : 'Olá!'
}

/** Data em pt-BR; devolve null quando não há data confiável. */
export function formatDate(value?: string | null): string | null {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  })
}

export function formatPlan(plan?: string | null): string {
  const p = (plan ?? '').toLowerCase()
  if (p === 'plus') return 'Plus'
  if (p === 'premium') return 'Premium'
  if (p === 'free') return 'Gratuito'
  return 'sua assinatura'
}

export const main = {
  backgroundColor: '#ffffff',
  fontFamily:
    "'Nunito', 'Segoe UI', -apple-system, BlinkMacSystemFont, Arial, sans-serif",
}
export const container = {
  padding: '32px 28px',
  maxWidth: '560px',
  margin: '0 auto',
}
export const h1 = {
  fontSize: '22px',
  fontWeight: 700 as const,
  color: '#0F2B33',
  margin: '0 0 18px',
  lineHeight: '1.3',
}
export const text = {
  fontSize: '15px',
  color: '#3F5760',
  lineHeight: '1.65',
  margin: '0 0 16px',
}
export const small = {
  fontSize: '12px',
  color: '#8A9AA1',
  lineHeight: '1.6',
  margin: '0 0 8px',
}
export const link = { color: '#127C8C', textDecoration: 'underline' }

export function buttonStyle(brandColor: string) {
  return {
    backgroundColor: brandColor,
    color: '#ffffff',
    fontSize: '15px',
    fontWeight: 700 as const,
    borderRadius: '999px',
    padding: '14px 28px',
    textDecoration: 'none',
    display: 'inline-block',
  }
}

const card = {
  border: '1px solid #E3EEF1',
  borderRadius: '16px',
  padding: '28px 26px',
  backgroundColor: '#FBFEFF',
}

const hr = { borderColor: '#E3EEF1', margin: '28px 0 18px' }

export interface LayoutProps {
  settings: EmailSettings
  preview: string
  title: string
  children: React.ReactNode
  cta?: { label: string; url: string }
  /** Adiciona o link de descadastro dos e-mails de acompanhamento. */
  unsubscribeUrl?: string | null
  /** Aviso de que o app não substitui acompanhamento profissional. */
  careNotice?: boolean
}

export const EmailLayout = ({
  settings,
  preview,
  title,
  children,
  cta,
  unsubscribeUrl,
  careNotice = true,
}: LayoutProps) => (
  <Html lang="pt-BR" dir="ltr">
    <Head />
    <Preview>{preview}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={card}>
          <Text
            style={{
              fontSize: '13px',
              fontWeight: 700 as const,
              color: settings.brand_color,
              letterSpacing: '0.08em',
              textTransform: 'uppercase' as const,
              margin: '0 0 14px',
            }}
          >
            {settings.sender_name}
          </Text>
          <Heading style={h1}>{title}</Heading>
          {children}
          {cta ? (
            <Section style={{ margin: '22px 0 4px' }}>
              <Button style={buttonStyle(settings.brand_color)} href={cta.url}>
                {cta.label}
              </Button>
            </Section>
          ) : null}
        </Section>

        <Hr style={hr} />

        {careNotice ? (
          <Text style={small}>
            O Botão do Agora é uma ferramenta de apoio ao bem-estar e não
            substitui acompanhamento profissional de saúde. Em caso de
            emergência, procure ajuda imediata ou ligue para o CVV (188).
          </Text>
        ) : null}
        <Text style={small}>
          Dúvidas? Fale com a gente em{' '}
          <Link href={`mailto:${settings.support_email}`} style={link}>
            {settings.support_email}
          </Link>
          .
        </Text>
        <Text style={small}>
          <Link href={settings.privacy_url} style={link}>
            Política de Privacidade
          </Link>
          {'  ·  '}
          <Link href={settings.support_url} style={link}>
            Suporte
          </Link>
          {unsubscribeUrl ? (
            <>
              {'  ·  '}
              <Link href={unsubscribeUrl} style={link}>
                Não desejo receber e-mails de acompanhamento
              </Link>
            </>
          ) : null}
        </Text>
        <Text style={small}>{settings.company_line}</Text>
      </Container>
    </Body>
  </Html>
)

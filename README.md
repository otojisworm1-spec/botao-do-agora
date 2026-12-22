# Botão do Agora

App web de apoio em momentos de ansiedade: um botão leva a pessoa a uma atividade curta, guiada por áudio, para voltar ao momento presente. Inclui diário, desafios de 7 dias, assistente, intervenções por categoria e um painel administrativo para gerenciar o conteúdo.

**No ar em [botaodoagora.com](https://botaodoagora.com).**

> Projeto criado inicialmente na Lovable e migrado para uma estrutura independente: código no GitHub, banco no Supabase e hospedagem na Cloudflare Workers.

## Stack

- **Front e servidor:** React 19, TanStack Start (SSR + server functions), Tailwind CSS 4, shadcn/ui
- **Banco, login e arquivos:** Supabase (Postgres com RLS, Auth, Storage)
- **Pagamentos:** Stripe (assinaturas)
- **IA e voz:** OpenAI e ElevenLabs
- **Hospedagem:** Cloudflare Workers (build via Nitro, preset `cloudflare-module`)

## Rodar localmente

Requisitos: Node.js 22+ e npm.

```bash
npm install
cp .env.example .env   # preencha com os valores do seu projeto
npm run dev            # http://localhost:8080
```

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção (gera `.output/`) |
| `npm run typecheck` | Checagem de tipos |
| `npm run lint` | Lint |
| `npm run deploy` | Build e publicação na Cloudflare com o Wrangler |

## Variáveis de ambiente

A lista completa está em [`.env.example`](.env.example).

- Variáveis `VITE_*` são públicas e vão para o navegador (URL do Supabase, chave publicável).
- As demais são segredos do servidor. Em produção ficam como *secrets* do Worker na Cloudflare e nunca são versionadas.

## Publicação (Cloudflare Workers Builds)

O repositório está ligado ao Workers Builds: cada push no `main` gera um deploy.

| Campo | Valor |
|---|---|
| Nome do Worker | `botao-do-agora` (precisa ser igual ao `name` do `vite.config.ts`) |
| Comando de build | `npm run build` |
| Comando de deploy | `npx wrangler deploy` |
| Diretório raiz | `/` |

- As variáveis `VITE_*` entram em **Settings → Build → Variables and secrets**, porque são lidas durante o build.
- As do servidor entram em **Settings → Variables and Secrets** do Worker, como *Secret* (ou *Text* para valores não sensíveis, como `PAYMENTS_ENVIRONMENT`). O `keep_vars` da configuração impede que o deploy apague o que foi cadastrado no painel.
- A versão do Node do build fica em `.node-version`.

## Estrutura

```
src/
  routes/            rotas (TanStack Router, baseado em arquivos)
    _authenticated/  área logada
      _admin/        painel administrativo (somente admins)
    api/public/      webhooks e rotinas agendadas
  lib/               regras de negócio e server functions
  components/        componentes de interface
  integrations/      clientes do Supabase
supabase/migrations/ histórico do banco
```

## Segurança

- RLS ativo nas tabelas do Supabase; o acesso a dados é validado no servidor e no banco.
- Chaves secretas só existem no servidor, e as chaves de serviços externos são restritas ao mínimo que o app usa (Stripe, OpenAI e ElevenLabs).
- Webhook da Stripe com verificação de assinatura; o ambiente (teste ou real) é decidido só pelo servidor, e eventos do modo errado são ignorados.
- Escritas sensíveis (desafios, uso da assistente, eventos de atividade) passam por funções do servidor, não direto do navegador.
- Headers de segurança em todas as respostas: CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` e `Permissions-Policy`.
- Painel admin com lista de admins e 2FA obrigatório, validado também no banco.
- Login sem senha por link no e-mail e recuperação de senha com respostas neutras (não revelam se o e-mail tem conta).

## Migração da Lovable (dezembro de 2026)

O app saiu da Lovable sem perda de dados e sem tempo fora do ar:

1. **Código:** removidas as dependências da Lovable (build, login, e-mails, gateway de pagamentos e de IA). O app passou a chamar direto Stripe, Resend, OpenAI e ElevenLabs.
2. **Banco:** dump do Lovable Cloud restaurado num Supabase próprio (48 tabelas, 36 usuários com senhas e 2FA), com conferência de contagem por tabela e uma sincronização final no dia da virada.
3. **Arquivos:** 427 áudios (164 MB) copiados para o Storage, conferidos por nome e tamanho.
4. **Auditoria de segurança:** 14 achados (3 altos) corrigidos antes da publicação, entre eles permissões de funções do banco, escritas diretas do navegador e o ambiente de pagamento escolhido pelo cliente.
5. **E-mails:** envio pelo Resend com domínio próprio verificado, modelos de login em português e agendador diário via `pg_cron`.
6. **Publicação:** teste completo num endereço provisório da Cloudflare antes da troca de DNS; o domínio antigo do app (`app.`) e o `www` redirecionam para o endereço principal.

## Painel admin (`/admin`)

- Acesso só para contas com o papel `admin` na tabela `user_roles`. Quem não é admin vê "página não encontrada".
- O login no painel exige 2FA com app autenticador (TOTP). O primeiro acesso abre `/admin/2fa/ativar`, com o QR code; nos seguintes, `/admin/2fa` pede o código.
- No banco, `public.is_admin()` exige papel de admin **e** sessão com 2FA (`aal2`). Todas as políticas de admin usam essa função.

**Perdeu o celular do autenticador?** No SQL Editor do Supabase, remova o fator da sua conta e cadastre de novo no próximo acesso:

```sql
delete from auth.mfa_factors
where user_id = (select id from auth.users where email = 'SEU-EMAIL');
```

**Adicionar outro admin:**

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'EMAIL-DA-PESSOA';
```

import { createFileRoute, Link } from "@tanstack/react-router";
import { SitePage } from "@/components/site/SitePage";
import { COMPANY } from "@/lib/company";

export const Route = createFileRoute("/privacidade")({
  component: PrivacyPage,
  head: () => ({
    meta: [
      { title: "Política de privacidade | Botão do Agora" },
      {
        name: "description",
        content: "Como o Botão do Agora trata os seus dados pessoais, de acordo com a LGPD.",
      },
    ],
  }),
});

function PrivacyPage() {
  const mail = `mailto:${COMPANY.supportEmail}`;
  return (
    <SitePage
      title="Política de privacidade"
      intro={
        <p>
          Versão de {COMPANY.legalVersionDate}. Esta política explica quais dados pessoais o{" "}
          {COMPANY.productName} trata, para quê e quais são os seus direitos, de acordo com a Lei
          Geral de Proteção de Dados (Lei nº 13.709/2018, a LGPD). Os termos de uso estão em{" "}
          <Link to="/termos">outra página</Link>.
        </p>
      }
    >
      <h2>1. Quem cuida dos seus dados</h2>
      <p>
        O controlador dos dados é a <strong>{COMPANY.legalName}</strong>, CNPJ {COMPANY.cnpj},
        responsável pelo {COMPANY.productName}. Para qualquer assunto sobre os seus dados, incluindo
        falar com o encarregado (DPO), escreva para <a href={mail}>{COMPANY.supportEmail}</a>.
      </p>

      <h2>2. Quais dados tratamos</h2>
      <ul>
        <li>
          <strong>Dados da conta:</strong> nome e e-mail (obrigatórios) e, se você quiser informar,
          sobrenome, idade, gênero e número de WhatsApp. A senha é guardada de forma cifrada; nós
          não temos acesso a ela.
        </li>
        <li>
          <strong>Uso do app:</strong> atividades que você faz, avaliações que dá a elas, desafios,
          conquistas, horários de uso, tempo de sessão, tipo de aparelho, fuso horário e país
          aproximado.
        </li>
        <li>
          <strong>Diário:</strong> os textos que você escreve no diário do app.
        </li>
        <li>
          <strong>Assistente de voz (Premium):</strong> o áudio que você grava é transformado em
          texto para a assistente responder. Guardamos um resumo das conversas para ela lembrar do
          contexto nas próximas vezes.
        </li>
        <li>
          <strong>Pagamentos:</strong> plano, situação da assinatura e datas. Os dados do cartão são
          informados direto na Stripe e não passam pelos nossos servidores.
        </li>
        <li>
          <strong>E-mails:</strong> registro dos e-mails enviados a você e das suas preferências de
          recebimento.
        </li>
      </ul>
      <p>
        Parte dessas informações, como o diário, as conversas com a assistente e o uso das
        atividades para lidar com a ansiedade, pode revelar algo sobre a sua saúde. A LGPD chama
        isso de <strong>dado pessoal sensível</strong>, e nós o tratamos com cuidado redobrado: ele
        só é usado para o funcionamento do app para você e nunca para publicidade.
      </p>

      <h2>3. Para que usamos e com qual base legal</h2>
      <ul>
        <li>
          <strong>Criar e manter a sua conta e entregar o app</strong>, inclusive o login por senha
          ou por link: execução do contrato (art. 7º, V).
        </li>
        <li>
          <strong>Diário, assistente de voz e personalização das atividades</strong>, que envolvem
          dados sensíveis: o seu consentimento, dado ao usar esses recursos (art. 11, I). Você pode
          retirar o consentimento a qualquer momento, deixando de usá-los e pedindo a exclusão dos
          dados.
        </li>
        <li>
          <strong>Cobrar o Premium e guardar registros fiscais</strong>: execução do contrato e
          cumprimento de obrigação legal (art. 7º, II e V).
        </li>
        <li>
          <strong>E-mails de lembrete e de incentivo</strong>: o seu consentimento, que pode ser
          retirado pelo link no final de cada e-mail (art. 7º, I).
        </li>
        <li>
          <strong>Estatísticas de uso para melhorar o app e manter a segurança</strong>: legítimo
          interesse (art. 7º, IX), sempre de forma agregada e sem vender ou ceder os seus dados.
        </li>
        <li>
          <strong>Guardar registros de acesso</strong>: obrigação legal prevista no Marco Civil da
          Internet (Lei nº 12.965/2014).
        </li>
      </ul>

      <h2>4. Com quem compartilhamos</h2>
      <p>
        Não vendemos dados pessoais. Compartilhamos apenas o necessário com empresas que prestam
        serviços para o app e que tratam os dados conforme as nossas instruções:
      </p>
      <ul>
        <li>
          <strong>Supabase</strong> — banco de dados e login. Os dados ficam em servidores em São
          Paulo.
        </li>
        <li>
          <strong>Cloudflare</strong> — hospedagem do site e proteção contra ataques.
        </li>
        <li>
          <strong>Stripe</strong> — processamento dos pagamentos.
        </li>
        <li>
          <strong>Resend</strong> — envio dos e-mails.
        </li>
        <li>
          <strong>OpenAI</strong> — transcrição do áudio e respostas da assistente de voz, só quando
          você usa esse recurso.
        </li>
      </ul>
      <p>
        Alguns desses serviços podem processar dados fora do Brasil, como nos Estados Unidos. Nesses
        casos, a transferência segue o art. 33 da LGPD, com contratos que exigem proteção adequada
        dos dados. Também podemos compartilhar dados quando uma lei ou uma ordem judicial exigir.
      </p>

      <h2>5. Por quanto tempo guardamos</h2>
      <p>
        Guardamos os dados enquanto a sua conta existir. Quando você pede a exclusão, apagamos ou
        anonimizamos os dados em até 30 dias, exceto o que a lei manda guardar por mais tempo, como
        registros de acesso (6 meses) e dados de pagamento para fins fiscais (até 5 anos).
      </p>

      <h2>6. Os seus direitos</h2>
      <p>Pelo art. 18 da LGPD, você pode, a qualquer momento:</p>
      <ul>
        <li>confirmar se tratamos os seus dados e ter acesso a eles;</li>
        <li>
          corrigir dados incompletos ou errados (boa parte dá para fazer no seu perfil no app);
        </li>
        <li>pedir a anonimização, o bloqueio ou a exclusão de dados desnecessários;</li>
        <li>pedir uma cópia dos seus dados para levar a outro serviço;</li>
        <li>saber com quem compartilhamos os seus dados;</li>
        <li>retirar o consentimento e pedir a exclusão dos dados tratados com base nele;</li>
        <li>
          reclamar à Autoridade Nacional de Proteção de Dados (ANPD), se achar que os seus direitos
          não foram respeitados.
        </li>
      </ul>
      <p>
        Para exercer qualquer direito, escreva para <a href={mail}>{COMPANY.supportEmail}</a> a
        partir do e-mail da conta. Respondemos em até 15 dias.
      </p>

      <h2>7. Segurança</h2>
      <p>
        Usamos conexão cifrada (HTTPS), senhas guardadas com criptografia, regras no banco que
        impedem uma pessoa de ver os dados de outra, acesso administrativo restrito com verificação
        em duas etapas e chaves secretas guardadas só no servidor. Nenhum sistema é 100% imune, mas
        se acontecer um incidente que possa trazer risco para você, avisaremos você e a ANPD.
      </p>

      <h2>8. Cookies e armazenamento no aparelho</h2>
      <p>
        O app guarda no seu navegador apenas o necessário para manter você conectado e lembrar
        preferências. Não usamos cookies de publicidade nem rastreadores de terceiros para anúncios.
      </p>

      <h2>9. Idade mínima</h2>
      <p>
        O {COMPANY.productName} é destinado a pessoas com 18 anos ou mais. Se soubermos que uma
        conta pertence a alguém mais novo, ela será excluída.
      </p>

      <h2>10. Mudanças nesta política</h2>
      <p>
        Podemos atualizar esta política. A data da versão fica no topo da página e, se a mudança for
        importante, avisaremos por e-mail ou no app.
      </p>
    </SitePage>
  );
}

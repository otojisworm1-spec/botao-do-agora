import { createFileRoute, Link } from "@tanstack/react-router";
import { SitePage } from "@/components/site/SitePage";
import { COMPANY } from "@/lib/company";

export const Route = createFileRoute("/termos")({
  component: TermsPage,
  head: () => ({
    meta: [
      { title: "Termos de uso | Botão do Agora" },
      {
        name: "description",
        content: "Regras de uso do Botão do Agora, planos, pagamentos e cancelamento.",
      },
    ],
  }),
});

function TermsPage() {
  const mail = `mailto:${COMPANY.supportEmail}`;
  return (
    <SitePage
      title="Termos de uso"
      intro={
        <p>
          Versão de {COMPANY.legalVersionDate}. Estes termos valem entre você e a{" "}
          <strong>{COMPANY.legalName}</strong>, CNPJ {COMPANY.cnpj}, responsável pelo{" "}
          {COMPANY.productName}. Ao criar uma conta ou usar o app, você concorda com eles e com a{" "}
          <Link to="/privacidade">política de privacidade</Link>.
        </p>
      }
    >
      <h2>1. O que é o {COMPANY.productName}</h2>
      <p>
        Um app com atividades curtas e guiadas, como exercícios de respiração e de atenção ao corpo,
        para ajudar em momentos de ansiedade e de estresse no dia a dia.
      </p>
      <p>
        <strong>
          O {COMPANY.productName} não é um serviço de saúde e não substitui consulta, diagnóstico ou
          tratamento com médico, psicólogo ou outro profissional.
        </strong>{" "}
        Se você está em crise ou pensa em se machucar, ligue para o CVV, no 188, ou para o SAMU, no
        192.
      </p>

      <h2>2. Quem pode usar</h2>
      <p>
        Pessoas com 18 anos ou mais, capazes de aceitar estes termos. Você é responsável por manter
        corretos os dados da sua conta e por guardar a sua senha e o acesso ao seu e-mail.
      </p>

      <h2>3. Planos</h2>
      <ul>
        <li>
          <strong>Gratuito:</strong> uso do botão principal uma vez por dia e atividades de pausa,
          sem prazo para acabar e sem cartão.
        </li>
        <li>
          <strong>Premium mensal:</strong> cobrado todo mês no cartão de crédito, renovado
          automaticamente até você cancelar.
        </li>
        <li>
          <strong>Premium anual:</strong> pagamento único que libera o Premium por 12 meses, no
          cartão, débito, boleto ou Pix. Não renova sozinho.
        </li>
      </ul>
      <p>
        Os preços em vigor aparecem no site e no app antes da compra. Pagamentos são processados
        pela Stripe. Pagamentos por boleto podem levar até 3 dias úteis para serem confirmados.
      </p>

      <h2>4. Cancelamento e arrependimento</h2>
      <p>
        Você pode cancelar o Premium mensal quando quiser, no seu perfil no app. O cancelamento vale
        na hora e não há multa. Pelo art. 49 do Código de Defesa do Consumidor, você pode desistir
        da compra em até 7 dias e receber de volta o valor pago: basta escrever para{" "}
        <a href={mail}>{COMPANY.supportEmail}</a>.
      </p>

      <h2>5. Uso adequado</h2>
      <p>Ao usar o app, você concorda em não:</p>
      <ul>
        <li>compartilhar a sua conta ou vender o acesso a ela;</li>
        <li>copiar, redistribuir ou revender os áudios, textos e demais conteúdos do app;</li>
        <li>tentar acessar dados de outras pessoas ou partes restritas do sistema;</li>
        <li>usar robôs ou qualquer meio que sobrecarregue ou prejudique o serviço.</li>
      </ul>
      <p>
        Se estas regras não forem respeitadas, podemos suspender ou encerrar a conta, avisando você
        pelo e-mail cadastrado.
      </p>

      <h2>6. Assistente de voz</h2>
      <p>
        A assistente de voz do Premium usa inteligência artificial para sugerir atividades e
        conversar. Ela pode errar, não é uma pessoa e não faz atendimento de saúde. Use as respostas
        como apoio e não como orientação profissional.
      </p>

      <h2>7. Conteúdo e marca</h2>
      <p>
        Os textos, áudios, imagens, o nome e a marca {COMPANY.productName} pertencem à{" "}
        {COMPANY.legalName} ou são usados com licença. Você recebe uma licença pessoal, não
        exclusiva e intransferível para usar o app enquanto tiver uma conta. O que você escreve no
        diário continua sendo seu.
      </p>

      <h2>8. Disponibilidade</h2>
      <p>
        Trabalhamos para o app estar sempre no ar, mas podem acontecer pausas para manutenção ou
        falhas de serviços que usamos. Podemos mudar, incluir ou retirar recursos; se uma mudança
        afetar o que você pagou, avisaremos antes.
      </p>

      <h2>9. Responsabilidade</h2>
      <p>
        Respondemos pelo serviço nos termos do Código de Defesa do Consumidor. Não respondemos por
        decisões tomadas apenas com base no app em lugar de ajuda profissional, nem por falhas na
        sua conexão ou no seu aparelho.
      </p>

      <h2>10. Encerrar a conta</h2>
      <p>
        Você pode pedir a exclusão da conta a qualquer momento, escrevendo para{" "}
        <a href={mail}>{COMPANY.supportEmail}</a>. O que acontece com os seus dados está na{" "}
        <Link to="/privacidade">política de privacidade</Link>.
      </p>

      <h2>11. Mudanças nestes termos</h2>
      <p>
        Podemos atualizar estes termos. A data da versão fica no topo da página e, se a mudança for
        importante, avisaremos por e-mail ou no app antes de ela valer.
      </p>

      <h2>12. Lei e foro</h2>
      <p>
        Estes termos seguem as leis do Brasil. Eventuais conflitos podem ser resolvidos no foro do
        seu domicílio, como garante o Código de Defesa do Consumidor. Antes disso, fale com a gente:
        a maioria das questões se resolve por e-mail.
      </p>
    </SitePage>
  );
}

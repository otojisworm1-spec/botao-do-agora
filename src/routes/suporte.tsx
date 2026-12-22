import { createFileRoute, Link } from "@tanstack/react-router";
import { SitePage } from "@/components/site/SitePage";
import { COMPANY } from "@/lib/company";

export const Route = createFileRoute("/suporte")({
  component: SupportPage,
  head: () => ({
    meta: [
      { title: "Suporte | Botão do Agora" },
      {
        name: "description",
        content:
          "Como falar com a equipe do Botão do Agora e respostas para as dúvidas mais comuns.",
      },
    ],
  }),
});

function SupportPage() {
  const mail = `mailto:${COMPANY.supportEmail}`;
  return (
    <SitePage
      title="Suporte"
      intro={
        <p>
          Precisa de ajuda com o app? Escreva para <a href={mail}>{COMPANY.supportEmail}</a>.
          Respondemos em dias úteis. Se puder, use o mesmo e-mail da sua conta e conte o que
          aconteceu.
        </p>
      }
    >
      <section aria-labelledby="emergencia" className="mt-8 rounded-2xl bg-[#F1F8F4] p-5">
        <h2 id="emergencia" className="!mt-0">
          Se você está em crise agora
        </h2>
        <p>
          O suporte por e-mail não é um canal de emergência. Se você está em sofrimento intenso ou
          pensa em se machucar, ligue para o <strong>CVV, no 188</strong> (gratuito, 24 horas) ou
          converse pelo site cvv.org.br. Em risco imediato, ligue para o{" "}
          <strong>SAMU, no 192</strong>.
        </p>
      </section>

      <h2>Dúvidas comuns</h2>

      <h3>Esqueci minha senha</h3>
      <p>
        Na tela de <Link to="/login">entrar</Link>, toque em “Esqueci a senha”. Você pode receber um
        link para entrar direto, sem senha, ou um link para criar uma senha nova.
      </p>

      <h3>Posso entrar sem senha?</h3>
      <p>
        Sim. Na tela de entrar, escolha receber um link de acesso por e-mail. É só abrir o e-mail e
        tocar em “Entrar agora”. O link vale por 1 hora e funciona uma vez.
      </p>

      <h3>O e-mail não chegou</h3>
      <p>
        Confira a caixa de spam e a aba de promoções. Os e-mails saem de {COMPANY.supportEmail}. Se
        ainda assim não chegar, espere um minuto e peça de novo.
      </p>

      <h3>O que o plano gratuito inclui?</h3>
      <p>
        No plano gratuito você usa o Botão do Agora uma vez por dia e tem acesso às atividades de
        pausa. O plano não tem prazo para acabar e não pedimos cartão.
      </p>

      <h3>Como cancelo o Premium?</h3>
      <p>
        No app, abra o seu perfil, vá até o plano e escolha voltar para o plano gratuito. O
        cancelamento vale na hora. Se tiver qualquer problema, escreva para o suporte.
      </p>

      <h3>Arrependimento e reembolso</h3>
      <p>
        Pelo Código de Defesa do Consumidor, você pode desistir de uma compra feita pela internet em
        até 7 dias. Para pedir o reembolso nesse prazo, escreva para{" "}
        <a href={mail}>{COMPANY.supportEmail}</a> com o e-mail da sua conta.
      </p>

      <h3>Quero excluir minha conta e meus dados</h3>
      <p>
        Escreva para <a href={mail}>{COMPANY.supportEmail}</a> a partir do e-mail da conta pedindo a
        exclusão. Veja na <Link to="/privacidade">política de privacidade</Link> o que acontece com
        os seus dados e quais são os seus direitos.
      </p>

      <h3>Parei de querer receber e-mails</h3>
      <p>
        Todo e-mail de lembrete tem um link no final para cancelar o recebimento. Os e-mails de
        segurança da conta, como o de nova senha, continuam chegando quando você pedir.
      </p>
    </SitePage>
  );
}

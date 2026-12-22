import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PLAN_BENEFITS } from "@/lib/plans";
import { MONTHLY, brl, getAnnualOffer } from "@/lib/offers";
import { SiteFooter } from "@/components/site/SitePage";

export const Route = createFileRoute("/")({
  component: LandingPage,
  head: () => ({
    meta: [
      { title: "Botão do Agora — um toque para voltar ao presente" },
      {
        name: "description",
        content:
          "Atividades curtas e guiadas por voz para acalmar a mente e o corpo quando a ansiedade aperta. Crie uma conta gratuita e experimente no seu tempo.",
      },
      { property: "og:title", content: "Botão do Agora" },
      { property: "og:description", content: "Um toque para voltar ao presente." },
      { property: "og:type", content: "website" },
    ],
  }),
});

const STEPS = [
  {
    title: "Toque no botão",
    text: "Quando sentir a ansiedade subir, abra o app e toque no botão verde.",
  },
  {
    title: "Siga a voz",
    text: "Uma atividade curta de respiração ou de atenção ao corpo, guiada passo a passo.",
  },
  {
    title: "Volte ao seu dia",
    text: "Em poucos minutos, com a mente um pouco mais quieta.",
  },
];

/** Botões de entrada: mesmo tamanho, para a escolha ser sua. */
function EntryButtons({ loggedIn }: { loggedIn: boolean }) {
  if (loggedIn) {
    return (
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link to="/inicio" className="landing-btn landing-btn-solid">
          Abrir o app
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Link to="/signup" className="landing-btn landing-btn-solid">
        Criar conta gratuita
      </Link>
      <Link to="/login" className="landing-btn landing-btn-outline">
        Já tenho conta
      </Link>
    </div>
  );
}

function LandingPage() {
  const [loggedIn, setLoggedIn] = useState(false);
  const annual = getAnnualOffer();

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setLoggedIn(!!data.session);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="landing min-h-screen bg-white text-[#1E3338]">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <Link to="/" className="flex items-center gap-2 font-bold text-[#0B5E3A]">
          <img src="/favicon.png" alt="" width={32} height={32} className="h-8 w-8" />
          Botão do Agora
        </Link>
        {!loggedIn && (
          <Link
            to="/login"
            className="rounded-full px-4 py-2 text-base font-semibold text-[#0B5E3A] underline-offset-4 hover:underline"
          >
            Entrar
          </Link>
        )}
      </header>

      <main>
        <section className="mx-auto grid max-w-5xl items-center gap-12 px-6 pb-20 pt-8 md:grid-cols-[1.1fr_1fr] md:pt-16">
          <div className="max-w-xl">
            <h1 className="text-[2.25rem] font-bold leading-[1.15] tracking-[-0.01em] md:text-[3.25rem]">
              Quando a ansiedade apertar, um toque para voltar ao agora.
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-[#46595E]">
              O Botão do Agora traz atividades curtas, guiadas por voz, para acalmar a mente e o
              corpo em poucos minutos. Experimente de graça e veja se faz sentido para você.
            </p>
            <div className="mt-9">
              <EntryButtons loggedIn={loggedIn} />
            </div>
            {!loggedIn && (
              <p className="mt-4 text-base text-[#46595E]">
                Não pedimos cartão. O plano gratuito não tem prazo para acabar.
              </p>
            )}
          </div>

          <figure className="flex flex-col items-center gap-6">
            <div className="landing-breathe">
              <Link
                to={loggedIn ? "/inicio" : "/signup"}
                aria-label={loggedIn ? "Abrir o app" : "Criar conta gratuita"}
                className="landing-circle home-cta flex h-56 w-56 items-center justify-center rounded-full px-8 text-center text-2xl font-semibold leading-snug text-white md:h-72 md:w-72 md:text-[1.7rem]"
              >
                Retornar
                <br />
                para o presente
              </Link>
            </div>
            <figcaption className="max-w-[18rem] text-center text-base text-[#46595E]">
              É assim que o app começa: um botão para tocar quando você precisar.
            </figcaption>
          </figure>
        </section>

        <section aria-labelledby="como-funciona" className="mx-auto max-w-5xl px-6 pb-20">
          <h2 id="como-funciona" className="text-2xl font-bold md:text-3xl">
            Como funciona
          </h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E6F4EC] font-bold text-[#0B5E3A]"
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-lg font-bold">{step.title}</h3>
                  <p className="mt-1 text-base leading-relaxed text-[#46595E]">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="planos" className="bg-[#F1F8F4]">
          <div className="mx-auto max-w-5xl px-6 py-16">
            <h2 id="planos" className="text-2xl font-bold md:text-3xl">
              O que é gratuito
            </h2>
            <p className="mt-3 max-w-2xl text-lg leading-relaxed text-[#46595E]">
              Você pode usar o Botão do Agora sem pagar nada. Se um dia quiser mais, o Premium está
              lá. Se não quiser, tudo bem também.
            </p>
            <div className="mt-10 grid gap-10 md:grid-cols-2">
              <div>
                <h3 className="text-xl font-bold">Gratuito</h3>
                <p className="text-base text-[#46595E]">R$ 0, sem prazo</p>
                <ul className="mt-4 space-y-3">
                  {PLAN_BENEFITS.free.map((b) => (
                    <li key={b} className="flex gap-3 text-base">
                      <span
                        aria-hidden="true"
                        className="mt-[0.55rem] h-2 w-2 shrink-0 rounded-full bg-[#0E7548]"
                      />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xl font-bold">Premium, se quiser</h3>
                <p className="text-base text-[#46595E]">
                  {brl(MONTHLY.totalCents)} por mês ou {brl(annual.totalCents)} por um ano
                </p>
                <ul className="mt-4 space-y-3">
                  {PLAN_BENEFITS.premium.map((b) => (
                    <li key={b} className="flex gap-3 text-base">
                      <span
                        aria-hidden="true"
                        className="mt-[0.55rem] h-2 w-2 shrink-0 rounded-full border-2 border-[#0E7548]"
                      />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-6 py-20">
          <h2 className="max-w-xl text-2xl font-bold md:text-3xl">Experimente sem compromisso</h2>
          <p className="mt-3 max-w-xl text-lg leading-relaxed text-[#46595E]">
            Regule a ansiedade e volte para o presente, é só clicar no botão abaixo e criar a sua
            conta quando estiver pronto, é gratuito.
          </p>
          <div className="mt-8">
            <EntryButtons loggedIn={loggedIn} />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

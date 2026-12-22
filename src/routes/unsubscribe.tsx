import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type State = "loading" | "valid" | "already" | "invalid" | "done" | "error";

export const Route = createFileRoute("/unsubscribe")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Cancelar e-mails de acompanhamento — Botão do Agora" },
      {
        name: "description",
        content:
          "Confirme o cancelamento dos e-mails de acompanhamento do Botão do Agora. E-mails essenciais da sua conta continuam sendo enviados.",
      },
      { property: "og:title", content: "Cancelar e-mails de acompanhamento" },
      {
        property: "og:description",
        content: "Gerencie os e-mails de acompanhamento do Botão do Agora.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: UnsubscribePage,
});

function UnsubscribePage() {
  const [state, setState] = useState<State>("loading");
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("token");
    setToken(t);
    if (!t) {
      setState("invalid");
      return;
    }
    fetch(`/email/unsubscribe?token=${encodeURIComponent(t)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.valid) setState("valid");
        else if (d?.reason === "already_unsubscribed") setState("already");
        else setState("invalid");
      })
      .catch(() => setState("error"));
  }, []);

  const confirm = async () => {
    if (!token) return;
    setState("loading");
    try {
      const res = await fetch("/email/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const d = await res.json();
      if (d?.success) setState("done");
      else if (d?.reason === "already_unsubscribed") setState("already");
      else setState("error");
    } catch {
      setState("error");
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4">
      <section className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center shadow-sm">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">
          Botão do Agora
        </p>
        <h1 className="mt-3 text-2xl font-bold text-foreground">
          E-mails de acompanhamento
        </h1>

        {state === "loading" && (
          <p className="mt-4 text-muted-foreground">Carregando…</p>
        )}

        {state === "valid" && (
          <>
            <p className="mt-4 text-muted-foreground">
              Ao confirmar, você deixa de receber nossos e-mails de
              acompanhamento. E-mails essenciais sobre segurança, pagamento e
              assinatura continuam sendo enviados.
            </p>
            <Button className="mt-6 w-full rounded-full" onClick={confirm}>
              Confirmar cancelamento
            </Button>
          </>
        )}

        {state === "already" && (
          <p className="mt-4 text-muted-foreground">
            Este endereço já não recebe e-mails de acompanhamento.
          </p>
        )}

        {state === "done" && (
          <p className="mt-4 text-muted-foreground">
            Pronto. Você não receberá mais e-mails de acompanhamento. Sentiremos
            sua falta — e sua conta continua aqui quando quiser.
          </p>
        )}

        {state === "invalid" && (
          <p className="mt-4 text-muted-foreground">
            Este link é inválido ou já expirou. Você também pode ajustar suas
            preferências no seu perfil.
          </p>
        )}

        {state === "error" && (
          <p className="mt-4 text-muted-foreground">
            Não conseguimos concluir agora. Tente novamente em alguns instantes.
          </p>
        )}

        <Link
          to="/"
          className="mt-6 inline-block text-sm text-muted-foreground underline"
        >
          Voltar ao app
        </Link>
      </section>
    </main>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

const RESEND_COOLDOWN_SECONDS = 60;

export const Route = createFileRoute("/confirme-seu-email")({
  ssr: false,
  validateSearch: (search) =>
    z.object({ email: z.string().email().optional() }).parse(search),
  component: ConfirmEmailPage,
  head: () => ({
    meta: [
      { title: "Confirme seu e-mail | Botão do Agora" },
      {
        name: "description",
        content:
          "Enviamos um link de confirmação para o seu e-mail. Confirme para ativar sua conta no Botão do Agora.",
      },
      { property: "og:title", content: "Confirme seu e-mail | Botão do Agora" },
      {
        property: "og:description",
        content: "Falta só um passo: confirme seu e-mail para ativar sua conta.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ConfirmEmailPage() {
  const nav = useNavigate();
  const search = Route.useSearch();
  const [email, setEmail] = useState<string | null>(search.email ?? null);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (email) return;
    let alive = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (alive && data.user?.email) setEmail(data.user.email);
    });
    return () => {
      alive = false;
    };
  }, [email]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const resend = async () => {
    if (!email) {
      toast.error("Não encontramos seu e-mail. Faça login novamente.");
      return;
    }
    setSending(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${window.location.origin}/inicio` },
    });
    setSending(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setCooldown(RESEND_COOLDOWN_SECONDS);
    toast.success("Enviamos um novo e-mail de confirmação.");
  };

  const backToLogin = async () => {
    await supabase.auth.signOut();
    nav({ to: "/login" });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-calm/30 px-6 py-10">
      <Card className="w-full max-w-md p-8 border-calm text-center space-y-4">
        <img src="/favicon.png" alt="" width={48} height={48} className="h-12 w-12 mx-auto" />
        <h1 className="text-xl font-semibold">Confirme seu e-mail</h1>
        <p className="text-sm text-muted-foreground">
          Enviamos um link de confirmação {email ? "para " : ""}
          {email && <strong className="text-foreground">{email}</strong>}. Abra o e-mail e toque no
          botão para ativar sua conta.
        </p>
        <p className="text-xs text-muted-foreground">
          Não encontrou? Verifique a caixa de spam ou promoções antes de reenviar.
        </p>

        <div className="space-y-2 pt-2">
          <Button className="w-full" onClick={resend} disabled={sending || cooldown > 0}>
            {cooldown > 0
              ? `Reenviar e-mail em ${cooldown}s`
              : sending
                ? "Enviando..."
                : "Reenviar e-mail"}
          </Button>
          <Button variant="outline" className="w-full" onClick={backToLogin}>
            Voltar ao login
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          Já confirmou?{" "}
          <Link to="/login" className="underline">
            Entrar na conta
          </Link>
        </p>
      </Card>
    </div>
  );
}

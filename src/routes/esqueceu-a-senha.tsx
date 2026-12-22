import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { trackPendingEvent } from "@/lib/analytics";
import { sendMagicLink } from "@/lib/magic-link";

export const Route = createFileRoute("/esqueceu-a-senha")({
  component: ForgotPage,
});

// Quem esqueceu a senha tem dois caminhos: entrar agora por um link (sem senha)
// ou receber um link para criar uma senha nova. As respostas nunca revelam se o e-mail tem conta.
function ForgotPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState<"link" | "reset" | null>(null);
  const [sent, setSent] = useState<"link" | "reset" | null>(null);

  const enterWithLink = async () => {
    if (!email) return;
    setLoading("link");
    const res = await sendMagicLink(email);
    setLoading(null);
    if (res.rateLimited) {
      toast.error("Você pediu vários links seguidos. Espere um minuto e tente de novo.");
      return;
    }
    trackPendingEvent("magic_link_requested", "account");
    setSent("link");
  };

  const resetPassword = async () => {
    if (!email) return;
    setLoading("reset");
    trackPendingEvent("password_reset_requested", "account");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    });
    setLoading(null);
    if (error?.status === 429) {
      toast.error("Você pediu vários links seguidos. Espere um minuto e tente de novo.");
      return;
    }
    setSent("reset");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-calm/30 px-6">
      <Card className="w-full max-w-md p-8 border-calm">
        <h1 className="text-2xl font-semibold mb-2">Esqueceu a senha?</h1>

        {sent ? (
          <div className="space-y-4" role="status">
            <p className="text-sm text-muted-foreground">
              Se houver uma conta com <strong>{email}</strong>, enviamos um e-mail agora.
              {sent === "link"
                ? " Abra a mensagem e toque em Entrar agora. O link vale por 1 hora."
                : " Abra a mensagem e toque no botão para criar uma senha nova."}
            </p>
            <p className="text-sm text-muted-foreground">
              Não chegou? Veja a caixa de spam ou tente de novo.
            </p>
            <Button variant="outline" className="w-full" onClick={() => setSent(null)}>
              Voltar
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Sem problema. Digite seu e-mail e escolha como prefere continuar.
            </p>
            <div>
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button
              className="w-full h-12 text-base"
              disabled={!email || loading !== null}
              onClick={enterWithLink}
            >
              {loading === "link" ? "Enviando..." : "Entrar agora com um link no e-mail"}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Mais simples: você entra sem precisar lembrar a senha.
            </p>
            <Button
              variant="outline"
              className="w-full h-12 text-base"
              disabled={!email || loading !== null}
              onClick={resetPassword}
            >
              {loading === "reset" ? "Enviando..." : "Criar uma senha nova"}
            </Button>
          </div>
        )}

        <div className="mt-6 text-center text-sm">
          <Link to="/login" className="text-primary hover:underline">
            Voltar para o login
          </Link>
        </div>
      </Card>
    </div>
  );
}

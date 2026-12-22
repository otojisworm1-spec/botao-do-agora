import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { trackPendingEvent } from "@/lib/analytics";
import { loginErrorMessage, sendMagicLink } from "@/lib/magic-link";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  // "senha": entrar com senha; "link": receber link de acesso por e-mail; "enviado": link enviado.
  const [mode, setMode] = useState<"senha" | "link" | "enviado">("senha");

  // Quem já está com a sessão aberta vai direto para o app.
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) nav({ to: "/inicio", replace: true });
    });
    return () => {
      active = false;
    };
  }, [nav]);

  const requestLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await sendMagicLink(email);
    setLoading(false);
    if (res.rateLimited) {
      toast.error("Você pediu vários links seguidos. Espere um minuto e tente de novo.");
      return;
    }
    trackPendingEvent("magic_link_requested", "account");
    setMode("enviado");
  };

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      trackPendingEvent("login_failed", "account", null, { reason: error.message });
      toast.error(loginErrorMessage(error.message));
      return;
    }
    trackPendingEvent("login", "account", null, { method: "password" });
    nav({ to: "/inicio" });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-calm/30 px-6">
      <Card className="w-full max-w-md p-8 border-calm">
        <div className="flex flex-col items-center gap-2 mb-6">
          <img src="/favicon.png" alt="" width={48} height={48} className="h-12 w-12" />
          <h1 className="text-2xl font-semibold">Botão do Agora</h1>
          <p className="text-sm text-muted-foreground">Entre para retornar ao presente.</p>
        </div>
        {mode === "enviado" ? (
          <div className="space-y-4 text-center" role="status">
            <h2 className="text-lg font-semibold">Confira seu e-mail</h2>
            <p className="text-sm text-muted-foreground">
              Se houver uma conta com <strong>{email}</strong>, você vai receber um link para entrar.
              Abra o e-mail e toque em <strong>Entrar agora</strong>. O link vale por 1 hora.
            </p>
            <p className="text-sm text-muted-foreground">Não chegou? Veja a caixa de spam ou peça de novo.</p>
            <Button variant="outline" className="w-full" onClick={() => setMode("link")}>
              Pedir outro link
            </Button>
          </div>
        ) : mode === "link" ? (
          <form onSubmit={requestLink} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Digite seu e-mail e enviaremos um link. É só tocar nele para entrar, sem precisar de senha.
            </p>
            <div>
              <Label htmlFor="email-link">E-mail</Label>
              <Input
                id="email-link"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full h-12 text-base" disabled={loading}>
              {loading ? "Enviando..." : "Enviar link de acesso"}
            </Button>
          </form>
        ) : (
          <form onSubmit={signIn} className="space-y-4">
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
            <div>
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full h-12 text-base" disabled={loading}>
              {loading ? "Entrando..." : "Entrar"}
            </Button>
          </form>
        )}

        {mode !== "enviado" && (
          <div className="mt-4">
            <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              ou
              <span className="h-px flex-1 bg-border" />
            </div>
            {mode === "senha" ? (
              <Button variant="outline" className="w-full h-12 text-base" onClick={() => setMode("link")}>
                Entrar sem senha (receber link no e-mail)
              </Button>
            ) : (
              <Button variant="outline" className="w-full h-12 text-base" onClick={() => setMode("senha")}>
                Entrar com e-mail e senha
              </Button>
            )}
          </div>
        )}
        <div className="mt-6 flex flex-col items-center gap-2 text-sm">
          <Link to="/esqueceu-a-senha" className="text-primary hover:underline">
            Esqueci a senha
          </Link>
          <div className="mt-2">
            <span className="text-muted-foreground">Ainda não tem conta? </span>
            <Link to="/signup" className="text-primary hover:underline">Criar conta</Link>
          </div>
        </div>
      </Card>
    </div>
  );
}

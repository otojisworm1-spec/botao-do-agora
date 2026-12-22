import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { trackEvent, trackPendingEvent } from "@/lib/analytics";
import { passwordProblem } from "@/lib/magic-link";

export const Route = createFileRoute("/redefinir-senha")({
  ssr: false,
  component: ResetPage,
});

function ResetPage() {
  const nav = useNavigate();
  const [password, setPassword] = useState(""); const [loading, setLoading] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(password);
    if (problem) { toast.error(problem); return; }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (!error) {
      trackEvent("password_changed", "account");
      trackPendingEvent("password_changed", "account");
    }
    setLoading(false);
    if (error) { toast.error("Não foi possível salvar a senha. Abra de novo o link do e-mail e tente outra vez."); return; }
    toast.success("Senha atualizada!"); nav({ to: "/inicio" });
  };
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-calm/30 px-6">
      <Card className="w-full max-w-md p-8 border-calm">
        <h1 className="text-2xl font-semibold mb-4">Nova senha</h1>
        <form onSubmit={submit} className="space-y-4">
          <div><Label htmlFor="new-password">Senha nova</Label><Input id="new-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={e => setPassword(e.target.value)} /><p className="mt-1 text-xs text-muted-foreground">Mínimo de 8 caracteres, com letras e números.</p></div>
          <Button type="submit" className="w-full" disabled={loading}>Atualizar senha</Button>
        </form>
      </Card>
    </div>
  );
}

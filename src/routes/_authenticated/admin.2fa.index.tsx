import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { requireAdminRole } from "@/lib/admin-gate";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Etapa 2 do login no painel: digitar o código do app autenticador.
export const Route = createFileRoute("/_authenticated/admin/2fa/")({
  beforeLoad: async () => {
    const aal = await requireAdminRole();
    if (aal.currentLevel === "aal2") throw redirect({ to: "/admin" });
    if (aal.nextLevel !== "aal2") throw redirect({ to: "/admin/2fa/ativar" });
  },
  component: AdminTwoFactorPage,
});

function AdminTwoFactorPage() {
  const nav = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      const factor = factors.totp.find((f) => f.status === "verified");
      if (!factor) {
        nav({ to: "/admin/2fa/ativar" });
        return;
      }
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
        factorId: factor.id,
        code: code.trim(),
      });
      if (verifyError) {
        setError("Código incorreto ou expirado. Confira o app autenticador e tente de novo.");
        return;
      }
      nav({ to: "/admin" });
    } catch {
      setError("Não foi possível confirmar o código agora. Tente de novo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-6">
      <Card className="w-full max-w-sm p-8">
        <h1 className="text-xl font-semibold">Confirme que é você</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Digite o código de 6 dígitos que aparece no seu app autenticador.
        </p>
        <form onSubmit={verify} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="code">Código</Label>
            <Input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              autoFocus
              required
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading || code.length !== 6}>
            {loading ? "Confirmando…" : "Entrar no painel"}
          </Button>
        </form>
      </Card>
    </div>
  );
}

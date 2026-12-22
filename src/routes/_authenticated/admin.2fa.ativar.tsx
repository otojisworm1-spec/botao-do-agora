import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { requireAdminRole } from "@/lib/admin-gate";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Primeiro acesso ao painel: cadastrar o app autenticador (2FA por TOTP).
export const Route = createFileRoute("/_authenticated/admin/2fa/ativar")({
  beforeLoad: async () => {
    const aal = await requireAdminRole();
    if (aal.currentLevel === "aal2") throw redirect({ to: "/admin" });
    // Já tem um fator confirmado: só falta digitar o código.
    if (aal.nextLevel === "aal2") throw redirect({ to: "/admin/2fa" });
  },
  component: AdminEnrollPage,
});

type Enrollment = { factorId: string; qrCode: string; secret: string };

function AdminEnrollPage() {
  const nav = useNavigate();
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Remove cadastros iniciados e não concluídos antes de gerar um QR code novo.
      const { data: factors } = await supabase.auth.mfa.listFactors();
      for (const f of factors?.all ?? []) {
        if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `Painel admin ${new Date().toISOString().slice(0, 10)}`,
      });
      if (cancelled) return;
      if (enrollError || !data) {
        setError("Não foi possível iniciar o cadastro do 2FA. Recarregue a página.");
        return;
      }
      setEnrollment({ factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollment) return;
    setError(null);
    setLoading(true);
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId: enrollment.factorId,
      code: code.trim(),
    });
    setLoading(false);
    if (verifyError) {
      setError("Código incorreto ou expirado. Confira o app autenticador e tente de novo.");
      return;
    }
    nav({ to: "/admin" });
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-6">
      <Card className="w-full max-w-md p-8">
        <h1 className="text-xl font-semibold">Ative a verificação em duas etapas</h1>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Abra um app autenticador no celular (Google Authenticator, Microsoft Authenticator ou similar).</li>
          <li>Leia o QR code abaixo com o app.</li>
          <li>Digite o código de 6 dígitos que aparecer.</li>
        </ol>

        {enrollment ? (
          <>
            <div className="mt-6 flex justify-center rounded-lg bg-white p-4">
              <img src={enrollment.qrCode} alt="QR code para o app autenticador" className="h-48 w-48" />
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Não consegue ler? Digite esta chave no app:{" "}
              <code className="break-all font-mono">{enrollment.secret}</code>
            </p>
            <form onSubmit={confirm} className="mt-6 space-y-4">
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
                  required
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full" disabled={loading || code.length !== 6}>
                {loading ? "Confirmando…" : "Ativar e entrar no painel"}
              </Button>
            </form>
          </>
        ) : (
          <p className="mt-6 text-sm text-muted-foreground">{error ?? "Gerando o QR code…"}</p>
        )}
      </Card>
    </div>
  );
}

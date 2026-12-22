import { profQO } from "@/lib/profile.queries";
import { usageQO } from "@/lib/usage.queries";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { updateProfile } from "@/lib/activities.functions";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAppDialogs } from "@/components/app/DialogsProvider";
import { PLAN_LABELS, normalizePlan } from "@/lib/plans";
import { passwordProblem } from "@/lib/magic-link";

const GENDERS = [
  { value: "masculino", label: "Masculino" },
  { value: "feminino", label: "Feminino" },
  { value: "outro", label: "Outro" },
  { value: "nao_informar", label: "Prefiro não informar" },
];

export const Route = createFileRoute("/_authenticated/perfil")({
  loader: ({ context }) => context.queryClient.ensureQueryData(profQO),
  component: PerfilPage,
  head: () => ({
    meta: [
      { title: "Meu perfil | Botão do Agora" },
      {
        name: "description",
        content:
          "Veja e atualize os dados da sua conta no Botão do Agora: nome, e-mail, senha, plano e suas atividades mais usadas.",
      },
      { property: "og:title", content: "Meu perfil | Botão do Agora" },
      {
        property: "og:description",
        content: "Gerencie seus dados, e-mail, senha, plano e acompanhe suas atividades.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function PerfilPage() {
  const { data } = useSuspenseQuery(profQO);
  const p: any = data.profile;

  return (
    <div className="max-w-lg mx-auto px-6 py-10 space-y-6">
      <h1 className="text-2xl font-semibold">Meu perfil</h1>
      <PersonalDataCard profile={p} />
      <EmailCard currentEmail={p.email ?? ""} />
      <PasswordCard currentEmail={p.email ?? ""} />
      <UsageCard />
      <PlanCard subscription={data.subscription} />
    </div>
  );
}

function UsageCard() {
  const { data, isLoading } = useQuery(usageQO);

  return (
    <Card className="p-5 space-y-3 border-calm">
      <h2 className="font-medium">Suas atividades</h2>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : (
        <>
          <div className="space-y-1">
            <div className="text-sm text-muted-foreground">Mais utilizadas</div>
            {data?.top?.length ? (
              <ul className="space-y-1">
                {data.top.map((t) => (
                  <li key={t.code} className="flex items-center justify-between text-sm">
                    <span>{t.label}</span>
                    <Badge variant="secondary">{t.count}x</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm">Você ainda não concluiu atividades.</p>
            )}
          </div>
          <div className="text-sm">
            <div className="text-muted-foreground">Última atividade</div>
            <div>
              {data?.last
                ? `${data.last.label} — ${new Date(data.last.at).toLocaleString("pt-BR")}`
                : "—"}
            </div>
          </div>
        </>
      )}
    </Card>
  );
}

function PersonalDataCard({ profile: p }: { profile: any }) {
  const qc = useQueryClient();
  const update = useServerFn(updateProfile);
  const [firstName, setFirstName] = useState(p.first_name ?? (p.full_name ?? "").split(" ")[0] ?? "");
  const [lastName, setLastName] = useState(p.last_name ?? "");
  const [age, setAge] = useState(p.age != null ? String(p.age) : "");
  const [gender, setGender] = useState<string>(p.gender ?? "");
  const [phone, setPhone] = useState(p.phone ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!firstName.trim()) { toast.error("Informe seu nome."); return; }
    if (age.trim()) {
      const n = Number(age);
      if (!Number.isInteger(n) || n < 0 || n > 120) { toast.error("Informe uma idade válida."); return; }
    }
    setSaving(true);
    try {
      await update({
        data: {
          first_name: firstName.trim(),
          last_name: lastName.trim() || null,
          age: age.trim() ? Number(age) : null,
          gender: (gender || null) as any,
          phone: phone.trim() || null,
        },
      });
      toast.success("Salvo!");
      qc.invalidateQueries({ queryKey: ["profile"] });
    } catch (e) { toast.error("Não deu para salvar"); console.error(e); }
    finally { setSaving(false); }
  };

  return (
    <Card className="p-5 space-y-4 border-calm" data-tour="profile-data">
      <h2 className="font-medium">Dados cadastrais</h2>
      <div>
        <Label>Nome</Label>
        <Input value={firstName} onChange={e => setFirstName(e.target.value)} maxLength={80} />
      </div>
      <div>
        <Label>Sobrenome</Label>
        <Input value={lastName} onChange={e => setLastName(e.target.value)} maxLength={80} />
      </div>
      <div>
        <Label>Idade</Label>
        <Input type="number" min={0} max={120} value={age} onChange={e => setAge(e.target.value)} />
      </div>
      <div>
        <Label>Gênero</Label>
        <Select value={gender} onValueChange={setGender}>
          <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
          <SelectContent>
            {GENDERS.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label>WhatsApp</Label>
        <Input value={phone} onChange={e => setPhone(e.target.value)} maxLength={40} />
      </div>
      <Button onClick={save} disabled={saving} className="w-full">{saving ? "Salvando..." : "Salvar"}</Button>
    </Card>
  );
}

function EmailCard({ currentEmail }: { currentEmail: string }) {
  const [editing, setEditing] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const value = newEmail.trim().toLowerCase();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("Informe um e-mail válido.");
      return;
    }
    if (value === currentEmail.trim().toLowerCase()) {
      setError("Este já é o seu e-mail atual.");
      return;
    }
    setSaving(true);
    try {
      const { error: err } = await supabase.auth.updateUser(
        { email: value },
        { emailRedirectTo: `${window.location.origin}/inicio` },
      );
      if (err) {
        setError("Não foi possível solicitar a alteração agora. Tente novamente.");
        return;
      }
      setPending(value);
      setEditing(false);
      setNewEmail("");
      toast.success("Enviamos um link de confirmação para o novo e-mail.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 space-y-4 border-calm">
      <h2 className="font-medium">E-mail</h2>
      <div className="text-sm">
        <div className="text-muted-foreground">E-mail atual</div>
        <div>{currentEmail || "—"}</div>
      </div>

      {pending && (
        <p className="text-xs text-muted-foreground">
          Alteração pendente para <span className="text-foreground">{pending}</span>. Clique no link
          enviado para esse endereço para confirmar. Até lá, o e-mail atual continua valendo.
        </p>
      )}

      {editing ? (
        <div className="space-y-3">
          <div>
            <Label>Novo e-mail</Label>
            <Input
              type="email"
              autoComplete="email"
              value={newEmail}
              onChange={e => { setNewEmail(e.target.value); setError(null); }}
              maxLength={160}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button onClick={submit} disabled={saving} className="flex-1">
              {saving ? "Enviando..." : "Enviar confirmação"}
            </Button>
            <Button variant="outline" onClick={() => { setEditing(false); setNewEmail(""); setError(null); }}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" className="w-full" onClick={() => setEditing(true)}>
          Alterar e-mail
        </Button>
      )}
    </Card>
  );
}

function PasswordCard({ currentEmail }: { currentEmail: string }) {
  const [editing, setEditing] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  // Contas com 2FA: o Supabase só troca a senha com o código do autenticador.
  const [needsCode, setNeedsCode] = useState(false);
  const [mfaCode, setMfaCode] = useState("");

  const reset = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setMfaCode("");
    setNeedsCode(false);
    setError(null);
  };

  const validateAndAsk = async () => {
    setError(null);
    if (!currentPassword) { setError("Informe sua senha atual."); return; }
    { const problem = passwordProblem(newPassword); if (problem) { setError(problem); return; } }
    if (newPassword === currentPassword) {
      setError("A nova senha não pode ser igual à senha atual.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("A confirmação da nova senha não confere.");
      return;
    }
    setSaving(true);
    try {
      // O e-mail do login é a fonte certa; o do perfil pode estar vazio.
      const { data: userData } = await supabase.auth.getUser();
      const email = userData.user?.email ?? currentEmail;
      if (!email) {
        setError("Não foi possível confirmar sua conta. Saia e entre de novo.");
        return;
      }
      const { error: err } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      });
      if (err) {
        setError(
          err.code === "invalid_credentials"
            ? "A senha atual está incorreta."
            : "Não foi possível conferir a senha agora. Tente de novo em instantes.",
        );
        return;
      }
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      setNeedsCode(aal?.nextLevel === "aal2" && aal?.currentLevel !== "aal2");
      setConfirmOpen(true);
    } finally {
      setSaving(false);
    }
  };

  const doChange = async () => {
    setSaving(true);
    try {
      if (needsCode) {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const factor = factors?.totp.find((f) => f.status === "verified");
        const { error: codeErr } = factor
          ? await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: mfaCode.trim() })
          : { error: new Error("sem fator") };
        if (codeErr) {
          setError("Código do autenticador inválido. Confira o app e tente de novo.");
          return;
        }
      }
      const { error: err } = await supabase.auth.updateUser({ password: newPassword });
      if (err) {
        setConfirmOpen(false);
        setError("Não foi possível alterar a senha. Tente novamente.");
        return;
      }
      setConfirmOpen(false);
      reset();
      setEditing(false);
      toast.success("Senha alterada com sucesso.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 space-y-4 border-calm">
      <h2 className="font-medium">Senha</h2>
      <div className="text-sm">
        <div className="text-muted-foreground">Senha atual</div>
        <div className="tracking-widest">••••••••</div>
      </div>

      {editing ? (
        <div className="space-y-3">
          <div>
            <Label>Senha atual</Label>
            <Input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={e => { setCurrentPassword(e.target.value); setError(null); }}
            />
          </div>
          <div>
            <Label>Nova senha</Label>
            <Input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={e => { setNewPassword(e.target.value); setError(null); }}
            />
          </div>
          <div>
            <Label>Confirme a nova senha</Label>
            <Input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={e => { setConfirmPassword(e.target.value); setError(null); }}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button onClick={validateAndAsk} disabled={saving} className="flex-1">
              {saving ? "Verificando..." : "Alterar senha"}
            </Button>
            <Button variant="outline" onClick={() => { setEditing(false); reset(); }}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" className="w-full" onClick={() => setEditing(true)}>
          Alterar senha
        </Button>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deseja mesmo alterar sua senha?</AlertDialogTitle>
            <AlertDialogDescription>
              Você usará a nova senha no próximo acesso.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {needsCode && (
            <div className="space-y-2">
              <Label htmlFor="mfa-code-senha">Código do app autenticador</Label>
              <Input
                id="mfa-code-senha"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={mfaCode}
                onChange={(e) => { setMfaCode(e.target.value.replace(/\D/g, "")); setError(null); }}
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Não</AlertDialogCancel>
            <AlertDialogAction
              disabled={saving || (needsCode && mfaCode.length !== 6)}
              onClick={(e) => { e.preventDefault(); void doChange(); }}
            >
              Sim, alterar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function PlanCard({ subscription }: { subscription: any }) {
  const { openPlans } = useAppDialogs();
  const plan = normalizePlan(subscription.plan_code);
  const status = subscription.status;
  const isPaid = plan !== "free" && status === "active";
  const statusLabel = status === "active" ? "Ativo" : status === "inactive" ? "Inativo" : status;
  const renewal = subscription.current_period_end
    ? new Date(subscription.current_period_end).toLocaleDateString("pt-BR")
    : null;

  return (
    <Card className="p-5 space-y-3 border-calm">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm text-muted-foreground">Plano atual</div>
          <div className="text-lg font-medium">{PLAN_LABELS[plan]}</div>
        </div>
        <Badge variant="secondary">{statusLabel}</Badge>
      </div>
      {isPaid && renewal && (
        <div className="text-sm text-muted-foreground">
          Próxima renovação: <span className="text-foreground">{renewal}</span>
        </div>
      )}
      <Button className="w-full" onClick={openPlans} data-tour="profile-plan">
        {isPaid ? "Gerenciar meu plano" : "Fazer Upgrade Para Premium"}
      </Button>
    </Card>
  );
}

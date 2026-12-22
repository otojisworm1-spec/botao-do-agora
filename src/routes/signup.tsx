import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { trackPendingEvent } from "@/lib/analytics";
import { buildNameFields } from "@/lib/user-name";
import { passwordProblem } from "@/lib/magic-link";

export const Route = createFileRoute("/signup")({
  component: SignupPage,
  head: () => ({
    meta: [
      { title: "Criar conta | Botão do Agora" },
      { name: "description", content: "Crie sua conta no Botão do Agora e tenha atividades guiadas para acalmar a ansiedade em poucos minutos." },
      { property: "og:title", content: "Criar conta | Botão do Agora" },
      { property: "og:description", content: "Crie sua conta e comece a cuidar de você com atividades guiadas de respiração e ancoragem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const GENDERS = [
  { value: "masculino", label: "Masculino" },
  { value: "feminino", label: "Feminino" },
  { value: "outro", label: "Outro" },
  { value: "nao_informar", label: "Prefiro não informar" },
] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

function SignupPage() {
  const nav = useNavigate();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [emailConfirm, setEmailConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [age, setAge] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<string>("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!firstName.trim()) e.firstName = "Informe seu nome.";
    if (!email.trim()) e.email = "Informe seu e-mail.";
    else if (!EMAIL_RE.test(email.trim())) e.email = "Digite um e-mail válido.";
    if (!emailConfirm.trim()) e.emailConfirm = "Confirme seu e-mail.";
    else if (email.trim().toLowerCase() !== emailConfirm.trim().toLowerCase())
      e.emailConfirm = "Os E-mails não coincidem. Verifique e tente novamente.";
    if (!password) e.password = "Crie uma senha.";
    else if (passwordProblem(password)) e.password = passwordProblem(password)!;
    if (!passwordConfirm) e.passwordConfirm = "Confirme sua senha.";
    else if (password !== passwordConfirm)
      e.passwordConfirm = "As senhas não coincidem. Verifique e tente novamente.";
    if (age.trim()) {
      const n = Number(age);
      if (!Number.isInteger(n) || n < 0 || n > 120) e.age = "Informe uma idade válida.";
    }
    return e;
  }, [firstName, email, emailConfirm, password, passwordConfirm, age]);

  const isValid = Object.keys(errors).length === 0;
  const showError = (k: string) => (touched[k] ? errors[k] : undefined);

  const err = (k: string) =>
    showError(k) ? <p className="text-xs text-destructive mt-1">{showError(k)}</p> : null;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      firstName: true, email: true, emailConfirm: true, password: true, passwordConfirm: true, age: true,
    });
    if (!isValid) {
      toast.error(errors.emailConfirm ?? errors.passwordConfirm ?? "Revise os campos destacados.");
      return;
    }

    const names = buildNameFields({ first_name: firstName, last_name: lastName });
    trackPendingEvent("signup_started", "account");
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/inicio`,
        data: {
          first_name: names.first_name,
          last_name: names.last_name,
          full_name: names.full_name,
          username: names.username,
          phone: phone.trim() || null,
          age: age.trim() ? Number(age) : null,
          gender: gender || null,
        },
      },
    });
    setLoading(false);
    if (error) { toast.error(error.message); return; }

    trackPendingEvent("signup_completed", "account", null, {
      has_phone: Boolean(phone.trim()),
      has_age: Boolean(age.trim()),
      gender: gender || null,
      confirmed_immediately: Boolean(data.session),
    });

    if (data.session && data.user?.email_confirmed_at) { nav({ to: "/inicio" }); return; }
    toast.success("Enviamos um e-mail de confirmação.");
    nav({ to: "/confirme-seu-email", search: { email: email.trim() } });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-calm/30 px-6 py-10">
      <Card className="w-full max-w-md p-8 border-calm">
        <div className="flex flex-col items-center gap-2 mb-6">
          <img src="/favicon.png" alt="" width={48} height={48} className="h-12 w-12" />
          <h1 className="text-2xl font-semibold">Criar conta</h1>
          <p className="text-sm text-muted-foreground">Comece grátis. Cuide de você todos os dias.</p>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <section className="space-y-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Dados da conta</h2>
            <div>
              <Label htmlFor="firstName">Nome *</Label>
              <Input id="firstName" value={firstName} maxLength={80}
                onChange={(e) => setFirstName(e.target.value)}
                onBlur={() => setTouched(t => ({ ...t, firstName: true }))} />
              {err("firstName")}
            </div>
            <div>
              <Label htmlFor="email">E-mail *</Label>
              <Input id="email" type="email" autoComplete="email" value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setTouched(t => ({ ...t, email: true }))} />
              {err("email")}
            </div>
            <div>
              <Label htmlFor="emailConfirm">Confirmar E-mail *</Label>
              <Input id="emailConfirm" type="email" autoComplete="off" value={emailConfirm}
                onPaste={(e) => e.preventDefault()}
                onChange={(e) => setEmailConfirm(e.target.value)}
                onBlur={() => setTouched(t => ({ ...t, emailConfirm: true }))} />
              {err("emailConfirm")}
            </div>
            <div>
              <Label htmlFor="password">Senha *</Label>
              <Input id="password" type="password" autoComplete="new-password" value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => setTouched(t => ({ ...t, password: true }))} />
              {err("password")}
            </div>
            <div>
              <Label htmlFor="passwordConfirm">Confirmar senha *</Label>
              <Input id="passwordConfirm" type="password" autoComplete="new-password" value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                onBlur={() => setTouched(t => ({ ...t, passwordConfirm: true }))} />
              {err("passwordConfirm")}
            </div>
          </section>

          <Separator />

          <section className="space-y-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Sobre você</h2>
            <div>
              <Label htmlFor="lastName">Sobrenome</Label>
              <Input id="lastName" value={lastName} maxLength={80} onChange={(e) => setLastName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="age">Idade</Label>
              <Input id="age" type="number" inputMode="numeric" min={0} max={120} value={age}
                onChange={(e) => setAge(e.target.value)}
                onBlur={() => setTouched(t => ({ ...t, age: true }))} />
              {err("age")}
            </div>
            <div>
              <Label htmlFor="phone">WhatsApp</Label>
              <Input id="phone" type="tel" value={phone} maxLength={40}
                onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" />
            </div>
            <div>
              <Label htmlFor="gender">Gênero</Label>
              <Select value={gender} onValueChange={setGender}>
                <SelectTrigger id="gender"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {GENDERS.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground text-center px-2">
              Essas informações são opcionais, mas ajudam a personalizar sua experiência dentro do aplicativo.
            </p>
          </section>

          <Button type="submit" className="w-full" disabled={loading || !isValid}>
            {loading ? "Criando..." : "Criar conta"}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm">
          <span className="text-muted-foreground">Já tem conta? </span>
          <Link to="/login" className="text-primary hover:underline">Entrar</Link>
        </div>
      </Card>
    </div>
  );
}

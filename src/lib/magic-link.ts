import { supabase } from "@/integrations/supabase/client";

/**
 * Envia o link de acesso por e-mail (login sem senha).
 * A resposta é sempre neutra: não revela se o e-mail tem conta ou não.
 */
export async function sendMagicLink(
  email: string,
): Promise<{ ok: boolean; rateLimited?: boolean }> {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${window.location.origin}/inicio`,
    },
  });
  if (!error) return { ok: true };
  // Conta inexistente também cai aqui: tratamos como sucesso para não revelar nada.
  if (error.status === 429) return { ok: false, rateLimited: true };
  return { ok: true };
}

/** Mensagens de erro de login em português simples. */
export function loginErrorMessage(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed"))
    return "Confirme seu e-mail antes de entrar. Procure a mensagem que enviamos.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Muitas tentativas seguidas. Espere um minuto e tente de novo.";
  return "Não foi possível entrar agora. Tente de novo em instantes.";
}

/** Regra de senha igual à do Supabase: mínimo de 8 caracteres, com letras e números. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password))
    return "Use letras e números na senha (por exemplo: calma2026).";
  return null;
}

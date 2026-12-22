import { notFound, rootRouteId } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { getProfile } from "@/lib/activities.functions";

/**
 * Portas do painel admin, em sequência:
 *   1) sessão válida (feito pelo layout _authenticated);
 *   2) a conta tem o papel de admin. Se não tiver: "página não encontrada", igual a um endereço inexistente;
 *   3) 2FA confirmado na sessão (aal2). Checado em quem chama esta função.
 * A proteção definitiva fica no banco: public.is_admin() exige papel de admin E aal2.
 */
export async function requireAdminRole() {
  const res = await getProfile().catch(() => null);
  if (!res?.isAdmin) throw notFound({ routeId: rootRouteId });
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return {
    currentLevel: data?.currentLevel ?? null,
    nextLevel: data?.nextLevel ?? null,
  };
}

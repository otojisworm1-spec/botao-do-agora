/** Server-only helpers for the admin flow/subcategory panel. */

export async function assertAdmin(context: { supabase: any; userId: string }) {
  // Exige papel de admin E sessão com 2FA (aal2). Ver migration 20261221140000_admin_2fa.sql.
  const { data, error } = await context.supabase.rpc("is_admin");
  if (error || !data) throw new Error("Acesso restrito a administradores.");
}

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

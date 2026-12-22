import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getUserPlan } from "@/lib/plans";

const BUCKET = "activity-pdfs";

/** Premium-only: PDFs grouped by menu category, each with a short-lived signed URL. */
export const listPdfActivities = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const plan = await getUserPlan(context.supabase, context.userId);
    if (plan !== "premium") return { locked: true as const, groups: [] };
    const [{ data: cats }, { data: pdfs }] = await Promise.all([
      context.supabase
        .from("activity_categories")
        .select("code,label,sort_order")
        .eq("is_public", true)
        .order("sort_order"),
      context.supabase
        .from("pdf_activities")
        .select("id,title,description,category_code,storage_path,sort_order")
        .eq("is_active", true)
        .order("sort_order")
        .order("title"),
    ]);
    const rows = (pdfs ?? []) as { id: string; title: string; description: string; category_code: string; storage_path: string }[];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const urls = new Map<string, string>();
    if (rows.length) {
      const { data: signed } = await supabaseAdmin.storage
        .from(BUCKET)
        .createSignedUrls(rows.map((r) => r.storage_path), 60 * 60);
      for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
    }
    const groups = ((cats ?? []) as { code: string; label: string }[]).map((c) => ({
      code: c.code,
      label: c.label,
      items: rows
        .filter((r) => r.category_code === c.code)
        .map((r) => ({ id: r.id, title: r.title, description: r.description, url: urls.get(r.storage_path) ?? null })),
    }));
    return { locked: false as const, groups };
  });

async function admin(context: { supabase: any; userId: string }) {
  const { assertAdmin } = await import("@/lib/admin-flows.server");
  await assertAdmin(context);
}

export const adminListPdfs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await admin(context as never);
    const [{ data: pdfs }, { data: cats }] = await Promise.all([
      context.supabase.from("pdf_activities").select("*").order("created_at", { ascending: false }),
      context.supabase.from("activity_categories").select("code,label,is_public").order("sort_order"),
    ]);
    const rows = (pdfs ?? []) as { storage_path: string }[];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const urls: Record<string, string> = {};
    if (rows.length) {
      const { data: signed } = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(rows.map((r) => r.storage_path), 3600);
      for (const s of signed ?? []) if (s.path && s.signedUrl) urls[s.path] = s.signedUrl;
    }
    return {
      pdfs: (pdfs ?? []).map((p: any) => ({ ...p, url: urls[p.storage_path] ?? null })),
      categories: ((cats ?? []) as { code: string; label: string; is_public: boolean }[]).filter((c) => c.is_public),
    };
  });

const pdfInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).default(""),
  category_code: z.string().min(1).max(80),
  storage_path: z.string().min(1).max(500).optional(),
  is_active: z.boolean().optional(),
});

export const adminSavePdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => pdfInput.parse(raw))
  .handler(async ({ data, context }) => {
    await admin(context as never);
    const { id, ...fields } = data;
    if (id) {
      const { error } = await context.supabase.from("pdf_activities").update(fields as never).eq("id", id);
      if (error) throw error;
      return { ok: true };
    }
    if (!fields.storage_path) throw new Error("Arquivo obrigatório");
    const { error } = await context.supabase.from("pdf_activities").insert(fields as never);
    if (error) throw error;
    return { ok: true };
  });

export const adminDeletePdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await admin(context as never);
    const { data: row } = await context.supabase.from("pdf_activities").select("storage_path").eq("id", data.id).maybeSingle();
    if (row) await context.supabase.storage.from(BUCKET).remove([(row as { storage_path: string }).storage_path]);
    const { error } = await context.supabase.from("pdf_activities").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

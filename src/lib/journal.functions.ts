import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Returns today's date in America/Sao_Paulo as YYYY-MM-DD
function brasiliaToday(): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit",
  });
  return fmt.format(new Date()); // en-CA yields YYYY-MM-DD
}

export const getJournalToday = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const today = brasiliaToday();
    const { data, error } = await context.supabase
      .from("journal_entries")
      .select("entry_date,content")
      .eq("user_id", context.userId)
      .eq("entry_date", today)
      .maybeSingle();
    if (error) throw error;
    return { date: today, content: data?.content ?? "" };
  });

const saveInput = z.object({ content: z.string().max(50000) });

export const saveJournalToday = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => saveInput.parse(raw))
  .handler(async ({ data, context }) => {
    const today = brasiliaToday();
    const { error } = await context.supabase
      .from("journal_entries")
      .upsert(
        { user_id: context.userId, entry_date: today, content: data.content },
        { onConflict: "user_id,entry_date" },
      );
    if (error) throw error;
    return { ok: true, date: today };
  });

export const listJournalDates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const today = brasiliaToday();
    const { data, error } = await context.supabase
      .from("journal_entries")
      .select("entry_date,content")
      .eq("user_id", context.userId)
      .order("entry_date", { ascending: false });
    if (error) throw error;
    const dates = (data ?? [])
      .filter((r: any) => (r.content ?? "").trim().length > 0 && r.entry_date !== today)
      .map((r: any) => r.entry_date as string);
    return { dates };
  });

const dateInput = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

export const getJournalByDate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => dateInput.parse(raw))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("journal_entries")
      .select("entry_date,content")
      .eq("user_id", context.userId)
      .eq("entry_date", data.date)
      .maybeSingle();
    if (error) throw error;
    return { date: data.date, content: row?.content ?? "" };
  });

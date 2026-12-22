import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getOnboardingState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("profiles")
      .select("onboarding_completed_at")
      .eq("id", context.userId)
      .maybeSingle();
    return { completed: !!(data as { onboarding_completed_at?: string | null } | null)?.onboarding_completed_at };
  });

export const completeOnboarding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await context.supabase
      .from("profiles")
      .update({ onboarding_completed_at: new Date().toISOString() } as never)
      .eq("id", context.userId);
    return { ok: true };
  });

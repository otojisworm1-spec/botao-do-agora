import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Communication preferences for the signed-in user. */
export const getEmailPreferences = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("profiles")
      .select(
        "transactional_emails_enabled,engagement_emails_enabled,engagement_email_consent_at,engagement_email_unsubscribed_at",
      )
      .eq("id", context.userId)
      .maybeSingle();

    const row = (data ?? {}) as Record<string, unknown>;
    return {
      transactional_emails_enabled: (row.transactional_emails_enabled as boolean) ?? true,
      engagement_emails_enabled: (row.engagement_emails_enabled as boolean) ?? false,
      engagement_email_consent_at: (row.engagement_email_consent_at as string) ?? null,
      engagement_email_unsubscribed_at: (row.engagement_email_unsubscribed_at as string) ?? null,
    };
  });

export const updateEmailPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z
      .object({
        transactional_emails_enabled: z.boolean().optional(),
        engagement_emails_enabled: z.boolean().optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const now = new Date().toISOString();
    const patch: Record<string, unknown> = {};

    if (data.transactional_emails_enabled !== undefined) {
      patch.transactional_emails_enabled = data.transactional_emails_enabled;
    }
    if (data.engagement_emails_enabled !== undefined) {
      patch.engagement_emails_enabled = data.engagement_emails_enabled;
      patch.engagement_email_consent_at = data.engagement_emails_enabled ? now : null;
      patch.engagement_email_unsubscribed_at = data.engagement_emails_enabled ? null : now;
    }
    if (Object.keys(patch).length === 0) return { ok: true as const };

    const { error } = await context.supabase
      .from("profiles")
      .update(patch as never)
      .eq("id", context.userId);
    if (error) throw error;
    return { ok: true as const };
  });

/**
 * Sends the welcome email once, right after the first e-mail confirmation.
 * Safe to call on every app load: the profile timestamp guards against repeats.
 */
export const ensureWelcomeEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("welcome_email_sent_at,email,first_name")
      .eq("id", context.userId)
      .maybeSingle();

    const row = (profile ?? {}) as {
      welcome_email_sent_at?: string | null;
      email?: string | null;
      first_name?: string | null;
    };
    if (row.welcome_email_sent_at) return { sent: false as const };

    const { sendAppEmail } = await import("@/lib/emails.server");
    const { createServiceClient } = await import("@/lib/emails.server");
    const admin = createServiceClient();

    const { data: authUser } = await context.supabase.auth.getUser();
    const recipient = row.email ?? authUser.user?.email ?? null;
    if (!recipient) return { sent: false as const };

    // Mark first so a slow send never produces a duplicate.
    await admin
      .from("profiles")
      .update({ welcome_email_sent_at: new Date().toISOString() })
      .eq("id", context.userId)
      .is("welcome_email_sent_at", null);

    const result = await sendAppEmail({
      templateName: "welcome",
      userId: context.userId,
      recipientEmail: recipient,
      supabase: admin,
      idempotencyKey: `welcome_${context.userId}`,
      templateData: { firstName: row.first_name ?? null },
    });

    return { sent: result.sent };
  });

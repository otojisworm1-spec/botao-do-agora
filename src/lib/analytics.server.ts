/**
 * Server-side twin of `trackEvent`, for events that only the server knows
 * about (Stripe webhooks, assistant usage). Writes to the same `event_logs`
 * table with the same shape.
 */
export async function trackServerEvent(
  supabase: any,
  userId: string | null,
  event_name: string,
  event_category: string,
  event_subcategory: string | null = null,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  try {
    await supabase.from("event_logs").insert({
      user_id: userId,
      event_name,
      event_category,
      event_subcategory,
      metadata,
      platform: "server",
      occurred_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[analytics] server event failed", event_name, err);
  }
}

/** Same, but with the service-role client (webhooks have no user session). */
export async function trackAdminEvent(
  userId: string | null,
  event_name: string,
  event_category: string,
  event_subcategory: string | null = null,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await trackServerEvent(supabaseAdmin, userId, event_name, event_category, event_subcategory, metadata);
  } catch (err) {
    console.error("[analytics] admin event failed", event_name, err);
  }
}

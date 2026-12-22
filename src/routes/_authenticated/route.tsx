import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app/AppShell";
import { ensureWelcomeEmail } from "@/lib/email-prefs.functions";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });
    if (!data.user.email_confirmed_at) {
      throw redirect({
        to: "/confirme-seu-email",
        search: data.user.email ? { email: data.user.email } : {},
      });
    }
    // Fire-and-forget: sends the welcome email once after the first confirmation.
    void ensureWelcomeEmail().catch(() => {});
    return { user: data.user };
  },

  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

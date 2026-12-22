import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Lock, Mars, Venus } from "lucide-react";
import { toast } from "sonner";
import { getVoicePreference, setVoicePreference } from "@/lib/media-activities.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/personalizar")({
  head: () => ({
    meta: [
      { title: "Personalização — Botão do Agora" },
      { name: "description", content: "Escolha a voz das atividades guiadas do Botão do Agora." },
      { property: "og:title", content: "Personalização — Botão do Agora" },
      { property: "og:description", content: "Escolha a voz das atividades guiadas do Botão do Agora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PersonalizarPage,
});

function PersonalizarPage() {
  const qc = useQueryClient();
  const save = useServerFn(setVoicePreference);
  const { data } = useQuery({ queryKey: ["voice-pref"], queryFn: () => getVoicePreference() });
  const voice = data?.voice ?? "feminino";

  const mutation = useMutation({
    mutationFn: (v: "feminino" | "masculino") => save({ data: { voice: v } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["voice-pref"] });
      toast.success("Preferência salva.");
    },
    onError: () => toast.error("Não consegui salvar agora."),
  });

  const options = [
    { value: "feminino" as const, label: "Voz feminina", icon: Venus, disabled: false },
    { value: "masculino" as const, label: "Voz masculina", icon: Mars, disabled: false },
  ];

  return (
    <div className="max-w-lg mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold mb-1">Personalização</h1>
      <p className="text-muted-foreground mb-6">Disponível em todos os planos.</p>

      <h2 className="text-lg font-medium mb-3">Voz das atividades</h2>
      <div className="grid gap-3">
        {options.map((o) => {
          const selected = voice === o.value;
          return (
            <button
              key={o.value}
              type="button"
              disabled={o.disabled || mutation.isPending}
              onClick={() => mutation.mutate(o.value)}
              className={cn(
                "flex items-center gap-4 rounded-2xl border p-4 text-left transition-colors",
                selected ? "border-primary bg-calm" : "border-border hover:bg-accent/50",
                o.disabled && "opacity-60 cursor-not-allowed hover:bg-transparent",
              )}
            >
              <div className="h-11 w-11 rounded-full bg-calm flex items-center justify-center text-primary">
                <o.icon className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <span className="block">{o.label}</span>
                {o.disabled && (
                  <span className="text-xs text-muted-foreground">Em breve</span>
                )}
              </div>
              {o.disabled ? (
                <Lock className="h-4 w-4 text-muted-foreground" />
              ) : selected ? (
                <Check className="h-5 w-5 text-primary" />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

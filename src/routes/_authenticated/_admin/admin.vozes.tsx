import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { adminGetSettings, adminSaveSettings } from "@/lib/admin-activities.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/vozes")({
  head: () => ({ meta: [{ title: "Vozes — Painel Botão do Agora" }] }),
  component: Voices,
});

const VOICE_FIELDS = [
  { key: "VOICE_PT_FEMALE", label: "Português — feminina" },
  { key: "VOICE_PT_MALE", label: "Português — masculina" },
  { key: "VOICE_EN_FEMALE", label: "Inglês — feminina" },
  { key: "VOICE_EN_MALE", label: "Inglês — masculina" },
];

const TUNING_FIELDS = [
  { key: "VOICE_STABILITY", label: "Estabilidade (0–1)" },
  { key: "VOICE_SIMILARITY", label: "Similaridade (0–1)" },
  { key: "VOICE_STYLE", label: "Estilo (0–1)" },
  { key: "VOICE_SPEED", label: "Velocidade (0.7–1.2)" },
];

function Voices() {
  const get = useServerFn(adminGetSettings);
  const save = useServerFn(adminSaveSettings);
  const qc = useQueryClient();

  const { data } = useQuery({ queryKey: ["admin-settings"], queryFn: () => get() });
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (data?.settings) setValues(data.settings);
  }, [data]);

  const field = (key: string, label: string, placeholder?: string) => (
    <div className="space-y-1.5" key={key}>
      <Label>{label}</Label>
      <Input
        value={values[key] ?? ""}
        placeholder={placeholder}
        onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
      />
    </div>
  );

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold">Vozes</h1>
        <Badge variant={data?.elevenLabsConnected ? "default" : "destructive"}>
          ElevenLabs {data?.elevenLabsConnected ? "conectada" : "desconectada"}
        </Badge>
      </div>

      <Card className="p-5 space-y-4">
        <h2 className="font-medium">Voice IDs por idioma e gênero</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {VOICE_FIELDS.map((f) => field(f.key, f.label, "ex.: EXAVITQu4vr4xnSDxMaL"))}
        </div>
        <p className="text-xs text-muted-foreground">
          Em contas ElevenLabs gratuitas, apenas vozes padrão funcionam via API (vozes da Biblioteca
          exigem plano pago). Sugestões padrão: Sarah <code>EXAVITQu4vr4xnSDxMaL</code>, Laura{" "}
          <code>FGY2WhTYpPnrIDTdsKH5</code>, George <code>JBFqnCBsd6RMkjVDRZzb</code>, Brian{" "}
          <code>nPczCjzI2devNBz1zQrb</code>.
        </p>

      </Card>

      <Card className="p-5 space-y-4">
        <h2 className="font-medium">Ajustes de síntese</h2>
        <div className="grid gap-4 sm:grid-cols-4">{TUNING_FIELDS.map((f) => field(f.key, f.label))}</div>
      </Card>

      <Button
        className="rounded-full"
        onClick={async () => {
          const entries = Object.fromEntries(
            [...VOICE_FIELDS, ...TUNING_FIELDS].map((f) => [f.key, values[f.key] ?? ""]),
          );
          await save({ data: { entries } });
          toast.success("Configuração de vozes salva.");
          qc.invalidateQueries({ queryKey: ["admin-settings"] });
        }}
      >
        Salvar vozes
      </Button>
    </div>
  );
}

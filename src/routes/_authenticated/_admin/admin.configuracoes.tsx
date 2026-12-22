import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { adminGetSettings, adminSaveSettings } from "@/lib/admin-activities.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações — Painel Botão do Agora" }] }),
  component: Settings,
});

const FIELDS = [
  { key: "TTS_MODEL", label: "Modelo de TTS", hint: "ex.: eleven_multilingual_v2" },
  { key: "STT_MODEL", label: "Modelo de transcrição (fallback)", hint: "ex.: scribe_v2" },
  { key: "STORAGE_BUCKET", label: "Bucket de áudio", hint: "ex.: activities" },
  { key: "DEFAULT_LANGUAGE", label: "Idioma padrão", hint: "ex.: pt-BR" },
  { key: "DEFAULT_PAUSE_MS", label: "Pausa padrão entre falas (ms)", hint: "ex.: 800" },
  { key: "TRANSLATION_MODEL", label: "Modelo de tradução (IA)", hint: "ex.: google/gemini-3-flash" },
];

function Settings() {
  const get = useServerFn(adminGetSettings);
  const save = useServerFn(adminSaveSettings);
  const qc = useQueryClient();

  const { data } = useQuery({ queryKey: ["admin-settings"], queryFn: () => get() });
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (data?.settings) setValues(data.settings);
  }, [data]);

  return (
    <div className="space-y-5 max-w-3xl">
      <h1 className="text-2xl font-semibold">Configurações</h1>

      <Card className="p-5 space-y-4">
        {FIELDS.map((f) => (
          <div className="space-y-1.5" key={f.key}>
            <Label>{f.label}</Label>
            <Input
              value={values[f.key] ?? ""}
              placeholder={f.hint}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
            />
          </div>
        ))}

        <Button
          className="rounded-full"
          onClick={async () => {
            const entries = Object.fromEntries(FIELDS.map((f) => [f.key, values[f.key] ?? ""]));
            await save({ data: { entries } });
            toast.success("Configurações salvas.");
            qc.invalidateQueries({ queryKey: ["admin-settings"] });
          }}
        >
          Salvar configurações
        </Button>
      </Card>
    </div>
  );
}

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  adminCreateActivity,
  adminListCategories,
  adminListLanguages,
} from "@/lib/admin-activities.functions";
import { accentsFor } from "@/lib/accents";
import { PLAYBACK_SPEEDS } from "@/lib/audio-player";
import { adminListSubcategories } from "@/lib/admin-flows.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/nova-atividade")({
  head: () => ({ meta: [{ title: "Nova atividade — Painel Botão do Agora" }] }),
  component: NewActivity,
});


function NewActivity() {
  const create = useServerFn(adminCreateActivity);
  const cats = useServerFn(adminListCategories);
  const langs = useServerFn(adminListLanguages);
  const listSubs = useServerFn(adminListSubcategories);
  const navigate = useNavigate();

  const { data: catData } = useQuery({ queryKey: ["admin-cats"], queryFn: () => cats() });
  const { data: langData } = useQuery({ queryKey: ["admin-langs"], queryFn: () => langs() });
  const { data: subData } = useQuery({ queryKey: ["admin-subs"], queryFn: () => listSubs() });

  const [form, setForm] = useState({
    title: "",
    category: "",
    subcategory_id: "",
    language: "pt-BR",
    accent: "br",
    voice_gender: "female" as "female" | "male",
    speed: 0.9,
    playback_speed: 1,
    sentence_pause_ms: 400,
    text: "",
  });
  const [busy, setBusy] = useState(false);

  const accentOptions = accentsFor(form.language);
  const subOptions = ((subData?.subcategories ?? []) as any[]).filter(
    (s) => s.category_code === form.category && s.is_active,
  );

  const submit = async () => {
    if (!form.title.trim() || !form.category || !form.text.trim()) {
      toast.error("Preencha título, categoria e texto.");
      return;
    }
    if (!form.subcategory_id) {
      toast.error("Selecione uma subcategoria.");
      return;
    }
    setBusy(true);
    try {
      const res = await create({ data: form });
      toast.success("Atividade gerada com áudio e timeline.");
      navigate({ to: "/admin/atividade/$id", params: { id: res.id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao gerar a atividade.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <h1 className="text-2xl font-semibold">Nova atividade</h1>

      <Card className="p-5 space-y-4">
        <div className="space-y-1.5">
          <Label>Título</Label>
          <Input
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Respiração para dormir"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Categoria</Label>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={form.category}
              onChange={(e) =>
                setForm((f) => ({ ...f, category: e.target.value, subcategory_id: "" }))
              }
            >
              <option value="">Selecione</option>
              {(catData?.categories ?? []).map((c: any) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                  {c.is_public === false ? " (interna)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Subcategoria</Label>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={form.subcategory_id}
              onChange={(e) => setForm((f) => ({ ...f, subcategory_id: e.target.value }))}
              disabled={!form.category}
            >
              <option value="">Selecione</option>
              {subOptions.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Idioma</Label>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={form.language}
              onChange={(e) => {
                const language = e.target.value;
                setForm((f) => ({ ...f, language, accent: accentsFor(language)[0].code }));
              }}
            >
              {(langData?.languages ?? [])
                .filter((l: any) => l.is_active)
                .map((l: any) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Accent</Label>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={form.accent}
              onChange={(e) => setForm((f) => ({ ...f, accent: e.target.value }))}
            >
              {accentOptions.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Voz</Label>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={form.voice_gender}
              onChange={(e) =>
                setForm((f) => ({ ...f, voice_gender: e.target.value as "female" | "male" }))
              }
            >
              <option value="female">Feminina</option>
              <option value="male">Masculina</option>
            </select>
          </div>
        </div>

        <p className="text-xs text-muted-foreground -mt-2">
          O sotaque é definido pela voz configurada em <strong>Vozes</strong> (chaves por accent, ex.{" "}
          <code>VOICE_PT_BR_FEMALE</code>). Escolha lá um Voice ID brasileiro para ter áudio em
          português do Brasil.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Velocidade da voz</Label>
              <span className="text-xs text-muted-foreground">{form.speed.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.2}
              step={0.05}
              value={form.speed}
              onChange={(e) => setForm((f) => ({ ...f, speed: Number(e.target.value) }))}
              className="w-full accent-primary"
            />
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>mais lenta</span>
              <span>normal</span>
              <span>mais rápida</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Velocidade de reprodução</Label>
              <span className="text-xs text-muted-foreground">
                {form.playback_speed.toFixed(2)}×
              </span>
            </div>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={String(form.playback_speed)}
              onChange={(e) => setForm((f) => ({ ...f, playback_speed: Number(e.target.value) }))}
            >
              {PLAYBACK_SPEEDS.map((v) => (
                <option key={v} value={v}>
                  {v.toFixed(2)}×
                </option>
              ))}
            </select>
            <p className="text-[11px] text-muted-foreground">
              Só muda a velocidade com que o áudio é tocado para o usuário. Não gera áudio novo.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>Pausa entre frases (ms)</Label>
            <Input
              type="number"
              min={0}
              max={5000}
              step={100}
              value={form.sentence_pause_ms}
              onChange={(e) =>
                setForm((f) => ({ ...f, sentence_pause_ms: Number(e.target.value) || 0 }))
              }
            />
            <p className="text-[11px] text-muted-foreground">
              Silêncio automático entre as linhas sem marcação de pausa. Deixa a leitura mais calma
              sem distorcer a voz.
            </p>
          </div>
        </div>


        <div className="space-y-1.5">
          <Label>Texto da atividade</Label>
          <Textarea
            rows={14}
            value={form.text}
            onChange={(e) => setForm((f) => ({ ...f, text: e.target.value }))}
            placeholder={"Pare o que você está fazendo. (2s)\nRespire fundo pelo nariz. (4s)\nSolte o ar devagar."}
          />
          <p className="text-xs text-muted-foreground">
            Use marcações como <code>(4s)</code> para indicar pausas. Elas não são faladas — viram
            intervalo de silêncio na timeline.
          </p>
        </div>

        <Button onClick={submit} disabled={busy} className="rounded-full">
          {busy ? "Gerando áudio e timeline…" : "Gerar Atividade"}
        </Button>
      </Card>
    </div>
  );
}

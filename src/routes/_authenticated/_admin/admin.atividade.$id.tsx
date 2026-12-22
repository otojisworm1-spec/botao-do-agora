import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { accentsFor } from "@/lib/accents";
import { PLAYBACK_SPEEDS, resolvePlaybackRate } from "@/lib/audio-player";
import {
  adminGetActivity,
  adminUpdateActivity,
  adminUpdateTimeline,
  adminDuplicateActivity,
  adminRegenerateAudio,
  adminTranslateText,
  adminCreateTranslatedActivity,
  adminListCategories,
  adminListLanguages,
} from "@/lib/admin-activities.functions";
import { adminListSubcategories } from "@/lib/admin-flows.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/atividade/$id")({
  head: () => ({ meta: [{ title: "Editar atividade — Painel Botão do Agora" }] }),
  component: ActivityEditor,
});

type Segment = { text: string; start: number; end: number };

function ActivityEditor() {
  const { id } = Route.useParams();
  const get = useServerFn(adminGetActivity);
  const update = useServerFn(adminUpdateActivity);
  const saveTimeline = useServerFn(adminUpdateTimeline);
  const duplicate = useServerFn(adminDuplicateActivity);
  const regenerate = useServerFn(adminRegenerateAudio);
  const translate = useServerFn(adminTranslateText);
  const createTranslated = useServerFn(adminCreateTranslatedActivity);
  const cats = useServerFn(adminListCategories);
  const langs = useServerFn(adminListLanguages);
  const listSubs = useServerFn(adminListSubcategories);

  const qc = useQueryClient();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-activity", id],
    queryFn: () => get({ data: { id } }),
  });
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
    sentence_pause_ms: 400,
    playback_speed: 1,
    text: "",
  });
  const [original, setOriginal] = useState({
    language: "pt-BR",
    voice_gender: "female",
    accent: "br",
    speed: 0.9,
    sentence_pause_ms: 400,
  });
  const [segments, setSegments] = useState<Segment[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [translation, setTranslation] = useState<{
    open: boolean;
    target: string;
    title: string;
    text: string;
  }>({ open: false, target: "en-US", title: "", text: "" });

  useEffect(() => {
    if (!data?.activity) return;
    const a = data.activity as any;
    const accent = a.accent ?? accentsFor(a.language)[0].code;
    const speed = a.speed != null ? Number(a.speed) : 0.9;
    const pause = a.sentence_pause_ms ?? 400;
    setForm({
      title: a.title,
      category: a.category,
      subcategory_id: a.subcategory_id ?? "",
      language: a.language,
      accent,
      voice_gender: a.voice_gender,
      speed,
      sentence_pause_ms: pause,
      playback_speed: a.playback_speed != null ? Number(a.playback_speed) : 1,
      text: a.text,
    });
    setOriginal({
      language: a.language,
      voice_gender: a.voice_gender,
      accent,
      speed,
      sentence_pause_ms: pause,
    });
    setSegments((a.timeline_json?.segments ?? []) as Segment[]);
  }, [data]);

  if (isLoading || !data?.activity) return <p className="text-muted-foreground">Carregando…</p>;
  const activity = data.activity as any;
  const accentOptions = accentsFor(form.language);
  const voiceChanged =
    form.language !== original.language ||
    form.voice_gender !== original.voice_gender ||
    form.accent !== original.accent ||
    form.speed !== original.speed ||
    form.sentence_pause_ms !== original.sentence_pause_ms;

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Algo deu errado.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Editar atividade</h1>
        <div className="flex flex-wrap gap-2">
          <Badge variant={activity.status === "ready" ? "default" : "destructive"}>
            {activity.status}
          </Badge>
          <Badge variant="outline">timeline: {activity.timeline_source}</Badge>
        </div>
      </div>

      {data.audioUrl && (
        <Card className="p-4 space-y-2">
          <Label>Player</Label>
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <audio
            src={data.audioUrl}
            controls
            className="w-full"
            onLoadedMetadata={(e) => {
              const rate = resolvePlaybackRate(form.playback_speed);
              e.currentTarget.defaultPlaybackRate = rate;
              e.currentTarget.playbackRate = rate;
            }}
          />
        </Card>
      )}

      <Card className="p-5 space-y-4">
        <div className="space-y-1.5">
          <Label>Título</Label>
          <Input
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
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
            >
              <option value="">Selecione</option>
              {((subData?.subcategories ?? []) as any[])
                .filter((s) => s.category_code === form.category && s.is_active)
                .map((s) => (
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
              {(langData?.languages ?? []).map((l: any) => (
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
              onChange={(e) =>
                setForm((f) => ({ ...f, playback_speed: Number(e.target.value) }))
              }
            >
              {PLAYBACK_SPEEDS.map((v) => (
                <option key={v} value={v}>
                  {v.toFixed(2)}×
                </option>
              ))}
            </select>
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
          </div>
        </div>


        <div className="space-y-1.5">
          <Label>Texto</Label>
          <Textarea
            rows={10}
            value={form.text}
            onChange={(e) => setForm((f) => ({ ...f, text: e.target.value }))}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            className="rounded-full"
            disabled={busy !== null}
            onClick={() =>
              run("save", async () => {
                await update({ data: { id, ...form } });
                toast.success("Alterações salvas.");
                qc.invalidateQueries({ queryKey: ["admin-activity", id] });
              })
            }
          >
            Salvar informações
          </Button>

          {voiceChanged && (
            <Button
              variant="secondary"
              className="rounded-full"
              disabled={busy !== null}
              onClick={() =>
                run("regen", async () => {
                  await update({ data: { id, ...form } });
                  await regenerate({
                    data: {
                      id,
                      language: form.language,
                      accent: form.accent,
                      voice_gender: form.voice_gender,
                      speed: form.speed,
                      sentence_pause_ms: form.sentence_pause_ms,
                    },
                  });

                  toast.success("Novo áudio e nova timeline gerados.");
                  qc.invalidateQueries({ queryKey: ["admin-activity", id] });
                })
              }
            >
              {busy === "regen" ? "Gerando…" : "Gerar Novo Áudio"}
            </Button>
          )}

          <Button
            variant="outline"
            className="rounded-full"
            disabled={busy !== null}
            onClick={() =>
              run("dup", async () => {
                const res = await duplicate({ data: { id } });
                toast.success("Cópia criada.");
                navigate({ to: "/admin/atividade/$id", params: { id: res.id } });
              })
            }
          >
            Duplicar Atividade
          </Button>

          <Button
            variant="outline"
            className="rounded-full"
            disabled={busy !== null}
            onClick={() => setTranslation((t) => ({ ...t, open: true }))}
          >
            Traduzir e Gerar Nova Versão
          </Button>

          <Button
            variant="outline"
            className="rounded-full"
            disabled={!data.audioUrl || segments.length === 0}
            onClick={() => setPreviewOpen(true)}
          >
            Visualizar Atividade
          </Button>
        </div>
      </Card>

      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Timeline</h2>
          <Button
            size="sm"
            variant="secondary"
            disabled={busy !== null}
            onClick={() =>
              run("timeline", async () => {
                await saveTimeline({ data: { id, segments } });
                toast.success("Timeline atualizada (áudio inalterado).");
                qc.invalidateQueries({ queryKey: ["admin-activity", id] });
              })
            }
          >
            Atualizar Timeline
          </Button>
        </div>

        <div className="space-y-2">
          {segments.map((s, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_90px_90px_90px] items-end">
              <div className="space-y-1">
                {i === 0 && <Label className="text-xs">Texto</Label>}
                <Input
                  value={s.text}
                  onChange={(e) =>
                    setSegments((arr) =>
                      arr.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)),
                    )
                  }
                />
              </div>
              <div className="space-y-1">
                {i === 0 && <Label className="text-xs">Início</Label>}
                <Input
                  type="number"
                  step="0.01"
                  value={s.start}
                  onChange={(e) =>
                    setSegments((arr) =>
                      arr.map((x, j) => (j === i ? { ...x, start: Number(e.target.value) } : x)),
                    )
                  }
                />
              </div>
              <div className="space-y-1">
                {i === 0 && <Label className="text-xs">Duração</Label>}
                <Input
                  type="number"
                  step="0.01"
                  value={Math.round((s.end - s.start) * 100) / 100}
                  onChange={(e) =>
                    setSegments((arr) =>
                      arr.map((x, j) =>
                        j === i ? { ...x, end: x.start + Number(e.target.value) } : x,
                      ),
                    )
                  }
                />
              </div>
              <div className="space-y-1">
                {i === 0 && <Label className="text-xs">Fim</Label>}
                <Input
                  type="number"
                  step="0.01"
                  value={s.end}
                  onChange={(e) =>
                    setSegments((arr) =>
                      arr.map((x, j) => (j === i ? { ...x, end: Number(e.target.value) } : x)),
                    )
                  }
                />
              </div>
            </div>
          ))}
          {segments.length === 0 && (
            <p className="text-sm text-muted-foreground">Sem timeline gerada.</p>
          )}
        </div>
      </Card>

      <PreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={form.title}
        audioUrl={data.audioUrl}
        segments={segments}
        playbackSpeed={form.playback_speed}
      />

      <Dialog
        open={translation.open}
        onOpenChange={(v) => setTranslation((t) => ({ ...t, open: v }))}
      >
        <DialogContent className="max-w-2xl bg-background">
          <DialogHeader>
            <DialogTitle>Traduzir e gerar nova versão</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Idioma destino</Label>
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={translation.target}
                onChange={(e) => setTranslation((t) => ({ ...t, target: e.target.value }))}
              >
                {(langData?.languages ?? [])
                  .filter((l: any) => l.code !== form.language)
                  .map((l: any) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
              </select>
            </div>

            <Button
              variant="secondary"
              disabled={busy !== null}
              onClick={() =>
                run("translate", async () => {
                  const res = await translate({
                    data: { id, targetLanguage: translation.target },
                  });
                  setTranslation((t) => ({ ...t, title: res.title, text: res.text }));
                  toast.success("Tradução pronta para revisão.");
                })
              }
            >
              {busy === "translate" ? "Traduzindo…" : "Traduzir com IA"}
            </Button>

            {translation.text && (
              <>
                <div className="space-y-1.5">
                  <Label>Título traduzido</Label>
                  <Input
                    value={translation.title}
                    onChange={(e) => setTranslation((t) => ({ ...t, title: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Texto traduzido (revise antes de confirmar)</Label>
                  <Textarea
                    rows={12}
                    value={translation.text}
                    onChange={(e) => setTranslation((t) => ({ ...t, text: e.target.value }))}
                  />
                </div>
                <Button
                  className="rounded-full"
                  disabled={busy !== null}
                  onClick={() =>
                    run("create-translated", async () => {
                      const res = await createTranslated({
                        data: {
                          sourceId: id,
                          title: translation.title,
                          text: translation.text,
                          language: translation.target,
                          voice_gender: form.voice_gender,
                        },
                      });
                      toast.success("Nova versão criada com áudio e timeline.");
                      setTranslation({ open: false, target: "en-US", title: "", text: "" });
                      navigate({ to: "/admin/atividade/$id", params: { id: res.id } });
                    })
                  }
                >
                  {busy === "create-translated" ? "Gerando…" : "Confirmar e gerar áudio"}
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Same playback rules as the app: audio + timeline_json only. */
function PreviewDialog({
  open,
  onOpenChange,
  title,
  audioUrl,
  segments,
  playbackSpeed,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  audioUrl: string | null;
  segments: Segment[];
  playbackSpeed?: number | null;
}) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!open) return;
    setCurrent(0);
    const el = ref.current;
    if (!el) return;
    el.currentTime = 0;
    const rate = resolvePlaybackRate(playbackSpeed);
    el.defaultPlaybackRate = rate;
    el.playbackRate = rate;
    el.play().catch(() => {});
  }, [open, playbackSpeed]);

  if (!audioUrl) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) ref.current?.pause();
        onOpenChange(v);
      }}
    >
      <DialogContent className="max-w-xl bg-background">
        <DialogHeader>
          <DialogTitle className="pr-10">{title}</DialogTitle>
        </DialogHeader>
        <div className="flex min-h-32 items-center justify-center">
          <p key={current} className="text-center text-lg leading-relaxed text-foreground">
            {segments[current]?.text ?? ""}
          </p>
        </div>
        {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
        <audio
          ref={ref}
          src={audioUrl}
          controls
          className="w-full"
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            let idx = 0;
            for (let i = 0; i < segments.length; i++) if (t >= segments[i].start - 0.05) idx = i;
            setCurrent(idx);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

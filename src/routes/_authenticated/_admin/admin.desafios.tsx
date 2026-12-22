import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  adminGetChallenge,
  adminSaveChallenge,
  adminChallengeStats,
} from "@/lib/admin-challenges.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/desafios")({
  head: () => ({ meta: [{ title: "Desafios — Painel Botão do Agora" }] }),
  component: AdminChallenges,
});

type Day = {
  id: string;
  day_number: number;
  title: string;
  flow_id: string | null;
};

function AdminChallenges() {
  const get = useServerFn(adminGetChallenge);
  const save = useServerFn(adminSaveChallenge);
  const stats = useServerFn(adminChallengeStats);
  const qc = useQueryClient();

  const { data } = useQuery({ queryKey: ["admin-challenge"], queryFn: () => get() });
  const { data: statData } = useQuery({ queryKey: ["admin-challenge-stats"], queryFn: () => stats() });

  const [form, setForm] = useState({ name: "", description: "", is_active: true });
  const [days, setDays] = useState<Day[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const c = data?.challenge as any;
    if (!c) return;
    setForm({ name: c.name, description: c.description ?? "", is_active: c.is_active });
    setDays((data?.days ?? []) as unknown as Day[]);
  }, [data]);

  const flows = (data?.flows ?? []) as { id: string; name: string; is_active: boolean }[];

  const submit = async () => {
    const c = data?.challenge as any;
    if (!c) return;
    setSaving(true);
    try {
      await save({
        data: {
          id: c.id,
          name: form.name,
          description: form.description || null,
          is_active: form.is_active,
          days: days.map((d) => ({
            id: d.id,
            title: d.title,
            flow_id: d.flow_id,
          })),
        },
      });
      toast.success("Desafio salvo.");
      qc.invalidateQueries({ queryKey: ["admin-challenge"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não consegui salvar.");
    } finally {
      setSaving(false);
    }
  };

  const s = statData;
  const rate = (a = 0, b = 0) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-semibold">Desafios</h1>

      <Card className="grid gap-4 p-5 sm:grid-cols-3">
        <Stat label="Convites exibidos" value={s?.shown ?? 0} />
        <Stat label="Convites aceitos" value={`${s?.accepted ?? 0} (${rate(s?.accepted, s?.shown)})`} />
        <Stat label="Convites recusados" value={s?.declined ?? 0} />
        <Stat label="Desafios iniciados" value={s?.started ?? 0} />
        <Stat label="Concluídos" value={`${s?.completed ?? 0} (${rate(s?.completed, s?.started)})`} />
      </Card>

      {!data?.challenge && <p className="text-sm text-muted-foreground">Nenhum desafio cadastrado.</p>}

      {data?.challenge && (
        <>
          <Card className="space-y-4 p-5">
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-primary"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              />
              Ativo
            </label>
          </Card>

          <Card className="space-y-3 p-5">
            <div>
              <h2 className="font-medium">Missões diárias</h2>
              <p className="text-xs text-muted-foreground">
                Cada dia usa um fluxo de atividades já existente (Admin → Fluxos).
              </p>
            </div>
            {days.map((d, i) => (
              <div key={d.id} className="grid items-center gap-2 rounded-lg border border-border p-2 sm:grid-cols-[40px_1fr_1fr]">
                <span className="text-sm text-muted-foreground">Dia {d.day_number}</span>
                <Input
                  value={d.title}
                  onChange={(e) =>
                    setDays((arr) => arr.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))
                  }
                />
                <select
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                  value={d.flow_id ?? ""}
                  onChange={(e) =>
                    setDays((arr) =>
                      arr.map((x, j) => (j === i ? { ...x, flow_id: e.target.value || null } : x)),
                    )
                  }
                >
                  <option value="">— sem fluxo —</option>
                  {flows.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                      {f.is_active ? "" : " (inativo)"}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </Card>

          <Button className="rounded-full" disabled={saving} onClick={submit}>
            {saving ? "Salvando…" : "Salvar desafio"}
          </Button>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

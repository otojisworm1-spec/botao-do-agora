import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  adminGetInterval,
  adminListIntervals,
  adminSaveInterval,
  adminSaveIntervalSubcategory,
} from "@/lib/admin-intervals.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/intervalo/$id")({
  head: () => ({ meta: [{ title: "Editor de intervalo — Painel Botão do Agora" }] }),
  component: IntervalEditor,
});

function IntervalEditor() {
  const { id } = Route.useParams();
  const isNew = id === "novo";

  const get = useServerFn(adminGetInterval);
  const save = useServerFn(adminSaveInterval);
  const list = useServerFn(adminListIntervals);
  const saveSub = useServerFn(adminSaveIntervalSubcategory);

  const qc = useQueryClient();
  const navigate = useNavigate();

  const { data: listData } = useQuery({ queryKey: ["admin-intervals"], queryFn: () => list() });
  const { data } = useQuery({
    queryKey: ["admin-interval", id],
    queryFn: () => get({ data: { id } }),
    enabled: !isNew,
  });

  const subs = (listData?.subcategories ?? []) as { id: string; label: string }[];

  const [form, setForm] = useState({
    internal_name: "",
    display_text: "",
    subcategory_id: "",
    duration_seconds: 10,
    is_active: true,
  });
  const [newSub, setNewSub] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const row = data?.interval as any;
    if (!row) return;
    setForm({
      internal_name: row.internal_name,
      display_text: row.display_text ?? "",
      subcategory_id: row.subcategory_id ?? "",
      duration_seconds: row.duration_seconds,
      is_active: row.is_active,
    });
  }, [data]);

  useEffect(() => {
    if (isNew && !form.subcategory_id && subs.length) {
      setForm((f) => ({ ...f, subcategory_id: subs[0].id }));
    }
  }, [subs, isNew]); // eslint-disable-line react-hooks/exhaustive-deps

  const createSub = async () => {
    if (!newSub.trim()) return;
    const { id: subId } = await saveSub({ data: { label: newSub.trim() } });
    setNewSub("");
    await qc.invalidateQueries({ queryKey: ["admin-intervals"] });
    setForm((f) => ({ ...f, subcategory_id: subId }));
    toast.success("Subcategoria criada.");
  };

  const submit = async () => {
    if (!form.internal_name.trim()) return toast.error("Dê um nome interno ao intervalo.");
    if (!form.subcategory_id) return toast.error("Selecione uma subcategoria.");
    const duration = Number(form.duration_seconds);
    if (!Number.isInteger(duration) || duration < 1 || duration > 99)
      return toast.error("A duração deve ser um número inteiro entre 1 e 99 segundos.");

    setSaving(true);
    try {
      await save({
        data: {
          id: isNew ? undefined : id,
          internal_name: form.internal_name.trim(),
          display_text: form.display_text.trim(),
          subcategory_id: form.subcategory_id,
          duration_seconds: duration,
          is_active: form.is_active,
        },
      });
      qc.invalidateQueries({ queryKey: ["admin-intervals"] });
      toast.success("Intervalo salvo.");
      navigate({ to: "/admin/intervalos" });
    } catch (e: any) {
      toast.error(e?.message ?? "Não foi possível salvar o intervalo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <h1 className="text-2xl font-semibold">{isNew ? "Novo intervalo" : "Editar intervalo"}</h1>

      <Card className="p-5 space-y-4">
        <div className="space-y-1.5">
          <Label>Nome interno</Label>
          <Input
            value={form.internal_name}
            onChange={(e) => setForm((f) => ({ ...f, internal_name: e.target.value }))}
            placeholder="Ex.: Pausa curta entre respirações"
          />
        </div>

        <div className="space-y-1.5">
          <Label>Texto exibido ao usuário</Label>
          <Textarea
            rows={3}
            value={form.display_text}
            onChange={(e) => setForm((f) => ({ ...f, display_text: e.target.value }))}
            placeholder="Ex.: Respire no seu ritmo"
          />
        </div>

        <div className="space-y-1.5">
          <Label>Subcategoria (Intervalo)</Label>
          <select
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            value={form.subcategory_id}
            onChange={(e) => setForm((f) => ({ ...f, subcategory_id: e.target.value }))}
          >
            <option value="">Selecione…</option>
            {subs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2 pt-2">
            <Input
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
              placeholder="Criar nova subcategoria"
            />
            <Button type="button" variant="secondary" onClick={createSub}>
              Criar
            </Button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Duração (segundos, 1 a 99)</Label>
          <Input
            type="number"
            min={1}
            max={99}
            step={1}
            value={form.duration_seconds}
            onChange={(e) =>
              setForm((f) => ({ ...f, duration_seconds: Math.trunc(Number(e.target.value)) || 0 }))
            }
            className="max-w-32"
          />
        </div>

        <div className="flex items-center gap-3">
          <Switch
            checked={form.is_active}
            onCheckedChange={(v) => setForm((f) => ({ ...f, is_active: v }))}
          />
          <Label>Ativo</Label>
        </div>

        <div className="flex gap-2 pt-2">
          <Button onClick={submit} disabled={saving} className="rounded-full px-6">
            {saving ? "Salvando…" : "Salvar intervalo"}
          </Button>
          <Button variant="ghost" onClick={() => navigate({ to: "/admin/intervalos" })}>
            Cancelar
          </Button>
        </div>
      </Card>
    </div>
  );
}

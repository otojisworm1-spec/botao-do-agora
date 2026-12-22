import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  adminGetFlow,
  adminSaveFlow,
  adminListSubcategories,
  adminSubcategoryStats,
  adminListSelectableItems,
} from "@/lib/admin-flows.functions";
import { adminListCategories } from "@/lib/admin-activities.functions";
import { adminIntervalStats } from "@/lib/admin-intervals.functions";

const INTERVAL_CATEGORY = "intervalo";

export const Route = createFileRoute("/_authenticated/_admin/admin/fluxo/$id")({
  head: () => ({ meta: [{ title: "Editor de fluxo — Painel Botão do Agora" }] }),
  component: FlowEditor,
});

type Sub = {
  id: string;
  category_code: string;
  code: string;
  label: string;
  sort_order: number;
  is_active: boolean;
};

/** `fixed_item_id: ""` means "Aleatório" — the default for every step. */
type Step = {
  uid: string;
  category_code: string;
  subcategory_id: string;
  fixed_item_id: string;
};

type Selectable = { id: string; label: string };

const uid = () => Math.random().toString(36).slice(2);

function FlowEditor() {
  const { id } = Route.useParams();
  const isNew = id === "novo";

  const get = useServerFn(adminGetFlow);
  const save = useServerFn(adminSaveFlow);
  const listSubs = useServerFn(adminListSubcategories);
  const listCats = useServerFn(adminListCategories);
  const stats = useServerFn(adminSubcategoryStats);
  const intervalStats = useServerFn(adminIntervalStats);
  const listItems = useServerFn(adminListSelectableItems);

  const qc = useQueryClient();
  const navigate = useNavigate();

  const { data: flowData } = useQuery({
    queryKey: ["admin-flow", id],
    queryFn: () => get({ data: { id } }),
    enabled: !isNew,
  });
  const { data: subData } = useQuery({ queryKey: ["admin-subs"], queryFn: () => listSubs() });
  const { data: catData } = useQuery({ queryKey: ["admin-cats"], queryFn: () => listCats() });
  const { data: statData } = useQuery({ queryKey: ["admin-sub-stats"], queryFn: () => stats() });
  const { data: intervalStatData } = useQuery({
    queryKey: ["admin-interval-stats"],
    queryFn: () => intervalStats(),
  });
  const { data: itemData } = useQuery({
    queryKey: ["admin-selectable-items"],
    queryFn: () => listItems(),
  });

  const subs = ((subData?.subcategories ?? []) as Sub[]).filter((s) => s.is_active);
  const cats = (catData?.categories ?? []) as any[];

  const [form, setForm] = useState({
    name: "",
    category_code: "",
    subcategory_id: "",
    is_active: true,
    is_premium: true,
    required_plan: "premium" as "free" | "plus" | "premium",
    sort_order: 0,
  });
  const [steps, setSteps] = useState<Step[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!flowData?.flow) return;
    const f = flowData.flow as any;
    setForm({
      name: f.name,
      category_code: f.category_code,
      subcategory_id: f.subcategory_id ?? "",
      is_active: f.is_active,
      is_premium: f.is_premium,
      required_plan: (f.required_plan as "free" | "plus" | "premium") ?? (f.is_premium ? "plus" : "free"),
      sort_order: f.sort_order ?? 0,
    });
    setSteps(
      (flowData.steps as any[]).map((s) => ({
        uid: uid(),
        category_code: s.category_code,
        subcategory_id: s.subcategory_id,
        fixed_item_id: s.fixed_item_id ?? "",
      })),
    );
  }, [flowData]);

  useEffect(() => {
    if (isNew && !form.category_code && cats.length) {
      const first = cats.find((c: any) => c.is_public !== false) ?? cats[0];
      setForm((f) => ({ ...f, category_code: first.code }));
    }
  }, [cats, isNew]); // eslint-disable-line react-hooks/exhaustive-deps

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setSteps((arr) => {
      const from = arr.findIndex((s) => s.uid === active.id);
      const to = arr.findIndex((s) => s.uid === over.id);
      return arrayMove(arr, from, to);
    });
  };

  const addStep = () => {
    const first = subs[0];
    if (!first) return toast.error("Crie subcategorias antes de montar o fluxo.");
    setSteps((arr) => [
      ...arr,
      { uid: uid(), category_code: first.category_code, subcategory_id: first.id, fixed_item_id: "" },
    ]);
  };

  const submit = async () => {
    if (!form.name.trim()) return toast.error("Dê um nome ao fluxo.");
    if (steps.length === 0) return toast.error("Adicione ao menos uma etapa.");
    setSaving(true);
    try {
      const res = await save({
        data: {
          id: isNew ? undefined : id,
          name: form.name,
          category_code: form.category_code,
          subcategory_id: form.subcategory_id || null,
          is_active: form.is_active,
          is_premium: form.is_premium,
          required_plan: form.required_plan,
          sort_order: form.sort_order,
          steps: steps.map((s) => ({
            category_code: s.category_code,
            subcategory_id: s.subcategory_id,
            selection_mode: "random_cycle",
            fixed_item_id: s.fixed_item_id || null,
            step_type:
              s.category_code === INTERVAL_CATEGORY
                ? ("interval" as const)
                : s.category_code === "pdf"
                  ? ("pdf" as const)
                  : ("activity" as const),
          })),
        },
      });
      toast.success("Fluxo salvo.");
      qc.invalidateQueries({ queryKey: ["admin-flows"] });
      qc.invalidateQueries({ queryKey: ["admin-flow", id] });
      qc.invalidateQueries({ queryKey: ["menu"] });
      if (isNew) navigate({ to: "/admin/fluxo/$id", params: { id: (res as any).id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não consegui salvar.");
    } finally {
      setSaving(false);
    }
  };

  const publicSubs = subs.filter((s) => s.category_code === form.category_code);

  return (
    <div className="space-y-5 max-w-3xl">
      <h1 className="text-2xl font-semibold">{isNew ? "Novo fluxo" : "Editar fluxo"}</h1>

      <Card className="p-5 space-y-4">
        <div className="space-y-1.5">
          <Label>Nome do fluxo</Label>
          <Input
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Regulação de Ansiedade"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Categoria (menu)</Label>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={form.category_code}
              onChange={(e) =>
                setForm((f) => ({ ...f, category_code: e.target.value, subcategory_id: "" }))
              }
            >
              {cats.map((c: any) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                  {c.is_public === false ? " (interna)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Subcategoria (item do menu)</Label>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={form.subcategory_id}
              onChange={(e) => setForm((f) => ({ ...f, subcategory_id: e.target.value }))}
            >
              <option value="">— nenhuma —</option>
              {publicSubs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Ordem</Label>
            <Input
              type="number"
              value={form.sort_order}
              onChange={(e) => setForm((f) => ({ ...f, sort_order: Number(e.target.value) || 0 }))}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-primary"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
            />
            Ativo
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-primary"
              checked={form.is_premium}
              onChange={(e) => setForm((f) => ({ ...f, is_premium: e.target.checked }))}
            />
            Exclusivo Premium
          </label>
          <label className="flex items-center gap-2 text-sm">
            Plano mínimo
            <select
              className="rounded-md border border-border bg-background px-2 py-1 text-sm"
              value={form.required_plan}
              onChange={(e) =>
                setForm((f) => ({ ...f, required_plan: e.target.value as "free" | "plus" | "premium" }))
              }
            >
              <option value="free">Free</option>
              <option value="premium">Premium</option>
            </select>
          </label>
        </div>
      </Card>

      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-medium">Etapas do fluxo</h2>
            <p className="text-xs text-muted-foreground">
              Arraste para reordenar. Cada etapa sorteia uma atividade da subcategoria escolhida,
              sem repetir para o mesmo usuário até fechar o ciclo.
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={addStep}>
            Adicionar etapa
          </Button>
        </div>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={steps.map((s) => s.uid)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {steps.map((s, i) => (
                <StepRow
                  key={s.uid}
                  index={i}
                  step={s}
                  cats={cats}
                  subs={subs}
                  counts={statData?.counts ?? {}}
                  intervalCounts={intervalStatData?.counts ?? {}}
                  activityItems={itemData?.activities ?? {}}
                  intervalItems={itemData?.intervals ?? {}}

                  onChange={(patch) =>
                    setSteps((arr) => arr.map((x, j) => (j === i ? { ...x, ...patch } : x)))
                  }
                  onRemove={() => setSteps((arr) => arr.filter((_, j) => j !== i))}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>

        {steps.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhuma etapa ainda.</p>
        )}
      </Card>

      <Button className="rounded-full" disabled={saving} onClick={submit}>
        {saving ? "Salvando…" : "Salvar fluxo"}
      </Button>
    </div>
  );
}

function StepRow({
  index,
  step,
  cats,
  subs,
  counts,
  intervalCounts,
  activityItems,
  intervalItems,
  onChange,
  onRemove,
}: {
  index: number;
  step: Step;
  cats: any[];
  subs: Sub[];
  counts: Record<string, number>;
  intervalCounts: Record<string, number>;
  activityItems: Record<string, Selectable[]>;
  intervalItems: Record<string, Selectable[]>;
  onChange: (patch: Partial<Step>) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: step.uid,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  const stepSubs = subs.filter((s) => s.category_code === step.category_code);
  const isInterval = step.category_code === INTERVAL_CATEGORY;
  const items =
    (isInterval ? intervalItems[step.subcategory_id] : activityItems[step.subcategory_id]) ?? [];
  const available = isInterval
    ? (intervalCounts[step.subcategory_id] ?? 0)
    : (counts[step.subcategory_id] ?? 0);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="grid gap-2 sm:grid-cols-[auto_28px_1fr_1fr_1fr_auto_auto] items-center rounded-lg border border-border bg-card p-2"
    >
      <button
        type="button"
        aria-label="Reordenar etapa"
        className="cursor-grab text-muted-foreground"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <span className="text-sm text-muted-foreground">{index + 1}</span>
      <select
        className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
        value={step.category_code}
        onChange={(e) => {
          const category_code = e.target.value;
          const first = subs.find((s) => s.category_code === category_code);
          onChange({ category_code, subcategory_id: first?.id ?? "", fixed_item_id: "" });
        }}
      >
        {cats.map((c: any) => (
          <option key={c.code} value={c.code}>
            {c.label}
          </option>
        ))}
      </select>
      <select
        className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
        value={step.subcategory_id}
        onChange={(e) => onChange({ subcategory_id: e.target.value, fixed_item_id: "" })}
      >
        {stepSubs.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
      <select
        className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
        value={step.fixed_item_id}
        onChange={(e) => onChange({ fixed_item_id: e.target.value })}
      >
        <option value="">Aleatório (padrão)</option>
        {items.map((it) => (
          <option key={it.id} value={it.id}>
            {it.label}
          </option>
        ))}
      </select>
      <div className="flex items-center gap-2">
        {isInterval && <Badge variant="secondary">Intervalo</Badge>}
        {step.category_code === "pdf" && <Badge variant="secondary">PDF</Badge>}
        {step.fixed_item_id ? (
          <Badge variant="outline">Fixo</Badge>
        ) : (
          <Badge variant={available > 0 ? "outline" : "destructive"}>
            {available} {isInterval ? "intervalo(s)" : step.category_code === "pdf" ? "PDF(s)" : "áudio(s)"}
          </Badge>
        )}
      </div>
      <Button size="icon" variant="ghost" onClick={onRemove} aria-label="Remover etapa">
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

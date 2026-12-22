import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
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
import { GripVertical, ChevronDown, ChevronRight, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { MENU_ICON_NAMES, resolveMenuIcon } from "@/lib/menu-icons";
import {
  adminMenuTree,
  adminSaveMenuCategory,
  adminReorderMenuCategories,
  adminDeleteMenuCategory,
  adminSaveMenuSubcategory,
  adminReorderMenuSubcategories,
  adminDeleteMenuSubcategory,
  adminSaveMenuSystemItem,
  adminReorderMenuSystemItems,
} from "@/lib/admin-menu.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/menu")({
  head: () => ({
    meta: [
      { title: "Gerenciamento do Menu — Botão do Agora" },
      {
        name: "description",
        content: "Crie, ordene e configure as categorias e subcategorias do menu do aplicativo.",
      },
    ],
  }),
  component: MenuManager,
});

type Category = {
  id: string;
  code: string;
  label: string;
  icon: string | null;
  sort_order: number;
  is_public: boolean;
  is_clickable: boolean;
};
type Sub = {
  id: string;
  category_id: string | null;
  category_code: string;
  label: string;
  sort_order: number;
  is_active: boolean;
  is_visible: boolean;
  is_clickable: boolean;
};
type SystemItem = {
  id: string;
  key: string;
  label: string;
  icon: string | null;
  sort_order: number;
  is_visible: boolean;
  is_clickable: boolean;
  requires_premium: boolean;
  required_plan?: string | null;
};

function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const Current = resolveMenuIcon(value);
  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen((v) => !v)}>
        <Current className="h-4 w-4 mr-2" /> Ícone
      </Button>
      {open && (
        <div className="grid grid-cols-8 gap-1 rounded-lg border border-border p-2 max-h-40 overflow-y-auto">
          {MENU_ICON_NAMES.map((name) => {
            const Icon = resolveMenuIcon(name);
            return (
              <button
                key={name}
                type="button"
                title={name}
                onClick={() => { onChange(name); setOpen(false); }}
                className={`flex h-8 w-8 items-center justify-center rounded-md hover:bg-accent ${
                  name === value ? "bg-primary text-primary-foreground" : ""
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      <Switch checked={checked} onCheckedChange={onChange} />
      {label}
    </label>
  );
}

function SortableRow({ id, children }: { id: string; children: (handle: React.ReactNode) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 }}
    >
      {children(
        <button type="button" className="cursor-grab touch-none text-muted-foreground" {...attributes} {...listeners} aria-label="Arrastar">
          <GripVertical className="h-4 w-4" />
        </button>,
      )}
    </div>
  );
}

function MenuManager() {
  const tree = useServerFn(adminMenuTree);
  const saveCat = useServerFn(adminSaveMenuCategory);
  const reorderCats = useServerFn(adminReorderMenuCategories);
  const deleteCat = useServerFn(adminDeleteMenuCategory);
  const reorderSystem = useServerFn(adminReorderMenuSystemItems);
  const qc = useQueryClient();

  const { data } = useQuery({ queryKey: ["admin-menu"], queryFn: () => tree() });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-menu"] });
    qc.invalidateQueries({ queryKey: ["menu"] });
  };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const categories = (data?.categories ?? []) as Category[];
  const subs = (data?.subcategories ?? []) as Sub[];
  const systemItems = (data?.systemItems ?? []) as SystemItem[];
  const flowsBySub = new Set(
    ((data?.flows ?? []) as { subcategory_id: string | null }[])
      .map((f) => f.subcategory_id)
      .filter(Boolean) as string[],
  );

  const [newCat, setNewCat] = useState({ label: "", icon: "sparkles" });

  const onCategoryDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const ids = categories.map((c) => c.id);
    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    await reorderCats({ data: { ids: next } });
    refresh();
  };

  const onSystemDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const ids = systemItems.map((s) => s.id);
    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    await reorderSystem({ data: { ids: next } });
    refresh();
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Gerenciamento do Menu</h1>
        <p className="text-sm text-muted-foreground">
          Tudo que aparece no menu do aplicativo vem daqui. Arraste para reordenar.
        </p>
      </header>

      <Card className="p-5 space-y-3">
        <h2 className="font-medium">Nova categoria</h2>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] items-end">
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input
              value={newCat.label}
              onChange={(e) => setNewCat((d) => ({ ...d, label: e.target.value }))}
              placeholder="Respiração"
            />
          </div>
          <IconPicker value={newCat.icon} onChange={(icon) => setNewCat((d) => ({ ...d, icon }))} />
          <Button
            onClick={async () => {
              if (!newCat.label.trim()) return toast.error("Informe o nome da categoria.");
              await saveCat({
                data: { label: newCat.label.trim(), icon: newCat.icon, sort_order: categories.length },
              });
              setNewCat({ label: "", icon: "sparkles" });
              toast.success("Categoria criada.");
              refresh();
            }}
          >
            <Plus className="h-4 w-4 mr-1" /> Criar
          </Button>
        </div>
      </Card>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onCategoryDragEnd}>
        <SortableContext items={categories.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-3">
            {categories.map((c) => (
              <SortableRow key={c.id} id={c.id}>
                {(handle) => (
                  <CategoryCard
                    handle={handle}
                    category={c}
                    subcategories={subs.filter((s) =>
                      s.category_id ? s.category_id === c.id : s.category_code === c.code,
                    )}
                    flowsBySub={flowsBySub}
                    onChanged={refresh}
                    saveCat={saveCat}
                    deleteCat={deleteCat}
                    sensors={sensors}
                  />
                )}
              </SortableRow>
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <div className="space-y-3">
        <h2 className="text-lg font-medium">Itens do sistema</h2>
        <p className="text-sm text-muted-foreground">
          Apontam para telas do aplicativo. Podem ser renomeados, reordenados e ocultados.
        </p>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onSystemDragEnd}>
          <SortableContext items={systemItems.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {systemItems.map((s) => (
                <SortableRow key={s.id} id={s.id}>
                  {(handle) => <SystemRow handle={handle} item={s} onChanged={refresh} />}
                </SortableRow>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
}

function CategoryCard({
  handle,
  category,
  subcategories,
  flowsBySub,
  onChanged,
  saveCat,
  deleteCat,
  sensors,
}: {
  handle: React.ReactNode;
  category: Category;
  subcategories: Sub[];
  flowsBySub: Set<string>;
  onChanged: () => void;
  saveCat: (a: any) => Promise<any>;
  deleteCat: (a: any) => Promise<any>;
  sensors: ReturnType<typeof useSensors>;
}) {
  const saveSub = useServerFn(adminSaveMenuSubcategory);
  const deleteSub = useServerFn(adminDeleteMenuSubcategory);
  const reorderSubs = useServerFn(adminReorderMenuSubcategories);

  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(category.label);
  const [icon, setIcon] = useState(category.icon ?? "sparkles");
  const [isPublic, setIsPublic] = useState(category.is_public);
  const [isClickable, setIsClickable] = useState(category.is_clickable);
  const [newSub, setNewSub] = useState("");

  const Icon = resolveMenuIcon(icon);

  const onSubDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const ids = subcategories.map((s) => s.id);
    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    await reorderSubs({ data: { ids: next } });
    onChanged();
  };

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center gap-3">
        {handle}
        <button type="button" onClick={() => setOpen((v) => !v)} aria-label="Expandir">
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        <Icon className="h-5 w-5 text-primary shrink-0" />
        <Input value={label} onChange={(e) => setLabel(e.target.value)} className="flex-1" />
        <Button
          variant="secondary"
          size="sm"
          onClick={async () => {
            await saveCat({
              data: {
                id: category.id,
                label,
                icon,
                sort_order: category.sort_order,
                is_public: isPublic,
                is_clickable: isClickable,
              },
            });
            toast.success("Categoria atualizada.");
            onChanged();
          }}
        >
          Salvar
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            if (!confirm(`Excluir a categoria "${category.label}"?`)) return;
            try {
              await deleteCat({ data: { id: category.id } });
              toast.success("Categoria excluída.");
              onChanged();
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
            }
          }}
        >
          Excluir
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-4 pl-11">
        <IconPicker value={icon} onChange={setIcon} />
        <Toggle label="Visível" checked={isPublic} onChange={setIsPublic} />
        <Toggle label="Clicável" checked={isClickable} onChange={setIsClickable} />
        {!isPublic && <Badge variant="outline">oculta</Badge>}
        {!isClickable && <Badge variant="outline">apenas título</Badge>}
        <span className="text-xs text-muted-foreground">{subcategories.length} subcategoria(s)</span>
      </div>

      {open && (
        <div className="pl-9 space-y-2 border-l border-border/60 ml-2">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onSubDragEnd}>
            <SortableContext items={subcategories.map((s) => s.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {subcategories.map((s) => (
                  <SortableRow key={s.id} id={s.id}>
                    {(handle2) => (
                      <SubRow
                        handle={handle2}
                        sub={s}
                        hasFlow={flowsBySub.has(s.id)}
                        onChanged={onChanged}
                        saveSub={saveSub}
                        deleteSub={deleteSub}
                        categoryId={category.id}
                      />
                    )}
                  </SortableRow>
                ))}
              </div>
            </SortableContext>
          </DndContext>
          {subcategories.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma subcategoria ainda.</p>
          )}

          <div className="flex gap-2 pt-1">
            <Input
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
              placeholder="Nova subcategoria"
            />
            <Button
              size="sm"
              onClick={async () => {
                if (!newSub.trim()) return;
                await saveSub({
                  data: {
                    category_id: category.id,
                    label: newSub.trim(),
                    sort_order: subcategories.length,
                  },
                });
                setNewSub("");
                toast.success("Subcategoria criada.");
                onChanged();
              }}
            >
              Adicionar
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function SubRow({
  handle,
  sub,
  hasFlow,
  categoryId,
  onChanged,
  saveSub,
  deleteSub,
}: {
  handle: React.ReactNode;
  sub: Sub;
  hasFlow: boolean;
  categoryId: string;
  onChanged: () => void;
  saveSub: (a: any) => Promise<any>;
  deleteSub: (a: any) => Promise<any>;
}) {
  const [label, setLabel] = useState(sub.label);
  const [active, setActive] = useState(sub.is_active);
  const [visible, setVisible] = useState(sub.is_visible);
  const [clickable, setClickable] = useState(sub.is_clickable);

  return (
    <div className="rounded-lg border border-border/60 p-2 space-y-2">
      <div className="flex items-center gap-2">
        {handle}
        <Input value={label} onChange={(e) => setLabel(e.target.value)} className="flex-1" />
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            await saveSub({
              data: {
                id: sub.id,
                category_id: categoryId,
                label,
                sort_order: sub.sort_order,
                is_active: active,
                is_visible: visible,
                is_clickable: clickable,
              },
            });
            toast.success("Subcategoria atualizada.");
            onChanged();
          }}
        >
          Salvar
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={async () => {
            if (!confirm(`Excluir "${sub.label}"?`)) return;
            try {
              await deleteSub({ data: { id: sub.id } });
              toast.success("Subcategoria excluída.");
              onChanged();
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
            }
          }}
        >
          Excluir
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-4 pl-6">
        <Toggle label="Ativa" checked={active} onChange={setActive} />
        <Toggle label="Visível" checked={visible} onChange={setVisible} />
        <Toggle label="Clicável" checked={clickable} onChange={setClickable} />
        {!hasFlow && <Badge variant="outline">sem fluxo</Badge>}
      </div>
    </div>
  );
}

function SystemRow({
  handle,
  item,
  onChanged,
}: {
  handle: React.ReactNode;
  item: SystemItem;
  onChanged: () => void;
}) {
  const save = useServerFn(adminSaveMenuSystemItem);
  const [label, setLabel] = useState(item.label);
  const [icon, setIcon] = useState(item.icon ?? "sparkles");
  const [visible, setVisible] = useState(item.is_visible);
  const [clickable, setClickable] = useState(item.is_clickable);
  const [premium, setPremium] = useState(item.requires_premium);
  const [requiredPlan, setRequiredPlan] = useState<"free" | "plus" | "premium">(
    (item.required_plan as "free" | "plus" | "premium") ?? (item.requires_premium ? "premium" : "free"),
  );
  const Icon = resolveMenuIcon(icon);

  return (
    <Card className="p-3 space-y-2">
      <div className="flex items-center gap-2">
        {handle}
        <Icon className="h-5 w-5 text-primary shrink-0" />
        <Input value={label} onChange={(e) => setLabel(e.target.value)} className="flex-1" />
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            await save({
              data: {
                id: item.id,
                label,
                icon,
                sort_order: item.sort_order,
                is_visible: visible,
                is_clickable: clickable,
                requires_premium: premium,
                required_plan: requiredPlan,
              },
            });
            toast.success("Item atualizado.");
            onChanged();
          }}
        >
          Salvar
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-4 pl-6">
        <IconPicker value={icon} onChange={setIcon} />
        <Toggle label="Visível" checked={visible} onChange={setVisible} />
        <Toggle label="Clicável" checked={clickable} onChange={setClickable} />
        <Toggle label="Exige premium" checked={premium} onChange={setPremium} />
        <label className="flex items-center gap-2 text-sm">
          Plano mínimo
          <select
            className="rounded-md border border-border bg-background px-2 py-1 text-sm"
            value={requiredPlan}
            onChange={(e) => setRequiredPlan(e.target.value as "free" | "plus" | "premium")}
          >
            <option value="free">Free</option>
            <option value="premium">Premium</option>
          </select>
        </label>
      </div>
    </Card>
  );
}

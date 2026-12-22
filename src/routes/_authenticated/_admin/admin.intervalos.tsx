import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  adminListIntervals,
  adminDeleteInterval,
  adminIntervalUsage,
} from "@/lib/admin-intervals.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/intervalos")({
  head: () => ({ meta: [{ title: "Intervalos — Painel Botão do Agora" }] }),
  component: Intervals,
});

type Interval = {
  id: string;
  internal_name: string;
  display_text: string;
  subcategory_id: string | null;
  duration_seconds: number;
  is_active: boolean;
  sort_order: number;
};

function Intervals() {
  const list = useServerFn(adminListIntervals);
  const remove = useServerFn(adminDeleteInterval);
  const usage = useServerFn(adminIntervalUsage);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [sub, setSub] = useState("");
  const [status, setStatus] = useState("");

  const { data } = useQuery({ queryKey: ["admin-intervals"], queryFn: () => list() });
  const subs = (data?.subcategories ?? []) as { id: string; label: string }[];
  const subLabel = (id: string | null) => subs.find((s) => s.id === id)?.label ?? "—";

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return ((data?.intervals ?? []) as Interval[]).filter((i) => {
      if (sub && i.subcategory_id !== sub) return false;
      if (status === "active" && !i.is_active) return false;
      if (status === "inactive" && i.is_active) return false;
      if (
        term &&
        !i.internal_name.toLowerCase().includes(term) &&
        !(i.display_text ?? "").toLowerCase().includes(term)
      )
        return false;
      return true;
    });
  }, [data, search, sub, status]);

  const onDelete = async (i: Interval) => {
    const { flows } = await usage({ data: { id: i.id } });
    const warn =
      flows > 0
        ? `A subcategoria deste intervalo é usada em ${flows} fluxo(s). Talvez seja melhor apenas desativar.\n\n`
        : "";
    if (!confirm(`${warn}Excluir o intervalo "${i.internal_name}"?`)) return;
    await remove({ data: { id: i.id } });
    toast.success("Intervalo excluído.");
    qc.invalidateQueries({ queryKey: ["admin-intervals"] });
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Intervalos</h1>
        <Button
          className="rounded-full"
          onClick={() => navigate({ to: "/admin/intervalo/$id", params: { id: "novo" } })}
        >
          Novo intervalo
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        Intervalos são pausas temporizadas entre etapas de um fluxo: mostram um texto e uma
        contagem regressiva, sem áudio e sem geração de voz.
      </p>

      <Card className="p-4 flex flex-wrap gap-3">
        <Input
          placeholder="Buscar por nome ou texto"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-64"
        />
        <select
          className="h-10 rounded-md border bg-background px-3 text-sm"
          value={sub}
          onChange={(e) => setSub(e.target.value)}
        >
          <option value="">Todas as subcategorias</option>
          {subs.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          className="h-10 rounded-md border bg-background px-3 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Todos os status</option>
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
        </select>
      </Card>

      <div className="space-y-2">
        {rows.map((i) => (
          <Card key={i.id} className="p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-48">
              <p className="font-medium">{i.internal_name}</p>
              <p className="text-xs text-muted-foreground">
                {subLabel(i.subcategory_id)} · {i.duration_seconds}s
              </p>
            </div>
            <Badge variant={i.is_active ? "default" : "outline"}>
              {i.is_active ? "Ativo" : "Inativo"}
            </Badge>
            <Button asChild size="sm" variant="secondary">
              <Link to="/admin/intervalo/$id" params={{ id: i.id }}>
                Editar
              </Link>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onDelete(i)}>
              Excluir
            </Button>
          </Card>
        ))}
        {rows.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum intervalo encontrado.</p>
        )}
      </div>
    </div>
  );
}

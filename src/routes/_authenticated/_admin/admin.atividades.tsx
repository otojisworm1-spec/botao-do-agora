import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  adminListActivities,
  adminListCategories,
  adminListLanguages,
  adminUpdateActivity,
  adminDeleteActivity,
  adminDuplicateActivity,
  adminBulkSetPlaybackSpeed,
} from "@/lib/admin-activities.functions";
import { PLAYBACK_SPEEDS } from "@/lib/audio-player";

export const Route = createFileRoute("/_authenticated/_admin/admin/atividades")({
  head: () => ({ meta: [{ title: "Atividades — Painel Botão do Agora" }] }),
  component: ActivitiesList,
});

function ActivitiesList() {
  const list = useServerFn(adminListActivities);
  const cats = useServerFn(adminListCategories);
  const langs = useServerFn(adminListLanguages);
  const update = useServerFn(adminUpdateActivity);
  const remove = useServerFn(adminDeleteActivity);
  const duplicate = useServerFn(adminDuplicateActivity);
  const bulkSpeed = useServerFn(adminBulkSetPlaybackSpeed);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [filters, setFilters] = useState({
    category: "",
    language: "",
    search: "",
    playback_speed: "",
  });
  const [bulkValue, setBulkValue] = useState("1");
  const [bulkOnlyUnset, setBulkOnlyUnset] = useState(false);

  const { data: catData } = useQuery({ queryKey: ["admin-cats"], queryFn: () => cats() });
  const { data: langData } = useQuery({ queryKey: ["admin-langs"], queryFn: () => langs() });
  const { data, isLoading } = useQuery({
    queryKey: ["admin-activities", filters],
    queryFn: () =>
      list({
        data: {
          category: filters.category || undefined,
          language: filters.language || undefined,
          search: filters.search || undefined,
          playback_speed:
            filters.playback_speed === ""
              ? undefined
              : filters.playback_speed === "none"
                ? ("none" as const)
                : Number(filters.playback_speed),
        },
      }),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-activities"] });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Atividades</h1>
        <Link to="/admin/nova-atividade">
          <Button className="rounded-full">Nova atividade</Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          placeholder="Buscar por título"
          className="max-w-56"
          value={filters.search}
          onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
        />
        <select
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={filters.category}
          onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
        >
          <option value="">Todas as categorias</option>
          {(catData?.categories ?? []).map((c: any) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={filters.language}
          onChange={(e) => setFilters((f) => ({ ...f, language: e.target.value }))}
        >
          <option value="">Todos os idiomas</option>
          {(langData?.languages ?? []).map((l: any) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
        <select
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={filters.playback_speed}
          onChange={(e) => setFilters((f) => ({ ...f, playback_speed: e.target.value }))}
        >
          <option value="">Todas as velocidades</option>
          <option value="none">Sem velocidade definida</option>
          {PLAYBACK_SPEEDS.map((v) => (
            <option key={v} value={v}>
              {v.toFixed(2)}×
            </option>
          ))}
        </select>
      </div>

      <Card className="p-4 flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">Aplicar velocidade padrão às atividades existentes</span>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={bulkValue}
          onChange={(e) => setBulkValue(e.target.value)}
        >
          {PLAYBACK_SPEEDS.map((v) => (
            <option key={v} value={v}>
              {v.toFixed(2)}×
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={bulkOnlyUnset}
            onChange={(e) => setBulkOnlyUnset(e.target.checked)}
          />
          Somente as que ainda não têm velocidade
        </label>
        <Button
          variant="secondary"
          size="sm"
          className="rounded-full"
          onClick={async () => {
            if (!confirm("Aplicar essa velocidade às atividades filtradas?")) return;
            const res = await bulkSpeed({
              data: {
                playback_speed: Number(bulkValue),
                onlyUnset: bulkOnlyUnset,
                category: filters.category || undefined,
                language: filters.language || undefined,
              },
            });
            toast.success(`${res.updated} atividade(s) atualizada(s).`);
            refresh();
          }}
        >
          Aplicar
        </Button>
      </Card>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : (data?.activities ?? []).length === 0 ? (
        <Card className="p-6 text-muted-foreground">Nenhuma atividade encontrada.</Card>
      ) : (
        <div className="space-y-2">
          {(data?.activities ?? []).map((a: any) => (
            <Card key={a.id} className="p-4 flex flex-wrap items-center gap-3">
              <div className="min-w-52 flex-1">
                <Link
                  to="/admin/atividade/$id"
                  params={{ id: a.id }}
                  className="font-medium hover:underline"
                >
                  {a.title}
                </Link>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  <Badge variant="secondary">{a.category}</Badge>
                  <Badge variant="secondary">{a.language}</Badge>
                  <Badge variant="secondary">
                    {a.voice_gender === "male" ? "Masculina" : "Feminina"}
                  </Badge>
                  <Badge variant={a.status === "ready" ? "default" : "destructive"}>
                    {a.status}
                  </Badge>
                  {a.duration_ms > 0 && (
                    <Badge variant="outline">{Math.round(a.duration_ms / 1000)}s</Badge>
                  )}
                  <Badge variant="outline">
                    Velocidade:{" "}
                    {a.playback_speed != null ? `${Number(a.playback_speed).toFixed(2)}×` : "1.00× (padrão)"}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Ativa</span>
                <Switch
                  checked={a.is_active}
                  onCheckedChange={async (v) => {
                    await update({ data: { id: a.id, is_active: v } });
                    refresh();
                  }}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const res = await duplicate({ data: { id: a.id } });
                    toast.success("Atividade duplicada.");
                    navigate({ to: "/admin/atividade/$id", params: { id: res.id } });
                  }}
                >
                  Duplicar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    if (!confirm(`Excluir "${a.title}"?`)) return;
                    await remove({ data: { id: a.id } });
                    toast.success("Atividade excluída.");
                    refresh();
                  }}
                >
                  Excluir
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

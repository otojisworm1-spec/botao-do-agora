import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  adminListLanguages,
  adminSaveLanguage,
  adminDeleteLanguage,
} from "@/lib/admin-activities.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/idiomas")({
  head: () => ({ meta: [{ title: "Idiomas — Painel Botão do Agora" }] }),
  component: Languages,
});

function Languages() {
  const list = useServerFn(adminListLanguages);
  const save = useServerFn(adminSaveLanguage);
  const remove = useServerFn(adminDeleteLanguage);
  const qc = useQueryClient();

  const { data } = useQuery({ queryKey: ["admin-langs"], queryFn: () => list() });
  const [draft, setDraft] = useState({ code: "", label: "", is_active: true, sort_order: 0 });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-langs"] });

  return (
    <div className="space-y-5 max-w-3xl">
      <h1 className="text-2xl font-semibold">Idiomas</h1>

      <Card className="p-5 space-y-3">
        <h2 className="font-medium">Novo idioma</h2>
        <div className="grid gap-3 sm:grid-cols-[130px_1fr_100px_auto] items-end">
          <div className="space-y-1.5">
            <Label>Código</Label>
            <Input
              value={draft.code}
              onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value }))}
              placeholder="en-US"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input
              value={draft.label}
              onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
              placeholder="Inglês (EUA)"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Ordem</Label>
            <Input
              type="number"
              value={draft.sort_order}
              onChange={(e) => setDraft((d) => ({ ...d, sort_order: Number(e.target.value) }))}
            />
          </div>
          <Button
            onClick={async () => {
              if (draft.code.trim().length < 2 || !draft.label.trim())
                return toast.error("Preencha os campos.");
              await save({ data: draft });
              setDraft({ code: "", label: "", is_active: true, sort_order: 0 });
              toast.success("Idioma salvo.");
              refresh();
            }}
          >
            Adicionar
          </Button>
        </div>
      </Card>

      <div className="space-y-2">
        {(data?.languages ?? []).map((l: any) => (
          <LanguageRow key={l.code} lang={l} save={save} remove={remove} refresh={refresh} />
        ))}
      </div>
    </div>
  );
}

function LanguageRow({
  lang,
  save,
  remove,
  refresh,
}: {
  lang: any;
  save: (a: any) => Promise<any>;
  remove: (a: any) => Promise<any>;
  refresh: () => void;
}) {
  const [label, setLabel] = useState(lang.label);
  const [order, setOrder] = useState(lang.sort_order);

  return (
    <Card className="p-4 grid gap-3 sm:grid-cols-[90px_1fr_90px_auto_auto_auto] items-center">
      <code className="text-sm text-muted-foreground">{lang.code}</code>
      <Input value={label} onChange={(e) => setLabel(e.target.value)} />
      <Input type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} />
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Ativo</span>
        <Switch
          checked={lang.is_active}
          onCheckedChange={async (v) => {
            await save({ data: { code: lang.code, label, is_active: v, sort_order: order } });
            refresh();
          }}
        />
      </div>
      <Button
        variant="secondary"
        size="sm"
        onClick={async () => {
          await save({
            data: { code: lang.code, label, is_active: lang.is_active, sort_order: order },
          });
          toast.success("Idioma atualizado.");
          refresh();
        }}
      >
        Salvar
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={async () => {
          if (!confirm(`Excluir o idioma "${lang.label}"?`)) return;
          await remove({ data: { code: lang.code } });
          toast.success("Idioma excluído.");
          refresh();
        }}
      >
        Excluir
      </Button>
    </Card>
  );
}

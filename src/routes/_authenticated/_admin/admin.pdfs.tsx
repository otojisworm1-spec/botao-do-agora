import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { adminDeletePdf, adminListPdfs, adminSavePdf } from "@/lib/pdfs.functions";

export const Route = createFileRoute("/_authenticated/_admin/admin/pdfs")({
  head: () => ({ meta: [{ title: "PDFs — Painel Botão do Agora" }] }),
  component: AdminPdfs,
});

type Pdf = {
  id: string;
  title: string;
  description: string;
  category_code: string;
  storage_path: string;
  is_active: boolean;
  url: string | null;
};

const emptyForm = { id: "", title: "", description: "", category_code: "" };

function AdminPdfs() {
  const qc = useQueryClient();
  const list = useServerFn(adminListPdfs);
  const save = useServerFn(adminSavePdf);
  const del = useServerFn(adminDeletePdf);
  const { data } = useQuery({ queryKey: ["admin-pdfs"], queryFn: () => list() });
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const cats = data?.categories ?? [];
  const labelOf = (code: string) => cats.find((c) => c.code === code)?.label ?? code;
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-pdfs"] });

  const submit = async () => {
    if (!form.title.trim() || !form.category_code) return toast.error("Preencha nome e categoria.");
    if (!form.id && !file) return toast.error("Selecione um arquivo PDF.");
    if (file && file.type !== "application/pdf") return toast.error("O arquivo precisa ser .pdf");
    setBusy(true);
    try {
      let storage_path: string | undefined;
      if (file) {
        storage_path = `${form.category_code}/${crypto.randomUUID()}.pdf`;
        const { error } = await supabase.storage.from("activity-pdfs").upload(storage_path, file, { contentType: "application/pdf" });
        if (error) throw error;
      }
      await save({
        data: {
          ...(form.id ? { id: form.id } : {}),
          title: form.title,
          description: form.description,
          category_code: form.category_code,
          ...(storage_path ? { storage_path } : {}),
        },
      });
      toast.success("PDF salvo.");
      setForm(emptyForm);
      setFile(null);
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (p: Pdf) => {
    await save({ data: { id: p.id, title: p.title, description: p.description, category_code: p.category_code, is_active: !p.is_active } });
    refresh();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Atividades em PDF</h1>
      <Card className="space-y-3 p-5">
        <h2 className="font-medium">{form.id ? "Editar PDF" : "Enviar novo PDF"}</h2>
        <Input type="file" accept="application/pdf,.pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        {form.id && <p className="text-xs text-muted-foreground">Envie um arquivo só se quiser substituir o atual.</p>}
        <Input placeholder="Nome" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <Textarea placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <select
          className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
          value={form.category_code}
          onChange={(e) => setForm({ ...form, category_code: e.target.value })}
        >
          <option value="">Categoria…</option>
          {cats.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
        </select>
        <div className="flex gap-2">
          <Button onClick={submit} disabled={busy}>{busy ? "Salvando…" : "Salvar"}</Button>
          {form.id && <Button variant="outline" onClick={() => { setForm(emptyForm); setFile(null); }}>Cancelar</Button>}
        </div>
      </Card>

      <Card className="divide-y divide-border p-0">
        {(data?.pdfs ?? []).length === 0 && <p className="p-4 text-sm text-muted-foreground">Nenhum PDF salvo.</p>}
        {((data?.pdfs ?? []) as Pdf[]).map((p) => (
          <div key={p.id} className="flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <div className="font-medium">{p.title}</div>
              <div className="text-xs text-muted-foreground">{labelOf(p.category_code)}{p.description ? ` · ${p.description}` : ""}</div>
            </div>
            <Badge variant={p.is_active ? "secondary" : "outline"}>{p.is_active ? "Visível" : "Oculto"}</Badge>
            {p.url && <a href={p.url} target="_blank" rel="noreferrer"><Button size="sm" variant="outline">Ver</Button></a>}
            <Button size="sm" variant="outline" onClick={() => setForm({ id: p.id, title: p.title, description: p.description, category_code: p.category_code })}>Editar</Button>
            <Button size="sm" variant="outline" onClick={() => void toggle(p)}>{p.is_active ? "Ocultar" : "Mostrar"}</Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={async () => {
                if (!confirm(`Excluir "${p.title}"?`)) return;
                await del({ data: { id: p.id } });
                refresh();
              }}
            >
              Excluir
            </Button>
          </div>
        ))}
      </Card>
    </div>
  );
}

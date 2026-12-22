import { profQO } from "@/lib/profile.queries";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getProfile } from "@/lib/activities.functions";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useState } from "react";
import { Phone } from "lucide-react";


export const Route = createFileRoute("/_authenticated/ajuda")({
  loader: ({ context }) => context.queryClient.ensureQueryData(profQO),
  component: AjudaPage,
});

function AjudaPage() {
  const { data } = useSuspenseQuery(profQO);
  const [confirm, setConfirm] = useState<{ name: string; phone: string } | null>(null);

  const open = () => {
    if (!confirm) return;
    const phone = confirm.phone.replace(/\D/g, "");
    const text = encodeURIComponent("Oi, estou passando por um momento difícil e preciso de você agora.");
    window.open(`https://wa.me/${phone}?text=${text}`, "_blank");
    setConfirm(null);
  };

  return (
    <div className="max-w-lg mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold mb-2">Preciso de ajuda</h1>
      <p className="text-muted-foreground mb-6">Escolha alguém da sua rede de confiança.</p>
      {data.trustedContacts.length === 0 ? (
        <Card className="p-6 text-center border-dashed">
          <p className="text-muted-foreground">Você ainda não cadastrou contatos.</p>
          <Button className="mt-4" asChild><a href="/perfil">Adicionar contatos</a></Button>
        </Card>
      ) : (
        <div className="grid gap-3">
          {data.trustedContacts.map(c => (
            <button key={c.id} onClick={() => setConfirm({ name: c.name, phone: c.phone })} className="text-left">
              <Card className="p-4 flex items-center gap-3 hover:bg-accent/40 border-calm">
                <Phone className="h-5 w-5 text-primary" />
                <div>
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-muted-foreground">{c.phone}</div>
                </div>
              </Card>
            </button>
          ))}
        </div>
      )}

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Enviar WhatsApp para {confirm?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Uma mensagem pronta será enviada. Você pode editá-la antes de mandar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={open}>Enviar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

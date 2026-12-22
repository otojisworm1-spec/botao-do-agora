import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useGreeting } from "@/hooks/useGreeting";

export function LimitReachedDialog({
  open,
  onOpenChange,
  onSeePlans,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSeePlans: () => void;
}) {
  const message = useGreeting("popup");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl text-center">Você já cuidou de você hoje 💙</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-center text-foreground/80">{message}</p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Você completou sua sessão gratuita de hoje. Seu próximo exercício estará disponível novamente em 24 horas.
        </p>

        <p className="text-sm text-muted-foreground leading-relaxed">
          Se você quiser ter acesso ilimitado a exercícios guiados e ferramentas
          personalizadas para te ajudar a dormir, relaxar, desestressar ou dar uma pausa, você pode fazer upgrade para o Premium.
        </p>
        <div className="flex flex-col gap-2 pt-2">
          <Button className="rounded-full" onClick={() => { onOpenChange(false); onSeePlans(); }}>
            Conhecer os Planos
          </Button>
          <Button variant="ghost" className="rounded-full" onClick={() => onOpenChange(false)}>
            Voltar depois
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

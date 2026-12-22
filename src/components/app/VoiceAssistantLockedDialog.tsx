import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function VoiceAssistantLockedDialog({
  open,
  onOpenChange,
  onSeePlans,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSeePlans: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-background">
        <DialogHeader>
          <DialogTitle className="text-xl text-center">🎙️ Assistente de Voz</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-center text-foreground/90">
          Este recurso faz parte do Plano Premium.
        </p>
        <p className="text-sm text-muted-foreground text-center leading-relaxed">
          Com o Premium você conversa com nossa assistente de voz com IA sempre que precisar de apoio no momento.
        </p>
        <div className="flex flex-col gap-2 pt-2">
          <Button className="rounded-full" onClick={() => { onOpenChange(false); onSeePlans(); }}>
            Conhecer o Premium
          </Button>
          <Button variant="ghost" className="rounded-full" onClick={() => onOpenChange(false)}>
            Voltar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

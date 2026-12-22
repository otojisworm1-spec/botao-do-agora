import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function AssistantLimitDialog({
  open, onOpenChange, onSeeActivities, onBack,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSeeActivities: () => void;
  onBack: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Sua conversa diária chegou ao fim!</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-foreground/90">
          <p>Mas não se preocupe, você pode continuar de onde parou amanhã.</p>
          <p>Enquanto isso você pode fazer algumas atividades guiadas.</p>
          <p className="font-medium">Do que você precisa no momento?</p>
        </div>
        <div className="flex flex-col gap-2 pt-2">
          <Button onClick={onSeeActivities} className="w-full">Ver atividades</Button>
          <Button variant="outline" onClick={onBack} className="w-full">Voltar</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

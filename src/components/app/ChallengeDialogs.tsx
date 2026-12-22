import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function ChallengeInviteDialog({
  open,
  onOpenChange,
  onAccept,
  onDecline,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onAccept: () => void;
  onDecline: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-background">
        <DialogHeader>
          <DialogTitle className="text-xl">🌱 Você está cuidando de si</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-foreground/90">
          <p>Você tem cuidado de si por vários dias seguidos — isso merece ser reconhecido.</p>
          <p>
            Preparamos o <strong>Desafio de 7 Dias para Regulação Emocional</strong>: uma missão
            curtinha por dia, no seu ritmo.
          </p>
        </div>
        <div className="flex flex-col gap-2 pt-2">
          <Button className="w-full" onClick={onAccept}>
            Aceitar desafio
          </Button>
          <Button variant="outline" className="w-full" onClick={onDecline}>
            Agora não
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ChallengeCompletedDialog({
  open,
  onOpenChange,
  isFirst,
  onContinue,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  isFirst: boolean;
  onContinue: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-background">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {isFirst ? "🌱 Você chegou ao fim dos 7 dias!" : "✅ Desafio concluído novamente!"}
          </DialogTitle>
        </DialogHeader>
        {isFirst ? (
          <div className="space-y-3 text-foreground/90">
            <p>
              Durante sete dias você escolheu voltar para o presente, mesmo quando não estava fácil.
              Isso não é pouca coisa: é treino real de regulação emocional.
            </p>
            <p>
              Seu sistema nervoso aprende pela repetição gentil — e é exatamente isso que você fez
              aqui, um dia de cada vez.
            </p>
            <p>Leve esse cuidado com você. Ele continua disponível sempre que precisar.</p>
          </div>
        ) : (
          <p className="text-foreground/90">
            Mais um ciclo completo. Continue cuidando de você, no seu ritmo. 🌿
          </p>
        )}
        <div className="pt-2">
          <Button className="w-full" onClick={onContinue}>
            {isFirst ? "Continuar" : "Voltar para a Home"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function MissionDoneTodayDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-background">
        <DialogHeader>
          <DialogTitle className="text-xl">Missão de hoje já concluída ✅</DialogTitle>
        </DialogHeader>
        <p className="text-foreground/90">
          Você já fez a missão de hoje. A próxima libera amanhã — descanse, você já cuidou de você
          hoje.
        </p>
        <div className="pt-2">
          <Button className="w-full" onClick={() => onOpenChange(false)}>
            Entendi
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

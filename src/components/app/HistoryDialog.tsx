import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { getHistory } from "@/lib/activities.functions";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export function HistoryDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ["history"],
    queryFn: () => getHistory(),
    enabled: open,
  });
  const points = data?.points ?? [];
  const totalHome = points.reduce((s, p) => s + (p.home ?? 0), 0);
  const totalPausa = points.reduce((s, p) => s + (p.pausa ?? 0), 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Meu histórico e progressão</DialogTitle>
        </DialogHeader>
        <div className="h-64 w-full">
          {isLoading ? (
            <div className="h-full flex items-center justify-center text-sm text-muted-foreground">Carregando…</div>
          ) : points.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-muted-foreground text-center px-4">
              Ainda não temos registros. Ao fazer uma atividade, ela aparece aqui.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={points} margin={{ top: 8, right: 16, bottom: 8, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" fontSize={11} />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Line type="monotone" dataKey="home" stroke="#2563eb" strokeWidth={2} name="Retomar o presente" />
                <Line type="monotone" dataKey="pausa" stroke="#dc2626" strokeWidth={2} name="Pausas" />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="text-sm space-y-1 pt-2">
          <div className="flex items-center gap-2">🔵 <span>Momentos em que você retomou o controle = {totalHome}</span></div>
          <div className="flex items-center gap-2">🔴 <span>Pausas que você deu = {totalPausa}</span></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

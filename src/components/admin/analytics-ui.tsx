import { Card } from "@/components/ui/card";

export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | string;
  hint?: string;
}) {
  return (
    <Card className="p-4">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold mt-1">{value}</p>
      {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
    </Card>
  );
}

export function RankList({
  title,
  rows,
  empty = "Sem dados no período.",
}: {
  title: string;
  rows: { name: string | null; count: number }[];
  empty?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Card className="p-5">
      <h2 className="font-medium mb-3">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {rows.map((r, i) => (
            <li key={`${r.name}-${i}`}>
              <div className="flex justify-between gap-3">
                <span className="truncate text-muted-foreground">{r.name ?? "—"}</span>
                <span className="font-medium">{r.count}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(r.count / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function formatSeconds(total: number | string | null | undefined) {
  const n = Number(total ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "0s";
  const m = Math.floor(n / 60);
  const s = Math.round(n % 60);
  return m > 0 ? `${m}min ${s}s` : `${s}s`;
}

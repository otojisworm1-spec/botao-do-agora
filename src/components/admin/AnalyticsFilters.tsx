import { useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { analyticsFilterOptions } from "@/lib/admin-analytics.functions";

export type AnalyticsSearch = {
  days: number;
  plan?: string;
  language?: string;
  platform?: string;
  gender?: string;
  ageMin?: number;
  ageMax?: number;
  country?: string;
};

export const ANALYTICS_ROUTE = "/_authenticated/_admin/admin/analytics" as const;

export function parseAnalyticsSearch(raw: Record<string, unknown>): AnalyticsSearch {
  const num = (v: unknown) => (v === undefined || v === "" ? undefined : Number(v));
  const str = (v: unknown) => (typeof v === "string" && v !== "" ? v : undefined);
  return {
    days: Number(raw.days ?? 30) || 30,
    plan: str(raw.plan),
    language: str(raw.language),
    platform: str(raw.platform),
    gender: str(raw.gender),
    ageMin: num(raw.ageMin),
    ageMax: num(raw.ageMax),
    country: str(raw.country),
  };
}

/** Converts the URL search into the payload every analytics server fn accepts. */
export function toFilterPayload(s: AnalyticsSearch) {
  const to = new Date();
  const from = new Date(to.getTime() - s.days * 86_400_000);
  return {
    from: from.toISOString(),
    to: to.toISOString(),
    plan: s.plan ?? null,
    language: s.language ?? null,
    platform: s.platform ?? null,
    gender: s.gender ?? null,
    ageMin: s.ageMin ?? null,
    ageMax: s.ageMax ?? null,
    country: s.country ?? null,
  };
}

export function useAnalyticsSearch(): AnalyticsSearch {
  return useSearch({ from: ANALYTICS_ROUTE }) as AnalyticsSearch;
}

const PERIODS = [
  { value: 1, label: "Hoje" },
  { value: 7, label: "7 dias" },
  { value: 30, label: "30 dias" },
  { value: 90, label: "90 dias" },
  { value: 365, label: "1 ano" },
];

const selectClass =
  "h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground";

export function AnalyticsFilters() {
  const search = useAnalyticsSearch();
  const navigate = useNavigate();
  const optionsFn = useServerFn(analyticsFilterOptions);
  const { data } = useQuery({ queryKey: ["analytics-filter-options"], queryFn: () => optionsFn() });

  const set = (patch: Partial<AnalyticsSearch>) => {
    navigate({
      to: ".",
      search: (prev: Record<string, unknown>) => {
        const next: Record<string, unknown> = { ...prev, ...patch };
        for (const key of Object.keys(next)) {
          if (next[key] === "" || next[key] === undefined) delete next[key];
        }
        return next;
      },
      replace: true,
    });
  };

  return (
    <Card className="p-3 flex flex-wrap items-center gap-2">
      <select
        className={selectClass}
        value={search.days}
        onChange={(e) => set({ days: Number(e.target.value) })}
      >
        {PERIODS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </select>

      <select
        className={selectClass}
        value={search.plan ?? ""}
        onChange={(e) => set({ plan: e.target.value || undefined })}
      >
        <option value="">Todos os planos</option>
        <option value="free">Free</option>
        <option value="plus">Plus</option>
        <option value="premium">Premium</option>
      </select>

      <select
        className={selectClass}
        value={search.language ?? ""}
        onChange={(e) => set({ language: e.target.value || undefined })}
      >
        <option value="">Todos os idiomas</option>
        {(data?.languages ?? []).map((l: any) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>

      <select
        className={selectClass}
        value={search.platform ?? ""}
        onChange={(e) => set({ platform: e.target.value || undefined })}
      >
        <option value="">Todos os sistemas</option>
        {(data?.platforms ?? []).map((p: string) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      <select
        className={selectClass}
        value={search.gender ?? ""}
        onChange={(e) => set({ gender: e.target.value || undefined })}
      >
        <option value="">Todos os gêneros</option>
        <option value="feminino">Feminino</option>
        <option value="masculino">Masculino</option>
        <option value="outro">Outro</option>
        <option value="nao_informar">Não informado</option>
      </select>

      <select
        className={selectClass}
        value={`${search.ageMin ?? ""}-${search.ageMax ?? ""}`}
        onChange={(e) => {
          const [min, max] = e.target.value.split("-");
          set({ ageMin: min ? Number(min) : undefined, ageMax: max ? Number(max) : undefined });
        }}
      >
        <option value="-">Todas as idades</option>
        <option value="13-17">13–17</option>
        <option value="18-24">18–24</option>
        <option value="25-34">25–34</option>
        <option value="35-44">35–44</option>
        <option value="45-59">45–59</option>
        <option value="60-120">60+</option>
      </select>

      {(data?.countries ?? []).length > 0 && (
        <select
          className={selectClass}
          value={search.country ?? ""}
          onChange={(e) => set({ country: e.target.value || undefined })}
        >
          <option value="">Todos os países</option>
          {(data?.countries ?? []).map((c: string) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      )}

      <Button
        variant="ghost"
        size="sm"
        onClick={() =>
          navigate({ to: ".", search: { days: 30 } as never, replace: true })
        }
      >
        Limpar
      </Button>
    </Card>
  );
}

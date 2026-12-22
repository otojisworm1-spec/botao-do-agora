import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { getJournalToday, saveJournalToday, listJournalDates, getJournalByDate } from "@/lib/journal.functions";
import { trackEvent } from "@/lib/analytics";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/diario")({
  component: DiarioPage,
});

function formatBr(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

const LINE_HEIGHT = 32;
const LINES = 18;

function DiarioPage() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const save = useServerFn(saveJournalToday);
  const fetchByDate = useServerFn(getJournalByDate);

  const [view, setView] = useState<"today" | "list" | "past">("today");
  const [pastDate, setPastDate] = useState<string | null>(null);
  const [pastContent, setPastContent] = useState<string>("");

  const { data: todayData } = useQuery({
    queryKey: ["journal", "today"],
    queryFn: () => getJournalToday(),
  });
  const { data: datesData } = useQuery({
    queryKey: ["journal", "dates"],
    queryFn: () => listJournalDates(),
    enabled: view === "list",
  });

  const [content, setContent] = useState<string>("");
  const initedRef = useRef(false);
  useEffect(() => {
    if (todayData && !initedRef.current) {
      setContent(todayData.content ?? "");
      initedRef.current = true;
    }
  }, [todayData]);

  // Debounced autosave
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!initedRef.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await save({ data: { content } });
        trackEvent("journal_saved", "journal", null, { characters: content.length });
        qc.invalidateQueries({ queryKey: ["journal", "today"] });
      } catch (e) { console.error(e); }
    }, 800);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [content, save, qc]);

  // Detect day roll-over (Brasília) while page is open
  useEffect(() => {
    const check = async () => {
      const fresh = await qc.fetchQuery({ queryKey: ["journal", "today"], queryFn: () => getJournalToday() });
      if (fresh && fresh.date !== todayData?.date) {
        initedRef.current = false;
        setContent("");
        toast.success("Nova página do diário — bom dia!");
      }
    };
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayData?.date]);

  const dateLabel = useMemo(() => todayData ? formatBr(todayData.date) : "", [todayData]);

  const openPast = async (date: string) => {
    const r = await fetchByDate({ data: { date } });
    setPastDate(date);
    setPastContent(r.content);
    setView("past");
  };

  const paperStyle = {
    backgroundImage: `repeating-linear-gradient(to bottom, transparent 0px, transparent ${LINE_HEIGHT - 1}px, hsl(var(--border)) ${LINE_HEIGHT - 1}px, hsl(var(--border)) ${LINE_HEIGHT}px)`,
    backgroundSize: `100% ${LINE_HEIGHT}px`,
    lineHeight: `${LINE_HEIGHT}px`,
    minHeight: `${LINE_HEIGHT * LINES}px`,
  } as const;

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between mb-4">
        {view === "today" ? (
          <Button variant="ghost" size="icon" onClick={() => nav({ to: "/inicio" })} aria-label="Voltar">
            <ArrowLeft />
          </Button>
        ) : (
          <Button variant="ghost" size="icon" onClick={() => setView(view === "past" ? "list" : "today")} aria-label="Voltar">
            <ArrowLeft />
          </Button>
        )}
        <h1 className="text-lg font-semibold">Meu Diário Mental</h1>
        {view === "today" ? (
          <Button variant="ghost" size="icon" onClick={() => setView("list")} aria-label="Ver datas anteriores">
            <CalendarDays />
          </Button>
        ) : <div className="w-10" />}
      </div>

      {view === "today" && (
        <div className="rounded-xl border-2 border-calm bg-[#FFFEF7] p-6 shadow-sm">
          <div className="text-right text-sm font-medium text-foreground/70 mb-3">{dateLabel}</div>
          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="Escreva sobre o seu dia..."
            className="w-full resize-none bg-transparent outline-none font-[Nunito,ui-sans-serif] text-[17px] text-foreground"
            style={paperStyle}
            rows={LINES}
          />
        </div>
      )}

      {view === "list" && (
        <div className="rounded-xl border border-calm bg-card p-4">
          <h2 className="font-medium mb-3">Datas com anotações</h2>
          {(datesData?.dates ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Nada anterior por aqui ainda.</p>
          ) : (
            <ul className="divide-y divide-border">
              {datesData!.dates.map(d => (
                <li key={d}>
                  <button
                    className="w-full text-left py-3 px-2 hover:bg-accent rounded-md transition-colors"
                    onClick={() => openPast(d)}
                  >
                    {formatBr(d)}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {view === "past" && pastDate && (
        <div className="rounded-xl border-2 border-calm bg-[#FFFEF7] p-6 shadow-sm">
          <div className="text-right text-sm font-medium text-foreground/70 mb-3">{formatBr(pastDate)}</div>
          <div
            className="w-full font-[Nunito,ui-sans-serif] text-[17px] text-foreground whitespace-pre-wrap"
            style={paperStyle}
          >
            {pastContent || <span className="text-muted-foreground italic">Sem conteúdo.</span>}
          </div>
          <p className="text-xs text-muted-foreground mt-3 text-center">Somente leitura</p>
        </div>
      )}
    </div>
  );
}

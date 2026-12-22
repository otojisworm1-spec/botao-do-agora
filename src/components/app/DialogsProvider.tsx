import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { startFlow } from "@/lib/flows.functions";
import {
  startChallenge as startChallengeFn,
  startChallengeMission as startChallengeMissionFn,
  completeChallengeMission as completeChallengeMissionFn,
  respondChallengeInvite as respondChallengeInviteFn,
} from "@/lib/challenges.functions";
import { localDate } from "@/lib/local-date";
import { unlockAudio } from "@/lib/audio-player";
import { trackEvent } from "@/lib/analytics";
import { MediaActivityDialog, type MediaActivityPayload } from "./MediaActivityDialog";
import { PlansDialog } from "./PlansDialog";
import { VoiceAssistantLockedDialog } from "./VoiceAssistantLockedDialog";
import { LimitReachedDialog } from "./LimitReachedDialog";
import { HistoryDialog } from "./HistoryDialog";
import {
  ChallengeInviteDialog,
  ChallengeCompletedDialog,
  MissionDoneTodayDialog,
} from "./ChallengeDialogs";
import { toast } from "sonner";

type DialogsCtx = {
  startActivity: (flowSlug: string, source?: string) => Promise<void>;
  startChallengeMission: (source?: string) => Promise<void>;
  acceptChallengeInvite: () => Promise<void>;
  declineChallengeInvite: () => Promise<void>;
  openChallengeInvite: () => void;
  openPlans: () => void;
  openVoiceAssistantLocked: () => void;
  openHistory: () => void;
  openLimit: () => void;
  openSpecificActivities: () => void;
  drawerRequest: { open: boolean; expandSpecific: boolean; nonce: number };
  consumeDrawerRequest: () => void;
};

const Ctx = createContext<DialogsCtx | null>(null);
export function useAppDialogs() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppDialogs must be used inside DialogsProvider");
  return v;
}

export function DialogsProvider({ children }: { children: ReactNode }) {
  const run = useServerFn(startFlow);
  const runChallengeStart = useServerFn(startChallengeFn);
  const runMission = useServerFn(startChallengeMissionFn);
  const runCompleteMission = useServerFn(completeChallengeMissionFn);
  const runInviteResponse = useServerFn(respondChallengeInviteFn);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [activityOpen, setActivityOpen] = useState(false);
  const [activityPayload, setActivityPayload] = useState<MediaActivityPayload | null>(null);
  const [plansOpen, setPlansOpen] = useState(false);
  const [voiceLockedOpen, setVoiceLockedOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [missionDoneOpen, setMissionDoneOpen] = useState(false);
  const [completedOpen, setCompletedOpen] = useState(false);
  const [completedIsFirst, setCompletedIsFirst] = useState(false);
  const [drawerRequest, setDrawerRequest] = useState({ open: false, expandSpecific: false, nonce: 0 });
  /** Day number of the challenge mission currently playing (null = normal activity). */
  const missionDay = useRef<number | null>(null);

  const openPlans = useCallback(() => setPlansOpen(true), []);
  const openVoiceAssistantLocked = useCallback(() => setVoiceLockedOpen(true), []);
  const openHistory = useCallback(() => setHistoryOpen(true), []);
  const openLimit = useCallback(() => setLimitOpen(true), []);
  const openChallengeInvite = useCallback(() => setInviteOpen(true), []);
  const openSpecificActivities = useCallback(() => {
    setDrawerRequest(r => ({ open: true, expandSpecific: true, nonce: r.nonce + 1 }));
  }, []);
  const consumeDrawerRequest = useCallback(() => {
    setDrawerRequest(r => ({ ...r, open: false, expandSpecific: false }));
  }, []);

  const startChallengeMission = useCallback(async (source = "home") => {
    unlockAudio();
    trackEvent("mission_started", "challenge", null, { source });
    try {
      const res = await runMission({ data: { localDate: localDate() } });
      if (res.blocked === "already_today") {
        setMissionDoneOpen(true);
        return;
      }
      if (res.blocked || res.steps.length === 0) {
        toast.info("A missão de hoje ainda não está disponível.");
        return;
      }
      missionDay.current = res.dayNumber;
      setActivityPayload({
        title: res.title,
        eventId: res.eventId,
        steps: res.steps,
        meta: { source, challenge_day: res.dayNumber, steps: res.steps.length },
      });
      setActivityOpen(true);
    } catch (e) {
      console.error(e);
      toast.error("Não consegui carregar a missão. Tenta de novo?");
    }
  }, [runMission]);

  const acceptChallengeInvite = useCallback(async () => {
    trackEvent("challenge_invite_accepted", "challenge");
    await runInviteResponse({ data: { action: "accepted" } });
    await runChallengeStart({ data: { source: "invite" } });
    trackEvent("challenge_started", "challenge", null, { source: "invite" });
    setInviteOpen(false);
    qc.invalidateQueries({ queryKey: ["challenge"] });
    qc.invalidateQueries({ queryKey: ["challenge-invite"] });
    navigate({ to: "/desafio" });
  }, [runInviteResponse, runChallengeStart, qc, navigate]);

  const declineChallengeInvite = useCallback(async () => {
    trackEvent("challenge_invite_declined", "challenge");
    await runInviteResponse({ data: { action: "declined" } });
    setInviteOpen(false);
    qc.invalidateQueries({ queryKey: ["challenge-invite"] });
  }, [runInviteResponse, qc]);


  const startActivity = useCallback(async (flowSlug: string, source = "menu") => {
    unlockAudio();
    trackEvent("activity_requested", "activity", flowSlug, { source });
    try {
      const res = await run({ data: { slug: flowSlug } });
      if (res.locked === "premium") {
        trackEvent("activity_blocked", "activity", flowSlug, { reason: "plan", source });
        setPlansOpen(true);
        return;
      }
      if (res.locked === "cooldown") {
        trackEvent("activity_blocked", "activity", flowSlug, { reason: "cooldown", source });
        setLimitOpen(true);
        return;
      }
      if (!res.steps || res.steps.length === 0) {
        trackEvent("activity_unavailable", "activity", flowSlug, { source });
        toast.info("Sem atividades disponíveis por agora.");
        return;
      }
      setActivityPayload({
        title: res.title,
        eventId: res.eventId,
        steps: res.steps,
        meta: { flow_slug: flowSlug, source, steps: res.steps.length },
      });
      setActivityOpen(true);
    } catch (e) {
      console.error(e);
      trackEvent("activity_error", "activity", flowSlug, { source });
      toast.error("Não consegui carregar. Tenta de novo?");
    }
  }, [run]);
  const finishChallengeMission = useCallback(async () => {
    const day = missionDay.current;
    missionDay.current = null;
    if (day == null) return false;
    trackEvent("mission_completed", "challenge", null, { day });
    try {
      const res = await runCompleteMission({ data: { localDate: localDate(), dayNumber: day } });
      qc.invalidateQueries({ queryKey: ["challenge"] });
      qc.invalidateQueries({ queryKey: ["cooldowns"] });
      qc.invalidateQueries({ queryKey: ["history"] });
      if (!res.ok) return true;
      if (res.finished) {
        trackEvent("challenge_completed", "challenge", null, { first: res.isFirst });
        setCompletedIsFirst(res.isFirst);
        setCompletedOpen(true);
      } else {
        toast.success(`Missão do dia ${day} concluída! 🌿`);
        navigate({ to: "/desafio" });
      }
    } catch (e) {
      console.error(e);
    }
    return true;
  }, [runCompleteMission, qc, navigate]);

  return (
    <Ctx.Provider
      value={{
        startActivity,
        startChallengeMission,
        acceptChallengeInvite,
        declineChallengeInvite,
        openChallengeInvite,
        openPlans,
        openVoiceAssistantLocked,
        openHistory,
        openLimit,
        openSpecificActivities,
        drawerRequest,
        consumeDrawerRequest,
      }}
    >
      {children}
      <MediaActivityDialog
        open={activityOpen}
        onOpenChange={(v) => {
          setActivityOpen(v);
          if (!v) missionDay.current = null;
        }}
        payload={activityPayload}
        onFinished={() => {
          if (missionDay.current != null) {
            void finishChallengeMission();
            return;
          }
          qc.invalidateQueries({ queryKey: ["cooldowns"] });
          qc.invalidateQueries({ queryKey: ["history"] });
          navigate({ to: "/inicio" });
          toast.success("Que bom! Você voltou.");
        }}
      />

      <PlansDialog open={plansOpen} onOpenChange={setPlansOpen} />
      <VoiceAssistantLockedDialog
        open={voiceLockedOpen}
        onOpenChange={setVoiceLockedOpen}
        onSeePlans={() => setPlansOpen(true)}
      />
      <HistoryDialog open={historyOpen} onOpenChange={setHistoryOpen} />
      <LimitReachedDialog open={limitOpen} onOpenChange={setLimitOpen} onSeePlans={() => setPlansOpen(true)} />

      <ChallengeInviteDialog
        open={inviteOpen}
        onOpenChange={(v) => {
          setInviteOpen(v);
          if (!v) void runInviteResponse({ data: { action: "shown" } });
        }}
        onAccept={() => void acceptChallengeInvite()}
        onDecline={() => void declineChallengeInvite()}
      />
      <MissionDoneTodayDialog open={missionDoneOpen} onOpenChange={setMissionDoneOpen} />
      <ChallengeCompletedDialog
        open={completedOpen}
        onOpenChange={setCompletedOpen}
        isFirst={completedIsFirst}
        onContinue={() => {
          setCompletedOpen(false);
          navigate({ to: "/inicio" });
        }}
      />
    </Ctx.Provider>

  );
}

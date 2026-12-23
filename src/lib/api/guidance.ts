import { apiFetch } from "./client";
import { ApiResponseError } from "./errors";

export type Usage = { remaining: number; canStart: boolean; nextAvailableAt: string | null };
export type Choice = { questionId: string; optionId: string };
export type Question = { id: string; prompt: string; options: { id: string; label: string }[] };
type Citation = {
  documentId: string; title: string; version: number; url: string; quote: string;
  organization?: string | null; published?: string | null;
};
type Block = { citations: Citation[] } & (
  | { kind: "PARAGRAPH" | "NOTICE"; text: string }
  | { kind: "LIST" | "STEPS"; items: string[] }
  | { kind: "TABLE"; columns: string[]; rows: string[][] }
);
export type Guide = { status: "FULL" | "PARTIAL" | "INSUFFICIENT"; blocks: Block[]; missing: string[] };
export type Consultation = {
  id: string;
  state: "INITIAL" | "CHOOSING" | "FOLLOWUP" | "READY" | "FALLBACK" | "FAILED" | "EXPIRED";
  guide: Guide | null;
  questions: Question[];
  nextChangeAt: string | null;
};

export function usageQuery(accountId?: string | null) {
  return {
    queryKey: ["guidance-usage", accountId],
    queryFn: ({ signal }: { signal: AbortSignal }) => apiFetch<Usage>("/guidance/usage", { cache: "no-store", signal }),
    enabled: !!accountId, retry: false, gcTime: 0,
  };
}

export type Recoverable = { id: string; nextChangeAt: string; state: "INITIAL" | "CHOOSING" | "FOLLOWUP" | "READY" | "FALLBACK" };

// Recheck against the server instead of expiring a session from the device clock.
export function recheckDelay(deadline: string) {
  const remaining = Date.parse(deadline) - Date.now();
  return remaining > 0 ? remaining + 1 : 60_000;
}

export async function recoverableGuidance(signal: AbortSignal) {
  const response = await apiFetch<{ current: Recoverable | null }>("/guidance/recoverable", { cache: "no-store", signal });
  return response.current;
}

export function recoveryQuery(owner?: string | null) {
  return {
    queryKey: ["recoverable-guidance", owner],
    queryFn: ({ signal }: { signal: AbortSignal }) => recoverableGuidance(signal),
    refetchInterval: (query: { state: { data?: Recoverable | null; status: string } }) => {
      const item = query.state.data;
      if (!item || query.state.status !== "success") return false;
      return item.state === "INITIAL" || item.state === "FOLLOWUP" ? 5000 : recheckDelay(item.nextChangeAt);
    },
    enabled: !!owner, gcTime: 0, retry: false, refetchOnMount: "always" as const, refetchOnWindowFocus: "always" as const,
  };
}

export function endGuidance(owner: string, id: string) {
  return apiFetch<void>(`/guidance/${encodeURIComponent(id)}/end`, { method: "POST", expectedAccountId: owner, cache: "no-store" });
}

export function findGuidanceStart(accountId: string, startKey: string) {
  return apiFetch<Consultation>("/guidance/start-status", {
    method: "POST", cache: "no-store", expectedAccountId: accountId, body: { startKey },
  });
}

export function startGuidance(accountId: string, startKey: string, question: string, replacement?: Pick<Recoverable, "id" | "state">) {
  return apiFetch<Consultation>("/guidance", { method: "POST", cache: "no-store", expectedAccountId: accountId,
    body: { startKey, question, consent: true, replacement } });
}
export function readGuidance(id: string, signal: AbortSignal) {
  return apiFetch<Consultation>(`/guidance/${encodeURIComponent(id)}`, { cache: "no-store", signal });
}
export function finishGuidance(accountId: string, id: string, choices: Choice[] | null) {
  const path = `/guidance/${encodeURIComponent(id)}`;
  return choices === null
    ? apiFetch<Consultation>(path + "/skip", { method: "POST", expectedAccountId: accountId, cache: "no-store" })
    : apiFetch<Consultation>(path + "/answers", { method: "POST", expectedAccountId: accountId, cache: "no-store", body: { choices } });
}

export type ReportSummary = { id: string; question: string; savedAt: string };
export type SavedGuide = { summary: ReportSummary; guide: Guide };
export function saveGuide(owner: string, id: string) {
  return apiFetch<{ id: string }>(`/guidance/${encodeURIComponent(id)}/report`, {
    method: "POST", expectedAccountId: owner, cache: "no-store",
  });
}
export function listGuides(page: number, signal: AbortSignal) {
  return apiFetch<{ items: ReportSummary[]; hasNext: boolean }>(`/guidance/reports?page=${page}`, { cache: "no-store", signal });
}
export function readSavedGuide(id: string, signal?: AbortSignal) {
  return apiFetch<SavedGuide>(`/guidance/reports/${encodeURIComponent(id)}`, { cache: "no-store", signal });
}
export function deleteSavedGuide(owner: string, id: string) {
  return apiFetch<void>(`/guidance/reports/${encodeURIComponent(id)}`, { method: "DELETE", expectedAccountId: owner, cache: "no-store" });
}
export function guidanceError(error: unknown) {
  if (error instanceof ApiResponseError) {
    switch (error.status) {
      case 400: return "질문이나 선택을 확인해 주세요. 개인정보는 입력할 수 없어요.";
      case 401: return "로그인이 만료됐어요. 다시 로그인해 주세요.";
      case 403: return "접근 권한을 확인할 수 없어요. 로그인 상태를 확인해 주세요.";
      case 404: return "이 계정에서 확인할 수 있는 상담이 없어요.";
      case 409: return "상담 상태가 바뀌었어요. 현재 상태를 다시 확인해 주세요.";
      case 410: return error.code === "FOLLOWUP_CLOSED" ? "추가질문 제출 시간이 지났어요." : "임시 상담 결과의 조회 기간이 끝났어요.";
      case 429: return "오늘 상담 횟수를 모두 사용했어요.";
      case 503: return "현재 AI 상담을 이용할 수 없어요.";
    }
  }
  return "요청 결과를 확인하지 못했어요. 로그인 상태와 연결을 확인해 주세요.";
}

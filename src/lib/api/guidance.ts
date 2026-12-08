import { apiFetch } from "./client";
import { ApiResponseError } from "./errors";

export type Usage = { remaining: number; canStart: boolean; nextAvailableAt: string | null };
export type Choice = { questionId: string; optionId: string };
export type Question = { id: string; prompt: string; options: { id: string; label: string }[] };
type Citation = { title: string; version: number; url: string; quote: string };
type Block = { citations: Citation[] } & (
  | { kind: "PARAGRAPH" | "NOTICE"; text: string }
  | { kind: "LIST" | "STEPS"; items: string[] }
  | { kind: "TABLE"; columns: string[]; rows: string[][] }
);
export type Guide = { status: "FULL" | "PARTIAL" | "INSUFFICIENT"; blocks: Block[]; missing: string[] };
export type Consultation = {
  id: string;
  state: "INITIAL" | "CHOOSING" | "FOLLOWUP" | "READY" | "FAILED" | "EXPIRED";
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

export type Recoverable = { id: string; day: string; slot: number; nextChangeAt: string; state: "INITIAL" | "CHOOSING" | "FOLLOWUP" | "READY" };

// Recheck against the server instead of expiring a session from the device clock.
export function recheckDelay(deadline: string) {
  const remaining = Date.parse(deadline) - Date.now();
  return remaining > 0 ? remaining + 1 : 60_000;
}

export function recoverableGuidance(signal: AbortSignal) {
  return apiFetch<Recoverable[]>("/guidance/recoverable", { cache: "no-store", signal });
}

export function findGuidanceStart(accountId: string, startKey: string) {
  return apiFetch<Consultation>("/guidance/start-status", {
    method: "POST", cache: "no-store", expectedAccountId: accountId, body: { startKey },
  });
}

export function startGuidance(accountId: string, startKey: string, question: string) {
  return apiFetch<Consultation>("/guidance", { method: "POST", cache: "no-store", expectedAccountId: accountId,
    body: { startKey, question, consent: true } });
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

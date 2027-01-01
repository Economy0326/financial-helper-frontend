"use client";

import { OfficialDocumentStrip } from "@/components/financial-information/OfficialDocumentStrip";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiResponseError } from "@/lib/api/errors";
import { findGuidanceStart, guidanceError, startGuidance, usageQuery, recoveryQuery, type Recoverable } from "@/lib/api/guidance";
import { useSessionQuery } from "@/lib/query/session";

export default function StartGuidancePage() {
  const owner = useSessionQuery().data?.accountId;
  return owner ? <StartForm key={owner} owner={owner} /> : null;
}

function StartForm({ owner }: { owner: string }) {
  const router = useRouter();
  const client = useQueryClient();
  const usage = useQuery(usageQuery(owner));
  const recovery = useQuery(recoveryQuery(owner));
  const [replacement, setReplacement] = useState<Pick<Recoverable, "id" | "state">>();
  const current = recovery.data;
  const processing = current?.state === "INITIAL" || current?.state === "FOLLOWUP";
  const [question, setQuestion] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const storageKey = "guidance-start:" + owner;
  const [pendingKey, setPendingKey] = useState<string | null>(() => {
    try { return sessionStorage.getItem(storageKey); } catch { return null; }
  });
  const [notFound, setNotFound] = useState(false);
  const awaitingLookup = !!pendingKey && !notFound;
  const allowed = usage.data?.canStart && recovery.isSuccess && !processing && !awaitingLookup;

  function remember(key: string | null) {
    setPendingKey(key);
    try {
      if (key) sessionStorage.setItem(storageKey, key);
      else sessionStorage.removeItem(storageKey);
    } catch { /* The same intent stays in memory when browser storage is unavailable. */ }
  }

  async function lookup() {
    if (!pendingKey || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const view = await findGuidanceStart(owner, pendingKey);
      router.replace(`/guidance/${encodeURIComponent(view.id)}`);
      remember(null);
    } catch (failure) {
      if (failure instanceof ApiResponseError && failure.status === 404) {
        setNotFound(true);
        setError("아직 접수된 상담이 없어요. 다시 시작하면 같은 요청 번호로 확인합니다.");
      } else {
        if (failure instanceof ApiResponseError && failure.status === 410) remember(null);
        setError(guidanceError(failure));
      }
      lock.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!allowed || !consent || !question.trim() || lock.current) return;
    if (current) setReplacement({ id: current.id, state: current.state });
    else void start();
  }

  async function start(previous?: Pick<Recoverable, "id" | "state">) {
    setReplacement(undefined);
    if (!allowed || !consent || !question.trim() || lock.current) return;
    if (previous?.id !== current?.id || previous?.state !== current?.state) {
      setError("상담 상태가 바뀌었어요. 현재 상담을 다시 확인해 주세요.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      // Only the opaque key survives refresh. The original question stays in memory.
      const key = pendingKey ?? crypto.randomUUID();
      remember(key);
      const view = await startGuidance(owner, key, question.trim(), previous);
      router.replace(`/guidance/${encodeURIComponent(view.id)}`);
      remember(null);
    } catch (failure) {
      if (failure instanceof ApiResponseError && failure.status === 409) {
        setReplacement(undefined);
        setConsent(false);
        await recovery.refetch();
      }
      setNotFound(failure instanceof ApiResponseError && (failure.status === 400 || failure.status === 409));
      if (failure instanceof ApiResponseError && failure.status === 410) remember(null);
      setError(guidanceError(failure));
      lock.current = false;
      setBusy(false);
    } finally {
      void client.invalidateQueries({ queryKey: ["guidance-usage", owner] });
    }
  }

  return <form onSubmit={submit} className="space-y-5">
    <h1 className="text-3xl font-bold">AI에게 쉽게 설명받기</h1>
    {pendingKey && !busy && <button type="button" className="min-h-12 rounded-control border px-5"
      onClick={() => void lookup()}>이전 시작 요청 확인 · 추가 차감 없음</button>}
    {recovery.isError && <button type="button" onClick={() => void recovery.refetch()}>이전 상담 상태 다시 확인</button>}
    {current && <section aria-label="이전 상담" className="space-y-3 rounded-card bg-surface p-5">
      <p>{processing ? "이전 상담을 처리하고 있어요. 완료 후 새 상담을 시작할 수 있어요." : "새 상담이 접수되면 저장하지 않은 이전 상담은 끝나고 오늘 이용 횟수가 1회 차감돼요."}</p>
      <div className="flex flex-wrap gap-4">
        <button type="button" onClick={() => router.push("/guidance/"+current.id+(["READY","FALLBACK"].includes(current.state)?"/result":""))}>이전 상담 이어서 하기</button>
        <button type="button" onClick={() => router.push("/")}>취소</button>
      </div>
    </section>}
    {replacement && <ConfirmDialog title="새로운 상담을 시작할까요?"
      description="저장하지 않은 기존 상담은 더 이상 이어갈 수 없습니다. 필요한 내용은 기존 상담에서 먼저 저장해 주세요."
      confirmLabel="새 상담 시작" onCancel={() => setReplacement(undefined)} onConfirm={() => void start(replacement)} />}
    <label className="block font-bold" htmlFor="guidance-question">어떤 금융정보가 궁금하세요?</label>
    <textarea id="guidance-question" rows={6} maxLength={1500} required disabled={busy} value={question}
      onChange={event => setQuestion(event.target.value)} aria-describedby="privacy" className="w-full rounded-control border border-border-strong bg-surface p-4" />
    <p id="privacy" className="text-foreground-muted">이름·연락처·계좌번호 등 개인정보는 입력하지 마세요.</p>
    <OfficialDocumentStrip forGuidance />
    <section aria-labelledby="ai-consent-title" className="space-y-4 rounded-card border border-border bg-surface p-5 sm:p-7">
      <h2 id="ai-consent-title" className="text-2xl font-bold">상담 시작 전 확인해 주세요</h2>
      <p>질문과 선택한 답변, 관련 공식문서 근거를 외부 AI(OpenAI)에 보내 설명을 작성해요. AI가 조건이나 예외를 놓칠 수 있으니 공식 원문을 함께 확인해 주세요.</p>
      {usage.isSuccess && <p className="font-bold">오늘 남은 상담 {usage.data.remaining}회</p>}
      <p>오늘 밤 12시(한국 시간)까지 이어서 이용하고 저장할 수 있어요. 자정 전에 접수한 답변이 자정 이후에 완성되면 그 결과는 완료 후 10분간 확인하고 저장할 수 있어요.</p>
      <p>시작하면 상담 1회가 차감됩니다. 시작 후 실패하거나 중단해도 복구되지 않아요. 추가질문에 답할 때는 더 차감되지 않아요.</p>
      {usage.isSuccess && !usage.data.canStart && <p>{usage.data.remaining === 0
        ? `오늘 이용량을 모두 사용했어요.${usage.data.nextAvailableAt ? " 다음 이용 가능 시각: " + new Date(usage.data.nextAvailableAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) + " (한국 시간)" : ""}`
        : "현재 AI 상담을 이용할 수 없어요."}</p>}
      <p>홈에서 진행 중인 상담 한 건을 이어갈 수 있어요. 결과는 직접 저장해야 상담 기록에 남아요. 저장 없이 끝낸 상담은 다시 열 수 없어요.</p>
      {usage.isError && <p role="alert">남은 횟수를 확인할 수 없어요. <button type="button" onClick={() => void usage.refetch()}>다시 확인</button></p>}
      <label className="flex min-h-12 cursor-pointer items-center gap-3"><input type="checkbox" checked={consent} disabled={busy}
        onChange={event => setConsent(event.target.checked)} className="size-5 shrink-0" />외부 AI 이용과 상담 1회 차감에 동의합니다.</label>
    </section>
    {error && <p role="alert" className="text-danger">{error}</p>}
    <button disabled={!allowed || !consent || !question.trim() || busy} className="min-h-12 rounded-control bg-primary px-6 font-bold text-white disabled:opacity-50">
      {busy ? "상담 처리 중…" : "상담 시작하기"}
    </button>
  </form>;
}

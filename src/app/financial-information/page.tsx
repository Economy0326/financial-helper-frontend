"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { EvidenceList } from "@/components/financial-information/DocumentEvidenceList";
import { AppHeader } from "@/components/layout/AppHeader";
import { useSessionQuery } from "@/lib/query/session";
import {
  createEvidenceReport, getInformationTopics, searchDocumentEvidence,
  type ClarificationOption, type ClarificationSelection,
} from "@/lib/api/document-evidence";
import { clarificationCondition, visibleSnapshot } from "@/lib/financial-information/document-evidence-state.mjs";

import { useInformationFlow } from "@/lib/financial-information/information-flow";


function QuestionFlow({ authenticated }: { authenticated: boolean }) {
  const flow = useInformationFlow();
  const { question, submitted, snapshot, busy, error, condition } = flow;
  const setQuestion = flow.setQuestion;
  const [snapshotId, setSnapshotId] = useState<string | null>(null);
  const { saved, setSaved } = flow;
  const [showResult, setShowResult] = useState(false);
  const [retryQuestion, setRetryQuestion] = useState("");
  const [retrySelection, setRetrySelection] = useState<ClarificationSelection | undefined>();
  const [topics, setTopics] = useState<string[]>([]);
  const [topicsStatus, setTopicsStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => { let live = true; void getInformationTopics().then(value => { if (live) { setTopics(value); setTopicsStatus("ready"); } }).catch(() => { if (live) setTopicsStatus("error"); }); return () => { live = false; }; }, []);
  const [applicabilityUncertain, setApplicabilityUncertain] = useState(false);

  useEffect(() => { useInformationFlow.getState().reset(); return () => useInformationFlow.getState().reset(); }, []);
  async function search(input: string, selection?: ClarificationSelection) {
    const id = useInformationFlow.getState().begin();
    setShowResult(!selection && useInformationFlow.getState().steps.length === 0);
    useInformationFlow.setState({ snapshot: null });
    setRetryQuestion(input);
    setRetrySelection(selection);
    setSaved(false);
    try {
      const result = await searchDocumentEvidence(input, selection);
      if (useInformationFlow.getState().requestId !== id) return;
      const missing = result.status === "READY_CANDIDATES" ? clarificationCondition(input, visibleSnapshot(result))
        : result.status === "NEEDS_CLARIFICATION" ? "어떤 금융정보와 내용이 궁금한지 더 알려 주세요." : null;
      setSnapshotId(result.snapshotId); setApplicabilityUncertain(false);
      useInformationFlow.getState().finish(id, result, input, missing);
    } catch { useInformationFlow.getState().fail(id); }
  }
  async function run(action: (id: number) => Promise<void>) {
    const id = useInformationFlow.getState().begin();
    try { await action(id); }
    catch { useInformationFlow.getState().fail(id); return; }
    if (useInformationFlow.getState().requestId === id) useInformationFlow.setState({ busy: false });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!question.trim() || busy) return;
    setSnapshotId(null); void search(question.trim());
  }
  function chooseOption(option: ClarificationOption) {
    if (busy) return;
    const question = useInformationFlow.getState().submitted;
    useInformationFlow.getState().answer(option.label);
    void search(question, { title: option.title, purpose: option.purpose });
  }
  function changeAnswer(index: number, option: ClarificationOption) {
    if (busy) return;
    useInformationFlow.getState().revisit(index);
    setSnapshotId(null); setSaved(false); setShowResult(false);
    chooseOption(option);
  }
  const evidence = flow.stage === "result" && showResult ? visibleSnapshot(snapshot) : [];
  return <>
    {flow.stage === "input" && <form onSubmit={submit} className="mt-6 space-y-3">
      <label htmlFor="question" className="sr-only">금융정보 질문</label>
      <p className="text-center text-sm text-foreground-muted">이름, 연락처, 계좌번호 등 개인정보는 입력하지 마세요.</p>
      <textarea id="question" value={question} onChange={(event) => setQuestion(event.target.value)} rows={7}
        className="min-h-56 w-full rounded-control border border-border bg-surface p-4 text-left" placeholder="궁금한 내용을 자유롭게 입력하세요" required />
      <div><p className="text-center text-sm font-semibold">현재 답변 가능한 문서 주제</p>
        {topicsStatus === "loading" && <p role="status" className="text-center text-sm">주제를 불러오고 있어요.</p>}
        {topicsStatus === "error" && <p role="status" className="text-center text-sm">주제를 불러오지 못했어요. 질문을 직접 입력할 수 있어요.</p>}
        {topicsStatus === "ready" && topics.length === 0 && <p className="text-center text-sm">현재 표시할 주제가 없어요.</p>}
        {topics.length > 0 && <div className="topic-scroll mt-2 flex gap-3 overflow-x-auto">{topics.map(topic => <button key={topic} type="button" className="shrink-0 rounded-control bg-primary-subtle px-4 py-2 font-semibold text-primary" onClick={() => setQuestion(`${topic}에 대해 알려 주세요`)}>{topic}</button>)}</div>}
      </div>
      <div className="flex justify-center"><button type="submit" disabled={busy || !question.trim()} className="rounded-control bg-primary px-5 py-3 font-bold text-primary-foreground disabled:opacity-50">금융정보 확인하기</button></div>
    </form>}
    {busy && <p role="status" className="mt-4">최신 근거를 확인하고 있어요.</p>}
    {error && <p role="alert" className="mt-4">{error}</p>}
    {error && retryQuestion && <button type="button" disabled={busy} className="mt-3 rounded-control border px-4 py-2" onClick={() => void search(retryQuestion, retrySelection)}>다시 시도</button>}
    {flow.stage !== "input" && !(flow.stage === "result" && showResult) && <section className="mt-6 space-y-4" aria-label="질문 대화">
      <p className="text-center font-semibold">{question}</p>
      {flow.steps.map((step, index) => <div key={index} className="space-y-3">
        <div className="mr-auto max-w-[90%] rounded-card bg-surface p-4 shadow-card"><p className="font-bold">{step.snapshot?.options?.some(option => option.purpose) ? "어떤 내용이 궁금하세요?" : "어떤 금융정보가 궁금하세요?"}</p>
          <div className="mt-3 flex flex-wrap gap-3">{step.snapshot?.options?.map((option, optionIndex) => <button key={`${option.title}-${option.purpose}-${optionIndex}`} type="button" disabled={busy} className="rounded-control border border-border bg-background px-4 py-2 text-left" onClick={() => changeAnswer(index, option)}>{option.label}</button>)}</div>
        </div>
        <p className="ml-auto w-fit max-w-[85%] break-keep rounded-card bg-primary-subtle px-4 py-3 text-left font-semibold text-primary [overflow-wrap:break-word]">{step.answer}</p>
      </div>)}
      {(flow.stage === "clarification" || flow.stage === "stop") && condition && snapshot && <div className="mr-auto max-w-[90%] rounded-card bg-surface p-4 shadow-card">
        <p className="font-bold">{snapshot.status === "NEEDS_CLARIFICATION" ? (snapshot.options?.some(option => option.purpose) ? "어떤 내용이 궁금하세요?" : "어떤 금융정보가 궁금하세요?") : `문서에 다음 조건이 있어요: ${condition}`}</p>
        <div className="mt-3 flex flex-wrap gap-3">{snapshot.options?.map((option, index) => <button key={`${option.title}-${option.purpose}-${index}`} type="button" disabled={busy} className="rounded-control border border-border bg-background px-4 py-2 text-left" onClick={() => chooseOption(option)}>{option.label}</button>)}
          {snapshot.status === "READY_CANDIDATES" && <button type="button" disabled={busy} className="rounded-control border border-border bg-background px-4 py-2" onClick={() => { setApplicabilityUncertain(true); setShowResult(true); useInformationFlow.setState({ stage: "result", condition: null }); }}>확인된 정보 보기</button>}
          <button type="button" disabled={busy} className="rounded-control border border-border bg-background px-4 py-2" onClick={() => flow.stop()}>해당하는 항목 없음</button>
        </div></div>}
      {flow.stage === "stop" && <p role="status" className="text-center">확인할 수 있는 정보를 찾지 못했어요. 이전 선택을 바꾸거나 메인에서 새 질문을 시작해 주세요.</p>}
      {flow.stage === "result" && !showResult && <div className="text-center"><button type="button" className="font-bold text-primary underline" onClick={() => setShowResult(true)}>결과 확인하기</button></div>}
    </section>}
    {flow.stage === "result" && snapshot?.status === "STALE" && <p role="status" className="mt-6">근거가 변경되어 내용을 표시할 수 없어요. 종료하고 다시 검색해 주세요.</p>}
    {applicabilityUncertain && <p role="status" className="mt-4">입력한 내용만으로 개인별 적용 여부를 확인할 수 없어요. 아래 문서의 조건과 예외를 확인해 주세요.</p>}
    {evidence.length > 0 && <section className="mt-8 space-y-4 text-left"><h2 className="text-xl font-bold">질문과 확인된 공식 정보</h2>
      <div className="rounded-card bg-surface p-4"><h3 className="font-bold">확인한 질문</h3><p className="mt-1 whitespace-pre-wrap">{question || submitted}</p>
        {flow.steps.length > 0 && <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-foreground-muted">{flow.steps.map((step, index) => <li key={index}>{step.snapshot?.options?.find(option => option.label === step.answer)?.purpose ? "선택한 내용" : "선택한 문서"}: {step.answer}</li>)}</ul>}
      </div>
      <p className="text-sm text-foreground-muted">문서의 내용을 보여드려요. 여러 상품을 함께 안내하는 일반 절차일 수 있으므로 질문한 상품의 적용 여부와 현재 효력은 별도 확인이 필요해요.</p>
      {/(비교|차이|다른\s*점)/.test(submitted) && <p role="status">각 문서에서 확인된 내용을 구분해 보여드려요. 문서에서 직접 확인되지 않은 차이는 확정할 수 없어요.</p>}
      {(snapshot?.missingPurposes?.length ?? 0) > 0 && <p role="status">질문 중 {snapshot?.missingPurposes?.join(", ")}에 대해서는 확인된 근거를 찾지 못했어요.</p>}
      <EvidenceList evidence={evidence} metadataAlignment="left" />
    </section>}
    {flow.stage === "result" && showResult && <div className="mt-6 flex flex-wrap justify-end gap-3">
      {authenticated && snapshotId && snapshot?.status === "READY_CANDIDATES" && <button disabled={busy || saved} className="rounded-control bg-primary px-4 py-3 font-bold text-primary-foreground disabled:opacity-50" onClick={() => { if (saved || busy) return; void run(async id => { await createEvidenceReport(snapshotId, submitted); if (useInformationFlow.getState().requestId === id) setSaved(true); }); }}>{saved ? "결과 저장 완료" : busy ? "저장 중..." : "결과 저장하기"}</button>}
      <Link href="/" className="inline-flex min-h-11 items-center rounded-control border border-border px-4 py-3 font-semibold" onClick={event => { if (!saved && !window.confirm("진행 중인 질문을 종료할까요?")) event.preventDefault(); }}>메인으로 돌아가기</Link>
    </div>}
    {saved && <p role="status" className="mt-3 text-right text-sm text-primary">저장했어요. 상담 기록에서 다시 확인할 수 있어요.</p>}
  </>;
}

export default function FinancialInformationPage() {
  const session = useSessionQuery();
  const hasQuestion = useInformationFlow(state => !state.saved && Boolean(state.question.trim() || state.submitted));
  return <div className="min-h-dvh bg-background"><AppHeader logoOnly confirmLeave={hasQuestion} /><main className="mx-auto max-w-3xl px-5 pb-10 pt-2 sm:pt-4">
    <h1 className="text-center text-3xl font-bold">금융정보 질문하기</h1>
    {session.isPending ? <p role="status" className="mt-6">로그인 상태를 확인하고 있어요.</p>
      : session.isError ? <p role="alert" className="mt-6">로그인 상태를 확인하지 못했어요. 다시 접속해 주세요.</p>
      : <QuestionFlow key={session.data?.accountId ?? "guest"} authenticated={Boolean(session.data?.authenticated && session.data.accountId)} />}
  </main></div>;
}

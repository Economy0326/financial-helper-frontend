"use client";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useState } from "react";
import type { Choice, Question } from "@/lib/api/guidance";

export function GuidanceQuestions({ questions, busy, finish }: {
  questions: Question[]; busy: boolean; finish: (choices: Choice[] | null) => void;
}) {
  const [step, setStep] = useState<number | null>(null);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const choices = questions.flatMap(q => q.options.some(o => o.id === selected[q.id])
    ? [{ questionId: q.id, optionId: selected[q.id] }] : []);
  const q = step === null ? undefined : questions[step];
  const action = "min-h-12 rounded-control bg-primary px-5 font-semibold text-white disabled:opacity-50";
  const secondary = "min-h-12 rounded-control border border-border px-5 font-semibold";

  const [confirmSkip, setConfirmSkip] = useState(false);
  const skipLabel = "추가질문 없이 안내문 보기";
  const skipButton = <button className="compact-button shrink-0" disabled={busy} onClick={() => setConfirmSkip(true)}>{skipLabel}</button>;
  const dialog = confirmSkip && <ConfirmDialog title="추가질문 없이 안내문을 볼까요?"
    description="지금까지 확인된 내용으로 안내합니다. 추가질문의 답변은 이번 안내에 반영되지 않습니다."
    cancelLabel="질문 계속하기" confirmLabel="안내문 보기" onCancel={() => setConfirmSkip(false)}
    onConfirm={() => { setConfirmSkip(false); if (!busy) finish(null); }} />;

  if (step === null) return <section className="space-y-4">
    <h1 className="text-3xl font-bold">추가로 확인할 내용이 있어요</h1>
    <p>질문 {questions.length}개에 답하면 선택한 조건으로 다시 찾아드려요. 지금 확인된 내용만 볼 수도 있어요.</p>
    <div className="flex flex-wrap gap-3">
      {skipButton}
      <button className={action} disabled={busy} onClick={() => setStep(0)}>추가질문에 답하기</button>
    </div>
    {dialog}
  </section>;

  return <section className="space-y-5">
    <h1 className="text-3xl font-bold">{q ? "추가질문" : "선택한 답변 확인"}</h1>
    {q ? <>
      <p aria-live="polite" className="text-foreground-muted">질문 {step + 1} / {questions.length}</p>
      <div className="space-y-4 rounded-card bg-surface px-5 py-7 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 id="followup-question" className="min-w-0 grow basis-64 text-lg font-bold">{q.prompt}</h2>
          {skipButton}
        </div>
        <fieldset key={q.id} disabled={busy} aria-labelledby="followup-question">
        <div className="flex flex-wrap gap-2">{q.options.map(option =>
          <label key={option.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control bg-surface-subtle px-4 py-2">
            <input type="radio" name={q.id} checked={selected[q.id] === option.id}
              onChange={() => setSelected({ ...selected, [q.id]: option.id })} />{option.label}
          </label>)}</div>
        </fieldset>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <button className={secondary} onClick={() => setStep(step === 0 ? null : step - 1)}>이전</button>
        <button className={secondary} onClick={() => {
          setSelected({ ...selected, [q.id]: "" }); setStep(step + 1);
        }}>이 질문 건너뛰기</button>
        <button className={action} disabled={busy || !selected[q.id]} onClick={() => setStep(step + 1)}>{step === questions.length - 1 ? "선택한 답변 확인" : "다음"}</button>
      </div>
    </> : <>
      <ul className="space-y-4">{questions.map((item, index) =>
        <li key={item.id} className="space-y-2">
          <p className="mr-auto w-fit rounded-card bg-surface p-3 shadow-card">{item.prompt}</p>
          <button disabled={busy} className="ml-auto block rounded-card bg-primary-subtle px-4 py-3 text-primary" onClick={() => setStep(index)}>
            {item.options.find(o => o.id === selected[item.id])?.label ?? "건너뜀"} · 수정
          </button>
        </li>)}</ul>
      <div className="flex flex-wrap justify-end gap-2">
        {skipButton}
        {choices.length > 0 && <button className={action} disabled={busy} onClick={() => finish(choices)}>선택한 답변 제출</button>}
      </div>
    </>}
    {dialog}
  </section>;
}

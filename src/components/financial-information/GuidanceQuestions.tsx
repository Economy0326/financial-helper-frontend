"use client";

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

  if (step === null) return <section className="space-y-4">
    <h1 className="text-3xl font-bold">추가로 확인할 내용이 있어요</h1>
    <p>질문 {questions.length}개에 답하면 선택한 조건으로 다시 찾아드려요. 지금 확인된 내용만 볼 수도 있어요.</p>
    <div className="flex flex-wrap gap-3">
      <button className={secondary} disabled={busy} onClick={() => finish(null)}>현재 내용으로 설명받기</button>
      <button className={action} disabled={busy} onClick={() => setStep(0)}>추가질문에 답하기</button>
    </div>
  </section>;

  return <section className="space-y-5">
    <h1 className="text-3xl font-bold">{q ? "추가질문" : "선택한 답변 확인"}</h1>
    {q ? <>
      <p aria-live="polite" className="text-foreground-muted">질문 {step + 1} / {questions.length}</p>
      <fieldset key={q.id} disabled={busy} className="rounded-card bg-surface p-5 shadow-card">
        <legend className="rounded-card bg-surface px-3 py-2 text-lg font-bold">{q.prompt}</legend>
        <div className="flex flex-wrap gap-2">{q.options.map(option =>
          <label key={option.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control bg-surface-subtle px-4 py-2">
            <input type="radio" name={q.id} checked={selected[q.id] === option.id}
              onChange={() => setSelected({ ...selected, [q.id]: option.id })} />{option.label}
          </label>)}</div>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button className={secondary} onClick={() => setStep(step === 0 ? null : step - 1)}>이전</button>
        <button className={secondary} onClick={() => {
          setSelected({ ...selected, [q.id]: "" }); setStep(step + 1);
        }}>이 질문 건너뛰기</button>
        <button className={action} disabled={!selected[q.id]} onClick={() => setStep(step + 1)}>다음</button>
      </div>
    </> : <>
      <ul className="space-y-4">{questions.map((item, index) =>
        <li key={item.id} className="space-y-2">
          <p className="mr-auto w-fit rounded-card bg-surface p-3 shadow-card">{item.prompt}</p>
          <button disabled={busy} className="ml-auto block rounded-card bg-primary-subtle px-4 py-3 text-primary" onClick={() => setStep(index)}>
            {item.options.find(o => o.id === selected[item.id])?.label ?? "건너뜀"} · 수정
          </button>
        </li>)}</ul>
      <button className={action} disabled={busy} onClick={() => finish(choices.length ? choices : null)}>
        {choices.length ? "선택한 답변 제출" : "현재 내용으로 설명받기"}
      </button>
    </>}
    {(q || choices.length > 0) && <button className={secondary} disabled={busy} onClick={() => finish(null)}>현재 내용으로 설명받기</button>}
  </section>;
}

"use client";

import { useEffect, useState } from "react";
import { officialHttpsUrl } from "@/lib/financial-information/document-evidence-state.mjs";
import { changedText } from "./changedText";
import { markReportChangeRead, reportChanges, type ChangeExcerpt, type ReportChange, type AvailableReportChange } from "@/lib/api/document-evidence";
import { ApiResponseError } from "@/lib/api/errors";

function Excerpt({ item, other, label }: { item: ChangeExcerpt; other?: ChangeExcerpt | null; label: string }) {
  const url = officialHttpsUrl(item.officialUrl);
  const fields = [["문장", item.statement, other?.statement], ["조건", item.conditions.join("\n"), other?.conditions.join("\n")],
    ["예외", item.exceptions.join("\n"), other?.exceptions.join("\n")]] as const;
  return <section className="min-w-0 space-y-2 rounded-control border border-border p-3">
    <h4 className="font-bold">{label} · 판본 {item.version}</h4>
    {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary underline">{item.title}</a> : <p>{item.title}</p>}
    <dl>{fields.map(([name, text, compared]) => <div key={name}><dt className="mt-2 font-semibold">{name}</dt>
      <dd className="whitespace-pre-wrap break-words">{changedText(text, compared)}</dd></div>)}</dl>
  </section>;
}

function ViewedChange({ report, change, dismiss }: { report: string; change: AvailableReportChange; dismiss: () => void }) {
  const [receipt, setReceipt] = useState(change.readAt ? "read" : "pending");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (change.readAt) return;
    let live = true;
    void markReportChangeRead(report, change.pathKey).then(() => { if (live) setReceipt("read"); })
      .catch(error => {
        if (live) setReceipt(error instanceof ApiResponseError && [401,403,404,409].includes(error.status) ? "unavailable" : "failed");
      });
    return () => { live = false; };
  }, [report, change.pathKey, change.readAt, attempt]);
  if (receipt === "unavailable") return <p role="status">현재 이 변경을 확인할 수 없어요. 기록을 다시 열어 주세요.</p>;
  const { previous, previousVersion, current } = change.comparison;
  return <div className="space-y-2">
    <p>Reviewer 변경 확인 · {new Date(change.confirmedAt).toLocaleString("ko-KR", {timeZone:"Asia/Seoul"})}</p>
    <div className="grid gap-2 sm:grid-cols-2">{previous ? <Excerpt item={previous} other={current} label="저장 당시 근거" />
      : <p>저장 당시 판본 {previousVersion}의 발췌 권한을 확인할 수 없어 내용을 표시하지 않아요.</p>}
      <Excerpt item={current} other={previous} label="현재 승인 근거" /></div>
    <p role="status">{receipt === "read" ? "확인한 변경입니다." : receipt === "failed" ? "확인 상태를 저장하지 못했어요." : "확인 상태 저장 중…"}</p>
    {receipt === "failed" && <button onClick={() => setAttempt(n => n + 1)}>확인 상태 다시 저장</button>}
    <button onClick={dismiss} className="text-primary underline">비교 닫기</button>
  </div>;
}

export function ReportChanges({ report }: { report: string }) {
  const [items, setItems] = useState<ReportChange[]>([]);
  const [opened, setOpened] = useState<AvailableReportChange | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void reportChanges(report).then(value => { if (live) setItems(value); })
      .catch(() => { if (live) setError("변경 여부를 확인할 수 없어요."); });
    return () => { live = false; };
  }, [report]);
  async function open(id: string) {
    setBusy(true); setError(""); setOpened(null);
    try {
      const fresh = await reportChanges(report);
      setItems(fresh);
      const found = fresh.find(item => item.pathKey === id);
      if (found?.comparison) setOpened(found);
      else setError("현재 이 변경을 확인할 수 없어요.");
    } catch { setError("변경 내용을 불러올 수 없어요."); }
    finally { setBusy(false); }
  }
  return <>{error && <p role="alert">{error}</p>}{items.length > 0 && <section aria-label="공식 근거 변경" className="space-y-3">
    <h3 className="text-lg font-bold">공식 근거 변경</h3>
    {items.some(item => !item.comparison) && <p>저장 이후 공식 근거의 변경 이력이 있으나, 현재 판본까지의 연결을 확인할 수 없습니다.</p>}
    {items.filter(item => item.comparison !== null).map(item => <div key={item.pathKey}>{opened?.pathKey === item.pathKey
      ? <ViewedChange report={report} change={opened} dismiss={() => setOpened(null)} />
      : <button disabled={busy} className="text-primary underline" onClick={() => void open(item.pathKey)}>
        {item.comparison.current.title} · 판본 {item.comparison.previousVersion} → {item.comparison.current.version} 변경 내용 확인</button>}</div>)}
  </section>}</>;
}

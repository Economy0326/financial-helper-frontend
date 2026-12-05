"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ReportChanges } from "@/components/financial-information/ReportChanges";
import { Suspense, useEffect, useState } from "react";
import { AppHeader } from "@/components/layout/AppHeader";
import { EvidenceList } from "@/components/financial-information/DocumentEvidenceList";
import { listEvidenceReports, getEvidenceReport, deleteEvidenceReport, type ReportSummary, type EvidenceReport } from "@/lib/api/document-evidence";
import { ApiResponseError } from "@/lib/api/errors";
import { useSessionQuery } from "@/lib/query/session";

function date(value: string | null) {
  return value ? new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "미확인";
}

export default function LegacyReports() {
  const session = useSessionQuery();
  return <div><AppHeader /><main className="mx-auto max-w-3xl px-5 pb-10 pt-2 sm:pt-4 space-y-4">
    <h1 className="text-center text-3xl font-bold">상담 기록</h1>
    {session.isLoading ? <p role="status" className="text-center">확인 중...</p> : !session.data?.authenticated
      ? <p className="text-center">상담 기록은 <Link className="text-primary underline" href="/auth/login">로그인</Link> 후 볼 수 있어요.</p>
      : <Suspense fallback={<p>불러오는 중...</p>}><ReportRoute key={session.data.accountId} /></Suspense>}
  </main></div>;
}

function ReportRoute() {
  const id = useSearchParams().get("report");
  return <Records key={id ?? "list"} id={id} />;
}

function Records({ id }: { id: string | null }) {
  const router = useRouter();
  const [items, setItems] = useState<ReportSummary[] | null>(null);
  const [selected, setSelected] = useState<EvidenceReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    const request = id ? getEvidenceReport(id).then(value => { if (live) setSelected(value); })
      : listEvidenceReports().then(value => { if (live) setItems(value); });
    void request.catch(() => { if (live) setError("저장한 정보를 불러오지 못했어요."); });
    return () => { live = false; };
  }, [id]);
  async function remove(id: string) {
    if (busy || !window.confirm("저장한 금융정보를 삭제할까요?")) return;
    setBusy(true); setError("");
    try { await deleteEvidenceReport(id); router.replace("/reports?legacy=1"); }
    catch (reason) { setError(reason instanceof ApiResponseError && reason.status === 403 ? "삭제 권한 또는 보안 확인에 실패했어요. 로그인 상태를 확인하고 다시 시도해 주세요." : "삭제하지 못했어요. 다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  return <>
      {error && <p role="alert" className="text-center text-danger">{error}</p>}
      {selected ? <section className="space-y-4">{selected.question?.trim() !== "상담 기록" && <h2 className="text-center text-xl font-bold">{selected.question}</h2>}
        {selected.status === "STALE" ? <p className="text-center">저장 당시 근거가 변경되어 현재 정보를 표시할 수 없어요. 다시 검색해 주세요.</p> : <>{selected.status === "PARTIAL" && <p className="text-center">일부 근거가 변경되어 현재 확인 가능한 내용만 표시해요.</p>}<EvidenceList evidence={selected.evidence} metadataAlignment="left" /></>}
        <ReportChanges key={selected.reportId} report={selected.reportId} />
        <Link className="text-primary underline" href="/reports?legacy=1">기록 목록</Link>
        <p className="text-right text-sm">저장일: {date(selected.createdAt)}</p><div className="flex justify-end"><button disabled={busy} className="rounded-control border border-border px-4 py-2" onClick={() => void remove(selected.reportId)}>{busy ? "처리 중..." : "삭제하기"}</button></div>
      </section> : error ? null : !items ? <p role="status" className="text-center">불러오는 중...</p> : items.length === 0 ? <p className="text-center">저장한 상담 기록이 아직 없어요.</p> : <ul className="space-y-3">{items.map(item => <li key={item.reportId} className="border-b border-border p-4"><button disabled={busy} className="block w-full text-left text-[1.3rem] font-bold text-foreground hover:underline focus-visible:underline" onClick={() => router.push(`/reports?report=${encodeURIComponent(item.reportId)}`)}>{item.question}</button>
        {item.hasEvidenceChange && <span className="mt-1 inline-block rounded-control bg-primary-subtle px-2 py-1 text-sm font-semibold text-primary">근거 변경</span>}
        <p className="mt-2 text-right text-sm text-foreground-muted">저장일: {date(item.createdAt)}</p></li>)}</ul>}
    </>;
}

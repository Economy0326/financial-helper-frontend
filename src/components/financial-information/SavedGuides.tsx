"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { flushSync } from "react-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ApiResponseError } from "@/lib/api/errors";
import { deleteSavedGuide, endGuidance, guidanceError, listGuides, readSavedGuide, saveGuide } from "@/lib/api/guidance";
import { useSessionQuery } from "@/lib/query/session";
import { FinancialGuide } from "./FinancialGuide";
import { ListPagination } from "@/components/ui/ListPagination";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

const button = "rounded-control border border-border-strong px-4 py-3 font-semibold disabled:opacity-50";
const listPath = "/guidance/reports";
const date = (value: string) => new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });

function reportError(error: unknown) {
  if (error instanceof ApiResponseError && error.code === "REPORT_UNAVAILABLE")
    return "현재 근거의 이용 권한이나 공개 상태를 확인할 수 없어 안내문을 제공할 수 없어요.";
  return guidanceError(error);
}

export function SaveGuideButton({ owner, id }: { owner: string; id: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const action = useMutation({ mutationFn: async (save: boolean) => {
    if (save) {
      await saveGuide(owner, id);
      router.replace(listPath + "/" + id);
    } else {
      await endGuidance(owner, id);
      router.replace("/");
    }
  }, retry: false });
  return <div className="space-y-2 pt-4 print:hidden">
    <p className="secondary">나중에 상담 기록에서 보려면 저장해 주세요.</p>
    <button className={button} disabled={action.isPending} onClick={() => action.mutate(true)}>상담 기록에 저장하기</button>
    <button className={button} disabled={action.isPending} onClick={() => setConfirm(true)}>저장하지 않고 상담 끝내기</button>
    {confirm && <ConfirmDialog title="상담을 끝낼까요?" description="끝내면 이 상담을 다시 이어가거나 저장할 수 없어요."
      confirmLabel="저장하지 않고 끝내기" onCancel={() => setConfirm(false)}
      onConfirm={() => { setConfirm(false); if (!action.isPending) action.mutate(false); }} />}
    {action.isError && <p role="alert">{reportError(action.error)}</p>}
  </div>;
}

export function SavedGuideList() {
  const owner = useSessionQuery().data?.accountId;
  const [page, setPage] = useState(0);
  const list = useQuery({ queryKey: ["saved-guides",owner,page], queryFn: ({signal}) => listGuides(page,signal),
    enabled: !!owner, retry: false, gcTime: 0, refetchOnMount: "always" });
  return <section className="space-y-5"><h1 className="text-3xl font-bold">상담 기록</h1>
    {list.isError ? <p role="alert">{reportError(list.error)} <button onClick={() => void list.refetch()}>다시 확인</button></p>
      : !list.data ? <p role="status">기록을 확인하고 있어요.</p>
      : !list.data.items.length ? <p className="secondary">{page ? "이 페이지에 저장한 안내문이 없어요." : "아직 저장한 안내문이 없어요. 상담 결과에서 ‘상담 기록에 저장하기’를 선택하면 여기에 표시됩니다."}</p>
      : <ul className="divide-y divide-border">{list.data.items.map(item =>
        <li key={item.id} className="py-3"><Link prefetch={false} href={listPath+"/"+encodeURIComponent(item.id)} className="block py-2 text-lg font-bold">{item.question}</Link>
          <p className="secondary">저장일 {date(item.savedAt)} (한국 시간)</p></li>)}</ul>}
    <ListPagination page={page} hasNext={!!list.data?.hasNext} onChange={setPage} />
  </section>;
}

export function SavedGuideDetail({ id }: { id: string }) {
  const owner = useSessionQuery().data?.accountId;
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [printing, setPrinting] = useState(false);
  const report = useQuery({ queryKey: ["saved-guide",owner,id], queryFn: ({signal}) => readSavedGuide(id,signal),
    enabled: !!owner, gcTime: 0, retry: false, refetchOnMount: "always", refetchOnWindowFocus: "always" });
  const remove = useMutation({ mutationFn: () => deleteSavedGuide(owner!,id), retry:false,
    onSuccess: () => router.replace(listPath) });
  async function print() {
    const checked = await report.refetch();
    if (!checked.isSuccess || !checked.data || !document.querySelector("[data-saved-report]")) return;
    flushSync(() => setPrinting(true));
    try { window.print(); } finally { setPrinting(false); }
  }
  const data=report.data;
  return <section data-saved-report className={printing ? "saved-guide-print space-y-5" : "space-y-5 print:hidden"}>
    {report.isError ? <p role="alert">{reportError(report.error)}</p>
      : !data || report.isFetching ? <p role="status">안내문을 확인하고 있어요.</p>
      : <><p className="text-xl font-bold">{data.summary.question}</p><p className="secondary">저장일 {date(data.summary.savedAt)} (한국 시간)</p>
        <FinancialGuide guide={data.guide} printing={printing} /></>}
    <div className="flex flex-wrap items-center gap-3 print:hidden">
      <Link href={listPath} className="mr-auto text-primary underline">← 상담 기록 목록</Link>
      {report.isSuccess && <button disabled={report.isFetching || remove.isPending} className="compact-button" onClick={() => void print()}>안내문 인쇄</button>}
      {(report.isSuccess || (report.error instanceof ApiResponseError && report.error.code==="REPORT_UNAVAILABLE")) &&
        <button disabled={remove.isPending} className="compact-button" onClick={() => setConfirmDelete(true)}>삭제</button>}
    </div>
    {confirmDelete && <ConfirmDialog title="저장한 안내문을 삭제할까요?" description="삭제하면 상담 기록에서 다시 볼 수 없습니다."
      confirmLabel="삭제" destructive onCancel={() => setConfirmDelete(false)}
      onConfirm={() => { setConfirmDelete(false); if (!remove.isPending) remove.mutate(); }} />}
    {remove.isError && <p role="alert">{reportError(remove.error)}</p>}
  </section>;
}

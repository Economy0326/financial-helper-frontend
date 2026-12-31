"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { finishGuidance, guidanceError, readGuidance, recheckDelay, type Choice } from "@/lib/api/guidance";
import { useSessionQuery } from "@/lib/query/session";
import { GuidanceQuestions } from "./GuidanceQuestions";
import { FinancialGuide } from "./FinancialGuide";
import { SaveGuideButton } from "./SavedGuides";

export function GuidanceSession({ id, result = false }: { id: string; result?: boolean }) {
  const owner = useSessionQuery().data?.accountId;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const view = useQuery({
    queryKey: ["guidance-view", owner, id, result],
    queryFn: ({ signal }) => readGuidance(id, signal),
    enabled: !!owner, gcTime: 0, retry: false, refetchOnMount: "always", refetchOnWindowFocus: "always",
    refetchInterval: q => {
      const data = q.state.data;
      if (!data || q.state.status !== "success") return false;
      if (data.state === "INITIAL" || data.state === "FOLLOWUP") return 2000;
      return data.nextChangeAt ? recheckDelay(data.nextChangeAt) : false;
    },
  });
  const path = `/guidance/${encodeURIComponent(id)}`;
  async function finish(choices: Choice[] | null) {
    if (lock.current || !owner || view.data?.state !== "CHOOSING") return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      await finishGuidance(owner, id, choices);
      router.replace(path + "/result");
    } catch (failure) {
      setMessage(guidanceError(failure));
      await view.refetch();
      lock.current = false;
      setBusy(false);
    }
  }
  if (view.isError) return <div role="alert">{guidanceError(view.error)} <button className="underline" onClick={() => void view.refetch()}>상태 다시 확인</button></div>;
  const data = view.data;
  if (view.isPaused) return <p role="status">연결이 끊겼어요. 다시 연결하면 상담 상태를 확인할 수 있어요.</p>;
  if (!data || data.state === "INITIAL" || data.state === "FOLLOWUP") return <p role="status">상담을 확인하고 있어요.</p>;
  if ((data.state === "READY" || data.state === "FALLBACK") && data.guide) {
    if (result) return view.isFetching ? <p role="status">공식 근거를 다시 확인하고 있어요.</p> :
      <>{data.state === "FALLBACK" && <p role="status">추가 답변을 완성하지 못했어요. 추가 차감은 없으며 처음 검증한 안내문을 확인하고 저장할 수 있어요.</p>}
        {data.nextChangeAt && <p>조회·저장 기한은 한국 시간 {new Date(data.nextChangeAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}까지예요.</p>}
        <FinancialGuide guide={data.guide} />{owner && <SaveGuideButton owner={owner} id={id} />}</>;
    return <section className="space-y-5"><h1 className="text-3xl font-bold">금융 안내문이 준비됐어요</h1>
      <Link prefetch={false} className="inline-flex min-h-12 items-center rounded-control bg-primary px-5 font-bold text-white" href={path + "/result"}>결과 확인하기</Link>
    </section>;
  }
  if (data.state === "CHOOSING" && data.questions.length > 0) {
    if (result) return <Link className="text-primary underline" href={path}>추가질문 선택으로 돌아가기</Link>;
    return <><GuidanceQuestions questions={data.questions} busy={busy} finish={finish} />
      {busy && <p role="status" className="mt-4">상담 결과를 확인하고 있어요.</p>}
      {message && <p role="alert" className="mt-4 text-danger">{message}</p>}</>;
  }
  return <div className="space-y-3">
    <p role="alert">{data.state === "EXPIRED" ? "임시 상담 결과의 조회 기간이 끝났어요." : "검증된 안내문을 제공할 수 없어요. 시작할 때 차감된 상담 횟수는 복구되지 않아요."}</p>
    {data.state === "FAILED" && <Link href="/official-search" prefetch={false}
      className="inline-flex min-h-12 items-center font-bold text-primary underline">공식문서 검색하기</Link>}
  </div>;
}

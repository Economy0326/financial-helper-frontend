"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { recoverableGuidance, recheckDelay, type Recoverable } from "@/lib/api/guidance";
import { useSessionQuery } from "@/lib/query/session";

const labels: Record<Recoverable["state"], string> = {
  INITIAL: "최초 답변 확인 중",
  CHOOSING: "추가질문 선택 가능",
  FOLLOWUP: "후속 답변 확인 중",
  READY: "결과 확인 가능",
};

export function ResumeGuidance() {
  const owner = useSessionQuery().data?.accountId;
  const sessions = useQuery({
    queryKey: ["recoverable-guidance", owner],
    queryFn: ({ signal }) => recoverableGuidance(signal),
    refetchInterval: query => {
      const items = query.state.data;
      if (!items?.length || query.state.status !== "success") return false;
      return Math.min(...items.map(item => item.state === "INITIAL" || item.state === "FOLLOWUP"
        ? 5000 : recheckDelay(item.nextChangeAt)));
    },
    enabled: !!owner, gcTime: 0, retry: false, refetchOnMount: "always", refetchOnWindowFocus: "always",
  });
  if (!owner) return null;
  if (sessions.isError) return <button type="button" className="mt-6 min-h-12 underline"
    onClick={() => void sessions.refetch()}>이전 상담 다시 확인</button>;
  if (!sessions.data?.length) return null;
  return <section className="mt-6 w-full max-w-xl text-left">
    <h2 className="text-xl font-bold">이전 상담 이어서 하기</h2>
    <ul className="mt-2 divide-y divide-border">{sessions.data.map(item => <li key={item.id}>
      <Link href={`/guidance/${encodeURIComponent(item.id)}`} prefetch={false}
        className="flex min-h-12 flex-wrap items-center justify-between gap-2 py-3 text-primary underline">
        <span>{item.day} · {item.slot}번째 상담</span><span>{labels[item.state]}</span>
      </Link>
    </li>)}</ul>
  </section>;
}

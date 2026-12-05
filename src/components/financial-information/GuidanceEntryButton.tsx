"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { useSessionQuery } from "@/lib/query/session";

export function GuidanceEntryButton() {
  const session = useSessionQuery();
  const authenticated = session.data?.authenticated === true;
  const usage = useQuery({
    queryKey: ["guidance-usage", session.data?.accountId],
    queryFn: ({ signal }) => apiFetch<{ remaining: number }>("/guidance/usage", { cache: "no-store", signal }),
    enabled: authenticated,
    retry: false,
    gcTime: 0,
  });

  let detail = "상담 준비 중";
  if (session.data && !authenticated) detail = "로그인 필요";
  if (authenticated && usage.isSuccess) {
    detail = usage.data.remaining === 0 ? "오늘 남은 상담 0회 · 이용량 소진" : `오늘 남은 상담 ${usage.data.remaining}회 · 상담 준비 중`;
  } else if (authenticated && usage.isError) detail = "남은 횟수 확인 불가";

  return <button type="button" disabled className="flex min-h-16 flex-col items-center justify-center rounded-control bg-surface-subtle px-6 py-3 text-foreground-muted">
    <span className="text-lg font-bold">AI에게 쉽게 설명받기</span>
    <span className="text-sm">{detail}</span>
  </button>;
}

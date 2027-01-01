"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usageQuery } from "@/lib/api/guidance";
import { useSessionQuery } from "@/lib/query/session";

export function GuidanceEntryButton() {
  const session = useSessionQuery();
  const authenticated = session.data?.authenticated === true;
  const usage = useQuery(usageQuery(authenticated ? session.data?.accountId : null));
  if (authenticated && usage.isSuccess && usage.data.canStart && usage.data.remaining > 0) {
    return <Link href="/guidance" className="flex min-h-16 flex-col items-center justify-center rounded-control border border-primary bg-surface px-6 py-3 text-primary">
      <span className="text-lg font-bold">AI에게 쉽게 설명받기</span>
      <span className="text-sm">오늘 남은 상담 {usage.data.remaining}회</span>
    </Link>;
  }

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

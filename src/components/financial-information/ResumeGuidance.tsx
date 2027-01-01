"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { recoveryQuery } from "@/lib/api/guidance";
import { useSessionQuery } from "@/lib/query/session";

export function ResumeGuidance() {
  const owner = useSessionQuery().data?.accountId;
  const sessions = useQuery(recoveryQuery(owner));
  const current = sessions.data;
  if (!owner || sessions.isError || !current) return null;
  const result = current.state === "READY" || current.state === "FALLBACK";
  return <Link href={`/guidance/${encodeURIComponent(current.id)}${result ? "/result" : ""}`} prefetch={false}
    className="mt-6 inline-flex min-h-12 items-center rounded-control border border-primary px-5 font-bold text-primary">
    이전 상담 이어서 하기
  </Link>;
}

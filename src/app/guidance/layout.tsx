"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppHeader } from "@/components/layout/AppHeader";
import { getSession } from "@/lib/api/session";

export default function GuidanceLayout({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const session = useQuery({ queryKey: ["session"], queryFn: getSession, retry: false,
    refetchOnMount: "always", refetchOnWindowFocus: "always" });
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void client.invalidateQueries({ queryKey: ["session"] });
        void client.invalidateQueries({ queryKey: ["guidance-view"] });
      }
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [client]);

  return <><AppHeader /><main className="mx-auto max-w-2xl space-y-5 px-5 py-10 sm:py-16">
    {session.isFetching && <p role="status">로그인 상태를 확인하고 있어요.</p>}
    {session.isError ? <p role="alert">로그인 상태를 확인할 수 없어요. <button onClick={() => void session.refetch()}>다시 확인</button></p>
      : session.data?.authenticated && session.data.accountId
        ? <div key={session.data.accountId} hidden={session.isFetching}>{children}</div>
        : !session.isFetching && <p>AI 상담은 로그인 후 이용할 수 있어요. <Link className="text-primary underline" href="/auth/login">로그인</Link></p>}
  </main></>;
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSessionQuery } from "@/lib/query/session";
import { unreadReportChanges } from "@/lib/api/document-evidence";

export function UnreadReportChanges() {
  const session = useSessionQuery();
  return session.data?.authenticated ? <Notices key={session.data.accountId} /> : null;
}

function Notices() {
  const [items, setItems] = useState<Awaited<ReturnType<typeof unreadReportChanges>>>([]);
  useEffect(() => {
    let live = true;
    async function refresh() {
      const value = await unreadReportChanges().catch(() => []);
      if (live) setItems(value);
    }
    void refresh();
    window.addEventListener("pageshow", refresh);
    return () => { live = false; window.removeEventListener("pageshow", refresh); };
  }, []);
  return items.length > 0 && <section aria-label="미확인 변경" className="mt-8 w-full rounded-control border border-border p-5 text-left">
    <h2 className="font-bold">저장한 금융정보에 변경 사항이 있습니다.</h2>
    <p className="mt-1">확인하지 않은 기록 {items.length}건</p>
    <ul className="mt-2 space-y-2">{items.map(item => <li key={item.reportId}><Link className="text-primary underline"
      href={`/reports?report=${encodeURIComponent(item.reportId)}`}>{item.question}</Link></li>)}</ul>
  </section>;
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listOfficialDocuments } from "@/lib/api/public-documents";
import { safeOfficialLink } from "@/lib/financial-information/information-links.mjs";

export function OfficialDocumentStrip({ forGuidance = false }: { forGuidance?: boolean }) {
  const list = useQuery({
    queryKey: ["official-documents", "", 0, forGuidance],
    queryFn: ({ signal }) => listOfficialDocuments("", 0, signal, forGuidance),
    gcTime: 0, retry: false,
  });
  const track = useRef<HTMLUListElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const moved = useRef(false);
  const [edges, setEdges] = useState({ previous: false, next: false });
  useEffect(() => {
    const node = track.current;
    if (!node) return;
    function update() {
      if (node) setEdges({ previous: node.scrollLeft > 1, next: node.scrollLeft + node.clientWidth < node.scrollWidth - 1 });
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    update();
    node.addEventListener("scroll", update, { passive: true });
    return () => { observer.disconnect(); node.removeEventListener("scroll", update); };
  }, [list.data, list.isSuccess]);
  function scroll(direction: number) {
    const node = track.current;
    if (node) node.scrollBy({ left: direction * node.clientWidth * 0.8 });
  }

  return <section aria-labelledby="available-documents" className="my-6 min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-x-4">
      <h2 id="available-documents" className="text-xl font-bold">{forGuidance ? "AI 설명에 이용할 수 있는 공식문서" : "검색할 수 있는 공식문서"}</h2>
      <Link className="inline-flex min-h-11 items-center font-semibold text-primary underline" href={forGuidance ? "/official-documents?forGuidance=true" : "/official-documents"}>전체 보기</Link>
    </div>
    {list.isPending && <p role="status">문서 목록을 불러오고 있어요.</p>}
    {list.isError && <p role="alert">문서 목록을 불러올 수 없어요. <button type="button" className="underline" onClick={() => void list.refetch()}>다시 시도</button></p>}
    {list.isSuccess && (list.data.documents.length === 0 ? <p>현재 이 용도로 이용할 수 있는 공식문서가 없어요.</p> : <>
      <ul ref={track} aria-labelledby="available-documents" className="flex select-none gap-3 overflow-x-auto p-1"
        onPointerDown={event => {
          moved.current = false;
          if (event.pointerType === "mouse" && event.button === 0) drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
        }}
        onPointerMove={event => {
          if (!drag.current || event.buttons !== 1) return;
          const delta = event.clientX - drag.current.x;
          if (!moved.current && Math.abs(delta) < 6) return;
          moved.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.scrollLeft = drag.current.left - delta;
        }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
        onClickCapture={event => { if (event.detail && moved.current) event.preventDefault(); }}>
        {list.data.documents.map(doc => {
          const href = safeOfficialLink(doc.url);
          return <li key={doc.id} className="relative w-64 max-w-[85%] shrink-0 rounded-control border border-border bg-surface p-3">
            <p className="text-sm text-foreground-muted">{doc.organization} · 게시일 {doc.published || "미확인"}</p>
            {href ? <a draggable={false} href={href} target="_blank" rel="noopener noreferrer"
              className="block py-2 font-bold text-primary underline">{doc.title}<span aria-hidden="true"> ↗</span><span className="sr-only"> (공식 원문, 새 창)</span></a> : doc.title}
          </li>;
        })}
      </ul>
      {(edges.next || edges.previous) && <div className="mt-1 flex justify-end gap-2">
        <button type="button" className="rounded-control border px-3 disabled:opacity-50" disabled={!edges.previous} onClick={() => scroll(-1)}>← 이전 문서</button>
        <button type="button" className="rounded-control border px-3 disabled:opacity-50" disabled={!edges.next} onClick={() => scroll(1)}>다음 문서 →</button>
      </div>}
    </>)}
  </section>;
}

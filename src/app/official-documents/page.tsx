"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/layout/AppHeader";
import { ListPagination } from "@/components/ui/ListPagination";
import { OfficialDocumentCard } from "@/components/financial-information/OfficialDocumentCard";
import { listOfficialDocuments } from "@/lib/api/public-documents";

export default function OfficialDocumentsPage() {
  return <Suspense fallback={<p role="status">공식문서 목록을 불러오고 있어요.</p>}><Directory /></Suspense>;
}

function Directory() {
  const forGuidance = useSearchParams().get("forGuidance") === "true";
  const [input, setInput] = useState("");
  const [filter, setFilter] = useState({ title: "", page: 0 });
  const [composing, setComposing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (composing) return;
    const title = input.trim();
    const timer = window.setTimeout(() => {
      setFilter(previous => previous.title === title ? previous : { title, page: 0 });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [input, composing]);

  function clearTitle() {
    setInput("");
    setFilter({ title: "", page: 0 });
    setCopyStatus("");
    inputRef.current?.focus();
  }
  const list = useQuery({
    queryKey: ["official-documents", filter.title, filter.page, forGuidance],
    queryFn: ({ signal }) => listOfficialDocuments(filter.title, filter.page, signal, forGuidance),
    placeholderData: (previous, query) => query?.queryKey[3] === forGuidance ? previous : undefined,
    retry: false,
    gcTime: 0,
  });
  const [copyStatus,setCopyStatus]=useState("");
  async function copyPage() {
    if (!list.data?.documents.length) return;
    try {
      await navigator.clipboard.writeText(list.data.documents.map(d =>
        [d.title,d.organization,d.published ?? "게시일 미확인",d.url].join(" | ")).join("\n"));
      setCopyStatus(`${list.data.page + 1}페이지의 문서 ${list.data.documents.length}건을 복사했습니다.`);
    } catch {
      setCopyStatus("브라우저의 클립보드 접근 권한을 확인해 주세요.");
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (composing) return;
    setCopyStatus("");
    const title = input.trim();
    if (title === filter.title && filter.page === 0) void list.refetch();
    else setFilter({ title, page: 0 });
  }

  return <>
    <AppHeader />
    <main className="list-page">
      <h1 className="text-3xl font-bold">{forGuidance ? "AI 설명에 이용할 수 있는 공식문서" : "공식문서"}</h1>
      <p className="secondary mt-3">금융도우미가 공식 금융정보 검색과 이용이 허용된 AI 설명에 활용하는 문서입니다. 제목을 선택하면 공식기관 원문이 새 창에서 열립니다.</p>
      <p className="secondary mt-1">등록된 원문은 하루 한 번 확인하며, 정상적으로 처리한 변경 내용을 자동 반영합니다. 마지막 확인일은 원문을 확인한 날짜입니다. 정책의 현재 적용 여부는 공식기관 안내를 확인해 주세요.</p>
      <form role="search" onSubmit={submit} className="my-5">
        <label htmlFor="document-title" className="font-bold">문서 제목 검색</label>
        <div className="mt-2 flex gap-2">
          <input id="document-title" type="search" value={input} maxLength={200} ref={inputRef}
            onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
            onChange={event => { setInput(event.target.value); setCopyStatus(""); }}
            className="min-w-0 flex-1 rounded-control border border-border-strong bg-surface px-3" />
          {input && <button type="button" aria-label="검색어 지우기" onClick={clearTitle} className="px-2">×</button>}
          <button className="min-h-11 rounded-control bg-primary px-5 font-bold text-white">검색</button>
        </div>
      </form>
      <div className="mb-2 flex items-center justify-between gap-3"><p role="status" className="secondary">
        {(list.isPending || list.isPlaceholderData) && "문서를 불러오고 있어요."}
        {list.isSuccess && !list.isPlaceholderData && (list.data.documents.length ? `이 페이지 문서 ${list.data.documents.length}건` : "표시할 공식문서가 없어요.")}
      </p>
      {!!list.data?.documents.length && <button className="secondary min-h-11" disabled={list.isPlaceholderData} onClick={copyPage}>이 페이지 문서 목록 복사</button>}
      </div><p className="secondary text-right" role="status">{copyStatus}</p>
      {list.isError && <p role="alert" className="text-danger">문서 목록을 불러올 수 없어요. <button className="underline" onClick={() => void list.refetch()}>다시 시도</button></p>}
      {list.isSuccess && <div className="grid gap-3" inert={list.isPlaceholderData} style={{visibility:list.isPlaceholderData ? "hidden" : undefined}}>{list.data.documents.map(document =>
        <OfficialDocumentCard key={document.id} document={document} />)}</div>}
      <ListPagination page={filter.page} hasNext={!!list.data?.hasNext}
        onChange={page => { setFilter({ ...filter, page }); setCopyStatus(""); }} />
    </main>
  </>;
}

"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { OfficialDocumentStrip } from "@/components/financial-information/OfficialDocumentStrip";
import { flushSync } from "react-dom";
import { AppHeader } from "@/components/layout/AppHeader";
import { OfficialDocumentCard } from "@/components/financial-information/OfficialDocumentCard";
import { searchOfficialDocuments, type DocumentHit } from "@/lib/api/public-documents";
import { ApiResponseError } from "@/lib/api/errors";

function errorMessage(error: unknown) {
  if (error instanceof ApiResponseError) {
    if (error.status === 429) return "검색 요청이 많아요. 잠시 후 다시 검색해 주세요.";
    if (error.status === 504) return "검색 시간이 초과됐어요. 잠시 후 다시 검색해 주세요.";
    if (error.status === 400) return "검색어를 확인해 주세요. 개인정보는 제외하고 입력해 주세요.";
  }
  return "검색 결과를 불러올 수 없어요. 잠시 후 다시 검색해 주세요.";
}

type SearchState = { status: "idle" | "pending" }
  | { status: "success"; data: DocumentHit[] }
  | { status: "error"; message: string };

export default function OfficialSearchPage() {
  const [question, setQuestion] = useState("");
  const [search, setSearch] = useState<SearchState>({ status: "idle" });
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    function cancel() {
      active.current?.abort();
      active.current = null;
    }
    function clearPage() {
      cancel();
      flushSync(() => {
        setQuestion("");
        setSearch({ status: "idle" });
      });
    }
    window.addEventListener("pagehide", clearPage);
    return () => {
      cancel();
      window.removeEventListener("pagehide", clearPage);
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!question.trim() || active.current) return;
    const request = new AbortController();
    active.current = request;
    setSearch({ status: "pending" });
    try {
      const data = await searchOfficialDocuments(question.trim(), request.signal);
      if (!request.signal.aborted) setSearch({ status: "success", data });
    } catch (error) {
      if (!request.signal.aborted) setSearch({ status: "error", message: errorMessage(error) });
    } finally {
      if (active.current === request) active.current = null;
    }
  }

  return <>
    <AppHeader />
    <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-16">
      <h1 className="text-3xl font-bold">공식 금융정보 찾기</h1>
      <p className="mt-3 text-foreground-muted">질문과 관련된 공식문서를 찾습니다. 로그인 없이 이용할 수 있어요.</p>
      <p className="text-foreground-muted">검색어와 검색 결과는 상담 기록에 저장되지 않습니다.</p>
      <form onSubmit={submit} autoComplete="off" role="search" className="my-7 rounded-card border border-border bg-surface p-5">
        <label htmlFor="official-question" className="font-bold">어떤 금융정보를 찾으시나요?</label>
        <textarea id="official-question" className="my-3 block w-full rounded-control border border-border-strong p-3" rows={6}
          value={question} onChange={event => {
            setQuestion(event.target.value);
            if (search.status !== "idle") setSearch({ status: "idle" });
          }} maxLength={2000} autoComplete="off" required readOnly={search.status === "pending"}
          aria-describedby="search-privacy" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p id="search-privacy" className="text-sm text-foreground-muted">이름이나 계좌번호 등 개인정보는 입력하지 마세요.</p>
          <button disabled={!question.trim() || search.status === "pending"} className="min-h-11 rounded-control bg-primary px-5 font-bold text-white disabled:opacity-60">검색하기</button>
        </div>
      </form>
      {search.status === "idle" && <OfficialDocumentStrip />}
      <p role="status" className="mb-3 font-semibold">
        {search.status === "pending" && "공식문서를 찾고 있어요."}
        {search.status === "success" && (search.data.length ? `관련 공식문서 ${search.data.length}건` : "검색된 공식문서가 없어요. 다른 검색어로 시도해 보세요.")}
      </p>
      {search.status === "error" && <p role="alert" className="text-danger">{search.message}</p>}
      {search.status === "success" && <div className="grid gap-3">{search.data.map(hit =>
        <OfficialDocumentCard key={hit.document.id} document={hit.document} excerpts={hit.excerpts} />)}</div>}
    </main>
  </>;
}

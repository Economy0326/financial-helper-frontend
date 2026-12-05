"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { AppHeader } from "@/components/layout/AppHeader";
import { OfficialDocumentCard } from "@/components/financial-information/OfficialDocumentCard";
import { searchOfficialDocuments } from "@/lib/api/public-documents";
import { ApiResponseError } from "@/lib/api/errors";

function errorMessage(error: Error) {
  if (error instanceof ApiResponseError) {
    if (error.status === 429) return "검색 요청이 많아요. 잠시 후 다시 검색해 주세요.";
    if (error.status === 400) return "검색어를 확인해 주세요. 개인정보는 제외하고 입력해 주세요.";
  }
  return "검색 결과를 불러올 수 없어요. 잠시 후 다시 검색해 주세요.";
}

export default function OfficialSearchPage() {
  const [question, setQuestion] = useState("");
  const search = useMutation({ mutationFn: searchOfficialDocuments, retry: false, gcTime: 0 });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (question.trim() && !search.isPending) search.mutate(question.trim());
  }

  return <>
    <AppHeader />
    <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
      <h1 className="text-3xl font-bold">공식 금융정보 찾기</h1>
      <p className="mt-3 text-foreground-muted">질문과 관련된 공식문서를 찾습니다. 로그인 없이 이용할 수 있어요.</p>
      <form onSubmit={submit} role="search" className="my-7 rounded-card border border-border bg-surface p-5">
        <label htmlFor="official-question" className="font-bold">어떤 금융정보를 찾으시나요?</label>
        <textarea id="official-question" className="my-3 block w-full rounded-control border border-border-strong p-3" rows={3}
          value={question} onChange={event => {
            setQuestion(event.target.value);
            if (search.isSuccess || search.isError) search.reset();
          }} maxLength={2000} required readOnly={search.isPending}
          aria-describedby="search-privacy" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p id="search-privacy" className="text-sm text-foreground-muted">이름이나 계좌번호 등 개인정보는 입력하지 마세요.</p>
          <button disabled={!question.trim() || search.isPending} className="min-h-11 rounded-control bg-primary px-5 font-bold text-white disabled:opacity-60">검색하기</button>
        </div>
      </form>
      <p role="status" className="mb-3 font-semibold">
        {search.isPending && "공식문서를 찾고 있어요."}
        {search.isSuccess && (search.data.length ? `관련 공식문서 ${search.data.length}건` : "검색된 공식문서가 없어요. 다른 검색어로 시도해 보세요.")}
      </p>
      {search.isError && <p role="alert" className="text-danger">{errorMessage(search.error)}</p>}
      {search.isSuccess && <div className="grid gap-3">{search.data.map(hit =>
        <OfficialDocumentCard key={hit.document.id} document={hit.document} excerpts={hit.excerpts} />)}</div>}
    </main>
  </>;
}

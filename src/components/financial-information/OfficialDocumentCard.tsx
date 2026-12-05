import type { OfficialDocument } from "@/lib/api/public-documents";
import { safeOfficialLink } from "@/lib/financial-information/information-links.mjs";

export function OfficialDocumentCard({ document, excerpts = [] }: { document: OfficialDocument; excerpts?: string[] }) {
  const href = safeOfficialLink(document.url);
  return <article className="rounded-card border border-border bg-surface p-5 sm:p-6">
    <p className="mb-2 text-sm text-foreground-muted">
      {document.organization}{document.published && <> · <time dateTime={document.published}>{document.published}</time></>}
    </p>
    <h2 className="text-lg font-bold leading-snug">
      {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">
        {document.title}<span aria-hidden="true"> ↗</span><span className="sr-only"> (공식기관 원문, 새 창)</span>
      </a> : document.title}
    </h2>
    {excerpts.length > 0 && <details className="mt-3">
      <summary className="cursor-pointer py-2 font-semibold">관련 원문 발췌 {excerpts.length}개</summary>
      {excerpts.map((text, index) => <blockquote key={index} className="mt-3 whitespace-pre-wrap border-l-2 border-primary pl-4 leading-relaxed">{text}</blockquote>)}
    </details>}
  </article>;
}

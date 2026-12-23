import type { Guide } from "@/lib/api/guidance";
import { safeOfficialLink } from "@/lib/financial-information/information-links.mjs";
import { PolicyBriefingCredit } from "./PolicyBriefingCredit";

export function FinancialGuide({ guide, printing = false }: { guide: Guide; printing?: boolean }) {
  type Citation = Guide["blocks"][number]["citations"][number];
  const sources = new Map<string, { number: number; citation: Citation }>();
  function edition(cite: Citation) {
    return JSON.stringify([cite.documentId ?? cite.url, cite.version]);
  }
  for (const block of guide.blocks) {
    for (const citation of block.citations) {
      const key = edition(citation);
      if (!sources.has(key)) sources.set(key, { number: sources.size + 1, citation });
    }
  }
  return <article className="space-y-5">
    <h1 className="text-3xl font-bold">금융 안내문</h1>
    {guide.status === "INSUFFICIENT" && <p>현재 확인된 근거와 입력한 정보로는 안내하기 어려워요.</p>}
    {guide.blocks.map((block, i) => <section key={i} className="space-y-4 rounded-card border border-border bg-surface p-5">
      {block.kind === "PARAGRAPH" && <p>{block.text}</p>}
      {block.kind === "NOTICE" && <p className="rounded-control bg-warning-surface p-3"><strong>주의사항 </strong>{block.text}</p>}
      {block.kind === "LIST" && <ul className="list-disc space-y-1 pl-6">{block.items.map((item,j) => <li key={j}>{item}</li>)}</ul>}
      {block.kind === "STEPS" && <ol className="list-decimal space-y-1 pl-6">{block.items.map((item,j) => <li key={j}>{item}</li>)}</ol>}
      {block.kind === "TABLE" && <div className="overflow-x-auto" role="region" aria-label="안내 표" tabIndex={0}>
        <table className="w-full border-collapse text-left"><thead><tr>{block.columns.map((col,j) =>
          <th key={j} scope="col" className="border border-border bg-surface-subtle p-2">{col}</th>)}</tr></thead>
          <tbody>{block.rows.map((row,j) => <tr key={j}>{row.map((cell,k) =>
            <td key={k} className="border border-border p-2 align-top">{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>}
      <details open={printing || undefined}><summary className="cursor-pointer py-2 font-semibold">공식 근거 {block.citations.length}개</summary>
        {block.citations.map((cite,j) => {
          return <div key={j} className="my-3 border-l-2 border-primary pl-3">
            <p>출처 {sources.get(edition(cite))!.number} · {cite.title} · 판본 {cite.version}</p>
            <blockquote className="mt-1 whitespace-pre-wrap">{cite.quote}</blockquote>
          </div>;
        })}
      </details>
    </section>)}
    {guide.missing.length > 0 && <section><h2 className="font-bold">확인하지 못한 내용</h2>
      <ul className="list-disc pl-6">{guide.missing.map((item,i) => <li key={i}>{item}</li>)}</ul>
    </section>}
    {sources.size > 0 && <section><h2 className="font-bold">인용한 공식문서</h2>
      <ol className="list-decimal space-y-3 pl-6">{Array.from(sources, ([key, { citation }]) => {
        const href = safeOfficialLink(citation.url);
        return <li key={key}>{href ? <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline">{citation.title} (새 창)</a> : citation.title}
          <p>판본 {citation.version} · {citation.organization || "기관 미확인"} · 게시일 {citation.published || "미확인"}</p>
          <PolicyBriefingCredit url={href} />
        </li>;
      })}</ol>
    </section>}
    <p className="text-sm text-foreground-muted">AI 설명에는 오류가 있을 수 있어요. 원문 확인 이후 정책이 달라질 수 있으니 실제 이용 전 공식기관의 최신 안내를 확인해 주세요.</p>
  </article>;
}

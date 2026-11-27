import { useState } from "react";
import type { ComparisonClaim, VersionComparison } from "@/lib/api/document-review";

const statusLabels: Record<string, string> = { APPROVED: "승인", REJECTED: "거절", REVOKED: "철회", PENDING: "검토 대기" };
const fields = ["문장", "조건", "예외"] as const;
type Field = typeof fields[number];

function fieldText(claim: ComparisonClaim, field: Field) {
  if (field === "문장") return claim.body;
  const role = field === "조건" ? "CONDITION" : "EXCEPTION";
  return claim.relations.filter(r => r.role === role)
    .map(r => r.text + (r.ambiguous ? " (연결 확인 필요)" : "")).join("\n");
}

function changedText(value: string, other?: string) {
  if (!value) return <span className="text-muted">연결된 항목 없음</span>;
  if (other === undefined || value === other) return value;
  const chars = Array.from(value), compared = Array.from(other);
  const limit = Math.min(chars.length, compared.length);
  let start = 0, end = 0;
  while (start < limit && chars[start] === compared[start]) start++;
  while (end < limit - start && chars[chars.length - end - 1] === compared[compared.length - end - 1]) end++;
  const until = chars.length - end;
  return <>{chars.slice(0, start).join("")}<mark className="bg-amber-100 font-semibold text-amber-950">{chars.slice(start, until).join("")}</mark>{chars.slice(until).join("")}</>;
}

function ClaimFields({ claim, other }: { claim: ComparisonClaim; other?: ComparisonClaim }) {
  return <div className="min-w-0 space-y-2 rounded-control border border-border p-3">
    <p className="text-sm">검토 상태 · {statusLabels[claim.status] ?? claim.status}</p>
    <dl className="space-y-2">{fields.map(field => {
      const value = fieldText(claim, field);
      const counterpart = other && fieldText(other, field);
      return <div key={field}><dt className="text-sm font-semibold">{field}{counterpart !== undefined && value !== counterpart && " · 차이 있음"}</dt>
        <dd className="whitespace-pre-wrap break-words">{changedText(value, counterpart)}</dd></div>;
    })}</dl>
  </div>;
}

function CandidateColumn({ title, items, count = items.length, selected, onSelect, other }: {
  title: string; items: ComparisonClaim[]; count?: number; selected?: ComparisonClaim; onSelect: (id: string) => void; other?: ComparisonClaim;
}) {
  return <div className="min-w-0 space-y-2">
    <h4 className="font-semibold">{title} ({count})</h4>
    {items.length > 0 && <label className="block text-sm">비교할 항목
      <select aria-label={title + " 비교할 항목"} className="mt-1 block w-full rounded-control border border-border p-2"
        value={selected?.candidateId ?? ""} onChange={e => onSelect(e.target.value)}>
        <option value="">전체 보기</option>
        {items.map((c, i) => <option key={c.candidateId} value={c.candidateId}>{i + 1}. {c.body}</option>)}
      </select></label>}
    {(selected ? [selected] : items).map(c => <ClaimFields key={c.candidateId} claim={c} other={selected ? other : undefined} />)}
  </div>;
}

export function ClaimVersionComparison({ version, comparison, currentClaims }: {
  version: number; comparison: VersionComparison; currentClaims: ComparisonClaim[];
}) {
  const [oldId, setOldId] = useState("");
  const [newId, setNewId] = useState("");
  const { matches, excluded, excludedCount, excludedUnavailable } = comparison;
  const linked = new Set(matches.map(m => m.currentCandidateId));
  const currentById = new Map(currentClaims.map(c => [c.candidateId, c]));
  const newOnly = currentClaims.filter(c => !linked.has(c.candidateId));
  const oldChoice = excluded.find(c => c.candidateId === oldId);
  const newChoice = newOnly.find(c => c.candidateId === newId);
  const paired = (match: VersionComparison["matches"][number]) => {
    const current = currentById.get(match.currentCandidateId);
    return <div key={match.currentCandidateId} className="space-y-1">
      <h4 className="font-semibold">{{ INHERITED_APPROVED: "등록 시 승인 승계", INHERITED_REJECTED: "등록 시 거절 승계", REVIEW_REQUIRED: "동일 근거 · 결정 미승계" }[match.outcome]}</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>이전 판본 {version - 1}{match.previous && <ClaimFields claim={match.previous} />}</div>
        <div>현재 판본 {version}{current && <ClaimFields claim={current} />}</div>
      </div>
    </div>;
  };
  const inherited = matches.filter(m => m.outcome !== "REVIEW_REQUIRED");
  return <section className="space-y-4 rounded-card border border-border p-5" aria-label="판본별 근거 비교">
    <h2 className="text-xl font-bold">근거 비교 · 판본 {version - 1} → {version}</h2>
    {excludedUnavailable && <p role="status">이전 판본의 이용조건이나 원문 무결성을 확인할 수 없어 해당 내용을 표시할 수 없습니다.</p>}
    {matches.length === 0 && excludedCount === 0 ? <p>저장된 판본 비교 기록이 없습니다.</p> : <>
      {(excludedCount > 0 || newOnly.length > 0) && <div className="space-y-3">
        <h3 className="font-semibold">대응이 확인되지 않은 근거</h3>
        <p className="text-sm">이전 판본의 사용 제외는 원문 삭제를 뜻하지 않습니다. 양쪽에서 항목을 하나씩 선택하면 문구 차이를 볼 수 있습니다. 선택은 저장되지 않습니다.</p>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <CandidateColumn title="이전 판본 · 사용 제외" items={excluded} count={excludedCount} selected={oldChoice} onSelect={setOldId} other={newChoice} />
          <CandidateColumn title="새 판본 · 개별 검토" items={newOnly} selected={newChoice} onSelect={setNewId} other={oldChoice} />
        </div>
      </div>}
      {matches.filter(m => m.outcome === "REVIEW_REQUIRED").map(paired)}
      {inherited.length > 0 && <details><summary className="cursor-pointer font-semibold">변경 없는 승계 근거 · 승인 {comparison.inheritedApproved}건, 거절 {comparison.inheritedRejected}건</summary>
        <div className="mt-3 space-y-4">{inherited.map(paired)}</div></details>}
    </>}
  </section>;
}

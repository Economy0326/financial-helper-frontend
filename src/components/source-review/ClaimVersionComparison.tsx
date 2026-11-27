import { useState } from "react";
import { ApiResponseError } from "@/lib/api/errors";
import type { ChangeDecision, ChangeRequest, ComparisonClaim, SavedChange, VersionComparison } from "@/lib/api/document-review";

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

const decisions = { NOTIFY: "변경 안내 필요", NO_NOTICE: "변경 안내 불필요", HOLD: "판단 보류" } as const;
type Save = (input: Omit<ChangeRequest, "expectedRawSha256">) => Promise<void>;

function ChangeForm({ previous, current, saved, onSave, reload }: {
  previous: ComparisonClaim; current: ComparisonClaim; saved?: SavedChange; onSave: Save; reload: () => Promise<void>;
}) {
  const [decision, setDecision] = useState<ChangeDecision | "">("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const approved = previous.status === "APPROVED" && current.status === "APPROVED";
  async function save() {
    if (!decision || busy) return;
    setBusy(true); setMessage("");
    try {
      await onSave({ previousClaimId: previous.candidateId, currentClaimId: current.candidateId,
        decision, confirmedOneToOne: confirmed, expectedDecisionId: saved?.entry.id ?? null });
      setDecision(""); setConfirmed(false);
      setMessage("변경 결정을 저장했습니다.");
    } catch (error) {
      setDecision(""); setConfirmed(false);
      const code = error instanceof ApiResponseError ? error.code : null;
      setMessage(error instanceof ApiResponseError && [401, 403].includes(error.status) ? "Reviewer 권한을 확인해 주세요."
        : code === "SOURCE_REVIEW_VERSION_CHANGED" || code === "CLAIM_CHANGE_VERSION" || code === "CLAIM_CHANGE_PAIR" ? "비교한 판본이나 근거가 유효하지 않습니다. 문서 상세를 다시 열어 주세요."
        : code === "CLAIM_CHANGE_APPROVAL" ? "이전·새 근거의 승인 상태를 확인해 주세요."
        : code === "CLAIM_CHANGE_AMBIGUOUS" ? "유일한 대응 또는 원문 비교를 확인할 수 없습니다. 판단 보류로 남겨 주세요."
        : code === "CLAIM_CHANGE_CONFLICT" || code === "CLAIM_CHANGE_STALE" ? "다른 결정이 먼저 저장됐습니다. 최신 결정을 확인해 주세요."
        : "판본·원문·이용조건 또는 연결 상태를 확인한 뒤 다시 시도해 주세요.");
    } finally {
      try { await reload(); } catch { setMessage("최신 결정을 조회할 수 없습니다. 페이지를 다시 열어 확인해 주세요."); }
      setBusy(false);
    }
  }
  return <fieldset disabled={busy} className="space-y-2 rounded-control border border-border p-3">
    <legend className="font-semibold">사용자 변경 안내 결정</legend>
    <p>{saved ? `저장된 결정 · ${decisions[saved.entry.decision]}` : "저장된 결정 없음"}</p>
    {saved?.entry.decision === "NOTIFY" && <p>{saved.displayEligible ? "현재 사용자 표시 자격 충족" : "현재 사용자 표시 자격 미충족"}</p>}
    <label className="block">검토 결과 <select value={decision} onChange={e => {setDecision(e.target.value as ChangeDecision); setConfirmed(false);}}>
      <option value="">선택해 주세요</option>{Object.entries(decisions).map(([value, label]) =>
        <option key={value} value={value} disabled={!approved && value !== "HOLD"}>{label}</option>)}</select></label>
    {!approved && <p>양쪽 근거 승인 전에는 판단 보류만 저장할 수 있습니다.</p>}
    {decision && decision !== "HOLD" && <label className="block"><input type="checkbox" checked={confirmed}
      onChange={e => setConfirmed(e.target.checked)} /> 문장·조건·예외를 비교했고 같은 금융정보의 일대일 변경임을 확인했습니다.</label>}
    <button type="button" className="rounded-control border border-border px-3 py-1" disabled={!decision || (decision !== "HOLD" && !confirmed)} onClick={() => void save()}>결정 저장</button>
    <p role="status">{message}</p>
  </fieldset>;
}

export function ClaimVersionComparison({ version, comparison, currentClaims, changes, onSave, reload }: {
  changes: SavedChange[]; onSave: Save; reload: () => Promise<void>;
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
        <p className="text-sm">이전 판본의 사용 제외는 원문 삭제를 뜻하지 않습니다. 양쪽에서 항목을 하나씩 선택하면 문구 차이를 볼 수 있습니다. 같은 금융정보의 일대일 변경인지 확인한 후 결정을 저장해 주세요.</p>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <CandidateColumn title="이전 판본 · 사용 제외" items={excluded} count={excludedCount} selected={oldChoice} onSelect={setOldId} other={newChoice} />
          <CandidateColumn title="새 판본 · 개별 검토" items={newOnly} selected={newChoice} onSelect={setNewId} other={oldChoice} />
        </div>
        {oldChoice && newChoice && <ChangeForm key={oldId + newId} previous={oldChoice} current={newChoice}
          saved={changes.find(c => c.entry.previousClaimId === oldId && c.entry.currentClaimId === newId)} onSave={onSave} reload={reload} />}
        {changes.length > 0 && <ul>{changes.map(c => {
          const previous = excluded.findIndex(x => x.candidateId === c.entry.previousClaimId);
          const current = newOnly.findIndex(x => x.candidateId === c.entry.currentClaimId);
          if (previous < 0 || current < 0) return <li key={c.entry.id}>{decisions[c.entry.decision]} · 비교 원문 확인 필요</li>;
          return <li key={c.entry.id}><button type="button" className="text-primary underline"
          onClick={() => {setOldId(c.entry.previousClaimId); setNewId(c.entry.currentClaimId);}}>
          {decisions[c.entry.decision]} · 이전 {previous + 1}번 → 현재 {current + 1}번
        </button></li>;})}</ul>}
      </div>}
      {matches.filter(m => m.outcome === "REVIEW_REQUIRED").map(paired)}
      {inherited.length > 0 && <details><summary className="cursor-pointer font-semibold">변경 없는 승계 근거 · 승인 {comparison.inheritedApproved}건, 거절 {comparison.inheritedRejected}건</summary>
        <div className="mt-3 space-y-4">{inherited.map(paired)}</div></details>}
    </>}
  </section>;
}

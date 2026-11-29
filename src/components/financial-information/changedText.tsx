export function changedText(value: string, other?: string) {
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

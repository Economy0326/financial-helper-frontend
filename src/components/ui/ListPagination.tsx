type Props = { page: number; hasNext: boolean; onChange: (page: number) => void; showSinglePage?: boolean };

export function ListPagination({ page, hasNext, onChange, showSinglePage = false }: Props) {
  if (!showSinglePage && !page && !hasNext) return null;
  const button = "min-h-11 px-4 font-semibold disabled:opacity-45";
  return <nav aria-label="목록 페이지" className="mt-6 flex items-center justify-center gap-3 text-base">
    <button type="button" className={button} disabled={!page} onClick={() => onChange(page - 1)}>이전</button>
    <span aria-current="page" aria-label={`${page + 1}페이지`}>{page + 1}</span>
    <button type="button" className={button} disabled={!hasNext} onClick={() => onChange(page + 1)}>다음</button>
  </nav>;
}

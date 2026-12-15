export function PolicyBriefingCredit({ url }: { url: string | null }) {
  if (!url?.startsWith("https://m.korea.kr/briefing/pressReleaseView.do?newsId=")) return null;
  return <p className="mt-2 text-sm text-foreground-muted">
    대한민국 정책브리핑 제공 · 전재 본문 공공누리 제1유형 ·{" "}
    <a href="https://m.korea.kr/etc/copyRight.do" target="_blank" rel="noopener noreferrer" className="underline">저작권정책 (새 창)</a>
  </p>;
}

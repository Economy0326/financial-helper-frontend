export function PolicyBriefingCredit({ url }: { url: string | null }) {
  if (!url || !/^https:\/\/(?:m\.korea\.kr\/briefing\/pressReleaseView|www\.korea\.kr\/news\/policyNewsView)\.do\?newsId=\d{9}$/.test(url)) return null;
  return <p className="mt-2 text-sm text-foreground-muted">
    금융위원회 제공 · 대한민국 정책브리핑 · 본문 공공누리 제1유형 ·{" "}
    <a href="https://www.kogl.or.kr/info/license.do" target="_blank" rel="noopener noreferrer" className="underline">이용 조건 (새 창)</a>
  </p>;
}

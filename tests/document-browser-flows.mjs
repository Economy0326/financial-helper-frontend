// Uses the Spring fixture's real HTTP routes. KURE is a test double.
export async function documentBrowser({ cdp, evaluate, waitFor, frontend, backend, account, other }) {
  const origin = `http://localhost:${frontend}`;
  const api = `http://localhost:${backend}/api/v1`;
  const question = "합성 대출 신청";
  const body = text => `document.body.innerText.includes(${JSON.stringify(text)})`;
  const checkpoint = label => process.stdout.write(`STEP ${label}\n`);
  async function expect(expression, label) {
    checkpoint(label);
    await waitFor(() => evaluate(expression), label, 45000);
  }
  async function button(label) {
    const expr = `[...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(label)} && !b.disabled)`;
    await expect(`!!(${expr})`, "button-available");
    await waitFor(() => evaluate(`(()=>{const b=${expr}; if(!b)return false;b.click();return true})()`), "button", 30000);
  }
  async function visit(route, destination = new URL(route, origin).pathname) {
    const previous = await evaluate("performance.timeOrigin");
    await cdp("Page.navigate", { url: origin + route });
    await waitFor(() => evaluate(`performance.timeOrigin !== ${previous} && location.pathname === ${JSON.stringify(destination)} && document.readyState === 'complete'`), "navigation");
  }
  async function session(value) {
    await cdp("Page.navigate", { url: "about:blank" });
    await waitFor(() => evaluate("location.href==='about:blank'"), "previous session closed");
    await cdp("Network.clearBrowserCookies");
    if (value) {
      const result = await cdp("Network.setCookie", { name: "financial_helper_account", value, url: origin, sameSite: "Lax" });
      if (!result.success) throw new Error("fixture session unavailable");
    }
  }
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: "window.confirm = () => true;" });
  const readStatus = async path => evaluate(`fetch(${JSON.stringify(api)}+${JSON.stringify(path)},{credentials:'include'}).then(r=>r.status)`);
  const reports = "/information-evidence-snapshots/reports/";
  const comparison = "대출과 예금 차이는 무엇인가요?";
  const editor = process.env.FH_UI_REVIEW_SESSION;
  if (!editor) throw new Error("reviewer fixture required");
  await session(editor);
  await visit("/official-source-review/documents/" + process.env.FH_UI_INHERITED_DOCUMENT_ID);
  await expect("[...document.querySelectorAll('[aria-label=\"검토 상태 필터\"] button')].some(b=>b.textContent==='승인2')", "reviewer-claim-summary");

  const panel = `document.querySelector('[aria-label="판본별 근거 비교"]')`;
  await expect(`${panel}?.querySelector('details:not([open]) summary')?.textContent.includes('승인 1건')`, "inherited-claim-collapsed");
  await visit("/official-source-review/documents/" + process.env.FH_UI_REVIEW_DOCUMENT_ID);
  await expect(body("동일 근거 · 결정 미승계"), "changed-usage-requires-review");
  await expect(`[...${panel}.querySelectorAll('select')].length===2 && [...${panel}.querySelectorAll('select')].every(s=>s.value==='' && s.options.length===2) && !${panel}.querySelector('mark')`, "unlinked-claims-separate");
  for (const index of [0, 1]) {
    await evaluate(`(()=>{const s=${panel}.querySelectorAll('select')[${index}];s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  }
  await expect(`[...${panel}.querySelectorAll('dt')].filter(e=>e.textContent==='조건 · 차이 있음').length===2 &&
    [...${panel}.querySelectorAll('dt')].filter(e=>e.textContent==='예외 · 차이 있음').length===2 &&
    [...${panel}.querySelectorAll('mark')].some(e=>e.textContent.includes('갱신')) &&
    [...${panel}.querySelectorAll('mark')].some(e=>e.textContent.includes('계약'))`, "original-condition-exception-differences");

  await evaluate(`(()=>{const s=${panel}.querySelector('fieldset select');s.value='NOTIFY';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await expect(`!!${panel}.querySelector('fieldset input[type=checkbox]')`, "confirm-one-to-one");
  await evaluate(`${panel}.querySelector('fieldset input[type=checkbox]').click()`);
  await button("결정 저장");
  await expect(body("저장된 결정 · 변경 안내 필요"), "review-decision-saved");
  await visit("/official-source-review/documents/" + process.env.FH_UI_REVIEW_DOCUMENT_ID);
  await expect(`[...${panel}?.querySelectorAll('li button') ?? []].some(b=>b.textContent.includes('변경 안내 필요'))`, "persisted-review-pair");
  await evaluate(`${panel}.querySelector('li button').click()`);
  await expect(body("현재 사용자 표시 자격 미충족"), "decision-without-ready");

  for (const viewer of [account, null]) {
    await session(viewer);
    await visit("/faq");
    await expect(body("로그인 없이 공식 금융정보를 찾을 수 있나요?"), "public-faq-list");
    await evaluate("document.querySelector('a[href=\"/faq/official-search\"]').click()");
    await expect(body("검색에는 AI 상담 횟수가 쓰이지 않아요."), "public-faq-detail");
    await expect("!performance.getEntriesByType('resource').some(r => new URL(r.name).pathname === '/api/v1/faq')", "no-claim-faq-request");
  }
  for (const viewer of [null, account]) {
    await session(viewer);
    const entries = [
      ["/financial-information", "/official-search"],
      ["/consultation/information", "/official-search"],
      ["/consultation/report", "/guidance/reports"],
      ...["entry", "analysis", "intake", "follow-up", "problem-category", "situation", "summary"]
        .map(name => ["/consultation/" + name, "/guidance"]),
    ];
    for (const [oldPath, currentPath] of entries) {
      await visit(oldPath + "?question=synthetic", currentPath);
      await expect("location.search === ''", "old-query-discarded");
    }
  }
  await visit("/reports?legacy=1");
  const savedId = title => evaluate(`fetch(${JSON.stringify(api + reports.slice(0,-1))},{credentials:'include'})
    .then(r=>r.json()).then(items=>items.find(item=>item.question===${JSON.stringify(title)})?.reportId)`);
  const report = await savedId("삭제할 합성 기록");
  const retained = await savedId(question);
  if (!report || !retained) throw new Error("missing historical fixtures");
  await button("삭제할 합성 기록");
  await button("삭제하기");
  await expect(`fetch(${JSON.stringify(api + reports + report)},{credentials:'include'}).then(r=>r.status===404)`, "report-deleted");
  await session(other);
  await visit("/reports?legacy=1");
  const foreignReport = await readStatus(reports + retained);
  const reviewerAccess = await readStatus("/source-review/document-claims");
  checkpoint("foreign-report-"+foreignReport+"-reviewer-"+reviewerAccess);
  if (foreignReport !== 404 || reviewerAccess !== 403) throw new Error("account boundary");
  const withoutCsrf = await evaluate(`fetch(${JSON.stringify(api+reports)}+${JSON.stringify(retained)},{method:'DELETE',credentials:'include'}).then(r=>r.status)`);
  checkpoint("missing-csrf-"+withoutCsrf);
  if (withoutCsrf !== 403) throw new Error("missing CSRF accepted");
  checkpoint("withdraw-fixture");
  await session(account);
  await visit("/reports?legacy=1");
  await expect(`fetch(${JSON.stringify(api+reports+retained)},{credentials:'include'}).then(async r=>r.ok && (await r.json()).status==='STALE')`, "withdrawal-visible");
  await button(question);
  await expect(`${body("저장 당시 근거가 변경되어")} && !document.querySelector('article')`, "stored-report-stale");
  await visit("/reports?legacy=1");
  await button(comparison);
  await expect(`${body("일부 근거가 변경되어")} && ${body("지정된 금융기관")} && !${body("공식 채널")}`, "stored-report-partial");
  await session(other);
  await visit("/home");
  const unreadUrl = JSON.stringify(api + reports + "unread-changes");
  await expect(`fetch(${unreadUrl},{credentials:'include'}).then(async r=>r.ok && (await r.json()).length===0)`, "no-notice-before-ready");
  checkpoint("activate-change-fixture");
  await expect(`fetch(${unreadUrl},{credentials:'include'}).then(async r=>r.ok && (await r.json()).length===1)`, "notice-after-ready");
  await visit("/reports?legacy=1");
  const badge = "[...document.querySelectorAll('li span')].filter(el=>el.textContent==='근거 변경')";
  await expect(`location.pathname==='/reports' && ${badge}.length===1 && ${badge}[0].closest('li').innerText.includes('합성 변경 검토 기록')`, "one-changed-report");
  await button("합성 변경 검토 기록");
  await expect(`location.pathname==='/reports' && ${body("공식 근거 변경")} && ${body("저장 당시 근거가 변경되어")}`, "linked-stale-report");
  const openChange = "[...document.querySelectorAll('button')].find(b=>b.textContent.endsWith('변경 내용 확인'))";
  await expect(`!!(${openChange}) && fetch(${unreadUrl},{credentials:'include'}).then(async r=>(await r.json()).length===1)`, "detail-alone-keeps-unread");
  await evaluate(`(${openChange}).click()`);
  await expect(`${body("저장 당시 근거 · 판본 1")} && ${body("현재 승인 근거 · 판본 2")} && ${body("확인한 변경입니다.")} && !!document.querySelector('mark')`, "safe-version-comparison-read");
  await session(null);
  await session(other);
  await visit("/");
  await expect(`fetch(${unreadUrl},{credentials:'include'}).then(async r=>r.ok && (await r.json()).length===0) && !document.querySelector('section[aria-label="미확인 변경"]')`, "receipt-after-relogin");
  await visit("/reports?legacy=1");
  await expect(`${badge}.length===1`, "read-report-still-marked");
  await button("합성 변경 검토 기록");
  await expect(`location.pathname==='/reports' && !!(${openChange})`, "read-history-available");
  checkpoint("third-version-fixture");
  await expect(`fetch(${unreadUrl},{credentials:'include'}).then(async r=>r.ok && (await r.json()).length===1)`, "third-version-unread");
  await visit("/reports?legacy=1");
  await button("합성 변경 검토 기록");
  await expect(`!!(${openChange}) && ${body("판본 1 → 3")}`, "origin-to-latest");
  await evaluate(`(${openChange}).click()`);
  await expect(`${body("저장 당시 근거 · 판본 1")} && ${body("현재 승인 근거 · 판본 3")} && ${body("확인한 변경입니다.")} &&
    [...document.querySelectorAll('mark')].some(m=>m.textContent.includes('연장')) &&
    [...document.querySelectorAll('mark')].some(m=>m.textContent.includes('만료'))`, "third-version-diff-read");
  await session(null);
  await session(other);
  await visit("/");
  await expect(`fetch(${unreadUrl},{credentials:'include'}).then(async r=>r.ok && (await r.json()).length===0 && !document.querySelector('section[aria-label="미확인 변경"]'))`, "chain-read-home");
  await visit("/reports?legacy=1");
  await expect(`${badge}.length===1`, "chain-read-keeps-badge");
  await button("합성 변경 검토 기록");
  await expect(`!!(${openChange}) && ${body("판본 1 → 3")}`, "chain-history-after-relogin");
  await evaluate(`(${openChange}).click()`);
  await expect(body("확인한 변경입니다."), "chain-read-history");
  await session(editor);
  await visit("/reports?legacy=1");
  await expect(`${body("로그인 후 볼 수 있어요")} && !document.querySelector('article')`, "session-ended");
  process.stdout.write("PASS completed\n");
}

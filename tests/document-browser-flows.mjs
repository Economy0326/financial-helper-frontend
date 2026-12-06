// Uses the Spring fixture's real HTTP routes. KURE is a test double.
export async function documentBrowser({ cdp, evaluate, waitFor, frontend, backend, account, other }) {
  const origin = `http://localhost:${frontend}`;
  const api = `http://localhost:${backend}/api/v1`;
  const question = "합성 대출 신청";
  const body = text => `document.body.innerText.includes(${JSON.stringify(text)})`;
  const checkpoint = label => process.stdout.write(`STEP ${label}\n`);
  async function expect(expression, label) {
    checkpoint(label);
    try { await waitFor(() => evaluate(expression), label, 45000); }
    catch (error) {
      const flags = await evaluate(`[
        (window.__documentEvents?.filter(e=>e.route==='information-evidence-snapshots').at(-1)?.status??'none').toLowerCase().replaceAll('_','-'),
        document.querySelectorAll('article').length,
        Number(document.body.innerText.includes('어떤 내용이 궁금하세요?')),
        Number(!!document.querySelector('[role=alert]')),
        window.__sessionCode ?? 0, window.__documentEvents?.filter(e=>e.route==='information-evidence-snapshots').at(-1)?.code ?? 0
      ].join('-')`).catch(()=>"unavailable");
      checkpoint(label+"-"+flags);
      throw error;
    }
  }
  async function button(label) {
    const expr = `[...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(label)} && !b.disabled)`;
    await expect(`!!(${expr})`, "button-"+({
      "금융정보 확인하기":"search","합성 테스트 합성 대출":"loan","합성 테스트 합성 예금":"deposit",
      "결과 확인하기":"results","결과 저장하기":"save","삭제하기":"delete"
    }[label] ?? "select"));
    await waitFor(() => evaluate(`(()=>{const b=${expr}; if(!b)return false;b.click();return true})()`), "button", 30000);
  }
  async function visit(route) {
    const previous = await evaluate("performance.timeOrigin");
    await cdp("Page.navigate", { url: origin + route });
    await waitFor(() => evaluate(`performance.timeOrigin !== ${previous} && location.pathname === ${JSON.stringify(route)} && document.readyState === 'complete'`), "navigation");
  }
  async function submitQuestion(text) {
    await expect("!!document.querySelector('#question') && window.__sessionCode===200 && window.__documentEvents.some(e=>e.route==='topics' && e.code===200)", "question-input");
    await evaluate(`(()=>{const e=document.querySelector('#question');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,${JSON.stringify(text)});e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
    await button("금융정보 확인하기");
  }
  async function search(text) {
    await visit("/financial-information");
    await submitQuestion(text);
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
  // Save only finite response states, synthetic report IDs and counts in the private tab.
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `{
    const send=window.fetch;window.__documentEvents=[];window.confirm=()=>true;
    window.fetch=async(...args)=>{
      let response;
      try { response=await send(...args); }
      catch(error){if(String(args[0]).endsWith('/session'))window.__sessionCode=-1;throw error}
      const url=new URL(response.url);
      if(url.pathname.endsWith('/session')) window.__sessionCode=response.status;
      if(url.origin===${JSON.stringify(new URL(api).origin)} && url.pathname.includes('information-evidence-snapshots')){
        const value=await response.clone().json().catch(()=>null);
        window.__documentEvents.push({route:url.pathname.split('/').pop(),status:value?.status,code:response.status,report:value?.reportId});
        if(window.__holdRoute===url.pathname.split('/').pop()){
          window.__holdRoute=null;await new Promise(resolve=>{window.__release=resolve});
        }
      }
      return response;
    };
  }` });
  const status = name => `window.__documentEvents?.some(e=>e.status===${JSON.stringify(name)})`;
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
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await search(question);
  await expect(`${status("READY_CANDIDATES")} && ${body("확인된 근거")} && !${body("AI 쉬운 설명")} && !${body("남은 횟수:")}`, "guest-evidence");
  await expect("document.documentElement.scrollWidth <= innerWidth", "mobile-result");
  await cdp("Emulation.clearDeviceMetricsOverride");
  await visit("/reports");
  await expect(body("로그인 후 볼 수 있어요"), "guest-reports");
  await session(account);
  await search("blocked@example.invalid");
  await expect("window.__documentEvents.some(e=>e.code===400) && !!document.querySelector('[role=alert]') && !document.querySelector('article')", "private-question-blocked");
  await visit("/financial-information");
  await evaluate("window.__holdRoute='information-evidence-snapshots'");
  await submitQuestion(question);
  await expect("typeof window.__release==='function'", "hold-earlier-search");
  await evaluate("document.querySelector('header a[href=\"/\"]').click()");
  await expect("location.pathname==='/'", "left-pending-search");
  await evaluate("history.back()");
  await submitQuestion("존재하지않는합성단어");
  await expect(`${status("NO_MATCH")} && ${body("확인할 수 있는 정보를 찾지 못했어요")} && !document.querySelector('article')`, "no-match");
  await evaluate("window.__release(); new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)))");
  await expect(`${body("확인할 수 있는 정보를 찾지 못했어요")} && !document.querySelector('article')`, "ignore-earlier-search");
  await search("합성");
  await expect(status("NEEDS_CLARIFICATION"), "clarification");
  await button("해당하는 항목 없음");
  await expect(body("이전 선택을 바꾸거나"), "clarification-stopped");
  await button("합성 테스트 합성 대출");
  await expect(status("READY_CANDIDATES"), "first-selection-ready");
  await expect(body("결과 확인하기"), "resumed-after-stop");
  await button("합성 테스트 합성 예금");
  await expect("window.__documentEvents.filter(e=>e.route==='information-evidence-snapshots').length>=3 && (document.body.innerText.includes('어떤 내용이 궁금하세요?') || document.body.innerText.includes('결과 확인하기'))", "revised-selection-options");
  if (await evaluate(body("어떤 내용이 궁금하세요?"))) await button("신청");
  await expect("window.__documentEvents.filter(e=>e.status==='READY_CANDIDATES').length===2", "revised-selection-ready");
  await button("결과 확인하기");
  await expect(`${body("지정된 금융기관")} && !${body("공식 채널")}`, "changed-previous-selection");
  await expect(`${body("현재 적용 여부 미확인")} && ${body("적용 조건")} && ${body("제외 및 예외")} && ${body("게시일:")}`, "source-and-qualifiers");
  await search("합성 예금 신청");
  await expect(`${body("지정된 금융기관")} && !${body("공식 채널")} && !${body("AI 쉬운 설명")} && !window.__documentEvents.some(e=>["explanation","explanation-quota"].includes(e.route))`, "other-product-evidence-only");

  await search(question);
  await button("결과 저장하기");
  await expect(body("저장했어요"), "report-saved");
  const report = await evaluate("window.__documentEvents.find(e=>e.report)?.report");
  if (!report) throw new Error("missing report");
  await visit("/reports");
  await button(question);
  await expect(`${body("공식 채널")} && ${body("현재 적용 여부 미확인")} && !${body("AI가 만든 쉬운 설명")}`, "report-detail");
  await button("삭제하기");
  await expect(body("저장한 상담 기록이 아직 없어요"), "report-deleted");
  if (await readStatus(reports + report) !== 404) throw new Error("deleted report visible");
  await search(comparison);
  await expect("document.querySelectorAll('article').length === 2", "comparison-evidence");
  await button("결과 저장하기");
  await expect(body("저장했어요"), "comparison-saved");

  await search(question);
  await button("결과 저장하기");
  await expect(body("저장했어요"), "owner-report");
  const retained = await evaluate("window.__documentEvents.find(e=>e.report)?.report");
  await session(other);
  await search(question);
  const foreignReport = await readStatus(reports + retained);
  const reviewerAccess = await readStatus("/source-review/document-claims");
  checkpoint("foreign-report-"+foreignReport+"-reviewer-"+reviewerAccess);
  if (foreignReport !== 404 || reviewerAccess !== 403) throw new Error("account boundary");
  const withoutCsrf = await evaluate(`fetch(${JSON.stringify(api+reports)}+${JSON.stringify(retained)},{method:'DELETE',credentials:'include'}).then(r=>r.status)`);
  checkpoint("missing-csrf-"+withoutCsrf);
  if (withoutCsrf !== 403) throw new Error("missing CSRF accepted");
  checkpoint("withdraw-fixture");
  await session(account);
  await visit("/reports");
  await expect(`fetch(${JSON.stringify(api+reports+retained)},{credentials:'include'}).then(async r=>r.ok && (await r.json()).status==='STALE')`, "withdrawal-visible");
  await button(question);
  await expect(`${body("저장 당시 근거가 변경되어")} && !document.querySelector('article')`, "stored-report-stale");
  await visit("/reports");
  await button(comparison);
  await expect(`${body("일부 근거가 변경되어")} && ${body("지정된 금융기관")} && !${body("공식 채널")}`, "stored-report-partial");
  await session(other);
  await visit("/home");
  const unreadUrl = JSON.stringify(api + reports + "unread-changes");
  await expect(`fetch(${unreadUrl},{credentials:'include'}).then(async r=>r.ok && (await r.json()).length===0)`, "no-notice-before-ready");
  checkpoint("activate-change-fixture");
  await expect(`fetch(${unreadUrl},{credentials:'include'}).then(async r=>r.ok && (await r.json()).length===1)`, "notice-after-ready");
  await visit("/home");
  const noticeLink = `document.querySelector('section[aria-label="미확인 변경"] a')`;
  await expect(body("확인하지 않은 기록 1건"), "home-unread-record");
  await expect(body("내 기록에서 확인해 주세요."), "home-list-link");
  await evaluate(`${noticeLink}.click()`);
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
  await visit("/reports");
  await expect(`${badge}.length===1`, "read-report-still-marked");
  await button("합성 변경 검토 기록");
  await expect(`location.pathname==='/reports' && !!(${openChange})`, "read-history-available");
  checkpoint("third-version-fixture");
  await expect(`fetch(${unreadUrl},{credentials:'include'}).then(async r=>r.ok && (await r.json()).length===1)`, "third-version-unread");
  await visit("/home");
  await expect(body("확인하지 않은 기록 1건"), "third-version-home");
  await evaluate(`${noticeLink}.click()`);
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
  await visit("/reports");
  await expect(`${badge}.length===1`, "chain-read-keeps-badge");
  await button("합성 변경 검토 기록");
  await expect(`!!(${openChange}) && ${body("판본 1 → 3")}`, "chain-history-after-relogin");
  await evaluate(`(${openChange}).click()`);
  await expect(body("확인한 변경입니다."), "chain-read-history");
  await session(editor);
  await visit("/reports");
  await expect(`${body("로그인 후 볼 수 있어요")} && !document.querySelector('article')`, "session-ended");
  process.stdout.write("PASS completed\n");
}

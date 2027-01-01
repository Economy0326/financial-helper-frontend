import assert from "node:assert/strict";
import { createRequire } from "node:module";

const [driver, origin] = process.argv.slice(2);
assert(["localhost", "127.0.0.1"].includes(new URL(origin).hostname));
const { chromium } = createRequire(import.meta.url)(driver);
const browser = await chromium.launch({channel:"chrome", args:["--disable-background-networking", "--no-proxy-server"]});
try {
  const page = await browser.newPage({viewport:{width:440,height:600}, serviceWorkers:"block"});
  const documents = Array.from({length:12}, (_, i) => ({
    id:String(i), title:(i % 2 ? "보험 " : "연금 ") + i, organization:"테스트 기관",
    published:"2025-01-01", lastChecked:"2026-01-01", url:"https://www.korea.kr/news/policyNewsView.do?newsId=123456789",
  }));
  const queries = [], writes = [];
  const saved = {id:"sample",question:"저장한 예시 상담",savedAt:"2026-01-01T00:00:00Z"};
  let savedItems = [];
  let pauseSession, owner = "fixture";
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith("/api/v1/")) return url.origin === origin ? route.continue() : route.abort();
    if (route.request().method() !== "GET") { writes.push(url.pathname); return route.abort(); }
    const path = url.pathname.slice("/api/v1".length);
    let json;
    if (path === "/session") {
      if (pauseSession) await pauseSession;
      json = owner ? {authenticated:true, accountId:owner} : {authenticated:false};
    } else if (path === "/source-review/managed-documents/access") json = true;
    else if (path === "/official-documents") {
      const title = url.searchParams.get("title") || "";
      const index = Number(url.searchParams.get("page"));
      const filtered = documents.filter(doc => doc.title.includes(title));
      queries.push(title);
      json = {documents: filtered.slice(index*10,index*10+10), page:index, hasNext:filtered.length>(index+1)*10};
    } else if (path === "/source-review/managed-documents") {
      const active = url.searchParams.get("inactive") !== "true";
      const index = Number(url.searchParams.get("page"));
      json = {items:[{...documents[0], enabled:active, title:active?`활성 예시 ${index+1}`:"비활성 예시",
        revision:1,documentId:"d",version:1,searchable:active,scopes:"STORE,EXTRACT,REVIEW,SEARCH,EXCERPT,EXTERNAL_AI",
        decision:"ALLOWED", standing:true}],hasNext:active && url.searchParams.get("page")==="0"};
    } else if (path === "/guidance/reports") json = {items:savedItems,hasNext:false};
    else if (path === "/guidance/reports/sample") json = {summary:saved,guide:{status:"PARTIAL",missing:[],blocks:[]}};
    else return route.abort();
    return route.fulfill({json, headers:{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Credentials":"true"}});
  });
  const heading = page.locator("main h1");
  const button = name => page.getByRole("button",{name,exact:true});
  const style = (element, property) => element.evaluate((node, key) => getComputedStyle(node).getPropertyValue(key), property);
  await page.goto(origin+"/official-documents");
  await page.locator("article").first().waitFor();
  await page.getByRole("link",{name:"문서 관리",exact:true}).waitFor();
  const source = page.locator("article h2 a").first();
  const credit = page.getByRole("link",{name:"이용 조건 (새 창)"}).first();
  assert.equal(await style(source,"text-decoration-line"),"underline");
  assert.equal(await style(credit,"color"),await style(source,"color"));
  await page.context().grantPermissions(["clipboard-read","clipboard-write"],{origin});
  await button("문서 목록 복사").click();
  await page.getByText("현재 페이지 문서 10건을 복사했어요.").waitFor();
  assert.equal(await page.evaluate(async () => (await navigator.clipboard.readText()).split("\n").length),10);
  await page.evaluate(() => window.scrollTo(0,0));
  const position = await heading.boundingBox();
  const assertAligned = async () => {
    const box = await heading.boundingBox();
    assert.equal(box.x,position.x);
    assert.equal(box.y,position.y);
  };
  await page.evaluate(() => window.scrollTo(0,500));
  let release;
  pauseSession = new Promise(resolve => {release=resolve;});
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.waitForSelector("[data-session-covered]",{state:"attached"});
  assert.equal(await page.evaluate(() => scrollY),500);
  assert.equal(await page.getByLabel("문서 제목 검색").isVisible(),false);
  assert.equal(await page.getByRole("link",{name:"문서 관리",exact:true}).count(),0);
  await page.getByRole("link",{name:"자주 묻는 질문",exact:true}).click();
  await page.waitForURL("**/faq");
  pauseSession=null; release();
  await heading.waitFor();
  await page.waitForFunction(() => scrollY === 0);
  await assertAligned();
  const summaries = page.locator("main summary");
  assert.equal(await summaries.count(),7);
  await summaries.first().click();
  assert.equal(await page.locator("details[open]").count(),1);
  assert.notEqual(await style(page.locator("details[open] p"),"color"),await style(summaries.first(),"color"));
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("details[open]").count(),0);
  await page.getByRole("link",{name:"공식문서",exact:true}).click();
  await button("다음").click();
  await page.getByText("문서 2건",{exact:true}).waitFor();
  assert.equal(await page.locator('[aria-current="page"]').innerText(),"2");
  const input = page.getByLabel("문서 제목 검색");
  await input.click();
  assert.equal(await style(input,"outline-style"),"none");
  await input.dispatchEvent("compositionstart");
  await input.fill("연");
  await page.waitForTimeout(400);
  assert(!queries.includes("연"));
  await input.dispatchEvent("compositionend");
  await page.getByText("문서 6건",{exact:true}).waitFor();
  await input.fill("보험"); await input.press("Enter");
  await page.waitForFunction(() => document.querySelector("article h2")?.textContent.includes("보험"));
  await button("검색어 지우기").click();
  await page.getByText("문서 10건",{exact:true}).waitFor();
  assert.equal(await input.inputValue(),"");
  await page.getByRole("link",{name:"문서 관리",exact:true}).click();
  await button("수동 갱신").waitFor();
  await assertAligned();
  await page.getByText(/^이용조건 허용: 저장, 추출, 검토/).waitFor();
  assert.equal(await style(page.getByRole("link",{name:"공식 원문 열기 (새 창)"}),"text-decoration-line"),"underline");
  assert(await button("문서 등록하기").isDisabled());
  assert.equal(await style(button("활성 문서"),"font-size"),"14px");
  assert.equal(await style(button("수동 갱신"),"border-top-style"),"solid");
  assert.equal(await style(button("수동 갱신"),"font-size"),"14px");
  await button("다음").click();
  await page.getByRole("heading",{name:"활성 예시 2"}).waitFor();
  assert(await button("다음").isDisabled());
  await button("이전").click();
  await page.getByRole("heading",{name:"활성 예시 1"}).waitFor();
  await button("수동 갱신").click();
  assert(await button("원문 다시 수집").isDisabled());
  await button("이용권 철회·보류").click();
  assert(await button("철회·보류 확인").isDisabled());
  await button("문서 비활성화").click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await button("비활성·재활성 검토 중").click();
  await button("재활성 검토 시작").waitFor();
  assert.equal(await page.locator('[aria-current="page"]').innerText(),"1");
  assert(await button("이전").isDisabled() && await button("다음").isDisabled());
  await page.getByRole("link",{name:"상담 기록",exact:true}).click();
  await page.getByText("아직 저장한 안내문이 없어요.",{exact:false}).waitFor();
  await assertAligned();
  savedItems = [saved];
  await page.reload();
  const savedLink = page.getByRole("link",{name:saved.question});
  await savedLink.waitFor();
  assert.equal(await style(savedLink,"text-decoration-line"),"underline");
  await savedLink.click();
  await button("안내문 인쇄").waitFor();
  assert.equal(await style(button("안내문 삭제"),"border-top-style"),"solid");
  owner=null;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.getByText("AI 상담은 로그인 후 이용할 수 있어요.",{exact:false}).waitFor();
  assert.equal(await page.getByRole("link",{name:"문서 관리",exact:true}).count(),0);
  assert.deepEqual(writes,[]);
  console.log("PASS: scroll and session protection, links, copy, FAQ, IME search, management filters and pagination, empty and populated saved history.");
} finally { await browser.close(); }

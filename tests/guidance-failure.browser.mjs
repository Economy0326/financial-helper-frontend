// Run against a local production build with the project's existing Playwright driver.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const [driver, origin] = process.argv.slice(2);
assert(["localhost", "127.0.0.1"].includes(new URL(origin).hostname));

async function verify() {
  const { chromium } = createRequire(import.meta.url)(driver);
  const browser = await chromium.launch({
    channel: "chrome", args: ["--disable-background-networking", "--no-proxy-server"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    const writes = [];
    let state = "FAILED";
    await page.route("**/*", async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.pathname.startsWith("/api/v1/")) {
        if (req.method() !== "GET") writes.push(req.method());
        let json;
        if (url.pathname === "/api/v1/session") json = {authenticated: true, accountId: "fixture", guest: false};
        else if (url.pathname === "/api/v1/guidance/fixture") json = {id: "fixture", state, guide: null, questions: [], nextChangeAt: null};
        else if (url.pathname === "/api/v1/official-documents") json = {documents: [], hasNext: false};
        else return route.abort();
        return route.fulfill({json, headers: {"Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true"}});
      }
      return url.origin === origin ? route.continue() : route.abort();
    });
    for (const suffix of ["", "/result"]) {
      await page.goto(origin + "/guidance/fixture" + suffix);
      const link = page.getByRole("link", {name: "공식문서 검색하기", exact: true});
      await link.waitFor();
      assert.equal(await link.getAttribute("href"), "/official-search");
      await link.focus();
      await page.keyboard.press("Enter");
      await page.getByRole("heading", {name: "공식 금융정보 찾기"}).waitFor();
      assert.equal(page.url(), origin + "/official-search");
    }
    state = "EXPIRED";
    await page.goto(origin + "/guidance/fixture/result");
    await page.getByText("임시 상담 결과의 조회 기간이 끝났어요.").waitFor();
    assert.equal(await page.getByRole("link", {name: "공식문서 검색하기", exact: true}).count(), 0);
    assert.deepEqual(writes, []);
    console.log("Verified FAILED on both routes, keyboard navigation, EXPIRED and zero API writes.");
  } finally {
    await browser.close();
  }
}
verify().catch(error => { console.error(error.message); process.exitCode = 1; });

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

async function moduleUrl(name, imports = {}) {
  const source = await readFile(new URL(`../src/lib/api/${name}.ts`, import.meta.url), "utf8");
  let js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  for (const [from, to] of Object.entries(imports)) js = js.replaceAll(`"./${from}"`, JSON.stringify(to));
  return `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`;
}

test("guidance writes are bound to the CSRF bootstrap account and only send server choice IDs", async () => {
  const errors = await moduleUrl("errors");
  const client = await moduleUrl("client", { config: await moduleUrl("config"), errors });
  const api = await import(await moduleUrl("guidance", { client, errors }));
  const calls = [];
  let owner = "first";
  const original = globalThis.fetch;
  const previousBase = process.env.NEXT_PUBLIC_API_BASE_URL;
  process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost/api/v1";
  globalThis.document = { cookie: "XSRF-TOKEN=fixture" };
  globalThis.fetch = async (url, options) => {
    if (new URL(url).pathname === "/api/v1/session") return Response.json({ authenticated: true, accountId: owner }, { headers: { "X-XSRF-TOKEN": "fixture" } });
    calls.push({ path: new URL(url).pathname, options });
    return Response.json({});
  };
  try {
    await api.startGuidance("first", "key", "합성 질문");
    await api.finishGuidance("first", "session", null);
    const choices = [{ questionId: "question", optionId: "option" }];
    await api.finishGuidance("first", "session", choices);
    await api.readGuidance("session", new AbortController().signal);
    assert.deepEqual(calls.map(c => c.path), ["/api/v1/guidance", "/api/v1/guidance/session/skip",
      "/api/v1/guidance/session/answers", "/api/v1/guidance/session"]);
    assert.deepEqual(JSON.parse(calls[0].options.body), { startKey: "key", question: "합성 질문", consent: true });
    assert.equal(calls[1].options.body, undefined);
    assert.deepEqual(JSON.parse(calls[2].options.body), { choices });
    assert.ok(calls.slice(0,3).every(c => c.options.method === "POST" && c.options.headers.get("X-XSRF-TOKEN") === "fixture"));
    assert.ok(calls.every(c => c.options.cache === "no-store" && c.options.credentials === "include"));
    await api.saveGuide("first","session");
    await api.listGuides(1,new AbortController().signal);
    await api.readSavedGuide("session");
    await api.deleteSavedGuide("first","session");
    assert.deepEqual(calls.slice(4).map(c => [c.path,c.options.method]), [
      ["/api/v1/guidance/session/report","POST"], ["/api/v1/guidance/reports","GET"],
      ["/api/v1/guidance/reports/session","GET"], ["/api/v1/guidance/reports/session","DELETE"],
    ]);
    assert.ok(calls.slice(4).every(c => c.options.body===undefined && c.options.cache==="no-store"));
    owner = "second";
    await assert.rejects(api.saveGuide("first","session"), /계정이 변경/);
    await assert.rejects(api.deleteSavedGuide("first","session"), /계정이 변경/);
    await assert.rejects(api.startGuidance("first", "key", "합성 질문"), /계정이 변경/);
    await assert.rejects(api.finishGuidance("first", "session", choices), /계정이 변경/);
    assert.equal(calls.length, 8);
    await api.recoverableGuidance(new AbortController().signal);
    await api.findGuidanceStart("second", "pending-key");
    await assert.rejects(api.findGuidanceStart("first", "pending-key"), /계정이 변경/);
    assert.deepEqual(calls.slice(8).map(c => c.path), ["/api/v1/guidance/recoverable", "/api/v1/guidance/start-status"]);
    assert.equal(calls[8].options.body, undefined);
    assert.deepEqual(JSON.parse(calls[9].options.body), { startKey: "pending-key" });
    const replacement = {id: "old-session", state: "CHOOSING"};
    await api.startGuidance("second", "new-key", "합성 질문", replacement);
    assert.deepEqual(JSON.parse(calls[10].options.body).replacement, replacement);
    await api.endGuidance("second", "old-session");
    assert.equal(calls[11].path, "/api/v1/guidance/old-session/end");
    assert.equal(calls[11].options.method, "POST");
    await assert.rejects(api.endGuidance("first","old-session"), /계정이 변경/);
    assert.ok(calls.slice(8).every(c => c.options.cache === "no-store"));
  } finally {
    globalThis.fetch = original;
    delete globalThis.document;
    if (previousBase === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL;
    else process.env.NEXT_PUBLIC_API_BASE_URL = previousBase;
  }
});

test("a late private response is discarded when the account session is cleared", async () => {
  const errors = await moduleUrl("errors");
  const client = await import(await moduleUrl("client", { config: await moduleUrl("config"), errors }));
  const original = globalThis.fetch;
  const previousBase = process.env.NEXT_PUBLIC_API_BASE_URL;
  process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost/api/v1";
  let release;
  let signal;
  globalThis.fetch = async (_url, options) => {
    signal = options.signal;
    await new Promise(resolve => { release = resolve; });
    return Response.json({ obsolete: true });
  };
  try {
    const read = client.apiFetch("/guidance/reports");
    client.resetClientAuthState();
    assert.equal(signal.aborted, true);
    release();
    await assert.rejects(read, { name: "AbortError" });
  } finally {
    globalThis.fetch = original;
    if (previousBase === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL;
    else process.env.NEXT_PUBLIC_API_BASE_URL = previousBase;
  }
});

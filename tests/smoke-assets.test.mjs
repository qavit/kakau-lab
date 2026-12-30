import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { checkOnce, waitUntilClean } from "../scripts/smoke-assets.mjs";

const origin = "https://lab.test";
const files = ["app-new.js", "shared.js", "site-new.css"];
const html = (...names) => names.map((name) => `<link href="/assets/${name}">`).join("");
const newVersion = {
  "/": html("app-new.js", "shared.js", "site-new.css"),
  "/assets/app-new.js": "js", "/assets/shared.js": "js", "/assets/site-new.css": "css",
};
const oldVersion = { "/": html("app-old.js", "shared.js"), "/assets/app-old.js": "js", "/assets/shared.js": "js" };

/** `route` picks which version answers a given path, as Cloudflare does mid-propagation. */
const site = (route) => async (url) => {
  const { pathname } = new URL(url);
  const body = route(pathname)[pathname];
  if (body === undefined) return new Response("Not Found", { status: 404, headers: { "cf-ray": "abc-TPE" } });
  const type = pathname.endsWith(".js") ? "text/javascript" : pathname.endsWith(".css") ? "text/css" : "text/html";
  return new Response(body, { headers: { "content-type": type } });
};
const check = (route) => checkOnce({ origin, files, pages: ["/"], fetchImpl: site(route) });

/** Runs the retry loop on a fake clock; `versions[i]` answers round i, the last one repeats. */
const wait = async (versions, options = {}) => {
  let time = 0;
  let round = 0;
  const result = await waitUntilClean({
    origin, files, pages: ["/"], log: () => {}, now: () => time,
    sleep: async (ms) => { time += ms; round += 1; },
    fetchImpl: site((path) => versions[Math.min(round, versions.length - 1)](path)),
    ...options,
  });
  return { ...result, rounds: round + 1, time };
};
const allNew = () => newVersion;
const allOld = () => oldVersion;
const mixed = (path) => (path === "/" ? newVersion : oldVersion);

test("a fully deployed build is clean", async () => {
  assert.deepEqual(await check(allNew), []);
});

test("new HTML with assets answered by the old version is reported with its location", async () => {
  const problems = await check(mixed);
  assert.equal(problems.length, 2);
  assert.ok(problems.some((problem) => /^404 \/assets\/app-new\.js \(cf-ray=abc-TPE/.test(problem)));
});

test("the old version answering consistently is not mistaken for a healthy deploy", async () => {
  assert.ok((await check(allOld)).some((problem) => problem.startsWith("other version's HTML at /")));
});

test("network errors and wrong content types are problems, not crashes", async () => {
  const failing = await checkOnce({ origin, files, pages: ["/"], fetchImpl: async () => { throw new TypeError("offline"); } });
  assert.equal(failing.length, 4);
  const asHtml = async () => new Response(newVersion["/"], { headers: { "content-type": "text/html" } });
  assert.equal((await checkOnce({ origin, files, pages: ["/"], fetchImpl: asHtml })).length, 3);
});

test("a transient mix passes after three clean rounds in a row", async () => {
  const result = await wait([allOld, mixed, allNew, mixed, allNew]);
  assert.equal(result.ok, true);
  assert.equal(result.rounds, 7);
  assert.equal(result.lastProblemAt, 15);
});

test("assets that stay missing fail within the time limit", async () => {
  const result = await wait([mixed], { timeoutMs: 60_000 });
  assert.equal(result.ok, false);
  assert.ok(result.time <= 60_000);
});

test("the Deploy workflow runs the asset check", async () => {
  const workflow = await readFile(new URL("../.github/workflows/deploy.yml", import.meta.url), "utf8");
  assert.match(workflow, /node scripts\/smoke-assets\.mjs "\$SITE_URL"/);
});

/**
 * Post-deploy check: the live site must serve the build in dist/client, HTML and assets alike.
 *
 * While a deploy spreads across Cloudflare's network, each request can land on the old or the new
 * Worker version. New HTML whose /assets/* request reaches the old version gets a 404, and the page
 * never hydrates. The opposite is just as misleading for a smoke test: the old version answering
 * everything looks healthy. So a round is clean only when every page references files from this
 * build and every file of this build loads, and several clean rounds in a row are required.
 *
 * It sees the network from one location only, so a pass is strong evidence, not proof, for others.
 *
 * Usage: node scripts/smoke-assets.mjs https://lab.kakau.tw
 */
import { appendFile, readdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export const PAGES = [
  "/", "/projectile", "/electrostatics", "/interference", "/chemistry/orbitals",
  "/spring-oscillator", "/circular-motion", "/rotating-disk", "/conical-pendulum",
];

const CONCURRENCY = 8;
const ASSET_PATTERN = /\/assets\/([\w.-]+\.(?:js|css))/g;

/** One pass over all pages and files. Returns a list of problems; empty means clean. */
export async function checkOnce({ origin, files, pages = PAGES, fetchImpl = fetch }) {
  const built = new Set(files);
  const problems = [];

  const get = async (path, inspect) => {
    try {
      const response = await fetchImpl(origin + path, { signal: AbortSignal.timeout(20_000) });
      const body = await response.text();
      if (response.status === 200) return inspect(response, body);
      // The ray ID ends in the Cloudflare location; the cache status shows whether a 404 was cached.
      const detail = ["cf-ray", "cf-cache-status"].map((name) => `${name}=${response.headers.get(name) ?? "none"}`);
      problems.push(`${response.status} ${path} (${detail.join(", ")})`);
    } catch (error) {
      problems.push(`${error.name} ${path}: ${error.message}`);
    }
  };

  const jobs = [
    ...pages.map((path) => () => get(path, (_, html) => {
      const referenced = [...new Set([...html.matchAll(ASSET_PATTERN)].map((match) => match[1]))];
      const foreign = referenced.filter((file) => !built.has(file));
      if (referenced.length === 0) problems.push(`no assets referenced by ${path}`);
      if (foreign.length > 0) problems.push(`other version's HTML at ${path} (${foreign[0]})`);
    })),
    ...files.map((file) => () => get(`/assets/${file}`, (response) => {
      const type = response.headers.get("content-type") ?? "none";
      if (!/javascript|css/.test(type)) problems.push(`wrong type for /assets/${file}: ${type}`);
    })),
  ];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (jobs.length > 0) await jobs.shift()();
  }));
  return problems;
}

/** Repeats checkOnce until `cleanRounds` pass in a row, or fails once `timeoutMs` has elapsed. */
export async function waitUntilClean({
  timeoutMs = 180_000, intervalMs = 5_000, cleanRounds = 3, log = console.log,
  now = Date.now, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), ...target
}) {
  const start = now();
  const elapsed = () => Math.round((now() - start) / 1000);
  let clean = 0;
  let lastProblemAt = null;
  for (let round = 1; ; round += 1) {
    const problems = await checkOnce(target);
    clean = problems.length === 0 ? clean + 1 : 0;
    if (problems.length > 0) lastProblemAt = elapsed();
    log(`round ${round}, +${elapsed()}s: ${problems.length === 0 ? "clean" : `${problems.length} problem(s)`}`);
    for (const problem of problems.slice(0, 10)) log(`  ${problem}`);
    if (clean >= cleanRounds) return { ok: true, lastProblemAt };
    if (now() - start + intervalMs > timeoutMs) return { ok: false, lastProblemAt };
    await sleep(intervalMs);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origin = process.argv[2]?.replace(/\/$/, "");
  if (!origin) throw new Error("Usage: node scripts/smoke-assets.mjs <origin>");
  const files = (await readdir(new URL("../dist/client/assets/", import.meta.url)))
    .filter((file) => /\.(js|css)$/.test(file));
  if (files.length === 0) throw new Error("dist/client/assets has no JS or CSS; build first.");

  console.log(`Checking ${PAGES.length} pages and ${files.length} assets on ${origin}`);
  const { ok, lastProblemAt } = await waitUntilClean({ origin, files });
  const summary = ok
    ? `Assets consistent; ${lastProblemAt === null ? "no problem seen" : `last problem seen at +${lastProblemAt}s`}`
    : "Assets still inconsistent at the time limit";
  console.log(ok ? summary : `::error::${summary}`);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `- ${summary}\n`);
  if (!ok) process.exitCode = 1;
}

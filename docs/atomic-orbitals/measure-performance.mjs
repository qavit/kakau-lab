/**
 * Measures the lab on this machine and prints JSON, environment included. Run it with nothing else busy:
 *   npm run dev            (in another terminal)
 *   node docs/atomic-orbitals/measure-performance.mjs > docs/atomic-orbitals/performance.json
 * Set BUILD to describe what is being served ("development" by default).
 */
import os from "node:os";
import { chromium } from "@playwright/test";

const url = `${process.env.BASE_URL ?? "http://localhost:3000"}/chemistry/orbitals`;
const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const round = (value) => Math.round(value * 10) / 10;

async function measure({ width, height, deviceScaleFactor, cpuThrottle }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
  await page.goto(url);
  const settled = () => page.waitForSelector('main[data-result="worker"]');
  await settled();
  // Throttles the page thread only; Chromium does not apply it to workers.
  if (cpuThrottle > 1) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: cpuThrottle });
  const press = async (group, name) => {
    await page.getByRole("group", { name: group, exact: true }).getByRole("button", { name, exact: true }).click();
    await settled();
  };
  const switchTimes = async () => {
    const worker = [];
    const total = [];
    for (let round = 0; round < 3; round += 1) {
      for (const id of ["1s", "2s", "2pz", "3px", "3dz2", "3dxy"]) {
        total.push(await page.evaluate((orbital) => new Promise((resolve) => {
          const main = document.querySelector("main");
          const start = performance.now();
          const observer = new MutationObserver(() => {
            if (main.dataset.result !== "worker") return;
            observer.disconnect();
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - start)));
          });
          observer.observe(main, { attributes: true, attributeFilter: ["data-result"] });
          document.querySelector(`[data-orbital="${orbital}"]`).click();
        }), id));
        worker.push(Number(await page.locator("main").getAttribute("data-ms")));
      }
    }
    return { samples: total.length, workerMs: { median: round1(median(worker)), max: round1(Math.max(...worker)) }, clickToPaintMs: { median: round1(median(total)), max: round1(Math.max(...total)) } };
  };
  const round1 = round;
  const dragFrames = async () => {
    const box = await page.locator(".canvas-host").boundingBox();
    const recording = page.evaluate(() => new Promise((resolve) => {
      const times = [];
      const step = (time) => { times.push(time); if (times.length < 121) requestAnimationFrame(step); else resolve(times.slice(1).map((t, i) => t - times[i])); };
      requestAnimationFrame(step);
    }));
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    for (let i = 0; i < 60; i += 1) await page.mouse.move(box.x + box.width / 2 + 90 * Math.sin(i / 8), box.y + box.height / 2 + 40 * Math.cos(i / 8), { steps: 2 });
    const intervals = await recording;
    await page.mouse.up();
    const sorted = intervals.sort((a, b) => a - b);
    return { frames: sorted.length, medianMs: round(sorted[60]), p95Ms: round(sorted[114]), maxMs: round(sorted[119]) };
  };
  const results = {};
  const add = (name) => page.getByRole("group", { name: "加取樣", exact: true }).getByRole("button", { name, exact: true }).click();
  results["cloud 20,000"] = { switching: await switchTimes(), dragging: await dragFrames() };
  // Continuous sampling at the fastest rate: every frame redraws the cloud, the histogram and the counter.
  await page.getByLabel("連續速率").selectOption("10000");
  await page.getByRole("button", { name: "連續取樣", exact: true }).click();
  results["cloud, accumulating 10,000/s"] = { dragging: await dragFrames() };
  for (let i = 0; i < 8; i += 1) if (await page.getByRole("button", { name: "+10,000", exact: true }).isEnabled()) await add("+10,000").catch(() => {});
  await page.waitForSelector('[data-total="100000"]');
  results["cloud 100,000"] = { switching: await switchTimes(), dragging: await dragFrames() };
  await press("顯示", "等值面");
  results["surface 90%"] = { switching: await switchTimes(), triangles3dxy: Number(await page.locator(".canvas-host").getAttribute("data-triangles")), dragging: await dragFrames() };
  const gpu = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  });
  await page.close();
  return { viewport: `${width}x${height}@${deviceScaleFactor}`, cpuThrottle, gpu, results };
}

const runs = [];
runs.push(await measure({ width: 1440, height: 1000, deviceScaleFactor: 2, cpuThrottle: 1 }));
runs.push(await measure({ width: 390, height: 844, deviceScaleFactor: 3, cpuThrottle: 4 }));
console.log(JSON.stringify({
  date: new Date().toISOString().slice(0, 10),
  machine: { cpu: os.cpus()[0].model, cores: os.cpus().length, memoryGiB: Math.round(os.totalmem() / 2 ** 30), os: `${os.type()} ${os.release()}` },
  browser: `Chromium ${browser.version()} (headless, Metal)`,
  build: process.env.BUILD ?? "development",
  notes: "390px run is a desktop GPU with a throttled page thread. It is not a phone measurement.",
  runs,
}, null, 1));
await browser.close();

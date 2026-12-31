import { preview } from "./preview.mjs";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
const { chromium, webkit } = createRequire(import.meta.url)("playwright");
const server = preview().listen(0, "127.0.0.1");
const browser = process.env.WEBKIT
  ? await webkit.launch()
  : await chromium.launch({ channel: "chrome" });
try {
  const url = "http://127.0.0.1:" + server.address().port + "/dry-days/";
  const ctx = await browser.newContext({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const errors = [];
  async function launch() {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    await p.clock.setFixedTime(new Date("2026-12-20T19:00:00Z"));
    await p.goto(url, { timeout: 30000 });
    await p.waitForSelector("main");
    return p;
  }
  const p = await launch();
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const tap = (s) => p.locator(s).click({ timeout: 3000 });
  const count = async (n, page = p) =>
    page.waitForFunction(
      (n) =>
        document.querySelector("#count").innerText ===
        n + " " + (n === 1 ? "day" : "days"),
      n,
      { timeout: 3000 },
    );
  await count(0);
  await mkdir("screenshots", { recursive: true });
  await p.screenshot({
    animations: "disabled",
    path: "screenshots/dashboard.png",
    fullPage: true,
  });
  await tap("#free");
  await count(1);
  await tap("aside button");
  await count(0);
  await tap("#used");
  await count(0);
  await tap("summary");
  const file = async (raw) =>
    p.setInputFiles("#file", {
      name: "sample.json",
      mimeType: "application/json",
      buffer: Buffer.from(raw),
    });
  await file("bad");
  await p.getByText(/Invalid backup/).waitFor();
  await file(
    JSON.stringify({
      app: "Dry Days",
      version: 1,
      theme: "dark",
      entries: Array.from({ length: 20 }, (_, i) => [
        "2026-12-" + String(i + 1).padStart(2, "0"),
        [3, 8, 11].includes(i) ? "used" : "free",
      ]),
    }),
  );
  await tap("dialog button:first-of-type");
  await count(8);
  assert(await p.isVisible("#recovery"));
  await p.locator("aside").waitFor({ state: "hidden" });
  await tap("summary");
  await p.evaluate(() => scrollTo(0, 0));
  for (const width of [375, 390, 393, 430, 1024]) {
    await p.setViewportSize({ width, height: 844 });
    assert(
      await p
        .evaluate(() => {
          const rects = [...document.querySelectorAll("#grid button")].map(
            (b) => b.getBoundingClientRect(),
          );
          return (
            (document.documentElement.scrollWidth <= innerWidth &&
              rects[0].x === rects[7].x &&
              Math.abs(
                rects[0].x - rects[5].x - 2 * (rects[1].x - rects[0].x),
              ) < 1) ||
            false
          );
        })
        .catch(() => false),
    );
    console.log(
      width,
      await p.evaluate(() =>
        [...document.querySelectorAll("main button,header button")]
          .filter(
            (b) =>
              b.scrollWidth > b.clientWidth + 1 ||
              b.scrollHeight > b.clientHeight + 1,
          )
          .map((b) => [
            b.id,
            b.clientWidth,
            b.scrollWidth,
            b.clientHeight,
            b.scrollHeight,
          ])
          .slice(0, 4),
      ),
    );
    assert(
      await p.evaluate(() =>
        [...document.querySelectorAll("main button,header button")].every(
          (b) =>
            b.scrollWidth <= b.clientWidth + 1 &&
            b.scrollHeight <= b.clientHeight + 1,
        ),
      ),
    );
    await p.screenshot({
      animations: "disabled",
      path: "screenshots/check-" + width + ".png",
      fullPage: true,
    });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  assert.equal(await p.locator("#grid button:disabled").count(), 11);
  await tap("#grid button:nth-of-type(12)");
  await p.screenshot({ animations: "disabled", path: "screenshots/edit.png" });
  await tap("dialog button:first-of-type");
  await tap("dialog .danger");
  await count(11);
  await tap("aside button");
  await count(8);
  await tap("#history");
  await p.screenshot({
    animations: "disabled",
    path: "screenshots/history.png",
    fullPage: true,
  });
  await tap("#history");
  await tap("summary");
  const download = p.waitForEvent("download");
  await tap("#backup");
  const raw = await readFile(await (await download).path(), "utf8");
  await tap("#delete");
  await tap("dialog .danger");
  await count(0);
  await file(raw);
  await tap("dialog .danger");
  await count(8);
  await tap("#theme");
  await p.waitForSelector("html[data-theme=light]");
  await ctx.setOffline(true);
  await p.close();
  const q = await launch();
  await count(8, q);
  assert.equal(await q.locator("html").getAttribute("data-theme"), "light");
  await q.click("#used");
  await count(0, q);
  await ctx.setOffline(false);
  server.update = true;
  await q.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    await reg.update();
  });
  await q.waitForFunction(
    async () => !!(await navigator.serviceWorker.ready).waiting,
    null,
    { timeout: 7000 },
  );
  // Observe activation outside the app scope so this tab cannot hold the old worker open.
  const observer = await ctx.newPage();
  await observer.goto(new URL("/test-observer", url).href);
  await q.close();
  await observer.waitForFunction(
    async (url) => {
      const reg = await navigator.serviceWorker.getRegistration(url);
      return (
        reg?.active?.state === "activated" &&
        !reg.waiting &&
        (await caches.keys()).join() === "dry-days-shell-3"
      );
    },
    url,
    { timeout: 12000 },
  );
  await observer.close();
  const r = await launch();
  await count(0, r);
  await r.waitForFunction(
    async () => (await caches.keys()).join() === "dry-days-shell-3",
    null,
    { timeout: 5000 },
  );
  await r.clock.setFixedTime(new Date("2027-01-01T04:59:59Z"));
  await r.waitForSelector('[aria-current="date"][aria-label^="Dec 31"]');
  await r.click("#next");
  assert.equal(await r.innerText("#month"), "January 2027");
  assert.equal(await r.locator("#grid button:disabled").count(), 31);
  await r.click("#month");
  await r.fill("#year", "2028");
  await r.selectOption("#pick", "02");
  await r.click("dialog button:first-of-type");
  assert.equal(await r.innerText("#month"), "February 2028");
  assert.equal(await r.locator("#grid button:disabled").count(), 29);
  await r.click("#today");
  assert.equal(await r.innerText("#month"), "December 2026");
  await r.click("#free");
  await count(1, r);
  await r.clock.setFixedTime(new Date("2027-01-01T05:00:00Z"));
  await r.waitForSelector('[aria-current="date"][aria-label^="Jan 1"]');
  assert.equal(await r.innerText("#month"), "January 2027");
  assert.equal(await r.locator("#grid button:enabled").count(), 1);
  await count(1, r);
  await r.click("#free");
  await count(2, r);
  assert.deepEqual(errors, []);
  console.log(
    "PASS layouts, edits, undo, import, recovery, deletion, export, reopening, offline, update",
  );
} finally {
  await browser.close();
  server.close();
}

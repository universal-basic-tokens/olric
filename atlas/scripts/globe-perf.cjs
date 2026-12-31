// Run against the local production bundle. Pass a second, older index.html to compare.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const versions = process.argv[2] ? ["old", "new"] : ["new"];
    for (const [width, height, dpr] of [
      [1366, 820, 1],
      [390, 844, 3],
    ]) {
      for (const version of versions) {
        const page = await browser.newPage({
          viewport: { width, height },
          locale: "tr-TR",
          deviceScaleFactor: dpr,
          isMobile: width < 500,
          hasTouch: width < 500,
        });
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text().slice(0, 160));
        });
        await page.route("http://localhost:5197/**", (route) => {
          const path = new URL(route.request().url()).pathname;
          const file =
            path === "/" && version === "old"
              ? process.argv[2]
              : "dist-root/publish" + (path === "/" ? "/index.html" : path);
          return fs.existsSync(file)
            ? route.fulfill({ path: file })
            : route.abort();
        });
        await page.addInitScript(() => {
          const api = CanvasRenderingContext2D.prototype,
            old = api.clearRect;
          window.times = [];
          api.clearRect = function (...args) {
            if (this.canvas.classList.contains("globe-canvas"))
              window.times.push(performance.now());
            return old.apply(this, args);
          };
        });
        await page.goto(process.env.ATLAS_URL || "http://localhost:5197/");
        await page.waitForSelector(".duration");
        await page.waitForTimeout(2000);
        const result = await page.evaluate(async () => {
          window.times = [];
          const start = performance.now();
          await new Promise((r) => setTimeout(r, 4200));
          const duration = performance.now() - start,
            t = window.times,
            ms = t
              .slice(1)
              .map((v, i) => v - t[i])
              .sort((a, b) => a - b);
          return {
            gpu: document.querySelector(".earth-gpu")?.style.visibility,
            frames: t.length,
            fps: +((t.length * 1000) / duration).toFixed(1),
            p95: Math.round(ms[Math.floor(ms.length * 0.95)]),
            long: ms.filter((n) => n > 50.5).length,
          };
        });
        console.log(version, width, JSON.stringify(result), errors);
        await page.screenshot({
          path: process.env.TEMP + "/olric-" + width + version + ".jpg",
          quality: 92,
          scale: "css",
        });
        assert(result.frames > 10);
        assert.deepEqual(errors, []);
        if (version === "new" && process.env.CHECK_GPU) {
          const layer = page.locator(".earth-gpu");
          await layer.waitFor({ state: "visible" });
          await layer.evaluate((c) => {
            window.loss = c
              .getContext("webgl2")
              .getExtension("WEBGL_lose_context");
            window.loss.loseContext();
          });
          await layer.waitFor({ state: "hidden" });
          await page.waitForTimeout(500);
          await page.evaluate(() => window.loss.restoreContext());
          await layer.waitFor({ state: "visible" });
          if (width === 1366) {
            await page.mouse.click(413, 480);
            await page.waitForFunction(
              () => document.querySelector(".geo-code")?.textContent !== "TUR",
            );
            console.log("click", await page.locator(".geo-code").innerText());
          }
          await page.addInitScript(() => {
            const get = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (type, ...args) {
              return type === "webgl2" ? null : get.call(this, type, ...args);
            };
          });
          await page.reload();
          await page.waitForFunction(() => window.times.length > 20);
          assert(!(await layer.isVisible()));
          assert.deepEqual(errors, []);
          console.log("WebGL recovery and Canvas fallback OK", width);
        }
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})();

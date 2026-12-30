const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      viewport: { width: 1100, height: 800 },
      locale: "tr-TR",
      hasTouch: true,
    });
    await p.addInitScript(() => {
      let frames = 0;
      const original = CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect = function (...args) {
        if (this.canvas.classList.contains("globe-canvas")) frames++;
        return original.apply(this, args);
      };
      window.frameCount = () => frames;
    });
    const sample = async (ms) => {
      const n = await p.evaluate(() => window.frameCount());
      await p.waitForTimeout(ms);
      return (await p.evaluate(() => window.frameCount())) - n;
    };
    await p.goto(process.env.ATLAS_URL || "https://olric.app");
    await p.waitForSelector(".duration");
    await p.waitForTimeout(900);
    const running = await sample(1100);
    console.log("Auto draws in 1.1s", running);
    assert(running > 2);
    await p.click(".searchTrigger");
    await p.waitForTimeout(500);
    assert.equal(await sample(500), 0);
    await p.fill("input[type=search]", "JPN");
    await p.locator(".country-row").first().click();
    await p.waitForTimeout(1400);
    assert.equal(await sample(500), 0);
    await p.waitForTimeout(7000);
    assert((await sample(450)) > 1);
    await p.tap(".globe-canvas");
    await p.waitForTimeout(1450);
    assert.equal(await sample(500), 0);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForTimeout(300);
    assert.equal(await sample(450), 0);
    await p.click(".language");
    await p.click("[data-lang=de]");
    await p.reload();
    await p.waitForSelector(".duration");
    assert.equal(await p.locator(".language").getAttribute("value"), "de");
    console.log("Search, resume, touch, reduced motion and language OK");
  } finally {
    await browser.close();
  }
})();

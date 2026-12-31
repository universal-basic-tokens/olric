// Browser regression test. Set ATLAS_URL for a deployed atlas.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [1366, 768, 390]) {
      const p = await browser.newPage({
        viewport: { width, height: 820 },
        locale: "tr-TR",
        hasTouch: width <= 768,
      });
      p.setDefaultTimeout(8500);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      if (!process.env.ATLAS_URL)
        await p.route("http://localhost:5197/**", (route) => {
          const path = new URL(route.request().url()).pathname;
          return route.fulfill({
            path: "dist-root/publish" + (path === "/" ? "/index.html" : path),
          });
        });
      await p.goto(process.env.ATLAS_URL || "http://localhost:5197");
      await p.waitForSelector(".duration");
      await p
        .locator(".cosmos img")
        .evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode())));
      const minus = p.locator(".map-zoom-controls button").nth(2),
        planet = p.locator(".orb-1");
      const position = () => planet.evaluate((el) => el.style.transform);
      const value = () => p.locator(".duration").innerText();
      const before = await value();
      for (let n = 0; n < 3; n++) await minus.click();
      await p.waitForTimeout(1600);
      const start = await position();
      await p.waitForTimeout(340);
      assert.notEqual(start, await position());
      const box = await planet.boundingBox();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      if (width > 768) await p.mouse.click(x, y);
      else await p.touchscreen.tap(x, y);
      assert.equal(await p.locator(".planet-label").innerText(), "Satürn");
      assert.equal(
        await p.locator(".sidebar .duration,.sidebar .country-title").count(),
        0,
      );
      assert.equal(await p.locator(".planet-info h2").innerText(), "Satürn");
      assert.match(await p.locator(".planet-info").innerText(), /120.536 km/);
      await p.waitForTimeout(520);
      await p.screenshot({
        path: require("node:os").tmpdir() + "/olric-" + width + "planet.jpg",
      });
      await p.locator(".planet-controls button").last().click();
      assert.equal(await p.locator(".planet-label").innerText(), "Uranüs");
      assert.equal(await p.locator(".planet-info h2").innerText(), "Uranüs");
      for (let i = 0; i < 7; i++) {
        await p.keyboard.press("ArrowRight");
        assert.equal(
          await p.locator(".planet-info h2").innerText(),
          await p.locator(".planet-label").innerText(),
        );
      }
      await p.keyboard.press("ArrowLeft");
      assert.equal(await p.locator(".planet-label").innerText(), "Satürn");
      await p.click(".planet-close");
      await p.locator(".planet-view").waitFor({ state: "detached" });
      assert.equal(before, await value());
      for (let n = 0; n < 3; n++) await minus.click();
      await p.waitForFunction(
        () => Number(document.querySelector(".disc").style.opacity) > 0.98,
      );
      assert.equal(await p.locator(".space-nav span").innerText(), "Samanyolu");
      await p.click(".space-nav button");
      await p.waitForFunction(
        () => !document.querySelector(".globe-canvas").style.transform,
      );
      await p.emulateMedia({ reducedMotion: "reduce" });
      await p.waitForTimeout(120);
      await minus.click();
      await p.waitForTimeout(140);
      const frozen = await position();
      await p.waitForTimeout(350);
      assert.equal(frozen, await position());
      assert.equal(await value(), before);
      const saturn = await planet.boundingBox();
      await p.mouse.click(
        saturn.x + saturn.width / 2,
        saturn.y + saturn.height / 2,
      );
      await p.click(".planet-info .primary");
      await p.waitForSelector(".globe-stage:not(.cosmic)");
      assert.equal(await value(), before);
      assert.deepEqual(errors, []);
      console.log(width, "orbit, selection, galaxy, return, reduced motion OK");
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();

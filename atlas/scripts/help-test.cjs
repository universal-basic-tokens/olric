const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, height] of [
      [320, 640],
      [390, 844],
      [768, 1024],
      [1024, 768],
      [1440, 900],
    ]) {
      const p = await b.newPage({
        viewport: { width, height },
        locale: {
          320: "es-MX",
          390: "de-AT",
          768: "tr-TR",
          1024: "fr-FR",
          1440: "en-US",
        }[width],
        isMobile: width < 1200,
        hasTouch: width < 1200,
      });
      const errors = [];
      p.on("requestfailed", (r) => console.log(width, r.url(), r.failure()));
      p.on("console", (m) => {
        if (m.type() === "error") console.log(width, m.text().slice(0, 150));
      });
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      p.setDefaultTimeout(30000);
      await p.goto(process.env.ATLAS_URL || "https://olric.app");
      await p.locator(".duration").waitFor();
      assert.equal(
        await p.locator(".language").getAttribute("value"),
        { 320: "es", 390: "de", 768: "tr", 1024: "en", 1440: "en" }[width],
      );
      assert.equal(await p.locator("a[download]").count(), 0);
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(600);
      await p.screenshot({ path: "../research/live" + width + ".jpg" });
      for (const lang of ["tr", "en", "de", "es"]) {
        await p.click(".language");
        await p.click("[data-lang=" + lang + "]");
        const layout = await p.evaluate(() => [
          document.documentElement.scrollWidth - innerWidth,
          document.querySelector(".sidebar").scrollWidth -
            document.querySelector(".sidebar").clientWidth,
          document.querySelector("canvas").clientWidth,
          document.querySelector(".country-title img").naturalWidth,
        ]);
        console.log(width, lang, ...layout);
        assert(
          layout[0] <= 1 && layout[1] <= 1 && layout[2] > 100 && layout[3] > 0,
        );
      }
      await p.selectOption(".period select", "gdp");
      await p.locator(".duration").filter({ hasText: "%" }).waitFor();
      await p.click(".searchTrigger");
      await p.fill("input[type=search]", "JPN");
      await p.locator(".country-row").first().click();
      await p.locator(".country-title").filter({ hasText: "Japón" }).waitFor();
      await p.click(".map-zoom-controls button:first-child");
      assert.deepEqual(errors, []);
      console.log("OK", width);
      await p.close();
    }
  } finally {
    await b.close();
  }
})();

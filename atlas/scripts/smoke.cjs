const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    await Promise.all(
      [true, false].map(async (offline) => {
        const p = await b.newPage({
          offline,
          locale: "tr-TR",
          viewport: { width: 1440, height: 900 },
        });
        p.setDefaultTimeout(7000);
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        await p.goto(
          offline
            ? require("url").pathToFileURL(
                require("path").resolve("../Dunya-Atlasi.html"),
              ).href
            : "http://127.0.0.1:5186",
        );
        const match = async (selector, text) =>
          p.locator(selector).filter({ hasText: text }).first().waitFor();
        await match(".duration", "17");
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(500);
        assert(
          await p
            .locator(".country-title img")
            .evaluate((e) => e.naturalWidth > 0),
        );
        if (!offline) await p.screenshot({ path: "../Atlas-Onizleme.png" });
        await p.locator(".period select").selectOption("monthly");
        await match(".duration", "%");
        await p.locator(".searchTrigger").click();
        await p.locator("input[type=search]").fill("JPN");
        await p.locator(".country-row").first().click();
        await match(".country-title", "Japonya");
        await p.locator(".period select").selectOption("annual");
        await match(".metric", "135,1");
        await p.locator(".searchTrigger").click();
        await p.locator("input[type=search]").fill("TUR");
        await p.locator(".country-row").first().click();
        await p.locator(".segments button").first().click();
        await match(".duration", "49");
        await p.locator(".segments button").nth(1).click();
        await p.locator(".period select").selectOption("2022");
        await match(".duration", "59");
        await p.locator(".primary").click();
        await p.locator("input[type=search]").fill("Almanya");
        await p.locator(".country-row").first().click();
        await match(".compare-card", "46");
        await p.locator(".back").click();
        await p.locator(".searchTrigger").click();
        await p.locator("input[type=search]").fill("ispanya");
        await p.locator(".country-row").first().click();
        await match(".country-title", "İspanya");
        await p.locator(".map-zoom-controls button").first().click();
        await p.click(".language");
        await p.click("[data-lang=de]");
        await match(".country-title", "Spanien");
        await p.click(".language");
        await p.click("[data-lang=es]");
        await match(".country-title", "España");
        await p.locator(".period select").selectOption("gdp");
        await match(".duration", "%");
        await p.locator(".searchTrigger").click();
        await p.locator("input[type=search]").fill("VAT");
        await p.locator(".country-row").first().click();
        await match(".benchmark", "Mediana");
        await p.locator(".searchTrigger").click();
        await p.locator("input[type=search]").fill("ESP");
        await p.locator(".country-row").first().click();
        await p.click(".language");
        await p.click("[data-lang=en]");
        await match(".country-title", "Spain");
        await p.locator("footer button").click();
        await p.locator(".modal-card").waitFor();
        await p.keyboard.press("Escape");
        for (const width of [1024, 390, 320]) {
          await p.setViewportSize({ width, height: 820 });
          await p.waitForTimeout(100);
          assert(
            await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
        }
        assert.deepEqual(errors, []);
        console.log(offline ? "Offline OK" : "Local OK");
      }),
    );
  } finally {
    await b.close();
  }
})();

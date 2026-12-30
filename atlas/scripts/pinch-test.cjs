const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: "tr-TR",
    });
    const errors = [];
    p.setDefaultTimeout(10000);
    p.on("response", (r) => {
      if (r.url().includes("regions")) console.log(r.status(), r.url());
    });
    p.on("console", (m) => console.log(m.text().slice(0, 100)));
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(process.env.ATLAS_URL || "https://olric.app");
    await p.waitForSelector(".duration");
    await p.waitForSelector(".visit-status[data-connected=true]");
    const before = await p.locator(".country-title").innerText();
    const c = await p.context().newCDPSession(p);
    const touch = (type, d) =>
      c.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: d
          ? [
              { id: 1, x: 195 - d, y: 205 },
              { id: 2, x: 195 + d, y: 205 },
            ]
          : [],
      });
    const detail = p.waitForResponse(
      (r) => r.url().endsWith("regions-fine.json") && r.ok(),
    );
    await touch("touchStart", 14);
    for (let d = 25; d <= 140; d += 15) {
      await touch("touchMove", d);
      await p.waitForTimeout(45);
    }
    await touch("touchEnd", 0);
    console.log("zoomed", await p.locator(".tile-credit").count(), errors);
    await detail;
    await p.waitForTimeout(550);
    assert.equal(await p.locator(".country-title").innerText(), before);
    assert(await p.locator(".tile-credit").isVisible());
    assert.deepEqual(errors, []);
    console.log("Pinch, country selection preserved, live layer OK");
  } finally {
    await b.close();
  }
})();

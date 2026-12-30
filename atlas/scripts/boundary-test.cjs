const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  let b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      locale: "tr-TR",
      viewport: { width: 1280, height: 820 },
    });
    let tiles = 0;
    const failed = [];
    p.on("pageerror", (e) => failed.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 140));
    });
    p.on("response", (r) => {
      if (r.url().endsWith(".pbf") && r.ok()) tiles++;
    });
    await p.goto(process.env.ATLAS_URL || "http://127.0.0.1:5186");
    await p.waitForSelector(".duration");
    const sleep = (ms) => p.waitForTimeout(ms);
    const snap = async (name) => {
      await sleep(650);
      await p
        .locator(".canvas-wrap")
        .screenshot({ path: "../research/region-" + name + ".jpg" });
    };
    await snap("world");
    const plus = p.locator(".map-zoom-controls button").nth(1);
    for (let i = 1; i <= 11; i++) {
      await plus.click();
      if (i === 4) await snap("tr");
    }
    await sleep(3500);
    await snap("local");
    console.log("tiles", tiles, "errors", failed);
    assert(tiles > 0);
    await p.locator(".globe-canvas").click({ position: { x: 360, y: 310 } });
    await sleep(650);
    assert((await p.locator(".country-title").innerText()).includes("Türkiye"));
    assert.deepEqual(failed, []);
    console.log("Country only OK");
  } finally {
    await b.close();
  }
})();



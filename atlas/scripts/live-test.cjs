const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const a = await b.newPage({
        locale: "tr-TR",
        viewport: { width: 1280, height: 840 },
      }),
      c = await b.newPage({
        locale: "es-ES",
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      });
    const url = "https://olric.app";
    for (const page of [a, c]) {
      page.on("pageerror", (e) => console.log(e.message.slice(0, 140)));
      page.on("console", (m) => console.log(m.text().slice(0, 150)));
      page.on("response", (r) => {
        if (!r.ok() || r.url() === url)
          console.log(r.status(), r.url(), r.headers()["content-type"]);
      });
      page.on("requestfailed", (r) => console.log(r.url(), r.failure()));
    }
    const events = [];
    a.on("websocket", (ws) => {
      ws.on("framereceived", (frame) => {
        if (frame.payload === "pong") return;
        const data = JSON.parse(frame.payload);
        if (data.history) {
          console.log("Archive entries", data.history.length);
          return;
        }
        events.push(data);
        console.log("cities", data.places.length);
      });
    });
    const load = async (p) => {
      await p.goto(url);
      await p.waitForTimeout(800);

      await p.waitForSelector(".visit-status[data-connected=true]", {
        timeout: 15000,
      });
    };
    await load(a);
    await a.click(".searchTrigger");
    await a.fill("input[type=search]", "NZL");
    await a.locator(".country-row").first().click();
    await a.waitForTimeout(1350);
    const baseline = events.at(-1).total;
    const n = events.length;
    await load(c);
    await a.waitForTimeout(400);
    assert(events.length > n, "No broadcast received on first browser");
    const snapshot = events.at(-1);
    assert.deepEqual(Object.keys(snapshot).sort(), [
      "arrival",
      "places",
      "total",
    ]);
    const place = snapshot.places.find((p) => p.key === snapshot.arrival);
    assert(place, "Cloudflare did not resolve this connection's city");
    const code = place.city;
    console.log("City present", Boolean(code), "group size", place.count);
    await a.click(".visit-status");
    await a.locator(".city-list").filter({ hasText: code }).waitFor();
    await a.click(".visit-status");
    await a
      .locator('[data-visit="' + code + '"]:not([hidden])')
      .waitFor({ state: "attached", timeout: 2500 });
    assert.equal(events.at(-1).total, baseline + 1);
    const dot = a.locator('[data-visit="' + code + '"]');
    console.log(
      "Active",
      baseline,
      events.at(-1).total,
      "edge",
      await dot.evaluate((e) => e.hasAttribute("data-edge")),
    );
    assert.equal(await dot.getAttribute("data-new"), "1");
    await a.screenshot({ path: "../research/desktop-edge.jpg" });
    await c.click(".language");
    await c
      .locator(".languages img")
      .evaluateAll((images) => Promise.all(images.map((img) => img.decode())));
    await c.screenshot({ path: "../research/flag-live.png" });
    await c.click("[data-lang=de]");
    assert.equal(await c.locator(".language").getAttribute("value"), "de");
    await a.waitForTimeout(9200);
    assert.equal(await dot.count(), 1);
    assert.equal(await dot.getAttribute("data-new"), null);
    await a.click(".map-zoom-controls button:first-child");
    await a.waitForTimeout(500);
    assert.equal(await dot.evaluate((e) => e.hasAttribute("data-edge")), false);
    await c.close();
    await a.waitForSelector('.visit-status[data-total="' + baseline + '"]', {
      timeout: 6000,
    });
    console.log(
      "Active marker retained. Disconnect returned count to",
      baseline,
    );
    let count = 0;
    await a.route("**/data/gdp.json", (r) => {
      count++;
      return r.fulfill({ status: 503, body: "unavailable" });
    });
    await a.selectOption(".period select", "gdp");
    await a.waitForSelector(".load-warning");
    assert.equal(count, 3);
    assert(await a.locator(".globe-canvas").isVisible());
    await a.unroute("**/data/gdp.json");
    await a.click(".recover");
    await a.locator(".duration").filter({ hasText: "%" }).waitFor();
    console.log("Temporary failure preserved globe and recovered");
  } finally {
    await b.close();
  }
})();



// Offline browser fixture: no data is sent to the production Worker.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      locale: "tr-TR",
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await p.route("**/*", (route) => {
      const path = new URL(route.request().url()).pathname;
      const file =
        "dist-root/" + (path === "/" ? "index.html" : path.slice(1));
      return fs.existsSync(file) && fs.statSync(file).isFile()
        ? route.fulfill({ path: file })
        : route.abort();
    });
    const places = [
      {
        key: "a",
        country: "TR",
        region: "34",
        city: "İstanbul",
        center: [29, 41],
        count: 2,
      },
      {
        key: "b",
        country: "TR",
        region: "06",
        city: "Ankara",
        center: [32.9, 39.9],
        count: 1,
      },
    ];
    let socket,
      attempts = 0;
    await p.routeWebSocket("**/live*", (ws) => {
      socket = ws;
      attempts++;
      const minute = Math.floor(Date.now() / 60000);
      places.forEach((p, slot) => Object.assign(p, { slot, minute }));
      ws.send(
        JSON.stringify({
          offset: 0,
          history: [
            [29, 41, minute - 1500],
            [32.9, 39.9, minute],
          ],
        }),
      );
      ws.send(JSON.stringify({ arrival: "a", total: 4, places }));
    });
    await p.goto("https://olric.app");
    await p.click(".visit-status[data-total='4']", { timeout: 6000 });
    const dots = await p
      .locator("[data-visit]")
      .evaluateAll((els) =>
        els.map((el) => [
          el.dataset.visit,
          el.dataset.count,
          el.style.transform,
        ]),
      );
    assert.equal(dots.length, 2);
    assert.notEqual(dots[0][2], dots[1][2]);
    assert.equal(dots[0][1], "2");
    assert.equal(await p.locator(".city-list div").count(), 3);
    console.log(
      "Mobile fixture: 2 distinct marks, same-city merge, unlocated count OK",
    );
    socket.send(
      JSON.stringify({ arrival: null, total: 1, places: [places[1]] }),
    );
    await p.waitForSelector(".visit-status[data-total='1']");
    assert.equal(await p.locator("[data-visit]").count(), 1);
    const history = () =>
      p.evaluate(() =>
        JSON.parse(localStorage.getItem("olric.help.cities.v1")),
      );
    assert.equal((await history()).length, 2);
    assert.equal((await history())[0][2], places[0].minute);
    await socket.close({ code: 4008, reason: "daily-limit" });
    await p.waitForSelector(".visit-status", {
      state: "detached",
      timeout: 3000,
    });
    assert.equal(await p.locator("[data-visit]").count(), 0);
    await p.reload();
    await p.waitForSelector(".globe-canvas");
    await p.waitForTimeout(1000);
    assert.equal(attempts, 1);
    assert.equal((await history()).length, 2);
    assert(
      await p.locator(".city-trail").evaluate((c) =>
        c
          .getContext("2d")
          .getImageData(0, 0, c.width, c.height)
          .data.some((v) => v > 0),
      ),
    );
    console.log("Quota shutdown, reload and map OK");
  } finally {
    await b.close();
  }
})();

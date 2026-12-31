// Chrome frame pacing under continuous input. Set ATLAS_URL for production.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [1366, 390]) {
      const p = await b.newPage({
        viewport: { width, height: width === 390 ? 844 : 820 },
        isMobile: width === 390,
        hasTouch: width === 390,
        deviceScaleFactor: width === 390 ? 3 : 1,
        locale: "tr-TR",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("http://localhost:5197/**", (r) => {
        const path = new URL(r.request().url()).pathname;
        return r.fulfill({
          path:
            path === "/"
              ? process.argv[2] || "dist-root/publish/index.html"
              : "dist-root/publish" + path,
        });
      });
      await p.addInitScript(() => {
        let proto = CanvasRenderingContext2D.prototype,
          orig = proto.clearRect;
        window.draws = 0;
        proto.clearRect = function (...args) {
          if (this.canvas.classList.contains("globe-canvas")) window.draws++;
          return orig.apply(this, args);
        };
      });
      await p.goto(process.env.ATLAS_URL || "http://localhost:5197/");
      await p.waitForSelector(".duration");
      await p.waitForTimeout(1800);
      for (const op of ["drag", "zoom", "drag2", "galaxy"]) {
        const box = await p.locator(".canvas-wrap").boundingBox(),
          x = box.x + box.width / 2,
          y = box.y + box.height / 2;
        if (op.startsWith("drag")) {
          await p.mouse.move(x, y);
          await p.mouse.down();
        }
        const data = await p.evaluate(
          async ({ x, y, op }) => {
            const el = document.querySelector(".canvas-wrap"),
              disc = document.querySelector(".dust"),
              buttons = document.querySelectorAll(".map-zoom-controls button");
            const times = [],
              start = performance.now();
            let last = "",
              step = 0,
              elapsed = 0;
            while (elapsed < (op === "galaxy" ? 1050 : 2050)) {
              await new Promise((r) => requestAnimationFrame(r));
              elapsed = performance.now() - start;
              if (op.startsWith("drag"))
                el.dispatchEvent(
                  new PointerEvent("pointermove", {
                    pointerId: 1,
                    pointerType: "mouse",
                    buttons: 1,
                    bubbles: true,
                    clientX: x + 100 * Math.sin(elapsed * 0.004),
                    clientY: y + 25 * Math.sin(elapsed * 0.006),
                  }),
                );
              if (op === "zoom" && step < 20 && elapsed >= step * 100) {
                el.dispatchEvent(
                  new WheelEvent("wheel", {
                    bubbles: true,
                    cancelable: true,
                    clientX: x,
                    clientY: y,
                    deltaY: step++ % 8 < 5 ? -100 : 100,
                  }),
                );
              }
              if (op === "galaxy" && !step++) {
                buttons[3].click();
                for (let i = 0; i < 6; i++) buttons[2].click();
              }
              const id = op === "galaxy" ? disc.style.transform : window.draws;
              if (id !== last) times.push(performance.now());
              last = id;
            }
            const deltas = times
              .slice(1)
              .map((v, i) => v - times[i])
              .sort((a, b) => a - b);
            return [
              Math.round((times.length * 10000) / elapsed) / 10,
              Math.round(deltas[Math.floor(deltas.length * 0.95)]),
              deltas.filter((x) => x > 50).length,
            ];
          },
          { x, y, op },
        );
        console.log(width, op, "fps/p95ms/>50ms", data);
        if (op.startsWith("drag")) await p.mouse.up();
        await p.waitForTimeout(600);
      }
      await p.screenshot({
        path: process.env.TEMP + "/olric-" + width + "space.jpg",
        scale: "css",
      });
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally {
    await b.close();
  }
})();

// Rebuild original textures with Node, Playwright and Chrome. No remote assets.
const { chromium } = require("playwright"),
  fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    const { geoPath, geoOrthographic } = await import("d3-geo");
    const land = geoPath(
      geoOrthographic().scale(127.8).translate([128, 128]).rotate([-22, -18]),
    )(JSON.parse(fs.readFileSync("public/data/countries-50m.geojson", "utf8")));
    const files = await page.evaluate((land) => {
      const images = {},
        c = document.createElement("canvas"),
        ctx = c.getContext("2d");
      let seed = 19452;
      const rnd = () =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      const field = Float32Array.from({ length: 65536 }, rnd);
      const blend = (a, b, t) => a + (b - a) * t;
      const noise = (x, y) => {
        let X = Math.floor(x),
          Y = Math.floor(y),
          u = x - X,
          v = y - Y;
        const row = (j) =>
          blend(
            field[((j & 255) << 8) + (X & 255)],
            field[((j & 255) << 8) + ((X + 1) & 255)],
            u * u * (3 - 2 * u),
          );
        return blend(row(Y), row(Y + 1), v * v * (3 - 2 * v));
      };
      const fbm = (x, y) => {
        let v = 0;
        for (let k = 1; k <= 32; k *= 2) v += (noise(x * k, y * k) - 0.5) / k;
        return v;
      };
      const store = (name, q = 0.88) =>
        (images[name] = c.toDataURL("image/webp", q).split(",")[1]);
      const colors = [
        [
          [87, 42, 30],
          [224, 126, 76],
        ],
        [
          [172, 138, 100],
          [255, 231, 181],
        ],
        [
          [31, 72, 165],
          [99, 174, 255],
        ],
        [
          [157, 85, 53],
          [253, 231, 199],
        ],
        [
          [85, 167, 184],
          [192, 241, 233],
        ],
        [
          [185, 112, 46],
          [255, 227, 161],
        ],
        [
          [73, 67, 62],
          [193, 181, 166],
        ],
        [
          [245, 92, 9],
          [255, 244, 157],
        ],
      ];
      c.width = c.height = 256;
      for (let j = 0; j <= 8; j++) {
        const img = ctx.createImageData(256, 256);
        for (let y = 0; y < 256; y++)
          for (let x = 0; x < 256; x++) {
            const u = (x - 127.5) / 128,
              v = (y - 127.5) / 128,
              r = u * u + v * v;
            if (r > 1) continue;
            const z = Math.sqrt(1 - r),
              i = (y * 256 + x) * 4,
              d = img.data;
            if (j === 8) {
              d[i] = 3;
              d[i + 1] = 9;
              d[i + 2] = 21;
              d[i + 3] =
                232 *
                Math.pow(
                  Math.max(0, 1 - Math.max(0, u * 0.88 + z * 0.48)),
                  2.4,
                );
              continue;
            }
            const a = Math.atan2(u, z),
              b = Math.asin(v),
              n = fbm(5 * a, 5 * b),
              grain = fbm(a * 29, b * 29);
            let t = 0.5 + n * 0.7 + grain * 0.22;
            if (j === 0)
              t =
                0.54 +
                0.27 * Math.tanh(n * 6) +
                grain * 0.27 +
                0.38 * Math.max(0, (Math.abs(v) - 0.84) * 9 + n);
            if (j === 6) t += 0.3 * grain;
            if (j === 7) t = 0.63 + grain * 0.6 + n * 0.25 - 0.33 * r;
            if ([1, 2, 3, 4, 5].includes(j)) {
              const latitude =
                b +
                (0.04 * n + 0.006 * grain) * (j === 3 ? 1 : j === 5 ? 3 : 0.32);
              const belt = fbm(a * 1.3, latitude * 24);
              t =
                0.59 +
                0.22 * Math.sin(latitude * 19) +
                0.22 * Math.sin(latitude * 35) +
                belt * 0.54 +
                grain * 0.09;
              if (j === 1) t = 0.6 + (t - 0.5) * 0.6 - 0.16 * Math.abs(v);
              if (j === 3) {
                const eye = Math.hypot((a + 0.32) / 0.24, (b - 0.29) / 0.105);
                if (eye < 1.35) t = eye < 0.88 ? 0.05 + eye * 0.35 : 1;
              }
              if (j === 2 || j === 4)
                t =
                  0.57 + 0.36 * (t - 0.5) - 0.23 * v + (belt > 0.48 ? 0.3 : 0);
            }
            for (let k = 0; k < 3; k++)
              d[i + k] =
                blend(
                  colors[j][0][k],
                  colors[j][1][k],
                  Math.min(1, Math.max(0, t)),
                ) *
                  (0.65 + 0.35 * z) +
                Math.pow(1 - z, 4) * 65;
            d[i + 3] = 255;
          }
        ctx.putImageData(img, 0, 0);
        store(j === 8 ? "phase" : "body" + j);
      }
      ctx.clearRect(0, 0, 256, 256);
      ctx.fillStyle = "#629066";
      ctx.fill(new Path2D(land), "evenodd");
      const earth = ctx.getImageData(0, 0, 256, 256),
        pix = earth.data;
      for (let y = 0; y < 256; y++)
        for (let x = 0; x < 256; x++) {
          const i = 4 * (y * 256 + x),
            v = (y - 128) / 128,
            u = (x - 128) / 128,
            z = Math.sqrt(1 - v * v - u * u);
          if (!z) continue;
          const a = Math.atan2(u, z),
            b = Math.asin(v);
          const cloud = Math.max(
            0,
            Math.min(
              0.92,
              (fbm(7 * a, 11 * b + fbm(3 * a, 6 * b) * 3) - 0.02) * 1.85,
            ),
          );
          const ground = pix[i + 3]
            ? v < 0.28 && v > -0.15 && u > -0.22
              ? [197, 164, 105]
              : [78, 123, 82]
            : [22, 92, 160];
          for (let k = 0; k < 3; k++)
            pix[i + k] =
              blend(ground[k], 250, cloud) * (0.65 + 0.35 * z) +
              Math.pow(1 - z, 3) * [75, 142, 215][k];
          pix[i + 3] = 255;
        }
      ctx.putImageData(earth, 0, 0);
      store("earth");
      c.width = 600;
      c.height = 160;
      ctx.translate(300, 80);
      for (let i = 0; i < 240; i++) {
        const r = 166 + i * 0.53;
        ctx.strokeStyle =
          "rgba(231,211,168," +
          (i > 144 && i < 157
            ? 0.05
            : 0.45 + 0.25 * Math.sin(i * 0.13) + rnd() * 0.27) +
          ")";
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.244, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      store("rings");
      c.width = 1600;
      c.height = 1100;

      ctx.translate(800, 550);
      ctx.rotate(-0.36);
      ctx.scale(1, 0.59);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 146000; i++) {
        const radius = Math.pow(rnd(), 1.24) * 748,
          arm = i % 4;
        const theta =
          (arm * Math.PI) / 2 +
          Math.log(1 + radius * 0.012) * 2.74 +
          (rnd() + rnd() + rnd() - 1.5) * (0.16 + 0.3 * rnd()) +
          0.045 * Math.sin(radius * 0.047 + arm);
        const size = rnd() < 0.012 ? 2.4 : rnd() * 1.55 + 0.35;
        const x =
            Math.cos(theta) * radius +
            (rnd() + rnd() - 1) * (32 + 0.085 * radius),
          y =
            Math.sin(theta) * radius +
            (rnd() + rnd() - 1) * (28 + 0.085 * radius);
        const dust =
          noise(x * 0.022, y * 0.022) * 0.6 + noise(x * 0.006, y * 0.006) * 0.4;
        ctx.globalAlpha =
          (1 - radius / 750) ** 0.85 *
          (0.08 + rnd() * 0.58) *
          (0.21 + dust * 1.32);
        ctx.fillStyle =
          radius < 115
            ? "#ffd09d"
            : dust > 0.7
              ? "#d499ac"
              : rnd() < 0.42
                ? "#6e9fff"
                : "#c6d6ff";
        ctx.fillRect(x, y, size, size * 1.6);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 0.58;
      ctx.filter = "blur(10px)";
      ctx.drawImage(c, 0, 0);
      ctx.globalAlpha = 0.28;
      ctx.filter = "blur(35px)";
      ctx.drawImage(c, 0, 0);
      // Bake the stage color behind the stars to avoid a full-resolution alpha channel.
      ctx.filter = "none";
      ctx.globalCompositeOperation = "destination-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#071220";
      ctx.fillRect(0, 0, 1600, 1100);
      store("galaxy", 0.88);
      return images;
    }, land);
    fs.mkdirSync("src/space", { recursive: true });
    for (const [file, data] of Object.entries(files))
      fs.writeFileSync(
        "src/space/" + file + ".webp",
        Buffer.from(data, "base64"),
      );
  } finally {
    await browser.close();
  }
})();

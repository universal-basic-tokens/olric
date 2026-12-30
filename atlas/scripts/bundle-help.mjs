import fs from "node:fs";
const dir = "dist-root/";
const read = (p) => fs.readFileSync(dir + p, "utf8");
let js = false,
  css = false;
// Deliver the first screen atomically. Data remains separate and retryable.
const html = read("index.html")
  .replace(
    /<script type="module" crossorigin src="\/(assets\/[^"]+)"><\/script>/,
    (_, p) => {
      js = true;
      return (
        '<script type="module">' +
        read(p).replaceAll("</script", "<\\/script") +
        "</script>"
      );
    },
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="\/(assets\/[^"]+)">/,
    (_, p) => {
      css = true;
      return "<style>" + read(p) + "</style>";
    },
  );
if (!js || !css) throw Error("Check Vite entry tags");
fs.writeFileSync(dir + "index.html", html);
fs.writeFileSync(dir + ".assetsignore", "**/*.csv\nassets/*\n");

const edge = dir + "publish/";
for (const folder of ["data", "flags"]) {
  const target = edge + folder + "/";
  fs.mkdirSync(target, { recursive: true });
  const allowed = folder === "flags" ? /\.svg$/ : /\.(geo)?json$/;
  for (const file of fs.readdirSync("public/" + folder)) {
    if (allowed.test(file))
      fs.copyFileSync(dir + folder + "/" + file, target + file);
  }
}
// Keep hashed textures out of the HTML, served directly by Static Assets.
fs.mkdirSync(edge + "assets", { recursive: true });
for (const [asset] of html.matchAll(/assets\/[\w-]+\.webp/g))
  fs.copyFileSync(dir + asset, edge + asset);
fs.writeFileSync(edge + "index.html", html);
fs.writeFileSync(edge + ".assetsignore", "**/*.csv\n");
fs.writeFileSync(
  edge + "_headers",
  `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Olric-Delivery: static
/
  Cache-Control: no-cache
/data/*
  Cache-Control: public, max-age=900
/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/flags/*
  Cache-Control: public, max-age=86400
`,
);

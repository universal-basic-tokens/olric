import fs from "node:fs";
const read = (p) => fs.readFileSync("dist/" + p, "utf8");
const data = {};
for (const file of fs.readdirSync("dist/data")) {
  if (file.endsWith("json"))
    data["/data/" + file] = JSON.parse(read("data/" + file));
}
const flags = Object.fromEntries(
  fs
    .readdirSync("dist/flags")
    .map((f) => [
      f.split(".")[0],
      "data:image/svg+xml;base64," +
        fs.readFileSync("dist/flags/" + f).toString("base64"),
    ]),
);
let html = read("index.html").replace(
  /<link rel="stylesheet"[^>]*href="\/([^"]+)"[^>]*>/,
  (_, p) => "<style>" + read(p) + "</style>",
);
html = html.replace(
  /<script type="module"[^>]*src="\/([^"]+)"[^>]*><\/script>/,
  (_, p) =>
    '<script type="module">window.flagData=' +
    JSON.stringify(flags) +
    ";window.atlasFiles=" +
    JSON.stringify(data).replaceAll("<", "\\u003c") +
    ";" +
    read(p)
      .replace(
        /\/assets\/[\w-]+\.webp/g,
        (file) =>
          "data:image/webp;base64," +
          fs.readFileSync("dist" + file).toString("base64"),
      )
      .replaceAll("</script", "<\\/script") +
    "</script>",
);
fs.writeFileSync("../Dunya-Atlasi.html", html);

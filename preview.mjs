import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const types = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  mjs: "text/javascript",
  webmanifest: "application/manifest+json",
  png: "image/png",
  svg: "image/svg+xml",
};
export function preview() {
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/") {
      res.writeHead(302, { Location: "/dry-days/" });
      return res.end();
    }
    const name = path.slice("/dry-days/".length) || "index.html";
    if (
      !path.startsWith("/dry-days/") ||
      ![
        "index.html",
        "style.css",
        "app.mjs",
        "store.mjs",
        "core.mjs",
        "lake.svg",
        "icon.svg",
        "apple.png",
        "512.png",
        "192.png",
        "app.webmanifest",
        "sw.js",
      ].includes(name)
    ) {
      res.writeHead(404);
      return res.end();
    }
    const file = await readFile(new URL(name, import.meta.url));
    res.setHeader("Content-Type", types[name.split(".").pop()]);
    res.setHeader("Cache-Control", "no-store");
    res.end(
      name === "sw.js" && server.update
        ? file
            .toString()
            .replace("prefix+'1'", "prefix+'2'")
            .replace('prefix + "1"', 'prefix + "2"')
        : file,
    );
  });
  return server;
}
if (import.meta.main)
  preview().listen(8789, "127.0.0.1", () =>
    console.log("http://127.0.0.1:8789/dry-days/"),
  );

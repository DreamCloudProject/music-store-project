import { createReadStream } from "node:fs";
import { access, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";

const root = resolve(import.meta.dirname, "../out");
const origin = "http://127.0.0.1:4173";
const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
};

await access(resolve(root, "index.html")).catch(() => {
  throw new Error("Missing docs/out/index.html. Run npm run docs:build first.");
});

createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  let file;
  try {
    const url = new URL(request.url, origin);
    file = resolve(root, `.${decodeURIComponent(url.pathname)}`);
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(404).end();
      return;
    }
    const entry = await stat(file).catch(() => null);
    if (entry?.isDirectory()) {
      if (!url.pathname.endsWith("/")) {
        response
          .writeHead(308, { Location: `${url.pathname}/${url.search}` })
          .end();
        return;
      }
      file = resolve(file, "index.html");
    }
  } catch {
    response.writeHead(400).end();
    return;
  }

  const entry = await stat(file).catch(() => null);
  if (!entry?.isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {
    "Content-Type": types[extname(file)] ?? "application/octet-stream",
    "Content-Length": entry.size,
  });
  if (request.method === "HEAD") {
    response.end();
  } else {
    await pipeline(createReadStream(file), response).catch(() =>
      response.destroy(),
    );
  }
}).listen(4173, "127.0.0.1", () => console.log(origin));

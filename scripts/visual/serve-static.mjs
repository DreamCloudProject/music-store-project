import { createServer } from "node:http";
import { readFile, realpath, stat } from "node:fs/promises";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";

const PORT = Number(process.env.VISUAL_SERVER_PORT ?? 4175);
const host = "127.0.0.1";
const origin = `http://${host}:${PORT}`;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json; charset=utf-8",
};

const root = await realpath("storybook-static").catch((error) => {
  if (error.code !== "ENOENT") throw error;
  console.error(
    '[visual-server] Build missing. Run "npm run build-storybook" first.',
  );
  process.exit(1);
});

function isInRoot(path) {
  const localPath = relative(root, path);
  return (
    localPath !== ".." &&
    !localPath.startsWith(`..${sep}`) &&
    !isAbsolute(localPath)
  );
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    const candidate = resolve(root, `.${pathname}`);
    if (!isInRoot(candidate)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    const filePath = await realpath(candidate);
    if (!isInRoot(filePath)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    if (!(await stat(filePath)).isFile()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const body = req.method === "HEAD" ? undefined : await readFile(filePath);
    res.writeHead(200, {
      "Content-Type":
        MIME[extname(filePath).toLowerCase()] ?? "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(body);
  } catch (error) {
    const missing = error.code === "ENOENT" || error.code === "ENOTDIR";
    const badRequest = error instanceof URIError;
    res.writeHead(missing ? 404 : badRequest ? 400 : 500);
    res.end(
      missing ? "Not found" : badRequest ? "Bad request" : "Server error",
    );
  }
}).listen(PORT, host, () => {
  console.log(`[visual-server] serving ${root} at ${origin}`);
});

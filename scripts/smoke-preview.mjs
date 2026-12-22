import { chromium } from "@playwright/test";
import { preview } from "vite";

const host = "127.0.0.1";
const port = Number(process.env.PREVIEW_PORT ?? 4173);
const server = await preview({
  logLevel: "error",
  preview: { host, port, strictPort: true },
});
const baseUrl = `http://${host}:${port}`;
let browser;

try {
  const index = await fetch(`${baseUrl}/`);
  if (!index.ok) throw new Error(`GET / вернул ${index.status}`);
  const html = await index.text();
  if (!html.includes('id="root"')) {
    throw new Error('GET /: в HTML нет корневого элемента id="root"');
  }

  const route = await fetch(`${baseUrl}/sign-in`);
  if (!route.ok) throw new Error(`GET /sign-in вернул ${route.status}`);
  if (!(await route.text()).includes('id="root"')) {
    throw new Error("SPA fallback для /sign-in не вернул index.html");
  }

  const tracks = await fetch(`${baseUrl}/tracks.json`);
  if (!tracks.ok) throw new Error(`GET /tracks.json вернул ${tracks.status}`);
  const payload = await tracks.json();
  const content = payload?.result?.data?.content;
  if (!Array.isArray(content) || content.length === 0) {
    throw new Error("GET /tracks.json вернул пустой каталог");
  }

  browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });

  for (const path of ["/", "/sign-in"]) {
    await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
    const rootHtml = await page.locator("#root").innerHTML();
    if (!rootHtml.trim()) {
      throw new Error(`Браузерная проверка ${path}: #root пустой`);
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Браузерная проверка dist обнаружила ошибки:\n${errors.join("\n")}`,
    );
  }

  console.log(`Preview smoke passed (HTTP + Chromium): ${baseUrl}`);
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => {
    server.httpServer.close((error) => (error ? reject(error) : resolve()));
  });
}

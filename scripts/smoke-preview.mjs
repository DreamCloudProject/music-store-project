import { preview } from "vite";

const host = "127.0.0.1";
const port = Number(process.env.PREVIEW_PORT ?? 4173);
const server = await preview({
  logLevel: "error",
  preview: { host, port, strictPort: true },
});
const baseUrl = `http://${host}:${port}`;

try {
  const index = await fetch(`${baseUrl}/`);
  if (!index.ok) throw new Error(`GET / вернул ${index.status}`);
  const html = await index.text();
  if (!html.includes('id="root"')) {
    throw new Error('GET /: в HTML нет корневого элемента id="root"');
  }

  const route = await fetch(`${baseUrl}/tracks`);
  if (!route.ok) throw new Error(`GET /tracks вернул ${route.status}`);
  if (!(await route.text()).includes('id="root"')) {
    throw new Error("SPA fallback для /tracks не вернул index.html");
  }

  const tracks = await fetch(`${baseUrl}/tracks.json`);
  if (!tracks.ok) throw new Error(`GET /tracks.json вернул ${tracks.status}`);
  const payload = await tracks.json();
  const content = payload?.result?.data?.content;
  if (!Array.isArray(content) || content.length === 0) {
    throw new Error("GET /tracks.json вернул пустой каталог");
  }

  console.log(`Preview smoke passed: ${baseUrl}`);
} finally {
  await new Promise((resolve, reject) => {
    server.httpServer.close((error) => (error ? reject(error) : resolve()));
  });
}

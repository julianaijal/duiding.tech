import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const distRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

/**
 * Serve the built site over HTTP so absolute asset URLs (/ _astro/...) resolve.
 * file:// URLs break the stylesheet and make accessibility checks meaningless.
 */
export async function startDistServer() {
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url || "/", "http://localhost");
    const relative = decodeURIComponent(url.pathname);
    const basePath = path.join(
      distRoot,
      relative === "/" ? "index.html" : relative.replace(/^\/+/, "")
    );

    if (!basePath.startsWith(distRoot)) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }

    const read = (filePath) =>
      new Promise((resolve, reject) =>
        fs.readFile(filePath, (error, data) => (error ? reject(error) : resolve(data)))
      );

    let data;
    let filePath = basePath;
    try {
      data = await read(basePath);
    } catch (error) {
      // "/actueel/" should serve "actueel/index.html".
      if (url.pathname.endsWith("/")) {
        try {
          filePath = path.join(basePath, "index.html");
          data = await read(filePath);
        } catch {
          response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
          response.end("Not found");
          return;
        }
      } else {
        response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        response.end("Not found");
        return;
      }
    }

    response.writeHead(200, {
      "content-type": contentTypes[path.extname(filePath)] || "application/octet-stream",
      "cache-control": "no-store"
    });
    response.end(data);
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  return {
    base,
    toUrl(fileUrl) {
      if (fileUrl.startsWith("http://") || fileUrl.startsWith("https://")) return fileUrl;
      const relative = path.relative(distRoot, fileURLToPath(fileUrl));
      return `${base}/${relative.split(path.sep).join("/")}`;
    },
    close: () => new Promise((resolve) => server.close(resolve))
  };
}
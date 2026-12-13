import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { api } from "../lib/api.ts";
export const address = "127.0.0.1:4317";
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
};
export function handler(db, auth) {
  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; style-src 'self' 'unsafe-inline'; form-action 'self'; object-src 'none'",
    );
    try {
      if (
        req.headers.host !== address ||
        !req.url.startsWith("/") ||
        req.url.includes("\\") ||
        req.url.startsWith("//")
      ) {
        res.writeHead(403);
        res.end();
        return;
      }
      const url = new URL(req.url, "http://" + address);
      if (url.pathname.startsWith("/api/")) {
        let body = "";
        req.setEncoding("utf8");
        for await (const part of req) {
          body += part;
          if (body.length > 100000) {
            res.writeHead(413);
            res.end();
            return;
          }
        }
        const response = await api(
          db,
          new Request(url, { method: req.method, headers: req.headers, body: body || undefined }),
          auth,
        );
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
        return;
      }
      const path = url.pathname === "/" ? "/index.html" : url.pathname;
      if (!/^\/(assets\/)?[a-zA-Z0-9_.-]+$/.test(path) || !types[extname(path)]) throw Error();
      const data = await readFile("standalone-build" + path);
      res.setHeader("Content-Type", types[extname(path)]);
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end("Unavailable");
    }
  };
}

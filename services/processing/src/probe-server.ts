import { createServer } from "node:http";
import { createProbeService, type ProbeServiceConfig } from "./probe-service";

/** Real Node HTTP transport; bind privately behind the chosen CPU host's HTTPS ingress. */
export function createProbeServer(config: ProbeServiceConfig) {
  const handle = createProbeService(config);
  const server = createServer(async (incoming, outgoing) => {
    const controller = new AbortController();
    incoming.on("aborted", () => controller.abort());
    outgoing.on("close", () => {
      if (!outgoing.writableEnded) controller.abort();
    });
    try {
      let size = 0;
      const chunks: Buffer[] = [];
      for await (const chunk of incoming) {
        if (!Buffer.isBuffer(chunk)) throw Error("Invalid transport chunk");
        size += chunk.length;
        if (size > 16384) {
          outgoing.writeHead(413, { "Cache-Control": "no-store" });
          outgoing.end();
          return;
        }
        chunks.push(chunk);
      }
      const headers = new Headers();
      for (const key of ["content-type", "x-clipverti-probe-signature"]) {
        const value = incoming.headers[key];
        if (typeof value === "string") headers.set(key, value);
      }
      const method = incoming.method ?? "GET";
      const request = new Request(
        new URL(incoming.url ?? "/", "http://127.0.0.1"),
        {
          method,
          headers,
          signal: controller.signal,
          ...(method === "POST"
            ? { body: Buffer.concat(chunks).toString("utf8") }
            : {}),
        },
      );
      const response = await handle(request);
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      if (!outgoing.headersSent)
        outgoing.writeHead(503, { "Cache-Control": "no-store" });
      outgoing.end();
    }
  });
  server.requestTimeout = 410_000;
  server.headersTimeout = 10_000;
  server.maxHeadersCount = 32;
  return server;
}

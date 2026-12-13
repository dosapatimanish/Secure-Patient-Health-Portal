import type { IncomingMessage } from "node:http";
import type { Plugin } from "vite";
import { getResponse } from "msw";
import { handlers } from "./src/shared/mock";

async function toRequest(incoming: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(chunk);
  const url = `http://${incoming.headers.host}/api${incoming.url}`;
  return new Request(url, {
    method: incoming.method,
    headers: incoming.headers as Record<string, string>,
    body: chunks.length ? Buffer.concat(chunks) : undefined,
  });
}

// Serves the mock API beside the production build (`npm run preview`), which
// has no mock in the browser. Same handlers, so the same behaviour.
export function mockApi(): Plugin {
  return {
    name: "mock-api",
    configurePreviewServer(server) {
      const list = handlers();
      server.middlewares.use("/api", async (incoming, outgoing) => {
        const response = await getResponse(list, await toRequest(incoming));
        outgoing.statusCode = response?.status ?? 404;
        outgoing.setHeader("Cache-Control", "no-store");
        response?.headers.forEach((value, name) =>
          outgoing.setHeader(name, value),
        );
        outgoing.end(response && new Uint8Array(await response.arrayBuffer()));
      });
    },
  };
}

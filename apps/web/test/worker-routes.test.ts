import { describe, expect, it } from "vitest";
import worker from "../src/worker";
import wranglerRaw from "../wrangler.jsonc?raw";

// Guard (incident 30 Nov 2026): the /p/* proposal route was live from a branch build but never
// reached main, so the next main deploy silently removed it. These checks fail CI if any
// Worker-run path loses its routing in wrangler.jsonc or its branch in worker.ts.
const config = JSON.parse(
  wranglerRaw.replace(/^\s*\/\/.*$/gm, "").replace(/,(\s*[}\]])/g, "$1"),
) as {
  assets: { run_worker_first: string[] };
  ratelimits?: { name: string }[];
};

describe("Worker routes", () => {
  it("runs the Worker first for /api/*, /mcp and /p/*", () => {
    expect(config.assets.run_worker_first).toEqual(
      expect.arrayContaining(["/api/*", "/mcp", "/p/*"]),
    );
  });

  it("keeps the proposal rate limiter binding", () => {
    expect(config.ratelimits?.map((r) => r.name)).toContain("PROPOSAL_LIMITER");
  });

  it("hands /p/* to the proposal handler, not straight to static assets", async () => {
    let assetHit = "";
    const env = {
      ASSETS: {
        fetch: async (r: Request) => {
          assetHit = new URL(r.url).pathname;
          return new Response("static 404", {
            status: 404,
            headers: { "Cache-Control": "public, max-age=0, must-revalidate" },
          });
        },
      },
    };
    const res = await worker.fetch(
      new Request("https://apricotstays.in/p/not-the-token"),
      env as never,
      { waitUntil: () => {} },
    );
    // With no secrets the handler serves the 404 page itself (fetches "/404"); a Worker without
    // the /p/ branch would pass the original path through to ASSETS instead.
    expect(res.status).toBe(404);
    expect(assetHit).toBe("/404");
  });
});

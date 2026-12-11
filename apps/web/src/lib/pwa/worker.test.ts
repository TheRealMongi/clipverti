import { describe, expect, it, vi } from "vitest";
import {
  CACHE_PREFIX,
  createPwaWorker,
  OFFLINE_URL,
  offlineNavigation,
  publicAsset,
  SHELL_ASSETS,
} from "./worker";

const origin = "https://app.example.test";
const request = (path: string, method = "GET", navigate = false) => {
  const value = new Request(new URL(path, origin), { method });
  if (navigate) Object.defineProperty(value, "mode", { value: "navigate" });
  return value;
};
function fixture() {
  const buckets = new Map<string, Map<string, Response>>();
  const key = (value: RequestInfo | URL) =>
    value instanceof Request ? value.url : String(value);
  const store = {
    async open(name: string) {
      let entries = buckets.get(name);
      if (!entries) {
        entries = new Map();
        buckets.set(name, entries);
      }
      const data = entries;
      return {
        async match(value: RequestInfo | URL) {
          return data.get(key(value))?.clone();
        },
        async put(value: RequestInfo | URL, response: Response) {
          data.set(key(value), response.clone());
        },
        async keys() {
          return [...data.keys()].map((url) => new Request(url));
        },
        async delete(value: RequestInfo | URL) {
          return data.delete(key(value));
        },
      };
    },
    async keys() {
      return [...buckets.keys()];
    },
    async delete(name: string) {
      return buckets.delete(name);
    },
  };
  const network = vi.fn(
    async (req: Request) =>
      new Response(
        new URL(req.url).pathname === OFFLINE_URL
          ? "public offline shell"
          : "public asset",
        {
          headers: {
            "content-type":
              new URL(req.url).pathname === OFFLINE_URL
                ? "text/html"
                : req.url.endsWith(".svg")
                  ? "image/svg+xml"
                  : req.url.endsWith(".png")
                    ? "image/png"
                    : "application/javascript",
            "cache-control": "public, max-age=3600",
          },
        },
      ),
  );
  return {
    store,
    network,
    buckets,
    app: createPwaWorker({ origin, revision: "test", store, network }),
  };
}
describe("public offline cache boundaries", () => {
  it("rejects redirects during shell installation instead of caching a redirected page", async () => {
    const f = fixture();
    f.network.mockResolvedValue(Response.redirect(`${origin}/login`, 307));
    await expect(f.app.install()).rejects.toThrow(
      "Public offline shell unavailable",
    );
    expect(f.buckets.get(f.app.cacheName)?.has(`${origin}${OFFLINE_URL}`)).toBe(
      false,
    );
  });
  it.each([
    "/api/account",
    "/api/auth/google/callback?code=secret",
    "/account",
    "/login",
    "/media/source.mp4",
    "/clips/result.mp4?sig=secret",
    "/_next/data/private.json",
    "/_next/static/file.js?token=secret",
    "https://other.example.test/_next/static/file.js",
  ])("excludes %s from public asset caching", (path) => {
    expect(publicAsset(request(path), origin)).toBe(false);
  });
  it("also excludes writes and RSC/query navigations", () => {
    expect(publicAsset(request("/icons/icon-192.png", "POST"), origin)).toBe(
      false,
    );
    expect(
      offlineNavigation(request("/account?_rsc=private", "GET", true), origin),
    ).toBe(false);
    expect(
      offlineNavigation(request("/api/account", "GET", true), origin),
    ).toBe(false);
    expect(offlineNavigation(request("/account"), origin)).toBe(false);
  });
  it("precaches only the public shell, omits credentials, and keeps documents off the cache", async () => {
    const f = fixture();
    await f.app.install();
    expect(f.network).toHaveBeenCalledTimes(SHELL_ASSETS.length);
    for (const [req] of f.network.mock.calls) {
      expect(req.credentials).toBe("omit");
      expect(req.redirect).toBe("error");
    }
    f.network.mockClear();
    await f.app.respond(request("/account", "GET", true));
    const keys = [...(f.buckets.get(f.app.cacheName)?.keys() ?? [])];
    expect(keys).not.toContain(origin + "/account");
    expect(keys).toContain(origin + OFFLINE_URL);
  });
  it("uses the generic offline shell only for known document navigation and preserves private/API/media failures", async () => {
    const f = fixture();
    await f.app.install();
    f.network.mockRejectedValue(new Error("offline"));
    const response = await f.app.respond(request("/account", "GET", true));
    expect(await response?.text()).toBe("public offline shell");
    for (const path of [
      "/api/account",
      "/media/source.mp4",
      "/account?token=secret",
    ]) {
      expect(f.app.respond(request(path, "GET", true))).toBeNull();
    }
  });
  it.each(["private, max-age=0", "no-store", "public, no-store"])(
    "never stores a static response with %s",
    async (control) => {
      const f = fixture();
      f.network.mockResolvedValue(
        new Response("not stored", {
          headers: {
            "content-type": "application/javascript",
            "cache-control": control,
          },
        }),
      );
      await f.app.respond(request("/_next/static/chunk.js"));
      expect(f.buckets.get(f.app.cacheName)?.size).toBe(0);
    },
  );
  it("rejects unexpected MIME, Vary cookie and oversized responses while retaining the network result", async () => {
    const f = fixture();
    for (const response of [
      new Response("private html", {
        headers: { "content-type": "text/html" },
      }),
      new Response("variant", {
        headers: { "content-type": "application/javascript", vary: "Cookie" },
      }),
      new Response("x".repeat(2 * 1024 * 1024 + 1), {
        headers: { "content-type": "application/javascript" },
      }),
    ]) {
      f.network.mockResolvedValue(response);
      expect(await f.app.respond(request("/_next/static/chunk.js"))).toBe(
        response,
      );
      expect(f.buckets.get(f.app.cacheName)?.size).toBe(0);
    }
  });
  it("bounds entries while pinning the public offline shell", async () => {
    const f = fixture();
    await f.app.install();
    for (let i = 0; i < 70; i++)
      await f.app.respond(request(`/_next/static/chunk-${i}.js`));
    expect(f.buckets.get(f.app.cacheName)?.size).toBeLessThanOrEqual(64);
    expect(f.buckets.get(f.app.cacheName)?.has(origin + OFFLINE_URL)).toBe(
      true,
    );
  });
  it("deletes only obsolete Clipverti caches on activation", async () => {
    const f = fixture();
    f.buckets.set(`${CACHE_PREFIX}old`, new Map());
    f.buckets.set("another-app", new Map());
    await f.app.install();
    await f.app.activate();
    expect([...f.buckets.keys()].sort()).toEqual(
      ["another-app", f.app.cacheName].sort(),
    );
  });
  it("keeps the online asset usable if storage is denied", async () => {
    const f = fixture();
    f.store.open = async () => {
      throw new Error("quota");
    };
    expect(
      await (await f.app.respond(request("/_next/static/chunk.js")))?.text(),
    ).toBe("public asset");
  });
});

// Only controlled public assets enter this cache. Authenticated documents never do.
export const CACHE_PREFIX = "clipverti-static-v";
export const OFFLINE_URL = "/offline";
export const SHELL_ASSETS = [
  OFFLINE_URL,
  "/brand/clipverti-mark.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/icons/favicon-16.png",
  "/icons/favicon-32.png",
] as const;
const DOCUMENTS = new Set(["/", "/login", "/account"]);
const MAX_ENTRIES = 64;
const MAX_BYTES = 2 * 1024 * 1024;
export function publicAsset(request: Request, origin: string): boolean {
  const url = new URL(request.url);
  return (
    request.method === "GET" &&
    url.origin === origin &&
    !url.search &&
    (SHELL_ASSETS.some((path) => path === url.pathname) ||
      /^\/_next\/static\/[\w./-]+\.(?:js|css|woff2?)$/.test(url.pathname))
  );
}
export function offlineNavigation(request: Request, origin: string): boolean {
  const url = new URL(request.url);
  return (
    request.method === "GET" &&
    request.mode === "navigate" &&
    url.origin === origin &&
    !url.search &&
    DOCUMENTS.has(url.pathname)
  );
}
function cacheable(response: Response, path: string): boolean {
  if (
    response.status !== 200 ||
    response.redirected ||
    response.type === "opaque" ||
    response.type === "error" ||
    /(?:^|[,\s])(?:private|no-store)(?:[,\s=]|$)/i.test(
      response.headers.get("cache-control") ?? "",
    ) ||
    /(?:\*|cookie|authorization)/i.test(response.headers.get("vary") ?? "")
  )
    return false;
  const mime = (response.headers.get("content-type") ?? "")
    .split(";")[0]
    ?.trim();
  if (path === OFFLINE_URL) return mime === "text/html";
  if (path.endsWith(".svg")) return mime === "image/svg+xml";
  if (path.endsWith(".png")) return mime === "image/png";
  if (path.endsWith(".css")) return mime === "text/css";
  if (path.endsWith(".js"))
    return mime === "application/javascript" || mime === "text/javascript";
  return (
    mime === "font/woff2" ||
    mime === "font/woff" ||
    mime === "application/font-woff"
  );
}
type PublicCache = Pick<Cache, "match" | "put" | "keys" | "delete">;
type Store = {
  open: (name: string) => Promise<PublicCache>;
  keys: () => Promise<string[]>;
  delete: (name: string) => Promise<boolean>;
};
export function createPwaWorker({
  origin,
  revision,
  store,
  network,
}: {
  origin: string;
  revision: string;
  store: Store;
  network: (request: Request) => Promise<Response>;
}) {
  const cacheName = `${CACHE_PREFIX}${revision}`;
  async function save(cache: PublicCache, url: string, response: Response) {
    if (!cacheable(response, new URL(url).pathname)) return false;
    if (Number(response.headers.get("content-length") ?? 0) > MAX_BYTES)
      return false;
    const bytes = await response.clone().arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) return false;
    await cache.put(url, response.clone());
    const keys = await cache.keys();
    const expendable = keys.filter(
      (key) => !SHELL_ASSETS.some((path) => path === new URL(key.url).pathname),
    );
    for (const key of expendable.slice(
      0,
      Math.max(0, keys.length - MAX_ENTRIES),
    ))
      await cache.delete(key);
    return true;
  }
  async function asset(request: Request) {
    // No cookies, Authorization, arbitrary headers or redirects on public asset fetches.
    let cache: PublicCache | undefined;
    try {
      cache = await store.open(cacheName);
      const found = await cache.match(request.url);
      if (found) return found;
    } catch {
      /* A denied cache must not disable the online app. */
    }
    const response = await network(
      new Request(request.url, {
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
      }),
    );
    if (cache)
      try {
        await save(cache, request.url, response);
      } catch {
        /* Serve the network response when storage is full/unavailable. */
      }
    return response;
  }
  return {
    cacheName,
    async install() {
      const cache = await store.open(cacheName);
      for (const path of SHELL_ASSETS) {
        const url = new URL(path, origin).href;
        const response = await network(
          new Request(url, {
            credentials: "omit",
            redirect: "error",
            cache: "no-store",
          }),
        );
        if (!(await save(cache, url, response)))
          throw new Error("Public offline shell unavailable");
      }
    },
    async activate() {
      for (const key of await store.keys())
        if (key.startsWith(CACHE_PREFIX) && key !== cacheName)
          await store.delete(key);
    },
    respond(request: Request): Promise<Response> | null {
      if (publicAsset(request, origin)) return asset(request);
      if (!offlineNavigation(request, origin)) return null;
      return network(request).catch(async (error) => {
        try {
          const cache = await store.open(cacheName);
          const fallback = await cache.match(new URL(OFFLINE_URL, origin).href);
          if (fallback) return fallback;
        } catch {
          /* Preserve the original offline failure if no safe shell is available. */
        }
        throw error;
      });
    },
  };
}

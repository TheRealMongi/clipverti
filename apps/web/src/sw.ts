import { createPwaWorker } from "./lib/pwa/worker";

declare const __CLIPVERTI_PWA_REVISION__: string;
interface LifecycleEvent {
  waitUntil(promise: Promise<unknown>): void;
}
interface FetchEvent extends LifecycleEvent {
  request: Request;
  respondWith(response: Promise<Response>): void;
}
interface WorkerScope {
  location: { origin: string };
  caches: CacheStorage;
  addEventListener(
    type: "install" | "activate",
    listener: (event: LifecycleEvent) => void,
  ): void;
  addEventListener(type: "fetch", listener: (event: FetchEvent) => void): void;
}
const worker = globalThis as unknown as WorkerScope;
const app = createPwaWorker({
  origin: worker.location.origin,
  revision: __CLIPVERTI_PWA_REVISION__,
  store: worker.caches,
  network: (request) => fetch(request),
});
worker.addEventListener("install", (event) => event.waitUntil(app.install()));
worker.addEventListener("activate", (event) => event.waitUntil(app.activate()));
worker.addEventListener("fetch", (event) => {
  const response = app.respond(event.request);
  if (response) event.respondWith(response);
});
// Deliberately no skipWaiting/clients.claim: an update must not interrupt open work.

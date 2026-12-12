import { describe, it, expect, vi } from "vitest";
import { holdUploadScreen } from "./wake-lock";
class Page extends EventTarget {
  visibilityState = "visible";
  change(value: string) {
    this.visibilityState = value;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}
const pageView = (page: Page) =>
  page as unknown as Pick<
    Document,
    "visibilityState" | "addEventListener" | "removeEventListener"
  >;
function sentinel() {
  const event = new EventTarget();
  const release = vi.fn(async () => {
    event.dispatchEvent(new Event("release"));
  });
  return {
    value: Object.assign(event, { release }) as unknown as WakeLockSentinel,
    release,
  };
}
describe("upload screen wake lifecycle", () => {
  it("releases on hide, reacquires on visible, and cleans up on stop", async () => {
    const page = new Page(),
      first = sentinel(),
      second = sentinel();
    const request = vi
      .fn()
      .mockResolvedValueOnce(first.value)
      .mockResolvedValueOnce(second.value);
    const stop = holdUploadScreen(request, pageView(page));
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(1);
    page.change("hidden");
    await Promise.resolve();
    expect(first.release).toHaveBeenCalledOnce();
    page.change("visible");
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(2);
    stop();
    expect(second.release).toHaveBeenCalledOnce();
    page.change("visible");
    expect(request).toHaveBeenCalledTimes(2);
  });
  it("releases a late acquisition after unmount", async () => {
    const page = new Page(),
      lock = sentinel();
    let resolve!: (value: WakeLockSentinel) => void;
    const stop = holdUploadScreen(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
      pageView(page),
    );
    stop();
    resolve(lock.value);
    await Promise.resolve();
    expect(lock.release).toHaveBeenCalledOnce();
  });
  it("tolerates rejection or missing support without interfering with transfer", async () => {
    const page = new Page();
    const request = vi.fn().mockRejectedValue(Error("low battery"));
    const stop = holdUploadScreen(request, pageView(page));
    await Promise.resolve();
    stop();
    const unsupported = holdUploadScreen(undefined, pageView(page));
    unsupported();
    expect(request).toHaveBeenCalledOnce();
  });
  it("does not request a lock while hidden or duplicate a pending acquisition", async () => {
    const page = new Page();
    page.change("hidden");
    const lock = sentinel();
    let resolve!: (value: WakeLockSentinel) => void;
    const request = vi.fn(
      () =>
        new Promise<WakeLockSentinel>((r) => {
          resolve = r;
        }),
    );
    const stop = holdUploadScreen(request, pageView(page));
    expect(request).not.toHaveBeenCalled();
    page.change("visible");
    page.change("visible");
    expect(request).toHaveBeenCalledOnce();
    page.change("hidden");
    resolve(lock.value);
    await Promise.resolve();
    expect(lock.release).toHaveBeenCalledOnce();
    stop();
  });
});

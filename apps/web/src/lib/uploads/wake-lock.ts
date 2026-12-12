/** Activity-scoped, best-effort screen lock; denial never interrupts the upload. */
export function holdUploadScreen(
  request: (() => Promise<WakeLockSentinel>) | undefined,
  page: Pick<
    Document,
    "visibilityState" | "addEventListener" | "removeEventListener"
  > = document,
) {
  let stopped = false,
    pending = false,
    lock: WakeLockSentinel | undefined;
  const release = () => {
    const old = lock;
    lock = undefined;
    if (old) void old.release().catch(() => {});
  };
  const acquire = async () => {
    if (
      stopped ||
      pending ||
      lock ||
      !request ||
      page.visibilityState !== "visible"
    )
      return;
    pending = true;
    try {
      const acquired = await request();
      if (stopped || page.visibilityState !== "visible") {
        await acquired.release();
        return;
      }
      lock = acquired;
      acquired.addEventListener(
        "release",
        () => {
          if (lock === acquired) lock = undefined;
        },
        { once: true },
      );
    } catch {
      /* System power settings may deny screen locks; the reminder stays visible. */
    } finally {
      pending = false;
    }
  };
  const visibility = () => {
    if (page.visibilityState === "visible") void acquire();
    else release();
  };
  page.addEventListener("visibilitychange", visibility);
  void acquire();
  return () => {
    stopped = true;
    page.removeEventListener("visibilitychange", visibility);
    release();
  };
}

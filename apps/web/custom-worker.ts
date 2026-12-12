// OpenNext generates this untyped JS entry at build time; the adapter documents this wrapper pattern.
// @ts-expect-error The generated entry has no declarations. Its runtime contract is narrowed below.
import generated from "./.open-next/worker.js";
import {
  type AccountEnvironment,
  accountDeletionService,
} from "./src/lib/account/deletion";
import { deletionEnabled } from "./src/lib/account/handler";
import {
  sweepProjectUploads,
  type ProjectWorkEnvironment,
} from "./src/lib/projects/work";

interface WorkerContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}
type WorkerEnvironment = AccountEnvironment & Record<string, unknown>;
const nextWorker = generated as {
  fetch(
    request: Request,
    env: WorkerEnvironment,
    context: WorkerContext,
  ): Promise<Response>;
};
export default {
  fetch(request: Request, env: WorkerEnvironment, context: WorkerContext) {
    return nextWorker.fetch(request, env, context);
  },
  async scheduled(_event: unknown, env: WorkerEnvironment) {
    if (deletionEnabled(env)) await accountDeletionService(env).sweep();
    await sweepProjectUploads(env as unknown as ProjectWorkEnvironment);
  },
};

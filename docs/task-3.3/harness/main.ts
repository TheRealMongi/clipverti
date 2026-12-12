import { ResumableUploader } from "../../../apps/web/src/lib/uploads/resumable";
import { IndexedDBCheckpointStore } from "../../../apps/web/src/lib/uploads/checkpoint-store";

const events: unknown[] = [];
const uploader = new ResumableUploader({
  appOrigin: location.origin,
  uploadOrigin: `https://${"1".repeat(32)}.r2.cloudflarestorage.com`,
  bucket: "synthetic-private-media",
  onProgress: (event) => events.push(event),
});
let outcome: unknown;
const file = (changed = false) => {
  const bytes = new Uint8Array(16 * 1024 * 1024 + 32).fill(65);
  if (changed) bytes[0] = 66;
  return new File([bytes], "Synthetic.mp4", { type: "video/mp4", lastModified: 1 });
};
Object.assign(window, {
  fixture: {
    events,
    pending: () => uploader.pending(),
    pause: () => uploader.pause(),
    start: () => {
      outcome = null;
      void uploader.start(file()).then(
        (result) => { outcome = result; },
        (error) => { outcome = { kind: error.kind, message: error.message }; },
      );
    },
    resume: (id: string, changed = false) => {
      outcome = null;
      void uploader.resume(id, file(changed)).then(
        (result) => { outcome = result; },
        (error) => { outcome = { kind: error.kind, message: error.message }; },
      );
    },
    outcome: () => outcome,
    rows: () => new IndexedDBCheckpointStore().list("owner-a"),
  },
});

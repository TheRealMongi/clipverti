import {
  checkpointSchema,
  type CheckpointStore,
  ownerSchema,
  type UploadCheckpoint,
  UploadFailure,
} from "./resumable-state";

/** Stores metadata/digests/ETags only: no video blobs, signed URLs, cookies or API keys. */
export class IndexedDBCheckpointStore implements CheckpointStore {
  private opening: Promise<IDBDatabase> | undefined;
  private open() {
    if (!this.opening)
      this.opening = new Promise<IDBDatabase>((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
          reject(new UploadFailure("storage"));
          return;
        }
        const request = indexedDB.open("clipverti-upload-checkpoints-v1", 1);
        request.onupgradeneeded = () => {
          const store = request.result.createObjectStore("uploads", {
            keyPath: "key",
          });
          store.createIndex("owner", "ownerId");
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => {
            db.close();
            this.opening = undefined;
          };
          resolve(db);
        };
        request.onerror = () => reject(new UploadFailure("storage"));
        request.onblocked = () => reject(new UploadFailure("storage"));
      }).catch((error) => {
        this.opening = undefined;
        throw error;
      });
    return this.opening;
  }
  private async transaction<T>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    try {
      const db = await this.open();
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction("uploads", mode);
        const req = operation(tx.objectStore("uploads"));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(new UploadFailure("storage"));
        tx.onabort = () => reject(new UploadFailure("storage"));
      });
    } catch {
      throw new UploadFailure("storage");
    }
  }
  async get(ownerId: string, requestId: string) {
    ownerSchema.parse(ownerId);
    const value: unknown = await this.transaction("readonly", (s) =>
      s.get(`${ownerId}:${requestId}`),
    );
    if (value === undefined) return null;
    const parsed = checkpointSchema.safeParse(value);
    if (
      !parsed.success ||
      parsed.data.ownerId !== ownerId ||
      parsed.data.requestId !== requestId
    )
      throw new UploadFailure("storage");
    return parsed.data;
  }
  async put(checkpoint: UploadCheckpoint) {
    const value = checkpointSchema.parse(checkpoint);
    await this.transaction("readwrite", (s) => s.put(value));
  }
  async list(ownerId: string) {
    ownerSchema.parse(ownerId);
    const values: unknown[] = await this.transaction("readonly", (s) =>
      s.index("owner").getAll(IDBKeyRange.only(ownerId), 100),
    );
    return values.map((value) => {
      const parsed = checkpointSchema.safeParse(value);
      if (!parsed.success || parsed.data.ownerId !== ownerId)
        throw new UploadFailure("storage");
      return parsed.data;
    });
  }
  async remove(ownerId: string, requestId: string) {
    ownerSchema.parse(ownerId);
    await this.transaction("readwrite", (s) =>
      s.delete(`${ownerId}:${requestId}`),
    );
  }
}

import { t } from "../i18n";
import {
  ResumableUploader,
  type ResumableOptions,
  type UploadProgress,
} from "./resumable";
import { type UploadCheckpoint, UploadFailure } from "./resumable-state";
import { selectedVideo } from "./selection";
import { z } from "zod";
import { readProjectJson } from "../projects/client";

export interface UploadView {
  loading: boolean;
  active: boolean;
  saving: boolean;
  projectId: string | null;
  removing: boolean;
  error: string;
  records: UploadCheckpoint[];
  progress: UploadProgress | null;
  fileName: string;
}
/** One screen owns one active transfer. Files never leave memory except direct part PUTs. */
export class UploadController {
  private view: UploadView = {
    loading: true,
    active: false,
    saving: false,
    projectId: null,
    removing: false,
    error: "",
    records: [],
    progress: null,
    fileName: "",
  };
  private listeners = new Set<() => void>();
  private readonly uploader: ResumableUploader;
  private stopped = false;
  private operation = 0;
  private file: File | undefined;
  private fileRequest: string | undefined;
  private readonly abort = new AbortController();
  constructor(
    private readonly options: ResumableOptions & { completeProjects?: boolean },
  ) {
    this.uploader = new ResumableUploader({
      ...options,
      onProgress: (event) => {
        this.fileRequest = event.requestId;
        this.update({ progress: event });
      },
    });
  }
  snapshot = () => this.view;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private update(patch: Partial<UploadView>) {
    if (this.stopped) return;
    this.view = { ...this.view, ...patch };
    for (const listener of this.listeners) listener();
  }
  async load() {
    const operation = ++this.operation;
    try {
      const records = await this.uploader.pending();
      if (operation === this.operation)
        this.update({ loading: false, records, error: "" });
    } catch (error) {
      if (operation === this.operation)
        this.update({
          loading: false,
          error:
            error instanceof UploadFailure
              ? error.message
              : t("uploadUnavailable"),
        });
    }
  }
  async choose(files: File[], requestId?: string) {
    if (
      this.stopped ||
      this.view.active ||
      this.view.saving ||
      this.view.removing ||
      this.view.loading
    )
      return;
    const chosen = selectedVideo(files);
    if (chosen.error) {
      this.update({ error: chosen.error });
      return;
    }
    if (!chosen.file) return;
    if (!requestId && this.view.records.length) {
      this.update({ error: t("uploadRemoveFirst") });
      return;
    }
    this.operation++;
    this.file = chosen.file;
    this.fileRequest = requestId;
    this.update({
      active: true,
      error: "",
      fileName: chosen.file.name,
      progress: null,
    });
    try {
      const result = requestId
        ? await this.uploader.resume(requestId, chosen.file)
        : await this.uploader.start(chosen.file);
      if (this.options.completeProjects)
        await this.saveParts(result.requestId, result.parts);
    } catch (error) {
      this.update({
        error:
          error instanceof UploadFailure && error.kind === "aborted"
            ? ""
            : error instanceof UploadFailure
              ? error.message
              : t(this.view.saving ? "projectSaveFailed" : "uploadUnavailable"),
      });
    } finally {
      if (!this.stopped) {
        try {
          this.update({ records: await this.uploader.pending() });
        } catch {
          this.update({ error: t("uploadProgressStorage") });
        }
        this.update({ active: false, saving: false });
      }
    }
  }
  pause() {
    this.uploader.pause();
  }
  private async saveParts(
    requestId: string,
    parts: { partNumber: number; etag: string }[],
  ) {
    this.update({ active: false, saving: true, error: "" });
    const response = await fetch("/api/uploads/complete", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, parts }),
      signal: AbortSignal.any([this.abort.signal, AbortSignal.timeout(30000)]),
    });
    if (!response.ok)
      throw new UploadFailure(
        response.status === 401 || response.status === 403 ? "auth" : "http",
        response.status,
      );
    const saved = z
      .object({ projectId: z.uuid() })
      .strict()
      .parse(await readProjectJson(response));
    await this.uploader.forget(requestId);
    this.file = undefined;
    this.fileRequest = undefined;
    this.update({
      projectId: saved.projectId,
      records: this.view.records.filter((r) => r.requestId !== requestId),
    });
  }
  async save(requestId: string) {
    if (
      !this.options.completeProjects ||
      this.stopped ||
      this.view.active ||
      this.view.saving ||
      this.view.removing
    )
      return;
    const record = this.view.records.find(
      (r) => r.requestId === requestId && r.state === "parts_uploaded",
    );
    if (!record) return;
    try {
      await this.saveParts(
        requestId,
        record.completed.map(({ partNumber, etag }) => ({ partNumber, etag })),
      );
    } catch (error) {
      this.update({
        error:
          error instanceof UploadFailure
            ? error.message
            : t("projectSaveFailed"),
      });
    } finally {
      this.update({ saving: false });
    }
  }
  canResume(id: string) {
    return !!this.file && this.fileRequest === id;
  }
  async resume(id: string) {
    if (this.file && this.fileRequest === id)
      await this.choose([this.file], id);
  }
  async remove(id: string) {
    if (
      this.stopped ||
      this.view.active ||
      this.view.saving ||
      this.view.removing
    )
      return;
    this.operation++;
    this.update({ removing: true, error: "" });
    try {
      const response = await fetch("/api/uploads", {
        method: "DELETE",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: id }),
        signal: AbortSignal.any([
          this.abort.signal,
          AbortSignal.timeout(30000),
        ]),
      });
      if (response.status !== 204)
        throw new UploadFailure(
          response.status === 401 || response.status === 403 ? "auth" : "http",
          response.status,
        );
      await this.uploader.forget(id);
      if (this.fileRequest === id) {
        this.file = undefined;
        this.fileRequest = undefined;
      }
      this.update({
        records: this.view.records.filter((r) => r.requestId !== id),
        progress: null,
        fileName: "",
      });
    } catch (error) {
      this.update({
        error:
          error instanceof UploadFailure && error.kind === "auth"
            ? error.message
            : t("uploadCancelFailed"),
      });
    } finally {
      this.update({ removing: false });
    }
  }
  dispose() {
    this.stopped = true;
    this.operation++;
    this.uploader.pause();
    this.abort.abort();
    this.file = undefined;
    this.listeners.clear();
  }
}

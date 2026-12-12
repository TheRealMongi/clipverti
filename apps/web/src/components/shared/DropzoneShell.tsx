"use client";

import { CirclePlus, CloudUpload } from "lucide-react";
import { useRef, useState } from "react";
import { t } from "../../lib/i18n";
import { Button } from "../ui/button";

type DropzoneShellProps = {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  busy?: boolean;
  error?: string;
};
export function DropzoneShell({
  onFiles,
  disabled = false,
  busy = false,
  error,
}: DropzoneShellProps) {
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const unavailable = disabled || busy;
  return (
    <section
      className="video-dropzone"
      data-focus-region="center"
      aria-label={t("dropzoneLabel")}
      aria-busy={busy}
      data-dragging={dragging && !unavailable}
      data-disabled={unavailable}
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        depth.current++;
        if (!unavailable) setDragging(true);
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = unavailable ? "none" : "copy";
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        depth.current = 0;
        setDragging(false);
        if (!unavailable && event.dataTransfer.files.length) {
          onFiles(Array.from(event.dataTransfer.files));
        }
      }}
    >
      <span className="video-dropzone-icon" aria-hidden="true">
        <CloudUpload />
      </span>
      <h2>
        <span className="dropzone-desktop">{t("dropzoneDesktopTitle")}</span>
        <span className="dropzone-mobile">{t("dropzoneMobileTitle")}</span>
      </h2>
      <p>
        <span className="dropzone-desktop">{t("dropzoneDesktopHint")}</span>
        <span className="dropzone-mobile">{t("dropzoneMobileHint")}</span>
      </p>
      <input
        ref={input}
        type="file"
        accept="video/*"
        hidden
        disabled={unavailable}
        aria-label={t("dropzoneChoose")}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (!unavailable && files.length) onFiles(files);
        }}
      />
      <Button
        className="video-picker-button"
        disabled={unavailable}
        onClick={() => input.current?.click()}
        type="button"
      >
        <CirclePlus aria-hidden="true" />
        {busy ? t("dropzoneBusy") : t("dropzoneChoose")}
      </Button>
      <p className="video-dropzone-foot">{t("dropzoneNext")}</p>
      {error && (
        <p className="video-dropzone-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

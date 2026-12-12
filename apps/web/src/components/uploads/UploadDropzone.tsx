"use client";
import { useRef, useState } from "react";
import { CloudUpload } from "lucide-react";
import { t } from "../../lib/i18n";
import { UploadPicker } from "./UploadPicker";

export function UploadDropzone({
  onFiles,
  disabled = false,
  resuming = false,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  resuming?: boolean;
}) {
  const depth = useRef(0);
  const [dragging, setDragging] = useState(false);
  return (
    <section
      className="video-dropzone"
      data-focus-region="center"
      data-dragging={dragging && !disabled}
      data-disabled={disabled}
      aria-label={t("dropzoneLabel")}
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        depth.current++;
        if (!disabled) setDragging(true);
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = disabled ? "none" : "copy";
      }}
      onDragLeave={(event) => {
        event.preventDefault();
        depth.current = Math.max(0, depth.current - 1);
        if (!depth.current) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        depth.current = 0;
        setDragging(false);
        if (!disabled && event.dataTransfer.files.length)
          onFiles(Array.from(event.dataTransfer.files));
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
      <UploadPicker onFiles={onFiles} disabled={disabled} resuming={resuming} />
      <p className="video-dropzone-foot">{t("uploadLimits")}</p>
    </section>
  );
}

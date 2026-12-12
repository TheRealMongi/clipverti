"use client";
import { useRef } from "react";
import { CirclePlus } from "lucide-react";
import { t } from "../../lib/i18n";
import { VIDEO_ACCEPT } from "../../lib/uploads/selection";
import { Button } from "../ui/button";

export function UploadPicker({
  onFiles,
  disabled = false,
  resuming = false,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  resuming?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const label = resuming ? t("uploadReselect") : t("dropzoneChoose");
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={VIDEO_ACCEPT}
        hidden
        disabled={disabled}
        aria-label={label}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (!disabled && files.length) onFiles(files);
        }}
      />
      <Button
        type="button"
        className="video-picker-button"
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        <CirclePlus aria-hidden="true" />
        {label}
      </Button>
    </>
  );
}

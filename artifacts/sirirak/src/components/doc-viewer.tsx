import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

const IMAGE_EXTS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".heic"];

function isImageUrl(url: string) {
  const lower = url.toLowerCase().split("?")[0];
  return IMAGE_EXTS.some((ext) => lower.endsWith(ext));
}

interface DocViewerProps {
  url: string;
  label: string;
  onClose: () => void;
}

export function DocViewer({ url, label, onClose }: DocViewerProps) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  const isImage = isImageUrl(url);

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/85 flex flex-col items-center justify-start p-4 overflow-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl flex items-center justify-between mb-3 sticky top-0 z-10"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-white font-medium text-sm truncate max-w-[55%] flex items-center gap-1.5">
          <FileText className="w-4 h-4 shrink-0" />
          {label}
        </span>
        <div className="flex items-center gap-2">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-white/70 hover:text-white text-xs flex items-center gap-1 px-2 py-1 rounded hover:bg-white/10 transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            เปิดในแท็บใหม่
          </a>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-white hover:bg-white/20 hover:text-white gap-1.5 font-medium"
          >
            <X className="w-5 h-5" />
            ปิด
          </Button>
        </div>
      </div>

      <div
        className="w-full max-w-4xl flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {isImage ? (
          <img
            src={url}
            alt={label}
            className="max-w-full object-contain rounded-xl shadow-2xl"
          />
        ) : (
          <iframe
            src={url}
            title={label}
            className="w-full h-[80vh] rounded-xl bg-white shadow-2xl"
          />
        )}
      </div>

      <p className="text-white/40 text-xs mt-4 mb-2">
        กดปุ่ม <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white/60">ESC</kbd>{" "}
        หรือคลิกพื้นหลังเพื่อปิด
      </p>
    </div>,
    document.body,
  );
}

interface DocLinkInlineProps {
  label: string;
  path?: string | null;
  "data-testid"?: string;
}

export function DocLink({ label, path, ...rest }: DocLinkInlineProps) {
  const [open, setOpen] = useState(false);
  if (!path) return null;
  const url = `/api/storage${path}`;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid={rest["data-testid"]}
        className="inline-flex items-center gap-1 text-primary hover:underline text-sm"
      >
        <ExternalLink className="w-3 h-3" />
        {label}
      </button>
      {open && <DocViewer url={url} label={label} onClose={() => setOpen(false)} />}
    </>
  );
}

interface DocLinkBlockProps {
  label: string;
  path?: string | null;
  "data-testid"?: string;
}

export function DocLinkBlock({ label, path, ...rest }: DocLinkBlockProps) {
  const [open, setOpen] = useState(false);
  if (!path) return null;
  const url = `/api/storage${path}`;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid={rest["data-testid"]}
        className="flex items-center gap-2 rounded-lg border border-border px-3 py-2.5 hover:bg-muted/50 transition-colors text-sm text-primary w-full text-left"
      >
        <FileText className="w-4 h-4 shrink-0" />
        {label}
        <ExternalLink className="w-3.5 h-3.5 ml-auto shrink-0 opacity-50" />
      </button>
      {open && <DocViewer url={url} label={label} onClose={() => setOpen(false)} />}
    </>
  );
}

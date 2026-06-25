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
      className="fixed inset-0 z-[9999] bg-black/80 flex flex-col items-center justify-end sm:justify-center sm:p-6"
      onClick={onClose}
    >
      {/* Card: bottom-sheet on mobile, centered modal on desktop */}
      <div
        className="flex flex-col w-full sm:max-w-3xl bg-neutral-900 sm:rounded-2xl rounded-t-2xl shadow-2xl overflow-hidden"
        style={{ maxHeight: "min(92dvh, 92vh)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — always visible, never scrolls away */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
          <span className="text-white font-medium text-sm truncate max-w-[55%] flex items-center gap-1.5">
            <FileText className="w-4 h-4 shrink-0 text-white/60" />
            {label}
          </span>
          <div className="flex items-center gap-1.5">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex text-white/60 hover:text-white text-xs items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              ดาวน์โหลด
            </a>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-white hover:bg-white/20 hover:text-white gap-1.5 font-semibold px-3"
            >
              <X className="w-4 h-4" />
              ปิด
            </Button>
          </div>
        </div>

        {/* Content area — flex-1 fills remaining space, overflow-hidden clips content */}
        <div className="flex-1 min-h-0 overflow-hidden bg-neutral-950 flex items-center justify-center">
          {isImage ? (
            <img
              src={url}
              alt={label}
              style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", padding: "12px" }}
            />
          ) : (
            <iframe
              src={url}
              title={label}
              style={{ width: "100%", height: "100%", border: "none", background: "white" }}
            />
          )}
        </div>

        {/* Mobile close strip */}
        <div className="sm:hidden flex items-center justify-center py-3 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full mx-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold active:bg-white/20"
          >
            ปิด
          </button>
        </div>

        {/* Desktop footer hint */}
        <div className="hidden sm:flex items-center justify-center py-2 border-t border-white/5 shrink-0">
          <p className="text-white/30 text-xs">
            กด <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white/40">ESC</kbd> หรือคลิกพื้นหลังเพื่อปิด
          </p>
        </div>
      </div>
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

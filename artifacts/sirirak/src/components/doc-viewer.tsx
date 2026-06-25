import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, ExternalLink, FileText } from "lucide-react";

const IMAGE_EXTS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".heic", ".avif"];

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
    /*
     * Overlay — click outside the image to close.
     * display:flex + align/justify center → image always centered.
     */
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "rgba(0, 0, 0, 0.85)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        boxSizing: "border-box",
      }}
      onClick={onClose}
    >
      {/* Container — stop click from closing when clicking image/buttons */}
      <div
        style={{ position: "relative", lineHeight: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        {isImage ? (
          /*
           * The image.
           * max-width / max-height constrain to viewport automatically.
           * object-fit:contain ensures the full image is always visible.
           * width:auto + height:auto lets the browser compute natural size.
           * No manual height calculation needed — this just works.
           */
          <img
            src={url}
            alt={label}
            style={{
              display: "block",
              maxWidth: "95vw",
              maxHeight: "90vh",
              width: "auto",
              height: "auto",
              objectFit: "contain",
              borderRadius: 8,
              boxShadow: "0 8px 40px rgba(0,0,0,0.6)",
            }}
          />
        ) : (
          <iframe
            src={url}
            title={label}
            style={{
              display: "block",
              width: "min(95vw, 900px)",
              height: "85vh",
              border: "none",
              borderRadius: 8,
              background: "#fff",
              boxShadow: "0 8px 40px rgba(0,0,0,0.6)",
            }}
          />
        )}

        {/* Close button — absolute top-right of the image/iframe */}
        <button
          type="button"
          onClick={onClose}
          title="ปิด"
          style={{
            position: "absolute",
            top: -14,
            right: -14,
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: "#fff",
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 2px 8px rgba(0,0,0,0.4)",
            color: "#111",
            zIndex: 1,
          }}
          aria-label="ปิด"
        >
          <X size={18} />
        </button>

        {/* Download link — bottom bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "8px 12px",
            background: "rgba(0,0,0,0.6)",
            borderRadius: "0 0 8px 8px",
            lineHeight: 1.4,
          }}
        >
          <span
            style={{
              color: "rgba(255,255,255,0.7)",
              fontSize: 12,
              display: "flex",
              alignItems: "center",
              gap: 6,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              maxWidth: "70%",
            }}
          >
            <FileText size={12} style={{ flexShrink: 0 }} />
            {label}
          </span>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            style={{
              color: "#93c5fd",
              fontSize: 12,
              display: "flex",
              alignItems: "center",
              gap: 4,
              textDecoration: "none",
              flexShrink: 0,
            }}
          >
            <ExternalLink size={12} />
            ดาวน์โหลด
          </a>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ── DocLink: inline text button ── */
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

/* ── DocLinkBlock: full-width block button ── */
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

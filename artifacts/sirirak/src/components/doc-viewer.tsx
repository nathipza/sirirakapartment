import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, ExternalLink, FileText } from "lucide-react";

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
    /* Backdrop — click to close */
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(0,0,0,0.82)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-end",
      }}
      onClick={onClose}
    >
      {/*
       * Card — MUST use height (not max-height) so flex children get a
       * definite height and percentage-based sizing works correctly.
       * On mobile: full-width bottom sheet.
       * On desktop (≥640px): centered, max 768px wide.
       */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "92svh",       /* svh = small viewport height (excludes browser chrome) */
          background: "#171717",
          borderRadius: "16px 16px 0 0",
          overflow: "hidden",
          boxShadow: "0 -4px 40px rgba(0,0,0,0.5)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header bar ── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 16px",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            flexShrink: 0,
          }}
        >
          <span
            style={{
              color: "#fff",
              fontSize: 14,
              fontWeight: 500,
              display: "flex",
              alignItems: "center",
              gap: 6,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              maxWidth: "55%",
            }}
          >
            <FileText size={15} style={{ opacity: 0.5, flexShrink: 0 }} />
            {label}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: 12,
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: "6px 8px",
                borderRadius: 8,
                textDecoration: "none",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink size={13} />
              ดาวน์โหลด
            </a>
            <button
              type="button"
              onClick={onClose}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                background: "rgba(255,255,255,0.12)",
                border: "none",
                borderRadius: 8,
                padding: "6px 12px",
                color: "#fff",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <X size={15} />
              ปิด
            </button>
          </div>
        </div>

        {/*
         * ── Content area ──
         * flex: 1 → takes remaining height
         * position: relative → anchor for the absolute image
         * overflow: hidden → no overflow
         * The card has explicit `height: 92svh` so flex-1 here gets a
         * definite pixel height → absolute child can fill it with inset:0.
         */}
        <div style={{ flex: 1, position: "relative", overflow: "hidden", background: "#0a0a0a" }}>
          {isImage ? (
            <img
              src={url}
              alt={label}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "contain",
                padding: 12,
                boxSizing: "border-box",
              }}
            />
          ) : (
            <iframe
              src={url}
              title={label}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                border: "none",
                background: "#fff",
              }}
            />
          )}
        </div>

        {/* ── Mobile close strip ── */}
        <div
          style={{
            flexShrink: 0,
            padding: "10px 16px 14px",
            borderTop: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              width: "100%",
              padding: "12px",
              borderRadius: 12,
              background: "rgba(255,255,255,0.1)",
              border: "none",
              color: "#fff",
              fontSize: 15,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            ปิด
          </button>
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

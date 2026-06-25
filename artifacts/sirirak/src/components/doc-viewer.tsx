import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { X, ExternalLink, FileText, ZoomIn, ZoomOut, Maximize2, Minimize2, RotateCcw } from "lucide-react";

const IMAGE_EXTS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".heic", ".avif"];

function isImageUrl(url: string) {
  const lower = url.toLowerCase().split("?")[0];
  return IMAGE_EXTS.some((ext) => lower.endsWith(ext));
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.25;

interface DocViewerProps {
  url: string;
  label: string;
  onClose: () => void;
}

export function DocViewer({ url, label, onClose }: DocViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [containerSize, setContainerSize] = useState({ w: 0, h: 0 });
  const contentRef = useRef<HTMLDivElement>(null);
  const isImage = isImageUrl(url);

  /* Measure content area for zoom computation */
  useEffect(() => {
    if (!contentRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        const { width, height } = entry.contentRect;
        setContainerSize({ w: width, h: height });
      }
    });
    ro.observe(contentRef.current);
    return () => ro.disconnect();
  }, []);

  /* Keyboard shortcuts */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(MAX_ZOOM, parseFloat((z + ZOOM_STEP).toFixed(2))));
      if (e.key === "-") setZoom((z) => Math.max(MIN_ZOOM, parseFloat((z - ZOOM_STEP).toFixed(2))));
      if (e.key === "0") setZoom(1);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  /* Fullscreen */
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement && contentRef.current) {
      contentRef.current.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  }, []);

  const zoomIn = () => setZoom((z) => Math.min(MAX_ZOOM, parseFloat((z + ZOOM_STEP).toFixed(2))));
  const zoomOut = () => setZoom((z) => Math.max(MIN_ZOOM, parseFloat((z - ZOOM_STEP).toFixed(2))));
  const resetZoom = () => setZoom(1);

  /* At zoom=1: fit-to-screen using object-fit:contain filling the container.
   * At zoom>1: scale both container dimensions by zoom factor so overflow
   * creates a scrollable region. object-fit:contain within the scaled box
   * keeps the image centered and uncropped. */
  const zoomed = zoom > 1;
  const scaledW = containerSize.w * zoom;
  const scaledH = containerSize.h * zoom;

  const iconBtn = (
    onClick: () => void,
    icon: React.ReactNode,
    title: string,
    disabled = false,
  ) => (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: 32,
        height: 32,
        borderRadius: 8,
        border: "none",
        background: "rgba(255,255,255,0.08)",
        color: disabled ? "rgba(255,255,255,0.25)" : "#fff",
        cursor: disabled ? "not-allowed" : "pointer",
        flexShrink: 0,
      }}
    >
      {icon}
    </button>
  );

  const viewer = (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(0,0,0,0.85)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-end",
      }}
      onClick={onClose}
    >
      {/*
       * Card — uses `height` (not max-height) so flex children have a
       * definite height and percentage-based sizing resolves correctly.
       */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "92svh",
          background: "#171717",
          borderRadius: "16px 16px 0 0",
          overflow: "hidden",
          boxShadow: "0 -4px 40px rgba(0,0,0,0.6)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div
          style={{
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 12px",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
            flexWrap: "wrap",
          }}
        >
          {/* Label */}
          <span
            style={{
              color: "#fff",
              fontSize: 13,
              fontWeight: 500,
              display: "flex",
              alignItems: "center",
              gap: 6,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              minWidth: 0,
              flex: "1 1 120px",
            }}
          >
            <FileText size={14} style={{ opacity: 0.5, flexShrink: 0 }} />
            {label}
          </span>

          {/* Zoom controls — shown only for images */}
          {isImage && (
            <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
              {iconBtn(zoomOut, <ZoomOut size={14} />, "ซูมออก (−)", zoom <= MIN_ZOOM)}
              <span
                style={{
                  color: zoom > 1 ? "#60a5fa" : "rgba(255,255,255,0.45)",
                  fontSize: 12,
                  fontWeight: 600,
                  minWidth: 40,
                  textAlign: "center",
                  userSelect: "none",
                }}
              >
                {zoom === 1 ? "พอดี" : `${Math.round(zoom * 100)}%`}
              </span>
              {iconBtn(zoomIn, <ZoomIn size={14} />, "ซูมเข้า (+)", zoom >= MAX_ZOOM)}
              {iconBtn(resetZoom, <RotateCcw size={13} />, "พอดีจอ (0)")}
              {iconBtn(
                toggleFullscreen,
                isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />,
                isFullscreen ? "ออกจากเต็มจอ" : "เต็มจอ",
              )}
            </div>
          )}

          {/* Download + Close */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: 12,
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: "6px 8px",
                borderRadius: 8,
                textDecoration: "none",
                background: "rgba(255,255,255,0.06)",
              }}
            >
              <ExternalLink size={12} />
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
                flexShrink: 0,
              }}
            >
              <X size={15} />
              ปิด
            </button>
          </div>
        </div>

        {/*
         * ── Content area ──
         * ref → ResizeObserver tracks its dimensions for zoom computation
         * position:relative + overflow:hidden → outer clipping boundary
         */}
        <div
          ref={contentRef}
          style={{
            flex: 1,
            position: "relative",
            overflow: "hidden",
            background: "#0a0a0a",
          }}
        >
          {isImage ? (
            /*
             * Scroll container: overflow:auto when zoomed, overflow:hidden at fit.
             * When zoomed, inner box is scale×container, creating the scrollable area.
             * Image fills that inner box with object-fit:contain — no crop, no zoom crop.
             */
            <div
              style={{
                position: "absolute",
                inset: 0,
                overflow: zoomed ? "auto" : "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  flexShrink: 0,
                  width: zoomed ? scaledW : "100%",
                  height: zoomed ? scaledH : "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 12,
                  boxSizing: "border-box",
                }}
              >
                <img
                  src={url}
                  alt={label}
                  style={{
                    display: "block",
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    userSelect: "none",
                    WebkitUserDrag: "none",
                  } as React.CSSProperties}
                  draggable={false}
                />
              </div>
            </div>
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
              padding: 12,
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
    </div>
  );

  return createPortal(viewer, document.body);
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

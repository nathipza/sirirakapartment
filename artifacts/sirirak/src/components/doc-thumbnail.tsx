import { ExternalLink } from "lucide-react";

/*
 * DocThumbnail — the SAME document-preview pattern used by the
 * "ลูกค้าเก่าโอนค่าเช่า" (admin-rent-payments) page:
 *   - a thumbnail <img> (object-cover, rounded, bordered)
 *   - wrapped in <a target="_blank"> so clicking opens the full image
 *     in a new browser tab (native full-screen image view, no custom modal)
 *   - onError hides the broken image but keeps the label link clickable
 *
 * Used everywhere documents are shown in the admin back office so the
 * behaviour is identical across all pages.
 */
interface DocThumbnailProps {
  label: string;
  path?: string | null;
  "data-testid"?: string;
}

export function DocThumbnail({ label, path, ...rest }: DocThumbnailProps) {
  if (!path) return null;
  const url = `/api/storage${path}`;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      data-testid={rest["data-testid"]}
      className="group flex w-24 flex-col items-center gap-1.5"
      title={label}
    >
      <img
        src={url}
        alt={label}
        className="h-24 w-24 rounded-lg border object-cover transition-opacity hover:opacity-80"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = "none";
        }}
      />
      <span className="flex items-center gap-1 text-center text-xs leading-tight text-primary group-hover:underline">
        <ExternalLink className="h-3 w-3 shrink-0" />
        {label}
      </span>
    </a>
  );
}

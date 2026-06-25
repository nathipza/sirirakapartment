---
name: Admin document preview pattern
description: How uploaded documents (ID card, slips, etc.) are previewed in the admin back office
---

# Admin document preview

All admin pages preview uploaded documents with a single shared component:
`artifacts/sirirak/src/components/doc-thumbnail.tsx` → `DocThumbnail`.

It renders a thumbnail `<img class="w-24 h-24 object-cover rounded-lg border">` wrapped
in `<a target="_blank" rel="noopener noreferrer">`, plus a label link below. Clicking
opens the raw file in a new browser tab (native full-screen view). Broken images hide
the `<img>` via `onError` but keep the label link. Returns `null` when `path` is falsy.

Used in: `admin.tsx`, `admin-residents.tsx`, `admin-rent-payments.tsx`.

**Why:** Multiple attempts at a custom in-app lightbox/modal viewer (object-fit + flex
height, then a zoom viewer, then a simple 95vw/90vh popup) all had sizing/UX problems on
mobile. The user asked to drop the custom viewer entirely and reuse the proven
open-in-new-tab thumbnail pattern that the rent-payments page already used.

**How to apply:** For any new document field in the admin, render `<DocThumbnail label path />`
inside a `flex flex-wrap gap-3` container. Do NOT reintroduce a custom modal/zoom viewer.

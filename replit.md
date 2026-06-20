# Sirirak Apartment Songkhla — ระบบลงทะเบียนผู้เช่าออนไลน์

Thai-language monthly rental registration portal for Sirirak Apartment Songkhla. Tenants fill a 6-section form; admins review submissions, update status, and view uploaded documents.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, proxied at /api)
- `pnpm --filter @workspace/sirirak run dev` — run the frontend (port 21871, proxied at /)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS v4, shadcn/ui, Sarabun font (Thai)
- API: Express 5 (port 8080)
- DB: PostgreSQL + Drizzle ORM (`lib/db/src/schema/tenants.ts`)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from `lib/api-spec/openapi.yaml`)
- File storage: Google Cloud Storage (Replit Object Storage)
- Email: Nodemailer (SMTP, gracefully no-ops if env vars not set)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for all API contracts
- `lib/db/src/schema/tenants.ts` — DB schema (Drizzle)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/lib/email.ts` — email notifications (nodemailer)
- `artifacts/api-server/src/lib/objectStorage.ts` — GCS presigned URL helper
- `artifacts/sirirak/src/pages/home.tsx` — 6-section tenant registration form
- `artifacts/sirirak/src/pages/admin.tsx` — admin dashboard (stats, table, status management)
- `artifacts/sirirak/src/components/file-upload.tsx` — reusable file uploader (presigned URL flow)

## Architecture decisions

- Contract-first API: OpenAPI spec → Orval codegen → typed React Query hooks and Zod schemas used on both client and server
- File uploads go through presigned GCS URLs (client uploads directly to GCS; server only stores the path)
- Email notifications sent on new tenant registration (SMTP env vars required; no-ops if missing)
- `paymentStatus` column drives tenant workflow: `pending` → `confirmed` | `rejected`
- Admin page at `/admin` is unprotected (no auth); suitable for internal use only
- Bilingual (Thai/English) toggle on all public pages (/, /rooms, /contact) via `LanguageProvider` in App.tsx; lang stored in `localStorage("sirirak_lang")`; translations defined inline per page using `const T = { th: {...}, en: {...} } as const`; lang context at `src/contexts/LanguageContext.tsx`

## Product

- `/` — tenant registration form (6 sections: personal info, contact, address, emergency contact, room details, payment slips + document uploads)
- `/admin` — admin dashboard: stats cards (total/pending/confirmed/rejected/today), searchable/filterable tenant table, per-row status management (confirm/reject), detail modal with all data and document links

## User preferences

- 100% Thai language UI
- Color scheme: white/light-gray/light-blue (primary hue 215)
- No decorative images
- Responsive design
- Admin contact: sirirakapartment.songkhla@gmail.com
- Phone: 093-7363396 (คุณเบส), 082-8253916 (คุณนพ)

## Gotchas

- `pnpm --filter @workspace/db run push` requires `DATABASE_URL` to be set
- SMTP email: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` for email notifications
- Object storage: `DEFAULT_OBJECT_STORAGE_BUCKET_ID`, `PRIVATE_OBJECT_DIR`, `PUBLIC_OBJECT_SEARCH_PATHS` are provisioned by Replit
- File upload presigned URL endpoint: `POST /api/storage/uploads/request-url` → returns `{ uploadURL, objectPath }`
- Documents served at `/api/storage/objects/<path>`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

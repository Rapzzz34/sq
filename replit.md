# Komunitas MEP

Komunitas MEP (Multi Editor Project) adalah platform komunitas untuk editor video TikTok. Anggotanya berkolaborasi dalam membuat video multi-editor (MEP). Website ini dibangun dalam beberapa tahap.

## Tahap yang telah selesai

- **Tahap 1–2**: Desain dan struktur awal (dari referensi zip).
- **Tahap 3**: Sistem akun — Register, Login, Role/Permission, Character Checker, Pending approval flow.

## Tech Stack

- **Frontend**: React + Vite + Tailwind CSS (dark theme) + shadcn/ui + framer-motion + Wouter routing
- **Backend**: Express.js (TypeScript) + Drizzle ORM + PostgreSQL
- **Auth**: Session-based (express-session + connect-pg-simple), bcrypt (12 rounds)
- **API Layer**: OpenAPI spec → orval codegen → React Query hooks

## Struktur Monorepo

```
artifacts/
  mep/          → Frontend React (dark theme, fox mascot)
  api-server/   → Backend Express API
lib/
  db/           → Drizzle schema + migrations
  api-spec/     → OpenAPI YAML spec
  api-zod/      → Zod schemas (codegen)
  api-client-react/ → React Query hooks (codegen)
```

## Akun Default

Akun Owner pertama (untuk testing):
- Username: `owner`
- Password: `MEPOwner2026!`
- Role: owner, Status: active

## Fitur Sistem Akun (Tahap 3)

### Roles
`guest` → `pending` → `member` → `moderator` → `admin` → `owner`

### Status
`pending`, `active`, `banned`, `suspended`, `rejected`

### Character Normalization
Algoritma unikness: NFKD → fold Unicode variants (fullwidth/math/circled/Cyrillic/Greek) → strip diacritics/emoji/symbols → digit→letter map → lowercase. Nama yang terdengar sama (Keonho / 𝕂𝕖𝕠𝕟𝕙𝕠 / ke0nh0) ditolak.

### Pending Flow
User baru → status `pending` → Owner approve/reject via admin API → status `active` (member) atau `rejected`. Pending user bisa login tapi melihat halaman tunggu.

### Auth Endpoints
- `POST /api/auth/register` — daftar akun baru
- `POST /api/auth/login` — login (username + password + rememberMe?)
- `POST /api/auth/logout` — logout sesi saat ini
- `POST /api/auth/logout-all` — logout semua perangkat
- `GET /api/auth/me` — get user sesi saat ini

### Admin Endpoints (owner only)
- `GET /api/admin/users` — list semua users
- `POST /api/admin/users/:id/approve` — setujui pending user
- `POST /api/admin/users/:id/reject` — tolak pending user
- `POST /api/admin/users/:id/ban` — ban user
- `POST /api/admin/users/:id/suspend` — suspend user sementara
- `POST /api/admin/users/:id/reset-password` — reset password
- `PATCH /api/admin/users/:id/character` — edit character name
- `PATCH /api/admin/users/:id/tiktok` — edit tiktok link

## Halaman Frontend

| Path | Keterangan |
|------|-----------|
| `/` | Landing page dengan fox mascot |
| `/login` | Form login |
| `/register` | Form pendaftaran |
| `/pending` | Halaman tunggu persetujuan (auto-poll setiap 30 detik) |
| `/profile` | Profil member |

## User Preferences

- Bahasa UI: Bahasa Indonesia
- No email, no OTP, no Google login — username + password only
- Always dark theme (tidak ada light mode toggle)
- Fox mascot sebagai ikon komunitas

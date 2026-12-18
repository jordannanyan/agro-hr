# HR Hub

Aplikasi HR untuk JNBS, SNBS, dan WLI. Data dan login memakai `agro-api`; tidak ada data yang
disimpan di browser selain token login.

## Menjalankan

`agro-api` harus berjalan dan sudah dimigrasikan (`node scripts/migrateHr2026-12.js --apply`).
Masuk dengan akun agro: `HR` dan `SUPER_ADMIN` bisa mengubah, `DIRECTOR` hanya membaca, peran lain
ditolak.

| Variabel (dibaca saat build) | Bawaan |
|---|---|
| `VITE_API_URL` | `http://localhost:3002/api` |
| `VITE_AGRO_WEB_URL` | `https://app.nbsvworldwide.com` |

## Struktur

- `src/app/components/shared/ModulePage.tsx`: daftar, form, detail, aksi, dan berkas untuk semua modul
- `src/app/pages/modules.tsx`: halaman modul yang memakai `ModulePage`
- `src/app/pages/special.tsx`: halaman dengan tampilan sendiri (dashboard, kanban, absensi, saldo cuti)

Isian form dan tombol aksi berasal dari `GET /api/hr/meta`. Menambah isian dilakukan di `agro-api`.

## Stack

- Vite
- React 19
- TypeScript
- Tailwind CSS via PostCSS
- shadcn/ui-compatible theme tokens
- pnpm

## Commands

```sh
pnpm install
pnpm build
pnpm format
```

The development server is managed automatically by Figma Make.

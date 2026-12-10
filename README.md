# DapurHemat — Web, Express Backend + Supabase, & Android (Kotlin Compose)

Aplikasi pencatat struk belanja, pengelola isi dapur (pantry), pelaporan pengeluaran + ekspor Excel, dan rekomendasi resep/rencana menu 7 hari berbasis Gemini AI.

---

## 1. Struktur Proyek Lengkap

```
├── server.ts                  # Entry point Backend Express (port 3000)
├── server/
│   ├── lib/
│   │   ├── supabase.ts        # Klien Supabase PostgreSQL (server-side)
│   │   ├── gemini.ts          # Klien Gemini AI SDK (@google/genai)
│   │   └── repository.ts      # Repository CRUD (Supabase + fallback in-memory)
│   └── routes/
│       ├── dapur.ts           # REST API CRUD (/api/state, /api/pantry, /api/transactions, dll.)
│       └── ai.ts              # Endpoint AI (/api/scan-receipt, /api/suggest-recipes, /api/meal-plan)
├── supabase/
│   └── schema.sql             # Skema tabel PostgreSQL siap pakai untuk Supabase SQL Editor
├── src/                       # Frontend Web (React + TypeScript + Tailwind + Recharts + Excel .xlsx)
│   └── services/api.ts        # Klien sinkronisasi Frontend <-> Backend
├── android/                   # Proyek Native Android (Kotlin + Jetpack Compose + Room + WorkManager + CameraX)
└── .env.example               # Template variabel rahasia (.env)
```

---

## 2. Cara Menghubungkan Database ke Supabase

1. Buat akun/proyek baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Di sidebar kiri Supabase, buka **SQL Editor** → klik **New query**.
3. Salin seluruh isi file **`supabase/schema.sql`**, tempel di SQL Editor, lalu klik **Run**.
   - Ini akan membuat 7 tabel: `kitchen_profiles`, `pantry_items`, `transactions`, `transaction_items`, `recipes`, `meal_plan_days`, dan `shopping_list_items` lengkap dengan Row Level Security (RLS).
4. Buka **Project Settings → API**, lalu salin dua nilai berikut:
   - **Project URL** → untuk `SUPABASE_URL`
   - **service_role (secret)** → untuk `SUPABASE_SERVICE_ROLE_KEY`
5. Masukkan kedua nilai tersebut ke:
   - **Di AI Studio**: menu **Settings → Secrets**, tambahkan `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY`.
   - **Di Komputer Lokal**: salin `.env.example` menjadi `.env`, lalu isi nilainya.

> Selama `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` belum diisi, backend otomatis menggunakan penyimpanan sementara di memori agar aplikasi tetap dapat dicoba tanpa error. Begitu keduanya diisi, seluruh data otomatis tersimpan permanen di Supabase.

---

## 3. Di Mana Memasukkan API Key Gemini?

API Key Gemini **wajib diletakkan hanya di sisi server (backend)**—jangan dimasukkan ke kode React atau kode Kotlin Android agar tidak bocor.

1. Dapatkan API Key gratis di [Google AI Studio API Keys](https://aistudio.google.com/apikey).
2. Masukkan sebagai variabel **`GEMINI_API_KEY`**:
   - **Saat berjalan di AI Studio**: buka **Settings → Secrets** dan atur `GEMINI_API_KEY`.
   - **Saat berjalan di komputer lokal**: buat file `.env` (salin dari `.env.example`) lalu isi:
     ```env
     GEMINI_API_KEY="AIzaSy..."
     SUPABASE_URL="https://xxxx.supabase.co"
     SUPABASE_SERVICE_ROLE_KEY="eyJhbGci..."
     PORT=3000
     ```
   - **Saat deploy backend** (Cloud Run / Railway / Render): masukkan ketiga variabel tersebut di menu **Environment Variables / Secrets** layanan hosting Anda.

---

## 4. Daftar Endpoint Backend API

Semua endpoint mendukung header opsional `x-kitchen-id` (kode dapur bersama) agar beberapa perangkat/anggota bisa berbagi satu dapur:

| Method | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/api/health` | Cek status server, mode database (`supabase`/`memory`), dan kesiapan Gemini |
| `GET` | `/api/state` | Ambil seluruh data dapur (profil, pantry, transaksi, resep, meal plan, daftar belanja) |
| `PUT` | `/api/profile` | Simpan perubahan profil, anggaran bulanan, porsi, & dapur bersama |
| `GET/POST/PUT` | `/api/pantry` | Baca, tambah, atau sinkronkan stok isi dapur |
| `PUT/DELETE` | `/api/pantry/:id` | Ubah atau hapus satu bahan dapur |
| `GET/POST` | `/api/transactions` | Ambil atau simpan struk belanja beserta daftar barangnya |
| `GET/POST` | `/api/recipes` | Ambil atau simpan koleksi resep |
| `GET/PUT` | `/api/meal-plan` | Ambil atau simpan rencana menu 7 hari |
| `GET/PUT` | `/api/shopping-list` | Ambil atau simpan daftar belanja |
| `POST` | `/api/scan-receipt` | Baca foto/teks struk menggunakan Gemini AI |
| `POST` | `/api/suggest-recipes` | Rekomendasi resep baru dari stok dapur menggunakan Gemini AI |
| `POST` | `/api/meal-plan` | Susun rencana menu 7 hari sesuai budget & bahan menggunakan Gemini AI |

---

## 5. Cara Menjalankan di Komputer Lokal & Android Studio

### A. Jalankan Backend Server Terlebih Dahulu
Di folder utama proyek (yang berisi `package.json` dan `server.ts`):
```bash
npm install --legacy-peer-deps
cp .env.example .env
# Edit file .env dan isi GEMINI_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

# Jalankan BACKEND SAJA (tanpa frontend web, cocok saat testing di Android Studio):
npm run dev:api

# Atau jalankan web + backend sekaligus:
npm run dev
```
Backend akan aktif di `http://localhost:3000`. Cek status koneksi Supabase & Gemini di `http://localhost:3000/api/health`.

### B. Jalankan Aplikasi Android di Android Studio
1. Install **Android Studio** (disarankan Ladybug / Meerkat atau lebih baru dengan JDK 17).
2. Buka Android Studio → pilih **Open** → pilih folder **`android/`** (bukan folder root web).
3. Tunggu proses **Gradle Sync** selesai (Android Studio akan otomatis mengunduh Gradle & dependensi Compose, Room, WorkManager, CameraX, ML Kit, dan Retrofit).
4. Konfigurasi alamat backend di `android/app/build.gradle.kts`:
   - **Jika pakai Android Emulator**: sudah otomatis dikonfigurasi ke `http://10.0.2.2:3000/` (terhubung langsung ke `npm run dev` di komputer Anda).
   - **Jika pakai HP Android fisik** (USB Debugging di Wi-Fi yang sama): cek IP komputer Anda (`ipconfig` di Windows atau `ifconfig` di Mac/Linux), lalu ubah `API_BASE_URL` di blok `debug` menjadi `http://IP_KOMPUTER:3000/` (tambahkan juga IP tersebut di `android/app/src/main/res/xml/network_security_config.xml`), atau deploy backend ke Cloud Run / Railway lalu pakai URL `https://...`.
5. Pilih Emulator atau HP Android di toolbar atas, lalu klik tombol **Run (▶)**.

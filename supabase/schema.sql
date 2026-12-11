-- ============================================================================
-- DapurHemat - Skema Database Supabase (PostgreSQL)
-- Cara pakai:
--   1. Buka https://supabase.com/dashboard -> pilih proyek Anda
--   2. Klik menu "SQL Editor" -> "New query"
--   3. Salin seluruh isi file ini lalu klik "Run"
-- ============================================================================

-- 1. Profil Dapur & Preferensi Pengguna
CREATE TABLE IF NOT EXISTS public.kitchen_profiles (
  kitchen_id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Rani Kusuma',
  subtitle TEXT NOT NULL DEFAULT 'Masak harian · Dapur kos & keluarga',
  preferences JSONB NOT NULL DEFAULT '["Rumahan hemat", "Cepat < 20 menit"]'::jsonb,
  allergies JSONB NOT NULL DEFAULT '[]'::jsonb,
  default_portions INTEGER NOT NULL DEFAULT 2 CHECK (default_portions BETWEEN 1 AND 20),
  monthly_budget INTEGER NOT NULL DEFAULT 700000 CHECK (monthly_budget >= 0),
  expiry_reminder BOOLEAN NOT NULL DEFAULT TRUE,
  plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'plus')),
  scans_used_this_month INTEGER NOT NULL DEFAULT 0 CHECK (scans_used_this_month >= 0),
  free_scan_limit INTEGER NOT NULL DEFAULT 15 CHECK (free_scan_limit >= 0),
  shared_kitchen JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Persediaan Isi Dapur (Pantry)
CREATE TABLE IF NOT EXISTS public.pantry_items (
  id TEXT PRIMARY KEY,
  kitchen_id TEXT NOT NULL REFERENCES public.kitchen_profiles(kitchen_id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  quantity NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit TEXT NOT NULL DEFAULT 'buah',
  status TEXT NOT NULL DEFAULT 'fresh' CHECK (status IN ('soon', 'fresh', 'empty')),
  days_left INTEGER,
  estimate_text TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'kitchen',
  category TEXT NOT NULL DEFAULT 'pantry' CHECK (category IN ('produce', 'protein', 'pantry')),
  added_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pantry_items_kitchen
  ON public.pantry_items(kitchen_id, status);

-- 3. Riwayat Transaksi / Struk Belanja
CREATE TABLE IF NOT EXISTS public.transactions (
  id TEXT PRIMARY KEY,
  kitchen_id TEXT NOT NULL REFERENCES public.kitchen_profiles(kitchen_id) ON DELETE CASCADE,
  store_name TEXT NOT NULL,
  date_label TEXT NOT NULL,
  iso_date TEXT NOT NULL,
  week_bucket INTEGER NOT NULL DEFAULT 4 CHECK (week_bucket BETWEEN 1 AND 4),
  item_count INTEGER NOT NULL DEFAULT 0 CHECK (item_count >= 0),
  total INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0),
  icon TEXT NOT NULL DEFAULT 'storefront',
  icon_tone TEXT NOT NULL DEFAULT 'primary' CHECK (icon_tone IN ('primary', 'secondary')),
  recorded_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_kitchen_created
  ON public.transactions(kitchen_id, created_at DESC);

-- 4. Detail Barang pada Setiap Struk Belanja
CREATE TABLE IF NOT EXISTS public.transaction_items (
  id BIGSERIAL PRIMARY KEY,
  transaction_id TEXT NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  kitchen_id TEXT NOT NULL REFERENCES public.kitchen_profiles(kitchen_id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  quantity NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit TEXT NOT NULL DEFAULT 'buah',
  price INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
  is_food BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_transaction_items_tx
  ON public.transaction_items(transaction_id);

-- 5. Koleksi Resep (Bawaan & Hasil AI)
CREATE TABLE IF NOT EXISTS public.recipes (
  id TEXT PRIMARY KEY,
  kitchen_id TEXT NOT NULL REFERENCES public.kitchen_profiles(kitchen_id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 15 CHECK (duration_minutes > 0),
  difficulty TEXT NOT NULL DEFAULT 'Mudah',
  servings INTEGER NOT NULL DEFAULT 2 CHECK (servings > 0),
  estimated_cost INTEGER NOT NULL DEFAULT 15000 CHECK (estimated_cost >= 0),
  tags JSONB NOT NULL DEFAULT '["hemat"]'::jsonb,
  image_url TEXT,
  tip_note TEXT NOT NULL DEFAULT '',
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recipes_kitchen
  ON public.recipes(kitchen_id, created_at DESC);

-- 6. Rencana Menu Mingguan (7 Hari)
CREATE TABLE IF NOT EXISTS public.meal_plan_days (
  id BIGSERIAL PRIMARY KEY,
  kitchen_id TEXT NOT NULL REFERENCES public.kitchen_profiles(kitchen_id) ON DELETE CASCADE,
  day_order INTEGER NOT NULL CHECK (day_order BETWEEN 1 AND 7),
  day TEXT NOT NULL,
  menu_title TEXT NOT NULL,
  side_dish TEXT NOT NULL DEFAULT '',
  estimated_cost INTEGER NOT NULL DEFAULT 0 CHECK (estimated_cost >= 0),
  uses_pantry TEXT NOT NULL DEFAULT '',
  UNIQUE (kitchen_id, day_order)
);

-- 7. Daftar Belanja
CREATE TABLE IF NOT EXISTS public.shopping_list_items (
  id TEXT PRIMARY KEY,
  kitchen_id TEXT NOT NULL REFERENCES public.kitchen_profiles(kitchen_id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  checked BOOLEAN NOT NULL DEFAULT FALSE,
  from_recipe TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shopping_list_kitchen
  ON public.shopping_list_items(kitchen_id);

-- 8. Akun Pengguna (Login & Daftar Akun)
CREATE TABLE IF NOT EXISTS public.app_users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  kitchen_id TEXT NOT NULL DEFAULT 'default-kitchen',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_users_email
  ON public.app_users(email);

-- ============================================================================
-- Keamanan: Aktifkan Row Level Security (RLS) pada seluruh tabel.
-- Backend Express mengakses Supabase menggunakan SUPABASE_SERVICE_ROLE_KEY
-- di sisi server (tidak pernah dikirim ke browser/Android).
-- ============================================================================
ALTER TABLE public.kitchen_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pantry_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_plan_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;

-- Backend uses the service_role key and needs explicit table privileges.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.kitchen_profiles,
  public.pantry_items,
  public.transactions,
  public.transaction_items,
  public.recipes,
  public.meal_plan_days,
  public.shopping_list_items,
  public.app_users
TO service_role;
GRANT USAGE, SELECT ON SEQUENCE
  public.transaction_items_id_seq,
  public.meal_plan_days_id_seq
TO service_role;

import { Router, type Request } from 'express';
import type {
  MealPlanDay,
  PantryCategory,
  PantryItem,
  PantryStatus,
  Recipe,
  ShoppingListItem,
  Transaction,
  UserProfile,
} from '../../src/types.ts';
import { isGeminiConfigured } from '../lib/gemini.ts';
import { isSupabaseConfigured } from '../lib/supabase.ts';
import {
  createTransaction,
  deletePantryItem,
  getKitchenState,
  normalizeKitchenId,
  replaceAllPantryItems,
  replaceMealPlan,
  replaceShoppingList,
  saveProfile,
  saveRecipes,
  upsertPantryItem,
} from '../lib/repository.ts';

const VALID_STATUSES = new Set<PantryStatus>(['soon', 'fresh', 'empty']);
const VALID_CATEGORIES = new Set<PantryCategory>(['produce', 'protein', 'pantry']);

function getKitchenIdFromReq(req: Request): string {
  const fromHeader =
    typeof req.headers['x-kitchen-id'] === 'string'
      ? req.headers['x-kitchen-id']
      : undefined;
  const fromQuery =
    typeof req.query.kitchenId === 'string' ? req.query.kitchenId : undefined;
  return normalizeKitchenId(fromHeader || fromQuery);
}

function sanitizeString(value: unknown, fallback = '', maxLen = 160): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen) || fallback;
}

function sanitizePositiveNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}

function sanitizePantryItem(raw: Record<string, unknown>, idOverride?: string): PantryItem | null {
  const name = sanitizeString(raw.name, '', 120);
  if (!name) return null;

  const statusRaw = String(raw.status ?? 'fresh') as PantryStatus;
  const status: PantryStatus = VALID_STATUSES.has(statusRaw) ? statusRaw : 'fresh';

  const categoryRaw = String(raw.category ?? 'pantry') as PantryCategory;
  const category: PantryCategory = VALID_CATEGORIES.has(categoryRaw)
    ? categoryRaw
    : 'pantry';

  const daysLeftVal =
    raw.daysLeft === null || raw.daysLeft === undefined
      ? null
      : Math.max(0, Math.round(Number(raw.daysLeft) || 0));

  return {
    id: sanitizeString(idOverride ?? raw.id, `p-${Date.now()}`, 80),
    name,
    quantity: sanitizePositiveNumber(raw.quantity, 1),
    unit: sanitizeString(raw.unit, 'buah', 30),
    status,
    daysLeft: status === 'empty' ? null : daysLeftVal,
    estimateText: sanitizeString(raw.estimateText, '', 120),
    icon: sanitizeString(raw.icon, 'kitchen', 40),
    category,
    addedBy: raw.addedBy ? sanitizeString(raw.addedBy, '', 60) : undefined,
  };
}

export const dapurRouter = Router();

// Health & integration status (never exposes secrets)
dapurRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    database: isSupabaseConfigured() ? 'supabase' : 'memory',
    geminiConfigured: isGeminiConfigured(),
  });
});

// Load complete kitchen state (Web + Android initial sync)
dapurRouter.get('/state', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const state = await getKitchenState(kitchenId);
    res.json({
      kitchenId,
      database: isSupabaseConfigured() ? 'supabase' : 'memory',
      ...state,
    });
  } catch (err) {
    console.error('GET /api/state failed:', err);
    res.status(500).json({ error: 'Gagal memuat data dapur dari server.' });
  }
});

// Profile update
dapurRouter.put('/profile', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const body = (req.body ?? {}) as Partial<UserProfile>;

    const profile: UserProfile = {
      name: sanitizeString(body.name, 'Rani Kusuma', 80),
      subtitle: sanitizeString(body.subtitle, 'Masak harian · Dapur kos & keluarga', 120),
      preferences: Array.isArray(body.preferences)
        ? body.preferences.map((v) => sanitizeString(v, '', 50)).filter(Boolean).slice(0, 15)
        : [],
      allergies: Array.isArray(body.allergies)
        ? body.allergies.map((v) => sanitizeString(v, '', 50)).filter(Boolean).slice(0, 15)
        : [],
      defaultPortions: Math.min(20, Math.max(1, Math.round(Number(body.defaultPortions) || 2))),
      monthlyBudget: Math.max(0, Math.round(Number(body.monthlyBudget) || 700000)),
      expiryReminder: Boolean(body.expiryReminder ?? true),
      planTier: body.planTier === 'plus' ? 'plus' : 'free',
      scansUsedThisMonth: Math.max(0, Math.round(Number(body.scansUsedThisMonth) || 0)),
      freeScanLimit: Math.max(0, Math.round(Number(body.freeScanLimit) || 15)),
      sharedKitchen: {
        enabled: Boolean(body.sharedKitchen?.enabled ?? true),
        kitchenName: sanitizeString(body.sharedKitchen?.kitchenName, 'Dapur Bersama', 80),
        inviteCode: sanitizeString(body.sharedKitchen?.inviteCode, 'DAPUR-RANI26', 32),
        activeMemberName: sanitizeString(
          body.sharedKitchen?.activeMemberName,
          sanitizeString(body.name, 'Rani Kusuma', 80),
          80
        ),
        members: Array.isArray(body.sharedKitchen?.members)
          ? body.sharedKitchen.members.slice(0, 20).map((m, idx) => ({
              id: sanitizeString(m?.id, `m-${idx + 1}`, 60),
              name: sanitizeString(m?.name, 'Anggota', 80),
              role: m?.role === 'Pemilik' ? 'Pemilik' : 'Anggota',
            }))
          : [{ id: 'm-1', name: 'Rani Kusuma', role: 'Pemilik' }],
      },
    };

    const saved = await saveProfile(kitchenId, profile);
    res.json({ profile: saved });
  } catch (err) {
    console.error('PUT /api/profile failed:', err);
    res.status(500).json({ error: 'Gagal menyimpan profil ke database.' });
  }
});

// Pantry CRUD
dapurRouter.get('/pantry', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const state = await getKitchenState(kitchenId);
    res.json({ items: state.pantry });
  } catch (err) {
    console.error('GET /api/pantry failed:', err);
    res.status(500).json({ error: 'Gagal memuat stok dapur.' });
  }
});

dapurRouter.post('/pantry', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const item = sanitizePantryItem((req.body ?? {}) as Record<string, unknown>);
    if (!item) {
      res.status(400).json({ error: 'Nama bahan dapur wajib diisi.' });
      return;
    }
    const saved = await upsertPantryItem(kitchenId, item);
    res.status(201).json({ item: saved });
  } catch (err) {
    console.error('POST /api/pantry failed:', err);
    res.status(500).json({ error: 'Gagal menambahkan bahan dapur.' });
  }
});

dapurRouter.put('/pantry', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = rawItems
      .slice(0, 300)
      .map((entry: unknown) =>
        entry && typeof entry === 'object'
          ? sanitizePantryItem(entry as Record<string, unknown>)
          : null
      )
      .filter((x: PantryItem | null): x is PantryItem => x !== null);

    const saved = await replaceAllPantryItems(kitchenId, items);
    res.json({ items: saved });
  } catch (err) {
    console.error('PUT /api/pantry failed:', err);
    res.status(500).json({ error: 'Gagal menyinkronkan seluruh stok dapur.' });
  }
});

dapurRouter.put('/pantry/:id', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const itemId = sanitizeString(req.params.id, '', 80);
    if (!itemId) {
      res.status(400).json({ error: 'ID bahan tidak valid.' });
      return;
    }
    const item = sanitizePantryItem(
      (req.body ?? {}) as Record<string, unknown>,
      itemId
    );
    if (!item) {
      res.status(400).json({ error: 'Data bahan dapur tidak lengkap.' });
      return;
    }
    const saved = await upsertPantryItem(kitchenId, item);
    res.json({ item: saved });
  } catch (err) {
    console.error('PUT /api/pantry/:id failed:', err);
    res.status(500).json({ error: 'Gagal memperbarui bahan dapur.' });
  }
});

dapurRouter.delete('/pantry/:id', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const itemId = sanitizeString(req.params.id, '', 80);
    if (!itemId) {
      res.status(400).json({ error: 'ID bahan tidak valid.' });
      return;
    }
    await deletePantryItem(kitchenId, itemId);
    res.json({ ok: true, id: itemId });
  } catch (err) {
    console.error('DELETE /api/pantry/:id failed:', err);
    res.status(500).json({ error: 'Gagal menghapus bahan dapur.' });
  }
});

// Transactions (Receipts + Line Items)
dapurRouter.get('/transactions', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const state = await getKitchenState(kitchenId);
    res.json({ transactions: state.transactions });
  } catch (err) {
    console.error('GET /api/transactions failed:', err);
    res.status(500).json({ error: 'Gagal memuat riwayat transaksi.' });
  }
});

dapurRouter.post('/transactions', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const body = (req.body ?? {}) as Partial<Transaction>;
    const storeName = sanitizeString(body.storeName, '', 120);
    if (!storeName) {
      res.status(400).json({ error: 'Nama toko wajib diisi.' });
      return;
    }

    const items = Array.isArray(body.items)
      ? body.items.slice(0, 100).map((it) => ({
          name: sanitizeString(it?.name, 'Barang Belanja', 120),
          quantity: sanitizePositiveNumber(it?.quantity, 1),
          unit: sanitizeString(it?.unit, 'buah', 30),
          price: Math.max(0, Math.round(Number(it?.price) || 0)),
          isFood: Boolean(it?.isFood ?? true),
        }))
      : [];

    const computedTotal = items.reduce((s, it) => s + it.price, 0);
    const weekRaw = Math.round(Number(body.weekBucket) || 4);
    const weekBucket = (weekRaw >= 1 && weekRaw <= 4 ? weekRaw : 4) as 1 | 2 | 3 | 4;

    const tx: Transaction = {
      id: sanitizeString(body.id, `tx-${Date.now()}`, 80),
      storeName,
      dateLabel: sanitizeString(body.dateLabel, 'Hari ini', 40),
      isoDate: sanitizeString(body.isoDate, new Date().toISOString().slice(0, 10), 20),
      weekBucket,
      itemCount: items.length || Math.max(0, Math.round(Number(body.itemCount) || 0)),
      total: Math.max(0, Math.round(Number(body.total) || computedTotal)),
      icon: sanitizeString(body.icon, 'storefront', 40),
      iconTone: body.iconTone === 'secondary' ? 'secondary' : 'primary',
      recordedBy: body.recordedBy ? sanitizeString(body.recordedBy, '', 60) : undefined,
      items,
    };

    const saved = await createTransaction(kitchenId, tx);
    res.status(201).json({ transaction: saved });
  } catch (err) {
    console.error('POST /api/transactions failed:', err);
    res.status(500).json({ error: 'Gagal menyimpan transaksi struk.' });
  }
});

// Recipes persistence
dapurRouter.get('/recipes', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const state = await getKitchenState(kitchenId);
    res.json({ recipes: state.recipes });
  } catch (err) {
    console.error('GET /api/recipes failed:', err);
    res.status(500).json({ error: 'Gagal memuat resep.' });
  }
});

dapurRouter.post('/recipes', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const rawList = Array.isArray(req.body?.recipes)
      ? req.body.recipes
      : req.body?.title
        ? [req.body]
        : [];

    const recipes: Recipe[] = rawList
      .slice(0, 50)
      .map((r: Record<string, unknown>, idx: number) => ({
        id: sanitizeString(r.id, `r-${Date.now()}-${idx}`, 80),
        title: sanitizeString(r.title, 'Resep Rumahan', 120),
        durationMinutes: Math.max(1, Math.round(Number(r.durationMinutes) || 15)),
        difficulty: sanitizeString(r.difficulty, 'Mudah', 30),
        servings: Math.max(1, Math.round(Number(r.servings) || 2)),
        estimatedCost: Math.max(0, Math.round(Number(r.estimatedCost) || 15000)),
        tags: Array.isArray(r.tags)
          ? r.tags.map((t) => sanitizeString(t, '', 30)).filter(Boolean).slice(0, 6)
          : ['hemat'],
        imageUrl: typeof r.imageUrl === 'string' ? r.imageUrl.slice(0, 300) : undefined,
        tipNote: sanitizeString(r.tipNote, '', 200),
        ingredients: Array.isArray(r.ingredients)
          ? r.ingredients.slice(0, 40).map((ing: Record<string, unknown>) => ({
              name: sanitizeString(ing?.name, '', 120),
              amountText: sanitizeString(ing?.amountText, '', 40),
              pantryMatchKey: sanitizeString(ing?.pantryMatchKey, '', 60),
            }))
          : [],
        steps: Array.isArray(r.steps)
          ? r.steps.map((s) => sanitizeString(s, '', 400)).filter(Boolean).slice(0, 30)
          : [],
        isAiGenerated: Boolean(r.isAiGenerated),
      }));

    const saved = await saveRecipes(kitchenId, recipes);
    res.status(201).json({ recipes: saved });
  } catch (err) {
    console.error('POST /api/recipes failed:', err);
    res.status(500).json({ error: 'Gagal menyimpan resep.' });
  }
});

// 7-Day Meal Plan persistence
dapurRouter.get('/meal-plan', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const state = await getKitchenState(kitchenId);
    res.json({ plan: state.mealPlan });
  } catch (err) {
    console.error('GET /api/meal-plan failed:', err);
    res.status(500).json({ error: 'Gagal memuat rencana menu 7 hari.' });
  }
});

dapurRouter.put('/meal-plan', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const rawPlan = Array.isArray(req.body?.plan) ? req.body.plan : [];
    const days: MealPlanDay[] = rawPlan.slice(0, 7).map((d: Record<string, unknown>, idx: number) => ({
      day: sanitizeString(d?.day, `Hari ${idx + 1}`, 30),
      menuTitle: sanitizeString(d?.menuTitle, 'Menu Rumahan', 120),
      sideDish: sanitizeString(d?.sideDish, '', 120),
      estimatedCost: Math.max(0, Math.round(Number(d?.estimatedCost) || 0)),
      usesPantry: sanitizeString(d?.usesPantry, '', 200),
    }));

    const saved = await replaceMealPlan(kitchenId, days);
    res.json({ plan: saved });
  } catch (err) {
    console.error('PUT /api/meal-plan failed:', err);
    res.status(500).json({ error: 'Gagal menyimpan rencana menu 7 hari.' });
  }
});

// Shopping List persistence
dapurRouter.get('/shopping-list', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const state = await getKitchenState(kitchenId);
    res.json({ items: state.shoppingList });
  } catch (err) {
    console.error('GET /api/shopping-list failed:', err);
    res.status(500).json({ error: 'Gagal memuat daftar belanja.' });
  }
});

dapurRouter.put('/shopping-list', async (req, res) => {
  try {
    const kitchenId = getKitchenIdFromReq(req);
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const items: ShoppingListItem[] = rawItems
      .slice(0, 200)
      .map((it: Record<string, unknown>, idx: number) => ({
        id: sanitizeString(it?.id, `shop-${Date.now()}-${idx}`, 80),
        name: sanitizeString(it?.name, '', 120),
        checked: Boolean(it?.checked),
        fromRecipe: it?.fromRecipe ? sanitizeString(it.fromRecipe, '', 120) : undefined,
      }))
      .filter((it: ShoppingListItem) => it.name.length > 0);

    const saved = await replaceShoppingList(kitchenId, items);
    res.json({ items: saved });
  } catch (err) {
    console.error('PUT /api/shopping-list failed:', err);
    res.status(500).json({ error: 'Gagal menyimpan daftar belanja.' });
  }
});

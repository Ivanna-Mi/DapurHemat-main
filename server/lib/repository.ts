import type {
  MealPlanDay,
  PantryItem,
  Recipe,
  ShoppingListItem,
  Transaction,
  UserProfile,
} from '../../src/types.ts';
import { getSupabaseClient } from './supabase.ts';

export interface KitchenStatePayload {
  profile: UserProfile | null;
  pantry: PantryItem[];
  transactions: Transaction[];
  recipes: Recipe[];
  mealPlan: MealPlanDay[];
  shoppingList: ShoppingListItem[];
}

interface MemoryStoreEntry {
  profile: UserProfile | null;
  pantry: PantryItem[];
  transactions: Transaction[];
  recipes: Recipe[];
  mealPlan: MealPlanDay[];
  shoppingList: ShoppingListItem[];
}

const memoryStore = new Map<string, MemoryStoreEntry>();

function getMemoryEntry(kitchenId: string): MemoryStoreEntry {
  let entry = memoryStore.get(kitchenId);
  if (!entry) {
    entry = {
      profile: null,
      pantry: [],
      transactions: [],
      recipes: [],
      mealPlan: [],
      shoppingList: [],
    };
    memoryStore.set(kitchenId, entry);
  }
  return entry;
}

export function normalizeKitchenId(raw?: string): string {
  const cleaned = (raw ?? 'default-kitchen')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 64);
  return cleaned || 'default-kitchen';
}

async function ensureSupabaseKitchenProfile(kitchenId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  const { error } = await supabase.from('kitchen_profiles').upsert(
    {
      kitchen_id: kitchenId,
    },
    { onConflict: 'kitchen_id', ignoreDuplicates: true }
  );
  if (error) {
    console.error('Supabase ensureKitchenProfile failed:', error);
    throw new Error('Gagal menyiapkan profil dapur di database.', { cause: error });
  }
}

export async function getKitchenState(
  kitchenId: string
): Promise<KitchenStatePayload> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const entry = getMemoryEntry(kitchenId);
    return {
      profile: entry.profile,
      pantry: entry.pantry,
      transactions: entry.transactions,
      recipes: entry.recipes,
      mealPlan: entry.mealPlan,
      shoppingList: entry.shoppingList,
    };
  }

  try {
    const [
      profileRes,
      pantryRes,
      txRes,
      txItemsRes,
      recipesRes,
      mealPlanRes,
      shoppingRes,
    ] = await Promise.all([
      supabase
        .from('kitchen_profiles')
        .select('*')
        .eq('kitchen_id', kitchenId)
        .maybeSingle(),
      supabase
        .from('pantry_items')
        .select('*')
        .eq('kitchen_id', kitchenId)
        .order('updated_at', { ascending: false }),
      supabase
        .from('transactions')
        .select('*')
        .eq('kitchen_id', kitchenId)
        .order('created_at', { ascending: false }),
      supabase
        .from('transaction_items')
        .select('*')
        .eq('kitchen_id', kitchenId)
        .order('id', { ascending: true }),
      supabase
        .from('recipes')
        .select('*')
        .eq('kitchen_id', kitchenId)
        .order('created_at', { ascending: false }),
      supabase
        .from('meal_plan_days')
        .select('*')
        .eq('kitchen_id', kitchenId)
        .order('day_order', { ascending: true }),
      supabase
        .from('shopping_list_items')
        .select('*')
        .eq('kitchen_id', kitchenId)
        .order('created_at', { ascending: true }),
    ]);

    const firstError =
      profileRes.error ||
      pantryRes.error ||
      txRes.error ||
      txItemsRes.error ||
      recipesRes.error ||
      mealPlanRes.error ||
      shoppingRes.error;

    if (firstError) {
      console.error('Supabase getKitchenState error:', firstError);
      throw new Error('Gagal membaca data dapur dari Supabase.', {
        cause: firstError,
      });
    }

    const profile: UserProfile | null = profileRes.data
      ? {
          name: profileRes.data.name,
          subtitle: profileRes.data.subtitle,
          preferences: Array.isArray(profileRes.data.preferences)
            ? profileRes.data.preferences
            : [],
          allergies: Array.isArray(profileRes.data.allergies)
            ? profileRes.data.allergies
            : [],
          defaultPortions: Number(profileRes.data.default_portions) || 2,
          monthlyBudget: Number(profileRes.data.monthly_budget) || 700000,
          expiryReminder: Boolean(profileRes.data.expiry_reminder),
          planTier: profileRes.data.plan_tier === 'plus' ? 'plus' : 'free',
          scansUsedThisMonth: Number(profileRes.data.scans_used_this_month) || 0,
          freeScanLimit: Number(profileRes.data.free_scan_limit) || 15,
          sharedKitchen:
            profileRes.data.shared_kitchen &&
            typeof profileRes.data.shared_kitchen === 'object' &&
            Object.keys(profileRes.data.shared_kitchen).length > 0
              ? profileRes.data.shared_kitchen
              : {
                  enabled: true,
                  kitchenName: 'Dapur Rani & Bima',
                  inviteCode: 'DAPUR-RANI26',
                  activeMemberName: profileRes.data.name,
                  members: [
                    { id: 'm-1', name: profileRes.data.name, role: 'Pemilik' },
                  ],
                },
        }
      : null;

    const pantry: PantryItem[] = (pantryRes.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      quantity: Number(row.quantity),
      unit: row.unit,
      status: row.status,
      daysLeft: row.days_left === null ? null : Number(row.days_left),
      estimateText: row.estimate_text,
      icon: row.icon,
      category: row.category,
      addedBy: row.added_by ?? undefined,
    }));

    const itemsByTx = new Map<string, Transaction['items']>();
    for (const row of txItemsRes.data ?? []) {
      const list = itemsByTx.get(row.transaction_id) ?? [];
      list.push({
        name: row.name,
        quantity: Number(row.quantity),
        unit: row.unit,
        price: Number(row.price),
        isFood: Boolean(row.is_food),
      });
      itemsByTx.set(row.transaction_id, list);
    }

    const transactions: Transaction[] = (txRes.data ?? []).map((row) => ({
      id: row.id,
      storeName: row.store_name,
      dateLabel: row.date_label,
      isoDate: row.iso_date,
      weekBucket: Number(row.week_bucket) as 1 | 2 | 3 | 4,
      itemCount: Number(row.item_count),
      total: Number(row.total),
      icon: row.icon,
      iconTone: row.icon_tone === 'secondary' ? 'secondary' : 'primary',
      recordedBy: row.recorded_by ?? undefined,
      items: itemsByTx.get(row.id) ?? [],
    }));

    const recipes: Recipe[] = (recipesRes.data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      durationMinutes: Number(row.duration_minutes),
      difficulty: row.difficulty,
      servings: Number(row.servings),
      estimatedCost: Number(row.estimated_cost),
      tags: Array.isArray(row.tags) ? row.tags : ['hemat'],
      imageUrl: row.image_url ?? undefined,
      tipNote: row.tip_note,
      ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
      steps: Array.isArray(row.steps) ? row.steps : [],
      isAiGenerated: Boolean(row.is_ai_generated),
    }));

    const mealPlan: MealPlanDay[] = (mealPlanRes.data ?? []).map((row) => ({
      day: row.day,
      menuTitle: row.menu_title,
      sideDish: row.side_dish,
      estimatedCost: Number(row.estimated_cost),
      usesPantry: row.uses_pantry,
    }));

    const shoppingList: ShoppingListItem[] = (shoppingRes.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      checked: Boolean(row.checked),
      fromRecipe: row.from_recipe ?? undefined,
    }));

    return {
      profile,
      pantry,
      transactions,
      recipes,
      mealPlan,
      shoppingList,
    };
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Gagal ')) {
      throw err;
    }
    console.error('Unexpected error in getKitchenState:', err);
    throw new Error('Terjadi kendala saat mengambil data dapur.', { cause: err });
  }
}

export async function saveProfile(
  kitchenId: string,
  profile: UserProfile
): Promise<UserProfile> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    getMemoryEntry(kitchenId).profile = profile;
    return profile;
  }

  const { error } = await supabase.from('kitchen_profiles').upsert(
    {
      kitchen_id: kitchenId,
      name: profile.name,
      subtitle: profile.subtitle,
      preferences: profile.preferences,
      allergies: profile.allergies,
      default_portions: profile.defaultPortions,
      monthly_budget: profile.monthlyBudget,
      expiry_reminder: profile.expiryReminder,
      plan_tier: profile.planTier,
      scans_used_this_month: profile.scansUsedThisMonth,
      free_scan_limit: profile.freeScanLimit,
      shared_kitchen: profile.sharedKitchen,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'kitchen_id' }
  );

  if (error) {
    console.error('Supabase saveProfile error:', error);
    throw new Error('Gagal menyimpan profil ke Supabase.', { cause: error });
  }
  return profile;
}

export async function upsertPantryItem(
  kitchenId: string,
  item: PantryItem
): Promise<PantryItem> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const entry = getMemoryEntry(kitchenId);
    const idx = entry.pantry.findIndex((p) => p.id === item.id);
    if (idx >= 0) {
      entry.pantry[idx] = item;
    } else {
      entry.pantry.unshift(item);
    }
    return item;
  }

  await ensureSupabaseKitchenProfile(kitchenId);

  const { error } = await supabase.from('pantry_items').upsert(
    {
      id: item.id,
      kitchen_id: kitchenId,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      status: item.status,
      days_left: item.daysLeft,
      estimate_text: item.estimateText,
      icon: item.icon,
      category: item.category ?? 'pantry',
      added_by: item.addedBy ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    console.error('Supabase upsertPantryItem error:', error);
    throw new Error('Gagal menyimpan stok dapur ke Supabase.', { cause: error });
  }
  return item;
}

export async function replaceAllPantryItems(
  kitchenId: string,
  items: PantryItem[]
): Promise<PantryItem[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    getMemoryEntry(kitchenId).pantry = items;
    return items;
  }

  await ensureSupabaseKitchenProfile(kitchenId);

  const { error: deleteErr } = await supabase
    .from('pantry_items')
    .delete()
    .eq('kitchen_id', kitchenId);
  if (deleteErr) {
    console.error('Supabase clear pantry error:', deleteErr);
    throw new Error('Gagal menyinkronkan stok dapur.', { cause: deleteErr });
  }

  if (items.length > 0) {
    const { error: insertErr } = await supabase.from('pantry_items').insert(
      items.map((item) => ({
        id: item.id,
        kitchen_id: kitchenId,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        status: item.status,
        days_left: item.daysLeft,
        estimate_text: item.estimateText,
        icon: item.icon,
        category: item.category ?? 'pantry',
        added_by: item.addedBy ?? null,
        updated_at: new Date().toISOString(),
      }))
    );
    if (insertErr) {
      console.error('Supabase insert pantry batch error:', insertErr);
      throw new Error('Gagal menyimpan daftar stok dapur.', { cause: insertErr });
    }
  }

  return items;
}

export async function deletePantryItem(
  kitchenId: string,
  itemId: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const entry = getMemoryEntry(kitchenId);
    entry.pantry = entry.pantry.filter((p) => p.id !== itemId);
    return;
  }

  const { error } = await supabase
    .from('pantry_items')
    .delete()
    .eq('id', itemId)
    .eq('kitchen_id', kitchenId);

  if (error) {
    console.error('Supabase deletePantryItem error:', error);
    throw new Error('Gagal menghapus bahan dari Supabase.', { cause: error });
  }
}

export async function createTransaction(
  kitchenId: string,
  tx: Transaction
): Promise<Transaction> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const entry = getMemoryEntry(kitchenId);
    entry.transactions = [
      tx,
      ...entry.transactions.filter((existing) => existing.id !== tx.id),
    ];
    return tx;
  }

  await ensureSupabaseKitchenProfile(kitchenId);

  const { error: txErr } = await supabase.from('transactions').upsert(
    {
      id: tx.id,
      kitchen_id: kitchenId,
      store_name: tx.storeName,
      date_label: tx.dateLabel,
      iso_date: tx.isoDate,
      week_bucket: tx.weekBucket,
      item_count: tx.itemCount,
      total: tx.total,
      icon: tx.icon,
      icon_tone: tx.iconTone,
      recorded_by: tx.recordedBy ?? null,
    },
    { onConflict: 'id' }
  );

  if (txErr) {
    console.error('Supabase createTransaction error:', txErr);
    throw new Error('Gagal menyimpan struk transaksi ke Supabase.', {
      cause: txErr,
    });
  }

  await supabase
    .from('transaction_items')
    .delete()
    .eq('transaction_id', tx.id)
    .eq('kitchen_id', kitchenId);

  if (tx.items.length > 0) {
    const { error: itemErr } = await supabase.from('transaction_items').insert(
      tx.items.map((item) => ({
        transaction_id: tx.id,
        kitchen_id: kitchenId,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        price: item.price,
        is_food: item.isFood,
      }))
    );

    if (itemErr) {
      console.error('Supabase createTransaction items error:', itemErr);
      throw new Error('Gagal menyimpan detail barang struk ke Supabase.', {
        cause: itemErr,
      });
    }
  }

  return tx;
}

export async function saveRecipes(
  kitchenId: string,
  recipes: Recipe[]
): Promise<Recipe[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const entry = getMemoryEntry(kitchenId);
    const existingMap = new Map(entry.recipes.map((r) => [r.id, r]));
    recipes.forEach((r) => existingMap.set(r.id, r));
    entry.recipes = Array.from(existingMap.values());
    return recipes;
  }

  await ensureSupabaseKitchenProfile(kitchenId);

  if (recipes.length === 0) return [];

  const { error } = await supabase.from('recipes').upsert(
    recipes.map((r) => ({
      id: r.id,
      kitchen_id: kitchenId,
      title: r.title,
      duration_minutes: r.durationMinutes,
      difficulty: r.difficulty,
      servings: r.servings,
      estimated_cost: r.estimatedCost ?? 15000,
      tags: r.tags,
      image_url: r.imageUrl ?? null,
      tip_note: r.tipNote,
      ingredients: r.ingredients,
      steps: r.steps,
      is_ai_generated: Boolean(r.isAiGenerated),
    })),
    { onConflict: 'id' }
  );

  if (error) {
    console.error('Supabase saveRecipes error:', error);
    throw new Error('Gagal menyimpan resep ke Supabase.', { cause: error });
  }
  return recipes;
}

export async function replaceMealPlan(
  kitchenId: string,
  days: MealPlanDay[]
): Promise<MealPlanDay[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    getMemoryEntry(kitchenId).mealPlan = days;
    return days;
  }

  await ensureSupabaseKitchenProfile(kitchenId);

  const { error: delErr } = await supabase
    .from('meal_plan_days')
    .delete()
    .eq('kitchen_id', kitchenId);
  if (delErr) {
    console.error('Supabase delete meal_plan_days error:', delErr);
    throw new Error('Gagal memperbarui rencana menu.', { cause: delErr });
  }

  if (days.length > 0) {
    const { error: insErr } = await supabase.from('meal_plan_days').insert(
      days.slice(0, 7).map((d, index) => ({
        kitchen_id: kitchenId,
        day_order: index + 1,
        day: d.day,
        menu_title: d.menuTitle,
        side_dish: d.sideDish,
        estimated_cost: d.estimatedCost,
        uses_pantry: d.usesPantry,
      }))
    );
    if (insErr) {
      console.error('Supabase insert meal_plan_days error:', insErr);
      throw new Error('Gagal menyimpan rencana menu 7 hari.', { cause: insErr });
    }
  }

  return days;
}

export async function replaceShoppingList(
  kitchenId: string,
  items: ShoppingListItem[]
): Promise<ShoppingListItem[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    getMemoryEntry(kitchenId).shoppingList = items;
    return items;
  }

  await ensureSupabaseKitchenProfile(kitchenId);

  const { error: delErr } = await supabase
    .from('shopping_list_items')
    .delete()
    .eq('kitchen_id', kitchenId);
  if (delErr) {
    console.error('Supabase delete shopping_list error:', delErr);
    throw new Error('Gagal memperbarui daftar belanja.', { cause: delErr });
  }

  if (items.length > 0) {
    const { error: insErr } = await supabase.from('shopping_list_items').insert(
      items.map((item) => ({
        id: item.id,
        kitchen_id: kitchenId,
        name: item.name,
        checked: item.checked,
        from_recipe: item.fromRecipe ?? null,
      }))
    );
    if (insErr) {
      console.error('Supabase insert shopping_list error:', insErr);
      throw new Error('Gagal menyimpan daftar belanja.', { cause: insErr });
    }
  }

  return items;
}

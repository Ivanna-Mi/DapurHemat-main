import { useMemo, useState } from 'react';
import type { MealPlanDay, PantryItem, Recipe, UserProfile } from '../types';
import { resolveRecipeImageUrl } from '../data/initialData';
import { computeRecipeMatch, formatRupiah } from '../utils/formatters';
import { ImageWithFallback } from '../components/ImageWithFallback';

interface RekomendasiResepScreenProps {
  recipes: Recipe[];
  pantry: PantryItem[];
  profile: UserProfile;
  mealPlan: MealPlanDay[];
  onSelectRecipe: (recipeId: string) => void;
  onAddAiRecipes: (newRecipes: Recipe[]) => void;
  onUpdateMealPlan: (plan: MealPlanDay[]) => void;
  onRequestUpgrade?: (feature: string) => void;
}

type RecipeFilter = 'all' | 'cepat' | 'hemat' | 'vegetarian';
type BudgetFilter = 'all' | 'under15k' | 'under25k';
type ViewMode = 'recipes' | 'meal-plan';

const MAX_MENU_SWAPS = 3;

const AI_THEMES = [
  'Rumahan Nusantara',
  'Tinggi Protein',
  'Diet & Rendah Minyak',
  'Anak Kos Super Hemat',
  'Menu Keluarga Variatif',
] as const;

const DAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

const SIDE_DISH_OPTIONS = [
  { label: 'Tempe Goreng Tepung', cost: 4000 },
  { label: 'Tahu Putih Goreng & Sambal', cost: 4000 },
  { label: 'Kerupuk & Lalap Timun', cost: 3000 },
  { label: 'Telur Ceplok Mini', cost: 4500 },
  { label: 'Pisang Segar Pencuci Mulut', cost: 3500 },
  { label: 'Sambal Tomat Segar', cost: 3000 },
  { label: 'Acar Timun & Bawang', cost: 2500 },
];

function recipeUsesIngredient(recipe: Recipe, pantryItemName: string): boolean {
  const lowerPantry = pantryItemName.toLowerCase();
  return recipe.ingredients.some((ing) => {
    const key = ing.pantryMatchKey.toLowerCase();
    return lowerPantry.includes(key) || key.includes(lowerPantry) || ing.name.toLowerCase().includes(lowerPantry);
  });
}

function buildLocalBudgetMealPlan(
  recipes: Recipe[],
  pantry: PantryItem[],
  weeklyBudget: number,
  selectedIngredients: string[],
  variantOffset = 0
): MealPlanDay[] {
  const availablePantry = pantry.filter((p) => p.status !== 'empty' && p.quantity > 0);
  const dailyCap = Math.max(8000, Math.floor(weeklyBudget / 7));

  // Score every recipe by: selected ingredient match, expiring soon usage, overall pantry match, and budget fit
  const scored = [...recipes]
    .map((recipe) => {
      const match = computeRecipeMatch(recipe, pantry);
      const selectedHits = selectedIngredients.filter((name) =>
        recipeUsesIngredient(recipe, name)
      ).length;
      const baseCost = recipe.estimatedCost ?? 15000;
      const budgetScore = baseCost <= dailyCap ? 30 : Math.max(0, 20 - Math.round((baseCost - dailyCap) / 2000));
      const score =
        selectedHits * 50 +
        (match.usesSoonItem ? 25 : 0) +
        Math.round((match.availableCount / Math.max(match.totalCount, 1)) * 30) +
        budgetScore;
      return { recipe, match, score, baseCost };
    })
    .sort((a, b) => b.score - a.score);

  const pool = scored.length > 0 ? scored : [];
  if (pool.length === 0) return [];

  // Select 7 varied dishes trying to stay within weeklyBudget and rotating with variantOffset
  const usedTitles = new Set<string>();
  let runningCost = 0;
  return DAY_NAMES.map((day, idx) => {
    const remainingDays = 7 - idx;
    const remainingBudget = Math.max(0, weeklyBudget - runningCost);
    const maxAllowedToday = Math.max(8000, Math.floor(remainingBudget / remainingDays));

    const shift = (idx * 2 + variantOffset) % pool.length;
    const rotated = [...pool.slice(shift), ...pool.slice(0, shift)];
    const picked =
      rotated.find((item) => item.baseCost <= maxAllowedToday && !usedTitles.has(item.recipe.title)) ??
      rotated.find((item) => !usedTitles.has(item.recipe.title)) ??
      rotated.find((item) => item.baseCost <= maxAllowedToday) ??
      rotated.reduce((cheapest, cur) =>
        cur.baseCost < cheapest.baseCost ? cur : cheapest
      );
    usedTitles.add(picked.recipe.title);

    const side = SIDE_DISH_OPTIONS[(idx + variantOffset) % SIDE_DISH_OPTIONS.length];
    const includeSideCost = picked.baseCost + side.cost <= maxAllowedToday ? side.cost : 0;
    const estimatedCost = Math.min(
      maxAllowedToday,
      Math.max(7000, picked.baseCost + includeSideCost)
    );
    runningCost += estimatedCost;

    const usedNames = availablePantry
      .filter((p) => recipeUsesIngredient(picked.recipe, p.name))
      .map((p) => p.name);

    const missingSet = new Set(picked.match.missingIngredients.map((m) => m.pantryMatchKey));
    const matchedKeys = picked.recipe.ingredients
      .filter((ing) => !missingSet.has(ing.pantryMatchKey))
      .map((ing) => ing.pantryMatchKey);

    return {
      day,
      menuTitle: picked.recipe.title,
      sideDish: includeSideCost > 0 ? side.label : 'Sambal & lalap stok dapur',
      estimatedCost,
      usesPantry:
        usedNames.length > 0
          ? usedNames.slice(0, 4).join(', ')
          : matchedKeys.slice(0, 3).join(', ') || 'Bumbu dasar dapur',
    };
  });
}

const AI_THEMATIC_MENUS: Record<
  string,
  Array<{ menuTitle: string; sideDish: string; baseCost: number; usesPantry: string }>
> = {
  'Rumahan Nusantara': [
    { menuTitle: 'Nasi Liwet Teri Rice Cooker', sideDish: 'Tempe mendoan & sambal terasi', baseCost: 22000, usesPantry: 'Bawang Merah, Bawang Putih, Garam' },
    { menuTitle: 'Soto Betawi Susu Ringan', sideDish: 'Emping & acar timun wortel', baseCost: 28000, usesPantry: 'Dada Ayam, Tomat, Bawang Merah' },
    { menuTitle: 'Garang Asem Ayam Kampung', sideDish: 'Tahu goreng & lalapan segar', baseCost: 26000, usesPantry: 'Dada Ayam, Tomat Merah, Bawang Putih' },
    { menuTitle: 'Gado-Gado Siram Sayur Segar', sideDish: 'Kerupuk bawang & telur rebus', baseCost: 19000, usesPantry: 'Bayam Hijau, Telur Ayam, Tahu' },
    { menuTitle: 'Ikan Tongkol Suwir Cabai Hijau', sideDish: 'Sayur bening bayam jagung', baseCost: 24000, usesPantry: 'Bawang Merah, Bawang Putih, Tomat' },
    { menuTitle: 'Rawon Daging Hemat Kuwah Hitam', sideDish: 'Tauge pendek & telur asin', baseCost: 30000, usesPantry: 'Bawang Merah, Bawang Putih, Garam' },
    { menuTitle: 'Mangut Lele Kemangi Kuah Santan', sideDish: 'Tempe goreng tepung & lalap', baseCost: 23000, usesPantry: 'Tomat Merah, Bawang Putih, Garam' },
  ],
  'Tinggi Protein': [
    { menuTitle: 'Dada Ayam Panggang Madu Bawang', sideDish: 'Tumis buncis wortel wijen', baseCost: 28000, usesPantry: 'Dada Ayam Fillet, Bawang Putih' },
    { menuTitle: 'Ikan Kembung Pesmol Bumbu Kuning', sideDish: 'Lalapan timun & selada segar', baseCost: 25000, usesPantry: 'Bawang Merah, Tomat Merah, Garam' },
    { menuTitle: 'Rolade Tahu Daging Ayam Kukus', sideDish: 'Sup bening bayam jagung', baseCost: 22000, usesPantry: 'Telur Ayam, Dada Ayam, Bawang Putih' },
    { menuTitle: 'Telur Pindang Kecap & Tahu', sideDish: 'Tumis sawi hijau bawang putih', baseCost: 18000, usesPantry: 'Telur Ayam, Bawang Merah, Garam' },
    { menuTitle: 'Udang/Ayam Tumis Brokoli Tiram', sideDish: 'Nasi merah atau putih hangat', baseCost: 29000, usesPantry: 'Dada Ayam, Bawang Putih, Garam' },
    { menuTitle: 'Pepes Ikan Patin & Tahu Kemangi', sideDish: 'Sayur asem segar rumahan', baseCost: 25000, usesPantry: 'Tomat Merah, Bawang Merah, Bawang Putih' },
    { menuTitle: 'Chicken Teriyaki Rumahan Hemat', sideDish: 'Salad kol wortel saus wijen', baseCost: 27000, usesPantry: 'Dada Ayam Fillet, Bawang Putih' },
  ],
  'Diet & Rendah Minyak': [
    { menuTitle: 'Ayam Kukus Jahe & Daun Bawang', sideDish: 'Brokoli rebus & tomat segar', baseCost: 24000, usesPantry: 'Dada Ayam Fillet, Bawang Putih, Garam' },
    { menuTitle: 'Sup Ikan Kuah Asam Segar', sideDish: 'Nasi hangat porsi sedang', baseCost: 25000, usesPantry: 'Tomat Merah, Bawang Merah, Garam' },
    { menuTitle: 'Pecel Sayur Bumbu Kacang Sangrai', sideDish: 'Tempe panggang & telur rebus', baseCost: 16000, usesPantry: 'Bayam Hijau, Telur Ayam, Bawang Putih' },
    { menuTitle: 'Pepes Tahu Jamur Tanpa Minyak', sideDish: 'Sayur bening bayam tomat', baseCost: 15000, usesPantry: 'Tomat Merah, Bawang Merah, Garam' },
    { menuTitle: 'Soto Ayam Bening Tanpa Santan', sideDish: 'Jeruk nipis & sambal rebus', baseCost: 25000, usesPantry: 'Dada Ayam, Telur Ayam, Bawang Putih' },
    { menuTitle: 'Capcay Kuah Rebus Tinggi Serat', sideDish: 'Pisang ambon pencuci mulut', baseCost: 18000, usesPantry: 'Tomat Merah, Bawang Putih, Pisang Ambon' },
    { menuTitle: 'Shabu Sayur & Dada Ayam Rumahan', sideDish: 'Saus kecap bawang putih', baseCost: 26000, usesPantry: 'Dada Ayam, Bayam Hijau, Bawang Putih' },
  ],
  'Anak Kos Super Hemat': [
    { menuTitle: 'Nasi Telur Pontianak Kecap Bawang', sideDish: 'Timun potong & kerupuk', baseCost: 11000, usesPantry: 'Telur Ayam, Bawang Putih, Garam' },
    { menuTitle: 'Orek Tempe Kering Tahan 3 Hari', sideDish: 'Nasi hangat & sayur bening', baseCost: 13000, usesPantry: 'Bawang Merah, Bawang Putih, Garam' },
    { menuTitle: 'Sarden Tumis Cabai & Tomat', sideDish: 'Tahu putih goreng krispi', baseCost: 16000, usesPantry: 'Tomat Merah, Bawang Merah, Bawang Putih' },
    { menuTitle: 'Bakwan Jagung & Sambal Terasi', sideDish: 'Sayur bayam bening kilat', baseCost: 12000, usesPantry: 'Bayam Hijau, Bawang Putih, Garam' },
    { menuTitle: 'Tahu Gejrot / Tahu Cabai Garam', sideDish: 'Tumis kangkung bawang putih', baseCost: 12000, usesPantry: 'Bawang Putih, Bawang Merah, Garam' },
    { menuTitle: 'Mie Tek-Tek Kuah Telur Sayur', sideDish: 'Acar timun & cabai rawit', baseCost: 13000, usesPantry: 'Telur Ayam, Bayam Hijau, Tomat Merah' },
    { menuTitle: 'Nasi Goreng Magelangan Hemat', sideDish: 'Pisang panggang madu', baseCost: 14000, usesPantry: 'Telur Ayam, Pisang Ambon, Bawang Merah' },
  ],
  'Menu Keluarga Variatif': [
    { menuTitle: 'Semur Ayam Kentang Kecap Manis', sideDish: 'Tumis buncis wortel & kerupuk', baseCost: 28000, usesPantry: 'Dada Ayam, Bawang Merah, Tomat Merah' },
    { menuTitle: 'Sayur Lodeh Labu & Tempe', sideDish: 'Ikan asin/teri goreng & sambal', baseCost: 19000, usesPantry: 'Bawang Merah, Bawang Putih, Garam' },
    { menuTitle: 'Fuyunghai Telur Sayur Saus Asam Manis', sideDish: 'Sup jagung bening hangat', baseCost: 22000, usesPantry: 'Telur Ayam, Tomat Merah, Bawang Putih' },
    { menuTitle: 'Ikan Kembung Goreng Sambal Dabu', sideDish: 'Sayur asem bening segar', baseCost: 26000, usesPantry: 'Tomat Merah, Bawang Merah, Garam' },
    { menuTitle: 'Bakso Tahu Kuah Kaldu Hangat', sideDish: 'Sawi hijau rebus & bawang goreng', baseCost: 21000, usesPantry: 'Bawang Putih, Garam & Kaldu' },
    { menuTitle: 'Ayam Ungkep Goreng Serundeng', sideDish: 'Lalapan & sambal tomat terasi', baseCost: 28000, usesPantry: 'Dada Ayam, Tomat Merah, Bawang Putih' },
    { menuTitle: 'Nasi Uduk Rice Cooker Komplit', sideDish: 'Telur balado & bihun goreng', baseCost: 25000, usesPantry: 'Telur Ayam, Bawang Merah, Garam' },
  ],
};

function buildAiStyleThematicPlan(
  theme: string,
  customPrompt: string,
  weeklyBudget: number,
  currentMealPlan: MealPlanDay[],
  pantry: PantryItem[],
  selectedIngredients: string[]
): MealPlanDay[] {
  const bank = AI_THEMATIC_MENUS[theme] ?? AI_THEMATIC_MENUS['Rumahan Nusantara'];
  const currentTitles = new Set(currentMealPlan.map((d) => d.menuTitle.toLowerCase()));
  const extraMenus = Object.values(AI_THEMATIC_MENUS)
    .flat()
    .filter((m) => !currentTitles.has(m.menuTitle.toLowerCase()));
  const activePantryNames = pantry
    .filter((p) => p.status !== 'empty' && p.quantity > 0)
    .map((p) => p.name);
  const priorityHint =
    selectedIngredients.length > 0
      ? selectedIngredients.slice(0, 2).join(', ')
      : activePantryNames.slice(0, 2).join(', ');
  const customSuffix = customPrompt.trim() ? ` (${customPrompt.trim()})` : '';

  const totalBase = bank.reduce((sum, item) => sum + item.baseCost, 0) || 1;
  const scale = weeklyBudget < totalBase ? weeklyBudget / totalBase : 1;

  return DAY_NAMES.map((day, idx) => {
    const baseItem = bank[idx % bank.length];
    const picked =
      currentTitles.has(baseItem.menuTitle.toLowerCase()) && extraMenus[idx]
        ? extraMenus[idx]
        : baseItem;
    const scaledCost = Math.max(8000, Math.round((picked.baseCost * scale) / 500) * 500);
    return {
      day,
      menuTitle: picked.menuTitle,
      sideDish: `${picked.sideDish}${customSuffix}`,
      estimatedCost: scaledCost,
      usesPantry: priorityHint ? `${picked.usesPantry} · Prioritas: ${priorityHint}` : picked.usesPantry,
    };
  });
}

export function RekomendasiResepScreen({
  recipes,
  pantry,
  profile,
  mealPlan,
  onSelectRecipe,
  onAddAiRecipes,
  onUpdateMealPlan,
  onRequestUpgrade,
}: RekomendasiResepScreenProps) {
  const isPlus = profile.planTier === 'plus';
  const profileWeeklyBudget = Math.round(profile.monthlyBudget / 4);
  const availablePantry = useMemo(
    () => pantry.filter((p) => p.status !== 'empty' && p.quantity > 0),
    [pantry]
  );

  const [viewMode, setViewMode] = useState<ViewMode>('recipes');
  const [filter, setFilter] = useState<RecipeFilter>('all');
  const [budgetFilter, setBudgetFilter] = useState<BudgetFilter>('all');
  const [onlyReadyCook, setOnlyReadyCook] = useState(false);
  const [selectedIngredients, setSelectedIngredients] = useState<string[]>([]);

  // 7-day meal plan budget & ingredient controls
  const [planBudget, setPlanBudget] = useState<number>(profileWeeklyBudget);
  const [planIngredients, setPlanIngredients] = useState<string[]>(() =>
    availablePantry.filter((p) => p.status === 'soon').map((p) => p.name)
  );
  const [planNotice, setPlanNotice] = useState<string | null>(null);
  const [planModeSource, setPlanModeSource] = useState<'local' | 'ai' | null>(null);
  const [planThemeLabel, setPlanThemeLabel] = useState<string>('Rumahan Nusantara');
  const [showAiComposer, setShowAiComposer] = useState(false);
  const [aiTheme, setAiTheme] = useState<string>('Rumahan Nusantara');
  const [aiCustomPrompt, setAiCustomPrompt] = useState<string>('');
  const [localVariant, setLocalVariant] = useState<number>(0);
  const [remainingSwaps, setRemainingSwaps] = useState<number>(MAX_MENU_SWAPS);
  const [rejectedMenus, setRejectedMenus] = useState<string[]>([]);
  const [replacingDay, setReplacingDay] = useState<string | null>(null);
  const [editingSwapDay, setEditingSwapDay] = useState<string | null>(null);
  const [swapReason, setSwapReason] = useState<string>('');

  const [loadingAi, setLoadingAi] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const sortedAndFilteredRecipes = useMemo(() => {
    return recipes
      .map((recipe) => ({
        recipe,
        match: computeRecipeMatch(recipe, pantry),
      }))
      .filter(({ recipe, match }) => {
        if (filter !== 'all' && !recipe.tags.includes(filter)) return false;
        const cost = recipe.estimatedCost ?? 15000;
        if (budgetFilter === 'under15k' && cost > 15000) return false;
        if (budgetFilter === 'under25k' && cost > 25000) return false;
        if (onlyReadyCook && match.missingIngredients.length > 1) return false;
        if (
          selectedIngredients.length > 0 &&
          !selectedIngredients.some((name) => recipeUsesIngredient(recipe, name))
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aSelectedHits = selectedIngredients.filter((n) =>
          recipeUsesIngredient(a.recipe, n)
        ).length;
        const bSelectedHits = selectedIngredients.filter((n) =>
          recipeUsesIngredient(b.recipe, n)
        ).length;
        if (aSelectedHits !== bSelectedHits) return bSelectedHits - aSelectedHits;
        if (a.match.usesSoonItem !== b.match.usesSoonItem) {
          return a.match.usesSoonItem ? -1 : 1;
        }
        const aRatio = a.match.availableCount / Math.max(a.match.totalCount, 1);
        const bRatio = b.match.availableCount / Math.max(b.match.totalCount, 1);
        return bRatio - aRatio;
      });
  }, [recipes, pantry, filter, budgetFilter, onlyReadyCook, selectedIngredients]);

  const weeklyPlanCost = mealPlan.reduce((sum, d) => sum + d.estimatedCost, 0);

  function toggleRecipeIngredient(name: string) {
    setSelectedIngredients((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  }

  function togglePlanIngredient(name: string) {
    setPlanIngredients((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  }

  function handleBuildLocalBudgetPlan() {
    setAiError(null);
    setShowAiComposer(false);
    const nextVariant = localVariant + 1;
    const nextPlan = buildLocalBudgetMealPlan(
      recipes,
      pantry,
      planBudget,
      planIngredients,
      localVariant
    );
    if (nextPlan.length > 0) {
      onUpdateMealPlan(nextPlan);
      setLocalVariant(nextVariant);
      setPlanModeSource('local');
      setRemainingSwaps(MAX_MENU_SWAPS);
      setRejectedMenus([]);
      setEditingSwapDay(null);
      setSwapReason('');
      const totalCost = nextPlan.reduce((s, d) => s + d.estimatedCost, 0);
      setPlanNotice(
        `Mode Stok Lokal (Instan): menu 7 hari disusun dari ${recipes.length} katalog resep dapur sesuai budget ${formatRupiah(planBudget)} (total ${formatRupiah(totalCost)}).`
      );
    }
  }

  async function handleGenerateRecipes() {
    if (!isPlus) {
      onRequestUpgrade?.('Ide Resep AI Personal Tanpa Batas');
      return;
    }
    setLoadingAi(true);
    setAiError(null);
    try {
      const targetPantry =
        selectedIngredients.length > 0
          ? availablePantry.filter((p) => selectedIngredients.includes(p.name))
          : pantry;

      const res = await fetch('/api/suggest-recipes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pantryItems: targetPantry,
          allergies: profile.allergies,
          preferences: profile.preferences,
          portions: profile.defaultPortions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membuat ide resep.');
      }

      if (Array.isArray(data.recipes) && data.recipes.length > 0) {
        const mapped: Recipe[] = data.recipes.map(
          (r: Record<string, unknown>, idx: number) => ({
            id: `ai-recipe-${Date.now()}-${idx}`,
            title: String(r.title || 'Resep Rumahan'),
            durationMinutes: Number(r.durationMinutes) || 20,
            difficulty: String(r.difficulty || 'Mudah'),
            servings: Number(r.servings) || profile.defaultPortions,
            estimatedCost: Math.max(5000, Number(r.estimatedCost) || 18000),
            tags: Array.isArray(r.tags) ? r.tags.map(String) : ['hemat'],
            imageUrl: resolveRecipeImageUrl(String(r.title || '')),
            tipNote: String(r.tipNote || 'Disusun dari isi dapurmu'),
            ingredients: Array.isArray(r.ingredients)
              ? r.ingredients.map((ing: Record<string, unknown>) => ({
                  name: String(ing.name || ''),
                  amountText: String(ing.amountText || ''),
                  pantryMatchKey: String(ing.pantryMatchKey || ing.name || ''),
                }))
              : [],
            steps: Array.isArray(r.steps) ? r.steps.map(String) : [],
            isAiGenerated: true,
          })
        );
        onAddAiRecipes(mapped);
      }
    } catch (err: unknown) {
      setAiError(
        err instanceof Error ? err.message : 'Gagal membuat ide resep baru.'
      );
    } finally {
      setLoadingAi(false);
    }
  }

  async function handleGenerateMealPlanWithAi() {
    if (!isPlus) {
      onRequestUpgrade?.('Rencana Menu 7 Hari AI sesuai Budget');
      return;
    }
    setLoadingPlan(true);
    setAiError(null);
    setPlanNotice(null);
    const currentTitles = mealPlan.map((d) => d.menuTitle);
    try {
      const res = await fetch('/api/meal-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pantryItems: pantry,
          selectedIngredients: planIngredients,
          allergies: profile.allergies,
          preferences: profile.preferences,
          portions: profile.defaultPortions,
          weeklyBudget: planBudget,
          theme: aiTheme,
          customPrompt: aiCustomPrompt,
          avoidMenus: currentTitles,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyusun rencana makan mingguan.');
      }
      if (Array.isArray(data.plan) && data.plan.length > 0) {
        onUpdateMealPlan(
          data.plan.map((item: Record<string, unknown>) => ({
            day: String(item.day || 'Hari'),
            menuTitle: String(item.menuTitle || 'Menu Rumahan'),
            sideDish: String(item.sideDish || ''),
            estimatedCost: Math.max(0, Math.round(Number(item.estimatedCost) || 0)),
            usesPantry: String(item.usesPantry || ''),
          }))
        );
        setPlanModeSource('ai');
        setPlanThemeLabel(aiTheme);
        setShowAiComposer(false);
        setRemainingSwaps(MAX_MENU_SWAPS);
        setRejectedMenus([]);
        setEditingSwapDay(null);
        setSwapReason('');
        setPlanNotice(
          `AI menyusun menu 7 hari tema "${aiTheme}" sesuai target budget ${formatRupiah(planBudget)}.`
        );
      }
    } catch {
      // Distinct AI-thematic fallback when GEMINI_API_KEY isn't configured yet
      const aiFallbackPlan = buildAiStyleThematicPlan(
        aiTheme,
        aiCustomPrompt,
        planBudget,
        mealPlan,
        pantry,
        planIngredients
      );
      onUpdateMealPlan(aiFallbackPlan);
      setPlanModeSource('ai');
      setPlanThemeLabel(aiTheme);
      setShowAiComposer(false);
      setRemainingSwaps(MAX_MENU_SWAPS);
      setRejectedMenus([]);
      setEditingSwapDay(null);
      setSwapReason('');
      setPlanNotice(
        `Simulasi AI (API Gemini belum diisi di .env) · Tema "${aiTheme}": menu disusun berbeda dari katalog stok lokal.`
      );
    } finally {
      setLoadingPlan(false);
    }
  }

  async function handleReplaceDayMenu(dayPlan: MealPlanDay, reasonText = '') {
    if (!isPlus) {
      onRequestUpgrade?.('Rencana Menu 7 Hari AI sesuai Budget');
      return;
    }
    if (remainingSwaps <= 0) {
      setAiError(
        `Kuota ganti menu AI sudah habis (0/${MAX_MENU_SWAPS}). Susun ulang rencana 7 hari untuk mereset kuota.`
      );
      return;
    }

    setReplacingDay(dayPlan.day);
    setAiError(null);
    const avoidMenus = Array.from(
      new Set([
        ...mealPlan.map((d) => d.menuTitle),
        ...rejectedMenus,
        dayPlan.menuTitle,
      ])
    );

    try {
      const res = await fetch('/api/meal-plan/replace-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          day: dayPlan.day,
          currentMenuTitle: dayPlan.menuTitle,
          excludedMenus: avoidMenus,
          reason: reasonText,
          pantryItems: pantry,
          selectedIngredients: planIngredients,
          allergies: profile.allergies,
          preferences: profile.preferences,
          portions: profile.defaultPortions,
          dailyBudget: dayPlan.estimatedCost || Math.round(planBudget / 7),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.item) {
        throw new Error(data.error || 'Gagal mengganti menu harian.');
      }
      const nextItem: MealPlanDay = {
        day: dayPlan.day,
        menuTitle: String(data.item.menuTitle || 'Menu Rumahan Alternatif'),
        sideDish: String(data.item.sideDish || ''),
        estimatedCost: Math.max(0, Math.round(Number(data.item.estimatedCost) || dayPlan.estimatedCost)),
        usesPantry: String(data.item.usesPantry || 'Bumbu dapur'),
      };
      onUpdateMealPlan(
        mealPlan.map((item) => (item.day === dayPlan.day ? nextItem : item))
      );
      setRejectedMenus((prev) => [...prev, dayPlan.menuTitle]);
      const nextQuota = Math.max(0, remainingSwaps - 1);
      setRemainingSwaps(nextQuota);
      setEditingSwapDay(null);
      setSwapReason('');
      setPlanNotice(
        `Menu hari ${dayPlan.day} diganti menjadi ${nextItem.menuTitle}. Sisa kuota ganti menu AI: ${nextQuota}/${MAX_MENU_SWAPS}.`
      );
    } catch {
      // Offline fallback from local recipes excluding disliked & current menus
      const avoidLower = new Set(avoidMenus.map((m) => m.toLowerCase()));
      const candidate =
        recipes.find((r) => !avoidLower.has(r.title.toLowerCase())) ??
        recipes.find((r) => r.title.toLowerCase() !== dayPlan.menuTitle.toLowerCase());
      if (candidate) {
        const used = availablePantry
          .filter((p) => recipeUsesIngredient(candidate, p.name))
          .map((p) => p.name);
        const side = SIDE_DISH_OPTIONS[Math.floor(Math.random() * SIDE_DISH_OPTIONS.length)];
        const nextItem: MealPlanDay = {
          day: dayPlan.day,
          menuTitle: candidate.title,
          sideDish: side.label,
          estimatedCost: Math.max(8000, candidate.estimatedCost ?? dayPlan.estimatedCost),
          usesPantry: used.length > 0 ? used.slice(0, 3).join(', ') : 'Bumbu dapur',
        };
        onUpdateMealPlan(
          mealPlan.map((item) => (item.day === dayPlan.day ? nextItem : item))
        );
        setRejectedMenus((prev) => [...prev, dayPlan.menuTitle]);
        const nextQuota = Math.max(0, remainingSwaps - 1);
        setRemainingSwaps(nextQuota);
        setEditingSwapDay(null);
        setSwapReason('');
        setPlanNotice(
          `Mode hemat otomatis (AI offline): menu ${dayPlan.day} diganti ke ${nextItem.menuTitle}. Sisa kuota: ${nextQuota}/${MAX_MENU_SWAPS}.`
        );
      } else {
        setAiError('Tidak ada alternatif menu lain yang tersedia.');
      }
    } finally {
      setReplacingDay(null);
    }
  }

  return (
    <div className="flex flex-col gap-5 pb-2">
      {/* Heading + View Mode Segmented Switch */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline font-bold text-2xl lg:text-3xl text-primary tracking-tight">
            {viewMode === 'recipes' ? 'Resep dari isi dapurmu' : 'Rencana masak 7 hari'}
          </h1>
          <p className="font-body text-sm text-on-surface-variant">
            {viewMode === 'recipes'
              ? 'Dipilih dari bahan yang tersedia, memprioritaskan bahan yang perlu segera dipakai.'
              : 'Atur budget mingguan dan pilih bahan dapur untuk menyusun menu 7 hari otomatis.'}
          </p>
        </div>

        <div className="grid grid-cols-2 w-full sm:inline-flex sm:w-auto items-center gap-1 p-1 rounded-full bg-surface-container-high border border-outline-variant/60 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('recipes')}
            className={`px-3 sm:px-4 py-2 rounded-full font-label text-xs font-semibold text-center transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'recipes'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            Daftar resep ({recipes.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('meal-plan')}
            className={`px-3 sm:px-4 py-2 rounded-full font-label text-xs font-semibold text-center transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'meal-plan'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            Rencana 7 hari
          </button>
        </div>
      </section>

      {aiError && (
        <div
          role="alert"
          className="rounded-2xl bg-error-container border border-error/30 px-4 py-3 text-sm text-on-error-container flex items-center justify-between gap-3"
        >
          <span>{aiError}</span>
          <button
            type="button"
            onClick={() => setAiError(null)}
            aria-label="Tutup pesan"
            className="p-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      )}

      {viewMode === 'recipes' ? (
        <>
          {/* Filter Panel: Category, Budget & Available Pantry Ingredients */}
          <section
            className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex flex-col gap-3.5"
            aria-label="Filter resep"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'cepat', label: 'Cepat', icon: 'bolt' },
                    { id: 'hemat', label: 'Hemat', icon: 'savings' },
                    { id: 'vegetarian', label: 'Vegetarian', icon: 'eco' },
                  ] as Array<{ id: RecipeFilter; label: string; icon?: string }>
                ).map((chip) => {
                  const active = filter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setFilter(chip.id)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low text-on-surface border border-outline-variant hover:bg-primary-container'
                      }`}
                    >
                      {chip.icon && (
                        <span
                          className={`material-symbols-outlined text-[15px] ${
                            active ? 'text-on-primary' : 'text-primary'
                          }`}
                          aria-hidden="true"
                        >
                          {chip.icon}
                        </span>
                      )}
                      <span>{chip.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={loadingAi}
                onClick={handleGenerateRecipes}
                className="inline-flex items-center justify-center gap-1.5 min-h-9 px-4 rounded-full bg-surface-container-low border border-outline-variant text-primary font-label text-xs font-semibold hover:bg-primary-container transition-colors disabled:opacity-60 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span
                  className={`material-symbols-outlined text-[17px] ${
                    loadingAi ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                >
                  {loadingAi ? 'progress_activity' : isPlus ? 'auto_awesome' : 'lock'}
                </span>
                <span>
                  {loadingAi
                    ? 'Menyusun resep...'
                    : isPlus
                      ? 'Cari ide resep AI'
                      : 'Ide resep AI · Plus'}
                </span>
              </button>
            </div>

            {/* Budget & Pantry Readiness Filters */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline-variant/40">
              <span className="font-label text-xs font-semibold text-on-surface-variant mr-1">
                Filter budget:
              </span>
              {(
                [
                  { id: 'all', label: 'Semua budget' },
                  { id: 'under15k', label: '≤ Rp15rb' },
                  { id: 'under25k', label: '≤ Rp25rb' },
                ] as Array<{ id: BudgetFilter; label: string }>
              ).map((b) => {
                const active = budgetFilter === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBudgetFilter(b.id)}
                    aria-pressed={active}
                    className={`min-h-8 px-3 py-1 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                      active
                        ? 'bg-secondary-container text-on-secondary-container border border-oranye-tomat/40'
                        : 'bg-surface-container-low text-on-surface-variant border border-outline-variant/70 hover:text-on-surface'
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setOnlyReadyCook((prev) => !prev)}
                aria-pressed={onlyReadyCook}
                className={`inline-flex items-center gap-1 min-h-8 px-3 py-1 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  onlyReadyCook
                    ? 'bg-primary-container text-on-primary-container border border-primary/30'
                    : 'bg-surface-container-low text-on-surface-variant border border-outline-variant/70 hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  check_circle
                </span>
                <span>Siap dimasak</span>
              </button>
            </div>

            {/* Available Pantry Ingredient Filter */}
            {availablePantry.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/40">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    Filter bahan di dapurmu ({availablePantry.length} tersedia):
                  </span>
                  {selectedIngredients.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedIngredients([])}
                      className="font-label text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Reset ({selectedIngredients.length})
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {availablePantry.map((item) => {
                    const active = selectedIngredients.includes(item.name);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleRecipeIngredient(item.name)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1 min-h-8 px-3 py-1 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low text-on-surface border border-outline-variant/70 hover:bg-primary-container/50'
                        }`}
                      >
                        <span>{item.name}</span>
                        {item.status === 'soon' && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              active ? 'bg-warning' : 'bg-oranye-tomat'
                            }`}
                            aria-label="Segera habis"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Recipe Cards */}
          {sortedAndFilteredRecipes.length === 0 ? (
            <div className="bg-surface-container rounded-[20px] p-8 border border-outline-variant/60 text-center flex flex-col items-center gap-3">
              <span className="material-symbols-outlined text-[32px] text-primary" aria-hidden="true">
                soup_kitchen
              </span>
              <p className="font-title font-semibold text-base text-on-surface">
                Belum ada resep yang cocok dengan filter ini
              </p>
              <p className="font-body text-xs text-on-surface-variant max-w-md">
                Coba longgarkan batas budget atau pilih bahan dapur lain, atau klik "Cari ide resep AI".
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setBudgetFilter('all');
                  setOnlyReadyCook(false);
                  setSelectedIngredients([]);
                }}
                className="min-h-10 px-5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold cursor-pointer"
              >
                Tampilkan semua resep
              </button>
            </div>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {sortedAndFilteredRecipes.map(({ recipe, match }) => {
                const missingNames = match.missingIngredients
                  .map((m) => m.pantryMatchKey)
                  .map((k) => k.charAt(0).toUpperCase() + k.slice(1))
                  .join(', ');

                return (
                  <article
                    key={recipe.id}
                    className="bg-surface-container rounded-[20px] overflow-hidden border border-outline-variant/60 shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <ImageWithFallback
                        src={recipe.imageUrl || resolveRecipeImageUrl(recipe.title)}
                        alt={recipe.title}
                        className="w-full h-48 object-cover"
                        fallbackIcon="skillet"
                        fallbackLabel={recipe.title}
                      />
                      <div className="p-4 flex flex-col gap-3">
                        <header className="flex items-start justify-between gap-2">
                          <div>
                            <h2 className="font-title font-semibold text-base text-on-surface">
                              {recipe.title}
                            </h2>
                            <p className="font-body text-xs text-on-surface-variant mt-1 tabular-nums">
                              {recipe.durationMinutes} menit · {recipe.difficulty} · Est.{' '}
                              {formatRupiah(recipe.estimatedCost ?? 15000)}
                            </p>
                          </div>
                          <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium tabular-nums shrink-0">
                            {match.availableCount}/{match.totalCount} bahan
                          </span>
                        </header>

                        {match.missingIngredients.length > 0 ? (
                          <div className="flex items-center gap-1.5 text-on-secondary-container bg-secondary-container/70 px-3 py-1.5 rounded-xl">
                            <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">
                              shopping_bag
                            </span>
                            <span className="font-body text-xs">
                              Belum tersedia: {missingNames}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-on-primary-container bg-primary-container/70 px-3 py-1.5 rounded-xl">
                            <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">
                              check_circle
                            </span>
                            <span className="font-body text-xs">
                              Semua bahan tersedia di dapur
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <footer className="px-4 pb-4 pt-1">
                      <button
                        type="button"
                        onClick={() => onSelectRecipe(recipe.id)}
                        className="w-full inline-flex items-center justify-center min-h-12 px-5 rounded-full bg-primary text-on-primary font-label text-[15px] font-semibold hover:opacity-95 cursor-pointer"
                      >
                        Lihat resep
                      </button>
                    </footer>
                  </article>
                );
              })}
            </section>
          )}
        </>
      ) : (
        /* 7-Day Weekly Meal Plan View with Budget & Pantry Controls */
        <section className="flex flex-col gap-4">
          <div className="bg-surface-container rounded-[20px] p-4 sm:p-5 border border-outline-variant/60 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs text-on-surface-variant">
                    Estimasi total menu 7 hari ({profile.defaultPortions} porsi)
                  </p>
                  {planModeSource && (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold ${
                        planModeSource === 'ai'
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-primary-container text-on-primary-container'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                        {planModeSource === 'ai' ? 'auto_awesome' : 'inventory_2'}
                      </span>
                      {planModeSource === 'ai'
                        ? `Mode AI · Tema: ${planThemeLabel}`
                        : 'Mode Stok Lokal · Instan'}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-baseline gap-2 mt-0.5">
                  <p className="font-numeric font-bold text-2xl text-primary tabular-nums">
                    {formatRupiah(weeklyPlanCost)}
                  </p>
                  <span
                    className={`text-xs font-medium tabular-nums ${
                      weeklyPlanCost <= planBudget ? 'text-primary' : 'text-error'
                    }`}
                  >
                    / target {formatRupiah(planBudget)} per minggu
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
                <button
                  type="button"
                  onClick={handleBuildLocalBudgetPlan}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-full bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    inventory_2
                  </span>
                  <span>Susun dari Stok (Instan)</span>
                </button>
                <button
                  type="button"
                  disabled={loadingPlan}
                  onClick={() => {
                    if (!isPlus) {
                      onRequestUpgrade?.('Rencana Menu 7 Hari AI sesuai Budget');
                      return;
                    }
                    setShowAiComposer((prev) => !prev);
                  }}
                  aria-expanded={showAiComposer}
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-full font-label text-[13px] font-semibold disabled:opacity-60 cursor-pointer shrink-0 whitespace-nowrap transition-colors ${
                    showAiComposer
                      ? 'bg-oranye-tomat text-on-oranye-tomat'
                      : 'bg-secondary-container text-on-secondary-container border border-oranye-tomat/40 hover:bg-oranye-tomat/15'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      loadingPlan ? 'animate-spin' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {loadingPlan ? 'progress_activity' : isPlus ? 'auto_awesome' : 'lock'}
                  </span>
                  <span>
                    {loadingPlan
                      ? 'Menyusun...'
                      : isPlus
                        ? 'Susun dengan AI'
                        : 'Susun dengan AI · Plus'}
                  </span>
                </button>
              </div>
            </div>

            {showAiComposer && isPlus && (
              <div className="rounded-2xl bg-secondary-container/45 border border-oranye-tomat/35 p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-on-secondary-container">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      auto_awesome
                    </span>
                    <span className="font-title font-semibold text-sm">
                      Personalisasi Menu AI (Tema &amp; Catatan Khusus)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAiComposer(false)}
                    className="text-xs font-label font-medium text-on-surface-variant hover:text-on-surface cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    Pilih tema masakan AI:
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {AI_THEMES.map((theme) => {
                      const active = aiTheme === theme;
                      return (
                        <button
                          key={theme}
                          type="button"
                          onClick={() => setAiTheme(theme)}
                          aria-pressed={active}
                          className={`min-h-8 px-3 py-1 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-oranye-tomat text-on-oranye-tomat'
                              : 'bg-surface-container-lowest text-on-surface border border-outline-variant/70 hover:bg-secondary-container'
                          }`}
                        >
                          {theme}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={aiCustomPrompt}
                    onChange={(e) => setAiCustomPrompt(e.target.value)}
                    placeholder="Catatan khusus (opsional, mis. kurangi gorengan, banyak sayur kuah)"
                    className="flex-1 rounded-xl bg-surface-container-lowest border border-outline-variant px-3 py-2 text-base sm:text-xs text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-oranye-tomat"
                  />
                  <button
                    type="button"
                    disabled={loadingPlan}
                    onClick={handleGenerateMealPlanWithAi}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-10 px-4 rounded-full bg-oranye-tomat text-on-oranye-tomat font-label text-xs font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      auto_awesome
                    </span>
                    <span>{loadingPlan ? 'Menyusun...' : 'Generate 7 Hari dengan AI'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Weekly Budget Controls */}
            <div className="flex flex-col gap-2.5 pt-3 border-t border-outline-variant/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-xs font-semibold text-on-surface-variant">
                  Filter target budget mingguan:
                </span>
                <div className="flex items-center gap-2">
                  <label htmlFor="weekly-budget-input" className="text-xs text-on-surface-variant">
                    Custom (Rp):
                  </label>
                  <input
                    id="weekly-budget-input"
                    type="number"
                    min={50000}
                    step={10000}
                    value={planBudget}
                    onChange={(e) => setPlanBudget(Math.max(50000, Number(e.target.value) || 50000))}
                    className="w-28 px-3 py-1.5 rounded-xl bg-surface-container-low border border-outline-variant text-xs font-numeric font-semibold text-on-surface tabular-nums"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { label: 'Rp100rb / mg', value: 100000 },
                  { label: 'Rp150rb / mg', value: 150000 },
                  { label: 'Rp200rb / mg', value: 200000 },
                  { label: `Sesuai profil (${formatRupiah(profileWeeklyBudget)})`, value: profileWeeklyBudget },
                ].map((preset) => {
                  const active = planBudget === preset.value;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPlanBudget(preset.value)}
                      aria-pressed={active}
                      className={`min-h-8 px-3 py-1 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                        active
                          ? 'bg-secondary-container text-on-secondary-container border border-oranye-tomat/40'
                          : 'bg-surface-container-low text-on-surface-variant border border-outline-variant/70 hover:text-on-surface'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pantry Ingredients Picker for 7-Day Planner */}
            {availablePantry.length > 0 && (
              <div className="flex flex-col gap-2 pt-3 border-t border-outline-variant/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    Prioritaskan bahan dari dapurmu ({planIngredients.length} dipilih):
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setPlanIngredients(availablePantry.map((p) => p.name))}
                      className="font-label text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Pilih semua
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPlanIngredients(
                          availablePantry.filter((p) => p.status === 'soon').map((p) => p.name)
                        )
                      }
                      className="font-label text-xs font-semibold text-oranye-tomat hover:underline cursor-pointer"
                    >
                      Yang segera habis
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {availablePantry.map((item) => {
                    const active = planIngredients.includes(item.name);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => togglePlanIngredient(item.name)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1 min-h-8 px-3 py-1 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low text-on-surface border border-outline-variant/70 hover:bg-primary-container/50'
                        }`}
                      >
                        <span>{item.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-container-low/80 border border-outline-variant/50 px-3.5 py-2 text-xs">
              <span className="text-on-surface-variant">
                Tidak cocok dengan salah satu menu? Ganti menu harian dengan AI.
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label font-semibold ${
                  remainingSwaps > 0
                    ? 'bg-primary-container text-on-primary-container'
                    : 'bg-error-container text-on-error-container'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  autorenew
                </span>
                Sisa ganti menu: {remainingSwaps}/{MAX_MENU_SWAPS}
              </span>
            </div>

            {planNotice && (
              <div className="rounded-xl bg-primary-container/70 px-3.5 py-2 text-xs text-on-primary-container font-medium flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  check_circle
                </span>
                <span>{planNotice}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mealPlan.map((dayPlan) => {
              const matchingRecipe = recipes.find(
                (r) =>
                  r.title.toLowerCase().includes(dayPlan.menuTitle.toLowerCase()) ||
                  dayPlan.menuTitle.toLowerCase().includes(r.title.toLowerCase())
              );
              return (
                <article
                  key={dayPlan.day}
                  className="bg-surface-container rounded-[20px] overflow-hidden border border-outline-variant/60 shadow-sm flex flex-col justify-between"
                >
                  <div className="flex gap-3 sm:gap-3.5 p-3.5 sm:p-4">
                    <ImageWithFallback
                      src={matchingRecipe?.imageUrl || resolveRecipeImageUrl(dayPlan.menuTitle)}
                      alt={dayPlan.menuTitle}
                      className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl object-cover shrink-0"
                      fallbackIcon="skillet"
                    />
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-primary">
                          {dayPlan.day}
                        </span>
                        <span className="font-numeric font-semibold text-sm text-primary tabular-nums shrink-0">
                          {formatRupiah(dayPlan.estimatedCost)}
                        </span>
                      </div>
                      <h2 className="font-title font-semibold text-sm sm:text-base text-on-surface leading-snug">
                        {dayPlan.menuTitle}
                      </h2>
                      {dayPlan.sideDish && (
                        <p className="text-xs text-on-surface-variant line-clamp-2">
                          Pendamping: {dayPlan.sideDish}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3.5 sm:px-4 py-2.5 bg-surface-container-low/60 border-t border-outline-variant/40 text-xs">
                    <span className="text-on-surface-variant line-clamp-1">
                      Pakai stok: {dayPlan.usesPantry}
                    </span>
                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={remainingSwaps <= 0 || replacingDay !== null}
                        onClick={() => {
                          if (editingSwapDay === dayPlan.day) {
                            setEditingSwapDay(null);
                            setSwapReason('');
                          } else {
                            setEditingSwapDay(dayPlan.day);
                            setSwapReason('');
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1 min-h-8 px-3 rounded-full bg-secondary-container/70 font-label font-semibold text-oranye-tomat hover:bg-secondary-container disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                          swap_horiz
                        </span>
                        {replacingDay === dayPlan.day ? 'Mengganti...' : 'Ganti menu'}
                      </button>
                      {matchingRecipe && (
                        <button
                          type="button"
                          onClick={() => onSelectRecipe(matchingRecipe.id)}
                          className="inline-flex items-center justify-center min-h-8 px-3 rounded-full bg-primary-container/70 font-label font-semibold text-primary hover:bg-primary-container cursor-pointer"
                        >
                          Buka resep
                        </button>
                      )}
                    </div>
                  </div>

                  {editingSwapDay === dayPlan.day && (
                    <div className="px-3.5 sm:px-4 py-3 bg-surface-container-high/50 border-t border-outline-variant/40 flex flex-col gap-2">
                      <input
                        type="text"
                        value={swapReason}
                        onChange={(e) => setSwapReason(e.target.value)}
                        placeholder="Alasan (opsional, mis. tidak suka ikan / bosan ayam)"
                        className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant px-3 py-1.5 text-base sm:text-xs text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-primary"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSwapDay(null);
                            setSwapReason('');
                          }}
                          className="px-3 py-1 rounded-full text-xs font-label font-medium text-on-surface-variant hover:bg-surface-container-highest cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={remainingSwaps <= 0 || replacingDay !== null}
                          onClick={() => handleReplaceDayMenu(dayPlan, swapReason)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-oranye-tomat text-on-oranye-tomat text-xs font-label font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            auto_awesome
                          </span>
                          {replacingDay === dayPlan.day
                            ? 'Membuat...'
                            : `Generate AI (${remainingSwaps}x)`}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

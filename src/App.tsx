import { useEffect, useState } from 'react';
import {
  INITIAL_MEAL_PLAN,
  INITIAL_PANTRY,
  INITIAL_PROFILE,
  INITIAL_RECIPES,
  INITIAL_TRANSACTIONS,
  SAMPLE_SCAN_DRAFT,
} from './data/initialData';
import type {
  MealPlanDay,
  PantryItem,
  PantryStatus,
  Recipe,
  ScanDraft,
  ScreenId,
  ShoppingListItem,
  Transaction,
  UserProfile,
} from './types';
import { getEstimateTextFromDays, inferCategoryForIngredient } from './utils/formatters';
import {
  deletePantryItemOnBackend,
  fetchRemoteKitchenState,
  syncAllPantryToBackend,
  syncMealPlanToBackend,
  syncPantryItemToBackend,
  syncProfileToBackend,
  syncRecipesToBackend,
  syncShoppingListToBackend,
  syncTransactionToBackend,
  type AuthResponse,
  type AuthUser,
} from './services/api';
import { AppShell } from './components/AppShell';
import { ShoppingListModal } from './components/ShoppingListModal';
import { PremiumUpgradeModal } from './components/PremiumUpgradeModal';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { BerandaScreen } from './screens/BerandaScreen';
import { ScanStrukScreen } from './screens/ScanStrukScreen';
import { HasilScanScreen } from './screens/HasilScanScreen';
import { DapurScreen } from './screens/DapurScreen';
import { RekomendasiResepScreen } from './screens/RekomendasiResepScreen';
import { DetailResepScreen } from './screens/DetailResepScreen';
import { RiwayatScreen } from './screens/RiwayatScreen';
import { ProfilScreen } from './screens/ProfilScreen';

const STORAGE_KEY = 'dapurhemat_state_v1';

interface PersistedState {
  screen: ScreenId;
  profile: UserProfile;
  pantry: PantryItem[];
  recipes: Recipe[];
  mealPlan: MealPlanDay[];
  transactions: Transaction[];
  shoppingList: ShoppingListItem[];
  bookmarkedRecipeIds: string[];
  selectedRecipeId: string;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const savedRecipes = parsed.recipes ?? [];
      const initialMap = new Map(INITIAL_RECIPES.map((r) => [r.id, r]));
      const hydratedSavedRecipes = savedRecipes.map((r) => {
        const base = initialMap.get(r.id);
        if (!base) return r;
        return {
          ...r,
          imageUrl: r.imageUrl ?? base.imageUrl,
          estimatedCost: r.estimatedCost ?? base.estimatedCost,
          tags: r.tags?.length ? r.tags : base.tags,
        };
      });
      const savedIds = new Set(hydratedSavedRecipes.map((r) => r.id));
      const mergedRecipes =
        hydratedSavedRecipes.length > 0
          ? [...hydratedSavedRecipes, ...INITIAL_RECIPES.filter((r) => !savedIds.has(r.id))]
          : INITIAL_RECIPES;

      const mergedProfile: UserProfile = {
        ...INITIAL_PROFILE,
        ...(parsed.profile ?? {}),
        sharedKitchen: {
          ...INITIAL_PROFILE.sharedKitchen,
          ...(parsed.profile?.sharedKitchen ?? {}),
        },
      };

      return {
        screen: parsed.screen ?? 'onboarding',
        profile: mergedProfile,
        pantry: parsed.pantry ?? INITIAL_PANTRY,
        recipes: mergedRecipes,
        mealPlan: parsed.mealPlan ?? INITIAL_MEAL_PLAN,
        transactions: parsed.transactions ?? INITIAL_TRANSACTIONS,
        shoppingList: parsed.shoppingList ?? [],
        bookmarkedRecipeIds: parsed.bookmarkedRecipeIds ?? [],
        selectedRecipeId: parsed.selectedRecipeId ?? INITIAL_RECIPES[0].id,
      };
    }
  } catch {
    // Ignore storage parse failure and fall back to defaults
  }

  return {
    screen: 'onboarding',
    profile: INITIAL_PROFILE,
    pantry: INITIAL_PANTRY,
    recipes: INITIAL_RECIPES,
    mealPlan: INITIAL_MEAL_PLAN,
    transactions: INITIAL_TRANSACTIONS,
    shoppingList: [],
    bookmarkedRecipeIds: [],
    selectedRecipeId: INITIAL_RECIPES[0].id,
  };
}

export default function App() {
  const [initial] = useState<PersistedState>(loadInitialState);

  // Session token is kept strictly in memory (never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  // Always start on onboarding/login gate until authenticated
  const [screen, setScreen] = useState<ScreenId>('onboarding');
  const [profile, setProfile] = useState<UserProfile>(initial.profile);
  const [pantry, setPantry] = useState<PantryItem[]>(initial.pantry);
  const [recipes, setRecipes] = useState<Recipe[]>(initial.recipes);
  const [mealPlan, setMealPlan] = useState<MealPlanDay[]>(initial.mealPlan);
  const [transactions, setTransactions] = useState<Transaction[]>(initial.transactions);
  const [shoppingList, setShoppingList] = useState<ShoppingListItem[]>(initial.shoppingList);
  const [bookmarkedRecipeIds, setBookmarkedRecipeIds] = useState<string[]>(
    initial.bookmarkedRecipeIds
  );
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(initial.selectedRecipeId);

  const [scanDraft, setScanDraft] = useState<ScanDraft>(SAMPLE_SCAN_DRAFT);
  const [showShoppingModal, setShowShoppingModal] = useState(false);
  const [premiumModal, setPremiumModal] = useState<{
    open: boolean;
    feature: string | null;
  }>({ open: false, feature: null });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const kitchenId =
    authUser?.kitchenId ||
    profile.sharedKitchen.inviteCode?.trim().toLowerCase() ||
    'default-kitchen';

  // Hydrate from Express + Supabase backend if records already exist there
  useEffect(() => {
    let active = true;
    fetchRemoteKitchenState(kitchenId).then((remote) => {
      if (!active || !remote) return;
      if (remote.profile) {
        setProfile(remote.profile);
      }
      if (remote.pantry.length > 0) {
        setPantry(remote.pantry);
      }
      if (remote.transactions.length > 0) {
        setTransactions(remote.transactions);
      }
      if (remote.recipes.length > 0) {
        setRecipes((prev) => {
          const remoteIds = new Set(remote.recipes.map((r) => r.id));
          return [...remote.recipes, ...prev.filter((r) => !remoteIds.has(r.id))];
        });
      }
      if (remote.mealPlan.length > 0) {
        setMealPlan(remote.mealPlan);
      }
      if (remote.shoppingList.length > 0) {
        setShoppingList(remote.shoppingList);
      }
    });
    return () => {
      active = false;
    };
  }, [kitchenId]);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        screen,
        profile,
        pantry,
        recipes,
        mealPlan,
        transactions,
        shoppingList,
        bookmarkedRecipeIds,
        selectedRecipeId,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    screen,
    profile,
    pantry,
    recipes,
    mealPlan,
    transactions,
    shoppingList,
    bookmarkedRecipeIds,
    selectedRecipeId,
  ]);

  function showToast(msg: string) {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }

  function openUpgradeModal(feature?: string) {
    setPremiumModal({ open: true, feature: feature ?? null });
  }

  function handleTogglePlan(nextTier: 'free' | 'plus') {
    const updated: UserProfile = { ...profile, planTier: nextTier };
    setProfile(updated);
    void syncProfileToBackend(kitchenId, updated);
    showToast(
      nextTier === 'plus'
        ? 'DapurHemat+ aktif! Semua fitur premium terbuka.'
        : 'Beralih kembali ke Paket Gratis.'
    );
  }

  function handleAuthenticated(auth: AuthResponse) {
    setAuthToken(auth.token);
    setAuthUser(auth.user);
    setProfile((prev) => ({
      ...prev,
      name: auth.user.name || prev.name,
      sharedKitchen: {
        ...prev.sharedKitchen,
        inviteCode: auth.user.kitchenId.toUpperCase(),
        activeMemberName: auth.user.name || prev.sharedKitchen.activeMemberName,
      },
    }));
    showToast(
      auth.user.isGuest
        ? `Selamat mencoba DapurHemat, ${auth.user.name}!`
        : `Selamat datang kembali, ${auth.user.name}!`
    );
    navigateTo('beranda');
  }

  function handleLogout() {
    setAuthToken(null);
    setAuthUser(null);
    showToast('Kamu sudah keluar dari akun.');
    navigateTo('onboarding');
  }

  function navigateTo(nextScreen: ScreenId) {
    setScreen(nextScreen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSaveScan(finalDraft: ScanDraft) {
    const total = finalDraft.items.reduce((sum, item) => sum + item.price, 0);
    const activeFirstName =
      profile.sharedKitchen.activeMemberName.split(' ')[0] || 'Rani';
    const newTx: Transaction = {
      id: `tx-${Date.now()}`,
      storeName: finalDraft.storeName,
      dateLabel: finalDraft.dateLabel,
      isoDate: '2026-11-28',
      weekBucket: 4,
      itemCount: finalDraft.items.length,
      total,
      icon: 'storefront',
      iconTone: 'primary',
      recordedBy: profile.sharedKitchen.enabled ? activeFirstName : undefined,
      items: finalDraft.items.map((it) => ({
        name: it.name,
        quantity: it.quantity,
        unit: it.unit,
        price: it.price,
        isFood: it.isFood,
      })),
    };

    setTransactions((prev) => [newTx, ...prev]);
    void syncTransactionToBackend(kitchenId, newTx);

    const foodItems = finalDraft.items.filter((it) => it.isFood);
    if (foodItems.length > 0) {
      setPantry((prev) => {
        const next = [...prev];
        for (const food of foodItems) {
          const existingIdx = next.findIndex(
            (p) => p.name.toLowerCase() === food.name.toLowerCase()
          );
          const nextStatus: PantryStatus = food.estimatedDays <= 2 ? 'soon' : 'fresh';
          if (existingIdx >= 0) {
            const existing = next[existingIdx];
            const combinedQty =
              existing.status === 'empty'
                ? food.quantity
                : existing.quantity + food.quantity;
            next[existingIdx] = {
              ...existing,
              quantity: combinedQty,
              unit: food.unit || existing.unit,
              status: nextStatus,
              daysLeft: food.estimatedDays,
              estimateText: getEstimateTextFromDays(food.estimatedDays, nextStatus),
              category: food.category ?? existing.category ?? inferCategoryForIngredient(food.name),
              addedBy: profile.sharedKitchen.enabled ? activeFirstName : existing.addedBy,
            };
          } else {
            next.unshift({
              id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: food.name,
              quantity: food.quantity,
              unit: food.unit,
              status: nextStatus,
              daysLeft: food.estimatedDays,
              estimateText: getEstimateTextFromDays(food.estimatedDays, nextStatus),
              icon: food.icon,
              category: food.category ?? inferCategoryForIngredient(food.name),
              addedBy: profile.sharedKitchen.enabled ? activeFirstName : undefined,
            });
          }
        }
        void syncAllPantryToBackend(kitchenId, next);
        return next;
      });
    }

    showToast(
      `Belanja ${finalDraft.storeName} tersimpan (${foodItems.length} bahan masuk dapur)`
    );
    navigateTo('dapur');
  }

  function handleSelectRecipe(recipeId: string) {
    setSelectedRecipeId(recipeId);
    navigateTo('detail-resep');
  }

  function handleCookRecipe(recipe: Recipe) {
    setPantry((prev) => {
      const next = prev.map((item) => {
        const used = recipe.ingredients.some((ing) =>
          item.name.toLowerCase().includes(ing.pantryMatchKey.toLowerCase())
        );
        if (!used || item.status === 'empty') return item;
        const nextQty = Math.max(0, Number((item.quantity - 1).toFixed(1)));
        if (nextQty <= 0) {
          return {
            ...item,
            quantity: 0,
            status: 'empty' as PantryStatus,
            daysLeft: null,
            estimateText: 'Habis · perlu beli lagi',
          };
        }
        return { ...item, quantity: nextQty };
      });
      void syncAllPantryToBackend(kitchenId, next);
      return next;
    });
    showToast(`Selamat memasak ${recipe.title}!`);
  }

  function handleAddMissingToShoppingList(names: string[], recipeTitle: string) {
    setShoppingList((prev) => {
      const next = [...prev];
      for (const name of names) {
        const already = next.some(
          (i) => i.name.toLowerCase() === name.toLowerCase() && !i.checked
        );
        if (!already) {
          next.push({
            id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name,
            checked: false,
            fromRecipe: recipeTitle,
          });
        }
      }
      void syncShoppingListToBackend(kitchenId, next);
      return next;
    });
  }

  function handleResetDemo() {
    setProfile(INITIAL_PROFILE);
    setPantry(INITIAL_PANTRY);
    setRecipes(INITIAL_RECIPES);
    setMealPlan(INITIAL_MEAL_PLAN);
    setTransactions(INITIAL_TRANSACTIONS);
    setShoppingList([]);
    setBookmarkedRecipeIds([]);
    showToast('Data dapur dikembalikan ke contoh awal');
  }

  const activeRecipe =
    recipes.find((r) => r.id === selectedRecipeId) ?? recipes[0];

  const activeShoppingCount = shoppingList.filter((i) => !i.checked).length;

  const activeScreen: ScreenId = authToken ? screen : 'onboarding';

  return (
    <>
      {activeScreen === 'onboarding' && (
        <OnboardingScreen
          userName={profile.name}
          onAuthenticated={handleAuthenticated}
        />
      )}

      {activeScreen === 'scan' && (
        <ScanStrukScreen
          profile={profile}
          onBack={() => navigateTo('beranda')}
          onSaveManual={handleSaveScan}
          onUpgradePlus={() => openUpgradeModal('Scan Struk AI Tanpa Batas')}
          onScanComplete={(draft, usedAiScan) => {
            if (usedAiScan) {
              setProfile((prev) => ({
                ...prev,
                scansUsedThisMonth: prev.scansUsedThisMonth + 1,
              }));
            }
            setScanDraft(draft);
            navigateTo('hasil-scan');
          }}
        />
      )}

      {activeScreen === 'hasil-scan' && (
        <HasilScanScreen
          draft={scanDraft}
          onBack={() => navigateTo('scan')}
          onSave={handleSaveScan}
        />
      )}

      {activeScreen !== 'onboarding' &&
        activeScreen !== 'scan' &&
        activeScreen !== 'hasil-scan' && (
        <AppShell
          activeTab={
            activeScreen === 'resep' || activeScreen === 'detail-resep'
              ? 'dapur'
              : activeScreen
          }
          onNavigate={navigateTo}
          userName={profile.name}
          shoppingCount={activeShoppingCount}
          onOpenShoppingList={() => setShowShoppingModal(true)}
          contextualBack={
            activeScreen === 'resep'
              ? {
                  label: 'Kembali ke Dapur',
                  title: 'Rekomendasi resep',
                  onBack: () => navigateTo('dapur'),
                }
              : activeScreen === 'detail-resep'
                ? {
                    label: 'Kembali ke Rekomendasi Resep',
                    title: 'Detail resep',
                    onBack: () => navigateTo('resep'),
                  }
                : undefined
          }
        >
          {activeScreen === 'beranda' && (
            <BerandaScreen
              profile={profile}
              pantry={pantry}
              recipes={recipes}
              transactions={transactions}
              onNavigate={navigateTo}
              onSelectRecipe={handleSelectRecipe}
            />
          )}

          {activeScreen === 'dapur' && (
            <DapurScreen
              pantry={pantry}
              sharedKitchen={profile.sharedKitchen}
              onAddPantryItem={(item) => {
                setPantry((prev) => [item, ...prev]);
                void syncPantryItemToBackend(kitchenId, item);
                showToast(`${item.name} ditambahkan ke dapur`);
              }}
              onUpdatePantryItem={(updated) => {
                setPantry((prev) =>
                  prev.map((it) => (it.id === updated.id ? updated : it))
                );
                void syncPantryItemToBackend(kitchenId, updated);
                showToast(`Stok ${updated.name} diperbarui`);
              }}
              onDeletePantryItem={(id) => {
                setPantry((prev) => prev.filter((it) => it.id !== id));
                void deletePantryItemOnBackend(kitchenId, id);
              }}
              onNavigate={navigateTo}
            />
          )}

          {activeScreen === 'resep' && (
            <RekomendasiResepScreen
              recipes={recipes}
              pantry={pantry}
              profile={profile}
              mealPlan={mealPlan}
              onSelectRecipe={handleSelectRecipe}
              onAddAiRecipes={(newRecipes) => {
                setRecipes((prev) => [...newRecipes, ...prev]);
                void syncRecipesToBackend(kitchenId, newRecipes);
                showToast(`${newRecipes.length} ide resep baru ditambahkan`);
              }}
              onUpdateMealPlan={(plan) => {
                setMealPlan(plan);
                void syncMealPlanToBackend(kitchenId, plan);
                showToast('Rencana masak 7 hari diperbarui');
              }}
              onRequestUpgrade={openUpgradeModal}
            />
          )}

          {activeScreen === 'detail-resep' && activeRecipe && (
            <DetailResepScreen
              recipe={activeRecipe}
              pantry={pantry}
              isBookmarked={bookmarkedRecipeIds.includes(activeRecipe.id)}
              onToggleBookmark={(id) =>
                setBookmarkedRecipeIds((prev) =>
                  prev.includes(id)
                    ? prev.filter((item) => item !== id)
                    : [...prev, id]
                )
              }
              onAddMissingToShoppingList={handleAddMissingToShoppingList}
              onCookRecipe={handleCookRecipe}
            />
          )}

          {activeScreen === 'riwayat' && (
            <RiwayatScreen
              transactions={transactions}
              profile={profile}
              onNotify={showToast}
              onRequestUpgrade={openUpgradeModal}
            />
          )}

          {activeScreen === 'profil' && (
            <ProfilScreen
              profile={profile}
              authEmail={authUser?.email || undefined}
              onUpdateProfile={(next) => {
                setProfile(next);
                void syncProfileToBackend(kitchenId, next);
                showToast('Preferensi tersimpan');
              }}
              onRequestUpgrade={openUpgradeModal}
              onClearHistory={handleResetDemo}
              onLogout={handleLogout}
            />
          )}
        </AppShell>
      )}

      <PremiumUpgradeModal
        isOpen={premiumModal.open}
        isPlusActive={profile.planTier === 'plus'}
        highlightedFeature={premiumModal.feature}
        onClose={() => setPremiumModal({ open: false, feature: null })}
        onTogglePlan={handleTogglePlan}
      />

      {showShoppingModal && (
        <ShoppingListModal
          items={shoppingList}
          onClose={() => setShowShoppingModal(false)}
          onToggleItem={(id) =>
            setShoppingList((prev) => {
              const next = prev.map((i) =>
                i.id === id ? { ...i, checked: !i.checked } : i
              );
              void syncShoppingListToBackend(kitchenId, next);
              return next;
            })
          }
          onAddItem={(name) =>
            setShoppingList((prev) => {
              const next = [
                ...prev,
                { id: `shop-${Date.now()}`, name, checked: false },
              ];
              void syncShoppingListToBackend(kitchenId, next);
              return next;
            })
          }
          onRemoveItem={(id) =>
            setShoppingList((prev) => {
              const next = prev.filter((i) => i.id !== id);
              void syncShoppingListToBackend(kitchenId, next);
              return next;
            })
          }
          onClearChecked={() =>
            setShoppingList((prev) => {
              const next = prev.filter((i) => !i.checked);
              void syncShoppingListToBackend(kitchenId, next);
              return next;
            })
          }
        />
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-full bg-on-surface text-surface text-xs sm:text-sm font-label font-medium shadow-lg whitespace-nowrap max-w-[90vw] truncate print:hidden"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
}

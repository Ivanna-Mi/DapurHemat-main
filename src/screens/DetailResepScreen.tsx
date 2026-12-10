import { useState } from 'react';
import type { PantryItem, Recipe } from '../types';
import { computeRecipeMatch, isIngredientInPantry } from '../utils/formatters';
import { ImageWithFallback } from '../components/ImageWithFallback';

interface DetailResepScreenProps {
  recipe: Recipe;
  pantry: PantryItem[];
  isBookmarked: boolean;
  onToggleBookmark: (recipeId: string) => void;
  onAddMissingToShoppingList: (items: string[], recipeTitle: string) => void;
  onCookRecipe: (recipe: Recipe) => void;
}

export function DetailResepScreen({
  recipe,
  pantry,
  isBookmarked,
  onToggleBookmark,
  onAddMissingToShoppingList,
  onCookRecipe,
}: DetailResepScreenProps) {
  const [shoppingAdded, setShoppingAdded] = useState(false);
  const [cooked, setCooked] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  const match = computeRecipeMatch(recipe, pantry);
  const missingNames = match.missingIngredients.map(
    (m) => m.pantryMatchKey.charAt(0).toUpperCase() + m.pantryMatchKey.slice(1)
  );

  function toggleStep(idx: number) {
    setCompletedSteps((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Photo + Title + Quick Meta */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="relative rounded-[20px] overflow-hidden border border-outline-variant/60 shadow-sm">
            <ImageWithFallback
              src={recipe.imageUrl}
              alt={`${recipe.title} hangat siap santap`}
              className="w-full h-56 lg:h-72 object-cover"
              fallbackIcon="skillet"
              fallbackLabel={recipe.title}
            />
            <button
              type="button"
              onClick={() => onToggleBookmark(recipe.id)}
              aria-label={isBookmarked ? 'Hapus dari resep tersimpan' : 'Simpan resep'}
              className="absolute top-3 right-3 inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container/95 border border-outline-variant/60 text-primary shadow-sm hover:bg-primary-container transition-colors cursor-pointer"
            >
              <span
                className={`material-symbols-outlined text-[20px] ${
                  isBookmarked ? 'material-symbols-filled' : ''
                }`}
                aria-hidden="true"
              >
                {isBookmarked ? 'bookmark' : 'bookmark_border'}
              </span>
            </button>
          </div>

          <section className="flex flex-col gap-3">
            <h1 className="font-headline font-bold text-2xl text-primary tracking-tight">
              {recipe.title}
            </h1>

            <div className="grid grid-cols-3 gap-2">
              <div className="bg-surface-container rounded-2xl p-3 border border-outline-variant/60 text-center">
                <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                  schedule
                </span>
                <p className="font-label text-[13px] font-medium text-on-surface mt-1">
                  {recipe.durationMinutes} menit
                </p>
              </div>
              <div className="bg-surface-container rounded-2xl p-3 border border-outline-variant/60 text-center">
                <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                  restaurant
                </span>
                <p className="font-label text-[13px] font-medium text-on-surface mt-1">
                  {recipe.servings} porsi
                </p>
              </div>
              <div className="bg-surface-container rounded-2xl p-3 border border-outline-variant/60 text-center">
                <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                  sentiment_satisfied
                </span>
                <p className="font-label text-[13px] font-medium text-on-surface mt-1">
                  {recipe.difficulty}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Ingredients + Cooking Steps */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Ingredients List */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline font-semibold text-lg text-on-surface">
              Bahan-bahan
            </h2>

            <div className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex flex-col gap-3">
              {recipe.ingredients.map((ing, index) => {
                const available = isIngredientInPantry(ing.pantryMatchKey, pantry);
                return (
                  <div
                    key={`${ing.name}-${index}`}
                    className={`flex items-center justify-between gap-2 ${
                      index > 0 ? 'border-t border-outline-variant/40 pt-3' : ''
                    }`}
                  >
                    <span className="font-body text-sm text-on-surface">{ing.name}</span>
                    {available ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium shrink-0">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          check_circle
                        </span>
                        <span>Tersedia</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-xs font-medium shrink-0">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          shopping_bag
                        </span>
                        <span>Perlu dibeli</span>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {missingNames.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onAddMissingToShoppingList(missingNames, recipe.title);
                    setShoppingAdded(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-full bg-secondary-container/70 text-on-secondary-container font-label text-[13px] font-medium hover:bg-secondary-container transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    add_shopping_cart
                  </span>
                  <span>Tambahkan bahan yang kurang ke daftar belanja</span>
                </button>
                {shoppingAdded && (
                  <p className="text-center text-xs font-body text-primary bg-primary-container rounded-xl py-2 px-3">
                    {missingNames.join(', ')} ditambahkan ke daftar belanja!
                  </p>
                )}
              </>
            )}
          </section>

          {/* Cooking Steps */}
          <section className="flex flex-col gap-3">
            <h2 className="font-headline font-semibold text-lg text-on-surface">
              Langkah memasak
            </h2>

            <ol className="flex flex-col gap-3">
              {recipe.steps.map((step, idx) => {
                const done = completedSteps.includes(idx);
                return (
                  <li
                    key={idx}
                    onClick={() => toggleStep(idx)}
                    className={`rounded-[20px] p-4 border flex items-start gap-3 cursor-pointer transition-colors ${
                      done
                        ? 'bg-primary-container/40 border-primary/30'
                        : 'bg-surface-container border-outline-variant/60'
                    }`}
                  >
                    <span
                      className={`inline-flex items-center justify-center w-8 h-8 rounded-full font-label text-[13px] font-semibold shrink-0 tabular-nums ${
                        done
                          ? 'bg-hijau-sage text-on-primary'
                          : 'bg-primary text-on-primary'
                      }`}
                    >
                      {done ? '✓' : idx + 1}
                    </span>
                    <p
                      className={`font-body text-sm text-pretty ${
                        done ? 'text-on-surface-variant line-through' : 'text-on-surface'
                      }`}
                    >
                      {step}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Primary CTA */}
          <section className="pt-1">
            <button
              type="button"
              onClick={() => {
                if (!cooked) {
                  onCookRecipe(recipe);
                  setCooked(true);
                }
              }}
              className={`w-full inline-flex items-center justify-center gap-2 min-h-12 px-6 py-3 rounded-full font-label text-[15px] font-semibold shadow-sm transition-all cursor-pointer ${
                cooked
                  ? 'bg-hijau-sage text-on-primary'
                  : 'bg-primary text-on-primary hover:opacity-95 active:scale-[0.99]'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {cooked ? 'check_circle' : 'skillet'}
              </span>
              <span>
                {cooked ? 'Selamat memasak! Bahan dapur diperbarui' : 'Mulai memasak'}
              </span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

import type { PantryCategory, PantryItem, PantryStatus, Recipe } from '../types';

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  return 'Rp' + rounded.toLocaleString('id-ID');
}

export function formatShortRupiah(amount: number): string {
  if (amount >= 1000000) {
    return 'Rp' + (amount / 1000000).toFixed(1).replace('.0', '') + 'jt';
  }
  return 'Rp' + Math.round(amount / 1000) + 'rb';
}

export function getEstimateTextFromDays(days: number | null, status: PantryStatus): string {
  if (status === 'empty' || days === null) {
    return 'Habis · perlu beli lagi';
  }
  if (days <= 0) {
    return 'perkiraan habis hari ini';
  }
  if (days === 1) {
    return 'perkiraan besok';
  }
  if (days <= 6) {
    return `perkiraan ${days} hari lagi`;
  }
  if (days === 7) {
    return 'perkiraan 1 minggu';
  }
  if (days === 14) {
    return 'perkiraan 2 minggu';
  }
  if (days >= 28) {
    return 'perkiraan 1 bulan';
  }
  return `perkiraan ${days} hari lagi`;
}

export function getUrgencyBadgeText(item: PantryItem): string {
  if (item.status === 'empty') return 'Habis';
  if (item.daysLeft === 0) return 'Hari ini';
  if (item.daysLeft === 1) return 'Besok';
  if (item.status === 'soon' && item.daysLeft !== null) return `${item.daysLeft} hari`;
  return 'Segar';
}

export function isIngredientInPantry(matchKey: string, pantry: PantryItem[]): boolean {
  const key = matchKey.toLowerCase().trim();
  return pantry.some((item) => {
    if (item.status === 'empty' || item.quantity <= 0) return false;
    const itemName = item.name.toLowerCase();
    return itemName.includes(key) || key.includes(itemName);
  });
}

export function computeRecipeMatch(recipe: Recipe, pantry: PantryItem[]) {
  const total = recipe.ingredients.length;
  const availableIngredients = recipe.ingredients.filter((ing) =>
    isIngredientInPantry(ing.pantryMatchKey, pantry)
  );
  const missingIngredients = recipe.ingredients.filter(
    (ing) => !isIngredientInPantry(ing.pantryMatchKey, pantry)
  );

  // Bonus priority if recipe uses "soon" expiring items
  const usesSoonItem = recipe.ingredients.some((ing) =>
    pantry.some(
      (p) =>
        p.status === 'soon' &&
        (p.name.toLowerCase().includes(ing.pantryMatchKey.toLowerCase()) ||
          ing.pantryMatchKey.toLowerCase().includes(p.name.toLowerCase()))
    )
  );

  return {
    availableCount: availableIngredients.length,
    totalCount: total,
    missingIngredients,
    usesSoonItem,
  };
}

export function inferCategoryForIngredient(name: string): PantryCategory {
  const lower = name.toLowerCase();
  const proteinKeywords = [
    'telur',
    'daging',
    'sapi',
    'ayam',
    'bebek',
    'kambing',
    'ikan',
    'lele',
    'kembung',
    'tongkol',
    'tuna',
    'salmon',
    'udang',
    'cumi',
    'bakso',
    'sosis',
    'kornet',
    'fillet',
    'ceker',
    'ati',
  ];
  if (proteinKeywords.some((kw) => lower.includes(kw))) {
    return 'protein';
  }

  const produceKeywords = [
    'bayam',
    'kangkung',
    'sawi',
    'sayur',
    'wortel',
    'kentang',
    'tomat',
    'cabai',
    'cabe',
    'kol',
    'kubis',
    'brokoli',
    'buncis',
    'kacang panjang',
    'terong',
    'timun',
    'mentimun',
    'selada',
    'paprika',
    'daun bawang',
    'seledri',
    'jamur',
    'jagung',
    'tauge',
    'labu',
    'pare',
    'buah',
    'apel',
    'pisang',
    'jeruk',
    'mangga',
    'alpukat',
    'semangka',
    'melon',
    'pepaya',
    'anggur',
    'pir',
    'salak',
    'kelengkeng',
  ];
  if (produceKeywords.some((kw) => lower.includes(kw))) {
    return 'produce';
  }

  return 'pantry';
}

export function getCategoryLabel(category: PantryCategory): string {
  switch (category) {
    case 'produce':
      return 'Buah & Sayur';
    case 'protein':
      return 'Daging & Telur';
    case 'pantry':
      return 'Bumbu & Pokok';
  }
}

export function getItemCategory(item: Pick<PantryItem, 'name' | 'category'>): PantryCategory {
  return item.category ?? inferCategoryForIngredient(item.name);
}

export function inferIconForIngredient(name: string, isFood: boolean): string {
  if (!isFood) return 'cleaning_services';
  const lower = name.toLowerCase();
  if (lower.includes('telur')) return 'egg';
  if (
    lower.includes('daging') ||
    lower.includes('ayam') ||
    lower.includes('sapi') ||
    lower.includes('ikan') ||
    lower.includes('udang') ||
    lower.includes('cumi') ||
    lower.includes('lele') ||
    lower.includes('sosis') ||
    lower.includes('bakso')
  ) {
    return 'set_meal';
  }
  if (
    lower.includes('bayam') ||
    lower.includes('kangkung') ||
    lower.includes('sawi') ||
    lower.includes('sayur') ||
    lower.includes('daun')
  ) {
    return 'eco';
  }
  if (
    lower.includes('tomat') ||
    lower.includes('wortel') ||
    lower.includes('cabai') ||
    lower.includes('buah') ||
    lower.includes('pisang') ||
    lower.includes('apel') ||
    lower.includes('jeruk') ||
    lower.includes('mangga')
  ) {
    return 'nutrition';
  }
  if (lower.includes('bawang') || lower.includes('jahe') || lower.includes('kunyit')) return 'spa';
  if (
    lower.includes('minyak') ||
    lower.includes('kecap') ||
    lower.includes('saus') ||
    lower.includes('air') ||
    lower.includes('susu')
  ) {
    return 'water_drop';
  }
  return 'kitchen';
}


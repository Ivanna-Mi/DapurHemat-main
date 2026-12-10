export type ScreenId =
  | 'onboarding'
  | 'beranda'
  | 'scan'
  | 'hasil-scan'
  | 'dapur'
  | 'resep'
  | 'detail-resep'
  | 'riwayat'
  | 'profil';

export type PantryStatus = 'soon' | 'fresh' | 'empty';

export type PantryCategory = 'produce' | 'protein' | 'pantry';

export interface PantryItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  status: PantryStatus;
  daysLeft: number | null;
  estimateText: string;
  icon: string;
  category?: PantryCategory;
  addedBy?: string;
}

export interface ScannedItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  price: number;
  isFood: boolean;
  estimatedDays: number;
  icon: string;
  category?: PantryCategory;
}

export interface ScanDraft {
  storeName: string;
  dateLabel: string;
  items: ScannedItem[];
  source: 'camera' | 'upload' | 'manual' | 'sample';
  receiptPreviewUrl?: string;
}

export interface RecipeIngredient {
  name: string;
  amountText: string;
  pantryMatchKey: string;
}

export interface Recipe {
  id: string;
  title: string;
  durationMinutes: number;
  difficulty: string;
  servings: number;
  estimatedCost?: number;
  tags: string[];
  imageUrl?: string;
  tipNote: string;
  ingredients: RecipeIngredient[];
  steps: string[];
  isAiGenerated?: boolean;
}

export interface TransactionItem {
  name: string;
  quantity: number;
  unit: string;
  price: number;
  isFood: boolean;
}

export interface Transaction {
  id: string;
  storeName: string;
  dateLabel: string;
  isoDate: string;
  weekBucket: 1 | 2 | 3 | 4;
  itemCount: number;
  total: number;
  icon: string;
  iconTone: 'primary' | 'secondary';
  items: TransactionItem[];
  recordedBy?: string;
}

export interface ShoppingListItem {
  id: string;
  name: string;
  checked: boolean;
  fromRecipe?: string;
}

export interface SharedMember {
  id: string;
  name: string;
  role: 'Pemilik' | 'Anggota';
}

export interface SharedKitchen {
  enabled: boolean;
  kitchenName: string;
  inviteCode: string;
  activeMemberName: string;
  members: SharedMember[];
}

export interface MealPlanDay {
  day: string;
  menuTitle: string;
  sideDish: string;
  estimatedCost: number;
  usesPantry: string;
}

export type PlanTier = 'free' | 'plus';

export interface UserProfile {
  name: string;
  subtitle: string;
  preferences: string[];
  allergies: string[];
  defaultPortions: number;
  monthlyBudget: number;
  expiryReminder: boolean;
  planTier: PlanTier;
  scansUsedThisMonth: number;
  freeScanLimit: number;
  sharedKitchen: SharedKitchen;
}

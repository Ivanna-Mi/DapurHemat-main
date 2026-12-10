import type {
  MealPlanDay,
  PantryItem,
  Recipe,
  ShoppingListItem,
  Transaction,
  UserProfile,
} from '../types';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  kitchenId: string;
  isGuest?: boolean;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as Partial<AuthResponse> & { error?: string };
  if (!res.ok || !data.token || !data.user) {
    throw new Error(data.error || 'Gagal mendaftar. Coba lagi.');
  }
  return { token: data.token, user: data.user };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as Partial<AuthResponse> & { error?: string };
  if (!res.ok || !data.token || !data.user) {
    throw new Error(data.error || 'Email atau kata sandi tidak sesuai.');
  }
  return { token: data.token, user: data.user };
}

export async function loginAsGuest(name?: string): Promise<AuthResponse> {
  const res = await fetch('/api/auth/guest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const data = (await res.json()) as Partial<AuthResponse> & { error?: string };
  if (!res.ok || !data.token || !data.user) {
    throw new Error(data.error || 'Gagal membuka mode coba.');
  }
  return { token: data.token, user: data.user };
}

export async function fetchCurrentUser(token: string): Promise<AuthUser | null> {
  try {
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: AuthUser };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export interface RemoteKitchenState {
  kitchenId: string;
  database: 'supabase' | 'memory';
  profile: UserProfile | null;
  pantry: PantryItem[];
  transactions: Transaction[];
  recipes: Recipe[];
  mealPlan: MealPlanDay[];
  shoppingList: ShoppingListItem[];
}

function getHeaders(kitchenId: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'x-kitchen-id': kitchenId || 'default-kitchen',
  };
}

export async function fetchRemoteKitchenState(
  kitchenId: string
): Promise<RemoteKitchenState | null> {
  try {
    const res = await fetch(`/api/state?kitchenId=${encodeURIComponent(kitchenId)}`, {
      headers: { 'x-kitchen-id': kitchenId },
    });
    if (!res.ok) return null;
    return (await res.json()) as RemoteKitchenState;
  } catch {
    return null;
  }
}

export async function syncProfileToBackend(
  kitchenId: string,
  profile: UserProfile
): Promise<void> {
  try {
    await fetch('/api/profile', {
      method: 'PUT',
      headers: getHeaders(kitchenId),
      body: JSON.stringify(profile),
    });
  } catch {
    // Keep local state functional when offline
  }
}

export async function syncPantryItemToBackend(
  kitchenId: string,
  item: PantryItem
): Promise<void> {
  try {
    await fetch(`/api/pantry/${encodeURIComponent(item.id)}`, {
      method: 'PUT',
      headers: getHeaders(kitchenId),
      body: JSON.stringify(item),
    });
  } catch {
    // Offline fallback handled locally
  }
}

export async function syncAllPantryToBackend(
  kitchenId: string,
  items: PantryItem[]
): Promise<void> {
  try {
    await fetch('/api/pantry', {
      method: 'PUT',
      headers: getHeaders(kitchenId),
      body: JSON.stringify({ items }),
    });
  } catch {
    // Offline fallback handled locally
  }
}

export async function deletePantryItemOnBackend(
  kitchenId: string,
  itemId: string
): Promise<void> {
  try {
    await fetch(`/api/pantry/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
      headers: getHeaders(kitchenId),
    });
  } catch {
    // Offline fallback handled locally
  }
}

export async function syncTransactionToBackend(
  kitchenId: string,
  tx: Transaction
): Promise<void> {
  try {
    await fetch('/api/transactions', {
      method: 'POST',
      headers: getHeaders(kitchenId),
      body: JSON.stringify(tx),
    });
  } catch {
    // Offline fallback handled locally
  }
}

export async function syncRecipesToBackend(
  kitchenId: string,
  recipes: Recipe[]
): Promise<void> {
  try {
    await fetch('/api/recipes', {
      method: 'POST',
      headers: getHeaders(kitchenId),
      body: JSON.stringify({ recipes }),
    });
  } catch {
    // Offline fallback handled locally
  }
}

export async function syncMealPlanToBackend(
  kitchenId: string,
  plan: MealPlanDay[]
): Promise<void> {
  try {
    await fetch('/api/meal-plan', {
      method: 'PUT',
      headers: getHeaders(kitchenId),
      body: JSON.stringify({ plan }),
    });
  } catch {
    // Offline fallback handled locally
  }
}

export async function syncShoppingListToBackend(
  kitchenId: string,
  items: ShoppingListItem[]
): Promise<void> {
  try {
    await fetch('/api/shopping-list', {
      method: 'PUT',
      headers: getHeaders(kitchenId),
      body: JSON.stringify({ items }),
    });
  } catch {
    // Offline fallback handled locally
  }
}

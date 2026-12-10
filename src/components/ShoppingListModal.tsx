import { useState } from 'react';
import type { ShoppingListItem } from '../types';

interface ShoppingListModalProps {
  items: ShoppingListItem[];
  onClose: () => void;
  onToggleItem: (id: string) => void;
  onAddItem: (name: string) => void;
  onRemoveItem: (id: string) => void;
  onClearChecked: () => void;
}

export function ShoppingListModal({
  items,
  onClose,
  onToggleItem,
  onAddItem,
  onRemoveItem,
  onClearChecked,
}: ShoppingListModalProps) {
  const [newItemName, setNewItemName] = useState('');

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const clean = newItemName.trim();
    if (!clean) return;
    onAddItem(clean);
    setNewItemName('');
  }

  const hasChecked = items.some((i) => i.checked);

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shopping-list-title"
    >
      <div className="w-full max-w-md bg-surface-container rounded-3xl p-6 border border-outline-variant/60 shadow-lg flex flex-col gap-4 max-h-[85vh]">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="shopping-list-title" className="font-headline font-semibold text-lg text-primary">
              Daftar belanja
            </h2>
            <p className="text-xs text-on-surface-variant">
              Bahan yang perlu dibeli untuk masak nanti
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup daftar belanja"
            className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <input
            type="text"
            value={newItemName}
            onChange={(e) => setNewItemName(e.target.value)}
            placeholder="Tambah bahan belanja..."
            className="flex-1 min-h-11 px-4 rounded-full bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            className="min-h-11 px-4 rounded-full bg-primary text-on-primary text-sm font-semibold hover:opacity-95 cursor-pointer"
          >
            Tambah
          </button>
        </form>

        <div className="overflow-y-auto flex flex-col gap-2 py-1">
          {items.length === 0 ? (
            <p className="text-center text-sm text-on-surface-variant py-6">
              Daftar belanja masih kosong.
            </p>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-surface-container-low border border-outline-variant/50"
              >
                <label className="flex items-center gap-3 flex-1 cursor-pointer min-w-0">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => onToggleItem(item.id)}
                    className="w-5 h-5 rounded-sm border-outline text-primary focus:ring-primary cursor-pointer"
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium truncate ${
                        item.checked
                          ? 'line-through text-on-surface-variant'
                          : 'text-on-surface'
                      }`}
                    >
                      {item.name}
                    </p>
                    {item.fromRecipe && (
                      <p className="text-xs text-on-surface-variant truncate">
                        Untuk {item.fromRecipe}
                      </p>
                    )}
                  </div>
                </label>
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.id)}
                  aria-label={`Hapus ${item.name}`}
                  className="w-8 h-8 rounded-full hover:bg-error-container text-on-surface-variant hover:text-on-error-container flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    delete
                  </span>
                </button>
              </div>
            ))
          )}
        </div>

        {hasChecked && (
          <button
            type="button"
            onClick={onClearChecked}
            className="w-full min-h-11 rounded-full bg-secondary-container text-on-secondary-container text-sm font-semibold hover:opacity-90 cursor-pointer"
          >
            Hapus yang sudah dibeli
          </button>
        )}
      </div>
    </div>
  );
}

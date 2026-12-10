import { useState } from 'react';
import type {
  PantryCategory,
  PantryItem,
  PantryStatus,
  ScreenId,
  SharedKitchen,
} from '../types';
import {
  getCategoryLabel,
  getEstimateTextFromDays,
  getItemCategory,
  getUrgencyBadgeText,
  inferCategoryForIngredient,
  inferIconForIngredient,
} from '../utils/formatters';

interface DapurScreenProps {
  pantry: PantryItem[];
  sharedKitchen: SharedKitchen;
  onAddPantryItem: (item: PantryItem) => void;
  onUpdatePantryItem: (item: PantryItem) => void;
  onDeletePantryItem: (id: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

type FilterTab = 'all' | 'soon' | 'empty';
type CategoryFilter = 'all' | PantryCategory;

export function DapurScreen({
  pantry,
  sharedKitchen,
  onAddPantryItem,
  onUpdatePantryItem,
  onDeletePantryItem,
  onNavigate,
}: DapurScreenProps) {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);

  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('ikat');
  const [daysLeft, setDaysLeft] = useState('5');
  const [status, setStatus] = useState<PantryStatus>('fresh');
  const [category, setCategory] = useState<PantryCategory>('produce');
  const [categoryManuallyPicked, setCategoryManuallyPicked] = useState(false);

  const availableCount = pantry.filter((i) => i.status !== 'empty').length;
  const soonCount = pantry.filter((i) => i.status === 'soon').length;

  const produceCount = pantry.filter((i) => getItemCategory(i) === 'produce').length;
  const proteinCount = pantry.filter((i) => getItemCategory(i) === 'protein').length;
  const pantryCount = pantry.filter((i) => getItemCategory(i) === 'pantry').length;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredItems = pantry.filter((item) => {
    const matchesStatus = filter === 'all' || item.status === filter;
    const itemCat = getItemCategory(item);
    const matchesCategory = categoryFilter === 'all' || itemCat === categoryFilter;
    const matchesQuery =
      normalizedQuery === '' ||
      item.name.toLowerCase().includes(normalizedQuery) ||
      getCategoryLabel(itemCat).toLowerCase().includes(normalizedQuery);
    return matchesStatus && matchesCategory && matchesQuery;
  });

  function openAdd() {
    setEditingItem(null);
    setName('');
    setQuantity('1');
    setUnit('ikat');
    setDaysLeft('5');
    setStatus('fresh');
    setCategory('produce');
    setCategoryManuallyPicked(false);
    setModalOpen(true);
  }

  function openEdit(item: PantryItem) {
    setEditingItem(item);
    setName(item.name);
    setQuantity(String(item.quantity));
    setUnit(item.unit);
    setDaysLeft(item.daysLeft !== null ? String(item.daysLeft) : '0');
    setStatus(item.status);
    setCategory(getItemCategory(item));
    setCategoryManuallyPicked(true);
    setModalOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const numDays = Math.max(0, Math.round(Number(daysLeft) || 0));
    const numQty = Math.max(0, Number(quantity) || 0);
    const derivedStatus: PantryStatus =
      status === 'empty' || numQty === 0
        ? 'empty'
        : numDays <= 2
          ? 'soon'
          : 'fresh';

    const finalDays = derivedStatus === 'empty' ? null : numDays;
    const activeFirstName = sharedKitchen.activeMemberName.split(' ')[0] || 'Rani';
    const itemPayload: PantryItem = {
      id: editingItem ? editingItem.id : `p-${Date.now()}`,
      name: cleanName,
      quantity: derivedStatus === 'empty' ? 0 : Math.max(0.5, numQty),
      unit: unit.trim() || 'buah',
      status: derivedStatus,
      daysLeft: finalDays,
      estimateText: getEstimateTextFromDays(finalDays, derivedStatus),
      icon: editingItem ? editingItem.icon : inferIconForIngredient(cleanName, true),
      category,
      addedBy: sharedKitchen.enabled ? activeFirstName : undefined,
    };

    if (editingItem) {
      onUpdatePantryItem(itemPayload);
    } else {
      onAddPantryItem(itemPayload);
    }
    setModalOpen(false);
  }

  return (
    <div className="flex flex-col gap-4 pb-2">
      {/* Title & Summary */}
      <section className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="font-headline font-bold text-2xl lg:text-3xl text-primary tracking-tight">
            Isi dapur
          </h1>
          <p className="font-body text-sm text-on-surface-variant mt-1 tabular-nums">
            {availableCount} bahan tersedia · {soonCount} perlu segera dimasak
            {sharedKitchen.enabled && (
              <>
                {' '}
                · {sharedKitchen.kitchenName} ({sharedKitchen.members.length} anggota)
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-full bg-primary text-on-primary font-label text-[13px] font-semibold shadow-sm hover:opacity-95 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>Tambah bahan</span>
        </button>
      </section>

      {/* Immediate Top CTA to Recipe Recommendations */}
      <section aria-label="Akses cepat cari resep">
        <button
          type="button"
          onClick={() => onNavigate('resep')}
          className="w-full inline-flex items-center justify-between gap-3 min-h-12 px-5 py-3 rounded-2xl bg-oranye-tomat text-on-oranye-tomat font-label text-sm font-semibold shadow-sm transition-opacity hover:opacity-95 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              restaurant_menu
            </span>
            <span className="truncate">Cari resep &amp; rencana masak dari isi dapurmu</span>
          </span>
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            arrow_forward
          </span>
        </button>
      </section>

      {/* Search Bar */}
      <section aria-label="Cari bahan di dapur">
        <div className="relative flex items-center">
          <span
            className="material-symbols-outlined text-[20px] text-on-surface-variant absolute left-3.5 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari bahan dapur (misal: bayam, tomat, daging, telur)..."
            aria-label="Cari bahan makanan di dapur"
            className="w-full min-h-11 pl-10 pr-10 rounded-full bg-surface-container border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant/75 focus:border-primary focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 w-8 h-8 rounded-full hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Food Type / Category Filter */}
      <section className="flex flex-col gap-2" aria-label="Filter jenis makanan">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `Semua jenis (${pantry.length})`, icon: 'apps' },
              { id: 'produce', label: `Buah & Sayur (${produceCount})`, icon: 'eco' },
              { id: 'protein', label: `Daging & Telur (${proteinCount})`, icon: 'egg' },
              { id: 'pantry', label: `Bumbu & Pokok (${pantryCount})`, icon: 'kitchen' },
            ] as Array<{ id: CategoryFilter; label: string; icon: string }>
          ).map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                aria-pressed={active}
                className={`inline-flex items-center justify-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-secondary-container text-on-secondary-container border border-oranye-tomat/40'
                    : 'bg-surface-container-low text-on-surface-variant border border-outline-variant/70 hover:bg-surface-container-high'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  {cat.icon}
                </span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Status Filter Chips */}
        <div className="flex flex-wrap items-center gap-2" aria-label="Filter status kesegaran">
          {(
            [
              { id: 'all', label: 'Semua status' },
              { id: 'soon', label: 'Segera digunakan' },
              { id: 'empty', label: 'Habis' },
            ] as Array<{ id: FilterTab; label: string }>
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                aria-pressed={active}
                className={`inline-flex items-center justify-center min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-on-surface border border-outline-variant hover:bg-primary-container'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Ingredient List */}
      {filteredItems.length === 0 ? (
        <section className="bg-surface-container rounded-[20px] p-8 border border-outline-variant/60 text-center flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-[32px] text-hijau-sage" aria-hidden="true">
            kitchen
          </span>
          <p className="text-sm text-on-surface-variant">
            Tidak ada bahan yang cocok dengan pencarian atau filter ini.
          </p>
          {(searchQuery || categoryFilter !== 'all' || filter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('all');
                setFilter('all');
              }}
              className="px-4 py-2 rounded-full bg-primary-container text-on-primary-container text-xs font-semibold cursor-pointer"
            >
              Reset filter
            </button>
          )}
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredItems.map((item) => {
            const isSoon = item.status === 'soon';
            const isEmpty = item.status === 'empty';
            const itemCat = getItemCategory(item);
            const categoryLabel = getCategoryLabel(itemCat);

            const cardClass = isSoon
              ? 'bg-warning/20 border-warning'
              : isEmpty
                ? 'bg-surface-container-high/60 border-outline-variant/50'
                : 'bg-surface-container border-outline-variant/60 shadow-sm';

            const iconBoxClass = isEmpty
              ? 'bg-surface-container-high text-on-surface-variant'
              : itemCat === 'protein'
                ? 'bg-secondary-container text-on-secondary-container'
                : itemCat === 'produce'
                  ? 'bg-primary-container text-primary'
                  : 'bg-surface-container-high text-on-surface';

            const badgeClass = isSoon
              ? 'bg-warning text-on-warning'
              : isEmpty
                ? 'bg-error-container text-on-error-container'
                : 'bg-primary-container text-on-primary-container';

            const categoryTextClass =
              itemCat === 'protein'
                ? 'text-oranye-tomat'
                : itemCat === 'produce'
                  ? 'text-primary'
                  : 'text-on-surface-variant';

            return (
              <article
                key={item.id}
                onClick={() => openEdit(item)}
                className={`rounded-[20px] p-4 border flex items-center justify-between gap-3 cursor-pointer transition-colors hover:brightness-[0.99] ${cardClass}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`inline-flex items-center justify-center w-11 h-11 rounded-2xl shrink-0 ${iconBoxClass}`}
                  >
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      {item.icon}
                    </span>
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="font-title font-semibold text-[15px] text-on-surface truncate">
                        {item.name}
                      </h2>
                    </div>
                    <p className={`font-label text-[11px] font-semibold ${categoryTextClass}`}>
                      {categoryLabel}
                    </p>
                    <p className="font-body text-xs text-on-surface-variant truncate tabular-nums">
                      {isEmpty
                        ? item.estimateText
                        : `${item.quantity} ${item.unit} · ${item.estimateText}`}
                      {item.addedBy ? ` · ${item.addedBy}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${badgeClass}`}
                  >
                    {getUrgencyBadgeText(item)}
                  </span>
                </div>
              </article>
            );
          })}
        </section>
      )}


      {/* Add / Edit Pantry Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pantry-modal-title"
        >
          <div className="w-full max-w-md bg-surface-container rounded-3xl p-6 border border-outline-variant/60 shadow-lg flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 id="pantry-modal-title" className="font-headline font-semibold text-lg text-primary">
                {editingItem ? 'Ubah stok bahan' : 'Tambah bahan dapur'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup dialog"
                className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-on-surface-variant">Nama bahan</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setName(nextVal);
                    if (!categoryManuallyPicked && nextVal.trim()) {
                      setCategory(inferCategoryForIngredient(nextVal));
                    }
                  }}
                  placeholder="Contoh: Dada Ayam, Apel, atau Bayam"
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-on-surface-variant">Kategori bahan</span>
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value as PantryCategory);
                    setCategoryManuallyPicked(true);
                  }}
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                >
                  <option value="produce">Buah &amp; Sayuran</option>
                  <option value="protein">Daging, Ikan &amp; Telur</option>
                  <option value="pantry">Bumbu &amp; Bahan Pokok</option>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">Jumlah</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    value={quantity}
                    onChange={(e) => {
                      setQuantity(e.target.value);
                      if (Number(e.target.value) === 0) setStatus('empty');
                      else if (status === 'empty') setStatus('fresh');
                    }}
                    className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface tabular-nums focus:border-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">Satuan</span>
                  <input
                    type="text"
                    required
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="ikat / butir / gram"
                    className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">Status</span>
                  <select
                    value={status}
                    onChange={(e) => {
                      const next = e.target.value as PantryStatus;
                      setStatus(next);
                      if (next === 'soon' && Number(daysLeft) > 2) setDaysLeft('1');
                      if (next === 'fresh' && Number(daysLeft) <= 2) setDaysLeft('7');
                      if (next === 'empty') setQuantity('0');
                    }}
                    className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="fresh">Segar</option>
                    <option value="soon">Segera digunakan</option>
                    <option value="empty">Habis</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Perkiraan tahan (hari)
                  </span>
                  <input
                    type="number"
                    min="0"
                    disabled={status === 'empty'}
                    value={daysLeft}
                    onChange={(e) => setDaysLeft(e.target.value)}
                    className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface tabular-nums disabled:opacity-50 focus:border-primary focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2 pt-2">
                {editingItem && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeletePantryItem(editingItem.id);
                      setModalOpen(false);
                    }}
                    className="min-h-11 px-4 rounded-full bg-error-container text-on-error-container text-sm font-semibold hover:opacity-90 cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 min-h-11 px-5 rounded-full bg-primary text-on-primary text-sm font-semibold hover:opacity-95 cursor-pointer"
                >
                  Simpan perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


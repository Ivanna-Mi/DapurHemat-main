import { useState } from 'react';
import type { PantryCategory, ScanDraft, ScannedItem } from '../types';
import {
  formatRupiah,
  getCategoryLabel,
  inferCategoryForIngredient,
  inferIconForIngredient,
} from '../utils/formatters';

interface HasilScanScreenProps {
  draft: ScanDraft;
  onBack: () => void;
  onSave: (finalDraft: ScanDraft) => void;
}

export function HasilScanScreen({ draft, onBack, onSave }: HasilScanScreenProps) {
  const [storeName, setStoreName] = useState(draft.storeName);
  const [dateLabel, setDateLabel] = useState(draft.dateLabel);
  const [items, setItems] = useState<ScannedItem[]>(draft.items);
  const [editingStore, setEditingStore] = useState(false);

  const [editingItem, setEditingItem] = useState<ScannedItem | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);

  const [formName, setFormName] = useState('');
  const [formQty, setFormQty] = useState('1');
  const [formUnit, setFormUnit] = useState('buah');
  const [formPrice, setFormPrice] = useState('10000');
  const [formIsFood, setFormIsFood] = useState(true);
  const [formDays, setFormDays] = useState('5');
  const [formCategory, setFormCategory] = useState<PantryCategory>('produce');

  const totalAmount = items.reduce((sum, item) => sum + item.price, 0);

  function toggleItemFood(id: string) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isFood: !item.isFood } : item
      )
    );
  }

  function openEditModal(item: ScannedItem) {
    setIsAddingNew(false);
    setEditingItem(item);
    setFormName(item.name);
    setFormQty(String(item.quantity));
    setFormUnit(item.unit);
    setFormPrice(String(item.price));
    setFormIsFood(item.isFood);
    setFormDays(String(item.estimatedDays));
    setFormCategory(item.category ?? inferCategoryForIngredient(item.name));
  }

  function openAddModal() {
    setIsAddingNew(true);
    setEditingItem(null);
    setFormName('');
    setFormQty('1');
    setFormUnit('ikat');
    setFormPrice('5000');
    setFormIsFood(true);
    setFormDays('3');
    setFormCategory('produce');
  }

  function handleSaveItemModal(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = formName.trim();
    if (!cleanName) return;

    const quantity = Math.max(0.1, Number(formQty) || 1);
    const price = Math.max(0, Math.round(Number(formPrice) || 0));
    const estimatedDays = Math.max(1, Math.round(Number(formDays) || 5));
    const unit = formUnit.trim() || 'buah';

    if (isAddingNew) {
      const newItem: ScannedItem = {
        id: `scan-${Date.now()}`,
        name: cleanName,
        quantity,
        unit,
        price,
        isFood: formIsFood,
        estimatedDays,
        icon: inferIconForIngredient(cleanName, formIsFood),
        category: formCategory,
      };
      setItems((prev) => [...prev, newItem]);
    } else if (editingItem) {
      setItems((prev) =>
        prev.map((it) =>
          it.id === editingItem.id
            ? {
                ...it,
                name: cleanName,
                quantity,
                unit,
                price,
                isFood: formIsFood,
                estimatedDays,
                icon: inferIconForIngredient(cleanName, formIsFood),
                category: formCategory,
              }
            : it
        )
      );
    }

    setEditingItem(null);
    setIsAddingNew(false);
  }

  function handleDeleteEditingItem() {
    if (!editingItem) return;
    setItems((prev) => prev.filter((it) => it.id !== editingItem.id));
    setEditingItem(null);
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 flex flex-col">
        {/* Contextual Header */}
        <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md border-b border-outline-variant/50 px-5 py-3 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke Scan Struk"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant/60 text-on-surface hover:bg-primary-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <h1 className="font-title font-semibold text-base text-on-surface">
            Periksa hasil scan
          </h1>
          <span className="w-11" />
        </header>

        <main className="flex-1 px-5 py-4 lg:py-6 flex flex-col gap-4">
          {/* Light Warning Banner */}
          <div className="rounded-2xl bg-warning/35 border border-warning px-4 py-3 flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-on-warning shrink-0 mt-0.5" aria-hidden="true">
              info
            </span>
            <p className="font-body text-xs text-on-warning">
              Hasil scan bisa kurang tepat. Periksa sebelum menyimpan.
            </p>
          </div>

          {/* Store & Total Card */}
          <article className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              {editingStore ? (
                <div className="flex flex-col gap-2">
                  <input
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    aria-label="Nama toko"
                    className="px-3 py-1.5 rounded-lg border border-outline-variant text-sm font-semibold text-on-surface bg-surface-container-low"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={dateLabel}
                      onChange={(e) => setDateLabel(e.target.value)}
                      aria-label="Tanggal belanja"
                      className="px-3 py-1 rounded-lg border border-outline-variant text-xs text-on-surface bg-surface-container-low w-36"
                    />
                    <button
                      type="button"
                      onClick={() => setEditingStore(false)}
                      className="px-3 py-1 rounded-full bg-primary text-on-primary text-xs font-semibold cursor-pointer"
                    >
                      Selesai
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingStore(true)}
                  className="text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-title font-semibold text-base text-on-surface group-hover:text-primary">
                      {storeName}
                    </h2>
                    <span className="material-symbols-outlined text-[15px] text-on-surface-variant" aria-hidden="true">
                      edit
                    </span>
                  </div>
                  <p className="font-body text-xs text-on-surface-variant tabular-nums">
                    {dateLabel} · {items.length} barang
                  </p>
                </button>
              )}
            </div>
            <div className="text-right shrink-0">
              <p className="font-body text-xs text-on-surface-variant">Total belanja</p>
              <p className="font-numeric font-bold text-2xl text-primary tabular-nums">
                {formatRupiah(totalAmount)}
              </p>
            </div>
          </article>

          {/* Scanned Items List */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline font-semibold text-lg text-on-surface">
                Daftar barang
              </h2>
              <span className="font-body text-xs text-on-surface-variant">
                Centang bahan makanan
              </span>
            </div>

            {items.length === 0 ? (
              <div className="bg-surface-container rounded-[20px] p-6 border border-outline-variant/60 text-center flex flex-col items-center gap-2">
                <p className="text-sm text-on-surface-variant">
                  Belum ada barang tercatat. Tambahkan barang belanjamu di bawah.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex items-center justify-between gap-2"
                  >
                    <label className="flex items-center gap-3 flex-1 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={item.isFood}
                        onChange={() => toggleItemFood(item.id)}
                        className="w-5 h-5 rounded-sm border-outline text-primary focus:ring-primary cursor-pointer shrink-0"
                      />
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-title font-semibold text-[15px] text-on-surface">
                            {item.name}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                              item.isFood
                                ? 'bg-primary-container text-on-primary-container'
                                : 'bg-surface-container-high text-on-surface-variant'
                            }`}
                          >
                            {item.isFood
                              ? getCategoryLabel(
                                  item.category ?? inferCategoryForIngredient(item.name)
                                )
                              : 'Non-bahan'}
                          </span>
                        </div>
                        <p className="font-body text-xs text-on-surface-variant tabular-nums">
                          {item.quantity} {item.unit} · {formatRupiah(item.price)}
                        </p>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Edit ${item.name}`}
                      className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container-low border border-outline-variant/60 text-on-surface-variant hover:bg-primary-container hover:text-primary transition-colors cursor-pointer shrink-0"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        edit
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Bottom Actions */}
          <section className="flex flex-col sm:flex-row gap-3 pt-2 pb-6">
            <button
              type="button"
              onClick={openAddModal}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-12 px-5 py-3 rounded-full bg-surface-container text-primary border border-outline-variant font-label text-[15px] font-semibold transition-colors hover:bg-primary-container cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                add
              </span>
              <span>Tambah item</span>
            </button>

            <button
              type="button"
              disabled={items.length === 0}
              onClick={() =>
                onSave({
                  ...draft,
                  storeName: storeName.trim() || 'Belanja Dapur',
                  dateLabel: dateLabel.trim() || '28 Nov 2026',
                  items,
                })
              }
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-12 px-5 py-3 rounded-full bg-primary text-on-primary font-label text-[15px] font-semibold shadow-sm transition-opacity hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                check
              </span>
              <span>Simpan belanja</span>
            </button>
          </section>
        </main>
      </div>

      {/* Add / Edit Item Modal */}
      {(editingItem || isAddingNew) && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="item-modal-title"
        >
          <div className="w-full max-w-md bg-surface-container rounded-3xl p-6 border border-outline-variant/60 shadow-lg flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 id="item-modal-title" className="font-headline font-semibold text-lg text-primary">
                {isAddingNew ? 'Tambah barang' : 'Edit barang'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsAddingNew(false);
                }}
                aria-label="Tutup dialog"
                className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleSaveItemModal} className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-on-surface-variant">Nama barang</span>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Bayam Hijau"
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">Jumlah</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    required
                    value={formQty}
                    onChange={(e) => setFormQty(e.target.value)}
                    className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface tabular-nums focus:border-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">Satuan</span>
                  <input
                    type="text"
                    required
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    placeholder="ikat / butir / gram"
                    className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">Harga (Rp)</span>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface tabular-nums focus:border-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Daya tahan (hari)
                  </span>
                  <input
                    type="number"
                    min="1"
                    value={formDays}
                    onChange={(e) => setFormDays(e.target.value)}
                    disabled={!formIsFood}
                    className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface tabular-nums disabled:opacity-50 focus:border-primary focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-on-surface-variant">Kategori bahan</span>
                <select
                  value={formCategory}
                  disabled={!formIsFood}
                  onChange={(e) => setFormCategory(e.target.value as PantryCategory)}
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface disabled:opacity-50 focus:border-primary focus:outline-none"
                >
                  <option value="produce">Buah &amp; Sayuran</option>
                  <option value="protein">Daging, Ikan &amp; Telur</option>
                  <option value="pantry">Bumbu &amp; Bahan Pokok</option>
                </select>
              </label>

              <label className="flex items-center gap-2.5 py-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsFood}
                  onChange={(e) => setFormIsFood(e.target.checked)}
                  className="w-5 h-5 rounded-sm border-outline text-primary focus:ring-primary"
                />
                <span className="text-sm font-medium text-on-surface">
                  Masukkan ke stok bahan dapur
                </span>
              </label>

              <div className="flex items-center gap-2 pt-2">
                {editingItem && (
                  <button
                    type="button"
                    onClick={handleDeleteEditingItem}
                    className="min-h-11 px-4 rounded-full bg-error-container text-on-error-container text-sm font-semibold hover:opacity-90 cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 min-h-11 px-5 rounded-full bg-primary text-on-primary text-sm font-semibold hover:opacity-95 cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

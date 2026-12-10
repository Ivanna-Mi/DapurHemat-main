import { useEffect, useRef, useState } from 'react';
import { SAMPLE_SCAN_DRAFT } from '../data/initialData';
import type {
  PantryCategory,
  ScanDraft,
  ScannedItem,
  UserProfile,
} from '../types';
import {
  formatRupiah,
  getCategoryLabel,
  inferCategoryForIngredient,
  inferIconForIngredient,
} from '../utils/formatters';

interface ScanStrukScreenProps {
  profile: UserProfile;
  onBack: () => void;
  onScanComplete: (draft: ScanDraft, usedAiScan: boolean) => void;
  onSaveManual: (draft: ScanDraft) => void;
  onUpgradePlus: () => void;
}

export function ScanStrukScreen({
  profile,
  onBack,
  onScanComplete,
  onSaveManual,
  onUpgradePlus,
}: ScanStrukScreenProps) {
  const [flashOn, setFlashOn] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualTab, setManualTab] = useState<'form' | 'text'>('form');
  const [showQuotaModal, setShowQuotaModal] = useState(false);
  const [manualText, setManualText] = useState(
    'Warung Bu Tini\nBayam Hijau 1 ikat Rp4500\nTempe 2 papan Rp10000\nMinyak Goreng 1 botol Rp18500'
  );

  // Structured manual receipt state
  const [manualStoreName, setManualStoreName] = useState('');
  const [manualDateLabel, setManualDateLabel] = useState('29 Nov 2026');
  const [manualItems, setManualItems] = useState<ScannedItem[]>([]);
  const [itemName, setItemName] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemUnit, setItemUnit] = useState('ikat');
  const [itemPrice, setItemPrice] = useState('');
  const [itemDays, setItemDays] = useState('3');
  const [itemIsFood, setItemIsFood] = useState(true);
  const [itemCategory, setItemCategory] = useState<PantryCategory>('produce');
  const [itemCategoryTouched, setItemCategoryTouched] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const remainingFree = Math.max(0, profile.freeScanLimit - profile.scansUsedThisMonth);
  const isQuotaReached = profile.planTier === 'free' && remainingFree <= 0;

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  async function toggleCamera() {
    if (cameraActive) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraActive(false);
      setCameraError(null);
      return;
    }

    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraError(
        'Kamera tidak tersedia di perangkat atau izin kamera belum diberikan. Kamu tetap bisa unggah foto struk atau catat manual.'
      );
    }
  }

  async function processWithGemini(payload: {
    imageBase64?: string;
    mimeType?: string;
    receiptText?: string;
    source: ScanDraft['source'];
    previewUrl?: string;
  }) {
    if (isQuotaReached) {
      setShowQuotaModal(true);
      return;
    }

    setIsScanning(true);
    setScanError(null);
    try {
      const res = await fetch('/api/scan-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: payload.imageBase64,
          mimeType: payload.mimeType,
          receiptText: payload.receiptText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memindai struk.');
      }

      const items = Array.isArray(data.items)
        ? data.items.map((item: Record<string, unknown>, idx: number) => {
            const name = String(item.name || `Item ${idx + 1}`);
            const isFood = typeof item.isFood === 'boolean' ? item.isFood : true;
            const rawCat = String(item.category || '');
            const category: PantryCategory =
              rawCat === 'produce' || rawCat === 'protein' || rawCat === 'pantry'
                ? rawCat
                : inferCategoryForIngredient(name);
            return {
              id: `scan-${Date.now()}-${idx}`,
              name,
              quantity: Number(item.quantity) || 1,
              unit: String(item.unit || 'buah'),
              price: Math.max(0, Math.round(Number(item.price) || 0)),
              isFood,
              estimatedDays: Math.max(1, Math.round(Number(item.estimatedDays) || 5)),
              icon: String(item.icon || inferIconForIngredient(name, isFood)),
              category,
            };
          })
        : [];

      onScanComplete(
        {
          storeName: String(data.storeName || 'Toko Belanja'),
          dateLabel: String(data.dateLabel || '28 Nov 2026'),
          items,
          source: payload.source,
          receiptPreviewUrl: payload.previewUrl,
        },
        true
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat membaca struk.';
      setScanError(msg);
    } finally {
      setIsScanning(false);
    }
  }

  function handleShutterClick() {
    if (isQuotaReached) {
      setShowQuotaModal(true);
      return;
    }

    if (cameraActive && videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 720;
      canvas.height = video.videoHeight || 960;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        setCameraActive(false);
        void processWithGemini({
          imageBase64: dataUrl,
          mimeType: 'image/jpeg',
          source: 'camera',
          previewUrl: dataUrl,
        });
        return;
      }
    }

    onScanComplete(
      {
        ...SAMPLE_SCAN_DRAFT,
        items: SAMPLE_SCAN_DRAFT.items.map((item) => ({ ...item })),
      },
      true
    );
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      void processWithGemini({
        imageBase64: result,
        mimeType: file.type || 'image/jpeg',
        source: 'upload',
        previewUrl: result,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function handleAddManualItem() {
    const cleanName = itemName.trim();
    if (!cleanName) return;

    const newItem: ScannedItem = {
      id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      quantity: Math.max(0.1, Number(itemQty) || 1),
      unit: itemUnit.trim() || 'buah',
      price: Math.max(0, Math.round(Number(itemPrice) || 0)),
      isFood: itemIsFood,
      estimatedDays: Math.max(1, Math.round(Number(itemDays) || 5)),
      icon: inferIconForIngredient(cleanName, itemIsFood),
      category: itemIsFood ? itemCategory : 'pantry',
    };

    setManualItems((prev) => [...prev, newItem]);
    setItemName('');
    setItemQty('1');
    setItemUnit('buah');
    setItemPrice('');
    setItemDays('5');
    setItemIsFood(true);
    setItemCategory('produce');
    setItemCategoryTouched(false);
  }

  function buildManualDraft(): ScanDraft {
    let allItems = [...manualItems];
    if (itemName.trim()) {
      const cleanName = itemName.trim();
      allItems.push({
        id: `manual-${Date.now()}-pending`,
        name: cleanName,
        quantity: Math.max(0.1, Number(itemQty) || 1),
        unit: itemUnit.trim() || 'buah',
        price: Math.max(0, Math.round(Number(itemPrice) || 0)),
        isFood: itemIsFood,
        estimatedDays: Math.max(1, Math.round(Number(itemDays) || 5)),
        icon: inferIconForIngredient(cleanName, itemIsFood),
        category: itemIsFood ? itemCategory : 'pantry',
      });
    }
    return {
      storeName: manualStoreName.trim() || 'Belanja Harian',
      dateLabel: manualDateLabel.trim() || '29 Nov 2026',
      items: allItems,
      source: 'manual',
    };
  }

  function handleSaveManualDirect(e: React.FormEvent) {
    e.preventDefault();
    const draft = buildManualDraft();
    if (draft.items.length === 0) return;
    setShowManualModal(false);
    setManualStoreName('');
    setManualItems([]);
    setItemName('');
    onSaveManual(draft);
  }

  function handleManualTextSubmit(e: React.FormEvent) {
    e.preventDefault();
    setShowManualModal(false);
    if (manualText.trim().length > 0 && !isQuotaReached) {
      void processWithGemini({
        receiptText: manualText,
        source: 'manual',
      });
    } else {
      onScanComplete(
        {
          storeName: manualStoreName.trim() || 'Belanja Harian',
          dateLabel: manualDateLabel.trim() || '29 Nov 2026',
          items: [],
          source: 'manual',
        },
        false
      );
    }
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 flex flex-col">
        {/* Contextual Back Header */}
        <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant/50 px-5 py-3 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke Beranda"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline-variant/60 text-on-surface hover:bg-primary-container transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <div className="text-center">
            <h1 className="font-title font-semibold text-base text-on-surface">Scan struk</h1>
            <p className="text-[11px] text-on-surface-variant tabular-nums">
              {profile.planTier === 'plus'
                ? 'DapurHemat+ · Scan tanpa batas'
                : `Sisa ${remainingFree} dari ${profile.freeScanLimit} scan gratis`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFlashOn((prev) => !prev)}
            aria-label={flashOn ? 'Matikan lampu kilat' : 'Nyalakan lampu kilat'}
            aria-pressed={flashOn}
            className={`inline-flex items-center justify-center w-11 h-11 rounded-full border transition-colors cursor-pointer ${
              flashOn
                ? 'bg-warning text-on-warning border-warning'
                : 'bg-surface-container border-outline-variant/60 text-on-surface hover:bg-primary-container'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {flashOn ? 'flash_on' : 'flash_off'}
            </span>
          </button>
        </header>

        {/* Camera Viewfinder & Guide */}
        <main className="flex-1 px-5 py-4 lg:py-6 flex flex-col justify-between gap-5">
          {scanError && (
            <div
              role="alert"
              className="rounded-2xl bg-error-container border border-error/30 px-4 py-3 flex items-start justify-between gap-3 text-on-error-container text-sm"
            >
              <div className="flex items-start gap-2">
                <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">
                  error
                </span>
                <div>
                  <p className="font-medium">{scanError}</p>
                  <button
                    type="button"
                    onClick={() =>
                      onScanComplete(
                        {
                          storeName: 'Pasar Segar Mandiri',
                          dateLabel: '28 Nov 2026',
                          items: [],
                          source: 'manual',
                        },
                        false
                      )
                    }
                    className="mt-1 underline font-semibold text-xs cursor-pointer"
                  >
                    Lanjut isi item manual saja
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScanError(null)}
                aria-label="Tutup pesan error"
                className="p-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          )}

          {/* Camera Area */}
          <section className="relative flex-1 min-h-96 rounded-3xl bg-on-surface overflow-hidden flex flex-col items-center justify-center p-5 border border-outline-variant">
            {cameraActive && (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="absolute inset-0 w-full h-full object-cover opacity-90"
              />
            )}

            <div className="relative z-10 mb-4 px-4 py-2 rounded-full bg-surface-container/95 text-on-surface shadow-sm">
              <p className="font-label text-[13px] font-medium text-center">
                {isScanning
                  ? 'Membaca daftar belanja dari struk...'
                  : 'Letakkan struk di dalam bingkai'}
              </p>
            </div>

            <div
              className={`relative z-10 w-64 sm:w-72 rounded-[20px] border-2 border-dashed p-3 flex items-center justify-center transition-colors ${
                flashOn ? 'border-warning bg-surface/20' : 'border-hijau-sage bg-surface/10'
              }`}
            >
              {isScanning ? (
                <div className="w-full h-56 bg-surface-container/95 rounded-xl p-4 flex flex-col items-center justify-center gap-3 text-primary">
                  <span className="material-symbols-outlined text-[36px] animate-spin" aria-hidden="true">
                    progress_activity
                  </span>
                  <p className="font-label text-sm font-semibold text-center">
                    Memproses struk...
                  </p>
                </div>
              ) : cameraActive ? (
                <div className="w-full h-56 rounded-xl border border-surface/40 flex items-end justify-center p-3">
                  <span className="text-xs font-medium text-surface bg-on-surface/70 px-3 py-1 rounded-full">
                    Kamera aktif · ketuk tombol kamera
                  </span>
                </div>
              ) : (
                <div className="w-full bg-surface-container rounded-xl p-4 shadow-sm text-on-surface flex flex-col gap-2">
                  <div className="text-center border-b border-outline-variant/60 pb-2">
                    <p className="font-label text-[13px] font-semibold text-on-surface">
                      Pasar Segar Mandiri
                    </p>
                    <p className="font-body text-xs text-on-surface-variant tabular-nums">
                      28 Nov 2026 · 09:14
                    </p>
                  </div>
                  <div className="flex flex-col gap-1 text-xs font-body tabular-nums">
                    <div className="flex justify-between">
                      <span>Bayam Hijau 1 ikat</span>
                      <span>Rp4.500</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Telur Ayam 10 btr</span>
                      <span>Rp22.000</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tomat Merah 500g</span>
                      <span>Rp8.000</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Sabun Cuci Piring</span>
                      <span>Rp12.500</span>
                    </div>
                  </div>
                  <div className="border-t border-outline-variant/60 pt-2 flex justify-between font-title text-[15px] font-semibold tabular-nums">
                    <span>Total</span>
                    <span>Rp47.000</span>
                  </div>
                </div>
              )}
            </div>

            {cameraError && (
              <p className="relative z-10 mt-3 text-xs text-kuning-lembut text-center max-w-xs">
                {cameraError}
              </p>
            )}

            <div className="relative z-10 mt-4 flex flex-col items-center gap-2">
              <div className="flex items-center gap-1.5 text-surface">
                <span className="material-symbols-outlined text-[16px] text-hijau-sage" aria-hidden="true">
                  verified_user
                </span>
                <p className="font-body text-xs text-center">
                  Struk hanya digunakan untuk mencatat belanjamu.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleCamera}
                className="text-xs font-medium text-primary-container underline hover:text-surface cursor-pointer py-1 px-2"
              >
                {cameraActive ? 'Gunakan pratinjau contoh' : 'Aktifkan kamera langsung'}
              </button>
            </div>
          </section>

          {/* Shutter & Alternative Actions */}
          <section className="flex flex-col items-center gap-4 pb-2">
            <button
              type="button"
              disabled={isScanning}
              onClick={handleShutterClick}
              aria-label="Ambil foto struk"
              className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary text-on-primary ring-4 ring-primary-container shadow-md transition-transform active:scale-95 hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[32px]" aria-hidden="true">
                photo_camera
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="w-full grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isScanning}
                onClick={() => {
                  if (isQuotaReached) {
                    setShowQuotaModal(true);
                    return;
                  }
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-12 px-3 py-2 rounded-full bg-surface-container border border-outline-variant text-primary font-label text-[13px] font-medium hover:bg-primary-container transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  photo_library
                </span>
                <span>Unggah dari galeri</span>
              </button>
              <button
                type="button"
                disabled={isScanning}
                onClick={() => setShowManualModal(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-12 px-3 py-2 rounded-full bg-surface-container border border-outline-variant text-primary font-label text-[13px] font-medium hover:bg-primary-container transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  edit_note
                </span>
                <span>Catat manual</span>
              </button>
            </div>
          </section>
        </main>
      </div>

      {/* Manual Purchase Modal */}
      {showManualModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manual-scan-title"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-surface-container rounded-3xl p-6 border border-outline-variant/60 shadow-lg flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 id="manual-scan-title" className="font-headline font-semibold text-lg text-primary">
                Catat belanja manual
              </h2>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                aria-label="Tutup modal"
                className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-surface-container-low border border-outline-variant/70">
              <button
                type="button"
                onClick={() => setManualTab('form')}
                className={`min-h-9 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  manualTab === 'form'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Isi toko &amp; barang
              </button>
              <button
                type="button"
                onClick={() => setManualTab('text')}
                className={`min-h-9 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  manualTab === 'text'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Tempel teks struk (AI)
              </button>
            </div>

            {manualTab === 'form' ? (
              <form onSubmit={handleSaveManualDirect} className="flex flex-col gap-4">
                {/* Store Name & Date */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label className="sm:col-span-2 flex flex-col gap-1">
                    <span className="text-xs font-medium text-on-surface-variant">
                      Nama toko / pasar
                    </span>
                    <input
                      type="text"
                      required
                      value={manualStoreName}
                      onChange={(e) => setManualStoreName(e.target.value)}
                      placeholder="Contoh: Warung Sayur Bu Sari"
                      className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-on-surface-variant">Tanggal</span>
                    <input
                      type="text"
                      value={manualDateLabel}
                      onChange={(e) => setManualDateLabel(e.target.value)}
                      className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>

                {/* Add Item Box */}
                <div className="rounded-2xl bg-surface-container-low border border-outline-variant/80 p-3.5 flex flex-col gap-3">
                  <p className="text-xs font-semibold text-primary">Tambah barang yang dibeli</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-on-surface-variant">
                        Nama barang
                      </span>
                      <input
                        type="text"
                        value={itemName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setItemName(val);
                          if (!itemCategoryTouched && val.trim()) {
                            setItemCategory(inferCategoryForIngredient(val));
                          }
                        }}
                        placeholder="Misal: Daging Sapi / Apel / Telur"
                        className="min-h-10 px-3 rounded-xl bg-surface-container border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-on-surface-variant">
                        Jenis barang
                      </span>
                      <select
                        value={itemIsFood ? itemCategory : 'non-food'}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === 'non-food') {
                            setItemIsFood(false);
                          } else {
                            setItemIsFood(true);
                            setItemCategory(v as PantryCategory);
                            setItemCategoryTouched(true);
                          }
                        }}
                        className="min-h-10 px-2.5 rounded-xl bg-surface-container border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                      >
                        <option value="produce">Buah &amp; Sayuran</option>
                        <option value="protein">Daging, Ikan &amp; Telur</option>
                        <option value="pantry">Bumbu &amp; Bahan Pokok</option>
                        <option value="non-food">Barang non-makanan</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-on-surface-variant">Jumlah</span>
                      <input
                        type="number"
                        step="0.5"
                        min="0.1"
                        value={itemQty}
                        onChange={(e) => setItemQty(e.target.value)}
                        className="min-h-10 px-2.5 rounded-xl bg-surface-container border border-outline-variant text-sm text-on-surface tabular-nums focus:border-primary focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-on-surface-variant">Satuan</span>
                      <input
                        type="text"
                        value={itemUnit}
                        onChange={(e) => setItemUnit(e.target.value)}
                        placeholder="kg/ikat"
                        className="min-h-10 px-2.5 rounded-xl bg-surface-container border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-on-surface-variant">Harga (Rp)</span>
                      <input
                        type="number"
                        min="0"
                        step="500"
                        value={itemPrice}
                        onChange={(e) => setItemPrice(e.target.value)}
                        placeholder="15000"
                        className="min-h-10 px-2.5 rounded-xl bg-surface-container border border-outline-variant text-sm text-on-surface tabular-nums focus:border-primary focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-on-surface-variant">Tahan (hr)</span>
                      <input
                        type="number"
                        min="1"
                        disabled={!itemIsFood}
                        value={itemDays}
                        onChange={(e) => setItemDays(e.target.value)}
                        className="min-h-10 px-2.5 rounded-xl bg-surface-container border border-outline-variant text-sm text-on-surface tabular-nums disabled:opacity-50 focus:border-primary focus:outline-none"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    disabled={!itemName.trim()}
                    onClick={handleAddManualItem}
                    className="inline-flex items-center justify-center gap-1.5 min-h-10 px-4 rounded-full bg-primary-container text-on-primary-container text-xs font-semibold hover:brightness-95 disabled:opacity-50 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      add
                    </span>
                    <span>Tambahkan barang ke daftar</span>
                  </button>
                </div>

                {/* Added Items List */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-on-surface">
                      Barang di nota ({manualItems.length})
                    </span>
                    <span className="font-bold text-primary tabular-nums">
                      Total:{' '}
                      {formatRupiah(manualItems.reduce((sum, it) => sum + it.price, 0))}
                    </span>
                  </div>

                  {manualItems.length === 0 ? (
                    <p className="text-xs text-on-surface-variant py-2 text-center bg-surface-container-low rounded-xl border border-dashed border-outline-variant">
                      Belum ada barang ditambahkan. Isi form di atas lalu klik Tambahkan barang.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto pr-1">
                      {manualItems.map((it) => (
                        <div
                          key={it.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/60 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-on-surface truncate">{it.name}</p>
                            <p className="text-on-surface-variant tabular-nums">
                              {it.quantity} {it.unit} · {formatRupiah(it.price)} ·{' '}
                              {it.isFood
                                ? getCategoryLabel(it.category ?? 'pantry')
                                : 'Non-makanan'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setManualItems((prev) => prev.filter((x) => x.id !== it.id))
                            }
                            aria-label={`Hapus ${it.name}`}
                            className="w-8 h-8 rounded-full hover:bg-error-container text-on-surface-variant hover:text-on-error-container flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <button
                    type="button"
                    disabled={manualItems.length === 0 && !itemName.trim()}
                    onClick={() => {
                      const draft = buildManualDraft();
                      if (draft.items.length === 0) return;
                      setShowManualModal(false);
                      onScanComplete(draft, false);
                    }}
                    className="flex-1 min-h-11 px-4 rounded-full bg-surface-container-low border border-outline-variant text-primary font-label text-sm font-medium hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                  >
                    Periksa dulu
                  </button>
                  <button
                    type="submit"
                    disabled={manualItems.length === 0 && !itemName.trim()}
                    className="flex-1 min-h-11 px-4 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                  >
                    Simpan belanja
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleManualTextSubmit} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface-variant">
                    Tempel catatan atau isi struk belanja (AI akan merapikan daftarnya):
                  </span>
                  <textarea
                    rows={5}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    className="w-full p-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  className="w-full min-h-11 px-4 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 cursor-pointer"
                >
                  Proses catatan dengan AI
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Freemium Quota Modal */}
      {showQuotaModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quota-modal-title"
        >
          <div className="w-full max-w-md bg-surface-container rounded-3xl p-6 border border-outline-variant/60 shadow-lg flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 id="quota-modal-title" className="font-headline font-semibold text-lg text-primary">
                Kuota scan gratis bulan ini penuh
              </h2>
              <button
                type="button"
                onClick={() => setShowQuotaModal(false)}
                aria-label="Tutup dialog"
                className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              Kamu sudah memakai {profile.freeScanLimit} scan struk gratis bulan ini. Aktifkan{' '}
              <strong className="text-on-surface">DapurHemat+</strong> untuk scan tanpa batas, sinkronisasi dapur bersama, dan rencana masak mingguan otomatis.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpgradePlus();
                  setShowQuotaModal(false);
                }}
                className="w-full min-h-12 rounded-full bg-primary text-on-primary text-sm font-semibold hover:opacity-95 cursor-pointer"
              >
                Aktifkan DapurHemat+ (Rp19.000/bulan)
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowQuotaModal(false);
                  onScanComplete(
                    {
                      storeName: 'Belanja Harian',
                      dateLabel: '28 Nov 2026',
                      items: [],
                      source: 'manual',
                    },
                    false
                  );
                }}
                className="w-full min-h-11 rounded-full bg-surface-container-low border border-outline-variant text-primary text-sm font-medium hover:bg-primary-container cursor-pointer"
              >
                Catat manual tanpa kuota
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface PremiumUpgradeModalProps {
  isOpen: boolean;
  isPlusActive: boolean;
  highlightedFeature?: string | null;
  onClose: () => void;
  onTogglePlan: (nextTier: 'free' | 'plus') => void;
}

const PREMIUM_FEATURES = [
  {
    icon: 'document_scanner',
    title: 'Scan Struk AI Tanpa Batas',
    desc: 'Bebas foto struk pasar, minimarket, atau supermarket setiap hari tanpa batas kuota 15x/bulan.',
  },
  {
    icon: 'table_view',
    title: 'Ekspor Laporan Excel (.xlsx) & Cetak Lengkap',
    desc: 'Unduh workbook 3 sheet (Ringkasan, Daftar Struk, Detail Barang) dan cetak laporan pembukuan.',
  },
  {
    icon: 'calendar_month',
    title: 'Rencana Menu 7 Hari AI sesuai Budget',
    desc: 'AI otomatis menyusun jadwal masak 7 hari sesuai target anggaran mingguan & bahan dapur.',
  },
  {
    icon: 'auto_awesome',
    title: 'Ide Resep AI Personal Tanpa Batas',
    desc: 'Buat rekomendasi resep baru dari sisa bahan di kulkas sesuai alergi & preferensi keluarga.',
  },
  {
    icon: 'group',
    title: 'Dapur Bersama hingga 5 Anggota',
    desc: 'Sinkronkan stok bahan & pengeluaran dengan pasangan, keluarga, atau teman kos secara langsung.',
  },
];

export function PremiumUpgradeModal({
  isOpen,
  isPlusActive,
  highlightedFeature,
  onClose,
  onTogglePlan,
}: PremiumUpgradeModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="premium-upgrade-title"
    >
      <div className="w-full max-w-lg bg-surface-container rounded-3xl p-6 border border-outline-variant/60 shadow-xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-oranye-tomat text-on-oranye-tomat shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                workspace_premium
              </span>
            </span>
            <div>
              <h2
                id="premium-upgrade-title"
                className="font-headline font-bold text-xl text-primary leading-tight"
              >
                DapurHemat+ Premium
              </h2>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Hemat lebih banyak waktu &amp; belanja setiap bulan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela DapurHemat+"
            className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {highlightedFeature && !isPlusActive && (
          <div className="rounded-2xl bg-secondary-container/70 border border-oranye-tomat/30 px-4 py-3 text-xs text-on-secondary-container flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[18px] text-oranye-tomat shrink-0" aria-hidden="true">
              lock
            </span>
            <span>
              <strong>{highlightedFeature}</strong> tersedia di paket <strong>DapurHemat+</strong>.
            </span>
          </div>
        )}

        {/* Pricing Comparison */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl p-4 bg-surface-container-low border border-outline-variant/70 flex flex-col gap-1">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              Paket Gratis
            </span>
            <p className="font-numeric font-bold text-lg text-on-surface tabular-nums">
              Rp0 <span className="text-xs font-normal text-on-surface-variant">/ selamanya</span>
            </p>
            <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
              15 scan struk/bln, catat manual tanpa batas, stok dapur, grafik belanja, &amp; 12 resep bawaan.
            </p>
          </div>

          <div className="rounded-2xl p-4 bg-primary-container/60 border-2 border-primary flex flex-col gap-1">
            <span className="font-label text-xs font-semibold text-primary">
              DapurHemat+ · Paling Hemat
            </span>
            <p className="font-numeric font-bold text-lg text-primary tabular-nums">
              Rp19.000 <span className="text-xs font-normal text-on-primary-container">/ bulan</span>
            </p>
            <p className="text-xs text-on-primary-container mt-1 leading-relaxed">
              Atau <strong>Rp179.000/tahun</strong> (hemat 21%). Buka semua fitur AI, Excel, &amp; Dapur Bersama.
            </p>
          </div>
        </div>

        {/* Feature Breakdown */}
        <div className="flex flex-col gap-2.5">
          <h3 className="font-label text-xs font-semibold text-on-surface-variant uppercase tracking-wide">
            5 Fitur Utama Khusus Premium
          </h3>
          <ul className="flex flex-col gap-2">
            {PREMIUM_FEATURES.map((feat) => (
              <li
                key={feat.title}
                className="flex items-start gap-3 p-3 rounded-2xl bg-surface-container-low border border-outline-variant/50"
              >
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-primary-container text-primary shrink-0">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {feat.icon}
                  </span>
                </span>
                <div className="min-w-0">
                  <p className="font-title font-semibold text-sm text-on-surface leading-snug">
                    {feat.title}
                  </p>
                  <p className="font-body text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              onTogglePlan(isPlusActive ? 'free' : 'plus');
              onClose();
            }}
            className="w-full min-h-12 px-5 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            {isPlusActive
              ? 'Kembali ke Paket Gratis'
              : 'Aktifkan DapurHemat+ (Rp19.000/bln)'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-10 rounded-full text-xs font-label font-medium text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            {isPlusActive ? 'Tutup' : 'Nanti saja, lanjut pakai Paket Gratis'}
          </button>
        </div>
      </div>
    </div>
  );
}

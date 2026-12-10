import { useEffect, useMemo, useState } from 'react';
import type { Transaction, UserProfile } from '../types';
import { formatRupiah, formatShortRupiah } from '../utils/formatters';
import {
  exportSingleReceiptToExcel,
  exportSpendingCsv,
  exportSpendingReportToExcel,
} from '../utils/excelExport';

interface RiwayatScreenProps {
  transactions: Transaction[];
  profile: UserProfile;
  onNotify?: (message: string) => void;
  onRequestUpgrade?: (feature: string) => void;
}

type PeriodFilter = 'week' | 'month' | 'custom';
type ListMode = 'cards' | 'excel-table';

export function RiwayatScreen({
  transactions,
  profile,
  onNotify,
  onRequestUpgrade,
}: RiwayatScreenProps) {
  const isPlus = profile.planTier === 'plus';
  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [selectedDateFilter, setSelectedDateFilter] = useState('2026-11');
  const [listMode, setListMode] = useState<ListMode>('cards');
  const [activeTx, setActiveTx] = useState<Transaction | null>(null);
  const [printTargetTx, setPrintTargetTx] = useState<Transaction | null>(null);

  useEffect(() => {
    function handleAfterPrint() {
      setPrintTargetTx(null);
    }
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const monthTotal = transactions.reduce((sum, tx) => sum + tx.total, 0);
  const weekTotal = transactions
    .filter((tx) => tx.weekBucket === 4)
    .reduce((sum, tx) => sum + tx.total, 0);

  const visibleTransactions = useMemo(
    () =>
      transactions.filter((tx) => {
        if (period === 'week') return tx.weekBucket === 4;
        if (period === 'custom' && selectedDateFilter) {
          return tx.isoDate.startsWith(selectedDateFilter);
        }
        return true;
      }),
    [transactions, period, selectedDateFilter]
  );

  const periodLabel =
    period === 'week'
      ? 'Minggu Ini'
      : period === 'custom' && selectedDateFilter
        ? selectedDateFilter
        : 'Bulan Ini';

  const visibleTotal = visibleTransactions.reduce((sum, tx) => sum + tx.total, 0);

  const flattenedItems = useMemo(() => {
    const rows: Array<{
      txId: string;
      dateLabel: string;
      storeName: string;
      recordedBy: string;
      name: string;
      quantity: number;
      unit: string;
      isFood: boolean;
      price: number;
    }> = [];

    visibleTransactions.forEach((tx) => {
      const recorder = tx.recordedBy || profile.name.split(' ')[0] || 'Rani';
      if (tx.items.length === 0) {
        rows.push({
          txId: tx.id,
          dateLabel: tx.dateLabel,
          storeName: tx.storeName,
          recordedBy: recorder,
          name: 'Ringkasan belanja',
          quantity: tx.itemCount,
          unit: 'item',
          isFood: true,
          price: tx.total,
        });
        return;
      }
      tx.items.forEach((item) => {
        rows.push({
          txId: tx.id,
          dateLabel: tx.dateLabel,
          storeName: tx.storeName,
          recordedBy: recorder,
          name: item.name,
          quantity: item.quantity,
          unit: item.unit,
          isFood: item.isFood,
          price: item.price,
        });
      });
    });

    return rows;
  }, [visibleTransactions, profile.name]);

  // Compute 4-week totals
  const weekTotals = ([1, 2, 3, 4] as const).map((bucket) => ({
    bucket,
    label: `Mg ${bucket}`,
    amount: transactions
      .filter((tx) => tx.weekBucket === bucket)
      .reduce((sum, tx) => sum + tx.total, 0),
  }));
  const maxWeekAmount = Math.max(...weekTotals.map((w) => w.amount), 100000);

  function handleExportExcelAll() {
    if (!isPlus) {
      onRequestUpgrade?.('Ekspor Laporan Excel (.xlsx) 3 Sheet');
      return;
    }
    const filename = exportSpendingReportToExcel({
      transactions: visibleTransactions,
      profile,
      periodLabel,
    });
    onNotify?.(`File Excel ${filename} berhasil diunduh`);
  }

  function handleExportCsvAll() {
    const filename = exportSpendingCsv(visibleTransactions, profile, periodLabel);
    onNotify?.(`File CSV ${filename} siap dibuka di Excel`);
  }

  function handlePrintFullReport() {
    if (!isPlus) {
      onRequestUpgrade?.('Cetak Laporan Pembukuan Lengkap');
      return;
    }
    setPrintTargetTx(null);
    window.setTimeout(() => {
      window.print();
    }, 60);
  }

  function handleExportSingleExcel(tx: Transaction) {
    if (!isPlus) {
      onRequestUpgrade?.('Ekspor Struk ke Excel (.xlsx)');
      return;
    }
    const filename = exportSingleReceiptToExcel(tx, profile);
    onNotify?.(`Struk ${filename} berhasil diekspor ke Excel`);
  }

  function handlePrintSingleReceipt(tx: Transaction) {
    if (!isPlus) {
      onRequestUpgrade?.('Cetak Rincian Struk Belanja');
      return;
    }
    setPrintTargetTx(tx);
    window.setTimeout(() => {
      window.print();
    }, 80);
  }

  const printTransactions = printTargetTx ? [printTargetTx] : visibleTransactions;
  const printItems = printTargetTx
    ? printTargetTx.items.map((it) => ({
        dateLabel: printTargetTx.dateLabel,
        storeName: printTargetTx.storeName,
        recordedBy:
          printTargetTx.recordedBy || profile.name.split(' ')[0] || 'Rani',
        ...it,
      }))
    : flattenedItems;
  const printTotal = printTransactions.reduce((sum, tx) => sum + tx.total, 0);

  return (
    <>
      <div className="flex flex-col gap-5 pb-2 print:hidden">
        {/* Heading */}
        <section>
          <h1 className="font-headline font-bold text-2xl lg:text-3xl text-primary tracking-tight">
            Pengeluaran belanja
          </h1>
          <p className="font-body text-sm text-on-surface-variant mt-1">
            Pantau belanja dapur, cek rincian struk, dan ekspor langsung ke Excel.
          </p>
        </section>

        {/* Period Filter Chips */}
        <section className="flex flex-wrap items-center gap-2" aria-label="Filter periode">
          <button
            type="button"
            onClick={() => setPeriod('week')}
            aria-pressed={period === 'week'}
            className={`inline-flex items-center justify-center min-h-10 px-4 py-2 rounded-full font-label text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              period === 'week'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface border border-outline-variant hover:bg-primary-container'
            }`}
          >
            Minggu ini
          </button>
          <button
            type="button"
            onClick={() => setPeriod('month')}
            aria-pressed={period === 'month'}
            className={`inline-flex items-center justify-center min-h-10 px-4 py-2 rounded-full font-label text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              period === 'month'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface border border-outline-variant hover:bg-primary-container'
            }`}
          >
            Bulan ini
          </button>
          <button
            type="button"
            onClick={() => setPeriod('custom')}
            aria-pressed={period === 'custom'}
            className={`inline-flex items-center gap-1.5 min-h-10 px-4 py-2 rounded-full font-label text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              period === 'custom'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface border border-outline-variant hover:bg-primary-container'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              calendar_today
            </span>
            <span>Pilih tanggal</span>
          </button>

          {period === 'custom' && (
            <input
              type="month"
              value={selectedDateFilter}
              onChange={(e) => setSelectedDateFilter(e.target.value)}
              aria-label="Pilih bulan transaksi"
              className="min-h-10 px-3 rounded-full bg-surface-container border border-outline-variant text-xs text-on-surface"
            />
          )}
        </section>

        {/* Excel Export & Print Card */}
        <section
          aria-label="Ekspor Excel dan cetak laporan"
          className="bg-surface-container rounded-[20px] p-4 sm:p-5 border border-outline-variant/60 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-primary-container text-primary shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                table_view
              </span>
            </span>
            <div>
              <h2 className="font-title font-semibold text-base text-on-surface">
                Ekspor & cetak laporan Excel
              </h2>
              <p className="font-body text-xs text-on-surface-variant mt-0.5 tabular-nums">
                {visibleTransactions.length} struk · {flattenedItems.length} barang belanjaan · Total{' '}
                {formatRupiah(visibleTotal)} (3 sheet: Ringkasan, Daftar Struk, Detail Barang)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
            <button
              type="button"
              disabled={visibleTransactions.length === 0}
              onClick={handleExportExcelAll}
              className="inline-flex items-center justify-center gap-1.5 min-h-10 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                {isPlus ? 'download' : 'lock'}
              </span>
              <span>{isPlus ? 'Unduh Excel (.xlsx)' : 'Excel (.xlsx) · Plus'}</span>
            </button>

            <button
              type="button"
              disabled={visibleTransactions.length === 0}
              onClick={handleExportCsvAll}
              className="inline-flex items-center justify-center gap-1.5 min-h-10 px-4 rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-label text-xs font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                csv
              </span>
              <span>Unduh CSV (Gratis)</span>
            </button>

            <button
              type="button"
              disabled={visibleTransactions.length === 0}
              onClick={handlePrintFullReport}
              className="inline-flex items-center justify-center gap-1.5 min-h-10 px-4 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                {isPlus ? 'print' : 'lock'}
              </span>
              <span>{isPlus ? 'Cetak laporan' : 'Cetak · Plus'}</span>
            </button>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Summary + Chart */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* Weekly & Monthly Summary Cards */}
            <section className="grid grid-cols-2 gap-3">
              <article className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex flex-col gap-1">
                <span className="font-body text-xs text-on-surface-variant">Minggu ini</span>
                <span className="font-numeric font-semibold text-base text-primary tabular-nums">
                  {formatRupiah(weekTotal)}
                </span>
                <span className="font-body text-xs text-primary">Lebih hemat 12%</span>
              </article>
              <article className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex flex-col gap-1">
                <span className="font-body text-xs text-on-surface-variant">Bulan ini</span>
                <span className="font-numeric font-semibold text-base text-primary tabular-nums">
                  {formatRupiah(monthTotal)}
                </span>
                <span className="font-body text-xs text-on-surface-variant tabular-nums">
                  Dari {formatRupiah(profile.monthlyBudget)}
                </span>
              </article>
            </section>

            {/* Friendly Simple Chart */}
            <section className="bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-title font-semibold text-[15px] text-on-surface">
                  Pola belanja 4 minggu
                </h2>
                <span className="font-body text-xs text-on-surface-variant">Nov 2026</span>
              </div>

              <div className="grid grid-cols-4 gap-3 items-end h-40 pt-3">
                {weekTotals.map((wk) => {
                  const heightPx = Math.max(16, Math.round((wk.amount / maxWeekAmount) * 96));
                  const isPeak = wk.amount === maxWeekAmount && wk.amount > 0;
                  return (
                    <div
                      key={wk.bucket}
                      className="flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <span className="font-body text-xs text-on-surface-variant tabular-nums">
                        {formatShortRupiah(wk.amount)}
                      </span>
                      <div
                        className={`w-full max-w-10 rounded-t-lg transition-all duration-300 ${
                          isPeak ? 'bg-oranye-tomat/85' : 'bg-hijau-sage'
                        }`}
                        style={{ height: `${heightPx}px` }}
                      />
                      <span className="font-label text-xs font-medium text-on-surface-variant">
                        {wk.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column: Transaction List & Excel Data Table Toggle */}
          <section className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-headline font-semibold text-lg text-on-surface">
                {listMode === 'cards' ? 'Riwayat transaksi' : 'Data barang di daftar struk'}
              </h2>

              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-container-high border border-outline-variant/60 shrink-0">
                <button
                  type="button"
                  onClick={() => setListMode('cards')}
                  className={`px-3 py-1.5 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    listMode === 'cards'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-primary'
                  }`}
                >
                  Daftar struk
                </button>
                <button
                  type="button"
                  onClick={() => setListMode('excel-table')}
                  className={`px-3 py-1.5 rounded-full font-label text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    listMode === 'excel-table'
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-primary'
                  }`}
                >
                  Tabel Excel ({flattenedItems.length})
                </button>
              </div>
            </div>

            {visibleTransactions.length === 0 ? (
              <div className="bg-surface-container rounded-[20px] p-6 border border-outline-variant/60 text-center text-sm text-on-surface-variant">
                Belum ada transaksi pada periode yang dipilih.
              </div>
            ) : listMode === 'cards' ? (
              <div className="flex flex-col gap-3">
                {visibleTransactions.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setActiveTx(tx)}
                    className="w-full text-left bg-surface-container rounded-[20px] p-4 border border-outline-variant/60 shadow-sm flex items-center justify-between gap-3 hover:bg-surface-container-low transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center w-10 h-10 rounded-xl shrink-0 ${
                          tx.iconTone === 'secondary'
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-primary-container text-primary'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                          {tx.icon}
                        </span>
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-title font-semibold text-[15px] text-on-surface truncate">
                          {tx.storeName}
                        </h3>
                        <p className="font-body text-xs text-on-surface-variant tabular-nums">
                          {tx.dateLabel} · {tx.itemCount} item
                          {tx.recordedBy ? ` · ${tx.recordedBy}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="font-numeric font-semibold text-base text-primary tabular-nums shrink-0">
                      {formatRupiah(tx.total)}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="bg-surface-container rounded-[20px] border border-outline-variant/60 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-primary-container/60 text-on-primary-container border-b border-outline-variant/60">
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Tanggal</th>
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Toko</th>
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Barang Belanja</th>
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Qty</th>
                        <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Kategori</th>
                        <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                          Harga
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {flattenedItems.map((row, idx) => (
                        <tr
                          key={`${row.txId}-${idx}`}
                          className="border-b border-outline-variant/40 last:border-b-0 hover:bg-surface-container-low"
                        >
                          <td className="py-2.5 px-3 text-on-surface-variant whitespace-nowrap tabular-nums">
                            {row.dateLabel}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-on-surface whitespace-nowrap">
                            {row.storeName}
                          </td>
                          <td className="py-2.5 px-3 text-on-surface">{row.name}</td>
                          <td className="py-2.5 px-3 text-on-surface-variant whitespace-nowrap tabular-nums">
                            {row.quantity} {row.unit}
                          </td>
                          <td className="py-2.5 px-3 text-on-surface-variant whitespace-nowrap">
                            {row.isFood ? 'Bahan makanan' : 'Non-makanan'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-numeric font-semibold text-primary whitespace-nowrap tabular-nums">
                            {formatRupiah(row.price)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-surface-container-high/70 border-t border-outline-variant font-semibold">
                        <td colSpan={5} className="py-2.5 px-3 text-on-surface">
                          Total ({flattenedItems.length} item dari {visibleTransactions.length} struk)
                        </td>
                        <td className="py-2.5 px-3 text-right font-numeric text-primary tabular-nums whitespace-nowrap">
                          {formatRupiah(visibleTotal)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Receipt Detail Modal */}
        {activeTx && (
          <div
            className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tx-detail-title"
          >
            <div className="w-full max-w-md bg-surface-container rounded-3xl p-6 border border-outline-variant/60 shadow-lg flex flex-col gap-4 max-h-[85vh]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="tx-detail-title" className="font-headline font-semibold text-lg text-primary">
                    {activeTx.storeName}
                  </h2>
                  <p className="text-xs text-on-surface-variant tabular-nums">
                    {activeTx.dateLabel} · {activeTx.itemCount} item
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTx(null)}
                  aria-label="Tutup rincian transaksi"
                  className="w-10 h-10 rounded-full hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>

              <div className="overflow-y-auto flex flex-col gap-2.5 py-2 border-y border-outline-variant/50">
                {activeTx.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <p className="font-medium text-on-surface">{item.name}</p>
                      <p className="text-xs text-on-surface-variant tabular-nums">
                        {item.quantity} {item.unit} ·{' '}
                        {item.isFood ? 'Bahan makanan' : 'Non-bahan'}
                      </p>
                    </div>
                    <span className="font-numeric font-semibold text-on-surface tabular-nums">
                      {formatRupiah(item.price)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-on-surface-variant">Total belanja</span>
                <span className="font-numeric font-bold text-xl text-primary tabular-nums">
                  {formatRupiah(activeTx.total)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleExportSingleExcel(activeTx)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:opacity-95 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    download
                  </span>
                  <span>Excel struk (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePrintSingleReceipt(activeTx)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-10 px-3 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                    print
                  </span>
                  <span>Cetak struk</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Print-Only Formal Spreadsheet Report */}
      <section
        id="printable-expense-report"
        className="hidden print:block bg-white text-black p-4"
        aria-label="Laporan cetak pengeluaran dan struk"
      >
        <div className="border-b-2 border-black pb-3 mb-4 flex justify-between items-end">
          <div>
            <h1 className="text-xl font-bold">
              {printTargetTx
                ? `Struk Belanja: ${printTargetTx.storeName}`
                : 'Laporan Pengeluaran & Data Struk — DapurHemat'}
            </h1>
            <p className="text-xs mt-1">
              Dapur: {profile.sharedKitchen.kitchenName} · Pemilik: {profile.name}
            </p>
          </div>
          <div className="text-right text-xs tabular-nums">
            <p>Periode: {printTargetTx ? printTargetTx.dateLabel : periodLabel}</p>
            <p>
              Total: <strong>{formatRupiah(printTotal)}</strong>
            </p>
          </div>
        </div>

        {!printTargetTx && (
          <div className="mb-5">
            <h2 className="text-sm font-bold mb-2">1. Ringkasan Pengeluaran</h2>
            <table className="w-full border-collapse border border-gray-400 text-xs mb-3">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-400 p-1.5 text-left">Anggaran Bulanan</th>
                  <th className="border border-gray-400 p-1.5 text-left">Total Periode ({periodLabel})</th>
                  <th className="border border-gray-400 p-1.5 text-left">Minggu 1</th>
                  <th className="border border-gray-400 p-1.5 text-left">Minggu 2</th>
                  <th className="border border-gray-400 p-1.5 text-left">Minggu 3</th>
                  <th className="border border-gray-400 p-1.5 text-left">Minggu 4</th>
                </tr>
              </thead>
              <tbody>
                <tr className="tabular-nums">
                  <td className="border border-gray-400 p-1.5">{formatRupiah(profile.monthlyBudget)}</td>
                  <td className="border border-gray-400 p-1.5 font-semibold">{formatRupiah(printTotal)}</td>
                  {weekTotals.map((wk) => (
                    <td key={wk.bucket} className="border border-gray-400 p-1.5">
                      {formatRupiah(wk.amount)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>

            <h2 className="text-sm font-bold mb-2">2. Daftar Struk Belanja</h2>
            <table className="w-full border-collapse border border-gray-400 text-xs mb-4">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-400 p-1.5 text-left">No</th>
                  <th className="border border-gray-400 p-1.5 text-left">Tanggal</th>
                  <th className="border border-gray-400 p-1.5 text-left">Nama Toko</th>
                  <th className="border border-gray-400 p-1.5 text-left">Dicatat Oleh</th>
                  <th className="border border-gray-400 p-1.5 text-right">Item</th>
                  <th className="border border-gray-400 p-1.5 text-right">Total (Rp)</th>
                </tr>
              </thead>
              <tbody>
                {printTransactions.map((tx, idx) => (
                  <tr key={tx.id} className="tabular-nums">
                    <td className="border border-gray-400 p-1.5">{idx + 1}</td>
                    <td className="border border-gray-400 p-1.5">{tx.dateLabel}</td>
                    <td className="border border-gray-400 p-1.5">{tx.storeName}</td>
                    <td className="border border-gray-400 p-1.5">
                      {tx.recordedBy || profile.name.split(' ')[0]}
                    </td>
                    <td className="border border-gray-400 p-1.5 text-right">{tx.itemCount}</td>
                    <td className="border border-gray-400 p-1.5 text-right">
                      {formatRupiah(tx.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div>
          <h2 className="text-sm font-bold mb-2">
            {printTargetTx ? 'Rincian Barang Struk' : '3. Rincian Barang Belanja di Daftar Struk'}
          </h2>
          <table className="w-full border-collapse border border-gray-400 text-xs">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-400 p-1.5 text-left">No</th>
                <th className="border border-gray-400 p-1.5 text-left">Tanggal</th>
                <th className="border border-gray-400 p-1.5 text-left">Toko</th>
                <th className="border border-gray-400 p-1.5 text-left">Nama Barang</th>
                <th className="border border-gray-400 p-1.5 text-left">Jumlah</th>
                <th className="border border-gray-400 p-1.5 text-left">Kategori</th>
                <th className="border border-gray-400 p-1.5 text-right">Harga</th>
              </tr>
            </thead>
            <tbody>
              {printItems.map((it, idx) => (
                <tr key={idx} className="tabular-nums">
                  <td className="border border-gray-400 p-1.5">{idx + 1}</td>
                  <td className="border border-gray-400 p-1.5">{it.dateLabel}</td>
                  <td className="border border-gray-400 p-1.5">{it.storeName}</td>
                  <td className="border border-gray-400 p-1.5">{it.name}</td>
                  <td className="border border-gray-400 p-1.5">
                    {it.quantity} {it.unit}
                  </td>
                  <td className="border border-gray-400 p-1.5">
                    {it.isFood ? 'Bahan Makanan' : 'Non-Makanan'}
                  </td>
                  <td className="border border-gray-400 p-1.5 text-right">
                    {formatRupiah(it.price)}
                  </td>
                </tr>
              ))}
              <tr className="bg-gray-100 font-bold tabular-nums">
                <td colSpan={6} className="border border-gray-400 p-1.5 text-right">
                  TOTAL
                </td>
                <td className="border border-gray-400 p-1.5 text-right">
                  {formatRupiah(printTotal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

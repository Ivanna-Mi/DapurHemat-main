import * as XLSX from 'xlsx';
import type { Transaction, UserProfile } from '../types';

export interface ExcelExportOptions {
  transactions: Transaction[];
  profile: UserProfile;
  periodLabel: string;
}

function sanitizeFilenamePart(value: string): string {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function formatPrintTimestamp(): string {
  const now = new Date();
  return now.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function applyColumnWidths(sheet: XLSX.WorkSheet, widths: number[]) {
  sheet['!cols'] = widths.map((wch) => ({ wch }));
}

export function exportSpendingReportToExcel({
  transactions,
  profile,
  periodLabel,
}: ExcelExportOptions): string {
  const workbook = XLSX.utils.book_new();

  const totalSpent = transactions.reduce((sum, tx) => sum + tx.total, 0);
  const remainingBudget = profile.monthlyBudget - totalSpent;
  const usedPercent = Math.round(
    (totalSpent / Math.max(profile.monthlyBudget, 1)) * 100
  );

  let totalFoodItems = 0;
  let totalFoodSpend = 0;
  let totalNonFoodItems = 0;
  let totalNonFoodSpend = 0;

  transactions.forEach((tx) => {
    tx.items.forEach((item) => {
      if (item.isFood) {
        totalFoodItems += 1;
        totalFoodSpend += item.price;
      } else {
        totalNonFoodItems += 1;
        totalNonFoodSpend += item.price;
      }
    });
  });

  // Sheet 1: Ringkasan Pengeluaran
  const summaryRows: Array<Array<string | number>> = [
    ['LAPORAN PENGELUARAN BELANJA - DAPURHEMAT'],
    ['Periode Laporan', periodLabel],
    ['Tanggal Cetak', formatPrintTimestamp()],
    ['Nama Pengguna', profile.name],
    ['Dapur', profile.sharedKitchen.enabled ? profile.sharedKitchen.kitchenName : 'Dapur Pribadi'],
    [],
    ['RINGKASAN ANGGARAN BULANAN', 'Nominal / Nilai'],
    ['Target Anggaran Bulanan (Rp)', profile.monthlyBudget],
    ['Total Pengeluaran Periode Ini (Rp)', totalSpent],
    ['Sisa Anggaran (Rp)', remainingBudget],
    ['Persentase Terpakai (%)', usedPercent],
    ['Jumlah Struk Tercatat', transactions.length],
    [],
    ['PENGELUARAN MINGGUAN', 'Jumlah Struk', 'Total Belanja (Rp)'],
  ];

  ([1, 2, 3, 4] as const).forEach((bucket) => {
    const bucketTxs = transactions.filter((tx) => tx.weekBucket === bucket);
    const bucketTotal = bucketTxs.reduce((s, tx) => s + tx.total, 0);
    summaryRows.push([`Minggu ${bucket}`, bucketTxs.length, bucketTotal]);
  });

  summaryRows.push(['Total 4 Minggu', transactions.length, totalSpent]);
  summaryRows.push([]);
  summaryRows.push(['RINCIAN KATEGORI BELANJA', 'Jumlah Item', 'Total Belanja (Rp)']);
  summaryRows.push(['Bahan Makanan', totalFoodItems, totalFoodSpend]);
  summaryRows.push(['Non-Bahan Makanan', totalNonFoodItems, totalNonFoodSpend]);
  summaryRows.push([
    'Total Keseluruhan Item',
    totalFoodItems + totalNonFoodItems,
    totalFoodSpend + totalNonFoodSpend,
  ]);

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  applyColumnWidths(summarySheet, [34, 22, 24]);
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Ringkasan Pengeluaran');

  // Sheet 2: Daftar Struk Belanja
  const receiptRows: Array<Array<string | number>> = [
    [
      'No',
      'Tanggal',
      'ID Struk',
      'Nama Toko',
      'Dicatat Oleh',
      'Jumlah Item',
      'Bahan Makanan (Rp)',
      'Non-Makanan (Rp)',
      'Total Struk (Rp)',
    ],
  ];

  transactions.forEach((tx, index) => {
    const foodSum = tx.items
      .filter((i) => i.isFood)
      .reduce((s, i) => s + i.price, 0);
    const nonFoodSum = tx.items
      .filter((i) => !i.isFood)
      .reduce((s, i) => s + i.price, 0);

    receiptRows.push([
      index + 1,
      tx.dateLabel,
      tx.id,
      tx.storeName,
      tx.recordedBy || profile.name.split(' ')[0] || 'Rani',
      tx.items.length || tx.itemCount,
      foodSum,
      nonFoodSum,
      tx.total,
    ]);
  });

  receiptRows.push([
    '',
    '',
    '',
    'TOTAL KESELURUHAN',
    '',
    transactions.reduce((s, tx) => s + (tx.items.length || tx.itemCount), 0),
    totalFoodSpend,
    totalNonFoodSpend,
    totalSpent,
  ]);

  const receiptsSheet = XLSX.utils.aoa_to_sheet(receiptRows);
  applyColumnWidths(receiptsSheet, [6, 15, 16, 26, 16, 13, 20, 18, 18]);
  XLSX.utils.book_append_sheet(workbook, receiptsSheet, 'Daftar Struk');

  // Sheet 3: Detail Barang di Setiap Struk
  const itemRows: Array<Array<string | number>> = [
    [
      'No',
      'Tanggal',
      'Nama Toko',
      'Nama Barang',
      'Jumlah',
      'Satuan',
      'Kategori',
      'Harga (Rp)',
      'Dicatat Oleh',
    ],
  ];

  let itemNo = 1;
  let grandItemsTotal = 0;

  transactions.forEach((tx) => {
    const recorder = tx.recordedBy || profile.name.split(' ')[0] || 'Rani';
    if (tx.items.length === 0) {
      itemRows.push([
        itemNo++,
        tx.dateLabel,
        tx.storeName,
        'Ringkasan Belanja (tanpa rincian item)',
        tx.itemCount,
        'item',
        'Bahan Makanan',
        tx.total,
        recorder,
      ]);
      grandItemsTotal += tx.total;
      return;
    }

    tx.items.forEach((item) => {
      itemRows.push([
        itemNo++,
        tx.dateLabel,
        tx.storeName,
        item.name,
        item.quantity,
        item.unit,
        item.isFood ? 'Bahan Makanan' : 'Non-Bahan Makanan',
        item.price,
        recorder,
      ]);
      grandItemsTotal += item.price;
    });
  });

  itemRows.push(['', '', '', 'TOTAL BARANG STRUK', '', '', '', grandItemsTotal, '']);

  const itemsSheet = XLSX.utils.aoa_to_sheet(itemRows);
  applyColumnWidths(itemsSheet, [6, 15, 24, 28, 10, 12, 20, 16, 15]);
  XLSX.utils.book_append_sheet(workbook, itemsSheet, 'Detail Barang Struk');

  const safePeriod = sanitizeFilenamePart(periodLabel) || 'Laporan';
  const filename = `Laporan_Belanja_DapurHemat_${safePeriod}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return filename;
}

export function exportSingleReceiptToExcel(
  tx: Transaction,
  profile: UserProfile
): string {
  const workbook = XLSX.utils.book_new();
  const recorder = tx.recordedBy || profile.name.split(' ')[0] || 'Rani';

  const rows: Array<Array<string | number>> = [
    ['STRUK BELANJA - DAPURHEMAT'],
    ['Nama Toko', tx.storeName],
    ['Tanggal Belanja', tx.dateLabel],
    ['ID Struk', tx.id],
    ['Dicatat Oleh', recorder],
    ['Total Belanja (Rp)', tx.total],
    [],
    ['No', 'Nama Barang', 'Jumlah', 'Satuan', 'Kategori', 'Harga (Rp)'],
  ];

  tx.items.forEach((item, idx) => {
    rows.push([
      idx + 1,
      item.name,
      item.quantity,
      item.unit,
      item.isFood ? 'Bahan Makanan' : 'Non-Bahan Makanan',
      item.price,
    ]);
  });

  rows.push(['', 'TOTAL STRUK', '', '', '', tx.total]);

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  applyColumnWidths(sheet, [6, 30, 12, 12, 20, 16]);
  XLSX.utils.book_append_sheet(workbook, sheet, 'Detail Struk');

  const storePart = sanitizeFilenamePart(tx.storeName) || 'Struk';
  const datePart = sanitizeFilenamePart(tx.dateLabel) || 'Tanggal';
  const filename = `Struk_${storePart}_${datePart}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return filename;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSpendingCsv(
  transactions: Transaction[],
  profile: UserProfile,
  periodLabel: string
): string {
  const header = [
    'Tanggal',
    'ID Struk',
    'Nama Toko',
    'Dicatat Oleh',
    'Nama Barang',
    'Jumlah',
    'Satuan',
    'Kategori',
    'Harga (Rp)',
    'Total Struk (Rp)',
  ];

  const lines: string[] = [header.map(escapeCsvCell).join(',')];

  transactions.forEach((tx) => {
    const recorder = tx.recordedBy || profile.name.split(' ')[0] || 'Rani';
    if (tx.items.length === 0) {
      lines.push(
        [
          tx.dateLabel,
          tx.id,
          tx.storeName,
          recorder,
          'Ringkasan Belanja',
          tx.itemCount,
          'item',
          'Bahan Makanan',
          tx.total,
          tx.total,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      return;
    }

    tx.items.forEach((item) => {
      lines.push(
        [
          tx.dateLabel,
          tx.id,
          tx.storeName,
          recorder,
          item.name,
          item.quantity,
          item.unit,
          item.isFood ? 'Bahan Makanan' : 'Non-Bahan Makanan',
          item.price,
          tx.total,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });
  });

  // UTF-8 BOM ensures Microsoft Excel renders Indonesian characters and columns properly
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safePeriod = sanitizeFilenamePart(periodLabel) || 'Laporan';
  const filename = `Data_Struk_DapurHemat_${safePeriod}.csv`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return filename;
}

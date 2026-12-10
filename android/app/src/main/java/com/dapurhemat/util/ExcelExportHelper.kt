package com.dapurhemat.util

import android.content.Context
import android.content.Intent
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.content.FileProvider
import com.dapurhemat.data.model.Transaction
import com.dapurhemat.data.model.UserProfile
import com.dapurhemat.data.model.formatRupiah
import java.io.File
import java.io.FileOutputStream

object ExcelExportHelper {

    private fun escapeXml(value: String): String =
        value
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&apos;")

    private fun escapeCsv(value: String): String {
        return if (value.contains(',') || value.contains('"') || value.contains('\n')) {
            "\"${value.replace("\"", "\"\"")}\""
        } else {
            value
        }
    }

    private fun strCell(value: String, styleId: String? = null): String {
        val styleAttr = if (styleId != null) " ss:StyleID=\"$styleId\"" else ""
        return "<Cell$styleAttr><Data ss:Type=\"String\">${escapeXml(value)}</Data></Cell>"
    }

    private fun numCell(value: Number, styleId: String? = null): String {
        val styleAttr = if (styleId != null) " ss:StyleID=\"$styleId\"" else ""
        return "<Cell$styleAttr><Data ss:Type=\"Number\">$value</Data></Cell>"
    }

    private fun row(vararg cells: String): String = "<Row>${cells.joinToString("")}</Row>"

    /**
     * Menghasilkan file Excel (.xls SpreadsheetML) multi-sheet yang langsung bisa dibuka di Microsoft Excel,
     * WPS Office, atau Google Sheets, berisi:
     * 1. Ringkasan Pengeluaran
     * 2. Daftar Struk
     * 3. Detail Barang Struk
     */
    fun exportTransactionsToExcelXml(
        context: Context,
        transactions: List<Transaction>,
        profile: UserProfile,
        periodLabel: String,
        filePrefix: String = "Laporan_Belanja_DapurHemat"
    ) {
        val totalSpent = transactions.sumOf { it.total }
        val remaining = profile.monthlyBudget - totalSpent

        val summaryRows = buildList {
            add(row(strCell("LAPORAN PENGELUARAN BELANJA - DAPURHEMAT", "Header")))
            add(row(strCell("Periode"), strCell(periodLabel)))
            add(row(strCell("Nama Pengguna"), strCell(profile.name)))
            add(row(strCell("Dapur"), strCell(profile.sharedKitchen.kitchenName)))
            add(row(strCell("Anggaran Bulanan (Rp)"), numCell(profile.monthlyBudget)))
            add(row(strCell("Total Pengeluaran (Rp)"), numCell(totalSpent)))
            add(row(strCell("Sisa Anggaran (Rp)"), numCell(remaining)))
            add(row(strCell("")))
            add(row(strCell("Minggu", "Header"), strCell("Jumlah Struk", "Header"), strCell("Total (Rp)", "Header")))
            (1..4).forEach { wk ->
                val wkTxs = transactions.filter { it.weekBucket == wk }
                add(row(strCell("Minggu $wk"), numCell(wkTxs.size), numCell(wkTxs.sumOf { it.total })))
            }
        }

        val receiptRows = buildList {
            add(
                row(
                    strCell("No", "Header"),
                    strCell("Tanggal", "Header"),
                    strCell("ID Struk", "Header"),
                    strCell("Nama Toko", "Header"),
                    strCell("Dicatat Oleh", "Header"),
                    strCell("Jumlah Item", "Header"),
                    strCell("Total (Rp)", "Header")
                )
            )
            transactions.forEachIndexed { idx, tx ->
                add(
                    row(
                        numCell(idx + 1),
                        strCell(tx.dateLabel),
                        strCell(tx.id),
                        strCell(tx.storeName),
                        strCell(tx.recordedBy ?: profile.name.substringBefore(" ")),
                        numCell(if (tx.items.isNotEmpty()) tx.items.size else tx.itemCount),
                        numCell(tx.total)
                    )
                )
            }
            add(
                row(
                    strCell(""),
                    strCell(""),
                    strCell(""),
                    strCell("TOTAL", "Header"),
                    strCell(""),
                    numCell(transactions.sumOf { if (it.items.isNotEmpty()) it.items.size else it.itemCount }),
                    numCell(totalSpent)
                )
            )
        }

        val itemRows = buildList {
            add(
                row(
                    strCell("No", "Header"),
                    strCell("Tanggal", "Header"),
                    strCell("Nama Toko", "Header"),
                    strCell("Nama Barang", "Header"),
                    strCell("Jumlah", "Header"),
                    strCell("Satuan", "Header"),
                    strCell("Kategori", "Header"),
                    strCell("Harga (Rp)", "Header")
                )
            )
            var no = 1
            transactions.forEach { tx ->
                if (tx.items.isEmpty()) {
                    add(
                        row(
                            numCell(no++),
                            strCell(tx.dateLabel),
                            strCell(tx.storeName),
                            strCell("Ringkasan Belanja"),
                            numCell(tx.itemCount),
                            strCell("item"),
                            strCell("Bahan Makanan"),
                            numCell(tx.total)
                        )
                    )
                } else {
                    tx.items.forEach { item ->
                        add(
                            row(
                                numCell(no++),
                                strCell(tx.dateLabel),
                                strCell(tx.storeName),
                                strCell(item.name),
                                numCell(item.quantity),
                                strCell(item.unit),
                                strCell(if (item.isFood) "Bahan Makanan" else "Non-Makanan"),
                                numCell(item.price)
                            )
                        )
                    }
                }
            }
        }

        val xml = """
            <?xml version="1.0" encoding="UTF-8"?>
            <?mso-application progid="Excel.Sheet"?>
            <Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
              xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
              <Styles>
                <Style ss:ID="Header">
                  <Font ss:Bold="1"/>
                  <Interior ss:Color="#E2EFE0" ss:Pattern="Solid"/>
                </Style>
              </Styles>
              <Worksheet ss:Name="Ringkasan Pengeluaran">
                <Table>${summaryRows.joinToString("")}</Table>
              </Worksheet>
              <Worksheet ss:Name="Daftar Struk">
                <Table>${receiptRows.joinToString("")}</Table>
              </Worksheet>
              <Worksheet ss:Name="Detail Barang Struk">
                <Table>${itemRows.joinToString("")}</Table>
              </Worksheet>
            </Workbook>
        """.trimIndent()

        val safePeriod = periodLabel.replace(Regex("[^a-zA-Z0-9_-]+"), "_")
        shareExportFile(
            context = context,
            fileName = "${filePrefix}_$safePeriod.xls",
            mimeType = "application/vnd.ms-excel",
            bytes = xml.toByteArray(Charsets.UTF_8),
            chooserTitle = "Buka atau Bagikan Laporan Excel"
        )
    }

    fun exportTransactionsToCsv(
        context: Context,
        transactions: List<Transaction>,
        profile: UserProfile,
        periodLabel: String
    ) {
        val sb = StringBuilder()
        sb.append('\uFEFF')
        sb.append("Tanggal,ID Struk,Nama Toko,Dicatat Oleh,Nama Barang,Jumlah,Satuan,Kategori,Harga (Rp),Total Struk (Rp)\r\n")
        transactions.forEach { tx ->
            val recorder = tx.recordedBy ?: profile.name.substringBefore(" ")
            if (tx.items.isEmpty()) {
                sb.append(
                    listOf(
                        tx.dateLabel, tx.id, tx.storeName, recorder,
                        "Ringkasan Belanja", tx.itemCount.toString(), "item",
                        "Bahan Makanan", tx.total.toString(), tx.total.toString()
                    ).joinToString(",") { escapeCsv(it) }
                ).append("\r\n")
            } else {
                tx.items.forEach { item ->
                    sb.append(
                        listOf(
                            tx.dateLabel, tx.id, tx.storeName, recorder,
                            item.name, item.quantity.toString(), item.unit,
                            if (item.isFood) "Bahan Makanan" else "Non-Makanan",
                            item.price.toString(), tx.total.toString()
                        ).joinToString(",") { escapeCsv(it) }
                    ).append("\r\n")
                }
            }
        }
        val safePeriod = periodLabel.replace(Regex("[^a-zA-Z0-9_-]+"), "_")
        shareExportFile(
            context = context,
            fileName = "Data_Struk_DapurHemat_$safePeriod.csv",
            mimeType = "text/csv",
            bytes = sb.toString().toByteArray(Charsets.UTF_8),
            chooserTitle = "Buka atau Bagikan File CSV"
        )
    }

    fun printExpenseReport(
        context: Context,
        transactions: List<Transaction>,
        profile: UserProfile,
        reportTitle: String
    ) {
        val total = transactions.sumOf { it.total }
        val itemRowsHtml = buildString {
            var no = 1
            transactions.forEach { tx ->
                if (tx.items.isEmpty()) {
                    append("<tr><td>${no++}</td><td>${escapeXml(tx.dateLabel)}</td><td>${escapeXml(tx.storeName)}</td><td>Ringkasan Belanja</td><td>${tx.itemCount} item</td><td>Bahan Makanan</td><td style='text-align:right'>${formatRupiah(tx.total)}</td></tr>")
                } else {
                    tx.items.forEach { it ->
                        append("<tr><td>${no++}</td><td>${escapeXml(tx.dateLabel)}</td><td>${escapeXml(tx.storeName)}</td><td>${escapeXml(it.name)}</td><td>${it.quantity} ${escapeXml(it.unit)}</td><td>${if (it.isFood) "Bahan Makanan" else "Non-Makanan"}</td><td style='text-align:right'>${formatRupiah(it.price)}</td></tr>")
                    }
                }
            }
        }

        val html = """
            <!doctype html>
            <html>
            <head>
              <meta charset="utf-8" />
              <style>
                body { font-family: sans-serif; padding: 16px; color: #111; font-size: 12px; }
                h1 { font-size: 18px; margin-bottom: 4px; color: #385943; }
                table { width: 100%; border-collapse: collapse; margin-top: 12px; }
                th, td { border: 1px solid #888; padding: 6px; text-align: left; }
                th { background: #E2EFE0; }
              </style>
            </head>
            <body>
              <h1>${escapeXml(reportTitle)}</h1>
              <p>Dapur: ${escapeXml(profile.sharedKitchen.kitchenName)} · Pemilik: ${escapeXml(profile.name)} · Total: <b>${formatRupiah(total)}</b></p>
              <table>
                <thead>
                  <tr><th>No</th><th>Tanggal</th><th>Toko</th><th>Barang</th><th>Qty</th><th>Kategori</th><th style="text-align:right">Harga</th></tr>
                </thead>
                <tbody>
                  $itemRowsHtml
                  <tr><th colspan="6" style="text-align:right">TOTAL</th><th style="text-align:right">${formatRupiah(total)}</th></tr>
                </tbody>
              </table>
            </body>
            </html>
        """.trimIndent()

        val webView = WebView(context)
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return
                val adapter = webView.createPrintDocumentAdapter("DapurHemat_Laporan")
                printManager.print("DapurHemat_Laporan", adapter, PrintAttributes.Builder().build())
            }
        }
        webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
    }

    private fun shareExportFile(
        context: Context,
        fileName: String,
        mimeType: String,
        bytes: ByteArray,
        chooserTitle: String
    ) {
        val dir = File(context.cacheDir, "exports").apply { mkdirs() }
        val file = File(dir, fileName)
        FileOutputStream(file).use { it.write(bytes) }

        val uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file
        )
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = mimeType
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(shareIntent, chooserTitle))
    }
}

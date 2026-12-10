package com.dapurhemat.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.TableView
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.dapurhemat.data.model.PlanTier
import com.dapurhemat.data.model.Transaction
import com.dapurhemat.data.model.formatRupiah
import com.dapurhemat.ui.DapurHematViewModel
import com.dapurhemat.ui.theme.GarisHalus
import com.dapurhemat.ui.theme.HijauContainer
import com.dapurhemat.ui.theme.HijauGelap
import com.dapurhemat.ui.theme.HijauSage
import com.dapurhemat.ui.theme.OnHijauContainer
import com.dapurhemat.ui.theme.OnOranyeTomat
import com.dapurhemat.ui.theme.OnSecondaryContainer
import com.dapurhemat.ui.theme.OranyeTomat
import com.dapurhemat.ui.theme.Putih
import com.dapurhemat.ui.theme.SecondaryContainer
import com.dapurhemat.ui.theme.TeksSekunder
import com.dapurhemat.util.ExcelExportHelper

@Composable
fun RiwayatScreen(vm: DapurHematViewModel) {
    val context = LocalContext.current
    var period by remember { mutableStateOf("month") }
    var selectedTx by remember { mutableStateOf<Transaction?>(null) }

    val monthTotal = vm.transactions.sumOf { it.total }
    val weekTotal = vm.transactions.filter { it.weekBucket == 4 }.sumOf { it.total }
    val visibleTx = if (period == "week") vm.transactions.filter { it.weekBucket == 4 } else vm.transactions
    val periodLabel = if (period == "week") "Minggu Ini" else "Bulan Ini"

    val weekTotals = (1..4).map { wk ->
        wk to vm.transactions.filter { it.weekBucket == wk }.sumOf { it.total }
    }
    val maxWeek = weekTotals.maxOfOrNull { it.second }?.coerceAtLeast(100000) ?: 100000

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Column {
            Text("Pengeluaran belanja", style = MaterialTheme.typography.headlineMedium, color = HijauGelap)
            Text("Pantau belanja dapur dan ekspor data struk ke Excel.", style = MaterialTheme.typography.bodyMedium, color = TeksSekunder)
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = period == "week", onClick = { period = "week" }, label = { Text("Minggu ini") })
            FilterChip(selected = period == "month", onClick = { period = "month" }, label = { Text("Bulan ini") })
        }

        // Ekspor Excel & Cetak Laporan Card
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Putih,
            modifier = Modifier.fillMaxWidth().border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Box(
                        modifier = Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(HijauContainer),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Default.TableView, contentDescription = null, tint = HijauGelap)
                    }
                    Column {
                        Text("Ekspor & Cetak Excel", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "${visibleTx.size} struk · ${visibleTx.sumOf { if (it.items.isNotEmpty()) it.items.size else it.itemCount }} barang",
                            style = MaterialTheme.typography.bodySmall,
                            color = TeksSekunder
                        )
                    }
                }
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            ExcelExportHelper.exportTransactionsToExcelXml(
                                context,
                                visibleTx,
                                vm.profile,
                                periodLabel
                            )
                        },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = HijauGelap),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.size(4.dp))
                        Text("Excel (.xls)", style = MaterialTheme.typography.labelMedium)
                    }
                    OutlinedButton(
                        onClick = {
                            ExcelExportHelper.exportTransactionsToCsv(
                                context,
                                visibleTx,
                                vm.profile,
                                periodLabel
                            )
                        },
                        shape = CircleShape,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("CSV", style = MaterialTheme.typography.labelMedium)
                    }
                    Button(
                        onClick = {
                            ExcelExportHelper.printExpenseReport(
                                context,
                                visibleTx,
                                vm.profile,
                                "Laporan Pengeluaran & Struk - $periodLabel"
                            )
                        },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = SecondaryContainer, contentColor = OnSecondaryContainer),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Print, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.size(4.dp))
                        Text("Cetak", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = Putih,
                modifier = Modifier.weight(1f).border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Text("Minggu ini", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                    Text(formatRupiah(weekTotal), style = MaterialTheme.typography.titleMedium, color = HijauGelap)
                    Text("Lebih hemat 12%", style = MaterialTheme.typography.bodySmall, color = HijauGelap)
                }
            }
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = Putih,
                modifier = Modifier.weight(1f).border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Text("Bulan ini", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                    Text(formatRupiah(monthTotal), style = MaterialTheme.typography.titleMedium, color = HijauGelap)
                    Text("Dari ${formatRupiah(vm.profile.monthlyBudget)}", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                }
            }
        }

        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Putih,
            modifier = Modifier.fillMaxWidth().border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("Pola belanja 4 minggu", style = MaterialTheme.typography.titleMedium)
                    Text("Nov 2026", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                }
                Row(
                    modifier = Modifier.fillMaxWidth().height(130.dp),
                    horizontalArrangement = Arrangement.SpaceAround,
                    verticalAlignment = Alignment.Bottom
                ) {
                    weekTotals.forEach { (wk, amount) ->
                        val barH = ((amount.toFloat() / maxWeek.toFloat()) * 84).dp.coerceAtLeast(14.dp)
                        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Bottom) {
                            Text("Rp${amount / 1000}rb", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                            Spacer(Modifier.height(4.dp))
                            Box(
                                modifier = Modifier
                                    .size(width = 32.dp, height = barH)
                                    .clip(RoundedCornerShape(topStart = 8.dp, topEnd = 8.dp))
                                    .background(if (amount == maxWeek) OranyeTomat else HijauSage)
                            )
                            Spacer(Modifier.height(4.dp))
                            Text("Mg $wk", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                        }
                    }
                }
            }
        }

        Text("Riwayat transaksi (ketuk untuk detail & ekspor)", style = MaterialTheme.typography.titleLarge)

        visibleTx.forEach { tx ->
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = Putih,
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
                    .clickable { selectedTx = tx }
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Box(
                            modifier = Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(HijauContainer),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Default.Storefront, contentDescription = null, tint = HijauGelap)
                        }
                        Column {
                            Text(tx.storeName, style = MaterialTheme.typography.titleMedium)
                            Text("${tx.dateLabel} · ${tx.itemCount} item", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                        }
                    }
                    Text(formatRupiah(tx.total), style = MaterialTheme.typography.titleMedium, color = HijauGelap)
                }
            }
        }
    }

    selectedTx?.let { tx ->
        AlertDialog(
            onDismissRequest = { selectedTx = null },
            title = { Text(tx.storeName) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("${tx.dateLabel} · Total ${formatRupiah(tx.total)}", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                    tx.items.forEach { item ->
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("${item.name} (${item.quantity} ${item.unit})", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                            Text(formatRupiah(item.price), style = MaterialTheme.typography.labelMedium, color = HijauGelap)
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    ExcelExportHelper.exportTransactionsToExcelXml(
                        context,
                        listOf(tx),
                        vm.profile,
                        tx.dateLabel,
                        filePrefix = "Struk_${tx.storeName}"
                    )
                }) {
                    Text("Ekspor Excel")
                }
            },
            dismissButton = {
                Row {
                    TextButton(onClick = {
                        ExcelExportHelper.printExpenseReport(
                            context,
                            listOf(tx),
                            vm.profile,
                            "Struk ${tx.storeName} (${tx.dateLabel})"
                        )
                    }) {
                        Text("Cetak")
                    }
                    TextButton(onClick = { selectedTx = null }) {
                        Text("Tutup")
                    }
                }
            }
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProfilScreen(
    vm: DapurHematViewModel,
    onLogout: () -> Unit
) {
    var memberInput by remember { mutableStateOf("") }
    var budgetInput by remember { mutableStateOf(vm.profile.monthlyBudget.toString()) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp)
    ) {
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Putih,
            modifier = Modifier.fillMaxWidth().border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
        ) {
            Row(modifier = Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier.size(52.dp).clip(CircleShape).background(HijauGelap),
                    contentAlignment = Alignment.Center
                ) {
                    Text(vm.profile.name.take(1), style = MaterialTheme.typography.titleLarge, color = Putih)
                }
                Column {
                    Text(vm.profile.name, style = MaterialTheme.typography.titleLarge)
                    Text(
                        "${vm.profile.subtitle} · ${if (vm.profile.planTier == PlanTier.PLUS) "DapurHemat+" else "Paket Gratis"}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TeksSekunder
                    )
                }
            }
        }

        // Dapur Bersama (Feature #5)
        Text("Dapur bersama", style = MaterialTheme.typography.titleLarge)
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Putih,
            modifier = Modifier.fillMaxWidth().border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column {
                        Text(vm.profile.sharedKitchen.kitchenName, style = MaterialTheme.typography.titleMedium)
                        Text("Kode undangan: ${vm.profile.sharedKitchen.inviteCode}", style = MaterialTheme.typography.bodySmall, color = HijauGelap)
                    }
                }
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    vm.profile.sharedKitchen.members.forEach { m ->
                        val active = m.name == vm.profile.sharedKitchen.activeMemberName
                        FilterChip(
                            selected = active,
                            onClick = { vm.switchActiveMember(m.name) },
                            label = { Text("${m.name} · ${m.role}") }
                        )
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = memberInput,
                        onValueChange = { memberInput = it },
                        placeholder = { Text("Undang anggota...") },
                        modifier = Modifier.weight(1f)
                    )
                    Button(
                        onClick = {
                            vm.addSharedMember(memberInput)
                            memberInput = ""
                        },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = HijauGelap)
                    ) {
                        Text("Undang")
                    }
                }
            }
        }

        // Paket DapurHemat+ & Kuota Scan
        Text("Paket & kuota scan", style = MaterialTheme.typography.titleLarge)
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Putih,
            modifier = Modifier.fillMaxWidth().border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            if (vm.profile.planTier == PlanTier.PLUS) "DapurHemat+ Aktif (Rp19rb/bln)" else "Paket Gratis (Rp0)",
                            style = MaterialTheme.typography.titleMedium
                        )
                        Text(
                            if (vm.profile.planTier == PlanTier.PLUS)
                                "Scan AI tanpa batas · Ekspor Excel & Cetak · Menu 7 hari AI · Resep AI · Dapur Bersama (5 anggota)"
                            else
                                "${vm.profile.scansUsedThisMonth} dari ${vm.profile.freeScanLimit} scan gratis terpakai bulan ini",
                            style = MaterialTheme.typography.bodySmall,
                            color = TeksSekunder
                        )
                    }
                    Button(
                        onClick = { vm.upgradeToPlus() },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = OranyeTomat, contentColor = OnOranyeTomat)
                    ) {
                        Text(if (vm.profile.planTier == PlanTier.PLUS) "Gratis" else "Upgrade")
                    }
                }
                if (vm.profile.planTier != PlanTier.PLUS) {
                    Text(
                        "Fitur Premium: Scan struk tanpa batas, Ekspor Excel 3 sheet & cetak, Rencana menu 7 hari AI sesuai budget, Ide resep AI, dan Dapur Bersama hingga 5 anggota.",
                        style = MaterialTheme.typography.bodySmall,
                        color = HijauGelap
                    )
                }
            }
        }

        // Preferensi Porsi, Anggaran & Notifikasi
        Text("Anggaran, porsi & notifikasi", style = MaterialTheme.typography.titleLarge)
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Putih,
            modifier = Modifier.fillMaxWidth().border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text("Jumlah porsi default", style = MaterialTheme.typography.titleMedium)
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { vm.updatePortions(-1) }, shape = CircleShape) { Text("-") }
                        Text("${vm.profile.defaultPortions}", style = MaterialTheme.typography.titleMedium, color = HijauGelap)
                        OutlinedButton(onClick = { vm.updatePortions(1) }, shape = CircleShape) { Text("+") }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = budgetInput,
                        onValueChange = { budgetInput = it },
                        label = { Text("Anggaran bulanan (Rp)") },
                        modifier = Modifier.weight(1f)
                    )
                    Button(
                        onClick = { vm.updateBudget(budgetInput.toIntOrNull() ?: 700000) },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = HijauGelap)
                    ) {
                        Text("Simpan")
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                        Text("Pengingat bahan hampir habis", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "Notifikasi harian jika estimasi sisa <= 2 hari",
                            style = MaterialTheme.typography.bodySmall,
                            color = TeksSekunder
                        )
                    }
                    Switch(
                        checked = vm.profile.expiryReminder,
                        onCheckedChange = { vm.toggleExpiryReminder(it) },
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = Putih,
                            checkedTrackColor = HijauGelap
                        )
                    )
                }
                OutlinedButton(
                    onClick = { vm.testExpiryNotificationNow() },
                    shape = CircleShape,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Cek & kirim notifikasi kedaluwarsa sekarang")
                }
            }
        }

        OutlinedButton(
            onClick = onLogout,
            shape = CircleShape,
            modifier = Modifier.fillMaxWidth().height(48.dp)
        ) {
            Text("Keluar dari akun")
        }
    }
}

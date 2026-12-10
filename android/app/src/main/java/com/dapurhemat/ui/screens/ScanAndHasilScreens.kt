package com.dapurhemat.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.EditNote
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.dapurhemat.data.model.PantryCategory
import com.dapurhemat.data.model.PlanTier
import com.dapurhemat.data.model.ScannedItem
import com.dapurhemat.data.model.formatRupiah
import com.dapurhemat.data.model.inferCategoryForIngredient
import com.dapurhemat.ui.DapurHematViewModel
import com.dapurhemat.ui.theme.GarisHalus
import com.dapurhemat.ui.theme.HijauContainer
import com.dapurhemat.ui.theme.HijauGelap
import com.dapurhemat.ui.theme.HijauSage
import com.dapurhemat.ui.theme.KremHangat
import com.dapurhemat.ui.theme.KremHigh
import com.dapurhemat.ui.theme.KuningLembut
import com.dapurhemat.ui.theme.OnHijauContainer
import com.dapurhemat.ui.theme.OnKuningLembut
import com.dapurhemat.ui.theme.Putih
import com.dapurhemat.ui.theme.TeksSekunder
import com.dapurhemat.ui.theme.TeksUtama

@Composable
fun ScanStrukScreen(
    vm: DapurHematViewModel,
    onBack: () -> Unit,
    onScanComplete: () -> Unit,
    onManualSaved: () -> Unit = onScanComplete
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var showManualDialog by remember { mutableStateOf(false) }

    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPermission = granted
    }

    val galleryLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null) {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                val bmp = BitmapFactory.decodeStream(stream)
                if (bmp != null) {
                    vm.scanBitmapWithGemini(bmp, preferHybridOcr = true, onSuccess = onScanComplete)
                }
            }
        }
    }

    val imageCapture = remember { ImageCapture.Builder().build() }

    LaunchedEffect(Unit) {
        if (!hasCameraPermission) {
            permissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(KremHangat)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Kembali")
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("Scan struk", style = MaterialTheme.typography.titleMedium)
                Text(
                    if (vm.profile.planTier == PlanTier.PLUS) "DapurHemat+ · Tanpa batas"
                    else "Sisa ${vm.remainingFreeScans()} dari ${vm.profile.freeScanLimit} scan gratis",
                    style = MaterialTheme.typography.bodySmall,
                    color = TeksSekunder
                )
            }
            Spacer(Modifier.size(48.dp))
        }

        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .clip(RoundedCornerShape(24.dp))
                .background(TeksUtama),
            contentAlignment = Alignment.Center
        ) {
            if (hasCameraPermission) {
                AndroidView(
                    factory = { ctx ->
                        val previewView = PreviewView(ctx)
                        val cameraProviderFuture = ProcessCameraProvider.getInstance(ctx)
                        cameraProviderFuture.addListener({
                            val provider = cameraProviderFuture.get()
                            val preview = Preview.Builder().build().also {
                                it.surfaceProvider = previewView.surfaceProvider
                            }
                            provider.unbindAll()
                            provider.bindToLifecycle(
                                lifecycleOwner,
                                CameraSelector.DEFAULT_BACK_CAMERA,
                                preview,
                                imageCapture
                            )
                        }, ContextCompat.getMainExecutor(ctx))
                        previewView
                    },
                    modifier = Modifier.fillMaxSize()
                )
            }

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.padding(20.dp)
            ) {
                Surface(shape = CircleShape, color = Putih.copy(alpha = 0.92f)) {
                    Text(
                        if (vm.isScanning) "Membaca struk dengan Gemini..." else "Letakkan struk di dalam bingkai",
                        style = MaterialTheme.typography.labelMedium,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)
                    )
                }

                Box(
                    modifier = Modifier
                        .size(width = 240.dp, height = 220.dp)
                        .border(2.dp, HijauSage, RoundedCornerShape(20.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    if (vm.isScanning) {
                        CircularProgressIndicator(color = Putih)
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(Icons.Default.VerifiedUser, contentDescription = null, tint = HijauSage, modifier = Modifier.size(16.dp))
                    Text("Struk hanya digunakan untuk mencatat belanjamu.", style = MaterialTheme.typography.bodySmall, color = Putih)
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Button(
                onClick = {
                    if (hasCameraPermission) {
                        imageCapture.takePicture(
                            ContextCompat.getMainExecutor(context),
                            object : ImageCapture.OnImageCapturedCallback() {
                                override fun onCaptureSuccess(image: ImageProxy) {
                                    val bmp = image.toBitmap()
                                    image.close()
                                    vm.scanBitmapWithGemini(bmp, preferHybridOcr = true, onSuccess = onScanComplete)
                                }

                                override fun onError(exception: ImageCaptureException) {
                                    vm.useSampleScan(onScanComplete)
                                }
                            }
                        )
                    } else {
                        vm.useSampleScan(onScanComplete)
                    }
                },
                shape = CircleShape,
                colors = ButtonDefaults.buttonColors(containerColor = HijauGelap),
                modifier = Modifier.size(72.dp)
            ) {
                Icon(Icons.Default.PhotoCamera, contentDescription = "Ambil foto struk", modifier = Modifier.size(30.dp))
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                    onClick = { galleryLauncher.launch("image/*") },
                    shape = CircleShape,
                    modifier = Modifier.weight(1f).height(48.dp)
                ) {
                    Icon(Icons.Default.PhotoLibrary, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.size(4.dp))
                    Text("Galeri", style = MaterialTheme.typography.labelMedium)
                }
                OutlinedButton(
                    onClick = { showManualDialog = true },
                    shape = CircleShape,
                    modifier = Modifier.weight(1f).height(48.dp)
                ) {
                    Icon(Icons.Default.EditNote, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.size(4.dp))
                    Text("Manual", style = MaterialTheme.typography.labelMedium)
                }
                OutlinedButton(
                    onClick = { vm.useSampleScan(onScanComplete) },
                    shape = CircleShape,
                    modifier = Modifier.weight(1f).height(48.dp)
                ) {
                    Text("Contoh", style = MaterialTheme.typography.labelMedium)
                }
            }
        }
    }

    if (showManualDialog) {
        CatatManualDialog(
            onDismiss = { showManualDialog = false },
            onSave = { storeName, dateLabel, items ->
                vm.saveManualPurchase(storeName, dateLabel, items)
                showManualDialog = false
                onManualSaved()
            }
        )
    }
}

@Composable
private fun CatatManualDialog(
    onDismiss: () -> Unit,
    onSave: (storeName: String, dateLabel: String, items: List<ScannedItem>) -> Unit
) {
    var storeName by remember { mutableStateOf("") }
    var dateLabel by remember { mutableStateOf("29 Nov 2026") }
    val addedItems = remember { mutableStateListOf<ScannedItem>() }

    var itemName by remember { mutableStateOf("") }
    var itemQty by remember { mutableStateOf("1") }
    var itemUnit by remember { mutableStateOf("ikat") }
    var itemPrice by remember { mutableStateOf("") }
    var itemDays by remember { mutableStateOf("3") }
    var itemIsFood by remember { mutableStateOf(true) }
    var itemCategory by remember { mutableStateOf(PantryCategory.PRODUCE) }
    var categoryTouched by remember { mutableStateOf(false) }

    fun appendCurrentItem() {
        val clean = itemName.trim()
        if (clean.isEmpty()) return
        addedItems.add(
            ScannedItem(
                id = "manual-${System.currentTimeMillis()}-${addedItems.size}",
                name = clean,
                quantity = itemQty.toDoubleOrNull() ?: 1.0,
                unit = itemUnit.trim().ifEmpty { "buah" },
                price = itemPrice.toIntOrNull() ?: 0,
                isFood = itemIsFood,
                estimatedDays = itemDays.toIntOrNull()?.coerceAtLeast(1) ?: 5,
                category = if (itemIsFood) itemCategory else PantryCategory.PANTRY
            )
        )
        itemName = ""
        itemQty = "1"
        itemUnit = "buah"
        itemPrice = ""
        itemDays = "5"
        itemIsFood = true
        categoryTouched = false
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Catat belanja manual") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = storeName,
                    onValueChange = { storeName = it },
                    label = { Text("Nama toko / pasar") },
                    placeholder = { Text("Contoh: Warung Bu Sari") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = dateLabel,
                    onValueChange = { dateLabel = it },
                    label = { Text("Tanggal") },
                    singleLine = true
                )
                Text("Tambah barang yang dibeli", style = MaterialTheme.typography.titleSmall, color = HijauGelap)
                OutlinedTextField(
                    value = itemName,
                    onValueChange = {
                        itemName = it
                        if (!categoryTouched && it.isNotBlank()) {
                            itemCategory = inferCategoryForIngredient(it)
                        }
                    },
                    label = { Text("Nama barang") },
                    placeholder = { Text("Misal: Dada Ayam / Apel / Telur") },
                    singleLine = true
                )
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    PantryCategory.entries.forEach { cat ->
                        FilterChip(
                            selected = itemIsFood && itemCategory == cat,
                            onClick = {
                                itemIsFood = true
                                itemCategory = cat
                                categoryTouched = true
                            },
                            label = { Text(cat.label) }
                        )
                    }
                    FilterChip(
                        selected = !itemIsFood,
                        onClick = { itemIsFood = false },
                        label = { Text("Non-bahan") }
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedTextField(
                        value = itemQty,
                        onValueChange = { itemQty = it },
                        label = { Text("Jml") },
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = itemUnit,
                        onValueChange = { itemUnit = it },
                        label = { Text("Satuan") },
                        modifier = Modifier.weight(1f)
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedTextField(
                        value = itemPrice,
                        onValueChange = { itemPrice = it },
                        label = { Text("Harga (Rp)") },
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = itemDays,
                        onValueChange = { itemDays = it },
                        enabled = itemIsFood,
                        label = { Text("Tahan (hr)") },
                        modifier = Modifier.weight(1f)
                    )
                }
                OutlinedButton(
                    onClick = { appendCurrentItem() },
                    enabled = itemName.isNotBlank(),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("+ Tambahkan barang ke daftar")
                }

                if (addedItems.isNotEmpty()) {
                    Text(
                        "Daftar (${addedItems.size} barang · ${formatRupiah(addedItems.sumOf { it.price })})",
                        style = MaterialTheme.typography.labelMedium,
                        color = HijauGelap
                    )
                    addedItems.forEach { it ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(it.name, style = MaterialTheme.typography.bodyMedium)
                                Text(
                                    "${it.quantity} ${it.unit} · ${formatRupiah(it.price)} · ${if (it.isFood) it.category.label else "Non-bahan"}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TeksSekunder
                                )
                            }
                            IconButton(onClick = { addedItems.remove(it) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Hapus")
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    if (itemName.isNotBlank()) appendCurrentItem()
                    if (addedItems.isNotEmpty()) {
                        onSave(storeName, dateLabel, addedItems.toList())
                    }
                },
                enabled = addedItems.isNotEmpty() || itemName.isNotBlank()
            ) {
                Text("Simpan")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Batal") }
        }
    )
}

@Composable
fun HasilScanScreen(
    vm: DapurHematViewModel,
    onBack: () -> Unit,
    onSaved: () -> Unit
) {
    val draft = vm.scanDraft
    val total = draft.items.sumOf { it.price }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(KremHangat)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Kembali")
            }
            Text("Periksa hasil scan", style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.size(48.dp))
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Surface(shape = RoundedCornerShape(16.dp), color = KuningLembut.copy(alpha = 0.45f)) {
                Text(
                    "Hasil scan bisa kurang tepat. Periksa sebelum menyimpan.",
                    style = MaterialTheme.typography.bodySmall,
                    color = OnKuningLembut,
                    modifier = Modifier.fillMaxWidth().padding(14.dp)
                )
            }

            Surface(
                shape = RoundedCornerShape(20.dp),
                color = Putih,
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(draft.storeName, style = MaterialTheme.typography.titleMedium)
                        Text("${draft.dateLabel} · ${draft.items.size} barang", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("Total belanja", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                        Text(formatRupiah(total), style = MaterialTheme.typography.titleLarge, color = HijauGelap)
                    }
                }
            }

            Text("Daftar barang", style = MaterialTheme.typography.titleLarge)

            draft.items.forEach { item ->
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Putih,
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Checkbox(
                            checked = item.isFood,
                            onCheckedChange = { vm.toggleDraftItemFood(item.id) }
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                Text(item.name, style = MaterialTheme.typography.titleMedium)
                                Surface(
                                    shape = CircleShape,
                                    color = if (item.isFood) HijauContainer else KremHigh
                                ) {
                                    Text(
                                        if (item.isFood) item.category.label else "Non-bahan",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = if (item.isFood) OnHijauContainer else TeksSekunder,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                    )
                                }
                            }
                            Text(
                                "${item.quantity.toInt()} ${item.unit} · ${formatRupiah(item.price)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TeksSekunder
                            )
                        }
                    }
                }
            }
        }

        Button(
            onClick = {
                vm.saveScanDraft()
                onSaved()
            },
            shape = CircleShape,
            colors = ButtonDefaults.buttonColors(containerColor = HijauGelap),
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp)
                .height(52.dp)
        ) {
            Icon(Icons.Default.Check, contentDescription = null)
            Spacer(Modifier.size(8.dp))
            Text("Simpan belanja", style = MaterialTheme.typography.labelLarge)
        }
    }
}

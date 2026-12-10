package com.dapurhemat.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AddShoppingCart
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Eco
import androidx.compose.material.icons.filled.Egg
import androidx.compose.material.icons.filled.Kitchen
import androidx.compose.material.icons.filled.RestaurantMenu
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.dapurhemat.data.model.PantryCategory
import com.dapurhemat.data.model.PantryStatus
import com.dapurhemat.data.model.formatRupiah
import com.dapurhemat.data.model.inferCategoryForIngredient
import com.dapurhemat.ui.DapurHematViewModel
import com.dapurhemat.ui.theme.ErrorContainer
import com.dapurhemat.ui.theme.GarisHalus
import com.dapurhemat.ui.theme.HijauContainer
import com.dapurhemat.ui.theme.HijauGelap
import com.dapurhemat.ui.theme.KremHangat
import com.dapurhemat.ui.theme.KremHigh
import com.dapurhemat.ui.theme.KuningLembut
import com.dapurhemat.ui.theme.OnErrorContainer
import com.dapurhemat.ui.theme.OnHijauContainer
import com.dapurhemat.ui.theme.OnKuningLembut
import com.dapurhemat.ui.theme.OnOranyeTomat
import com.dapurhemat.ui.theme.OnSecondaryContainer
import com.dapurhemat.ui.theme.OranyeTomat
import com.dapurhemat.ui.theme.Putih
import com.dapurhemat.ui.theme.SecondaryContainer
import com.dapurhemat.ui.theme.TeksSekunder

@Composable
fun DapurScreen(
    vm: DapurHematViewModel,
    onOpenResep: () -> Unit
) {
    var filter by remember { mutableStateOf("all") }
    var categoryFilter by remember { mutableStateOf<PantryCategory?>(null) }
    var searchQuery by remember { mutableStateOf("") }
    var showAddDialog by remember { mutableStateOf(false) }

    val availableCount = vm.pantry.count { it.status != PantryStatus.EMPTY }
    val soonCount = vm.pantry.count { it.status == PantryStatus.SOON }
    val cleanQuery = searchQuery.trim().lowercase()
    val filtered = vm.pantry.filter { item ->
        val statusMatch = when (filter) {
            "soon" -> item.status == PantryStatus.SOON
            "empty" -> item.status == PantryStatus.EMPTY
            else -> true
        }
        val catMatch = categoryFilter == null || item.category == categoryFilter
        val queryMatch = cleanQuery.isEmpty() ||
            item.name.lowercase().contains(cleanQuery) ||
            item.category.label.lowercase().contains(cleanQuery)
        statusMatch && catMatch && queryMatch
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text("Isi dapur", style = MaterialTheme.typography.headlineMedium, color = HijauGelap)
                Text(
                    "$availableCount bahan tersedia · $soonCount perlu segera dimasak · ${vm.profile.sharedKitchen.kitchenName}",
                    style = MaterialTheme.typography.bodySmall,
                    color = TeksSekunder
                )
            }
            Button(
                onClick = { showAddDialog = true },
                shape = CircleShape,
                colors = ButtonDefaults.buttonColors(containerColor = HijauGelap)
            ) {
                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.size(4.dp))
                Text("Tambah", style = MaterialTheme.typography.labelMedium)
            }
        }

        Button(
            onClick = onOpenResep,
            shape = CircleShape,
            colors = ButtonDefaults.buttonColors(containerColor = OranyeTomat, contentColor = OnOranyeTomat),
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
        ) {
            Icon(Icons.Default.RestaurantMenu, contentDescription = null)
            Spacer(Modifier.size(8.dp))
            Text("Cari resep & rencana masak", style = MaterialTheme.typography.labelLarge)
        }

        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Cari bayam, tomat, daging, telur...") },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
            trailingIcon = {
                if (searchQuery.isNotEmpty()) {
                    IconButton(onClick = { searchQuery = "" }) {
                        Icon(Icons.Default.Close, contentDescription = "Hapus pencarian")
                    }
                }
            },
            singleLine = true,
            shape = CircleShape,
            modifier = Modifier.fillMaxWidth()
        )

        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            FilterChip(
                selected = categoryFilter == null,
                onClick = { categoryFilter = null },
                label = { Text("Semua jenis (${vm.pantry.size})") }
            )
            FilterChip(
                selected = categoryFilter == PantryCategory.PRODUCE,
                onClick = { categoryFilter = PantryCategory.PRODUCE },
                label = { Text("Buah & Sayur (${vm.pantry.count { it.category == PantryCategory.PRODUCE }})") }
            )
            FilterChip(
                selected = categoryFilter == PantryCategory.PROTEIN,
                onClick = { categoryFilter = PantryCategory.PROTEIN },
                label = { Text("Daging & Telur (${vm.pantry.count { it.category == PantryCategory.PROTEIN }})") }
            )
            FilterChip(
                selected = categoryFilter == PantryCategory.PANTRY,
                onClick = { categoryFilter = PantryCategory.PANTRY },
                label = { Text("Bumbu & Pokok (${vm.pantry.count { it.category == PantryCategory.PANTRY }})") }
            )
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = filter == "all", onClick = { filter = "all" }, label = { Text("Semua status") })
            FilterChip(selected = filter == "soon", onClick = { filter = "soon" }, label = { Text("Segera digunakan") })
            FilterChip(selected = filter == "empty", onClick = { filter = "empty" }, label = { Text("Habis") })
        }

        filtered.forEach { item ->
            val bg = when (item.status) {
                PantryStatus.SOON -> KuningLembut.copy(alpha = 0.22f)
                PantryStatus.EMPTY -> KremHigh
                PantryStatus.FRESH -> Putih
            }
            val badgeBg = when (item.status) {
                PantryStatus.SOON -> KuningLembut
                PantryStatus.EMPTY -> ErrorContainer
                PantryStatus.FRESH -> HijauContainer
            }
            val badgeText = when (item.status) {
                PantryStatus.SOON -> if (item.daysLeft == 0) "Hari ini" else "${item.daysLeft} hari"
                PantryStatus.EMPTY -> "Habis"
                PantryStatus.FRESH -> "Segar"
            }
            val badgeColor = when (item.status) {
                PantryStatus.SOON -> OnKuningLembut
                PantryStatus.EMPTY -> OnErrorContainer
                PantryStatus.FRESH -> OnHijauContainer
            }
            val catIcon = when (item.category) {
                PantryCategory.PRODUCE -> Icons.Default.Eco
                PantryCategory.PROTEIN -> Icons.Default.Egg
                PantryCategory.PANTRY -> Icons.Default.Kitchen
            }
            val catBoxBg = when (item.category) {
                PantryCategory.PRODUCE -> HijauContainer
                PantryCategory.PROTEIN -> SecondaryContainer
                PantryCategory.PANTRY -> KremHigh
            }
            val catTint = when (item.category) {
                PantryCategory.PRODUCE -> HijauGelap
                PantryCategory.PROTEIN -> OranyeTomat
                PantryCategory.PANTRY -> TeksSekunder
            }

            Surface(
                shape = RoundedCornerShape(20.dp),
                color = bg,
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        modifier = Modifier.weight(1f).padding(end = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(catBoxBg),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(catIcon, contentDescription = null, tint = catTint)
                        }
                        Column {
                            Text(item.name, style = MaterialTheme.typography.titleMedium)
                            Text(item.category.label, style = MaterialTheme.typography.labelSmall, color = catTint)
                            val qtyLabel = if (item.status == PantryStatus.EMPTY) item.estimateText else "${item.quantity.toInt()} ${item.unit} · ${item.estimateText}"
                            val byLabel = if (item.addedBy != null) " · ${item.addedBy}" else ""
                            Text("$qtyLabel$byLabel", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                        }
                    }
                    Surface(shape = CircleShape, color = badgeBg) {
                        Text(
                            badgeText,
                            color = badgeColor,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                        )
                    }
                }
            }
        }

    }

    if (showAddDialog) {
        var name by remember { mutableStateOf("") }
        var qty by remember { mutableStateOf("1") }
        var unit by remember { mutableStateOf("ikat") }
        var daysText by remember { mutableStateOf("5") }
        var selectedCategory by remember { mutableStateOf(PantryCategory.PRODUCE) }
        var categoryTouched by remember { mutableStateOf(false) }

        AlertDialog(
            onDismissRequest = { showAddDialog = false },
            title = { Text("Tambah bahan dapur") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = name,
                        onValueChange = {
                            name = it
                            if (!categoryTouched && it.isNotBlank()) {
                                selectedCategory = inferCategoryForIngredient(it)
                            }
                        },
                        label = { Text("Nama bahan") }
                    )
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        PantryCategory.entries.forEach { cat ->
                            FilterChip(
                                selected = selectedCategory == cat,
                                onClick = {
                                    selectedCategory = cat
                                    categoryTouched = true
                                },
                                label = { Text(cat.label) }
                            )
                        }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = qty,
                            onValueChange = { qty = it },
                            label = { Text("Jumlah") },
                            modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(
                            value = unit,
                            onValueChange = { unit = it },
                            label = { Text("Satuan") },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    OutlinedTextField(
                        value = daysText,
                        onValueChange = { daysText = it },
                        label = { Text("Perkiraan tahan (hari)") }
                    )
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    if (name.isNotBlank()) {
                        vm.addPantryItem(
                            name.trim(),
                            qty.toDoubleOrNull() ?: 1.0,
                            unit.ifBlank { "buah" },
                            daysText.toIntOrNull() ?: 5,
                            selectedCategory
                        )
                    }
                    showAddDialog = false
                }) {
                    Text("Simpan")
                }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }) { Text("Batal") }
            }
        )
    }
}

@Composable
fun RekomendasiResepScreen(
    vm: DapurHematViewModel,
    onBack: () -> Unit,
    onSelectRecipe: (String) -> Unit
) {
    var tabIndex by remember { mutableIntStateOf(0) }
    var budgetCap by remember { mutableStateOf<Int?>(null) }
    var selectedIngredients by remember { mutableStateOf(setOf<String>()) }
    var weeklyBudgetTarget by remember { mutableIntStateOf(vm.profile.monthlyBudget / 4) }
    var planSelectedIngredients by remember {
        mutableStateOf(vm.pantry.filter { it.status == PantryStatus.SOON }.map { it.name }.toSet())
    }

    val availablePantry = vm.pantry.filter { it.status != PantryStatus.EMPTY && it.quantity > 0 }
    val filteredRecipes = vm.recipes.filter { recipe ->
        val budgetOk = budgetCap == null || recipe.estimatedCost <= budgetCap!!
        val ingOk = selectedIngredients.isEmpty() || selectedIngredients.any { sel ->
            recipe.ingredients.any { ing ->
                sel.contains(ing.pantryMatchKey, ignoreCase = true) ||
                    ing.pantryMatchKey.contains(sel, ignoreCase = true)
            }
        }
        budgetOk && ingOk
    }.sortedByDescending { r ->
        r.ingredients.count { vm.isIngredientAvailable(it.pantryMatchKey) }
    }

    Column(modifier = Modifier.fillMaxSize().background(KremHangat)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Kembali")
            }
            Text("Resep & Rencana Masak", style = MaterialTheme.typography.titleMedium)
        }

        TabRow(selectedTabIndex = tabIndex, containerColor = KremHangat) {
            Tab(selected = tabIndex == 0, onClick = { tabIndex = 0 }, text = { Text("Daftar resep (${vm.recipes.size})") })
            Tab(selected = tabIndex == 1, onClick = { tabIndex = 1 }, text = { Text("Rencana 7 hari") })
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            if (tabIndex == 0) {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    FilterChip(
                        selected = budgetCap == null,
                        onClick = { budgetCap = null },
                        label = { Text("Semua budget") }
                    )
                    FilterChip(
                        selected = budgetCap == 15000,
                        onClick = { budgetCap = 15000 },
                        label = { Text("≤ Rp15rb") }
                    )
                    FilterChip(
                        selected = budgetCap == 25000,
                        onClick = { budgetCap = 25000 },
                        label = { Text("≤ Rp25rb") }
                    )
                }

                Text("Filter bahan dapurmu:", style = MaterialTheme.typography.labelMedium, color = TeksSekunder)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    availablePantry.forEach { item ->
                        val active = selectedIngredients.contains(item.name)
                        FilterChip(
                            selected = active,
                            onClick = {
                                selectedIngredients = if (active) {
                                    selectedIngredients - item.name
                                } else {
                                    selectedIngredients + item.name
                                }
                            },
                            label = { Text(item.name) }
                        )
                    }
                }

                Button(
                    onClick = { vm.generateAiRecipes(selectedIngredients.toList()) },
                    enabled = !vm.isGeneratingRecipes,
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = OranyeTomat, contentColor = OnOranyeTomat),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Icon(Icons.Default.AutoAwesome, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.size(8.dp))
                    Text(if (vm.isGeneratingRecipes) "Menyusun ide resep AI..." else "Cari ide resep AI")
                }

                vm.recipeAiNotice?.let { notice ->
                    Surface(shape = RoundedCornerShape(12.dp), color = HijauContainer, modifier = Modifier.fillMaxWidth()) {
                        Text(
                            notice,
                            style = MaterialTheme.typography.bodySmall,
                            color = OnHijauContainer,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                        )
                    }
                }

                filteredRecipes.forEach { recipe ->
                    val availableCount = recipe.ingredients.count { vm.isIngredientAvailable(it.pantryMatchKey) }
                    val missing = recipe.ingredients.filterNot { vm.isIngredientAvailable(it.pantryMatchKey) }
                    Surface(
                        shape = RoundedCornerShape(20.dp),
                        color = Putih,
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
                    ) {
                        Column {
                            Image(
                                painter = painterResource(id = resolveRecipeDrawableRes(recipe.title)),
                                contentDescription = recipe.title,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(156.dp)
                                    .clip(RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp))
                            )
                            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(recipe.title, style = MaterialTheme.typography.titleMedium)
                                        Text(
                                            "${recipe.durationMinutes} menit · ${recipe.difficulty} · Est. ${formatRupiah(recipe.estimatedCost)}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = TeksSekunder
                                        )
                                    }
                                    Surface(shape = CircleShape, color = HijauContainer) {
                                        Text(
                                            "$availableCount/${recipe.ingredients.size} bahan",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = OnHijauContainer,
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                        )
                                    }
                                }
                                if (missing.isNotEmpty()) {
                                    Surface(shape = RoundedCornerShape(12.dp), color = SecondaryContainer) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth().padding(10.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Icon(Icons.Default.ShoppingBag, contentDescription = null, tint = OnSecondaryContainer, modifier = Modifier.size(16.dp))
                                            Text(
                                                "Belum tersedia: ${missing.joinToString { it.pantryMatchKey }}",
                                                style = MaterialTheme.typography.bodySmall,
                                                color = OnSecondaryContainer
                                            )
                                        }
                                    }
                                }
                                Button(
                                    onClick = { onSelectRecipe(recipe.id) },
                                    shape = CircleShape,
                                    colors = ButtonDefaults.buttonColors(containerColor = HijauGelap),
                                    modifier = Modifier.fillMaxWidth().height(48.dp)
                                ) {
                                    Text("Lihat resep")
                                }
                            }
                        }
                    }
                }
            } else {
                var editingSwapDay by remember { mutableStateOf<String?>(null) }
                var swapReason by remember { mutableStateOf("") }
                var showAiComposer by remember { mutableStateOf(false) }
                var selectedAiTheme by remember { mutableStateOf("Rumahan Nusantara") }
                var aiCustomPrompt by remember { mutableStateOf("") }
                val aiThemes = listOf(
                    "Rumahan Nusantara",
                    "Tinggi Protein",
                    "Diet & Rendah Minyak",
                    "Anak Kos Super Hemat",
                    "Menu Keluarga Variatif"
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        "Target budget mingguan: ${formatRupiah(weeklyBudgetTarget)}",
                        style = MaterialTheme.typography.titleSmall,
                        color = HijauGelap,
                        modifier = Modifier.weight(1f)
                    )
                    Surface(
                        shape = CircleShape,
                        color = if (vm.planSourceLabel.startsWith("Mode AI")) SecondaryContainer else HijauContainer
                    ) {
                        Text(
                            vm.planSourceLabel,
                            style = MaterialTheme.typography.labelSmall,
                            color = if (vm.planSourceLabel.startsWith("Mode AI")) OnSecondaryContainer else OnHijauContainer,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                        )
                    }
                }
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf(100000 to "Rp100rb", 150000 to "Rp150rb", 200000 to "Rp200rb").forEach { (valRp, label) ->
                        FilterChip(
                            selected = weeklyBudgetTarget == valRp,
                            onClick = { weeklyBudgetTarget = valRp },
                            label = { Text(label) }
                        )
                    }
                }

                Text("Bahan dapur yang diprioritaskan:", style = MaterialTheme.typography.labelMedium, color = TeksSekunder)
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    availablePantry.forEach { item ->
                        val active = planSelectedIngredients.contains(item.name)
                        FilterChip(
                            selected = active,
                            onClick = {
                                planSelectedIngredients = if (active) {
                                    planSelectedIngredients - item.name
                                } else {
                                    planSelectedIngredients + item.name
                                }
                            },
                            label = { Text(item.name) }
                        )
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            showAiComposer = false
                            vm.generateLocalBudgetMealPlan(weeklyBudgetTarget, planSelectedIngredients.toList())
                        },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = HijauGelap),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Susun dari Stok")
                    }
                    Button(
                        onClick = { showAiComposer = !showAiComposer },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = OranyeTomat, contentColor = OnOranyeTomat),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Susun dengan AI")
                    }
                }

                if (showAiComposer) {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = SecondaryContainer,
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, OranyeTomat.copy(alpha = 0.4f), RoundedCornerShape(16.dp))
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                "Personalisasi Menu AI (Tema & Catatan)",
                                style = MaterialTheme.typography.titleSmall,
                                color = OnSecondaryContainer
                            )
                            Row(
                                modifier = Modifier.horizontalScroll(rememberScrollState()),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                aiThemes.forEach { theme ->
                                    FilterChip(
                                        selected = selectedAiTheme == theme,
                                        onClick = { selectedAiTheme = theme },
                                        label = { Text(theme) }
                                    )
                                }
                            }
                            OutlinedTextField(
                                value = aiCustomPrompt,
                                onValueChange = { aiCustomPrompt = it },
                                label = { Text("Catatan khusus (opsional, mis. kurangi gorengan)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End)
                            ) {
                                TextButton(onClick = { showAiComposer = false }) {
                                    Text("Tutup")
                                }
                                Button(
                                    onClick = {
                                        val noteCopy = aiCustomPrompt
                                        showAiComposer = false
                                        vm.refreshWeeklyMealPlanWithAi(
                                            weeklyBudgetTarget,
                                            planSelectedIngredients.toList(),
                                            selectedAiTheme,
                                            noteCopy
                                        )
                                    },
                                    shape = CircleShape,
                                    colors = ButtonDefaults.buttonColors(containerColor = OranyeTomat, contentColor = OnOranyeTomat)
                                ) {
                                    Text("Generate Menu AI")
                                }
                            }
                        }
                    }
                }

                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = if (vm.remainingMenuSwaps > 0) HijauContainer else ErrorContainer,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "Tidak cocok dengan menunya? Bisa ganti pakai AI",
                            style = MaterialTheme.typography.bodySmall,
                            color = if (vm.remainingMenuSwaps > 0) OnHijauContainer else TeksSekunder,
                            modifier = Modifier.weight(1f)
                        )
                        Text(
                            "Sisa: ${vm.remainingMenuSwaps}/3",
                            style = MaterialTheme.typography.labelMedium,
                            color = if (vm.remainingMenuSwaps > 0) HijauGelap else OranyeTomat
                        )
                    }
                }

                vm.mealSwapNotice?.let { notice ->
                    Text(notice, style = MaterialTheme.typography.bodySmall, color = HijauGelap)
                }

                vm.mealPlan.forEach { day ->
                    val isEditingThis = editingSwapDay == day.day
                    val isReplacingThis = vm.replacingMealDay == day.day
                    Surface(
                        shape = RoundedCornerShape(20.dp),
                        color = Putih,
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Image(
                                    painter = painterResource(id = resolveRecipeDrawableRes(day.menuTitle)),
                                    contentDescription = day.menuTitle,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .size(72.dp)
                                        .clip(RoundedCornerShape(14.dp))
                                )
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(day.day, style = MaterialTheme.typography.labelMedium, color = HijauGelap)
                                        Text(formatRupiah(day.estimatedCost), style = MaterialTheme.typography.labelMedium, color = HijauGelap)
                                    }
                                    Text(day.menuTitle, style = MaterialTheme.typography.titleMedium)
                                    Text("Pendamping: ${day.sideDish}", style = MaterialTheme.typography.bodySmall, color = TeksSekunder)
                                }
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    "Pakai stok: ${day.usesPantry}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TeksSekunder,
                                    modifier = Modifier.weight(1f)
                                )
                                TextButton(
                                    onClick = {
                                        if (isEditingThis) {
                                            editingSwapDay = null
                                            swapReason = ""
                                        } else {
                                            editingSwapDay = day.day
                                            swapReason = ""
                                        }
                                    },
                                    enabled = vm.remainingMenuSwaps > 0 && vm.replacingMealDay == null
                                ) {
                                    Text(if (isReplacingThis) "Mengganti..." else "Ganti menu")
                                }
                            }

                            if (isEditingThis) {
                                OutlinedTextField(
                                    value = swapReason,
                                    onValueChange = { swapReason = it },
                                    label = { Text("Alasan (opsional, mis. tidak suka ikan)") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End)
                                ) {
                                    TextButton(onClick = {
                                        editingSwapDay = null
                                        swapReason = ""
                                    }) {
                                        Text("Batal")
                                    }
                                    Button(
                                        onClick = {
                                            val reasonCopy = swapReason
                                            editingSwapDay = null
                                            swapReason = ""
                                            vm.replaceMealPlanDay(day, reasonCopy, planSelectedIngredients.toList())
                                        },
                                        enabled = vm.remainingMenuSwaps > 0 && vm.replacingMealDay == null,
                                        shape = CircleShape,
                                        colors = ButtonDefaults.buttonColors(containerColor = OranyeTomat, contentColor = OnOranyeTomat)
                                    ) {
                                        Text("Generate AI (${vm.remainingMenuSwaps}x)")
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun DetailResepScreen(
    vm: DapurHematViewModel,
    recipeId: String,
    onBack: () -> Unit
) {
    val recipe = vm.recipes.firstOrNull { it.id == recipeId } ?: vm.recipes.first()
    var addedMsg by remember { mutableStateOf(false) }
    var cooked by remember { mutableStateOf(false) }

    Column(modifier = Modifier.fillMaxSize().background(KremHangat)) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Kembali")
            }
            Text("Detail resep", style = MaterialTheme.typography.titleMedium)
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Image(
                painter = painterResource(id = resolveRecipeDrawableRes(recipe.title)),
                contentDescription = recipe.title,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(200.dp)
                    .clip(RoundedCornerShape(20.dp))
            )
            Text(recipe.title, style = MaterialTheme.typography.headlineMedium, color = HijauGelap)
            Text("${recipe.durationMinutes} menit · ${recipe.servings} porsi · ${recipe.difficulty}", style = MaterialTheme.typography.bodyMedium, color = TeksSekunder)

            Text("Bahan-bahan", style = MaterialTheme.typography.titleLarge)
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = Putih,
                modifier = Modifier.fillMaxWidth().border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    recipe.ingredients.forEach { ing ->
                        val available = vm.isIngredientAvailable(ing.pantryMatchKey)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(ing.name, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                            Surface(shape = CircleShape, color = if (available) HijauContainer else SecondaryContainer) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(
                                        if (available) Icons.Default.CheckCircle else Icons.Default.ShoppingBag,
                                        contentDescription = null,
                                        tint = if (available) OnHijauContainer else OnSecondaryContainer,
                                        modifier = Modifier.size(14.dp)
                                    )
                                    Text(
                                        if (available) "Tersedia" else "Perlu dibeli",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = if (available) OnHijauContainer else OnSecondaryContainer
                                    )
                                }
                            }
                        }
                    }
                }
            }

            val missing = recipe.ingredients.filterNot { vm.isIngredientAvailable(it.pantryMatchKey) }.map { it.pantryMatchKey }
            if (missing.isNotEmpty()) {
                Button(
                    onClick = {
                        vm.addMissingToShoppingList(missing)
                        addedMsg = true
                    },
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = SecondaryContainer, contentColor = OnSecondaryContainer),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Default.AddShoppingCart, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.size(6.dp))
                    Text("Tambahkan bahan yang kurang ke daftar belanja", style = MaterialTheme.typography.labelMedium)
                }
                if (addedMsg) {
                    Text("${missing.joinToString()} ditambahkan ke daftar belanja!", color = HijauGelap, style = MaterialTheme.typography.bodySmall)
                }
            }

            Text("Langkah memasak", style = MaterialTheme.typography.titleLarge)
            recipe.steps.forEachIndexed { idx, step ->
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = Putih,
                    modifier = Modifier.fillMaxWidth().border(1.dp, GarisHalus, RoundedCornerShape(20.dp))
                ) {
                    Row(modifier = Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Box(
                            modifier = Modifier.size(28.dp).clip(CircleShape).background(HijauGelap),
                            contentAlignment = Alignment.Center
                        ) {
                            Text("${idx + 1}", color = Putih, style = MaterialTheme.typography.labelMedium)
                        }
                        Text(step, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }

            Button(
                onClick = { cooked = true },
                shape = CircleShape,
                colors = ButtonDefaults.buttonColors(containerColor = HijauGelap),
                modifier = Modifier.fillMaxWidth().height(52.dp)
            ) {
                Text(if (cooked) "Selamat memasak!" else "Mulai memasak", style = MaterialTheme.typography.labelLarge)
            }
        }
    }
}

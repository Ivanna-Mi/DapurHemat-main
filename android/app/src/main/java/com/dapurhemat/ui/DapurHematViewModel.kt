package com.dapurhemat.ui

import android.app.Application
import android.graphics.Bitmap
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.dapurhemat.BuildConfig
import com.dapurhemat.data.local.DapurDatabase
import com.dapurhemat.data.local.PantryEntity
import com.dapurhemat.data.model.MealPlanDay
import com.dapurhemat.data.model.PantryCategory
import com.dapurhemat.data.model.PantryItem
import com.dapurhemat.data.model.PantryStatus
import com.dapurhemat.data.model.PlanTier
import com.dapurhemat.data.model.Recipe
import com.dapurhemat.data.model.RecipeIngredient
import com.dapurhemat.data.model.ScanDraft
import com.dapurhemat.data.model.ScannedItem
import com.dapurhemat.data.model.SharedKitchen
import com.dapurhemat.data.model.SharedMember
import com.dapurhemat.data.model.Transaction
import com.dapurhemat.data.model.TransactionItem
import com.dapurhemat.data.model.UserProfile
import com.dapurhemat.data.model.inferCategoryForIngredient
import com.dapurhemat.data.remote.DapurHematApi
import com.dapurhemat.data.remote.MealPlanBatchRequest
import com.dapurhemat.data.remote.MealPlanDayDto
import com.dapurhemat.data.remote.MealPlanRequest
import com.dapurhemat.data.remote.PantryBatchRequest
import com.dapurhemat.data.remote.PantryItemDto
import com.dapurhemat.data.remote.ReceiptScanHelper
import com.dapurhemat.data.remote.RecipeBatchRequest
import com.dapurhemat.data.remote.RecipeDto
import com.dapurhemat.data.remote.RecipeIngredientDto
import com.dapurhemat.data.remote.ReplaceMealDayRequest
import com.dapurhemat.data.remote.ScanReceiptRequest
import com.dapurhemat.data.remote.SharedKitchenDto
import com.dapurhemat.data.remote.SharedMemberDto
import com.dapurhemat.data.remote.ShoppingListBatchRequest
import com.dapurhemat.data.remote.ShoppingListItemDto
import com.dapurhemat.data.remote.SuggestRecipesRequest
import com.dapurhemat.data.remote.TransactionDto
import com.dapurhemat.data.remote.TransactionItemDto
import com.dapurhemat.data.remote.UserProfileDto
import com.dapurhemat.worker.ExpiryReminderScheduler
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory

class DapurHematViewModel(application: Application) : AndroidViewModel(application) {

    private val api: DapurHematApi by lazy {
        Retrofit.Builder()
            .baseUrl(BuildConfig.API_BASE_URL)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(DapurHematApi::class.java)
    }

    var profile by mutableStateOf(UserProfile())
        private set

    var pantry by mutableStateOf(initialPantry())
        private set

    var recipes by mutableStateOf(initialRecipes())
        private set

    var mealPlan by mutableStateOf(initialMealPlan())
        private set

    var remainingMenuSwaps by mutableStateOf(3)
        private set

    var replacingMealDay by mutableStateOf<String?>(null)
        private set

    var mealSwapNotice by mutableStateOf<String?>(null)
        private set

    var planSourceLabel by mutableStateOf("Mode Default")
        private set

    private var localPlanVariant = 0

    private val rejectedMenuTitles = mutableListOf<String>()

    var transactions by mutableStateOf(initialTransactions())
        private set

    var shoppingList by mutableStateOf<List<String>>(emptyList())
        private set

    var scanDraft by mutableStateOf(sampleScanDraft())
        private set

    var isScanning by mutableStateOf(false)
        private set

    var scanError by mutableStateOf<String?>(null)
        private set

    var isGeneratingRecipes by mutableStateOf(false)
        private set

    var recipeAiNotice by mutableStateOf<String?>(null)
        private set

    init {
        viewModelScope.launch {
            val existing = withContext(Dispatchers.IO) {
                DapurDatabase.getInstance(getApplication()).dapurDao().getAllPantryItemsOnce()
            }
            if (existing.isEmpty()) {
                syncPantryToRoom(pantry)
            } else {
                pantry = existing.map { it.toModel() }
            }
            hydrateFromBackend()
            if (profile.expiryReminder) {
                ExpiryReminderScheduler.scheduleDailyCheck(getApplication())
            }
        }
    }

    private suspend fun syncPantryToRoom(items: List<PantryItem>) {
        withContext(Dispatchers.IO) {
            val dao = DapurDatabase.getInstance(getApplication()).dapurDao()
            dao.clearPantry()
            dao.upsertAllPantryItems(items.map { it.toEntity() })
        }
    }

    private fun currentKitchenId(): String =
        profile.sharedKitchen.inviteCode.trim().lowercase().ifBlank { "default-kitchen" }

    private suspend fun hydrateFromBackend() {
        try {
            val remote = api.getKitchenState(currentKitchenId())

            remote.profile?.let { dto ->
                profile = UserProfile(
                    name = dto.name,
                    subtitle = dto.subtitle,
                    preferences = dto.preferences,
                    allergies = dto.allergies,
                    defaultPortions = dto.defaultPortions,
                    monthlyBudget = dto.monthlyBudget,
                    expiryReminder = dto.expiryReminder,
                    planTier = if (dto.planTier.equals("plus", ignoreCase = true)) PlanTier.PLUS else PlanTier.FREE,
                    scansUsedThisMonth = dto.scansUsedThisMonth,
                    freeScanLimit = dto.freeScanLimit,
                    sharedKitchen = SharedKitchen(
                        enabled = dto.sharedKitchen.enabled,
                        kitchenName = dto.sharedKitchen.kitchenName,
                        inviteCode = dto.sharedKitchen.inviteCode,
                        activeMemberName = dto.sharedKitchen.activeMemberName,
                        members = dto.sharedKitchen.members.map {
                            SharedMember(it.id, it.name, it.role)
                        }
                    )
                )
            }

            if (remote.pantry.isNotEmpty()) {
                pantry = remote.pantry.map { dto ->
                    PantryItem(
                        id = dto.id,
                        name = dto.name,
                        quantity = dto.quantity,
                        unit = dto.unit,
                        status = runCatching { PantryStatus.valueOf(dto.status.uppercase()) }.getOrDefault(PantryStatus.FRESH),
                        daysLeft = dto.daysLeft,
                        estimateText = dto.estimateText,
                        category = runCatching { PantryCategory.valueOf(dto.category.uppercase()) }.getOrElse { inferCategoryForIngredient(dto.name) },
                        addedBy = dto.addedBy
                    )
                }
                syncPantryToRoom(pantry)
            }

            if (remote.transactions.isNotEmpty()) {
                transactions = remote.transactions.map { dto ->
                    Transaction(
                        id = dto.id,
                        storeName = dto.storeName,
                        dateLabel = dto.dateLabel,
                        weekBucket = dto.weekBucket,
                        itemCount = dto.itemCount,
                        total = dto.total,
                        recordedBy = dto.recordedBy,
                        items = dto.items.map {
                            TransactionItem(it.name, it.quantity, it.unit, it.price, it.isFood)
                        }
                    )
                }
            }

            if (remote.recipes.isNotEmpty()) {
                recipes = remote.recipes.map { dto ->
                    Recipe(
                        id = dto.id,
                        title = dto.title,
                        durationMinutes = dto.durationMinutes,
                        difficulty = dto.difficulty,
                        servings = dto.servings,
                        estimatedCost = dto.estimatedCost,
                        tags = dto.tags,
                        tipNote = dto.tipNote,
                        ingredients = dto.ingredients.map {
                            RecipeIngredient(it.name, it.amountText, it.pantryMatchKey)
                        },
                        steps = dto.steps
                    )
                }
            }

            if (remote.mealPlan.isNotEmpty()) {
                mealPlan = remote.mealPlan.map {
                    MealPlanDay(it.day, it.menuTitle, it.sideDish, it.estimatedCost, it.usesPantry)
                }
            }

            if (remote.shoppingList.isNotEmpty()) {
                shoppingList = remote.shoppingList.map { it.name }
            }
        } catch (_: Exception) {
            // Keep local Room/default data usable when the backend is unavailable.
        }
    }

    private fun syncProfileToBackend() {
        viewModelScope.launch {
            try {
                val dto = profile.toDto()
                api.syncProfile(currentKitchenId(), dto)
            } catch (_: Exception) {
                // Local state remains usable offline.
            }
        }
    }

    private fun syncRecipesToBackend() {
        viewModelScope.launch {
            try {
                api.syncRecipes(
                    currentKitchenId(),
                    RecipeBatchRequest(recipes.map { it.toDto() })
                )
            } catch (_: Exception) {
                // Local state remains usable offline.
            }
        }
    }

    private fun syncMealPlanToBackend() {
        viewModelScope.launch {
            try {
                api.syncMealPlan(
                    currentKitchenId(),
                    MealPlanBatchRequest(mealPlan.map {
                        MealPlanDayDto(it.day, it.menuTitle, it.sideDish, it.estimatedCost, it.usesPantry)
                    })
                )
            } catch (_: Exception) {
                // Local state remains usable offline.
            }
        }
    }

    private fun syncShoppingListToBackend() {
        viewModelScope.launch {
            try {
                api.syncShoppingList(
                    currentKitchenId(),
                    ShoppingListBatchRequest(shoppingList.mapIndexed { index, name ->
                        ShoppingListItemDto(
                            id = "shop-$index-${name.hashCode()}",
                            name = name,
                            checked = false
                        )
                    })
                )
            } catch (_: Exception) {
                // Local state remains usable offline.
            }
        }
    }

    fun toggleExpiryReminder(enabled: Boolean) {
        profile = profile.copy(expiryReminder = enabled)
        syncProfileToBackend()
        val ctx = getApplication<Application>()
        if (enabled) {
            viewModelScope.launch {
                syncPantryToRoom(pantry)
                ExpiryReminderScheduler.scheduleDailyCheck(ctx)
            }
        } else {
            ExpiryReminderScheduler.cancelDailyCheck(ctx)
        }
    }

    fun testExpiryNotificationNow() {
        val ctx = getApplication<Application>()
        viewModelScope.launch {
            syncPantryToRoom(pantry)
            ExpiryReminderScheduler.triggerImmediateCheck(ctx)
        }
    }

    fun remainingFreeScans(): Int =
        (profile.freeScanLimit - profile.scansUsedThisMonth).coerceAtLeast(0)

    fun canUseAiScan(): Boolean =
        profile.planTier == PlanTier.PLUS || remainingFreeScans() > 0

    fun upgradeToPlus() {
        profile = profile.copy(
            planTier = if (profile.planTier == PlanTier.PLUS) PlanTier.FREE else PlanTier.PLUS
        )
        syncProfileToBackend()
    }

    fun updateBudget(newBudget: Int) {
        profile = profile.copy(monthlyBudget = newBudget.coerceAtLeast(50000))
        syncProfileToBackend()
    }

    fun updatePortions(delta: Int) {
        val next = (profile.defaultPortions + delta).coerceIn(1, 10)
        profile = profile.copy(defaultPortions = next)
        syncProfileToBackend()
    }

    fun addSharedMember(memberName: String) {
        val clean = memberName.trim()
        if (clean.isEmpty()) return
        val updated = profile.sharedKitchen.members + SharedMember(
            id = "m-${System.currentTimeMillis()}",
            name = clean,
            role = "Anggota"
        )
        profile = profile.copy(
            sharedKitchen = profile.sharedKitchen.copy(members = updated)
        )
        syncProfileToBackend()
    }

    fun switchActiveMember(memberName: String) {
        profile = profile.copy(
            sharedKitchen = profile.sharedKitchen.copy(activeMemberName = memberName)
        )
        syncProfileToBackend()
    }

    fun scanBitmapWithGemini(bitmap: Bitmap, preferHybridOcr: Boolean = true, onSuccess: () -> Unit) {
        if (!canUseAiScan()) {
            scanError = "Kuota scan gratis bulan ini habis. Upgrade ke DapurHemat+ atau catat manual."
            return
        }

        viewModelScope.launch {
            isScanning = true
            scanError = null
            try {
                val request = if (preferHybridOcr) {
                    val ocrText = ReceiptScanHelper.extractTextOnDevice(bitmap)
                    if (ocrText.isNotBlank()) {
                        ScanReceiptRequest(receiptText = ocrText)
                    } else {
                        val b64 = ReceiptScanHelper.bitmapToCompressedBase64(bitmap)
                        ScanReceiptRequest(imageBase64 = b64, mimeType = "image/jpeg")
                    }
                } else {
                    val b64 = ReceiptScanHelper.bitmapToCompressedBase64(bitmap)
                    ScanReceiptRequest(imageBase64 = b64, mimeType = "image/jpeg")
                }

                val response = api.scanReceipt(request)
                scanDraft = ScanDraft(
                    storeName = response.storeName,
                    dateLabel = response.dateLabel,
                    items = response.items.mapIndexed { idx, it ->
                        val cat = when (it.category?.lowercase()) {
                            "produce" -> PantryCategory.PRODUCE
                            "protein" -> PantryCategory.PROTEIN
                            "pantry" -> PantryCategory.PANTRY
                            else -> inferCategoryForIngredient(it.name)
                        }
                        ScannedItem(
                            id = "scan-${System.currentTimeMillis()}-$idx",
                            name = it.name,
                            quantity = it.quantity,
                            unit = it.unit,
                            price = it.price,
                            isFood = it.isFood,
                            estimatedDays = it.estimatedDays,
                            category = cat
                        )
                    }
                )
                profile = profile.copy(scansUsedThisMonth = profile.scansUsedThisMonth + 1)
                syncProfileToBackend()
                onSuccess()
            } catch (e: Exception) {
                scanError = e.message ?: "Gagal membaca struk. Coba ulangi atau catat manual."
            } finally {
                isScanning = false
            }
        }
    }

    fun useSampleScan(onSuccess: () -> Unit) {
        scanDraft = sampleScanDraft()
        profile = profile.copy(scansUsedThisMonth = profile.scansUsedThisMonth + 1)
        syncProfileToBackend()
        onSuccess()
    }

    fun toggleDraftItemFood(itemId: String) {
        scanDraft = scanDraft.copy(
            items = scanDraft.items.map {
                if (it.id == itemId) it.copy(isFood = !it.isFood) else it
            }
        )
    }

    fun saveManualPurchase(
        storeName: String,
        dateLabel: String,
        items: List<ScannedItem>
    ) {
        if (items.isEmpty()) return
        scanDraft = ScanDraft(
            storeName = storeName.trim().ifEmpty { "Belanja Harian" },
            dateLabel = dateLabel.trim().ifEmpty { "29 Nov 2026" },
            items = items
        )
        saveScanDraft()
    }

    fun saveScanDraft() {
        val activeFirstName = profile.sharedKitchen.activeMemberName.substringBefore(" ")
        val total = scanDraft.items.sumOf { it.price }
        val tx = Transaction(
            id = "tx-${System.currentTimeMillis()}",
            storeName = scanDraft.storeName,
            dateLabel = scanDraft.dateLabel,
            weekBucket = 4,
            itemCount = scanDraft.items.size,
            total = total,
            recordedBy = activeFirstName,
            items = scanDraft.items.map {
                TransactionItem(it.name, it.quantity, it.unit, it.price, it.isFood)
            }
        )
        transactions = listOf(tx) + transactions

        val foodItems = scanDraft.items.filter { it.isFood }
        val nextPantry = pantry.toMutableList()
        foodItems.forEach { food ->
            val idx = nextPantry.indexOfFirst { it.name.equals(food.name, ignoreCase = true) }
            val status = if (food.estimatedDays <= 2) PantryStatus.SOON else PantryStatus.FRESH
            val est = if (food.estimatedDays <= 1) "perkiraan habis hari ini" else "perkiraan ${food.estimatedDays} hari lagi"
            if (idx >= 0) {
                val old = nextPantry[idx]
                val newQty = if (old.status == PantryStatus.EMPTY) food.quantity else old.quantity + food.quantity
                nextPantry[idx] = old.copy(
                    quantity = newQty,
                    status = status,
                    daysLeft = food.estimatedDays,
                    estimateText = est,
                    category = food.category,
                    addedBy = activeFirstName
                )
            } else {
                nextPantry.add(
                    0,
                    PantryItem(
                        id = "p-${System.currentTimeMillis()}-${food.name.hashCode()}",
                        name = food.name,
                        quantity = food.quantity,
                        unit = food.unit,
                        status = status,
                        daysLeft = food.estimatedDays,
                        estimateText = est,
                        category = food.category,
                        addedBy = activeFirstName
                    )
                )
            }
        }
        pantry = nextPantry
        val kitchenId = profile.sharedKitchen.inviteCode.lowercase().ifBlank { "default-kitchen" }
        viewModelScope.launch {
            syncPantryToRoom(nextPantry)
            runCatching {
                api.createTransaction(
                    kitchenId = kitchenId,
                    transaction = TransactionDto(
                        id = tx.id,
                        storeName = tx.storeName,
                        dateLabel = tx.dateLabel,
                        isoDate = "2026-12-04",
                        weekBucket = tx.weekBucket,
                        itemCount = tx.itemCount,
                        total = tx.total,
                        recordedBy = tx.recordedBy,
                        items = tx.items.map {
                            TransactionItemDto(it.name, it.quantity, it.unit, it.price, it.isFood)
                        }
                    )
                )
                api.syncAllPantry(
                    kitchenId = kitchenId,
                    request = PantryBatchRequest(
                        items = nextPantry.map { p ->
                            PantryItemDto(
                                id = p.id,
                                name = p.name,
                                quantity = p.quantity,
                                unit = p.unit,
                                status = p.status.name.lowercase(),
                                daysLeft = p.daysLeft,
                                estimateText = p.estimateText,
                                category = p.category.name.lowercase(),
                                addedBy = p.addedBy
                            )
                        }
                    )
                )
            }
            if (profile.expiryReminder && foodItems.any { it.estimatedDays <= 2 }) {
                ExpiryReminderScheduler.triggerImmediateCheck(getApplication())
            }
        }
    }

    fun addPantryItem(
        name: String,
        quantity: Double,
        unit: String,
        daysLeft: Int,
        category: PantryCategory = inferCategoryForIngredient(name)
    ) {
        val status = when {
            quantity <= 0 -> PantryStatus.EMPTY
            daysLeft <= 2 -> PantryStatus.SOON
            else -> PantryStatus.FRESH
        }
        val activeFirstName = profile.sharedKitchen.activeMemberName.substringBefore(" ")
        val newItem = PantryItem(
            id = "p-${System.currentTimeMillis()}",
            name = name,
            quantity = quantity,
            unit = unit,
            status = status,
            daysLeft = if (status == PantryStatus.EMPTY) null else daysLeft,
            estimateText = if (status == PantryStatus.EMPTY) "Habis · perlu beli lagi" else "perkiraan $daysLeft hari lagi",
            category = category,
            addedBy = if (profile.sharedKitchen.enabled) activeFirstName else null
        )
        val updated = listOf(newItem) + pantry
        pantry = updated
        val kitchenId = profile.sharedKitchen.inviteCode.lowercase().ifBlank { "default-kitchen" }
        viewModelScope.launch {
            syncPantryToRoom(updated)
            runCatching {
                api.upsertPantryItem(
                    kitchenId = kitchenId,
                    id = newItem.id,
                    item = PantryItemDto(
                        id = newItem.id,
                        name = newItem.name,
                        quantity = newItem.quantity,
                        unit = newItem.unit,
                        status = newItem.status.name.lowercase(),
                        daysLeft = newItem.daysLeft,
                        estimateText = newItem.estimateText,
                        category = newItem.category.name.lowercase(),
                        addedBy = newItem.addedBy
                    )
                )
            }
            if (profile.expiryReminder && status == PantryStatus.SOON) {
                ExpiryReminderScheduler.triggerImmediateCheck(getApplication())
            }
        }
    }

    fun addMissingToShoppingList(items: List<String>) {
        val merged = (shoppingList + items).distinct()
        shoppingList = merged
        syncShoppingListToBackend()
    }

    fun generateLocalBudgetMealPlan(weeklyBudget: Int, selectedIngredients: List<String>) {
        val available = pantry.filter { it.status != PantryStatus.EMPTY && it.quantity > 0 }
        val dayNames = listOf("Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu")
        val dailyCap = (weeklyBudget / 7).coerceAtLeast(8000)

        val scored = recipes.sortedByDescending { recipe ->
            val selectedHits = selectedIngredients.count { sel ->
                recipe.ingredients.any { ing ->
                    sel.contains(ing.pantryMatchKey, ignoreCase = true) ||
                        ing.pantryMatchKey.contains(sel, ignoreCase = true)
                }
            }
            val availCount = recipe.ingredients.count { isIngredientAvailable(it.pantryMatchKey) }
            val budgetBonus = if (recipe.estimatedCost <= dailyCap) 25 else 0
            selectedHits * 50 + availCount * 10 + budgetBonus
        }

        if (scored.isEmpty()) return
        val usedTitles = mutableSetOf<String>()
        var runningCost = 0
        val variantOffset = localPlanVariant++
        mealPlan = dayNames.mapIndexed { idx, day ->
            val remainingDays = 7 - idx
            val remainingBudget = (weeklyBudget - runningCost).coerceAtLeast(0)
            val maxToday = (remainingBudget / remainingDays).coerceAtLeast(8000)
            val shift = (idx * 2 + variantOffset) % scored.size
            val rotated = scored.drop(shift) + scored.take(shift)
            val picked = rotated.firstOrNull { it.estimatedCost <= maxToday && it.title !in usedTitles }
                ?: rotated.firstOrNull { it.title !in usedTitles }
                ?: rotated.firstOrNull { it.estimatedCost <= maxToday }
                ?: rotated.minBy { it.estimatedCost }
            usedTitles.add(picked.title)
            val finalCost = picked.estimatedCost.coerceAtMost(maxToday).coerceAtLeast(8000)
            runningCost += finalCost
            val used = available.filter { item ->
                picked.ingredients.any { ing ->
                    item.name.contains(ing.pantryMatchKey, ignoreCase = true) ||
                        ing.pantryMatchKey.contains(item.name, ignoreCase = true)
                }
            }.map { it.name }
            MealPlanDay(
                day = day,
                menuTitle = picked.title,
                sideDish = "Sambal & pelengkap hemat",
                estimatedCost = finalCost,
                usesPantry = if (used.isNotEmpty()) used.take(3).joinToString(", ") else "Bumbu dapur"
            )
        }
        syncMealPlanToBackend()
        planSourceLabel = "Mode Stok Lokal · Instan"
        remainingMenuSwaps = 3
        rejectedMenuTitles.clear()
        mealSwapNotice = "Mode Stok Lokal: disusun dari ${recipes.size} katalog resep dapur."
    }

    private fun buildThematicAiFallbackPlan(
        theme: String,
        customPrompt: String,
        weeklyBudget: Int,
        selectedIngredients: List<String>
    ) {
        val dayNames = listOf("Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu")
        val themeBank = when (theme) {
            "Tinggi Protein" -> listOf(
                Triple("Dada Ayam Panggang Madu Bawang", "Tumis buncis wortel wijen", 28000),
                Triple("Ikan Kembung Pesmol Bumbu Kuning", "Lalapan timun segar", 25000),
                Triple("Rolade Tahu Daging Ayam Kukus", "Sup bening bayam jagung", 22000),
                Triple("Telur Pindang Kecap & Tahu", "Tumis sawi bawang putih", 18000),
                Triple("Ayam Tumis Brokoli Saus Tiram", "Nasi hangat", 29000),
                Triple("Pepes Ikan Patin & Tahu Kemangi", "Sayur asem segar", 25000),
                Triple("Chicken Teriyaki Rumahan Hemat", "Salad kol wortel", 27000)
            )
            "Diet & Rendah Minyak" -> listOf(
                Triple("Ayam Kukus Jahe & Daun Bawang", "Brokoli rebus & tomat", 24000),
                Triple("Sup Ikan Kuah Asam Segar", "Nasi hangat porsi sedang", 25000),
                Triple("Pecel Sayur Bumbu Kacang Sangrai", "Tempe panggang & telur rebus", 16000),
                Triple("Pepes Tahu Jamur Tanpa Minyak", "Sayur bening bayam tomat", 15000),
                Triple("Soto Ayam Bening Tanpa Santan", "Jeruk nipis & sambal rebus", 25000),
                Triple("Capcay Kuah Rebus Tinggi Serat", "Pisang ambon segar", 18000),
                Triple("Shabu Sayur & Dada Ayam Rumahan", "Saus kecap bawang putih", 26000)
            )
            "Anak Kos Super Hemat" -> listOf(
                Triple("Nasi Telur Pontianak Kecap Bawang", "Timun potong & kerupuk", 11000),
                Triple("Orek Tempe Kering Tahan 3 Hari", "Sayur bening bayam", 13000),
                Triple("Sarden Tumis Cabai & Tomat", "Tahu putih goreng krispi", 16000),
                Triple("Bakwan Jagung & Sambal Terasi", "Sayur bayam bening kilat", 12000),
                Triple("Tahu Cabai Garam Bawang Putih", "Tumis kangkung bawang", 12000),
                Triple("Mie Tek-Tek Kuah Telur Sayur", "Acar timun cabai rawit", 13000),
                Triple("Nasi Goreng Magelangan Hemat", "Pisang panggang madu", 14000)
            )
            "Menu Keluarga Variatif" -> listOf(
                Triple("Semur Ayam Kentang Kecap Manis", "Tumis buncis wortel", 28000),
                Triple("Sayur Lodeh Labu & Tempe", "Ikan goreng & sambal", 19000),
                Triple("Fuyunghai Telur Saus Asam Manis", "Sup jagung bening", 22000),
                Triple("Ikan Kembung Goreng Sambal Dabu", "Sayur asem segar", 26000),
                Triple("Bakso Tahu Kuah Kaldu Hangat", "Sawi rebus & bawang goreng", 21000),
                Triple("Ayam Ungkep Goreng Serundeng", "Lalapan & sambal terasi", 28000),
                Triple("Nasi Uduk Rice Cooker Komplit", "Telur balado & bihun", 25000)
            )
            else -> listOf(
                Triple("Nasi Liwet Teri Rice Cooker", "Tempe mendoan & sambal terasi", 22000),
                Triple("Soto Betawi Susu Ringan", "Emping & acar timun", 28000),
                Triple("Garang Asem Ayam Kampung", "Tahu goreng & lalapan", 26000),
                Triple("Gado-Gado Siram Sayur Segar", "Kerupuk & telur rebus", 19000),
                Triple("Ikan Tongkol Suwir Cabai Hijau", "Sayur bening bayam jagung", 24000),
                Triple("Rawon Daging Hemat Kuah Hitam", "Tauge pendek & telur asin", 30000),
                Triple("Mangut Lele Kemangi Kuah Santan", "Tempe goreng & lalap", 23000)
            )
        }
        val totalBase = themeBank.sumOf { it.third }.coerceAtLeast(1)
        val scale = if (weeklyBudget < totalBase) weeklyBudget.toDouble() / totalBase else 1.0
        val noteSuffix = if (customPrompt.isNotBlank()) " (${customPrompt.trim()})" else ""
        val priorityHint = selectedIngredients.take(2).joinToString(", ")

        mealPlan = dayNames.mapIndexed { idx, day ->
            val (title, side, baseCost) = themeBank[idx % themeBank.size]
            val scaledCost = ((baseCost * scale).toInt() / 500 * 500).coerceAtLeast(8000)
            MealPlanDay(
                day = day,
                menuTitle = title,
                sideDish = "$side$noteSuffix",
                estimatedCost = scaledCost,
                usesPantry = if (priorityHint.isNotEmpty()) "Prioritas: $priorityHint" else "Bumbu & stok dapur"
            )
        }
        syncMealPlanToBackend()
        planSourceLabel = "Mode AI · Tema: $theme"
        remainingMenuSwaps = 3
        rejectedMenuTitles.clear()
        mealSwapNotice = "Simulasi AI · Tema \"$theme\": disusun berbeda dari katalog stok lokal."
    }

    fun refreshWeeklyMealPlanWithAi(
        weeklyBudget: Int = profile.monthlyBudget / 4,
        selectedIngredients: List<String> = emptyList(),
        theme: String = "Rumahan Nusantara",
        customPrompt: String = ""
    ) {
        val currentTitles = mealPlan.map { it.menuTitle }
        viewModelScope.launch {
            try {
                val resp = api.generateMealPlan(
                    MealPlanRequest(
                        pantryItems = pantry.map {
                            mapOf(
                                "name" to it.name,
                                "quantity" to it.quantity,
                                "unit" to it.unit,
                                "status" to it.status.name.lowercase()
                            )
                        },
                        selectedIngredients = selectedIngredients,
                        allergies = profile.allergies,
                        preferences = profile.preferences,
                        portions = profile.defaultPortions,
                        weeklyBudget = weeklyBudget,
                        theme = theme,
                        customPrompt = customPrompt,
                        avoidMenus = currentTitles
                    )
                )
                if (resp.plan.isNotEmpty()) {
                    mealPlan = resp.plan.map {
                        MealPlanDay(it.day, it.menuTitle, it.sideDish, it.estimatedCost, it.usesPantry)
                    }
                    syncMealPlanToBackend()
                    planSourceLabel = "Mode AI · Tema: $theme"
                    remainingMenuSwaps = 3
                    rejectedMenuTitles.clear()
                    mealSwapNotice = "AI menyusun menu 7 hari tema \"$theme\"."
                }
            } catch (_: Exception) {
                buildThematicAiFallbackPlan(theme, customPrompt, weeklyBudget, selectedIngredients)
            }
        }
    }

    fun replaceMealPlanDay(
        dayPlan: MealPlanDay,
        reason: String = "",
        selectedIngredients: List<String> = emptyList()
    ) {
        if (remainingMenuSwaps <= 0 || replacingMealDay != null) return
        replacingMealDay = dayPlan.day
        mealSwapNotice = null

        val avoidMenus = (mealPlan.map { it.menuTitle } + rejectedMenuTitles + dayPlan.menuTitle)
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .distinct()

        viewModelScope.launch {
            try {
                val resp = api.replaceMealDay(
                    ReplaceMealDayRequest(
                        day = dayPlan.day,
                        currentMenuTitle = dayPlan.menuTitle,
                        excludedMenus = avoidMenus,
                        reason = reason,
                        pantryItems = pantry.map {
                            mapOf(
                                "name" to it.name,
                                "quantity" to it.quantity,
                                "unit" to it.unit,
                                "status" to it.status.name.lowercase()
                            )
                        },
                        selectedIngredients = selectedIngredients,
                        allergies = profile.allergies,
                        preferences = profile.preferences,
                        portions = profile.defaultPortions,
                        dailyBudget = dayPlan.estimatedCost.coerceAtLeast(8000)
                    )
                )
                val nextDay = MealPlanDay(
                    day = dayPlan.day,
                    menuTitle = resp.item.menuTitle,
                    sideDish = resp.item.sideDish,
                    estimatedCost = resp.item.estimatedCost.coerceAtLeast(0),
                    usesPantry = resp.item.usesPantry
                )
                mealPlan = mealPlan.map { if (it.day == dayPlan.day) nextDay else it }
                syncMealPlanToBackend()
                rejectedMenuTitles.add(dayPlan.menuTitle)
                remainingMenuSwaps = (remainingMenuSwaps - 1).coerceAtLeast(0)
                mealSwapNotice = "Menu ${dayPlan.day} diganti ke ${nextDay.menuTitle}. Sisa kuota: $remainingMenuSwaps/3."
            } catch (_: Exception) {
                val available = pantry.filter { it.status != PantryStatus.EMPTY && it.quantity > 0 }
                val avoidLower = avoidMenus.map { it.lowercase() }.toSet()
                val candidate = recipes.firstOrNull { it.title.lowercase() !in avoidLower }
                    ?: recipes.firstOrNull { !it.title.equals(dayPlan.menuTitle, ignoreCase = true) }
                if (candidate != null) {
                    val used = available.filter { item ->
                        candidate.ingredients.any { ing ->
                            item.name.contains(ing.pantryMatchKey, ignoreCase = true) ||
                                ing.pantryMatchKey.contains(item.name, ignoreCase = true)
                        }
                    }.map { it.name }
                    val nextDay = MealPlanDay(
                        day = dayPlan.day,
                        menuTitle = candidate.title,
                        sideDish = "Sambal & pelengkap hemat",
                        estimatedCost = candidate.estimatedCost.coerceAtLeast(8000),
                        usesPantry = if (used.isNotEmpty()) used.take(3).joinToString(", ") else "Bumbu dapur"
                    )
                    mealPlan = mealPlan.map { if (it.day == dayPlan.day) nextDay else it }
                    syncMealPlanToBackend()
                    rejectedMenuTitles.add(dayPlan.menuTitle)
                    remainingMenuSwaps = (remainingMenuSwaps - 1).coerceAtLeast(0)
                    mealSwapNotice = "Mode hemat (AI offline): menu ${dayPlan.day} diganti ke ${nextDay.menuTitle}. Sisa kuota: $remainingMenuSwaps/3."
                } else {
                    mealSwapNotice = "Tidak ada alternatif menu lain yang tersedia."
                }
            } finally {
                replacingMealDay = null
            }
        }
    }

    fun isIngredientAvailable(key: String): Boolean =
        pantry.any {
            it.status != PantryStatus.EMPTY &&
                it.quantity > 0 &&
                (it.name.contains(key, ignoreCase = true) || key.contains(it.name, ignoreCase = true))
        }

    fun generateAiRecipes(selectedIngredients: List<String> = emptyList()) {
        if (isGeneratingRecipes) return
        isGeneratingRecipes = true
        recipeAiNotice = null

        val available = pantry.filter { it.status != PantryStatus.EMPTY && it.quantity > 0 }
        val targetPantry = if (selectedIngredients.isNotEmpty()) {
            available.filter { selectedIngredients.contains(it.name) }.ifEmpty { available }
        } else {
            available
        }

        viewModelScope.launch {
            try {
                val resp = api.suggestRecipes(
                    SuggestRecipesRequest(
                        pantryItems = targetPantry.map {
                            mapOf(
                                "name" to it.name,
                                "quantity" to it.quantity,
                                "unit" to it.unit,
                                "status" to it.status.name.lowercase()
                            )
                        },
                        allergies = profile.allergies,
                        preferences = profile.preferences,
                        portions = profile.defaultPortions
                    )
                )
                if (resp.recipes.isNotEmpty()) {
                    val now = System.currentTimeMillis()
                    val mapped = resp.recipes.mapIndexed { idx, dto ->
                        Recipe(
                            id = "ai-$now-$idx",
                            title = dto.title,
                            durationMinutes = dto.durationMinutes.coerceAtLeast(5),
                            difficulty = dto.difficulty.ifBlank { "Mudah" },
                            servings = dto.servings.coerceAtLeast(1),
                            estimatedCost = dto.estimatedCost.coerceAtLeast(5000),
                            tags = dto.tags.ifEmpty { listOf("hemat") },
                            tipNote = dto.tipNote.ifBlank { "Ide resep AI dari isi dapurmu" },
                            ingredients = dto.ingredients.map { ing ->
                                RecipeIngredient(
                                    name = ing.name,
                                    amountText = ing.amountText,
                                    pantryMatchKey = ing.pantryMatchKey.ifBlank { ing.name }
                                )
                            },
                            steps = dto.steps
                        )
                    }
                    recipes = mapped + recipes
                    syncRecipesToBackend()
                    recipeAiNotice = "${mapped.size} ide resep baru dari AI ditambahkan!"
                } else {
                    recipeAiNotice = "AI tidak mengembalikan resep baru."
                }
            } catch (_: Exception) {
                val existingTitles = recipes.map { it.title.lowercase() }.toSet()
                val aiPool = listOf(
                    Recipe(
                        id = "ai-sim-1-${System.currentTimeMillis()}",
                        title = "Tumis Jamur Tiram Bawang Putih",
                        durationMinutes = 12,
                        difficulty = "Mudah",
                        servings = profile.defaultPortions,
                        estimatedCost = 12000,
                        tags = listOf("cepat", "hemat", "vegetarian"),
                        tipNote = "Simulasi AI: gurih kenyal dengan bumbu dapur sederhana",
                        ingredients = listOf(
                            RecipeIngredient("200 gram jamur tiram, suwir", "200 gram", "jamur"),
                            RecipeIngredient("3 siung bawang putih, cincang", "3 siung", "bawang putih"),
                            RecipeIngredient("1 buah tomat merah", "1 buah", "tomat"),
                            RecipeIngredient("Garam & kaldu jamur secukupnya", "secukupnya", "garam")
                        ),
                        steps = listOf(
                            "Cuci jamur tiram lalu peras ringan agar tidak berair.",
                            "Tumis bawang putih hingga harum keemasan.",
                            "Masukkan jamur, tomat, dan garam lalu masak cepat 4 menit."
                        )
                    ),
                    Recipe(
                        id = "ai-sim-2-${System.currentTimeMillis()}",
                        title = "Fuyunghai Telur Sayur Hemat",
                        durationMinutes = 18,
                        difficulty = "Mudah",
                        servings = profile.defaultPortions,
                        estimatedCost = 15000,
                        tags = listOf("cepat", "hemat"),
                        tipNote = "Simulasi AI: omelet tebal ala resto ramah kantong",
                        ingredients = listOf(
                            RecipeIngredient("3 butir telur ayam", "3 butir", "telur"),
                            RecipeIngredient("1 buah tomat merah untuk saus", "1 buah", "tomat"),
                            RecipeIngredient("2 siung bawang putih", "2 siung", "bawang putih"),
                            RecipeIngredient("1 buah wortel parut halus", "1 buah", "wortel")
                        ),
                        steps = listOf(
                            "Kocok telur bersama wortel parut dan garam lalu dadar tebal.",
                            "Tumis bawang putih dan tomat dengan sedikit air serta saus tomat.",
                            "Siram saus hangat di atas fuyunghai."
                        )
                    ),
                    Recipe(
                        id = "ai-sim-3-${System.currentTimeMillis()}",
                        title = "Ayam Kukus Jahe Daun Bawang",
                        durationMinutes = 25,
                        difficulty = "Mudah",
                        servings = profile.defaultPortions,
                        estimatedCost = 24000,
                        tags = listOf("hemat"),
                        tipNote = "Simulasi AI: sehat rendah minyak dan tetap gurih",
                        ingredients = listOf(
                            RecipeIngredient("300 gram dada ayam fillet", "300 gram", "ayam"),
                            RecipeIngredient("3 siung bawang putih", "3 siung", "bawang putih"),
                            RecipeIngredient("Garam & kaldu secukupnya", "secukupnya", "garam")
                        ),
                        steps = listOf(
                            "Lumuri dada ayam dengan bawang putih, irisan jahe, dan garam.",
                            "Kukus 18 menit hingga matang empuk berkaldu.",
                            "Iris tipis dan siram dengan kuah kaldu kukusan."
                        )
                    ),
                    Recipe(
                        id = "ai-sim-4-${System.currentTimeMillis()}",
                        title = "Cah Tauge Tahu Saus Tiram",
                        durationMinutes = 10,
                        difficulty = "Mudah",
                        servings = profile.defaultPortions,
                        estimatedCost = 11000,
                        tags = listOf("cepat", "hemat", "vegetarian"),
                        tipNote = "Simulasi AI: masak kilat di bawah 10 menit",
                        ingredients = listOf(
                            RecipeIngredient("150 gram tauge segar", "150 gram", "tauge"),
                            RecipeIngredient("1 bungkus tahu putih", "1 bungkus", "tahu"),
                            RecipeIngredient("2 siung bawang putih", "2 siung", "bawang putih"),
                            RecipeIngredient("Garam secukupnya", "secukupnya", "garam")
                        ),
                        steps = listOf(
                            "Goreng tahu dadu sebentar lalu sisihkan.",
                            "Tumis bawang putih hingga harum dan masukkan tauge.",
                            "Tambahkan tahu, saus tiram, dan garam lalu aduk 1 menit."
                        )
                    ),
                    Recipe(
                        id = "ai-sim-5-${System.currentTimeMillis()}",
                        title = "Sup Bakso Wortel Bening",
                        durationMinutes = 15,
                        difficulty = "Mudah",
                        servings = profile.defaultPortions,
                        estimatedCost = 17000,
                        tags = listOf("cepat", "hemat"),
                        tipNote = "Simulasi AI: kuah hangat favorit makan malam",
                        ingredients = listOf(
                            RecipeIngredient("6 butir bakso sapi/ayam", "6 butir", "bakso"),
                            RecipeIngredient("2 buah wortel", "2 buah", "wortel"),
                            RecipeIngredient("2 siung bawang putih", "2 siung", "bawang putih"),
                            RecipeIngredient("Garam & kaldu secukupnya", "secukupnya", "garam")
                        ),
                        steps = listOf(
                            "Didihkan 700 ml air bersama bawang putih memar.",
                            "Masukkan irisan wortel hingga setengah empuk.",
                            "Tambahkan bakso, garam, dan kaldu jamur hingga matang."
                        )
                    ),
                    Recipe(
                        id = "ai-sim-6-${System.currentTimeMillis()}",
                        title = "Nasi Liwet Teri Rice Cooker",
                        durationMinutes = 30,
                        difficulty = "Mudah",
                        servings = profile.defaultPortions,
                        estimatedCost = 18000,
                        tags = listOf("hemat"),
                        tipNote = "Simulasi AI: nasi gurih wangi praktis sekali masak",
                        ingredients = listOf(
                            RecipeIngredient("2 gelas beras", "2 gelas", "beras"),
                            RecipeIngredient("4 siung bawang merah", "4 siung", "bawang merah"),
                            RecipeIngredient("2 siung bawang putih", "2 siung", "bawang putih"),
                            RecipeIngredient("Garam secukupnya", "secukupnya", "garam")
                        ),
                        steps = listOf(
                            "Tumis irisan bawang merah dan bawang putih hingga harum.",
                            "Masukkan tumisan ke rice cooker bersama beras, air, dan garam.",
                            "Masak hingga matang dan aduk rata sebelum disajikan."
                        )
                    )
                )
                val picked = aiPool.filter { it.title.lowercase() !in existingTitles }.take(2)
                if (picked.isNotEmpty()) {
                    recipes = picked + recipes
                    syncRecipesToBackend()
                    recipeAiNotice = "Mode simulasi (Gemini API offline): ${picked.size} ide resep ditambahkan."
                } else {
                    recipeAiNotice = "Semua ide resep simulasi sudah ditambahkan. Hubungkan GEMINI_API_KEY di server untuk ide baru tanpa batas."
                }
            } finally {
                isGeneratingRecipes = false
            }
        }
    }
}

private fun UserProfile.toDto() = UserProfileDto(
    name = name,
    subtitle = subtitle,
    preferences = preferences,
    allergies = allergies,
    defaultPortions = defaultPortions,
    monthlyBudget = monthlyBudget,
    expiryReminder = expiryReminder,
    planTier = planTier.name.lowercase(),
    scansUsedThisMonth = scansUsedThisMonth,
    freeScanLimit = freeScanLimit,
    sharedKitchen = SharedKitchenDto(
        enabled = sharedKitchen.enabled,
        kitchenName = sharedKitchen.kitchenName,
        inviteCode = sharedKitchen.inviteCode,
        activeMemberName = sharedKitchen.activeMemberName,
        members = sharedKitchen.members.map {
            SharedMemberDto(it.id, it.name, it.role)
        }
    )
)

private fun Recipe.toDto() = RecipeDto(
    id = id,
    title = title,
    durationMinutes = durationMinutes,
    difficulty = difficulty,
    servings = servings,
    estimatedCost = estimatedCost,
    tags = tags,
    tipNote = tipNote,
    ingredients = ingredients.map {
        RecipeIngredientDto(it.name, it.amountText, it.pantryMatchKey)
    },
    steps = steps
)

private fun sampleScanDraft() = ScanDraft(
    storeName = "Pasar Segar Mandiri",
    dateLabel = "28 Nov 2026",
    items = listOf(
        ScannedItem("s1", "Bayam Hijau", 1.0, "ikat", 4500, true, 1, PantryCategory.PRODUCE),
        ScannedItem("s2", "Telur Ayam", 10.0, "butir", 22000, true, 10, PantryCategory.PROTEIN),
        ScannedItem("s3", "Tomat Merah", 500.0, "gram", 8000, true, 3, PantryCategory.PRODUCE),
        ScannedItem("s4", "Sabun Cuci Piring", 1.0, "botol", 12500, false, 30, PantryCategory.PANTRY),
    )
)

private fun initialPantry() = listOf(
    PantryItem("p1", "Bayam Hijau", 1.0, "ikat", PantryStatus.SOON, 0, "perkiraan habis hari ini", PantryCategory.PRODUCE, "Rani"),
    PantryItem("p2", "Tomat Merah", 500.0, "gram", PantryStatus.SOON, 2, "perkiraan 2 hari lagi", PantryCategory.PRODUCE, "Rani"),
    PantryItem("p8", "Dada Ayam Fillet", 500.0, "gram", PantryStatus.FRESH, 3, "perkiraan 3 hari lagi", PantryCategory.PROTEIN, "Bima"),
    PantryItem("p3", "Telur Ayam", 10.0, "butir", PantryStatus.FRESH, 10, "perkiraan 10 hari lagi", PantryCategory.PROTEIN, "Bima"),
    PantryItem("p9", "Pisang Ambon", 1.0, "sisir", PantryStatus.FRESH, 4, "perkiraan 4 hari lagi", PantryCategory.PRODUCE, "Rani"),
    PantryItem("p4", "Bawang Putih", 1.0, "bonggol", PantryStatus.FRESH, 14, "perkiraan 2 minggu", PantryCategory.PANTRY, "Rani"),
    PantryItem("p5", "Bawang Merah", 8.0, "siung", PantryStatus.FRESH, 12, "perkiraan 12 hari lagi", PantryCategory.PANTRY, "Rani"),
    PantryItem("p6", "Garam & Kaldu Jamur", 1.0, "bungkus", PantryStatus.FRESH, 30, "perkiraan 1 bulan", PantryCategory.PANTRY, "Bima"),
    PantryItem("p7", "Minyak Goreng", 0.0, "botol", PantryStatus.EMPTY, null, "Habis · perlu beli lagi", PantryCategory.PANTRY, "Rani")
)

private fun initialRecipes() = listOf(
    Recipe(
        id = "r1",
        title = "Tumis Bayam Bawang Putih",
        durationMinutes = 15,
        difficulty = "Mudah",
        servings = 2,
        estimatedCost = 10000,
        tags = listOf("cepat", "hemat", "vegetarian"),
        tipNote = "Pakai bayam sebelum layu",
        ingredients = listOf(
            RecipeIngredient("1 ikat bayam hijau", "1 ikat", "bayam"),
            RecipeIngredient("3 siung bawang putih, iris tipis", "3 siung", "bawang putih"),
            RecipeIngredient("1 buah tomat merah, potong dadu", "1 buah", "tomat"),
            RecipeIngredient("Garam & kaldu jamur secukupnya", "secukupnya", "garam"),
            RecipeIngredient("2 sdm minyak goreng", "2 sdm", "minyak goreng")
        ),
        steps = listOf(
            "Cuci bersih bayam hijau, petik daunnya, lalu tiriskan.",
            "Panaskan minyak goreng, tumis bawang putih hingga harum.",
            "Masukkan tomat dan bayam, aduk cepat 2 menit lalu bumbui garam dan kaldu."
        )
    ),
    Recipe(
        id = "r2",
        title = "Telur Dadar Tomat & Daun Bawang",
        durationMinutes = 10,
        difficulty = "Mudah",
        servings = 2,
        estimatedCost = 12000,
        tags = listOf("cepat", "hemat"),
        tipNote = "Lauk kilat tinggi protein",
        ingredients = listOf(
            RecipeIngredient("3 butir telur ayam", "3 butir", "telur"),
            RecipeIngredient("1 buah tomat merah, potong dadu", "1 buah", "tomat"),
            RecipeIngredient("Garam & merica secukupnya", "secukupnya", "garam"),
            RecipeIngredient("1 batang daun bawang", "1 batang", "daun bawang")
        ),
        steps = listOf(
            "Kocok lepas telur bersama garam dan kaldu.",
            "Masukkan tomat dan daun bawang iris.",
            "Masak di teflon hingga matang merata."
        )
    ),
    Recipe(
        id = "r3",
        title = "Orak-Arik Telur & Bayam",
        durationMinutes = 10,
        difficulty = "Mudah",
        servings = 2,
        estimatedCost = 11000,
        tags = listOf("cepat", "hemat"),
        tipNote = "Menu sarapan tinggi protein dan zat besi",
        ingredients = listOf(
            RecipeIngredient("2 butir telur ayam", "2 butir", "telur"),
            RecipeIngredient("1 ikat bayam hijau", "1 ikat", "bayam"),
            RecipeIngredient("2 siung bawang putih", "2 siung", "bawang putih"),
            RecipeIngredient("Garam secukupnya", "secukupnya", "garam")
        ),
        steps = listOf(
            "Tumis bawang putih hingga harum.",
            "Masukkan telur kocok, aduk orak-arik.",
            "Tambahkan bayam dan garam, masak 2 menit."
        )
    ),
    Recipe(
        id = "r4",
        title = "Sayur Bening Bayam & Tomat",
        durationMinutes = 15,
        difficulty = "Mudah",
        servings = 3,
        estimatedCost = 9000,
        tags = listOf("cepat", "hemat", "vegetarian"),
        tipNote = "Tanpa minyak goreng, segar dan ramah di kantong",
        ingredients = listOf(
            RecipeIngredient("1 ikat bayam hijau", "1 ikat", "bayam"),
            RecipeIngredient("1 buah tomat merah", "1 buah", "tomat"),
            RecipeIngredient("3 siung bawang merah", "3 siung", "bawang merah"),
            RecipeIngredient("Garam & kaldu secukupnya", "secukupnya", "garam")
        ),
        steps = listOf(
            "Didihkan air bersama irisan bawang merah.",
            "Tambahkan garam dan kaldu jamur.",
            "Masukkan bayam dan tomat, masak 2 menit."
        )
    ),
    Recipe(
        id = "r5",
        title = "Ayam Kecap Tomat Bawang",
        durationMinutes = 25,
        difficulty = "Mudah",
        servings = 3,
        estimatedCost = 28000,
        tags = listOf("hemat"),
        tipNote = "Olahan dada ayam lembut dengan kuah kecap gurih manis",
        ingredients = listOf(
            RecipeIngredient("500 gram dada ayam fillet", "500 gram", "ayam"),
            RecipeIngredient("2 buah tomat merah", "2 buah", "tomat"),
            RecipeIngredient("3 siung bawang putih", "3 siung", "bawang putih"),
            RecipeIngredient("4 siung bawang merah", "4 siung", "bawang merah")
        ),
        steps = listOf(
            "Tumis bawang merah dan bawang putih hingga harum.",
            "Masukkan potongan ayam hingga berubah warna.",
            "Tambahkan kecap manis, tomat, dan sedikit air hingga kuah meresap."
        )
    ),
    Recipe(
        id = "r6",
        title = "Orek Tempe Tumis Tomat & Bawang",
        durationMinutes = 18,
        difficulty = "Mudah",
        servings = 3,
        estimatedCost = 15000,
        tags = listOf("cepat", "hemat", "vegetarian"),
        tipNote = "Lauk tahan lama cocok untuk stok bekal",
        ingredients = listOf(
            RecipeIngredient("1 papan tempe", "1 papan", "tempe"),
            RecipeIngredient("1 buah tomat merah", "1 buah", "tomat"),
            RecipeIngredient("3 siung bawang merah", "3 siung", "bawang merah"),
            RecipeIngredient("2 siung bawang putih", "2 siung", "bawang putih")
        ),
        steps = listOf(
            "Goreng potongan tempe hingga keemasan.",
            "Tumis bawang merah, bawang putih, dan tomat.",
            "Aduk tempe bersama kecap manis dan garam hingga meresap."
        )
    ),
    Recipe(
        id = "r7",
        title = "Pisang Panggang Madu Kayu Manis",
        durationMinutes = 12,
        difficulty = "Mudah",
        servings = 2,
        estimatedCost = 10000,
        tags = listOf("cepat", "hemat", "vegetarian"),
        tipNote = "Olah pisang matang di dapur jadi camilan sehat",
        ingredients = listOf(
            RecipeIngredient("4 buah pisang ambon", "4 buah", "pisang"),
            RecipeIngredient("1 sdm madu atau gula", "1 sdm", "gula"),
            RecipeIngredient("Sejumput garam", "sejumput", "garam")
        ),
        steps = listOf(
            "Panaskan teflon anti lengket dengan api kecil.",
            "Panggang irisan pisang hingga kecokelatan karamel.",
            "Oles madu atau taburkan gula dan sejumput garam."
        )
    ),
    Recipe(
        id = "r8",
        title = "Soto Ayam Bening Rumahan",
        durationMinutes = 30,
        difficulty = "Sedang",
        servings = 3,
        estimatedCost = 32000,
        tags = listOf("hemat"),
        tipNote = "Kuah kaldu ayam hangat cocok untuk menu akhir pekan",
        ingredients = listOf(
            RecipeIngredient("400 gram dada ayam fillet", "400 gram", "ayam"),
            RecipeIngredient("2 butir telur ayam rebus", "2 butir", "telur"),
            RecipeIngredient("3 siung bawang putih", "3 siung", "bawang putih"),
            RecipeIngredient("1 buah tomat merah", "1 buah", "tomat")
        ),
        steps = listOf(
            "Rebus dada ayam fillet hingga empuk lalu suwir.",
            "Tumis bawang halus dan masukkan ke kuah kaldu.",
            "Sajikan bersama suwiran ayam, tomat, dan telur rebus."
        )
    ),
    Recipe(
        id = "r9",
        title = "Ikan Kembung Bakar Sambal Kecap",
        durationMinutes = 25,
        difficulty = "Mudah",
        servings = 2,
        estimatedCost = 26000,
        tags = listOf("hemat"),
        tipNote = "Ikan kembung kaya omega-3 dengan harga terjangkau",
        ingredients = listOf(
            RecipeIngredient("2 ekor ikan kembung", "2 ekor", "ikan"),
            RecipeIngredient("3 siung bawang putih", "3 siung", "bawang putih"),
            RecipeIngredient("1 buah tomat merah", "1 buah", "tomat"),
            RecipeIngredient("Garam secukupnya", "secukupnya", "garam")
        ),
        steps = listOf(
            "Lumuri ikan dengan bawang putih halus dan garam.",
            "Panggang di teflon hingga matang kedua sisi.",
            "Sajikan bersama sambal kecap tomat."
        )
    ),
    Recipe(
        id = "r10",
        title = "Capcay Kuah Sayur & Bakso",
        durationMinutes = 20,
        difficulty = "Mudah",
        servings = 3,
        estimatedCost = 20000,
        tags = listOf("cepat", "hemat"),
        tipNote = "Satu wajan lengkap sayur warna-warni dan protein",
        ingredients = listOf(
            RecipeIngredient("2 buah wortel", "2 buah", "wortel"),
            RecipeIngredient("6 butir bakso", "6 butir", "bakso"),
            RecipeIngredient("3 siung bawang putih", "3 siung", "bawang putih"),
            RecipeIngredient("1 buah tomat merah", "1 buah", "tomat")
        ),
        steps = listOf(
            "Tumis bawang putih hingga harum lalu masukkan bakso.",
            "Tambahkan wortel dan 250 ml air hingga empuk.",
            "Masukkan tomat, garam, dan kaldu jamur."
        )
    ),
    Recipe(
        id = "r11",
        title = "Cah Kangkung Terasi Bawang",
        durationMinutes = 10,
        difficulty = "Mudah",
        servings = 2,
        estimatedCost = 9000,
        tags = listOf("cepat", "hemat", "vegetarian"),
        tipNote = "Sayur kilat favorit makan siang rumahan",
        ingredients = listOf(
            RecipeIngredient("1 ikat kangkung", "1 ikat", "kangkung"),
            RecipeIngredient("3 siung bawang merah", "3 siung", "bawang merah"),
            RecipeIngredient("2 siung bawang putih", "2 siung", "bawang putih"),
            RecipeIngredient("Garam secukupnya", "secukupnya", "garam")
        ),
        steps = listOf(
            "Tumis bawang merah dan bawang putih hingga harum.",
            "Masukkan kangkung, tomat, dan sedikit air.",
            "Aduk cepat 2 menit di api besar."
        )
    ),
    Recipe(
        id = "r12",
        title = "Tahu Tempe Bacem Ungkep",
        durationMinutes = 30,
        difficulty = "Mudah",
        servings = 4,
        estimatedCost = 16000,
        tags = listOf("hemat", "vegetarian"),
        tipNote = "Bisa disimpan di kulkas untuk lauk praktis 2-3 hari",
        ingredients = listOf(
            RecipeIngredient("1 papan tempe", "1 papan", "tempe"),
            RecipeIngredient("1 bungkus tahu putih", "1 bungkus", "tahu"),
            RecipeIngredient("3 siung bawang putih", "3 siung", "bawang putih"),
            RecipeIngredient("Garam secukupnya", "secukupnya", "garam")
        ),
        steps = listOf(
            "Tata tahu dan tempe di wajan bersama bumbu dan kecap manis.",
            "Ungkep api kecil hingga bumbu meresap cokelat.",
            "Panggang sebentar di teflon sebelum disajikan."
        )
    ),
    Recipe(
        id = "r13",
        title = "Ayam Suwir Pedas Kemangi",
        durationMinutes = 25,
        difficulty = "Mudah",
        servings = 3,
        estimatedCost = 27000,
        tags = listOf("hemat"),
        tipNote = "Cocok untuk lauk nasi hangat atau isian bekal",
        ingredients = listOf(
            RecipeIngredient("350 gram dada ayam fillet", "350 gram", "ayam"),
            RecipeIngredient("4 siung bawang merah", "4 siung", "bawang merah"),
            RecipeIngredient("3 siung bawang putih", "3 siung", "bawang putih"),
            RecipeIngredient("1 buah tomat merah", "1 buah", "tomat")
        ),
        steps = listOf(
            "Rebus ayam hingga matang lalu suwir memanjang.",
            "Tumis bawang dan tomat hingga harum.",
            "Aduk ayam suwir bersama bumbu dan garam."
        )
    ),
    Recipe(
        id = "r14",
        title = "Sayur Asem Segar Rumahan",
        durationMinutes = 25,
        difficulty = "Mudah",
        servings = 4,
        estimatedCost = 14000,
        tags = listOf("hemat", "vegetarian"),
        tipNote = "Kuah asam segar tanpa minyak goreng",
        ingredients = listOf(
            RecipeIngredient("1 paket sayur asem", "1 paket", "jagung"),
            RecipeIngredient("3 siung bawang merah", "3 siung", "bawang merah"),
            RecipeIngredient("1 buah tomat merah", "1 buah", "tomat"),
            RecipeIngredient("Garam secukupnya", "secukupnya", "garam")
        ),
        steps = listOf(
            "Didihkan air bersama irisan bawang merah dan asam.",
            "Masukkan jagung dan labu hingga empuk.",
            "Tambahkan sayuran hijau dan tomat."
        )
    ),
    Recipe(
        id = "r15",
        title = "Telur Rebus Sambal Balado",
        durationMinutes = 20,
        difficulty = "Mudah",
        servings = 3,
        estimatedCost = 16000,
        tags = listOf("cepat", "hemat"),
        tipNote = "Menu klasik anak kos yang awet dan mengenyangkan",
        ingredients = listOf(
            RecipeIngredient("4 butir telur ayam", "4 butir", "telur"),
            RecipeIngredient("2 buah tomat merah", "2 buah", "tomat"),
            RecipeIngredient("4 siung bawang merah", "4 siung", "bawang merah"),
            RecipeIngredient("2 siung bawang putih", "2 siung", "bawang putih")
        ),
        steps = listOf(
            "Rebus dan kupas telur ayam.",
            "Tumis bumbu halus bawang dan tomat hingga matang.",
            "Masukkan telur rebus dan aduk rata."
        )
    ),
    Recipe(
        id = "r16",
        title = "Tumis Buncis & Tahu Putih",
        durationMinutes = 15,
        difficulty = "Mudah",
        servings = 2,
        estimatedCost = 13000,
        tags = listOf("cepat", "hemat", "vegetarian"),
        tipNote = "Kombinasi serat sayur dan protein nabati hemat",
        ingredients = listOf(
            RecipeIngredient("150 gram buncis", "150 gram", "buncis"),
            RecipeIngredient("1 bungkus tahu putih", "1 bungkus", "tahu"),
            RecipeIngredient("3 siung bawang putih", "3 siung", "bawang putih"),
            RecipeIngredient("Garam secukupnya", "secukupnya", "garam")
        ),
        steps = listOf(
            "Tumis tahu dadu hingga agak berkulit.",
            "Masukkan bawang putih dan irisan buncis.",
            "Bumbui garam dan sedikit kecap manis."
        )
    ),
    Recipe(
        id = "r17",
        title = "Perkedel Kentang Telur Panggang",
        durationMinutes = 25,
        difficulty = "Mudah",
        servings = 3,
        estimatedCost = 14000,
        tags = listOf("hemat", "vegetarian"),
        tipNote = "Lauk pendamping sup atau soto keluarga",
        ingredients = listOf(
            RecipeIngredient("3 buah kentang", "3 buah", "kentang"),
            RecipeIngredient("1 butir telur ayam", "1 butir", "telur"),
            RecipeIngredient("2 siung bawang putih", "2 siung", "bawang putih"),
            RecipeIngredient("Garam secukupnya", "secukupnya", "garam")
        ),
        steps = listOf(
            "Kukus kentang lalu haluskan selagi hangat.",
            "Campur bawang putih, kuning telur, dan garam lalu bentuk pipih.",
            "Panggang di teflon dengan sedikit minyak."
        )
    ),
    Recipe(
        id = "r18",
        title = "Pepes Tahu Telur Kemangi",
        durationMinutes = 25,
        difficulty = "Mudah",
        servings = 3,
        estimatedCost = 13000,
        tags = listOf("hemat", "vegetarian"),
        tipNote = "Menu kukus wangi bebas minyak berlebih",
        ingredients = listOf(
            RecipeIngredient("1 bungkus tahu putih", "1 bungkus", "tahu"),
            RecipeIngredient("1 butir telur ayam", "1 butir", "telur"),
            RecipeIngredient("1 buah tomat merah", "1 buah", "tomat"),
            RecipeIngredient("3 siung bawang merah", "3 siung", "bawang merah")
        ),
        steps = listOf(
            "Haluskan tahu lalu campur dengan telur, tomat, dan bawang.",
            "Tuang ke wadah tahan panas.",
            "Kukus selama 15 menit hingga matang padat."
        )
    ),
    Recipe(
        id = "r19",
        title = "Mie Goreng Jawa Sayur & Telur",
        durationMinutes = 15,
        difficulty = "Mudah",
        servings = 2,
        estimatedCost = 14000,
        tags = listOf("cepat", "hemat"),
        tipNote = "Pengganti nasi yang praktis saat akhir bulan",
        ingredients = listOf(
            RecipeIngredient("1 bungkus mie telur", "1 bungkus", "mie"),
            RecipeIngredient("2 butir telur ayam", "2 butir", "telur"),
            RecipeIngredient("1 ikat bayam hijau", "1 ikat", "bayam"),
            RecipeIngredient("3 siung bawang putih", "3 siung", "bawang putih")
        ),
        steps = listOf(
            "Tumis bawang putih lalu buat telur orak-arik.",
            "Masukkan bayam dan mie yang sudah direbus.",
            "Aduk rata bersama kecap manis dan garam."
        )
    ),
    Recipe(
        id = "r20",
        title = "Sup Ayam Jagung Manis",
        durationMinutes = 25,
        difficulty = "Mudah",
        servings = 3,
        estimatedCost = 24000,
        tags = listOf("hemat"),
        tipNote = "Hangat bergizi tinggi protein untuk makan malam",
        ingredients = listOf(
            RecipeIngredient("250 gram dada ayam fillet", "250 gram", "ayam"),
            RecipeIngredient("1 butir telur ayam", "1 butir", "telur"),
            RecipeIngredient("3 siung bawang putih", "3 siung", "bawang putih"),
            RecipeIngredient("1 buah tomat merah", "1 buah", "tomat")
        ),
        steps = listOf(
            "Rebus ayam dan bawang putih hingga berkaldu.",
            "Masukkan jagung manis dan tomat hingga empuk.",
            "Tuang telur kocok sambil diaduk memutar."
        )
    )
)

private fun initialMealPlan() = listOf(
    MealPlanDay("Senin", "Tumis Bayam Bawang Putih", "Telur Ceplok", 12000, "Bayam, Tomat, Telur"),
    MealPlanDay("Selasa", "Orak-Arik Telur & Bayam", "Tempe Goreng", 14000, "Telur, Bayam, Bawang Putih"),
    MealPlanDay("Rabu", "Sayur Bening Bayam & Tomat", "Orek Tempe", 15000, "Bayam, Tomat, Bawang Merah"),
    MealPlanDay("Kamis", "Sup Sayur Rumahan Hangat", "Tahu Goreng", 18000, "Bawang Putih, Tomat"),
    MealPlanDay("Jumat", "Tim Tahu Telur Bawang Putih", "Tumis Kangkung", 15000, "Telur, Bawang Putih"),
    MealPlanDay("Sabtu", "Telur Dadar Tomat & Daun Bawang", "Sambal & Lalap", 13000, "Telur, Tomat"),
    MealPlanDay("Minggu", "Nasi Goreng Kampung Bawang Putih", "Acar Timun", 14000, "Telur, Bawang Merah")
)

private fun initialTransactions() = listOf(
    Transaction(
        id = "tx1",
        storeName = "Pasar Segar Mandiri",
        dateLabel = "28 Nov 2026",
        weekBucket = 4,
        itemCount = 4,
        total = 47000,
        recordedBy = "Rani",
        items = listOf(
            TransactionItem("Bayam Hijau", 1.0, "ikat", 4500, true),
            TransactionItem("Telur Ayam", 10.0, "butir", 22000, true),
            TransactionItem("Tomat Merah", 500.0, "gram", 8000, true),
            TransactionItem("Sabun Cuci Piring", 1.0, "botol", 12500, false)
        )
    ),
    Transaction(
        id = "tx2",
        storeName = "Warung Sayur Bu Sari",
        dateLabel = "25 Nov 2026",
        weekBucket = 4,
        itemCount = 6,
        total = 68500,
        recordedBy = "Bima",
        items = listOf(
            TransactionItem("Bawang Putih", 1.0, "bonggol", 11000, true),
            TransactionItem("Bawang Merah", 250.0, "gram", 12500, true),
            TransactionItem("Tempe Papan", 2.0, "papan", 10000, true),
            TransactionItem("Tahu Putih", 1.0, "bungkus", 8000, true),
            TransactionItem("Cabai Rawit", 100.0, "gram", 9000, true),
            TransactionItem("Beras Pulen", 1.0, "kg", 18000, true)
        )
    ),
    Transaction(
        id = "tx3",
        storeName = "Minimarket Harmoni",
        dateLabel = "19 Nov 2026",
        weekBucket = 3,
        itemCount = 5,
        total = 94000,
        recordedBy = "Rani",
        items = listOf(
            TransactionItem("Garam & Kaldu Jamur", 1.0, "bungkus", 14000, true),
            TransactionItem("Kecap Manis", 1.0, "botol", 19500, true),
            TransactionItem("Gula Pasir", 1.0, "kg", 17500, true),
            TransactionItem("Susu UHT", 2.0, "kotak", 29000, true),
            TransactionItem("Tisu Dapur", 1.0, "pak", 14000, false)
        )
    ),
    Transaction(
        id = "tx4",
        storeName = "Pasar Pagi Cempaka",
        dateLabel = "12 Nov 2026",
        weekBucket = 2,
        itemCount = 5,
        total = 145000,
        recordedBy = "Rani",
        items = listOf(
            TransactionItem("Dada Ayam Fillet", 500.0, "gram", 38000, true),
            TransactionItem("Ikan Kembung", 500.0, "gram", 28000, true),
            TransactionItem("Wortel & Kentang", 1.0, "kg", 24000, true),
            TransactionItem("Bumbu Dapur Segar", 1.0, "paket", 15000, true),
            TransactionItem("Beras Pandan Wangi", 2.0, "kg", 40000, true)
        )
    ),
    Transaction(
        id = "tx5",
        storeName = "Toko Sembako Jaya",
        dateLabel = "05 Nov 2026",
        weekBucket = 1,
        itemCount = 5,
        total = 130500,
        recordedBy = "Bima",
        items = listOf(
            TransactionItem("Minyak Goreng 2L", 1.0, "pouch", 36500, true),
            TransactionItem("Telur Ayam", 15.0, "butir", 33000, true),
            TransactionItem("Tepung Terigu", 1.0, "kg", 14000, true),
            TransactionItem("Kopi & Teh Tubruk", 2.0, "bungkus", 27000, true),
            TransactionItem("Deterjen Cair", 1.0, "pouch", 20000, false)
        )
    )
)

private fun PantryItem.toEntity() = PantryEntity(
    id = id,
    name = name,
    quantity = quantity,
    unit = unit,
    status = status.name,
    daysLeft = daysLeft,
    estimateText = estimateText,
    category = category.name,
    addedBy = addedBy
)

private fun PantryEntity.toModel() = PantryItem(
    id = id,
    name = name,
    quantity = quantity,
    unit = unit,
    status = runCatching { PantryStatus.valueOf(status) }.getOrDefault(PantryStatus.FRESH),
    daysLeft = daysLeft,
    estimateText = estimateText,
    category = runCatching { PantryCategory.valueOf(category) }.getOrElse { inferCategoryForIngredient(name) },
    addedBy = addedBy
)


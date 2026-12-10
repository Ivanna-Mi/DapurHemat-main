package com.dapurhemat.data.model

enum class PantryStatus {
    SOON, FRESH, EMPTY
}

enum class PantryCategory(val label: String) {
    PRODUCE("Buah & Sayur"),
    PROTEIN("Daging & Telur"),
    PANTRY("Bumbu & Pokok")
}

enum class PlanTier {
    FREE, PLUS
}

data class PantryItem(
    val id: String,
    val name: String,
    val quantity: Double,
    val unit: String,
    val status: PantryStatus,
    val daysLeft: Int?,
    val estimateText: String,
    val category: PantryCategory = PantryCategory.PANTRY,
    val addedBy: String? = null
)

data class ScannedItem(
    val id: String,
    val name: String,
    val quantity: Double,
    val unit: String,
    val price: Int,
    val isFood: Boolean,
    val estimatedDays: Int,
    val category: PantryCategory = PantryCategory.PANTRY
)

data class ScanDraft(
    val storeName: String,
    val dateLabel: String,
    val items: List<ScannedItem>
)

data class RecipeIngredient(
    val name: String,
    val amountText: String,
    val pantryMatchKey: String
)

data class Recipe(
    val id: String,
    val title: String,
    val durationMinutes: Int,
    val difficulty: String,
    val servings: Int,
    val estimatedCost: Int = 15000,
    val tags: List<String>,
    val tipNote: String,
    val ingredients: List<RecipeIngredient>,
    val steps: List<String>
)

data class TransactionItem(
    val name: String,
    val quantity: Double,
    val unit: String,
    val price: Int,
    val isFood: Boolean
)

data class Transaction(
    val id: String,
    val storeName: String,
    val dateLabel: String,
    val weekBucket: Int,
    val itemCount: Int,
    val total: Int,
    val items: List<TransactionItem>,
    val recordedBy: String? = null
)

data class MealPlanDay(
    val day: String,
    val menuTitle: String,
    val sideDish: String,
    val estimatedCost: Int,
    val usesPantry: String
)

data class SharedMember(
    val id: String,
    val name: String,
    val role: String
)

data class SharedKitchen(
    val enabled: Boolean = true,
    val kitchenName: String = "Dapur Rani & Bima",
    val inviteCode: String = "DAPUR-RANI26",
    val activeMemberName: String = "Rani Kusuma",
    val members: List<SharedMember> = listOf(
        SharedMember("m-1", "Rani Kusuma", "Pemilik"),
        SharedMember("m-2", "Bima Pratama", "Anggota")
    )
)

data class UserProfile(
    val name: String = "Rani Kusuma",
    val subtitle: String = "Masak harian · Dapur kos & keluarga",
    val preferences: List<String> = listOf("Rumahan hemat", "Cepat < 20 menit"),
    val allergies: List<String> = listOf("Kacang tanah", "Udang"),
    val defaultPortions: Int = 2,
    val monthlyBudget: Int = 700000,
    val expiryReminder: Boolean = true,
    val planTier: PlanTier = PlanTier.FREE,
    val scansUsedThisMonth: Int = 3,
    val freeScanLimit: Int = 15,
    val sharedKitchen: SharedKitchen = SharedKitchen()
)

fun formatRupiah(amount: Int): String {
    val formatted = "%,d".format(amount).replace(',', '.')
    return "Rp$formatted"
}

fun inferCategoryForIngredient(name: String): PantryCategory {
    val lower = name.lowercase()
    val proteinKeywords = listOf(
        "telur", "daging", "sapi", "ayam", "bebek", "kambing",
        "ikan", "lele", "kembung", "tongkol", "tuna", "salmon",
        "udang", "cumi", "bakso", "sosis", "kornet", "fillet"
    )
    if (proteinKeywords.any { lower.contains(it) }) return PantryCategory.PROTEIN

    val produceKeywords = listOf(
        "bayam", "kangkung", "sawi", "sayur", "wortel", "kentang",
        "tomat", "cabai", "cabe", "kol", "kubis", "brokoli", "buncis",
        "terong", "timun", "selada", "daun bawang", "jamur", "jagung",
        "tauge", "buah", "apel", "pisang", "jeruk", "mangga",
        "alpukat", "semangka", "melon", "pepaya", "anggur", "pir"
    )
    if (produceKeywords.any { lower.contains(it) }) return PantryCategory.PRODUCE

    return PantryCategory.PANTRY
}


package com.dapurhemat.data.remote

import android.graphics.Bitmap
import android.util.Base64
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.tasks.await
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Path
import java.io.ByteArrayOutputStream

data class ScanReceiptRequest(
    val imageBase64: String? = null,
    val mimeType: String? = "image/jpeg",
    val receiptText: String? = null
)

data class ScanItemDto(
    val name: String,
    val quantity: Double,
    val unit: String,
    val price: Int,
    val isFood: Boolean,
    val estimatedDays: Int,
    val category: String? = null,
    val icon: String? = null
)

data class ScanReceiptResponse(
    val storeName: String,
    val dateLabel: String,
    val items: List<ScanItemDto>,
    val total: Int
)

data class MealPlanRequest(
    val pantryItems: List<Map<String, Any>>,
    val selectedIngredients: List<String> = emptyList(),
    val allergies: List<String>,
    val preferences: List<String>,
    val portions: Int,
    val weeklyBudget: Int,
    val theme: String = "Rumahan Nusantara",
    val customPrompt: String = "",
    val avoidMenus: List<String> = emptyList()
)

data class MealPlanDayDto(
    val day: String,
    val menuTitle: String,
    val sideDish: String,
    val estimatedCost: Int,
    val usesPantry: String
)

data class MealPlanResponse(
    val plan: List<MealPlanDayDto>
)

data class ReplaceMealDayRequest(
    val day: String,
    val currentMenuTitle: String,
    val excludedMenus: List<String> = emptyList(),
    val reason: String = "",
    val pantryItems: List<Map<String, Any>>,
    val selectedIngredients: List<String> = emptyList(),
    val allergies: List<String>,
    val preferences: List<String>,
    val portions: Int,
    val dailyBudget: Int
)

data class ReplaceMealDayResponse(
    val item: MealPlanDayDto
)

data class SuggestRecipesRequest(
    val pantryItems: List<Map<String, Any>>,
    val allergies: List<String>,
    val preferences: List<String>,
    val portions: Int
)

data class SuggestedRecipeIngredientDto(
    val name: String = "",
    val amountText: String = "",
    val pantryMatchKey: String = ""
)

data class SuggestedRecipeDto(
    val title: String = "Resep Rumahan",
    val durationMinutes: Int = 20,
    val difficulty: String = "Mudah",
    val servings: Int = 2,
    val estimatedCost: Int = 18000,
    val tags: List<String> = listOf("hemat"),
    val tipNote: String = "Disusun dari isi dapurmu",
    val ingredients: List<SuggestedRecipeIngredientDto> = emptyList(),
    val steps: List<String> = emptyList()
)

data class SuggestRecipesResponse(
    val recipes: List<SuggestedRecipeDto> = emptyList()
)

data class PantryItemDto(
    val id: String,
    val name: String,
    val quantity: Double,
    val unit: String,
    val status: String,
    val daysLeft: Int? = null,
    val estimateText: String = "",
    val icon: String = "kitchen",
    val category: String = "pantry",
    val addedBy: String? = null
)

data class TransactionItemDto(
    val name: String,
    val quantity: Double,
    val unit: String,
    val price: Int,
    val isFood: Boolean
)

data class TransactionDto(
    val id: String,
    val storeName: String,
    val dateLabel: String,
    val isoDate: String,
    val weekBucket: Int,
    val itemCount: Int,
    val total: Int,
    val icon: String = "storefront",
    val iconTone: String = "primary",
    val recordedBy: String? = null,
    val items: List<TransactionItemDto> = emptyList()
)

data class PantryBatchRequest(
    val items: List<PantryItemDto>
)

data class SharedMemberDto(
    val id: String,
    val name: String,
    val role: String
)

data class SharedKitchenDto(
    val enabled: Boolean = true,
    val kitchenName: String = "Dapur Bersama",
    val inviteCode: String = "DAPUR-RANI26",
    val activeMemberName: String = "Rani Kusuma",
    val members: List<SharedMemberDto> = emptyList()
)

data class UserProfileDto(
    val name: String,
    val subtitle: String,
    val preferences: List<String>,
    val allergies: List<String>,
    val defaultPortions: Int,
    val monthlyBudget: Int,
    val expiryReminder: Boolean,
    val planTier: String,
    val scansUsedThisMonth: Int,
    val freeScanLimit: Int,
    val sharedKitchen: SharedKitchenDto
)

data class RecipeIngredientDto(
    val name: String,
    val amountText: String,
    val pantryMatchKey: String
)

data class RecipeDto(
    val id: String,
    val title: String,
    val durationMinutes: Int,
    val difficulty: String,
    val servings: Int,
    val estimatedCost: Int = 15000,
    val tags: List<String> = emptyList(),
    val imageUrl: String? = null,
    val tipNote: String,
    val ingredients: List<RecipeIngredientDto> = emptyList(),
    val steps: List<String> = emptyList(),
    val isAiGenerated: Boolean = false
)

data class ShoppingListItemDto(
    val id: String,
    val name: String,
    val checked: Boolean,
    val fromRecipe: String? = null
)

data class ShoppingListBatchRequest(
    val items: List<ShoppingListItemDto>
)

data class RecipeBatchRequest(
    val recipes: List<RecipeDto>
)

data class MealPlanBatchRequest(
    val plan: List<MealPlanDayDto>
)

data class KitchenStateResponse(
    val kitchenId: String = "default-kitchen",
    val database: String = "memory",
    val profile: UserProfileDto? = null,
    val pantry: List<PantryItemDto> = emptyList(),
    val transactions: List<TransactionDto> = emptyList(),
    val recipes: List<RecipeDto> = emptyList(),
    val mealPlan: List<MealPlanDayDto> = emptyList(),
    val shoppingList: List<ShoppingListItemDto> = emptyList()
)

interface DapurHematApi {
    // AI Gemini Proxy Endpoints
    @POST("api/scan-receipt")
    suspend fun scanReceipt(@Body request: ScanReceiptRequest): ScanReceiptResponse

    @POST("api/meal-plan")
    suspend fun generateMealPlan(@Body request: MealPlanRequest): MealPlanResponse

    @POST("api/meal-plan/replace-day")
    suspend fun replaceMealDay(@Body request: ReplaceMealDayRequest): ReplaceMealDayResponse

    @POST("api/suggest-recipes")
    suspend fun suggestRecipes(@Body request: SuggestRecipesRequest): SuggestRecipesResponse

    // Supabase / Backend CRUD Sync Endpoints
    @GET("api/state")
    suspend fun getKitchenState(
        @Header("x-kitchen-id") kitchenId: String
    ): KitchenStateResponse

    @PUT("api/profile")
    suspend fun syncProfile(
        @Header("x-kitchen-id") kitchenId: String,
        @Body profile: UserProfileDto
    ): Map<String, Any>

    @PUT("api/pantry")
    suspend fun syncAllPantry(
        @Header("x-kitchen-id") kitchenId: String,
        @Body request: PantryBatchRequest
    ): Map<String, Any>

    @PUT("api/pantry/{id}")
    suspend fun upsertPantryItem(
        @Header("x-kitchen-id") kitchenId: String,
        @Path("id") id: String,
        @Body item: PantryItemDto
    ): Map<String, Any>

    @DELETE("api/pantry/{id}")
    suspend fun deletePantryItem(
        @Header("x-kitchen-id") kitchenId: String,
        @Path("id") id: String
    ): Map<String, Any>

    @POST("api/transactions")
    suspend fun createTransaction(
        @Header("x-kitchen-id") kitchenId: String,
        @Body transaction: TransactionDto
    ): Map<String, Any>

    @POST("api/recipes")
    suspend fun syncRecipes(
        @Header("x-kitchen-id") kitchenId: String,
        @Body request: RecipeBatchRequest
    ): Map<String, Any>

    @PUT("api/meal-plan")
    suspend fun syncMealPlan(
        @Header("x-kitchen-id") kitchenId: String,
        @Body request: MealPlanBatchRequest
    ): Map<String, Any>

    @PUT("api/shopping-list")
    suspend fun syncShoppingList(
        @Header("x-kitchen-id") kitchenId: String,
        @Body request: ShoppingListBatchRequest
    ): Map<String, Any>
}

/**
 * Helper hybrid:
 * 1. Ekstrak teks struk gratis di perangkat menggunakan ML Kit OCR (hemat kuota Gemini Free Tier).
 * 2. Atau kompres gambar ke JPEG Base64 (maks 1024px) bila struk butuh pembacaan visual Gemini.
 */
object ReceiptScanHelper {
    suspend fun extractTextOnDevice(bitmap: Bitmap): String {
        val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        val image = InputImage.fromBitmap(bitmap, 0)
        val result = recognizer.process(image).await()
        return result.text
    }

    fun bitmapToCompressedBase64(bitmap: Bitmap, maxWidth: Int = 1024): String {
        val scaled = if (bitmap.width > maxWidth) {
            val ratio = maxWidth.toFloat() / bitmap.width.toFloat()
            Bitmap.createScaledBitmap(bitmap, maxWidth, (bitmap.height * ratio).toInt(), true)
        } else {
            bitmap
        }
        val out = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 80, out)
        return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
    }
}

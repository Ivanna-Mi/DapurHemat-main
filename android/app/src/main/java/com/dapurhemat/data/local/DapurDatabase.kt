package com.dapurhemat.data.local

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Delete
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "pantry_items")
data class PantryEntity(
    @PrimaryKey val id: String,
    val name: String,
    val quantity: Double,
    val unit: String,
    val status: String,
    val daysLeft: Int?,
    val estimateText: String,
    val category: String = "PANTRY",
    val addedBy: String?
)

@Entity(tableName = "transactions")
data class TransactionEntity(
    @PrimaryKey val id: String,
    val storeName: String,
    val dateLabel: String,
    val weekBucket: Int,
    val itemCount: Int,
    val total: Int,
    val recordedBy: String?
)

@Dao
interface DapurDao {
    @Query("SELECT * FROM pantry_items ORDER BY daysLeft ASC")
    fun observePantry(): Flow<List<PantryEntity>>

    @Query("SELECT * FROM pantry_items ORDER BY daysLeft ASC")
    suspend fun getAllPantryItemsOnce(): List<PantryEntity>

    @Query(
        "SELECT * FROM pantry_items " +
            "WHERE status != 'EMPTY' AND daysLeft IS NOT NULL AND daysLeft <= :maxDaysLeft " +
            "ORDER BY daysLeft ASC"
    )
    suspend fun getExpiringPantryItems(maxDaysLeft: Int = 2): List<PantryEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertPantryItem(item: PantryEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAllPantryItems(items: List<PantryEntity>)

    @Query("DELETE FROM pantry_items")
    suspend fun clearPantry()

    @Delete
    suspend fun deletePantryItem(item: PantryEntity)

    @Query("SELECT * FROM transactions ORDER BY id DESC")
    fun observeTransactions(): Flow<List<TransactionEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertTransaction(tx: TransactionEntity)
}

@Database(
    entities = [PantryEntity::class, TransactionEntity::class],
    version = 2,
    exportSchema = false
)
abstract class DapurDatabase : RoomDatabase() {
    abstract fun dapurDao(): DapurDao

    companion object {
        @Volatile
        private var INSTANCE: DapurDatabase? = null

        fun getInstance(context: Context): DapurDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    DapurDatabase::class.java,
                    "dapurhemat_db"
                )
                    .fallbackToDestructiveMigration()
                    .build()
                INSTANCE = instance
                instance
            }
        }
    }
}

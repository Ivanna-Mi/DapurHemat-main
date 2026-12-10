package com.dapurhemat.worker

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.dapurhemat.MainActivity
import com.dapurhemat.data.local.DapurDatabase
import java.util.concurrent.TimeUnit

class ExpiryCheckWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val dao = DapurDatabase.getInstance(applicationContext).dapurDao()
        // Ambil bahan dapur yang sisa masa simpannya <= 2 hari berdasarkan estimatedDays (daysLeft)
        val expiringItems = dao.getExpiringPantryItems(maxDaysLeft = 2)

        if (expiringItems.isEmpty()) {
            return Result.success()
        }

        ensureNotificationChannel(applicationContext)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                applicationContext,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                return Result.success()
            }
        }

        val summaryText = expiringItems.take(3).joinToString(", ") { item ->
            when (item.daysLeft) {
                0 -> "${item.name} (hari ini)"
                1 -> "${item.name} (besok)"
                else -> "${item.name} (${item.daysLeft} hari lagi)"
            }
        }
        val extraCount = (expiringItems.size - 3).coerceAtLeast(0)
        val bodyText = if (extraCount > 0) {
            "$summaryText, +$extraCount bahan lainnya. Yuk olah jadi masakan hemat!"
        } else {
            "$summaryText. Yuk cek rekomendasi resep dari dapurmu!"
        }

        val intent = Intent(applicationContext, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("open_tab", "dapur")
        }
        val pendingIntent = PendingIntent.getActivity(
            applicationContext,
            101,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(applicationContext, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("${expiringItems.size} bahan dapur perlu segera dimasak")
            .setContentText(bodyText)
            .setStyle(NotificationCompat.BigTextStyle().bigText(bodyText))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .build()

        NotificationManagerCompat.from(applicationContext).notify(NOTIFICATION_ID, notification)
        return Result.success()
    }

    companion object {
        const val CHANNEL_ID = "dapurhemat_expiry_channel"
        private const val NOTIFICATION_ID = 2026

        fun ensureNotificationChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    "Pengingat Bahan Dapur",
                    NotificationManager.IMPORTANCE_DEFAULT
                ).apply {
                    description = "Notifikasi otomatis saat bahan makanan di dapur mendekati masa kedaluwarsa."
                }
                val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                manager.createNotificationChannel(channel)
            }
        }
    }
}

object ExpiryReminderScheduler {
    private const val DAILY_WORK_NAME = "dapurhemat_daily_expiry_check"

    fun scheduleDailyCheck(context: Context) {
        ExpiryCheckWorker.ensureNotificationChannel(context)
        val request = PeriodicWorkRequestBuilder<ExpiryCheckWorker>(24, TimeUnit.HOURS)
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            DAILY_WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            request
        )
    }

    fun cancelDailyCheck(context: Context) {
        WorkManager.getInstance(context).cancelUniqueWork(DAILY_WORK_NAME)
    }

    fun triggerImmediateCheck(context: Context) {
        ExpiryCheckWorker.ensureNotificationChannel(context)
        val request = OneTimeWorkRequestBuilder<ExpiryCheckWorker>().build()
        WorkManager.getInstance(context).enqueue(request)
    }
}

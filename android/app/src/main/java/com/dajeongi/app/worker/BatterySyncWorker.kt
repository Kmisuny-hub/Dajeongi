package com.dajeongi.app.worker

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import kotlinx.coroutines.tasks.await

/**
 * =========================================================================
 * [다정이 AOS 백그라운드 배터리 전송 워커 - WorkManager 15분 주기]
 * - 앱이 꺼져 있거나 백그라운드 상태일 때 15분 주기로 배터리 상태를 전송
 * - Firestore 경로: seniors/{seniorId}/status
 * =========================================================================
 */
class BatterySyncWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    companion object {
        private const val TAG = "BatterySyncWorker"
        const val WORK_NAME = "DajeongiBatteryPeriodicSync"
    }

    override suspend fun doWork(): Result {
        return try {
            val context = applicationContext
            val seniorId = getSeniorId(context)

            if (seniorId.isNullOrEmpty()) {
                Log.w(TAG, "시니어 ID가 설정되지 않아 배터리 동기화를 건너뜁니다.")
                return Result.success()
            }

            // 시스템 BatteryManager로부터 배터리 잔량 및 충전 상태 조회
            val batteryStatusIntent = context.registerReceiver(
                null,
                IntentFilter(Intent.ACTION_BATTERY_CHANGED)
            )

            val level = batteryStatusIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
            val scale = batteryStatusIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
            val batteryPct = if (level >= 0 && scale > 0) {
                ((level / scale.toFloat()) * 100).toInt()
            } else {
                -1
            }

            val status = batteryStatusIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
            val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                    status == BatteryManager.BATTERY_STATUS_FULL

            if (batteryPct >= 0) {
                // Firestore seniors/{seniorId}/status 문서 업데이트
                val data = hashMapOf(
                    "batteryLevel" to batteryPct,
                    "isCharging" to isCharging,
                    "timestamp" to FieldValue.serverTimestamp(),
                    "platform" to "AOS_WORKMANAGER"
                )

                val db = FirebaseFirestore.getInstance()
                db.collection("seniors")
                    .document(seniorId)
                    .collection("status")
                    .document("current")
                    .set(data, SetOptions.merge())
                    .await()

                Log.d(TAG, "AOS 15분 백그라운드 배터리 전송 성공: $batteryPct%, 충전: $isCharging")
            }

            Result.success()
        } catch (e: Exception) {
            Log.e(TAG, "AOS 배터리 백그라운드 동기화 실패: ${e.message}", e)
            Result.retry()
        }
    }

    private fun getSeniorId(context: Context): String? {
        val prefs = context.getSharedPreferences("dajeong_prefs", Context.MODE_PRIVATE)
        val savedId = prefs.getString("current_senior_id", null)
        if (!savedId.isNullOrEmpty()) return savedId
        return FirebaseAuth.getInstance().currentUser?.uid
    }
}

package com.dajeongi.app.battery

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.util.Log
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.dajeongi.app.worker.BatterySyncWorker
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.SetOptions
import java.util.concurrent.TimeUnit

/**
 * =========================================================================
 * [다정이 AOS 배터리 실시간 & 백그라운드 통합 관리자]
 * 1. 앱 켜짐(Foreground): 배터리 변경 리시버를 통해 배터리가 바뀔 때마다 즉시 Firestore 저장
 * 2. 앱 꺼짐(Background): WorkManager를 통해 15분 주기로 주기적 전송
 * =========================================================================
 */
object BatterySyncManager {

    private const val TAG = "BatterySyncManager"
    private var isReceiverRegistered = false
    private var lastReportedLevel = -1
    private var lastReportedCharging: Boolean? = null

    /**
     * 포어그라운드 배터리 변경 감지 리시버
     * - 배터리 잔량(%) 또는 충전 상태가 바뀔 때마다 즉시 Firestore로 전송
     */
    private val batteryReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.action == Intent.ACTION_BATTERY_CHANGED) {
                val level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
                val scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
                val batteryPct = if (level >= 0 && scale > 0) {
                    ((level / scale.toFloat()) * 100).toInt()
                } else {
                    -1
                }

                val status = intent.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
                val isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
                        status == BatteryManager.BATTERY_STATUS_FULL

                // 직전 전송값과 비교하여 값이 변경되었을 때만 Firestore로 즉시 전송
                if (batteryPct != lastReportedLevel || isCharging != lastReportedCharging) {
                    lastReportedLevel = batteryPct
                    lastReportedCharging = isCharging
                    sendBatteryStatusToFirestore(context, batteryPct, isCharging)
                }
            }
        }
    }

    /**
     * 앱 시작 시 배터리 모니터링 활성화
     * - 포어그라운드 실시간 리시버 등록
     * - 백그라운드 15분 WorkManager 스케줄 등록
     */
    fun startMonitoring(context: Context, seniorId: String) {
        val prefs = context.getSharedPreferences("dajeong_prefs", Context.MODE_PRIVATE)
        prefs.edit().putString("current_senior_id", seniorId).apply()

        // 1. 포어그라운드 리시버 등록 (배터리 바뀔 때마다 즉시 전송)
        if (!isReceiverRegistered) {
            val filter = IntentFilter(Intent.ACTION_BATTERY_CHANGED)
            context.applicationContext.registerReceiver(batteryReceiver, filter)
            isReceiverRegistered = true
            Log.d(TAG, "AOS 포어그라운드 실시간 배터리 리시버 등록 완료")
        }

        // 2. 백그라운드 WorkManager 15분 주기 작업 등록
        schedule15MinWorkManager(context)
    }

    /**
     * 앱 종료 또는 로그아웃 시 리시버 해제
     */
    fun stopForegroundMonitoring(context: Context) {
        if (isReceiverRegistered) {
            try {
                context.applicationContext.unregisterReceiver(batteryReceiver)
            } catch (e: Exception) {
                Log.w(TAG, "리시버 해제 중 예외: ${e.message}")
            }
            isReceiverRegistered = false
        }
    }

    /**
     * WorkManager 15분 주기 스케줄링 (AOS 정책 상 PeriodicWorkRequest 최소 주기는 15분)
     */
    private fun schedule15MinWorkManager(context: Context) {
        val syncRequest = PeriodicWorkRequestBuilder<BatterySyncWorker>(
            15, TimeUnit.MINUTES,
            5, TimeUnit.MINUTES // 5분 플렉스 윈도우
        ).build()

        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            BatterySyncWorker.WORK_NAME,
            ExistingPeriodicWorkPolicy.KEEP,
            syncRequest
        )
        Log.d(TAG, "AOS WorkManager 15분 주기 배터리 전송 스케줄 등록 완료")
    }

    /**
     * Firestore seniors/{seniorId}/status/current 문서로 배터리 정보 즉시 전송
     */
    private fun sendBatteryStatusToFirestore(context: Context, batteryPct: Int, isCharging: Boolean) {
        val prefs = context.getSharedPreferences("dajeong_prefs", Context.MODE_PRIVATE)
        val seniorId = prefs.getString("current_senior_id", null) ?: FirebaseAuth.getInstance().currentUser?.uid ?: return

        val data = hashMapOf(
            "batteryLevel" to batteryPct,
            "isCharging" to isCharging,
            "timestamp" to FieldValue.serverTimestamp(),
            "platform" to "AOS_FOREGROUND_EVENT"
        )

        FirebaseFirestore.getInstance()
            .collection("seniors")
            .document(seniorId)
            .collection("status")
            .document("current")
            .set(data, SetOptions.merge())
            .addOnSuccessListener {
                Log.d(TAG, "AOS 배터리 실시간 변경 전송 성공: $batteryPct%, 충전: $isCharging")
            }
            .addOnFailureListener { e ->
                Log.e(TAG, "AOS 배터리 실시간 전송 실패: ${e.message}")
            }
    }
}

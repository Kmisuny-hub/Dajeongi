import Foundation
import UIKit
import BackgroundTasks
import FirebaseFirestore
import FirebaseAuth

/**
 * =========================================================================
 * [다정이 iOS 배터리 실시간 & 백그라운드 통합 관리자]
 * 1. 앱 켜짐(Foreground): NotificationCenter로 배터리 레벨 및 충전 상태 변경 시 즉시 Firestore 전송
 * 2. 앱 꺼짐(Background): BGAppRefreshTask를 통해 15분 주기 백그라운드 전송
 * =========================================================================
 */
@objc public class BatterySyncManager: NSObject {

    @objc public static let shared = BatterySyncManager()
    private let taskId = "com.dajeongi.app.battery.refresh"
    private var seniorId: String?
    private var lastReportedLevel: Int = -1
    private var lastReportedCharging: Bool?

    private override init() {
        super.init()
    }

    /**
     * AppDelegate application(_:didFinishLaunchingWithOptions:) 시점에 등록
     */
    @objc public func registerBackgroundTask() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: taskId, using: nil) { [weak self] task in
            guard let refreshTask = task as? BGAppRefreshTask else { return }
            self?.handleBackgroundBatterySync(task: refreshTask)
        }
    }

    /**
     * 시니어 로그인 또는 앱 활성화 시 모니터링 시작
     */
    @objc public func startMonitoring(seniorId: String) {
        self.seniorId = seniorId
        UserDefaults.standard.set(seniorId, forKey: "current_senior_id")

        // 1. 배터리 모니터링 활성화
        UIDevice.current.isBatteryMonitoringEnabled = true

        // 2. 포어그라운드 배터리 변경 노티피케이션 구독
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(batteryStateChanged),
            name: UIDevice.batteryLevelDidChangeNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(batteryStateChanged),
            name: UIDevice.batteryStateDidChangeNotification,
            object: nil
        )

        // 초기 1회 전송
        syncCurrentBattery(platform: "IOS_INITIAL")

        // 3. 백그라운드 15분 태스크 예약
        scheduleNextBackgroundTask()
    }

    /**
     * 포어그라운드 배터리 변경 이벤트 핸들러 (배터리가 바뀔 때마다 즉시 실행)
     */
    @objc private func batteryStateChanged() {
        let currentLevel = Int(UIDevice.current.batteryLevel * 100)
        let isCharging = (UIDevice.current.batteryState == .charging || UIDevice.current.batteryState == .full)

        if currentLevel >= 0 {
            if currentLevel != lastReportedLevel || isCharging != lastReportedCharging {
                lastReportedLevel = currentLevel
                lastReportedCharging = isCharging
                syncCurrentBattery(platform: "IOS_FOREGROUND_EVENT")
            }
        }
    }

    /**
     * iOS BackgroundTasks 15분 주기 작업 예약
     */
    public func scheduleNextBackgroundTask() {
        let request = BGAppRefreshTaskRequest(identifier: taskId)
        // 15분 뒤 실행 요청 (최소 15분 = 900초)
        request.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60)

        do {
            try BGTaskScheduler.shared.submit(request)
            print("[BatterySyncManager] iOS 15분 백그라운드 배터리 작업 예약 성공")
        } catch {
            print("[BatterySyncManager] 백그라운드 작업 예약 실패: \(error.localizedDescription)")
        }
    }

    /**
     * 백그라운드에서 15분마다 깨어났을 때 실행되는 핸들러
     */
    private func handleBackgroundBatterySync(task: BGAppRefreshTask) {
        // 다음 15분 작업 다시 스케줄링
        scheduleNextBackgroundTask()

        task.expirationHandler = {
            print("[BatterySyncManager] iOS 백그라운드 배터리 동기화 작업 만료됨")
        }

        let currentSeniorId = self.seniorId ?? UserDefaults.standard.string(forKey: "current_senior_id") ?? Auth.auth().currentUser?.uid

        guard let targetId = currentSeniorId else {
            task.setTaskCompleted(success: true)
            return
        }

        UIDevice.current.isBatteryMonitoringEnabled = true
        let level = Int(UIDevice.current.batteryLevel * 100)
        let isCharging = (UIDevice.current.batteryState == .charging || UIDevice.current.batteryState == .full)

        let db = Firestore.firestore()
        let docRef = db.collection("seniors").document(targetId).collection("status").document("current")

        let data: [String: Any] = [
            "batteryLevel": max(0, level),
            "isCharging": isCharging,
            "timestamp": FieldValue.serverTimestamp(),
            "platform": "IOS_BG_REFRESH"
        ]

        docRef.setData(data, merge: true) { error in
            if let error = error {
                print("[BatterySyncManager] iOS 백그라운드 Firestore 저장 실패: \(error)")
                task.setTaskCompleted(success: false)
            } else {
                print("[BatterySyncManager] iOS 15분 백그라운드 배터리 저장 완료: \(level)%, 충전: \(isCharging)")
                task.setTaskCompleted(success: true)
            }
        }
    }

    /**
     * 현재 배터리 상태 Firestore로 전송
     */
    private func syncCurrentBattery(platform: String) {
        let currentSeniorId = self.seniorId ?? UserDefaults.standard.string(forKey: "current_senior_id") ?? Auth.auth().currentUser?.uid
        guard let targetId = currentSeniorId else { return }

        let level = Int(UIDevice.current.batteryLevel * 100)
        let isCharging = (UIDevice.current.batteryState == .charging || UIDevice.current.batteryState == .full)

        guard level >= 0 else { return }

        let db = Firestore.firestore()
        let docRef = db.collection("seniors").document(targetId).collection("status").document("current")

        let data: [String: Any] = [
            "batteryLevel": level,
            "isCharging": isCharging,
            "timestamp": FieldValue.serverTimestamp(),
            "platform": platform
        ]

        docRef.setData(data, merge: true) { error in
            if let error = error {
                print("[BatterySyncManager] 배터리 Firestore 전송 실패: \(error.localizedDescription)")
            } else {
                print("[BatterySyncManager] 배터리 Firestore 전송 성공: \(level)%, 충전: \(isCharging), 모드: \(platform)")
            }
        }
    }
}

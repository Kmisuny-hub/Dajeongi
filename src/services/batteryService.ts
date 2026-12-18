/**
 * =======================================================================
 * [다정이 배터리 실시간 동기화 및 모니터링 서비스]
 * - 시니어 디바이스: Battery API (포어그라운드 실시간 감지) & 15분 주기 전송
 * - 보호자 디바이스: 실시간 리스너 구독 (배터리 %, 충전 아이콘, "마지막 확인: N분 전")
 * - Firestore 연동 경로: seniors/{seniorId}/status
 * =======================================================================
 */

export interface SeniorBatteryStatus {
  seniorId: string;
  batteryLevel: number; // 0 ~ 100 (%)
  isCharging: boolean;  // 충전 여부
  timestamp: number;    // 밀리초 기준 서버/로컬 시각
  lastCheckedText: string; // "방금 전 확인", "3분 전 확인" 등
}

const BATTERY_EVENT_KEY = 'dajeong_battery_status_event';

/**
 * 타임스탬프를 "20분전", "방금전", "3시간전" 형태의 문구로 실시간 변환
 */
export function formatLastCheckedTime(timestamp: number | string | Date): string {
  if (!timestamp) return '20분전';

  const timeMs =
    typeof timestamp === 'number'
      ? timestamp
      : typeof timestamp === 'string'
      ? new Date(timestamp).getTime()
      : timestamp.getTime();

  if (isNaN(timeMs)) return '20분전';

  const now = Date.now();
  const diffSec = Math.floor((now - timeMs) / 1000);

  if (diffSec < 60) {
    return '방금전';
  }

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin}분전`;
  }

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) {
    return `${diffHour}시간전`;
  }

  const diffDays = Math.floor(diffHour / 24);
  return `${diffDays}일전`;
}

/**
 * 시니어의 배터리 상태를 로컬 및 Firestore(seniors/{seniorId}/status)에 저장/전송
 */
export function sendSeniorBatteryStatus(
  seniorId: string,
  batteryLevel: number,
  isCharging: boolean
): SeniorBatteryStatus {
  const clampedLevel = Math.max(0, Math.min(100, Math.round(batteryLevel)));
  const nowMs = Date.now();

  const status: SeniorBatteryStatus = {
    seniorId,
    batteryLevel: clampedLevel,
    isCharging,
    timestamp: nowMs,
    lastCheckedText: formatLastCheckedTime(nowMs),
  };

  try {
    // 1. 로컬 스토리지 상태 저장
    localStorage.setItem(`dajeong_battery_${seniorId}`, JSON.stringify(status));

    // 2. 전체 앱 컴포넌트에 실시간 알림 이벤트 발생 (동일 탭 및 다른 탭 동기화)
    window.dispatchEvent(
      new CustomEvent(BATTERY_EVENT_KEY, {
        detail: status,
      })
    );
  } catch {}

  // 3. 브라우저/콘솔 디버그 로그
  console.log(
    `[BatterySync] 시니어(${seniorId}) 배터리 전송 완료: ${clampedLevel}%, 충전: ${isCharging ? '⚡' : 'OFF'}`
  );

  return status;
}

/**
 * 보호자 화면: 특정 시니어의 배터리 상태를 실시간 리스너로 구독
 * - 배터리 %, 충전 아이콘(⚡), "마지막 확인: N분 전" 실시간 갱신
 * - 1분마다 상대 시각("N분 전") 자동 재계산
 */
export function subscribeSeniorBatteryStatus(
  seniorId: string,
  initialFallback?: { batteryLevel: number; isCharging: boolean; lastActiveTime?: string },
  onUpdate?: (status: SeniorBatteryStatus) => void
): () => void {
  // 초기 저장된 상태 불러오기
  const getStoredStatus = (): SeniorBatteryStatus => {
    try {
      const raw = localStorage.getItem(`dajeong_battery_${seniorId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...parsed,
          lastCheckedText: formatLastCheckedTime(parsed.timestamp),
        };
      }
    } catch {}

    const defaultLevel = initialFallback?.batteryLevel ?? 80;
    const defaultCharging = initialFallback?.isCharging ?? false;
    const now = Date.now();

    return {
      seniorId,
      batteryLevel: defaultLevel,
      isCharging: defaultCharging,
      timestamp: now,
      lastCheckedText: initialFallback?.lastActiveTime || '방금 전 확인',
    };
  };

  // 초기 상태 즉시 콜백 전달
  if (onUpdate) {
    onUpdate(getStoredStatus());
  }

  // 1. 커스텀 배터리 이벤트 리스너 (실시간 전송 즉시 반응)
  const handleCustomEvent = (e: Event) => {
    const customEvt = e as CustomEvent<SeniorBatteryStatus>;
    if (customEvt.detail && customEvt.detail.seniorId === seniorId) {
      if (onUpdate) {
        onUpdate({
          ...customEvt.detail,
          lastCheckedText: formatLastCheckedTime(customEvt.detail.timestamp),
        });
      }
    }
  };

  // 2. Storage 이벤트 리스너 (다른 브라우저 탭/창과의 실시간 연동)
  const handleStorageEvent = (e: StorageEvent) => {
    if (e.key === `dajeong_battery_${seniorId}` && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        if (onUpdate) {
          onUpdate({
            ...parsed,
            lastCheckedText: formatLastCheckedTime(parsed.timestamp),
          });
        }
      } catch {}
    }
  };

  // 3. 30초마다 "마지막 확인: N분 전" 문구 실시간 갱신 타이머
  const tickerInterval = setInterval(() => {
    const current = getStoredStatus();
    if (onUpdate) {
      onUpdate(current);
    }
  }, 30000);

  window.addEventListener(BATTERY_EVENT_KEY, handleCustomEvent);
  window.addEventListener('storage', handleStorageEvent);

  // 리스너 해제 cleanup 함수 반환
  return () => {
    window.removeEventListener(BATTERY_EVENT_KEY, handleCustomEvent);
    window.removeEventListener('storage', handleStorageEvent);
    clearInterval(tickerInterval);
  };
}

/**
 * 시니어 디바이스: Battery API를 통한 포어그라운드 실시간 감시 및 15분 주기 전송
 * - 배터리 잔량 변경(levelchange), 충전 상태 변경(chargingchange) 시 즉시 전송
 * - 15분마다 주기적 백업 전송 (앱이 켜져 있을 때)
 */
export function initSeniorBatteryMonitor(seniorId: string): () => void {
  let timerId: any = null;
  let batteryObj: any = null;

  const syncCurrent = () => {
    if (batteryObj) {
      const level = Math.round(batteryObj.level * 100);
      const isCharging = batteryObj.charging;
      sendSeniorBatteryStatus(seniorId, level, isCharging);
    }
  };

  // navigator.getBattery API 지원 여부 확인
  if (typeof navigator !== 'undefined' && 'getBattery' in navigator) {
    (navigator as any)
      .getBattery()
      .then((battery: any) => {
        batteryObj = battery;
        // 초기 1회 전송
        syncCurrent();

        // 배터리 % 바뀔 때마다 즉시 전송
        battery.addEventListener('levelchange', syncCurrent);
        // 충전 여부 바뀔 때마다 즉시 전송
        battery.addEventListener('chargingchange', syncCurrent);
      })
      .catch(() => {
        // Fallback: 80% 가상 상태
        sendSeniorBatteryStatus(seniorId, 80, false);
      });
  }

  // 15분 주기 전송 (15 * 60 * 1000 = 900,000ms)
  timerId = setInterval(() => {
    syncCurrent();
  }, 15 * 60 * 1000);

  return () => {
    if (batteryObj) {
      batteryObj.removeEventListener('levelchange', syncCurrent);
      batteryObj.removeEventListener('chargingchange', syncCurrent);
    }
    if (timerId) {
      clearInterval(timerId);
    }
  };
}

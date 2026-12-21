import { SeniorStatus } from '../types';
import { RegisteredUser, REGISTERED_USERS_KEY, SENIORS_POOL_KEY } from '../store/dajeongStore';

// ============================================================================
// [다정이 클라이언트 실시간 동기화 서비스 (Web <-> Mobile Client Sync Service)]
// - PC 브라우저(웹)와 스마트폰(모바일) 간 동일한 Vite 서버 백엔드 DB와
//   회원가입 정보, 시니어 풀, 복약/병원 데이터를 상호 동기화합니다.
// ============================================================================

const SYNC_KEYS = [
  REGISTERED_USERS_KEY,
  SENIORS_POOL_KEY,
  'dajeong_medicines_v9',
  'dajeong_hospital_schedules_v4',
  'dajeongi_users',
];

class SyncService {
  private isSyncing = false;
  private lastSyncTime = 0;

  /**
   * 서버로부터 최신 등록 유저, 시니어 풀 및 서비스 데이터를 가져와 로컬스토리지와 상호 병합
   */
  async syncAll(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    if (this.isSyncing) return false;

    // 1초 내 과도한 연속 호출 방지
    const now = Date.now();
    if (now - this.lastSyncTime < 1000) return false;

    this.isSyncing = true;
    this.lastSyncTime = now;

    try {
      // 1. 현재 로컬스토리지에 있는 데이터 수집
      const localUsers: RegisteredUser[] = this.getLocalItem(REGISTERED_USERS_KEY, []);
      const localSeniors: SeniorStatus[] = this.getLocalItem(SENIORS_POOL_KEY, []);
      const localStorageData: Record<string, any> = {};

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (SYNC_KEYS.includes(key) || key.startsWith('dajeongi_'))) {
          try {
            const raw = localStorage.getItem(key);
            if (raw) localStorageData[key] = JSON.parse(raw);
          } catch {}
        }
      }

      // 2. 서버로 로컬 데이터를 전송하고 서버 DB와 병합된 전체 데이터 수신
      const res = await fetch('/api/sync/all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          users: localUsers,
          seniors: localSeniors,
          storage: localStorageData,
        }),
      });

      if (!res.ok) {
        // 서버 API가 없는 정적 호스팅 등에서는 조용히 스킵
        this.isSyncing = false;
        return false;
      }

      const data = await res.json();
      if (!data.success) {
        this.isSyncing = false;
        return false;
      }

      // 3. 서버에서 병합된 회원 목록 로컬 반영
      if (Array.isArray(data.users) && data.users.length > 0) {
        this.mergeUsersIntoLocal(data.users);
      }

      // 4. 서버에서 병합된 시니어 풀 목록 로컬 반영
      if (Array.isArray(data.seniors) && data.seniors.length > 0) {
        this.mergeSeniorsIntoLocal(data.seniors);
      }

      // 5. 서버 스토리지 데이터 로컬 반영 (복약, 병원 등)
      if (data.storage && typeof data.storage === 'object') {
        this.mergeStorageIntoLocal(data.storage);
      }

      // 6. 스토어 상태 갱신 이벤트 알림
      window.dispatchEvent(new Event('dajeongi_store_update'));
      window.dispatchEvent(new Event('storage'));

      this.isSyncing = false;
      return true;
    } catch (err) {
      // 네트워크 연결 실패 등 예외 발생 시 로컬 단독으로 안전하게 계속 작동
      this.isSyncing = false;
      return false;
    }
  }

  /**
   * 신규 가입한 사용자를 서버에 즉시 전파
   */
  async pushUser(user: RegisteredUser): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    try {
      const res = await fetch('/api/sync/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  /**
   * 신규/업데이트된 시니어를 서버에 즉시 전파
   */
  async pushSenior(senior: SeniorStatus): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    try {
      const res = await fetch('/api/sync/senior', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senior }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  /**
   * 특정 스토리지 키/값을 서버에 즉시 전파
   */
  async pushStorageItem(key: string, value: any): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    try {
      const res = await fetch('/api/sync/storage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  /**
   * 모바일 로그인 시 로컬에 유저가 없을 때 서버 DB를 원격 조회
   */
  async findUserOnServer(birthDate: string, phone: string): Promise<RegisteredUser | null> {
    if (typeof window === 'undefined') return null;
    try {
      const cleanBirth = birthDate.replace(/\D/g, '');
      const cleanPhone = phone.replace(/\D/g, '');
      const url = `/api/sync/find-user?birthDate=${encodeURIComponent(cleanBirth)}&phone=${encodeURIComponent(cleanPhone)}`;

      const res = await fetch(url);
      if (!res.ok) return null;

      const data = await res.json();
      if (data.found && data.user) {
        const user: RegisteredUser = data.user;
        // 로컬스토리지에 즉시 저장
        this.mergeUsersIntoLocal([user]);
        // 해당 유저의 연관 복약/병원 데이터 동기화를 백그라운드에서 즉시 수행
        this.syncAll().catch(() => {});
        return user;
      }
      return null;
    } catch {
      return null;
    }
  }

  // --- 내부 헬퍼 메서드 ---

  private getLocalItem<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  private mergeUsersIntoLocal(serverUsers: RegisteredUser[]) {
    try {
      const current: RegisteredUser[] = this.getLocalItem(REGISTERED_USERS_KEY, []);
      const userMap = new Map<string, RegisteredUser>();

      current.forEach((u) => {
        const key = (u.phone || '').replace(/\D/g, '') || u.id || '';
        if (key) userMap.set(key, u);
      });

      serverUsers.forEach((u) => {
        const key = (u.phone || '').replace(/\D/g, '') || u.id || '';
        if (key) {
          const prev = userMap.get(key) || ({} as RegisteredUser);
          userMap.set(key, { ...prev, ...u });
        }
      });

      localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(Array.from(userMap.values())));
    } catch (e) {
      console.warn('[SyncService] mergeUsersIntoLocal error:', e);
    }
  }

  private mergeSeniorsIntoLocal(serverSeniors: SeniorStatus[]) {
    try {
      const current: SeniorStatus[] = this.getLocalItem(SENIORS_POOL_KEY, []);
      const seniorMap = new Map<string, SeniorStatus>();

      current.forEach((s) => {
        const key = s.pairCode || s.id;
        if (key) seniorMap.set(key, s);
      });

      serverSeniors.forEach((s) => {
        const key = s.pairCode || s.id;
        if (key) {
          const prev = seniorMap.get(key) || ({} as SeniorStatus);
          seniorMap.set(key, {
            ...prev,
            ...s,
            guardianName: s.guardianName || prev.guardianName || '',
            guardianList:
              s.guardianList && s.guardianList.length > 0
                ? s.guardianList
                : prev.guardianList || [],
          });
        }
      });

      localStorage.setItem(SENIORS_POOL_KEY, JSON.stringify(Array.from(seniorMap.values())));
    } catch (e) {
      console.warn('[SyncService] mergeSeniorsIntoLocal error:', e);
    }
  }

  private mergeStorageIntoLocal(serverStorage: Record<string, any>) {
    try {
      for (const [key, serverVal] of Object.entries(serverStorage)) {
        if (!serverVal) continue;

        // 세션 정보나 임시값은 덮어쓰지 않음
        if (key === 'dajeong_auth_session' || key === 'user_info' || key.startsWith('temp_')) {
          continue;
        }

        const localRaw = localStorage.getItem(key);
        if (!localRaw) {
          localStorage.setItem(key, JSON.stringify(serverVal));
          continue;
        }

        try {
          const localVal = JSON.parse(localRaw);
          if (Array.isArray(serverVal) && Array.isArray(localVal)) {
            // ID 기반 배열 병합
            const itemMap = new Map<string, any>();
            localVal.forEach((item) => {
              if (item && item.id) itemMap.set(item.id, item);
            });
            serverVal.forEach((item) => {
              if (item && item.id) {
                const prev = itemMap.get(item.id) || {};
                itemMap.set(item.id, { ...prev, ...item });
              } else {
                itemMap.set(JSON.stringify(item), item);
              }
            });
            localStorage.setItem(key, JSON.stringify(Array.from(itemMap.values())));
          } else if (typeof serverVal === 'object' && typeof localVal === 'object') {
            localStorage.setItem(key, JSON.stringify({ ...localVal, ...serverVal }));
          }
        } catch {
          localStorage.setItem(key, JSON.stringify(serverVal));
        }
      }
    } catch (e) {
      console.warn('[SyncService] mergeStorageIntoLocal error:', e);
    }
  }
}

export const syncService = new SyncService();

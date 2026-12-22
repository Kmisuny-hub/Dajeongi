import type { SeniorStatus } from '../types';

// ============================================================================
// [다정이 클라이언트 실시간 동기화 서비스 (Web <-> Mobile Client Sync Service)]
// - PC 브라우저(웹)와 스마트폰(모바일) 간 동일한 Vite 서버 백엔드 DB와
//   회원가입 정보, 시니어 풀, 복약/병원 데이터를 상호 동기화합니다.
// - 순환 참조(Circular Dependency) 방지를 위해 독립적인 모듈로 격리 운영됩니다.
// ============================================================================

export interface RegisteredUser {
  id?: string;
  name: string;
  birthDate: string; // "YYYY-MM-DD"
  phone: string; // "010-XXXX-XXXX"
  role: 'SENIOR' | 'GUARDIAN';
  calendarType?: 'SOLAR' | 'LUNAR';
  pairCode?: string;
  createdAt?: string;
}

const REGISTERED_USERS_KEY = 'dajeong_registered_users_v1';
const SENIORS_POOL_KEY = 'dajeong_registered_seniors_pool_v2';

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
    } catch {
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
        this.mergeUsersIntoLocal([user]);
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

        if (key === 'dajeong_auth_session' || key === 'user_info' || key.startsWith('temp_')) {
          continue;
        }

        const safeSet = (k: string, v: any) => {
          try {
            localStorage.setItem(k, JSON.stringify(v));
          } catch (err) {
            console.warn(`[SyncService] setItem quota warning for key ${k}:`, err);
          }
        };

        const localRaw = localStorage.getItem(key);
        if (!localRaw) {
          safeSet(key, serverVal);
          continue;
        }

        try {
          const localVal = JSON.parse(localRaw);
          if (Array.isArray(serverVal) && Array.isArray(localVal)) {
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
            safeSet(key, Array.from(itemMap.values()));
          } else if (typeof serverVal === 'object' && typeof localVal === 'object') {
            safeSet(key, { ...localVal, ...serverVal });
          }
        } catch {
          safeSet(key, serverVal);
        }
      }
    } catch (e) {
      console.warn('[SyncService] mergeStorageIntoLocal error:', e);
    }
  }
}

export const syncService = new SyncService();

// 비동기 이벤트 리스너 등록: 스토어 및 스토리지 업데이트 시 자동 서버 전파
if (typeof window !== 'undefined') {
  window.addEventListener('dajeongi_sync_user', (e: any) => {
    if (e.detail?.user) {
      syncService.pushUser(e.detail.user).catch(() => {});
    }
  });

  window.addEventListener('dajeongi_sync_senior', (e: any) => {
    if (e.detail?.senior) {
      syncService.pushSenior(e.detail.senior).catch(() => {});
    }
  });

  window.addEventListener('dajeongi_storage_updated', (e: any) => {
    const key = e.detail?.key;
    if (key && (SYNC_KEYS.includes(key) || key.startsWith('dajeongi_'))) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          syncService.pushStorageItem(key, JSON.parse(raw)).catch(() => {});
        }
      } catch {}
    }
  });
}

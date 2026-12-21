import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

// C:\env\.env 파일 또는 로컬 환경변수에서 API 키 자동 추출
function getExternalEnv(): { dataApiKey: string; geminiApiKey: string } {
  let dataApiKey = process.env.DATA_API_KEY || '';
  let geminiApiKey = process.env.GEMINI_API_KEY || '';

  try {
    const envPath = 'C:\\env\\.env';
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf-8');
      const dataMatch = content.match(/DATA_API_KEY\s*=\s*["']?([^"'\r\n]+)["']?/);
      if (dataMatch && dataMatch[1]) {
        dataApiKey = dataMatch[1].trim();
      }
      const geminiMatch = content.match(/GEMINI_API_KEY\s*=\s*["']?([^"'\r\n]+)["']?/);
      if (geminiMatch && geminiMatch[1]) {
        geminiApiKey = geminiMatch[1].trim();
      }
    }
  } catch (e) {
    console.warn('Failed to read from C:\\env\\.env:', e);
  }

  // 기본 폴백 키 설정
  if (!dataApiKey) {
    dataApiKey = 'f91ea3a144ff254418bee01b33f1c121d40b93786be7c569108a18e5de9d68f3';
  }

  return { dataApiKey, geminiApiKey };
}

const { dataApiKey, geminiApiKey } = getExternalEnv();

if (geminiApiKey && !process.env.VITE_GEMINI_API_KEY) {
  process.env.VITE_GEMINI_API_KEY = geminiApiKey;
}

// [다정이 웹-모바일 실시간 데이터 동기화 플러그인]
// PC 브라우저와 모바일 기기(동일 로컬 서버 연결) 간 회원가입, 로그인, 복약/병원 데이터 상호 동기화 지원
function syncServerPlugin(): Plugin {
  const dbPath = path.resolve(process.cwd(), 'dajeong_sync_db.json');

  const INITIAL_USERS = [
    {
      id: 'user_senior_1',
      name: '일할매',
      birthDate: '1954-10-25',
      phone: '010-1234-5678',
      role: 'SENIOR',
      calendarType: 'LUNAR',
      pairCode: '582194',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'user_senior_2',
      name: '김할매님',
      birthDate: '1947-12-10',
      phone: '010-9988-7766',
      role: 'SENIOR',
      calendarType: 'SOLAR',
      pairCode: '439201',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'user_guardian_1',
      name: '박자녀',
      birthDate: '1980-03-15',
      phone: '010-8765-4321',
      role: 'GUARDIAN',
      calendarType: 'SOLAR',
      pairCode: '102938',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  function readDB() {
    try {
      if (fs.existsSync(dbPath)) {
        let raw = fs.readFileSync(dbPath, 'utf-8');
        if (raw.charCodeAt(0) === 0xFEFF) {
          raw = raw.slice(1);
        }
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn('[SyncServer] Error reading sync db:', e);
    }
    const initial = {
      users: INITIAL_USERS,
      seniors: [],
      storage: {},
      updatedAt: new Date().toISOString(),
    };
    try {
      fs.writeFileSync(dbPath, JSON.stringify(initial, null, 2), 'utf-8');
    } catch {}
    return initial;
  }

  function writeDB(data: any) {
    try {
      data.updatedAt = new Date().toISOString();
      fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error('[SyncServer] Error writing sync db:', e);
    }
  }

  function parseBody(req: any): Promise<any> {
    return new Promise((resolve) => {
      let body = '';
      if (typeof req.setEncoding === 'function') {
        req.setEncoding('utf-8');
      }
      req.on('data', (chunk: any) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
        } catch {
          resolve({});
        }
      });
    });
  }

  function sendJson(res: any, data: any, statusCode = 200) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
  }

  function mergeUsers(existing: any[], incoming: any[]) {
    const map = new Map<string, any>();
    for (const u of existing) {
      const key = (u.phone || '').replace(/\D/g, '') || u.id;
      if (key) map.set(key, u);
    }
    for (const u of incoming) {
      const key = (u.phone || '').replace(/\D/g, '') || u.id;
      if (key) {
        const prev = map.get(key) || {};
        map.set(key, { ...prev, ...u });
      }
    }
    return Array.from(map.values());
  }

  function mergeSeniors(existing: any[], incoming: any[]) {
    const map = new Map<string, any>();
    for (const s of existing) {
      const key = s.pairCode || s.id;
      if (key) map.set(key, s);
    }
    for (const s of incoming) {
      const key = s.pairCode || s.id;
      if (key) {
        const prev = map.get(key) || {};
        map.set(key, {
          ...prev,
          ...s,
          guardianName: s.guardianName || prev.guardianName || '',
          guardianList:
            s.guardianList && s.guardianList.length > 0
              ? s.guardianList
              : prev.guardianList || [],
        });
      }
    }
    return Array.from(map.values());
  }

  function mergeStorage(existing: Record<string, any>, incoming: Record<string, any>) {
    const result = { ...(existing || {}) };
    for (const [key, val] of Object.entries(incoming || {})) {
      if (!val) continue;
      if (Array.isArray(val) && Array.isArray(result[key])) {
        const itemMap = new Map<string, any>();
        for (const item of result[key]) {
          if (item && item.id) itemMap.set(item.id, item);
        }
        for (const item of val) {
          if (item && item.id) {
            const prev = itemMap.get(item.id) || {};
            itemMap.set(item.id, { ...prev, ...item });
          } else {
            itemMap.set(JSON.stringify(item), item);
          }
        }
        result[key] = Array.from(itemMap.values());
      } else {
        result[key] = val;
      }
    }
    return result;
  }

  const handleMiddleware = async (req: any, res: any, next: any) => {
    const parsedUrl = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname;

    if (!pathname.startsWith('/api/sync')) {
      return next();
    }

    // 1. GET /api/sync/all or GET /api/sync
    if (req.method === 'GET' && (pathname === '/api/sync/all' || pathname === '/api/sync')) {
      const db = readDB();
      return sendJson(res, { success: true, ...db });
    }

    // 2. GET /api/sync/find-user?birthDate=...&phone=...
    if (req.method === 'GET' && pathname === '/api/sync/find-user') {
      const birth = (parsedUrl.searchParams.get('birthDate') || '').replace(/\D/g, '');
      const phone = (parsedUrl.searchParams.get('phone') || '').replace(/\D/g, '');

      const db = readDB();
      const matched = (db.users || []).find((u: any) => {
        const uBirth = (u.birthDate || '').replace(/\D/g, '');
        const uPhone = (u.phone || '').replace(/\D/g, '');
        return uBirth === birth && uPhone === phone;
      });

      if (matched) {
        return sendJson(res, { found: true, user: matched });
      }
      return sendJson(res, { found: false, user: null });
    }

    // 3. POST /api/sync/all
    if (req.method === 'POST' && (pathname === '/api/sync/all' || pathname === '/api/sync')) {
      const body = await parseBody(req);
      const db = readDB();

      if (Array.isArray(body.users) && body.users.length > 0) {
        db.users = mergeUsers(db.users || [], body.users);
      }
      if (Array.isArray(body.seniors) && body.seniors.length > 0) {
        db.seniors = mergeSeniors(db.seniors || [], body.seniors);
      }
      if (body.storage && typeof body.storage === 'object') {
        db.storage = mergeStorage(db.storage || {}, body.storage);
      }

      writeDB(db);
      return sendJson(res, { success: true, ...db });
    }

    // 4. POST /api/sync/user
    if (req.method === 'POST' && pathname === '/api/sync/user') {
      const body = await parseBody(req);
      const user = body.user || body;
      if (user && user.phone) {
        const db = readDB();
        db.users = mergeUsers(db.users || [], [user]);
        writeDB(db);
        return sendJson(res, { success: true, user });
      }
      return sendJson(res, { success: false, message: 'Invalid user payload' }, 400);
    }

    // 5. POST /api/sync/senior
    if (req.method === 'POST' && pathname === '/api/sync/senior') {
      const body = await parseBody(req);
      const senior = body.senior || body;
      if (senior) {
        const db = readDB();
        db.seniors = mergeSeniors(db.seniors || [], [senior]);
        writeDB(db);
        return sendJson(res, { success: true, senior });
      }
      return sendJson(res, { success: false, message: 'Invalid senior payload' }, 400);
    }

    // 6. POST /api/sync/storage
    if (req.method === 'POST' && pathname === '/api/sync/storage') {
      const body = await parseBody(req);
      const { key, value } = body;
      if (key) {
        const db = readDB();
        if (!db.storage) db.storage = {};
        db.storage[key] = value;
        writeDB(db);
        return sendJson(res, { success: true });
      }
      return sendJson(res, { success: false, message: 'Invalid key' }, 400);
    }

    return next();
  };

  return {
    name: 'dajeong-sync-server',
    configureServer(server) {
      server.middlewares.use(handleMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handleMiddleware);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), syncServerPlugin()],
  server: {
    port: 3000,
    host: true,
    allowedHosts: true,
    proxy: {
      '/gemini-api': {
        target: 'https://generativelanguage.googleapis.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/gemini-api/, ''),
      },
      '/api/drug-identification': {
        target: 'https://apis.data.go.kr/1471000/MdcinGrnIdntfcInfoService03',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/drug-identification/, ''),
        secure: false,
      },
      '/api/drug-max-dosage': {
        target: 'https://apis.data.go.kr/1471000/DayMaxDosgQyByIngdService',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/drug-max-dosage/, ''),
        secure: false,
      },
      '/api/drug': {
        target: 'https://apis.data.go.kr/1471000/DrbEasyDrugInfoService',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/drug/, ''),
        secure: false,
      },
    },
  },
  define: {
    __DATA_API_KEY__: JSON.stringify(dataApiKey),
    __GEMINI_API_KEY__: JSON.stringify(geminiApiKey),
    'import.meta.env.VITE_GEMINI_API_KEY': JSON.stringify(geminiApiKey),
    'import.meta.env.GEMINI_API_KEY': JSON.stringify(geminiApiKey),
  },
});

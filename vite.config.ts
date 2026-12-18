import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';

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

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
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

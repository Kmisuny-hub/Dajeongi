import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';

// C:\env\.env 파일에서 환경변수 자동 추출 헬퍼
function getEnvValue(key: string, fallback = ''): string {
  try {
    const envPath = 'C:\\env\\.env';
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf-8');
      const regex = new RegExp(`${key}\\s*=\\s*["']?([^"'\\r\\n]+)["']?`);
      const match = content.match(regex);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
  } catch (e) {
    console.warn(`Failed to read ${key} from C:\\env\\.env:`, e);
  }
  return fallback;
}

const dataApiKey = getEnvValue(
  'DATA_API_KEY',
  'f91ea3a144ff254418bee01b33f1c121d40b93786be7c569108a18e5de9d68f3'
);
const geminiApiKey = getEnvValue('GEMINI_API_KEY', '');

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
    'import.meta.env.VITE_GEMINI_API_KEY': JSON.stringify(geminiApiKey),
    'import.meta.env.GEMINI_API_KEY': JSON.stringify(geminiApiKey),
  },
});


import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';

// C:\env\.env 파일 또는 로컬 환경변수에서 DATA_API_KEY 자동 추출
function getDataApiKey(): string {
  try {
    const envPath = 'C:\\env\\.env';
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf-8');
      const match = content.match(/DATA_API_KEY\s*=\s*["']?([^"'\r\n]+)["']?/);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
  } catch (e) {
    console.warn('Failed to read C:\\env\\.env:', e);
  }
  return 'f91ea3a144ff254418bee01b33f1c121d40b93786be7c569108a18e5de9d68f3';
}

const dataApiKey = getDataApiKey();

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
  },
});


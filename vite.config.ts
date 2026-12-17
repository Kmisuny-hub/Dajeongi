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
    console.warn('Failed to read C:\\env\\.env:', e);
  }

  return { dataApiKey, geminiApiKey };
}

const { dataApiKey, geminiApiKey } = getExternalEnv();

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
    __GEMINI_API_KEY__: JSON.stringify(geminiApiKey),
  },
});


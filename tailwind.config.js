/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        dajeong: {
          50: '#FFF7ED',
          100: '#FFEDD5',
          200: '#FED7AA',
          300: '#FDBA74',
          400: '#FB923C',
          500: '#F97316', // 브랜드 대표 오렌지
          600: '#EA580C',
          700: '#C2410C',
        },
        senior: {
          bg: '#FFFDF9',
          card: '#FFFFFF',
          text: '#1E293B',
          accent: '#FF5722',
          success: '#15803D',
          warning: '#B45309',
        }
      },
      fontFamily: {
        sans: ['Pretendard', '-apple-system', 'BlinkMacSystemFont', 'system-ui', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'mobile': '0 4px 20px -2px rgba(0, 0, 0, 0.08), 0 2px 6px -1px rgba(0, 0, 0, 0.04)',
        'touch': '0 8px 30px rgba(249, 115, 22, 0.25)',
      }
    },
  },
  plugins: [],
}

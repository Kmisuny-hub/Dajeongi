import React from 'react';
import { Home, Pill, SquarePlus } from 'lucide-react';

export interface NavigationBarProps {
  currentTab?: string;
  onTabChange?: (tab: string) => void;
  role?: any;
  onOpenRegister?: () => void;
}

/**
 * 사용자 첨부 계정/설정 단일 사용자 실루엣 아이콘 (512x512 기반 벡터 SVG)
 */
const AccountUserIcon: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg
    viewBox="0 0 512 512"
    fill="currentColor"
    fillRule="evenodd"
    className={className}
  >
    <path d="M 159 288 L 152 289 L 146 290 L 142 291 L 138 292 L 131 294 L 128 295 L 125 296 L 120 298 L 102 307 L 94 312 L 90 315 L 86 318 L 80 323 L 67 336 L 62 342 L 59 346 L 56 350 L 51 358 L 48 364 L 42 376 L 40 381 L 37 390 L 34 402 L 33 408 L 32 415 L 32 469 L 33 471 L 34 473 L 38 477 L 40 478 L 42 479 L 469 479 L 471 478 L 473 477 L 477 473 L 478 471 L 479 469 L 479 415 L 478 408 L 477 402 L 474 390 L 471 381 L 469 376 L 460 358 L 455 350 L 452 346 L 449 342 L 444 336 L 431 323 L 425 318 L 421 315 L 417 312 L 409 307 L 403 304 L 391 298 L 386 296 L 377 293 L 365 290 L 359 289 L 352 288 Z M 175 319 L 336 319 L 350 320 L 356 321 L 368 324 L 371 325 L 374 326 L 379 328 L 391 334 L 403 342 L 409 347 L 420 358 L 425 364 L 433 376 L 439 388 L 441 393 L 442 396 L 443 399 L 446 411 L 447 418 L 448 432 L 447 448 L 63 447 L 63 432 L 64 418 L 65 411 L 68 399 L 69 396 L 70 393 L 72 388 L 78 376 L 86 364 L 91 358 L 102 347 L 108 342 L 120 334 L 132 328 L 137 326 L 140 325 L 143 324 L 155 321 L 161 320 Z M 241 32 L 235 33 L 230 34 L 226 35 L 214 39 L 209 41 L 201 45 L 196 48 L 193 50 L 190 52 L 186 55 L 180 60 L 172 68 L 167 74 L 164 78 L 162 81 L 160 84 L 157 89 L 153 97 L 151 102 L 149 107 L 148 110 L 147 114 L 146 118 L 145 123 L 144 129 L 144 158 L 145 164 L 146 169 L 147 173 L 148 177 L 151 185 L 153 190 L 157 198 L 160 203 L 162 206 L 164 209 L 167 213 L 172 219 L 180 227 L 186 232 L 190 235 L 193 237 L 196 239 L 201 242 L 209 246 L 214 248 L 226 252 L 230 253 L 235 254 L 241 255 L 270 255 L 276 254 L 281 253 L 285 252 L 289 251 L 297 248 L 302 246 L 310 242 L 315 239 L 318 237 L 321 235 L 325 232 L 331 227 L 339 219 L 344 213 L 347 209 L 349 206 L 351 203 L 354 198 L 358 190 L 360 185 L 364 173 L 365 169 L 366 164 L 367 158 L 367 129 L 366 123 L 365 118 L 364 114 L 363 110 L 362 107 L 360 102 L 358 97 L 354 89 L 351 84 L 349 81 L 347 78 L 344 74 L 339 68 L 331 60 L 325 55 L 321 52 L 318 50 L 315 48 L 310 45 L 302 41 L 297 39 L 292 37 L 289 36 L 285 35 L 281 34 L 276 33 L 270 32 Z M 256 63 L 267 64 L 272 65 L 276 66 L 280 67 L 283 68 L 297 75 L 300 77 L 303 79 L 309 84 L 315 90 L 320 96 L 322 99 L 324 102 L 330 114 L 332 119 L 333 123 L 334 127 L 335 132 L 335 155 L 334 160 L 333 164 L 332 168 L 330 173 L 324 185 L 322 188 L 320 191 L 315 197 L 309 203 L 303 208 L 300 210 L 297 212 L 283 219 L 280 220 L 276 221 L 272 222 L 267 223 L 255 224 L 244 223 L 239 222 L 235 221 L 231 220 L 226 218 L 214 212 L 211 210 L 208 208 L 202 203 L 196 197 L 191 191 L 189 188 L 187 185 L 181 173 L 179 168 L 178 164 L 177 160 L 176 155 L 176 132 L 177 127 L 178 123 L 179 119 L 183 109 L 187 102 L 189 99 L 191 96 L 196 90 L 202 84 L 208 79 L 211 77 L 214 75 L 221 71 L 231 67 L 235 66 L 239 65 L 244 64 Z" />
  </svg>
);

/**
 * 시니어 / 보호자 홈 공통 하단 GNB
 * - 하단 GNB 표준 규격: h-[76px] min-h-[76px] max-h-[76px] px-3
 * - 순서: 홈 | 약 | 병원 | 계정/설정
 * - flex-shrink-0 w-full z-20 으로 화면 최하단에 자연스럽게 고정
 */
export const NavigationBar: React.FC<NavigationBarProps> = ({
  currentTab = 'home',
  onTabChange,
}) => {
  const navItems = [
    { id: 'home', label: '홈', icon: Home },
    { id: 'medicine', label: '약', icon: Pill },
    { id: 'hospital', label: '병원', icon: SquarePlus },
    { id: 'settings', label: '계정/설정', icon: AccountUserIcon },
  ];

  return (
    <nav className="flex-shrink-0 w-full z-20 bg-white border-t border-slate-200 px-3 h-[calc(76px+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)] flex items-center justify-around shadow-lg">
      {navItems.map((item) => {
        const IconComponent = item.icon;
        const isActive =
          currentTab === item.id ||
          (item.id === 'settings' && currentTab === 'account_settings');

        return (
          <button
            key={item.id}
            onClick={() => onTabChange?.(item.id)}
            className={`flex-1 h-full flex flex-col items-center justify-center transition-colors cursor-pointer active:scale-95 ${
              isActive
                ? 'text-slate-900 font-black'
                : 'text-slate-400 hover:text-slate-600 font-semibold'
            }`}
            title={item.label}
          >
            <IconComponent className={`w-7 h-7 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
            <span className="text-[12px] sm:text-[13px] mt-1 font-bold">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default NavigationBar;

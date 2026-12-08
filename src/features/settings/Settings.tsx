import React from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { FontSizeOption } from '../../types';
import { Settings as SettingsIcon, Type, Bell, Volume2, Eye, ShieldCheck } from 'lucide-react';

export const Settings: React.FC = () => {
  const { settings, updateSettings } = useDajeongStore();

  const handleFontSizeChange = (size: FontSizeOption) => {
    updateSettings({ fontSize: size });
  };

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <div className="flex items-center gap-2">
        <SettingsIcon className="w-6 h-6 text-orange-600" />
        <h2 className="text-xl font-black text-slate-800">앱 설정</h2>
      </div>

      {/* 1. 글자 크기 설정 */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-sm font-black text-slate-800">
          <Type className="w-4 h-4 text-orange-500" />
          <span>글자 크기 조절</span>
        </div>
        <p className="text-xs text-slate-500">
          어르신이 편안하게 읽으실 수 있도록 글자 크기를 조절합니다.
        </p>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            onClick={() => handleFontSizeChange('NORMAL')}
            className={`py-3 rounded-2xl text-xs font-bold border transition ${
              settings.fontSize === 'NORMAL'
                ? 'border-orange-500 bg-orange-50 text-orange-700 font-black'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            보통 글씨
          </button>

          <button
            onClick={() => handleFontSizeChange('LARGE')}
            className={`py-3 rounded-2xl text-sm font-bold border transition ${
              settings.fontSize === 'LARGE'
                ? 'border-orange-500 bg-orange-50 text-orange-700 font-black ring-2 ring-orange-400'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            큰 글씨
          </button>

          <button
            onClick={() => handleFontSizeChange('XLARGE')}
            className={`py-3 rounded-2xl text-base font-black border transition ${
              settings.fontSize === 'XLARGE'
                ? 'border-orange-500 bg-orange-50 text-orange-700 ring-2 ring-orange-400'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            아주 크게
          </button>
        </div>
      </div>

      {/* 2. 소리 및 알림 설정 */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-sm font-black text-slate-800">
          <Bell className="w-4 h-4 text-orange-500" />
          <span>알림 및 음성 가이드</span>
        </div>

        <div className="space-y-3 pt-1">
          <label className="flex items-center justify-between cursor-pointer">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <Volume2 className="w-4 h-4 text-slate-500" />
              <span>정시 복약 음성 안내 (TTS 말소리)</span>
            </div>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
              className="w-5 h-5 text-orange-600 rounded"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <Eye className="w-4 h-4 text-slate-500" />
              <span>진동 및 화면 깜빡임 강조</span>
            </div>
            <input
              type="checkbox"
              checked={settings.vibrationEnabled}
              onChange={(e) => updateSettings({ vibrationEnabled: e.target.checked })}
              className="w-5 h-5 text-orange-600 rounded"
            />
          </label>
        </div>
      </div>

      {/* 3. 건강정보 보안 안내 */}
      <div className="p-4 bg-slate-100 rounded-2xl flex items-start gap-2.5 text-xs text-slate-600">
        <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
        <p>
          다정이는 어르신의 처방전 및 병원 예약 정보를 안전하게 암호화하여 가족 외 외부 유출 없이 보관합니다.
        </p>
      </div>
    </div>
  );
};

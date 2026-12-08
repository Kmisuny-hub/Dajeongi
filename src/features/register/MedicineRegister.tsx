import React, { useState } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { MedicineTimeSlot } from '../../types';
import { OcrScanner } from './OcrScanner';
import { ArrowLeft, Check, Camera, Edit3, Pill } from 'lucide-react';

interface MedicineRegisterProps {
  onBack: () => void;
  onSuccess: () => void;
}

export const MedicineRegister: React.FC<MedicineRegisterProps> = ({ onBack, onSuccess }) => {
  const { addMedicine, role } = useDajeongStore();

  const [inputMode, setInputMode] = useState<'OCR' | 'MANUAL'>('OCR');

  // 폼 상태
  const [name, setName] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [timeSlot, setTimeSlot] = useState<MedicineTimeSlot>('MORNING');
  const [scheduledTime, setScheduledTime] = useState('08:30');
  const [precautions, setPrecautions] = useState('식후 30분 복용');
  const [pills, setPills] = useState('');

  const handleOcrResult = (extracted: Record<string, string>) => {
    if (extracted.name) setName(extracted.name);
    if (extracted.hospitalName) setHospitalName(extracted.hospitalName);
    if (extracted.timeSlot) setTimeSlot(extracted.timeSlot as MedicineTimeSlot);
    if (extracted.scheduledTime) setScheduledTime(extracted.scheduledTime);
    if (extracted.precautions) setPrecautions(extracted.precautions);
    if (extracted.pills) setPills(extracted.pills);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    addMedicine({
      name,
      hospitalName: hospitalName || '처방 병원',
      timeSlot,
      scheduledTime,
      isTaken: false,
      pills: pills ? pills.split(',').map((p) => p.trim()) : ['처방 알약 1포'],
      precautions: precautions || '식사 후 복용',
      imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&q=80',
      registeredBy: role,
    });
    onSuccess();
  };

  return (
    <div className="p-5 space-y-5 animate-fade-in">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h2 className="text-lg font-black text-slate-800">새로운 약 등록</h2>
        <div className="w-6" />
      </div>

      {/* 입력 방식 탭 (사진 OCR vs 직접 입력) */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl">
        <button
          type="button"
          onClick={() => setInputMode('OCR')}
          className={`py-2.5 text-xs font-black rounded-xl flex items-center justify-center gap-1.5 transition ${
            inputMode === 'OCR'
              ? 'bg-white text-orange-600 shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Camera className="w-4 h-4" />
          <span>약봉투 사진 촬영 (OCR)</span>
        </button>

        <button
          type="button"
          onClick={() => setInputMode('MANUAL')}
          className={`py-2.5 text-xs font-black rounded-xl flex items-center justify-center gap-1.5 transition ${
            inputMode === 'MANUAL'
              ? 'bg-white text-orange-600 shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Edit3 className="w-4 h-4" />
          <span>직접 입력하기</span>
        </button>
      </div>

      {/* OCR 모드일 때 스캐너 노출 */}
      {inputMode === 'OCR' && (
        <OcrScanner type="MEDICINE" onScanComplete={handleOcrResult} />
      )}

      {/* 등록 입력/수정 폼 */}
      <form onSubmit={handleSave} className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-xs font-bold text-slate-700">
          <Pill className="w-4 h-4 text-orange-500" />
          <span>약 세부 정보 확인 및 저장</span>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">약 이름</label>
          <input
            type="text"
            placeholder="예: 혈압약 & 위장약"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">복약 시간대</label>
            <select
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value as MedicineTimeSlot)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:border-orange-500 focus:outline-none"
            >
              <option value="MORNING">아침</option>
              <option value="LUNCH">점심</option>
              <option value="DINNER">저녁</option>
              <option value="BEDTIME">취침전</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">알람 시각</label>
            <input
              type="time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">처방 병원 / 약국</label>
          <input
            type="text"
            placeholder="예: 서울아산병원"
            value={hospitalName}
            onChange={(e) => setHospitalName(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">복용 주의사항</label>
          <input
            type="text"
            placeholder="예: 식후 30분, 따뜻한 물과 함께"
            value={precautions}
            onChange={(e) => setPrecautions(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">알약 모양 설명 (선택)</label>
          <input
            type="text"
            placeholder="예: 노란 알약 1정, 흰색 타원형 1정"
            value={pills}
            onChange={(e) => setPills(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-orange-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-2xl shadow transition active:scale-95 flex items-center justify-center gap-1.5 mt-4"
        >
          <Check className="w-4 h-4" />
          <span>약 복용 일정 저장하기</span>
        </button>
      </form>
    </div>
  );
};

import React, { useState } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { MedicineTimeSlot } from '../../types';
import { Camera, Check, X, Sparkles, Loader2 } from 'lucide-react';

interface MedicineRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MedicineRegisterModal: React.FC<MedicineRegisterModalProps> = ({ isOpen, onClose }) => {
  const { addMedicine } = useDajeongStore();

  const [isScanning, setIsScanning] = useState(false);
  const [hasScanned, setHasScanned] = useState(false);

  // 폼 상태
  const [name, setName] = useState('위장약 & 영양제');
  const [hospitalName, setHospitalName] = useState('다정가정의학과의원');
  const [timeSlot, setTimeSlot] = useState<MedicineTimeSlot>('MORNING');
  const [scheduledTime, setScheduledTime] = useState('09:00');
  const [precautions, setPrecautions] = useState('식후 30분 복용');
  const [pills, setPills] = useState('흰색 타원형 1정, 주황색 캡슐 1정');

  if (!isOpen) return null;

  // 약봉투 촬영 및 OCR 모의 스캔 시뮬레이션 (3초)
  const handleSimulateScan = () => {
    setIsScanning(true);
    setTimeout(() => {
      setIsScanning(false);
      setHasScanned(true);
      setName('당뇨 및 혈액순환 개선제');
      setHospitalName('연세다정내과');
      setTimeSlot('DINNER');
      setScheduledTime('19:00');
      setPrecautions('저녁 식사 직후 충분한 물과 함께 복용');
      setPills('분홍색 원형정 1정, 황색 장방형정 1정');
    }, 2000);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    addMedicine({
      name,
      hospitalName,
      timeSlot,
      scheduledTime,
      isTaken: false,
      pills: pills.split(',').map((p) => p.trim()),
      precautions,
      imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&q=80',
      registeredBy: 'SENIOR',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] overflow-hidden shadow-2xl p-6 max-h-[90vh] overflow-y-auto no-scrollbar">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-orange-100 text-orange-600 rounded-xl">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-800">약봉투 사진 찍어 등록</h3>
              <p className="text-xs text-slate-500">글자를 자동으로 읽어 등록해 드려요</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 촬영 및 OCR 버튼 */}
        <div className="mb-5">
          <button
            type="button"
            onClick={handleSimulateScan}
            disabled={isScanning}
            className="w-full py-4 px-4 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-95 text-white font-black text-sm rounded-2xl shadow-md flex items-center justify-center gap-2 transition"
          >
            {isScanning ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>약봉투 글자를 읽는 중입니다...</span>
              </>
            ) : (
              <>
                <Camera className="w-5 h-5" />
                <span>{hasScanned ? '다시 촬영하기' : '약봉투 또는 처방전 촬영 (스캔)'}</span>
              </>
            )}
          </button>

          {hasScanned && (
            <p className="text-center text-xs text-emerald-600 font-bold mt-2 flex items-center justify-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              약봉투 정보를 자동으로 찾아 채워 넣었어요!
            </p>
          )}
        </div>

        {/* 확인 및 직접 수정 폼 */}
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-black text-slate-700 mb-1">약 이름</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">복약 시간대</label>
              <select
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value as MedicineTimeSlot)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:border-orange-500 focus:outline-none"
              >
                <option value="MORNING">아침</option>
                <option value="LUNCH">점심</option>
                <option value="DINNER">저녁</option>
                <option value="BEDTIME">취침전</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">알람 시각</label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-700 mb-1">처방 병원</label>
            <input
              type="text"
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-black text-slate-700 mb-1">주의사항</label>
            <input
              type="text"
              value={precautions}
              onChange={(e) => setPrecautions(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-800 focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-black text-slate-700 mb-1">알약 생김새</label>
            <input
              type="text"
              value={pills}
              onChange={(e) => setPills(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 focus:border-orange-500 focus:outline-none"
              placeholder="예: 노란 알약 1정, 흰 알약 1정"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base rounded-2xl shadow-md transition active:scale-95 flex items-center justify-center gap-2 mt-4"
          >
            <Check className="w-5 h-5" />
            <span>약속 저장하기</span>
          </button>
        </form>
      </div>
    </div>
  );
};

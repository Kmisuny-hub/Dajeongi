import React, { useState } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { Calendar, Camera, Check, X, AlertTriangle, Sparkles, Loader2 } from 'lucide-react';

interface HospitalRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HospitalRegisterModal: React.FC<HospitalRegisterModalProps> = ({ isOpen, onClose }) => {
  const { addHospitalSchedule } = useDajeongStore();

  const [isScanning, setIsScanning] = useState(false);
  const [hasScanned, setHasScanned] = useState(false);

  // 폼 상태
  const [hospitalName, setHospitalName] = useState('가톨릭대학교 서울성모병원');
  const [department, setDepartment] = useState('정형외과');
  const [doctorName, setDoctorName] = useState('정민수 교수');
  const [date, setDate] = useState('2026-12-28');
  const [time, setTime] = useState('11:00');
  const [fastingRequired, setFastingRequired] = useState(false);
  const [fastingNote, setFastingNote] = useState('검사 전 8시간 금식 (물 포함 금지)');
  const [memo, setMemo] = useState('무릎 X-ray 촬영 후 진료실 대기');

  if (!isOpen) return null;

  // 진료 안내서 촬영 & OCR 스캔 시뮬레이션
  const handleSimulateScan = () => {
    setIsScanning(true);
    setTimeout(() => {
      setIsScanning(false);
      setHasScanned(true);
      setHospitalName('강남세브란스병원');
      setDepartment('내분비내과 (당뇨 정기 검진)');
      setDoctorName('최은영 교수');
      setDate('2026-12-20');
      setTime('09:30');
      setFastingRequired(true);
      setFastingNote('★필수★ 당일 공복 혈당 검사로 전날 밤 10시부터 물 포함 금식!');
      setMemo('본관 3층 채혈실 먼저 방문');
    }, 2000);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    // D-Day 계산
    const target = new Date(date);
    const now = new Date();
    const diffTime = target.getTime() - now.getTime();
    const dDay = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

    addHospitalSchedule({
      hospitalName,
      department,
      doctorName,
      date,
      time,
      dDay,
      fastingRequired,
      fastingNote: fastingRequired ? fastingNote : undefined,
      memo,
      registeredBy: 'SENIOR',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] overflow-hidden shadow-2xl p-6 max-h-[90vh] overflow-y-auto no-scrollbar">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-100 text-blue-600 rounded-xl">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-800">병원 방문 일정 등록</h3>
              <p className="text-xs text-slate-500">병원 안내문을 찍으면 자동으로 채워져요</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 촬영 스캔 버튼 */}
        <div className="mb-5">
          <button
            type="button"
            onClick={handleSimulateScan}
            disabled={isScanning}
            className="w-full py-4 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95 text-white font-black text-sm rounded-2xl shadow-md flex items-center justify-center gap-2 transition"
          >
            {isScanning ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>진료 안내문에서 일정을 읽어오는 중...</span>
              </>
            ) : (
              <>
                <Camera className="w-5 h-5" />
                <span>{hasScanned ? '다시 촬영하기' : '진료 안내문 사진 촬영 (스캔)'}</span>
              </>
            )}
          </button>

          {hasScanned && (
            <p className="text-center text-xs text-blue-600 font-bold mt-2 flex items-center justify-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              진료일과 금식 안내를 자동으로 찾았어요!
            </p>
          )}
        </div>

        {/* 입력 및 확인 폼 */}
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-black text-slate-700 mb-1">병원명</label>
            <input
              type="text"
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">진료과</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">담당 교수/원장</label>
              <input
                type="text"
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">예약 날짜</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">진료 시각</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* 금식 지침 설정 (중요 정책) */}
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl">
            <label className="flex items-center gap-2 cursor-pointer mb-2">
              <input
                type="checkbox"
                checked={fastingRequired}
                onChange={(e) => setFastingRequired(e.target.checked)}
                className="w-4 h-4 text-rose-600 rounded focus:ring-rose-500"
              />
              <span className="text-xs font-black text-rose-800 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                채혈/내시경 등 사전 금식이 필요한가요?
              </span>
            </label>

            {fastingRequired && (
              <input
                type="text"
                value={fastingNote}
                onChange={(e) => setFastingNote(e.target.value)}
                placeholder="예: 전날 밤 10시부터 물 포함 금식"
                className="w-full px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-bold text-rose-900 bg-white focus:outline-none"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-black text-slate-700 mb-1">메모 (준비물 등)</label>
            <input
              type="text"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-base rounded-2xl shadow-md transition active:scale-95 flex items-center justify-center gap-2 mt-4"
          >
            <Check className="w-5 h-5" />
            <span>병원 일정 저장하기</span>
          </button>
        </form>
      </div>
    </div>
  );
};

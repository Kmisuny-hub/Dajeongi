import React, { useState } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { OcrScanner } from './OcrScanner';
import { VoiceInputStt } from './VoiceInputStt';
import { ArrowLeft, Check, Camera, Mic, Edit3, Calendar, AlertTriangle } from 'lucide-react';

interface HospitalRegisterProps {
  onBack: () => void;
  onSuccess: () => void;
}

export const HospitalRegister: React.FC<HospitalRegisterProps> = ({ onBack, onSuccess }) => {
  const { addHospitalSchedule, role } = useDajeongStore();

  const [inputMode, setInputMode] = useState<'OCR' | 'VOICE' | 'MANUAL'>('OCR');

  // 폼 상태
  const [hospitalName, setHospitalName] = useState('');
  const [department, setDepartment] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00');
  const [fastingRequired, setFastingRequired] = useState(false);
  const [fastingNote, setFastingNote] = useState('검사 전 8시간 동안 물 포함 절대 금식');
  const [memo, setMemo] = useState('');
  const [location, setLocation] = useState('');

  const handleOcrResult = (extracted: Record<string, string>) => {
    if (extracted.hospitalName) setHospitalName(extracted.hospitalName);
    if (extracted.department) setDepartment(extracted.department);
    if (extracted.doctorName) setDoctorName(extracted.doctorName);
    if (extracted.date) setDate(extracted.date);
    if (extracted.time) setTime(extracted.time);
    if (extracted.fastingRequired === 'true') {
      setFastingRequired(true);
      if (extracted.fastingNote) setFastingNote(extracted.fastingNote);
    }
    if (extracted.memo) setMemo(extracted.memo);
  };

  const handleVoiceResult = (parsed: {
    hospitalName: string;
    department: string;
    date: string;
    time: string;
    fastingRequired: boolean;
    memo: string;
  }) => {
    setHospitalName(parsed.hospitalName);
    setDepartment(parsed.department);
    setDate(parsed.date);
    setTime(parsed.time);
    setFastingRequired(parsed.fastingRequired);
    setMemo(parsed.memo);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hospitalName.trim() || !date) return;

    const target = new Date(date);
    const now = new Date();
    const diffTime = target.getTime() - now.getTime();
    const dDay = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

    addHospitalSchedule({
      hospitalName,
      department: department || '진료과',
      doctorName,
      date,
      time,
      dDay,
      fastingRequired,
      fastingNote: fastingRequired ? fastingNote : undefined,
      memo,
      location,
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
        <h2 className="text-lg font-black text-slate-800">병원 방문 일정 등록</h2>
        <div className="w-6" />
      </div>

      {/* 3가지 입력 방식 탭 (OCR vs 음성 STT vs 직접 입력) */}
      <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-2xl text-[11px] font-black">
        <button
          type="button"
          onClick={() => setInputMode('OCR')}
          className={`py-2 rounded-xl flex items-center justify-center gap-1 transition ${
            inputMode === 'OCR' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>안내문 사진</span>
        </button>

        <button
          type="button"
          onClick={() => setInputMode('VOICE')}
          className={`py-2 rounded-xl flex items-center justify-center gap-1 transition ${
            inputMode === 'VOICE' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          <span>말로 등록</span>
        </button>

        <button
          type="button"
          onClick={() => setInputMode('MANUAL')}
          className={`py-2 rounded-xl flex items-center justify-center gap-1 transition ${
            inputMode === 'MANUAL' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'
          }`}
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>직접 입력</span>
        </button>
      </div>

      {/* 모드별 입력 도구 */}
      {inputMode === 'OCR' && (
        <OcrScanner type="HOSPITAL" onScanComplete={handleOcrResult} />
      )}
      {inputMode === 'VOICE' && (
        <VoiceInputStt onParsedResult={handleVoiceResult} />
      )}

      {/* 최종 일정 확인 및 저장 폼 */}
      <form onSubmit={handleSave} className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-xs font-bold text-slate-700">
          <Calendar className="w-4 h-4 text-blue-600" />
          <span>진료 일정 정보 확인</span>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">병원명</label>
          <input
            type="text"
            placeholder="예: 서울대학교병원 본원"
            value={hospitalName}
            onChange={(e) => setHospitalName(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">진료과</label>
            <input
              type="text"
              placeholder="예: 순환기내과"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">담당 의사 (선택)</label>
            <input
              type="text"
              placeholder="예: 이진우 교수"
              value={doctorName}
              onChange={(e) => setDoctorName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">예약 날짜</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">진료 시각</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* 금식 지침 여부 체크박스 */}
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl">
          <label className="flex items-center gap-2 cursor-pointer mb-2">
            <input
              type="checkbox"
              checked={fastingRequired}
              onChange={(e) => setFastingRequired(e.target.checked)}
              className="w-4 h-4 text-rose-600 rounded"
            />
            <span className="text-xs font-black text-rose-800 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
              채혈 / 내시경 등 사전 금식 필요한 검사인가요?
            </span>
          </label>
          {fastingRequired && (
            <input
              type="text"
              value={fastingNote}
              onChange={(e) => setFastingNote(e.target.value)}
              placeholder="예: 전날 밤 10시부터 물 포함 절대 금식"
              className="w-full px-3 py-1.5 rounded-lg border border-rose-200 text-xs text-rose-900 bg-white font-bold"
            />
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">진료실 위치 (선택)</label>
          <input
            type="text"
            placeholder="예: 본관 2층 심혈관센터"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">동행 메모 & 준비물</label>
          <input
            type="text"
            placeholder="예: 진료 전 혈압 측정표 제출하기"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-sm rounded-2xl shadow transition active:scale-95 flex items-center justify-center gap-1.5 mt-4"
        >
          <Check className="w-4 h-4" />
          <span>병원 진료 일정 저장하기</span>
        </button>
      </form>
    </div>
  );
};

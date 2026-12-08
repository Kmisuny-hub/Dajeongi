import React, { useState } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { MedicineTimeSlot } from '../../types';
import { PlusCircle, Pill, Calendar, X, Check } from 'lucide-react';

interface GuardianScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GuardianScheduleModal: React.FC<GuardianScheduleModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { addMedicine, addHospitalSchedule, senior } = useDajeongStore();
  const [tab, setTab] = useState<'MEDICINE' | 'HOSPITAL'>('MEDICINE');

  // 약 폼
  const [medName, setMedName] = useState('');
  const [medHospital, setMedHospital] = useState('');
  const [timeSlot, setTimeSlot] = useState<MedicineTimeSlot>('MORNING');
  const [scheduledTime, setScheduledTime] = useState('08:30');
  const [precautions, setPrecautions] = useState('식후 30분 복용');
  const [pills, setPills] = useState('');

  // 병원 폼
  const [hospName, setHospName] = useState('');
  const [department, setDepartment] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [hospDate, setHospDate] = useState('');
  const [hospTime, setHospTime] = useState('10:00');
  const [fastingRequired, setFastingRequired] = useState(false);
  const [fastingNote, setFastingNote] = useState('검사 전 8시간 금식');
  const [memo, setMemo] = useState('');

  if (!isOpen) return null;

  const handleSaveMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName) return;

    addMedicine({
      name: medName,
      hospitalName: medHospital || '자녀 대리등록',
      timeSlot,
      scheduledTime,
      isTaken: false,
      pills: pills ? pills.split(',').map((p) => p.trim()) : ['처방약 1포'],
      precautions: precautions || '정해진 시간에 복용',
      imageUrl: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=300&q=80',
      registeredBy: 'GUARDIAN',
    });
    onClose();
  };

  const handleSaveHospital = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hospName || !hospDate) return;

    const target = new Date(hospDate);
    const now = new Date();
    const diffTime = target.getTime() - now.getTime();
    const dDay = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

    addHospitalSchedule({
      hospitalName: hospName,
      department: department || '진료과',
      doctorName,
      date: hospDate,
      time: hospTime,
      dDay,
      fastingRequired,
      fastingNote: fastingRequired ? fastingNote : undefined,
      memo,
      registeredBy: 'GUARDIAN',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] overflow-hidden shadow-2xl p-6 max-h-[90vh] overflow-y-auto no-scrollbar">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-orange-500" />
            <div>
              <h3 className="text-base font-black text-slate-800">
                {senior.name} 일정 대리 등록
              </h3>
              <p className="text-xs text-slate-400">등록 시 부모님 폰에 즉시 동기화됩니다</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 탭 전환 (약 등록 vs 병원 등록) */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl mb-5">
          <button
            type="button"
            onClick={() => setTab('MEDICINE')}
            className={`py-2 text-xs font-black rounded-xl flex items-center justify-center gap-1.5 transition ${
              tab === 'MEDICINE'
                ? 'bg-white text-orange-600 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Pill className="w-4 h-4" />
            <span>약 복용 등록</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('HOSPITAL')}
            className={`py-2 text-xs font-black rounded-xl flex items-center justify-center gap-1.5 transition ${
              tab === 'HOSPITAL'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>병원 진료 등록</span>
          </button>
        </div>

        {/* 약 등록 폼 */}
        {tab === 'MEDICINE' ? (
          <form onSubmit={handleSaveMedicine} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">약 명칭</label>
              <input
                type="text"
                placeholder="예: 혈압약 & 고지혈증약"
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">복약 시점</label>
                <select
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value as MedicineTimeSlot)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold focus:border-orange-500 focus:outline-none"
                >
                  <option value="MORNING">아침</option>
                  <option value="LUNCH">점심</option>
                  <option value="DINNER">저녁</option>
                  <option value="BEDTIME">취침전</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">복약 시간</label>
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">처방 병원</label>
              <input
                type="text"
                placeholder="예: 서울아산병원"
                value={medHospital}
                onChange={(e) => setMedHospital(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">주의사항</label>
              <input
                type="text"
                placeholder="예: 식후 30분 복용, 혈압약 건너뛰지 말 것"
                value={precautions}
                onChange={(e) => setPrecautions(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">알약 구성 (선택)</label>
              <input
                type="text"
                placeholder="예: 혈압약 1정, 위장약 1정"
                value={pills}
                onChange={(e) => setPills(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm rounded-xl shadow transition active:scale-95 flex items-center justify-center gap-1.5 mt-4"
            >
              <Check className="w-4 h-4" />
              <span>부모님 기기로 약 일정 등록</span>
            </button>
          </form>
        ) : (
          /* 병원 등록 폼 */
          <form onSubmit={handleSaveHospital} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">병원명</label>
              <input
                type="text"
                placeholder="예: 삼성서울병원"
                value={hospName}
                onChange={(e) => setHospName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">진료과</label>
                <input
                  type="text"
                  placeholder="예: 순환기내과"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">담당 의사</label>
                <input
                  type="text"
                  placeholder="예: 김다정 교수"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">방문 날짜</label>
                <input
                  type="date"
                  value={hospDate}
                  onChange={(e) => setHospDate(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">방문 시간</label>
                <input
                  type="time"
                  value={hospTime}
                  onChange={(e) => setHospTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl">
              <label className="flex items-center gap-2 cursor-pointer mb-1.5">
                <input
                  type="checkbox"
                  checked={fastingRequired}
                  onChange={(e) => setFastingRequired(e.target.checked)}
                  className="w-4 h-4 text-rose-600 rounded"
                />
                <span className="text-xs font-bold text-rose-800">
                  사전 금식 필요한 검사인가요?
                </span>
              </label>
              {fastingRequired && (
                <input
                  type="text"
                  value={fastingNote}
                  onChange={(e) => setFastingNote(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs text-rose-900 bg-white"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">자녀 동행 메모</label>
              <input
                type="text"
                placeholder="예: 당일 9시에 모시러 가기"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">알약 구성 (선택)</label>
              <input
                type="text"
                placeholder="예: 혈압약 1정, 위장약 1정"
                value={pills}
                onChange={(e) => setPills(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl shadow transition active:scale-95 flex items-center justify-center gap-1.5 mt-4"
            >
              <Check className="w-4 h-4" />
              <span>부모님 병원 일정 대리 등록</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

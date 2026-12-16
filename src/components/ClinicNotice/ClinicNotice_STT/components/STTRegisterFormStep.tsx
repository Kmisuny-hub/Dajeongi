import React, { useState } from 'react';
import {
  ClinicAppointment,
  ClinicNoticeExtractData,
  FutureScheduleItem,
} from '../types';
import { saveClinicAppointments } from '../services/storageService';
import { useDajeongStore } from '../../../../store/dajeongStore';

interface STTRegisterFormStepProps {
  initialData: ClinicNoticeExtractData;
  onSuccess: (savedAppointments: ClinicAppointment[]) => void;
  onRetake: () => void;
}

export const STTRegisterFormStep: React.FC<STTRegisterFormStepProps> = ({
  initialData,
  onSuccess,
  onRetake,
}) => {
  const { addHospitalSchedules } = useDajeongStore();
  const [hospitalName, setHospitalName] = useState(initialData.hospitalName || '');
  const [departmentName, setDepartmentName] = useState(initialData.departmentName || '일반진료');
  const [visitDate, setVisitDate] = useState(
    initialData.visitDate || new Date().toISOString().slice(0, 10)
  );
  const [schedules, setSchedules] = useState<FutureScheduleItem[]>(
    initialData.futureSchedules.length > 0
      ? initialData.futureSchedules
      : [
          {
            id: `sched_${Date.now()}_0`,
            date: initialData.visitDate || new Date().toISOString().slice(0, 10),
            time: '00:00',
            content: '외래 진료 및 검사',
          },
        ]
  );
  const [memos, setMemos] = useState<string[]>(
    initialData.departmentNotices.length > 0 ? initialData.departmentNotices : []
  );
  const [newMemoInput, setNewMemoInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // 일정 항목 추가
  const handleAddSchedule = () => {
    setSchedules((prev) => [
      ...prev,
      {
        id: `sched_${Date.now()}_${prev.length}`,
        date: visitDate,
        time: '00:00',
        content: '',
      },
    ]);
  };

  // 일정 항목 삭제
  const handleRemoveSchedule = (id: string) => {
    setSchedules((prev) => prev.filter((s) => s.id !== id));
  };

  // 일정 필드 변경
  const handleScheduleChange = (id: string, field: keyof FutureScheduleItem, value: string) => {
    setSchedules((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
  };

  // 주의사항 추가
  const handleAddMemo = () => {
    if (!newMemoInput.trim()) return;
    setMemos((prev) => [...prev, newMemoInput.trim()]);
    setNewMemoInput('');
  };

  // 주의사항 삭제
  const handleRemoveMemo = (index: number) => {
    setMemos((prev) => prev.filter((_, i) => i !== index));
  };

  // 폼 제출 및 저장
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanHospital = hospitalName.trim() || '병원 일정';
    const cleanDepartment = departmentName.trim() || '일반진료';
    const nowIso = new Date().toISOString();

    const validSchedules = schedules.filter((s) => s.date.trim());

    const newAppointments: ClinicAppointment[] = [];

    if (validSchedules.length > 0) {
      validSchedules.forEach((s, idx) => {
        const itemDate = s.date.trim() || visitDate.trim() || nowIso.slice(0, 10);
        const itemTime = s.time.trim() || '00:00';
        const itemMemos = [...memos];
        if (s.content.trim() && !itemMemos.includes(s.content.trim())) {
          itemMemos.unshift(s.content.trim());
        }

        const uuid =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `appt_${Date.now()}_${idx}`;

        newAppointments.push({
          id: uuid,
          hospitalName: cleanHospital,
          departmentName: cleanDepartment,
          date: itemDate,
          time: itemTime,
          memo: itemMemos,
          source: 'stt',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      });
    } else {
      const uuid =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `appt_${Date.now()}_0`;

      newAppointments.push({
        id: uuid,
        hospitalName: cleanHospital,
        departmentName: cleanDepartment,
        date: visitDate || nowIso.slice(0, 10),
        time: '00:00',
        memo: memos,
        source: 'stt',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    try {
      saveClinicAppointments(newAppointments);

      // dajeongStore의 hospitals 상태에도 즉시 일괄 동기화 등록
      const hospItemsToSave = newAppointments.map((appt) => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const target = new Date(appt.date);
        target.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        const memoStr = Array.isArray(appt.memo) ? appt.memo.join(', ') : (appt.memo || '');
        const isFasting = memoStr.includes('금식');

        return {
          hospitalName: appt.hospitalName,
          department: appt.departmentName || '일반진료',
          date: appt.date,
          time: appt.time || '10:00',
          dDay: isNaN(diffDays) ? 0 : diffDays,
          fastingRequired: Boolean(isFasting),
          fastingNote: isFasting ? '★주의★ 금식 지침이 있습니다' : undefined,
          memo: memoStr,
          registeredBy: 'SENIOR' as const,
        };
      });

      addHospitalSchedules(hospItemsToSave);

      onSuccess(newAppointments);
    } catch (err) {
      console.error('[STTRegisterFormStep] 일정 저장 실패:', err);
      setFormError('일정을 저장하는 중에 문제가 발생했습니다. 다시 시도해 주세요.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col w-full max-w-xl mx-auto p-4 space-y-6">
      {/* 상단 네비게이션 & 제목 */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onRetake}
          className="text-gray-600 hover:text-gray-900 text-lg font-medium px-2 py-1 rounded-lg"
        >
          ← 다시 말하기
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-center flex-1">
          음성 인식 내용 확인
        </h1>
        <div className="w-12" />
      </div>

      <p className="text-lg text-gray-600 text-center -mt-2">
        음성으로 찾은 내용이에요. 틀린 부분이 있다면 고쳐주세요.
      </p>

      {formError && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-red-700 text-base font-medium text-center">
          ⚠️ {formError}
        </div>
      )}

      {/* 1. 기본 병원 정보 카드 */}
      <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm space-y-4">
        <div className="flex items-center space-x-2 text-slate-800 font-bold text-xl">
          <span>🏥</span>
          <span>진료 병원 및 과</span>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-base font-semibold text-gray-700 mb-1">
              병원 이름
            </label>
            <input
              type="text"
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              placeholder="예: 계명대학교 동산병원, 서울대병원"
              className="w-full bg-gray-50 border border-gray-300 rounded-2xl px-4 py-3.5 text-lg font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-base font-semibold text-gray-700 mb-1">
                진료과
              </label>
              <input
                type="text"
                value={departmentName}
                onChange={(e) => setDepartmentName(e.target.value)}
                placeholder="예: 신장내과, 안과"
                className="w-full bg-gray-50 border border-gray-300 rounded-2xl px-4 py-3.5 text-lg font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label className="block text-base font-semibold text-gray-700 mb-1">
                기준일자
              </label>
              <input
                type="date"
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="w-full bg-gray-50 border border-gray-300 rounded-2xl px-4 py-3.5 text-lg font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. 예약 및 검사 일정 목록 */}
      <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-slate-800 font-bold text-xl">
            <span>🗓️</span>
            <span>병원 예약 일정 ({schedules.length}건)</span>
          </div>
          <button
            type="button"
            onClick={handleAddSchedule}
            className="text-orange-600 font-bold text-base px-3 py-1 bg-orange-50 rounded-xl hover:bg-orange-100"
          >
            + 일정 추가
          </button>
        </div>

        <div className="space-y-4">
          {schedules.map((item, idx) => (
            <div
              key={item.id}
              className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-3 relative"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-base text-gray-700">
                  일정 #{idx + 1}
                </span>
                {schedules.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSchedule(item.id)}
                    className="text-red-500 text-sm font-semibold hover:underline"
                  >
                    삭제
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">
                    예약 날짜
                  </label>
                  <input
                    type="date"
                    value={item.date}
                    onChange={(e) => handleScheduleChange(item.id, 'date', e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-base font-medium focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">
                    시간
                  </label>
                  <input
                    type="time"
                    value={item.time === '00:00' ? '' : item.time}
                    onChange={(e) => handleScheduleChange(item.id, 'time', e.target.value || '00:00')}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-base font-medium focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">
                  진료 및 검사 내용
                </label>
                <input
                  type="text"
                  value={item.content}
                  onChange={(e) => handleScheduleChange(item.id, 'content', e.target.value)}
                  placeholder="예: 외래 진료, 혈액 검사"
                  className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-base font-medium focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. 주의사항 및 안내사항 */}
      <div className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm space-y-4">
        <div className="flex items-center space-x-2 text-slate-800 font-bold text-xl">
          <span>⚠️</span>
          <span>주의사항 및 준비물</span>
        </div>

        <div className="flex space-x-2">
          <input
            type="text"
            value={newMemoInput}
            onChange={(e) => setNewMemoInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddMemo();
              }
            }}
            placeholder="예: 전날 밤 10시부터 금식"
            className="flex-1 bg-gray-50 border border-gray-300 rounded-2xl px-4 py-3 text-base focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <button
            type="button"
            onClick={handleAddMemo}
            className="bg-gray-800 text-white font-bold text-base px-5 py-3 rounded-2xl hover:bg-black transition-all"
          >
            추가
          </button>
        </div>

        {memos.length > 0 && (
          <ul className="space-y-2">
            {memos.map((memo, idx) => (
              <li
                key={idx}
                className="flex items-center justify-between bg-amber-50 border border-amber-200/80 rounded-xl px-4 py-2.5 text-base text-slate-800"
              >
                <span>• {memo}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveMemo(idx)}
                  className="text-gray-400 hover:text-red-500 text-sm font-bold ml-2"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 하단 저장 버튼 */}
      <button
        type="submit"
        className="w-full bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-2xl py-5 rounded-3xl shadow-lg shadow-orange-200 transition-all transform active:scale-98"
      >
        이대로 일정 저장하기 💾
      </button>
    </form>
  );
};

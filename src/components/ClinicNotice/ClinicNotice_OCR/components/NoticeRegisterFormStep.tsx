import React, { useState } from 'react';
import {
  ClinicAppointment,
  ClinicNoticeExtractData,
  DateGroupedSchedule,
  ScheduleTimeSlot,
} from '../../types';
import { saveClinicAppointments } from '../services/storageService';
import { useDajeongStore } from '../../../../store/dajeongStore';

interface NoticeRegisterFormStepProps {
  initialData: ClinicNoticeExtractData;
  onSuccess: (savedAppointments: ClinicAppointment[]) => void;
  onRetake: () => void;
}

/**
 * AI가 추출한 futureSchedules를 날짜(date) 기준으로 그룹화
 */
function groupSchedulesByDate(initialData: ClinicNoticeExtractData): DateGroupedSchedule[] {
  const items = initialData.futureSchedules || [];
  if (items.length === 0) {
    return [
      {
        id: `group_${Date.now()}_0`,
        date: '',
        slots: [{ id: `slot_${Date.now()}_0`, time: '', content: '' }],
      },
    ];
  }

  const map = new Map<string, ScheduleTimeSlot[]>();
  items.forEach((item, idx) => {
    const d = item.date ? item.date.trim() : '';
    if (!map.has(d)) {
      map.set(d, []);
    }
    map.get(d)!.push({
      id: item.id || `slot_${Date.now()}_${idx}`,
      time: item.time ? item.time.trim() : '',
      content: item.content ? item.content.trim() : '',
    });
  });

  const groups: DateGroupedSchedule[] = [];
  let gIdx = 0;
  map.forEach((slots, date) => {
    groups.push({
      id: `group_${Date.now()}_${gIdx++}`,
      date,
      slots: slots.length > 0 ? slots : [{ id: `slot_${Date.now()}_0`, time: '', content: '' }],
    });
  });

  return groups;
}

export const NoticeRegisterFormStep: React.FC<NoticeRegisterFormStepProps> = ({
  initialData,
  onSuccess,
  onRetake,
}) => {
  const { addHospitalSchedules } = useDajeongStore();
  const [hospitalName, setHospitalName] = useState(initialData.hospitalName || '');
  const [departmentName, setDepartmentName] = useState(initialData.departmentName || '');
  const [visitDate, setVisitDate] = useState(initialData.visitDate || '');

  // 날짜별로 그룹화된 향후 일정 상태
  const [dateGroups, setDateGroups] = useState<DateGroupedSchedule[]>(() =>
    groupSchedulesByDate(initialData)
  );

  // 진료과 주의사항 (줄바꿈 단위 텍스트로 편집)
  const [noticesText, setNoticesText] = useState(() => {
    if (initialData.departmentNotices && initialData.departmentNotices.length > 0) {
      return initialData.departmentNotices.join('\n');
    }
    return '';
  });

  const [formError, setFormError] = useState<string | null>(null);

  // 1. 날짜 카드 추가
  const handleAddDateGroup = () => {
    const newGroup: DateGroupedSchedule = {
      id: `group_${Date.now()}_${dateGroups.length}`,
      date: '',
      slots: [{ id: `slot_${Date.now()}_0`, time: '', content: '' }],
    };
    setDateGroups([...dateGroups, newGroup]);
  };

  // 2. 날짜 카드 삭제
  const handleRemoveDateGroup = (groupId: string) => {
    if (dateGroups.length === 1) {
      setDateGroups([
        {
          id: `group_${Date.now()}_0`,
          date: '',
          slots: [{ id: `slot_${Date.now()}_0`, time: '', content: '' }],
        },
      ]);
      return;
    }
    setDateGroups(dateGroups.filter((g) => g.id !== groupId));
  };

  // 3. 날짜 값 변경
  const handleUpdateGroupDate = (groupId: string, newDate: string) => {
    setDateGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, date: newDate } : g))
    );
  };

  // 4. 동일 날짜 카드 내 시간/내용 슬롯 추가
  const handleAddSlot = (groupId: string) => {
    setDateGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const newSlot: ScheduleTimeSlot = {
          id: `slot_${Date.now()}_${g.slots.length}`,
          time: '',
          content: '',
        };
        return { ...g, slots: [...g.slots, newSlot] };
      })
    );
  };

  // 5. 동일 날짜 카드 내 시간/내용 슬롯 삭제
  const handleRemoveSlot = (groupId: string, slotId: string) => {
    setDateGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        if (g.slots.length === 1) {
          return {
            ...g,
            slots: [{ id: `slot_${Date.now()}_0`, time: '', content: '' }],
          };
        }
        return {
          ...g,
          slots: g.slots.filter((s) => s.id !== slotId),
        };
      })
    );
  };

  // 6. 슬롯 값 변경 (시간 또는 내용)
  const handleUpdateSlot = (
    groupId: string,
    slotId: string,
    field: 'time' | 'content',
    val: string
  ) => {
    setDateGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        return {
          ...g,
          slots: g.slots.map((s) => (s.id === slotId ? { ...s, [field]: val } : s)),
        };
      })
    );
  };

  // 등록 제출 처리
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanHospital = hospitalName.trim();
    const cleanDepartment = departmentName.trim();

    if (!cleanHospital) {
      setFormError('병원 이름을 입력해 주세요.');
      return;
    }

    // 주의사항 배열 파싱
    const parsedMemos = noticesText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const newAppointments: ClinicAppointment[] = [];
    const nowIso = new Date().toISOString();

    dateGroups.forEach((group, gIdx) => {
      const gDate = group.date.trim() || visitDate.trim() || nowIso.slice(0, 10);
      const validSlots = group.slots.filter((s) => s.time.trim() || s.content.trim());

      if (validSlots.length > 0) {
        validSlots.forEach((slot, sIdx) => {
          const itemMemo = [...parsedMemos];
          if (slot.content.trim() && !itemMemo.includes(slot.content.trim())) {
            itemMemo.unshift(slot.content.trim());
          }

          newAppointments.push({
            id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `appt_${Date.now()}_${gIdx}_${sIdx}`,
            hospitalName: cleanHospital,
            departmentName: cleanDepartment || '일반진료',
            department: cleanDepartment || '일반진료',
            date: gDate,
            time: slot.time.trim() || '00:00',
            memo: itemMemo,
            preparation: itemMemo,
            source: 'ocr',
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        });
      } else if (group.date.trim()) {
        // 시간/내용 슬롯은 비었지만 날짜만 지정된 경우
        newAppointments.push({
          id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `appt_${Date.now()}_${gIdx}`,
          hospitalName: cleanHospital,
          departmentName: cleanDepartment || '일반진료',
          department: cleanDepartment || '일반진료',
          date: gDate,
          time: '00:00',
          memo: parsedMemos,
          preparation: parsedMemos,
          source: 'ocr',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    });

    if (newAppointments.length === 0) {
      // 입력된 날짜 일정이 하나도 없으면 진료일 기준 1건 생성
      const baseDate = visitDate.trim() || nowIso.slice(0, 10);
      newAppointments.push({
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `appt_${Date.now()}_0`,
        hospitalName: cleanHospital,
        departmentName: cleanDepartment || '일반진료',
        department: cleanDepartment || '일반진료',
        date: baseDate,
        time: '00:00',
        memo: parsedMemos,
        preparation: parsedMemos,
        source: 'ocr',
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
        const isFasting =
          memoStr.includes('금식') ||
          (appt.preparation && appt.preparation.some((p) => p.includes('금식')));

        return {
          hospitalName: appt.hospitalName,
          department: appt.departmentName || appt.department || '일반진료',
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
      console.error('[ClinicNotice] 일정 저장 실패:', err);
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
          ← 다시 찍기
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-center flex-1">
          진료 안내문 확인 및 등록
        </h1>
        <div className="w-12" />
      </div>

      <p className="text-lg text-gray-600 text-center -mt-2">
        적힌 내용이 맞는지 확인하시고, 빈칸이 있다면 채워주세요.
      </p>

      {/* 에러 메시지 알림 */}
      {formError && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl text-lg font-medium">
          ⚠️ {formError}
        </div>
      )}

      {/* 1. 기본 진료 정보 카드 */}
      <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-5">
        <div className="flex items-center space-x-2 border-b border-gray-100 pb-3">
          <span className="text-2xl">🏥</span>
          <h2 className="text-xl font-bold text-slate-900">다녀온 병원 정보</h2>
        </div>

        {/* 진료병원 */}
        <div className="space-y-2">
          <label className="block text-lg font-bold text-slate-900">
            병원 이름 <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={hospitalName}
            onChange={(e) => setHospitalName(e.target.value)}
            placeholder="예: 계명대학교 동산병원"
            className="w-full h-14 px-4 text-lg text-slate-900 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-green-600 focus:outline-none transition-all"
          />
        </div>

        {/* 진료과 */}
        <div className="space-y-2">
          <label className="block text-lg font-bold text-slate-900">진료과</label>
          <input
            type="text"
            value={departmentName}
            onChange={(e) => setDepartmentName(e.target.value)}
            placeholder="예: 신장내과, 순환기내과"
            className="w-full h-14 px-4 text-lg text-slate-900 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-green-600 focus:outline-none transition-all"
          />
        </div>

        {/* 진료일 */}
        <div className="space-y-2">
          <label className="block text-lg font-bold text-slate-900">
            진료받은 날짜 (안내문 받은 날)
          </label>
          <input
            type="date"
            value={visitDate}
            onChange={(e) => setVisitDate(e.target.value)}
            className="w-full h-14 px-4 text-lg text-slate-900 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-green-600 focus:outline-none transition-all"
          />
        </div>
      </div>

      {/* 2. 향후 진료 및 검사 예약 일정 (날짜별 그룹화 카드) */}
      <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div className="flex items-center space-x-2">
            <span className="text-2xl">🗓️</span>
            <div>
              <h2 className="text-xl font-bold text-slate-900">다음 진료 및 검사 예약</h2>
              <p className="text-sm text-gray-500">진료일 이후의 모든 일정이 날짜별로 정리됩니다.</p>
            </div>
          </div>
          <span className="text-sm font-semibold text-[#137333] bg-green-50 px-2.5 py-1 rounded-full shrink-0">
            중요
          </span>
        </div>

        {/* 날짜별 카드 반복 출력 */}
        {dateGroups.map((group, gIdx) => (
          <div
            key={group.id}
            className="bg-gray-50 border border-gray-200 rounded-2xl p-5 space-y-4 relative"
          >
            {/* 날짜 카드 헤더 */}
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div className="flex items-center space-x-2 flex-1 mr-2">
                <span className="text-lg font-bold text-slate-800">
                  📅 예약 날짜 {gIdx + 1}
                </span>
                <input
                  type="date"
                  value={group.date}
                  onChange={(e) => handleUpdateGroupDate(group.id, e.target.value)}
                  className="h-12 px-3 text-lg font-bold text-slate-900 bg-white border border-gray-300 rounded-xl focus:border-green-600 focus:outline-none"
                />
              </div>

              {dateGroups.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveDateGroup(group.id)}
                  className="text-red-600 hover:text-red-800 text-sm font-bold px-2 py-1 rounded bg-red-50 hover:bg-red-100 transition"
                >
                  날짜 삭제
                </button>
              )}
            </div>

            {/* 해당 날짜 안의 시간별 세부 일정 목록 (1. [시간] [내용], 2. [시간] [내용]) */}
            <div className="space-y-3">
              <div className="text-sm font-semibold text-gray-600">
                해당 날짜의 시간대별 세부 일정 ({group.slots.length}건)
              </div>

              {group.slots.map((slot, sIdx) => (
                <div
                  key={slot.id}
                  className="bg-white border border-gray-200 rounded-xl p-3.5 space-y-2.5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-100 text-[#137333] text-sm font-bold">
                      {sIdx + 1}
                    </span>
                    {group.slots.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(group.id, slot.id)}
                        className="text-red-500 hover:text-red-700 text-xs font-semibold px-1.5 py-0.5"
                      >
                        항목 삭제
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {/* 시간 입력 */}
                    <div className="sm:col-span-1 space-y-1">
                      <label className="block text-xs font-semibold text-gray-500">시간</label>
                      <input
                        type="time"
                        value={slot.time}
                        onChange={(e) =>
                          handleUpdateSlot(group.id, slot.id, 'time', e.target.value)
                        }
                        className="w-full h-11 px-3 text-base text-slate-900 bg-gray-50 border border-gray-300 rounded-lg focus:bg-white focus:border-green-600 focus:outline-none"
                      />
                    </div>

                    {/* 내용 입력 */}
                    <div className="sm:col-span-2 space-y-1">
                      <label className="block text-xs font-semibold text-gray-500">
                        진료/검사 내용
                      </label>
                      <input
                        type="text"
                        value={slot.content}
                        placeholder="예: 소변검사, 외래진료, 피검사"
                        onChange={(e) =>
                          handleUpdateSlot(group.id, slot.id, 'content', e.target.value)
                        }
                        className="w-full h-11 px-3 text-base text-slate-900 bg-gray-50 border border-gray-300 rounded-lg focus:bg-white focus:border-green-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {/* 같은 날짜 내 시간/내용 추가 버튼 */}
              <button
                type="button"
                onClick={() => handleAddSlot(group.id)}
                className="w-full h-11 bg-white hover:bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg border border-gray-300 transition flex items-center justify-center space-x-1"
              >
                <span>＋ 같은 날짜에 시간/일정 추가</span>
              </button>
            </div>
          </div>
        ))}

        {/* 다른 날짜 카드 추가 버튼 */}
        <button
          type="button"
          onClick={handleAddDateGroup}
          className="w-full h-14 bg-white hover:bg-green-50 text-[#137333] font-bold text-lg rounded-xl border border-dashed border-[#137333] transition-all flex items-center justify-center space-x-1"
        >
          <span>＋ 다른 날짜 일정 추가하기</span>
        </button>
      </div>

      {/* 3. 진료과 주의사항 및 메모 카드 */}
      <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex items-center space-x-2 border-b border-gray-100 pb-3">
          <span className="text-2xl">📝</span>
          <h2 className="text-xl font-bold text-slate-900">진료과 주의사항 및 메모</h2>
        </div>

        <p className="text-base text-gray-600">
          금식, 채혈 시간 등 안내받으신 중요 사항들을 줄바꿈으로 적어두세요.
        </p>

        <textarea
          rows={4}
          value={noticesText}
          onChange={(e) => setNoticesText(e.target.value)}
          placeholder="예:&#13;&#10;• 진료 2시간 전 소변 검사&#13;&#10;• 검사 당일 아침은 금식"
          className="w-full p-4 text-lg text-slate-900 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-green-600 focus:outline-none transition-all leading-relaxed"
        />
      </div>

      {/* 4. 하단 등록하기 버튼 */}
      <div className="pt-2">
        <button
          type="submit"
          className="w-full h-16 bg-[#e6f4ea] hover:bg-green-100 active:bg-green-200 text-[#137333] font-bold text-xl rounded-xl transition-all flex items-center justify-center space-x-2 shadow-sm"
        >
          <span>＋ 병원 일정 등록하기</span>
        </button>
      </div>
    </form>
  );
};

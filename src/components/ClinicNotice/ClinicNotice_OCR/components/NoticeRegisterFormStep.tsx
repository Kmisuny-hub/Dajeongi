/**
 * =================================================================
 * [ClinicNotice_OCR] NoticeRegisterFormStep.tsx
 * 4. 병원 일정 상세 검토 및 등록 (시니어 맞춤 UI / UX)
 * =================================================================
 */

import React, { useState } from 'react';
import {
  ClinicAppointment,
  NoticeViewData,
  RawCaution,
  ViewAppointmentItem,
  ViewDay,
} from '../types';
import { saveClinicAppointments } from '../services/storageService';
import { formatDateLabels } from '../validationUtils';
import { SeniorTimePickerModal } from './SeniorTimePickerModal';

interface NoticeRegisterFormStepProps {
  initialData: NoticeViewData | any;
  onSuccess: (savedAppointments: any) => void;
  onRetake?: () => void;
  onBack?: () => void;
}

/**
 * 전달된 데이터가 구버전 ClinicNoticeExtractData인 경우 NoticeViewData로 변환
 */
function normalizeInputData(data: any): NoticeViewData {
  if (data && data.hospital_name && Array.isArray(data.days)) {
    return data as NoticeViewData;
  }

  // 레거시 형태 (hospitalName, futureSchedules 등) 또는 직접 선택 형태
  const legacy = data || {};
  const isManual = Boolean(legacy.isManual || legacy.source === 'direct');
  const hospitalName = legacy.hospitalName || legacy.hospital_name?.value || '';
  const departmentName = legacy.departmentName || legacy.department?.value || '';
  const visitDate = legacy.visitDate || legacy.visit_date?.value || '';
  const schedules = legacy.futureSchedules || [];
  const cautionsList = legacy.departmentNotices || [];

  const dayMap = new Map<string, ViewAppointmentItem[]>();

  schedules.forEach((s: any, idx: number) => {
    const d = s.date || visitDate || new Date().toISOString().slice(0, 10);
    if (!dayMap.has(d)) {
      dayMap.set(d, []);
    }
    dayMap.get(d)!.push({
      id: s.id || `appt_${Date.now()}_${idx}`,
      time: s.time || null,
      title: s.content || (isManual ? null : '진료/검사'),
      memo: s.memo || null,
      check: { time: false, title: false },
      cautions: [],
      isManual: isManual || Boolean(s.isManual),
    });
  });

  const days: ViewDay[] = Array.from(dayMap.entries()).map(([dateStr, items]) => {
    const labels = formatDateLabels(dateStr);
    return {
      id: `day_${dateStr}`,
      date: dateStr,
      label: labels.label,
      full: labels.full,
      short: labels.short,
      date_estimated: false,
      appointments: items,
    };
  });

  const commonCautions: RawCaution[] = cautionsList.map((txt: string) => ({
    text: txt,
    kinds: ['marked'],
    source_text: txt,
  }));

  return {
    is_hospital_notice: !isManual,
    hospital_name: { value: hospitalName, check: !isManual && !hospitalName },
    department: { value: departmentName, check: !isManual && !departmentName },
    visit_date: { value: visitDate, check: !isManual && !visitDate },
    days,
    common_cautions: commonCautions,
    no_appointments: days.length === 0,
  };
}

export const NoticeRegisterFormStep: React.FC<NoticeRegisterFormStepProps> = ({
  initialData,
  onSuccess,
  onBack,
}) => {
  const normalizedData = React.useMemo(() => normalizeInputData(initialData), [initialData]);

  // AI 추출 여부 판단 (직접 입력 모드인 경우 AI 배너 및 파란/빨간 활성화 테두리 제거)
  const isDirectInput =
    !normalizedData.is_hospital_notice ||
    initialData?.isManual === true ||
    initialData?.source === 'direct';

  // 상단 병원 기본 정보
  const [hospitalName, setHospitalName] = useState(normalizedData.hospital_name.value);
  const [department, setDepartment] = useState(normalizedData.department.value);
  const [visitDate, setVisitDate] = useState(normalizedData.visit_date.value);

  // 날짜별 일정 목록
  const [days, setDays] = useState<ViewDay[]>(normalizedData.days);

  // 현재 활성 탭 (날짜 id)
  const [activeTab, setActiveTab] = useState<string>(
    normalizedData.days[0]?.id || ''
  );

  // 일정별 확인 완료 상태 Map (key: appt.id, value: boolean)
  const [confirmedMap, setConfirmedMap] = useState<Record<string, boolean>>({});

  // 시간 선택 모달 타겟 상태
  const [timePickerTarget, setTimePickerTarget] = useState<{
    dayId: string;
    apptId: string;
    currentTime: string | null;
  } | null>(null);

  // 모든 일정 아이템 플랫 목록
  const allAppointments = days.flatMap((d) => d.appointments);
  const totalCount = allAppointments.length;
  const confirmedCount = allAppointments.filter((a) => confirmedMap[a.id]).length;
  const leftCount = totalCount - confirmedCount;

  // 1. 일정 확인 토글 핸들러 (확인 시 자동으로 다음 날짜로 이동)
  const handleToggleConfirm = (dayId: string, apptId: string) => {
    const isCurrentlyConfirmed = !!confirmedMap[apptId];
    const nextConfirmedState = !isCurrentlyConfirmed;

    const newConfirmedMap = {
      ...confirmedMap,
      [apptId]: nextConfirmedState,
    };
    setConfirmedMap(newConfirmedMap);

    // "네, 맞아요! 확인했어요"를 눌렀을 때 (확인 상태로 전환) 다음 미확인 날짜로 자동 전환
    if (nextConfirmedState) {
      const currentDayIdx = days.findIndex((d) => d.id === dayId);
      
      // 현재 날짜 이후의 날짜 중 아직 확인 안 된 일정이 있는 날짜 검색
      let nextUnconfirmedDay = days.slice(currentDayIdx + 1).find((d) =>
        d.appointments.some((a) => !newConfirmedMap[a.id])
      );

      // 없으면 처음부터 현재 날짜 이전까지 검색
      if (!nextUnconfirmedDay) {
        nextUnconfirmedDay = days.slice(0, currentDayIdx).find((d) =>
          d.appointments.some((a) => !newConfirmedMap[a.id])
        );
      }

      // 다음 미확인 날짜가 있으면 탭 이동
      if (nextUnconfirmedDay) {
        setActiveTab(nextUnconfirmedDay.id);
      }
    }
  };

  // 2. 일정 삭제 핸들러
  const handleDeleteAppointment = (dayId: string, apptId: string) => {
    if (!window.confirm('이 일정을 삭제하시겠습니까?')) return;

    setDays((prevDays) =>
      prevDays
        .map((d) => {
          if (d.id !== dayId) return d;
          return {
            ...d,
            appointments: d.appointments.filter((a) => a.id !== apptId),
          };
        })
        .filter((d) => d.appointments.length > 0) // 일정이 하나도 없으면 날짜 탭도 제거
    );
  };

  // 3. 날짜 전체 삭제 핸들러
  const handleDeleteDay = (dayId: string) => {
    if (!window.confirm('이 날짜의 모든 일정을 삭제하시겠습니까?')) return;

    const remainingDays = days.filter((d) => d.id !== dayId);
    setDays(remainingDays);
    if (activeTab === dayId) {
      setActiveTab(remainingDays[0]?.id || '');
    }
  };

  // 4. 특정 날짜에 새 일정 추가 (완전 빈칸 상태 및 수동 추가 플래그 적용)
  const handleAddAppointment = (dayId: string) => {
    const targetDay = days.find((d) => d.id === dayId);
    if (!targetDay) return;

    const newAppt: ViewAppointmentItem = {
      id: `appt_new_${Date.now()}`,
      time: null,
      title: null,
      memo: null,
      check: { time: false, title: false },
      cautions: [],
      isManual: true, // 사용자가 직접 추가한 일정 (파란글씨 스타일 적용 안 함)
    };

    setDays((prevDays) =>
      prevDays.map((d) => {
        if (d.id !== dayId) return d;
        return {
          ...d,
          appointments: [...d.appointments, newAppt],
        };
      })
    );
  };

  // 5. 시간 선택 모달 확인 처리
  const handleTimePickerConfirm = (time24: string) => {
    if (!timePickerTarget) return;
    const { dayId, apptId } = timePickerTarget;

    setDays((prevDays) =>
      prevDays.map((d) => {
        if (d.id !== dayId) return d;
        return {
          ...d,
          appointments: d.appointments.map((a) => {
            if (a.id !== apptId) return a;
            return {
              ...a,
              time: time24,
              isManual: true, // 사용자가 직접 설정한 시간이므로 일반 텍스트 스타일 적용
            };
          }),
        };
      })
    );
    setTimePickerTarget(null);
  };

  // 6. 특정 일정 필드 수정 (진료/검사 내용, 메모)
  const handleEditAppointmentField = (
    dayId: string,
    apptId: string,
    field: 'title' | 'memo',
    currentVal: string | null
  ) => {
    const label = field === 'title' ? '진료/검사 내용' : '메모';
    const newVal = prompt(`${label}을(를) 입력해 주세요:`, currentVal || '');
    if (newVal === null) return; // 취소

    setDays((prevDays) =>
      prevDays.map((d) => {
        if (d.id !== dayId) return d;
        return {
          ...d,
          appointments: d.appointments.map((a) => {
            if (a.id !== apptId) return a;
            return {
              ...a,
              [field]: newVal.trim() || null,
              isManual: true, // 사용자가 직접 수정
            };
          }),
        };
      })
    );
  };

  // 7. 최종 병원 일정 등록 완료
  const handleFinalSubmit = () => {
    if (leftCount > 0) {
      alert(`확인하지 않은 일정이 ${leftCount}개 남아있습니다.\n모든 일정의 확인 버튼을 눌러주세요.`);
      return;
    }

    const appointmentsToSave: ClinicAppointment[] = [];
    const nowIso = new Date().toISOString();

    days.forEach((day) => {
      day.appointments.forEach((appt) => {
        appointmentsToSave.push({
          id: appt.id || `clinic_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          hospital_name: hospitalName || '병원',
          hospitalName: hospitalName || '병원',
          department: department || '진료과',
          departmentName: department || '진료과',
          date: day.date,
          time: appt.time,
          title: appt.title || '진료/검사',
          memo: appt.memo,
          is_estimated: day.date_estimated,
          check_status: {
            time: appt.check.time,
            title: appt.check.title,
          },
          cautions: [],
          preparation: [],
          source: 'ocr',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      });
    });

    // LocalStorage 누적 저장
    saveClinicAppointments(appointmentsToSave);
    onSuccess(appointmentsToSave);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F5F7FA] text-[#1F2638] font-sans pb-4">
      {/* 상단 네비게이션 (완벽한 중앙 정렬) */}
      <div className="relative h-16 border-b border-[#E3E8EF] bg-white flex items-center justify-center px-4 sticky top-0 z-20">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="absolute left-4 flex items-center gap-1.5 min-h-[44px] text-[18px] font-bold text-[#475569] active:opacity-70"
          >
            ← 뒤로
          </button>
        )}
        <div className="text-[20px] font-extrabold text-[#1F2638] text-center">
          병원 일정 등록
        </div>
      </div>

      <div className="p-4 flex flex-col gap-4 flex-1 max-w-[480px] mx-auto w-full">
        {/* 상단 병원 기본 정보 카드 */}
        <div className="bg-white border-[1.5px] border-[#E3E8EF] rounded-[24px] p-5 flex flex-col gap-3.5 shadow-sm">
          {/* 안심 경고 배너 (AI 추출 시에만 노출, 직접 선택 시에는 미노출) */}
          {!isDirectInput && (
            <div className="bg-[#FDF1EA] border-[1.5px] border-[#F6CBB0] rounded-[16px] p-3.5 flex gap-3 text-[16px] font-bold text-[#B4410C] leading-snug">
              <span aria-hidden="true" className="text-xl">⚠️</span>
              <div>
                파란 글씨는 다정이가 적었어요.<br />
                받으신 종이와 같은지 보고,<br />
                일정마다 확인을 눌러주세요.
              </div>
            </div>
          )}

          {/* 다녀온 병원 */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[17px] font-extrabold">다녀온 병원</label>
            <button
              type="button"
              onClick={() => {
                const val = prompt('병원 이름을 입력해 주세요:', hospitalName);
                if (val !== null) setHospitalName(val.trim());
              }}
              className={`w-full text-left min-h-[58px] border-[2.5px] rounded-[16px] bg-white px-4 py-2 text-[20px] font-extrabold leading-tight ${
                isDirectInput
                  ? !hospitalName
                    ? 'border-[#CBD5E1] text-[#64748B] font-medium'
                    : 'border-[#CBD5E1] text-[#1F2638]'
                  : !hospitalName
                  ? 'border-[#E5484D] text-[#64748B] font-medium'
                  : 'border-[#5AAEF5] text-[#2F6FD6]'
              }`}
            >
              {hospitalName || '비어 있어요 (클릭하여 입력)'}
            </button>
          </div>

          {/* 진료과 & 진료 받은 날 2열 그리드 */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1.5">
              <label className="text-[17px] font-extrabold">진료과</label>
              <button
                type="button"
                onClick={() => {
                  const val = prompt('진료과를 입력해 주세요:', department);
                  if (val !== null) setDepartment(val.trim());
                }}
                className={`w-full text-left min-h-[58px] border-[2.5px] rounded-[16px] bg-white px-3.5 py-2 text-[19px] font-extrabold leading-tight ${
                  isDirectInput
                    ? !department
                      ? 'border-[#CBD5E1] text-[#64748B] font-medium'
                      : 'border-[#CBD5E1] text-[#1F2638]'
                    : !department
                    ? 'border-[#E5484D] text-[#64748B] font-medium'
                    : 'border-[#5AAEF5] text-[#2F6FD6]'
                }`}
              >
                {department || '비어 있어요'}
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[17px] font-extrabold">진료 받은 날</label>
              <button
                type="button"
                onClick={() => {
                  const val = prompt('진료 받은 날짜(YYYY-MM-DD)를 입력해 주세요:', visitDate);
                  if (val !== null) setVisitDate(val.trim());
                }}
                className={`w-full text-left min-h-[58px] border-[2.5px] rounded-[16px] bg-white px-3.5 py-2 text-[19px] font-extrabold leading-tight ${
                  isDirectInput
                    ? !visitDate
                      ? 'border-[#CBD5E1] text-[#64748B] font-medium'
                      : 'border-[#CBD5E1] text-[#1F2638]'
                    : normalizedData.visit_date.check || !visitDate
                    ? 'border-[#E5484D] text-[#2F6FD6]'
                    : 'border-[#5AAEF5] text-[#2F6FD6]'
                }`}
              >
                {visitDate || '비어 있어요'}
              </button>
              {!isDirectInput && normalizedData.visit_date.check && (
                <span className="text-[13px] font-bold text-[#E5484D]">
                  꼭 확인해 주세요 · 안내문에 진료일이 없어서 오늘 날짜로 넣었어요.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 예약 일정 헤더 및 확인 카운트 */}
        <div className="flex justify-between items-center px-1 pt-1">
          <div className="text-[20px] font-extrabold">다음 예약 일정</div>
          <div className="text-[16px] font-bold text-[#475569]">
            확인 {confirmedCount} / {totalCount}
          </div>
        </div>

        {/* 날짜 탭 바 (주의사항 탭 제거) */}
        <div className={`grid gap-2 ${days.length === 1 ? 'grid-cols-1' : days.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
          {days.map((d) => {
            const isDayAllDone = d.appointments.every((a) => confirmedMap[a.id]);
            const isSelected = activeTab === d.id;

            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveTab(d.id)}
                className={`min-h-[64px] rounded-[18px] p-2 flex flex-col items-center justify-center gap-0.5 font-sans transition-all ${
                  isSelected
                    ? 'bg-[#FBF3B4] border-[2.5px] border-[#1F2638] text-[#1F2638] shadow-sm font-extrabold'
                    : 'bg-white border-2 border-[#CBD5E1] text-[#475569]'
                }`}
              >
                <b className="text-[17px] leading-tight">{d.label}</b>
                <span
                  className={`text-[13px] font-extrabold ${
                    isDayAllDone ? 'text-[#1F7A45]' : 'text-[#B4410C]'
                  }`}
                >
                  {isDayAllDone ? '확인 완료' : '확인 전'}
                </span>
              </button>
            );
          })}
        </div>

        {/* 날짜별 일정 탭 콘텐츠 */}
        {(() => {
          const currentDay = days.find((d) => d.id === activeTab) || days[0];
          if (!currentDay) {
            return (
              <div className="bg-white p-6 rounded-[24px] text-center font-bold text-[#64748B]">
                선택된 날짜 일정이 없습니다.
              </div>
            );
          }

          return (
            <div className="flex flex-col gap-3">
              <div className="bg-white border-[1.5px] border-[#E3E8EF] rounded-[24px] p-5 flex flex-col gap-3.5 shadow-sm">
              <div className="text-[18px] font-extrabold text-[#1F2638]">예약 날짜</div>

              {/* 날짜 표시 필드 & 삭제 버튼 */}
              <div className="flex gap-2">
                <div
                  className={`flex-1 text-left min-h-[58px] border-[2.5px] rounded-[16px] bg-white px-4 py-3 text-[19px] font-extrabold leading-tight ${
                    isDirectInput || currentDay.appointments[0]?.isManual
                      ? 'border-[#CBD5E1] text-[#1F2638]'
                      : currentDay.date_estimated
                      ? 'border-[#E5484D] text-[#2F6FD6]'
                      : 'border-[#5AAEF5] text-[#2F6FD6]'
                  }`}
                >
                  {currentDay.full}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteDay(currentDay.id)}
                  className="whitespace-nowrap px-3 min-h-[58px] rounded-[14px] bg-[#FDECEC] text-[#C62828] text-[16px] font-extrabold active:bg-red-200"
                >
                  삭제하기
                </button>
              </div>

              {/* 개별 일정 목록 */}
              {currentDay.appointments.map((appt, idx) => {
                const isDone = confirmedMap[appt.id];
                const flags: string[] = [];

                if (currentDay.date_estimated) {
                  flags.push(
                    "꼭 확인해 주세요 · 종이에 날짜 없이 '3개월 후'라고만 적혀 있어서, 진료 받은 날에서 3개월 뒤로 적어 두었어요."
                  );
                }
                if (appt.flagReason) {
                  flags.push(`꼭 확인해 주세요 · ${appt.flagReason}`);
                }

                return (
                  <div
                    key={appt.id}
                    className="border-[1.5px] border-[#E3E8EF] rounded-[20px] p-4 flex flex-col gap-2.5 bg-[#FBFCFD] shadow-xs"
                  >
                    <div className="flex items-center justify-between pb-1">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-full bg-[#E7F5EC] text-[#1F7A45] text-[18px] font-extrabold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span className="text-[19px] font-extrabold">일정 {idx + 1}</span>
                      </div>

                      {/* 시니어가 알아보기 쉬운 버튼 형태의 일정 삭제 */}
                      <button
                        type="button"
                        onClick={() => handleDeleteAppointment(currentDay.id, appt.id)}
                        className="px-3 py-1.5 rounded-[12px] bg-[#FDECEC] border border-[#FCA5A5] text-[#C62828] text-[15px] font-extrabold flex items-center gap-1 active:bg-red-200 shadow-xs"
                      >
                        <span>🗑️</span>
                        <span>이 일정 삭제</span>
                      </button>
                    </div>

                    {/* 시간 필드 (클릭 시 시니어 전용 시간 선택 모달 오픈) */}
                    <div className="text-[16px] font-bold text-[#475569]">시간</div>
                    <button
                      type="button"
                      onClick={() =>
                        setTimePickerTarget({
                          dayId: currentDay.id,
                          apptId: appt.id,
                          currentTime: appt.time,
                        })
                      }
                      className={`w-full text-left min-h-[54px] border-[2.5px] rounded-[14px] bg-white px-3.5 py-2 text-[19px] ${
                        !appt.time
                          ? 'border-[#CBD5E1] text-[#64748B] font-medium'
                          : appt.isManual
                          ? 'border-[#CBD5E1] text-[#1F2638] font-extrabold'
                          : appt.check.time
                          ? 'border-[#E5484D] text-[#2F6FD6] font-extrabold'
                          : 'border-[#5AAEF5] text-[#2F6FD6] font-extrabold'
                      }`}
                    >
                      {appt.time || '비어 있어요 (클릭하여 입력)'}
                    </button>

                    {/* 진료/검사 내용 필드 */}
                    <div className="text-[16px] font-bold text-[#475569]">진료/검사 내용</div>
                    <button
                      type="button"
                      onClick={() =>
                        handleEditAppointmentField(currentDay.id, appt.id, 'title', appt.title)
                      }
                      className={`w-full text-left min-h-[54px] border-[2.5px] rounded-[14px] bg-white px-3.5 py-2 text-[19px] ${
                        !appt.title
                          ? 'border-[#CBD5E1] text-[#64748B] font-medium'
                          : appt.isManual
                          ? 'border-[#CBD5E1] text-[#1F2638] font-extrabold'
                          : appt.check.title
                          ? 'border-[#E5484D] text-[#2F6FD6] font-extrabold'
                          : 'border-[#5AAEF5] text-[#2F6FD6] font-extrabold'
                      }`}
                    >
                      {appt.title || '비어 있어요 (클릭하여 입력)'}
                    </button>

                    {/* 메모 필드 (AI 추출이 아니므로 파란색 글씨 제외, 비어있을 때는 회색) */}
                    <div className="text-[16px] font-bold text-[#475569]">메모</div>
                    <button
                      type="button"
                      onClick={() =>
                        handleEditAppointmentField(currentDay.id, appt.id, 'memo', appt.memo)
                      }
                      className={`w-full text-left min-h-[48px] border-[2px] border-[#CBD5E1] rounded-[14px] bg-white px-3.5 py-2 text-[16px] ${
                        !appt.memo
                          ? 'text-[#64748B] font-medium'
                          : 'text-[#1F2638] font-bold'
                      }`}
                    >
                      {appt.memo || '비어 있어요 (클릭하여 입력)'}
                    </button>



                    {/* 플래그 경고 문구들 */}
                    {flags.map((f, fIdx) => (
                      <div
                        key={fIdx}
                        className="text-[15px] font-bold text-[#C62828] leading-snug bg-red-50 p-2.5 rounded-[12px] border border-red-200"
                      >
                        {f}
                      </div>
                    ))}

                    {/* 일정 확인 토글 버튼 */}
                    {isDone ? (
                      <button
                        type="button"
                        onClick={() => handleToggleConfirm(currentDay.id, appt.id)}
                        className="min-h-[64px] rounded-[18px] bg-[#E7F5EC] border-2 border-[#9BD3AF] text-[#1F7A45] font-extrabold text-[19px] shadow-xs active:scale-[0.99] transition-transform"
                      >
                        ✓ 확인 완료 (다시 누르면 취소)
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleToggleConfirm(currentDay.id, appt.id)}
                        className="min-h-[64px] rounded-[18px] bg-[#BF5512] text-white font-extrabold text-[19px] shadow-md active:bg-[#9C430B] active:scale-[0.99] transition-transform"
                      >
                        ✓ 네, 맞아요! 확인했어요
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 날짜에 일정 추가 버튼 (영역 카드 바깥으로 독립 배치) */}
            <button
              type="button"
              onClick={() => handleAddAppointment(currentDay.id)}
              className="w-full min-h-[58px] rounded-[18px] bg-white text-[#B4410C] border-2 border-dashed border-[#F2B77F] text-[18px] font-extrabold active:bg-orange-50 shadow-xs"
            >
              + [{currentDay.short}]에 일정 추가하기
            </button>
          </div>
          );
        })()}

        {/* 모든 일정 확인 완료 시 나타나는 최종 등록 버튼 (약 상세 등록과 동일한 주황색 테마) */}
        {leftCount === 0 && totalCount > 0 && (
          <div className="mt-1 animate-in fade-in slide-in-from-bottom-2">
            <button
              type="button"
              onClick={handleFinalSubmit}
              className="w-full min-h-[68px] rounded-[20px] bg-gradient-to-r from-[#E86E25] to-[#EB782E] text-white font-extrabold text-[21px] shadow-lg active:scale-[0.99] transition-all flex items-center justify-center gap-2"
            >
              <span>✓</span>
              <span>병원 일정 최종 등록하기</span>
            </button>
          </div>
        )}
      </div>

      {/* 시니어 전용 시간 선택 모달 */}
      <SeniorTimePickerModal
        isOpen={timePickerTarget !== null}
        initialTime={timePickerTarget?.currentTime || null}
        onClose={() => setTimePickerTarget(null)}
        onConfirm={handleTimePickerConfirm}
      />
    </div>
  );
};

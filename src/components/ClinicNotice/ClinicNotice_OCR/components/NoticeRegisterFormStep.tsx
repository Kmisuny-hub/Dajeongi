/**
 * =================================================================
 * [ClinicNotice_OCR] NoticeRegisterFormStep.tsx
 * 병원 일정 상세 검토 및 등록 (정책서 hospital-register-policy.md 준수)
 * =================================================================
 */

import React, { useState, useRef, useMemo } from 'react';
import { ArrowLeft, X, AlertTriangle } from 'lucide-react';
import {
  ClinicAppointment,
  NoticeViewData,
  RawCaution,
  ViewAppointmentItem,
  ViewDay,
} from '../types';
import { saveClinicAppointments, deleteStoredClinicAppointment } from '../services/storageService';
import { formatDateLabels, formatTimeKorean } from '../validationUtils';
import { SeniorTimePickerModal } from './SeniorTimePickerModal';
import { ClinicDatePickerModal } from './ClinicDatePickerModal';

interface NoticeRegisterFormStepProps {
  initialData: NoticeViewData | any;
  onSuccess: (savedAppointments: any) => void;
  onRetake?: () => void;
  onBack?: () => void;
  onDelete?: () => void;
}

const QUICK_DEPARTMENTS = ['내과', '정형외과', '안과', '치과', '이비인후과', '신경과'];

/**
 * 전달된 데이터가 구버전 ClinicNoticeExtractData인 경우 NoticeViewData로 변환
 */
function normalizeInputData(data: any): NoticeViewData {
  if (data && data.hospital_name && Array.isArray(data.days)) {
    return data as NoticeViewData;
  }

  const legacy = data || {};
  const isManual = Boolean(legacy.isManual || legacy.source === 'direct');
  const hospitalName = legacy.hospitalName || legacy.hospital_name?.value || '';
  const departmentName = legacy.departmentName || legacy.department?.value || '';
  const visitDate = legacy.visitDate || legacy.visit_date?.value || '';
  const schedules = legacy.futureSchedules || [];
  const cautionsList = legacy.departmentNotices || [];

  const dayMap = new Map<string, ViewAppointmentItem[]>();

  schedules.forEach((s: any, idx: number) => {
    const d = s.date;
    if (!d) return;
    if (!dayMap.has(d)) {
      dayMap.set(d, []);
    }
    dayMap.get(d)!.push({
      id: s.id || `appt_${Date.now()}_${idx}`,
      time: s.time || null,
      title: s.content || null,
      memo: s.memo || null,
      check: { time: false, title: false },
      cautions: [],
      isManual: isManual || Boolean(s.isManual),
    });
  });

  const days: ViewDay[] = Array.from(dayMap.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([dateStr, items]) => {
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
  onDelete,
}) => {
  const normalizedData = useMemo(() => normalizeInputData(initialData), [initialData]);

  // 수정 모드 여부 및 수정 대상 일정 ID
  const isEditMode = Boolean(initialData?.isEditMode || initialData?.editScheduleId);
  const editScheduleId = initialData?.editScheduleId || initialData?.futureSchedules?.[0]?.id;

  // 삭제 확인 모달 상태
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);

  // 직접 입력 모드 여부
  const isDirectInput =
    !normalizedData.is_hospital_notice ||
    initialData?.isManual === true ||
    initialData?.source === 'direct';

  // 오늘 날짜 문자열
  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }, []);

  // 1. 기본 정보 상태
  const [hospitalName, setHospitalName] = useState(normalizedData.hospital_name.value);
  const [department, setDepartment] = useState(normalizedData.department.value);
  const [isCustomDeptInput, setIsCustomDeptInput] = useState<boolean>(
    Boolean(department && !QUICK_DEPARTMENTS.includes(department))
  );
  const [visitDate, setVisitDate] = useState(normalizedData.visit_date.value);
  const [visitDateDismissed, setVisitDateDismissed] = useState(false);

  // 2. 날짜별 일정 목록 (날짜순 정렬 유지)
  const [days, setDays] = useState<ViewDay[]>(normalizedData.days);

  // 3. 현재 활성 탭 (날짜 id)
  const [activeTab, setActiveTab] = useState<string>(normalizedData.days[0]?.id || '');

  // 4. 일정별 확인 완료 상태 Map (사진 모드 전용)
  const [confirmedMap, setConfirmedMap] = useState<Record<string, boolean>>({});

  // 5. 모달 상태
  const [timePickerTarget, setTimePickerTarget] = useState<{
    dayId: string;
    apptId: string;
    currentTime: string | null;
  } | null>(null);

  const [datePickerTarget, setDatePickerTarget] = useState<{
    type: 'visit_date' | 'add_day' | 'edit_day';
    dayId?: string;
    currentDate?: string | null;
    title: string;
  } | null>(null);

  // 6. 유효성 검사 에러 상태
  const [errorBannerMessage, setErrorBannerMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    hospitalName?: string;
    dates?: string;
    unconfirmedApptIds?: string[];
  }>({});

  // 스크롤 이동용 Refs
  const hospitalNameRef = useRef<HTMLDivElement>(null);
  const datesAreaRef = useRef<HTMLDivElement>(null);
  const apptCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // 전체 일정 통계
  const allAppointments = days.flatMap((d) => d.appointments);
  const totalCount = allAppointments.length;
  const confirmedCount = allAppointments.filter((a) => confirmedMap[a.id]).length;

  // 병원 이름 검증 헬퍼 (2글자 이상, 자음/모음만으로 구성되지 않음)
  const validateHospitalName = (name: string): boolean => {
    const trimmed = name.trim();
    if (trimmed.length < 2) return false;
    // 한글 자음/모음 단독 문자열 차단 (예: "ㄹㅇ", "ㄱㄱ")
    if (/^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(trimmed)) return false;
    return true;
  };

  // ─── 날짜 추가/수정/삭제 핸들러 ───────────────────────────────────────────
  const handleOpenAddDate = () => {
    setDatePickerTarget({
      type: 'add_day',
      title: '예약 날짜 추가',
      currentDate: todayStr,
    });
  };

  const handleOpenEditDate = (dayId: string, currentDayDate: string) => {
    setDatePickerTarget({
      type: 'edit_day',
      dayId,
      title: '예약 날짜 바꾸기',
      currentDate: currentDayDate,
    });
  };

  const handleOpenVisitDate = () => {
    setVisitDateDismissed(true);
    setDatePickerTarget({
      type: 'visit_date',
      title: '진료 받은 날',
      currentDate: visitDate || todayStr,
    });
  };

  const handleDatePickerConfirm = (selectedDateStr: string) => {
    if (!datePickerTarget) return;

    if (datePickerTarget.type === 'visit_date') {
      setVisitDate(selectedDateStr);
    } else if (datePickerTarget.type === 'add_day') {
      // 이미 존재하는 날짜인지 검사
      const existingDay = days.find((d) => d.date === selectedDateStr);
      if (existingDay) {
        setActiveTab(existingDay.id);
      } else {
        const labels = formatDateLabels(selectedDateStr);
        const newDayId = `day_${selectedDateStr}`;
        const newDay: ViewDay = {
          id: newDayId,
          date: selectedDateStr,
          label: labels.label,
          full: labels.full,
          short: labels.short,
          date_estimated: false,
          appointments: [
            {
              id: `appt_${Date.now()}`,
              time: null,
              title: null,
              memo: null,
              check: { time: false, title: false },
              cautions: [],
              isManual: true,
            },
          ],
        };

        const updatedDays = [...days, newDay].sort((a, b) => a.date.localeCompare(b.date));
        setDays(updatedDays);
        setActiveTab(newDayId);
      }
      // 날짜 에러 해제
      setFieldErrors((prev) => ({ ...prev, dates: undefined }));
      setErrorBannerMessage(null);
    } else if (datePickerTarget.type === 'edit_day' && datePickerTarget.dayId) {
      const targetDayId = datePickerTarget.dayId;
      const labels = formatDateLabels(selectedDateStr);

      setDays((prevDays) =>
        prevDays
          .map((d) => {
            if (d.id !== targetDayId) return d;
            return {
              ...d,
              date: selectedDateStr,
              label: labels.label,
              full: labels.full,
              short: labels.short,
            };
          })
          .sort((a, b) => a.date.localeCompare(b.date))
      );
    }

    setDatePickerTarget(null);
  };

  // 날짜 전체 삭제 (확인 창 없이 즉시 삭제)
  const handleDeleteDay = (dayId: string) => {
    const remainingDays = days.filter((d) => d.id !== dayId);
    setDays(remainingDays);
    if (activeTab === dayId) {
      setActiveTab(remainingDays[0]?.id || '');
    }
  };

  // 일정 추가
  const handleAddAppointment = (dayId: string) => {
    const newAppt: ViewAppointmentItem = {
      id: `appt_${Date.now()}`,
      time: null,
      title: null,
      memo: null,
      check: { time: false, title: false },
      cautions: [],
      isManual: true,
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

  // 일정 삭제 (마지막 일정이면 날짜도 삭제, 확인 창 없이 즉시)
  const handleDeleteAppointment = (dayId: string, apptId: string) => {
    setDays((prevDays) =>
      prevDays
        .map((d) => {
          if (d.id !== dayId) return d;
          return {
            ...d,
            appointments: d.appointments.filter((a) => a.id !== apptId),
          };
        })
        .filter((d) => d.appointments.length > 0)
    );

    // 활성 탭 정리
    setTimeout(() => {
      setDays((current) => {
        if (!current.some((d) => d.id === activeTab)) {
          setActiveTab(current[0]?.id || '');
        }
        return current;
      });
    }, 0);
  };

  // ─── 시간 선택 완료 핸들러 ────────────────────────────────────────────────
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
              time: time24 || null,
              isManual: true,
              check: { ...a.check, time: false },
            };
          }),
        };
      })
    );

    // 사진 모드에서 수정 시 확인 상태 해제
    if (!isDirectInput) {
      setConfirmedMap((prev) => ({ ...prev, [apptId]: false }));
    }

    setTimePickerTarget(null);
  };

  // ─── 필드 인라인 입력 핸들러 ─────────────────────────────────────────────
  const handleUpdateApptField = (
    dayId: string,
    apptId: string,
    field: 'title' | 'memo',
    value: string
  ) => {
    setDays((prevDays) =>
      prevDays.map((d) => {
        if (d.id !== dayId) return d;
        return {
          ...d,
          appointments: d.appointments.map((a) => {
            if (a.id !== apptId) return a;
            return {
              ...a,
              [field]: value.trim() || null,
              isManual: true,
            };
          }),
        };
      })
    );

    // 사진 모드에서 수정 시 확인 상태 해제 (정책 7번)
    if (!isDirectInput) {
      setConfirmedMap((prev) => ({ ...prev, [apptId]: false }));
    }
  };

  // ─── 사진 모드 일정 확인 토글 핸들러 ───────────────────────────────────────
  const handleToggleConfirm = (dayId: string, apptId: string) => {
    const isCurrentlyConfirmed = !!confirmedMap[apptId];
    const nextConfirmedState = !isCurrentlyConfirmed;

    const newConfirmedMap = {
      ...confirmedMap,
      [apptId]: nextConfirmedState,
    };
    setConfirmedMap(newConfirmedMap);

    // 미확인 에러 목록에서 제거
    setFieldErrors((prev) => ({
      ...prev,
      unconfirmedApptIds: prev.unconfirmedApptIds?.filter((id) => id !== apptId),
    }));

    // 확인 완료 시 다음 미확인 탭으로 자동 이동
    if (nextConfirmedState) {
      const currentDayIdx = days.findIndex((d) => d.id === dayId);
      let nextUnconfirmedDay = days
        .slice(currentDayIdx + 1)
        .find((d) => d.appointments.some((a) => !newConfirmedMap[a.id]));

      if (!nextUnconfirmedDay) {
        nextUnconfirmedDay = days
          .slice(0, currentDayIdx)
          .find((d) => d.appointments.some((a) => !newConfirmedMap[a.id]));
      }

      if (nextUnconfirmedDay) {
        setActiveTab(nextUnconfirmedDay.id);
      }
    }
  };

  // ─── 진료과 빠른 선택 핸들러 ─────────────────────────────────────────────
  const handleToggleDeptChip = (chip: string) => {
    if (department === chip) {
      setDepartment('');
    } else {
      setDepartment(chip);
    }
  };

  // ─── 최종 등록 유효성 검사 및 제출 ───────────────────────────────────────
  const handleFinalSubmit = () => {
    const hasValidHospName = validateHospitalName(hospitalName);
    const hasDates = days.length > 0 && days.some((d) => d.appointments.length > 0);

    const errors: typeof fieldErrors = {};

    if (!hospitalName.trim()) {
      errors.hospitalName = '⚠ 병원 이름을 입력해 주세요';
    } else if (!hasValidHospName) {
      errors.hospitalName = '⚠ 병원 이름을 다시 확인해 주세요';
    }

    if (!hasDates) {
      errors.dates = '⚠ 예약 날짜를 골라 주세요';
    }

    // 1단계: 필수값 검사
    if (errors.hospitalName || errors.dates) {
      if (errors.hospitalName && errors.dates) {
        setErrorBannerMessage('⚠ 병원 이름과 예약 날짜를 입력해 주세요');
      } else if (errors.hospitalName) {
        setErrorBannerMessage(errors.hospitalName);
      } else if (errors.dates) {
        setErrorBannerMessage(errors.dates);
      }

      setFieldErrors(errors);

      if (errors.hospitalName) {
        hospitalNameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (errors.dates) {
        datesAreaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    // 2단계: 사진 등록 모드인 경우 확인하지 않은 일정 검사 (정책 8-2)
    if (!isDirectInput) {
      const unconfirmed = allAppointments.filter((a) => !confirmedMap[a.id]);
      if (unconfirmed.length > 0) {
        setErrorBannerMessage(`⚠ 확인하지 않은 일정이 ${unconfirmed.length}개 있어요`);
        setFieldErrors({
          unconfirmedApptIds: unconfirmed.map((a) => a.id),
        });

        // 첫 번째 미확인 일정 날짜 탭으로 이동 후 스크롤
        const firstUnconfirmedAppt = unconfirmed[0];
        const targetDay = days.find((d) =>
          d.appointments.some((a) => a.id === firstUnconfirmedAppt.id)
        );
        if (targetDay) {
          setActiveTab(targetDay.id);
          setTimeout(() => {
            const el = apptCardRefs.current[firstUnconfirmedAppt.id];
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 100);
        }
        return;
      }
    }

    // 유효성 통과: 저장 및 완료 처리
    const appointmentsToSave: ClinicAppointment[] = [];
    const nowIso = new Date().toISOString();

    days.forEach((day) => {
      day.appointments.forEach((appt) => {
        appointmentsToSave.push({
          id: appt.id || `clinic_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          hospital_name: hospitalName.trim(),
          hospitalName: hospitalName.trim(),
          department: department.trim() || '일반진료',
          departmentName: department.trim() || '일반진료',
          date: day.date,
          time: appt.time || '',
          title: appt.title || '',
          memo: appt.memo || '',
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

    saveClinicAppointments(appointmentsToSave);
    onSuccess(appointmentsToSave);
  };

  // ─── 병원 일정 삭제 핸들러 (수정 모드 시) ─────────────────────────────────
  const handleDeleteSchedule = () => {
    setShowDeleteConfirmModal(true);
  };

  const handleConfirmDelete = () => {
    setShowDeleteConfirmModal(false);
    const idsToDelete: string[] = [];
    if (editScheduleId) {
      idsToDelete.push(editScheduleId);
    }
    // 해당 폼 내 모든 일정 ID 수집하여 삭제
    days.forEach((d) => {
      d.appointments.forEach((a) => {
        if (a.id && !idsToDelete.includes(a.id)) {
          idsToDelete.push(a.id);
        }
      });
    });

    idsToDelete.forEach((id) => {
      deleteStoredClinicAppointment(id);
    });

    if (onDelete) {
      onDelete();
    } else {
      onSuccess([]);
    }
  };

  return (
    <div className="flex flex-col min-h-full flex-1 bg-[#F5F7FA] text-[#1F2638] font-sans pb-36">
      {/* ─── 상단 네비게이션 헤더 (중앙 정렬) ────────────────────────── */}
      <div className="relative h-16 border-b border-[#E3E8EF] bg-white flex items-center justify-center px-4 sticky top-0 z-20 shadow-2xs">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="absolute left-4 flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-xl hover:bg-slate-200/70 text-slate-900 font-bold active:scale-95 transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
            <span className="text-base font-black">이전으로</span>
          </button>
        )}
        <h1 className="text-[20px] font-extrabold text-[#1F2638] text-center">
          {isEditMode ? '병원 일정 수정' : '병원 일정 등록'}
        </h1>
      </div>

      <div className="p-4 flex flex-col gap-4 flex-1 max-w-[480px] mx-auto w-full">
        {/* ─── 상단 병원 기본 정보 카드 ───────────────────────────────── */}
        <div className="bg-white border-[1.5px] border-[#E3E8EF] rounded-[24px] p-5 flex flex-col gap-3.5 shadow-sm">
          {/* 안심 경고 배너 (사진 등록 시에만 노출) */}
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

          {/* 병원 이름 필드 */}
          <div ref={hospitalNameRef} className="flex flex-col gap-1.5">
            <label className="text-[17px] font-extrabold flex items-center justify-between">
              <span>{isDirectInput ? '병원 이름' : '다녀온 병원'}</span>
            </label>
            <input
              type="text"
              value={hospitalName}
              placeholder="병원 이름을 입력하세요"
              onChange={(e) => {
                setHospitalName(e.target.value);
                if (fieldErrors.hospitalName) {
                  setFieldErrors((prev) => ({ ...prev, hospitalName: undefined }));
                  setErrorBannerMessage(null);
                }
              }}
              className={`w-full min-h-[58px] border-[2.5px] rounded-[16px] px-4 py-2 text-[20px] font-extrabold outline-none transition-all ${
                fieldErrors.hospitalName
                  ? 'border-[#E5484D] bg-red-50/30 text-[#1F2638]'
                  : isDirectInput || !normalizedData.hospital_name.value
                  ? 'border-[#CBD5E1] focus:border-[#0D7A68] text-[#1F2638]'
                  : 'border-[#5AAEF5] text-[#2F6FD6]'
              }`}
            />
            {fieldErrors.hospitalName && (
              <span className="text-[14px] font-extrabold text-[#E5484D] px-1">
                {fieldErrors.hospitalName}
              </span>
            )}
          </div>

          {/* 진료과 & 진료 받은 날 */}
          {isDirectInput ? (
            /* 직접 입력 모드: 진료과 한 줄, 진료 받은 날 한 줄 */
            <div className="flex flex-col gap-3.5">
              {/* 진료과 (선택) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <label className="text-[17px] font-extrabold">진료과</label>
                  <span className="text-[14px] font-bold text-slate-400">(선택)</span>
                </div>

                {!isCustomDeptInput ? (
                  <div className="space-y-2">
                    {/* 빠른 선택 버튼 6개 */}
                    <div className="grid grid-cols-3 gap-2">
                      {QUICK_DEPARTMENTS.map((deptName) => {
                        const isSelected = department === deptName;
                        return (
                          <button
                            key={deptName}
                            type="button"
                            onClick={() => handleToggleDeptChip(deptName)}
                            className={`py-3 px-2 rounded-xl text-center font-bold text-[16px] transition active:scale-98 cursor-pointer ${
                              isSelected
                                ? 'bg-sky-50 border-2 border-sky-400 text-sky-950 font-black shadow-xs'
                                : 'bg-slate-100 hover:bg-slate-200 border-2 border-transparent text-slate-700'
                            }`}
                          >
                            {deptName}
                          </button>
                        );
                      })}
                    </div>

                    {/* [✏️ 직접 쓰기] 버튼 */}
                    <button
                      type="button"
                      onClick={() => setIsCustomDeptInput(true)}
                      className="w-full py-2.5 px-3 rounded-xl border-2 border-dashed border-[#F2B77F] text-[#B4410C] font-extrabold text-[16px] hover:bg-orange-50 transition active:scale-98 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>✏️ 직접 쓰기</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={department}
                      placeholder="진료과를 입력하세요 (예: 순환기내과)"
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full min-h-[54px] border-[2px] border-[#CBD5E1] rounded-[16px] px-4 py-2 text-[18px] font-bold outline-none focus:border-[#0D7A68] text-[#1F2638]"
                    />
                    <button
                      type="button"
                      onClick={() => setIsCustomDeptInput(false)}
                      className="text-[14px] font-bold text-slate-500 hover:text-slate-800 underline px-1 py-0.5 cursor-pointer"
                    >
                      ← 버튼으로 다시 고르기
                    </button>
                  </div>
                )}
              </div>

              {/* 진료 받은 날 (선택) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <label className="text-[17px] font-extrabold">진료 받은 날</label>
                  <span className="text-[14px] font-bold text-slate-400">(선택)</span>
                </div>
                <button
                  type="button"
                  onClick={handleOpenVisitDate}
                  className={`w-full text-left min-h-[58px] border-[2.5px] rounded-[16px] bg-white px-4 py-2 text-[19px] font-extrabold leading-tight cursor-pointer ${
                    visitDate ? 'border-[#CBD5E1] text-[#1F2638]' : 'border-[#CBD5E1] text-[#64748B] font-medium'
                  }`}
                >
                  {visitDate || '비어 있어요 (클릭하여 선택)'}
                </button>
              </div>
            </div>
          ) : (
            /* 사진 등록 모드: 진료과 & 진료 받은 날 2열 그리드 */
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-[17px] font-extrabold">진료과</label>
                <input
                  type="text"
                  value={department}
                  placeholder="비어 있어요"
                  onChange={(e) => setDepartment(e.target.value)}
                  className={`w-full min-h-[58px] border-[2.5px] rounded-[16px] bg-white px-3.5 py-2 text-[19px] font-extrabold leading-tight outline-none ${
                    !department
                      ? 'border-[#CBD5E1] text-[#64748B] font-medium'
                      : 'border-[#5AAEF5] text-[#2F6FD6]'
                  }`}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[17px] font-extrabold">진료 받은 날</label>
                <button
                  type="button"
                  onClick={handleOpenVisitDate}
                  className={`w-full text-left min-h-[58px] border-[2.5px] rounded-[16px] bg-white px-3.5 py-2 text-[19px] font-extrabold leading-tight cursor-pointer ${
                    !isDirectInput && normalizedData.visit_date.check && !visitDateDismissed
                      ? 'border-[#E5484D] text-[#2F6FD6]'
                      : !visitDate
                      ? 'border-[#CBD5E1] text-[#64748B] font-medium'
                      : 'border-[#5AAEF5] text-[#2F6FD6]'
                  }`}
                >
                  {visitDate || '비어 있어요'}
                </button>
                {!isDirectInput && normalizedData.visit_date.check && !visitDateDismissed && (
                  <span className="text-[14px] font-extrabold text-[#E5484D] px-1 text-right">
                    위 내용을 확인해 주세요.
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ─── 예약 일정 헤더 ─────────────────────────────────────────── */}
        <div ref={datesAreaRef} className="flex justify-between items-center px-1 pt-1">
          <div className="text-[20px] font-extrabold">
            {isDirectInput ? '예약 일정' : '다음 예약 일정'}
          </div>
          {!isDirectInput && (
            <div className="text-[16px] font-bold text-[#475569]">
              확인 {confirmedCount} / {totalCount}
            </div>
          )}
        </div>

        {/* 날짜 탭 바 + [+ 날짜 추가] 버튼 (한 줄 3개 그리드, 옆으로 스크롤 방지) */}
        <div className="grid grid-cols-3 gap-2 pb-1">
          {days.map((d) => {
            const isDayAllDone = d.appointments.every((a) => confirmedMap[a.id]);
            const isSelected = activeTab === d.id;

            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveTab(d.id)}
                className={`w-full min-h-[62px] rounded-[18px] p-2 flex flex-col items-center justify-center gap-0.5 font-sans transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#FBF3B4] border-[2.5px] border-[#1F2638] text-[#1F2638] shadow-sm font-extrabold'
                    : 'bg-white border-2 border-[#CBD5E1] text-[#1F2638]'
                }`}
              >
                <b className="text-[16px] leading-tight whitespace-nowrap">{d.label}</b>
                {!isDirectInput && (
                  <span
                    className={`text-[12px] font-extrabold whitespace-nowrap ${
                      isDayAllDone ? 'text-[#1F7A45]' : 'text-[#B4410C]'
                    }`}
                  >
                    {isDayAllDone ? '확인 완료' : '확인 전'}
                  </span>
                )}
              </button>
            );
          })}

          {/* [+ 날짜 추가] 버튼 */}
          <button
            type="button"
            onClick={handleOpenAddDate}
            className="w-full min-h-[62px] rounded-[18px] border-2 border-dashed border-[#F2B77F] bg-white text-[#B4410C] font-extrabold text-[15px] flex items-center justify-center px-2 hover:bg-orange-50 transition active:scale-98 cursor-pointer"
          >
            + 날짜 추가
          </button>
        </div>

        {fieldErrors.dates && (
          <span className="text-[14px] font-extrabold text-[#E5484D] px-1">
            {fieldErrors.dates}
          </span>
        )}

        {/* ─── 선택된 날짜의 일정 목록 ─────────────────────────────────── */}
        {(() => {
          const currentDay = days.find((d) => d.id === activeTab) || days[0];

          if (!currentDay) {
            return (
              <div className="bg-white border-2 border-dashed border-[#CBD5E1] p-8 rounded-[24px] text-center flex flex-col items-center justify-center gap-3">
                <p className="font-bold text-[#64748B] text-[18px]">
                  등록된 예약 날짜가 없어요.
                </p>
                <button
                  type="button"
                  onClick={handleOpenAddDate}
                  className="px-6 py-3.5 rounded-[18px] border-2 border-dashed border-[#F2B77F] bg-white text-[#B4410C] font-extrabold text-[17px] hover:bg-orange-50 transition active:scale-98 cursor-pointer"
                >
                  + 예약 날짜 추가하기
                </button>
              </div>
            );
          }

          const isPastDate = currentDay.date < todayStr;

          return (
            <div className="flex flex-col gap-3">
              <div className="bg-white border-[1.5px] border-[#E3E8EF] rounded-[24px] p-5 flex flex-col gap-3.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[18px] font-extrabold text-[#1F2638]">예약 날짜</span>
                </div>

                {/* 날짜 표시 필드 & 날짜 변경 & 삭제 버튼 */}
                <div className="flex gap-2 items-center">
                  <button
                    type="button"
                    onClick={() => handleOpenEditDate(currentDay.id, currentDay.date)}
                    className="flex-1 min-w-0 text-left min-h-[58px] border-[2.5px] border-[#CBD5E1] rounded-[16px] bg-white px-4 py-3 text-[17px] sm:text-[18px] font-extrabold leading-tight text-[#1F2638] hover:border-[#0D7A68] transition cursor-pointer whitespace-nowrap truncate"
                  >
                    {currentDay.full}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDay(currentDay.id)}
                    className="whitespace-nowrap px-3.5 min-h-[58px] rounded-[14px] bg-[#FDECEC] text-[#C62828] text-[16px] font-extrabold active:bg-red-200 transition cursor-pointer flex-shrink-0"
                  >
                    삭제하기
                  </button>
                </div>

                {/* 지난 날짜 안내 문구 (정책 6번) */}
                {isPastDate && (
                  <div className="text-[14px] font-bold text-[#B4410C] bg-orange-50 border border-orange-200 rounded-xl px-3 py-2">
                    지난 날짜예요. 지난 일정에 저장돼요
                  </div>
                )}

                {/* 개별 일정 목록 */}
                {currentDay.appointments.map((appt, idx) => {
                  const isDone = confirmedMap[appt.id];
                  const isUnconfirmedError = fieldErrors.unconfirmedApptIds?.includes(appt.id);

                  return (
                    <div
                      key={appt.id}
                      ref={(el) => {
                        apptCardRefs.current[appt.id] = el;
                      }}
                      className={`border-[1.5px] rounded-[20px] p-4 flex flex-col gap-2.5 bg-[#FBFCFD] shadow-xs transition-all ${
                        isUnconfirmedError
                          ? 'border-[#E5484D] bg-red-50/20'
                          : 'border-[#E3E8EF]'
                      }`}
                    >
                      {/* 카드 상단 번호 & 이 일정 삭제 X 버튼 */}
                      <div className="flex items-center justify-between pb-1">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-[#E7F5EC] text-[#1F7A45] text-[18px] font-extrabold flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <span className="text-[19px] font-extrabold">일정 {idx + 1}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteAppointment(currentDay.id, appt.id)}
                          className="w-11 h-11 flex items-center justify-center text-slate-400 hover:text-red-500 rounded-xl active:bg-red-50 transition cursor-pointer"
                          aria-label="일정 삭제"
                        >
                          <X className="w-6 h-6 stroke-[2.5]" />
                        </button>
                      </div>

                      {/* 시간 필드 */}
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
                        className={`w-full text-left min-h-[54px] border-[2.5px] rounded-[14px] bg-white px-3.5 py-2 text-[19px] cursor-pointer ${
                          !appt.time
                            ? 'border-[#CBD5E1] text-[#64748B] font-medium'
                            : !isDirectInput && appt.check?.time && !isDone
                            ? 'border-[#E5484D] text-[#2F6FD6] font-extrabold'
                            : appt.isManual || isDirectInput
                            ? 'border-[#CBD5E1] text-[#1F2638] font-extrabold'
                            : 'border-[#5AAEF5] text-[#2F6FD6] font-extrabold'
                        }`}
                      >
                        {appt.time ? formatTimeKorean(appt.time) : '비어 있어요 (클릭하여 입력)'}
                      </button>

                      {/* 진료/검사 내용 인라인 입력 필드 */}
                      <div className="text-[16px] font-bold text-[#475569]">진료/검사 내용</div>
                      <input
                        type="text"
                        value={appt.title || ''}
                        placeholder="진료 내용이나 검사 항목을 적어주세요 (선택)"
                        onChange={(e) =>
                          handleUpdateApptField(currentDay.id, appt.id, 'title', e.target.value)
                        }
                        className={`w-full min-h-[54px] border-[2.5px] rounded-[14px] bg-white px-3.5 py-2 text-[18px] outline-none ${
                          !appt.title
                            ? 'border-[#CBD5E1] text-[#1F2638]'
                            : appt.isManual || isDirectInput
                            ? 'border-[#CBD5E1] text-[#1F2638] font-extrabold'
                            : 'border-[#5AAEF5] text-[#2F6FD6] font-extrabold'
                        }`}
                      />

                      {/* 메모 인라인 입력 필드 */}
                      <div className="text-[16px] font-bold text-[#475569]">메모</div>
                      <input
                        type="text"
                        value={appt.memo || ''}
                        placeholder="준비물이나 주의사항을 적어주세요 (선택)"
                        onChange={(e) =>
                          handleUpdateApptField(currentDay.id, appt.id, 'memo', e.target.value)
                        }
                        className="w-full min-h-[48px] border-[2px] border-[#CBD5E1] rounded-[14px] bg-white px-3.5 py-2 text-[16px] outline-none text-[#1F2638] font-bold"
                      />

                      {/* 사진 등록 모드 전용: 일정 확인 토글 버튼 */}
                      {!isDirectInput && (
                        <div className="pt-1 flex flex-col gap-1.5">
                          {!isDone && appt.check?.time && (
                            <div className="text-[13.5px] font-extrabold text-[#E5484D] flex items-center gap-1">
                              <span>꼭 확인해 주세요 · 오전인지 오후인지 종이와 같은지 확인해 주세요.</span>
                            </div>
                          )}
                          {!isDone && !appt.check?.time && appt.flagReason && (
                            <div className="text-[13.5px] font-extrabold text-[#E5484D] flex items-center gap-1">
                              <span>꼭 확인해 주세요 · {appt.flagReason}</span>
                            </div>
                          )}
                          {isDone ? (
                            <button
                              type="button"
                              onClick={() => handleToggleConfirm(currentDay.id, appt.id)}
                              className="min-h-[64px] rounded-[18px] bg-[#E7F5EC] border-2 border-[#9BD3AF] text-[#1F7A45] font-extrabold text-[19px] shadow-xs active:scale-[0.99] transition-transform cursor-pointer"
                            >
                              ✓ 확인 완료 (다시 누르면 취소)
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleConfirm(currentDay.id, appt.id)}
                              className="min-h-[64px] rounded-[18px] bg-[#BF5512] text-white font-extrabold text-[19px] shadow-md active:bg-[#9C430B] active:scale-[0.99] transition-transform cursor-pointer"
                            >
                              ✓ 네, 맞아요! 확인했어요
                            </button>
                          )}

                          {isUnconfirmedError && (
                            <span className="text-[14px] font-extrabold text-[#E5484D] text-center">
                              ⚠ 종이와 같은지 보고 확인을 눌러 주세요
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* 같은 날 안에 일정 추가하기 버튼 */}
              <button
                type="button"
                onClick={() => handleAddAppointment(currentDay.id)}
                className="w-full min-h-[58px] rounded-[18px] bg-white text-[#B4410C] border-2 border-dashed border-[#F2B77F] text-[18px] font-extrabold active:bg-orange-50 shadow-xs transition cursor-pointer"
              >
                + [{currentDay.short}]에 일정 추가하기
              </button>
            </div>
          );
        })()}
      </div>

      {/* ─── 하단 고정 등록 버튼 및 경고 문구 (정책 8번) ──────────────── */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E3E8EF] p-4 pb-[max(1rem,env(safe-area-inset-bottom,1rem))] shadow-lg">
        <div className="max-w-[480px] mx-auto flex flex-col gap-2">
          {/* 미확인 안내 배너 또는 유효성 에러 배너 (0개 되면 즉시 사라짐) */}
          {(errorBannerMessage || (!isDirectInput && totalCount - confirmedCount > 0)) && (
            <div className="bg-red-50 border border-red-200 text-[#C62828] text-[15px] font-extrabold px-4 py-2.5 rounded-xl flex items-center justify-center text-center animate-shake">
              {errorBannerMessage || `⚠ 확인하지 않은 일정이 ${totalCount - confirmedCount}개 남았어요`}
            </div>
          )}

          {isEditMode ? (
            <div className="flex items-center gap-2.5 w-full">
              <button
                type="button"
                onClick={handleDeleteSchedule}
                className="flex-1 py-4 bg-rose-500 hover:bg-rose-600 text-white rounded-2xl font-black text-[17px] sm:text-[18px] shadow-xl shadow-rose-600/30 ring-2 ring-rose-300 flex items-center justify-center active:scale-98 transition cursor-pointer text-center whitespace-nowrap"
              >
                일정 삭제하기
              </button>
              <button
                type="button"
                disabled={!isDirectInput && totalCount - confirmedCount > 0}
                onClick={handleFinalSubmit}
                className={`flex-1 py-4 rounded-2xl font-black text-[18px] sm:text-[19px] shadow-xl ring-2 transition-all flex items-center justify-center gap-1.5 active:scale-98 cursor-pointer text-center whitespace-nowrap ${
                  !isDirectInput && totalCount - confirmedCount > 0
                    ? 'bg-[#CBD5E1] text-[#94A3B8] ring-slate-200 cursor-not-allowed shadow-none'
                    : 'bg-gradient-to-r from-[#E86E25] to-[#EB782E] text-white ring-orange-300 shadow-orange-600/30'
                }`}
              >
                <span>✓</span>
                <span>수정 완료하기</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!isDirectInput && totalCount - confirmedCount > 0}
              onClick={handleFinalSubmit}
              className={`w-full min-h-[68px] rounded-[20px] font-extrabold text-[21px] transition-all flex items-center justify-center gap-2 ${
                !isDirectInput && totalCount - confirmedCount > 0
                  ? 'bg-[#CBD5E1] text-[#94A3B8] cursor-not-allowed shadow-none'
                  : 'bg-gradient-to-r from-[#E86E25] to-[#EB782E] text-white shadow-lg active:scale-[0.99] cursor-pointer'
              }`}
            >
              <span>✓</span>
              <span>병원 일정 최종 등록하기</span>
            </button>
          )}
        </div>
      </div>

      {/* ─── 병원 일정 삭제 확인 모달 ─────────────────────────────────── */}
      {showDeleteConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-[320px] w-full text-center shadow-2xl space-y-4 border border-slate-100 animate-scale-in">
            <div className="w-16 h-16 mx-auto rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shadow-inner ring-4 ring-rose-50">
              <AlertTriangle className="w-8 h-8 stroke-[2.5]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[20px] font-black text-slate-900 tracking-tight">
                병원 일정을 삭제하시겠습니까?
              </h3>
              <p className="text-[15px] font-semibold text-slate-600 leading-snug">
                삭제한 병원 일정은<br />
                목록에서 바로 제거됩니다
              </p>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirmModal(false)}
                className="flex-1 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-[16px] transition cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 py-3.5 bg-rose-500 hover:bg-rose-600 text-white font-black text-[16px] rounded-xl shadow-lg shadow-rose-500/30 transition active:scale-95 cursor-pointer"
              >
                삭제하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── 바텀시트 모달들 (날짜 & 시간) ─────────────────────────── */}
      <ClinicDatePickerModal
        isOpen={datePickerTarget !== null}
        title={datePickerTarget?.title || '날짜 선택'}
        initialDate={datePickerTarget?.currentDate || null}
        onClose={() => setDatePickerTarget(null)}
        onConfirm={handleDatePickerConfirm}
      />

      <SeniorTimePickerModal
        isOpen={timePickerTarget !== null}
        initialTime={timePickerTarget?.currentTime || null}
        onClose={() => setTimePickerTarget(null)}
        onConfirm={handleTimePickerConfirm}
      />
    </div>
  );
};

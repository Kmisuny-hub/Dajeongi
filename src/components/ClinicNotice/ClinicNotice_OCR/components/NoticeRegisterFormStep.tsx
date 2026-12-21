/**
 * =================================================================
 * [ClinicNotice_OCR] NoticeRegisterFormStep.tsx
 * 병원 일정 상세 검토 및 등록 (정책서 hospital-register-policy.md 준수)
 * =================================================================
 */

import React, { useState, useRef, useMemo, useEffect } from 'react';
import { ArrowLeft, X, AlertTriangle, ChevronLeft, ChevronRight, Check } from 'lucide-react';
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
import { preloadCommonAssets } from '../../../../utils/imagePreloader';

interface NoticeRegisterFormStepProps {
  initialData: NoticeViewData | any;
  onSuccess: (savedAppointments: any) => void;
  onRetake?: () => void;
  onBack?: () => void;
  onDelete?: () => void;
}

const QUICK_DEPARTMENTS = ['내과', '정형외과', '안과', '치과', '이비인후과', '신경과'];
const CIRCLE_NUMBERS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

// 예약 날짜별 순차 카드 테마 색상 (1번째: 연노랑, 2번째: 연주황, 3번째: 연초록, 4번째: 연보라)
const DATE_CARD_THEMES = [
  {
    containerBg: 'bg-[#FFF9EA]',
    borderColor: 'border-[#FFE6A3]',
    headerBorder: 'border-[#FFE6A3]/80',
  },
  {
    containerBg: 'bg-[#FFF4EC]', // 연주황 (약 등록과 동일한 산뜻한 오렌지 톤)
    borderColor: 'border-[#FFD8BF]',
    headerBorder: 'border-[#FFD8BF]/80',
  },
  {
    containerBg: 'bg-[#F0FAF2]', // 연초록
    borderColor: 'border-[#C8EADB]',
    headerBorder: 'border-[#C8EADB]/80',
  },
  {
    containerBg: 'bg-[#F3F4FD]', // 연보라
    borderColor: 'border-[#D4D7F8]',
    headerBorder: 'border-[#D4D7F8]/80',
  },
];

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

  // 완료 화면 캐릭터 이미지 사전 프리로드
  useEffect(() => {
    preloadCommonAssets();
  }, []);

  // 삭제 확인 모달 상태
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);

  // 직접 입력 모드 여부 (수정 모드 제외)
  const isDirectInput =
    !isEditMode &&
    (!normalizedData.is_hospital_notice ||
      initialData?.isManual === true ||
      initialData?.source === 'direct');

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
  const customDeptInputRef = useRef<HTMLInputElement>(null);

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
    type: 'add_day' | 'edit_day';
    dayId?: string;
    currentDate?: string | null;
    title: string;
  } | null>(null);

  // 6. 유효성 검사 에러 상태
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
  const allConfirmed =
    isDirectInput ||
    isEditMode ||
    (days.length > 0 && allAppointments.every((a) => confirmedMap[a.id]));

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

  const handleDatePickerConfirm = (selectedDateStr: string) => {
    if (!datePickerTarget) return;

    if (datePickerTarget.type === 'add_day') {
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

  // ─── 사진 모드 당일 일정 일괄 확인 & 다음 일정 자동 이동 핸들러 ──────────
  const handleConfirmCurrentDay = (dayId: string) => {
    const targetDay = days.find((d) => d.id === dayId);
    if (!targetDay) return;

    const newConfirmedMap = { ...confirmedMap };
    targetDay.appointments.forEach((a) => {
      newConfirmedMap[a.id] = true;
    });
    setConfirmedMap(newConfirmedMap);

    // 미확인 에러 목록에서 해당 일정들 제거
    setFieldErrors((prev) => ({
      ...prev,
      unconfirmedApptIds: prev.unconfirmedApptIds?.filter(
        (id) => !targetDay.appointments.some((a) => a.id === id)
      ),
    }));

    // 다음 날짜로 자동 이동 (미확인 날짜 우선, 없으면 다음 순서 날짜)
    if (days.length > 1) {
      const currentDayIdx = days.findIndex((d) => d.id === dayId);
      let nextTargetDay = days
        .slice(currentDayIdx + 1)
        .find((d) => d.appointments.some((a) => !newConfirmedMap[a.id]));

      if (!nextTargetDay) {
        nextTargetDay = days
          .slice(0, currentDayIdx)
          .find((d) => d.appointments.some((a) => !newConfirmedMap[a.id]));
      }

      if (!nextTargetDay) {
        const nextIdx = (currentDayIdx + 1) % days.length;
        nextTargetDay = days[nextIdx];
      }

      if (nextTargetDay && nextTargetDay.id !== dayId) {
        setActiveTab(nextTargetDay.id);
        setTimeout(() => {
          datesAreaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    }
  };

  // 날짜 캐러셀 이전/다음 이동 핸들러
  const handlePrevDay = () => {
    if (days.length <= 1) return;
    const currentIdx = days.findIndex((d) => d.id === activeTab);
    const prevIdx = currentIdx <= 0 ? days.length - 1 : currentIdx - 1;
    setActiveTab(days[prevIdx].id);
    setTimeout(() => {
      datesAreaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleNextDay = () => {
    if (days.length <= 1) return;
    const currentIdx = days.findIndex((d) => d.id === activeTab);
    const nextIdx = currentIdx >= days.length - 1 ? 0 : currentIdx + 1;
    setActiveTab(days[nextIdx].id);
    setTimeout(() => {
      datesAreaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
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
    <div className="flex flex-col min-h-full flex-1 bg-[#F5F7FA] text-[#1F2638] font-sans pb-24">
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
          {isEditMode ? '병원 상세 수정' : '병원 상세 등록'}
        </h1>
      </div>

      <div className="p-4 flex flex-col gap-4 flex-1 max-w-[480px] mx-auto w-full">
        {/* 안심 경고 배너 (사진 등록 시에만 노출 - 약등록과 동일) */}
        {!isDirectInput && !isEditMode && (
          <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-3.5 text-center shadow-2xs">
            <p className="text-[18px] font-bold text-rose-600 leading-snug flex items-center justify-center gap-1.5">
              <span>⚠</span>
              <span>파란색 글씨는 반드시 확인해주세요</span>
            </p>
          </div>
        )}

        {/* ─── 상단 병원 기본 정보 카드 ───────────────────────────────── */}
        <div className="bg-white border-[1.5px] border-[#E3E8EF] rounded-[24px] p-5 flex flex-col gap-3.5 shadow-sm">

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
                }
              }}
              className={`w-full min-h-[58px] border-[2.5px] rounded-[16px] px-4 py-2 text-[20px] font-extrabold outline-none transition-all ${
                fieldErrors.hospitalName
                  ? 'border-[#E5484D] bg-red-50/30 text-[#1F2638]'
                  : isDirectInput || !normalizedData.hospital_name.value
                  ? 'border-[#CBD5E1] focus:border-[#0D7A68] text-[#1F2638]'
                  : 'border-[#CBD5E1] text-[#2F6FD6]'
              }`}
            />
            {fieldErrors.hospitalName && (
              <span className="text-[14px] font-extrabold text-[#E5484D] px-1">
                {fieldErrors.hospitalName}
              </span>
            )}
          </div>

          {/* 진료과 필드 (직접 입력 모드 vs 사진 등록 모드 분기) */}
          {isDirectInput ? (
            /* 직접 입력 모드: 빠른 선택 6개 + 진료과 직접 입력 필드 */
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <label className="text-[17px] font-extrabold">진료과</label>
                <span className="text-[14px] font-bold text-slate-400">(선택)</span>
              </div>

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

              {/* 진료과 직접 입력 필드 */}
              <input
                ref={customDeptInputRef}
                type="text"
                value={department}
                placeholder="눌러서 직접 입력하세요"
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full min-h-[52px] border-[2px] border-[#CBD5E1] rounded-[16px] px-4 py-2 text-[17px] sm:text-[18px] font-bold outline-none focus:border-[#0D7A68] text-[#1F2638] bg-white transition-all mt-1"
              />
            </div>
          ) : (
            /* 사진 등록 모드 (OCR 분석 후) & 수정 모드: 단일 진료과 입력창 */
            <div className="flex flex-col gap-1.5">
              <label className="text-[17px] font-extrabold">진료과</label>
              <input
                type="text"
                value={department}
                placeholder="비어 있어요"
                onChange={(e) => setDepartment(e.target.value)}
                className={`w-full min-h-[58px] border-[2.5px] rounded-[16px] bg-white px-4 py-2 text-[19px] font-extrabold leading-tight outline-none transition-all ${
                  !department
                    ? 'border-[#CBD5E1] text-[#64748B] font-medium'
                    : 'border-[#CBD5E1] text-[#2F6FD6]'
                }`}
              />
            </div>
          )}
        </div>

        {/* ─── 예약 일정 목록 또는 빈 상태 ───────────────────────────────── */}
        {days.length === 0 ? (
          <div className="bg-white border-[1.5px] border-[#E3E8EF] p-8 rounded-[24px] text-center flex flex-col items-center justify-center gap-3 shadow-sm">
            <p className="font-bold text-[#64748B] text-[18px]">등록된 예약 날짜가 없어요.</p>
            <button
              type="button"
              onClick={handleOpenAddDate}
              className="px-6 py-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-transparent text-slate-700 font-bold text-[17px] transition active:scale-98 cursor-pointer shadow-2xs"
            >
              + 예약 날짜 추가하기
            </button>
          </div>
        ) : !isDirectInput && !isEditMode ? (
          /* ========================================================================= */
          /* 사진 등록 모드 (OCR 분석 후): 테마 카드 컨테이너 + 날짜 캐러셀 네비게이션 */
          /* ========================================================================= */
          (() => {
            const currentDayIdx = days.findIndex((d) => d.id === (activeTab || days[0]?.id));
            const currentDay = days[currentDayIdx >= 0 ? currentDayIdx : 0] || days[0];
            if (!currentDay) return null;

            const theme = DATE_CARD_THEMES[(currentDayIdx >= 0 ? currentDayIdx : 0) % DATE_CARD_THEMES.length];

            return (
              <div className="flex flex-col gap-2.5">
                <div ref={datesAreaRef} className="text-[20px] sm:text-[21px] font-extrabold text-[#1F2638] pt-1 scroll-mt-20">
                  다음 예약 일정
                </div>

                {/* 테마별 색상 카드 컨테이너 */}
                <div className={`rounded-[24px] border ${theme.borderColor} ${theme.containerBg} p-4 sm:p-5 flex flex-col gap-3.5 shadow-xs transition-colors duration-200`}>
                  {/* 상단 날짜 캐러셀: < 12월 28일 (월) > */}
                  <div className={`flex items-center justify-between px-2 pt-1 pb-2 border-b ${theme.headerBorder}`}>
                    <button
                      type="button"
                      onClick={handlePrevDay}
                      className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-black/5 transition cursor-pointer"
                      aria-label="이전 날짜"
                    >
                      <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
                    </button>
                    <div className="text-[19px] sm:text-[20px] font-black text-slate-900 tracking-tight">
                      {currentDay.label}
                    </div>
                    <button
                      type="button"
                      onClick={handleNextDay}
                      className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-black/5 transition cursor-pointer"
                      aria-label="다음 날짜"
                    >
                      <ChevronRight className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>

                  {/* 해당 날짜의 세부 일정 카드들 */}
                  <div className="flex flex-col gap-3">
                    {currentDay.appointments.map((appt, idx) => (
                      <div
                        key={appt.id}
                        ref={(el) => {
                          apptCardRefs.current[appt.id] = el;
                        }}
                        className="rounded-[20px] border border-slate-200/90 bg-white p-4 sm:p-5 flex flex-col gap-3 shadow-2xs"
                      >
                        {/* 상단: 일정 ① + 우측 닫기(X) 버튼 */}
                        <div className="flex items-center justify-between pb-0.5">
                          <span className="px-3 py-1 rounded-xl bg-slate-100 text-slate-900 text-[16px] font-black">
                            일정 {CIRCLE_NUMBERS[idx] || idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteAppointment(currentDay.id, appt.id)}
                            className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                            aria-label="일정 삭제"
                          >
                            <X className="w-5 h-5 stroke-[2.5]" />
                          </button>
                        </div>

                        {/* 시간 필드 */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[16px] font-bold text-slate-800">시간</label>
                          <button
                            type="button"
                            onClick={() =>
                              setTimePickerTarget({
                                dayId: currentDay.id,
                                apptId: appt.id,
                                currentTime: appt.time,
                              })
                            }
                            className="w-full text-left min-h-[54px] border-[2px] border-[#CBD5E1] rounded-[16px] bg-white px-4 py-2 text-[18px] sm:text-[19px] font-extrabold text-[#2F6FD6] hover:border-[#0D7A68] transition cursor-pointer"
                          >
                            {appt.time ? formatTimeKorean(appt.time) : '비어 있어요 (클릭하여 입력)'}
                          </button>
                        </div>

                        {/* 진료/검사 내용 필드 */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[16px] font-bold text-slate-800">진료/검사 내용</label>
                          <input
                            type="text"
                            value={appt.title || ''}
                            placeholder="진료 내용이나 검사 항목을 적어주세요"
                            onChange={(e) =>
                              handleUpdateApptField(currentDay.id, appt.id, 'title', e.target.value)
                            }
                            className="w-full min-h-[54px] border-[2px] border-[#CBD5E1] rounded-[16px] bg-white px-4 py-2 text-[18px] sm:text-[19px] font-extrabold text-[#2F6FD6] outline-none focus:border-[#0D7A68] transition"
                          />
                        </div>

                        {/* 메모 필드 */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[16px] font-bold text-slate-800">메모</label>
                          <input
                            type="text"
                            value={appt.memo || ''}
                            placeholder="눌러서 입력하세요"
                            onChange={(e) =>
                              handleUpdateApptField(currentDay.id, appt.id, 'memo', e.target.value)
                            }
                            className="w-full min-h-[52px] border-[2px] border-[#CBD5E1] rounded-[16px] bg-white px-4 py-2 text-[16px] font-bold text-slate-800 placeholder-slate-400 outline-none focus:border-[#0D7A68] transition"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 주황색 [맞으면 눌러주세요] 버튼 (확인 완료 전까지만 노출, 완료 시 소멸) */}
                  {!allConfirmed && (
                    <button
                      type="button"
                      onClick={() => handleConfirmCurrentDay(currentDay.id)}
                      className="w-full py-4 rounded-2xl bg-[#E86E25] hover:bg-[#D45E17] text-white font-black text-[18px] sm:text-[19px] flex items-center justify-center gap-2 active:scale-98 transition shadow-md shadow-[#E86E25]/25 cursor-pointer mt-1"
                    >
                      <Check className="w-5 h-5 stroke-[3]" />
                      <span>맞으면 눌러주세요</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })()
        ) : isEditMode ? (
          /* ========================================================================= */
          /* 수정 모드 (isEditMode): 연노랑색 카드가 스크롤되어 나타나고 확인 버튼 없음 */
          /* ========================================================================= */
          <div className="flex flex-col gap-4">
            <div ref={datesAreaRef} className="text-[20px] sm:text-[21px] font-extrabold text-[#1F2638] pt-1">
              예약 일정
            </div>

            {/* 날짜별 카드 목록 (스크롤) */}
            {days.map((day, dIdx) => {
              const theme = DATE_CARD_THEMES[dIdx % DATE_CARD_THEMES.length];
              return (
                <div
                  key={day.id}
                  className={`rounded-[24px] border ${theme.borderColor} ${theme.containerBg} p-4 sm:p-5 flex flex-col gap-3.5 shadow-xs`}
                >
                  {/* 상단 날짜 헤더 & 수정/삭제 */}
                  <div className={`flex items-center justify-between px-2 pt-1 pb-2 border-b ${theme.headerBorder}`}>
                    <button
                      type="button"
                      onClick={() => handleOpenEditDate(day.id, day.date)}
                      className="text-[19px] sm:text-[20px] font-black text-slate-900 tracking-tight hover:text-[#0D7A68] transition cursor-pointer text-left flex items-center gap-1.5"
                    >
                      <span>{day.full || day.label}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDay(day.id)}
                      className="text-[13.5px] font-bold text-rose-600 bg-rose-50/90 hover:bg-rose-100 border border-rose-200/90 px-2.5 py-1 rounded-[10px] shadow-2xs transition active:scale-95 cursor-pointer"
                    >
                      날짜 삭제
                    </button>
                  </div>

                {/* 해당 날짜의 세부 일정 카드들 */}
                <div className="flex flex-col gap-3">
                  {day.appointments.map((appt, idx) => (
                    <div
                      key={appt.id}
                      ref={(el) => {
                        apptCardRefs.current[appt.id] = el;
                      }}
                      className="rounded-[20px] border border-slate-200/90 bg-white p-4 sm:p-5 flex flex-col gap-3 shadow-2xs"
                    >
                      {/* 상단: 일정 ① + 우측 닫기(X) 버튼 */}
                      <div className="flex items-center justify-between pb-0.5">
                        <span className="px-3 py-1 rounded-xl bg-slate-100 text-slate-900 text-[16px] font-black">
                          일정 {CIRCLE_NUMBERS[idx] || idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteAppointment(day.id, appt.id)}
                          className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                          aria-label="일정 삭제"
                        >
                          <X className="w-5 h-5 stroke-[2.5]" />
                        </button>
                      </div>

                      {/* 시간 필드 */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[16px] font-bold text-slate-800">시간</label>
                        <button
                          type="button"
                          onClick={() =>
                            setTimePickerTarget({
                              dayId: day.id,
                              apptId: appt.id,
                              currentTime: appt.time,
                            })
                          }
                          className="w-full text-left min-h-[54px] border-[2px] border-[#CBD5E1] rounded-[16px] bg-white px-4 py-2 text-[18px] sm:text-[19px] font-extrabold text-[#2F6FD6] hover:border-[#0D7A68] transition cursor-pointer"
                        >
                          {appt.time ? formatTimeKorean(appt.time) : '비어 있어요 (클릭하여 입력)'}
                        </button>
                      </div>

                      {/* 진료/검사 내용 필드 */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[16px] font-bold text-slate-800">진료/검사 내용</label>
                        <input
                          type="text"
                          value={appt.title || ''}
                          placeholder="진료 내용이나 검사 항목을 적어주세요"
                          onChange={(e) =>
                            handleUpdateApptField(day.id, appt.id, 'title', e.target.value)
                          }
                          className="w-full min-h-[54px] border-[2px] border-[#CBD5E1] rounded-[16px] bg-white px-4 py-2 text-[18px] sm:text-[19px] font-extrabold text-[#2F6FD6] outline-none focus:border-[#0D7A68] transition"
                        />
                      </div>

                      {/* 메모 필드 */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[16px] font-bold text-slate-800">메모</label>
                        <input
                          type="text"
                          value={appt.memo || ''}
                          placeholder="눌러서 입력하세요"
                          onChange={(e) =>
                            handleUpdateApptField(day.id, appt.id, 'memo', e.target.value)
                          }
                          className="w-full min-h-[52px] border-[2px] border-[#CBD5E1] rounded-[16px] bg-white px-4 py-2 text-[16px] font-bold text-slate-800 placeholder-slate-400 outline-none focus:border-[#0D7A68] transition"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* 같은 날 안에 일정 추가하기 버튼 */}
                <button
                  type="button"
                  onClick={() => handleAddAppointment(day.id)}
                  className="w-full min-h-[52px] rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-[16px] active:scale-98 transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                >
                  + [{day.short}]에 일정 추가하기
                </button>
              </div>
            );
          })}
          </div>
        ) : (
          /* ========================================================================= */
          /* 직접 입력 모드 / 수정 모드: 날짜 탭 바 + 전체 일정 폼 */
          /* ========================================================================= */
          <>
            <div ref={datesAreaRef} className="flex justify-between items-center px-1 pt-1">
              <div className="text-[20px] sm:text-[21px] font-extrabold text-[#1F2638]">
                {isDirectInput ? '예약 일정' : '다음 예약 일정'}
              </div>
            </div>

            {/* 날짜 탭 바 + [+ 날짜 추가] 버튼 */}
            <div className="grid grid-cols-3 gap-2 pb-1">
              {days.map((d) => {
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

            {/* 선택된 날짜의 일정 목록 */}
            {(() => {
              const currentDay = days.find((d) => d.id === activeTab) || days[0];
              if (!currentDay) return null;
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

                    {isPastDate && (
                      <div className="text-[14px] font-bold text-[#B4410C] bg-orange-50 border border-orange-200 rounded-xl px-3 py-2">
                        지난 날짜예요. 지난 일정에 저장돼요
                      </div>
                    )}

                    {/* 개별 일정 목록 */}
                    {currentDay.appointments.map((appt, idx) => (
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

                          <button
                            type="button"
                            onClick={() => handleDeleteAppointment(currentDay.id, appt.id)}
                            className="w-11 h-11 flex items-center justify-center text-slate-400 hover:text-red-500 rounded-xl active:bg-red-50 transition cursor-pointer"
                            aria-label="일정 삭제"
                          >
                            <X className="w-6 h-6 stroke-[2.5]" />
                          </button>
                        </div>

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
                          className="w-full text-left min-h-[54px] border-[2.5px] border-[#CBD5E1] rounded-[14px] bg-white px-3.5 py-2 text-[19px] text-[#1F2638] font-extrabold cursor-pointer"
                        >
                          {appt.time ? formatTimeKorean(appt.time) : '비어 있어요 (클릭하여 입력)'}
                        </button>

                        <div className="text-[16px] font-bold text-[#475569]">진료/검사 내용</div>
                        <input
                          type="text"
                          value={appt.title || ''}
                          placeholder="진료 내용이나 검사 항목을 적어주세요 (선택)"
                          onChange={(e) =>
                            handleUpdateApptField(currentDay.id, appt.id, 'title', e.target.value)
                          }
                          className="w-full min-h-[54px] border-[2.5px] border-[#CBD5E1] rounded-[14px] bg-white px-3.5 py-2 text-[18px] text-[#1F2638] font-extrabold outline-none"
                        />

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
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddAppointment(currentDay.id)}
                    className="w-full min-h-[54px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[16px] active:scale-98 transition cursor-pointer flex items-center justify-center gap-1"
                  >
                    + [{currentDay.short}]에 일정 추가하기
                  </button>
                </div>
              );
            })()}
          </>
        )}
      </div>

      {/* ─── 하단 고정 등록 버튼 (약등록과 동일: 모든 일정 확인 시 활성화) ──────────────── */}
      <div className="fixed bottom-4 left-0 right-0 z-30 px-4 pointer-events-none flex justify-center">
        <div className="w-full max-w-[480px]">
          {isEditMode ? (
            <div className="flex items-center gap-2.5 pointer-events-auto w-full">
              <button
                type="button"
                onClick={handleDeleteSchedule}
                className="flex-1 py-4 bg-rose-500 hover:bg-rose-600 text-white rounded-2xl font-black text-[17px] sm:text-[18px] shadow-xl shadow-rose-600/30 ring-2 ring-rose-300 flex items-center justify-center active:scale-98 transition cursor-pointer text-center whitespace-nowrap"
              >
                일정 삭제하기
              </button>
              <button
                type="button"
                onClick={handleFinalSubmit}
                className="flex-1 py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[18px] sm:text-[19px] shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300 flex items-center justify-center gap-1.5 active:scale-98 transition cursor-pointer text-center whitespace-nowrap"
              >
                <Check className="w-5 h-5 stroke-[3]" />
                <span>수정 완료하기</span>
              </button>
            </div>
          ) : isDirectInput ? (
            <button
              type="button"
              onClick={handleFinalSubmit}
              className="pointer-events-auto w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer animate-scale-in"
            >
              <Check className="w-6 h-6 stroke-[3]" />
              <span>병원 등록 완료하기</span>
            </button>
          ) : !allConfirmed ? null : (
            <button
              type="button"
              onClick={handleFinalSubmit}
              className="pointer-events-auto w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer animate-scale-in"
            >
              <Check className="w-6 h-6 stroke-[3]" />
              <span>병원 등록 완료하기</span>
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

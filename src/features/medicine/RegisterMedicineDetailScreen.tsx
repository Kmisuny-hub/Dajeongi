import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  AlertTriangle,
  Plus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
  Search,
  X,
  Loader2,
  Calendar,
} from 'lucide-react';
import { useDajeongStore } from '../../store/dajeongStore';
import { useActiveSenior } from '../../context/ActiveSeniorContext';
import { getEffectiveSeniorId } from '../../services/storageService';
import { MedicineTimeSlot, MedicineItem, MedicinePhotoItem } from '../../types';
import {
  searchDrugsFromApi,
  DrugItem,
  getBriefEffect,
  fetchDayMaxDosageForDrug,
  DayMaxDosageInfo,
} from './drugApiService';
import {
  Slot,
  SLOT_ORDER,
  SLOT_KO,
  ScheduledCard,
  PillLine,
} from '../../components/PillRegister/medPipeline';
import { PipelineExecutionOutput } from '../../components/PillRegister/GeminiOCRService';
import { MedRegisteredScreen } from './components/MedRegisteredScreen';
import { clearMedicineCameraSession } from './RegisterMedicineIntroScreen';
import { preloadCommonAssets } from '../../utils/imagePreloader';

interface RegisterMedicineDetailScreenProps {
  onBackToHome: () => void;
  onBackToIntro?: () => void;
  onComplete?: (slot?: MedicineTimeSlot) => void;
  initialPaperPhotoUrl?: string | null;
  initialPillPhotoUrl?: string | null;
  initialSelectedDrugs?: DrugItem[];
  editingMedicine?: MedicineItem | null;
  initialOcrResult?: PipelineExecutionOutput | null;
}

interface PillItem {
  id: string;
  name: string;
  imageUrl?: string | null;
  entpName?: string | null;
  etcOtcName?: string | null;
}

export interface DrugCardItem {
  id: string;
  name: string;
  imageUrl?: string | null;
  entpName?: string | null;
  etcOtcName?: string | null;
  selectedSlots: MedicineTimeSlot[];
  slotTimes: Record<MedicineTimeSlot, string>;
  timing: MealTiming;
  doseUnit: DoseUnit;
  doseCount: number;
}

const CIRCLE_NUMBERS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

const DEFAULT_SLOT_TIMES: Record<MedicineTimeSlot, string> = {
  MORNING: '08:30',
  LUNCH: '12:30',
  DINNER: '18:30',
  BEDTIME: '21:30',
};

const slotMap: Record<Slot, MedicineTimeSlot> = {
  morning: 'MORNING',
  lunch: 'LUNCH',
  dinner: 'DINNER',
  bedtime: 'BEDTIME',
};

type MealTiming = '식전 30분' | '식후 즉시' | '식후 30분' | '식사 무관';
type DoseUnit = '포' | '정';
type TimingModalTarget =
  | { type: 'card'; cardIndex: number }
  | 'morning'
  | 'syrup'
  | { type: 'ocrCard'; slot: Slot; cardIndex: number }
  | null;
type DoseModalTarget =
  | { type: 'card'; cardIndex: number }
  | 'morning'
  | 'syrup'
  | { type: 'ocrCard'; slot: Slot; cardIndex: number }
  | null;

const SLOT_TIME_ORDER: Record<MedicineTimeSlot, number> = {
  MORNING: 1,
  LUNCH: 2,
  DINNER: 3,
  BEDTIME: 4,
};

// 시간대별 연한 파스텔 배경 및 테두리 색상 테마
const SLOT_THEME: Record<
  Slot,
  {
    containerBg: string;
    borderColor: string;
    headerBorder: string;
  }
> = {
  morning: {
    containerBg: 'bg-[#FFF9EA]',
    borderColor: 'border-[#FFE6A3]',
    headerBorder: 'border-[#FFE6A3]/80',
  },
  lunch: {
    containerBg: 'bg-[#F0FAF2]',
    borderColor: 'border-[#C8EADB]',
    headerBorder: 'border-[#C8EADB]/80',
  },
  dinner: {
    containerBg: 'bg-[#FFF4EC]',
    borderColor: 'border-[#FFD8BF]',
    headerBorder: 'border-[#FFD8BF]/80',
  },
  bedtime: {
    containerBg: 'bg-[#F3F4FD]',
    borderColor: 'border-[#D4D7F8]',
    headerBorder: 'border-[#D4D7F8]/80',
  },
};

const getEarliestTimeSlot = (slots: MedicineTimeSlot[]): MedicineTimeSlot => {
  if (!slots || slots.length === 0) return 'MORNING';
  const sorted = [...slots].sort(
    (a, b) => (SLOT_TIME_ORDER[a] ?? 99) - (SLOT_TIME_ORDER[b] ?? 99)
  );
  return sorted[0];
};

/**
 * 약 이름 기반 복용 단위 자동 판별 함수
 * - 캡슐, 연질캡슐, 정, 서방정, 타블렛 등 고형제 -> '정' (화학명 성분에 '산'이 있더라도 캡슐/정제는 '정')
 * - 시럽, 액, 현탁액, 겔, 과립, 산제(가루약) -> '포'
 */
export const getDoseUnitForDrug = (itemName: string): DoseUnit => {
  if (!itemName) return '정';
  if (/캡슐|연질|경질|정\b|정\(|정제|서방정|장용정|타블렛|환제|필름/i.test(itemName)) {
    return '정';
  }
  if (/시럽|현탁|과립|산제|겔\b|겔제|시럽제|내복액|파우치/i.test(itemName)) {
    return '포';
  }
  if (/액\b|액\(|액제/i.test(itemName)) {
    return '포';
  }
  return '정';
};

const getTodayDate = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

const isSameDay = (d1: Date, d2: Date) => {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

const isYesterday = (d: Date) => {
  const y = getTodayDate();
  y.setDate(y.getDate() - 1);
  return isSameDay(d, y);
};

const formatDateStr = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}/${month}/${day}`;
};

export const RegisterMedicineDetailScreen: React.FC<RegisterMedicineDetailScreenProps> = ({
  onBackToHome,
  onBackToIntro,
  onComplete,
  initialPaperPhotoUrl,
  initialPillPhotoUrl,
  initialSelectedDrugs,
  editingMedicine,
  initialOcrResult,
}) => {
  const effectivePhotoUrl = initialPillPhotoUrl || initialPaperPhotoUrl || null;
  const { senior, role, addMedicines, updateMedicine, deleteMedicine } = useDajeongStore();
  const { activeSeniorId, targetSeniorId } = useActiveSenior();
  const effectiveSeniorId =
    (role === 'SENIOR'
      ? (senior?.id || targetSeniorId || activeSeniorId)
      : (targetSeniorId || activeSeniorId || senior?.id)) ||
    getEffectiveSeniorId() ||
    'senior_01';

  const isEditing = Boolean(editingMedicine);
  const isFromDrugSearch = Boolean(
    (initialSelectedDrugs && initialSelectedDrugs.length > 0) || editingMedicine
  );

  // 상단 입력 정보 (수정 시 약 이름, 약 검색 진입 시 '약 이름', 처방전/카메라 진입 시 '다녀온 병원')
  const [medicineTitle, setMedicineTitle] = useState(() => {
    if (editingMedicine) {
      return editingMedicine.name;
    }
    if (initialSelectedDrugs && initialSelectedDrugs.length > 0) {
      const first = initialSelectedDrugs[0].itemName.split('(')[0].trim();
      return initialSelectedDrugs.length > 1
        ? `${first} 외 ${initialSelectedDrugs.length - 1}개`
        : first;
    }
    if (initialOcrResult?.rawDoc?.hospitalName) {
      return initialOcrResult.rawDoc.hospitalName;
    }
    if (initialOcrResult?.result?.title) {
      return initialOcrResult.result.title;
    }
    return '';
  });
  const [isTitleManuallyEdited, setIsTitleManuallyEdited] = useState(false);

  const [periodStartDate, setPeriodStartDate] = useState<Date>(() => {
    if (initialOcrResult?.result?.period?.start) {
      const normalized = initialOcrResult.result.period.start.replace(/[-.]/g, '/');
      const parsed = new Date(normalized);
      if (!isNaN(parsed.getTime())) {
        return parsed;
      }
    }
    return getTodayDate();
  });
  const [periodDays, setPeriodDays] = useState<number>(() => {
    if (
      initialOcrResult?.result?.period?.days &&
      typeof initialOcrResult.result.period.days === 'number' &&
      initialOcrResult.result.period.days > 0
    ) {
      return initialOcrResult.result.period.days;
    }
    return 3;
  });
  const [isContinuousPeriod, setIsContinuousPeriod] = useState<boolean>(false);
  const [showDirectCalendar, setShowDirectCalendar] = useState<boolean>(false);
  const [calendarViewMonth, setCalendarViewMonth] = useState<Date>(getTodayDate);
  const [calendarSelectState, setCalendarSelectState] = useState<'start' | 'end'>('start');

  // 계산된 복용 종료일
  const calculatedEndDate = useMemo(() => {
    const end = new Date(periodStartDate);
    end.setDate(end.getDate() + periodDays - 1);
    return end;
  }, [periodStartDate, periodDays]);

  const [intakePeriod, setIntakePeriod] = useState(() => {
    // 약 이름 검색하기에서 진입한 경우에만 3일 기본값 적용
    if (isFromDrugSearch) {
      const start = getTodayDate();
      const end = new Date(start);
      end.setDate(end.getDate() + 2);
      return `${formatDateStr(start)} ~ ${formatDateStr(end)} (3일)`;
    }
    // 사진으로 등록하기 진입 시: OCR 추출 결과 반영, 없으면 빈 값 (YYYY/MM/DD 형식)
    if (initialOcrResult?.result?.period) {
      const p = initialOcrResult.result.period;
      const startFormatted = p.start ? p.start.replace(/[-.]/g, '/') : '';
      const endFormatted = p.end ? p.end.replace(/[-.]/g, '/') : '';
      if (startFormatted && endFormatted && p.days) {
        return `${startFormatted} ~ ${endFormatted} (${p.days}일)`;
      }
      if (startFormatted && p.days) {
        const startD = new Date(startFormatted);
        if (!isNaN(startD.getTime())) {
          const endD = new Date(startD);
          endD.setDate(endD.getDate() + p.days - 1);
          return `${startFormatted} ~ ${formatDateStr(endD)} (${p.days}일)`;
        }
        return `${startFormatted} (${p.days}일)`;
      }
    }
    return '';
  });

  // [개발자 C 전담 로직] 4대 탭 (아침, 점심, 저녁, 자기 전) 활성 상태
  const [activeSlotTab, setActiveSlotTab] = useState<Slot>('morning');

  // 시간대 섹션 스크롤 고정용 ref
  const slotSectionRef = useRef<HTMLDivElement>(null);

  // 삭제 이중장치 타겟 상태 (스크롤 도중 오작동 방지)
  interface ItemDeleteTarget {
    type: 'slotCard' | 'slotPill' | 'drugCard' | 'morningPill';
    title?: string;
    slot?: Slot;
    cardIndex?: number;
    pillIndex?: number;
    pillId?: string;
  }
  const [itemDeleteTarget, setItemDeleteTarget] = useState<ItemDeleteTarget | null>(null);

  // [개발자 C 전담 로직] 슬롯별 약 카드 목록 상태
  const [slotCards, setSlotCards] = useState<Record<Slot, ScheduledCard[]>>(() => {
    if (initialOcrResult?.result?.slots) {
      const slotsClone: Record<Slot, ScheduledCard[]> = {
        morning: [...(initialOcrResult.result.slots.morning || [])],
        lunch: [...(initialOcrResult.result.slots.lunch || [])],
        dinner: [...(initialOcrResult.result.slots.dinner || [])],
        bedtime: [...(initialOcrResult.result.slots.bedtime || [])],
      };
      SLOT_ORDER.forEach((s) => {
        slotsClone[s] = slotsClone[s].map((c) => {
          let img = c.imageUrl;
          if (!img && initialOcrResult.images instanceof Map) {
            img = initialOcrResult.images.get(c) || null;
          }
          if (!img && effectivePhotoUrl) {
            img = effectivePhotoUrl;
          }
          return { ...c, imageUrl: img };
        });
      });
      const hasCards = SLOT_ORDER.some((s) => slotsClone[s].length > 0);
      if (!hasCards && !isFromDrugSearch && !isEditing) {
        const defaultCard: ScheduledCard = {
          kind: 'pouch',
          slot: 'morning',
          title: '약국 조제약',
          image: null,
          imageUrl: effectivePhotoUrl || null,
          doseText: '1포',
          timing: '식후 30분',
          pills: [],
          pillCountCheck: null,
          hint: null,
          hintText: null,
          needsCheck: false,
          needsCheckReason: null,
          slotConfidence: 'handwritten',
          drugIds: [],
        };
        slotsClone.morning = [{ ...defaultCard, slot: 'morning' }];
        slotsClone.lunch = [{ ...defaultCard, slot: 'lunch' }];
        slotsClone.dinner = [{ ...defaultCard, slot: 'dinner' }];
      }
      return slotsClone;
    }
    const defaultPouch: ScheduledCard = {
      kind: 'pouch',
      slot: 'morning',
      title: '약국 조제약',
      image: null,
      imageUrl: effectivePhotoUrl || null,
      doseText: '1포',
      timing: '식후 30분',
      pills: [],
      pillCountCheck: null,
      hint: null,
      hintText: null,
      needsCheck: false,
      needsCheckReason: null,
      slotConfidence: 'handwritten',
      drugIds: [],
    };
    return {
      morning: !isFromDrugSearch && !isEditing ? [{ ...defaultPouch, slot: 'morning' }] : [],
      lunch: !isFromDrugSearch && !isEditing ? [{ ...defaultPouch, slot: 'lunch' }] : [],
      dinner: !isFromDrugSearch && !isEditing ? [{ ...defaultPouch, slot: 'dinner' }] : [],
      bedtime: [],
    };
  });

  // OCR 약 카드 알약 추가 타겟
  const [ocrAddingPillTarget, setOcrAddingPillTarget] = useState<{
    slot: Slot;
    cardIndex: number;
  } | null>(null);

  // 복용 시점 (아침, 점심, 저녁, 자기 전 - 중복 선택 및 맞춤 시각 설정)
  const [selectedSlots, setSelectedSlots] = useState<MedicineTimeSlot[]>(() => {
    if (editingMedicine) {
      return [editingMedicine.timeSlot];
    }
    return ['MORNING'];
  });
  const [slotTimes, setSlotTimes] = useState<Record<MedicineTimeSlot, string>>(() => {
    const defaults = {
      MORNING: '08:30',
      LUNCH: '12:30',
      DINNER: '18:30',
      BEDTIME: '21:30',
    };
    if (editingMedicine) {
      return {
        ...defaults,
        [editingMedicine.timeSlot]:
          editingMedicine.scheduledTime || defaults[editingMedicine.timeSlot],
      };
    }
    return defaults;
  });
  const [showSlotModal, setShowSlotModal] = useState<boolean>(false);

  // 모달 내부 임시 상태 (취소 시 롤백)
  const [draftSelectedSlots, setDraftSelectedSlots] = useState<MedicineTimeSlot[]>(() => {
    if (editingMedicine) return [editingMedicine.timeSlot];
    return ['MORNING'];
  });
  const [draftSlotTimes, setDraftSlotTimes] = useState<Record<MedicineTimeSlot, string>>({
    MORNING: '08:30',
    LUNCH: '12:30',
    DINNER: '18:30',
    BEDTIME: '21:30',
  });
  const [editingSlotForTime, setEditingSlotForTime] = useState<MedicineTimeSlot>(() => {
    if (editingMedicine) return editingMedicine.timeSlot;
    return 'MORNING';
  });
  const [hourInputStr, setHourInputStr] = useState<string>('8');
  const [minuteInputStr, setMinuteInputStr] = useState<string>('30');

  // 약 ① 소론도정 외 알약 목록 (수정 모드 / 검색된 약 / 기본값)
  const [morningPills, setMorningPills] = useState<PillItem[]>(() => {
    if (editingMedicine && editingMedicine.pills && editingMedicine.pills.length > 0) {
      return editingMedicine.pills.map((pillStr, idx) => {
        const cleanName = pillStr.replace(/\s*\d+정.*$/, '').trim() || pillStr;
        return {
          id: String(idx + 1),
          name: cleanName,
          imageUrl: idx === 0 && editingMedicine.imageUrl ? editingMedicine.imageUrl : null,
        };
      });
    }
    if (initialSelectedDrugs && initialSelectedDrugs.length > 0) {
      return initialSelectedDrugs.map((d, idx) => ({
        id: String(d.itemSeq || idx + 1),
        name: d.itemName,
        imageUrl: d.itemImage || null,
        entpName: d.entpName || null,
        etcOtcName: d.etcOtcName || null,
      }));
    }
    return [];
  });

  // 약 ① 복용 옵션
  const [morningTiming, setMorningTiming] = useState<MealTiming>(() => {
    if (editingMedicine?.precautions) {
      if (editingMedicine.precautions.includes('식전 30분')) return '식전 30분';
      if (editingMedicine.precautions.includes('식후 즉시')) return '식후 즉시';
      if (editingMedicine.precautions.includes('식후 30분')) return '식후 30분';
      if (editingMedicine.precautions.includes('식사 무관')) return '식사 무관';
    }
    return '식후 30분';
  });
  const [morningDoseUnit, setMorningDoseUnit] = useState<DoseUnit>(() => {
    if (editingMedicine?.dosageText) {
      if (editingMedicine.dosageText.includes('정')) return '정';
      if (editingMedicine.dosageText.includes('포')) return '포';
    }
    const targetName =
      (initialSelectedDrugs && initialSelectedDrugs[0]?.itemName) ||
      editingMedicine?.name ||
      '';
    return getDoseUnitForDrug(targetName);
  });
  const [morningDoseCount, setMorningDoseCount] = useState<number>(() => {
    if (editingMedicine?.dosageText) {
      const match = editingMedicine.dosageText.match(/(\d+)/);
      if (match) return parseInt(match[1], 10) || 1;
    }
    return 1;
  });

  // 약 ② 시네츄라시럽 복용 옵션
  const [syrupTiming, setSyrupTiming] = useState<MealTiming>('식사 무관');
  const [syrupDoseUnit, setSyrupDoseUnit] = useState<DoseUnit>('포');
  const [syrupDoseCount, setSyrupDoseCount] = useState<number>(1);

  // 약 검색 진입 시 각 약별 개별 카드 상태 (2개 이상의 약 등록 시 각각 분리)
  const [drugCards, setDrugCards] = useState<DrugCardItem[]>(() => {
    if (initialSelectedDrugs && initialSelectedDrugs.length > 0) {
      return initialSelectedDrugs.map((d, idx) => {
        const doseUnit = getDoseUnitForDrug(d.itemName);
        return {
          id: String(d.itemSeq || idx + 1),
          name: d.itemName,
          imageUrl: d.itemImage || null,
          entpName: d.entpName || null,
          etcOtcName: d.etcOtcName || null,
          selectedSlots: ['MORNING'],
          slotTimes: {
            MORNING: '08:30',
            LUNCH: '12:30',
            DINNER: '18:30',
            BEDTIME: '21:30',
          },
          timing: '식후 30분',
          doseUnit,
          doseCount: 1,
        };
      });
    }
    return [];
  });

  // 완료 화면 캐릭터 이미지 사전 프리로드
  useEffect(() => {
    preloadCommonAssets();
  }, []);

  // 약 검색 진입 시 약 카드 추가/삭제에 따라 상단 '약 이름' 자동 동기화 (예: 총 N개 등록 시 'OO 외 (N-1)개')
  useEffect(() => {
    if (isFromDrugSearch && !isEditing && !isTitleManuallyEdited && drugCards.length > 0) {
      const first = drugCards[0].name.split('(')[0].trim();
      const newTitle =
        drugCards.length > 1 ? `${first} 외 ${drugCards.length - 1}개` : first;
      setMedicineTitle(newTitle);
    }
  }, [drugCards, isFromDrugSearch, isEditing, isTitleManuallyEdited]);

  const [activeCardIndexForSlot, setActiveCardIndexForSlot] = useState<number | null>(null);

  // 모달 상태
  const [timingModalTarget, setTimingModalTarget] = useState<TimingModalTarget>(null);
  const [doseModalTarget, setDoseModalTarget] = useState<DoseModalTarget>(null);
  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [showAddPillModal, setShowAddPillModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);

  // 수정 모드 변경 감지를 위한 초기 스냅샷
  const [initialSnapshot] = useState(() => {
    if (!editingMedicine) return null;
    const initPills = (editingMedicine.pills || []).map((p) =>
      p.replace(/\s*\d+정.*$/, '').trim()
    );
    let initTiming: MealTiming = '식후 30분';
    if (editingMedicine.precautions) {
      if (editingMedicine.precautions.includes('식전 30분')) initTiming = '식전 30분';
      else if (editingMedicine.precautions.includes('식후 즉시')) initTiming = '식후 즉시';
      else if (editingMedicine.precautions.includes('식후 30분')) initTiming = '식후 30분';
      else if (editingMedicine.precautions.includes('식사 무관')) initTiming = '식사 무관';
    }
    let initDoseUnit: DoseUnit = '정';
    if (editingMedicine.dosageText?.includes('포')) initDoseUnit = '포';
    else if (editingMedicine.dosageText?.includes('정')) initDoseUnit = '정';
    else initDoseUnit = getDoseUnitForDrug(editingMedicine.name || '');
    let initDoseCount = 1;
    if (editingMedicine.dosageText) {
      const m = editingMedicine.dosageText.match(/(\d+)/);
      if (m) initDoseCount = parseInt(m[1], 10) || 1;
    }

    return {
      title: editingMedicine.name || '',
      pills: initPills,
      timeSlot: editingMedicine.timeSlot,
      scheduledTime: editingMedicine.scheduledTime || '08:30',
      timing: initTiming,
      doseUnit: initDoseUnit,
      doseCount: initDoseCount,
      periodDays: 3,
    };
  });

  // 각 필드별 변경 여부 감지 (수정 모드일 때만 적용)
  const isTitleModified = Boolean(
    isEditing && initialSnapshot && medicineTitle.trim() !== initialSnapshot.title.trim()
  );

  const isPeriodModified = Boolean(
    isEditing && initialSnapshot && periodDays !== initialSnapshot.periodDays
  );

  const isPillsModified = Boolean(
    isEditing &&
      initialSnapshot &&
      (morningPills.length !== initialSnapshot.pills.length ||
        morningPills.some((p, idx) => p.name.trim() !== (initialSnapshot.pills[idx] || '').trim()))
  );

  const isSlotModified = Boolean(
    isEditing &&
      initialSnapshot &&
      (selectedSlots.length !== 1 ||
        selectedSlots[0] !== initialSnapshot.timeSlot ||
        slotTimes[selectedSlots[0]] !== initialSnapshot.scheduledTime)
  );

  const isTimingModified = Boolean(
    isEditing && initialSnapshot && morningTiming !== initialSnapshot.timing
  );

  const isDoseModified = Boolean(
    isEditing &&
      initialSnapshot &&
      (morningDoseCount !== initialSnapshot.doseCount ||
        morningDoseUnit !== initialSnapshot.doseUnit)
  );

  // 공공데이터 API 약 검색 모달 상태
  const [drugSearchQuery, setDrugSearchQuery] = useState('');
  const [debouncedDrugQuery, setDebouncedDrugQuery] = useState('');
  const [drugSearchResults, setDrugSearchResults] = useState<DrugItem[]>([]);
  const [isSearchingDrug, setIsSearchingDrug] = useState(false);

  // 식약처 1일 최대투여량 안전 기준 리스트
  const [safetyDosageList, setSafetyDosageList] = useState<
    Array<{ drugName: string; info: DayMaxDosageInfo }>
  >([]);

  // 사용자가 탭으로 선택한 메인 사진 URL
  const [selectedPillPhoto, setSelectedPillPhoto] = useState<string | null>(null);

  // 공공데이터 사진이 있는 알약 목록
  const pillsWithImages = useMemo(() => {
    return morningPills.filter((p) => Boolean(p.imageUrl));
  }, [morningPills]);

  // 상단 카드에 표출할 사진 URL 결정 (선택 탭 -> 공공데이터 알약 사진 -> 촬영 사진 -> null)
  const displayPhotoUrl = useMemo(() => {
    if (selectedPillPhoto) return selectedPillPhoto;
    if (pillsWithImages.length > 0 && pillsWithImages[0].imageUrl) {
      return pillsWithImages[0].imageUrl;
    }
    if (effectivePhotoUrl) return effectivePhotoUrl;
    return null;
  }, [selectedPillPhoto, effectivePhotoUrl, pillsWithImages]);

  const isPublicDataPhoto = useMemo(() => {
    if (effectivePhotoUrl && displayPhotoUrl === effectivePhotoUrl) return false;
    return Boolean(displayPhotoUrl && (displayPhotoUrl.startsWith('http') || displayPhotoUrl.includes('nedrug')));
  }, [effectivePhotoUrl, displayPhotoUrl]);

  // morningPills / drugCards / slotCards 변경 시 각 약의 1일 최대투여량 안전 기준 자동 조회
  useEffect(() => {
    let isCancelled = false;
    const fetchDosages = async () => {
      const targets =
        isFromDrugSearch && !isEditing
          ? drugCards.map((c) => c.name)
          : isEditing
          ? morningPills.map((p) => p.name)
          : Array.from(
              new Set(
                Object.values(slotCards).flatMap((cards) =>
                  cards.flatMap((c) => (c.pills || []).map((p) => p.name))
                )
              )
            );
      const results: Array<{ drugName: string; info: DayMaxDosageInfo }> = [];
      for (const drugName of targets) {
        try {
          const info = await fetchDayMaxDosageForDrug(drugName);
          if (info && !isCancelled) {
            results.push({ drugName, info });
          }
        } catch (e) {
          console.warn('Dosage fetch failed for', drugName, e);
        }
      }
      if (!isCancelled) {
        setSafetyDosageList(results);
      }
    };

    fetchDosages();
    return () => {
      isCancelled = true;
    };
  }, [morningPills, drugCards, isFromDrugSearch, isEditing, slotCards]);

  // 달력 렌더링을 위한 월별 날짜 생성
  const calendarDays = useMemo(() => {
    const year = calendarViewMonth.getFullYear();
    const month = calendarViewMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay(); // 0(일) ~ 6(토)
    const lastDate = new Date(year, month + 1, 0).getDate();

    const days: Array<{ date: Date; isCurrentMonth: boolean }> = [];
    const prevMonthLastDate = new Date(year, month, 0).getDate();
    for (let i = firstDay - 1; i >= 0; i--) {
      days.push({
        date: new Date(year, month - 1, prevMonthLastDate - i),
        isCurrentMonth: false,
      });
    }
    for (let d = 1; d <= lastDate; d++) {
      days.push({
        date: new Date(year, month, d),
        isCurrentMonth: true,
      });
    }
    const remaining = 35 - days.length;
    for (let d = 1; d <= remaining && remaining > 0; d++) {
      days.push({
        date: new Date(year, month + 1, d),
        isCurrentMonth: false,
      });
    }
    return days;
  }, [calendarViewMonth]);

  // 달력 날짜 클릭 핸들러 (시작일 & 종료일 범위 선택)
  const handleCalendarDateClick = (clicked: Date) => {
    setIsContinuousPeriod(false);
    const clickedClean = new Date(clicked.getFullYear(), clicked.getMonth(), clicked.getDate());
    if (calendarSelectState === 'start' || clickedClean < periodStartDate) {
      setPeriodStartDate(clickedClean);
      setCalendarSelectState('end');
    } else {
      const diffMs = clickedClean.getTime() - periodStartDate.getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1;
      setPeriodDays(Math.max(1, diffDays));
      setCalendarSelectState('start');
    }
  };

  // 약 검색 디바운스
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedDrugQuery(drugSearchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [drugSearchQuery]);

  // 공공데이터포털 e약은요 API 호출
  useEffect(() => {
    if (!debouncedDrugQuery) {
      setDrugSearchResults([]);
      setIsSearchingDrug(false);
      return;
    }

    let isCancelled = false;
    setIsSearchingDrug(true);

    searchDrugsFromApi(debouncedDrugQuery, 10)
      .then((res) => {
        if (!isCancelled) {
          setDrugSearchResults(res.items);
          setIsSearchingDrug(false);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.error('API Error in detail:', err);
          setIsSearchingDrug(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [debouncedDrugQuery]);

  // 알약 삭제 핸들러 (사용자 피드백 반영: 버튼 크기 확대)
  const handleDeletePill = (id: string) => {
    setMorningPills((prev) => prev.filter((p) => p.id !== id));
  };

  // 약 검색 모드 카드 삭제 핸들러
  const handleDeleteDrugCard = (index: number) => {
    setDrugCards((prev) => prev.filter((_, idx) => idx !== index));
  };

  // 알약 추가 핸들러 (API 검색 결과 또는 직접 입력)
  const handleSelectDrugToAdd = (drugName: string, drugItem?: DrugItem) => {
    if (!drugName.trim()) return;
    const name = drugName.trim();
    const doseUnit = getDoseUnitForDrug(name);

    if (ocrAddingPillTarget) {
      const { slot, cardIndex } = ocrAddingPillTarget;
      setSlotCards((prev) => {
        const nextSlot = [...(prev[slot] || [])];
        const card = nextSlot[cardIndex];
        if (!card) return prev;
        const newPillLine: PillLine = {
          drugId: `pill_add_${Date.now()}`,
          name,
          doseText: `1${doseUnit}`,
        };
        nextSlot[cardIndex] = {
          ...card,
          pills: [...(card.pills || []), newPillLine],
        };
        return { ...prev, [slot]: nextSlot };
      });
      setOcrAddingPillTarget(null);
      setDrugSearchQuery('');
      setDrugSearchResults([]);
      setShowAddPillModal(false);
      return;
    }

    const newPill = {
      id: drugItem?.itemSeq || Date.now().toString(),
      name,
      imageUrl: drugItem?.itemImage || null,
      entpName: drugItem?.entpName || null,
      etcOtcName: drugItem?.etcOtcName || null,
    };
    setMorningPills((prev) => [...prev, newPill]);

    if (isFromDrugSearch && !isEditing) {
      const newCard: DrugCardItem = {
        id: drugItem?.itemSeq || Date.now().toString(),
        name,
        imageUrl: drugItem?.itemImage || null,
        entpName: drugItem?.entpName || null,
        etcOtcName: drugItem?.etcOtcName || null,
        selectedSlots: ['MORNING'],
        slotTimes: {
          MORNING: '08:30',
          LUNCH: '12:30',
          DINNER: '18:30',
          BEDTIME: '21:30',
        },
        timing: '식후 30분',
        doseUnit,
        doseCount: 1,
      };
      setDrugCards((prev) => [...prev, newCard]);
    }

    if (drugItem?.itemImage && !selectedPillPhoto) {
      setSelectedPillPhoto(drugItem.itemImage);
    }
    setDrugSearchQuery('');
    setDrugSearchResults([]);
    setShowAddPillModal(false);
  };

  // 약포지 대표 제목 생성 함수 (예: 소론도정 외 2개)
  const getPouchDisplayName = (card: ScheduledCard): string => {
    if (!card.pills || card.pills.length === 0) return card.title || '약국 조제약';
    if (card.pills.length === 1) return card.pills[0].name;
    return `${card.pills[0].name} 외 ${card.pills.length - 1}개`;
  };

  // 슬롯별 약 카드의 알약 삭제 핸들러
  const handleRemovePillFromSlotCard = (slot: Slot, cardIndex: number, pillIndex: number) => {
    setSlotCards((prev) => {
      const nextSlot = [...(prev[slot] || [])];
      const card = nextSlot[cardIndex];
      if (!card || !card.pills) return prev;
      const nextPills = card.pills.filter((_, idx) => idx !== pillIndex);
      nextSlot[cardIndex] = { ...card, pills: nextPills };
      return { ...prev, [slot]: nextSlot };
    });
  };

  // 슬롯별 약 카드의 알약 명칭 인라인 수정 핸들러
  const handlePillNameChangeInSlot = (
    slot: Slot,
    cardIndex: number,
    pillIndex: number,
    newName: string
  ) => {
    setSlotCards((prev) => {
      const nextSlot = [...(prev[slot] || [])];
      const card = nextSlot[cardIndex];
      if (!card || !card.pills || !card.pills[pillIndex]) return prev;
      const nextPills = [...card.pills];
      nextPills[pillIndex] = { ...nextPills[pillIndex], name: newName };
      nextSlot[cardIndex] = { ...card, pills: nextPills };
      return { ...prev, [slot]: nextSlot };
    });
  };

  // 슬롯별 약 카드 삭제 핸들러
  const handleDeleteSlotCard = (slot: Slot, cardIndex: number) => {
    setSlotCards((prev) => ({
      ...prev,
      [slot]: (prev[slot] || []).filter((_, idx) => idx !== cardIndex),
    }));
  };

  // 등록된 약이 있는 슬롯 목록 (아침, 점심, 저녁, 자기 전 순서)
  const slotsWithMeds = useMemo(() => {
    const filtered = SLOT_ORDER.filter((s) => (slotCards[s] || []).length > 0);
    return filtered.length > 0 ? filtered : (['morning'] as Slot[]);
  }, [slotCards]);

  // [맞으면 눌러주세요] 확인 완료된 슬롯 목록
  const [confirmedSlots, setConfirmedSlots] = useState<Slot[]>([]);

  // activeSlotTab이 등록된 약이 있는 슬롯 중 하나가 되도록 자동 유지
  useEffect(() => {
    if (slotsWithMeds.length > 0 && !slotsWithMeds.includes(activeSlotTab)) {
      setActiveSlotTab(slotsWithMeds[0]);
    }
  }, [slotsWithMeds, activeSlotTab]);

  // 등록된 약이 있는 모든 슬롯의 [맞으면 눌러주세요] 확인 완료 여부
  const allSlotsConfirmed = useMemo(() => {
    return slotsWithMeds.length > 0 && slotsWithMeds.every((s) => confirmedSlots.includes(s));
  }, [slotsWithMeds, confirmedSlots]);

  // 슬롯별 시간 변경 모달 열기 핸들러 (버튼식 시간 변경)
  const handleOpenTimeModalForSlot = (slot: Slot) => {
    const medSlot = slotMap[slot];
    setActiveCardIndexForSlot(null);
    setDraftSelectedSlots([medSlot]);
    setDraftSlotTimes({ ...slotTimes });
    setEditingSlotForTime(medSlot);
    const timeStr = slotTimes[medSlot] || DEFAULT_SLOT_TIMES[medSlot] || '08:30';
    const [h24, m24] = timeStr.split(':').map((v) => parseInt(v, 10) || 0);
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    setHourInputStr(String(h12));
    setMinuteInputStr(String(m24).padStart(2, '0'));
    setShowSlotModal(true);
  };

  // [맞으면 눌러주세요] 클릭 핸들러: 현재 슬롯 확인 처리 후 등록된 약이 있는 다음 시간대로 순차 이동
  const handleConfirmCurrentSlot = () => {
    const newConfirmed = Array.from(new Set([...confirmedSlots, activeSlotTab]));
    setConfirmedSlots(newConfirmed);

    const currentIndex = slotsWithMeds.indexOf(activeSlotTab);
    if (currentIndex >= 0 && currentIndex < slotsWithMeds.length - 1) {
      const nextSlot = slotsWithMeds[currentIndex + 1];
      setActiveSlotTab(nextSlot);
      setTimeout(() => {
        slotSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  // 삭제 이중장치 확인 실행 핸들러 (스크롤 중 오작동 방지)
  const handleConfirmItemDelete = () => {
    if (!itemDeleteTarget) return;

    if (itemDeleteTarget.type === 'slotCard' && itemDeleteTarget.slot && itemDeleteTarget.cardIndex !== undefined) {
      handleDeleteSlotCard(itemDeleteTarget.slot, itemDeleteTarget.cardIndex);
    } else if (
      itemDeleteTarget.type === 'slotPill' &&
      itemDeleteTarget.slot &&
      itemDeleteTarget.cardIndex !== undefined &&
      itemDeleteTarget.pillIndex !== undefined
    ) {
      handleRemovePillFromSlotCard(itemDeleteTarget.slot, itemDeleteTarget.cardIndex, itemDeleteTarget.pillIndex);
    } else if (itemDeleteTarget.type === 'drugCard' && itemDeleteTarget.cardIndex !== undefined) {
      handleDeleteDrugCard(itemDeleteTarget.cardIndex);
    } else if (itemDeleteTarget.type === 'morningPill' && itemDeleteTarget.pillId) {
      handleDeletePill(itemDeleteTarget.pillId);
    }

    setItemDeleteTarget(null);
  };

  const handleOpenTimingModalForOcrCard = (cardIdx: number) => {
    setTimingModalTarget({
      type: 'ocrCard',
      slot: activeSlotTab,
      cardIndex: cardIdx,
    });
  };

  const handleOpenDoseModalForOcrCard = (cardIdx: number) => {
    setDoseModalTarget({
      type: 'ocrCard',
      slot: activeSlotTab,
      cardIndex: cardIdx,
    });
  };

  // 복용 기간 저장 핸들러
  const handleSavePeriod = () => {
    const startStr = formatDateStr(periodStartDate);
    const endStr = formatDateStr(calculatedEndDate);
    if (isContinuousPeriod) {
      setIntakePeriod(`${startStr} ~ 계속 복용`);
    } else {
      setIntakePeriod(`${startStr} ~ ${endStr} (${periodDays}일)`);
    }
    setShowPeriodModal(false);
  };

  // 슬롯 표출 라벨 (예: '아침', '아침·저녁', '아침 외 1', '하루 4번')
  const getSlotsLabel = () => {
    const map: Record<MedicineTimeSlot, string> = {
      MORNING: '아침',
      LUNCH: '점심',
      DINNER: '저녁',
      BEDTIME: '자기 전',
    };
    const order: MedicineTimeSlot[] = ['MORNING', 'LUNCH', 'DINNER', 'BEDTIME'];
    const sorted = order.filter((s) => selectedSlots.includes(s));
    if (sorted.length === 0) return '아침';
    if (sorted.length === 1) return map[sorted[0]];
    if (sorted.length === 4) return '하루 4번';
    if (sorted.length === 2) return `${map[sorted[0]]}·${map[sorted[1]]}`;
    return `${map[sorted[0]]} 외 ${sorted.length - 1}`;
  };

  // 특정 약 카드의 슬롯 표출 라벨
  const getCardSlotsLabel = (card: DrugCardItem) => {
    const map: Record<MedicineTimeSlot, string> = {
      MORNING: '아침',
      LUNCH: '점심',
      DINNER: '저녁',
      BEDTIME: '자기 전',
    };
    const order: MedicineTimeSlot[] = ['MORNING', 'LUNCH', 'DINNER', 'BEDTIME'];
    const sorted = order.filter((s) => card.selectedSlots.includes(s));
    if (sorted.length === 0) return '아침';
    if (sorted.length === 1) return map[sorted[0]];
    if (sorted.length === 4) return '하루 4번';
    if (sorted.length === 2) return `${map[sorted[0]]}·${map[sorted[1]]}`;
    return `${map[sorted[0]]} 외 ${sorted.length - 1}`;
  };

  // 모달 열기 시 현재 설정값을 draft로 복사
  const handleOpenSlotModal = () => {
    setActiveCardIndexForSlot(null);
    setDraftSelectedSlots([...selectedSlots]);
    setDraftSlotTimes({ ...slotTimes });
    const firstSlot = selectedSlots[0] || 'MORNING';
    setEditingSlotForTime(firstSlot);
    const timeStr = slotTimes[firstSlot] || '08:30';
    const [h24, m24] = timeStr.split(':').map((v) => parseInt(v, 10) || 0);
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    setHourInputStr(String(h12));
    setMinuteInputStr(String(m24).padStart(2, '0'));
    setShowSlotModal(true);
  };

  // 개별 약 카드 전용 복용 시간 설정 모달 열기
  const handleOpenSlotModalForCard = (idx: number) => {
    setActiveCardIndexForSlot(idx);
    const card = drugCards[idx];
    if (!card) return;
    setDraftSelectedSlots([...card.selectedSlots]);
    setDraftSlotTimes({ ...card.slotTimes });
    const firstSlot = card.selectedSlots[0] || 'MORNING';
    setEditingSlotForTime(firstSlot);
    const timeStr = card.slotTimes[firstSlot] || '08:30';
    const [h24, m24] = timeStr.split(':').map((v) => parseInt(v, 10) || 0);
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    setHourInputStr(String(h12));
    setMinuteInputStr(String(m24).padStart(2, '0'));
    setShowSlotModal(true);
  };

  // 슬롯 전환 시 시/분 인풋 동기화
  const syncTimeInputsForSlot = (slot: MedicineTimeSlot, times: Record<MedicineTimeSlot, string>) => {
    const timeStr = times[slot] || '08:30';
    const [h24, m24] = timeStr.split(':').map((v) => parseInt(v, 10) || 0);
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    setHourInputStr(String(h12));
    setMinuteInputStr(String(m24).padStart(2, '0'));
  };

  // 슬롯 칩 클릭 핸들러 (1번만 눌러도 선택/해제 토글)
  const handleToggleSlot = (slotKey: MedicineTimeSlot) => {
    const isAlreadySelected = draftSelectedSlots.includes(slotKey);
    if (!isAlreadySelected) {
      // 선택 추가 및 해당 슬롯 시간 편집 활성화
      const next = [...draftSelectedSlots, slotKey];
      setDraftSelectedSlots(next);
      setEditingSlotForTime(slotKey);
      syncTimeInputsForSlot(slotKey, draftSlotTimes);
    } else {
      // 이미 선택된 경우: 1번만 눌러도 즉시 선택 해제 (최소 1개 슬롯은 유지)
      if (draftSelectedSlots.length > 1) {
        const next = draftSelectedSlots.filter((s) => s !== slotKey);
        setDraftSelectedSlots(next);
        const nextEditing = next.includes(editingSlotForTime) ? editingSlotForTime : next[0];
        setEditingSlotForTime(nextEditing);
        syncTimeInputsForSlot(nextEditing, draftSlotTimes);
      }
    }
  };

  // 현재 편집 중인 슬롯의 24시간제 변환 값
  const currentEditingTimeStr = draftSlotTimes[editingSlotForTime] || '08:30';
  const [editingH24, editingM24] = currentEditingTimeStr.split(':').map((v) => parseInt(v, 10) || 0);
  const isPm = editingH24 >= 12;

  const updateCurrentSlotTime = (newIsPm: boolean, newH12: number, newM: number) => {
    const clampedH = Math.max(1, Math.min(12, newH12));
    const clampedM = Math.max(0, Math.min(59, newM));
    let h24 = clampedH;
    if (newIsPm) {
      h24 = clampedH === 12 ? 12 : clampedH + 12;
    } else {
      h24 = clampedH === 12 ? 0 : clampedH;
    }
    const formatted = `${String(h24).padStart(2, '0')}:${String(clampedM).padStart(2, '0')}`;
    setDraftSlotTimes((prev) => ({
      ...prev,
      [editingSlotForTime]: formatted,
    }));
  };

  const handleToggleAmPm = (targetPm: boolean) => {
    const h12 = parseInt(hourInputStr, 10) || (editingH24 % 12 === 0 ? 12 : editingH24 % 12);
    const m = parseInt(minuteInputStr, 10) || editingM24;
    updateCurrentSlotTime(targetPm, h12, m);
  };

  const handleHourChange = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '');
    setHourInputStr(clean);
    if (clean) {
      const num = parseInt(clean, 10);
      if (num >= 1 && num <= 12) {
        const m = parseInt(minuteInputStr, 10) || editingM24;
        updateCurrentSlotTime(isPm, num, m);
      }
    }
  };

  const handleHourBlur = () => {
    let num = parseInt(hourInputStr, 10);
    if (isNaN(num) || num < 1) num = 12;
    if (num > 12) num = 12;
    setHourInputStr(String(num));
    const m = parseInt(minuteInputStr, 10) || editingM24;
    updateCurrentSlotTime(isPm, num, m);
  };

  const handleMinuteChange = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '');
    setMinuteInputStr(clean);
    if (clean) {
      const num = parseInt(clean, 10);
      if (num >= 0 && num <= 59) {
        const h12 = parseInt(hourInputStr, 10) || (editingH24 % 12 === 0 ? 12 : editingH24 % 12);
        updateCurrentSlotTime(isPm, h12, num);
      }
    }
  };

  const handleMinuteBlur = () => {
    let num = parseInt(minuteInputStr, 10);
    if (isNaN(num) || num < 0) num = 0;
    if (num > 59) num = 59;
    setMinuteInputStr(String(num).padStart(2, '0'));
    const h12 = parseInt(hourInputStr, 10) || (editingH24 % 12 === 0 ? 12 : editingH24 % 12);
    updateCurrentSlotTime(isPm, h12, num);
  };

  // 약 삭제 핸들러 (수정 모드 시)
  const handleDeleteMedicine = () => {
    if (!editingMedicine) return;
    setShowDeleteConfirmModal(true);
  };

  const handleConfirmDelete = () => {
    if (!editingMedicine) return;
    deleteMedicine(editingMedicine.id);
    setShowDeleteConfirmModal(false);
    if (onComplete) {
      onComplete(editingMedicine.timeSlot);
    } else if (onBackToIntro) {
      onBackToIntro();
    } else {
      onBackToHome();
    }
  };

  // 등록 및 수정 완료 핸들러 (스토어에 반영 후 오늘 먹을 약 화면으로 이동)
  const handleCompleteRegistration = () => {
    const formatDateToYMD = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const startDateStr = formatDateToYMD(periodStartDate);
    const endDateStr = isContinuousPeriod ? '계속 복용' : formatDateToYMD(calculatedEndDate);
    const intakePeriodStr = isContinuousPeriod
      ? `${formatDateStr(periodStartDate)} ~ 계속 복용`
      : `${formatDateStr(periodStartDate)} ~ ${formatDateStr(calculatedEndDate)} (${periodDays}일)`;
    const durationDaysVal = isContinuousPeriod ? undefined : periodDays;

    // 약 검색으로 개별 약 카드들이 등록되는 경우: 각 카드별 설정에 따라 독립적으로 복약 일정 생성
    if (isFromDrugSearch && !isEditing && drugCards.length > 0) {
      const allItemsToRegister = drugCards.flatMap((card) => {
        const medName = card.name.split('(')[0].trim() || card.name;
        const cardImg = card.imageUrl || initialPillPhotoUrl || displayPhotoUrl || '';
        const photoItems: MedicinePhotoItem[] = [];
        if (cardImg) {
          photoItems.push({
            imageUrl: cardImg,
            dosageText: `${card.doseCount}${card.doseUnit} (${medName})`,
          });
        }

        return card.selectedSlots.map((slot) => ({
          seniorId: effectiveSeniorId,
          name: medName,
          hospitalName: '',
          timeSlot: slot,
          scheduledTime:
            card.slotTimes[slot] ||
            (slot === 'MORNING'
              ? '08:30'
              : slot === 'LUNCH'
              ? '12:30'
              : slot === 'DINNER'
              ? '18:30'
              : '21:30'),
          isTaken: false,
          pills: [`${card.name} 1${card.doseUnit}`],
          dosageText: `${card.doseCount}${card.doseUnit} (${medName})`,
          photoItems,
          precautions: `${card.timing} 복용, 충분한 물과 함께 섭취하세요.`,
          imageUrl: cardImg || undefined,
          registeredBy: role,
          startDate: startDateStr,
          endDate: endDateStr,
          intakePeriod: intakePeriodStr,
          durationDays: durationDaysVal,
        }));
      });

      addMedicines(allItemsToRegister);
      setShowSuccessModal(true);
      return;
    }

    // [개발자 C 전담 로직] 사진으로 등록하기 진입 시: 4대 시간대별 slotCards 기반 등록
    if (!isFromDrugSearch && !isEditing) {
      const slotMap: Record<Slot, MedicineTimeSlot> = {
        morning: 'MORNING',
        lunch: 'LUNCH',
        dinner: 'DINNER',
        bedtime: 'BEDTIME',
      };

      const reverseSlotMap: Record<MedicineTimeSlot, Slot> = {
        MORNING: 'morning',
        LUNCH: 'lunch',
        DINNER: 'dinner',
        BEDTIME: 'bedtime',
      };

      const defaultTimes: Record<MedicineTimeSlot, string> = {
        MORNING: '08:30',
        LUNCH: '12:30',
        DINNER: '18:30',
        BEDTIME: '21:30',
      };

      const ocrItemsToRegister: Array<Parameters<typeof addMedicines>[0][0]> = [];
      const hospitalName = medicineTitle.trim() || '처방약';
      const fallbackPhoto = effectivePhotoUrl || displayPhotoUrl || '';

      // 등록할 슬롯 목록 결정 (슬롯에 카드가 있거나 명시적으로 선택된 슬롯)
      const targetSlotsToRegister = new Set<Slot>();
      SLOT_ORDER.forEach((s) => {
        if ((slotCards[s] || []).length > 0) targetSlotsToRegister.add(s);
      });
      (selectedSlots || []).forEach((ms) => {
        if (reverseSlotMap[ms]) targetSlotsToRegister.add(reverseSlotMap[ms]);
      });
      if (targetSlotsToRegister.size === 0) {
        targetSlotsToRegister.add('morning');
      }

      SLOT_ORDER.forEach((slot) => {
        let cards = slotCards[slot] || [];
        if (cards.length === 0 && targetSlotsToRegister.has(slot)) {
          const anyCard = SLOT_ORDER.flatMap((s) => slotCards[s] || []).find(Boolean);
          if (anyCard) {
            cards = [{ ...anyCard, slot }];
          } else {
            cards = [
              {
                kind: 'pouch',
                slot,
                title: '약국 조제약',
                image: null,
                imageUrl: fallbackPhoto || null,
                doseText: '1포',
                timing: '식후 30분',
                pills: [],
                pillCountCheck: null,
                hint: null,
                hintText: null,
                needsCheck: false,
                needsCheckReason: null,
                slotConfidence: 'handwritten',
                drugIds: [],
              },
            ];
          }
        }

        if (cards.length === 0) return;

        const medSlot = slotMap[slot];

        cards.forEach((c) => {
          const displayTitle = getPouchDisplayName(c);
          const cardImg = c.imageUrl || fallbackPhoto || '';
          const cardPhotoItems: MedicinePhotoItem[] = [];
          if (cardImg) {
            cardPhotoItems.push({
              imageUrl: cardImg,
              dosageText: `${c.doseText || '1포'} (${displayTitle})`,
            });
          }

          const pillsList =
            c.pills && c.pills.length > 0
              ? c.pills.map((p) => `${p.name} 1정`)
              : [`${displayTitle} 1포`];

          const medName = displayTitle || hospitalName || '처방약';

          ocrItemsToRegister.push({
            seniorId: effectiveSeniorId,
            name: medName,
            hospitalName: hospitalName,
            timeSlot: medSlot,
            scheduledTime: slotTimes[medSlot] || defaultTimes[medSlot],
            isTaken: false,
            pills: pillsList,
            dosageText: `${c.doseText || '1포'} (${displayTitle})`,
            photoItems: cardPhotoItems,
            precautions: `${c.timing || '식후 30분'} 복용, 충분한 물과 함께 섭취하세요.`,
            imageUrl: cardImg || undefined,
            registeredBy: role,
            startDate: startDateStr,
            endDate: endDateStr,
            intakePeriod: intakePeriodStr,
            durationDays: durationDaysVal,
          });
        });
      });

      if (ocrItemsToRegister.length > 0) {
        addMedicines(ocrItemsToRegister);
      }
      setShowSuccessModal(true);
      return;
    }

    const medName =
      medicineTitle.trim() ||
      (morningPills.length > 1
        ? `${morningPills[0].name.split('(')[0]} 외 ${morningPills.length - 1}개`
        : morningPills[0]?.name || '처방약');

    const mainPhotoImg = displayPhotoUrl || initialPillPhotoUrl || undefined;
    const photoItems: MedicinePhotoItem[] = [];
    if (mainPhotoImg) {
      photoItems.push({
        imageUrl: mainPhotoImg,
        dosageText: `${morningDoseCount}${morningDoseUnit} (${medName})`,
      });
    }

    if (editingMedicine) {
      // 기존 약 항목 업데이트
      const primarySlot = selectedSlots[0] || editingMedicine.timeSlot;
      updateMedicine(editingMedicine.id, {
        name: medName,
        timeSlot: primarySlot,
        scheduledTime: slotTimes[primarySlot] || editingMedicine.scheduledTime,
        pills: morningPills.map((p) => `${p.name} 1정`),
        dosageText: `${morningDoseCount}${morningDoseUnit} (${medName})`,
        photoItems,
        precautions: `${morningTiming} 복용, 충분한 물과 함께 섭취하세요.`,
        imageUrl: mainPhotoImg || editingMedicine.imageUrl || undefined,
        startDate: startDateStr,
        endDate: endDateStr,
        intakePeriod: intakePeriodStr,
        durationDays: durationDaysVal,
      });

      // 복수 슬롯 선택 시 추가 슬롯 등록
      if (selectedSlots.length > 1) {
        const extraSlots = selectedSlots.filter((s) => s !== primarySlot);
        const extraItems = extraSlots.map((slot) => ({
          seniorId: effectiveSeniorId,
          name: medName,
          hospitalName: editingMedicine.hospitalName || '',
          timeSlot: slot,
          scheduledTime:
            slotTimes[slot] ||
            (slot === 'MORNING'
              ? '08:30'
              : slot === 'LUNCH'
              ? '12:30'
              : slot === 'DINNER'
              ? '18:30'
              : '21:30'),
          isTaken: false,
          pills: morningPills.map((p) => `${p.name} 1정`),
          dosageText: `${morningDoseCount}${morningDoseUnit} (${medName})`,
          photoItems,
          precautions: `${morningTiming} 복용, 충분한 물과 함께 섭취하세요.`,
          imageUrl: mainPhotoImg || editingMedicine.imageUrl || undefined,
          registeredBy: role,
          startDate: startDateStr,
          endDate: endDateStr,
          intakePeriod: intakePeriodStr,
          durationDays: durationDaysVal,
        }));
        addMedicines(extraItems);
      }

      setShowSuccessModal(true);
      return;
    }

    // 신규 등록 로직
    const itemsToRegister = selectedSlots.map((slot) => ({
      seniorId: effectiveSeniorId,
      name: medName,
      hospitalName: isFromDrugSearch ? '' : medicineTitle.trim(),
      timeSlot: slot,
      scheduledTime:
        slotTimes[slot] ||
        (slot === 'MORNING'
          ? '08:30'
          : slot === 'LUNCH'
          ? '12:30'
          : slot === 'DINNER'
          ? '18:30'
          : '21:30'),
      isTaken: false,
      pills: morningPills.map((p) => `${p.name} 1정`),
      dosageText: `${morningDoseCount}${morningDoseUnit} (${medName})`,
      photoItems,
      precautions: `${morningTiming} 복용, 충분한 물과 함께 섭취하세요.`,
      imageUrl: mainPhotoImg,
      registeredBy: role,
      startDate: startDateStr,
      endDate: endDateStr,
      intakePeriod: intakePeriodStr,
      durationDays: durationDaysVal,
    }));

    addMedicines(itemsToRegister);

    setShowSuccessModal(true);
  };

  const handleConfirmSuccess = () => {
    setShowSuccessModal(false);
    clearMedicineCameraSession();

    try {
      sessionStorage.removeItem('reg_show_camera_guide');
      sessionStorage.removeItem('reg_capture_step');
      sessionStorage.removeItem('reg_camera_target');
      sessionStorage.removeItem('reg_paper_photo_url');
      sessionStorage.removeItem('reg_pill_photo_url');
      sessionStorage.removeItem('reg_paper_photo_orientation');
      sessionStorage.removeItem('reg_pill_photo_orientation');
      sessionStorage.removeItem('reg_last_active_time');
      sessionStorage.removeItem('reg_is_taking_photo');
      sessionStorage.removeItem('reg_entry_mode');
    } catch {}
    if (onComplete) {
      // 등록된 약의 시간대 중 가장 이른 시간대 계산 (예: 저녁 약을 등록했으면 저녁 탭을 기본 표출)
      let earliestSlot: MedicineTimeSlot = 'MORNING';
      if (isFromDrugSearch && !isEditing && drugCards.length > 0) {
        const allSlots = drugCards.flatMap((c) => c.selectedSlots);
        earliestSlot = getEarliestTimeSlot(allSlots);
      } else if (editingMedicine) {
        earliestSlot = getEarliestTimeSlot(
          selectedSlots.length > 0 ? selectedSlots : [editingMedicine.timeSlot]
        );
      } else if (!isFromDrugSearch) {
        const slotsWithCards: MedicineTimeSlot[] = [];
        const slotMap: Record<Slot, MedicineTimeSlot> = {
          morning: 'MORNING',
          lunch: 'LUNCH',
          dinner: 'DINNER',
          bedtime: 'BEDTIME',
        };
        SLOT_ORDER.forEach((s) => {
          if ((slotCards[s] || []).length > 0) {
            slotsWithCards.push(slotMap[s]);
          }
        });
        earliestSlot = getEarliestTimeSlot(slotsWithCards);
      } else {
        earliestSlot = getEarliestTimeSlot(selectedSlots);
      }
      onComplete(earliestSlot);
    } else {
      onBackToHome();
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 overflow-hidden relative">
      {/* 1. 상단 GNB: '← 이전으로' & '약 상세 등록' (중앙 정렬) [표준 규격: h-[58px] min-h-[58px] max-h-[58px] px-4] */}
      <header className="relative flex-shrink-0 z-30 bg-white border-b border-slate-200 px-4 h-[58px] min-h-[58px] max-h-[58px] flex items-center justify-between shadow-2xs">
        <button
          type="button"
          onClick={onBackToIntro || onBackToHome}
          className="flex items-center gap-1.5 text-slate-800 hover:text-slate-900 font-bold text-[17px] active:scale-95 transition cursor-pointer z-10"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
          <span>이전으로</span>
        </button>
        <h1 className="absolute inset-x-0 text-center text-[20px] font-black text-slate-900 tracking-tight pointer-events-none">
          {isEditing ? '약 수정 및 삭제' : '약 상세 등록'}
        </h1>
        <div className="w-12 z-10" />
      </header>

      {/* 2. 전체 단일 스크롤 컨테이너 (사용자 요청: 상단 고정을 해제하여 스마트폰에서 전체 화면이 시원하게 스크롤되도록 통합) */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-4 pb-28">
        {/* 안내 배너 (신규 등록 시에만 노출: ⚠파란색 글씨는 반드시 확인해주세요, 글씨 크기 18px) */}
        {!isEditing && (
          <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-3.5 text-center shadow-2xs">
            <p className="text-[18px] font-bold text-rose-600 leading-snug">
              ⚠파란색 글씨는 반드시 확인해주세요
            </p>
          </div>
        )}

        {/* 다녀온 병원 or 약 이름 (수정 모드: 검정 글씨 & 회색 테두리, 변경 시 핑크색 강조 / 신규: 연회색 테두리 & 파란색 글씨) */}
        <div className="space-y-1.5">
          <label className="block text-[16px] font-black text-slate-800 pl-0.5">
            {isFromDrugSearch ? '약 이름' : '다녀온 병원'}
          </label>
          <div className="relative">
            <input
              type="text"
              value={medicineTitle}
              onChange={(e) => {
                const val = e.target.value;
                setMedicineTitle(val);
                setIsTitleManuallyEdited(Boolean(val.trim()));
              }}
              className={`w-full rounded-2xl border-2 px-4 py-3.5 text-[18px] sm:text-[19px] font-black transition shadow-2xs ${
                isEditing
                  ? isTitleModified
                    ? 'border-rose-400 bg-rose-50/80 text-rose-950 focus:outline-none focus:ring-2 focus:ring-rose-300'
                    : 'border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-300'
                  : 'border-slate-300 bg-white text-sky-600 focus:outline-none focus:ring-2 focus:ring-slate-300'
              }`}
              placeholder={isFromDrugSearch ? '약 이름을 입력해주세요' : '병원 이름을 입력해주세요'}
            />
          </div>
        </div>

        {/* 복용 기간 (수정 모드: 검정 글씨 & 회색 테두리, 변경 시 핑크색 강조 / 신규: 연회색 테두리 & 파란색 글씨) */}
        <div className="space-y-1.5">
          <label className="block text-[16px] font-black text-slate-800 pl-0.5">
            복용 기간
          </label>
          <button
            type="button"
            onClick={() => setShowPeriodModal(true)}
            className={`w-full rounded-2xl border-2 px-4 py-3.5 text-left transition active:scale-98 cursor-pointer flex items-center justify-between shadow-2xs ${
              isEditing
                ? isPeriodModified
                  ? 'border-rose-400 bg-rose-50/80'
                  : 'border-slate-300 bg-white'
                : 'border-slate-300 bg-white'
            }`}
          >
            <span
              className={`text-[18px] sm:text-[19px] font-black ${
                isEditing
                  ? isPeriodModified
                    ? 'text-rose-950'
                    : 'text-slate-900'
                  : 'text-sky-600'
              }`}
            >
              {intakePeriod}
            </span>
            <ChevronDown
              className={`w-5 h-5 stroke-[2.5] ${
                isEditing
                  ? isPeriodModified
                    ? 'text-rose-600'
                    : 'text-slate-600'
                  : 'text-sky-600'
              }`}
            />
          </button>
        </div>

        {/* ===================== 약 카드 렌더링 영역 ===================== */}
        {/* 약 검색으로 1개 이상의 약을 등록하는 경우: 각 약별로 카드를 분리하여 표출 */}
        {isFromDrugSearch && !isEditing ? (
          <div className="space-y-4">
            {drugCards.map((card, idx) => (
              <section
                key={card.id}
                className="bg-white rounded-3xl p-4 sm:p-5 border-2 border-slate-200 shadow-xs space-y-4"
              >
                {/* 섹션 제목 (약 ① 타이레놀 등) + 우측 닫기 (X) 버튼 */}
                <div className="flex items-center justify-between">
                  <h2 className="text-[19px] sm:text-[21px] font-black tracking-tight flex items-center gap-2 min-w-0">
                    <span className="text-slate-900 shrink-0">
                      약 {CIRCLE_NUMBERS[idx] || `${idx + 1}`}
                    </span>
                    <span className="text-sky-600 truncate">
                      {card.name.split('(')[0]}
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setItemDeleteTarget({
                        type: 'drugCard',
                        cardIndex: idx,
                        title: card.name.split('(')[0],
                      })
                    }
                    className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0 active:scale-95"
                    title="약 카드 삭제"
                    aria-label="약 카드 삭제"
                  >
                    <X className="w-5 h-5 stroke-[2.5]" />
                  </button>
                </div>

                {/* 약 실물 사진 카드 / 식약처 공공데이터 등록 사진 카드 */}
                <div className="rounded-2xl overflow-hidden border-2 border-slate-200 bg-white shadow-inner flex flex-col items-center justify-center relative">
                  {card.imageUrl ? (
                    <div className="w-full max-h-[220px] h-[180px] sm:h-[200px] flex items-center justify-center bg-slate-50 relative p-3">
                      <img
                        src={card.imageUrl}
                        alt={card.name}
                        className="max-h-full max-w-full object-contain drop-shadow-md"
                      />
                      <div className="absolute top-2.5 right-2.5 bg-sky-500/95 text-white text-[12px] font-black px-2.5 py-1 rounded-full shadow-xs backdrop-blur-2xs flex items-center gap-1">
                        <span>식약처 공공데이터 등록 사진</span>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full h-[120px] flex flex-col items-center justify-center bg-slate-50 text-slate-400 gap-1.5 p-4">
                      <span className="text-[15px] font-bold text-slate-400">
                        등록된 사진 없음
                      </span>
                    </div>
                  )}
                </div>

                {/* 약 상세 정보 바 (이름, 제조사, 전문/일반) - 연회색 테두리 & 파란색 글씨 */}
                <div className="rounded-2xl border-2 border-slate-200 bg-white p-3 flex items-center justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[16px] sm:text-[17px] font-black text-sky-600 leading-snug break-keep">
                        {card.name}
                      </span>
                      {card.etcOtcName && (
                        <span
                          className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                            card.etcOtcName.includes('전문')
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {card.etcOtcName}
                        </span>
                      )}
                    </div>
                    {card.entpName && (
                      <p className="text-[13px] font-medium text-slate-500 truncate mt-0.5">
                        {card.entpName}
                      </p>
                    )}
                  </div>
                </div>

                {/* 복용 방법 및 투약량 선택 박스 (1. 복용 시점, 2. 식사 기준 복용 타이밍, 3. 투약량) */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {/* 1. 복용 시점 토글 버튼 (아침 ∨, 아침·점심 ∨ 등) */}
                  <button
                    type="button"
                    onClick={() => handleOpenSlotModalForCard(idx)}
                    className="w-full rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 py-3.5 px-1.5 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                  >
                    <span className="text-[16px] sm:text-[17px] font-black text-sky-600 truncate">
                      {getCardSlotsLabel(card)}
                    </span>
                    <ChevronDown className="w-4 h-4 text-sky-600 stroke-[2.5] shrink-0" />
                  </button>

                  {/* 2. 복용 타이밍 토글 버튼 (식후 30분 ∨) */}
                  <button
                    type="button"
                    onClick={() =>
                      setTimingModalTarget({ type: 'card', cardIndex: idx })
                    }
                    className="w-full rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 py-3.5 px-1 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                  >
                    <span className="text-[16px] sm:text-[17px] font-black text-sky-600 truncate">
                      {card.timing}
                    </span>
                    <ChevronDown className="w-4 h-4 text-sky-600 stroke-[2.5] shrink-0" />
                  </button>

                  {/* 3. 투약량 토글 버튼 (1정 ∨ / 1포 ∨) */}
                  <button
                    type="button"
                    onClick={() =>
                      setDoseModalTarget({ type: 'card', cardIndex: idx })
                    }
                    className="w-full rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 py-3.5 px-2 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                  >
                    <span className="text-[17px] sm:text-[18px] font-black text-sky-600">
                      {card.doseCount}
                      {card.doseUnit}
                    </span>
                    <ChevronDown className="w-4 h-4 text-sky-600 stroke-[2.5]" />
                  </button>
                </div>

                {/* 식약처 성분별 1일 최대투여량 안전 기준 (해당 약 카드 내부에 표시) */}
                {(() => {
                  const cardPureName = card.name.split('(')[0].trim();
                  const matchingItems = safetyDosageList.filter((s) => {
                    const sPure = s.drugName.split('(')[0].trim();
                    return (
                      card.name.includes(sPure) ||
                      s.drugName.includes(cardPureName) ||
                      cardPureName === sPure
                    );
                  });

                  if (matchingItems.length === 0) return null;

                  return (
                    <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-3 space-y-1 shadow-2xs mt-2">
                      <div className="flex items-center gap-1.5 text-emerald-950 font-black text-[14px]">
                        <Sparkles className="w-4 h-4 text-emerald-600 stroke-[2.5]" />
                        <span>식약처 1일 최대투여량 안전 기준</span>
                      </div>
                      <div className="space-y-1">
                        {matchingItems.map((item, sIdx) => (
                          <p
                            key={sIdx}
                            className="text-[13px] sm:text-[14px] text-emerald-900 font-bold leading-tight"
                          >
                            •{' '}
                            <span className="text-slate-900">
                              {item.drugName.split('(')[0]}
                            </span>{' '}
                            ({item.info.ingredientNameKor}): 1일 최대{' '}
                            <span className="text-emerald-700 font-black">
                              {item.info.dayMaxDosage}
                              {item.info.dayMaxDosageUnit || '정'}
                            </span>{' '}
                            ({item.info.dosageRoute || '경구'})
                          </p>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </section>
            ))}

            {/* 약 추가 버튼 */}
            <button
              type="button"
              onClick={() => {
                setDrugSearchQuery('');
                setDrugSearchResults([]);
                setShowAddPillModal(true);
              }}
              className="w-full py-3.5 rounded-2xl border-2 border-emerald-400 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-black text-[17px] flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer shadow-2xs"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
              <span>약 추가</span>
            </button>
          </div>
        ) : !isEditing ? (
          /* [개발자 C 전담 로직] 사진으로 등록하기: 시간대별 약 카드 목록 */
          <div ref={slotSectionRef} className="space-y-3.5 scroll-mt-2">
            {/* 상단 통합 카드: 아침 약 헤더 + 그 아래 포함된 약 ①, 약 ② 카드들 (시간대별 연한 파스텔 배경 적용) */}
            <div
              className={`rounded-3xl p-4 sm:p-5 border-2 shadow-xs space-y-4 transition-colors duration-300 ${SLOT_THEME[activeSlotTab].containerBg} ${SLOT_THEME[activeSlotTab].borderColor}`}
            >
              {/* 시간대 헤더: < 아침 약 > + 복용 시각 변경 버튼 */}
              <div
                className={`flex items-center justify-between pb-3 border-b ${SLOT_THEME[activeSlotTab].headerBorder}`}
              >
                <div className="flex items-center gap-1.5">
                  {slotsWithMeds.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const idx = slotsWithMeds.indexOf(activeSlotTab);
                        if (idx > 0) setActiveSlotTab(slotsWithMeds[idx - 1]);
                      }}
                      disabled={slotsWithMeds.indexOf(activeSlotTab) === 0}
                      className="p-1 -ml-1 rounded-lg text-slate-500 hover:text-slate-800 disabled:opacity-20 disabled:pointer-events-none transition cursor-pointer"
                      title="이전 시간대"
                      aria-label="이전 시간대"
                    >
                      <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  )}
                  <h2 className="text-[20px] sm:text-[22px] font-black text-slate-900 tracking-tight">
                    {SLOT_KO[activeSlotTab]} 약
                  </h2>
                  {slotsWithMeds.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const idx = slotsWithMeds.indexOf(activeSlotTab);
                        if (idx < slotsWithMeds.length - 1) setActiveSlotTab(slotsWithMeds[idx + 1]);
                      }}
                      disabled={slotsWithMeds.indexOf(activeSlotTab) === slotsWithMeds.length - 1}
                      className="p-1 -mr-1 rounded-lg text-slate-500 hover:text-slate-800 disabled:opacity-20 disabled:pointer-events-none transition cursor-pointer"
                      title="다음 시간대"
                      aria-label="다음 시간대"
                    >
                      <ChevronRight className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  )}
                </div>

                {/* 복용 시각 변경 버튼 */}
                <button
                  type="button"
                  onClick={() => handleOpenTimeModalForSlot(activeSlotTab)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-black text-[16px] sm:text-[17px] active:scale-95 transition cursor-pointer shadow-2xs"
                  title="복용 시각 변경"
                >
                  <Clock className="w-4 h-4 text-slate-600 stroke-[2.5]" />
                  <span>
                    {slotTimes[slotMap[activeSlotTab]] || DEFAULT_SLOT_TIMES[slotMap[activeSlotTab]]}
                  </span>
                  <ChevronDown className="w-4 h-4 text-slate-500 stroke-[2.5]" />
                </button>
              </div>

              {/* 시간대 내 포함된 약 목록 */}
              {(slotCards[activeSlotTab] || []).length === 0 ? (
                <div className="p-6 border-2 border-dashed border-slate-300/80 bg-white/70 rounded-2xl text-center space-y-2">
                  <p className="text-[17px] font-bold text-slate-400">
                    {SLOT_KO[activeSlotTab]}에 먹을 약이 없어요
                  </p>
                  <p className="text-[14px] font-medium text-slate-400">
                    없는게 맞는지 확인해주세요
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {(slotCards[activeSlotTab] || []).map((card, cardIdx) => {
                    const displayTitle = getPouchDisplayName(card);
                    const cardImg = card.imageUrl || effectivePhotoUrl || null;
                    const isSyrup =
                      card.kind === 'single' ||
                      Boolean(card.title && card.title.includes('시럽')) ||
                      displayTitle.includes('시럽');

                    return (
                      <div
                        key={`${card.kind}_${cardIdx}`}
                        className="rounded-2xl p-3.5 sm:p-4 border-2 border-slate-200/90 bg-white space-y-3.5 shadow-2xs"
                      >
                        {/* 상단: 약 ① 소론도정 외 2개 + 우측 닫기 (X) 버튼 */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-800 text-[14px] sm:text-[15px] font-black shrink-0">
                              약 {CIRCLE_NUMBERS[cardIdx] || `${cardIdx + 1}`}
                            </span>
                            <span className="text-[17px] sm:text-[18px] font-black text-slate-900 truncate">
                              {displayTitle}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setItemDeleteTarget({
                                type: 'slotCard',
                                slot: activeSlotTab,
                                cardIndex: cardIdx,
                                title: displayTitle,
                              })
                            }
                            className="p-1 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0 active:scale-95"
                            title="약 카드 삭제"
                            aria-label="약 카드 삭제"
                          >
                            <X className="w-5 h-5 stroke-[2.5]" />
                          </button>
                        </div>

                        {/* 실물 사진 카드 */}
                        <div className="rounded-2xl overflow-hidden border-2 border-slate-200 bg-white shadow-inner flex flex-col items-center justify-center relative">
                          {cardImg ? (
                            <div className="w-full max-h-[220px] h-[180px] sm:h-[200px] flex items-center justify-center bg-slate-50 relative p-3">
                              <img
                                src={cardImg}
                                alt="약 실물 사진"
                                className="max-h-full max-w-full object-contain drop-shadow-md"
                              />
                            </div>
                          ) : (
                            <div className="w-full h-[120px] flex flex-col items-center justify-center bg-slate-50 text-slate-400 gap-1.5 p-4">
                              <span className="text-[15px] font-bold text-slate-400">
                                등록된 사진 없음
                              </span>
                            </div>
                          )}
                        </div>

                        {/* 약봉지 안 알약 목록 (총 N종) - 약포지 형태에만 적용 (시럽제는 알약 목록 및 약 추가 미표출) */}
                        {!isSyrup && (
                          <div className="space-y-2.5 pt-1">
                            <h3 className="text-[15px] sm:text-[16px] font-black text-slate-800">
                              약봉지 안 알약 목록 (총 {(card.pills || []).length}종)
                            </h3>

                            <div className="space-y-2">
                              {(card.pills || []).length === 0 ? (
                                <div className="py-6 px-4 text-center text-slate-400 font-bold text-[15px] bg-white rounded-2xl border-2 border-dashed border-slate-200">
                                  등록된 알약이 없습니다. 아래 [약 추가] 버튼으로 알약을 등록해 주세요.
                                </div>
                              ) : (
                                card.pills!.map((pill, pIdx) => (
                                  <div
                                    key={pill.drugId || pIdx}
                                    className="flex items-center justify-between gap-2.5 rounded-2xl border-2 border-slate-200 bg-white p-2.5 sm:p-3 transition"
                                  >
                                    <input
                                      type="text"
                                      value={pill.name}
                                      onChange={(e) =>
                                        handlePillNameChangeInSlot(
                                          activeSlotTab,
                                          cardIdx,
                                          pIdx,
                                          e.target.value
                                        )
                                      }
                                      className="flex-1 min-w-0 bg-transparent text-[16px] sm:text-[17px] font-black text-sky-600 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setItemDeleteTarget({
                                          type: 'slotPill',
                                          slot: activeSlotTab,
                                          cardIndex: cardIdx,
                                          pillIndex: pIdx,
                                          title: pill.name,
                                        })
                                      }
                                      className="shrink-0 px-4 py-2 rounded-2xl border-2 border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-400 hover:text-rose-600 text-slate-700 text-[15px] sm:text-[16px] font-black active:scale-95 transition shadow-2xs cursor-pointer"
                                    >
                                      삭제
                                    </button>
                                  </div>
                                ))
                              )}
                            </div>

                            {/* [+ 약 추가] 버튼 */}
                            <button
                              type="button"
                              onClick={() => {
                                setOcrAddingPillTarget({ slot: activeSlotTab, cardIndex: cardIdx });
                                setDrugSearchQuery('');
                                setDrugSearchResults([]);
                                setShowAddPillModal(true);
                              }}
                              className="w-full py-3.5 rounded-2xl border-2 border-emerald-400 bg-white hover:bg-emerald-50 text-emerald-800 font-black text-[16px] flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer shadow-2xs"
                            >
                              <Plus className="w-5 h-5 stroke-[2.5]" />
                              <span>약 추가</span>
                            </button>
                          </div>
                        )}

                        {/* 하단 2열 그리드: [ 식후 30분 ∨ ] [ 1포 ∨ ] - 연회색 테두리 & 파란색 글씨 */}
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleOpenTimingModalForOcrCard(cardIdx)}
                            className="w-full rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 py-3.5 px-2 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                          >
                            <span className="text-[16px] sm:text-[17px] font-black text-sky-600 truncate">
                              {card.timing || '식후 30분'}
                            </span>
                            <ChevronDown className="w-4 h-4 text-sky-600 stroke-[2.5] shrink-0" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenDoseModalForOcrCard(cardIdx)}
                            className="w-full rounded-2xl border-2 border-slate-300 bg-white hover:bg-slate-50 py-3.5 px-2 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                          >
                            <span className="text-[17px] sm:text-[18px] font-black text-sky-600">
                              {card.doseText || '1포'}
                            </span>
                            <ChevronDown className="w-4 h-4 text-sky-600 stroke-[2.5]" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 주황색 [맞으면 눌러주세요] 버튼 (확인 완료 전까지만 노출, 완료 시 소멸) */}
              {!allSlotsConfirmed && (
                <button
                  type="button"
                  onClick={handleConfirmCurrentSlot}
                  className="w-full py-4 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white font-black text-[18px] sm:text-[19px] flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer shadow-md shadow-orange-500/25"
                >
                  <Check className="w-5 h-5 stroke-[3]" />
                  <span>맞으면 눌러주세요</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* ===================== 약 ① 소론도정 외 2개 (처방전/카메라 분석 또는 수정 모드) ===================== */}
            <section className="bg-white rounded-3xl p-4 sm:p-5 border-2 border-slate-200 shadow-xs space-y-4">
              {/* 섹션 제목 (수정 모드 시 검정색 굵은 글씨) */}
              <div className="flex items-center justify-between">
                <h2 className="text-[19px] sm:text-[21px] font-black tracking-tight flex items-center gap-2">
                  <span className="text-slate-900">약 ①</span>
                  <span
                    className={`truncate max-w-[240px] ${
                      isEditing ? 'text-slate-900' : 'text-sky-600'
                    }`}
                  >
                    {morningPills.length > 0
                      ? morningPills.length > 1
                        ? `${morningPills[0]?.name.split('(')[0]} 외 ${
                            morningPills.length - 1
                          }개`
                        : morningPills[0]?.name
                      : '등록된 약 없음'}
                  </span>
                </h2>
              </div>

              {/* 약포지 실물 사진 카드 / 식약처 공공데이터 등록 사진 카드 */}
              <div className="rounded-2xl overflow-hidden border-2 border-slate-200 bg-white shadow-inner flex flex-col items-center justify-center relative">
                {displayPhotoUrl ? (
                  <div className="w-full max-h-[220px] h-[190px] sm:h-[210px] flex items-center justify-center bg-slate-50 relative p-3">
                    <img
                      src={displayPhotoUrl}
                      alt="약 실물 사진"
                      className={`max-h-full max-w-full ${
                        isPublicDataPhoto
                          ? 'object-contain drop-shadow-md'
                          : 'object-cover w-full h-full'
                      }`}
                      onError={() => {
                        setSelectedPillPhoto(null);
                      }}
                    />
                    {isPublicDataPhoto && (
                      <div className="absolute top-2.5 right-2.5 bg-sky-500/95 text-white text-[12px] font-black px-2.5 py-1 rounded-full shadow-xs backdrop-blur-2xs flex items-center gap-1">
                        <span>식약처 공공데이터 등록 사진</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-full h-[140px] flex flex-col items-center justify-center bg-slate-50 text-slate-400 gap-1.5 p-4">
                    <span className="text-[15px] font-bold text-slate-400">
                      등록된 사진 없음
                    </span>
                  </div>
                )}
                {pillsWithImages.length > 1 && (
                  <div className="w-full bg-slate-100 border-t border-slate-200 px-3 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    <span className="text-[12px] font-black text-slate-500 shrink-0">
                      사진 전환:
                    </span>
                    {pillsWithImages.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPillPhoto(p.imageUrl || null)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition active:scale-95 shrink-0 cursor-pointer ${
                          displayPhotoUrl === p.imageUrl
                            ? 'bg-sky-500 text-white shadow-xs'
                            : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <img
                          src={p.imageUrl!}
                          alt=""
                          className="w-4 h-4 object-cover rounded shrink-0"
                        />
                        <span className="max-w-[120px] truncate">
                          {p.name.split('(')[0]}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 약봉지 안 알약 목록 (총 N종) */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] sm:text-[17px] font-black text-slate-800">
                    약봉지 안 알약 목록 (총 {morningPills.length}종)
                  </h3>
                </div>

                {/* 알약 목록 (수정 모드: 검정색 글씨 & 회색 테두리, 알약 변경 시 핑크색 강조) */}
                <div className="space-y-2">
                  {morningPills.length === 0 ? (
                    <div className="py-8 px-4 text-center text-slate-400 font-bold text-[15px] bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                      등록된 알약이 없습니다. 아래 [약 추가] 버튼으로 알약을 등록해 주세요.
                    </div>
                  ) : (
                    morningPills.map((pill) => (
                      <div
                        key={pill.id}
                        className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-2.5 sm:p-3 transition ${
                          isEditing
                            ? isPillsModified
                              ? 'bg-rose-50/70 border-rose-400'
                              : 'bg-white border-slate-300'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          {pill.imageUrl ? (
                            <img
                              src={pill.imageUrl}
                              alt=""
                              className={`w-11 h-11 object-contain rounded-xl border bg-white p-0.5 shrink-0 ${
                                isEditing
                                  ? isPillsModified
                                    ? 'border-rose-200'
                                    : 'border-slate-200'
                                  : 'border-slate-200'
                              }`}
                            />
                          ) : (
                            <div
                              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 font-black text-xs ${
                                isEditing
                                  ? isPillsModified
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-slate-100 text-slate-600'
                                  : 'bg-sky-50 text-sky-600'
                              }`}
                            >
                              알약
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-[16px] sm:text-[17px] font-black leading-snug break-keep ${
                                  isEditing
                                    ? isPillsModified
                                      ? 'text-rose-950'
                                      : 'text-slate-900'
                                    : 'text-sky-600'
                                }`}
                              >
                                {pill.name}
                              </span>
                              {pill.etcOtcName && (
                                <span
                                  className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                                    pill.etcOtcName.includes('전문')
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-emerald-100 text-emerald-700'
                                  }`}
                                >
                                  {pill.etcOtcName}
                                </span>
                              )}
                            </div>
                            {pill.entpName && (
                              <p className="text-[13px] font-medium text-slate-500 truncate mt-0.5">
                                {pill.entpName}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setItemDeleteTarget({
                              type: 'morningPill',
                              pillId: pill.id,
                              title: pill.name,
                            })
                          }
                          className="flex-shrink-0 px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl border-2 border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-400 hover:text-rose-600 text-slate-700 text-[16px] sm:text-[17px] font-black active:scale-95 transition min-w-[70px] text-center shadow-2xs cursor-pointer"
                        >
                          삭제
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* 식약처 성분별 1일 최대투여량 안전 알림 */}
                {safetyDosageList.length > 0 && (
                  <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-3.5 space-y-1.5 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-emerald-950 font-black text-[15px]">
                      <Sparkles className="w-4 h-4 text-emerald-600 stroke-[2.5]" />
                      <span>식약처 1일 최대투여량 안전 기준</span>
                    </div>
                    <div className="space-y-1">
                      {safetyDosageList.map((item, idx) => (
                        <p
                          key={idx}
                          className="text-[13px] sm:text-[14px] text-emerald-900 font-bold leading-tight"
                        >
                          •{' '}
                          <span className="text-slate-900">
                            {item.drugName.split('(')[0]}
                          </span>{' '}
                          ({item.info.ingredientNameKor}): 1일 최대{' '}
                          <span className="text-emerald-700 font-black">
                            {item.info.dayMaxDosage}
                            {item.info.dayMaxDosageUnit || '정'}
                          </span>{' '}
                          ({item.info.dosageRoute || '경구'})
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {/* 약 추가 버튼 (공공데이터포털 식약처 API 연동 모달 오픈) */}
                <button
                  type="button"
                  onClick={() => {
                    setDrugSearchQuery('');
                    setDrugSearchResults([]);
                    setShowAddPillModal(true);
                  }}
                  className="w-full py-3.5 rounded-2xl border-2 border-emerald-400 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-black text-[17px] flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer shadow-2xs"
                >
                  <Plus className="w-5 h-5 stroke-[2.5]" />
                  <span>약 추가</span>
                </button>
              </div>

              {/* 복용 방법 및 투약량 선택 박스 (수정 모드: 회색 테두리, 변경 시 핑크색 강조) */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                {/* 1. 복용 시점 토글 버튼 (아침 ∨, 아침·저녁 ∨ 등) */}
                <button
                  type="button"
                  onClick={handleOpenSlotModal}
                  className={`w-full rounded-2xl border-2 py-3.5 px-1.5 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs ${
                    isEditing
                      ? isSlotModified
                        ? 'border-rose-400 bg-rose-50/80 hover:bg-rose-100/60'
                        : 'border-slate-300 bg-white hover:bg-slate-50'
                      : 'border-slate-300 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`text-[16px] sm:text-[17px] font-black truncate ${
                      isEditing
                        ? isSlotModified
                          ? 'text-rose-950'
                          : 'text-slate-900'
                        : 'text-sky-600'
                    }`}
                  >
                    {getSlotsLabel()}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 stroke-[2.5] shrink-0 ${
                      isEditing
                        ? isSlotModified
                          ? 'text-rose-600'
                          : 'text-slate-600'
                        : 'text-sky-600'
                    }`}
                  />
                </button>

                {/* 2. 복용 타이밍 토글 버튼 (식후 30분 ∨) */}
                <button
                  type="button"
                  onClick={() => setTimingModalTarget('morning')}
                  className={`w-full rounded-2xl border-2 py-3.5 px-1 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs ${
                    isEditing
                      ? isTimingModified
                        ? 'border-rose-400 bg-rose-50/80 hover:bg-rose-100/60'
                        : 'border-slate-300 bg-white hover:bg-slate-50'
                      : 'border-slate-300 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`text-[16px] sm:text-[17px] font-black truncate ${
                      isEditing
                        ? isTimingModified
                          ? 'text-rose-950'
                          : 'text-slate-900'
                        : 'text-sky-600'
                    }`}
                  >
                    {morningTiming}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 stroke-[2.5] shrink-0 ${
                      isEditing
                        ? isTimingModified
                          ? 'text-rose-600'
                          : 'text-slate-600'
                        : 'text-sky-600'
                    }`}
                  />
                </button>

                {/* 3. 투약량 토글 버튼 (1포 ∨) */}
                <button
                  type="button"
                  onClick={() => setDoseModalTarget('morning')}
                  className={`w-full rounded-2xl border-2 py-3.5 px-2 text-center transition active:scale-98 cursor-pointer flex items-center justify-center gap-1 shadow-2xs ${
                    isEditing
                      ? isDoseModified
                        ? 'border-rose-400 bg-rose-50/80 hover:bg-rose-100/60'
                        : 'border-slate-300 bg-white hover:bg-slate-50'
                      : 'border-slate-300 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`text-[17px] sm:text-[18px] font-black ${
                      isEditing
                        ? isDoseModified
                          ? 'text-rose-950'
                          : 'text-slate-900'
                        : 'text-sky-600'
                    }`}
                  >
                    {morningDoseCount}
                    {morningDoseUnit}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 stroke-[2.5] ${
                      isEditing
                        ? isDoseModified
                          ? 'text-rose-600'
                          : 'text-slate-600'
                        : 'text-sky-600'
                    }`}
                  />
                </button>
              </div>
            </section>
          </>
        )}
      </div>

      {/* 3. 최하단 고정 버튼 (등록 모드: [약 등록 완료하기], 수정 모드: [약 삭제하기] & [수정 완료하기] 5:5 비율 및 3D 입체 스타일) */}
      <div className="absolute bottom-4 left-0 right-0 z-30 px-4 pointer-events-none">
        {editingMedicine ? (
          <div className="flex items-center gap-2.5 pointer-events-auto w-full">
            <button
              type="button"
              onClick={handleDeleteMedicine}
              className="flex-1 py-4 bg-rose-500 hover:bg-rose-600 text-white rounded-2xl font-black text-[17px] sm:text-[18px] shadow-xl shadow-rose-600/30 ring-2 ring-rose-300 flex items-center justify-center active:scale-98 transition cursor-pointer text-center whitespace-nowrap"
            >
              약 삭제하기
            </button>
            <button
              type="button"
              onClick={handleCompleteRegistration}
              className="flex-1 py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[18px] sm:text-[19px] shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300 flex items-center justify-center gap-1.5 active:scale-98 transition cursor-pointer text-center whitespace-nowrap"
            >
              <Check className="w-5 h-5 stroke-[3]" />
              <span>수정 완료하기</span>
            </button>
          </div>
        ) : !isFromDrugSearch && !allSlotsConfirmed ? null : (
          <button
            type="button"
            onClick={handleCompleteRegistration}
            className="pointer-events-auto w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer animate-scale-in"
          >
            <Check className="w-6 h-6 stroke-[3]" />
            <span>약 등록 완료하기</span>
          </button>
        )}
      </div>

      {/* ===================== 모달 / 드롭다운 팝업 레이어 ===================== */}

      {/* 0) 복용 시점 및 맞춤 시각 설정 모달 */}
      {showSlotModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 animate-fade-in"
          onClick={() => setShowSlotModal(false)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-[340px] p-5 space-y-4 shadow-2xl border border-slate-200 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 상단 헤더: 제목 + 닫기 버튼 */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="text-[19px] font-black text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-sky-500" />
                <span>
                  {!isFromDrugSearch && !isEditing
                    ? `${SLOT_KO[activeSlotTab]} 복용 시간`
                    : '복용 시간 설정'}
                </span>
              </h4>
              <button
                type="button"
                onClick={() => setShowSlotModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 안내 및 선택 개수 카운트 (약 검색/수정 모드에서만 시간대 선택 노출) */}
            {(isFromDrugSearch || isEditing) && (
              <>
                <div className="flex items-center justify-between px-0.5">
                  <label className="text-[15px] font-black text-slate-800">
                    복용 시간대 <span className="text-[13px] font-normal text-slate-500">(중복 선택 가능)</span>
                  </label>
                  <span className="text-[13px] font-bold text-sky-600 bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
                    {draftSelectedSlots.length}개 선택됨
                  </span>
                </div>

                {/* 1) 복용 시점 4개 버튼: [아침] [점심] [저녁] [자기 전] (1클릭 토글) */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { key: 'MORNING' as MedicineTimeSlot, label: '아침' },
                    { key: 'LUNCH' as MedicineTimeSlot, label: '점심' },
                    { key: 'DINNER' as MedicineTimeSlot, label: '저녁' },
                    { key: 'BEDTIME' as MedicineTimeSlot, label: '자기 전' },
                  ].map((slot) => {
                    const isSelected = draftSelectedSlots.includes(slot.key);
                    const isFocused = editingSlotForTime === slot.key;
                    return (
                      <button
                        key={slot.key}
                        type="button"
                        onClick={() => handleToggleSlot(slot.key)}
                        className={`py-2 rounded-xl text-[16px] font-black text-center transition active:scale-95 cursor-pointer ${
                          isSelected
                            ? isFocused
                              ? 'bg-sky-500 border-2 border-sky-500 text-white shadow-xs'
                              : 'bg-sky-100 border-2 border-sky-300 text-sky-900'
                            : 'bg-slate-50 border-2 border-slate-200 hover:border-slate-300 text-slate-700'
                        }`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* 2) 중단 시계 섹션: [오전/오후] [시간] : [분] (위아래 빨간선 높이 h-[96px] 정렬 완료) */}
            <div className="flex items-start justify-center gap-2.5 pt-1">
              {/* 오전 / 오후 수직 분할 토글 (h-[96px] 로 시간/분 박스와 동일 높이) */}
              <div className="w-[76px] h-[96px] rounded-2xl border-2 border-sky-400 bg-white flex flex-col overflow-hidden shrink-0 shadow-2xs">
                <button
                  type="button"
                  onClick={() => handleToggleAmPm(false)}
                  className={`flex-1 flex items-center justify-center text-[18px] font-black transition cursor-pointer ${
                    !isPm ? 'bg-sky-100 text-sky-900 font-black' : 'bg-white text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  오전
                </button>
                <div className="w-full h-[2px] bg-sky-400" />
                <button
                  type="button"
                  onClick={() => handleToggleAmPm(true)}
                  className={`flex-1 flex items-center justify-center text-[18px] font-black transition cursor-pointer ${
                    isPm ? 'bg-sky-100 text-sky-900 font-black' : 'bg-white text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  오후
                </button>
              </div>

              {/* 시간 입력 박스 + 라벨 */}
              <div className="flex flex-col items-center">
                <div className="w-[96px] h-[96px] rounded-2xl border-2 border-sky-400 bg-white flex items-center justify-center shadow-2xs">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={2}
                    value={hourInputStr}
                    onChange={(e) => handleHourChange(e.target.value)}
                    onBlur={handleHourBlur}
                    className="w-full h-full text-center text-[44px] font-black text-slate-900 focus:outline-hidden bg-transparent"
                  />
                </div>
                <span className="text-[14px] font-bold text-slate-500 mt-1.5">시간</span>
              </div>

              {/* 콜론 구분 기호 (h-[96px] 로 시간/분 박스와 세로 중앙 완벽 정렬) */}
              <div className="h-[96px] flex items-center justify-center text-[32px] font-black text-slate-800 pb-1 px-0.5">
                :
              </div>

              {/* 분 입력 박스 + 라벨 */}
              <div className="flex flex-col items-center">
                <div className="w-[96px] h-[96px] rounded-2xl border-2 border-sky-400 bg-white flex items-center justify-center shadow-2xs">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={2}
                    value={minuteInputStr}
                    onChange={(e) => handleMinuteChange(e.target.value)}
                    onBlur={handleMinuteBlur}
                    className="w-full h-full text-center text-[44px] font-black text-slate-900 focus:outline-hidden bg-transparent"
                  />
                </div>
                <span className="text-[14px] font-bold text-slate-500 mt-1.5">분</span>
              </div>
            </div>

            {/* 3) 하단 취소 / 확인 액션 버튼 (식후 30분 토글 스타일과 일치) */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowSlotModal(false)}
                className="py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-[17px] transition active:scale-95 cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeCardIndexForSlot !== null && isFromDrugSearch && !isEditing) {
                    setDrugCards((prev) =>
                      prev.map((c, i) =>
                        i === activeCardIndexForSlot
                          ? { ...c, selectedSlots: draftSelectedSlots, slotTimes: draftSlotTimes }
                          : c
                      )
                    );
                  } else {
                    setSelectedSlots(draftSelectedSlots);
                    setSlotTimes(draftSlotTimes);
                    if (!isFromDrugSearch && !isEditing) {
                      setSlotCards((prev) => {
                        const nextSlots = { ...prev };
                        const reverseMap: Record<MedicineTimeSlot, Slot> = {
                          MORNING: 'morning',
                          LUNCH: 'lunch',
                          DINNER: 'dinner',
                          BEDTIME: 'bedtime',
                        };
                        const templateCard =
                          SLOT_ORDER.flatMap((s) => prev[s] || []).find(Boolean) || {
                            kind: 'pouch' as const,
                            slot: 'morning' as Slot,
                            title: '약국 조제약',
                            image: null,
                            imageUrl: effectivePhotoUrl || displayPhotoUrl || null,
                            doseText: '1포',
                            timing: '식후 30분',
                            pills: [],
                            pillCountCheck: null,
                            hint: null,
                            hintText: null,
                            needsCheck: false,
                            needsCheckReason: null,
                            slotConfidence: 'handwritten' as const,
                            drugIds: [],
                          };

                        draftSelectedSlots.forEach((slotKey) => {
                          const s = reverseMap[slotKey];
                          if (!nextSlots[s] || nextSlots[s].length === 0) {
                            nextSlots[s] = [{ ...templateCard, slot: s }];
                          }
                        });
                        return nextSlots;
                      });
                    }
                  }
                  setShowSlotModal(false);
                }}
                className="py-3 bg-sky-500 hover:bg-sky-600 text-white rounded-xl font-black text-[17px] transition active:scale-95 cursor-pointer shadow-xs"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1) 복용 타이밍 선택 모달 */}
      {timingModalTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 animate-fade-in"
          onClick={() => setTimingModalTarget(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-[340px] p-5 space-y-4 shadow-2xl border border-slate-200 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="text-[19px] font-black text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-sky-500" />
                <span>식사 기준 복용 타이밍</span>
              </h4>
              <button
                type="button"
                onClick={() => setTimingModalTarget(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {(['식전 30분', '식후 즉시', '식후 30분', '식사 무관'] as MealTiming[]).map(
                (timing) => {
                  const currentSelected =
                    typeof timingModalTarget === 'object' && timingModalTarget !== null
                      ? timingModalTarget.type === 'ocrCard'
                        ? slotCards[timingModalTarget.slot]?.[timingModalTarget.cardIndex]?.timing || '식후 30분'
                        : drugCards[timingModalTarget.cardIndex]?.timing
                      : timingModalTarget === 'morning'
                      ? morningTiming
                      : syrupTiming;
                  const isSelected = currentSelected === timing;
                  return (
                    <button
                      key={timing}
                      type="button"
                      onClick={() => {
                        if (typeof timingModalTarget === 'object' && timingModalTarget !== null) {
                          if (timingModalTarget.type === 'ocrCard') {
                            const { slot, cardIndex } = timingModalTarget;
                            setSlotCards((prev) => {
                              const nextSlot = [...(prev[slot] || [])];
                              if (nextSlot[cardIndex]) {
                                nextSlot[cardIndex] = { ...nextSlot[cardIndex], timing };
                              }
                              return { ...prev, [slot]: nextSlot };
                            });
                          } else {
                            const idx = timingModalTarget.cardIndex;
                            setDrugCards((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, timing } : c))
                            );
                          }
                        } else if (timingModalTarget === 'morning') {
                          setMorningTiming(timing);
                        } else {
                          setSyrupTiming(timing);
                        }
                        setTimingModalTarget(null);
                      }}
                      className={`w-full py-3.5 px-4 rounded-xl text-left font-black text-[17px] flex items-center justify-between transition active:scale-98 cursor-pointer ${
                        isSelected
                          ? 'bg-sky-500 text-white shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      <span>{timing}</span>
                      {isSelected && <Check className="w-5 h-5 stroke-[3]" />}
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2) 투약량 선택 모달 (사용자 요청: [선택 옵션] 문구 삭제) */}
      {doseModalTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 animate-fade-in"
          onClick={() => setDoseModalTarget(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-[340px] p-5 space-y-4 shadow-2xl border border-slate-200 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="text-[19px] font-black text-slate-900">투약량 설정</h4>
              <button
                type="button"
                onClick={() => setDoseModalTarget(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 단위 선택 (포 vs 정) */}
            <div>
              <label className="block text-[16px] font-black text-slate-700 mb-1.5">
                복용 단위
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['포', '정'] as DoseUnit[]).map((unit) => {
                  const currentUnit =
                    typeof doseModalTarget === 'object' && doseModalTarget !== null
                      ? doseModalTarget.type === 'ocrCard'
                        ? (slotCards[doseModalTarget.slot]?.[doseModalTarget.cardIndex]?.doseText || '1포').includes('정')
                          ? '정'
                          : '포'
                        : drugCards[doseModalTarget.cardIndex]?.doseUnit
                      : doseModalTarget === 'morning'
                      ? morningDoseUnit
                      : syrupDoseUnit;
                  const isSelected = currentUnit === unit;
                  return (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => {
                        if (typeof doseModalTarget === 'object' && doseModalTarget !== null) {
                          if (doseModalTarget.type === 'ocrCard') {
                            const { slot, cardIndex } = doseModalTarget;
                            setSlotCards((prev) => {
                              const nextSlot = [...(prev[slot] || [])];
                              if (nextSlot[cardIndex]) {
                                const currentText = nextSlot[cardIndex].doseText || '1포';
                                const num = currentText.match(/\d+/)?.[0] || '1';
                                nextSlot[cardIndex] = { ...nextSlot[cardIndex], doseText: `${num}${unit}` };
                              }
                              return { ...prev, [slot]: nextSlot };
                            });
                          } else {
                            const idx = doseModalTarget.cardIndex;
                            setDrugCards((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, doseUnit: unit } : c))
                            );
                          }
                        } else if (doseModalTarget === 'morning') {
                          setMorningDoseUnit(unit);
                        } else {
                          setSyrupDoseUnit(unit);
                        }
                      }}
                      className={`py-3.5 rounded-xl font-black text-[19px] transition active:scale-95 cursor-pointer ${
                        isSelected
                          ? 'bg-sky-500 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {unit}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 수량 조절 (- 1 +) */}
            <div>
              <label className="block text-[16px] font-black text-slate-700 mb-1.5">
                수량
              </label>
              <div className="flex items-center justify-between gap-3 bg-slate-50 rounded-2xl p-2 border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    if (typeof doseModalTarget === 'object' && doseModalTarget !== null) {
                      if (doseModalTarget.type === 'ocrCard') {
                        const { slot, cardIndex } = doseModalTarget;
                        setSlotCards((prev) => {
                          const nextSlot = [...(prev[slot] || [])];
                          if (nextSlot[cardIndex]) {
                            const currentText = nextSlot[cardIndex].doseText || '1포';
                            const num = Math.max(1, (parseInt(currentText.match(/\d+/)?.[0] || '1', 10)) - 1);
                            const unit = currentText.includes('정') ? '정' : '포';
                            nextSlot[cardIndex] = { ...nextSlot[cardIndex], doseText: `${num}${unit}` };
                          }
                          return { ...prev, [slot]: nextSlot };
                        });
                      } else {
                        const idx = doseModalTarget.cardIndex;
                        setDrugCards((prev) =>
                          prev.map((c, i) =>
                            i === idx ? { ...c, doseCount: Math.max(1, c.doseCount - 1) } : c
                          )
                        );
                      }
                    } else if (doseModalTarget === 'morning') {
                      setMorningDoseCount((c) => Math.max(1, c - 1));
                    } else {
                      setSyrupDoseCount((c) => Math.max(1, c - 1));
                    }
                  }}
                  className="w-12 h-12 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-black text-[22px] text-slate-700 active:scale-95 cursor-pointer shadow-2xs"
                >
                  -
                </button>
                <div className="flex-1 text-center font-black text-[24px] text-sky-600">
                  {typeof doseModalTarget === 'object' && doseModalTarget !== null
                    ? doseModalTarget.type === 'ocrCard'
                      ? (slotCards[doseModalTarget.slot]?.[doseModalTarget.cardIndex]?.doseText || '1포').match(/\d+/)?.[0] || '1'
                      : drugCards[doseModalTarget.cardIndex]?.doseCount
                    : doseModalTarget === 'morning'
                    ? morningDoseCount
                    : syrupDoseCount}
                  <span className="text-[19px] text-slate-700 ml-1">
                    {typeof doseModalTarget === 'object' && doseModalTarget !== null
                      ? doseModalTarget.type === 'ocrCard'
                        ? (slotCards[doseModalTarget.slot]?.[doseModalTarget.cardIndex]?.doseText || '1포').includes('정')
                          ? '정'
                          : '포'
                        : drugCards[doseModalTarget.cardIndex]?.doseUnit
                      : doseModalTarget === 'morning'
                      ? morningDoseUnit
                      : syrupDoseUnit}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof doseModalTarget === 'object' && doseModalTarget !== null) {
                      if (doseModalTarget.type === 'ocrCard') {
                        const { slot, cardIndex } = doseModalTarget;
                        setSlotCards((prev) => {
                          const nextSlot = [...(prev[slot] || [])];
                          if (nextSlot[cardIndex]) {
                            const currentText = nextSlot[cardIndex].doseText || '1포';
                            const num = (parseInt(currentText.match(/\d+/)?.[0] || '1', 10)) + 1;
                            const unit = currentText.includes('정') ? '정' : '포';
                            nextSlot[cardIndex] = { ...nextSlot[cardIndex], doseText: `${num}${unit}` };
                          }
                          return { ...prev, [slot]: nextSlot };
                        });
                      } else {
                        const idx = doseModalTarget.cardIndex;
                        setDrugCards((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, doseCount: c.doseCount + 1 } : c))
                        );
                      }
                    } else if (doseModalTarget === 'morning') {
                      setMorningDoseCount((c) => c + 1);
                    } else {
                      setSyrupDoseCount((c) => c + 1);
                    }
                  }}
                  className="w-12 h-12 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-black text-[22px] text-slate-700 active:scale-95 cursor-pointer shadow-2xs"
                >
                  +
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDoseModalTarget(null)}
              className="w-full py-3.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl font-black text-[17px] transition active:scale-95 cursor-pointer shadow-xs"
            >
              확인
            </button>
          </div>
        </div>
      )}

      {/* 3) 시니어 친화적 복용 기간 설정 모달 (사용자 피드백 6번 대응) */}
      {showPeriodModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 animate-fade-in"
          onClick={() => setShowPeriodModal(false)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-[360px] p-5 space-y-4 shadow-2xl border border-slate-200 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="text-[19px] font-black text-slate-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-sky-500" />
                <span>복용 기간 설정</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowPeriodModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 시작일 간편 퀵 선택 및 직접 지정 (오늘부터, 어제부터, 날짜 선택) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between pl-0.5">
                <label className="text-[16px] font-black text-slate-800">
                  복용 시작일
                </label>
                <span className="text-[13px] font-bold text-slate-400">
                  직접 지정
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPeriodStartDate(getTodayDate());
                    setIsContinuousPeriod(false);
                    setShowDirectCalendar(false);
                  }}
                  className={`py-3 rounded-2xl border-2 font-black text-[15px] sm:text-[16px] transition active:scale-95 cursor-pointer ${
                    !showDirectCalendar && isSameDay(periodStartDate, getTodayDate())
                      ? 'bg-sky-500 border-sky-500 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 hover:bg-sky-50 hover:border-sky-300 text-slate-800'
                  }`}
                >
                  오늘부터
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const yesterday = getTodayDate();
                    yesterday.setDate(yesterday.getDate() - 1);
                    setPeriodStartDate(yesterday);
                    setIsContinuousPeriod(false);
                    setShowDirectCalendar(false);
                  }}
                  className={`py-3 rounded-2xl border-2 font-black text-[15px] sm:text-[16px] transition active:scale-95 cursor-pointer ${
                    !showDirectCalendar && isYesterday(periodStartDate)
                      ? 'bg-sky-500 border-sky-500 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 hover:bg-sky-50 hover:border-sky-300 text-slate-800'
                  }`}
                >
                  어제부터
                </button>
                <button
                  type="button"
                  onClick={() => setShowDirectCalendar((prev) => !prev)}
                  className={`py-3 rounded-2xl border-2 font-black text-[15px] sm:text-[16px] transition active:scale-95 cursor-pointer flex items-center justify-center gap-1 ${
                    showDirectCalendar
                      ? 'bg-sky-500 border-sky-500 text-white shadow-xs'
                      : 'bg-slate-50 border-slate-200 hover:bg-sky-50 hover:border-sky-300 text-slate-800'
                  }`}
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>날짜 선택</span>
                </button>
              </div>

              {/* 직접 지정 달력 뷰 (시작과 끝 날짜 클릭) */}
              {showDirectCalendar && (
                <div className="rounded-2xl border border-sky-200 bg-sky-50/40 p-3 space-y-2.5 animate-scale-in">
                  <div className="flex items-center justify-between px-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCalendarViewMonth(
                          new Date(calendarViewMonth.getFullYear(), calendarViewMonth.getMonth() - 1, 1)
                        );
                      }}
                      className="p-1 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-white cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <span className="text-[16px] font-black text-slate-800">
                      {calendarViewMonth.getFullYear()}년 {calendarViewMonth.getMonth() + 1}월
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCalendarViewMonth(
                          new Date(calendarViewMonth.getFullYear(), calendarViewMonth.getMonth() + 1, 1)
                        );
                      }}
                      className="p-1 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-white cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>

                  {/* 요일 헤더 (글씨 확대) */}
                  <div className="grid grid-cols-7 text-center text-[14px] font-black text-slate-500 py-1">
                    <span className="text-rose-500">일</span>
                    <span>월</span>
                    <span>화</span>
                    <span>수</span>
                    <span>목</span>
                    <span>금</span>
                    <span className="text-sky-500">토</span>
                  </div>

                  {/* 날짜 그리드 (글씨 확대) */}
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {calendarDays.map((item, idx) => {
                      const isStart = isSameDay(item.date, periodStartDate);
                      const isEnd = isSameDay(item.date, calculatedEndDate);
                      const isInRange =
                        item.date >= periodStartDate && item.date <= calculatedEndDate;

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleCalendarDateClick(item.date)}
                          className={`h-9 sm:h-10 rounded-xl text-[15px] sm:text-[16px] font-black transition flex items-center justify-center cursor-pointer ${
                            isStart || isEnd
                              ? 'bg-sky-500 text-white font-black shadow-xs'
                              : isInRange
                              ? 'bg-sky-200 text-sky-900'
                              : item.isCurrentMonth
                              ? 'text-slate-700 hover:bg-white'
                              : 'text-slate-300'
                          }`}
                        >
                          {item.date.getDate()}
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-[13px] text-center font-bold text-sky-800">
                    시작 날짜와 끝 날짜를 순서대로 눌러주세요.
                  </p>
                </div>
              )}
            </div>

            {/* 복용 일수 퀵 버튼 (3일분, 7일분, 1달분, 2달분, 계속) */}
            <div className="space-y-1.5 pt-1">
              <label className="block text-[16px] font-black text-slate-800">
                처방받은 기간 선택
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { days: 3, label: '3일분' },
                  { days: 7, label: '7일분' },
                  { days: 30, label: '1달분' },
                  { days: 60, label: '2달분' },
                ].map((item) => {
                  const isSelected = !isContinuousPeriod && periodDays === item.days;
                  return (
                    <button
                      key={item.days}
                      type="button"
                      onClick={() => {
                        setIsContinuousPeriod(false);
                        setPeriodDays(item.days);
                      }}
                      className={`py-3.5 rounded-2xl font-black text-[17px] transition active:scale-95 cursor-pointer ${
                        isSelected
                          ? 'bg-sky-500 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setIsContinuousPeriod(true)}
                  className={`col-span-2 py-3.5 rounded-2xl font-black text-[17px] transition active:scale-95 cursor-pointer ${
                    isContinuousPeriod
                      ? 'bg-sky-500 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                  }`}
                >
                  계속
                </button>
              </div>
            </div>

            {/* 세부 일수 조절 (- 1일 +) */}
            <div className="flex items-center justify-between gap-3 bg-slate-50 rounded-2xl p-2.5 border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setIsContinuousPeriod(false);
                  setPeriodDays((d) => Math.max(1, d - 1));
                }}
                className="w-12 h-12 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-black text-[22px] text-slate-700 active:scale-95 cursor-pointer shadow-2xs"
              >
                -
              </button>
              <div className="text-center font-black text-[19px] text-slate-800">
                {isContinuousPeriod ? (
                  <span className="text-sky-600 text-[21px]">계속 복용</span>
                ) : (
                  <>
                    총 <span className="text-sky-600 text-[23px]">{periodDays}</span> 일간 복용
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsContinuousPeriod(false);
                  setPeriodDays((d) => d + 1);
                }}
                className="w-12 h-12 rounded-xl bg-white border border-slate-300 flex items-center justify-center font-black text-[22px] text-slate-700 active:scale-95 cursor-pointer shadow-2xs"
              >
                +
              </button>
            </div>

            {/* 계산 결과 안내 (테두리/배경 없이 확정 표기) */}
            <div className="text-center py-1">
              <span className="text-[16px] sm:text-[17px] font-black text-slate-800">
                복용 기간 : {formatDateStr(periodStartDate)} ~ {isContinuousPeriod ? '계속 복용' : `${formatDateStr(calculatedEndDate)} (${periodDays}일)`}
              </span>
            </div>

            <button
              type="button"
              onClick={handleSavePeriod}
              className="w-full py-4 bg-sky-500 hover:bg-sky-600 text-white rounded-2xl font-black text-[18px] transition active:scale-95 cursor-pointer shadow-xs"
            >
              이 기간으로 설정하기
            </button>
          </div>
        </div>
      )}

      {/* 4) 공공데이터포털 식약처 API 연동 + 약 추가 모달 (사용자 피드백 4번 대응) */}
      {showAddPillModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 animate-fade-in"
          onClick={() => setShowAddPillModal(false)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-[380px] p-5 space-y-4 shadow-2xl border border-slate-200 animate-scale-in max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 헤더 */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 flex-shrink-0">
              <h4 className="text-[19px] font-black text-slate-900">약 추가하기</h4>
              <button
                type="button"
                onClick={() => setShowAddPillModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 검색창 */}
            <div className="relative flex-shrink-0">
              <input
                type="text"
                value={drugSearchQuery}
                onChange={(e) => setDrugSearchQuery(e.target.value)}
                placeholder="약 이름을 검색하세요 (예: 타이레놀, 게보린)"
                className="w-full rounded-2xl border-2 border-sky-400 bg-sky-50/30 pl-11 pr-10 py-3 text-[16px] font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-300"
                autoFocus
              />
              <Search className="w-5 h-5 text-sky-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              {drugSearchQuery && (
                <button
                  type="button"
                  onClick={() => setDrugSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* 검색 결과 리스트 */}
            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 min-h-[160px] max-h-[280px]">
              {isSearchingDrug ? (
                <div className="p-8 text-center space-y-2 text-slate-500">
                  <Loader2 className="w-7 h-7 text-sky-500 animate-spin mx-auto" />
                  <p className="text-[15px] font-bold text-slate-600">
                    식약처 의약품 데이터에서 검색 중...
                  </p>
                </div>
              ) : drugSearchResults.length > 0 ? (
                drugSearchResults.map((drug) => (
                  <div
                    key={drug.itemSeq}
                    className="p-3 bg-slate-50 hover:bg-sky-50/50 rounded-2xl border border-slate-200 flex items-center justify-between gap-2.5 transition"
                  >
                    <div className="flex-1 min-w-0">
                      <h5 className="text-[17px] font-black text-slate-900 truncate">
                        {drug.itemName}
                      </h5>
                      {drug.entpName && (
                        <p className="text-[15px] font-bold text-slate-500">
                          {drug.entpName}
                        </p>
                      )}
                      <p className="text-[15px] text-slate-600 truncate mt-0.5">
                        {getBriefEffect(drug.efcyQesitm)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectDrugToAdd(drug.itemName, drug)}
                      className="px-4 py-2.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl text-[16px] font-black shrink-0 transition active:scale-95 cursor-pointer shadow-2xs"
                    >
                      추가
                    </button>
                  </div>
                ))
              ) : debouncedDrugQuery ? (
                <div className="p-6 text-center space-y-3">
                  <p className="text-[16px] font-bold text-slate-700">
                    검색 결과가 없습니다.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectDrugToAdd(debouncedDrugQuery)}
                    className="py-3 px-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-[16px] font-black shadow-2xs transition active:scale-95 cursor-pointer"
                  >
                    '{debouncedDrugQuery}' 이름으로 직접 추가하기
                  </button>
                </div>
              ) : (
                <div className="p-6 text-center text-slate-600 text-[16px] font-bold leading-relaxed">
                  찾으시는 약의 이름(예: 소론도, 타이레놀 등)을 입력하시면 식약처 공공데이터에서 약 정보를 검색해 드립니다.
                </div>
              )}
            </div>

            {/* 하단 닫기 */}
            <div className="pt-2 border-t border-slate-100 flex-shrink-0">
              <button
                type="button"
                onClick={() => setShowAddPillModal(false)}
                className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-[16px] transition cursor-pointer"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5) 등록 완료 화면: 시안(med_registered.html) 기준 */}
      {showSuccessModal && !editingMedicine && (
        <MedRegisteredScreen
          onConfirm={handleConfirmSuccess}
          hospitalName={medicineTitle.trim() || '다녀온 병원'}
          durationText={
            intakePeriod ||
            (isContinuousPeriod
              ? `${formatDateStr(periodStartDate)} ~ 계속 복용`
              : `${formatDateStr(periodStartDate)} ~ ${formatDateStr(calculatedEndDate)} (${periodDays}일)`)
          }
        />
      )}

      {/* 수정 모드 완료 모달 */}
      {showSuccessModal && editingMedicine && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-[320px] w-full text-center shadow-2xl space-y-4 border border-slate-100 animate-scale-in">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-inner">
              <Sparkles className="w-9 h-9 stroke-[2.5]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[22px] font-black text-slate-900 tracking-tight">
                수정을 완료했어요!
              </h3>
            </div>
            <button
              type="button"
              onClick={handleConfirmSuccess}
              className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-600 text-white font-black text-[18px] rounded-xl transition active:scale-95 cursor-pointer shadow-md"
            >
              확인
            </button>
          </div>
        </div>
      )}

      {/* 6) 약 삭제 확인 모달 */}
      {showDeleteConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-[320px] w-full text-center shadow-2xl space-y-4 border border-slate-100 animate-scale-in">
            <div className="w-16 h-16 mx-auto rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shadow-inner ring-4 ring-rose-50">
              <AlertTriangle className="w-8 h-8 stroke-[2.5]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[20px] font-black text-slate-900 tracking-tight">
                약을 삭제하시겠습니까?
              </h3>
              <p className="text-[15px] font-semibold text-slate-600 leading-snug">
                삭제한 약과 복약 일정은<br />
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

      {/* 7) 항목 개별 삭제 이중 확인 모달 (스크롤 도중 오작동 방지) */}
      {itemDeleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-[320px] w-full text-center shadow-2xl space-y-4 border border-slate-100 animate-scale-in">
            <div className="w-16 h-16 mx-auto rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shadow-inner ring-4 ring-rose-50">
              <AlertTriangle className="w-8 h-8 stroke-[2.5]" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[20px] font-black text-slate-900 tracking-tight">
                정말 삭제하시겠습니까?
              </h3>
              <p className="text-[15px] font-semibold text-slate-600 leading-snug">
                {itemDeleteTarget.title ? (
                  <>
                    <span className="text-slate-900 font-bold">{itemDeleteTarget.title}</span> 항목을<br />
                    삭제하시겠습니까?
                  </>
                ) : (
                  <>
                    선택한 항목이<br />
                    목록에서 제거됩니다
                  </>
                )}
              </p>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setItemDeleteTarget(null)}
                className="flex-1 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-[16px] transition cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleConfirmItemDelete}
                className="flex-1 py-3.5 bg-rose-500 hover:bg-rose-600 text-white font-black text-[16px] rounded-xl shadow-lg shadow-rose-500/30 transition active:scale-95 cursor-pointer"
              >
                삭제하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

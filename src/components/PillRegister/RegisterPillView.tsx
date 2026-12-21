// =================================================================
// [C담당자 - Register] RegisterPillView.tsx
// 사진 업로드 및 등록 최종 확인 메인 페이지
// medPipeline.ts 및 UI_출력_규칙.md 100% 완전 준수 아키텍처
// - 3가지 진입 모드 (약 사진 촬영하기 / 앨범에서 약 사진 가져오기 / 직접 등록하기)
// - 시니어 친화적 1단계 처방전 + 2단계 실물 약 순차 가이드 및 3대 촬영 수칙
// - GeminiOCRService (extractDocument, observePhoto, verifyCrop) 연동
// - retake 감지 시 즉시 재촬영 화면 강제 진입
// - RegisterForm 렌더링 및 dajeongStore 최종 저장
// =================================================================

import React, { useState, useRef } from 'react';
import { useDajeongStore } from '../../store/dajeongStore';
import { useActiveSenior } from '../../context/ActiveSeniorContext';
import { MedicineItem, MedicineTimeSlot } from '../../types';
import {
  runMedicationPipeline,
  ScheduledCard,
  PillLine,
  Slot,
  SLOT_ORDER,
} from './GeminiOCRService';
import { RegisterForm } from './RegisterForm';
import {
  Camera,
  Image as ImageIcon,
  Images,
  Sparkles,
  Loader2,
  AlertTriangle,
  RotateCcw,
  Edit3,
  CheckCircle2,
  ArrowLeft,
  Bug,
  FileText,
  Check,
  ChevronRight,
  ShieldCheck,
  Search,
  X,
  Plus,
  Pill,
} from 'lucide-react';
import {
  searchDrugsFromApi,
  DrugItem,
  getBriefEffect,
} from '../../features/medicine/drugApiService';

interface RegisterPillViewProps {
  initialMedicine?: MedicineItem | null;
  onBack?: () => void;
  onSuccess?: () => void;
}

type ViewStep =
  | 'MODE_SELECT'
  | 'PHOTO_GUIDE'
  | 'CAMERA_STEP1'
  | 'CAMERA_STEP2'
  | 'ALBUM_UPLOAD'
  | 'SCANNING'
  | 'RETAKE'
  | 'DETAIL_FORM'
  | 'SUCCESS';

interface DebugErrorState {
  message: string;
  stack?: string;
}

const parseDosageHelper = (rawText: string) => {
  const trimmed = (rawText || '').trim();
  const parenIndex = trimmed.indexOf('(');
  if (parenIndex !== -1) {
    const dosage = trimmed.substring(0, parenIndex).trim();
    let pillName = trimmed.substring(parenIndex).trim();
    if (pillName.startsWith('(') && pillName.endsWith(')')) {
      pillName = pillName.slice(1, -1).trim();
    }
    return { dosage, pillName };
  }
  return { dosage: trimmed, pillName: '' };
};

const mapTimeSlotToSlot = (slot?: MedicineTimeSlot): Slot => {
  switch (slot) {
    case 'MORNING':
      return 'morning';
    case 'LUNCH':
      return 'lunch';
    case 'DINNER':
      return 'dinner';
    case 'BEDTIME':
      return 'bedtime';
    default:
      return 'morning';
  }
};

export const RegisterPillView: React.FC<RegisterPillViewProps> = ({
  initialMedicine,
  onBack = () => alert('준비 중인 기능입니다.'),
  onSuccess = () => alert('준비 중인 기능입니다.'),
}) => {
  const { addMedicines, deleteMedicines, medicines, role, senior } = useDajeongStore();
  const { activeSeniorId, targetSeniorId } = useActiveSenior();
  const effectiveSeniorId =
    (role === 'SENIOR'
      ? (senior?.id || targetSeniorId || activeSeniorId)
      : (targetSeniorId || activeSeniorId || senior?.id)) || 'senior_01';

  const [step, setStep] = useState<ViewStep>('MODE_SELECT');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchResults, setSearchResults] = useState<DrugItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoadingSearch, setIsLoadingSearch] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedDrugs, setSelectedDrugs] = useState<DrugItem[]>([]);
  const [dropdownTarget, setDropdownTarget] = useState<'envelope' | 'pills' | null>(null);
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);

  // 검색어 디바운스 (250ms)
  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 250);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // 의약품 실시간 검색 호출
  React.useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults([]);
      setTotalCount(0);
      setIsLoadingSearch(false);
      setHasSearched(false);
      return;
    }

    let isCancelled = false;
    setIsLoadingSearch(true);
    setHasSearched(true);

    searchDrugsFromApi(debouncedQuery, 20)
      .then((res) => {
        if (!isCancelled) {
          setSearchResults(res.items);
          setTotalCount(res.totalCount);
          setIsLoadingSearch(false);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.error('API Error:', err);
          setIsLoadingSearch(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [debouncedQuery]);

  // 약 선택 / 선택 해제 토글
  const handleToggleSelectDrug = (drug: DrugItem) => {
    setSelectedDrugs((prev) => {
      const exists = prev.some((item) => item.itemSeq === drug.itemSeq);
      if (exists) {
        return prev.filter((item) => item.itemSeq !== drug.itemSeq);
      } else {
        return [...prev, drug];
      }
    });
  };

  // 선택된 약 개별 삭제
  const handleRemoveSelectedDrug = (itemSeq: string) => {
    setSelectedDrugs((prev) => prev.filter((item) => item.itemSeq !== itemSeq));
  };

  // 선택한 검색 약으로 등록 진행 (DETAIL_FORM으로 이동)
  const handleProceedWithSelectedDrugs = (drugsToRegister: DrugItem[]) => {
    if (drugsToRegister.length === 0) return;

    const medTitle =
      drugsToRegister.length === 1
        ? drugsToRegister[0].itemName
        : `${drugsToRegister[0].itemName} 외 ${drugsToRegister.length - 1}개`;

    setTitle(medTitle);
    setHospitalName(null);
    setPrescriptionDate(new Date().toISOString().split('T')[0]);
    setPeriodText('3일간 복용');

    const newImagesMap = new Map<ScheduledCard, string | null>();

    const createCardsForSlot = (slot: Slot): ScheduledCard[] => {
      return [
        {
          kind: 'pouch',
          slot,
          slotConfidence: 'default',
          drugIds: drugsToRegister.map((_, idx) => `search_${slot}_${idx}`),
          title: medTitle,
          image: null,
          imageUrl: drugsToRegister[0]?.itemImage || null,
          doseText: '1포',
          timing: '식후 30분',
          pills: drugsToRegister.map((d, idx) => ({
            drugId: `search_${slot}_${idx}`,
            name: d.itemName,
            doseText: '1정',
          })),
          pillCountCheck: 'match',
          hint: null,
          hintText: null,
          needsCheck: false,
          needsCheckReason: null,
        },
      ];
    };

    const initialSlots: Record<Slot, ScheduledCard[]> = {
      morning: createCardsForSlot('morning'),
      lunch: createCardsForSlot('lunch'),
      dinner: createCardsForSlot('dinner'),
      bedtime: [],
    };

    initialSlots.morning.forEach((c) => newImagesMap.set(c, c.imageUrl || null));
    initialSlots.lunch.forEach((c) => newImagesMap.set(c, c.imageUrl || null));
    initialSlots.dinner.forEach((c) => newImagesMap.set(c, c.imageUrl || null));

    setSlots(initialSlots);
    setImagesMap(newImagesMap);
    setReviewedSlots({
      morning: false,
      lunch: false,
      dinner: false,
      bedtime: false,
    });

    setActiveSlot('morning');
    setStep('DETAIL_FORM');
  };

  // 환경변수 API 키 존재 여부 확인
  const envObj = (import.meta as unknown as { env: Record<string, any> }).env || {};
  const isDev = Boolean(envObj.DEV);
  const currentApiKey = envObj.VITE_GEMINI_API_KEY || envObj.GEMINI_API_KEY;
  const isApiKeyMissing =
    !currentApiKey ||
    currentApiKey.trim() === '' ||
    currentApiKey === 'YOUR_GEMINI_API_KEY';

  // 파일 업로드 상태
  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  const [prescriptionPreview, setPrescriptionPreview] = useState<string | null>(null);
  const [pillsFile, setPillsFile] = useState<File | null>(null);
  const [pillsPreview, setPillsPreview] = useState<string | null>(null);

  // 카메라 전용 input refs (capture="environment")
  const cameraPrescriptionInputRef = useRef<HTMLInputElement>(null);
  const cameraPillsInputRef = useRef<HTMLInputElement>(null);

  // 앨범 전용 input refs (no capture)
  const albumPrescriptionInputRef = useRef<HTMLInputElement>(null);
  const albumPillsInputRef = useRef<HTMLInputElement>(null);

  // 파이프라인 결과 및 상태
  const [title, setTitle] = useState('');
  const [hospitalName, setHospitalName] = useState<string | null>(null);
  const [prescriptionDate, setPrescriptionDate] = useState<string | null>(null);
  const [periodText, setPeriodText] = useState('');
  const [slots, setSlots] = useState<Record<Slot, ScheduledCard[]>>({
    morning: [],
    lunch: [],
    dinner: [],
    bedtime: [],
  });
  const [imagesMap, setImagesMap] = useState<Map<ScheduledCard, string | null>>(new Map());

  // 4대 시간대별 사용자 확인 완료 상태
  const [reviewedSlots, setReviewedSlots] = useState<Record<Slot, boolean>>({
    morning: false,
    lunch: false,
    dinner: false,
    bedtime: false,
  });

  // 수정 모드 진입 시 초기 데이터 주입
  React.useEffect(() => {
    if (initialMedicine) {
      setStep('DETAIL_FORM');
      const hosp = initialMedicine.hospitalName || initialMedicine.name;
      setHospitalName(hosp);
      setTitle(initialMedicine.name || hosp);
      const extractedPeriod =
        initialMedicine.precautions?.split('/')?.[0]?.trim() ||
        '2026-12-07 기준 (3일간 복용)';
      setPeriodText(extractedPeriod);

      const targetSlot = mapTimeSlotToSlot(initialMedicine.timeSlot);
      setActiveSlot(targetSlot);

      // 동일 병원 또는 해당 약에 연관된 등록 목록 조회
      const matchingMeds = medicines.filter(
        (m) =>
          (m.hospitalName && m.hospitalName === hosp) ||
          m.name === initialMedicine.name ||
          m.id === initialMedicine.id
      );

      const initialSlots: Record<Slot, ScheduledCard[]> = {
        morning: [],
        lunch: [],
        dinner: [],
        bedtime: [],
      };
      const newImagesMap = new Map<ScheduledCard, string | null>();

      const slotKeys: Slot[] = ['morning', 'lunch', 'dinner', 'bedtime'];
      const slotMap: Record<Slot, MedicineTimeSlot> = {
        morning: 'MORNING',
        lunch: 'LUNCH',
        dinner: 'DINNER',
        bedtime: 'BEDTIME',
      };

      slotKeys.forEach((s) => {
        const medsInSlot = matchingMeds.filter((m) => m.timeSlot === slotMap[s]);
        medsInSlot.forEach((med, mIdx) => {
          if (med.photoItems && med.photoItems.length > 0) {
            med.photoItems.forEach((pItem, pIdx) => {
              const { dosage, pillName } = parseDosageHelper(pItem.dosageText);
              const cardTitle = pillName || (med.pills && med.pills[pIdx]) || med.name;
              const img = pItem.imageUrl || med.imageUrl || null;
              const card: ScheduledCard = {
                kind: 'pouch',
                slot: s,
                title: cardTitle,
                image: null,
                imageUrl: img,
                doseText: dosage || '1포',
                timing: '식후 30분',
                pills:
                  med.pills && med.pills.length > 0
                    ? med.pills.map((p, idx) => ({
                        drugId: `p_${s}_${mIdx}_${pIdx}_${idx}`,
                        name: p,
                        doseText: '1정',
                      }))
                    : [{ drugId: `p_${s}_${mIdx}_${pIdx}_0`, name: cardTitle, doseText: '1정' }],
                pillCountCheck: 'match',
                hint: null,
                hintText: null,
                needsCheck: false,
                needsCheckReason: null,
                slotConfidence: 'handwritten',
                drugIds: [`d_${s}_${mIdx}_${pIdx}`],
              };
              initialSlots[s].push(card);
              newImagesMap.set(card, img);
            });
          } else {
            const img = med.imageUrl || null;
            const card: ScheduledCard = {
              kind: 'pouch',
              slot: s,
              title: med.name,
              image: null,
              imageUrl: img,
              doseText: med.dosageText || '1포',
              timing: '식후 30분',
              pills:
                med.pills && med.pills.length > 0
                  ? med.pills.map((p, idx) => ({
                      drugId: `p_${s}_${mIdx}_${idx}`,
                      name: p,
                      doseText: '1정',
                    }))
                  : [{ drugId: `p_${s}_${mIdx}_0`, name: med.name, doseText: '1정' }],
              pillCountCheck: 'match',
              hint: null,
              hintText: null,
              needsCheck: false,
              needsCheckReason: null,
              slotConfidence: 'handwritten',
              drugIds: [`d_${s}_${mIdx}`],
            };
            initialSlots[s].push(card);
            newImagesMap.set(card, img);
          }
        });
      });

      // 만약 해당 시간대에 카드가 비어 있다면 초기약 기준으로 1개 카드 생성
      if (initialSlots[targetSlot].length === 0) {
        const img = initialMedicine.imageUrl || null;
        const card: ScheduledCard = {
          kind: 'pouch',
          slot: targetSlot,
          title: initialMedicine.name,
          image: null,
          imageUrl: img,
          doseText: initialMedicine.dosageText || '1포',
          timing: '식후 30분',
          pills:
            initialMedicine.pills && initialMedicine.pills.length > 0
              ? initialMedicine.pills.map((p, idx) => ({
                  drugId: `p_init_${idx}`,
                  name: p,
                  doseText: '1정',
                }))
              : [{ drugId: 'p_init_0', name: initialMedicine.name, doseText: '1정' }],
          pillCountCheck: 'match',
          hint: null,
          hintText: null,
          needsCheck: false,
          needsCheckReason: null,
          slotConfidence: 'handwritten',
          drugIds: ['d_init_0'],
        };
        initialSlots[targetSlot].push(card);
        newImagesMap.set(card, img);
      }

      setSlots(initialSlots);
      setImagesMap(newImagesMap);
      setReviewedSlots({
        morning: initialSlots.morning.length > 0,
        lunch: initialSlots.lunch.length > 0,
        dinner: initialSlots.dinner.length > 0,
        bedtime: initialSlots.bedtime.length > 0,
      });
    }
  }, [initialMedicine]);

  const [activeSlot, setActiveSlot] = useState<Slot>('morning');

  // 재촬영 안내 상태 (retake)
  const [retakeInfo, setRetakeInfo] = useState<{
    message: string;
    drugNames: string[];
  } | null>(null);

  // 에러 상태
  const [debugError, setDebugError] = useState<DebugErrorState | null>(null);

  // 1. 처방전 파일 선택 핸들러
  const handlePrescriptionChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPrescriptionFile(file);
      setPrescriptionPreview(URL.createObjectURL(file));
    }
  };

  // 2. 실물 약 파일 선택 핸들러
  const handlePillsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPillsFile(file);
      setPillsPreview(URL.createObjectURL(file));
    }
  };

  // 3. 파이프라인 분석 시작
  const handleStartAnalysis = async () => {
    const docFile = prescriptionFile || pillsFile;
    const physFile = prescriptionFile ? pillsFile : null;

    if (!docFile) {
      alert('약봉투 또는 약 실물 사진을 1장 이상 등록해 주세요.');
      return;
    }

    setStep('SCANNING');
    setDebugError(null);
    setRetakeInfo(null);

    try {
      const output = await runMedicationPipeline(docFile, physFile);
      const { result, images, rawDoc } = output;

      console.log('[Pipeline Output Log]:', result.log);

      // 0. 재촬영(retake) 검사: 복용 횟수를 못 읽었거나 약이 하나도 없을 때
      if (result.retake) {
        setRetakeInfo({
          message: result.retake.message,
          drugNames: result.retake.drugNames || [],
        });
        setStep('RETAKE');
        return;
      }

      // 제목 및 병원명 세팅
      setTitle(result.title || '');
      setHospitalName(rawDoc?.hospitalName || null);
      setPrescriptionDate(result.period.start || null);

      // 복용 기간 텍스트 세팅
      let periodStr = '';
      if (result.period.start && result.period.days) {
        periodStr = `${result.period.start} 기준 (${result.period.days}일간 복용)`;
      } else if (result.period.days) {
        periodStr = `${result.period.days}일간 복용`;
      } else if (result.period.start) {
        periodStr = `${result.period.start} 처방`;
      }
      setPeriodText(periodStr);

      setSlots(result.slots);
      setImagesMap(images || new Map());

      setReviewedSlots({
        morning: false,
        lunch: false,
        dinner: false,
        bedtime: false,
      });

      // 첫 번째 약이 있는 시간대로 탭 포커스
      const firstSlotWithCards = SLOT_ORDER.find((s) => (result.slots[s] || []).length > 0);
      setActiveSlot(firstSlotWithCards || 'morning');

      setStep('DETAIL_FORM');
    } catch (err: any) {
      console.error('Gemini OCR Detailed Error:', err);
      setDebugError({
        message: err?.message || String(err),
        stack: err?.stack,
      });
      setRetakeInfo({
        message: '사진을 분석하는 도중 오류가 발생했습니다. 다시 촬영해 주시거나 직접 입력해 주세요.',
        drugNames: [],
      });
      setStep('RETAKE');
    }
  };

  // 직접 등록하기 모드 초기화 (4대 시간대 기본 빈 카드 제공)
  const handleStartManualEntry = (customName?: string) => {
    const medTitle = customName?.trim() || '새로 등록하는 약';
    setTitle(medTitle);
    setHospitalName(null);
    setPrescriptionDate(new Date().toISOString().split('T')[0]);
    setPeriodText('3일간 복용');

    const createInitialBlankCard = (slot: Slot): ScheduledCard => ({
      kind: 'pouch',
      slot,
      slotConfidence: 'default',
      drugIds: [`manual_${slot}_1`],
      title: customName?.trim() || '약국 조제약',
      image: null,
      doseText: '1포',
      timing: '식후 30분',
      pills: [
        {
          drugId: `manual_${slot}_1`,
          name: customName?.trim() || '복용할 약 이름',
          doseText: '1정',
        },
      ],
      pillCountCheck: null,
      hint: null,
      hintText: null,
      needsCheck: false,
      needsCheckReason: null,
    });

    setSlots({
      morning: [createInitialBlankCard('morning')],
      lunch: [createInitialBlankCard('lunch')],
      dinner: [createInitialBlankCard('dinner')],
      bedtime: [createInitialBlankCard('bedtime')],
    });

    setImagesMap(new Map());

    setReviewedSlots({
      morning: false,
      lunch: false,
      dinner: false,
      bedtime: false,
    });

    setActiveSlot('morning');
    setStep('DETAIL_FORM');
  };

  // 재촬영하기 핸들러
  const handleRetake = () => {
    setRetakeInfo(null);
    setDebugError(null);
    setPrescriptionFile(null);
    setPrescriptionPreview(null);
    setPillsFile(null);
    setPillsPreview(null);
    setStep('MODE_SELECT');
  };

  // 시간대 확인 완료 핸들러 (토글 및 다음 미확인 탭 자동 이동)
  const handleConfirmCurrentSlot = (slot: Slot) => {
    const willBeConfirmed = !reviewedSlots[slot];
    const newReviewed = {
      ...reviewedSlots,
      [slot]: willBeConfirmed,
    };
    setReviewedSlots(newReviewed);

    // 확인 완료 시 다음 미확인 탭으로 자동 유도
    if (willBeConfirmed) {
      const currentIndex = SLOT_ORDER.indexOf(slot);
      let nextSlot = SLOT_ORDER.slice(currentIndex + 1).find((k) => !newReviewed[k]);
      if (!nextSlot) {
        nextSlot = SLOT_ORDER.slice(0, currentIndex).find((k) => !newReviewed[k]);
      }
      if (nextSlot) {
        setActiveSlot(nextSlot);
      }
    }
  };

  // 카드 수정
  const handleUpdateCard = (slot: Slot, cardIndex: number, updated: ScheduledCard) => {
    setSlots((prev) => {
      const list = [...prev[slot]];
      const oldCard = list[cardIndex];
      const img = updated.imageUrl ?? oldCard?.imageUrl ?? imagesMap.get(oldCard) ?? null;
      const updatedCard = { ...updated, imageUrl: img };
      list[cardIndex] = updatedCard;
      setImagesMap((prevMap) => {
        const nextMap = new Map(prevMap);
        nextMap.set(updatedCard, img);
        return nextMap;
      });
      return { ...prev, [slot]: list };
    });
  };

  // 카드 추가
  const handleAddCardToSlot = (slot: Slot, newCard: ScheduledCard) => {
    setSlots((prev) => ({
      ...prev,
      [slot]: [...prev[slot], newCard],
    }));
  };

  // 카드 삭제
  const handleRemoveCardFromSlot = (slot: Slot, cardIndex: number) => {
    setSlots((prev) => {
      const list = prev[slot].filter((_, i) => i !== cardIndex);
      return { ...prev, [slot]: list };
    });
  };

  // 알약 추가
  const handleAddPillToCard = (slot: Slot, cardIndex: number, newPill: PillLine) => {
    setSlots((prev) => {
      const list = [...prev[slot]];
      const target = list[cardIndex];
      if (target && target.kind === 'pouch') {
        const img = target.imageUrl ?? imagesMap.get(target) ?? null;
        const updatedPills = [...(target.pills || []), newPill];
        const updatedCard = { ...target, pills: updatedPills, imageUrl: img };
        list[cardIndex] = updatedCard;
        setImagesMap((prevMap) => {
          const nextMap = new Map(prevMap);
          nextMap.set(updatedCard, img);
          return nextMap;
        });
      }
      return { ...prev, [slot]: list };
    });
  };

  // 알약 삭제
  const handleRemovePillFromCard = (slot: Slot, cardIndex: number, pillIndex: number) => {
    setSlots((prev) => {
      const list = [...prev[slot]];
      const target = list[cardIndex];
      if (target && target.kind === 'pouch' && target.pills) {
        const img = target.imageUrl ?? imagesMap.get(target) ?? null;
        const updatedPills = target.pills.filter((_, i) => i !== pillIndex);
        const updatedCard = { ...target, pills: updatedPills, imageUrl: img };
        list[cardIndex] = updatedCard;
        setImagesMap((prevMap) => {
          const nextMap = new Map(prevMap);
          nextMap.set(updatedCard, img);
          return nextMap;
        });
      }
      return { ...prev, [slot]: list };
    });
  };

  // 알약 수정
  const handleUpdatePillInCard = (
    slot: Slot,
    cardIndex: number,
    pillIndex: number,
    updatedPill: PillLine
  ) => {
    setSlots((prev) => {
      const list = [...prev[slot]];
      const target = list[cardIndex];
      if (target && target.kind === 'pouch' && target.pills) {
        const img = target.imageUrl ?? imagesMap.get(target) ?? null;
        const updatedPills = [...target.pills];
        updatedPills[pillIndex] = updatedPill;
        const updatedCard = { ...target, pills: updatedPills, imageUrl: img };
        list[cardIndex] = updatedCard;
        setImagesMap((prevMap) => {
          const nextMap = new Map(prevMap);
          nextMap.set(updatedCard, img);
          return nextMap;
        });
      }
      return { ...prev, [slot]: list };
    });
  };

  // 4개 시간대 전수 검토 완료 여부
  const allSlotsReviewed =
    reviewedSlots.morning &&
    reviewedSlots.lunch &&
    reviewedSlots.dinner &&
    reviewedSlots.bedtime;

  // 최종 복용 일정 등록 완료 (useDajeongStore 저장)
  const handleFinalSubmit = () => {
    const slotConfigMap: Record<Slot, { key: MedicineTimeSlot; label: string; defaultTime: string }> = {
      morning: { key: 'MORNING', label: '아침', defaultTime: '08:30' },
      lunch: { key: 'LUNCH', label: '점심', defaultTime: '12:30' },
      dinner: { key: 'DINNER', label: '저녁', defaultTime: '18:30' },
      bedtime: { key: 'BEDTIME', label: '취침전', defaultTime: '21:00' },
    };

    const itemsToSave: Array<Omit<import('../../types').MedicineItem, 'id' | 'createdAt'>> = [];

    SLOT_ORDER.forEach((s) => {
      const cardsInSlot = slots[s];
      if (cardsInSlot && cardsInSlot.length > 0) {
        const config = slotConfigMap[s];
        const pillDescriptions: string[] = [];
        let firstCropUrl: string | undefined = undefined;

        cardsInSlot.forEach((card) => {
          const imgUrl = card.imageUrl || imagesMap.get(card) || null;
          if (!firstCropUrl && imgUrl) {
            firstCropUrl = imgUrl;
          }

          if (card.kind === 'pouch' && card.pills && card.pills.length > 0) {
            card.pills.forEach((p) => {
              pillDescriptions.push(`${p.name}${p.doseText ? ` (${p.doseText})` : ''}`);
            });
          } else {
            pillDescriptions.push(`${card.title}${card.doseText ? ` (${card.doseText})` : ''}`);
          }
        });

        const photoItemsList = cardsInSlot
          .map((card) => {
            const img = card.imageUrl || imagesMap.get(card) || null;
            const dose = card.doseText || (card.kind === 'pouch' && card.pills && card.pills[0]?.doseText) || '1포';
            const name =
              card.kind === 'pouch' && card.pills && card.pills.length > 0
                ? `${card.pills[0]?.name}${card.pills.length > 1 ? ` 외 ${card.pills.length - 1}개` : ''}`
                : (card.title || '처방약');
            return {
              imageUrl: img || prescriptionPreview || pillsPreview || '/images/medicines/morning_pills.png',
              dosageText: `${dose} (${name})`,
            };
          })
          .filter(Boolean);

        const savedName = hospitalName?.trim() || title?.trim() || '처방약';

        itemsToSave.push({
          seniorId: effectiveSeniorId,
          name: savedName,
          hospitalName: hospitalName?.trim() || '처방 의료기관',
          timeSlot: config.key,
          scheduledTime: config.defaultTime,
          isTaken: false,
          pills: pillDescriptions.length > 0 ? pillDescriptions : [title || '처방약'],
          dosageText: photoItemsList[0]?.dosageText || `${pillDescriptions.length || 1}개 복용`,
          photoItems: photoItemsList.length > 0 ? photoItemsList : undefined,
          precautions: `${periodText || '정해진 일수 복용'} / 물과 함께 복용`,
          imageUrl: firstCropUrl || prescriptionPreview || pillsPreview || undefined,
          registeredBy: role,
        });
      }
    });

    if (itemsToSave.length === 0) {
      const activeSlotKey = (slotConfigMap[activeSlot]?.key || 'MORNING') as MedicineTimeSlot;
      const defaultTime = slotConfigMap[activeSlot]?.defaultTime || '08:30';
      const savedName = hospitalName?.trim() || title?.trim() || '처방약';

      itemsToSave.push({
        seniorId: effectiveSeniorId,
        name: savedName,
        hospitalName: hospitalName?.trim() || '처방 의료기관',
        timeSlot: activeSlotKey,
        scheduledTime: defaultTime,
        isTaken: false,
        pills: [title || '처방약'],
        dosageText: '1포 (처방약)',
        photoItems: [
          {
            imageUrl: prescriptionPreview || pillsPreview || '/images/medicines/morning_pills.png',
            dosageText: '1포 (처방약)',
          },
        ],
        precautions: `${periodText || '정해진 일수 복용'} / 물과 함께 복용`,
        imageUrl: prescriptionPreview || pillsPreview || undefined,
        registeredBy: role,
      });
    }

    // 수정 모드인 경우 기존 등록된 약 데이터 정리 후 새 데이터로 갱신
    if (initialMedicine) {
      const hosp = initialMedicine.hospitalName || initialMedicine.name;
      const idsToDelete = medicines
        .filter(
          (m) =>
            (m.hospitalName && m.hospitalName === hosp) ||
            m.name === initialMedicine.name ||
            m.id === initialMedicine.id
        )
        .map((m) => m.id);
      deleteMedicines(idsToDelete);
    }

    addMedicines(itemsToSave);
    setStep('SUCCESS');
  };

  return (
    <div className="w-full min-h-full bg-slate-50 text-slate-800">
      {/* ───────────────────────────────────────────────────────────── */}
      {/* 1. 모드 선택 화면 (MODE_SELECT)                                */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'MODE_SELECT' && (
        <div className="p-4 sm:p-5 space-y-4 animate-fade-in max-w-lg mx-auto pb-28 relative min-h-full">
          {/* API 키 누락 경고 */}
          {isApiKeyMissing && (
            <div className="bg-amber-100 border-2 border-amber-400 text-amber-950 p-3.5 rounded-2xl flex items-start gap-2.5 shadow-sm animate-pulse">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <p className="font-black text-amber-900">
                  ⚠️ VITE_GEMINI_API_KEY가 비어있습니다.
                </p>
                <p className="text-[11px] text-amber-800 font-medium">
                  .env 파일에 API 키를 설정해야 AI 자동 분석이 정상 작동합니다.
                </p>
              </div>
            </div>
          )}

          {/* 상단 헤더: ← 홈으로 | 약 등록하기 */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-300">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-xl hover:bg-slate-200/70 text-slate-900 font-bold active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
              <span className="text-base font-black">홈으로</span>
            </button>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 flex-1 text-center pr-12">
              약 등록하기
            </h1>
          </div>

          {/* 검색 바: [ 🔍 약 이름 검색하기 (예: 타이레놀, 소론도정) ] */}
          <div className="pt-1 space-y-2">
            <div className="flex items-center border-2 border-slate-700 rounded-2xl px-4 py-3 bg-white shadow-xs focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-100 transition">
              <Search className="w-6 h-6 text-slate-800 flex-shrink-0 mr-3 stroke-[2.2]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim() && searchResults.length === 0) {
                    handleStartManualEntry(searchQuery.trim());
                  }
                }}
                placeholder="약 이름 검색하기 (예: 타이레놀)"
                className="w-full text-base font-bold text-slate-800 placeholder:text-slate-400 outline-none bg-transparent"
              />
              <div className="flex items-center gap-1">
                {isLoadingSearch && (
                  <Loader2 className="w-5 h-5 text-sky-500 animate-spin mr-1" />
                )}
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* 선택된 약 칩 목록 (인풋바 바로 아래 고정 표시) */}
            {selectedDrugs.length > 0 && (
              <div className="bg-sky-50/90 border-2 border-sky-200 rounded-2xl p-3 space-y-2 transition animate-fade-in">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-500 inline-block animate-pulse" />
                    <h3 className="text-sm font-black text-sky-950">
                      선택한 약 <span className="text-sky-600 font-extrabold">{selectedDrugs.length}개</span>
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDrugs([])}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 underline active:scale-95 transition cursor-pointer"
                  >
                    전체 해제
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto no-scrollbar">
                  {selectedDrugs.map((drug) => (
                    <div
                      key={drug.itemSeq}
                      className="inline-flex items-center gap-1.5 bg-white border border-sky-300 text-sky-950 pl-2.5 pr-1.5 py-1 rounded-xl text-xs font-bold shadow-2xs"
                    >
                      <Pill className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                      <span className="max-w-[160px] truncate">{drug.itemName}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSelectedDrug(drug.itemSeq)}
                        className="p-0.5 hover:bg-slate-100 rounded-full text-slate-400 hover:text-rose-500 transition cursor-pointer"
                      >
                        <X className="w-3 h-3 stroke-[2.5]" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 검색어가 있는 경우: 검색 결과 리스트 */}
          {searchQuery.trim().length > 0 ? (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-base font-black text-slate-900">
                  검색 결과{' '}
                  <span className="text-sky-600">
                    {isLoadingSearch ? '검색 중...' : `${totalCount}건`}
                  </span>
                </h2>
                {hasSearched && !isLoadingSearch && (
                  <span className="text-xs font-semibold text-slate-500">
                    식약처 의약품 데이터
                  </span>
                )}
              </div>

              {isLoadingSearch && searchResults.length === 0 ? (
                <div className="bg-white rounded-3xl border-2 border-slate-200 p-8 text-center space-y-3 shadow-xs">
                  <Loader2 className="w-8 h-8 text-sky-500 animate-spin mx-auto" />
                  <p className="text-sm font-bold text-slate-700">
                    식약처 데이터에서 약을 찾는 중입니다...
                  </p>
                </div>
              ) : searchResults.length > 0 ? (
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto no-scrollbar pr-0.5">
                  {searchResults.map((drug) => {
                    const isSelected = selectedDrugs.some((item) => item.itemSeq === drug.itemSeq);
                    return (
                      <div
                        key={drug.itemSeq}
                        className={`bg-white rounded-2xl p-3.5 border-2 transition shadow-xs flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'border-sky-500 bg-sky-50/40 ring-2 ring-sky-300'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {/* 약 이미지 / 아이콘 */}
                        <div className="w-13 h-13 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 overflow-hidden border border-slate-200">
                          {drug.itemImage ? (
                            <img
                              src={drug.itemImage}
                              alt={drug.itemName}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <span className="text-xl">💊</span>
                          )}
                        </div>

                        {/* 약 정보 */}
                        <div className="flex-1 min-w-0 pr-1">
                          <h4 className="text-sm sm:text-base font-black text-slate-900 tracking-tight leading-snug break-keep line-clamp-2">
                            {drug.itemName}
                          </h4>
                          {drug.entpName && (
                            <p className="text-xs font-bold text-slate-500 mt-0.5">
                              {drug.entpName}
                            </p>
                          )}
                          <p className="text-xs font-medium text-slate-600 mt-1 line-clamp-2 leading-tight">
                            {getBriefEffect(drug.efcyQesitm)}
                          </p>
                        </div>

                        {/* 선택 토글 버튼 */}
                        <div className="shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleSelectDrug(drug)}
                            className={`py-1.5 px-3 rounded-xl font-black text-xs sm:text-sm transition active:scale-95 flex items-center gap-1 cursor-pointer select-none shadow-2xs ${
                              isSelected
                                ? 'bg-sky-500 hover:bg-sky-600 text-white border-2 border-sky-600 ring-2 ring-sky-200'
                                : 'bg-white hover:bg-sky-50 text-sky-700 border-2 border-sky-400'
                            }`}
                          >
                            {isSelected ? (
                              <>
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                <span>선택</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                                <span>선택</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : hasSearched && !isLoadingSearch ? (
                <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 text-center space-y-2 shadow-xs">
                  <p className="text-sm font-black text-slate-800">
                    &apos;{debouncedQuery}&apos;에 대한 검색 결과가 없어요.
                  </p>
                  <p className="text-xs text-slate-500">
                    약 이름의 오탈자를 확인하시거나, 제품명의 일부(예: 타이, 게보 등)만 입력해보세요.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => handleStartManualEntry(searchQuery.trim())}
                      className="bg-sky-500 hover:bg-sky-600 text-white text-xs font-black px-4 py-2 rounded-xl transition active:scale-95 cursor-pointer shadow-xs"
                    >
                      &apos;{searchQuery}&apos; 직접 입력하여 등록
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            /* 검색어가 없을 때: 메인 '사진으로 등록하기' 카드 */
            <div
              onClick={() => setStep('PHOTO_GUIDE')}
              className="border-2 border-sky-400 bg-sky-50/20 hover:bg-sky-50/50 hover:border-sky-500 rounded-3xl p-8 sm:p-10 flex flex-col items-center justify-center gap-3.5 cursor-pointer shadow-xs active:scale-[0.99] transition mt-2 group"
            >
              <div className="flex items-center justify-center gap-3 text-slate-900 group-hover:scale-105 transition-transform">
                <Camera className="w-12 h-12 stroke-[1.8]" />
                <ImageIcon className="w-12 h-12 stroke-[1.8]" />
              </div>
              <span className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                사진으로 등록하기
              </span>
            </div>
          )}

          {/* 선택된 약이 1개 이상 있을 때 하단 고정 등록 버튼 */}
          {selectedDrugs.length > 0 && (
            <div className="fixed bottom-4 left-0 right-0 z-30 px-4 pointer-events-none animate-fade-in max-w-lg mx-auto">
              <button
                type="button"
                onClick={() => handleProceedWithSelectedDrugs(selectedDrugs)}
                className="pointer-events-auto w-full py-3.5 sm:py-4 rounded-2xl font-black text-base sm:text-lg transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer bg-emerald-500 hover:bg-emerald-600 text-white shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300"
              >
                <span>선택한 약 등록하러 가기 ({selectedDrugs.length}개)</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 2. 사진 등록 안내 및 2단계 업로드 (PHOTO_GUIDE)                 */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'PHOTO_GUIDE' && (
        <div className="relative flex flex-col min-h-full pb-28 animate-fade-in max-w-lg mx-auto">
          {/* 히든 파일 인풋들 */}
          <input
            type="file"
            ref={cameraPrescriptionInputRef}
            accept="image/*"
            capture="environment"
            onChange={handlePrescriptionChange}
            className="hidden"
          />
          <input
            type="file"
            ref={albumPrescriptionInputRef}
            accept="image/png,image/jpeg,image/jpg,image/webp,image/heic,image/heif,image/*"
            onChange={handlePrescriptionChange}
            className="hidden"
          />
          <input
            type="file"
            ref={cameraPillsInputRef}
            accept="image/*"
            capture="environment"
            onChange={handlePillsChange}
            className="hidden"
          />
          <input
            type="file"
            ref={albumPillsInputRef}
            accept="image/png,image/jpeg,image/jpg,image/webp,image/heic,image/heif,image/*"
            onChange={handlePillsChange}
            className="hidden"
          />

          {/* 상단 헤더: ← 이전으로 | 사진 등록 ⓘ */}
          <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-xs px-4 sm:px-5 py-3 border-b border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep('MODE_SELECT')}
              className="flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-xl hover:bg-slate-200/70 text-slate-900 font-bold active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
              <span className="text-base font-black">이전으로</span>
            </button>
            <div className="flex items-center justify-center gap-1.5 flex-1 pr-14">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 text-center">
                사진 등록
              </h1>
              <button
                type="button"
                onClick={() => setShowGuideModal(true)}
                className="w-6 h-6 rounded-full border-2 border-emerald-500 text-emerald-600 flex items-center justify-center text-xs font-black hover:bg-emerald-50 transition active:scale-95 cursor-pointer"
                title="사진 등록 가이드 보기"
              >
                i
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {/* 1. 약봉투 등록 카드 */}
            <section className="bg-white border-2 border-slate-200 rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 font-black text-[15px] flex items-center justify-center">
                  1
                </span>
                <h3 className="text-[19px] sm:text-[20px] font-black text-slate-900 tracking-tight">
                  약봉투 사진
                </h3>
              </div>

              {/* 약봉투 예시 사진 (중앙에 큼직한 '예 시' 글자 오버레이) */}
              <div className="relative rounded-[24px] overflow-hidden border-4 border-slate-900 bg-slate-900 aspect-[16/10] flex items-center justify-center shadow-md select-none">
                <img
                  src="/images/guide/envelope.jpg"
                  alt="약봉투 예시"
                  className="w-full h-full object-cover"
                />
                {/* '예 시' 텍스트 오버레이 */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span
                    className="text-[63px] sm:text-[78px] font-extrabold text-white tracking-normal select-none"
                    style={{
                      fontFamily: "'NanumSquare', 'Pretendard', sans-serif",
                      fontWeight: 800,
                      textShadow: '0 2px 10px rgba(0, 0, 0, 0.8)',
                    }}
                  >
                    예 시
                  </span>
                </div>
              </div>

              {/* 촬영하기 / 사진 가져오기 버튼 (1번 클릭으로 즉시 실행) */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (cameraPrescriptionInputRef.current) {
                      cameraPrescriptionInputRef.current.value = '';
                      cameraPrescriptionInputRef.current.click();
                    }
                  }}
                  className="py-4 px-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 font-black text-[17px] sm:text-[18px] flex items-center justify-center gap-2 shadow-xs transition active:scale-95 cursor-pointer"
                >
                  <Camera className="w-5 h-5 text-emerald-600 stroke-[2.2]" />
                  <span>촬영하기</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (albumPrescriptionInputRef.current) {
                      albumPrescriptionInputRef.current.value = '';
                      albumPrescriptionInputRef.current.click();
                    }
                  }}
                  className="py-4 px-3 rounded-2xl border-2 border-sky-300 bg-sky-50/70 hover:bg-sky-100 text-sky-800 font-black text-[17px] sm:text-[18px] flex items-center justify-center gap-2 shadow-xs transition active:scale-95 cursor-pointer"
                >
                  <Images className="w-5 h-5 text-sky-600 stroke-[2.2]" />
                  <span>사진 가져오기</span>
                </button>
              </div>

              {/* 1번 슬롯 (등록된 사진 미리보기) */}
              {prescriptionPreview && (
                <div className="space-y-2.5 pt-2">
                  <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center aspect-[16/9] shadow-inner">
                    <img
                      src={prescriptionPreview}
                      alt="등록된 약봉투 사진"
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPrescriptionFile(null);
                          setPrescriptionPreview(null);
                        }}
                        className="bg-rose-500/80 hover:bg-rose-600 text-white p-2 rounded-xl backdrop-blur-xs transition active:scale-95 cursor-pointer flex items-center gap-1 text-xs font-bold"
                        title="삭제"
                      >
                        <X className="w-4 h-4 stroke-[2.5]" />
                        <span>삭제</span>
                      </button>
                    </div>
                    <div className="absolute bottom-2.5 left-2.5 bg-emerald-500/90 text-white text-[12px] font-bold px-2.5 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1 shadow-sm">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>등록 완료</span>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* 2. 약 실물 등록 카드 */}
            <section className="bg-white border-2 border-slate-200 rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 font-black text-[15px] flex items-center justify-center">
                  2
                </span>
                <h3 className="text-[19px] sm:text-[20px] font-black text-slate-900 tracking-tight">
                  약 실물 전체 사진
                </h3>
              </div>

              {/* 약 실물 예시 사진 (중앙에 큼직한 '예 시' 글자 오버레이) */}
              <div className="relative rounded-[24px] overflow-hidden border-4 border-slate-900 bg-slate-900 aspect-[16/10] flex items-center justify-center shadow-md select-none">
                <img
                  src="/images/guide/user_pills_example.jpg"
                  alt="약 실물 예시"
                  className="w-full h-full object-cover"
                />
                {/* '예 시' 텍스트 오버레이 */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span
                    className="text-[63px] sm:text-[78px] font-extrabold text-white tracking-normal select-none"
                    style={{
                      fontFamily: "'NanumSquare', 'Pretendard', sans-serif",
                      fontWeight: 800,
                      textShadow: '0 2px 10px rgba(0, 0, 0, 0.8)',
                    }}
                  >
                    예 시
                  </span>
                </div>
              </div>

              {/* 촬영하기 / 사진 가져오기 버튼 (1번 클릭으로 즉시 실행) */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (cameraPillsInputRef.current) {
                      cameraPillsInputRef.current.value = '';
                      cameraPillsInputRef.current.click();
                    }
                  }}
                  className="py-4 px-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 font-black text-[17px] sm:text-[18px] flex items-center justify-center gap-2 shadow-xs transition active:scale-95 cursor-pointer"
                >
                  <Camera className="w-5 h-5 text-emerald-600 stroke-[2.2]" />
                  <span>촬영하기</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (albumPillsInputRef.current) {
                      albumPillsInputRef.current.value = '';
                      albumPillsInputRef.current.click();
                    }
                  }}
                  className="py-4 px-3 rounded-2xl border-2 border-sky-300 bg-sky-50/70 hover:bg-sky-100 text-sky-800 font-black text-[17px] sm:text-[18px] flex items-center justify-center gap-2 shadow-xs transition active:scale-95 cursor-pointer"
                >
                  <Images className="w-5 h-5 text-sky-600 stroke-[2.2]" />
                  <span>사진 가져오기</span>
                </button>
              </div>

              {/* 2번 슬롯 (등록된 사진 미리보기) */}
              {pillsPreview && (
                <div className="space-y-2.5 pt-2">
                  <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center aspect-[16/9] shadow-inner">
                    <img
                      src={pillsPreview}
                      alt="등록된 약 실물 사진"
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPillsFile(null);
                          setPillsPreview(null);
                        }}
                        className="bg-rose-500/80 hover:bg-rose-600 text-white p-2 rounded-xl backdrop-blur-xs transition active:scale-95 cursor-pointer flex items-center gap-1 text-xs font-bold"
                        title="삭제"
                      >
                        <X className="w-4 h-4 stroke-[2.5]" />
                        <span>삭제</span>
                      </button>
                    </div>
                    <div className="absolute bottom-2.5 left-2.5 bg-emerald-500/90 text-white text-[12px] font-bold px-2.5 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1 shadow-sm">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>등록 완료</span>
                    </div>
                  </div>
                </div>
              )}
            </section>

          </div>

          {/* 스크롤과 무관하게 하단 플로팅 등록 버튼 (약 등록 UI와 동일하게 배경 투명) */}
          <div className="sticky bottom-4 z-20 px-4 sm:px-5 mt-auto pointer-events-none animate-fade-in">
            {(prescriptionPreview || pillsPreview) ? (
              <button
                type="button"
                onClick={handleStartAnalysis}
                className="pointer-events-auto w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
              >
                <span>등록하러 가기</span>
              </button>
            ) : (
              <button
                type="button"
                disabled
                className="pointer-events-auto w-full py-4 bg-slate-300 text-slate-500 rounded-2xl font-black text-[18px] sm:text-[19px] flex items-center justify-center gap-2 cursor-not-allowed shadow-md"
              >
                <span>사진을 넣어주세요</span>
              </button>
            )}
          </div>

          {/* 사진 등록 가이드 팝업 모달 (초록색 ⓘ 버튼 클릭 시 표출) */}
          {showGuideModal && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
              <div className="w-full max-w-[360px] bg-white rounded-[28px] p-6 space-y-5 shadow-2xl animate-scale-up border border-slate-100">
                {/* 상단 헤더 */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-slate-900 font-black text-[19px]">
                    <span className="w-6 h-6 rounded-full border-2 border-emerald-500 text-emerald-600 flex items-center justify-center text-xs font-black">
                      i
                    </span>
                    <span>사진 등록 가이드</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowGuideModal(false)}
                    className="p-1 rounded-full text-slate-400 hover:text-slate-600 transition cursor-pointer"
                  >
                    <X className="w-5 h-5 stroke-[2.5]" />
                  </button>
                </div>

                {/* 본문 가이드 */}
                <div className="space-y-4 text-left">
                  <h3 className="text-[20px] font-black text-slate-900">
                    이렇게 등록해주세요!
                  </h3>

                  <div className="space-y-3.5">
                    <div className="space-y-0.5">
                      <h4 className="text-[17px] font-black text-slate-900">
                        ① 밝은 곳에서
                      </h4>
                      <p className="text-[15px] font-semibold text-slate-600 pl-4">
                        어두우면 글씨가 잘 안보여요
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <h4 className="text-[17px] font-black text-slate-900">
                        ② 전체가 보이도록
                      </h4>
                      <p className="text-[15px] font-semibold text-slate-600 pl-4">
                        잘린 부분 없이 화면에 쏙 담아주세요
                      </p>
                    </div>

                    <div className="space-y-0.5">
                      <h4 className="text-[17px] font-black text-slate-900">
                        ③ 바르게 펴놓고
                      </h4>
                      <p className="text-[15px] font-semibold text-slate-600 pl-4">
                        접힌 곳 없이 펼쳐서 위에서 찍어주세요
                      </p>
                    </div>
                  </div>
                </div>

                {/* 확인했어요 버튼 */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowGuideModal(false)}
                    className="w-full py-4 rounded-2xl bg-[#00B86B] hover:bg-[#009E5B] text-white font-black text-[18px] shadow-md active:scale-[0.98] transition cursor-pointer flex items-center justify-center"
                  >
                    확인했어요
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 사진 선택 방식 모달 / 바텀시트 */}
          {dropdownTarget && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
              <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl animate-slide-up">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <Camera className="w-5 h-5 text-amber-600" />
                    {dropdownTarget === 'envelope' ? '약봉투 사진 등록 방법' : '약 실물 사진 등록 방법'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setDropdownTarget(null)}
                    className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 pt-1">
                  {/* 카메라로 직접 촬영 */}
                  <button
                    type="button"
                    onClick={() => {
                      const target = dropdownTarget;
                      setDropdownTarget(null);
                      if (target === 'envelope') {
                        cameraPrescriptionInputRef.current?.click();
                      } else {
                        cameraPillsInputRef.current?.click();
                      }
                    }}
                    className="w-full bg-orange-50 hover:bg-orange-100/80 border-2 border-orange-200 hover:border-orange-400 p-4 rounded-2xl text-left flex items-center justify-between transition active:scale-[0.98] cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-orange-500 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                        <Camera className="w-6 h-6" />
                      </div>
                      <div>
                        <span className="text-base font-black text-slate-900">
                          카메라로 직접 촬영하기
                        </span>
                        <p className="text-xs text-slate-500 mt-0.5 font-medium">
                          카메라 앱을 열어 즉시 촬영합니다
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  </button>

                  {/* 앨범에서 사진 선택 */}
                  <button
                    type="button"
                    onClick={() => {
                      const target = dropdownTarget;
                      setDropdownTarget(null);
                      if (target === 'envelope') {
                        albumPrescriptionInputRef.current?.click();
                      } else {
                        albumPillsInputRef.current?.click();
                      }
                    }}
                    className="w-full bg-sky-50 hover:bg-sky-100/80 border-2 border-sky-200 hover:border-sky-400 p-4 rounded-2xl text-left flex items-center justify-between transition active:scale-[0.98] cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl bg-sky-500 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                        <Images className="w-6 h-6" />
                      </div>
                      <div>
                        <span className="text-base font-black text-slate-900">
                          앨범에서 사진 가져오기
                        </span>
                        <p className="text-xs text-slate-500 mt-0.5 font-medium">
                          기기에 저장된 사진을 선택합니다
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  </button>
                </div>
              </div>
            </div>
          )}


        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 2A. 카메라 가이드 1단계: 복약 안내문 촬영 (CAMERA_STEP1)       */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'CAMERA_STEP1' && (
        <div className="p-4 sm:p-5 space-y-4 animate-fade-in max-w-lg mx-auto">
          {/* 히든 카메라 인풋 */}
          <input
            type="file"
            ref={cameraPrescriptionInputRef}
            accept="image/*"
            capture="environment"
            onChange={handlePrescriptionChange}
            className="hidden"
          />

          {/* 상단 헤더 */}
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <button
              type="button"
              onClick={() => setStep('MODE_SELECT')}
              className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <div className="text-center">
              <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full">
                1단계 / 총 2단계
              </span>
              <h1 className="text-base sm:text-lg font-black text-slate-800 mt-0.5">
                복약 안내문 촬영
              </h1>
            </div>
            <div className="w-6" />
          </div>

          {/* 제목 및 가이드 헤드라인 */}
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 break-keep leading-snug">
              복약 안내문을 다음과 같이 촬영해 주세요!
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 font-medium">
              약국에서 받은 종이 처방전 또는 복약안내문 봉투를 평평하게 놓아주세요.
            </p>
          </div>

          {/* 실제 사진 가이드 예시 카드 (촬영 전) */}
          {!prescriptionPreview && (
            <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
              <div className="relative w-full h-48 bg-slate-900 rounded-2xl overflow-hidden shadow-inner flex items-center justify-center">
                {/* 실물 처방전 가이드 사진 목업 */}
                <div className="w-10/12 h-5/6 bg-amber-50 rounded-lg p-3 shadow-md flex flex-col justify-between border border-amber-200/80">
                  <div className="flex items-center justify-between border-b border-amber-200 pb-1.5">
                    <div className="flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-orange-600" />
                      <span className="text-xs font-black text-slate-800">복약안내문 / 처방전</span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">발행의원명</span>
                  </div>
                  <div className="space-y-1.5 py-1">
                    <div className="h-2 bg-slate-200 rounded w-3/4" />
                    <div className="h-2 bg-slate-200 rounded w-1/2" />
                    <div className="h-2 bg-orange-200 rounded w-5/6" />
                  </div>
                  <div className="text-[10px] text-amber-800 font-black text-center bg-amber-100/80 py-1 rounded">
                    ✔ 글씨와 표 전체가 한눈에 보이게 촬영
                  </div>
                </div>

                <div className="absolute top-2.5 left-2.5 bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow">
                  ✔ 올바른 촬영 예시
                </div>
              </div>

              {/* 3대 핵심 촬영 수칙 */}
              <div className="bg-orange-50/80 rounded-2xl p-3.5 space-y-2 border border-orange-100">
                <span className="text-xs font-black text-orange-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-orange-600" />
                  꼭 지켜주세요! 촬영 3대 수칙
                </span>
                <ul className="text-xs sm:text-sm text-slate-700 font-medium space-y-1.5 pl-1">
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      O
                    </span>
                    <span>안내문 전체 모서리가 잘리지 않게 똑바로</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      O
                    </span>
                    <span>그림자가 지지 않는 밝은 곳에서 선명하게</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-rose-100 text-rose-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      X
                    </span>
                    <span>손으로 가리거나 흔들리지 않게 주의</span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* 촬영 완료 후 미리보기 화면 */}
          {prescriptionPreview && (
            <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  1단계 복약 안내문 촬영 완료
                </span>
              </div>
              <div className="relative w-full h-56 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 shadow-inner">
                <img
                  src={prescriptionPreview}
                  alt="촬영된 복약 안내문"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}

          {/* 하단 액션 버튼 */}
          <div className="pt-2 space-y-2.5">
            {!prescriptionPreview ? (
              <button
                type="button"
                onClick={() => cameraPrescriptionInputRef.current?.click()}
                className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-black text-base sm:text-lg rounded-2xl shadow-touch flex items-center justify-center gap-2 active:scale-95 transition"
              >
                <Camera className="w-6 h-6" />
                <span>복약 안내문 찍기</span>
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setStep('CAMERA_STEP2')}
                  className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-black text-base sm:text-lg rounded-2xl shadow-touch flex items-center justify-center gap-2 active:scale-95 transition"
                >
                  <span>다음: 실물 약 찍기</span>
                  <ChevronRight className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => cameraPrescriptionInputRef.current?.click()}
                  className="w-full py-3 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-sm rounded-2xl transition flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <RotateCcw className="w-4 h-4 text-slate-500" />
                  <span>복약 안내문 다시 찍기</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 2B. 카메라 가이드 2단계: 실물 약 전체 촬영 (CAMERA_STEP2)       */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'CAMERA_STEP2' && (
        <div className="p-4 sm:p-5 space-y-4 animate-fade-in max-w-lg mx-auto">
          {/* 히든 카메라 인풋 */}
          <input
            type="file"
            ref={cameraPillsInputRef}
            accept="image/*"
            capture="environment"
            onChange={handlePillsChange}
            className="hidden"
          />

          {/* 상단 헤더 */}
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <button
              type="button"
              onClick={() => setStep('CAMERA_STEP1')}
              className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <div className="text-center">
              <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2.5 py-0.5 rounded-full">
                2단계 / 총 2단계
              </span>
              <h1 className="text-base sm:text-lg font-black text-slate-800 mt-0.5">
                실물 약 촬영
              </h1>
            </div>
            <div className="w-6" />
          </div>

          {/* 제목 및 가이드 헤드라인 */}
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 break-keep leading-snug">
              처방받은 약 전체를 다음과 같이 촬영해 주세요!
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 font-medium">
              약포지, 물약 스틱, 상자 등 처방받은 약을 모두 펼쳐서 한 장에 담아주세요.
            </p>
          </div>

          {/* 실물 약 가이드 예시 카드 (촬영 전) */}
          {!pillsPreview && (
            <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
              <div className="relative w-full h-48 bg-slate-900 rounded-2xl overflow-hidden shadow-inner flex items-center justify-center p-3">
                {/* 실물 약포지 목업 그래픽 */}
                <div className="w-full h-full flex items-center justify-center gap-2">
                  <div className="w-24 h-32 bg-white/90 rounded-xl border border-slate-300 p-2 shadow-sm flex flex-col justify-between">
                    <span className="text-[10px] font-black text-orange-600 text-center">아침</span>
                    <div className="flex justify-center gap-1 my-auto">
                      <div className="w-3.5 h-3.5 rounded-full bg-amber-400" />
                      <div className="w-3.5 h-2 rounded-md bg-white border border-slate-300" />
                    </div>
                    <span className="text-[8px] text-slate-400 text-center">약포지 1</span>
                  </div>

                  <div className="w-24 h-32 bg-white/90 rounded-xl border border-slate-300 p-2 shadow-sm flex flex-col justify-between">
                    <span className="text-[10px] font-black text-orange-600 text-center">점심</span>
                    <div className="flex justify-center gap-1 my-auto">
                      <div className="w-3.5 h-3.5 rounded-full bg-amber-400" />
                      <div className="w-3.5 h-2 rounded-md bg-white border border-slate-300" />
                    </div>
                    <span className="text-[8px] text-slate-400 text-center">약포지 2</span>
                  </div>

                  <div className="w-16 h-32 bg-rose-50 rounded-xl border border-rose-200 p-1.5 shadow-sm flex flex-col justify-between">
                    <span className="text-[9px] font-black text-rose-600 text-center">시럽</span>
                    <div className="w-4 h-14 bg-rose-300 rounded mx-auto my-auto" />
                    <span className="text-[8px] text-slate-400 text-center">물약</span>
                  </div>
                </div>

                <div className="absolute top-2.5 left-2.5 bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow">
                  ✔ 올바른 촬영 예시
                </div>
              </div>

              {/* 3대 핵심 촬영 수칙 */}
              <div className="bg-orange-50/80 rounded-2xl p-3.5 space-y-2 border border-orange-100">
                <span className="text-xs font-black text-orange-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-orange-600" />
                  꼭 지켜주세요! 실물 약 촬영 수칙
                </span>
                <ul className="text-xs sm:text-sm text-slate-700 font-medium space-y-1.5 pl-1">
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      O
                    </span>
                    <span>약봉투·약포지 글씨(아침/점심/저녁)가 보이게 펼치기</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      O
                    </span>
                    <span>시럽이나 상자가 있다면 나란히 함께 놓기</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-rose-100 text-rose-700 font-black text-[10px] flex items-center justify-center flex-shrink-0">
                      X
                    </span>
                    <span>약봉투끼리 서로 겹치거나 가리지 않게 나란히</span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* 촬영 완료 후 미리보기 화면 */}
          {pillsPreview && (
            <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  2단계 실물 약 촬영 완료
                </span>
              </div>
              <div className="relative w-full h-56 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 shadow-inner">
                <img
                  src={pillsPreview}
                  alt="촬영된 실물 약"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          )}

          {/* 하단 액션 버튼 */}
          <div className="pt-2 space-y-2.5">
            {!pillsPreview ? (
              <button
                type="button"
                onClick={() => cameraPillsInputRef.current?.click()}
                className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-black text-base sm:text-lg rounded-2xl shadow-touch flex items-center justify-center gap-2 active:scale-95 transition"
              >
                <Camera className="w-6 h-6" />
                <span>실물 약 찍기</span>
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleStartAnalysis}
                  className="w-full py-4 bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-700 hover:to-amber-600 text-white font-black text-base sm:text-lg rounded-2xl shadow-touch flex items-center justify-center gap-2 active:scale-95 transition"
                >
                  <Sparkles className="w-6 h-6" />
                  <span>AI로 약 분석 시작하기</span>
                </button>
                <button
                  type="button"
                  onClick={() => cameraPillsInputRef.current?.click()}
                  className="w-full py-3 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-sm rounded-2xl transition flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <RotateCcw className="w-4 h-4 text-slate-500" />
                  <span>실물 약 다시 찍기</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 2C. 앨범에서 2장 가져오기 화면 (ALBUM_UPLOAD)                   */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'ALBUM_UPLOAD' && (
        <div className="p-4 sm:p-5 space-y-4 animate-fade-in max-w-lg mx-auto">
          {/* 히든 앨범 인풋 */}
          <input
            type="file"
            ref={albumPrescriptionInputRef}
            accept="image/*"
            onChange={handlePrescriptionChange}
            className="hidden"
          />
          <input
            type="file"
            ref={albumPillsInputRef}
            accept="image/*"
            onChange={handlePillsChange}
            className="hidden"
          />

          {/* 상단 헤더 */}
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <button
              type="button"
              onClick={() => setStep('MODE_SELECT')}
              className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 active:scale-95 transition"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <h1 className="text-base sm:text-lg font-black text-slate-800">
              앨범에서 사진 가져오기
            </h1>
            <div className="w-6" />
          </div>

          {/* 가이드 배너 */}
          <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-3xl p-4 text-white shadow-touch space-y-1">
            <div className="flex items-center gap-2 text-sm font-black">
              <Sparkles className="w-4 h-4" />
              <span>2장의 사진을 앨범에서 선택해 주세요!</span>
            </div>
            <p className="text-xs text-amber-50 font-medium leading-relaxed">
              1. 복약 안내문 사진과 2. 복약 안내문에 적힌 약 전체 실물 사진을 각각 올려주세요.
            </p>
          </div>

          {/* 1. 복약 안내문 앨범 카드 */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 font-black text-xs flex items-center justify-center">
                  1
                </span>
                <span className="text-sm font-black text-slate-800">
                  복약 안내문 사진 (필수)
                </span>
              </div>
              <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                처방전 / 약봉투
              </span>
            </div>

            {prescriptionPreview ? (
              <div className="space-y-2">
                <div className="relative w-full h-40 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200">
                  <img
                    src={prescriptionPreview}
                    alt="처방전 미리보기"
                    className="w-full h-full object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => albumPrescriptionInputRef.current?.click()}
                  className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>안내문 사진 변경하기</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => albumPrescriptionInputRef.current?.click()}
                className="w-full h-32 border-2 border-dashed border-orange-200 hover:border-orange-400 bg-orange-50/40 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-orange-600 transition active:scale-98"
              >
                <ImageIcon className="w-7 h-7" />
                <span className="text-xs font-black">앨범에서 안내문 사진 선택</span>
              </button>
            )}
          </div>

          {/* 2. 실물 약 전체 앨범 카드 */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 font-black text-xs flex items-center justify-center">
                  2
                </span>
                <span className="text-sm font-black text-slate-800">
                  약 전체 실물 사진 (필수)
                </span>
              </div>
              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                약포지 / 물약
              </span>
            </div>

            {pillsPreview ? (
              <div className="space-y-2">
                <div className="relative w-full h-40 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200">
                  <img
                    src={pillsPreview}
                    alt="실물 약 미리보기"
                    className="w-full h-full object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => albumPillsInputRef.current?.click()}
                  className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>실물 약 사진 변경하기</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => albumPillsInputRef.current?.click()}
                className="w-full h-32 border-2 border-dashed border-amber-200 hover:border-amber-400 bg-amber-50/40 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-amber-700 transition active:scale-98"
              >
                <ImageIcon className="w-7 h-7" />
                <span className="text-xs font-black">앨범에서 실물 약 사진 선택</span>
              </button>
            )}
          </div>

          {/* 분석 시작 버튼 */}
          <div className="pt-2">
            <button
              type="button"
              disabled={!prescriptionFile || !pillsFile}
              onClick={handleStartAnalysis}
              className={`w-full py-4 font-black text-base sm:text-lg rounded-2xl shadow-touch flex items-center justify-center gap-2 transition active:scale-95 ${
                prescriptionFile && pillsFile
                  ? 'bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-700 hover:to-amber-600 text-white cursor-pointer'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-5 h-5" />
              <span>
                {prescriptionFile && pillsFile
                  ? 'AI로 약 분석 시작하기'
                  : '사진 2장을 모두 선택해 주세요'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 3. AI 분석 중 화면 (SCANNING)                                  */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'SCANNING' && (
        <div className="p-8 flex flex-col items-center justify-center min-h-[460px] text-center space-y-5 animate-fade-in max-w-lg mx-auto">
          <div className="relative">
            <div className="w-20 h-20 rounded-full bg-orange-100 flex items-center justify-center animate-pulse">
              <Loader2 className="w-10 h-10 text-orange-600 animate-spin" />
            </div>
            <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-amber-500 rounded-full flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-black text-slate-800">
              사진을 정밀 분석하고 있습니다
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 max-w-xs mx-auto font-medium leading-relaxed">
              처방전의 약 목록과 실물 약포지 사진을 대조하여 정확한 복용 시간대 카드를 만들고 있습니다.
            </p>
          </div>

          <div className="w-full max-w-xs bg-orange-50 border border-orange-200 rounded-2xl p-3.5 text-xs text-orange-800 font-bold space-y-1">
            <p>✔ 병원명 및 복약 일수 추출 중</p>
            <p>✔ 실물 알약 개수 및 색상 확인 중</p>
            <p>✔ 시간대별 16:9 맞춤 크롭 생성 중</p>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 4. 재촬영 안내 화면 (RETAKE)                                   */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'RETAKE' && (
        <div className="p-4 sm:p-5 space-y-4 animate-fade-in max-w-lg mx-auto">
          <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-6 text-center space-y-3 shadow-sm">
            <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-600">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h2 className="text-lg font-black text-slate-800">
                처방전을 다시 촬영해 주세요
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                {retakeInfo?.message ||
                  '사진을 분석하는 도중 오류가 발생했습니다. 다시 촬영해 주시거나 직접 입력해 주세요.'}
              </p>
            </div>

            {retakeInfo?.drugNames && retakeInfo.drugNames.length > 0 && (
              <div className="bg-white/80 p-3 rounded-2xl text-xs text-amber-900 border border-amber-200 text-left space-y-1">
                <p className="font-bold">확인이 필요한 약:</p>
                <p className="text-[11px] text-slate-600">
                  {retakeInfo.drugNames.join(', ')}
                </p>
              </div>
            )}

            {/* 디버그 에러 로그 */}
            {isDev && debugError && (
              <div className="mt-2 text-left bg-rose-50 border border-rose-200 p-3 rounded-2xl text-[11px] text-rose-800 font-mono overflow-x-auto">
                <div className="flex items-center gap-1 font-bold text-rose-900 mb-1">
                  <Bug className="w-3.5 h-3.5" />
                  <span>[DEV 전용] 상세 에러 로그</span>
                </div>
                <p className="font-bold">{debugError.message}</p>
                {debugError.stack && (
                  <pre className="text-[10px] text-rose-700/80 whitespace-pre-wrap mt-1">
                    {debugError.stack}
                  </pre>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={handleRetake}
              className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-black text-base rounded-2xl shadow-touch flex items-center justify-center gap-2 active:scale-95 transition"
            >
              <RotateCcw className="w-5 h-5" />
              <span>다시 촬영 또는 선택하기</span>
            </button>

            <button
              type="button"
              onClick={() => handleStartManualEntry()}
              className="w-full py-3.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-bold text-sm rounded-2xl transition flex items-center justify-center gap-1.5 active:scale-95"
            >
              <Edit3 className="w-4 h-4 text-slate-500" />
              <span>직접 입력하기로 전환</span>
            </button>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 5. 상세 복약 등록 폼 화면 (DETAIL_FORM)                       */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'DETAIL_FORM' && (
        <RegisterForm
          title={title}
          onTitleChange={setTitle}
          hospitalName={hospitalName}
          onHospitalNameChange={setHospitalName}
          prescriptionDate={prescriptionDate}
          periodText={periodText}
          onPeriodTextChange={setPeriodText}
          slots={slots}
          imagesMap={imagesMap}
          reviewedSlots={reviewedSlots}
          activeSlot={activeSlot}
          onSlotChange={setActiveSlot}
          onConfirmCurrentSlot={handleConfirmCurrentSlot}
          onUpdateCard={handleUpdateCard}
          onAddCardToSlot={handleAddCardToSlot}
          onRemoveCardFromSlot={handleRemoveCardFromSlot}
          onAddPillToCard={handleAddPillToCard}
          onRemovePillFromCard={handleRemovePillFromCard}
          onUpdatePillInCard={handleUpdatePillInCard}
          onBack={() => {
            if (initialMedicine) {
              onBack?.();
            } else {
              setStep('MODE_SELECT');
            }
          }}
          allSlotsReviewed={allSlotsReviewed}
          onFinalSubmit={handleFinalSubmit}
        />
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 6. 최종 등록 완료 화면 (SUCCESS)                                */}
      {/* ───────────────────────────────────────────────────────────── */}
      {step === 'SUCCESS' && (
        <div className="p-8 flex flex-col items-center justify-center min-h-[460px] text-center space-y-5 animate-fade-in max-w-lg mx-auto">
          <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm animate-bounce">
            <CheckCircle2 className="w-12 h-12" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-black text-slate-800">
              복약 일정 등록 완료!
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              등록하신 약과 실물 사진이 어르신의 복약 일정에 성공적으로 추가되었습니다.
            </p>
          </div>

          <div className="w-full bg-white border border-slate-200 rounded-2xl p-4 text-left shadow-sm space-y-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs text-slate-400 font-bold">등록된 약명</span>
              <span className="text-xs font-black text-slate-800">{title || '처방약'}</span>
            </div>
            {hospitalName && (
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs text-slate-400 font-bold">처방 병원</span>
                <span className="text-xs font-bold text-slate-700">{hospitalName}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-bold">복약 기간</span>
              <span className="text-xs font-bold text-slate-700">{periodText}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onSuccess}
            className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-black text-base rounded-2xl shadow-touch active:scale-95 transition"
          >
            약 상세 정보 확인하기
          </button>
        </div>
      )}
    </div>
  );
};

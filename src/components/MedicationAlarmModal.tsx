import React, { useEffect, useRef, useState, useMemo } from 'react';
import { X } from 'lucide-react';
import confetti from 'canvas-confetti';
import { storageService, getEffectiveSeniorId } from '../services/storageService';
import { calendarService } from '../services/calendarService';

export interface MedicationSubItem {
  id: string;
  name: string; // 대표 약품명 (예: "1. 소론도정 외 5개")
  subType?: string; // 약품 형태 (예: "알약", "시럽", "안약", "영양제")
  imageUrl: string; // 실물 사진 경로 (없으면 다정이 캐릭터 표출)
  guideMessage?: string; // 따뜻한 당부 멘트
}

export interface MedicationBox {
  id: string;
  boxNumber: number; // 1, 2, 3...
  hospitalName: string; // 처방 병원명 & 진료과 (예: "한국병원 내과", "서울정형외과")
  items: MedicationSubItem[];
}

export interface MedicationItem {
  id: string;
  hospitalName: string;
  name: string;
  imageUrl: string;
  guideMessage?: string;
  subType?: string;
}

export interface MedicationAlarmModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName?: string;
  step?: 0 | 1 | 2;
  onStepChange?: (step: 0 | 1 | 2) => void;
  boxes?: MedicationBox[];
  queue?: MedicationItem[];
  onCompleteQueue?: () => void;
  timeSlot?: string; // 예: '아침', '점심', '저녁', '취침전'
  mode?: 'queue' | 'single'; // 'queue'(3세트) | 'single'(단일 1개)
  onModeChange?: (mode: 'queue' | 'single') => void;
}

const getAlarmAudioSrc = (step: 0 | 1 | 2 = 0): string => {
  let voice = 'granddaughter';
  try {
    const saved = localStorage.getItem('dajeong_voice_type') || localStorage.getItem('dajeong_voice_character');
    if (saved) {
      const lower = saved.toLowerCase();
      if (lower.includes('granddaughter') || lower.includes('dajeong')) voice = 'granddaughter';
      else if (lower.includes('grandson')) voice = 'grandson';
      else if (lower.includes('default')) voice = 'default_voice';
    }
  } catch {}
  return `/static/audio/${voice}_${step}.mp3`;
};

const CHARACTER_IMAGE_URL = '/static/images/dajeongi_character_transparent.png';

/**
 * [시니어 직관성 극대화: 딤드 배경 및 도식화 배지 적용 모달]
 * - ① [딤드 배경]: 팝업 바깥을 어두운 반투명 딤드(rgba(10, 15, 29, 0.94))로 확실히 덮어 텍스트 시인성 극대화
 * - ② [상단 탭 네비게이터]: 1번째 약, 2번째 약, 3번째 약 (active: [ 💊 1번째 약 ], inactive: [ 2번째 약 ], [ 3번째 약 ])
 * - ③ [카드 헤더]: 좌측 '🏥 서울정형외과', 우측 '[ 총 2개 / ● ○ ]' 원형 도식화 분수 배지
 * - ④ [하단 액션 버튼]:
 *      - 후속 약 남음: '이 약 먹었어요 🧡' / '다음 약(시럽) 확인하기 ▶'
 *      - 세트 전환: '이 약 먹었어요 🧡' / '2번째 약 확인하기 ▶'
 *      - 전 과정 완복용: '아침 약 모두 먹었어요 🎉' / '알람 끄고 홈으로 돌아가기 ✨'
 */
export const MedicationAlarmModal: React.FC<MedicationAlarmModalProps> = ({
  isOpen,
  onClose,
  userName: _userName,
  step: externalStep = 0,
  onStepChange,
  boxes,
  onCompleteQueue,
  timeSlot = '아침',
  mode: externalMode = 'queue',
  onModeChange,
}) => {
  const [internalMode, setInternalMode] = useState<'queue' | 'single'>(externalMode);
  const activeMode = externalMode !== undefined ? externalMode : internalMode;

  useEffect(() => {
    if (externalMode !== undefined) {
      setInternalMode(externalMode);
    }
  }, [externalMode]);

  const toggleMode = (newMode: 'queue' | 'single') => {
    setInternalMode(newMode);
    setCurrentBoxIndex(0);
    setCurrentSubIndex(0);
    if (onModeChange) onModeChange(newMode);
  };

  const [modalUpdateCount, setModalUpdateCount] = useState(0);
  useEffect(() => {
    if (!isOpen) return;
    const onUpdate = () => setModalUpdateCount((c) => c + 1);
    window.addEventListener('dajeongi_store_update', onUpdate);
    window.addEventListener('dajeongi_storage_updated', onUpdate);
    return () => {
      window.removeEventListener('dajeongi_store_update', onUpdate);
      window.removeEventListener('dajeongi_storage_updated', onUpdate);
    };
  }, [isOpen]);

  // [중앙 스토리지 기반 동적 복약 큐 생성 (하드코딩 Mock 완전 제거)]
  const storedMedicines = useMemo(() => {
    if (!isOpen) return [];
    return storageService.getMedications();
  }, [isOpen, modalUpdateCount]);

  const dynamicBoxes = useMemo<MedicationBox[]>(() => {
    if (!storedMedicines || storedMedicines.length === 0) return [];

    const targetSlot =
      timeSlot === '아침'
        ? 'MORNING'
        : timeSlot === '점심'
        ? 'LUNCH'
        : timeSlot === '저녁'
        ? 'DINNER'
        : 'BEDTIME';

    let filtered = storedMedicines.filter((m) => m.timeSlot === targetSlot);
    if (filtered.length === 0) {
      filtered = storedMedicines.filter((m) => !m.isTaken);
    }
    if (filtered.length === 0) {
      filtered = storedMedicines;
    }

    if (activeMode === 'single') {
      const first = filtered[0];
      if (!first) return [];
      const firstImg =
        first.imageUrl ||
        (first.photoItems && first.photoItems.length > 0
          ? first.photoItems[0]?.imageUrl
          : '') ||
        '';
      return [
        {
          id: `box-${first.id}`,
          boxNumber: 1,
          hospitalName: first.hospitalName || '처방 병원',
          items: [
            {
              id: first.id,
              name: first.name,
              subType:
                first.pills && first.pills.length > 0
                  ? first.pills[0].includes('시럽')
                    ? '시럽'
                    : '알약'
                  : '알약',
              imageUrl: firstImg,
              guideMessage: first.precautions || '※ 충분한 미온수와 함께 천천히 복용하세요.',
            },
          ],
        },
      ];
    }

    // 병원별로 그룹핑
    const hospMap = new Map<string, typeof filtered>();
    filtered.forEach((item) => {
      const hName = item.hospitalName || '처방 병원';
      if (!hospMap.has(hName)) {
        hospMap.set(hName, []);
      }
      hospMap.get(hName)!.push(item);
    });

    const result: MedicationBox[] = [];
    let boxNum = 1;
    hospMap.forEach((meds, hName) => {
      const subItems: MedicationSubItem[] = [];
      meds.forEach((m, idx) => {
        const mImg =
          m.imageUrl ||
          (m.photoItems && m.photoItems.length > 0
            ? m.photoItems[0]?.imageUrl
            : '') ||
          '';
        const isSyrup = m.pills && m.pills.length > 0 && m.pills[0].includes('시럽');

        if (m.photoItems && m.photoItems.length > 1) {
          // 등록된 사진/약품이 여러 개인 경우 세부 항목으로 분기 노출
          m.photoItems.forEach((p, pIdx) => {
            const pImg = p.imageUrl || mImg;
            const subTitle = p.pillName
              ? `${idx + 1}-${pIdx + 1}. ${p.pillName} (${p.dosageText || '1정'})`
              : `${idx + 1}. ${m.name} (${pIdx + 1}번 약)`;
            subItems.push({
              id: `${m.id}-${pIdx}`,
              name: subTitle,
              subType: isSyrup ? '시럽' : '알약',
              imageUrl: pImg,
              guideMessage: m.precautions || '※ 충분한 미온수와 함께 천천히 삼켜주세요.',
            });
          });
        } else {
          subItems.push({
            id: m.id,
            name: `${idx + 1}. ${m.name}`,
            subType: isSyrup ? '시럽' : '알약',
            imageUrl: mImg,
            guideMessage: m.precautions || '※ 충분한 미온수와 함께 천천히 삼켜주세요.',
          });
        }
      });

      result.push({
        id: `box-group-${boxNum}`,
        boxNumber: boxNum,
        hospitalName: hName,
        items: subItems,
      });
      boxNum++;
    });

    return result;
  }, [storedMedicines, timeSlot, activeMode]);

  const resolvedBoxes = boxes || dynamicBoxes;

  const [internalStep, setInternalStep] = useState<0 | 1 | 2>(0);
  const [currentBoxIndex, setCurrentBoxIndex] = useState<number>(0);
  const [currentSubIndex, setCurrentSubIndex] = useState<number>(0);
  const [imageError, setImageError] = useState<Record<string, boolean>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentStep = externalStep !== undefined ? externalStep : internalStep;

  const activeBox = resolvedBoxes[currentBoxIndex] || resolvedBoxes[0];
  const currentMed = activeBox?.items[currentSubIndex] || activeBox?.items[0];

  const hasNextSubInBox = activeBox ? currentSubIndex < activeBox.items.length - 1 : false;
  const isFinalBox = currentBoxIndex === resolvedBoxes.length - 1;

  // 모달이 열리거나 모드가 바뀔 때마다 초기화
  useEffect(() => {
    if (isOpen) {
      setCurrentBoxIndex(0);
      setCurrentSubIndex(0);
      setImageError({});
    }
  }, [isOpen, activeMode]);

  // 스텝 변경 함수
  const changeStep = (nextStep: 0 | 1 | 2) => {
    setInternalStep(nextStep);
    if (onStepChange) {
      onStepChange(nextStep);
    }
  };

  // 모달 및 스텝에 맞춘 오디오 재생
  useEffect(() => {
    if (!isOpen) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current = null;
      }
      return;
    }

    const audioSrc = getAlarmAudioSrc(currentStep);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    const audio = new Audio(audioSrc);
    audioRef.current = audio;
    audio.play().catch((err) => {
      console.warn('오디오 자동 재생 대기 중:', err);
    });

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    };
  }, [isOpen, currentStep]);

  // 오디오 중지 헬퍼
  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
  };

  // "이 약 먹었어요" / "아침 약 모두 먹었어요" 클릭 핸들러
  const handleNextMedicine = () => {
    // 단일 데이터 흐름 연결: 복약 체크 즉시 중앙 스토리지 및 캘린더와 동기화
    try {
      const targetMedId = currentMed?.id;
      const targetUserId = getEffectiveSeniorId();
      const todayStr = new Date().toISOString().split('T')[0];

      if (targetMedId) {
        storageService.recordMedicationTaken(targetMedId, true, undefined, targetUserId);
        calendarService.markMedicationTakenInCalendar(targetUserId, todayStr, targetMedId, true);
      }

      // 레거시 스토어 동기화 백업
      const raw = localStorage.getItem('dajeong_medicines_v9');
      if (raw) {
        const meds = JSON.parse(raw);
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const dateStr = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
        let updated = false;
        for (const m of meds) {
          if (m.id === targetMedId || (m.timeSlot === 'MORNING' && !m.isTaken)) {
            m.isTaken = true;
            m.takenAt = timeStr;
            m.history = [{ date: dateStr, time: timeStr, isTaken: true }, ...(m.history || [])];
            updated = true;
            break;
          }
        }
        if (updated) {
          localStorage.setItem('dajeong_medicines_v9', JSON.stringify(meds));
          window.dispatchEvent(new CustomEvent('dajeongi_store_update'));
        }
      }
    } catch (e) {
      console.error('MedicationAlarmModal takePill sync error:', e);
    }

    if (hasNextSubInBox) {
      // 같은 세트 내 다음 서브 약(예: 시럽)으로 이동
      setCurrentSubIndex((prev) => prev + 1);
    } else if (!isFinalBox) {
      // 다음 세트 약으로 이동
      setCurrentBoxIndex((prev) => prev + 1);
      setCurrentSubIndex(0);
    } else {
      // 모든 세트 및 모든 약 복용 완료!
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch (e) {
        // ignore
      }
      stopAudio();
      if (onCompleteQueue) {
        onCompleteQueue();
      }
      onClose();
    }
  };

  // 모달 닫기
  const handleDismiss = () => {
    stopAudio();
    onClose();
  };

  // 등록된 약이 0개일 때 빈 상태 (Empty State) 모달 노출
  if (isOpen && (!resolvedBoxes || resolvedBoxes.length === 0)) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xs animate-fade-in">
        <div className="w-full max-w-md bg-white border-2 border-slate-300 rounded-3xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-20 h-20 rounded-full bg-amber-50 border-2 border-amber-200 mx-auto flex items-center justify-center text-4xl shadow-inner select-none">
            💊
          </div>
          <div className="space-y-2">
            <h3 className="text-2xl font-black text-slate-800 tracking-tight">
              등록된 약이 없어요
            </h3>
            <p className="text-slate-500 font-bold text-base leading-relaxed">
              오늘 복용할 약 일정이 없습니다.<br />
              홈 화면에서 새 약을 등록해 보세요!
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full py-4 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white font-black text-lg transition active:scale-98 shadow-md cursor-pointer"
          >
            닫기
          </button>
        </div>
      </div>
    );
  }

  if (!isOpen || !activeBox || !currentMed) return null;

  const hasPhoto = Boolean(currentMed.imageUrl) && !imageError[currentMed.id];

  return (
    <div
      className="fixed inset-0 z-[10000] flex flex-col justify-between items-center p-3 sm:p-5 text-white select-none transition-all animate-in fade-in duration-200 overflow-y-auto no-scrollbar"
      style={{
        backgroundColor: 'rgba(10, 15, 29, 0.94)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
    >
      {/* 1. 상단 헤더: 타이틀 배지 및 닫기(X) 버튼 */}
      <div className="w-full max-w-md flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5 text-xs text-slate-300 font-bold bg-slate-800/90 px-3 py-1.5 rounded-full border border-slate-700 shadow-sm">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-400 animate-ping" />
          <span>💊 순차 복약 알림</span>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="text-slate-400 hover:text-white min-w-[48px] min-h-[48px] flex items-center justify-center p-2 rounded-full hover:bg-slate-800 active:scale-95 transition cursor-pointer"
          aria-label="닫기"
          title="알림 닫기"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* 2. 중앙 메인 컨텐츠 영역 (세로 공간을 유연하게 활용하여 최대 크기 사진 표시) */}
      <div className="w-full max-w-md flex-1 flex flex-col items-center text-center my-1.5 sm:my-2.5 space-y-2 min-h-0">
        {/* ① [상단 텍스트 알림 문구] - 1줄 구성 */}
        <div className="flex items-center justify-center text-center shrink-0 pt-0.5">
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-md">
            <span className="text-orange-400 font-black">{timeSlot}</span> 약 드실 시간이에요!
          </h2>
        </div>

        {/* ② [상단 세트 네비게이터 바] - 1번째 약, 2번째 약, 3번째 약 */}
        <div className="flex items-center justify-center gap-1.5 shrink-0 py-0">
          {resolvedBoxes.map((box, idx) => {
            const isCurrent = idx === currentBoxIndex;
            const isCompleted = idx < currentBoxIndex;
            const label = `${idx + 1}번째 약`;
            return (
              <button
                key={box.id}
                type="button"
                onClick={() => {
                  setCurrentBoxIndex(idx);
                  setCurrentSubIndex(0);
                }}
                className={`rounded-full transition-all flex items-center justify-center cursor-pointer border ${
                  isCurrent
                    ? 'bg-orange-500 text-white border-orange-400 shadow-md scale-105 px-3 py-1'
                    : isCompleted
                    ? 'bg-orange-950/70 text-orange-300 border-orange-700/80 hover:bg-orange-900/60 px-2.5 py-1'
                    : 'bg-white/10 text-slate-300 border-white/20 hover:bg-white/20 px-2.5 py-1'
                }`}
                title={label}
              >
                {isCurrent ? (
                  <span className="flex items-center gap-1 text-xs sm:text-sm font-black tracking-tight">
                    <span className="text-sm">💊</span>
                    <span>{label}</span>
                  </span>
                ) : isCompleted ? (
                  <span className="flex items-center gap-1 text-xs sm:text-sm font-bold text-orange-300">
                    <span>{label}</span>
                    <span className="text-xs text-orange-400 font-black">✓</span>
                  </span>
                ) : (
                  <span className="text-xs sm:text-sm font-bold text-slate-300">
                    {label}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ③ [소속 병원명 & 실물 사진 대조 카드] */}
        <div className="w-full flex-1 flex flex-col bg-white border-2 border-orange-300 rounded-3xl p-3.5 sm:p-4 shadow-2xl text-slate-900 min-h-0 text-left">
          {/* 카드 상단: 좌측 처방 병원명 & 우측 [도식화 추천 배지: 총 2개 / 🧡 🤍] */}
          <div className="flex items-center justify-between pb-1.5 border-b border-orange-200 shrink-0">
            <div className="flex items-center gap-1.5 text-slate-950 font-black text-base sm:text-lg">
              <span className="text-lg sm:text-xl">🏥</span>
              <span>{activeBox.hospitalName}</span>
            </div>

            {/* 도식화된 순차 진척도 배지: [ 총 2개 / 🧡 🤍 ] */}
            <div className="flex items-center gap-1 text-xs sm:text-[13px] font-black px-2.5 py-0.5 rounded-full bg-orange-50 text-slate-950 border-2 border-orange-400 shadow-xs tracking-tight">
              <span>총 {activeBox.items.length}개</span>
              <span className="text-orange-400 font-bold">/</span>
              <span className="flex items-center gap-0.5 text-xs sm:text-sm">
                {Array.from({ length: activeBox.items.length }).map((_, dotIdx) => {
                  const isFilled = dotIdx <= currentSubIndex;
                  return (
                    <span key={dotIdx} className="leading-none text-xs sm:text-sm">
                      {isFilled ? '🧡' : '🤍'}
                    </span>
                  );
                })}
              </span>
            </div>
          </div>

          {/* 실물 약 사진 영역: flex-1 + min-h-[160px] max-h-[38vh]로 한 화면 내 최대 크기 표출 & object-contain으로 잘림 방지 */}
          <div className="w-full flex-1 min-h-[160px] max-h-[38vh] my-1.5 sm:my-2 rounded-2xl overflow-hidden bg-orange-50/60 border-2 border-orange-200 flex items-center justify-center relative shadow-inner">
            {hasPhoto ? (
              <img
                src={currentMed.imageUrl}
                alt={currentMed.name}
                onError={() => {
                  setImageError((prev) => ({ ...prev, [currentMed.id]: true }));
                }}
                className="w-full h-full object-contain p-1.5"
              />
            ) : (
              /* 사진 미등록 시: 다정이 캐릭터 복약 응원 모션 */
              <div className="flex flex-col items-center justify-center p-3 text-center space-y-2.5 select-none">
                {/* 상단 반짝이는 응원 말풍선 배지: 폰트 사이즈 확대 */}
                <div className="inline-flex items-center gap-1.5 px-4 py-1.5 sm:py-2 rounded-full bg-white/95 border-2 border-orange-300 text-orange-600 font-black text-sm sm:text-base shadow-sm animate-pulse">
                  <span className="text-base sm:text-lg">✨</span>
                  <span>다정이가 복약을 응원해요!</span>
                  <span className="text-base sm:text-lg">🧡</span>
                </div>

                {/* 다정이 손흔들기 응원 캐릭터 + 통통 튀는 바운스 모션 */}
                <div className="relative flex items-center justify-center py-1">
                  <img
                    src={CHARACTER_IMAGE_URL}
                    alt="복약을 응원하는 다정이 캐릭터"
                    className="w-28 h-28 sm:w-36 sm:h-36 object-contain drop-shadow-lg animate-bounce duration-1000"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/static/images/dajeongi_character.png';
                    }}
                  />
                  {/* 주변 응원 반짝이 이모지 데코레이션 */}
                  <span className="absolute -top-1 -right-2 text-base animate-ping">💊</span>
                  <span className="absolute -bottom-1 -left-2 text-base animate-pulse">🧡</span>
                </div>
              </div>
            )}
          </div>

          {/* ④ 대표 약품명 */}
          <div className="pt-0.5 shrink-0">
            <h3 className="text-xl sm:text-2xl font-black text-black tracking-tight leading-snug">
              {currentMed.name}
            </h3>
          </div>
        </div>
      </div>

      {/* 3. 하단 GNB 메뉴 위치에 배치된 메인 조작 버튼 & 시뮬레이터 바 */}
      <div className="w-full max-w-md shrink-0 space-y-2 mt-auto pt-1 pb-1">
        <button
          type="button"
          onClick={handleNextMedicine}
          className="w-full py-4 sm:py-4.5 px-5 rounded-2xl bg-orange-500 hover:bg-orange-600 active:scale-95 text-white shadow-xl transition flex items-center justify-center border-2 border-orange-300 cursor-pointer"
        >
          <span className="text-2xl sm:text-[26px] font-black leading-tight tracking-tight">
            먹었으면 눌러주세요
          </span>
        </button>

        {/* 하단 시뮬레이터 수동 단계 & 데이터 모드 전환 버튼 바 (시연 편의) */}
        <div className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl p-2 flex items-center justify-between gap-1 text-xs">
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-slate-400 font-bold mr-0.5 hidden xs:inline">모드:</span>
            <button
              type="button"
              onClick={() => toggleMode('queue')}
              className={`px-2 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
                activeMode === 'queue'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              3세트 큐
            </button>
            <button
              type="button"
              onClick={() => toggleMode('single')}
              className={`px-2 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
                activeMode === 'single'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              단일 1개
            </button>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[10px] text-slate-400 font-bold mr-0.5 hidden xs:inline">단계:</span>
            <button
              type="button"
              onClick={() => changeStep(0)}
              className={`px-2 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
                currentStep === 0
                  ? 'bg-orange-500 text-white'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              정시
            </button>
            <button
              type="button"
              onClick={() => changeStep(1)}
              className={`px-2 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
                currentStep === 1
                  ? 'bg-orange-500 text-white'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              1차
            </button>
            <button
              type="button"
              onClick={() => changeStep(2)}
              className={`px-2 py-1 rounded-lg font-bold text-[10px] transition cursor-pointer ${
                currentStep === 2
                  ? 'bg-orange-500 text-white'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              2차
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MedicationAlarmModal;

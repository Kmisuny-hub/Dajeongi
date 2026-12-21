import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Camera, Images, CalendarCheck, Loader2, Check, X } from 'lucide-react';

interface RegisterHospitalIntroScreenProps {
  onBackToHome: () => void;
  onSelectMethod?: (method: 'CAMERA' | 'GALLERY' | 'VOICE' | 'MANUAL') => void;
  onGoToDetailRegister?: () => void;
}

/**
 * 말하는 사람 옆모습 SVG 아이콘 (PPT 슬라이드 [병원 등록하기 초입] 맞춤형 대형 디자인)
 */
const SpeechHeadIcon: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {/* 사람 옆얼굴 프로필 (왼쪽을 바라보며 말하는 모습) */}
    <path d="M14.5 3.5c3.2 0 5.5 2.2 5.5 5.5v2.8c0 1.8-.8 3.2-2.2 4.2V19a1 1 0 0 1-1 1h-3.8l-.5 2h-3l-.5-2H7a1 1 0 0 1-1-1v-2.5c-1.3-.9-2-2.2-2-3.7 0-1.1.5-2 1.3-2.6.5-.4.7-.9.7-1.5V9c0-3.3 2.5-5.5 5.5-5.5h2.5z" />
    {/* 입 앞에서 나가는 음파 파동 3선 */}
    <path d="M2.5 9.5l2.2 1" />
    <path d="M1.5 12.5h2.8" />
    <path d="M2.5 15.5l2.2-1" />
  </svg>
);

/**
 * [개발자 A 전담 영역] 병원 등록하기 초입 화면 및 [촬영하기] / [사진 가져오기] 플로우
 */
export const RegisterHospitalIntroScreen: React.FC<RegisterHospitalIntroScreenProps> = ({
  onBackToHome,
  onSelectMethod,
  onGoToDetailRegister,
}) => {
  // 안내 알림 토스트 메시지
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 30분 세션 유효 시간 (ms)
  const SESSION_TTL_MS = 30 * 60 * 1000;

  // [촬영하기] 클릭 시 사진 등록 가이드 화면 오픈 여부
  // 'camera' 모드일 때는 촬영 플로우 화면 유지 (카메라 촬영 후 브라우저 새로고침 포함)
  // 'intro' 모드(기본값)일 때는 홈이나 다른 탭에서 재진입 시 항상 초입 화면(카드 4개) 표시
  const [showCameraGuide, setShowCameraGuide] = useState<boolean>(() => {
    try {
      const mode = sessionStorage.getItem('hosp_entry_mode');
      if (mode === 'camera') {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  });

  // 사진 촬영 단계 ('guide': 안내 화면, 'complete': 촬영 완료 확인 화면)
  const [captureStep, setCaptureStep] = useState<'guide' | 'complete'>(() => {
    try {
      const saved = sessionStorage.getItem('hosp_capture_step');
      if (saved === 'guide' || saved === 'complete') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'guide';
  });

  // 촬영된 사진 데이터 URL (새로고침 시에도 유지되도록 sessionStorage에서 복원)
  const [photoUrl, setPhotoUrl] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('hosp_photo_url');
    } catch {
      return null;
    }
  });

  // 촬영된 사진의 가로/세로 방향 ('portrait': 세로 9:16, 'landscape': 가로 16:9)
  const [photoOrientation, setPhotoOrientation] = useState<'portrait' | 'landscape'>(() => {
    try {
      const saved = sessionStorage.getItem('hosp_photo_orientation');
      if (saved === 'portrait' || saved === 'landscape') return saved;
    } catch {
      // ignore
    }
    return 'portrait';
  });

  // 스마트폰 기본 카메라 실행을 위한 input ref
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // 스마트폰 기본 사진첩(갤러리/앨범) 실행을 위한 input ref (capture 속성 없음)
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // 슬롯 전용 스마트폰 기본 카메라 실행 ref (capture="environment")
  const slotCameraInputRef = useRef<HTMLInputElement>(null);

  // 슬롯 전용 스마트폰 사진첩(갤러리) 실행 ref (capture 속성 없음)
  const slotGalleryInputRef = useRef<HTMLInputElement>(null);

  // 드롭다운 상자 표시 여부 ('촬영하기' / '사진 가져오기')
  const [showDropdown, setShowDropdown] = useState<boolean>(false);
  // 사진 등록 가이드 팝업 모달 표시 여부 (초록색 ⓘ 버튼 클릭 시)
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);

  // 갤러리에서 선택된 사진 URL 배열 (1개 이상 다중 선택 지원)
  const [galleryPhotoUrls, setGalleryPhotoUrls] = useState<string[]>([]);

  // 갤러리에서 선택된 각 사진의 가로/세로 방향 매핑 (인덱스별 'portrait': 세로 9:16, 'landscape': 가로 16:9)
  const [galleryPhotoOrientations, setGalleryPhotoOrientations] = useState<Record<number, 'portrait' | 'landscape'>>({});

  // [사진 가져오기] 후 선택된 사진 확인 화면 진입 상태
  const [showDetailRegister, setShowDetailRegister] = useState<boolean>(false);

  // 분석중 팝업 표시 상태
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  // 분석중 팝업 문구 단계 (6초 간격으로 0, 1 번갈아 표시)
  const [analyzingStep, setAnalyzingStep] = useState<number>(0);

  // 분석중일 때 6초마다 문구 번갈아 표시하는 타이머
  useEffect(() => {
    if (!isAnalyzing) {
      setAnalyzingStep(0);
      return;
    }
    const interval = setInterval(() => {
      setAnalyzingStep((prev) => (prev === 0 ? 1 : 0));
    }, 6000);
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  // 촬영 세션 데이터 초기화 유틸
  const clearCameraSession = () => {
    try {
      sessionStorage.removeItem('hosp_show_camera_guide');
      sessionStorage.removeItem('hosp_capture_step');
      sessionStorage.removeItem('hosp_photo_url');
      sessionStorage.removeItem('hosp_photo_orientation');
      sessionStorage.removeItem('hosp_last_active_time');
      sessionStorage.removeItem('hosp_is_taking_photo');
      sessionStorage.removeItem('hosp_entry_mode');
    } catch {
      // ignore
    }
  };

  // 컴포넌트 마운트 시 30분 만료 여부 확인
  useEffect(() => {
    try {
      const lastActive = sessionStorage.getItem('hosp_last_active_time');
      if (lastActive) {
        const elapsed = Date.now() - Number(lastActive);
        if (elapsed > SESSION_TTL_MS) {
          clearCameraSession();
          setCaptureStep('guide');
          setPhotoUrl(null);
        }
      }
    } catch {}
  }, []);

  // 분석중 애니메이션 후 병원 상세 등록 화면으로 자동 이동
  useEffect(() => {
    if (isAnalyzing) {
      const timer = setTimeout(() => {
        setIsAnalyzing(false);
        clearCameraSession();
        if (onGoToDetailRegister) {
          onGoToDetailRegister();
        } else {
          showToast('병원 일정 분석 및 상세 등록 단계로 이동합니다.');
        }
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [isAnalyzing, onGoToDetailRegister]);

  // 상태 변경 시 sessionStorage 실시간 동기화
  useEffect(() => {
    try {
      sessionStorage.setItem('hosp_show_camera_guide', String(showCameraGuide));
    } catch {}
  }, [showCameraGuide]);

  useEffect(() => {
    try {
      sessionStorage.setItem('hosp_capture_step', captureStep);
    } catch {}
  }, [captureStep]);

  useEffect(() => {
    try {
      sessionStorage.setItem('hosp_photo_orientation', photoOrientation);
    } catch {}
  }, [photoOrientation]);

  // 카메라 촬영 사진을 캔버스로 리사이징(최대 1200px)하여 가볍게 sessionStorage에 보관하는 유틸
  const compressAndSavePhoto = (
    file: File,
    storageKey: string,
    onSuccess: (dataUrl: string, orientation: 'portrait' | 'landscape') => void
  ) => {
    const blobUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const orientation = img.naturalWidth > img.naturalHeight ? 'landscape' : 'portrait';
      const maxDim = 1200;
      let w = img.naturalWidth;
      let h = img.naturalHeight;
      if (w > maxDim || h > maxDim) {
        if (w > h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        try {
          sessionStorage.setItem(storageKey, dataUrl);
        } catch (e) {
          console.warn('sessionStorage save error:', e);
        }
        URL.revokeObjectURL(blobUrl);
        onSuccess(dataUrl, orientation);
      } else {
        URL.revokeObjectURL(blobUrl);
        onSuccess(blobUrl, orientation);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(blobUrl);
    };
    img.src = blobUrl;
  };

  // 카메라 호출
  const handleStartCamera = () => {
    try {
      sessionStorage.setItem('hosp_entry_mode', 'camera');
      sessionStorage.setItem('hosp_is_taking_photo', 'true');
      sessionStorage.setItem('hosp_last_active_time', String(Date.now()));
    } catch {}
    if (cameraInputRef.current) {
      cameraInputRef.current.click();
    }
  };

  // 카메라 촬영 완료 핸들러
  const handleCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    try {
      sessionStorage.setItem('hosp_entry_mode', 'camera');
      sessionStorage.removeItem('hosp_is_taking_photo');
      sessionStorage.setItem('hosp_last_active_time', String(Date.now()));
    } catch {}
    if (file) {
      const tempUrl = URL.createObjectURL(file);
      setPhotoUrl(tempUrl);
      setCaptureStep('complete');
      // 백그라운드에서 가볍게 압축하여 sessionStorage에 영구 보존
      compressAndSavePhoto(file, 'hosp_photo_url', (compressedUrl, orientation) => {
        setPhotoUrl(compressedUrl);
        setPhotoOrientation(orientation);
      });
      e.target.value = '';
    }
  };

  // 사진첩(갤러리)에서 사진 선택 완료 핸들러 (1개 이상 다중 선택 지원)
  const handleGallerySelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const urls = Array.from(files).map((file) => URL.createObjectURL(file));
      setGalleryPhotoUrls(urls);
      setGalleryPhotoOrientations({});

      // 각 사진의 가로/세로 비율을 사전에 로드하여 orientation 상태 반영
      urls.forEach((url, idx) => {
        const img = new Image();
        img.onload = () => {
          setGalleryPhotoOrientations((prev) => ({
            ...prev,
            [idx]: img.naturalWidth > img.naturalHeight ? 'landscape' : 'portrait',
          }));
        };
        img.src = url;
      });

      // 먼저 선택한 사진 확인 화면으로 이동 (분석중 팝업은 [병원 등록 진행하기] 클릭 시 띄움)
      setShowDetailRegister(true);
      setIsAnalyzing(false);
      e.target.value = '';
    }
  };

  // 드롭다운 메뉴 - 촬영하기 선택
  const handleSelectCamera = () => {
    setShowDropdown(false);
    if (slotCameraInputRef.current) {
      slotCameraInputRef.current.value = '';
      slotCameraInputRef.current.click();
    }
  };

  // 드롭다운 메뉴 - 사진 가져오기 선택
  const handleSelectGallery = () => {
    setShowDropdown(false);
    if (slotGalleryInputRef.current) {
      slotGalleryInputRef.current.value = '';
      slotGalleryInputRef.current.click();
    }
  };

  // 슬롯 사진 선택/촬영 완료 핸들러
  const handleSlotPhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const tempUrl = URL.createObjectURL(file);
      setPhotoUrl(tempUrl);
      setShowDropdown(false);
      try {
        sessionStorage.setItem('hosp_last_active_time', String(Date.now()));
      } catch {}
      compressAndSavePhoto(file, 'hosp_photo_url', (compressedUrl, orientation) => {
        setPhotoUrl(compressedUrl);
        setPhotoOrientation(orientation);
      });
      e.target.value = '';
    }
  };

  // [사진 가져오기] 클릭 시 스마트폰 기본 사진첩(갤러리/앨범) 호출
  const handleOpenGallery = () => {
    if (galleryInputRef.current) {
      galleryInputRef.current.value = '';
      galleryInputRef.current.click();
    }
  };
  void handleStartCamera;
  void handleCameraCapture;
  void handleOpenGallery;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  const handleAction = (
    method: 'CAMERA' | 'GALLERY' | 'VOICE' | 'MANUAL',
    label: string
  ) => {
    if (method === 'CAMERA' || method === 'GALLERY') {
      try {
        sessionStorage.setItem('hosp_entry_mode', 'camera');
        const lastActive = sessionStorage.getItem('hosp_last_active_time');
        if (lastActive) {
          const elapsed = Date.now() - Number(lastActive);
          if (elapsed > SESSION_TTL_MS) {
            clearCameraSession();
            setCaptureStep('guide');
            setPhotoUrl(null);
          }
        }
        sessionStorage.setItem('hosp_last_active_time', String(Date.now()));
      } catch {}
      setShowCameraGuide(true);
      return;
    }

    if (onSelectMethod) {
      onSelectMethod(method);
    } else {
      showToast(`'${label}' 방식의 병원 일정 등록 화면은 다음 단계에서 연결될 예정입니다.`);
    }
  };

  // 1. [사진으로 등록하기] 가이드 및 슬롯 등록 화면 뷰
  if (showCameraGuide) {
    return (
      <div className="h-full flex flex-col bg-slate-50 overflow-hidden relative">
        {/* 슬롯 전용 카메라 파일 인풋: capture="environment"로 스마트폰 기본 카메라 즉시 실행 */}
        <input
          ref={slotCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleSlotPhotoFile}
        />
        {/* 슬롯 전용 사진첩 파일 인풋: capture 속성 없이 스마트폰 사진첩(갤러리/앨범) 즉시 실행 */}
        <input
          ref={slotGalleryInputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp,image/heic,image/heif,image/*"
          className="hidden"
          onChange={handleSlotPhotoFile}
        />

        {/* 상단 GNB: '← 이전으로' & '사진 등록 ⓘ' [표준 규격: h-[58px] min-h-[58px] max-h-[58px] px-4] */}
        <header className="flex-shrink-0 z-30 bg-white border-b border-slate-200 px-4 h-[58px] min-h-[58px] max-h-[58px] flex items-center justify-between shadow-2xs relative">
          <button
            type="button"
            onClick={() => {
              clearCameraSession();
              try {
                sessionStorage.setItem('hosp_entry_mode', 'intro');
              } catch {}
              setShowCameraGuide(false);
              setShowDropdown(false);
            }}
            className="relative z-10 flex items-center gap-1.5 text-slate-800 hover:text-slate-950 font-semibold text-[18px] sm:text-[20px] transition active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-6 h-6 stroke-[2.2]" />
            <span>이전으로</span>
          </button>

          <div className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center gap-1.5">
            <h1 className="text-[21px] sm:text-[23px] font-black text-slate-900 tracking-tight text-center">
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

          <div className="w-16" /> {/* 좌우 밸런스용 빈 공간 */}
        </header>

        {/* 안내 알림 토스트 배너 */}
        {toastMessage && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[380px] bg-slate-900/90 text-white px-4 py-3 rounded-2xl shadow-xl text-center backdrop-blur-xs animate-fade-in border border-slate-700">
            <p className="text-[15px] sm:text-[16px] font-bold leading-snug">
              {toastMessage}
            </p>
          </div>
        )}

        {/* 본문 스크롤 영역 (하단 플로팅 버튼 여백 pb-36 sm:pb-40) */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-4 pb-36 sm:pb-40">
          {/* 예시 사진 제목 (숫자 없이 '진료 후 안내문') */}
          <h3 className="text-[19px] sm:text-[20px] font-black text-slate-900 tracking-tight">
            진료 후 안내문
          </h3>

          {/* 진료 후 안내문 예시 사진 (중앙에 큼직한 '예 시' 글자 오버레이) */}
          <div className="relative rounded-[24px] overflow-hidden border-4 border-slate-900 bg-slate-900 aspect-[16/10] flex items-center justify-center shadow-md select-none">
            <img
              src="/images/guide/hospital_guide.jpg"
              alt="진료 후 안내문 예시"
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

          {/* 촬영하기 / 사진 가져오기 버튼 (클릭 시 1번에 바로 카메라/갤러리 열림) */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                if (slotCameraInputRef.current) {
                  slotCameraInputRef.current.value = '';
                  slotCameraInputRef.current.click();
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
                if (slotGalleryInputRef.current) {
                  slotGalleryInputRef.current.value = '';
                  slotGalleryInputRef.current.click();
                }
              }}
              className="py-4 px-3 rounded-2xl border-2 border-sky-300 bg-sky-50/70 hover:bg-sky-100 text-sky-800 font-black text-[17px] sm:text-[18px] flex items-center justify-center gap-2 shadow-xs transition active:scale-95 cursor-pointer"
            >
              <Images className="w-5 h-5 text-sky-600 stroke-[2.2]" />
              <span>사진 가져오기</span>
            </button>
          </div>

          {/* 등록된 사진이 있을 때 미리보기 표시 카드 */}
          {photoUrl && (
            <div className="bg-white border-2 border-slate-200 rounded-3xl p-4 sm:p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h4 className="text-[17px] font-black text-slate-900">
                  등록된 안내문 사진
                </h4>
                <div className="flex items-center gap-1.5 text-emerald-600 font-bold text-xs bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  <span>준비 완료</span>
                </div>
              </div>

              <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center aspect-[16/9] shadow-inner">
                <img
                  src={photoUrl}
                  alt="등록된 진료 후 안내문 사진"
                  className="w-full h-full object-contain"
                />
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoUrl(null);
                      clearCameraSession();
                    }}
                    className="bg-rose-500/90 hover:bg-rose-600 text-white p-2 rounded-xl backdrop-blur-xs transition active:scale-95 cursor-pointer flex items-center gap-1 text-xs font-bold"
                    title="삭제"
                  >
                    <X className="w-4 h-4 stroke-[2.5]" />
                    <span>삭제</span>
                  </button>
                </div>
              </div>
            </div>
          )}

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
        </div>

        {/* C. 스크롤과 무관하게 하단 플로팅 등록 버튼 (약 등록 UI와 동일하게 배경 투명) */}
        <div className="sticky bottom-4 z-30 px-4 sm:px-5 mt-auto pointer-events-none animate-fade-in">
          {photoUrl ? (
            <button
              type="button"
              onClick={() => setIsAnalyzing(true)}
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

        {/* 분석중 팝업 화면: [병원 등록 진행하기] 버튼을 누른 후 표출 */}
        {isAnalyzing && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-[320px] w-full text-center shadow-2xl space-y-5 border border-slate-100">
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center text-emerald-500 shadow-inner">
                <Loader2 className="w-9 h-9 animate-spin stroke-[2.5]" />
              </div>

              {/* 팝업 문구: 6초마다 어르신 안심 문구 2개 번갈아 표출 */}
              <div className="min-h-[88px] flex flex-col justify-center">
                {analyzingStep === 0 ? (
                  <div key="step-0" className="space-y-1.5 animate-fade-in">
                    <h3 className="text-[21px] font-black text-slate-900 tracking-tight">
                      안내문을 읽고 있어요 🔍
                    </h3>
                    <p className="text-[15px] sm:text-[16px] font-medium text-slate-600 leading-snug">
                      어르신의 병원 안내문을<br />
                      하나하나 확인하고 있어요.
                    </p>
                  </div>
                ) : (
                  <div key="step-1" className="space-y-1.5 animate-fade-in">
                    <h3 className="text-[21px] font-black text-slate-900 tracking-tight">
                      끄지 말고 기다려주세요 ✨
                    </h3>
                    <p className="text-[15px] sm:text-[16px] font-medium text-slate-600 leading-snug">
                      진료 날짜와 예약 시간을<br />
                      보기 쉽게 바르게 정리해 드릴게요.
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsAnalyzing(false)}
                  className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-[16px] transition active:scale-95 cursor-pointer"
                >
                  취소
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 시니어 친화적 밝은 드롭다운 상자 (단일 전역 모달: 사진 박스 내부에 갇히지 않도록 최상위 fixed로 렌더링) */}
        {showDropdown && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-fade-in">
            <div
              className="fixed inset-0"
              onClick={() => setShowDropdown(false)}
            />
            <div className="relative z-10 w-full max-w-[320px] bg-white text-slate-900 rounded-3xl shadow-2xl border-2 border-slate-200 p-2.5 animate-scale-in">
              <button
                type="button"
                onClick={handleSelectCamera}
                className="w-full flex items-center gap-3.5 py-4 px-4 sm:px-5 text-left rounded-2xl hover:bg-slate-50 active:bg-slate-100 transition cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                  <Camera className="w-6 h-6 stroke-[2.2]" />
                </div>
                <div className="text-[18px] sm:text-[19px] font-black text-slate-900">
                  촬영하기
                </div>
              </button>

              <div className="h-px bg-slate-100 mx-3 my-1" />

              <button
                type="button"
                onClick={handleSelectGallery}
                className="w-full flex items-center gap-3.5 py-4 px-4 sm:px-5 text-left rounded-2xl hover:bg-slate-50 active:bg-slate-100 transition cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <Images className="w-6 h-6 stroke-[2.2]" />
                </div>
                <div className="text-[18px] sm:text-[19px] font-black text-slate-900">
                  사진 가져오기
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 2. [사진 가져오기] 선택 후 진입하는 선택한 사진 확인 화면
  if (showDetailRegister) {
    const hasLandscapePhoto = galleryPhotoUrls.some(
      (_, idx) => galleryPhotoOrientations[idx] === 'landscape'
    );

    return (
      <div className="h-full flex flex-col bg-slate-50 overflow-hidden relative">
        {/* 상단 GNB: '← 이전으로' & '사진 확인' [표준 규격: h-[58px] min-h-[58px] max-h-[58px] px-4] */}
        <header className="flex-shrink-0 z-30 bg-white border-b border-slate-200 px-4 h-[58px] min-h-[58px] max-h-[58px] flex items-center justify-between shadow-2xs relative">
          <button
            type="button"
            onClick={() => {
              setShowDetailRegister(false);
              setIsAnalyzing(false);
              setGalleryPhotoUrls([]);
              setGalleryPhotoOrientations({});
            }}
            className="relative z-10 flex items-center gap-1.5 text-slate-800 hover:text-slate-950 font-semibold text-[18px] sm:text-[20px] transition active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-6 h-6 stroke-[2.2]" />
            <span>이전으로</span>
          </button>

          <h1 className="absolute left-1/2 -translate-x-1/2 text-[21px] sm:text-[23px] font-black text-slate-900 tracking-tight text-center pointer-events-none">
            사진 확인
          </h1>

          <div className="w-16" />
        </header>

        {/* 본문 스크롤 영역: 선택한 사진 확인 및 안내 문구 (하단 플로팅 버튼 여백 pb-36 sm:pb-40) */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-4 pb-36 sm:pb-40">
          {/* 가져온 사진 썸네일 (1장이면 단독 뷰, 2장 이상일 때 가로 사진 포함 시 위아래 배치, 모두 세로일 때 2열 그리드) */}
          <section className="space-y-3">
            <div className="flex items-center px-1">
              <span className="text-[17px] font-bold text-slate-800 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
                가져온 사진 {galleryPhotoUrls.length > 1 && <span className="text-emerald-600 font-extrabold">{galleryPhotoUrls.length}장</span>}
              </span>
            </div>

            {galleryPhotoUrls.length === 1 ? (
              /* 1장 선택 시: 단독 뷰 (가로 16:9 / 세로 9:16 동적 비율 적용) */
              <div
                className={`relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center shadow-inner mx-auto ${
                  galleryPhotoOrientations[0] === 'landscape'
                    ? 'w-full aspect-[16/9]'
                    : 'w-auto max-h-[380px] sm:max-h-[420px] aspect-[9/16]'
                }`}
              >
                <img
                  src={galleryPhotoUrls[0]}
                  alt="가져온 사진"
                  onLoad={(e) => {
                    const { naturalWidth, naturalHeight } = e.currentTarget;
                    setGalleryPhotoOrientations((prev) => ({
                      ...prev,
                      0: naturalWidth > naturalHeight ? 'landscape' : 'portrait',
                    }));
                  }}
                  className="w-full h-full object-contain"
                />
              </div>
            ) : hasLandscapePhoto ? (
              /* 2장 이상 선택 시 가로 사진이 포함된 경우: 위아래(세로 스택)로 큼직하게 배치 */
              <div className="space-y-4">
                {galleryPhotoUrls.map((url, idx) => {
                  const isLandscape = galleryPhotoOrientations[idx] === 'landscape';
                  return (
                    <div key={idx} className="space-y-1.5">
                      <span className="text-[16px] font-bold text-slate-800 block px-1">
                        {idx + 1}번 사진
                      </span>
                      <div
                        className={`relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center shadow-inner mx-auto ${
                          isLandscape
                            ? 'w-full aspect-[16/9]'
                            : 'w-auto max-h-[380px] sm:max-h-[420px] aspect-[9/16]'
                        }`}
                      >
                        <img
                          src={url}
                          alt={`가져온 사진 ${idx + 1}`}
                          onLoad={(e) => {
                            const { naturalWidth, naturalHeight } = e.currentTarget;
                            setGalleryPhotoOrientations((prev) => ({
                              ...prev,
                              [idx]: naturalWidth > naturalHeight ? 'landscape' : 'portrait',
                            }));
                          }}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* 2장 이상 선택 시 모두 세로 사진인 경우: 기존 2열 그리드 배치 */
              <div className="grid grid-cols-2 gap-3 items-start">
                {galleryPhotoUrls.map((url, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <span className="text-[15px] font-bold text-slate-800 block text-center">
                      {idx + 1}번 사진
                    </span>
                    <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center shadow-inner mx-auto w-full aspect-[9/16]">
                      <img
                        src={url}
                        alt={`가져온 사진 ${idx + 1}`}
                        onLoad={(e) => {
                          const { naturalWidth, naturalHeight } = e.currentTarget;
                          setGalleryPhotoOrientations((prev) => ({
                            ...prev,
                            [idx]: naturalWidth > naturalHeight ? 'landscape' : 'portrait',
                          }));
                        }}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 안내 문구 영역 */}
          <section className="space-y-2 text-center py-2">
            <h2 className="text-[22px] font-black text-slate-900 leading-snug tracking-tight">
              선택하신 {galleryPhotoUrls.length > 1 ? `${galleryPhotoUrls.length}장의 사진이` : '사진이'} 맞나요?
            </h2>
            <p className="text-[18px] font-semibold text-slate-600 leading-snug">
              사진 속 병원 일정을 분석하여<br />
              병원 등록을 진행할게요.
            </p>
          </section>
        </div>

        {/* 하단 플로팅 버튼: 촬영하기 완료 화면과 동일한 [병원 등록 진행하기] 버튼 */}
        <div className="absolute bottom-4 left-0 right-0 z-30 px-4 pointer-events-none animate-fade-in">
          <button
            type="button"
            onClick={() => setIsAnalyzing(true)}
            className="pointer-events-auto w-full py-3.5 sm:py-4 rounded-2xl font-black text-[18px] sm:text-[20px] transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer bg-emerald-500 hover:bg-emerald-600 text-white shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300"
          >
            <span>병원 등록 진행하기</span>
          </button>
        </div>

        {/* 분석중 팝업 화면: [병원 등록 진행하기] 버튼을 누른 후 표출 */}
        {isAnalyzing && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-[320px] w-full text-center shadow-2xl space-y-5 border border-slate-100">
              {/* 로딩 스피너 애니메이션 */}
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center text-emerald-500 shadow-inner">
                <Loader2 className="w-9 h-9 animate-spin stroke-[2.5]" />
              </div>

              {/* 팝업 문구: 6초마다 어르신 안심 문구 2개 번갈아 표출 */}
              <div className="min-h-[88px] flex flex-col justify-center">
                {analyzingStep === 0 ? (
                  <div key="step-0" className="space-y-1.5 animate-fade-in">
                    <h3 className="text-[21px] font-black text-slate-900 tracking-tight">
                      안내문을 읽고 있어요 🔍
                    </h3>
                    <p className="text-[15px] sm:text-[16px] font-medium text-slate-600 leading-snug">
                      어르신의 병원 안내문을<br />
                      하나하나 확인하고 있어요.
                    </p>
                  </div>
                ) : (
                  <div key="step-1" className="space-y-1.5 animate-fade-in">
                    <h3 className="text-[21px] font-black text-slate-900 tracking-tight">
                      끄지 말고 기다려주세요 ✨
                    </h3>
                    <p className="text-[15px] sm:text-[16px] font-medium text-slate-600 leading-snug">
                      진료 날짜와 예약 시간을<br />
                      보기 쉽게 바르게 정리해 드릴게요.
                    </p>
                  </div>
                )}
              </div>

              {/* 취소/닫기 버튼 */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsAnalyzing(false)}
                  className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-[16px] transition active:scale-95 cursor-pointer"
                >
                  취소
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 시니어 친화적 밝은 드롭다운 상자 (단일 전역 모달: 사진 박스 내부에 갇히지 않도록 최상위 fixed로 렌더링) */}
        {showDropdown && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-fade-in">
            <div
              className="fixed inset-0"
              onClick={() => setShowDropdown(false)}
            />
            <div className="relative z-10 w-full max-w-[320px] bg-white text-slate-900 rounded-3xl shadow-2xl border-2 border-slate-200 p-2.5 animate-scale-in">
              <button
                type="button"
                onClick={handleSelectCamera}
                className="w-full flex items-center gap-3.5 py-4 px-4 sm:px-5 text-left rounded-2xl hover:bg-slate-50 active:bg-slate-100 transition cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                  <Camera className="w-6 h-6 stroke-[2.2]" />
                </div>
                <div className="text-[18px] sm:text-[19px] font-black text-slate-900">
                  촬영하기
                </div>
              </button>

              <div className="h-px bg-slate-100 mx-3 my-1" />

              <button
                type="button"
                onClick={handleSelectGallery}
                className="w-full flex items-center gap-3.5 py-4 px-4 sm:px-5 text-left rounded-2xl hover:bg-slate-50 active:bg-slate-100 transition cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <Images className="w-6 h-6 stroke-[2.2]" />
                </div>
                <div className="text-[18px] sm:text-[19px] font-black text-slate-900">
                  사진 가져오기
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 기본 상태: 병원 등록하기 초입 카드 4개 선택 화면
  return (
    <div className="h-full flex flex-col bg-white overflow-hidden relative">
      {/* 스마트폰 기본 사진첩(갤러리/앨범) 호출용 input (1개 이상 다중 선택 지원: multiple 속성) */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleGallerySelect}
      />

      {/* 1. 상단 GNB: '← 홈으로' & '병원 등록하기' (중앙 정렬) [표준 규격: h-[58px] min-h-[58px] max-h-[58px] px-4] */}
      <header className="flex-shrink-0 z-30 bg-white border-b border-slate-200 px-4 h-[58px] min-h-[58px] max-h-[58px] flex items-center justify-between shadow-2xs relative">
        <button
          onClick={() => {
            try {
              sessionStorage.setItem('hosp_entry_mode', 'intro');
            } catch {}
            onBackToHome();
          }}
          className="relative z-10 flex items-center gap-1.5 text-slate-800 hover:text-slate-950 font-semibold text-[18px] sm:text-[20px] transition active:scale-95 cursor-pointer"
        >
          <ArrowLeft className="w-6 h-6 stroke-[2.2]" />
          <span>홈으로</span>
        </button>

        <h1 className="absolute left-1/2 -translate-x-1/2 text-[21px] sm:text-[23px] font-black text-slate-900 tracking-tight text-center pointer-events-none">
          병원 등록하기
        </h1>

        <div className="w-16" /> {/* 좌우 밸런스용 빈 공간 */}
      </header>

      {/* 안내 알림 토스트 배너 */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[380px] bg-slate-900/90 text-white px-4 py-3 rounded-2xl shadow-xl text-center backdrop-blur-xs animate-fade-in border border-slate-700">
          <p className="text-[15px] sm:text-[16px] font-bold leading-snug">
            {toastMessage}
          </p>
        </div>
      )}

      {/* 2. 본문: 상단 [사진으로 등록하기] + 하단 [말로 하기], [직접 선택하기] 2열 레이아웃 */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 pb-8 space-y-3.5 sm:space-y-4">
        {/* 상단 1열: 사진으로 등록하기 단일 액션 카드 (카메라 + 갤러리 통합) */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => handleAction('GALLERY', '사진으로 등록하기')}
            className="w-full min-w-0 border-2 border-sky-400 bg-sky-50/70 hover:bg-sky-100/70 rounded-3xl py-5 sm:py-6 px-4 flex flex-col items-center justify-center gap-2.5 shadow-2xs active:scale-98 transition cursor-pointer"
          >
            <div className="flex items-center justify-center gap-3 text-slate-900">
              <Camera className="w-10 h-10 sm:w-11 sm:h-11 stroke-[1.9]" />
              <Images className="w-10 h-10 sm:w-11 sm:h-11 stroke-[1.9]" />
            </div>
            <span className="text-[19px] sm:text-[21px] font-black text-slate-900 tracking-tight leading-none">
              사진으로 등록하기
            </span>
          </button>
        </div>

        {/* 하단 2열 그리드: [말로 하기] & [직접 선택하기] */}
        <div className="w-full max-w-full grid grid-cols-2 gap-3.5 sm:gap-4">
          {/* 카드 2: 말로 하기 (주황색 테두리 + 주황/피치 은은한 배경) */}
          <button
            type="button"
            onClick={() => handleAction('VOICE', '말로 하기')}
            className="w-full min-w-0 border-2 border-orange-400 bg-orange-50/70 hover:bg-orange-100/70 rounded-3xl py-4 px-2 flex flex-col items-center justify-center gap-2 shadow-2xs active:scale-95 transition cursor-pointer h-[128px] sm:h-[138px]"
          >
            <div className="w-13 h-13 sm:w-14 sm:h-14 flex items-center justify-center text-slate-900">
              <SpeechHeadIcon className="w-11 h-11 sm:w-12 sm:h-12 text-slate-900" />
            </div>
            <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight leading-none">
              말로 하기
            </span>
          </button>

          {/* 카드 3: 직접 선택하기 (보라색 테두리 + 연보라 은은한 배경) */}
          <button
            type="button"
            onClick={() => handleAction('MANUAL', '직접 선택하기')}
            className="w-full min-w-0 border-2 border-purple-500 bg-purple-50/70 hover:bg-purple-100/70 rounded-3xl py-4 px-2 flex flex-col items-center justify-center gap-2 shadow-2xs active:scale-95 transition cursor-pointer h-[128px] sm:h-[138px]"
          >
            <div className="w-13 h-13 sm:w-14 sm:h-14 flex items-center justify-center text-slate-900">
              <CalendarCheck className="w-11 h-11 sm:w-12 sm:h-12 stroke-[1.9]" />
            </div>
            <span className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight leading-none">
              직접 선택하기
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

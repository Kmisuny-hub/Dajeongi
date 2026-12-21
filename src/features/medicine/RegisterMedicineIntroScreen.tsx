import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Search,
  X,
  Check,
  Plus,
  Camera,
  Images,
  Loader2,
  Pill,
} from 'lucide-react';
import {
  searchDrugsFromApi,
  DrugItem,
  getBriefEffect,
} from './drugApiService';
import {
  runMedicationPipeline,
  PipelineExecutionOutput,
} from '../../components/PillRegister/GeminiOCRService';
import { MedAnalyzingScreen } from './components/MedAnalyzingScreen';

export const clearMedicineCameraSession = () => {
  try {
    sessionStorage.removeItem('dajeongi_camera_paper_photo');
    sessionStorage.removeItem('dajeongi_camera_pill_photo');
    sessionStorage.removeItem('dajeongi_camera_ocr_output');
  } catch {}
};

interface RegisterMedicineIntroScreenProps {
  onBackToHome: () => void;
  onGoToDetailRegister?: (
    selectedDrugs: DrugItem[],
    paperPhotoUrl?: string | null,
    pillPhotoUrl?: string | null,
    ocrOutput?: PipelineExecutionOutput | null
  ) => void;
}

/**
 * [개발자 A 전담 영역] 약 등록하기 초입 화면
 * 1. 약 이름 검색 인풋바:
 *    - '타이'만 쳐도 공공데이터포털(식약처_의약품개요정보 e약은요) API 연동으로 실시간 자동완성 및 추천 검색어 목록 나열
 *    - 디바운스(250ms)로 안정적인 API 호출
 *    - 검색어 초기화(X) 버튼 및 로딩 스피너
 * 2. 인풋바 아래 [선택된 약] 영역:
 *    - 선택된 약들은 인풋바 아래에 칩 목록으로 고정 보관되어 사용자가 검색어를 바꾸며 계속 검색/추가 가능
 *    - 각 칩의 'X'를 눌러 개별 선택 해제 가능
 * 3. 검색 결과 목록 및 선택 버튼:
 *    - 검색된 약 카드에 약 이름, 제약사, 효능 요약, 외형 이미지/아이콘 표출
 *    - 약 이름 옆 '선택' 버튼: 미선택 시 '+ 선택', 선택 시 '선택' (강조 표시) 및 재클릭 시 선택 해제 토글
 * 4. 가장 하단:
 *    - [등록하러 가기 (N개)] 버튼 제공 (등록 상세 화면은 다음 단계에서 연결 예정)
 * 5. 검색창 초기 상태:
 *    - 자주 찾는 추천 검색어 칩 (#타이레놀, #게보린 등)
 *    - [촬영하기], [사진 가져오기] 액션 카드 배치
 */
export const RegisterMedicineIntroScreen: React.FC<RegisterMedicineIntroScreenProps> = ({
  onBackToHome,
  onGoToDetailRegister,
}) => {
  // 검색어 입력 상태
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  // 검색 결과 및 로딩 상태
  const [searchResults, setSearchResults] = useState<DrugItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // 선택된 약 목록 (itemSeq 기준 중복 방지)
  const [selectedDrugs, setSelectedDrugs] = useState<DrugItem[]>([]);

  // 안내 알림 토스트 메시지
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 30분 세션 유효 시간 (ms)
  const SESSION_TTL_MS = 30 * 60 * 1000;

  // [촬영하기] 클릭 시 사진 등록 가이드 화면 오픈 여부
  // 'camera' 모드일 때는 촬영 플로우 화면 유지 (카메라 촬영 후 브라우저 새로고침 포함)
  // 'intro' 모드(기본값)일 때는 홈이나 다른 탭에서 재진입 시 항상 초입 화면(검색창 + 카드) 표시
  const [showCameraGuide, setShowCameraGuide] = useState<boolean>(() => {
    try {
      const mode = sessionStorage.getItem('reg_entry_mode');
      if (mode === 'camera') {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  });

  // 사진 촬영 단계 ('guide': 안내 화면, 'step1_preview': 1차 사진 확인 및 2차 유도, 'complete': 2장 모두 완료)
  const [captureStep, setCaptureStep] = useState<'guide' | 'step1_preview' | 'complete'>(() => {
    try {
      const saved = sessionStorage.getItem('reg_capture_step');
      if (saved === 'guide' || saved === 'step1_preview' || saved === 'complete') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'guide';
  });

  // 현재 카메라 촬영 대상 ('paper': 처방전/약봉투, 'pills': 약 실물)
  const [cameraTarget, setCameraTarget] = useState<'paper' | 'pills'>(() => {
    try {
      const saved = sessionStorage.getItem('reg_camera_target');
      if (saved === 'paper' || saved === 'pills') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'paper';
  });

  // 촬영된 사진 데이터 URL (새로고침 시에도 유지되도록 sessionStorage에서 복원)
  const [paperPhotoUrl, setPaperPhotoUrl] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('reg_paper_photo_url');
    } catch {
      return null;
    }
  });

  const [pillPhotoUrl, setPillPhotoUrl] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('reg_pill_photo_url');
    } catch {
      return null;
    }
  });

  // 촬영된 사진의 가로/세로 방향 ('portrait': 세로 9:16, 'landscape': 가로 16:9)
  const [paperPhotoOrientation, setPaperPhotoOrientation] = useState<'portrait' | 'landscape'>(() => {
    try {
      const saved = sessionStorage.getItem('reg_paper_photo_orientation');
      if (saved === 'portrait' || saved === 'landscape') return saved;
    } catch {
      // ignore
    }
    return 'portrait';
  });

  const [pillPhotoOrientation, setPillPhotoOrientation] = useState<'portrait' | 'landscape'>(() => {
    try {
      const saved = sessionStorage.getItem('reg_pill_photo_orientation');
      if (saved === 'portrait' || saved === 'landscape') return saved;
    } catch {
      // ignore
    }
    return 'portrait';
  });

  // 가이드 화면 내 선택된 탭 ('paper': 약봉투, 'pills': 약 실물)
  const [guideTab, setGuideTab] = useState<'paper' | 'pills'>('paper');
  void guideTab;
  void setGuideTab;
  // '처방전/약봉투' 탭 내에서의 슬라이드 인덱스 (0: 처방전, 1: 약봉투)
  const [paperSlideIndex, setPaperSlideIndex] = useState<number>(0);
  void paperSlideIndex;
  void setPaperSlideIndex;
  // 스마트폰 기본 카메라 실행을 위한 input ref
  const cameraInputRef = useRef<HTMLInputElement>(null);
  // 슬롯 드롭다운 선택 메뉴 상태 ('paper': 약봉투 드롭다운 열림, 'pills': 약 실물 드롭다운 열림, null: 닫힘)
  const [dropdownTarget, setDropdownTarget] = useState<'paper' | 'pills' | null>(null);
  const [showPhotoGuideModal, setShowPhotoGuideModal] = useState<boolean>(false);
  // 현재 촬영/사진 가져오기 진행 대상 슬롯 ('paper' | 'pills')
  const [activeSlotTarget, setActiveSlotTarget] = useState<'paper' | 'pills'>('paper');
  // 슬롯 전용 카메라 실행 input ref (capture="environment")
  const slotCameraInputRef = useRef<HTMLInputElement>(null);
  // 슬롯 전용 사진첩(갤러리) 실행 input ref (capture 속성 없음)
  const slotGalleryInputRef = useRef<HTMLInputElement>(null);
  // 약봉투 사진 업로드용 input ref (촬영 / 앨범 선택 네이티브 시트)
  const paperInputRef = useRef<HTMLInputElement>(null);
  // 약 실물 사진 업로드용 input ref (촬영 / 앨범 선택 네이티브 시트)
  const pillInputRef = useRef<HTMLInputElement>(null);
  // 스마트폰 기본 사진첩(갤러리/앨범) 실행을 위한 input ref (capture 속성 없음)
  const galleryInputRef = useRef<HTMLInputElement>(null);
  // 갤러리에서 선택된 사진 URL 배열 (1개 이상 다중 선택 지원)
  const [galleryPhotoUrls, setGalleryPhotoUrls] = useState<string[]>([]);
  // 갤러리에서 선택된 각 사진의 가로/세로 방향 매핑 (인덱스별 'portrait': 세로 9:16, 'landscape': 가로 16:9)
  const [galleryPhotoOrientations, setGalleryPhotoOrientations] = useState<Record<number, 'portrait' | 'landscape'>>({});
  // 약 등록 상세 페이지(다음 단계 예정) 진입 상태
  const [showDetailRegister, setShowDetailRegister] = useState<boolean>(false);
  // 분석중 팝업 표시 상태
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);

  // 촬영 세션 데이터 초기화 유틸
  const clearCameraSession = () => {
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
    } catch {
      // ignore
    }
  };

  // 컴포넌트 마운트 시 30분 만료 여부 확인
  useEffect(() => {
    try {
      const lastActive = sessionStorage.getItem('reg_last_active_time');
      if (lastActive) {
        const elapsed = Date.now() - Number(lastActive);
        if (elapsed > SESSION_TTL_MS) {
          clearCameraSession();
          setCaptureStep('guide');
          setPaperPhotoUrl(null);
          setPillPhotoUrl(null);
        }
      }
    } catch {}
  }, []);

  // 상태 변경 시 sessionStorage 실시간 동기화
  useEffect(() => {
    try {
      sessionStorage.setItem('reg_show_camera_guide', String(showCameraGuide));
    } catch {}
  }, [showCameraGuide]);

  useEffect(() => {
    try {
      sessionStorage.setItem('reg_capture_step', captureStep);
    } catch {}
  }, [captureStep]);

  useEffect(() => {
    try {
      sessionStorage.setItem('reg_camera_target', cameraTarget);
    } catch {}
  }, [cameraTarget]);

  useEffect(() => {
    try {
      sessionStorage.setItem('reg_paper_photo_orientation', paperPhotoOrientation);
    } catch {}
  }, [paperPhotoOrientation]);

  useEffect(() => {
    try {
      sessionStorage.setItem('reg_pill_photo_orientation', pillPhotoOrientation);
    } catch {}
  }, [pillPhotoOrientation]);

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

  // 개별 슬롯(약봉투 또는 약 실물) 사진 선택/촬영 완료 핸들러
  const handleSlotPhotoSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'paper' | 'pills'
  ) => {
    const file = e.target.files?.[0];
    try {
      sessionStorage.setItem('reg_entry_mode', 'camera');
      sessionStorage.setItem('reg_last_active_time', String(Date.now()));
    } catch {}
    if (file) {
      const tempUrl = URL.createObjectURL(file);
      if (target === 'paper') {
        setPaperPhotoUrl(tempUrl);
        compressAndSavePhoto(file, 'reg_paper_photo_url', (compressedUrl, orientation) => {
          setPaperPhotoUrl(compressedUrl);
          setPaperPhotoOrientation(orientation);
        });
      } else {
        setPillPhotoUrl(tempUrl);
        compressAndSavePhoto(file, 'reg_pill_photo_url', (compressedUrl, orientation) => {
          setPillPhotoUrl(compressedUrl);
          setPillPhotoOrientation(orientation);
        });
      }
      e.target.value = '';
    }
  };

  // 슬롯 드롭다운에서 '촬영하기' 선택 시
  const handleSelectSlotCamera = (target: 'paper' | 'pills') => {
    setActiveSlotTarget(target);
    setDropdownTarget(null);
    if (slotCameraInputRef.current) {
      slotCameraInputRef.current.value = '';
      slotCameraInputRef.current.click();
    }
  };

  // 슬롯 드롭다운에서 '사진 가져오기' 선택 시
  const handleSelectSlotGallery = (target: 'paper' | 'pills') => {
    setActiveSlotTarget(target);
    setDropdownTarget(null);
    if (slotGalleryInputRef.current) {
      slotGalleryInputRef.current.value = '';
      slotGalleryInputRef.current.click();
    }
  };

  // OCR 파이프라인 호출 및 상세 화면 이동 핸들러 (가짜 타이머 삭제 완료)
  const handleStartOcrAndRegister = async () => {
    if (!paperPhotoUrl && !pillPhotoUrl) {
      if (onGoToDetailRegister) {
        onGoToDetailRegister(selectedDrugs, paperPhotoUrl, pillPhotoUrl, null);
      }
      return;
    }

    setIsAnalyzing(true);
    try {
      const toBlob = async (url: string): Promise<Blob> => {
        const res = await fetch(url);
        return await res.blob();
      };

      const docBlob = paperPhotoUrl
        ? await toBlob(paperPhotoUrl)
        : pillPhotoUrl
        ? await toBlob(pillPhotoUrl)
        : null;
      const physBlob =
        paperPhotoUrl && pillPhotoUrl ? await toBlob(pillPhotoUrl) : null;

      if (!docBlob) {
        setIsAnalyzing(false);
        if (onGoToDetailRegister) {
          onGoToDetailRegister(selectedDrugs, paperPhotoUrl, pillPhotoUrl, null);
        }
        return;
      }

      const output = await runMedicationPipeline(docBlob, physBlob);
      setIsAnalyzing(false);
      if (onGoToDetailRegister) {
        onGoToDetailRegister(selectedDrugs, paperPhotoUrl, pillPhotoUrl, output);
      }
    } catch (err) {
      console.error('OCR 파이프라인 분석 에러:', err);
      setIsAnalyzing(false);
      alert('사진을 분석하는 도중 오류가 발생했습니다. 직접 입력하시거나 다시 촬영해 주세요.');
      if (onGoToDetailRegister) {
        onGoToDetailRegister(selectedDrugs, paperPhotoUrl, pillPhotoUrl, null);
      }
    }
  };

  const handleStartFirstCamera = () => {
    setCameraTarget('paper');
    try {
      sessionStorage.setItem('reg_entry_mode', 'camera');
      sessionStorage.setItem('reg_camera_target', 'paper');
      sessionStorage.setItem('reg_is_taking_photo', 'true');
      sessionStorage.setItem('reg_last_active_time', String(Date.now()));
    } catch {}
    if (cameraInputRef.current) {
      cameraInputRef.current.click();
    }
  };
  void handleStartFirstCamera;

  // 2차 카메라 호출: 약 실물
  const handleStartSecondCamera = () => {
    setCameraTarget('pills');
    try {
      sessionStorage.setItem('reg_entry_mode', 'camera');
      sessionStorage.setItem('reg_camera_target', 'pills');
      sessionStorage.setItem('reg_is_taking_photo', 'true');
      sessionStorage.setItem('reg_last_active_time', String(Date.now()));
    } catch {}
    if (cameraInputRef.current) {
      cameraInputRef.current.click();
    }
  };
  void handleStartSecondCamera;

  // 카메라 촬영 완료 핸들러
  const handleCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    try {
      sessionStorage.setItem('reg_entry_mode', 'camera');
      sessionStorage.removeItem('reg_is_taking_photo');
      sessionStorage.setItem('reg_last_active_time', String(Date.now()));
    } catch {}
    if (file) {
      const currentTarget = cameraTarget;
      // 1. 임시 미리보기 URL로 즉시 화면 전환
      const tempUrl = URL.createObjectURL(file);
      if (currentTarget === 'paper') {
        setPaperPhotoUrl(tempUrl);
        setCaptureStep('step1_preview');
        // 백그라운드에서 가볍게 압축하여 sessionStorage에 영구 보존
        compressAndSavePhoto(file, 'reg_paper_photo_url', (compressedUrl, orientation) => {
          setPaperPhotoUrl(compressedUrl);
          setPaperPhotoOrientation(orientation);
        });
      } else {
        setPillPhotoUrl(tempUrl);
        setCaptureStep('complete');
        // 백그라운드에서 가볍게 압축하여 sessionStorage에 영구 보존
        compressAndSavePhoto(file, 'reg_pill_photo_url', (compressedUrl, orientation) => {
          setPillPhotoUrl(compressedUrl);
          setPillPhotoOrientation(orientation);
        });
      }
      e.target.value = '';
    }
  };
  void handleCameraCapture;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  // 검색창 입력 디바운스 (250ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // 디바운스된 검색어로 공공데이터포털 API 호출
  useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults([]);
      setTotalCount(0);
      setIsLoading(false);
      setHasSearched(false);
      return;
    }

    let isCancelled = false;
    setIsLoading(true);
    setHasSearched(true);

    searchDrugsFromApi(debouncedQuery, 20)
      .then((res) => {
        if (!isCancelled) {
          setSearchResults(res.items);
          setTotalCount(res.totalCount);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.error('API Error:', err);
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [debouncedQuery]);

  // 약 선택 / 선택 해제 토글 핸들러
  const handleToggleSelectDrug = (drug: DrugItem) => {
    setSelectedDrugs((prev) => {
      const exists = prev.some((item) => item.itemSeq === drug.itemSeq);
      if (exists) {
        // 이미 선택되어 있으면 해제
        return prev.filter((item) => item.itemSeq !== drug.itemSeq);
      } else {
        // 새로 추가
        return [...prev, drug];
      }
    });
  };

  // 선택된 약 개별 삭제
  const handleRemoveSelectedDrug = (itemSeq: string) => {
    setSelectedDrugs((prev) => prev.filter((item) => item.itemSeq !== itemSeq));
  };

  // 가장 하단 [등록하러 가기] 버튼 클릭
  const handleGoToRegister = () => {
    if (selectedDrugs.length === 0) {
      showToast('먼저 등록할 약을 1개 이상 검색하여 선택해주세요.');
      return;
    }

    if (onGoToDetailRegister) {
      onGoToDetailRegister(selectedDrugs);
    } else {
      showToast(
        `'${selectedDrugs.map((d) => d.itemName.split('(')[0]).join(', ')}' 등 ${selectedDrugs.length}개의 약 등록 상세 화면은 다음 단계에서 연결됩니다.`
      );
    }
  };

  // 사진첩(갤러리)에서 사진 선택 완료 핸들러 (1개 이상 다중 선택 지원)
  const handleGallerySelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const urls = Array.from(files).map((file) => URL.createObjectURL(file));
      setGalleryPhotoUrls(urls);
      setGalleryPhotoOrientations({});

      // 각 사진의 가로/세로 비율을 사전에 로드하여 orientation 상태 즉시 반영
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

      // 먼저 선택한 사진 확인 화면으로 이동 (분석중 팝업은 [약 등록 진행하기] 클릭 시 띄움)
      setShowDetailRegister(true);
      setIsAnalyzing(false);
      e.target.value = '';
    }
  };

  // [사진 가져오기] 클릭 시 스마트폰 기본 사진첩(갤러리/앨범) 호출 (차후 가이드 화면 내 선택 버튼 등에서 연계 예정)
  const handleOpenGallery = () => {
    if (galleryInputRef.current) {
      galleryInputRef.current.value = '';
      galleryInputRef.current.click();
    }
  };
  void handleOpenGallery;

  // 초입 화면에서 [사진으로 등록하기] 카드 클릭 (30분 이내 작업 중이던 단계가 있으면 그대로 복원)
  const handleOpenPhotoShoot = () => {
    try {
      sessionStorage.setItem('reg_entry_mode', 'camera');
      const lastActive = sessionStorage.getItem('reg_last_active_time');
      if (lastActive) {
        const elapsed = Date.now() - Number(lastActive);
        if (elapsed > SESSION_TTL_MS) {
          clearCameraSession();
          setCaptureStep('guide');
          setPaperPhotoUrl(null);
          setPillPhotoUrl(null);
        }
      }
      sessionStorage.setItem('reg_last_active_time', String(Date.now()));
    } catch {}
    setShowCameraGuide(true);
  };


  // 1. [사진으로 등록하기] 클릭 시 오픈되는 가이드 & 업로드 화면
  if (showCameraGuide) {
    const totalRegisteredCount = (paperPhotoUrl ? 1 : 0) + (pillPhotoUrl ? 1 : 0);

    return (
      <div className="h-full flex flex-col bg-slate-50 overflow-hidden relative">
        {/* 슬롯 전용 카메라 파일 인풋: capture="environment"로 스마트폰 기본 카메라 즉시 실행 */}
        <input
          ref={slotCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleSlotPhotoSelect(e, activeSlotTarget)}
        />
        {/* 슬롯 전용 사진첩 파일 인풋: 스마트폰 기본 앨범/갤러리 즉시 실행 (카메라 '작업 선택' 방지) */}
        <input
          ref={slotGalleryInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic"
          className="hidden"
          onChange={(e) => handleSlotPhotoSelect(e, activeSlotTarget)}
        />

        {/* 약봉투 사진 업로드용 파일 인풋: 스마트폰 기본 앨범 즉시 실행 */}
        <input
          ref={paperInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic"
          className="hidden"
          onChange={(e) => handleSlotPhotoSelect(e, 'paper')}
        />
        {/* 약 실물 사진 업로드용 파일 인풋: 스마트폰 기본 앨범 즉시 실행 */}
        <input
          ref={pillInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic"
          className="hidden"
          onChange={(e) => handleSlotPhotoSelect(e, 'pills')}
        />

        {/* 숨겨진 카메라 파일 인풋 유지 (호환용) */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleCameraCapture}
        />

        {/* 상단 GNB: '← 이전으로' & '사진 등록' [초록색 가이드 툴팁 아이콘 추가] */}
        <header className="flex-shrink-0 z-30 bg-white border-b border-slate-200 px-4 h-[58px] min-h-[58px] max-h-[58px] flex items-center justify-between shadow-2xs relative">
          <button
            type="button"
            onClick={() => {
              if (captureStep === 'complete') {
                setCaptureStep('guide');
              } else {
                clearCameraSession();
                try {
                  sessionStorage.setItem('reg_entry_mode', 'intro');
                } catch {}
                setShowCameraGuide(false);
                setCaptureStep('guide');
              }
            }}
            className="relative z-10 flex items-center gap-1.5 text-slate-800 hover:text-slate-950 font-semibold text-[18px] sm:text-[20px] transition active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-6 h-6 stroke-[2.2]" />
            <span>이전으로</span>
          </button>

          <div className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center z-20 pointer-events-none">
            <div className="relative flex items-center justify-center">
              <h1 className="text-[21px] sm:text-[23px] font-black text-slate-900 tracking-tight text-center">
                {captureStep === 'complete' ? '촬영 완료' : '사진 등록'}
              </h1>
              {captureStep !== 'complete' && (
                <button
                  type="button"
                  onClick={() => setShowPhotoGuideModal(true)}
                  className="absolute left-full ml-1.5 p-1 rounded-full hover:bg-emerald-100/70 active:scale-95 transition cursor-pointer flex items-center justify-center pointer-events-auto"
                  title="사진 등록 가이드 보기"
                  aria-label="사진 등록 가이드 보기"
                >
                  <svg
                    className="w-5 h-5 sm:w-6 sm:h-6 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <circle cx="12" cy="12" r="10" stroke="#10B981" strokeWidth="2.2" fill="#ECFDF5" />
                    <circle cx="12" cy="7.5" r="1.3" fill="#10B981" />
                    <path d="M12 11V16.5" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>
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

        {/* 본문 스크롤 영역: 단계별 전환 */}
        {captureStep === 'guide' && (
          <>
            <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-4 pb-36 sm:pb-40">
              {/* 1. 약봉투 등록 카드 */}
              <section className="bg-white border-2 border-slate-200 rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 font-black text-[15px] flex items-center justify-center">
                    1
                  </span>
                  <h3 className="text-[19px] sm:text-[20px] font-black text-slate-900 tracking-tight">
                    약봉투 사진
                  </h3>
                </div>

                {/* 약봉투 예시 사진 ('예시' 표시) */}
                <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 aspect-[4/3] flex items-center justify-center shadow-inner select-none pointer-events-none">
                  <img
                    src="/images/guide/envelope.jpg"
                    alt="약봉투 예시"
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
                    <span
                      style={{ fontFamily: "'NanumSquare', sans-serif", fontWeight: 800 }}
                      className="text-white font-extrabold text-[63px] sm:text-[78px] tracking-normal drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] whitespace-nowrap"
                    >
                      예 시
                    </span>
                  </div>
                </div>

                {/* 1번 슬롯 (약봉투) */}
                <div className="space-y-2.5 pt-1">
                  {paperPhotoUrl ? (
                    <div className="space-y-2">
                      <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center aspect-[16/9] shadow-inner">
                        <img
                          src={paperPhotoUrl}
                          alt="등록된 약봉투 사진"
                          className="w-full h-full object-contain"
                        />
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPaperPhotoUrl(null);
                              try {
                                sessionStorage.removeItem('reg_paper_photo_url');
                              } catch {}
                            }}
                            className="bg-rose-500/80 hover:bg-rose-600 text-white p-1.5 rounded-xl backdrop-blur-xs transition active:scale-95 cursor-pointer"
                            title="삭제"
                          >
                            <X className="w-4 h-4 stroke-[2.5]" />
                          </button>
                        </div>
                        <div className="absolute bottom-2.5 left-2.5 bg-emerald-500/90 text-white text-[12px] font-bold px-2.5 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1 shadow-sm">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                          <span>등록 완료</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleSelectSlotCamera('paper')}
                          className="py-2.5 px-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl flex items-center justify-center gap-1.5 text-slate-700 font-bold text-sm active:scale-98 transition cursor-pointer"
                        >
                          <Camera className="w-4 h-4 text-slate-600" />
                          <span>다시 촬영</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectSlotGallery('paper')}
                          className="py-2.5 px-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl flex items-center justify-center gap-1.5 text-slate-700 font-bold text-sm active:scale-98 transition cursor-pointer"
                        >
                          <Images className="w-4 h-4 text-slate-600" />
                          <span>사진 변경</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                      <button
                        type="button"
                        onClick={() => handleSelectSlotCamera('paper')}
                        className="py-3.5 sm:py-4 px-2 bg-emerald-50 hover:bg-emerald-100/80 border-2 border-emerald-300 hover:border-emerald-400 rounded-2xl flex items-center justify-center gap-2 text-emerald-900 font-black text-[16px] sm:text-[17px] active:scale-98 transition shadow-2xs cursor-pointer"
                      >
                        <Camera className="w-5 h-5 text-emerald-600 stroke-[2.3]" />
                        <span>촬영하기</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectSlotGallery('paper')}
                        className="py-3.5 sm:py-4 px-2 bg-sky-50 hover:bg-sky-100/80 border-2 border-sky-300 hover:border-sky-400 rounded-2xl flex items-center justify-center gap-2 text-sky-900 font-black text-[16px] sm:text-[17px] active:scale-98 transition shadow-2xs cursor-pointer"
                      >
                        <Images className="w-5 h-5 text-sky-600 stroke-[2.3]" />
                        <span>사진 가져오기</span>
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* 2. 약 실물 전체 등록 카드 */}
              <section className="bg-white border-2 border-slate-200 rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 font-black text-[15px] flex items-center justify-center">
                    2
                  </span>
                  <h3 className="text-[19px] sm:text-[20px] font-black text-slate-900 tracking-tight">
                    약 실물 전체 사진
                  </h3>
                </div>

                {/* 약 실물 예시 사진 ('예시' 표시) */}
                <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 aspect-[4/3] flex items-center justify-center shadow-inner select-none pointer-events-none">
                  <img
                    src="/images/guide/pills.jpg"
                    alt="약 실물 예시"
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
                    <span
                      style={{ fontFamily: "'NanumSquare', sans-serif", fontWeight: 800 }}
                      className="text-white font-extrabold text-[63px] sm:text-[78px] tracking-normal drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)] whitespace-nowrap"
                    >
                      예 시
                    </span>
                  </div>
                </div>

                {/* 2번 슬롯 (약 실물) */}
                <div className="space-y-2.5 pt-1">
                  {pillPhotoUrl ? (
                    <div className="space-y-2">
                      <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center aspect-[16/9] shadow-inner">
                        <img
                          src={pillPhotoUrl}
                          alt="등록된 약 실물 사진"
                          className="w-full h-full object-contain"
                        />
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPillPhotoUrl(null);
                              try {
                                sessionStorage.removeItem('reg_pill_photo_url');
                              } catch {}
                            }}
                            className="bg-rose-500/80 hover:bg-rose-600 text-white p-1.5 rounded-xl backdrop-blur-xs transition active:scale-95 cursor-pointer"
                            title="삭제"
                          >
                            <X className="w-4 h-4 stroke-[2.5]" />
                          </button>
                        </div>
                        <div className="absolute bottom-2.5 left-2.5 bg-emerald-500/90 text-white text-[12px] font-bold px-2.5 py-1 rounded-lg backdrop-blur-xs flex items-center gap-1 shadow-sm">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                          <span>등록 완료</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleSelectSlotCamera('pills')}
                          className="py-2.5 px-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl flex items-center justify-center gap-1.5 text-slate-700 font-bold text-sm active:scale-98 transition cursor-pointer"
                        >
                          <Camera className="w-4 h-4 text-slate-600" />
                          <span>다시 촬영</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectSlotGallery('pills')}
                          className="py-2.5 px-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl flex items-center justify-center gap-1.5 text-slate-700 font-bold text-sm active:scale-98 transition cursor-pointer"
                        >
                          <Images className="w-4 h-4 text-slate-600" />
                          <span>사진 변경</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                      <button
                        type="button"
                        onClick={() => handleSelectSlotCamera('pills')}
                        className="py-3.5 sm:py-4 px-2 bg-emerald-50 hover:bg-emerald-100/80 border-2 border-emerald-300 hover:border-emerald-400 rounded-2xl flex items-center justify-center gap-2 text-emerald-900 font-black text-[16px] sm:text-[17px] active:scale-98 transition shadow-2xs cursor-pointer"
                      >
                        <Camera className="w-5 h-5 text-emerald-600 stroke-[2.3]" />
                        <span>촬영하기</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectSlotGallery('pills')}
                        className="py-3.5 sm:py-4 px-2 bg-sky-50 hover:bg-sky-100/80 border-2 border-sky-300 hover:border-sky-400 rounded-2xl flex items-center justify-center gap-2 text-sky-900 font-black text-[16px] sm:text-[17px] active:scale-98 transition shadow-2xs cursor-pointer"
                      >
                        <Images className="w-5 h-5 text-sky-600 stroke-[2.3]" />
                        <span>사진 가져오기</span>
                      </button>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* 4. 하단 버튼 영역: 배경과 테두리선을 없애고 플로팅하여 뒤의 컨텐츠/글씨가 보이도록 배치 */}
            <div className="absolute bottom-4 left-0 right-0 z-30 px-4 pointer-events-none animate-fade-in">
              {totalRegisteredCount === 2 ? (
                <button
                  type="button"
                  onClick={handleStartOcrAndRegister}
                  className="pointer-events-auto w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[19px] sm:text-[21px] shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300 flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
                >
                  <span>등록하러 가기</span>
                </button>
              ) : totalRegisteredCount === 1 ? (
                <button
                  type="button"
                  disabled
                  className="pointer-events-auto w-full py-4 bg-slate-300 text-slate-500 rounded-2xl font-black text-[18px] sm:text-[19px] flex items-center justify-center gap-2 cursor-not-allowed shadow-md"
                >
                  <span>사진이 1장 등록되었습니다</span>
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
          </>
        )}

        {/* 2. 중간 확인 단계: 1차 촬영(1번 사진) 확인 및 다음 사진 촬영 유도 */}
        {captureStep === 'step1_preview' && (
          <>
            {/* 본문 스크롤 영역: 하단 플로팅 버튼 높이만큼 패딩(pb-36 sm:pb-40) 확보하여 화면 전체를 시원하게 사용 */}
            <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-4 pb-36 sm:pb-40">
              {/* 1번 사진 썸네일 */}
              <section className="space-y-2">
                <div className="flex items-center px-1">
                  <span className="text-[17px] font-bold text-slate-800 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
                    1번 사진
                  </span>
                </div>

                <div
                  className={`relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center shadow-inner mx-auto ${
                    paperPhotoOrientation === 'landscape'
                      ? 'w-full aspect-[16/9]'
                      : 'w-auto max-h-[380px] sm:max-h-[420px] aspect-[9/16]'
                  }`}
                >
                  {paperPhotoUrl && (
                    <img
                      src={paperPhotoUrl}
                      alt="1번 사진"
                      onLoad={(e) => {
                        const { naturalWidth, naturalHeight } = e.currentTarget;
                        setPaperPhotoOrientation(naturalWidth > naturalHeight ? 'landscape' : 'portrait');
                      }}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
              </section>

              {/* 안내 문구 영역 (배경과 테두리 제거) */}
              <section className="space-y-2 text-center py-2">
                <h2 className="text-[22px] font-black text-slate-900 leading-snug tracking-tight">
                  이제 다음 사진을 찍어볼까요?
                </h2>
                <p className="text-[18px] font-semibold text-slate-600 leading-snug">
                  처방전이나 약봉투, 약 실물 중<br />
                  아직 안 찍은 사진을 촬영해주세요 📸
                </p>
              </section>
            </div>

            {/* 2차 사진 촬영 플로팅 버튼: 약 검색 페이지의 [등록하러 가기] 버튼과 완전히 동일한 GNB 간격 및 규격 */}
            <div className="absolute bottom-4 left-0 right-0 z-30 px-4 pointer-events-none animate-fade-in">
              <button
                type="button"
                onClick={handleStartSecondCamera}
                className="pointer-events-auto w-full py-3.5 sm:py-4 rounded-2xl font-black text-[18px] sm:text-[20px] transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer bg-emerald-500 hover:bg-emerald-600 text-white shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300"
              >
                <span>다음 사진 촬영하기</span>
              </button>
            </div>
          </>
        )}

        {/* 3. 2차 촬영 완료 단계: 2장의 사진 최종 확인 */}
        {captureStep === 'complete' && (
          <>
            <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-4 pb-36 sm:pb-40">
              {/* 세로 사진 2장일 경우만 기존 2열 그리드, 가로 사진이 1장이라도 포함된 경우(가로 1장+세로 1장, 가로 2장)는 위아래로 큼직하게 배치 */}
              {paperPhotoOrientation === 'portrait' && pillPhotoOrientation === 'portrait' ? (
                /* 세로 사진 2장일 때: 기존 좌우 2열 그리드 */
                <section className="grid grid-cols-2 gap-3 items-start">
                  <div className="space-y-1.5">
                    <span className="text-[16px] font-bold text-slate-800 block text-center">1번 사진</span>
                    <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center shadow-inner mx-auto w-full aspect-[9/16]">
                      {paperPhotoUrl && (
                        <img
                          src={paperPhotoUrl}
                          alt="1번 사진"
                          onLoad={(e) => {
                            const { naturalWidth, naturalHeight } = e.currentTarget;
                            setPaperPhotoOrientation(naturalWidth > naturalHeight ? 'landscape' : 'portrait');
                          }}
                          className="w-full h-full object-contain"
                        />
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-[16px] font-bold text-slate-800 block text-center">2번 사진</span>
                    <div className="relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center shadow-inner mx-auto w-full aspect-[9/16]">
                      {pillPhotoUrl && (
                        <img
                          src={pillPhotoUrl}
                          alt="2번 사진"
                          onLoad={(e) => {
                            const { naturalWidth, naturalHeight } = e.currentTarget;
                            setPillPhotoOrientation(naturalWidth > naturalHeight ? 'landscape' : 'portrait');
                          }}
                          className="w-full h-full object-contain"
                        />
                      )}
                    </div>
                  </div>
                </section>
              ) : (
                /* 가로 사진이 포함된 경우 (가로 1장 + 세로 1장, 또는 가로 2장): 위아래로 큼직하게 배치 */
                <section className="space-y-4">
                  {/* 1번 사진 */}
                  <div className="space-y-1.5">
                    <span className="text-[16px] font-bold text-slate-800 block px-1">1번 사진</span>
                    <div
                      className={`relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center shadow-inner mx-auto ${
                        paperPhotoOrientation === 'landscape'
                          ? 'w-full aspect-[16/9]'
                          : 'w-auto max-h-[380px] sm:max-h-[420px] aspect-[9/16]'
                      }`}
                    >
                      {paperPhotoUrl && (
                        <img
                          src={paperPhotoUrl}
                          alt="1번 사진"
                          onLoad={(e) => {
                            const { naturalWidth, naturalHeight } = e.currentTarget;
                            setPaperPhotoOrientation(naturalWidth > naturalHeight ? 'landscape' : 'portrait');
                          }}
                          className="w-full h-full object-contain"
                        />
                      )}
                    </div>
                  </div>

                  {/* 2번 사진 */}
                  <div className="space-y-1.5">
                    <span className="text-[16px] font-bold text-slate-800 block px-1">2번 사진</span>
                    <div
                      className={`relative rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 flex items-center justify-center shadow-inner mx-auto ${
                        pillPhotoOrientation === 'landscape'
                          ? 'w-full aspect-[16/9]'
                          : 'w-auto max-h-[380px] sm:max-h-[420px] aspect-[9/16]'
                      }`}
                    >
                      {pillPhotoUrl && (
                        <img
                          src={pillPhotoUrl}
                          alt="2번 사진"
                          onLoad={(e) => {
                            const { naturalWidth, naturalHeight } = e.currentTarget;
                            setPillPhotoOrientation(naturalWidth > naturalHeight ? 'landscape' : 'portrait');
                          }}
                          className="w-full h-full object-contain"
                        />
                      )}
                    </div>
                  </div>
                </section>
              )}

              {/* 완료 안내 문구 (배경 및 테두리 제거, 폭죽 이모지 제거) */}
              <section className="space-y-2 text-center py-4">
                <h2 className="text-[22px] font-black text-slate-900 tracking-tight leading-snug">
                  2장의 사진이 모두 준비되었어요!
                </h2>
                <p className="text-[18px] font-semibold text-slate-600 leading-snug">
                  처방전과 약 실물 정보를 분석하여<br />
                  약 등록을 진행할게요.
                </p>
              </section>
            </div>

            {/* 하단 플로팅 버튼: 약 검색 페이지의 [등록하러 가기] 버튼과 완전히 동일한 위치 및 규격 */}
            <div className="absolute bottom-4 left-0 right-0 z-30 px-4 pointer-events-none animate-fade-in">
              <button
                type="button"
                onClick={handleStartOcrAndRegister}
                className="pointer-events-auto w-full py-3.5 sm:py-4 rounded-2xl font-black text-[18px] sm:text-[20px] transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer bg-emerald-500 hover:bg-emerald-600 text-white shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300"
              >
                <span>약 등록 진행하기</span>
              </button>
            </div>
          </>
        )}

        {/* 분석중 화면: 시안(med_analyzing.html / med_analyzing_preview.gif) 동일 애니메이션 화면 */}
        {isAnalyzing && <MedAnalyzingScreen />}

        {/* 툴팁 아이콘 클릭 시 노출되는 사진 등록 가이드 팝업 */}
        {showPhotoGuideModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
            <div className="w-full max-w-sm bg-white border-2 border-slate-200 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 animate-scale-up">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <svg
                    className="w-5 h-5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <circle cx="12" cy="12" r="10" stroke="#10B981" strokeWidth="2.2" fill="#ECFDF5" />
                    <circle cx="12" cy="7.5" r="1.3" fill="#10B981" />
                    <path d="M12 11V16.5" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                  <h3 className="text-lg font-black text-slate-900">
                    사진 등록 가이드
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPhotoGuideModal(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                  aria-label="닫기"
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>

              <div className="space-y-3.5 pt-1">
                <div>
                  <h4 className="text-[19px] sm:text-[20px] font-black text-slate-900 tracking-tight leading-snug">
                    이렇게 등록해주세요!
                  </h4>
                </div>

                <div className="space-y-3 pt-1">
                  {/* ① 밝은 곳에서 */}
                  <div className="space-y-0.5">
                    <h5 className="text-[17px] sm:text-[18px] font-black text-slate-900 leading-snug">
                      ① 밝은 곳에서
                    </h5>
                    <p className="text-[15px] font-semibold text-slate-600 pl-4 leading-snug">
                      어두우면 글씨가 잘 안보여요
                    </p>
                  </div>

                  {/* ② 전체가 보이도록 */}
                  <div className="space-y-0.5">
                    <h5 className="text-[17px] sm:text-[18px] font-black text-slate-900 leading-snug">
                      ② 전체가 보이도록
                    </h5>
                    <p className="text-[15px] font-semibold text-slate-600 pl-4 leading-snug">
                      잘린 부분 없이 화면에 쏙 담아주세요
                    </p>
                  </div>

                  {/* ③ 바르게 펴놓고 */}
                  <div className="space-y-0.5">
                    <h5 className="text-[17px] sm:text-[18px] font-black text-slate-900 leading-snug">
                      ③ 바르게 펴놓고
                    </h5>
                    <p className="text-[15px] font-semibold text-slate-600 pl-4 leading-snug">
                      접힌 곳 없이 펼쳐서 위에서 찍어주세요
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowPhotoGuideModal(false)}
                  className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[17px] transition active:scale-95 shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  확인했어요
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 시니어 친화적 드롭다운 상자 (단일 전역 모달: 사진 박스 내부에 갇히지 않도록 최상위 fixed로 렌더링) */}
        {dropdownTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-fade-in">
            <div
              className="fixed inset-0"
              onClick={() => setDropdownTarget(null)}
            />
            <div className="relative z-10 w-full max-w-[320px] bg-white text-slate-900 rounded-3xl shadow-2xl border-2 border-slate-200 p-2.5 animate-scale-in">
              <button
                type="button"
                onClick={() => handleSelectSlotCamera(dropdownTarget)}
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
                onClick={() => handleSelectSlotGallery(dropdownTarget)}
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
              사진 속 약 정보를 분석하여<br />
              약 등록을 진행할게요.
            </p>
          </section>
        </div>

        {/* 하단 플로팅 버튼: 촬영하기 완료 화면과 동일한 [약 등록 진행하기] 버튼 */}
        <div className="absolute bottom-4 left-0 right-0 z-30 px-4 pointer-events-none animate-fade-in">
          <button
            type="button"
            onClick={handleStartOcrAndRegister}
            className="pointer-events-auto w-full py-3.5 sm:py-4 rounded-2xl font-black text-[18px] sm:text-[20px] transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer bg-emerald-500 hover:bg-emerald-600 text-white shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300"
          >
            <span>약 등록 진행하기</span>
          </button>
        </div>

        {/* 분석중 화면: 시안(med_analyzing.html / med_analyzing_preview.gif) 동일 애니메이션 화면 */}
        {isAnalyzing && <MedAnalyzingScreen />}

        {/* 툴팁 아이콘 클릭 시 노출되는 사진 등록 가이드 팝업 */}
        {showPhotoGuideModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
            <div className="w-full max-w-sm bg-white border-2 border-slate-200 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 animate-scale-up">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <svg
                    className="w-5 h-5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <circle cx="12" cy="12" r="10" stroke="#10B981" strokeWidth="2.2" fill="#ECFDF5" />
                    <circle cx="12" cy="7.5" r="1.3" fill="#10B981" />
                    <path d="M12 11V16.5" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                  <h3 className="text-lg font-black text-slate-900">
                    사진 등록 가이드
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPhotoGuideModal(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                  aria-label="닫기"
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>

              <div className="space-y-3.5 pt-1">
                <div>
                  <h4 className="text-[19px] sm:text-[20px] font-black text-slate-900 tracking-tight leading-snug">
                    이렇게 등록해주세요!
                  </h4>
                </div>

                <div className="space-y-3 pt-1">
                  {/* ① 밝은 곳에서 */}
                  <div className="space-y-0.5">
                    <h5 className="text-[17px] sm:text-[18px] font-black text-slate-900 leading-snug">
                      ① 밝은 곳에서
                    </h5>
                    <p className="text-[15px] font-semibold text-slate-600 pl-4 leading-snug">
                      어두우면 글씨가 잘 안보여요
                    </p>
                  </div>

                  {/* ② 전체가 보이도록 */}
                  <div className="space-y-0.5">
                    <h5 className="text-[17px] sm:text-[18px] font-black text-slate-900 leading-snug">
                      ② 전체가 보이도록
                    </h5>
                    <p className="text-[15px] font-semibold text-slate-600 pl-4 leading-snug">
                      잘린 부분 없이 화면에 쏙 담아주세요
                    </p>
                  </div>

                  {/* ③ 바르게 펴놓고 */}
                  <div className="space-y-0.5">
                    <h5 className="text-[17px] sm:text-[18px] font-black text-slate-900 leading-snug">
                      ③ 바르게 펴놓고
                    </h5>
                    <p className="text-[15px] font-semibold text-slate-600 pl-4 leading-snug">
                      접힌 곳 없이 펼쳐서 위에서 찍어주세요
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowPhotoGuideModal(false)}
                  className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-[17px] transition active:scale-95 shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  확인했어요
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 시니어 친화적 드롭다운 상자 (단일 전역 모달: 사진 박스 내부에 갇히지 않도록 최상위 fixed로 렌더링) */}
        {dropdownTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-fade-in">
            <div
              className="fixed inset-0"
              onClick={() => setDropdownTarget(null)}
            />
            <div className="relative z-10 w-full max-w-[320px] bg-white text-slate-900 rounded-3xl shadow-2xl border-2 border-slate-200 p-2.5 animate-scale-in">
              <button
                type="button"
                onClick={() => handleSelectSlotCamera(dropdownTarget)}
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
                onClick={() => handleSelectSlotGallery(dropdownTarget)}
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

  return (
    <div className="h-full flex flex-col bg-slate-50 overflow-hidden relative">
      {/* 스마트폰 기본 사진첩(갤러리/앨범) 호출용 input (1개 이상 다중 선택 지원: multiple 속성 추가) */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic"
        multiple
        className="hidden"
        onChange={handleGallerySelect}
      />
      {/* 1. 상단 GNB: '← 홈으로' & '약 등록하기' [표준 규격: h-[58px] min-h-[58px] max-h-[58px] px-4] */}
      <header className="flex-shrink-0 z-30 bg-white border-b border-slate-200 px-4 h-[58px] min-h-[58px] max-h-[58px] flex items-center justify-between shadow-2xs relative">
        <button
          onClick={() => {
            try {
              sessionStorage.setItem('reg_entry_mode', 'intro');
            } catch {}
            onBackToHome();
          }}
          className="relative z-10 flex items-center gap-1.5 text-slate-800 hover:text-slate-950 font-semibold text-[18px] sm:text-[20px] transition active:scale-95"
        >
          <ArrowLeft className="w-6 h-6 stroke-[2.2]" />
          <span>홈으로</span>
        </button>

        <h1 className="absolute left-1/2 -translate-x-1/2 text-[21px] sm:text-[23px] font-black text-slate-900 tracking-tight text-center pointer-events-none">
          약 등록하기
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

      <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-4 pb-40">
        {/* 2. 상단: 약 이름 검색 인풋바 */}
        <section className="space-y-2">
          <div className="relative flex items-center">
            <div className="absolute left-4 pointer-events-none text-slate-400">
              <Search className="w-6 h-6 stroke-[2.4]" />
            </div>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="약 이름 검색하기 (예: 타이레놀)"
              className={`w-full bg-white border-2 ${
                searchQuery.trim() ? 'border-sky-400 ring-2 ring-sky-100' : 'border-slate-300'
              } focus:border-sky-400 rounded-2xl pl-12 pr-12 py-3.5 text-[18px] sm:text-[19px] font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-medium shadow-2xs outline-none transition`}
            />

            {/* 우측 아이콘: 로딩 스피너 또는 입력 내용 지우기(X) 버튼 */}
            <div className="absolute right-3 flex items-center gap-1">
              {isLoading && (
                <Loader2 className="w-5 h-5 text-sky-500 animate-spin mr-1" />
              )}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
                  title="검색어 지우기"
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* 3. 인풋바 바로 아래: [선택된 약] 영역 */}
        {/* "선택된 약은 인풋바 아래에 두고 계속 검색할 수 있도록 해줘" */}
        {selectedDrugs.length > 0 && (
          <section className="bg-sky-50/80 border-2 border-sky-200 rounded-2xl p-3.5 space-y-2.5 transition animate-fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500 inline-block animate-pulse" />
                <h3 className="text-[16px] sm:text-[17px] font-black text-sky-950 tracking-tight">
                  선택한 약 <span className="text-sky-600 font-extrabold">{selectedDrugs.length}개</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDrugs([])}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 underline active:scale-95 transition"
              >
                전체 해제
              </button>
            </div>

            {/* 선택된 약 태그/칩 목록 (계속 검색하면서도 한눈에 확인 가능) */}
            <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto no-scrollbar pr-1">
              {selectedDrugs.map((drug) => (
                <div
                  key={drug.itemSeq}
                  className="inline-flex items-center gap-1.5 bg-white border border-sky-300 text-sky-950 pl-3 pr-2 py-1.5 rounded-xl shadow-2xs"
                >
                  <Pill className="w-4 h-4 text-sky-500 flex-shrink-0" />
                  <span className="text-[14px] sm:text-[15px] font-bold max-w-[190px] sm:max-w-[240px] truncate">
                    {drug.itemName}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSelectedDrug(drug.itemSeq)}
                    className="p-1 hover:bg-slate-100 rounded-full text-slate-400 hover:text-rose-500 transition"
                    title="선택 해제"
                  >
                    <X className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4. 검색 결과 목록 (자동완성 및 추천 검색어 후보 나열) */}
        {searchQuery.trim().length > 0 ? (
          <section className="space-y-3 pt-1">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[18px] sm:text-[20px] font-black text-slate-900 tracking-tight">
                검색 결과{' '}
                <span className="text-sky-600 font-extrabold">
                  {isLoading ? '검색 중...' : `${totalCount}건`}
                </span>
              </h2>
              {hasSearched && !isLoading && (
                <span className="text-xs font-semibold text-slate-500">
                  식약처 의약품 데이터
                </span>
              )}
            </div>

            {/* 결과 리스트 */}
            {isLoading && searchResults.length === 0 ? (
              <div className="bg-white rounded-3xl border-2 border-slate-200 p-8 text-center space-y-3 shadow-xs">
                <Loader2 className="w-8 h-8 text-sky-500 animate-spin mx-auto" />
                <p className="text-[17px] font-bold text-slate-700">
                  식약처 데이터에서 약을 찾는 중입니다...
                </p>
              </div>
            ) : searchResults.length > 0 ? (
              <div className="space-y-2.5">
                {searchResults.map((drug) => {
                  const isSelected = selectedDrugs.some(
                    (item) => item.itemSeq === drug.itemSeq
                  );

                  return (
                    <div
                      key={drug.itemSeq}
                      className={`bg-white rounded-3xl p-4 sm:p-5 border-2 transition shadow-xs flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'border-sky-500 bg-sky-50/40 ring-2 ring-sky-300'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* 좌측: 알약 이미지 또는 그래픽 아이콘 */}
                      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-100 flex items-center justify-center flex-shrink-0 overflow-hidden border border-slate-200">
                        {drug.itemImage ? (
                          <img
                            src={drug.itemImage}
                            alt={drug.itemName}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              // 이미지 로드 실패 시 아이콘 대체
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center font-bold text-xl">
                            💊
                          </div>
                        )}
                      </div>

                      {/* 중앙: 약 이름, 제약사, 효능 요약 */}
                      <div className="flex-1 min-w-0 pr-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {drug.etcOtcName && (
                            <span
                              className={`text-[11px] font-black px-1.5 py-0.5 rounded-md ${
                                drug.etcOtcName.includes('전문')
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}
                            >
                              {drug.etcOtcName}
                            </span>
                          )}
                          <h4 className="text-[17px] sm:text-[18px] font-black text-slate-900 tracking-tight leading-snug break-keep line-clamp-2">
                            {drug.itemName}
                          </h4>
                        </div>

                        {drug.entpName && (
                          <p className="text-[13px] sm:text-[14px] font-bold text-slate-500 mt-0.5">
                            {drug.entpName}
                          </p>
                        )}

                        <p className="text-[14px] sm:text-[15px] font-medium text-slate-600 mt-1 line-clamp-2 leading-tight">
                          {getBriefEffect(drug.efcyQesitm)}
                        </p>
                      </div>

                      {/* 우측: [선택 / 선택 해제] 버튼 */}
                      {/* 지시: "선택되면 선택 이라고 바꿔주고 다시 누르면 선택 해제되게 구현해줘" */}
                      <div className="flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleSelectDrug(drug)}
                          className={`py-2 px-3 sm:px-4 rounded-xl font-black text-[15px] sm:text-[16px] transition active:scale-95 flex items-center gap-1 cursor-pointer select-none shadow-2xs ${
                            isSelected
                              ? 'bg-sky-500 hover:bg-sky-600 text-white border-2 border-sky-600 ring-2 ring-sky-200'
                              : 'bg-white hover:bg-sky-50 text-sky-700 border-2 border-sky-400'
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <Check className="w-4 h-4 stroke-[3]" />
                              <span>선택</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-4 h-4 stroke-[3]" />
                              <span>선택</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : hasSearched && !isLoading ? (
              <div className="bg-white rounded-3xl border-2 border-slate-200 p-8 text-center space-y-2 shadow-xs">
                <p className="text-[17px] font-black text-slate-800">
                  '{debouncedQuery}'에 대한 검색 결과가 없어요.
                </p>
                <p className="text-[14px] text-slate-500">
                  약 이름의 오탈자를 확인하시거나, 제품명의 일부(예: 타이, 게보 등)만 입력해보세요.
                </p>
              </div>
            ) : null}
          </section>
        ) : (
          /* 5. 검색창이 비어있을 때: [사진으로 등록하기] 단일 액션 카드 표출 (가이드 화면 연결) */
          <div className="pt-2">
            <button
              type="button"
              onClick={handleOpenPhotoShoot}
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
        )}
      </div>

      {/* 6. 화면 가장 하단: 약 이름을 검색하고 등록할 약을 선택했을 때에만 하단 GNB 바로 위에 플로팅 고정되는 [등록하러 가기] 버튼 */}
      {selectedDrugs.length > 0 && (
        <div className="absolute bottom-4 left-0 right-0 z-30 px-4 pointer-events-none animate-fade-in">
          <button
            type="button"
            onClick={handleGoToRegister}
            className="pointer-events-auto w-full py-3.5 sm:py-4 rounded-2xl font-black text-[18px] sm:text-[20px] transition active:scale-98 flex items-center justify-center gap-2 cursor-pointer bg-emerald-500 hover:bg-emerald-600 text-white shadow-xl shadow-emerald-600/30 ring-2 ring-emerald-300"
          >
            <span>등록하러 가기 ({selectedDrugs.length}개)</span>
          </button>
        </div>
      )}
    </div>
  );
};

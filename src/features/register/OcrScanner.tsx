import React, { useState } from 'react';
import { Camera, Sparkles, Loader2, RefreshCw } from 'lucide-react';

interface OcrScannerProps {
  type: 'MEDICINE' | 'HOSPITAL';
  onScanComplete: (extractedData: Record<string, string>) => void;
}

export const OcrScanner: React.FC<OcrScannerProps> = ({ type, onScanComplete }) => {
  const [isScanning, setIsScanning] = useState(false);
  const [hasScanned, setHasScanned] = useState(false);

  const handleSimulateScan = () => {
    setIsScanning(true);
    setTimeout(() => {
      setIsScanning(false);
      setHasScanned(true);

      if (type === 'MEDICINE') {
        onScanComplete({
          name: '당뇨 및 혈액순환 개선제',
          hospitalName: '연세다정내과의원',
          timeSlot: 'DINNER',
          scheduledTime: '19:00',
          precautions: '저녁 식사 직후 충분한 물과 함께 복용',
          pills: '분홍색 원형정 1정, 황색 장방형정 1정',
        });
      } else {
        onScanComplete({
          hospitalName: '강남세브란스병원 본관',
          department: '내분비내과 (당뇨 정기 검진)',
          doctorName: '최은영 교수',
          date: '2026-12-20',
          time: '09:30',
          fastingRequired: 'true',
          fastingNote: '★필수★ 당일 공복 혈당 검사로 전날 밤 10시부터 물 포함 절대 금식!',
          memo: '본관 3층 채혈실 먼저 방문 후 진료실 대기',
        });
      }
    }, 2000);
  };

  return (
    <div className="bg-slate-900 rounded-3xl p-5 text-white text-center border-2 border-slate-700 shadow-inner space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>스마트 카메라 OCR 스캔</span>
        <span className="text-orange-400 font-bold">자동 활자 인식</span>
      </div>

      {/* 카메라 뷰파인더 목업 */}
      <div className="relative w-full h-36 bg-slate-800 rounded-2xl border-2 border-dashed border-slate-600 flex flex-col items-center justify-center p-3 overflow-hidden">
        {isScanning ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 text-orange-400 animate-spin" />
            <p className="text-xs text-orange-200 font-bold">
              인쇄된 컴퓨터 글자를 판독하는 중...
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <Camera className="w-8 h-8 text-slate-400" />
            <p className="text-xs text-slate-300 font-medium">
              {type === 'MEDICINE'
                ? '약봉투의 인쇄된 복용법 글자를 네모 안에 맞춰주세요'
                : '진료 예약 안내문의 일시와 금식 지침을 맞춰주세요'}
            </p>
          </div>
        )}

        {/* 뷰파인더 코너 가이드 */}
        <div className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-orange-400" />
        <div className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-orange-400" />
        <div className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-orange-400" />
        <div className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-orange-400" />
      </div>

      <button
        type="button"
        onClick={handleSimulateScan}
        disabled={isScanning}
        className="w-full py-3.5 px-4 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-sm rounded-xl shadow transition active:scale-95 flex items-center justify-center gap-2"
      >
        {hasScanned ? <RefreshCw className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
        <span>{hasScanned ? '다시 사진 촬영하기' : '사진 촬영 및 OCR 글자 읽기'}</span>
      </button>

      {hasScanned && (
        <p className="text-xs text-emerald-400 font-bold flex items-center justify-center gap-1 animate-fade-in">
          <Sparkles className="w-3.5 h-3.5" />
          <span>문서 정보를 성공적으로 추출하여 아래 폼에 입력했습니다!</span>
        </p>
      )}
    </div>
  );
};

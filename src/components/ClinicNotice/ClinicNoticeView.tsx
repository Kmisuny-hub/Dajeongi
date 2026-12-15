import React, { useState } from 'react';
import {
  ClinicAppointment,
  ClinicNoticeExtractData,
  NoticeStep,
} from './types';
import { extractClinicNoticeFromImage } from './ClinicNotice_OCR/services/geminiNoticeService';
import {
  NoticeUploadStep,
  NoticeLoadingStep,
  NoticeRegisterFormStep,
  NoticeCompleteStep,
} from './ClinicNotice_OCR/components';
import { ClinicNoticeSTTView } from './ClinicNotice_STT';

export interface ClinicNoticeViewProps {
  onComplete?: (savedAppointments: ClinicAppointment[]) => void;
  onCancel?: () => void;
}

export type InputMode = 'stt' | 'ocr';

export const ClinicNoticeView: React.FC<ClinicNoticeViewProps> = ({
  onComplete,
  onCancel,
}) => {
  const [inputMode, setInputMode] = useState<InputMode>('stt');

  // OCR 전용 상태 관리
  const [ocrStep, setOcrStep] = useState<NoticeStep>('upload');
  const [extractedData, setExtractedData] = useState<ClinicNoticeExtractData | null>(null);
  const [savedAppointments, setSavedAppointments] = useState<ClinicAppointment[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // OCR 사진 선택 및 AI 추출 실행
  const handleImageSelected = async (file: File) => {
    setErrorMessage(null);
    setOcrStep('loading');

    try {
      const result = await extractClinicNoticeFromImage(file);

      if (result.success && result.data) {
        setExtractedData(result.data);
        setOcrStep('register_form');
      } else {
        setErrorMessage(
          result.errorMessage ||
            '안내문 사진을 읽지 못했어요. 사진이 흔들리지 않게 다시 찍어주시거나 직접 입력해 주세요.'
        );
        setExtractedData({
          hospitalName: '',
          departmentName: '',
          visitDate: new Date().toISOString().slice(0, 10),
          futureSchedules: [],
          departmentNotices: [],
        });
        setOcrStep('upload');
      }
    } catch (err: any) {
      console.error('[ClinicNoticeView] OCR 파이프라인 에러:', err);
      setErrorMessage('안내문 사진을 읽는 중에 문제가 생겼어요. 다시 시도해 주세요.');
      setOcrStep('upload');
    }
  };

  // OCR 등록 완료
  const handleOcrSuccess = (appointments: ClinicAppointment[]) => {
    setSavedAppointments(appointments);
    setOcrStep('complete');
  };

  // OCR 다시 찍기
  const handleOcrRetake = () => {
    setOcrStep('upload');
  };

  // OCR 추가 등록
  const handleOcrRegisterMore = () => {
    setExtractedData(null);
    setSavedAppointments([]);
    setOcrStep('upload');
  };

  return (
    <div className="w-full flex flex-col justify-start items-center min-h-[500px]">
      {/* 음성(STT) vs 사진(OCR) 등록 모드 선택 서브 탭 */}
      <div className="w-full max-w-xl px-4 pt-3 pb-1">
        <div className="bg-gray-100 p-1.5 rounded-2xl flex items-center space-x-1 shadow-inner">
          <button
            type="button"
            onClick={() => {
              setInputMode('stt');
              setOcrStep('upload');
            }}
            className={`flex-1 py-2.5 px-3 rounded-xl font-bold text-base transition-all flex items-center justify-center space-x-1.5 ${
              inputMode === 'stt'
                ? 'bg-white text-orange-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>🎙️</span>
            <span>음성으로 등록 (STT)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setInputMode('ocr');
              setOcrStep('upload');
            }}
            className={`flex-1 py-2.5 px-3 rounded-xl font-bold text-base transition-all flex items-center justify-center space-x-1.5 ${
              inputMode === 'ocr'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>📸</span>
            <span>사진으로 등록 (OCR)</span>
          </button>
        </div>
      </div>

      {/* 1. 음성 STT 모드 */}
      {inputMode === 'stt' && (
        <ClinicNoticeSTTView onComplete={onComplete} onCancel={onCancel} />
      )}

      {/* 2. 사진 OCR 모드 */}
      {inputMode === 'ocr' && (
        <div className="w-full">
          {errorMessage && ocrStep === 'upload' && (
            <div className="w-full max-w-xl mx-auto px-4 pt-2">
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-red-700 text-base font-medium text-center">
                ⚠️ {errorMessage}
              </div>
            </div>
          )}
          {ocrStep === 'upload' && (
            <NoticeUploadStep
              onImageSelected={handleImageSelected}
              onCancel={onCancel}
            />
          )}

          {ocrStep === 'loading' && <NoticeLoadingStep />}

          {ocrStep === 'register_form' && extractedData && (
            <NoticeRegisterFormStep
              initialData={extractedData}
              onSuccess={handleOcrSuccess}
              onRetake={handleOcrRetake}
            />
          )}

          {ocrStep === 'complete' && (
            <NoticeCompleteStep
              appointments={savedAppointments}
              onComplete={(items) => {
                if (onComplete) {
                  onComplete(items);
                } else if (onCancel) {
                  onCancel();
                }
              }}
              onRegisterMore={handleOcrRegisterMore}
            />
          )}
        </div>
      )}
    </div>
  );
};

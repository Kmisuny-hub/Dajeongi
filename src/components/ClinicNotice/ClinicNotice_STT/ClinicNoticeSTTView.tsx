import React, { useState } from 'react';
import {
  ClinicAppointment,
  ClinicNoticeExtractData,
  NoticeStep,
} from './types';
import { extractClinicNoticeFromAudio } from './services/geminiAudioNoticeService';
import {
  STTUploadStep,
  STTLoadingStep,
  STTRegisterFormStep,
  STTCompleteStep,
} from './components';

export interface ClinicNoticeSTTViewProps {
  onComplete?: (savedAppointments: ClinicAppointment[]) => void;
  onCancel?: () => void;
}

export const ClinicNoticeSTTView: React.FC<ClinicNoticeSTTViewProps> = ({
  onComplete,
  onCancel,
}) => {
  const [step, setStep] = useState<NoticeStep>('upload');
  const [extractedData, setExtractedData] = useState<ClinicNoticeExtractData | null>(null);
  const [savedAppointments, setSavedAppointments] = useState<ClinicAppointment[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 1단계: 오디오 녹음/파일 선택 및 Gemini AI 음성 분석 실행
  const handleAudioSelected = async (file: File | Blob) => {
    setErrorMessage(null);
    setStep('loading');

    try {
      const result = await extractClinicNoticeFromAudio(file);

      if (result.success && result.data) {
        setExtractedData(result.data);
        setStep('register_form');
      } else {
        setErrorMessage(
          result.errorMessage ||
            '목소리를 명확하게 듣지 못했어요. 마이크에 조금 더 가까이 대고 다시 말씀해 주세요.'
        );
        setExtractedData({
          hospitalName: '',
          departmentName: '일반진료',
          visitDate: new Date().toISOString().slice(0, 10),
          futureSchedules: [],
          departmentNotices: [],
        });
        setStep('upload');
      }
    } catch (err: any) {
      console.error('[ClinicNoticeSTTView] AI 음성 분석 에러:', err);
      setErrorMessage('음성을 분석하는 중에 문제가 생겼어요. 다시 시도해 주세요.');
      setStep('upload');
    }
  };

  // 직접 입력 모드로 전환
  const handleDirectInput = () => {
    setErrorMessage(null);
    setExtractedData({
      hospitalName: '',
      departmentName: '일반진료',
      visitDate: new Date().toISOString().slice(0, 10),
      futureSchedules: [
        {
          id: `sched_${Date.now()}_0`,
          date: new Date().toISOString().slice(0, 10),
          time: '00:00',
          content: '',
        },
      ],
      departmentNotices: [],
    });
    setStep('register_form');
  };

  // 등록 완료
  const handleSuccess = (appointments: ClinicAppointment[]) => {
    setSavedAppointments(appointments);
    setStep('complete');
  };

  // 다시 녹음/입력
  const handleRetake = () => {
    setStep('upload');
  };

  // 추가 등록
  const handleRegisterMore = () => {
    setExtractedData(null);
    setSavedAppointments([]);
    setStep('upload');
  };

  return (
    <div className="w-full flex flex-col justify-start items-center min-h-[500px]">
      {step === 'upload' && (
        <STTUploadStep
          onAudioSelected={handleAudioSelected}
          onDirectInput={handleDirectInput}
          errorMessage={errorMessage}
        />
      )}

      {step === 'loading' && <STTLoadingStep />}

      {step === 'register_form' && extractedData && (
        <STTRegisterFormStep
          initialData={extractedData}
          onSuccess={handleSuccess}
          onRetake={handleRetake}
        />
      )}

      {step === 'complete' && (
        <STTCompleteStep
          appointments={savedAppointments}
          onComplete={(items) => {
            if (onComplete) {
              onComplete(items);
            } else if (onCancel) {
              onCancel();
            }
          }}
          onRegisterMore={handleRegisterMore}
        />
      )}
    </div>
  );
};

import React, { useRef, useState } from 'react';

interface STTUploadStepProps {
  onAudioSelected: (file: File | Blob) => void;
  onDirectInput: () => void;
  errorMessage?: string | null;
}

export const STTUploadStep: React.FC<STTUploadStepProps> = ({
  onAudioSelected,
  onDirectInput,
  errorMessage,
}) => {
  const nativeMicInputRef = useRef<HTMLInputElement>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);
  const [isRecordingInBrowser, setIsRecordingInBrowser] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  // 1. 스마트폰 네이티브 마이크 실행 (보안 차단 완벽 우회)
  const handleNativeMicClick = () => {
    if (nativeMicInputRef.current) {
      nativeMicInputRef.current.click();
    }
  };

  // 2. 오디오 파일 선택
  const handleAudioFileClick = () => {
    if (audioFileInputRef.current) {
      audioFileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onAudioSelected(file);
    }
    // 동일 파일 재선택 허용
    e.target.value = '';
  };

  // 3. PC 및 HTTPS 환경용 인브라우저 즉시 녹음 토글
  const handleBrowserRecordToggle = async () => {
    if (isRecordingInBrowser) {
      // 녹음 정지
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsRecordingInBrowser(false);
    } else {
      // 녹음 시작
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          // Insecure Context인 경우 네이티브 마이크로 자동 유도
          handleNativeMicClick();
          return;
        }

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        audioChunksRef.current = [];

        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          const audioBlob = new Blob(audioChunksRef.current, {
            type: recorder.mimeType || 'audio/webm',
          });
          if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
          }
          if (audioBlob.size > 0) {
            onAudioSelected(audioBlob);
          }
        };

        recorder.start();
        setIsRecordingInBrowser(true);
      } catch (err) {
        console.warn('[STTUploadStep] 인브라우저 마이크 실행 실패, 네이티브 녹음기로 전환:', err);
        handleNativeMicClick();
      }
    }
  };

  return (
    <div className="flex flex-col w-full max-w-xl mx-auto p-4 space-y-6">
      {/* 숨겨진 네이티브 마이크/파일 인풋 */}
      <input
        ref={nativeMicInputRef}
        type="file"
        accept="audio/*"
        capture={'microphone' as any}
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={audioFileInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* 헤더 안내 영역 */}
      <div className="text-center space-y-2">
        <span className="inline-block bg-orange-100 text-orange-800 text-base font-bold px-3 py-1 rounded-full">
          🎙️ 인공지능 음성 인식
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
          말씀만 하세요,<br />
          병원 일정을 척척 적어드릴게요
        </h1>
        <p className="text-lg text-gray-600">
          마이크 버튼을 누르고 병원 이름과 시간을 편하게 말씀해 주세요.
        </p>
      </div>

      {/* 에러 메시지 배너 */}
      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-red-700 text-base font-medium text-center">
          ⚠️ {errorMessage}
        </div>
      )}

      {/* 핵심 액션: 시니어 맞춤형 대형 마이크 녹음 버튼 */}
      <div className="space-y-4 pt-2">
        <button
          type="button"
          onClick={handleBrowserRecordToggle}
          className={`w-full min-h-[90px] rounded-3xl p-6 flex items-center justify-center space-x-4 shadow-lg transition-all transform active:scale-98 ${
            isRecordingInBrowser
              ? 'bg-red-500 text-white animate-pulse shadow-red-200'
              : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-orange-200'
          }`}
        >
          <span className="text-4xl">{isRecordingInBrowser ? '⏹️' : '🎤'}</span>
          <div className="text-left">
            <div className="text-2xl font-black">
              {isRecordingInBrowser ? '녹음 끝내기 (분석 시작)' : '음성으로 바로 말하기'}
            </div>
            <div className="text-sm text-orange-100 font-medium">
              {isRecordingInBrowser ? '말씀을 다 하셨으면 여기를 눌러주세요' : '누르고 편안하게 말씀해 보세요'}
            </div>
          </div>
        </button>

        {/* 스마트폰 전용 네이티브 녹음기 호출 버튼 */}
        <button
          type="button"
          onClick={handleNativeMicClick}
          className="w-full bg-white border-2 border-orange-200 hover:bg-orange-50 text-orange-800 font-bold text-lg rounded-2xl p-4 flex items-center justify-center space-x-2 shadow-sm transition-all"
        >
          <span>📱</span>
          <span>스마트폰 녹음기로 말씀하기</span>
        </button>

        {/* 오디오 파일 업로드 & 직접 입력 */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleAudioFileClick}
            className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-base rounded-2xl p-3.5 flex items-center justify-center space-x-2 transition-all"
          >
            <span>📁</span>
            <span>녹음 파일 올리기</span>
          </button>
          <button
            type="button"
            onClick={onDirectInput}
            className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-base rounded-2xl p-3.5 flex items-center justify-center space-x-2 transition-all"
          >
            <span>✍️</span>
            <span>직접 글씨 쓰기</span>
          </button>
        </div>
      </div>

      {/* 말씀 가이드 카드 (시니어 친화적 예시) */}
      <div className="bg-amber-50/70 border border-amber-200/80 rounded-3xl p-5 space-y-3">
        <div className="flex items-center space-x-2 text-amber-900 font-bold text-lg">
          <span>💡</span>
          <span>이렇게 말씀하시면 더 정확해요</span>
        </div>
        <div className="space-y-2 text-base text-slate-700">
          <div className="bg-white/90 rounded-xl p-3 border border-amber-100 font-medium">
            💬 "다음 주 목요일 오후 2시에 계명대 동산병원 신장내과 가서 피검사 받아야 돼"
          </div>
          <div className="bg-white/90 rounded-xl p-3 border border-amber-100 font-medium">
            💬 "내일 아침 10시에 김내과 진료 예약 잡았고 전날 밤부터 밥 먹지 말래"
          </div>
        </div>
      </div>
    </div>
  );
};

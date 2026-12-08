import React from 'react';
import { BookOpen, Camera, Mic, Heart } from 'lucide-react';

export const UserGuide: React.FC = () => {
  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <div className="flex items-center gap-2">
        <BookOpen className="w-6 h-6 text-orange-600" />
        <h2 className="text-xl font-black text-slate-800">다정이 이용 가이드</h2>
      </div>

      <div className="space-y-4">
        {/* 가이드 1: 약봉투 사진 잘 찍는 법 */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-sm font-black text-slate-800">
            <div className="p-1.5 bg-orange-100 text-orange-600 rounded-lg">
              <Camera className="w-4 h-4" />
            </div>
            <span>약봉투 사진 잘 찍는 방법</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed font-medium">
            • 약봉투를 밝은 곳에 평평하게 펼쳐 놓으세요.<br />
            • 그림자가 생기지 않도록 스마트폰을 위에서 수직으로 비춰주세요.<br />
            • 의사 선생님 손글씨보다는 <strong>인쇄된 컴퓨터 글자</strong>가 가장 잘 읽힙니다.
          </p>
        </div>

        {/* 가이드 2: 말로 병원 등록하기 */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-sm font-black text-slate-800">
            <div className="p-1.5 bg-blue-100 text-blue-600 rounded-lg">
              <Mic className="w-4 h-4" />
            </div>
            <span>말로 병원 일정 등록하는 방법</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed font-medium">
            • 병원 등록 화면에서 [말로 등록]을 누른 뒤 마이크 버튼을 터치하세요.<br />
            • <em>"다음 주 화요일 오전 10시 서울대병원 안과 예약해줘"</em> 와 같이 또박또박 말씀해 주세요.
          </p>
        </div>

        {/* 가이드 3: 가족 연결하는 법 */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-sm font-black text-slate-800">
            <div className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg">
              <Heart className="w-4 h-4" />
            </div>
            <span>자녀와 기기 연결하는 방법</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed font-medium">
            • 어르신 폰 화면의 <strong>6자리 초대코드</strong>를 확인하세요.<br />
            • 자녀 폰의 다정이 앱에서 그 6자리 숫자를 입력하면 즉시 연결됩니다.<br />
            • 자녀는 여러 명(최대 20명)까지 함께 연결할 수 있습니다.
          </p>
        </div>
      </div>
    </div>
  );
};

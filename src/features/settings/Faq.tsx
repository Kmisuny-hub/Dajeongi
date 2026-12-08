import React, { useState } from 'react';
import { HelpCircle, ChevronDown, ChevronUp } from 'lucide-react';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_LIST: FaqItem[] = [
  {
    question: '초대코드는 어디서 확인하나요?',
    answer: '하단 메뉴의 [가족 연결] 탭을 누르시면 어르신 화면에 주황색 박스로 6자리 번호가 크게 표시됩니다. 자녀 폰에서 이 번호를 입력하시면 바로 연동됩니다.',
  },
  {
    question: '자녀가 여러 명인데 다 같이 연결할 수 있나요?',
    answer: '네, 가능합니다! 시니어 계정 1개당 자녀(보호자)는 최대 20명까지 1:N으로 연결할 수 있어 온 가족이 함께 부모님의 건강을 케어할 수 있습니다.',
  },
  {
    question: '약봉투 사진 글자가 잘 안 읽혀요.',
    answer: '약봉투가 구겨져 있거나 어두운 곳에서는 글자 인식이 어려울 수 있습니다. 평평한 곳에서 플래시나 조명을 켜고 다시 찍어주시거나, [직접 입력] 탭을 눌러 약 이름과 시간을 바로 적어주실 수 있습니다.',
  },
  {
    question: '인터넷(Wi-Fi/데이터)이 꺼져 있어도 사용할 수 있나요?',
    answer: '이미 등록된 약 시간표와 알람은 기기에 저장되어 오프라인에서도 소리가 울립니다. 다만 자녀 기기로의 실시간 복약 상태 전송과 초대코드 연동은 인터넷이 연결되었을 때 동기화됩니다.',
  },
  {
    question: '채혈 검사 금식 알림은 언제 오나요?',
    answer: '병원 일정에 금식 지침이 등록되어 있으면, 진료 전날 저녁과 당일 아침에 큰 글씨와 경고 카드로 물 포함 금식 지침을 다시 한번 리마인드해 드립니다.',
  },
];

export const Faq: React.FC = () => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const toggle = (idx: number) => {
    setOpenIdx(openIdx === idx ? null : idx);
  };

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <div className="flex items-center gap-2">
        <HelpCircle className="w-6 h-6 text-orange-600" />
        <h2 className="text-xl font-black text-slate-800">자주 묻는 질문 (FAQ)</h2>
      </div>

      <div className="space-y-3">
        {FAQ_LIST.map((faq, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden transition"
            >
              <button
                onClick={() => toggle(idx)}
                className="w-full p-4 text-left flex items-center justify-between gap-3"
              >
                <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                  <span className="text-orange-600 font-mono">Q.</span>
                  {faq.question}
                </span>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-1 text-xs text-slate-600 leading-relaxed border-t border-slate-100 bg-slate-50/60 font-medium">
                  {faq.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

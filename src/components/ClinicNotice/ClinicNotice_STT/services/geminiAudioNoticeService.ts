/**
 * =================================================================
 * [ClinicNotice_STT] geminiAudioNoticeService.ts
 * Google Gemini Flash 기반 멀티모달 오디오 음성 병원 일정 추출 서비스
 * =================================================================
 */

import {
  ClinicNoticeExtractData,
  FutureScheduleItem,
  NoticeExtractionResult,
} from '../types';

// C:\env\.env 에 설정된 기본 API Key
const FALLBACK_GEMINI_KEY = '';

/**
 * 활성 모델 후보 목록
 */
const CANDIDATE_CONFIGS = [
  { apiVersion: 'v1beta', model: 'gemini-flash-latest' },
  { apiVersion: 'v1beta', model: 'gemini-2.5-flash' },
  { apiVersion: 'v1beta', model: 'gemini-flash-lite-latest' },
  { apiVersion: 'v1beta', model: 'gemini-3.5-flash' },
  { apiVersion: 'v1beta', model: 'gemini-pro-latest' },
];

/**
 * 환경 변수 또는 C:\env\.env 키로부터 Gemini API Key를 로드합니다.
 */
function getApiKey(): string {
  const envObj = (import.meta as unknown as { env: Record<string, string> }).env || {};
  const apiKey =
    envObj.VITE_GEMINI_API_KEY ||
    envObj.GEMINI_API_KEY ||
    FALLBACK_GEMINI_KEY;

  return apiKey.trim();
}

/**
 * 오디오 File 또는 Blob을 Base64 문자열로 변환합니다.
 */
export async function convertAudioToBase64(file: File | Blob): Promise<{ base64Data: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      if (!result) {
        return reject(new Error('오디오 데이터를 읽을 수 없습니다.'));
      }
      // data:audio/xxx;base64,... 형식 분리
      const match = result.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        let mimeType = match[1];
        // 일부 모바일 브라우저의 확장자 처리 보정
        if (mimeType === 'audio/x-m4a' || mimeType === 'audio/m4a') {
          mimeType = 'audio/mp4';
        }
        resolve({
          mimeType: mimeType || 'audio/mp4',
          base64Data: match[2],
        });
      } else {
        const parts = result.split(',');
        resolve({
          mimeType: file.type || 'audio/mp4',
          base64Data: parts[1] || result,
        });
      }
    };
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}

/**
 * Gemini 응답 텍스트에서 JSON 객체를 안전하게 추출 및 파싱합니다.
 */
function extractJsonFromText(rawText: string): any {
  const trimmed = rawText.trim();

  // 1. ```json ... ``` 코드 블록 추출 시도
  const codeBlockMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  const targetText = codeBlockMatch ? codeBlockMatch[1].trim() : trimmed;

  // 2. 가장 외곽의 { ... } 블록 탐색
  const startIdx = targetText.indexOf('{');
  const endIdx = targetText.lastIndexOf('}');
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const jsonStr = targetText.substring(startIdx, endIdx + 1);
    try {
      return JSON.parse(jsonStr);
    } catch {
      // ignore
    }
  }

  // 3. 백틱 및 공백 제거 후 직접 파싱 시도
  const cleanStr = targetText.replace(/```json|```/g, '').trim();
  return JSON.parse(cleanStr);
}

/**
 * 시니어 음성 인식 및 병원 일정 분석 전용 Gemini 프롬프트
 */
function buildAudioPrompt(currentDate: string): string {
  return `
당신은 시니어(어르신)의 음성을 귀 기울여 듣고, 병원 진료 예약 및 검사 일정을 정확하게 정리해 드리는 전문 AI 비서 '다정이'입니다.

[기준 현재 날짜: ${currentDate}]

어르신이 하신 말씀(녹음 음성)을 주의 깊게 듣고, 아래 항목들을 정확히 파악하여 반드시 지정된 JSON 포맷으로만 응답하세요.

[핵심 분석 및 추출 규칙]
1. hospitalName (병원명):
   - 말씀하신 병원 또는 의원 이름 (예: "계명대학교 동산병원", "서울대병원", "성모병원", "김내과", "동네 안과").
   - 병원명을 특정하지 않고 "병원"이라고만 하셨다면 빈 문자열 ""로 반환.
2. departmentName (진료과):
   - 진료받을 과 명칭 (예: "신장내과", "안과", "정형외과", "이비인후과", "치과", "일반진료").
   - 언급이 없으면 "일반진료" 또는 빈 문자열.
3. visitDate (기준/녹음일자):
   - 오늘 날짜인 "${currentDate}"를 기본값으로 설정.
4. futureSchedules (예약 일정 목록):
   - 어르신이 말씀하신 상대적 날짜("내일", "모레", "다음 주 화요일", "이번 주 금요일", "10월 25일", "오후 2시 반" 등)를 [기준 현재 날짜: ${currentDate}]를 바탕으로 정확한 YYYY-MM-DD 날짜와 HH:MM 시간으로 환산하세요.
   - 시간이 명시되지 않았다면 time은 "00:00"으로 설정.
   - content에는 해당 일정의 세부 내용(예: "신장내과 외래 진료 및 피검사", "백내장 수술 상담")을 기록.
5. departmentNotices (주의사항 및 준비물):
   - 어르신이 챙기셔야 할 금식 여부, 약 복용 주의사항, 준비물 등을 간결하고 따뜻한 문장 리스트로 정리 (예: ["전날 밤 10시부터 금식하기", "혈압약은 아침 일찍 물 조금과 함께 복용", "진료 1시간 전 채혈실 방문"]).

[JSON 출력 형식 - 마크다운 텍스트 없이 오직 JSON만 출력]
{
  "hospitalName": "계명대학교 동산병원",
  "departmentName": "신장내과",
  "visitDate": "${currentDate}",
  "futureSchedules": [
    {
      "date": "2026-12-22",
      "time": "14:30",
      "content": "외래 진료 및 혈액 검사"
    }
  ],
  "departmentNotices": [
    "전날 밤 10시 이후 금식",
    "혈압약은 아침 일찍 복용"
  ]
}
`;
}

/**
 * 오디오 파일/Blob을 Gemini API에 전송하여 병원 일정을 추출합니다.
 */
export async function extractClinicNoticeFromAudio(audioFile: File | Blob): Promise<NoticeExtractionResult> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      success: false,
      data: null,
      errorMessage: 'Gemini API Key가 설정되지 않았습니다.',
    };
  }

  try {
    // 1. 오디오 Base64 인코딩
    const { base64Data, mimeType } = await convertAudioToBase64(audioFile);

    const todayStr = new Date().toISOString().slice(0, 10);
    const prompt = buildAudioPrompt(todayStr);

    let rawResponseText = '';
    let successConfig: { apiVersion: string; model: string } | null = null;
    let lastError: Error | null = null;

    // 2. 모델 후보군 순차 호출
    for (const config of CANDIDATE_CONFIGS) {
      const url = `/gemini-api/${config.apiVersion}/models/${config.model}:generateContent?key=${apiKey}`;

      const requestBody = {
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType: mimeType,
                  data: base64Data,
                },
              },
              {
                text: prompt,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 2048,
        },
      };

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`HTTP ${response.status}: ${errText}`);
        }

        const resData = await response.json();
        const candidateText =
          resData?.candidates?.[0]?.content?.parts?.[0]?.text || '';

        if (candidateText.trim()) {
          rawResponseText = candidateText;
          successConfig = config;
          break;
        }
      } catch (err: any) {
        lastError = err;
        console.warn(`[ClinicNotice_STT] ${config.model} 호출 실패, 다음 모델 시도:`, err.message);
      }
    }

    if (!rawResponseText) {
      throw lastError || new Error('모든 Gemini 모델 후보 호출에 실패했습니다.');
    }

    console.log(`[ClinicNotice_STT] Gemini 분석 성공 (모델: ${successConfig?.model})`);

    // 3. JSON 파싱 및 데이터 정제
    const parsed = extractJsonFromText(rawResponseText);

    const futureSchedules: FutureScheduleItem[] = Array.isArray(parsed.futureSchedules)
      ? parsed.futureSchedules.map((item: any, idx: number) => ({
          id: `future_${Date.now()}_${idx}`,
          date: typeof item.date === 'string' && item.date.trim() ? item.date.trim() : todayStr,
          time: typeof item.time === 'string' && item.time.trim() ? item.time.trim() : '00:00',
          content: typeof item.content === 'string' ? item.content.trim() : '병원 진료',
        }))
      : [];

    const departmentNotices: string[] = Array.isArray(parsed.departmentNotices)
      ? parsed.departmentNotices
          .map((n: any) => (typeof n === 'string' ? n.trim() : ''))
          .filter(Boolean)
      : [];

    const extractedData: ClinicNoticeExtractData = {
      hospitalName: typeof parsed.hospitalName === 'string' ? parsed.hospitalName.trim() : '',
      departmentName: typeof parsed.departmentName === 'string' ? parsed.departmentName.trim() : '일반진료',
      visitDate: typeof parsed.visitDate === 'string' && parsed.visitDate.trim() ? parsed.visitDate.trim() : todayStr,
      futureSchedules,
      departmentNotices,
    };

    return {
      success: true,
      data: extractedData,
    };
  } catch (err: any) {
    console.error('[ClinicNotice_STT] 오디오 분석 오류:', err);
    return {
      success: false,
      data: null,
      errorMessage: err.message || '음성을 분석하는 중에 문제가 발생했습니다.',
    };
  }
}

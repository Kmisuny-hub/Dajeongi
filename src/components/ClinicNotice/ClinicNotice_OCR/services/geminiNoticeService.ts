/**
 * =================================================================
 * [ClinicNotice_OCR] geminiNoticeService.ts
 * Google Gemini Flash 기반 병원 안내문 교차 검증(A/B) OCR 서비스
 * =================================================================
 */

import {
  GeminiResponseA,
  GeminiResponseB,
  NoticeViewData,
} from '../types';
import { processPipeline } from '../validationUtils';
import { normalizeNoticeImage } from './imageProcessor';

/**
 * Gemini 모델 후보 (안정적인 flash 모델 우선)
 */
const MODEL_CANDIDATES = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b',
  'gemini-flash-latest',
  'gemini-pro-latest',
];

/**
 * API Key 조회 (import.meta.env.VITE_GEMINI_API_KEY 우선)
 */
function getApiKey(): string {
  const env = (import.meta as unknown as { env: Record<string, string> }).env || {};
  let key = (env.VITE_GEMINI_API_KEY || env.GEMINI_API_KEY || '').trim();
  // @ts-ignore
  if (!key && typeof __GEMINI_API_KEY__ !== 'undefined' && __GEMINI_API_KEY__) {
    // @ts-ignore
    key = __GEMINI_API_KEY__;
  }
  return key;
}

/**
 * 응답 텍스트에서 안전하게 JSON을 파싱합니다.
 */
function safeParseJson<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const codeBlockMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  const targetText = codeBlockMatch ? codeBlockMatch[1].trim() : trimmed;

  const startIdx = targetText.indexOf('{');
  const endIdx = targetText.lastIndexOf('}');
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const jsonStr = targetText.substring(startIdx, endIdx + 1);
    return JSON.parse(jsonStr) as T;
  }

  const cleanStr = targetText.replace(/```json|```/g, '').trim();
  return JSON.parse(cleanStr) as T;
}

/**
 * 호출 A (전체 읽기) 시스템 프롬프트
 */
const PROMPT_A = `
당신은 시니어 헬스케어 서비스를 위해 '병원 진료 후 안내문' 사진에서 핵심 진료 및 예약 정보를 정확하게 판독하는 전문 AI입니다.

[엄격한 보안 및 개인정보 보호 규칙 - 절대 준수]
- 환자의 성명, 이름, 주민등록번호, 나이, 환자등록번호/병록번호 등 모든 개인정보는 어떤 필드에도 절대 적지 마십시오. 만약 발견되더라도 완전히 무시하고 누락해야 합니다.

[추출 규칙]
1. 사진에 보이지 않는 값은 null로 둡니다. 추측하거나 지어내지 마십시오.
2. 날짜와 시각은 종이에 적힌 글자 그대로 적습니다. 연도를 임의로 붙이거나 24시간제로 바꾸지 마십시오.
3. 시각마다 meridiem_on_paper 필드를 따로 둡니다. 종이에서 그 시각 바로 앞뒤에 적힌 표시를 그대로 적습니다: "오전" | "오후" | "AM" | "PM" | null. 표시가 없으면 null로 두고, 추측해서 채우지 마십시오.
4. arrival_time_raw, exam_time_raw에는 종이에 적힌 그대로 옮깁니다. 오전/오후가 함께 적혀 있으면 같이 옮기고, 없으면 붙이지 마십시오.
5. source_text도 종이에 적힌 그 줄을 오전/오후까지 한 글자도 빼지 않고 그대로 옮기십시오.
6. "3-4시", "5~6시", "15:00~16:00"처럼 시간 범위가 적힌 경우, 반드시 가장 이른 시작 시각(예: "3시", "5시", "15:00")을 arrival_time_raw에 적으십시오.
7. "진료 2시간 전", "12시간 금식", "2층", "3호기" 같은 숫자는 시각이 아니므로 시간 칸에 넣지 마십시오.
8. "3개월 후 내원"처럼 날짜 없이 기간만 적힌 일정은 date_raw를 null로 두고, relative_raw에 "3개월 후"를 적습니다.
9. "예약은 문자로 안내"처럼 날짜도 기간도 없는 일정은 appointments에 넣지 마십시오.
10. 안내문 상의 '진료일(visit_date)' 이후의 미래 예약 일정만 appointments에 넣습니다.
11. 검사/진료가 각각 분리되어 있으면(예: "10:30 접수, 10:50 CT") 각각의 arrival_time_raw와 exam_time_raw를 분리하거나 별도 일정으로 기록하십시오.
12. 진료/검사 내용은 title_original에 원문 그대로 적고, 영어 단어가 있다면 각 영어 단어마다 한글 짝을 word_pairs에 [ { "en": "CT", "ko": "CT" }, { "en": "Abdomen", "ko": "복부" } ] 형태로 제공하십시오. 단어를 합치거나 빼지 마십시오.
13. 사진이 너무 흐리거나, 어둡거나, 흔들려 글자를 판독하기 어려우면 "is_blurred": true, "is_hospital_notice": false 로 설정하십시오.
14. 사진이 병원 진료 후 안내문(진료안내문, 검사안내문, 외래예약안내문, 처방전 안내 등)이 아니라고 판단되면 "is_hospital_notice": false 로 설정하십시오.

반드시 오직 아래 JSON 구조로만 응답하십시오:
{
  "is_hospital_notice": true,
  "is_blurred": false,
  "hospital_name": { "value": "계명대학교 동산병원", "source_text": "원문 문장" },
  "department": { "value": "신장내과", "source_text": "원문 문장" },
  "visit_date": { "raw": "2024.11.08", "source_text": "원문 문장" },
  "appointments": [
    {
      "date_raw": "11/9(토)",
      "relative_raw": null,
      "arrival_time_raw": "오후 4:00",
      "exam_time_raw": null,
      "meridiem_on_paper": "오후",
      "title_original": "CT: Abdomen (Contrast)",
      "word_pairs": [
        { "en": "CT", "ko": "CT" },
        { "en": "Abdomen", "ko": "복부" },
        { "en": "Contrast", "ko": "조영제" }
      ],
      "source_text": "11/9(토) 오후 4:00 CT: Abdomen (Contrast)"
    }
  ],
  "cautions": []
}
`;

/**
 * 호출 B (확인용 독립 읽기) 시스템 프롬프트
 */
const PROMPT_B = `
당신은 병원 안내문 사진에서 '예약 일정의 날짜, 시각, 영문 단어 번역'만 독립적으로 교차 검증하는 AI입니다.

[엄격한 개인정보 보호]
- 성명, 주민번호, 나이, 등록번호 등 환자 개인정보는 절대 기록하지 마십시오.

[추출 규칙]
1. 종이에 적힌 예약 일정의 날짜(date_raw), 상대 기간(relative_raw), 도착/접수 시간(arrival_time_raw), 검사/진료 시간(exam_time_raw)만 원문 그대로 적으십시오.
2. 시각마다 meridiem_on_paper 필드를 따로 둡니다. 종이에서 그 시각 바로 앞뒤에 적힌 표시를 그대로 적습니다: "오전" | "오후" | "AM" | "PM" | null. 표시가 없으면 null로 두고, 추측해서 채우지 마십시오.
3. arrival_time_raw, exam_time_raw에는 종이에 적힌 시각을 그대로 옮깁니다. 24시간제로 바꾸지 마십시오. "3-4시", "5~6시"처럼 시간 범위가 적힌 경우 앞쪽의 빠른 시각("3시", "5시")을 적으십시오.
4. "진료 2시간 전", "12시간 금식", "2층" 같은 숫자는 시각이 아니므로 시간 칸에 넣지 마십시오.
5. 각 일정의 진료/검사 명칭에 포함된 영어 단어에 대해 한글 번역 짝(word_pairs)을 제공하십시오.
6. 추측하지 말고 종이에 적힌 그대로만 기재하십시오.

반드시 오직 아래 JSON 구조로만 응답하십시오:
{
  "appointments": [
    {
      "date_raw": "11/9(토)",
      "relative_raw": null,
      "arrival_time_raw": "오후 4:00",
      "exam_time_raw": null,
      "meridiem_on_paper": "오후",
      "word_pairs": [
        { "en": "CT", "ko": "CT" },
        { "en": "Abdomen", "ko": "복부" },
        { "en": "Contrast", "ko": "조영제" }
      ],
      "source_text": "11/9(토) 오후 4:00 외래진료"
    }
  ]
}
`;

/**
 * 단일 Gemini API 요청 수행 (모델 Fallback 지원)
 */
async function callGeminiApi(
  prompt: string,
  base64Image: string,
  mimeType: string,
  apiKey: string
): Promise<string> {
  let lastError: any = null;

  for (const model of MODEL_CANDIDATES) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: base64Image,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`[GeminiNoticeService] ${model} 실패 (${response.status}):`, errorText);
        if (response.status === 429 || errorText.includes('RESOURCE_EXHAUSTED')) {
          lastError = new Error(`RESOURCE_EXHAUSTED (code 429): Resource exhausted.`);
        } else {
          lastError = new Error(`Gemini API Error (${response.status}): ${errorText}`);
        }
        continue; // 다음 모델 시도
      }

      const resData = await response.json();
      const candidate = resData?.candidates?.[0];
      const text = candidate?.content?.parts?.[0]?.text;

      if (text) {
        return text;
      }
    } catch (err) {
      console.warn(`[GeminiNoticeService] ${model} 요청 중 예외:`, err);
      lastError = err;
    }
  }

  throw lastError || new Error('Gemini API 호출에 모두 실패했습니다.');
}

/**
 * 병원 안내문 이미지 2회 교차 호출 및 검증 파이프라인 전체 실행 (20초 타임아웃 & 1회 자동 재시도)
 */
export async function extractNoticePipeline(
  imageFileOrBlob: File | Blob
): Promise<{
  viewData: NoticeViewData;
  rawA: GeminiResponseA;
  rawB?: GeminiResponseB;
  normalizedImage: string;
}> {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('Gemini API Key가 설정되지 않았습니다. .env.local을 확인해 주세요.');
  }

  // 1. Canvas 이미지 전처리 및 리사이징
  const normalized = await normalizeNoticeImage(imageFileOrBlob, 2000, 0.9);

  // 2. 동시 A/B 호출 (실패 시 1회 자동 재시도)
  const executeCall = async () => {
    return await Promise.all([
      callGeminiApi(PROMPT_A, normalized.base64, normalized.mimeType, apiKey),
      callGeminiApi(PROMPT_B, normalized.base64, normalized.mimeType, apiKey).catch((err) => {
        console.warn('[GeminiNoticeService] 호출 B 실패 (호출 A로 계속 진행):', err);
        return null;
      }),
    ]);
  };

  let textA: string;
  let textB: string | null = null;

  try {
    [textA, textB] = await executeCall();
  } catch (firstErr: any) {
    const errMsg = firstErr?.message || '';
    if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
      throw new Error('RESOURCE_EXHAUSTED');
    }
    console.warn('[GeminiNoticeService] 1차 호출 실패, 2차 자동 재시도 진행:', firstErr);
    // 1회 자동 재시도 (사용자에게는 노출되지 않음)
    try {
      [textA, textB] = await executeCall();
    } catch (secondErr: any) {
      const secMsg = secondErr?.message || '';
      if (secMsg.includes('RESOURCE_EXHAUSTED') || secMsg.includes('429')) {
        throw new Error('RESOURCE_EXHAUSTED');
      }
      console.error('[GeminiNoticeService] 2차 재시도 호출 최종 실패:', secondErr);
      throw new Error('NETWORK_TIMEOUT');
    }
  }

  // 3. JSON 파싱
  const parsedA = safeParseJson<GeminiResponseA & { is_blurred?: boolean }>(textA);
  const parsedB = textB ? safeParseJson<GeminiResponseB>(textB) : undefined;

  // 흐린 사진 검사 (규칙 1)
  if (parsedA.is_blurred === true) {
    throw new Error('BLUR_IMAGE');
  }

  // 안내문 여부 검사 (규칙 1: is_hospital_notice === false)
  if (parsedA.is_hospital_notice === false) {
    throw new Error('NOT_HOSPITAL_NOTICE');
  }

  // 텍스트를 거의 전혀 읽지 못한 경우 (완전 백지/흐린 사진 fallback)
  const hasAnyInfo =
    Boolean(parsedA.hospital_name?.value) ||
    Boolean(parsedA.department?.value) ||
    (Array.isArray(parsedA.appointments) && parsedA.appointments.length > 0);

  if (!hasAnyInfo) {
    throw new Error('BLUR_IMAGE');
  }

  // 4. TS 검증 엔진을 통한 가공 및 묶기
  const viewData = processPipeline(parsedA, parsedB);

  return {
    viewData,
    rawA: parsedA,
    rawB: parsedB,
    normalizedImage: normalized.dataUrl,
  };
}

/**
 * 레거시/외부 호출 호환용 어댑터 함수
 */
export async function extractClinicNoticeFromImage(
  imageFileOrBlob: File | Blob
): Promise<{
  success: boolean;
  data: any;
  errorCode?: 'BLUR_IMAGE' | 'NOT_HOSPITAL_NOTICE' | 'NETWORK_TIMEOUT' | 'RESOURCE_EXHAUSTED' | 'UNKNOWN';
  errorMessage?: string;
}> {
  try {
    // 20초 최대 대기 타임아웃 레이스
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('NETWORK_TIMEOUT')), 20000)
    );

    const { viewData } = await Promise.race([
      extractNoticePipeline(imageFileOrBlob),
      timeoutPromise,
    ]);

    // 레거시 ClinicNoticeExtractData 형태로 매핑
    const futureSchedules: any[] = [];
    viewData.days.forEach((d) => {
      d.appointments.forEach((a) => {
        futureSchedules.push({
          id: a.id,
          date: d.date,
          time: a.time || '',
          content: a.title || a.memo || '진료/검사',
        });
      });
    });

    const legacyData = {
      hospitalName: viewData.hospital_name.value,
      departmentName: viewData.department.value,
      visitDate: viewData.visit_date.value,
      futureSchedules,
      departmentNotices: viewData.common_cautions.map((c) => c.text),
      _viewData: viewData,
    };

    return {
      success: true,
      data: legacyData,
    };
  } catch (err: any) {
    const msg = err?.message || '';
    let errorCode: 'BLUR_IMAGE' | 'NOT_HOSPITAL_NOTICE' | 'NETWORK_TIMEOUT' | 'RESOURCE_EXHAUSTED' | 'UNKNOWN' = 'UNKNOWN';
    let errorMessage = '네트워크가 불안정해요. 다시 한 번 사진을 찍어 주세요.';

    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      errorCode = 'RESOURCE_EXHAUSTED';
      errorMessage = 'AI 분석 서버의 일시적 요청 한도(429)가 초과되었어요. "직접 입력하기"를 누르시면 병원 일정을 즉시 등록하실 수 있어요!';
    } else if (msg.includes('BLUR_IMAGE')) {
      errorCode = 'BLUR_IMAGE';
      errorMessage = '사진이 조금 흐려요. 휴대폰을 두 손으로 가만히 들고 다시 한 번 찍어 주세요.';
    } else if (msg.includes('NOT_HOSPITAL_NOTICE')) {
      errorCode = 'NOT_HOSPITAL_NOTICE';
      errorMessage = '진료 후 안내문이 아닌 것 같아요. 다시 찍어 주세요.';
    } else if (msg.includes('NETWORK_TIMEOUT')) {
      errorCode = 'NETWORK_TIMEOUT';
      errorMessage = '네트워크가 불안정해요. 다시 한 번 사진을 찍어 주세요.';
    }

    return {
      success: false,
      data: null,
      errorCode,
      errorMessage,
    };
  }
}

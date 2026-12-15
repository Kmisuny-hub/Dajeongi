/**
 * =================================================================
 * [ClinicNotice] geminiNoticeService.ts
 * Google Gemini Flash 기반 병원 진료 후 안내문 멀티모달 OCR 파이프라인
 * =================================================================
 */

import { ClinicNoticeExtractData, FutureScheduleItem, NoticeExtractionResult } from '../../types';
import { normalizeNoticeImage } from './imageProcessor';

// C:\env\.env 에 설정된 기본 API Key
const FALLBACK_GEMINI_KEY = '';

/**
 * 활성 모델 후보 목록
 * (API 서버에서 지원하는 최신 표준 flash 엔드포인트 우선 순위 적용)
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
 * API Key 마스킹 유틸리티 (디버그 로그용)
 */
function maskApiKey(key: string): string {
  if (!key) return '(비어있음)';
  if (key.length <= 10) return key.slice(0, 3) + '***';
  return `${key.slice(0, 8)}...${key.slice(-4)} (길이: ${key.length}자)`;
}

/**
 * Gemini 응답 텍스트에서 JSON 객체를 안전하게 추출 및 파싱합니다.
 */
function extractJsonFromText(rawText: string): any {
  console.log('=== [3. JSON 파싱 단계 시작] ===');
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
      const parsed = JSON.parse(jsonStr);
      console.log('✅ [JSON 파싱 성공 (중괄호 추출 방식)]:', parsed);
      return parsed;
    } catch (bracketErr) {
      console.warn('⚠️ [중괄호 추출 JSON.parse 실패, 백틱 제거 방식으로 재시도]:', bracketErr);
    }
  }

  // 3. 백틱 및 공백 제거 후 직접 파싱 시도
  try {
    const cleanStr = targetText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleanStr);
    console.log('✅ [JSON 파싱 성공 (직접 파싱 방식)]:', parsed);
    return parsed;
  } catch (directErr: any) {
    console.error('❌ [JSON 파싱 단계 최종 실패 원본 에러]:', directErr);
    console.error('❌ [파싱 시도했던 원본 텍스트 전체]:\n', rawText);
    throw new Error(`JSON 파싱 실패: ${directErr?.message || directErr}`);
  }
}

/**
 * 안내문 분석 전용 Gemini 프롬프트
 * [핵심 규칙]
 * - visitDate: 진료일 (안내문 받은 날짜)
 * - futureSchedules: 진료일(visitDate) '이후'의 모든 날짜의 일정 (예: 진료일이 07.04이면 07.05~이후의 모든 일정)
 * - 동일한 날짜에 여러 시간대 일정이 있으면 각각 독립된 항목으로 배열에 모두 포함
 */
const NOTICE_EXTRACT_SYSTEM_PROMPT = `
당신은 시니어 헬스케어 서비스를 위해 '병원 진료 후 안내문' 사진에서 핵심 진료 및 예약 정보를 정확하게 판독하는 전문 AI입니다.

제공된 병원 진료 후 안내문 사진을 주의 깊게 분석하여 아래의 항목들을 추출하고, 반드시 지정된 JSON 포맷으로만 응답하세요.

[추출 대상 필드 및 엄격한 규칙]
1. hospitalName (진료병원): 안내문 상단이나 직인, 로고 등에 적힌 병원 이름 (예: "계명대학교 동산병원", "서울아산병원"). 못 찾으면 빈 문자열 ""
2. departmentName (진료과): 진료받은 과 명칭 (예: "신장내과", "순환기내과", "정형외과"). 못 찾으면 빈 문자열 ""
3. visitDate (진료일): 본 안내문을 수령하거나 오늘 진료/수납을 받은 날짜 (YYYY-MM-DD 형식). 못 찾으면 빈 문자열 ""
4. futureSchedules (향후일정 - 가장 중요):
   ★ 중요 규칙: 반드시 '진료일(visitDate)' 이후의 모든 미래 일정(다음 진료 예약, 검사 예약, 채혈/소변검사, 초음파, 재진 등)을 빠짐없이 추출하세요.
   - 예시: 안내문을 받은 진료일이 2026-07-04라면, 2026-07-05부터 그 이후에 잡힌 모든 일정을 가져와야 합니다. 진료일 당일에 이미 끝난 진료나 과거 일정은 제외하세요.
   - 동일 날짜 다중 일정 처리: 만약 특정 날짜(예: 07-18)에 시간대가 다른 일정이 2개 이상 있다면 (예: 10:00 소변검사, 11:30 외래진료), 각 시간대별 일정을 각각 별개의 객체로 futureSchedules 배열에 모두 포함하세요.
   - 항목 구조:
     * date: 일정 날짜 (YYYY-MM-DD 형식)
     * time: 예약 시간 (HH:MM 24시간 형식, 예: "10:40", "14:30"). 시간이 없으면 "00:00" 또는 ""
     * content: 예약 또는 검사 내용 (예: "진료 2시간 전 소변 검사", "신장내과 외래 진료", "복부 초음파")
5. departmentNotices (진료과 안내사항): 환자가 지켜야 할 주의사항, 복약 안내, 검사 전 금식 여부, 준비사항 등을 간결하고 명확한 문장 리스트로 추출.

[JSON 출력 규칙]
- 마크다운 설명 없이 오직 유효한 JSON 형식만 반환하세요.
- 날짜는 반드시 YYYY-MM-DD 형식으로 통일하세요.
- 향후 일정이 여러 개이거나 동일 날짜에 다수 일정이 있더라도 futureSchedules 배열에 모두 포함하세요.

[출력 예시]
{
  "hospitalName": "계명대학교 동산병원",
  "departmentName": "신장내과",
  "visitDate": "2026-07-04",
  "futureSchedules": [
    {
      "date": "2026-07-18",
      "time": "10:00",
      "content": "진료 2시간 전 소변 검사 (2층)"
    },
    {
      "date": "2026-07-18",
      "time": "11:30",
      "content": "신장내과 외래 진료"
    },
    {
      "date": "2026-08-05",
      "time": "09:30",
      "content": "혈액 검사"
    }
  ],
  "departmentNotices": [
    "진료 2시간 전 소변 검사를 받아주세요.",
    "검사 당일 아침은 금식하시기 바랍니다."
  ]
}
`;

/**
 * 이미지 파일을 받아 Gemini API로 전송하고 정형화된 안내문 데이터를 반환합니다.
 */
export async function extractClinicNoticeFromImage(
  imageFile: Blob | File
): Promise<NoticeExtractionResult> {
  const startTime = Date.now();
  console.log('🚀 [ClinicNotice] 안내문 이미지 OCR 판독 파이프라인 시작');

  try {
    // 1. Canvas 기반 이미지 리사이징 및 압축
    const normalized = await normalizeNoticeImage(imageFile, 2048, 0.85);
    const approxByteSize = Math.round((normalized.base64.length * 3) / 4);
    const approxKbSize = (approxByteSize / 1024).toFixed(1);

    // 2. API Key 로드
    const apiKey = getApiKey();

    // ==========================================
    // 🔍 [디버그 1] 제미나이 API 호출 직전 로그
    // ==========================================
    console.log('=== [1. Gemini API 호출 직전 디버깅 정보] ===');
    console.log('📷 원본 파일명:', (imageFile as File).name || '(Blob)');
    console.log('📷 원본 파일 크기:', ((imageFile.size || 0) / 1024).toFixed(1), 'KB');
    console.log('🖼️ 정규화 해상도:', `${normalized.width} x ${normalized.height} px`);
    console.log('📦 전송 이미지 데이터 크기 (Base64 추정):', `${approxKbSize} KB (${normalized.base64.length} chars)`);
    console.log('🔑 API Key 로드 여부:', apiKey ? '✅ 성공' : '❌ 실패');
    console.log('🔑 API Key 정보:', maskApiKey(apiKey));
    console.log('=============================================');

    let lastError: Error | null = null;
    let candidateText: string | null = null;

    // 3. 후보 모델 순회 요청 (gemini-flash-latest 우선)
    for (const cfg of CANDIDATE_CONFIGS) {
      const endpoint = `https://generativelanguage.googleapis.com/${cfg.apiVersion}/models/${cfg.model}:generateContent?key=${apiKey}`;
      console.log(`🌐 [API 요청 시도] Model: ${cfg.model} (${cfg.apiVersion})`);

      for (let attempt = 1; attempt <= 2; attempt++) {
        const useJsonMime = attempt === 1;

        const requestBody = {
          contents: [
            {
              parts: [
                { text: NOTICE_EXTRACT_SYSTEM_PROMPT },
                {
                  inline_data: {
                    mime_type: normalized.mimeType,
                    data: normalized.base64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            ...(useJsonMime ? { responseMimeType: 'application/json' } : {}),
          },
        };

        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
          });

          if (!response.ok) {
            let errorText = '';
            try {
              const errJson = await response.json();
              errorText = errJson?.error?.message || JSON.stringify(errJson);
            } catch {
              errorText = await response.text().catch(() => response.statusText);
            }
            console.error(`❌ [${cfg.model} 시도 ${attempt} HTTP 에러 ${response.status}]:`, errorText);
            lastError = new Error(`HTTP ${response.status}: ${errorText}`);
            continue;
          }

          const responseJson = await response.json();
          candidateText = responseJson.candidates?.[0]?.content?.parts?.[0]?.text;

          // ==========================================
          // 🔍 [디버그 2] 제미나이 API 호출 직후 Raw Response Text
          // ==========================================
          console.log('=== [2. Gemini API 호출 직후 Raw Response Text] ===');
          console.log(`⏱️ 응답 소요 시간: ${Date.now() - startTime}ms`);
          console.log(`🤖 성공한 모델: ${cfg.model} (${cfg.apiVersion})`);
          console.log('📄 제미나이 원본 텍스트 전체:');
          console.log(candidateText);
          console.log('==================================================');

          if (candidateText && candidateText.trim().length > 0) {
            break;
          }
        } catch (fetchErr: any) {
          console.error(`❌ [${cfg.model} 시도 ${attempt} 네트워크/Fetch 예외]:`, fetchErr);
          lastError = fetchErr;
        }
      }

      if (candidateText && candidateText.trim().length > 0) {
        break;
      }
    }

    if (!candidateText) {
      throw lastError || new Error('안내문에서 텍스트를 판독하지 못했습니다.');
    }

    // ==========================================
    // 🔍 [디버그 3] JSON 파싱 및 데이터 정규화
    // ==========================================
    const parsedData = extractJsonFromText(candidateText);

    const visitDateStr = typeof parsedData.visitDate === 'string' ? parsedData.visitDate.trim() : '';

    // futureSchedules 보정 및 ID 부여
    const rawSchedules: any[] = Array.isArray(parsedData.futureSchedules) ? parsedData.futureSchedules : [];
    
    // 파싱된 일정 가공
    let futureSchedules: FutureScheduleItem[] = rawSchedules.map((s, idx) => ({
      id: `schedule_${Date.now()}_${idx}`,
      date: typeof s.date === 'string' ? s.date.trim() : '',
      time: typeof s.time === 'string' ? s.time.trim() : '',
      content: typeof s.content === 'string' ? s.content.trim() : (typeof s.description === 'string' ? s.description.trim() : ''),
    })).filter(s => s.date.length > 0 || s.content.length > 0);

    // 진료일(visitDate)이 유효하면, 진료일 '이후'의 일정만 필터링 (과거 진료일 당일 또는 이전 일정 제거)
    if (visitDateStr && /^\d{4}-\d{2}-\d{2}$/.test(visitDateStr)) {
      const filtered = futureSchedules.filter(s => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(s.date)) {
          return s.date > visitDateStr; // 진료일 다음날 이후의 일정
        }
        return true; // 날짜 형식이 아니거나 미정이면 보존
      });
      // 필터링 후 남은 게 있으면 적용
      if (filtered.length > 0) {
        futureSchedules = filtered;
      }
    }

    // 날짜 순, 시간 순 정렬
    futureSchedules.sort((a, b) => {
      if (a.date !== b.date) {
        return a.date.localeCompare(b.date);
      }
      return (a.time || '').localeCompare(b.time || '');
    });

    // departmentNotices 보정
    const rawNotices: any[] = Array.isArray(parsedData.departmentNotices) ? parsedData.departmentNotices : [];
    const departmentNotices: string[] = rawNotices
      .map(n => (typeof n === 'string' ? n.trim() : ''))
      .filter(n => n.length > 0);

    const resultData: ClinicNoticeExtractData = {
      hospitalName: typeof parsedData.hospitalName === 'string' ? parsedData.hospitalName.trim() : '',
      departmentName: typeof parsedData.departmentName === 'string' ? parsedData.departmentName.trim() : '',
      visitDate: visitDateStr,
      futureSchedules,
      departmentNotices,
    };

    console.log('🎉 [최종 가공된 정형 데이터 (진료일 이후 일정 필터링 및 날짜 정렬 완료)]:', resultData);

    return {
      success: true,
      data: resultData,
    };
  } catch (error: any) {
    console.error('💥 [ClinicNotice 파이프라인 전체 에러 발생]:', error);
    return {
      success: false,
      data: null,
      errorMessage: '안내문 사진을 읽는 중에 문제가 생겼어요. 사진이 흔들리지 않게 다시 찍어주세요.',
    };
  }
}

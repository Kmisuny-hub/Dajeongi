/**
 * 식품의약품안전처_의약품개요정보(e약은요) API 연동 서비스
 * - 공공데이터포털 DrbEasyDrugInfoService
 * - END POINT: https://apis.data.go.kr/1471000/DrbEasyDrugInfoService/getDrbEasyDrugList
 * - Vite 개발 서버 프록시: /api/drug/getDrbEasyDrugList
 */

export interface DrugItem {
  itemSeq: string;          // 품목기준코드 (고유 식별자)
  itemName: string;         // 제품명
  entpName: string;         // 업체명 (제약사)
  efcyQesitm?: string | null;      // 효능/효과
  useMethodQesitm?: string | null; // 사용법/복용법
  atpnWarnQesitm?: string | null;  // 복용 전 경고사항
  atpnQesitm?: string | null;      // 주의사항
  intrcQesitm?: string | null;     // 상호작용
  seQesitm?: string | null;        // 부작용
  depositMethodQesitm?: string | null; // 보관법
  itemImage?: string | null;       // 약품 외형 이미지 URL
  openDe?: string | null;
  updateDe?: string | null;
}

// C:\env\.env 또는 로컬 환경변수 키
const FALLBACK_KEY = 'f91ea3a144ff254418bee01b33f1c121d40b93786be7c569108a18e5de9d68f3';

export const getServiceKey = (): string => {
  if (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_DATA_API_KEY) {
    return (import.meta as any).env.VITE_DATA_API_KEY;
  }
  // @ts-ignore
  if (typeof __DATA_API_KEY__ !== 'undefined' && __DATA_API_KEY__) {
    // @ts-ignore
    return __DATA_API_KEY__;
  }
  return FALLBACK_KEY;
};

/**
 * 텍스트에서 불필요한 HTML 태그 및 줄바꿈 정리
 */
export const cleanText = (text?: string | null): string => {
  if (!text) return '';
  return text
    .replace(/<[^>]*>?/gm, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\r/g, '')
    .trim();
};

/**
 * 효능/효과의 첫 1~2 문장 추출 (카드에 읽기 쉽게 표출하기 위함)
 */
export const getBriefEffect = (efcy?: string | null): string => {
  const cleaned = cleanText(efcy);
  if (!cleaned) return '상세 복약 안내를 확인해주세요.';
  const sentences = cleaned.split(/\.\s+/);
  if (sentences.length <= 1) return cleaned;
  return `${sentences[0]}.`;
};

/**
 * 의약품 개요정보 검색 (자동완성 및 추천 검색 목록)
 * @param query 사용자가 입력한 검색어 (예: '타이', '타이레놀')
 * @param numOfRows 가져올 개수 (기본 15개)
 */
export async function searchDrugsFromApi(
  query: string,
  numOfRows = 15
): Promise<{ items: DrugItem[]; totalCount: number }> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { items: [], totalCount: 0 };
  }

  const serviceKey = getServiceKey();
  const encodedQuery = encodeURIComponent(trimmed);

  // 1차 시도: Vite 프록시 (/api/drug/getDrbEasyDrugList)
  const proxyUrl = `/api/drug/getDrbEasyDrugList?serviceKey=${serviceKey}&itemName=${encodedQuery}&type=json&numOfRows=${numOfRows}&pageNo=1`;

  // 2차 시도: 공공데이터포털 직접 URL (fallback)
  const directUrl = `https://apis.data.go.kr/1471000/DrbEasyDrugInfoService/getDrbEasyDrugList?serviceKey=${serviceKey}&itemName=${encodedQuery}&type=json&numOfRows=${numOfRows}&pageNo=1`;

  let responseData: any = null;

  try {
    const res = await fetch(proxyUrl);
    if (res.ok) {
      responseData = await res.json();
    } else {
      console.warn(`[Proxy Failed] status: ${res.status}, trying direct URL`);
      const directRes = await fetch(directUrl);
      if (directRes.ok) {
        responseData = await directRes.json();
      }
    }
  } catch (err) {
    console.warn(`[Drug API Fetch Error] trying fallback direct URL:`, err);
    try {
      const directRes = await fetch(directUrl);
      if (directRes.ok) {
        responseData = await directRes.json();
      }
    } catch (directErr) {
      console.error('[Drug API Direct Fetch Failed]:', directErr);
    }
  }

  if (!responseData || !responseData.body) {
    return { items: [], totalCount: 0 };
  }

  const totalCount = Number(responseData.body.totalCount) || 0;
  const rawItems = responseData.body.items;

  let items: DrugItem[] = [];
  if (Array.isArray(rawItems)) {
    items = rawItems;
  } else if (rawItems && typeof rawItems === 'object') {
    items = [rawItems];
  }

  return { items, totalCount };
}

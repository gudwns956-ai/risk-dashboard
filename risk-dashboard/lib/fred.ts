// FRED API에서 시계열 데이터를 가져오는 유틸
// 서버 사이드(Route Handler)에서만 호출됩니다

const FRED_BASE = "https://api.stlouisfed.org/fred/series/observations";

interface FredObservation {
  date: string;
  value: string;
}

interface FredResponse {
  observations: FredObservation[];
}

/**
 * FRED 시리즈에서 최신 N개 데이터 포인트를 가져옵니다.
 * @param seriesId  FRED 시리즈 ID (예: "VIXCLS")
 * @param limit     가져올 데이터 개수 (최신순)
 */
export async function fetchFredSeries(
  seriesId: string,
  limit = 10
): Promise<{ date: string; value: number }[]> {
  const apiKey = process.env.FRED_API_KEY;
  if (!apiKey) throw new Error("FRED_API_KEY 환경변수가 설정되지 않았습니다.");

  const url = new URL(FRED_BASE);
  url.searchParams.set("series_id", seriesId);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("file_type", "json");
  url.searchParams.set("sort_order", "desc");
  url.searchParams.set("limit", String(limit));

  const res = await fetch(url.toString(), {
    // Next.js 캐시: 1시간마다 재검증
    next: { revalidate: 3600 },
  });

  if (!res.ok) {
    throw new Error(`FRED API 오류: ${seriesId} — HTTP ${res.status}`);
  }

  const data: FredResponse = await res.json();

  // "." 는 FRED에서 데이터 없음을 의미 → 제거
  const cleaned = data.observations
    .filter((o) => o.value !== ".")
    .map((o) => ({ date: o.date, value: parseFloat(o.value) }));

  if (cleaned.length === 0) {
    throw new Error(`FRED API 오류: ${seriesId} — 유효한 데이터가 없습니다.`);
  }

  return cleaned;
}

/**
 * Frankfurter API에서 USD/JPY 환율을 가져옵니다.
 * (CORS 없이 서버에서 직접 호출)
 */
export async function fetchUSDJPY(): Promise<
  { date: string; value: number }[]
> {
  // 최근 3주치 가져오기 (주말/공휴일 포함 시에도 5거래일 비교 확보)
  const endDate = new Date().toISOString().slice(0, 10);
  const startDate = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const url = `https://api.frankfurter.app/${startDate}..${endDate}?from=USD&to=JPY`;

  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`Frankfurter API 오류: HTTP ${res.status}`);

  const data: { rates: Record<string, { JPY: number }> } = await res.json();

  // 날짜 오름차순 정렬 후 최신이 앞에 오도록 뒤집기
  const sorted = Object.entries(data.rates)
    .map(([date, r]) => ({ date, value: r.JPY }))
    .sort((a, b) => b.date.localeCompare(a.date));

  if (sorted.length === 0) {
    throw new Error("Frankfurter API 오류: 유효한 환율 데이터가 없습니다.");
  }

  return sorted;
}

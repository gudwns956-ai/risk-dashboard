// ─────────────────────────────────────────────────────────────
// Route Handler: /api/dashboard
// 브라우저가 이 엔드포인트를 호출 → 서버가 FRED/Frankfurter를 호출
// CORS 문제 없이 서버 측에서 모든 외부 API를 처리합니다
// ─────────────────────────────────────────────────────────────

import { NextResponse } from "next/server";
import { fetchFredSeries, fetchUSDJPY } from "@/lib/fred";
import {
  assessVIX,
  assessTreasury10Y,
  assessHYSpread,
  assessWTI,
  assessUSDJPY,
  assessUnemployment,
  assessJoblessClaims,
  calcOverallRisk,
} from "@/lib/risk";
import { Indicator, DashboardData } from "@/lib/types";

// FRED 시리즈 ID 목록
const SERIES = {
  VIX: "VIXCLS",          // CBOE 변동성 지수
  TREASURY: "DGS10",       // 미국 10년물 국채금리
  HY_SPREAD: "BAMLH0A0HYM2", // ICE BofA 하이일드 스프레드
  WTI: "DCOILWTICO",       // WTI 원유 현물가
  UNEMPLOYMENT: "UNRATE",  // 실업률 (월간)
  JOBLESS: "ICSA",         // 초기 실업수당 청구 (주간)
};


// 날짜 기준으로 n일 이전 데이터 찾기 (주말/공휴일 대응)
function getPrevByDays(data: { date: string; value: number }[] | null, days: number) {
  if (!data || data.length === 0) return null;

  const target = new Date(data[0].date);
  target.setDate(target.getDate() - days);

  const found = data.find((d) => new Date(d.date) <= target);
  return found?.value ?? data[Math.min(days, data.length - 1)]?.value ?? null;
}

export async function GET() {
  // 각 지표를 병렬로 가져옵니다 (속도 최적화)
  const results = await Promise.allSettled([
    fetchFredSeries(SERIES.VIX, 10),
    fetchFredSeries(SERIES.TREASURY, 10),
    fetchFredSeries(SERIES.HY_SPREAD, 10),
    fetchFredSeries(SERIES.WTI, 10),
    fetchFredSeries(SERIES.UNEMPLOYMENT, 5),  // 월간이므로 5개면 충분
    fetchFredSeries(SERIES.JOBLESS, 20),      // 주간, 저점 계산용
    fetchUSDJPY(),
  ]);

  // Promise.allSettled 결과를 안전하게 추출하는 헬퍼
  function getResult<T>(
    r: PromiseSettledResult<T>
  ): T | null {
    if (r.status === "fulfilled") return r.value;
    console.error("API fetch error:", r.reason);
    return null;
  }

  const vixData = getResult(results[0]);
  const treasuryData = getResult(results[1]);
  const hyData = getResult(results[2]);
  const wtiData = getResult(results[3]);
  const unemployData = getResult(results[4]);
  const joblessData = getResult(results[5]);
  const usdjpyData = getResult(results[6]);

  // ── 각 지표 평가 ──────────────────────────────────────────

  // 1. VIX
  const vixCurrent = vixData?.[0]?.value ?? null;
  const vixPrev = vixData?.[1]?.value ?? null;
  const { riskLevel: vixRisk, reason: vixReason } = assessVIX(vixCurrent, vixPrev);
  const vixIndicator: Indicator = {
    id: "vix",
    name: "VIX (공포지수)",
    value: vixCurrent,
    previousValue: vixPrev,
    unit: "pt",
    riskLevel: vixRisk,
    reason: vixReason,
    lastUpdated: vixData?.[0]?.date ?? "N/A",
    source: "FRED / VIXCLS",
  };

  // 2. 미국 10년물 국채금리
  const t10Current = treasuryData?.[0]?.value ?? null;
  const t10Prev5d = getPrevByDays(treasuryData, 7); // 5거래일에 근접한 과거값
  const { riskLevel: t10Risk, reason: t10Reason } = assessTreasury10Y(t10Current, t10Prev5d);
  const treasuryIndicator: Indicator = {
    id: "treasury_10y",
    name: "미국 10년물 국채금리",
    value: t10Current,
    previousValue: treasuryData?.[1]?.value ?? null,
    unit: "%",
    riskLevel: t10Risk,
    reason: t10Reason,
    lastUpdated: treasuryData?.[0]?.date ?? "N/A",
    source: "FRED / DGS10",
  };

  // 3. 하이일드 신용스프레드
  const hyCurrent = hyData?.[0]?.value ?? null;
  const hyPrev = hyData?.[1]?.value ?? null;
  const { riskLevel: hyRisk, reason: hyReason } = assessHYSpread(hyCurrent, hyPrev);
  const hyIndicator: Indicator = {
    id: "hy_spread",
    name: "하이일드 신용스프레드",
    value: hyCurrent,
    previousValue: hyPrev,
    unit: "%p",
    riskLevel: hyRisk,
    reason: hyReason,
    lastUpdated: hyData?.[0]?.date ?? "N/A",
    source: "FRED / BAMLH0A0HYM2",
  };

  // 4. WTI 유가
  const wtiCurrent = wtiData?.[0]?.value ?? null;
  console.log("WTI 데이터:", wtiData?.[0]);
  const wtiPrev5d = getPrevByDays(wtiData, 7);
  const { riskLevel: wtiRisk, reason: wtiReason } = assessWTI(wtiCurrent, wtiPrev5d);
  const wtiIndicator: Indicator = {
    id: "wti",
    name: "WTI 원유",
    value: wtiCurrent,
    previousValue: wtiData?.[1]?.value ?? null,
    unit: "USD",
    riskLevel: wtiRisk,
    reason: wtiReason,
    lastUpdated: wtiData?.[0]?.date ?? "N/A",
    source: "FRED / DCOILWTICO",
  };

  // 5. USD/JPY
  const jpyCurrent = usdjpyData?.[0]?.value ?? null;
  const jpyPrev5d = getPrevByDays(usdjpyData, 7);
  const { riskLevel: jpyRisk, reason: jpyReason } = assessUSDJPY(jpyCurrent, jpyPrev5d);
  const jpyIndicator: Indicator = {
    id: "usdjpy",
    name: "USD/JPY 환율",
    value: jpyCurrent,
    previousValue: usdjpyData?.[1]?.value ?? null,
    unit: "엔",
    riskLevel: jpyRisk,
    reason: jpyReason,
    lastUpdated: usdjpyData?.[0]?.date ?? "N/A",
    source: "Frankfurter API",
  };

  // 6. 실업률 (월간 데이터: 최신 + 1개월 전 + 3개월 전)
  const unempCurrent = unemployData?.[0]?.value ?? null;
  const unempPrev1m = unemployData?.[1]?.value ?? null;
  const unempPrev3m = unemployData?.[3]?.value ?? null;
  const { riskLevel: unempRisk, reason: unempReason } = assessUnemployment(
    unempCurrent, unempPrev1m, unempPrev3m
  );
  const unempIndicator: Indicator = {
    id: "unemployment",
    name: "실업률",
    value: unempCurrent,
    previousValue: unempPrev1m,
    unit: "%",
    riskLevel: unempRisk,
    reason: unempReason,
    lastUpdated: unemployData?.[0]?.date ?? "N/A",
    source: "FRED / UNRATE",
  };

  // 7. 초기 실업수당 청구 (최근 저점 = 최근 20주 중 최솟값)
  const joblessCurrent = joblessData?.[0]?.value ?? null;
  let recentLow = null;
  if (joblessData && joblessData.length >= 5) {
    recentLow = Math.min(...joblessData.slice(0, 20).map((d) => d.value));
  }
  const { riskLevel: joblessRisk, reason: joblessReason } = assessJoblessClaims(
    joblessCurrent, recentLow
  );
  const joblessIndicator: Indicator = {
    id: "jobless_claims",
    name: "신규 실업수당 청구",
    value: joblessCurrent,
    previousValue: joblessData?.[1]?.value ?? null,
    unit: "건",
    riskLevel: joblessRisk,
    reason: joblessReason,
    lastUpdated: joblessData?.[0]?.date ?? "N/A",
    source: "FRED / ICSA",
  };

  // ── 종합 위험도 계산 ─────────────────────────────────────
  const indicators = [
    vixIndicator,
    treasuryIndicator,
    hyIndicator,
    wtiIndicator,
    jpyIndicator,
    unempIndicator,
    joblessIndicator,
  ];

  const { level: overallRisk, reason: overallReason } = calcOverallRisk(indicators);

  const response: DashboardData = {
    overallRisk,
    overallReason,
    indicators,
    fetchedAt: new Date().toISOString(),
  };

  return NextResponse.json(response);
}

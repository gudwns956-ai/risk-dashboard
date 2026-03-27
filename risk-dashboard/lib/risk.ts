import { RiskLevel, Indicator } from "./types";

// ─────────────────────────────────────────────
// 공통 헬퍼
// ─────────────────────────────────────────────

function pct(current: number, prev: number): number {
  if (prev === 0) return 0;
  return ((current - prev) / Math.abs(prev)) * 100;
}

function bpChange(current: number, prev: number): number {
  return (current - prev) * 100; // % → bp
}

// ─────────────────────────────────────────────
// 1. VIX
// ─────────────────────────────────────────────
export function assessVIX(
  value: number | null,
  prev: number | null
): Pick<Indicator, "riskLevel" | "reason"> {
  if (value === null)
    return { riskLevel: "주의", reason: "데이터를 불러오지 못했습니다." };

  let riskLevel: RiskLevel;
  let reason: string;

  if (value > 40) {
    riskLevel = "매우 위험";
    reason = `VIX ${value.toFixed(1)} — 공황 수준의 극단적 공포. 시장 붕괴 위험이 매우 높습니다.`;
  } else if (value > 30) {
    riskLevel = "위험";
    reason = `VIX ${value.toFixed(1)} — 심각한 시장 불안. 투자자들이 급격히 공포에 빠진 상태입니다.`;
  } else if (value >= 20) {
    riskLevel = "주의";
    reason = `VIX ${value.toFixed(1)} — 시장 불확실성 확대. 변동성이 평상시보다 높습니다.`;
  } else {
    riskLevel = "정상";
    reason = `VIX ${value.toFixed(1)} — 시장 변동성이 안정적인 수준입니다.`;
  }

  return { riskLevel, reason };
}

// ─────────────────────────────────────────────
// 2. 미국 10년물 국채금리
// ─────────────────────────────────────────────
export function assessTreasury10Y(
  value: number | null,
  prev5d: number | null
): Pick<Indicator, "riskLevel" | "reason"> {
  if (value === null)
    return { riskLevel: "주의", reason: "데이터를 불러오지 못했습니다." };

  const bp = prev5d !== null ? bpChange(value, prev5d) : null;

  // 절대값 판정
  let absRisk: RiskLevel = "정상";
  if (value > 5.0) absRisk = "위험";
  else if (value >= 4.5) absRisk = "주의";

  // 변화율 판정
  let chgRisk: RiskLevel = "정상";
  if (bp !== null) {
    if (bp >= 25) chgRisk = "위험";
    else if (bp >= 15) chgRisk = "주의";
  }

  // 둘 중 더 높은 것 채택
  const levels: RiskLevel[] = ["정상", "주의", "위험", "매우 위험"];
  const finalIdx = Math.max(levels.indexOf(absRisk), levels.indexOf(chgRisk));
  const riskLevel = levels[finalIdx];

  const bpStr = bp !== null ? ` (5일 변화: ${bp > 0 ? "+" : ""}${bp.toFixed(0)}bp)` : "";
  let reason = `10년물 ${value.toFixed(2)}%${bpStr}`;

  if (riskLevel === "위험")
    reason += " — 금리가 임계치를 넘어 채권·주식 동반 압박 우려.";
  else if (riskLevel === "주의")
    reason += " — 금리 상승 압력이 커지고 있습니다.";
  else reason += " — 금리 수준이 안정적입니다.";

  return { riskLevel, reason };
}

// ─────────────────────────────────────────────
// 3. 하이일드 신용스프레드
// ─────────────────────────────────────────────
export function assessHYSpread(
  value: number | null,
  prev: number | null
): Pick<Indicator, "riskLevel" | "reason"> {
  if (value === null)
    return { riskLevel: "주의", reason: "데이터를 불러오지 못했습니다." };

  let riskLevel: RiskLevel;
  if (value > 6.5) riskLevel = "매우 위험";
  else if (value > 5.5) riskLevel = "위험";
  else if (value >= 4.0) riskLevel = "주의";
  else riskLevel = "정상";

  const chgStr =
    prev !== null
      ? ` (전일 대비 ${value - prev >= 0 ? "+" : ""}${(value - prev).toFixed(2)}%p)`
      : "";

  let reason = `하이일드 스프레드 ${value.toFixed(2)}%p${chgStr}`;
  if (riskLevel === "매우 위험")
    reason += " — 기업 부도 위험이 극도로 상승. 신용 위기 수준입니다.";
  else if (riskLevel === "위험")
    reason += " — 고위험 채권 리스크 프리미엄이 크게 확대되었습니다.";
  else if (riskLevel === "주의")
    reason += " — 신용 리스크가 평상시보다 높아지고 있습니다.";
  else reason += " — 신용 시장이 안정적입니다.";

  return { riskLevel, reason };
}

// ─────────────────────────────────────────────
// 4. WTI 유가
// ─────────────────────────────────────────────
export function assessWTI(
  value: number | null,
  prev5d: number | null
): Pick<Indicator, "riskLevel" | "reason"> {
  if (value === null)
    return { riskLevel: "주의", reason: "데이터를 불러오지 못했습니다." };

  // 절대값
  let absRisk: RiskLevel = "정상";
  if (value > 105) absRisk = "매우 위험";
  else if (value > 95) absRisk = "위험";
  else if (value >= 85) absRisk = "주의";

  // 변화율 (5일)
  let chgRisk: RiskLevel = "정상";
  const chgPct = prev5d !== null ? pct(value, prev5d) : null;
  if (chgPct !== null) {
    if (chgPct >= 10) chgRisk = "위험";
    else if (chgPct >= 5) chgRisk = "주의";
  }

  const levels: RiskLevel[] = ["정상", "주의", "위험", "매우 위험"];
  const finalIdx = Math.max(levels.indexOf(absRisk), levels.indexOf(chgRisk));
  const riskLevel = levels[finalIdx];

  const chgStr =
    chgPct !== null
      ? ` (5일 변화: ${chgPct > 0 ? "+" : ""}${chgPct.toFixed(1)}%)`
      : "";
  let reason = `WTI $${value.toFixed(1)}${chgStr}`;

  if (riskLevel === "매우 위험")
    reason += " — 유가 급등으로 인플레이션 충격 우려.";
  else if (riskLevel === "위험")
    reason += " — 유가가 경제에 부담을 주는 수준에 진입했습니다.";
  else if (riskLevel === "주의")
    reason += " — 유가 상승 압력이 존재합니다.";
  else reason += " — 유가가 안정적입니다.";

  return { riskLevel, reason };
}

// ─────────────────────────────────────────────
// 5. USD/JPY
// ─────────────────────────────────────────────
export function assessUSDJPY(
  value: number | null,
  prev5d: number | null
): Pick<Indicator, "riskLevel" | "reason"> {
  if (value === null)
    return { riskLevel: "주의", reason: "데이터를 불러오지 못했습니다." };

  // 절대값
  let absRisk: RiskLevel = "정상";
  if (value >= 160 || value <= 130) absRisk = "위험";
  else if (value >= 155 || value <= 135) absRisk = "주의";

  // 변화 (5일, 절대값 엔)
  let chgRisk: RiskLevel = "정상";
  const chgAbs = prev5d !== null ? Math.abs(value - prev5d) : null;
  if (chgAbs !== null) {
    if (chgAbs >= 5) chgRisk = "위험";
    else if (chgAbs >= 3) chgRisk = "주의";
  }

  const levels: RiskLevel[] = ["정상", "주의", "위험", "매우 위험"];
  const finalIdx = Math.max(levels.indexOf(absRisk), levels.indexOf(chgRisk));
  const riskLevel = levels[finalIdx];

  const chgStr =
    prev5d !== null
      ? ` (5일 변화: ${value - prev5d >= 0 ? "+" : ""}${(value - prev5d).toFixed(2)}엔)`
      : "";
  let reason = `USD/JPY ${value.toFixed(2)}${chgStr}`;

  if (riskLevel === "위험")
    reason += " — 엔화 급변은 글로벌 캐리트레이드 청산 신호일 수 있습니다.";
  else if (riskLevel === "주의")
    reason += " — 엔화 변동이 확대되고 있습니다. 일본은행 개입 가능성 주시.";
  else reason += " — 엔달러 환율이 안정적입니다.";

  return { riskLevel, reason };
}

// ─────────────────────────────────────────────
// 6. 실업률
// ─────────────────────────────────────────────
export function assessUnemployment(
  value: number | null,
  prev1m: number | null,
  prev3m: number | null
): Pick<Indicator, "riskLevel" | "reason"> {
  if (value === null)
    return { riskLevel: "주의", reason: "데이터를 불러오지 못했습니다." };

  const chg1m = prev1m !== null ? value - prev1m : null;
  const chg3m = prev3m !== null ? value - prev3m : null;

  let riskLevel: RiskLevel = "정상";

  if (chg3m !== null && chg3m >= 0.7) riskLevel = "매우 위험";
  else if (chg1m !== null && chg1m >= 0.5) riskLevel = "위험";
  else if (chg1m !== null && chg1m >= 0.3) riskLevel = "주의";

  const chg1mStr =
    chg1m !== null
      ? ` (전월 대비 ${chg1m >= 0 ? "+" : ""}${chg1m.toFixed(1)}%p)`
      : "";
  const chg3mStr =
    chg3m !== null ? `, 3개월 누적 ${chg3m >= 0 ? "+" : ""}${chg3m.toFixed(1)}%p` : "";

  let reason = `실업률 ${value.toFixed(1)}%${chg1mStr}${chg3mStr}`;

  if (riskLevel === "매우 위험")
    reason += " — 3개월간 실업률이 급등. 경기침체 진입 신호.";
  else if (riskLevel === "위험")
    reason += " — 실업률이 급격히 상승하고 있습니다.";
  else if (riskLevel === "주의")
    reason += " — 고용시장이 악화되기 시작했습니다.";
  else reason += " — 고용시장이 안정적입니다.";

  return { riskLevel, reason };
}

// ─────────────────────────────────────────────
// 7. 초기 실업수당 청구
// ─────────────────────────────────────────────
export function assessJoblessClaims(
  value: number | null,
  recentLow: number | null
): Pick<Indicator, "riskLevel" | "reason"> {
  if (value === null)
    return { riskLevel: "주의", reason: "데이터를 불러오지 못했습니다." };

  const chgPct =
    recentLow !== null && recentLow > 0 ? pct(value, recentLow) : null;

  let riskLevel: RiskLevel = "정상";
  if (chgPct !== null) {
    if (chgPct >= 25) riskLevel = "매우 위험";
    else if (chgPct >= 20) riskLevel = "위험";
    else if (chgPct >= 10) riskLevel = "주의";
  }

  const chgStr =
    chgPct !== null
      ? ` (최근 저점 대비 +${chgPct.toFixed(0)}%)`
      : "";
  let reason = `신규 실업수당 ${(value / 1000).toFixed(0)}천 건${chgStr}`;

  if (riskLevel === "매우 위험")
    reason += " — 고용시장이 급격히 무너지고 있습니다.";
  else if (riskLevel === "위험")
    reason += " — 실업 청구 건수가 크게 늘고 있습니다.";
  else if (riskLevel === "주의")
    reason += " — 청구 건수가 증가 추세입니다.";
  else reason += " — 고용시장이 정상적입니다.";

  return { riskLevel, reason };
}

// ─────────────────────────────────────────────
// 종합 위험도 계산
// ─────────────────────────────────────────────
export function calcOverallRisk(indicators: Indicator[]): {
  level: RiskLevel;
  reason: string;
} {
  const levels: RiskLevel[] = ["정상", "주의", "위험", "매우 위험"];

  // 위험/매우위험 개수 세기
  const redCount = indicators.filter(
    (i) => i.riskLevel === "위험" || i.riskLevel === "매우 위험"
  ).length;

  const getLevel = (id: string) =>
    indicators.find((i) => i.id === id)?.riskLevel ?? "정상";

  const hyRisk = getLevel("hy_spread");
  const vixRisk = getLevel("vix");
  const treasuryRisk = getLevel("treasury_10y");
  const wtiRisk = getLevel("wti");

  const isRed = (l: RiskLevel) => l === "위험" || l === "매우 위험";

  // 특별 조합 규칙
  let specialLevel: RiskLevel = "정상";

  if (isRed(hyRisk) && isRed(vixRisk) && isRed(wtiRisk)) {
    specialLevel = "매우 위험";
  } else if (
    (isRed(hyRisk) && isRed(vixRisk)) ||
    (isRed(hyRisk) && isRed(treasuryRisk))
  ) {
    specialLevel = "위험"; // 최소 경고(위험)
  }

  // 개수 기반 판정
  let countLevel: RiskLevel = "정상";
  if (redCount >= 3) countLevel = "매우 위험";
  else if (redCount === 2) countLevel = "위험";
  else if (redCount === 1) countLevel = "주의";

  const finalIdx = Math.max(
    levels.indexOf(specialLevel),
    levels.indexOf(countLevel)
  );
  const level = levels[finalIdx];

  // 이유 설명
  const redNames = indicators
    .filter((i) => isRed(i.riskLevel))
    .map((i) => i.name);

  let reason = "";
  if (level === "매우 위험") {
    reason = `위험 지표 ${redCount}개 동시 발생${redNames.length ? ": " + redNames.join(", ") : ""}. 즉각적인 시장 점검이 필요합니다.`;
  } else if (level === "위험") {
    reason =
      redNames.length > 0
        ? `위험 지표 ${redCount}개 감지: ${redNames.join(", ")}. 포트폴리오 리스크를 재점검하세요.`
        : "조합 규칙상 경고 수준입니다. 포트폴리오 리스크를 재점검하세요.";
  } else if (level === "주의") {
    reason = `일부 지표에 주의 신호가 감지되었습니다. 시장 동향을 주시하세요.`;
  } else {
    reason = "모든 지표가 정상 범위 내에 있습니다.";
  }

  return { level, reason };
}

// 위험 수준 타입
export type RiskLevel = "정상" | "주의" | "위험" | "매우 위험";

// 각 지표 카드 데이터 구조
export interface Indicator {
  id: string;
  name: string;
  value: number | null;       // 현재 값
  previousValue: number | null; // 비교 기준값 (전일 or 전주)
  unit: string;               // 단위 표시용 (%, pt, etc.)
  riskLevel: RiskLevel;
  reason: string;             // 왜 이런 판정인지 설명
  lastUpdated: string;        // 마지막 데이터 날짜
  source: string;             // 데이터 출처
  error?: string;             // 오류가 있으면 메시지
}

// API 응답 전체 구조
export interface DashboardData {
  overallRisk: RiskLevel;
  overallReason: string;
  indicators: Indicator[];
  fetchedAt: string;          // 조회 시각
}

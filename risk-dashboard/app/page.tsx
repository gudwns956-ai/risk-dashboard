"use client";

// ─────────────────────────────────────────────────────────────
// 메인 대시보드 페이지
// - 페이지 로드 시 자동으로 /api/dashboard 를 호출
// - "실데이터 동기화" 버튼으로 즉시 재조회
// ─────────────────────────────────────────────────────────────

import { useEffect, useState, useCallback } from "react";
import { DashboardData, Indicator, RiskLevel } from "@/lib/types";

// ── 색상/스타일 헬퍼 ───────────────────────────────────────

const RISK_COLOR: Record<RiskLevel, string> = {
  "정상": "#22c55e",
  "주의": "#f59e0b",
  "위험": "#ef4444",
  "매우 위험": "#dc2626",
};

const RISK_BG: Record<RiskLevel, string> = {
  "정상": "rgba(34,197,94,0.08)",
  "주의": "rgba(245,158,11,0.08)",
  "위험": "rgba(239,68,68,0.08)",
  "매우 위험": "rgba(220,38,38,0.13)",
};

const BANNER_BG: Record<RiskLevel, string> = {
  "정상": "linear-gradient(135deg,#052e16,#14532d)",
  "주의": "linear-gradient(135deg,#1c1400,#451a03)",
  "위험": "linear-gradient(135deg,#1a0000,#450a0a)",
  "매우 위험": "linear-gradient(135deg,#1a0000,#7f1d1d)",
};

const RISK_ICON: Record<RiskLevel, string> = {
  "정상": "✅",
  "주의": "⚠️",
  "위험": "🔴",
  "매우 위험": "🚨",
};

// 값 포맷 (단위에 따라)
function formatValue(value: number | null, unit: string, id: string): string {
  if (value === null) return "—";
  if (id === "jobless_claims") return `${(value / 1000).toFixed(0)}천`;
  if (unit === "%") return `${value.toFixed(1)}%`;
  if (unit === "%p") return `${value.toFixed(2)}%p`;
  if (unit === "pt") return value.toFixed(1);
  if (unit === "USD") return `$${value.toFixed(1)}`;
  if (unit === "엔") return `${value.toFixed(2)}`;
  return value.toFixed(2);
}

// 전일 대비 변화 표시
function formatChange(current: number | null, prev: number | null, unit: string, id: string): string | null {
  if (current === null || prev === null) return null;
  const diff = current - prev;
  const sign = diff >= 0 ? "+" : "";

  if (id === "jobless_claims") return `전주 대비 ${sign}${(diff / 1000).toFixed(0)}천`;
  if (unit === "%") return `전월 대비 ${sign}${diff.toFixed(2)}%p`;
  if (unit === "%p") return `전일 대비 ${sign}${diff.toFixed(2)}%p`;
  if (unit === "pt") return `전일 대비 ${sign}${diff.toFixed(2)}`;
  if (unit === "USD") return `전일 대비 ${sign}$${diff.toFixed(2)}`;
  if (unit === "엔") return `전일 대비 ${sign}${diff.toFixed(2)}엔`;
  return `${sign}${diff.toFixed(2)}`;
}

// 날짜 포맷
function formatDate(iso: string): string {
  if (!iso || iso === "N/A") return "N/A";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "short", day: "numeric" });
}

function formatDateTime(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

// ── 카드 컴포넌트 ──────────────────────────────────────────

function IndicatorCard({ ind }: { ind: Indicator }) {
  const color = RISK_COLOR[ind.riskLevel];
  const bg = RISK_BG[ind.riskLevel];
  const change = formatChange(ind.value, ind.previousValue, ind.unit, ind.id);
  const isPositiveChange = ind.previousValue !== null && ind.value !== null && ind.value > ind.previousValue;

  return (
    <div style={{
      border: `1px solid ${color}44`,
      borderLeft: `4px solid ${color}`,
      borderRadius: 12,
      padding: "20px 24px",
      display: "flex",
      flexDirection: "column",
      gap: 10,
      background: bg,
    }}>
      {/* 헤더 */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <span style={{ fontSize: 13, color: "#7a8099", fontWeight: 500 }}>{ind.name}</span>
        <span style={{
          fontSize: 11,
          fontWeight: 700,
          color,
          background: `${color}22`,
          padding: "3px 10px",
          borderRadius: 20,
          letterSpacing: "0.03em",
        }}>
          {RISK_ICON[ind.riskLevel]} {ind.riskLevel}
        </span>
      </div>

      {/* 현재값 */}
      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
        <span style={{ fontSize: 32, fontWeight: 700, color, letterSpacing: "-0.02em" }}>
          {formatValue(ind.value, ind.unit, ind.id)}
        </span>
        {change && (
          <span style={{
            fontSize: 13,
            color: isPositiveChange ? "#ef4444" : "#22c55e",
            fontWeight: 500,
          }}>
            {change}
          </span>
        )}
      </div>

      {/* 판정 이유 */}
      <p style={{ fontSize: 13, color: "#b0b8d0", lineHeight: 1.5 }}>{ind.reason}</p>

      {/* 푸터 */}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
        <span style={{ fontSize: 11, color: "#5a6080" }}>📅 {formatDate(ind.lastUpdated)}</span>
        <span style={{ fontSize: 11, color: "#5a6080" }}>출처: {ind.source}</span>
      </div>
    </div>
  );
}

// ── 스켈레톤 로딩 카드 ────────────────────────────────────

function SkeletonCard() {
  return (
    <div style={{
      background: "#161920",
      border: "1px solid #2a2f45",
      borderRadius: 12,
      padding: "20px 24px",
      display: "flex",
      flexDirection: "column",
      gap: 12,
    }}>
      <div style={{ height: 14, width: "40%", background: "#2a2f45", borderRadius: 6, animation: "pulse 1.5s infinite" }} />
      <div style={{ height: 36, width: "55%", background: "#2a2f45", borderRadius: 6, animation: "pulse 1.5s infinite" }} />
      <div style={{ height: 12, width: "90%", background: "#2a2f45", borderRadius: 6, animation: "pulse 1.5s infinite" }} />
      <div style={{ height: 12, width: "70%", background: "#2a2f45", borderRadius: 6, animation: "pulse 1.5s infinite" }} />
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }`}</style>
    </div>
  );
}

// ── 메인 페이지 ───────────────────────────────────────────

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard");
      if (!res.ok) throw new Error(`서버 오류 (${res.status})`);
      const json: DashboardData = await res.json();
      if (!json || !json.indicators) {
          throw new Error("데이터 구조 오류");
      }
      setData(json);
    } catch (e) {
      setError("데이터를 불러오는 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.");
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  // 페이지 로드 시 자동 조회
  useEffect(() => { fetchData(); }, [fetchData]);

  const overallColor = data ? RISK_COLOR[data.overallRisk] ?? "#7a8099" : "#7a8099";
  const bannerBg = data ? BANNER_BG[data.overallRisk] ?? "linear-gradient(135deg,#0d0f14,#161920)" : "linear-gradient(135deg,#0d0f14,#161920)";

  return (
    <div style={{ minHeight: "100vh", background: "#0d0f14", padding: "0 0 60px" }}>

      {/* 종합 위험도 배너 */}
      <div style={{
        background: bannerBg,
        borderBottom: `1px solid ${overallColor}44`,
        padding: "28px 24px 24px",
        textAlign: "center",
      }}>
        <div style={{ maxWidth: 960, margin: "0 auto" }}>
          <p style={{ fontSize: 12, color: "#7a8099", marginBottom: 8, letterSpacing: "0.1em" }}>
            금융시장 리스크 감시 대시보드
          </p>

          {loading ? (
            <div style={{ fontSize: 28, color: "#7a8099" }}>데이터 불러오는 중…</div>
          ) : error ? (
            <div style={{ fontSize: 22, color: "#ef4444" }}>⚠️ {error}</div>
          ) : data ? (
            <>
              <div style={{ fontSize: 42, fontWeight: 800, color: overallColor, letterSpacing: "-0.02em" }}>
                {RISK_ICON[data.overallRisk]} 종합 위험도: {data.overallRisk}
              </div>
              <p style={{ marginTop: 8, fontSize: 14, color: "#b0b8d0", maxWidth: 640, margin: "10px auto 0" }}>
                {data.overallReason}
              </p>
              <p style={{ marginTop: 10, fontSize: 12, color: "#5a6080" }}>
                마지막 조회: {data?.fetchedAt ? formatDateTime(data.fetchedAt) : "-"}
              </p>
            </>
          ) : null}

          {/* 동기화 버튼 */}
          <button
            onClick={fetchData}
            disabled={loading}
            style={{
              marginTop: 18,
              padding: "10px 28px",
              background: loading ? "#2a2f45" : overallColor,
              color: loading ? "#7a8099" : "#000",
              border: "none",
              borderRadius: 8,
              fontSize: 14,
              fontWeight: 700,
              cursor: loading ? "not-allowed" : "pointer",
              transition: "all 0.2s",
            }}
          >
            {loading ? "⏳ 조회 중…" : "🔄 실데이터 동기화"}
          </button>
        </div>
      </div>

      {/* 지표 카드 그리드 */}
      <div style={{
        maxWidth: 960,
        margin: "32px auto 0",
        padding: "0 16px",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
        gap: 16,
      }}>
        {loading
          ? Array.from({ length: 7 }).map((_, i) => <SkeletonCard key={i} />)
          : error
          ? (
            <div style={{
              gridColumn: "1 / -1",
              background: "rgba(239,68,68,0.08)",
              border: "1px solid #ef444444",
              borderRadius: 12,
              padding: 32,
              textAlign: "center",
              color: "#ef4444",
            }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>⚠️</div>
              <div style={{ fontSize: 16, fontWeight: 600 }}>{error}</div>
              <button
                onClick={fetchData}
                style={{
                  marginTop: 16, padding: "8px 24px",
                  background: "#ef4444", color: "#fff",
                  border: "none", borderRadius: 8,
                  fontSize: 14, fontWeight: 600, cursor: "pointer",
                }}
              >
                다시 시도
              </button>
            </div>
          )
          : (data?.indicators ?? []).map((ind) => (
            <IndicatorCard key={ind.id} ind={ind} />
          ))
        } 
      </div>

      {/* 하단 설명 */}
      {!loading && !error && (
        <div style={{
          maxWidth: 960, margin: "32px auto 0", padding: "0 16px",
          borderTop: "1px solid #2a2f45", paddingTop: 24,
        }}>
          <p style={{ fontSize: 12, color: "#5a6080", lineHeight: 1.8 }}>
            ※ 본 대시보드는 개인 투자 참고용입니다. 투자 결정에는 다양한 정보를 종합적으로 고려하세요.
            데이터 출처: FRED (Federal Reserve Bank of St. Louis), Frankfurter (ECB 환율 데이터).
          </p>
        </div>
      )}
    </div>
  );
}

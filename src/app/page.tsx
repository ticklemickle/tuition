"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";

interface Session {
  start: Date;
  end: Date;
}

export default function TuitionMeltPage() {
  // ===== 하드코딩된 수업 일정 (필요 시 수정) =====
  const SEMESTER_START = useMemo(
    () => new Date("2025-09-02T00:00:00+09:00"),
    []
  );
  const SEMESTER_END = useMemo(() => new Date("2025-12-20T23:59:59+09:00"), []);
  const CLASS_DAYS = useMemo(() => [1, 3, 5], []); // 월(1), 수(3), 금(5)
  const CLASS_START = useMemo(() => ({ hour: 9, minute: 0 }), []);
  const CLASS_MINUTES = 120; // 2시간 수업
  const HOLIDAYS = useMemo(() => ["2025-09-15", "2025-09-16"], []);

  // ===== 유틸 =====
  const isHoliday = (d: Date) =>
    HOLIDAYS.includes(d.toISOString().slice(0, 10));
  const sessionRangeOn = (date: Date): Session | null => {
    const day = date.getDay();
    if (!CLASS_DAYS.includes(day) || isHoliday(date)) return null;
    const start = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      CLASS_START.hour,
      CLASS_START.minute,
      0
    );
    const end = new Date(start.getTime() + CLASS_MINUTES * 60 * 1000);
    if (end < SEMESTER_START || start > SEMESTER_END) return null;
    return { start, end };
  };

  const walkDates = (start: Date, end: Date, cb: (d: Date) => void) => {
    const d = new Date(start);
    while (d <= end) {
      cb(new Date(d));
      d.setDate(d.getDate() + 1);
    }
  };

  const computeClassTotals = (
    now = new Date()
  ): {
    totalMin: number;
    elapsedMin: number;
    inSession: boolean;
    currentSession: Session | null;
  } => {
    let totalMin = 0,
      elapsedMin = 0,
      inSession = false,
      currentSession: Session | null = null;
    walkDates(SEMESTER_START, SEMESTER_END, (d) => {
      const s = sessionRangeOn(d);
      if (!s) return;
      totalMin += CLASS_MINUTES;
      if (now >= s.end) {
        elapsedMin += CLASS_MINUTES;
      } else if (now > s.start && now < s.end) {
        elapsedMin += Math.floor((+now - +s.start) / 60000);
        inSession = true;
        currentSession = s;
      }
    });
    return { totalMin, elapsedMin, inSession, currentSession };
  };

  // ===== 상태 & 저장 =====
  const STORAGE_KEY = "tuitionKRW";
  const [tuitionInput, setTuitionInput] = useState<string>("");
  const [now, setNow] = useState<Date>(() => new Date());
  const toastRef = useRef<HTMLDivElement>(null);

  // Load from localStorage once (client-only)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const v = localStorage.getItem(STORAGE_KEY);
    if (v !== null) setTuitionInput(v);
  }, []);

  // Tick every second
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Derived metrics
  const fmtKRW0 = useMemo(
    () =>
      new Intl.NumberFormat("ko-KR", {
        style: "currency",
        currency: "KRW",
        maximumFractionDigits: 0,
      }),
    []
  );
  const fmtKRW2 = useMemo(
    () =>
      new Intl.NumberFormat("ko-KR", {
        style: "currency",
        currency: "KRW",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    []
  );

  const clamp = (n: number, min: number, max: number) =>
    Math.max(min, Math.min(max, n));
  const fmtDuration = (min: number) => {
    const m = Math.max(0, Math.round(min));
    const h = Math.floor(m / 60);
    const mm = m % 60;
    return h > 0 ? `${h}시간 ${mm}분` : `${mm}분`;
  };
  const ymd = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    return `${y}.${m}.${da}`;
  };

  const {
    totalMin,
    elapsedMin,
    inSession,
    currentSession,
  }: {
    totalMin: number;
    elapsedMin: number;
    inSession: boolean;
    currentSession: Session | null;
  } = useMemo(() => computeClassTotals(now), [now]);

  // 기존 ratio 계산을 아래처럼 교체
  const totalSec = Math.max(
    1,
    (SEMESTER_END.getTime() - SEMESTER_START.getTime()) / 1000
  );
  const elapsedSec = clamp(
    (now.getTime() - SEMESTER_START.getTime()) / 1000,
    0,
    totalSec
  );
  const ratio = clamp(elapsedSec / totalSec, 0, 1);

  const tuition = Number((tuitionInput || "").toString().replace(/,/g, ""));
  const safeTuition = Number.isFinite(tuition) && tuition > 0 ? tuition : 0;
  const used = safeTuition * ratio;
  const remain = safeTuition - used;
  const perSec = safeTuition / totalSec;
  const perMin = perSec * 60;

  return (
    <div
      className="wrap"
      style={{
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ["--ratio" as any]: ratio,
      }}
    >
      <header className="header">
        <div className="logo" aria-hidden="true">
          <div className="cone" />
          <div className="scoop">
            <div className="shine" />
          </div>
          <div className="drip" />
        </div>
        <div>
          <h1>
            등록금이 사라지는 속도 <span aria-hidden="true">🍦</span>
          </h1>
          <div className="tag" role="status" aria-live="polite">
            <b id="pctUsed">{Math.round(ratio * 100)}%</b> 만큼 사용 중 •{" "}
            <span id="timeLeft">
              남은 수업시간 {fmtDuration(totalMin - elapsedMin)}
            </span>
          </div>
        </div>
      </header>

      <section className="card" aria-labelledby="calcTitle">
        <div className="col">
          <div className="inputs">
            <h2 id="calcTitle" style={{ margin: 0, fontSize: 18 }}>
              나의 달콤‑씁쓸 계산기
            </h2>
            <div>
              <label htmlFor="tuition">이번 학기 등록금 (₩)</label>
              <input
                id="tuition"
                type="number"
                inputMode="decimal"
                placeholder="예: 10,000,000"
                min={0}
                step={1000}
                value={tuitionInput}
                onChange={(e) => setTuitionInput(e.target.value)}
              />
              <p className="hint">
                * 수업 총 시간/날짜는 하드코딩된 학사일정으로 자동 계산됩니다.
              </p>
            </div>
            <div className="hint" id="scheduleNote">
              학기: {ymd(SEMESTER_START)} ~ {ymd(SEMESTER_END)} • 요일: 월/수/금
              • 매회 {CLASS_MINUTES}분
            </div>
            <div className="hint" id="rateNote">
              현재 속도: 분당 약 {fmtKRW0.format(perMin)} • 초당 약{" "}
              {fmtKRW2.format(perSec)} 감소
            </div>
            <div
              className="hint"
              id="toast"
              ref={toastRef}
              style={{ display: "none" }}
            >
              저장되었습니다 ✅
            </div>
          </div>

          <div className="viz">
            <div className="bar" aria-hidden="true">
              <div className="fill" />
            </div>
            <div className="stats" aria-live="polite">
              <div className="pill">
                <span className="hint">지금까지 사용된 등록금</span>
                <span className="num" id="used">
                  {fmtKRW0.format(used)}
                </span>
              </div>
              <div className="pill">
                <span className="hint">남은 등록금</span>
                <span className="num" id="remain">
                  {fmtKRW0.format(remain)}
                </span>
              </div>
            </div>
            <div className="puddle" aria-hidden="true" />
            <p className="hint">
              ⏱️ 수업시간 기준으로 초당 감소를 실시간 반영합니다.
            </p>
          </div>
        </div>
      </section>

      <footer>
        만든이: <a href="#">Andy</a> • 테마: 바닐라 아이스크림
      </footer>

      <style jsx global>{`
        :root {
          --bg: #fff9f2;
          --ink: #2c2c2c;
          --accent: #ffdca8;
          --vanilla: #fff3da;
          --straw: #ffc6d0;
          --mint: #c9f0e3;
        }
        html,
        body,
        #__next {
          height: 100%;
        }
        body {
          margin: 0;
          font-family: "Pretendard", system-ui, -apple-system, Segoe UI, Roboto,
            sans-serif;
          color: var(--ink);
          background: radial-gradient(
              900px 700px at 80% -160px,
              #ffe9f7 0%,
              transparent 60%
            ),
            var(--bg);
        }
      `}</style>

      <style jsx>{`
        .wrap {
          max-width: 520px;
          margin-inline: auto;
          padding: 20px;
        }
        .header {
          display: flex;
          gap: 14px;
          align-items: center;
        }
        .logo {
          width: 56px;
          height: 56px;
          position: relative;
          flex: none;
          filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.08));
        }
        .cone {
          position: absolute;
          bottom: 0;
          left: 50%;
          transform: translateX(-50%);
          width: 44px;
          height: 50px;
          background: var(--accent);
          clip-path: polygon(50% 100%, 0 0, 100% 0);
        }
        .scoop {
          position: absolute;
          bottom: 38px;
          left: 50%;
          transform: translateX(-50%);
          width: 68px;
          height: 56px;
          background: var(--vanilla);
          border-radius: 50px 50px 18px 18px;
          box-shadow: inset 0 -6px 0 rgba(0, 0, 0, 0.04);
        }
        .drip {
          position: absolute;
          left: 50%;
          transform: translateX(-50%);
          width: 14px;
          background: var(--vanilla);
          border-radius: 8px;
          bottom: 38px;
          height: calc(${ratio} * 40px);
          transition: height 0.6s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .shine {
          position: absolute;
          top: 5px;
          left: 50%;
          transform: translateX(-50%);
          width: 28px;
          height: 9px;
          background: rgba(255, 255, 255, 0.7);
          border-radius: 10px;
          filter: blur(1px);
        }

        h1 {
          font-size: clamp(24px, 6vw, 36px);
          margin: 6px 0 2px;
          letter-spacing: -0.02em;
        }
        .tag {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          border-radius: 999px;
          background: #ffffffaa;
          backdrop-filter: blur(6px);
          border: 1px solid #00000010;
        }
        .tag b {
          font-weight: 700;
        }

        .card {
          margin-top: 18px;
          background: #fff;
          border: 1px solid #00000010;
          border-radius: 20px;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.06);
          overflow: hidden;
        }
        .card > .col {
          display: flex;
          flex-direction: column;
          gap: 16px;
          padding: 18px;
        }

        .inputs {
          display: grid;
          gap: 12px;
        }
        label {
          font-size: 14px;
          font-weight: 600;
          display: block;
          margin-bottom: 6px;
        }
        input[type="number"] {
          width: 100%;
          box-sizing: border-box;
          border-radius: 14px;
          padding: 14px 16px;
          border: 1px solid #00000020;
          background: #fff;
          font: inherit;
        }
        .row-actions {
          display: flex;
          gap: 8px;
        }
        .btn {
          flex: 1;
          padding: 12px 14px;
          border-radius: 12px;
          border: 1px solid #00000020;
          background: #fff;
          font-weight: 700;
          cursor: pointer;
        }
        .btn.secondary {
          background: #fff9ff;
          border-style: dashed;
        }
        .hint {
          font-size: 12px;
          color: #666;
        }

        .viz {
          display: grid;
          gap: 14px;
          align-content: start;
        }
        .bar {
          height: 14px;
          width: 100%;
          background: #f3f3f3;
          border-radius: 999px;
          position: relative;
          overflow: hidden;
          border: 1px solid #0000000f;
        }
        .bar > .fill {
          position: absolute;
          inset: 0 auto 0 0;
          width: calc(${ratio} * 100%);
          background: linear-gradient(90deg, var(--straw), var(--mint));
          border-radius: 999px;
          transition: width 0.6s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .stats {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        .pill {
          background: #fff9ff;
          border: 1px dashed #ffb6c8;
          padding: 14px;
          border-radius: 16px;
        }
        .num {
          display: block;
          font-weight: 800;
          font-size: clamp(18px, 4.2vw, 26px);
          letter-spacing: -0.01em;
        }
        .puddle {
          height: 18px;
          width: 90%;
          margin: 6px auto 0;
          background: radial-gradient(
              60% 100% at 50% 60%,
              #ffe8b7 0%,
              #fff3da 60%,
              transparent 61%
            ),
            var(--vanilla);
          border-radius: 999px;
          opacity: ${0.25 + ratio * 0.45};
          filter: blur(1px);
          transition: opacity 0.6s;
        }

        footer {
          margin: 24px 0 12px;
          text-align: center;
          font-size: 12px;
          color: #777;
        }
        a {
          color: #d5486b;
          text-decoration-thickness: 2px;
        }
      `}</style>
    </div>
  );
}

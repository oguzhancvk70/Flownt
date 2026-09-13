"use client";

import { useEffect, useId, useState } from "react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, LabelHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" }) {
  return <button className={`btn btn-${variant} ${className}`} {...props} />;
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="input" {...props} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className="input" {...props} />;
}

export function Label(props: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className="label" {...props} />;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="field">
      <Label>{label}</Label>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <div className="page-header">
      <h1>{title}</h1>
      {actions && <div className="page-header-actions">{actions}</div>}
    </div>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "success" | "warning" | "danger"; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p className="error-text">{children}</p>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="empty-state">{children}</p>;
}

export function Spinner() {
  return <div className="spinner" role="status" aria-label="loading" />;
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="table-wrap">
      <table className="table">{children}</table>
    </div>
  );
}

type StatTone = "neutral" | "success" | "danger";

// A single circular KPI badge — the whole tile is a ring, not a card with an
// icon inside it. Icon, value, and label all live inside the circle.
export function StatCircle({
  icon,
  label,
  value,
  tone = "neutral",
  delta,
  ratio = 0,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone?: StatTone;
  delta?: ReactNode;
  ratio?: number;
}) {
  const id = useId().replace(/:/g, "");
  const target = Math.min(Math.max(Number.isFinite(ratio) ? ratio : 0, 0), 1);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(frame);
  }, [target]);

  // kadran geometrisi
  const R = 74;
  const C = 2 * Math.PI * R;
  const SWEEP = 0.75 * C;
  const TICKS = 40;
  const stops = GAUGE_STOPS[tone];

  return (
    <div className={`stat-circle stat-circle--${tone}`}>
      <svg className="stat-circle-dial" viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <linearGradient id={`bezel-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5a3a86" />
            <stop offset="0.45" stopColor="#1c0638" />
            <stop offset="0.55" stopColor="#0c001e" />
            <stop offset="1" stopColor="#3b1f63" />
          </linearGradient>
          <radialGradient id={`face-${id}`} cx="0.5" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#2a0c52" />
            <stop offset="0.7" stopColor="#14002f" />
            <stop offset="1" stopColor="#0a0019" />
          </radialGradient>
          <linearGradient id={`arc-${id}`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor={stops[0]} />
            <stop offset="1" stopColor={stops[1]} />
          </linearGradient>
          <filter id={`glow-${id}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3.5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle cx="100" cy="100" r="97" fill={`url(#bezel-${id})`} />
        <circle cx="100" cy="100" r="91" fill={`url(#face-${id})`} stroke="rgba(0,0,0,0.6)" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="90" fill="none" stroke="rgba(255,244,232,0.08)" strokeWidth="1" />

        {Array.from({ length: TICKS + 1 }, (_, i) => {
          const a = ((135 + (270 * i) / TICKS) * Math.PI) / 180;
          const major = i % 5 === 0;
          const r1 = major ? 80 : 83;
          const lit = i / TICKS <= shown && shown > 0;
          return (
            <line
              key={i}
              x1={100 + r1 * Math.cos(a)}
              y1={100 + r1 * Math.sin(a)}
              x2={100 + 87 * Math.cos(a)}
              y2={100 + 87 * Math.sin(a)}
              stroke={lit ? stops[1] : "rgba(255,244,232,0.18)"}
              strokeWidth={major ? 1.6 : 0.8}
              strokeLinecap="round"
            />
          );
        })}

        <circle
          cx="100" cy="100" r={R} fill="none"
          stroke="rgba(0,0,0,0.45)" strokeWidth="9" strokeLinecap="round"
          strokeDasharray={`${SWEEP} ${C}`} transform="rotate(135 100 100)"
        />
        <circle
          className="stat-circle-arc"
          cx="100" cy="100" r={R} fill="none"
          stroke={`url(#arc-${id})`} strokeWidth="7" strokeLinecap="round"
          strokeDasharray={`${SWEEP * shown} ${C}`} transform="rotate(135 100 100)"
          filter={`url(#glow-${id})`}
        />

        <g className="stat-circle-needle" style={{ transform: `rotate(${135 + 270 * shown}deg)` }}>
          <circle cx={100 + R} cy="100" r="6" fill={stops[1]} opacity="0.25" />
          <circle cx={100 + R} cy="100" r="3.2" fill="#fff4e8" stroke={stops[1]} strokeWidth="1.5" />
        </g>

        <circle cx="100" cy="100" r="60" fill="none" stroke="rgba(255,214,165,0.08)" strokeWidth="1" />
      </svg>

      <div className="stat-circle-body">
        <div className="stat-circle-icon">{icon}</div>
        <div className="stat-circle-value">{value}</div>
        {delta ? (
          <div className="stat-circle-delta">{delta}</div>
        ) : (
          <div className="stat-circle-readout">{Math.round(target * 100)}%</div>
        )}
      </div>
      <div className="stat-circle-label">{label}</div>
    </div>
  );
}

const GAUGE_STOPS: Record<StatTone, [string, string]> = {
  neutral: ["#6a00f4", "#b98cff"],
  success: ["#6a00f4", "#ffd6a5"],
  danger: ["#8a5a9e", "#ffb38a"],
};

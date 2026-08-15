"use client";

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
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone?: StatTone;
  delta?: ReactNode;
}) {
  return (
    <div className={`stat-circle stat-circle--${tone}`}>
      <div className="stat-circle-icon">{icon}</div>
      <div className={`stat-circle-value ${tone !== "neutral" ? `stat-circle-value--${tone}` : ""}`}>{value}</div>
      <div className="stat-circle-label">{label}</div>
      {delta && <div className={`stat-circle-delta stat-circle-delta--${tone}`}>{delta}</div>}
    </div>
  );
}

import Icon from "./Icon";
import { useLanguage } from "../i18n/LanguageContext";

export function Brand({ compact = false }) {
  return (
    <div className={`brand ${compact ? "brand-compact" : ""}`}>
      <span className="brand-mark"><Icon name="sprout" size={23} /></span>
      <span className="brand-text">Somoni</span>
    </div>
  );
}

export function Avatar({ initials = "AL", size = "normal", className = "" }) {
  return (
    <span className={`avatar ${size === "small" ? "avatar-small" : size === "large" ? "avatar-large" : ""} ${className}`}>
      {initials}
    </span>
  );
}

export function StatusPill({ children }) {
  const { t } = useLanguage();
  return <span className="status-pill"><i />{children || t("common.online")}</span>;
}

export function Intro({ title, right }) {
  if (!title && !right) return null;
  return (
    <div className="page-intro">
      <div>{title ? <h2>{title}</h2> : null}</div>
      {right ? <div className="updated-label"><i />{right}</div> : null}
    </div>
  );
}

export function PageFooter() {
  return null;
}

export function FilterChip({ active, children, onClick }) {
  return (
    <button type="button" className={`filter-chip ${active ? "selected" : ""}`} onClick={onClick}>
      {children}
    </button>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      className={`toggle ${checked ? "on" : ""}`}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

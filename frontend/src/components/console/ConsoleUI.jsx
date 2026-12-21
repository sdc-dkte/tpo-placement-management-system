import { useEffect, useRef } from "react";
import { ChevronRight, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { DRIVE_STATUS_META } from "../../utils/drives";

const buttonVariants = { primary: "console-button-primary", secondary: "console-button-secondary", quiet: "console-button-quiet", danger: "console-button-danger" };

export function ConsoleButton({ children, variant = "secondary", className = "", type = "button", ...props }) {
  return <button type={type} className={`console-button ${buttonVariants[variant] || buttonVariants.secondary} ${className}`} {...props}>{children}</button>;
}

export function ConsolePageHeader({ title, description, breadcrumbs = [], actions, busy = false }) {
  return <header className="console-page-header">
    <div className="min-w-0 space-y-2">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
        <span>Placement console</span>
        {breadcrumbs.map((item, index) => <span key={`${item.label}-${index}`} className="inline-flex items-center gap-1.5"><ChevronRight aria-hidden="true" className="h-3 w-3" />{item.to ? <Link to={item.to} className="hover:text-gray-900 hover:underline">{item.label}</Link> : <span aria-current="page" className="text-gray-700">{item.label}</span>}</span>)}
      </nav>
      <div className="flex items-center gap-2"><h1 className="text-2xl font-bold tracking-tight text-gray-900">{title}</h1>{busy && <span role="status" className="text-xs text-gray-500">Refreshing…</span>}</div>
      {description && <p className="text-sm leading-5 text-gray-500 max-w-3xl">{description}</p>}
    </div>
    {actions && <div className="console-page-actions">{actions}</div>}
  </header>;
}

export function ConsoleMetrics({ items, footer, divided = true }) {
  return <section aria-label="Summary" className="console-metrics">
    <dl className={`grid grid-cols-1 sm:grid-cols-3${divided ? " divide-y sm:divide-y-0 sm:divide-x divide-gray-200" : ""}`}>
      {items.map(item => <div key={item.label} className="min-w-0 px-5 py-4">
        <dt className="text-xs font-medium text-gray-500">{item.label}</dt>
        <dd className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${item.tone === "success" ? "text-emerald-700" : "text-gray-900"}`}>{item.value}</dd>
        {item.description && <dd className="mt-1 text-xs text-gray-500 leading-4">{item.description}</dd>}
      </div>)}
    </dl>
    {footer && <p className="border-t border-gray-200 px-5 py-2 text-xs text-gray-500">{footer}</p>}
  </section>;
}

export function ConsoleFilterTabs({ items, value, onChange, label }) {
  return <nav aria-label={label} className="console-filter-tabs">
    {items.map(item => <button key={item.key} type="button" aria-pressed={value === item.key} onClick={() => onChange(item.key)} className={`console-filter-tab ${value === item.key ? "console-filter-tab-active" : ""}`}>
      {item.icon}<span>{item.label}</span>{item.count !== undefined && <span className="tabular-nums text-gray-500">{item.count}</span>}
    </button>)}
  </nav>;
}

export function ConsoleSearch({ value, onChange, placeholder, label }) {
  const ref = useRef(null);
  useEffect(() => {
    const focus = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && !document.querySelector('dialog[open], [aria-modal="true"]') && !event.target?.closest?.(".console-form")) {
        event.preventDefault(); ref.current?.focus();
      }
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  return <div className="relative w-full sm:w-72 shrink-0">
    <Search aria-hidden="true" className="absolute left-3 top-2.5 h-4 w-4 text-gray-400 pointer-events-none" />
    <input ref={ref} type="text" aria-label={label} aria-keyshortcuts="Control+K Meta+K" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} className="console-input pl-9 pr-12" />
    <kbd aria-hidden="true" className="absolute right-2 top-2 border border-gray-200 rounded px-1 text-[10px] text-gray-400 pointer-events-none">⌘K</kbd>
  </div>;
}

export function ConsoleEmptyState({ title, message, actions }) {
  return <div role="status" className="px-4 py-10 text-center">
    <p className="text-sm font-semibold text-gray-900">{title}</p>
    <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">{message}</p>
    {actions && <div className="mt-4 flex flex-wrap justify-center gap-2">{actions}</div>}
  </div>;
}

export function DriveStatusBadge({ status }) {
  const meta = DRIVE_STATUS_META[status];
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${meta?.badgeClass || "bg-slate-100 text-slate-700 border-slate-200"}`}>
    <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta?.dotClass || "bg-slate-500"}`} />{meta?.label || status || "Unknown"}
  </span>;
}

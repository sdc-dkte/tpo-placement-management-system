import { useEffect, useId, useRef, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { LayoutGroup, motion as Motion } from "framer-motion";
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
      <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold tracking-tight text-gray-900 break-words">{title}</h1>{busy && <span role="status" className="text-xs text-gray-500">Refreshing…</span>}</div>
      {description && <p className="text-sm leading-5 text-gray-500 max-w-3xl">{description}</p>}
    </div>
    {actions && <div className="console-page-actions">{actions}</div>}
  </header>;
}

function getMetricCellClasses(index, count, divided) {
  const base = "min-w-0 px-4 py-3 sm:px-5 sm:py-4";
  if (!divided) return base;
  if (count === 4) {
    const borders = [
      "border-r border-b lg:border-b-0 border-gray-200",
      "border-b lg:border-b-0 lg:border-r border-gray-200",
      "border-r border-gray-200",
      "",
    ];
    return `${base} ${borders[index] || ""}`;
  }
  return `${base} border-b sm:border-b-0 sm:border-r last:border-b-0 last:border-r-0 border-gray-200`;
}

export function ConsoleMetrics({ items, footer, divided = true }) {
  return <section aria-label="Summary" className="console-metrics">
    <dl className={`grid ${items.length === 4 ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-1 sm:grid-cols-3"}`}>
      {items.map((item, index) => <div key={item.label} className={getMetricCellClasses(index, items.length, divided)}>
        <dt className="text-xs font-medium text-gray-500">{item.label}</dt>
        <dd className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${item.tone === "success" ? "text-emerald-700" : "text-gray-900"}`}>{item.value}</dd>
        {item.description && <dd className="hidden sm:block mt-1 text-xs text-gray-500 leading-4">{item.description}</dd>}
      </div>)}
    </dl>
    {footer && <p className="border-t border-gray-200 px-5 py-2 text-xs text-gray-500">{footer}</p>}
  </section>;
}

export function ConsoleFilterTabs({ items, value, onChange, label }) {
  const groupId = useId();
  return <LayoutGroup id={groupId}>
    <nav aria-label={label} className="console-filter-tabs">
      {items.map(item => {
        const active = value === item.key;
        return <button key={item.key} type="button" aria-pressed={active} onClick={() => onChange(item.key)} className={`console-filter-tab ${active ? "console-filter-tab-active" : ""}`}>
          {item.icon}<span>{item.label}</span>{item.count !== undefined && <span className="tabular-nums text-gray-500">{item.count}</span>}
          {active && <Motion.span layoutId="console-tab-indicator" transition={{ type: "spring", stiffness: 520, damping: 38 }} aria-hidden="true" className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-dkte-gold pointer-events-none" />}
        </button>;
      })}
    </nav>
  </LayoutGroup>;
}

export function ConsoleSearch({ value, onChange, placeholder, label, className = "" }) {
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
  return <div className={`relative w-full sm:w-72 min-w-0 ${className}`}>
    <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
    <input ref={ref} type="text" aria-label={label} aria-keyshortcuts="Control+K Meta+K" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} className="console-input pl-9 pr-12" />
    <kbd aria-hidden="true" className="absolute right-2 top-2 border border-gray-200 rounded px-1 text-[10px] text-gray-400 pointer-events-none">⌘K</kbd>
  </div>;
}

export function ConsoleFilterPanel({ children, activeCount = 0 }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <div className="w-full sm:w-auto sm:flex-1 min-w-0">
    <ConsoleButton className="sm:hidden w-full" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      {open ? "Hide filters" : "Show filters"}{activeCount > 0 && ` (${activeCount} active)`}
    </ConsoleButton>
    <div id={id} className={`${open ? "grid" : "hidden"} grid-cols-1 min-[360px]:grid-cols-2 gap-2 mt-2 sm:mt-0 sm:flex sm:flex-wrap sm:items-center`}>{children}</div>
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

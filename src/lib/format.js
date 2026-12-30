export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

export function formatMoney(value, currency = "ARS") {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return currency === "USD" ? "US$ 0" : "$ 0";
  return new Intl.NumberFormat(currency === "USD" ? "en-US" : "es-AR", {
    style: "currency",
    currency: currency === "USD" ? "USD" : "ARS",
    minimumFractionDigits: Math.abs(num % 1) > 0.004 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatNumber(value, maxDecimals = 2) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return "0";
  return new Intl.NumberFormat("es-AR", {
    maximumFractionDigits: maxDecimals,
  }).format(num);
}

export function formatCompactMoney(value, currency = "ARS") {
  const prefix = currency === "USD" ? "US$" : "$";
  const num = Number(value || 0);
  if (Math.abs(num) >= 1_000_000) return `${prefix}${(num / 1_000_000).toFixed(1)}M`;
  if (Math.abs(num) >= 1_000) return `${prefix}${(num / 1_000).toFixed(0)}k`;
  return `${prefix}${Math.round(num)}`;
}

export function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

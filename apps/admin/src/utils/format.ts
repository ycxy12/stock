export function formatTime(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function money(v?: number | null, digits = 2): string {
  if (v == null) return "-";
  return v.toLocaleString("zh-CN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function percent(v?: number | null, digits = 2): string {
  if (v == null) return "-";
  return `${(v * 100).toFixed(digits)}%`;
}

export function pnlClass(v?: number | null): string {
  if (v == null || v === 0) return "";
  return v > 0 ? "pnl-up" : "pnl-down";
}

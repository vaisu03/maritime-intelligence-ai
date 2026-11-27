import { SYNTHETIC_REFERENCE_DATE } from '@/src/data/syntheticData';

export function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatCompactUsd(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `$${(value / 1_000).toFixed(1)}K`;
  }
  return formatUsd(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt);
}

export function calculateOverdueDays(dueDate: string, status: string, referenceDate = SYNTHETIC_REFERENCE_DATE): number {
  if (status === 'Paid') return 0;
  const due = new Date(`${dueDate}T00:00:00Z`).getTime();
  const ref = new Date(`${referenceDate}T00:00:00Z`).getTime();
  if (Number.isNaN(due) || Number.isNaN(ref)) return 0;
  const diffDays = Math.floor((ref - due) / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 0;
}

export function calculateDelayHours(expectedArrival: string, actualArrival: string | null, status: string, referenceDate = SYNTHETIC_REFERENCE_DATE): number {
  if (status === 'Delivered' && actualArrival) {
    const exp = new Date(`${expectedArrival}T00:00:00Z`).getTime();
    const act = new Date(`${actualArrival}T00:00:00Z`).getTime();
    return Math.max(0, Math.round((act - exp) / (1000 * 60 * 60)));
  }
  if (status === 'Delayed' || status === 'In Transit' || status === 'At Port') {
    const exp = new Date(`${expectedArrival}T00:00:00Z`).getTime();
    const compare = actualArrival
      ? new Date(`${actualArrival}T00:00:00Z`).getTime()
      : new Date(`${referenceDate}T00:00:00Z`).getTime();
    return Math.max(0, Math.round((compare - exp) / (1000 * 60 * 60)));
  }
  return 0;
}

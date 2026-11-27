import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Info, XCircle } from 'lucide-react';

type Tone = 'positive' | 'warning' | 'critical' | 'neutral' | 'info';

const STATUS_TONE_MAP: Record<string, Tone> = {
  Active: 'positive',
  Delivered: 'positive',
  Paid: 'positive',
  'Up to Date': 'positive',
  Low: 'positive',
  Committed: 'positive',

  'In Transit': 'info',
  'In Port': 'info',
  Scheduled: 'neutral',
  'At Port': 'info',
  Moderate: 'warning',

  Pending: 'warning',
  'Due Soon': 'warning',
  Maintenance: 'warning',
  'In Drydock': 'warning',
  'Inspection Required': 'warning',
  Elevated: 'warning',
  'Partial Commit': 'warning',

  Overdue: 'critical',
  Delayed: 'critical',
  Disputed: 'critical',
  'Laid Up': 'neutral',
  Suspended: 'critical',
  High: 'critical',
  'Failed Validation': 'critical',
};

const TONE_PILL_STYLES: Record<Tone, string> = {
  positive: 'bg-[#E8F4F2] text-[#0F766E] border-[#16A085]/25',
  info: 'bg-[#E6F6F7] text-[#087F83] border-[#20B9B0]/30',
  warning: 'bg-amber-50 text-[#B45309] border-[#F59E0B]/35',
  critical: 'bg-red-50 text-[#B91C1C] border-red-200',
  neutral: 'bg-[#F3F7F7] text-[#4A6873] border-[#D9E6E5]',
};

export const StatusText: React.FC<{ status: string }> = ({ status }) => {
  const tone = STATUS_TONE_MAP[status] ?? 'neutral';
  const pillClass = TONE_PILL_STYLES[tone];

  const Icon =
    tone === 'positive'
      ? CheckCircle2
      : tone === 'critical'
        ? XCircle
        : tone === 'warning'
          ? AlertTriangle
          : tone === 'info'
            ? Clock
            : Info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${pillClass}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
};

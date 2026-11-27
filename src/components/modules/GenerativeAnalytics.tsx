import React, { useEffect, useState } from 'react';
import { Bot, Download, RefreshCw } from 'lucide-react';
import { useMaritime } from '@/src/context/MaritimeContext';
import { generateTrendAnalysisBrief } from '@/src/services/geminiService';
import { GenerativeAnalysisBrief } from '@/src/types/maritime';
import { formatTimestamp } from '@/src/utils/formatters';

const FOCUS_AREAS: GenerativeAnalysisBrief['focusArea'][] = [
  'Financial Trends',
  'Vessel Performance',
  'Cargo Flows',
  'Invoice Workflows',
];

const QUARTERS = ['All 2026', 'Q1', 'Q2', 'Q3', 'Q4'] as const;

export const GenerativeAnalytics: React.FC = () => {
  const { state, can } = useMaritime();
  const [focusArea, setFocusArea] = useState<GenerativeAnalysisBrief['focusArea']>('Financial Trends');
  const [quarterFilter, setQuarterFilter] = useState<'All 2026' | 'Q1' | 'Q2' | 'Q3' | 'Q4'>('All 2026');
  const [brief, setBrief] = useState<GenerativeAnalysisBrief | null>(null);
  const [loading, setLoading] = useState(false);

  const runAnalysis = async (
    area: GenerativeAnalysisBrief['focusArea'],
    q: 'All 2026' | 'Q1' | 'Q2' | 'Q3' | 'Q4'
  ) => {
    setLoading(true);
    const res = await generateTrendAnalysisBrief(area, q, {
      vessels: state.vessels,
      invoices: state.invoices,
      shipments: state.shipments,
      financials: state.financials,
      ports: state.ports,
      reports: state.reports,
    });
    setBrief(res);
    setLoading(false);
  };

  useEffect(() => {
    void runAnalysis(focusArea, quarterFilter);
  }, [focusArea, quarterFilter]);

  const handleDownloadBrief = () => {
    if (!brief) return;
    const lines = [
      `OCEANIC MARITIME INTELLIGENCE — TREND ANALYSIS BRIEF`,
      `Focus Area: ${brief.focusArea}`,
      `Date Range: ${brief.dateRangeLabel}`,
      `Generated: ${brief.generatedAt}`,
      `Mode: ${brief.modeLabel}`,
      ``,
      `EXECUTIVE SUMMARY`,
      brief.executiveSummary,
      ``,
      `KEY FINDINGS`,
      ...brief.keyFindings.map((f, i) => `${i + 1}. ${f.title} (${f.metricValue}): ${f.narrative}`),
      ``,
      `SUPPORTING EVIDENCE`,
      ...brief.evidenceRecords.map((e) => `- [${e.referenceId}] ${e.label}: ${e.detail}`),
      ``,
      `LIMITATIONS`,
      ...brief.limitations.map((l) => `- ${l}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oceanic_brief_${brief.focusArea.toLowerCase().replace(/\s+/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-[#102F3B]">Generative AI Trend Briefs</h2>
          <p className="mt-0.5 text-xs text-[#4A6873]">
            Data-grounded analytical synthesis with key findings, supporting evidence, date scope, and limitations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {can('ai-analytics', 'export') && brief && (
            <button
              type="button"
              onClick={handleDownloadBrief}
              className="ocean-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#087F83]" />
              <span>Export Brief</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void runAnalysis(focusArea, quarterFilter)}
            disabled={loading}
            className="ocean-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Regenerate Brief</span>
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="ocean-card flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#D9E6E5] bg-[#F3F7F7] p-1">
          {FOCUS_AREAS.map((area) => (
            <button
              key={area}
              type="button"
              onClick={() => setFocusArea(area)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                focusArea === area ? 'bg-[#063F40] text-white shadow-xs' : 'text-[#4A6873] hover:text-[#102F3B]'
              }`}
            >
              {area}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#4A6873]">Scope:</span>
          <select
            value={quarterFilter}
            onChange={(e) => setQuarterFilter(e.target.value as typeof quarterFilter)}
            className="rounded-lg border border-[#D9E6E5] bg-white px-3 py-1.5 text-xs font-medium text-[#102F3B]"
            aria-label="Select analysis date scope"
          >
            {QUARTERS.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </div>
      </div>

      {brief && (
        <div className="space-y-6">
          {/* Executive Summary */}
          <div className="ocean-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9E6E5] bg-[#E8F4F2]/60 px-6 py-4">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-[#087F83]" />
                <span className="text-sm font-semibold text-[#102F3B]">{brief.focusArea} Analysis</span>
              </div>
              <div className="text-xs text-[#4A6873]">
                Date Range: {brief.dateRangeLabel} · Generated {formatTimestamp(brief.generatedAt)}
              </div>
            </div>

            <div className="p-6">
              <p className="text-sm leading-relaxed text-[#102F3B]">{brief.executiveSummary}</p>
              <div className="mt-3 text-[11px] font-semibold text-[#087F83]">{brief.modeLabel}</div>
            </div>
          </div>

          {/* Key Findings */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {brief.keyFindings.map((finding) => (
              <div key={finding.title} className="ocean-card p-5">
                <div className="text-xs font-medium text-[#087F83]">{finding.title}</div>
                <div className="mt-2 font-mono text-xl font-semibold text-[#063F40] tabular-nums">
                  {finding.metricValue}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#4A6873]">{finding.narrative}</p>
              </div>
            ))}
          </div>

          {/* Supporting Evidence & Limitations */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="ocean-card p-6">
              <h3 className="text-sm font-semibold text-[#102F3B]">Supporting Evidence Records</h3>
              <ul className="mt-4 divide-y divide-[#E8F4F2] border-y border-[#D9E6E5]">
                {brief.evidenceRecords.map((rec) => (
                  <li key={rec.referenceId} className="py-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#102F3B]">{rec.label}</span>
                      <span className="font-mono text-[11px] font-medium text-[#087F83]">{rec.referenceId}</span>
                    </div>
                    <p className="mt-1 text-[#4A6873]">{rec.detail}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="ocean-mist-surface rounded-2xl p-6">
              <h3 className="text-sm font-semibold text-[#063F40]">Scope &amp; Analytical Limitations</h3>
              <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#4A6873]">
                {brief.limitations.map((lim, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#087F83]" />
                    <span>{lim}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { StatusText } from '@/src/components/common/StatusText';
import { useMaritime } from '@/src/context/MaritimeContext';
import { AISearchResult, executeNaturalLanguageSearch } from '@/src/services/geminiService';
import { calculateOverdueDays, formatCompactUsd, formatNumber, formatTimestamp, formatUsd } from '@/src/utils/formatters';

const SUGGESTED_PROMPTS = [
  'Show overdue invoices',
  'Which vessels have the highest operating costs?',
  'Which shipments are delayed?',
  'What is total revenue and profit in Q3?',
  'Show vessels requiring maintenance',
];

export const AISearch: React.FC = () => {
  const { state, currentUser, logAiQuery, setActiveModule, setSelectedReportId } = useMaritime();
  const [queryInput, setQueryInput] = useState('Show overdue invoices');
  const [result, setResult] = useState<AISearchResult | null>(null);
  const [loading, setLoading] = useState(false);

  const runSearch = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setLoading(true);
    setQueryInput(trimmed);
    const res = await executeNaturalLanguageSearch(trimmed, {
      vessels: state.vessels,
      invoices: state.invoices,
      shipments: state.shipments,
      financials: state.financials,
      ports: state.ports,
      reports: state.reports,
    });
    setResult(res);
    const count =
      res.matchedInvoices.length +
      res.matchedVessels.length +
      res.matchedShipments.length +
      res.matchedFinancials.length;

    logAiQuery({
      id: `AIQ-${Date.now().toString().slice(-5)}`,
      query: trimmed,
      askedBy: currentUser.name,
      askedAt: new Date().toISOString(),
      intent: res.intent,
      matchedRecordCount: count,
      referencedReportIds: res.referencedReports.map((r) => r.id),
      mode: res.mode,
    });
    setLoading(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(queryInput);
  };

  return (
    <div className="space-y-6">
      {/* Conversational Search Card */}
      <div className="ocean-card overflow-hidden">
        <div className="border-b border-[#D9E6E5] bg-[#E8F4F2]/55 px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#102F3B]">AI Natural Language Data &amp; Report Search</h2>
              <p className="mt-0.5 text-xs text-[#4A6873]">
                Query operational records, financial periods, and BI report metadata using plain English
              </p>
            </div>
            <span className="text-xs font-medium text-[#087F83]">Synthetic Query Engine · Gemini Adapter Ready</span>
          </div>
        </div>

        <div className="p-6">
          <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#087F83]" />
              <input
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Ask a question (e.g., Show overdue invoices)"
                className="w-full rounded-xl border border-[#D9E6E5] bg-[#F3F7F7] py-2.5 pr-4 pl-10 text-sm text-[#102F3B] focus:border-[#087F83] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="ocean-btn-primary px-5 py-2.5 text-xs font-medium disabled:opacity-50 whitespace-nowrap"
            >
              {loading ? 'Searching...' : 'Run Query'}
            </button>
          </form>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[#4A6873]">Suggested Queries:</span>
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void runSearch(prompt)}
                className="rounded-lg border border-[#20B9B0]/35 bg-[#E8F4F2]/60 px-2.5 py-1 text-xs font-medium text-[#063F40] transition-colors hover:border-[#087F83] hover:bg-[#E8F4F2]"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results View */}
      {result && (
        <div className="space-y-6">
          <div className="ocean-mist-surface rounded-2xl p-6">
            <div className="text-xs font-semibold text-[#087F83]">
              Query Resolution · {result.mode} · Intent: <span className="font-mono">{result.intent}</span>
            </div>
            <p className="mt-2 text-sm font-medium leading-relaxed text-[#102F3B]">{result.answerSummary}</p>
          </div>

          {result.matchedInvoices.length > 0 && (
            <div className="ocean-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-3.5">
                <h3 className="text-sm font-semibold text-[#102F3B]">Matching Invoices ({result.matchedInvoices.length})</h3>
                <button
                  type="button"
                  onClick={() => setActiveModule('invoices')}
                  className="text-xs font-medium text-[#087F83] hover:text-[#063F40]"
                >
                  Open Invoice Management
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                      <th className="px-5 py-2.5 font-medium">Invoice</th>
                      <th className="px-3 py-2.5 font-medium">Vendor</th>
                      <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                      <th className="px-3 py-2.5 font-medium">Due Date</th>
                      <th className="px-3 py-2.5 text-right font-medium">Overdue</th>
                      <th className="px-5 py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8F4F2]">
                    {result.matchedInvoices.map((inv) => {
                      const days = calculateOverdueDays(inv.dueDate, inv.status);
                      return (
                        <tr key={inv.id}>
                          <td className="px-5 py-2.5 font-mono font-medium text-[#063F40]">{inv.invoiceNumber}</td>
                          <td className="px-3 py-2.5">{inv.vendor}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-medium tabular-nums">{formatUsd(inv.amountUsd)}</td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">{inv.dueDate}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#D97706] tabular-nums">{days > 0 ? `${days}d` : '—'}</td>
                          <td className="px-5 py-2.5">
                            <StatusText status={inv.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result.matchedVessels.length > 0 && (
            <div className="ocean-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-3.5">
                <h3 className="text-sm font-semibold text-[#102F3B]">Matching Vessels ({result.matchedVessels.length})</h3>
                <button
                  type="button"
                  onClick={() => setActiveModule('vessels')}
                  className="text-xs font-medium text-[#087F83] hover:text-[#063F40]"
                >
                  Open Vessel Tracking
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                      <th className="px-5 py-2.5 font-medium">Vessel</th>
                      <th className="px-3 py-2.5 font-medium">Type</th>
                      <th className="px-3 py-2.5 text-right font-medium">Daily OpEx</th>
                      <th className="px-3 py-2.5 font-medium">Operational</th>
                      <th className="px-5 py-2.5 font-medium">Maintenance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8F4F2]">
                    {result.matchedVessels.map((v) => (
                      <tr key={v.id}>
                        <td className="px-5 py-2.5 font-medium text-[#102F3B]">
                          {v.name} <span className="font-mono text-[#4A6873]">({v.id})</span>
                        </td>
                        <td className="px-3 py-2.5">{v.type}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                          {formatUsd(v.specs.dailyOperatingCostUsd)}/d
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusText status={v.operationalStatus} />
                        </td>
                        <td className="px-5 py-2.5">
                          <StatusText status={v.maintenanceStatus} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result.matchedShipments.length > 0 && (
            <div className="ocean-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-3.5">
                <h3 className="text-sm font-semibold text-[#102F3B]">Matching Shipments ({result.matchedShipments.length})</h3>
                <button
                  type="button"
                  onClick={() => setActiveModule('cargo')}
                  className="text-xs font-medium text-[#087F83] hover:text-[#063F40]"
                >
                  Open Cargo Logistics
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                      <th className="px-5 py-2.5 font-medium">Shipment</th>
                      <th className="px-3 py-2.5 font-medium">Cargo</th>
                      <th className="px-3 py-2.5 text-right font-medium">Weight</th>
                      <th className="px-3 py-2.5 font-medium">Expected Arrival</th>
                      <th className="px-5 py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8F4F2]">
                    {result.matchedShipments.map((s) => (
                      <tr key={s.id}>
                        <td className="px-5 py-2.5 font-mono font-medium text-[#063F40]">{s.id}</td>
                        <td className="px-3 py-2.5">
                          <div>{s.cargoType}</div>
                          {s.delayReason && <div className="text-[11px] text-[#B45309]">{s.delayReason}</div>}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatNumber(s.weightMt)} MT</td>
                        <td className="px-3 py-2.5 font-mono tabular-nums">{s.expectedArrival}</td>
                        <td className="px-5 py-2.5">
                          <StatusText status={s.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result.matchedFinancials.length > 0 && (
            <div className="ocean-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-3.5">
                <h3 className="text-sm font-semibold text-[#102F3B]">Financial Ledger Matches ({result.matchedFinancials.length})</h3>
                <button
                  type="button"
                  onClick={() => setActiveModule('financials')}
                  className="text-xs font-medium text-[#087F83] hover:text-[#063F40]"
                >
                  Open Financial Intelligence
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                      <th className="px-5 py-2.5 font-medium">Period</th>
                      <th className="px-3 py-2.5 text-right font-medium">Revenue</th>
                      <th className="px-3 py-2.5 text-right font-medium">Operating Costs</th>
                      <th className="px-5 py-2.5 text-right font-medium">Net Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8F4F2]">
                    {result.matchedFinancials.map((f) => (
                      <tr key={f.id}>
                        <td className="px-5 py-2.5 font-medium text-[#102F3B]">
                          {f.periodLabel} · {f.quarter}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCompactUsd(f.revenueUsd)}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCompactUsd(f.operatingCostsUsd)}</td>
                        <td className="px-5 py-2.5 text-right font-mono font-semibold text-[#16A085] tabular-nums">
                          {formatCompactUsd(f.netProfitUsd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result.referencedReports.length > 0 && (
            <div className="ocean-card p-5">
              <h3 className="text-sm font-semibold text-[#102F3B]">Referenced BI Reports</h3>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {result.referencedReports.map((rpt) => (
                  <button
                    key={rpt.id}
                    type="button"
                    onClick={() => {
                      setSelectedReportId(rpt.id);
                      setActiveModule('reports');
                    }}
                    className="flex items-start justify-between rounded-xl border border-[#D9E6E5] bg-[#F3F7F7] p-4 text-left transition-colors hover:border-[#087F83] hover:bg-[#E8F4F2]/60"
                  >
                    <div>
                      <div className="text-[11px] font-semibold text-[#087F83]">
                        {rpt.category} · {rpt.id}
                      </div>
                      <div className="mt-1 text-xs font-semibold text-[#102F3B]">{rpt.title}</div>
                      <div className="mt-1 text-[11px] text-[#4A6873]">{rpt.description}</div>
                    </div>
                    <ArrowUpRight className="ml-3 h-4 w-4 shrink-0 text-[#087F83]" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* AI Query Log */}
      <div className="ocean-card overflow-hidden">
        <div className="border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#102F3B]">Recent AI Search History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                <th className="px-5 py-2.5 font-medium">Query</th>
                <th className="px-3 py-2.5 font-medium">Asked By</th>
                <th className="px-3 py-2.5 font-medium">Intent</th>
                <th className="px-3 py-2.5 text-right font-medium">Matches</th>
                <th className="px-5 py-2.5 font-medium">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8F4F2]">
              {state.aiQueries.slice(0, 6).map((q) => (
                <tr key={q.id} className="transition-colors hover:bg-[#F3F7F7]">
                  <td className="px-5 py-2.5">
                    <button
                      type="button"
                      onClick={() => void runSearch(q.query)}
                      className="font-medium text-[#087F83] hover:text-[#063F40] hover:underline"
                    >
                      {q.query}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-[#4A6873]">{q.askedBy}</td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-[#4A6873]">{q.intent}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{q.matchedRecordCount}</td>
                  <td className="px-5 py-2.5 font-mono text-[11px] text-[#4A6873]">{formatTimestamp(q.askedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

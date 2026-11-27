import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, Code2, ExternalLink, Search } from 'lucide-react';
import { useMaritime } from '@/src/context/MaritimeContext';
import { buildPowerBIEmbedContract } from '@/src/services/powerBiService';
import { BIReport, ReportCategory } from '@/src/types/maritime';
import { formatCompactUsd, formatNumber, formatUsd } from '@/src/utils/formatters';

const CATEGORIES: Array<'All' | ReportCategory> = [
  'All',
  'Financial',
  'Fleet Ops',
  'Cargo & Trade',
  'Compliance & Payables',
];

export const BIReports: React.FC = () => {
  const { state, currentUser, selectedReportId, setSelectedReportId } = useMaritime();
  const [category, setCategory] = useState<'All' | ReportCategory>('All');
  const [search, setSearch] = useState('');
  const [showPowerBiContract, setShowPowerBiContract] = useState(false);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.reports.filter((r) => {
      if (category !== 'All' && r.category !== category) return false;
      if (
        q &&
        !r.title.toLowerCase().includes(q) &&
        !r.description.toLowerCase().includes(q) &&
        !r.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [category, search, state.reports]);

  const activeReport: BIReport | null = useMemo(
    () => state.reports.find((r) => r.id === selectedReportId) ?? null,
    [selectedReportId, state.reports]
  );

  const renderInteractiveReportChart = (report: BIReport) => {
    if (report.chartType === 'revenue-profit') {
      return (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={state.financials}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2ECEB" vertical={false} />
            <XAxis dataKey="periodLabel" tick={{ fontSize: 11, fill: '#4A6873' }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={(v) => `$${(v / 1_000_000).toFixed(0)}M`} tick={{ fontSize: 11, fill: '#4A6873' }} axisLine={false} tickLine={false} />
            <Tooltip formatter={(v) => formatUsd(Number(v))} />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            <Area type="monotone" dataKey="revenueUsd" name="Freight Revenue" stroke="#063F40" fill="#E8F4F2" strokeWidth={2.2} />
            <Area type="monotone" dataKey="netProfitUsd" name="Net Profit" stroke="#20B9B0" fill="#20B9B0" fillOpacity={0.18} strokeWidth={2.2} />
          </AreaChart>
        </ResponsiveContainer>
      );
    }

    if (report.chartType === 'cost-breakdown') {
      return (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={state.financials}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2ECEB" vertical={false} />
            <XAxis dataKey="periodLabel" tick={{ fontSize: 11, fill: '#4A6873' }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={(v) => `$${(v / 1_000_000).toFixed(0)}M`} tick={{ fontSize: 11, fill: '#4A6873' }} axisLine={false} tickLine={false} />
            <Tooltip formatter={(v) => formatUsd(Number(v))} />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            <Bar dataKey="fuelCostUsd" name="Fuel" stackId="a" fill="#063F40" />
            <Bar dataKey="portChargesUsd" name="Port Dues" stackId="a" fill="#087F83" />
            <Bar dataKey="crewCostUsd" name="Crew" stackId="a" fill="#20B9B0" />
            <Bar dataKey="maintenanceCostUsd" name="Maintenance" stackId="a" fill="#F59E0B" />
          </BarChart>
        </ResponsiveContainer>
      );
    }

    if (report.chartType === 'fleet-utilization') {
      const fleetData = [...state.vessels]
        .sort((a, b) => b.specs.dailyOperatingCostUsd - a.specs.dailyOperatingCostUsd)
        .map((v) => ({
          name: v.name.replace(/^(MV|MT|LNG)\s+/, ''),
          dailyOpex: v.specs.dailyOperatingCostUsd,
          dwtK: Math.round(v.capacityDwt / 1000),
        }));
      return (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={fleetData} layout="vertical" margin={{ left: 30 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2ECEB" horizontal={false} />
            <XAxis type="number" tickFormatter={(v) => `$${Math.round(v / 1000)}K`} tick={{ fontSize: 11, fill: '#4A6873' }} />
            <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: '#102F3B' }} />
            <Tooltip formatter={(v) => `${formatUsd(Number(v))}/day`} />
            <Bar dataKey="dailyOpex" name="Daily OpEx (USD)" fill="#087F83" radius={[0, 6, 6, 0]} />
          </BarChart>
        </ResponsiveContainer>
      );
    }

    if (report.chartType === 'invoice-aging') {
      const statusGroups = ['Overdue', 'Pending', 'Disputed', 'Paid'].map((st) => {
        const items = state.invoices.filter((i) => i.status === st);
        return {
          status: st,
          amountUsd: items.reduce((s, x) => s + x.amountUsd, 0),
          count: items.length,
        };
      });
      return (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={statusGroups}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2ECEB" vertical={false} />
            <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#102F3B' }} />
            <YAxis tickFormatter={(v) => formatCompactUsd(v)} tick={{ fontSize: 11, fill: '#4A6873' }} />
            <Tooltip formatter={(v) => formatUsd(Number(v))} />
            <Bar dataKey="amountUsd" name="Total Invoice Exposure (USD)" fill="#087F83" radius={[6, 6, 0, 0]} barSize={48} />
          </BarChart>
        </ResponsiveContainer>
      );
    }

    const statusData = ['Delivered', 'In Transit', 'At Port', 'Scheduled', 'Delayed'].map((st) => {
      const items = state.shipments.filter((s) => s.status === st);
      return {
        status: st,
        tonnageMt: items.reduce((s, x) => s + x.weightMt, 0),
        shipments: items.length,
      };
    });

    return (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={statusData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2ECEB" vertical={false} />
          <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#102F3B' }} />
          <YAxis tickFormatter={(v) => `${Math.round(v / 1000)}k MT`} tick={{ fontSize: 11, fill: '#4A6873' }} />
          <Tooltip formatter={(v) => `${formatNumber(Number(v))} MT`} />
          <Bar dataKey="tonnageMt" name="Cargo Tonnage (MT)" fill="#16A085" radius={[6, 6, 0, 0]} barSize={48} />
        </BarChart>
      </ResponsiveContainer>
    );
  };

  if (activeReport) {
    const pbiContract = buildPowerBIEmbedContract(activeReport, currentUser.role);
    return (
      <div className="space-y-6">
        <div className="ocean-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedReportId(null)}
              className="ocean-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>All Reports</span>
            </button>
            <div>
              <h2 className="text-base font-semibold text-[#102F3B]">{activeReport.title}</h2>
              <div className="mt-0.5 text-xs text-[#4A6873]">
                {activeReport.category} · Owner: {activeReport.ownerDepartment} · Author: {activeReport.author} · Refreshed {activeReport.lastRefreshedAt}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPowerBiContract((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9E6E5] bg-[#E8F4F2] px-3 py-1.5 text-xs font-medium text-[#063F40] hover:bg-[#087F83] hover:text-white transition-colors"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>{showPowerBiContract ? 'Hide Power BI Config' : 'Power BI Embed Contract'}</span>
          </button>
        </div>

        {showPowerBiContract && (
          <div className="ocean-card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#102F3B]">Power BI Embedded Extension Point</h3>
              <span className="text-xs font-medium text-[#087F83]">{pbiContract.status}</span>
            </div>
            <p className="mt-1 text-xs text-[#4A6873]">
              Native Recharts visualizations render in MVP mode. To mount a live Power BI workspace report, pass this contract to <code className="font-mono text-[#063F40]">powerbi-client-react</code> using a server-issued Azure AD embed token.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-xl border border-[#D9E6E5] bg-[#F3F7F7] p-4 font-mono text-[11px] text-[#102F3B]">
              {JSON.stringify(pbiContract, null, 2)}
            </pre>
          </div>
        )}

        <div className="ocean-card p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#4A6873]">{activeReport.description}</p>
            <div className="text-xs text-[#4A6873]/80">
              Sources: {activeReport.dataSources.join(', ')} · Cadence: {activeReport.refreshCadence}
            </div>
          </div>
          <div className="h-96 w-full">{renderInteractiveReportChart(activeReport)}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-[#102F3B]">BI Reports Catalogue</h2>
          <p className="mt-0.5 text-xs text-[#4A6873]">
            Searchable native interactive analytics reports with Power BI Embedded RLS extension contracts
          </p>
        </div>
      </div>

      {/* Category Filter + Search */}
      <div className="ocean-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#D9E6E5] bg-[#F3F7F7] p-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                category === cat ? 'bg-[#063F40] text-white shadow-xs' : 'text-[#4A6873] hover:text-[#102F3B]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#087F83]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search report titles, metadata, or keywords..."
            className="w-full rounded-lg border border-[#D9E6E5] bg-[#F3F7F7] py-2 pr-3 pl-9 text-xs text-[#102F3B] focus:border-[#087F83] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Report Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filteredReports.map((rpt) => (
          <div
            key={rpt.id}
            className="ocean-card ocean-card-interactive flex flex-col justify-between overflow-hidden"
          >
            <div className="border-b border-[#D9E6E5] bg-[#E8F4F2]/45 px-5 py-3">
              <div className="text-xs font-semibold text-[#087F83]">
                {rpt.category} · {rpt.refreshCadence}
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <h3 className="text-sm font-semibold text-[#102F3B]">{rpt.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#4A6873]">{rpt.description}</p>
              </div>

              <div className="mt-5 border-t border-[#E8F4F2] pt-4">
                <div className="text-[11px] text-[#4A6873]">
                  {rpt.ownerDepartment} · Author: {rpt.author}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-[#4A6873]/75">
                  {rpt.id} · Sources: {rpt.dataSources.join(', ')}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedReportId(rpt.id)}
                  className="ocean-btn-primary mt-3 inline-flex w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium"
                >
                  <span>Open Interactive Report</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

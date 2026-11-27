import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Compass, Download, Ship } from 'lucide-react';
import { StatusText } from '@/src/components/common/StatusText';
import { useMaritime } from '@/src/context/MaritimeContext';
import { downloadCsvFile } from '@/src/services/csvService';
import { calculateOverdueDays, formatCompactUsd, formatNumber, formatUsd } from '@/src/utils/formatters';

type DateScope = 'all' | 'h2' | 'q4' | 'q3';

export const ExecutiveDashboard: React.FC = () => {
  const { state, setActiveModule, can } = useMaritime();
  const [dateScope, setDateScope] = useState<DateScope>('all');
  const [regionFilter, setRegionFilter] = useState<string>('All');

  const filteredFinancials = useMemo(() => {
    if (dateScope === 'h2') return state.financials.filter((f) => f.quarter === 'Q3' || f.quarter === 'Q4');
    if (dateScope === 'q4') return state.financials.filter((f) => f.quarter === 'Q4');
    if (dateScope === 'q3') return state.financials.filter((f) => f.quarter === 'Q3');
    return state.financials;
  }, [dateScope, state.financials]);

  const portRegionMap = useMemo(() => {
    const map = new Map<string, string>();
    state.ports.forEach((p) => map.set(p.id, p.region));
    return map;
  }, [state.ports]);

  const scopedShipments = useMemo(() => {
    if (regionFilter === 'All') return state.shipments;
    return state.shipments.filter(
      (s) =>
        portRegionMap.get(s.originPortId) === regionFilter ||
        portRegionMap.get(s.destinationPortId) === regionFilter
    );
  }, [portRegionMap, regionFilter, state.shipments]);

  const totals = useMemo(() => {
    const revenue = filteredFinancials.reduce((sum, f) => sum + f.revenueUsd, 0);
    const operatingCosts = filteredFinancials.reduce((sum, f) => sum + f.operatingCostsUsd, 0);
    const profit = filteredFinancials.reduce((sum, f) => sum + f.netProfitUsd, 0);
    const cargoVolumeFin = filteredFinancials.reduce((sum, f) => sum + f.cargoVolumeMt, 0);
    const marginPct = revenue > 0 ? ((profit / revenue) * 100).toFixed(1) : '0.0';

    const totalVessels = state.vessels.length;
    const activeVessels = state.vessels.filter((v) => v.operationalStatus === 'Active').length;
    const activeShipments = scopedShipments.filter(
      (s) => s.status === 'In Transit' || s.status === 'At Port' || s.status === 'Delayed'
    ).length;
    const delayedShipments = scopedShipments.filter((s) => s.status === 'Delayed').length;

    const outstandingInvoices = state.invoices.filter((i) => i.status !== 'Paid');
    const outstandingAmount = outstandingInvoices.reduce((sum, i) => sum + i.amountUsd, 0);
    const overdueCount = outstandingInvoices.filter((i) => i.status === 'Overdue').length;

    return {
      revenue,
      operatingCosts,
      profit,
      marginPct,
      cargoVolumeFin,
      totalVessels,
      activeVessels,
      activeShipments,
      delayedShipments,
      outstandingCount: outstandingInvoices.length,
      outstandingAmount,
      overdueCount,
    };
  }, [filteredFinancials, scopedShipments, state.invoices, state.vessels]);

  const cargoByRegion = useMemo(() => {
    const buckets: Record<string, { region: string; tonnageMt: number; revenueM: number }> = {};
    state.ports.forEach((p) => {
      if (!buckets[p.region]) {
        buckets[p.region] = { region: p.region, tonnageMt: 0, revenueM: 0 };
      }
    });
    scopedShipments.forEach((s) => {
      const destRegion = portRegionMap.get(s.destinationPortId) ?? 'Europe';
      if (buckets[destRegion]) {
        buckets[destRegion].tonnageMt += s.weightMt;
        buckets[destRegion].revenueM += Number((s.freightRevenueUsd / 1_000_000).toFixed(2));
      }
    });
    return Object.values(buckets).sort((a, b) => b.tonnageMt - a.tonnageMt);
  }, [portRegionMap, scopedShipments, state.ports]);

  const delayedList = useMemo(
    () => state.shipments.filter((s) => s.status === 'Delayed'),
    [state.shipments]
  );

  const overdueInvoices = useMemo(
    () =>
      state.invoices
        .filter((i) => i.status === 'Overdue' || i.status === 'Disputed')
        .sort((a, b) => calculateOverdueDays(b.dueDate, b.status) - calculateOverdueDays(a.dueDate, a.status)),
    [state.invoices]
  );

  const handleExportSummary = () => {
    downloadCsvFile(
      'oceanic_executive_summary_2026.csv',
      ['Period', 'Quarter', 'Revenue USD', 'Operating Costs USD', 'Net Profit USD', 'Cargo Volume MT'],
      filteredFinancials.map((f) => [
        f.periodLabel,
        f.quarter,
        f.revenueUsd,
        f.operatingCostsUsd,
        f.netProfitUsd,
        f.cargoVolumeMt,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Maritime Aerial Spotlight Banner + Controls */}
      <div className="ocean-card overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="relative min-h-[210px] overflow-hidden bg-[#063F40] lg:col-span-5">
            <img
              src="/src/assets/images/ocean_aerial_corridor_1795792714808.jpg"
              alt="Aerial view of cargo vessels navigating turquoise shipping corridor"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#063F40]/90 via-[#063F40]/25 to-transparent" />
            <div className="ocean-glass-panel absolute right-4 bottom-4 left-4 rounded-xl p-3.5">
              <div className="flex items-center justify-between text-[11px] text-[#20B9B0]">
                <span className="font-semibold">Synthetic Maritime Operations</span>
                <span className="font-mono">{totals.activeVessels}/{totals.totalVessels} Underway</span>
              </div>
              <div className="mt-1 text-xs text-white/90">
                Global corridor freight intelligence across {state.ports.length} synthetic hub ports.
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#102F3B]">Executive Maritime Command</h2>
                <span className="text-xs font-medium text-[#087F83]">Synthetic 2026 Dataset</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#4A6873]">
                Consolidated financial performance, vessel utilization, cargo corridors, and payables exposure across the Oceanic Maritime Intelligence workspace.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#D9E6E5] pt-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center rounded-lg border border-[#D9E6E5] bg-[#F3F7F7] p-1">
                  {(
                    [
                      { id: 'all', label: 'YTD 2026' },
                      { id: 'h2', label: 'H2 2026' },
                      { id: 'q3', label: 'Q3' },
                      { id: 'q4', label: 'Q4' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDateScope(opt.id)}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        dateScope === opt.id
                          ? 'bg-[#063F40] text-white shadow-xs'
                          : 'text-[#4A6873] hover:text-[#102F3B]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter cargo metrics by destination region"
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value)}
                  className="rounded-lg border border-[#D9E6E5] bg-white px-3 py-1.5 text-xs font-medium text-[#102F3B] focus:border-[#087F83] focus:outline-none"
                >
                  <option value="All">All Regions</option>
                  <option value="Europe">Europe</option>
                  <option value="Asia-Pacific">Asia-Pacific</option>
                  <option value="North America">North America</option>
                  <option value="Middle East">Middle East</option>
                  <option value="South America">South America</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveModule('vessels')}
                  className="ocean-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                >
                  <Compass className="h-3.5 w-3.5 text-[#087F83]" />
                  <span>Vessel Map</span>
                </button>
                {can('dashboard', 'export') && (
                  <button
                    type="button"
                    onClick={handleExportSummary}
                    className="ocean-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export CSV</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Primary 8-KPI Oceanic Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Total Revenue</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#063F40] tabular-nums">
            {formatCompactUsd(totals.revenue)}
          </div>
          <div className="mt-1.5 text-xs text-[#4A6873]">
            {filteredFinancials.length} reporting months · Synthetic ledger
          </div>
        </div>

        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Operating Costs</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#102F3B] tabular-nums">
            {formatCompactUsd(totals.operatingCosts)}
          </div>
          <div className="mt-1.5 text-xs text-[#4A6873]">
            Bunkering, port dues, crew &amp; drydock
          </div>
        </div>

        <div className="ocean-mist-surface rounded-2xl p-5">
          <div className="text-xs font-medium text-[#063F40]">Net Operating Profit</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#16A085] tabular-nums">
            {formatCompactUsd(totals.profit)}
          </div>
          <div className="mt-1.5 text-xs font-medium text-[#087F83] tabular-nums">
            {totals.marginPct}% operating margin
          </div>
        </div>

        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Cargo Volume Moved</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#102F3B] tabular-nums">
            {formatNumber(totals.cargoVolumeFin)} MT
          </div>
          <div className="mt-1.5 text-xs text-[#4A6873]">
            Period throughput · {scopedShipments.length} manifests
          </div>
        </div>

        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Total Fleet Vessels</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#087F83] tabular-nums">
            {totals.totalVessels}
          </div>
          <div className="mt-1.5 text-xs text-[#4A6873] tabular-nums">
            {totals.activeVessels} active at sea · {totals.totalVessels - totals.activeVessels} berthed/maint
          </div>
        </div>

        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Active Shipments</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#087F83] tabular-nums">
            {totals.activeShipments}
          </div>
          <div className="mt-1.5 text-xs text-[#4A6873]">
            In transit, at port, or delayed in region
          </div>
        </div>

        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Delayed Shipments</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#B45309] tabular-nums">
            {totals.delayedShipments}
          </div>
          <div className="mt-1.5 text-xs font-medium text-[#D97706]">
            Schedule mitigation review required
          </div>
        </div>

        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Outstanding Invoices</div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#F59E0B] tabular-nums">
            {formatCompactUsd(totals.outstandingAmount)}
          </div>
          <div className="mt-1.5 text-xs text-[#4A6873] tabular-nums">
            {totals.outstandingCount} open · {totals.overdueCount} overdue
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="ocean-card p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#102F3B]">Revenue, Operating Costs &amp; Net Profit</h3>
              <p className="mt-0.5 text-xs text-[#4A6873]">Monthly USD performance across selected 2026 periods</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('financials')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#087F83] hover:text-[#063F40]"
            >
              <span>Open Financial Intelligence</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={filteredFinancials} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="oceanRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#087F83" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#087F83" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="oceanProfitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#20B9B0" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#20B9B0" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2ECEB" vertical={false} />
                <XAxis dataKey="periodLabel" tick={{ fontSize: 11, fill: '#4A6873' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => `$${(v / 1_000_000).toFixed(0)}M`}
                  tick={{ fontSize: 11, fill: '#4A6873' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  formatter={(value) => formatUsd(Number(value))}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#D9E6E5',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#102F3B',
                  }}
                />
                <Area type="monotone" dataKey="revenueUsd" name="Revenue" stroke="#063F40" strokeWidth={2.2} fill="url(#oceanRevGrad)" />
                <Area type="monotone" dataKey="operatingCostsUsd" name="Operating Costs" stroke="#4A6873" strokeWidth={1.75} fill="none" />
                <Area type="monotone" dataKey="netProfitUsd" name="Net Profit" stroke="#20B9B0" strokeWidth={2.2} fill="url(#oceanProfitGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ocean-card p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#102F3B]">Cargo Tonnage by Destination</h3>
              <p className="mt-0.5 text-xs text-[#4A6873]">Metric tons across active &amp; scheduled manifests</p>
            </div>
            <Ship className="h-4 w-4 text-[#087F83]" />
          </div>

          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cargoByRegion} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2ECEB" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  tick={{ fontSize: 11, fill: '#4A6873' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="region"
                  tick={{ fontSize: 11, fill: '#102F3B' }}
                  axisLine={false}
                  tickLine={false}
                  width={95}
                />
                <Tooltip
                  formatter={(value) => `${formatNumber(Number(value))} MT`}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#D9E6E5',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="tonnageMt" name="Cargo Weight" fill="#087F83" radius={[0, 6, 6, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Operational Watchlist Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="ocean-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-[#102F3B]">Delayed Shipments Watchlist</h3>
              <p className="mt-0.5 text-xs text-[#4A6873]">Active schedule exceptions requiring route or berth attention</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('cargo')}
              className="text-xs font-medium text-[#087F83] hover:text-[#063F40]"
            >
              Manage Cargo
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                  <th className="px-5 py-3 font-medium">Shipment</th>
                  <th className="px-3 py-3 font-medium">Vessel</th>
                  <th className="px-3 py-3 font-medium">Expected</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F4F2]">
                {delayedList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-6 text-center text-[#4A6873]">
                      No delayed shipments currently flagged.
                    </td>
                  </tr>
                ) : (
                  delayedList.map((s) => {
                    const vessel = state.vessels.find((v) => v.id === s.vesselId);
                    return (
                      <tr key={s.id} className="transition-colors hover:bg-[#F3F7F7]">
                        <td className="px-5 py-3">
                          <div className="font-mono font-medium text-[#102F3B]">{s.id}</div>
                          <div className="text-[11px] text-[#4A6873]">{s.delayReason ?? s.cargoType}</div>
                        </td>
                        <td className="px-3 py-3 text-[#102F3B]">{vessel?.name ?? s.vesselId}</td>
                        <td className="px-3 py-3 font-mono text-[#4A6873] tabular-nums">{s.expectedArrival}</td>
                        <td className="px-5 py-3">
                          <StatusText status={s.status} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="ocean-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-[#102F3B]">Overdue &amp; Disputed Invoices</h3>
              <p className="mt-0.5 text-xs text-[#4A6873]">Vendor payables past due date or under reconciliation</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('invoices')}
              className="text-xs font-medium text-[#087F83] hover:text-[#063F40]"
            >
              Open Invoices
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                  <th className="px-5 py-3 font-medium">Invoice / Vendor</th>
                  <th className="px-3 py-3 text-right font-medium">Amount</th>
                  <th className="px-3 py-3 text-right font-medium">Overdue</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F4F2]">
                {overdueInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-6 text-center text-[#4A6873]">
                      All vendor invoices are settled or within terms.
                    </td>
                  </tr>
                ) : (
                  overdueInvoices.slice(0, 5).map((inv) => {
                    const days = calculateOverdueDays(inv.dueDate, inv.status);
                    return (
                      <tr key={inv.id} className="transition-colors hover:bg-[#F3F7F7]">
                        <td className="px-5 py-3">
                          <div className="font-mono font-medium text-[#102F3B]">{inv.invoiceNumber}</div>
                          <div className="text-[11px] text-[#4A6873]">{inv.vendor}</div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-medium text-[#102F3B] tabular-nums">
                          {formatUsd(inv.amountUsd)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-[#D97706] tabular-nums">
                          {days > 0 ? `${days}d` : '—'}
                        </td>
                        <td className="px-5 py-3">
                          <StatusText status={inv.status} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

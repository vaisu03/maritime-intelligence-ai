import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Plus } from 'lucide-react';
import { Modal } from '@/src/components/common/Modal';
import { useMaritime } from '@/src/context/MaritimeContext';
import { downloadCsvFile } from '@/src/services/csvService';
import { FinancialRecord } from '@/src/types/maritime';
import { formatCompactUsd, formatNumber, formatUsd } from '@/src/utils/formatters';

export const FinancialIntelligence: React.FC = () => {
  const { state, upsertFinancialRecord, can } = useMaritime();
  const [quarterFilter, setQuarterFilter] = useState<'ALL' | 'Q1' | 'Q2' | 'Q3' | 'Q4'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [formPeriod, setFormPeriod] = useState('2026-12');
  const [formRevenue, setFormRevenue] = useState('17800000');
  const [formFuel, setFormFuel] = useState('4950000');
  const [formPort, setFormPort] = useState('2560000');
  const [formCrew, setFormCrew] = useState('2120000');
  const [formMaint, setFormMaint] = useState('1520000');
  const [formCharter, setFormCharter] = useState('1330000');
  const [formVolume, setFormVolume] = useState('760000');
  const [formVoyages, setFormVoyages] = useState('23');

  const records = useMemo(() => {
    const base =
      quarterFilter === 'ALL'
        ? state.financials
        : state.financials.filter((f) => f.quarter === quarterFilter);
    return base.map((item, idx, arr) => {
      const prev = idx > 0 ? arr[idx - 1] : null;
      const momProfitPct =
        prev && prev.netProfitUsd > 0
          ? (((item.netProfitUsd - prev.netProfitUsd) / prev.netProfitUsd) * 100).toFixed(1)
          : null;
      const marginPct = item.revenueUsd > 0 ? Number(((item.netProfitUsd / item.revenueUsd) * 100).toFixed(1)) : 0;
      return { ...item, momProfitPct, marginPct };
    });
  }, [quarterFilter, state.financials]);

  const kpis = useMemo(() => {
    const totalRev = records.reduce((s, r) => s + r.revenueUsd, 0);
    const totalOpex = records.reduce((s, r) => s + r.operatingCostsUsd, 0);
    const totalProfit = records.reduce((s, r) => s + r.netProfitUsd, 0);
    const totalFuel = records.reduce((s, r) => s + r.fuelCostUsd, 0);
    const voyages = records.reduce((s, r) => s + r.voyagesCompleted, 0);
    return {
      totalRev,
      totalOpex,
      totalProfit,
      marginPct: totalRev > 0 ? ((totalProfit / totalRev) * 100).toFixed(1) : '0.0',
      fuelSharePct: totalOpex > 0 ? ((totalFuel / totalOpex) * 100).toFixed(1) : '0.0',
      revPerVoyage: voyages > 0 ? Math.round(totalRev / voyages) : 0,
    };
  }, [records]);

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const revenueUsd = Number(formRevenue) || 0;
    const fuelCostUsd = Number(formFuel) || 0;
    const portChargesUsd = Number(formPort) || 0;
    const crewCostUsd = Number(formCrew) || 0;
    const maintenanceCostUsd = Number(formMaint) || 0;
    const charterAndAdminUsd = Number(formCharter) || 0;
    const operatingCostsUsd = fuelCostUsd + portChargesUsd + crewCostUsd + maintenanceCostUsd + charterAndAdminUsd;
    const netProfitUsd = revenueUsd - operatingCostsUsd;

    const [y, mStr] = formPeriod.split('-');
    const monthNum = Number(mStr) || 12;
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const periodLabel = `${monthNames[monthNum - 1] ?? 'Dec'} ${y}`;
    const quarter: FinancialRecord['quarter'] =
      monthNum <= 3 ? 'Q1' : monthNum <= 6 ? 'Q2' : monthNum <= 9 ? 'Q3' : 'Q4';

    upsertFinancialRecord({
      id: `FIN-${formPeriod}`,
      period: formPeriod,
      periodLabel,
      quarter,
      revenueUsd,
      fuelCostUsd,
      portChargesUsd,
      crewCostUsd,
      maintenanceCostUsd,
      charterAndAdminUsd,
      operatingCostsUsd,
      netProfitUsd,
      cargoVolumeMt: Number(formVolume) || 0,
      voyagesCompleted: Number(formVoyages) || 0,
      updatedAt: new Date().toISOString(),
    });
    setModalOpen(false);
  };

  const handleExport = () => {
    downloadCsvFile(
      'oceanic_financial_ledger_2026.csv',
      ['Period', 'Quarter', 'Revenue', 'Fuel', 'Port Charges', 'Crew', 'Maintenance', 'Charter/Admin', 'Total OpEx', 'Net Profit', 'Margin %'],
      records.map((r) => [
        r.periodLabel,
        r.quarter,
        r.revenueUsd,
        r.fuelCostUsd,
        r.portChargesUsd,
        r.crewCostUsd,
        r.maintenanceCostUsd,
        r.charterAndAdminUsd,
        r.operatingCostsUsd,
        r.netProfitUsd,
        r.marginPct,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-[#102F3B]">Financial Intelligence &amp; Cost Structure</h2>
          <p className="mt-0.5 text-xs text-[#4A6873]">
            Voyage revenue, operating expense breakdown, margin analysis, and monthly comparisons
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-lg border border-[#D9E6E5] bg-[#F3F7F7] p-1">
            {(['ALL', 'Q1', 'Q2', 'Q3', 'Q4'] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuarterFilter(q)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  quarterFilter === q ? 'bg-[#063F40] text-white shadow-xs' : 'text-[#4A6873] hover:text-[#102F3B]'
                }`}
              >
                {q === 'ALL' ? 'All 2026' : q}
              </button>
            ))}
          </div>

          {can('financials', 'export') && (
            <button
              type="button"
              onClick={handleExport}
              className="ocean-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#087F83]" />
              <span>Export Ledger</span>
            </button>
          )}

          {can('financials', 'create') && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="ocean-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Log Monthly Period</span>
            </button>
          )}
        </div>
      </div>

      {/* Financial KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Scoped Revenue</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#063F40] tabular-nums">
            {formatCompactUsd(kpis.totalRev)}
          </div>
          <div className="mt-1 text-xs text-[#4A6873] tabular-nums">
            Avg {formatCompactUsd(kpis.revPerVoyage)} / voyage
          </div>
        </div>
        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Total Operating Costs</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#102F3B] tabular-nums">
            {formatCompactUsd(kpis.totalOpex)}
          </div>
          <div className="mt-1 text-xs text-[#4A6873] tabular-nums">
            Fuel accounts for {kpis.fuelSharePct}% of OpEx
          </div>
        </div>
        <div className="ocean-mist-surface rounded-2xl p-5">
          <div className="text-xs font-medium text-[#063F40]">Net Profit</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#16A085] tabular-nums">
            {formatCompactUsd(kpis.totalProfit)}
          </div>
          <div className="mt-1 text-xs font-medium text-[#087F83] tabular-nums">
            {kpis.marginPct}% net profit margin
          </div>
        </div>
        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Periods Included</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#087F83] tabular-nums">
            {records.length} Months
          </div>
          <div className="mt-1 text-xs text-[#4A6873]">Synthetic voyage accounting ledger</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="ocean-card p-6">
          <h3 className="text-sm font-semibold text-[#102F3B]">Monthly Revenue vs. Net Profit &amp; Margin</h3>
          <p className="mt-0.5 text-xs text-[#4A6873]">Combined revenue/profit bars with net margin percentage line</p>
          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={records}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2ECEB" vertical={false} />
                <XAxis dataKey="periodLabel" tick={{ fontSize: 11, fill: '#4A6873' }} axisLine={false} tickLine={false} />
                <YAxis
                  yAxisId="left"
                  tickFormatter={(v) => `$${(v / 1_000_000).toFixed(0)}M`}
                  tick={{ fontSize: 11, fill: '#4A6873' }}
                  axisLine={false}
                  tickLine={false}
                  width={46}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickFormatter={(v) => `${v}%`}
                  domain={[0, 45]}
                  tick={{ fontSize: 11, fill: '#087F83' }}
                  axisLine={false}
                  tickLine={false}
                  width={38}
                />
                <Tooltip
                  formatter={(value, name) =>
                    name === 'Margin %' ? `${value}%` : formatUsd(Number(value))
                  }
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#D9E6E5', borderRadius: '10px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar yAxisId="left" dataKey="revenueUsd" name="Revenue" fill="#087F83" radius={[4, 4, 0, 0]} barSize={18} />
                <Bar yAxisId="left" dataKey="netProfitUsd" name="Net Profit" fill="#20B9B0" radius={[4, 4, 0, 0]} barSize={18} />
                <Line yAxisId="right" type="monotone" dataKey="marginPct" name="Margin %" stroke="#063F40" strokeWidth={2.2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ocean-card p-6">
          <h3 className="text-sm font-semibold text-[#102F3B]">Operating Expense Breakdown</h3>
          <p className="mt-0.5 text-xs text-[#4A6873]">Stacked monthly costs: Fuel, Port Dues, Crew, Maintenance, Charter</p>
          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={records}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2ECEB" vertical={false} />
                <XAxis dataKey="periodLabel" tick={{ fontSize: 11, fill: '#4A6873' }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => `$${(v / 1_000_000).toFixed(0)}M`}
                  tick={{ fontSize: 11, fill: '#4A6873' }}
                  axisLine={false}
                  tickLine={false}
                  width={46}
                />
                <Tooltip
                  formatter={(value) => formatUsd(Number(value))}
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#D9E6E5', borderRadius: '10px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="fuelCostUsd" name="Fuel" stackId="opex" fill="#063F40" />
                <Bar dataKey="portChargesUsd" name="Port Dues" stackId="opex" fill="#087F83" />
                <Bar dataKey="crewCostUsd" name="Crew" stackId="opex" fill="#20B9B0" />
                <Bar dataKey="maintenanceCostUsd" name="Maintenance" stackId="opex" fill="#F59E0B" />
                <Bar dataKey="charterAndAdminUsd" name="Charter & Admin" stackId="opex" fill="#94B0B2" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Monthly Comparison Table */}
      <div className="ocean-card overflow-hidden">
        <div className="border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-4">
          <h3 className="text-sm font-semibold text-[#102F3B]">Monthly Financial Comparison Ledger</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                <th className="px-5 py-3 font-medium">Period</th>
                <th className="px-3 py-3 text-right font-medium">Voyages</th>
                <th className="px-3 py-3 text-right font-medium">Cargo (MT)</th>
                <th className="px-3 py-3 text-right font-medium">Revenue</th>
                <th className="px-3 py-3 text-right font-medium">Fuel Cost</th>
                <th className="px-3 py-3 text-right font-medium">Total OpEx</th>
                <th className="px-3 py-3 text-right font-medium">Net Profit</th>
                <th className="px-3 py-3 text-right font-medium">Margin</th>
                <th className="px-5 py-3 text-right font-medium">MoM Profit Δ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8F4F2]">
              {records.map((r) => {
                const delta = r.momProfitPct !== null ? Number(r.momProfitPct) : null;
                return (
                  <tr key={r.id} className="transition-colors hover:bg-[#F3F7F7]">
                    <td className="px-5 py-3 font-medium text-[#102F3B]">
                      {r.periodLabel} <span className="text-[#4A6873]/70">· {r.quarter}</span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{r.voyagesCompleted}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{formatNumber(r.cargoVolumeMt)}</td>
                    <td className="px-3 py-3 text-right font-mono font-medium text-[#102F3B] tabular-nums">
                      {formatCompactUsd(r.revenueUsd)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-[#4A6873] tabular-nums">
                      {formatCompactUsd(r.fuelCostUsd)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-[#4A6873] tabular-nums">
                      {formatCompactUsd(r.operatingCostsUsd)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-[#16A085] tabular-nums">
                      {formatCompactUsd(r.netProfitUsd)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{r.marginPct}%</td>
                    <td
                      className={`px-5 py-3 text-right font-mono tabular-nums ${
                        delta === null ? 'text-slate-400' : delta >= 0 ? 'text-[#16A085]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {delta === null ? '—' : `${delta >= 0 ? '+' : ''}${delta}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Monthly Financial Period Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log or Update Monthly Financial Period"
        subtitle="Updates the synthetic financial ledger and recalculates dashboard totals immediately"
      >
        <form onSubmit={handleSaveRecord} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#102F3B]">Period (YYYY-MM)</label>
              <input
                type="month"
                required
                value={formPeriod}
                onChange={(e) => setFormPeriod(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono focus:border-[#087F83] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Voyages Completed</label>
              <input
                type="number"
                required
                min={1}
                value={formVoyages}
                onChange={(e) => setFormVoyages(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono focus:border-[#087F83] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Freight Revenue (USD)</label>
              <input
                type="number"
                required
                min={0}
                value={formRevenue}
                onChange={(e) => setFormRevenue(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono focus:border-[#087F83] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Cargo Volume (MT)</label>
              <input
                type="number"
                required
                min={0}
                value={formVolume}
                onChange={(e) => setFormVolume(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono focus:border-[#087F83] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Fuel Cost (USD)</label>
              <input
                type="number"
                required
                min={0}
                value={formFuel}
                onChange={(e) => setFormFuel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono focus:border-[#087F83] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Port Charges (USD)</label>
              <input
                type="number"
                required
                min={0}
                value={formPort}
                onChange={(e) => setFormPort(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono focus:border-[#087F83] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Crew Cost (USD)</label>
              <input
                type="number"
                required
                min={0}
                value={formCrew}
                onChange={(e) => setFormCrew(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono focus:border-[#087F83] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Maintenance Cost (USD)</label>
              <input
                type="number"
                required
                min={0}
                value={formMaint}
                onChange={(e) => setFormMaint(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono focus:border-[#087F83] focus:outline-none"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-medium text-[#102F3B]">Charter &amp; Admin (USD)</label>
              <input
                type="number"
                required
                min={0}
                value={formCharter}
                onChange={(e) => setFormCharter(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono focus:border-[#087F83] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#D9E6E5] pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="ocean-btn-secondary px-4 py-2 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ocean-btn-primary px-4 py-2 font-medium"
            >
              Save Financial Period
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

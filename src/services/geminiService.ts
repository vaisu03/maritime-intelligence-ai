import {
  BIReport,
  FinancialRecord,
  GenerativeAnalysisBrief,
  Invoice,
  Port,
  Shipment,
  Vessel,
} from '@/src/types/maritime';
import { calculateOverdueDays, formatCompactUsd, formatNumber, formatUsd } from '@/src/utils/formatters';

export interface AISearchResult {
  intent: string;
  answerSummary: string;
  matchedVessels: Vessel[];
  matchedInvoices: Invoice[];
  matchedShipments: Shipment[];
  matchedFinancials: FinancialRecord[];
  referencedReports: BIReport[];
  mode: 'Synthetic Query Engine' | 'Gemini API';
}

export interface MaritimeDatasetSnapshot {
  vessels: Vessel[];
  invoices: Invoice[];
  shipments: Shipment[];
  financials: FinancialRecord[];
  ports: Port[];
  reports: BIReport[];
}

/**
 * Extension point for backend Gemini API proxy:
 * When server.ts exposes POST /api/ai/search, this service attempts the server route
 * if VITE_ENABLE_BACKEND_AI === 'true', falling back cleanly to the deterministic
 * client-side synthetic query resolver in Frontend MVP mode.
 */
export async function executeNaturalLanguageSearch(
  query: string,
  data: MaritimeDatasetSnapshot
): Promise<AISearchResult> {
  const q = query.trim().toLowerCase();

  // Optional backend Gemini hook (disabled in Frontend MVP unless explicitly configured)
  if (import.meta.env.VITE_ENABLE_BACKEND_AI === 'true') {
    try {
      const resp = await fetch('/api/ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      if (resp.ok) {
        return (await resp.json()) as AISearchResult;
      }
    } catch {
      // Fallback to local grounded synthetic query engine
    }
  }

  // 1. Overdue / unpaid / disputed invoices
  if (q.includes('overdue') || q.includes('unpaid') || q.includes('invoice') || q.includes('payable') || q.includes('disputed')) {
    const isOverdueQuery = q.includes('overdue') || q.includes('late');
    const isDisputedQuery = q.includes('disputed');
    const matchedInvoices = data.invoices.filter((inv) => {
      if (isOverdueQuery) return inv.status === 'Overdue';
      if (isDisputedQuery) return inv.status === 'Disputed';
      return inv.status !== 'Paid';
    });
    const totalExposure = matchedInvoices.reduce((sum, i) => sum + i.amountUsd, 0);
    const reports = data.reports.filter((r) => r.category === 'Compliance & Payables' || r.tags.includes('invoice'));

    return {
      intent: isOverdueQuery ? 'overdue_invoices' : 'open_invoices',
      answerSummary: `Found ${matchedInvoices.length} ${isOverdueQuery ? 'overdue' : isDisputedQuery ? 'disputed' : 'open'} vendor invoices totaling ${formatUsd(totalExposure)} across the current synthetic ledger.`,
      matchedVessels: [],
      matchedInvoices: matchedInvoices.sort((a, b) => calculateOverdueDays(b.dueDate, b.status) - calculateOverdueDays(a.dueDate, a.status)),
      matchedShipments: [],
      matchedFinancials: [],
      referencedReports: reports,
      mode: 'Synthetic Query Engine',
    };
  }

  // 2. Highest operating cost vessels or vessel maintenance/type queries
  if (q.includes('vessel') || q.includes('ship') || q.includes('opex') || q.includes('operating cost') || q.includes('maintenance') || q.includes('drydock') || q.includes('tanker')) {
    let matchedVessels = [...data.vessels];
    let intent = 'vessel_operating_costs';

    if (q.includes('maintenance') || q.includes('drydock') || q.includes('inspection')) {
      intent = 'vessel_maintenance';
      matchedVessels = matchedVessels.filter((v) => v.maintenanceStatus !== 'Up to Date' || v.operationalStatus === 'Maintenance');
    } else if (q.includes('tanker')) {
      intent = 'vessel_type_filter';
      matchedVessels = matchedVessels.filter((v) => v.type.toLowerCase().includes('tanker'));
    } else {
      matchedVessels = matchedVessels
        .sort((a, b) => b.specs.dailyOperatingCostUsd - a.specs.dailyOperatingCostUsd)
        .slice(0, 5);
    }

    const topVessel = matchedVessels[0];
    const reports = data.reports.filter((r) => r.category === 'Fleet Ops' || r.category === 'Financial');

    return {
      intent,
      answerSummary:
        intent === 'vessel_maintenance'
          ? `Identified ${matchedVessels.length} vessels requiring maintenance attention, drydock work, or scheduled class inspection.`
          : topVessel
            ? `Ranked top fleet vessels by daily operating expenditure. Highest daily OpEx is ${topVessel.name} (${topVessel.id}) at ${formatUsd(topVessel.specs.dailyOperatingCostUsd)}/day.`
            : 'No vessels matched your criteria.',
      matchedVessels,
      matchedInvoices: [],
      matchedShipments: [],
      matchedFinancials: [],
      referencedReports: reports,
      mode: 'Synthetic Query Engine',
    };
  }

  // 3. Delayed shipments or cargo / port queries
  if (q.includes('delay') || q.includes('shipment') || q.includes('cargo') || q.includes('late') || q.includes('port') || q.includes('transit')) {
    const isDelayedOnly = q.includes('delay') || q.includes('late');
    const matchedShipments = data.shipments.filter((s) => {
      if (isDelayedOnly) return s.status === 'Delayed';
      if (q.includes('transit')) return s.status === 'In Transit';
      return true;
    });
    const totalTons = matchedShipments.reduce((sum, s) => sum + s.weightMt, 0);
    const reports = data.reports.filter((r) => r.category === 'Cargo & Trade');

    return {
      intent: isDelayedOnly ? 'delayed_shipments' : 'cargo_logistics',
      answerSummary: isDelayedOnly
        ? `Located ${matchedShipments.length} delayed shipments representing ${formatNumber(totalTons)} MT of cargo currently impacted by port congestion, weather corridors, or technical checks.`
        : `Retrieved ${matchedShipments.length} cargo shipments totaling ${formatNumber(totalTons)} MT across active maritime trade routes.`,
      matchedVessels: [],
      matchedInvoices: [],
      matchedShipments,
      matchedFinancials: [],
      referencedReports: reports,
      mode: 'Synthetic Query Engine',
    };
  }

  // 4. Financial / Revenue / Profit / Quarter queries
  if (q.includes('revenue') || q.includes('profit') || q.includes('cost') || q.includes('q1') || q.includes('q2') || q.includes('q3') || q.includes('q4') || q.includes('financial')) {
    const quarterMatch = q.match(/\b(q[1-4])\b/i);
    const quarter = quarterMatch ? (quarterMatch[1].toUpperCase() as 'Q1' | 'Q2' | 'Q3' | 'Q4') : null;
    const matchedFinancials = quarter
      ? data.financials.filter((f) => f.quarter === quarter)
      : data.financials;

    const totalRev = matchedFinancials.reduce((s, r) => s + r.revenueUsd, 0);
    const totalProfit = matchedFinancials.reduce((s, r) => s + r.netProfitUsd, 0);
    const margin = totalRev > 0 ? ((totalProfit / totalRev) * 100).toFixed(1) : '0.0';
    const reports = data.reports.filter((r) => r.category === 'Financial');

    return {
      intent: 'financial_performance',
      answerSummary: `${quarter ? `${quarter} 2026` : 'YTD 2026'} synthetic ledger shows ${formatCompactUsd(totalRev)} in freight revenue and ${formatCompactUsd(totalProfit)} in net operating profit (${margin}% margin across ${matchedFinancials.length} months).`,
      matchedVessels: [],
      matchedInvoices: [],
      matchedShipments: [],
      matchedFinancials,
      referencedReports: reports,
      mode: 'Synthetic Query Engine',
    };
  }

  // Default fallback across entities
  const matchedVessels = data.vessels.filter(
    (v) => v.name.toLowerCase().includes(q) || v.id.toLowerCase().includes(q) || v.flag.toLowerCase().includes(q)
  );
  const matchedInvoices = data.invoices.filter(
    (i) => i.vendor.toLowerCase().includes(q) || i.invoiceNumber.toLowerCase().includes(q)
  );
  const matchedShipments = data.shipments.filter(
    (s) => s.id.toLowerCase().includes(q) || s.cargoType.toLowerCase().includes(q)
  );
  const matchedReports = data.reports.filter(
    (r) => r.title.toLowerCase().includes(q) || r.description.toLowerCase().includes(q) || r.tags.some((t) => q.includes(t))
  );

  const totalHits = matchedVessels.length + matchedInvoices.length + matchedShipments.length;
  return {
    intent: 'keyword_search',
    answerSummary:
      totalHits > 0
        ? `Matched ${totalHits} operational records and ${matchedReports.length} BI reports for "${query}".`
        : `No direct record matches found for "${query}". Try asking about overdue invoices, delayed shipments, highest operating cost vessels, or Q3 financial performance.`,
    matchedVessels,
    matchedInvoices,
    matchedShipments,
    matchedFinancials: [],
    referencedReports: matchedReports.length > 0 ? matchedReports : data.reports.slice(0, 2),
    mode: 'Synthetic Query Engine',
  };
}

/**
 * Generates an analytical trend brief grounded directly in the active synthetic dataset.
 * Architected to delegate to server-side Gemini API (/api/ai/analyze) when enabled.
 */
export async function generateTrendAnalysisBrief(
  focusArea: GenerativeAnalysisBrief['focusArea'],
  quarterFilter: 'All 2026' | 'Q1' | 'Q2' | 'Q3' | 'Q4',
  data: MaritimeDatasetSnapshot
): Promise<GenerativeAnalysisBrief> {
  if (import.meta.env.VITE_ENABLE_BACKEND_AI === 'true') {
    try {
      const resp = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ focusArea, quarterFilter }),
      });
      if (resp.ok) {
        return (await resp.json()) as GenerativeAnalysisBrief;
      }
    } catch {
      // Fallback cleanly to deterministic MVP synthesizer
    }
  }

  const scopedFinancials = quarterFilter === 'All 2026'
    ? data.financials
    : data.financials.filter((f) => f.quarter === quarterFilter);

  const dateRangeLabel =
    quarterFilter === 'All 2026'
      ? 'Jan 2026 – Nov 2026 (YTD Synthetic Ledger)'
      : `${quarterFilter} 2026 (${scopedFinancials.map((f) => f.periodLabel).join(', ')})`;

  const baseLimitations = [
    'All figures are computed from the local synthetic demonstration dataset and do not represent live commercial ERP or AIS feeds.',
    'Frontend MVP mode synthesizes structured findings deterministically from in-memory records; connect server-side Gemini API (/api/ai/analyze) for free-form LLM narrative generation.',
    'External macroeconomic indicators (bunker spot indices, freight forward curves) are excluded from the current scope.',
  ];

  if (focusArea === 'Financial Trends') {
    const rev = scopedFinancials.reduce((s, r) => s + r.revenueUsd, 0);
    const opex = scopedFinancials.reduce((s, r) => s + r.operatingCostsUsd, 0);
    const profit = scopedFinancials.reduce((s, r) => s + r.netProfitUsd, 0);
    const fuel = scopedFinancials.reduce((s, r) => s + r.fuelCostUsd, 0);
    const marginPct = rev > 0 ? ((profit / rev) * 100).toFixed(1) : '0.0';
    const fuelSharePct = opex > 0 ? ((fuel / opex) * 100).toFixed(1) : '0.0';
    const bestMonth = [...scopedFinancials].sort((a, b) => b.netProfitUsd - a.netProfitUsd)[0];
    const latestMonth = scopedFinancials[scopedFinancials.length - 1];

    return {
      focusArea,
      dateRangeLabel,
      generatedAt: new Date().toISOString(),
      modeLabel: 'Synthetic Grounded Brief · Gemini API Adapter Ready',
      executiveSummary: `Across ${dateRangeLabel}, cumulative synthetic freight revenue reached ${formatCompactUsd(rev)} against ${formatCompactUsd(opex)} in operating costs, generating ${formatCompactUsd(profit)} in net operating profit (${marginPct}% operating margin). Bunkering and fuel expenditure remained the single largest cost driver at ${fuelSharePct}% of total operating expense.`,
      keyFindings: [
        {
          title: 'Operating Margin Stability',
          metricValue: `${marginPct}% Net Margin`,
          narrative: `Net operating profit totaled ${formatCompactUsd(profit)} across ${scopedFinancials.length} monthly periods, peaking in ${bestMonth?.periodLabel ?? 'N/A'} (${formatCompactUsd(bestMonth?.netProfitUsd ?? 0)}).`,
        },
        {
          title: 'Fuel Cost Concentration',
          metricValue: `${fuelSharePct}% of OpEx`,
          narrative: `Total fuel spend of ${formatCompactUsd(fuel)} outpaced port charges and crew payroll combined, highlighting sensitivity to marine gasoil variance.`,
        },
        {
          title: 'Latest Period Trajectory',
          metricValue: latestMonth ? formatCompactUsd(latestMonth.netProfitUsd) : '$0',
          narrative: latestMonth
            ? `${latestMonth.periodLabel} recorded ${formatCompactUsd(latestMonth.revenueUsd)} revenue across ${latestMonth.voyagesCompleted} completed voyages with elevated maintenance allocation (${formatCompactUsd(latestMonth.maintenanceCostUsd)}).`
            : 'No monthly period records in selected scope.',
        },
      ],
      evidenceRecords: scopedFinancials.slice(-4).map((f) => ({
        referenceId: f.id,
        label: `${f.periodLabel} Ledger`,
        detail: `Revenue ${formatCompactUsd(f.revenueUsd)} · OpEx ${formatCompactUsd(f.operatingCostsUsd)} · Net Profit ${formatCompactUsd(f.netProfitUsd)}`,
      })),
      limitations: baseLimitations,
    };
  }

  if (focusArea === 'Vessel Performance') {
    const sortedByOpex = [...data.vessels].sort((a, b) => b.specs.dailyOperatingCostUsd - a.specs.dailyOperatingCostUsd);
    const avgDailyOpex = data.vessels.reduce((s, v) => s + v.specs.dailyOperatingCostUsd, 0) / Math.max(1, data.vessels.length);
    const maintAttention = data.vessels.filter((v) => v.maintenanceStatus !== 'Up to Date');
    const activeCount = data.vessels.filter((v) => v.operationalStatus === 'Active').length;

    return {
      focusArea,
      dateRangeLabel,
      generatedAt: new Date().toISOString(),
      modeLabel: 'Synthetic Grounded Brief · Gemini API Adapter Ready',
      executiveSummary: `The synthetic fleet comprises ${data.vessels.length} vessels (${activeCount} currently active at sea), averaging ${formatUsd(Math.round(avgDailyOpex))}/day in baseline daily operating cost. ${maintAttention.length} vessels carry upcoming, overdue, or active drydock maintenance flags requiring capacity scheduling coordination.`,
      keyFindings: [
        {
          title: 'Highest Daily Cost Assets',
          metricValue: `${formatUsd(sortedByOpex[0]?.specs.dailyOperatingCostUsd ?? 0)}/day peak`,
          narrative: `${sortedByOpex[0]?.name} (${sortedByOpex[0]?.type}) and ${sortedByOpex[1]?.name} lead daily fleet expenditure due to specialized LNG/ULCV propulsion requirements.`,
        },
        {
          title: 'Maintenance & Class Exposure',
          metricValue: `${maintAttention.length} of ${data.vessels.length} vessels`,
          narrative: `${maintAttention.map((v) => v.name).slice(0, 3).join(', ')} require drydock completion, class inspection, or upcoming maintenance windows.`,
        },
        {
          title: 'Active Fleet Availability',
          metricValue: `${Math.round((activeCount / Math.max(1, data.vessels.length)) * 100)}% Active`,
          narrative: `${activeCount} vessels are currently executing active voyages while remaining units are berthed, in drydock, or laid up.`,
        },
      ],
      evidenceRecords: sortedByOpex.slice(0, 4).map((v) => ({
        referenceId: v.id,
        label: `${v.name} (${v.type})`,
        detail: `${formatUsd(v.specs.dailyOperatingCostUsd)}/day OpEx · Status: ${v.operationalStatus} · Maintenance: ${v.maintenanceStatus}`,
      })),
      limitations: baseLimitations,
    };
  }

  if (focusArea === 'Cargo Flows') {
    const delayed = data.shipments.filter((s) => s.status === 'Delayed');
    const totalMt = data.shipments.reduce((s, sh) => s + sh.weightMt, 0);
    const totalRev = data.shipments.reduce((s, sh) => s + sh.freightRevenueUsd, 0);
    const elevatedPorts = data.ports.filter((p) => p.congestionIndex === 'Elevated');

    return {
      focusArea,
      dateRangeLabel,
      generatedAt: new Date().toISOString(),
      modeLabel: 'Synthetic Grounded Brief · Gemini API Adapter Ready',
      executiveSummary: `Across ${data.shipments.length} tracked synthetic shipments totaling ${formatNumber(totalMt)} MT (${formatCompactUsd(totalRev)} contracted freight revenue), ${delayed.length} active voyages are experiencing schedule delays concentrated around elevated-congestion hubs (${elevatedPorts.map((p) => p.code).join(', ')}).`,
      keyFindings: [
        {
          title: 'Schedule Disruption Rate',
          metricValue: `${delayed.length} Delayed Voyages`,
          narrative: `Delayed shipments represent ${Math.round((delayed.length / Math.max(1, data.shipments.length)) * 100)}% of tracked manifests, primarily tied to berth backlogs and winter weather corridors.`,
        },
        {
          title: 'Port Congestion Bottlenecks',
          metricValue: `${elevatedPorts.length} Elevated Hubs`,
          narrative: `${elevatedPorts.map((p) => `${p.name} (${p.avgTurnaroundHours}h avg)`).join('; ')} show the longest average turnaround dwell times.`,
        },
        {
          title: 'Total Cargo Throughput',
          metricValue: `${formatNumber(totalMt)} MT`,
          narrative: `Bulk agricultural/fertilizer volumes and high-value containerized machinery form the core tonnage base across Asia-Europe and Trans-Pacific lanes.`,
        },
      ],
      evidenceRecords: delayed.slice(0, 4).map((s) => ({
        referenceId: s.id,
        label: `${s.cargoType}`,
        detail: `${formatNumber(s.weightMt)} MT · Expected ${s.expectedArrival} · ${s.delayReason ?? 'Schedule variance'}`,
      })),
      limitations: baseLimitations,
    };
  }

  // Invoice Workflows
  const overdue = data.invoices.filter((i) => i.status === 'Overdue');
  const disputed = data.invoices.filter((i) => i.status === 'Disputed');
  const pending = data.invoices.filter((i) => i.status === 'Pending');
  const overdueTotal = overdue.reduce((s, i) => s + i.amountUsd, 0);
  const openTotal = [...overdue, ...disputed, ...pending].reduce((s, i) => s + i.amountUsd, 0);

  return {
    focusArea,
    dateRangeLabel,
    generatedAt: new Date().toISOString(),
    modeLabel: 'Synthetic Grounded Brief · Gemini API Adapter Ready',
    executiveSummary: `Open accounts payable exposure currently stands at ${formatCompactUsd(openTotal)} across ${overdue.length + pending.length + disputed.length} unsettled invoices. Overdue payables account for ${formatCompactUsd(overdueTotal)} (${overdue.length} invoices), led by drydock maintenance and bunkering settlements.`,
    keyFindings: [
      {
        title: 'Overdue Payables Concentration',
        metricValue: formatCompactUsd(overdueTotal),
        narrative: `${overdue.length} invoices have passed their net settlement date, creating immediate working-capital and vendor-hold priority.`,
      },
      {
        title: 'Disputed Quality Variances',
        metricValue: `${disputed.length} Disputed Invoice${disputed.length === 1 ? '' : 's'}`,
        narrative: disputed.length > 0
          ? `${disputed[0].invoiceNumber} (${disputed[0].vendor}, ${formatUsd(disputed[0].amountUsd)}) is held for specification reconciliation.`
          : 'No active disputed invoices.',
      },
      {
        title: 'Pending Scheduled Settlements',
        metricValue: `${pending.length} Upcoming`,
        narrative: `${pending.length} invoices totaling ${formatCompactUsd(pending.reduce((s, i) => s + i.amountUsd, 0))} remain within net terms.`,
      },
    ],
    evidenceRecords: [...overdue, ...disputed].slice(0, 4).map((inv) => ({
      referenceId: inv.invoiceNumber,
      label: `${inv.vendor} (${inv.status})`,
      detail: `${formatUsd(inv.amountUsd)} · Due ${inv.dueDate} (${calculateOverdueDays(inv.dueDate, inv.status)}d overdue)`,
    })),
    limitations: baseLimitations,
  };
}

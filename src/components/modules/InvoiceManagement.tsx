import React, { useMemo, useState } from 'react';
import { Check, Download, History, Plus, Search, Trash2 } from 'lucide-react';
import { Modal } from '@/src/components/common/Modal';
import { SlideDrawer } from '@/src/components/common/SlideDrawer';
import { StatusText } from '@/src/components/common/StatusText';
import { useMaritime } from '@/src/context/MaritimeContext';
import { downloadCsvFile } from '@/src/services/csvService';
import { Invoice, InvoiceCategory, InvoiceStatus } from '@/src/types/maritime';
import { calculateOverdueDays, formatCompactUsd, formatTimestamp, formatUsd } from '@/src/utils/formatters';

const CATEGORIES: InvoiceCategory[] = [
  'Bunkering & Fuel',
  'Port Dues & Pilotage',
  'Vessel Maintenance',
  'Crew & Provisions',
  'Stevedoring & Cargo',
];

export const InvoiceManagement: React.FC = () => {
  const { state, currentUser, addInvoice, markInvoicePaid, deleteInvoice, can } = useMaritime();
  const [statusFilter, setStatusFilter] = useState<'All' | InvoiceStatus>('All');
  const [search, setSearch] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Create form state
  const [invNum, setInvNum] = useState('');
  const [vendor, setVendor] = useState('');
  const [vesselId, setVesselId] = useState(state.vessels[0]?.id ?? 'VSL-101');
  const [category, setCategory] = useState<InvoiceCategory>('Bunkering & Fuel');
  const [amountUsd, setAmountUsd] = useState('145000');
  const [issueDate, setIssueDate] = useState('2026-11-15');
  const [dueDate, setDueDate] = useState('2026-12-15');
  const [status, setStatus] = useState<InvoiceStatus>('Pending');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.invoices
      .filter((inv) => {
        if (statusFilter !== 'All' && inv.status !== statusFilter) return false;
        if (
          q &&
          !inv.invoiceNumber.toLowerCase().includes(q) &&
          !inv.vendor.toLowerCase().includes(q) &&
          !inv.category.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => calculateOverdueDays(b.dueDate, b.status) - calculateOverdueDays(a.dueDate, a.status));
  }, [search, state.invoices, statusFilter]);

  const summary = useMemo(() => {
    const overdue = state.invoices.filter((i) => i.status === 'Overdue');
    const pending = state.invoices.filter((i) => i.status === 'Pending');
    const disputed = state.invoices.filter((i) => i.status === 'Disputed');
    const paid = state.invoices.filter((i) => i.status === 'Paid');
    return {
      overdueUsd: overdue.reduce((s, i) => s + i.amountUsd, 0),
      overdueCount: overdue.length,
      pendingUsd: pending.reduce((s, i) => s + i.amountUsd, 0),
      pendingCount: pending.length,
      disputedUsd: disputed.reduce((s, i) => s + i.amountUsd, 0),
      disputedCount: disputed.length,
      paidUsd: paid.reduce((s, i) => s + i.amountUsd, 0),
      paidCount: paid.length,
    };
  }, [state.invoices]);

  const openCreateModal = () => {
    setInvNum(`INV-2026-${Math.floor(4200 + Math.random() * 700)}`);
    setVendor('');
    setVesselId(state.vessels[0]?.id ?? 'VSL-101');
    setCategory('Bunkering & Fuel');
    setAmountUsd('168000');
    setIssueDate('2026-11-20');
    setDueDate('2026-12-20');
    setStatus('Pending');
    setModalOpen(true);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    addInvoice({
      id: `INV-REC-${Date.now()}`,
      invoiceNumber: invNum.trim(),
      vendor: vendor.trim(),
      vesselId,
      category,
      amountUsd: Number(amountUsd) || 0,
      issueDate,
      dueDate,
      paidDate: status === 'Paid' ? issueDate : null,
      status,
      history: [
        {
          timestamp: new Date().toISOString(),
          action: 'Invoice Logged',
          actor: currentUser.name,
        },
      ],
      updatedAt: new Date().toISOString(),
    });
    setModalOpen(false);
  };

  const handleExport = () => {
    downloadCsvFile(
      'oceanic_invoices_2026.csv',
      ['Invoice Number', 'Vendor', 'Vessel ID', 'Category', 'Amount USD', 'Issue Date', 'Due Date', 'Status', 'Overdue Days'],
      filtered.map((i) => [
        i.invoiceNumber,
        i.vendor,
        i.vesselId,
        i.category,
        i.amountUsd,
        i.issueDate,
        i.dueDate,
        i.status,
        calculateOverdueDays(i.dueDate, i.status),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-[#102F3B]">Vendor Invoices &amp; Accounts Payable</h2>
          <p className="mt-0.5 text-xs text-[#4A6873]">
            Track bunkering, port dues, drydock maintenance, and settlement history
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {can('invoices', 'export') && (
            <button
              type="button"
              onClick={handleExport}
              className="ocean-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#087F83]" />
              <span>Export CSV</span>
            </button>
          )}
          {can('invoices', 'create') && (
            <button
              type="button"
              onClick={openCreateModal}
              className="ocean-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Log Invoice</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip with Amber Overdue Highlights */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#F59E0B]/35 bg-amber-50/45 p-5">
          <div className="text-xs font-medium text-[#B45309]">Overdue Exposure</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#D97706] tabular-nums">
            {formatCompactUsd(summary.overdueUsd)}
          </div>
          <div className="mt-1 text-xs text-[#B45309] tabular-nums">{summary.overdueCount} invoices past due</div>
        </div>
        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Pending Net Terms</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#F59E0B] tabular-nums">
            {formatCompactUsd(summary.pendingUsd)}
          </div>
          <div className="mt-1 text-xs text-[#4A6873] tabular-nums">{summary.pendingCount} scheduled payments</div>
        </div>
        <div className="ocean-card p-5">
          <div className="text-xs font-medium text-[#4A6873]">Disputed Hold</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#102F3B] tabular-nums">
            {formatCompactUsd(summary.disputedUsd)}
          </div>
          <div className="mt-1 text-xs text-[#4A6873] tabular-nums">{summary.disputedCount} under vendor review</div>
        </div>
        <div className="ocean-mist-surface rounded-2xl p-5">
          <div className="text-xs font-medium text-[#063F40]">Settled Payables</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#16A085] tabular-nums">
            {formatCompactUsd(summary.paidUsd)}
          </div>
          <div className="mt-1 text-xs text-[#087F83] tabular-nums">{summary.paidCount} settled invoices</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="ocean-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#D9E6E5] bg-[#F3F7F7] p-1">
          {(['All', 'Overdue', 'Pending', 'Disputed', 'Paid'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === st ? 'bg-[#063F40] text-white shadow-xs' : 'text-[#4A6873] hover:text-[#102F3B]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#087F83]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice number, vendor, or category..."
            className="w-full rounded-lg border border-[#D9E6E5] bg-[#F3F7F7] py-2 pr-3 pl-9 text-xs text-[#102F3B] focus:border-[#087F83] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Invoices Table */}
      <div className="ocean-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                <th className="px-5 py-3 font-medium">Invoice Number</th>
                <th className="px-3 py-3 font-medium">Vendor</th>
                <th className="px-3 py-3 font-medium">Vessel</th>
                <th className="px-3 py-3 font-medium">Category</th>
                <th className="px-3 py-3 text-right font-medium">Amount</th>
                <th className="px-3 py-3 font-medium">Due Date</th>
                <th className="px-3 py-3 text-right font-medium">Overdue Days</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8F4F2]">
              {filtered.map((inv) => {
                const overdueDays = calculateOverdueDays(inv.dueDate, inv.status);
                const vessel = state.vessels.find((v) => v.id === inv.vesselId);
                return (
                  <tr key={inv.id} className="transition-colors hover:bg-[#F3F7F7]">
                    <td className="px-5 py-3 font-mono font-medium text-[#063F40]">{inv.invoiceNumber}</td>
                    <td className="px-3 py-3 font-medium text-[#102F3B]">{inv.vendor}</td>
                    <td className="px-3 py-3 text-[#4A6873]">{vessel?.name ?? inv.vesselId}</td>
                    <td className="px-3 py-3 text-[#4A6873]">{inv.category}</td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-[#102F3B] tabular-nums">
                      {formatUsd(inv.amountUsd)}
                    </td>
                    <td className="px-3 py-3 font-mono text-[#4A6873] tabular-nums">{inv.dueDate}</td>
                    <td
                      className={`px-3 py-3 text-right font-mono tabular-nums ${
                        overdueDays > 0 ? 'font-semibold text-[#D97706]' : 'text-slate-400'
                      }`}
                    >
                      {overdueDays > 0 ? `${overdueDays}d` : '—'}
                    </td>
                    <td className="px-3 py-3">
                      <StatusText status={inv.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {inv.status !== 'Paid' && can('invoices', 'edit') && (
                          <button
                            type="button"
                            onClick={() => markInvoicePaid(inv.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#16A085]/35 bg-[#E8F4F2] px-2.5 py-1 text-[11px] font-medium text-[#063F40] hover:bg-[#16A085] hover:text-white whitespace-nowrap transition-colors"
                            title="Mark invoice as Paid"
                          >
                            <Check className="h-3 w-3" />
                            <span>Mark Paid</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedInvoice(inv)}
                          className="rounded p-1.5 text-[#4A6873] hover:bg-[#E8F4F2] hover:text-[#087F83]"
                          title="View invoice workflow history"
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>
                        {can('invoices', 'delete') && (
                          <button
                            type="button"
                            onClick={() => deleteInvoice(inv.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#B91C1C]"
                            title="Delete invoice"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* History SlideDrawer */}
      <SlideDrawer
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={selectedInvoice ? selectedInvoice.invoiceNumber : ''}
        subtitle={selectedInvoice ? `${selectedInvoice.vendor} · ${selectedInvoice.category}` : ''}
      >
        {selectedInvoice && (
          <div className="space-y-6 text-xs">
            <div className="ocean-mist-surface grid grid-cols-2 gap-4 rounded-xl p-4">
              <div>
                <div className="text-[#4A6873]">Invoice Amount</div>
                <div className="mt-1 font-mono text-lg font-semibold text-[#102F3B] tabular-nums">
                  {formatUsd(selectedInvoice.amountUsd)}
                </div>
              </div>
              <div>
                <div className="text-[#4A6873]">Payment Status</div>
                <div className="mt-1">
                  <StatusText status={selectedInvoice.status} />
                </div>
              </div>
              <div>
                <div className="text-[#4A6873]">Issue Date</div>
                <div className="mt-1 font-mono text-[#102F3B]">{selectedInvoice.issueDate}</div>
              </div>
              <div>
                <div className="text-[#4A6873]">Due Date</div>
                <div className="mt-1 font-mono text-[#102F3B]">{selectedInvoice.dueDate}</div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#102F3B]">Workflow &amp; Settlement History</h3>
              <ul className="mt-3 divide-y divide-[#E8F4F2] border-y border-[#D9E6E5]">
                {selectedInvoice.history.map((item, idx) => (
                  <li key={idx} className="py-3">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#102F3B]">{item.action}</span>
                      <span className="font-mono text-[11px] text-[#4A6873]">{formatTimestamp(item.timestamp)}</span>
                    </div>
                    <div className="mt-0.5 text-[#4A6873]">Actor: {item.actor}</div>
                    {item.note && <div className="mt-1 text-[#102F3B]">{item.note}</div>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </SlideDrawer>

      {/* Create Invoice Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log Vendor Invoice"
        subtitle="Creates a payable record in the synthetic Accounts Payable workflow"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#102F3B]">Invoice Number</label>
              <input
                type="text"
                required
                value={invNum}
                onChange={(e) => setInvNum(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Amount (USD)</label>
              <input
                type="number"
                required
                min={1}
                value={amountUsd}
                onChange={(e) => setAmountUsd(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-medium text-[#102F3B]">Vendor Name</label>
              <input
                type="text"
                required
                placeholder="e.g. World Fuel Services"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Vessel</label>
              <select
                value={vesselId}
                onChange={(e) => setVesselId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2"
              >
                {state.vessels.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.id})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as InvoiceCategory)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Issue Date</label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Due Date</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-medium text-[#102F3B]">Initial Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2"
              >
                <option value="Pending">Pending</option>
                <option value="Overdue">Overdue</option>
                <option value="Disputed">Disputed</option>
                <option value="Paid">Paid</option>
              </select>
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
              Create Invoice
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Anchor, Download, Edit3, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { Modal } from '@/src/components/common/Modal';
import { SlideDrawer } from '@/src/components/common/SlideDrawer';
import { StatusText } from '@/src/components/common/StatusText';
import { useMaritime } from '@/src/context/MaritimeContext';
import { downloadCsvFile } from '@/src/services/csvService';
import { Shipment, ShipmentStatus } from '@/src/types/maritime';
import { calculateDelayHours, formatNumber, formatUsd } from '@/src/utils/formatters';

const STATUSES: ShipmentStatus[] = ['Scheduled', 'In Transit', 'At Port', 'Delayed', 'Delivered'];

export const CargoLogistics: React.FC = () => {
  const { state, addShipment, updateShipment, deleteShipment, can } = useMaritime();
  const [statusFilter, setStatusFilter] = useState<'All' | ShipmentStatus>('All');
  const [search, setSearch] = useState('');
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);
  const [trackedShipmentId, setTrackedShipmentId] = useState<string>(state.shipments[0]?.id ?? '');
  const [editingShipment, setEditingShipment] = useState<Shipment | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  // Form state
  const [id, setId] = useState('');
  const [vesselId, setVesselId] = useState(state.vessels[0]?.id ?? 'VSL-101');
  const [originPortId, setOriginPortId] = useState('PRT-SHA');
  const [destinationPortId, setDestinationPortId] = useState('PRT-RTM');
  const [cargoType, setCargoType] = useState('Containerized Machinery');
  const [weightMt, setWeightMt] = useState('68000');
  const [departureDate, setDepartureDate] = useState('2026-11-28');
  const [expectedArrival, setExpectedArrival] = useState('2026-12-18');
  const [actualArrival, setActualArrival] = useState('');
  const [status, setStatus] = useState<ShipmentStatus>('Scheduled');
  const [freightRevenueUsd, setFreightRevenueUsd] = useState('2150000');
  const [delayReason, setDelayReason] = useState('');

  const portMap = useMemo(() => new Map(state.ports.map((p) => [p.id, p])), [state.ports]);
  const vesselMap = useMemo(() => new Map(state.vessels.map((v) => [v.id, v])), [state.vessels]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.shipments.filter((s) => {
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      const vesselName = vesselMap.get(s.vesselId)?.name.toLowerCase() ?? '';
      const originName = portMap.get(s.originPortId)?.name.toLowerCase() ?? '';
      const destName = portMap.get(s.destinationPortId)?.name.toLowerCase() ?? '';
      if (
        q &&
        !s.id.toLowerCase().includes(q) &&
        !s.cargoType.toLowerCase().includes(q) &&
        !vesselName.includes(q) &&
        !originName.includes(q) &&
        !destName.includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [portMap, search, state.shipments, statusFilter, vesselMap]);

  const activeRouteShipment = useMemo(
    () => filtered.find((s) => s.id === trackedShipmentId) ?? filtered[0] ?? state.shipments[0] ?? null,
    [filtered, state.shipments, trackedShipmentId]
  );

  const openCreateModal = () => {
    setEditingShipment(null);
    setId(`SHP-2026-${Math.floor(110 + Math.random() * 880)}`);
    setVesselId(state.vessels[0]?.id ?? 'VSL-101');
    setOriginPortId('PRT-SIN');
    setDestinationPortId('PRT-RTM');
    setCargoType('Containerized Industrial Equipment');
    setWeightMt('74000');
    setDepartureDate('2026-11-29');
    setExpectedArrival('2026-12-20');
    setActualArrival('');
    setStatus('Scheduled');
    setFreightRevenueUsd('2380000');
    setDelayReason('');
    setFormOpen(true);
  };

  const openEditModal = (s: Shipment) => {
    setEditingShipment(s);
    setId(s.id);
    setVesselId(s.vesselId);
    setOriginPortId(s.originPortId);
    setDestinationPortId(s.destinationPortId);
    setCargoType(s.cargoType);
    setWeightMt(String(s.weightMt));
    setDepartureDate(s.departureDate);
    setExpectedArrival(s.expectedArrival);
    setActualArrival(s.actualArrival ?? '');
    setStatus(s.status);
    setFreightRevenueUsd(String(s.freightRevenueUsd));
    setDelayReason(s.delayReason ?? '');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Shipment = {
      id: id.trim(),
      vesselId,
      originPortId,
      destinationPortId,
      cargoType: cargoType.trim(),
      weightMt: Number(weightMt) || 10000,
      departureDate,
      expectedArrival,
      actualArrival: actualArrival.trim() ? actualArrival.trim() : null,
      status,
      freightRevenueUsd: Number(freightRevenueUsd) || 1000000,
      delayReason: delayReason.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    if (editingShipment) {
      updateShipment(payload);
      if (selectedShipment?.id === payload.id) setSelectedShipment(payload);
    } else {
      addShipment(payload);
      setTrackedShipmentId(payload.id);
    }
    setFormOpen(false);
  };

  const handleExport = () => {
    downloadCsvFile(
      'oceanic_cargo_logistics_2026.csv',
      ['Shipment ID', 'Vessel', 'Origin Port', 'Destination Port', 'Cargo Type', 'Weight MT', 'Departure', 'Expected Arrival', 'Actual Arrival', 'Status'],
      filtered.map((s) => [
        s.id,
        vesselMap.get(s.vesselId)?.name ?? s.vesselId,
        portMap.get(s.originPortId)?.name ?? s.originPortId,
        portMap.get(s.destinationPortId)?.name ?? s.destinationPortId,
        s.cargoType,
        s.weightMt,
        s.departureDate,
        s.expectedArrival,
        s.actualArrival ?? '',
        s.status,
      ])
    );
  };

  const selectedManifest = selectedShipment
    ? state.cargoManifests.find((c) => c.shipmentId === selectedShipment.id)
    : undefined;

  const routeProgress =
    activeRouteShipment?.status === 'Delivered'
      ? 100
      : activeRouteShipment?.status === 'At Port'
        ? 92
        : activeRouteShipment?.status === 'In Transit'
          ? 62
          : activeRouteShipment?.status === 'Delayed'
            ? 74
            : 14;

  return (
    <div className="space-y-6">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-[#102F3B]">Cargo Logistics &amp; Corridor Tracking</h2>
          <p className="mt-0.5 text-xs text-[#4A6873]">
            {filtered.length} manifests · {formatNumber(filtered.reduce((s, x) => s + x.weightMt, 0))} MT total cargo weight
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {can('cargo', 'export') && (
            <button
              type="button"
              onClick={handleExport}
              className="ocean-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#087F83]" />
              <span>Export CSV</span>
            </button>
          )}
          {can('cargo', 'create') && (
            <button
              type="button"
              onClick={openCreateModal}
              className="ocean-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Shipment</span>
            </button>
          )}
        </div>
      </div>

      {/* Shipment Corridor Route Visualization */}
      {activeRouteShipment && (
        <div className="relative overflow-hidden rounded-2xl border border-[#087F83]/30 bg-[#063F40] text-white shadow-sm">
          <img
            src="/src/assets/images/ocean_aerial_corridor_1795792714808.jpg"
            alt="Ocean shipping corridor aerial backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
          <div className="relative z-10 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[11px] text-[#20B9B0]">
                  Corridor Route Visualization · {activeRouteShipment.id} · Synthetic Schedule
                </div>
                <h3 className="mt-1 text-base font-bold text-white">
                  {activeRouteShipment.cargoType} ({formatNumber(activeRouteShipment.weightMt)} MT)
                </h3>
                <div className="mt-0.5 text-xs text-[#E8F4F2]/80">
                  Assigned Vessel: {vesselMap.get(activeRouteShipment.vesselId)?.name ?? activeRouteShipment.vesselId}
                </div>
              </div>
              <StatusText status={activeRouteShipment.status} />
            </div>

            {/* Route Progress Bar */}
            <div className="ocean-glass-panel mt-5 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs">
                <div>
                  <div className="text-[10px] text-[#20B9B0]">Origin Hub</div>
                  <div className="font-semibold text-white">
                    {portMap.get(activeRouteShipment.originPortId)?.name} ({portMap.get(activeRouteShipment.originPortId)?.code})
                  </div>
                  <div className="font-mono text-[11px] text-[#E8F4F2]/75">Dep: {activeRouteShipment.departureDate}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-[#20B9B0]">Destination Hub</div>
                  <div className="font-semibold text-white">
                    {portMap.get(activeRouteShipment.destinationPortId)?.name} ({portMap.get(activeRouteShipment.destinationPortId)?.code})
                  </div>
                  <div className="font-mono text-[11px] text-[#E8F4F2]/75">
                    ETA: {activeRouteShipment.actualArrival ?? activeRouteShipment.expectedArrival}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-3">
                <Anchor className="h-3.5 w-3.5 shrink-0 text-[#20B9B0]" />
                <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-white/15">
                  <div
                    className={`h-full rounded-full transition-all ${
                      activeRouteShipment.status === 'Delayed' ? 'bg-[#F59E0B]' : 'bg-[#20B9B0]'
                    }`}
                    style={{ width: `${routeProgress}%` }}
                  />
                </div>
                <span className="font-mono text-[11px] text-[#E8F4F2] tabular-nums">{routeProgress}%</span>
              </div>

              {activeRouteShipment.delayReason && (
                <div className="mt-2.5 text-xs text-amber-200">
                  Exception Note: {activeRouteShipment.delayReason}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="ocean-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#D9E6E5] bg-[#F3F7F7] p-1">
          {(['All', ...STATUSES] as const).map((st) => (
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
            placeholder="Search shipment ID, cargo, vessel, or port..."
            className="w-full rounded-lg border border-[#D9E6E5] bg-[#F3F7F7] py-2 pr-3 pl-9 text-xs text-[#102F3B] focus:border-[#087F83] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="ocean-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                <th className="px-5 py-3 font-medium">Shipment ID</th>
                <th className="px-3 py-3 font-medium">Vessel</th>
                <th className="px-3 py-3 font-medium">Corridor (Origin → Dest)</th>
                <th className="px-3 py-3 font-medium">Cargo Type</th>
                <th className="px-3 py-3 text-right font-medium">Weight (MT)</th>
                <th className="px-3 py-3 font-medium">Departure</th>
                <th className="px-3 py-3 font-medium">ETA / Actual</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8F4F2]">
              {filtered.map((s) => {
                const origin = portMap.get(s.originPortId);
                const dest = portMap.get(s.destinationPortId);
                const vessel = vesselMap.get(s.vesselId);
                const delayHours = calculateDelayHours(s.expectedArrival, s.actualArrival, s.status);
                const isTracked = activeRouteShipment?.id === s.id;
                return (
                  <tr
                    key={s.id}
                    onClick={() => setTrackedShipmentId(s.id)}
                    className={`cursor-pointer transition-colors ${
                      isTracked ? 'bg-[#E8F4F2]/60' : 'hover:bg-[#F3F7F7]'
                    }`}
                  >
                    <td className="px-5 py-3 font-mono font-medium text-[#063F40]">{s.id}</td>
                    <td className="px-3 py-3 font-medium text-[#102F3B]">{vessel?.name ?? s.vesselId}</td>
                    <td className="px-3 py-3 text-[#4A6873]">
                      <span>{origin?.code ?? s.originPortId}</span>
                      <span className="mx-1.5 text-[#087F83]">→</span>
                      <span>{dest?.code ?? s.destinationPortId}</span>
                    </td>
                    <td className="px-3 py-3 text-[#4A6873]">{s.cargoType}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{formatNumber(s.weightMt)}</td>
                    <td className="px-3 py-3 font-mono text-[#4A6873] tabular-nums">{s.departureDate}</td>
                    <td className="px-3 py-3 font-mono tabular-nums">
                      <div className="text-[#102F3B]">{s.actualArrival ?? s.expectedArrival}</div>
                      {delayHours > 0 && (
                        <div className="text-[11px] font-medium text-[#D97706]">+{delayHours}h behind ETA</div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <StatusText status={s.status} />
                    </td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedShipment(s)}
                          className="rounded p-1.5 text-[#4A6873] hover:bg-[#E8F4F2] hover:text-[#087F83]"
                          title="Inspect cargo manifest"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {can('cargo', 'edit') && (
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            className="rounded p-1.5 text-[#4A6873] hover:bg-[#E8F4F2] hover:text-[#063F40]"
                            title="Edit shipment"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {can('cargo', 'delete') && (
                          <button
                            type="button"
                            onClick={() => deleteShipment(s.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#B91C1C]"
                            title="Delete shipment"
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

      {/* Manifest SlideDrawer */}
      <SlideDrawer
        open={Boolean(selectedShipment)}
        onClose={() => setSelectedShipment(null)}
        title={selectedShipment ? `${selectedShipment.id} Manifest` : ''}
        subtitle={selectedShipment ? selectedShipment.cargoType : ''}
      >
        {selectedShipment && (
          <div className="space-y-6 text-xs">
            <div className="ocean-mist-surface grid grid-cols-2 gap-4 rounded-xl p-4">
              <div>
                <div className="text-[#4A6873]">Origin Port</div>
                <div className="mt-1 font-medium text-[#102F3B]">
                  {portMap.get(selectedShipment.originPortId)?.name}
                </div>
              </div>
              <div>
                <div className="text-[#4A6873]">Destination Port</div>
                <div className="mt-1 font-medium text-[#102F3B]">
                  {portMap.get(selectedShipment.destinationPortId)?.name}
                </div>
              </div>
              <div>
                <div className="text-[#4A6873]">Contracted Freight</div>
                <div className="mt-1 font-mono font-semibold text-[#102F3B] tabular-nums">
                  {formatUsd(selectedShipment.freightRevenueUsd)}
                </div>
              </div>
              <div>
                <div className="text-[#4A6873]">Status</div>
                <div className="mt-1">
                  <StatusText status={selectedShipment.status} />
                </div>
              </div>
            </div>

            {selectedShipment.delayReason && (
              <div className="rounded-xl border border-[#F59E0B]/40 bg-amber-50/70 p-3.5 text-[#B45309]">
                <div className="font-semibold">Recorded Delay Attribution</div>
                <p className="mt-1">{selectedShipment.delayReason}</p>
              </div>
            )}

            <dl className="divide-y divide-[#E8F4F2] border-y border-[#D9E6E5]">
              {[
                ['Assigned Vessel', vesselMap.get(selectedShipment.vesselId)?.name ?? selectedShipment.vesselId],
                ['Departure Date', selectedShipment.departureDate],
                ['Expected Arrival', selectedShipment.expectedArrival],
                ['Actual Arrival', selectedShipment.actualArrival ?? 'Pending arrival'],
                ['Cargo Weight', `${formatNumber(selectedShipment.weightMt)} MT`],
                ['HS Customs Code', selectedManifest?.hsCode ?? '8479.89'],
                ['Cargo Volume', `${formatNumber(selectedManifest?.volumeCbm ?? Math.round(selectedShipment.weightMt * 1.3))} CBM`],
                ['Hazardous Classification', selectedManifest?.hazardous ? 'IMDG Regulated' : 'Standard Non-Hazmat'],
                ['Temperature Control', selectedManifest?.temperatureControlled ? 'Active Cryo / Reefer' : 'Ambient'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between py-2.5">
                  <dt className="text-[#4A6873]">{k}</dt>
                  <dd className="font-mono font-medium text-[#102F3B]">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </SlideDrawer>

      {/* Create/Edit Shipment Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingShipment ? `Update ${editingShipment.id}` : 'Schedule New Shipment'}
        subtitle="Voyage schedule and cargo manifest entry"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#102F3B]">Shipment ID</label>
              <input
                type="text"
                required
                disabled={Boolean(editingShipment)}
                value={id}
                onChange={(e) => setId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono disabled:bg-[#F3F7F7]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Assigned Vessel</label>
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
              <label className="block font-medium text-[#102F3B]">Origin Port</label>
              <select
                value={originPortId}
                onChange={(e) => setOriginPortId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2"
              >
                {state.ports.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Destination Port</label>
              <select
                value={destinationPortId}
                onChange={(e) => setDestinationPortId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2"
              >
                {state.ports.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block font-medium text-[#102F3B]">Cargo Description</label>
              <input
                type="text"
                required
                value={cargoType}
                onChange={(e) => setCargoType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Weight (MT)</label>
              <input
                type="number"
                required
                min={100}
                value={weightMt}
                onChange={(e) => setWeightMt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Freight Revenue (USD)</label>
              <input
                type="number"
                required
                min={1000}
                value={freightRevenueUsd}
                onChange={(e) => setFreightRevenueUsd(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Departure Date</label>
              <input
                type="date"
                required
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Expected Arrival</label>
              <input
                type="date"
                required
                value={expectedArrival}
                onChange={(e) => setExpectedArrival(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Actual Arrival (Optional)</label>
              <input
                type="date"
                value={actualArrival}
                onChange={(e) => setActualArrival(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ShipmentStatus)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block font-medium text-[#102F3B]">Delay Attribution / Operational Note</label>
              <input
                type="text"
                value={delayReason}
                onChange={(e) => setDelayReason(e.target.value)}
                placeholder="Optional note if delayed or rescheduled"
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#D9E6E5] pt-4">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="ocean-btn-secondary px-4 py-2 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ocean-btn-primary px-4 py-2 font-medium"
            >
              {editingShipment ? 'Update Shipment' : 'Create Shipment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

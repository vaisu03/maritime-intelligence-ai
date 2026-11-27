import React, { useMemo, useState } from 'react';
import { Anchor, Compass, Download, Edit3, Eye, Navigation, Plus, Search, Trash2 } from 'lucide-react';
import { Modal } from '@/src/components/common/Modal';
import { SlideDrawer } from '@/src/components/common/SlideDrawer';
import { StatusText } from '@/src/components/common/StatusText';
import { useMaritime } from '@/src/context/MaritimeContext';
import { downloadCsvFile } from '@/src/services/csvService';
import { MaintenanceStatus, OperationalStatus, Vessel, VesselType } from '@/src/types/maritime';
import { formatNumber, formatUsd } from '@/src/utils/formatters';

const VESSEL_TYPES: VesselType[] = ['Container Ship', 'Bulk Carrier', 'Oil Tanker', 'LNG Carrier', 'Ro-Ro Cargo'];
const OP_STATUSES: OperationalStatus[] = ['Active', 'In Port', 'Maintenance', 'Laid Up'];
const MAINT_STATUSES: MaintenanceStatus[] = ['Up to Date', 'Due Soon', 'In Drydock', 'Inspection Required'];

// Deterministic synthetic coordinates (%) on the aerial ocean tracking canvas
const SYNTHETIC_VESSEL_COORDS: Record<string, { x: number; y: number; heading: number; sector: string }> = {
  'VSL-101': { x: 24, y: 34, heading: 285, sector: 'North Sea Corridor' },
  'VSL-102': { x: 64, y: 58, heading: 112, sector: 'Malacca Strait Lane' },
  'VSL-103': { x: 35, y: 46, heading: 45, sector: 'Channel Approach' },
  'VSL-104': { x: 54, y: 40, heading: 92, sector: 'Arabian Sea Route' },
  'VSL-105': { x: 29, y: 24, heading: 180, sector: 'Elbe Drydock Berth' },
  'VSL-106': { x: 78, y: 38, heading: 68, sector: 'North Pacific Crossing' },
  'VSL-107': { x: 18, y: 62, heading: 58, sector: 'North Atlantic Lane' },
  'VSL-108': { x: 42, y: 66, heading: 320, sector: 'Europort Terminal' },
  'VSL-109': { x: 74, y: 70, heading: 82, sector: 'East China Sea' },
  'VSL-110': { x: 48, y: 78, heading: 0, sector: 'Santos Anchorage' },
};

export const VesselManagement: React.FC = () => {
  const { state, addVessel, updateVessel, deleteVessel, can } = useMaritime();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedVessel, setSelectedVessel] = useState<Vessel | null>(null);
  const [mapActiveVesselId, setMapActiveVesselId] = useState<string>(state.vessels[0]?.id ?? 'VSL-101');
  const [editingVessel, setEditingVessel] = useState<Vessel | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  // Form state
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<VesselType>('Container Ship');
  const [flag, setFlag] = useState('Norway');
  const [capacityDwt, setCapacityDwt] = useState('120000');
  const [buildYear, setBuildYear] = useState('2020');
  const [operationalStatus, setOperationalStatus] = useState<OperationalStatus>('Active');
  const [maintenanceStatus, setMaintenanceStatus] = useState<MaintenanceStatus>('Up to Date');
  const [homePortId, setHomePortId] = useState('PRT-RTM');
  const [dailyOpex, setDailyOpex] = useState('35000');
  const [imoNumber, setImoNumber] = useState('IMO 9901122');

  const portMap = useMemo(() => new Map(state.ports.map((p) => [p.id, p])), [state.ports]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.vessels.filter((v) => {
      if (typeFilter !== 'All' && v.type !== typeFilter) return false;
      if (statusFilter !== 'All' && v.operationalStatus !== statusFilter) return false;
      if (
        q &&
        !v.name.toLowerCase().includes(q) &&
        !v.id.toLowerCase().includes(q) &&
        !v.flag.toLowerCase().includes(q) &&
        !v.specs.imoNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, state.vessels, statusFilter, typeFilter]);

  const mapVessel = useMemo(
    () =>
      filtered.find((v) => v.id === mapActiveVesselId) ??
      filtered[0] ??
      state.vessels[0] ??
      null,
    [filtered, mapActiveVesselId, state.vessels]
  );

  const mapVesselShipment = useMemo(() => {
    if (!mapVessel) return null;
    return (
      state.shipments.find(
        (s) => s.vesselId === mapVessel.id && s.status !== 'Delivered'
      ) ??
      state.shipments.find((s) => s.vesselId === mapVessel.id) ??
      null
    );
  }, [mapVessel, state.shipments]);

  const getVesselPlotCoords = (v: Vessel, index: number) => {
    if (SYNTHETIC_VESSEL_COORDS[v.id]) {
      return SYNTHETIC_VESSEL_COORDS[v.id];
    }
    return {
      x: 20 + ((index * 17) % 64),
      y: 26 + ((index * 19) % 52),
      heading: (index * 47) % 360,
      sector: 'Synthetic Corridor',
    };
  };

  const openCreateModal = () => {
    setEditingVessel(null);
    setId(`VSL-${Math.floor(200 + Math.random() * 799)}`);
    setName('');
    setType('Container Ship');
    setFlag('Singapore');
    setCapacityDwt('125000');
    setBuildYear('2021');
    setOperationalStatus('Active');
    setMaintenanceStatus('Up to Date');
    setHomePortId('PRT-SIN');
    setDailyOpex('36500');
    setImoNumber(`IMO ${Math.floor(9700000 + Math.random() * 250000)}`);
    setFormOpen(true);
  };

  const openEditModal = (v: Vessel) => {
    setEditingVessel(v);
    setId(v.id);
    setName(v.name);
    setType(v.type);
    setFlag(v.flag);
    setCapacityDwt(String(v.capacityDwt));
    setBuildYear(String(v.buildYear));
    setOperationalStatus(v.operationalStatus);
    setMaintenanceStatus(v.maintenanceStatus);
    setHomePortId(v.homePortId);
    setDailyOpex(String(v.specs.dailyOperatingCostUsd));
    setImoNumber(v.specs.imoNumber);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Vessel = {
      id: id.trim(),
      name: name.trim(),
      type,
      flag: flag.trim(),
      capacityDwt: Number(capacityDwt) || 50000,
      buildYear: Number(buildYear) || 2020,
      operationalStatus,
      maintenanceStatus,
      homePortId,
      lastInspectionDate: editingVessel?.lastInspectionDate ?? '2026-10-15',
      specs: {
        imoNumber: imoNumber.trim(),
        lengthOverallMeters: editingVessel?.specs.lengthOverallMeters ?? 295,
        beamMeters: editingVessel?.specs.beamMeters ?? 44,
        maxDraftMeters: editingVessel?.specs.maxDraftMeters ?? 14.8,
        mainEngineKw: editingVessel?.specs.mainEngineKw ?? 31000,
        serviceSpeedKnots: editingVessel?.specs.serviceSpeedKnots ?? 18.5,
        dailyOperatingCostUsd: Number(dailyOpex) || 32000,
        teuCapacity: editingVessel?.specs.teuCapacity,
      },
      updatedAt: new Date().toISOString(),
    };

    if (editingVessel) {
      updateVessel(payload);
      if (selectedVessel?.id === payload.id) setSelectedVessel(payload);
    } else {
      addVessel(payload);
      setMapActiveVesselId(payload.id);
    }
    setFormOpen(false);
  };

  const handleExport = () => {
    downloadCsvFile(
      'oceanic_fleet_registry_2026.csv',
      ['Vessel ID', 'IMO', 'Name', 'Type', 'Flag', 'Capacity DWT', 'Build Year', 'Operational Status', 'Maintenance Status', 'Daily OpEx USD'],
      filtered.map((v) => [
        v.id,
        v.specs.imoNumber,
        v.name,
        v.type,
        v.flag,
        v.capacityDwt,
        v.buildYear,
        v.operationalStatus,
        v.maintenanceStatus,
        v.specs.dailyOperatingCostUsd,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="ocean-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-[#102F3B]">Aerial Fleet Tracking &amp; Vessel Registry</h2>
          <p className="mt-0.5 text-xs text-[#4A6873]">
            {filtered.length} of {state.vessels.length} vessels shown · Total capacity {formatNumber(filtered.reduce((s, v) => s + v.capacityDwt, 0))} DWT
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {can('vessels', 'export') && (
            <button
              type="button"
              onClick={handleExport}
              className="ocean-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#087F83]" />
              <span>Export CSV</span>
            </button>
          )}
          {can('vessels', 'create') && (
            <button
              type="button"
              onClick={openCreateModal}
              className="ocean-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Vessel</span>
            </button>
          )}
        </div>
      </div>

      {/* Immersive Aerial Ocean Vessel Tracking Map */}
      <div className="relative overflow-hidden rounded-2xl border border-[#087F83]/30 bg-[#063F40] shadow-md">
        <div className="relative h-[430px] w-full sm:h-[460px]">
          <img
            src="/src/assets/images/ocean_aerial_vessel_hero_1795792714084.jpg"
            alt="Aerial ocean view of container vessel underway on turquoise sea"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-80"
          />
          {/* Deep ocean gradient + subtle maritime coordinate grid */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(8, 127, 131, 0.18), rgba(6, 63, 64, 0.72) 90%)',
            }}
          />
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
            viewBox="0 0 1000 460"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {/* Graticule grid */}
            {[100, 200, 300, 400, 500, 600, 700, 800, 900].map((x) => (
              <line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={460} stroke="#20B9B0" strokeWidth="0.6" strokeDasharray="3 5" />
            ))}
            {[90, 180, 270, 360].map((y) => (
              <line key={`hy-${y}`} x1={0} y1={y} x2={1000} y2={y} stroke="#20B9B0" strokeWidth="0.6" strokeDasharray="3 5" />
            ))}
            {/* Synthetic shipping lane arcs */}
            <path d="M 180 285 Q 430 140 780 175" fill="none" stroke="#20B9B0" strokeWidth="1.4" strokeDasharray="6 4" />
            <path d="M 240 155 Q 480 260 740 322" fill="none" stroke="#E8F4F2" strokeWidth="1.2" strokeDasharray="4 4" />
          </svg>

          {/* Top Floating Glass Bar (Synthetic Disclosure + Quick Legend) */}
          <div className="ocean-glass-panel absolute top-4 right-4 left-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#20B9B0]" />
              <span className="font-semibold text-white">Synthetic Aerial Fleet Map</span>
              <span className="hidden text-[#E8F4F2]/75 sm:inline">
                · Simulated corridor coordinates (Not live AIS satellite telemetry)
              </span>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-[#E8F4F2]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#16A085]" /> Active
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#20B9B0]" /> In Port
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#F59E0B]" /> Maintenance
              </span>
            </div>
          </div>

          {/* Interactive Vessel Markers */}
          {filtered.map((v, idx) => {
            const coords = getVesselPlotCoords(v, idx);
            const isSelected = mapVessel?.id === v.id;
            const markerColor =
              v.operationalStatus === 'Active'
                ? 'bg-[#16A085]'
                : v.operationalStatus === 'In Port'
                  ? 'bg-[#20B9B0]'
                  : v.operationalStatus === 'Maintenance'
                    ? 'bg-[#F59E0B]'
                    : 'bg-slate-400';

            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setMapActiveVesselId(v.id)}
                style={{ left: `${coords.x}%`, top: `${coords.y}%` }}
                className={`group absolute z-10 -translate-x-1/2 -translate-y-1/2 transition-transform ${
                  isSelected ? 'scale-110 z-20' : 'hover:scale-105'
                }`}
                aria-label={`Select ${v.name} (${v.id}) on synthetic map`}
              >
                <div
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 shadow-lg backdrop-blur-md transition-colors ${
                    isSelected
                      ? 'border-white bg-[#063F40] text-white ring-2 ring-[#20B9B0]/60'
                      : 'border-[#20B9B0]/50 bg-[#063F40]/85 text-[#E8F4F2] hover:bg-[#063F40]'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${markerColor}`} />
                  <Navigation
                    className="h-3 w-3 text-[#20B9B0]"
                    style={{ transform: `rotate(${coords.heading}deg)` }}
                  />
                  <span className="font-mono text-[11px] font-semibold">{v.id}</span>
                </div>
              </button>
            );
          })}

          {/* Floating Translucent Dark Teal Ship Information Panel */}
          {mapVessel && (
            <div className="ocean-glass-panel absolute right-4 bottom-4 left-4 z-20 rounded-xl p-4 sm:left-auto sm:w-[420px]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[#20B9B0]">
                    <span>{mapVessel.id}</span>
                    <span>·</span>
                    <span>{mapVessel.specs.imoNumber}</span>
                    <span>·</span>
                    <span>{getVesselPlotCoords(mapVessel, 0).sector}</span>
                  </div>
                  <h3 className="mt-0.5 text-base font-bold text-white">{mapVessel.name}</h3>
                  <div className="text-xs text-[#E8F4F2]/80">
                    {mapVessel.type} · {mapVessel.flag} Flag · Built {mapVessel.buildYear}
                  </div>
                </div>
                <StatusText status={mapVessel.operationalStatus} />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-white/15 bg-black/20 p-2.5 text-xs">
                <div>
                  <div className="text-[10px] text-[#E8F4F2]/70">Origin → Destination</div>
                  <div className="mt-0.5 font-mono font-semibold text-white">
                    {mapVesselShipment
                      ? `${portMap.get(mapVesselShipment.originPortId)?.code ?? mapVesselShipment.originPortId} → ${portMap.get(mapVesselShipment.destinationPortId)?.code ?? mapVesselShipment.destinationPortId}`
                      : `${portMap.get(mapVessel.homePortId)?.code ?? mapVessel.homePortId} (Home)`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#E8F4F2]/70">Service Speed</div>
                  <div className="mt-0.5 font-mono font-semibold text-[#20B9B0] tabular-nums">
                    {mapVessel.operationalStatus === 'Active'
                      ? `${mapVessel.specs.serviceSpeedKnots} kn`
                      : '0.0 kn (Berthed)'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#E8F4F2]/70">Daily OpEx</div>
                  <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                    {formatUsd(mapVessel.specs.dailyOperatingCostUsd)}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#E8F4F2]/75">
                  Maint: {mapVessel.maintenanceStatus}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedVessel(mapVessel)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#20B9B0] px-3 py-1.5 text-xs font-semibold text-[#063F40] transition-colors hover:bg-white"
                  >
                    <Anchor className="h-3.5 w-3.5" />
                    <span>Full Specs</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="ocean-card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#087F83]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Vessel ID, Name, IMO, or Flag..."
            className="w-full rounded-lg border border-[#D9E6E5] bg-[#F3F7F7] py-2 pr-3 pl-9 text-xs text-[#102F3B] focus:border-[#087F83] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-[#D9E6E5] bg-white px-3 py-2 text-xs font-medium text-[#102F3B]"
          aria-label="Filter by vessel type"
        >
          <option value="All">All Vessel Types</option>
          {VESSEL_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#D9E6E5] bg-white px-3 py-2 text-xs font-medium text-[#102F3B]"
          aria-label="Filter by operational status"
        >
          <option value="All">All Operational Statuses</option>
          {OP_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Fleet Registry Table */}
      <div className="ocean-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                <th className="px-5 py-3 font-medium">Vessel ID / IMO</th>
                <th className="px-3 py-3 font-medium">Vessel Name</th>
                <th className="px-3 py-3 font-medium">Type</th>
                <th className="px-3 py-3 font-medium">Flag</th>
                <th className="px-3 py-3 text-right font-medium">Capacity (DWT)</th>
                <th className="px-3 py-3 text-right font-medium">Built</th>
                <th className="px-3 py-3 text-right font-medium">Daily OpEx</th>
                <th className="px-3 py-3 font-medium">Operational</th>
                <th className="px-3 py-3 font-medium">Maintenance</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8F4F2]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-5 py-10 text-center text-[#4A6873]">
                    No vessels match the active filters.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => setMapActiveVesselId(v.id)}
                    className={`cursor-pointer transition-colors ${
                      mapVessel?.id === v.id ? 'bg-[#E8F4F2]/60' : 'hover:bg-[#F3F7F7]'
                    }`}
                  >
                    <td className="px-5 py-3">
                      <div className="font-mono font-medium text-[#063F40]">{v.id}</div>
                      <div className="font-mono text-[11px] text-[#4A6873]">{v.specs.imoNumber}</div>
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#102F3B]">{v.name}</td>
                    <td className="px-3 py-3 text-[#4A6873]">{v.type}</td>
                    <td className="px-3 py-3 text-[#4A6873]">{v.flag}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{formatNumber(v.capacityDwt)}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{v.buildYear}</td>
                    <td className="px-3 py-3 text-right font-mono font-medium text-[#102F3B] tabular-nums">
                      {formatUsd(v.specs.dailyOperatingCostUsd)}
                    </td>
                    <td className="px-3 py-3">
                      <StatusText status={v.operationalStatus} />
                    </td>
                    <td className="px-3 py-3">
                      <StatusText status={v.maintenanceStatus} />
                    </td>
                    <td className="px-5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedVessel(v)}
                          className="rounded p-1.5 text-[#4A6873] hover:bg-[#E8F4F2] hover:text-[#087F83]"
                          title="View technical specifications"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {can('vessels', 'edit') && (
                          <button
                            type="button"
                            onClick={() => openEditModal(v)}
                            className="rounded p-1.5 text-[#4A6873] hover:bg-[#E8F4F2] hover:text-[#063F40]"
                            title="Edit vessel"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {can('vessels', 'delete') && (
                          <button
                            type="button"
                            onClick={() => deleteVessel(v.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-[#B91C1C]"
                            title="Delete vessel"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Specifications SlideDrawer */}
      <SlideDrawer
        open={Boolean(selectedVessel)}
        onClose={() => setSelectedVessel(null)}
        title={selectedVessel ? selectedVessel.name : ''}
        subtitle={selectedVessel ? `${selectedVessel.id} · ${selectedVessel.specs.imoNumber} · ${selectedVessel.type}` : ''}
      >
        {selectedVessel && (
          <div className="space-y-6 text-xs">
            <div className="ocean-mist-surface grid grid-cols-2 gap-4 rounded-xl p-4">
              <div>
                <div className="text-[#4A6873]">Operational Status</div>
                <div className="mt-1">
                  <StatusText status={selectedVessel.operationalStatus} />
                </div>
              </div>
              <div>
                <div className="text-[#4A6873]">Maintenance Status</div>
                <div className="mt-1">
                  <StatusText status={selectedVessel.maintenanceStatus} />
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#102F3B]">Naval &amp; Engineering Specifications</h3>
              <dl className="mt-3 divide-y divide-[#E8F4F2] border-y border-[#D9E6E5]">
                {[
                  ['Flag Registry', selectedVessel.flag],
                  ['Home Port', portMap.get(selectedVessel.homePortId)?.name ?? selectedVessel.homePortId],
                  ['Deadweight Tonnage (DWT)', `${formatNumber(selectedVessel.capacityDwt)} MT`],
                  ...(selectedVessel.specs.teuCapacity ? [['Container Capacity', `${formatNumber(selectedVessel.specs.teuCapacity)} TEU`]] : []),
                  ['Build Year', String(selectedVessel.buildYear)],
                  ['Length Overall (LOA)', `${selectedVessel.specs.lengthOverallMeters} m`],
                  ['Moulded Beam', `${selectedVessel.specs.beamMeters} m`],
                  ['Maximum Draft', `${selectedVessel.specs.maxDraftMeters} m`],
                  ['Main Engine Output', `${formatNumber(selectedVessel.specs.mainEngineKw)} kW`],
                  ['Service Speed', `${selectedVessel.specs.serviceSpeedKnots} knots`],
                  ['Daily Operating Cost', `${formatUsd(selectedVessel.specs.dailyOperatingCostUsd)} / day`],
                  ['Last Class Inspection', selectedVessel.lastInspectionDate],
                ].map(([label, val]) => (
                  <div key={label} className="flex items-center justify-between py-2.5">
                    <dt className="text-[#4A6873]">{label}</dt>
                    <dd className="font-mono font-medium text-[#102F3B] tabular-nums">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {can('vessels', 'edit') && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => openEditModal(selectedVessel)}
                  className="ocean-btn-primary px-4 py-2 text-xs font-medium"
                >
                  Edit Vessel Record
                </button>
              </div>
            )}
          </div>
        )}
      </SlideDrawer>

      {/* Create/Edit Vessel Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingVessel ? `Edit ${editingVessel.name}` : 'Register New Vessel'}
        subtitle="Synthetic fleet registry record"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#102F3B]">Vessel ID</label>
              <input
                type="text"
                required
                disabled={Boolean(editingVessel)}
                value={id}
                onChange={(e) => setId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono disabled:bg-[#F3F7F7]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">IMO Number</label>
              <input
                type="text"
                required
                value={imoNumber}
                onChange={(e) => setImoNumber(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-medium text-[#102F3B]">Vessel Name</label>
              <input
                type="text"
                required
                placeholder="e.g. MV North Atlantic"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Vessel Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as VesselType)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2"
              >
                {VESSEL_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Flag</label>
              <input
                type="text"
                required
                value={flag}
                onChange={(e) => setFlag(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Capacity (DWT)</label>
              <input
                type="number"
                required
                min={1000}
                value={capacityDwt}
                onChange={(e) => setCapacityDwt(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Build Year</label>
              <input
                type="number"
                required
                min={1985}
                max={2026}
                value={buildYear}
                onChange={(e) => setBuildYear(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Operational Status</label>
              <select
                value={operationalStatus}
                onChange={(e) => setOperationalStatus(e.target.value as OperationalStatus)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2"
              >
                {OP_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Maintenance Status</label>
              <select
                value={maintenanceStatus}
                onChange={(e) => setMaintenanceStatus(e.target.value as MaintenanceStatus)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2"
              >
                {MAINT_STATUSES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#102F3B]">Home Port</label>
              <select
                value={homePortId}
                onChange={(e) => setHomePortId(e.target.value)}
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
              <label className="block font-medium text-[#102F3B]">Daily Operating Cost (USD)</label>
              <input
                type="number"
                required
                min={1000}
                value={dailyOpex}
                onChange={(e) => setDailyOpex(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] px-3 py-2 font-mono"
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
              {editingVessel ? 'Save Changes' : 'Register Vessel'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

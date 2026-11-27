import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, Code2 } from 'lucide-react';
import { StatusText } from '@/src/components/common/StatusText';
import { useMaritime } from '@/src/context/MaritimeContext';
import { evaluateShipmentDelayRisk } from '@/src/services/mlService';
import { MLPredictionRequest, MLPredictionResponse } from '@/src/types/maritime';

export const PredictiveAnalytics: React.FC = () => {
  const { state } = useMaritime();

  const evaluableShipments = useMemo(
    () => state.shipments.filter((s) => s.status !== 'Delivered'),
    [state.shipments]
  );

  const [selectedShipmentId, setSelectedShipmentId] = useState<string>(
    evaluableShipments[0]?.id ?? state.shipments[0]?.id ?? ''
  );
  const [weatherFactor, setWeatherFactor] = useState<number>(1.3);
  const [bufferHours, setBufferHours] = useState<number>(10);
  const [prediction, setPrediction] = useState<MLPredictionResponse | null>(null);
  const [fleetRiskRows, setFleetRiskRows] = useState<
    Array<{ shipmentId: string; cargoType: string; vesselName: string; risk: MLPredictionResponse }>
  >([]);

  const portMap = useMemo(() => new Map(state.ports.map((p) => [p.id, p])), [state.ports]);
  const vesselMap = useMemo(() => new Map(state.vessels.map((v) => [v.id, v])), [state.vessels]);

  const activeShipment =
    state.shipments.find((s) => s.id === selectedShipmentId) ?? evaluableShipments[0] ?? state.shipments[0];

  const requestPayload: MLPredictionRequest | null = useMemo(() => {
    if (!activeShipment) return null;
    const vessel = vesselMap.get(activeShipment.vesselId);
    const origin = portMap.get(activeShipment.originPortId);
    const dest = portMap.get(activeShipment.destinationPortId);
    return {
      shipmentId: activeShipment.id,
      vesselId: activeShipment.vesselId,
      vesselAgeYears: vessel ? 2026 - vessel.buildYear : 8,
      maintenanceStatus: vessel?.maintenanceStatus ?? 'Up to Date',
      originCongestion: origin?.congestionIndex ?? 'Low',
      destinationCongestion: dest?.congestionIndex ?? 'Moderate',
      cargoWeightMt: activeShipment.weightMt,
      seasonalWeatherFactor: weatherFactor,
      portTurnaroundBufferHours: bufferHours,
    };
  }, [activeShipment, bufferHours, portMap, vesselMap, weatherFactor]);

  useEffect(() => {
    if (!activeShipment || !requestPayload) return;
    let cancelled = false;
    const run = async () => {
      const res = await evaluateShipmentDelayRisk(
        requestPayload,
        activeShipment,
        vesselMap.get(activeShipment.vesselId),
        portMap.get(activeShipment.originPortId),
        portMap.get(activeShipment.destinationPortId)
      );
      if (!cancelled) setPrediction(res);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [activeShipment, portMap, requestPayload, vesselMap]);

  useEffect(() => {
    let cancelled = false;
    const computeAll = async () => {
      const rows = await Promise.all(
        evaluableShipments.map(async (s) => {
          const vessel = vesselMap.get(s.vesselId);
          const origin = portMap.get(s.originPortId);
          const dest = portMap.get(s.destinationPortId);
          const req: MLPredictionRequest = {
            shipmentId: s.id,
            vesselId: s.vesselId,
            vesselAgeYears: vessel ? 2026 - vessel.buildYear : 8,
            maintenanceStatus: vessel?.maintenanceStatus ?? 'Up to Date',
            originCongestion: origin?.congestionIndex ?? 'Low',
            destinationCongestion: dest?.congestionIndex ?? 'Moderate',
            cargoWeightMt: s.weightMt,
            seasonalWeatherFactor: 1.2,
            portTurnaroundBufferHours: 14,
          };
          const risk = await evaluateShipmentDelayRisk(req, s, vessel, origin, dest);
          return {
            shipmentId: s.id,
            cargoType: s.cargoType,
            vesselName: vessel?.name ?? s.vesselId,
            risk,
          };
        })
      );
      if (!cancelled) {
        setFleetRiskRows(rows.sort((a, b) => b.risk.syntheticRiskIndex - a.risk.syntheticRiskIndex));
      }
    };
    void computeAll();
    return () => {
      cancelled = true;
    };
  }, [evaluableShipments, portMap, vesselMap]);

  const chartData = useMemo(
    () =>
      fleetRiskRows.map((row) => ({
        shipment: row.shipmentId.replace('SHP-2026-', '#'),
        riskIndex: row.risk.syntheticRiskIndex,
        tier: row.risk.riskTier,
      })),
    [fleetRiskRows]
  );

  return (
    <div className="space-y-6">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-[#102F3B]">
            Predictive Delay &amp; Operational Risk (Python ML Integration)
          </h2>
          <p className="mt-0.5 text-xs text-[#4A6873]">
            Typed feature contract for Pandas / NumPy / Scikit-learn microservice with transparent MVP heuristic preview
          </p>
        </div>
        <span className="text-xs font-medium text-[#B45309]">
          Model Accuracy: Pending historical training validation
        </span>
      </div>

      {/* Explicit Honest Accuracy Disclosure */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#F59E0B]/40 bg-amber-50/75 px-5 py-4 text-xs text-[#92400E]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
        <div>
          <div className="font-semibold">Synthetic Heuristic Preview — No Trained Production Accuracy</div>
          <p className="mt-0.5 leading-relaxed">
            No model precision, recall, or accuracy percentage is invented in this MVP. Connect the Python Scikit-learn service at{' '}
            <code className="font-mono">POST /api/ml/predict-delay</code> and supply validated historical AIS/port-call labels to surface real model evaluation metrics.
          </p>
        </div>
      </div>

      {/* Scenario Simulator & Feature Contract */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="ocean-card p-6">
          <h3 className="text-sm font-semibold text-[#102F3B]">Voyage Risk Scenario Simulator</h3>
          <p className="mt-0.5 text-xs text-[#4A6873]">
            Select a shipment and vary synthetic operational inputs to inspect feature vector sensitivity
          </p>

          <div className="mt-4 space-y-4 text-xs">
            <div>
              <label className="block font-medium text-[#102F3B]">Target Shipment</label>
              <select
                value={activeShipment?.id ?? ''}
                onChange={(e) => setSelectedShipmentId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-white px-3 py-2 font-medium text-[#102F3B]"
              >
                {evaluableShipments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} · {s.cargoType} ({s.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between font-medium text-[#102F3B]">
                <span>Seasonal Corridor Weather Multiplier</span>
                <span className="font-mono text-[#087F83]">{weatherFactor.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={1.0}
                max={2.0}
                step={0.1}
                value={weatherFactor}
                onChange={(e) => setWeatherFactor(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#087F83]"
              />
            </div>

            <div>
              <div className="flex justify-between font-medium text-[#102F3B]">
                <span>Port Turnaround Buffer (Hours)</span>
                <span className="font-mono text-[#087F83]">{bufferHours} hrs</span>
              </div>
              <input
                type="range"
                min={2}
                max={36}
                step={2}
                value={bufferHours}
                onChange={(e) => setBufferHours(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#087F83]"
              />
            </div>

            {requestPayload && (
              <div className="pt-2">
                <div className="flex items-center gap-1.5 font-medium text-[#102F3B]">
                  <Code2 className="h-3.5 w-3.5 text-[#087F83]" />
                  <span>Python Service Feature Vector (POST /api/ml/predict-delay)</span>
                </div>
                <pre className="mt-2 overflow-x-auto rounded-xl border border-[#D9E6E5] bg-[#F3F7F7] p-3 font-mono text-[11px] text-[#102F3B]">
                  {JSON.stringify(requestPayload, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Heuristic Breakdown */}
        {prediction && (
          <div className="ocean-card p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#087F83]" />
                <h3 className="text-sm font-semibold text-[#102F3B]">Evaluated Risk Assessment</h3>
              </div>
              <StatusText status={prediction.riskTier} />
            </div>

            <div className="ocean-mist-surface mt-4 grid grid-cols-2 gap-4 rounded-xl p-4">
              <div>
                <div className="text-[11px] text-[#063F40]">Synthetic Heuristic Risk Index</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-[#063F40] tabular-nums">
                  {prediction.syntheticRiskIndex} / 100
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#063F40]">Heuristic Schedule Variance</div>
                <div className="mt-1 text-xs font-semibold text-[#102F3B]">
                  {prediction.estimatedDelayHoursRange}
                </div>
              </div>
            </div>

            <div className="mt-5">
              <h4 className="text-xs font-semibold text-[#102F3B]">Contributing Operational Factors</h4>
              <ul className="mt-2.5 divide-y divide-[#E8F4F2] border-y border-[#D9E6E5]">
                {prediction.topDrivers.map((d, i) => (
                  <li key={i} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#102F3B]">{d.factor}</span>
                      <span
                        className={`text-[11px] font-semibold ${
                          d.impact === 'Risk Driver'
                            ? 'text-[#D97706]'
                            : d.impact === 'Positive'
                              ? 'text-[#16A085]'
                              : 'text-[#4A6873]'
                        }`}
                      >
                        {d.impact}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[#4A6873]">{d.explanation}</p>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-4 text-[11px] text-[#4A6873]">{prediction.modelMetadata.accuracyDisclosure}</p>
          </div>
        )}
      </div>

      {/* Heuristic Risk Index Visualization + Matrix */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="ocean-card p-6">
          <h3 className="text-sm font-semibold text-[#102F3B]">Voyage Risk Index Comparison</h3>
          <p className="mt-0.5 text-xs text-[#4A6873]">Synthetic heuristic score (0–100) across active voyages</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2ECEB" vertical={false} />
                <XAxis dataKey="shipment" tick={{ fontSize: 11, fill: '#4A6873' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#4A6873' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => `${v} / 100 (Heuristic)`} />
                <Bar dataKey="riskIndex" name="Heuristic Risk Index" radius={[4, 4, 0, 0]} barSize={26}>
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={`cell-${idx}`}
                      fill={
                        entry.tier === 'High'
                          ? '#DC2626'
                          : entry.tier === 'Elevated'
                            ? '#F59E0B'
                            : entry.tier === 'Moderate'
                              ? '#087F83'
                              : '#16A085'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ocean-card overflow-hidden lg:col-span-2">
          <div className="border-b border-[#D9E6E5] bg-[#E8F4F2]/40 px-5 py-4">
            <h3 className="text-sm font-semibold text-[#102F3B]">Active &amp; Scheduled Voyages Risk Matrix</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#D9E6E5] bg-[#F3F7F7] text-[#4A6873]">
                  <th className="px-5 py-3 font-medium">Shipment</th>
                  <th className="px-3 py-3 font-medium">Vessel</th>
                  <th className="px-3 py-3 font-medium">Cargo</th>
                  <th className="px-3 py-3 text-right font-medium">Heuristic Index</th>
                  <th className="px-3 py-3 font-medium">Risk Tier</th>
                  <th className="px-5 py-3 font-medium">Estimated Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8F4F2]">
                {fleetRiskRows.map((row) => (
                  <tr
                    key={row.shipmentId}
                    onClick={() => setSelectedShipmentId(row.shipmentId)}
                    className={`cursor-pointer transition-colors ${
                      activeShipment?.id === row.shipmentId ? 'bg-[#E8F4F2]/60' : 'hover:bg-[#F3F7F7]'
                    }`}
                  >
                    <td className="px-5 py-3 font-mono font-medium text-[#063F40]">{row.shipmentId}</td>
                    <td className="px-3 py-3 text-[#102F3B]">{row.vesselName}</td>
                    <td className="px-3 py-3 text-[#4A6873]">{row.cargoType}</td>
                    <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums">
                      {row.risk.syntheticRiskIndex} / 100
                    </td>
                    <td className="px-3 py-3">
                      <StatusText status={row.risk.riskTier} />
                    </td>
                    <td className="px-5 py-3 text-[#4A6873]">{row.risk.estimatedDelayHoursRange}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

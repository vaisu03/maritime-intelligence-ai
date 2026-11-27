import {
  MLPredictionRequest,
  MLPredictionResponse,
  Port,
  Shipment,
  Vessel,
} from '@/src/types/maritime';

/**
 * Python Microservice Integration Contract (Pandas / NumPy / Scikit-learn)
 * Target backend route: POST /api/ml/predict-delay -> Python FastAPI / Flask service
 *
 * IMPORTANT: No fabricated model accuracy or AUC scores are generated in MVP mode.
 */
export async function evaluateShipmentDelayRisk(
  request: MLPredictionRequest,
  shipment: Shipment,
  vessel: Vessel | undefined,
  originPort: Port | undefined,
  destinationPort: Port | undefined
): Promise<MLPredictionResponse> {
  if (import.meta.env.VITE_ENABLE_PYTHON_ML === 'true') {
    try {
      const response = await fetch('/api/ml/predict-delay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (response.ok) {
        return (await response.json()) as MLPredictionResponse;
      }
    } catch {
      // Fallback to transparent heuristic preview
    }
  }

  // Transparent rule-based synthetic heuristic (never presented as trained ML accuracy)
  let score = 15;
  const drivers: MLPredictionResponse['topDrivers'] = [];

  if (request.destinationCongestion === 'Elevated') {
    score += 26;
    drivers.push({
      factor: `Destination Congestion (${destinationPort?.code ?? 'Port'})`,
      impact: 'Risk Driver',
      explanation: `Elevated berth congestion (${destinationPort?.avgTurnaroundHours ?? 36}h average turnaround) increases anchorage queue exposure.`,
    });
  } else if (request.destinationCongestion === 'Moderate') {
    score += 12;
    drivers.push({
      factor: `Destination Congestion (${destinationPort?.code ?? 'Port'})`,
      impact: 'Neutral',
      explanation: `Moderate terminal utilization adds minor schedule variability.`,
    });
  } else {
    drivers.push({
      factor: `Destination Congestion (${destinationPort?.code ?? 'Port'})`,
      impact: 'Positive',
      explanation: `Low terminal congestion supports nominal berth window adherence.`,
    });
  }

  if (request.originCongestion === 'Elevated') {
    score += 14;
    drivers.push({
      factor: `Origin Departure Dwell (${originPort?.code ?? 'Port'})`,
      impact: 'Risk Driver',
      explanation: `Elevated origin port traffic can compress departure slot windows.`,
    });
  }

  if (request.maintenanceStatus === 'In Drydock' || request.maintenanceStatus === 'Inspection Required') {
    score += 22;
    drivers.push({
      factor: `Vessel Maintenance State (${request.maintenanceStatus})`,
      impact: 'Risk Driver',
      explanation: `${vessel?.name ?? request.vesselId} carries an unresolved inspection or drydock flag.`,
    });
  } else if (request.maintenanceStatus === 'Due Soon') {
    score += 10;
    drivers.push({
      factor: 'Maintenance Window Approaching',
      impact: 'Neutral',
      explanation: 'Scheduled maintenance is due soon; speed derating could occur.',
    });
  } else {
    drivers.push({
      factor: 'Vessel Readiness',
      impact: 'Positive',
      explanation: `${vessel?.name ?? request.vesselId} maintenance status is Up to Date.`,
    });
  }

  if (request.seasonalWeatherFactor >= 1.4) {
    score += Math.round((request.seasonalWeatherFactor - 1.0) * 20);
    drivers.push({
      factor: `Seasonal Corridor Weather (${request.seasonalWeatherFactor.toFixed(1)}x)`,
      impact: 'Risk Driver',
      explanation: 'Elevated corridor weather multiplier indicates higher sea-state routing variance.',
    });
  }

  if (request.portTurnaroundBufferHours < 12) {
    score += 10;
    drivers.push({
      factor: `Tight Turnaround Buffer (${request.portTurnaroundBufferHours}h)`,
      impact: 'Risk Driver',
      explanation: 'Buffer below 12 hours limits recovery capacity after minor delays.',
    });
  }

  if (shipment.status === 'Delayed') {
    score = Math.max(score, 74);
  }

  const clampedScore = Math.min(98, Math.max(8, score));
  const riskTier: MLPredictionResponse['riskTier'] =
    clampedScore >= 70 ? 'High' : clampedScore >= 48 ? 'Elevated' : clampedScore >= 28 ? 'Moderate' : 'Low';

  const estimatedDelayHoursRange =
    riskTier === 'High'
      ? '36–72 hrs (Synthetic heuristic estimate)'
      : riskTier === 'Elevated'
        ? '18–36 hrs (Synthetic heuristic estimate)'
        : riskTier === 'Moderate'
          ? '6–18 hrs (Synthetic heuristic estimate)'
          : '0–6 hrs (Nominal window)';

  return {
    shipmentId: request.shipmentId,
    riskTier,
    syntheticRiskIndex: clampedScore,
    estimatedDelayHoursRange,
    topDrivers: drivers,
    modelMetadata: {
      engine: 'Python Pandas / Scikit-learn Integration Contract (MVP Synthetic Heuristic Active)',
      integrationEndpoint: 'POST /api/ml/predict-delay',
      accuracyDisclosure: 'Model accuracy metrics are intentionally omitted — pending historical AIS & port-call training validation.',
      isSyntheticPreview: true,
    },
  };
}

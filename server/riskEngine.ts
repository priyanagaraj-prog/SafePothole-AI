import { Hazard, HazardStatus, RiskLevel } from '../src/types.ts';

export interface RiskInputParams {
  pothole_depth_cm: number;
  water_level_cm: number;
  rainfall_mmh: number;
  water_coverage_pct?: number;
  historical_freq_score?: number; // 0 - 10
  traffic_density?: 'High' | 'Medium' | 'Low';
  road_type?: string;
  confirmations_count?: number;
  disputes_count?: number;
  detection_source?: string;
  last_updated_at?: string;
  status?: HazardStatus;
  is_simulated?: boolean;
}

export interface RiskPredictionResult {
  risk_score: number;
  risk_level: RiskLevel;
  confidence_score: number;
  risk_explanation: string;
  recommended_action: string;
  status: HazardStatus;
  data_classification: 'Observed Sensor Telemetry' | 'Weather-Adjusted Estimate' | 'Citizen Field Report' | 'Simulated Demonstration';
  components: {
    depth_risk: number;
    water_concealment_risk: number;
    rainfall_dynamic_risk: number;
    environmental_drainage_risk: number;
  };
}

/**
 * SafePothole AI: Predictive Geospatial Risk Engine
 * Multi-criteria analytical model incorporating:
 * - Mechanical structural hazard (cavity depth & rim edge)
 * - Optical and hydrodynamic concealment by standing water
 * - Live rainfall intensity and road drainage gradient
 * - Traffic exposure and historical waterlogging vulnerability
 */
export function calculateRisk(params: RiskInputParams): RiskPredictionResult {
  const depth = Math.max(0, params.pothole_depth_cm || 0);
  const waterLevel = Math.max(0, params.water_level_cm || 0);
  const rainfall = Math.max(0, params.rainfall_mmh || 0);
  const histWaterlog = params.historical_freq_score ?? 5;
  const traffic = params.traffic_density || 'Medium';
  const confirmations = params.confirmations_count || 0;
  const disputes = params.disputes_count || 0;
  const source = params.detection_source || 'Multi-Sensor Fusion';
  const roadType = params.road_type || 'Major City Road';

  // 1. Mechanical Physical Depth Risk (Max 35 points)
  // Depths > 6cm cause rim damage to cars; > 8cm pose violent throw-over risk for two-wheelers
  let depthScore = 0;
  if (depth <= 3) {
    depthScore = (depth / 3) * 8; // Minor surface flaw
  } else if (depth <= 8) {
    depthScore = 8 + ((depth - 3) / 5) * 14; // Moderate crater (8 - 22 pts)
  } else if (depth <= 15) {
    depthScore = 22 + ((depth - 8) / 7) * 9; // Dangerous cavity (22 - 31 pts)
  } else {
    depthScore = Math.min(35, 31 + ((depth - 15) / 10) * 4); // Severe crater (>15cm)
  }

  // 2. Optical Concealment & Water Trapping Risk (Max 35 points)
  // Water filling a cavity disguises true depth as a harmless puddle.
  // When depth > 5cm AND water > 3cm, concealment multiplier triggers.
  let waterScore = 0;
  if (waterLevel > 0) {
    const depthFillRatio = Math.min(1.5, waterLevel / Math.max(1, depth));
    const baseWaterScore = Math.min(25, (waterLevel / 15) * 25);

    if (depth >= 6 && depthFillRatio >= 0.5) {
      // Pothole is largely obscured by standing water: critical concealment hazard
      waterScore = Math.min(35, baseWaterScore * 1.35);
    } else {
      waterScore = baseWaterScore;
    }
  }

  // 3. Dynamic Rainfall & Hydroplaning Risk (Max 18 points)
  // Rainfall itself reduces friction and creates surface glare, but does NOT blindly flood dry roads
  let rainScore = 0;
  if (rainfall > 0) {
    if (rainfall < 2.5) {
      rainScore = 2; // Light drizzle
    } else if (rainfall <= 10) {
      rainScore = 2 + ((rainfall - 2.5) / 7.5) * 5; // 2 to 7 pts: moderate rain
    } else if (rainfall <= 30) {
      rainScore = 7 + ((rainfall - 10) / 20) * 7; // 7 to 14 pts: heavy downpour
    } else {
      rainScore = Math.min(18, 14 + ((rainfall - 30) / 20) * 4); // Severe deluge
    }
  }

  // 4. Environmental, Road Class & Drainage Factors (Max 12 points)
  let envScore = 2;
  if (traffic === 'High') envScore += 3;
  if (traffic === 'Medium') envScore += 1;

  // Drainage factor: Low-lying / flood-prone sections suffer water stagnation
  if (histWaterlog >= 8) {
    envScore += 5; // Chronic inundation hotspot
  } else if (histWaterlog >= 5) {
    envScore += 2;
  }

  // Road class vulnerability
  if (roadType.includes('Arterial') || roadType.includes('Highway')) {
    envScore += 2; // Higher transit speed amplifies impact severity
  }

  let rawRisk = depthScore + waterScore + rainScore + envScore;

  // 5. Freshness & Issue Intelligence Lifecycle
  let currentStatus: HazardStatus = params.status || 'Active';
  const now = Date.now();
  const updatedTime = params.last_updated_at ? new Date(params.last_updated_at).getTime() : now;
  const hoursElapsed = Math.max(0, (now - updatedTime) / (1000 * 60 * 60));

  if (currentStatus !== 'Resolved') {
    if (hoursElapsed > 72) {
      currentStatus = 'Expired';
      rawRisk = rawRisk * 0.45; // Deprecate stale reports
    } else if (hoursElapsed > 24) {
      currentStatus = 'Aging';
      rawRisk = rawRisk * 0.8;
    } else {
      currentStatus = 'Active';
    }
  } else {
    rawRisk = 5;
  }

  const risk_score = Math.round(Math.min(100, Math.max(0, rawRisk)));

  // Standard Classification: 0-30 LOW, 31-65 MEDIUM, 66-100 HIGH
  let risk_level: RiskLevel = 'LOW';
  if (risk_score >= 66) {
    risk_level = 'HIGH';
  } else if (risk_score >= 31) {
    risk_level = 'MEDIUM';
  }

  // Confidence Calculation
  let confidence = 50;
  if (source.includes('IoT') || source.includes('Ultrasonic')) confidence += 30;
  else if (source.includes('Vision')) confidence += 20;
  else if (source.includes('Citizen')) confidence += 10;
  
  confidence += Math.min(15, confirmations * 3);
  confidence -= Math.min(20, disputes * 6);
  if (hoursElapsed > 48) confidence -= 15;
  const confidence_score = Math.round(Math.min(99, Math.max(25, confidence)));

  // Data classification tag
  let data_classification: RiskPredictionResult['data_classification'] = 'Observed Sensor Telemetry';
  if (params.is_simulated || source.includes('Simulated')) {
    data_classification = 'Simulated Demonstration';
  } else if (source.includes('Citizen')) {
    data_classification = 'Citizen Field Report';
  } else if (rainfall > 0 && waterLevel > 0 && !source.includes('IoT')) {
    data_classification = 'Weather-Adjusted Estimate';
  }

  // Contextual Reason Formulation
  let risk_explanation = '';
  let recommended_action = '';

  if (risk_level === 'HIGH') {
    if (waterLevel >= 5 && depth >= 7) {
      risk_explanation = `High Risk (${risk_score}/100): Pothole cavity of ${depth} cm is concealed beneath ${waterLevel} cm stagnant water. Submersion prevents drivers from recognizing the cavity depth, presenting sudden shock or wheel rim fracture risk.`;
      recommended_action = 'Immediate corridor detour strongly advised. Reduce speed below 15 km/h if passage is unavoidable.';
    } else if (depth >= 12) {
      risk_explanation = `High Risk (${risk_score}/100): Severe road cavity depth (${depth} cm) on high-speed artery. Structural cavity exceeds tire roll-over threshold.`;
      recommended_action = 'Exercise extreme caution; steer to outer dry lane or follow recommended alternate safe route.';
    } else {
      risk_explanation = `High Risk (${risk_score}/100): Cumulative hazard from road depression, ${rainfall} mm/h precipitation, and elevated traffic density.`;
      recommended_action = 'Follow recommended bypass corridor; maintain safe following distance.';
    }
  } else if (risk_level === 'MEDIUM') {
    if (waterLevel > 0) {
      risk_explanation = `Medium Risk (${risk_score}/100): Moderate pothole (${depth} cm) with ${waterLevel} cm surface ponding. Partial concealment observed during ${rainfall > 0 ? `${rainfall} mm/h rainfall` : 'humid conditions'}.`;
      recommended_action = 'Proceed with vigilance; slow down to 25 km/h and avoid sudden braking.';
    } else {
      risk_explanation = `Medium Risk (${risk_score}/100): Pothole depth of ${depth} cm on dry asphalt. Cavity is visible to oncoming traffic under daylight.`;
      recommended_action = 'Maintain standard lane vigilance; watch for vehicle swerving ahead.';
    }
  } else {
    risk_explanation = `Low Risk (${risk_score}/100): Minor surface depression (${depth} cm) with minimal or no standing water (${waterLevel} cm). Roadway maintains adequate passability.`;
    recommended_action = 'Standard lane vigilance; drive within posted municipal corridor speed limits.';
  }

  return {
    risk_score,
    risk_level,
    confidence_score,
    risk_explanation,
    recommended_action,
    status: currentStatus,
    data_classification,
    components: {
      depth_risk: Math.round(depthScore),
      water_concealment_risk: Math.round(waterScore),
      rainfall_dynamic_risk: Math.round(rainScore),
      environmental_drainage_risk: Math.round(envScore)
    }
  };
}

/**
 * Dynamically reassess a hazard given live weather conditions without blanket false alarms.
 * Integrates location topography and historical drainage capacity.
 */
export function reassessHazard(
  hazard: Hazard,
  currentRainfall: number,
  currentCondition: string,
  isLiveWeather: boolean = false
): Hazard {
  let simulatedWater = hazard.water_level_cm;
  const isFloodProneArea = (hazard.historical_waterlog_freq || 0) >= 7;

  // Hydrological modeling based on terrain, rainfall intensity, and drainage
  if (currentRainfall <= 0.2) {
    // Dry or trace moisture: standing water naturally recedes unless physically retained
    simulatedWater = Math.max(0, Math.min(simulatedWater, 0.5));
  } else if (currentRainfall < 5.0) {
    // Light rain: only shallow ponding in depressions
    if (isFloodProneArea) {
      simulatedWater = Math.max(simulatedWater, Math.min(hazard.depth_cm * 0.4, 3.0));
    } else {
      simulatedWater = Math.max(0, Math.min(simulatedWater, 1.5));
    }
  } else if (currentRainfall < 15.0) {
    // Moderate rain: depressions collect runoff proportional to depth and basin vulnerability
    const fillCap = isFloodProneArea ? hazard.depth_cm * 0.75 : hazard.depth_cm * 0.45;
    simulatedWater = Math.max(simulatedWater, Math.min(hazard.depth_cm, Math.round(fillCap * 10) / 10));
  } else {
    // Heavy rain / severe deluge: drainage capacity overwhelmed in low-lying corridors
    const fillCap = isFloodProneArea ? hazard.depth_cm * 0.95 + 4.0 : hazard.depth_cm * 0.7;
    simulatedWater = Math.max(simulatedWater, Math.round(fillCap * 10) / 10);
  }

  const result = calculateRisk({
    pothole_depth_cm: hazard.depth_cm,
    water_level_cm: simulatedWater,
    rainfall_mmh: currentRainfall,
    historical_freq_score: hazard.historical_waterlog_freq,
    traffic_density: hazard.traffic_density,
    road_type: hazard.road_type,
    confirmations_count: hazard.confirmations_count,
    disputes_count: hazard.disputes_count,
    detection_source: hazard.detection_source,
    last_updated_at: new Date().toISOString(),
    status: hazard.status
  });

  return {
    ...hazard,
    water_level_cm: Math.round(simulatedWater * 10) / 10,
    rainfall_mmh: Math.round(currentRainfall * 10) / 10,
    is_water_filled: simulatedWater > 1.5,
    risk_score: result.risk_score,
    risk_level: result.risk_level,
    confidence_score: result.confidence_score,
    risk_explanation: result.risk_explanation,
    recommended_action: result.recommended_action,
    status: result.status,
    updated_at: new Date().toISOString()
  };
}

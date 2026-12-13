import { Hazard, MaintenanceRecord, PriorityLevel } from '../src/types.ts';

export function calculateMaintenancePriority(hazard: Hazard): {
  priority: PriorityLevel;
  priorityScore: number;
  costInr: number;
  rationale: string;
  deadlineDays: number;
} {
  // Weights:
  // Risk Severity (0-100) -> 35%
  // Traffic Importance (High=100, Medium=60, Low=30) -> 25%
  // Waterlogging Frequency (0-10 -> 0-100) -> 20%
  // Community / Incident Frequency (Confirmations + Depth factor) -> 20%

  const riskPart = hazard.risk_score * 0.35;
  const trafficPart = (hazard.traffic_density === 'High' ? 100 : hazard.traffic_density === 'Medium' ? 60 : 30) * 0.25;
  const waterlogPart = (hazard.historical_waterlog_freq * 10) * 0.20;
  const incidentPart = Math.min(100, (hazard.confirmations_count * 15 + hazard.depth_cm * 3)) * 0.20;

  const priorityScore = Math.round(riskPart + trafficPart + waterlogPart + incidentPart);

  let priority: PriorityLevel = 'Low';
  let deadlineDays = 14;
  let costInr = 8500;

  if (priorityScore >= 75 || (hazard.depth_cm >= 14 && hazard.traffic_density === 'High')) {
    priority = 'Critical';
    deadlineDays = 1;
    costInr = 28000;
  } else if (priorityScore >= 55) {
    priority = 'High';
    deadlineDays = 3;
    costInr = 18500;
  } else if (priorityScore >= 35) {
    priority = 'Medium';
    deadlineDays = 7;
    costInr = 12000;
  }

  const rationale = `${priority} Priority – ${hazard.risk_level === 'HIGH' ? 'High-risk deep cavity' : 'Moderate hazard'} (${hazard.depth_cm} cm) with ${hazard.water_level_cm > 0 ? `${hazard.water_level_cm} cm water accumulation` : 'pavement damage'}, ${hazard.traffic_density.toLowerCase()} traffic density and history index ${hazard.historical_waterlog_freq}/10.`;

  return {
    priority,
    priorityScore,
    costInr,
    rationale,
    deadlineDays
  };
}

export function generateMaintenanceRecord(hazard: Hazard): MaintenanceRecord {
  const result = calculateMaintenancePriority(hazard);
  const deadline = new Date(Date.now() + result.deadlineDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  return {
    id: `MNT-${hazard.id}`,
    hazard_id: hazard.id,
    location_name: hazard.location_name,
    priority: result.priority,
    priority_score: result.priorityScore,
    authority_assigned: hazard.road_type === 'Arterial Highway' ? 'National Highways Authority (NHAI)' : 'Greater Chennai Corporation (GCC) Works Dept',
    estimated_cost_inr: result.costInr,
    repair_deadline: deadline,
    status: hazard.status === 'Resolved' ? 'Completed' : result.priority === 'Critical' ? 'Scheduled' : 'Open',
    rationale: result.rationale,
    updated_at: new Date().toISOString()
  };
}

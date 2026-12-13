import type { Hazard, RouteOption } from '../src/types.ts';
import { findHazardsAlongPath, haversineDistanceKm } from './routingEngine.ts';
import { municipalStore } from './municipalStore.ts';

/**
 * Heavy-vehicle corridors
 * -----------------------
 * Roads that carry a high share of loaded trucks / tippers / port & industrial traffic.
 * Pavement damage rises very steeply with axle load (the AASHO road-test "fourth-power law":
 * damage ~ axle_load^4), so a loaded truck axle does vastly more damage than a car. These
 * corridors therefore develop potholes faster, and water-filled potholes on them are
 * more dangerous for two-wheelers and cars sharing the road with trucks.
 *
 * NOTE: corridor geometry and truck-share figures below are APPROXIMATE SAMPLE DATA for the
 * Chennai demo. Replace with GCC / NHAI / traffic-police classified-count data in production.
 */
export interface HeavyCorridor {
  id: string;
  name: string;
  heavy_traffic: string; // what kind of heavy traffic uses it
  truck_share_pct: number; // % of traffic that is heavy goods vehicles
  daily_heavy_vehicles: number;
  path: [number, number][]; // [lat, lng]
}

export const HEAVY_CORRIDORS: HeavyCorridor[] = [
  { id: 'HVC-01', name: 'GST Road (Guindy – Pallavaram – Chromepet)', heavy_traffic: 'Interstate trucks, container lorries', truck_share_pct: 34, daily_heavy_vehicles: 12800, path: [[13.0067, 80.2082], [12.998, 80.189], [12.983, 80.17], [12.9675, 80.1491], [12.9516, 80.1462]] },
  { id: 'HVC-02', name: 'Mount–Poonamallee Road (Porur – Guindy)', heavy_traffic: 'Construction material tippers, goods carriers', truck_share_pct: 29, daily_heavy_vehicles: 9400, path: [[13.0382, 80.1565], [13.03, 80.18], [13.015, 80.2], [13.0067, 80.2082]] },
  { id: 'HVC-03', name: 'Ennore–Manali Expressway / TH Road', heavy_traffic: 'Port, refinery and tanker traffic', truck_share_pct: 52, daily_heavy_vehicles: 21000, path: [[13.128, 80.29], [13.145, 80.285], [13.165, 80.265]] },
  { id: 'HVC-04', name: 'Chennai Port Access (Rajaji Salai – Kamarajar Salai)', heavy_traffic: 'Container trailers, port freight', truck_share_pct: 47, daily_heavy_vehicles: 17500, path: [[13.0905, 80.287], [13.099, 80.2905], [13.11, 80.293]] },
  { id: 'HVC-05', name: 'Madhavaram – Red Hills (GNT Road)', heavy_traffic: 'Sand/aggregate tippers, goods lorries', truck_share_pct: 44, daily_heavy_vehicles: 15200, path: [[13.148, 80.23], [13.165, 80.215], [13.195, 80.19]] },
  { id: 'HVC-06', name: 'Poonamallee High Road (Koyambedu – Poonamallee)', heavy_traffic: 'Market goods lorries, industrial freight', truck_share_pct: 31, daily_heavy_vehicles: 10300, path: [[13.0694, 80.1948], [13.063, 80.165], [13.0473, 80.0945]] },
  { id: 'HVC-07', name: 'Pallavaram – Thoraipakkam Radial Road', heavy_traffic: 'Quarry trucks, ready-mix concrete trucks', truck_share_pct: 36, daily_heavy_vehicles: 11000, path: [[12.9675, 80.1491], [12.956, 80.183], [12.938, 80.215], [12.933, 80.23]] }
];

function polylineKm(p: [number, number][]): number {
  let t = 0;
  for (let i = 0; i < p.length - 1; i++) t += haversineDistanceKm(p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]);
  return t;
}

function pointToSegmentKm(p: [number, number], v: [number, number], w: [number, number]): number {
  const l2 = (v[0] - w[0]) ** 2 + (v[1] - w[1]) ** 2;
  if (l2 === 0) return haversineDistanceKm(p[0], p[1], v[0], v[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - v[0]) * (w[0] - v[0]) + (p[1] - v[1]) * (w[1] - v[1])) / l2));
  return haversineDistanceKm(p[0], p[1], v[0] + t * (w[0] - v[0]), v[1] + t * (w[1] - v[1]));
}

function nearestIndex(p: [number, number][], lat: number, lng: number): number {
  let best = 0;
  let bestD = Infinity;
  p.forEach((pt, i) => {
    const d = haversineDistanceKm(lat, lng, pt[0], pt[1]);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/**
 * Build the 4th route option: the heavy-vehicle corridor between origin and destination.
 * It is always flagged `avoid: true`: the app recommends passengers to avoid it.
 */
export function generateHeavyVehicleRoute(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
  hazards: Hazard[]
): RouteOption {
  const direct = haversineDistanceKm(startLat, startLng, endLat, endLng);

  // Pick the corridor that gives the smallest total trip when used.
  let best: { c: HeavyCorridor; path: [number, number][]; score: number } | null = null;
  for (const c of HEAVY_CORRIDORS) {
    const entry = nearestIndex(c.path, startLat, startLng);
    const exit = nearestIndex(c.path, endLat, endLng);
    const lo = Math.min(entry, exit);
    const hi = Math.max(entry, exit);
    let seg = c.path.slice(lo, hi + 1);
    if (entry > exit) seg = seg.reverse();
    const full: [number, number][] = [[startLat, startLng], ...seg, [endLat, endLng]];
    const score = polylineKm(full);
    if (!best || score < best.score) best = { c, path: full, score };
  }
  const chosen = best!;
  const path = chosen.path;
  const corridor = chosen.c;

  const distKm = Math.max(1.8, Math.round(polylineKm(path) * 1.18 * 10) / 10);
  const hazardsOnRoute = findHazardsAlongPath(path, hazards, 0.2);

  let maxRiskScore = 0;
  let highRisk = 0;
  let penalty = 0;
  for (const h of hazardsOnRoute) {
    if (h.risk_score > maxRiskScore) maxRiskScore = h.risk_score;
    if (h.risk_level === 'HIGH') {
      highRisk++;
      penalty += 32;
    } else if (h.risk_level === 'MEDIUM') penalty += 14;
    else penalty += 4;
  }
  const max_risk: RouteOption['max_risk'] = maxRiskScore >= 66 ? 'HIGH' : maxRiskScore >= 31 ? 'MEDIUM' : 'LOW';

  // Leaking / blocked drains close to the path weaken the road base: add as a warning factor.
  const drainsNearby = municipalStore.drainage.filter((d) => {
    if (d.condition === 'Good') return false;
    for (let i = 0; i < path.length - 1; i++) {
      if (pointToSegmentKm([d.latitude, d.longitude], path[i], path[i + 1]) <= 0.2) return true;
    }
    return false;
  }).length;

  const pavementStress = Math.min(100, Math.round(corridor.truck_share_pct * 1.3 + hazardsOnRoute.length * 7 + drainsNearby * 6));
  const safety = Math.max(10, Math.min(95, Math.round(100 - penalty - corridor.truck_share_pct * 0.6 - drainsNearby * 4)));

  const delay = hazardsOnRoute.length * 1.5 + highRisk * 3.5 + corridor.truck_share_pct * 0.12; // slow-moving trucks
  const eta = Math.round((distKm / 28) * 60 + delay);

  const reasons: string[] = [
    `Heavy-vehicle corridor: about ${corridor.truck_share_pct}% of traffic is trucks (~${corridor.daily_heavy_vehicles.toLocaleString('en-IN')} heavy vehicles/day) — ${corridor.heavy_traffic.toLowerCase()}.`,
    'Loaded axles damage pavement far faster than cars, so potholes form and re-open quickly on this road.'
  ];
  if (hazardsOnRoute.length > 0) {
    reasons.push(`${hazardsOnRoute.length} known road hazard${hazardsOnRoute.length > 1 ? 's' : ''} on this path${highRisk ? `, ${highRisk} high-risk` : ''}.`);
  }
  if (drainsNearby > 0) {
    reasons.push(`${drainsNearby} leaking / blocked drain${drainsNearby > 1 ? 's' : ''} beside the corridor can hide water-filled potholes.`);
  }
  reasons.push('Two-wheelers and cars share the lane with trucks here: a hidden pothole is more dangerous.');

  const extraPct = direct > 0 ? Math.round(((distKm - direct) / direct) * 100) : 0;

  return {
    id: 'heavy',
    name: 'Heavy-Vehicle Corridor',
    subtitle: `${corridor.name} · AVOID`,
    distance_km: distKm,
    eta_mins: eta,
    hazards_count: hazardsOnRoute.length,
    max_risk,
    max_risk_score: maxRiskScore,
    safety_score: safety,
    path_coordinates: path,
    hazards_on_route: hazardsOnRoute,
    route_summary: `Not recommended: truck-heavy road (${corridor.truck_share_pct}% trucks) with a high chance of new potholes${extraPct > 0 ? `; ${extraPct}% longer than direct` : ''}. Choose the Safest route instead.`,
    is_recommended: false,
    avoid: true,
    avoid_reasons: reasons,
    corridor_id: corridor.id,
    corridor_name: corridor.name,
    heavy_vehicle_share_pct: corridor.truck_share_pct,
    daily_heavy_vehicles: corridor.daily_heavy_vehicles,
    pavement_stress_index: pavementStress,
    leaking_drains_nearby: drainsNearby
  };
}

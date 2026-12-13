import { Hazard, RouteOption, RiskLevel } from '../src/types.ts';

// Haversine formula to compute geodesic distance between two points in kilometers
export function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Distance from point P to line segment VW in kilometers
function pointToSegmentDistanceKm(p: [number, number], v: [number, number], w: [number, number]): number {
  const l2 = Math.pow(v[0] - w[0], 2) + Math.pow(v[1] - w[1], 2);
  if (l2 === 0) return haversineDistanceKm(p[0], p[1], v[0], v[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - v[0]) * (w[0] - v[0]) + (p[1] - v[1]) * (w[1] - v[1])) / l2));
  const projection: [number, number] = [v[0] + t * (w[0] - v[0]), v[1] + t * (w[1] - v[1])];
  return haversineDistanceKm(p[0], p[1], projection[0], projection[1]);
}

// Find all road hazards situated within buffer distance of the route polyline (default 80 meters)
export function findHazardsAlongPath(path: [number, number][], hazards: Hazard[], bufferThresholdKm = 0.08): Hazard[] {
  const matched: Hazard[] = [];
  if (!path || path.length < 2) return matched;

  for (const hazard of hazards) {
    if (hazard.status === 'Resolved' || hazard.status === 'Expired') continue;
    let minDistance = Infinity;

    // Check distance against each segment
    for (let i = 0; i < path.length - 1; i++) {
      const d = pointToSegmentDistanceKm([hazard.latitude, hazard.longitude], path[i], path[i + 1]);
      if (d < minDistance) {
        minDistance = d;
      }
      if (minDistance <= bufferThresholdKm) break;
    }

    if (minDistance <= bufferThresholdKm) {
      matched.push(hazard);
    }
  }
  return matched;
}

// Known arterial junction waypoints across Chennai Metropolitan Area for realistic road-network interpolation
const METRO_ROAD_JUNCTIONS = [
  { name: 'Kathipara Cloverleaf Junction', lat: 13.0067, lng: 80.2025 },
  { name: 'Guindy Flyover Hub', lat: 13.0090, lng: 80.2130 },
  { name: 'Tidel Park Junction (OMR/CSIR)', lat: 12.9890, lng: 80.2475 },
  { name: 'Kandanchavadi OMR Expressway', lat: 12.9680, lng: 80.2445 },
  { name: 'Velachery 100 Feet Bypass Link', lat: 12.9780, lng: 80.2220 },
  { name: 'Madipakkam Main Road Interchange', lat: 12.9640, lng: 80.1980 },
  { name: 'Mount Road / Anna Salai Gemini Flyover', lat: 13.0520, lng: 80.2510 },
  { name: 'Nandanam Signal Junction', lat: 13.0310, lng: 80.2370 },
  { name: 'Saidapet River Bridge Approach', lat: 13.0180, lng: 80.2240 },
  { name: 'Adyar Gate / Chamiers Road', lat: 13.0270, lng: 80.2520 },
  { name: 'Kotturpuram Canal Overpass', lat: 13.0220, lng: 80.2390 },
  { name: 'Central Railway Station Grand Artery', lat: 13.0820, lng: 80.2750 },
  { name: 'Poonamallee High Road Junction', lat: 13.0780, lng: 80.2300 },
  { name: 'Koyambedu CMBT Elevated Corridor', lat: 13.0690, lng: 80.1940 }
];

interface RawRoadRoute {
  path: [number, number][];
  distanceKm: number;
  durationMins: number;
  summary: string;
}

// Helper to query OSRM for actual road network geometry
async function fetchOsrmRoute(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
  waypoint?: { lat: number; lng: number }
): Promise<RawRoadRoute | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const coords = waypoint
      ? `${startLng.toFixed(5)},${startLat.toFixed(5)};${waypoint.lng.toFixed(5)},${waypoint.lat.toFixed(5)};${endLng.toFixed(5)},${endLat.toFixed(5)}`
      : `${startLng.toFixed(5)},${startLat.toFixed(5)};${endLng.toFixed(5)},${endLat.toFixed(5)}`;

    const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'SafePotholeAI/2.0 (OSRM Road Network Routing Engine)'
      }
    });

    clearTimeout(timeoutId);

    if (!res.ok) return null;
    const data = await res.json();

    if (data.code === 'Ok' && Array.isArray(data.routes) && data.routes.length > 0) {
      const topRoute = data.routes[0];
      const rawCoords = topRoute.geometry?.coordinates as [number, number][];
      if (!rawCoords || rawCoords.length < 2) return null;

      // Transform GeoJSON [lng, lat] to Leaflet [lat, lng]
      const pathCoordinates: [number, number][] = rawCoords.map(([lng, lat]) => [
        Math.round(lat * 100000) / 100000,
        Math.round(lng * 100000) / 100000
      ]);

      return {
        path: pathCoordinates,
        distanceKm: Math.round((topRoute.distance / 1000) * 10) / 10,
        durationMins: Math.max(1, Math.round(topRoute.duration / 60)),
        summary: topRoute.legs?.[0]?.summary || 'Road Network Corridor'
      };
    }
  } catch {
    // Graceful fallback to offline road corridor geometry
  }
  return null;
}

// Fallback road corridor generator using actual metropolitan road intersection anchors
function generateRealisticCorridorPath(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
  variant: 'direct' | 'bypass' | 'perimeter'
): RawRoadRoute {
  const directDist = haversineDistanceKm(startLat, startLng, endLat, endLng);

  // Find nearest realistic road junction to midpoint
  const midLat = (startLat + endLat) / 2;
  const midLng = (startLng + endLng) / 2;

  // Sort metropolitan junctions by proximity to route corridor
  const sortedJunctions = [...METRO_ROAD_JUNCTIONS].sort((a, b) => {
    const da = haversineDistanceKm(midLat, midLng, a.lat, a.lng);
    const db = haversineDistanceKm(midLat, midLng, b.lat, b.lng);
    return da - db;
  });

  const j1 = sortedJunctions[0];
  const j2 = sortedJunctions[1] || sortedJunctions[0];

  let path: [number, number][] = [];
  let distMult = 1.08;
  let speedKmh = 35;
  let summary = 'Direct Arterial Corridor';

  if (variant === 'direct') {
    path = [
      [startLat, startLng],
      [startLat * 0.7 + j1.lat * 0.3, startLng * 0.7 + j1.lng * 0.3],
      [j1.lat, j1.lng],
      [j1.lat * 0.3 + endLat * 0.7, j1.lng * 0.3 + endLng * 0.7],
      [endLat, endLng]
    ];
    distMult = 1.08;
    speedKmh = 36;
    summary = `Via ${j1.name} (Direct Corridor)`;
  } else if (variant === 'bypass') {
    path = [
      [startLat, startLng],
      [startLat * 0.6 + j1.lat * 0.4, startLng * 0.6 + j1.lng * 0.4],
      [j1.lat, j1.lng],
      [j2.lat, j2.lng],
      [j2.lat * 0.4 + endLat * 0.6, j2.lng * 0.4 + endLng * 0.6],
      [endLat, endLng]
    ];
    distMult = 1.18;
    speedKmh = 32;
    summary = `Via ${j1.name} & ${j2.name} (Secondary Bypass)`;
  } else {
    // Perimeter route (outer perimeter bypassing central flood zones)
    const deltaLat = endLat - startLat;
    const deltaLng = endLng - startLng;
    const orthoLat = -deltaLng * 0.22;
    const orthoLng = deltaLat * 0.22;

    path = [
      [startLat, startLng],
      [startLat + deltaLat * 0.25 + orthoLat, startLng + deltaLng * 0.25 + orthoLng],
      [midLat + orthoLat * 1.3, midLng + orthoLng * 1.3],
      [startLat + deltaLat * 0.75 + orthoLat, startLng + deltaLng * 0.75 + orthoLng],
      [endLat, endLng]
    ];
    distMult = 1.28;
    speedKmh = 38; // Outer elevated / ring roads have higher speed limits
    summary = 'Elevated Perimeter Expressway Bypass';
  }

  const distanceKm = Math.max(1.5, Math.round(directDist * distMult * 10) / 10);
  const durationMins = Math.max(2, Math.round((distanceKm / speedKmh) * 60));

  return { path, distanceKm, durationMins, summary };
}

/**
 * Multi-Criteria Road-Network Routing Engine
 * Recommends the highest-scoring feasible route considering:
 * - Real road network distances & ETAs (via OSRM with metropolitan fallback)
 * - Hazard exposure (cavity depth, waterlogging, submerged pothole counts)
 * - Multi-criteria scoring: best balance between safety, travel time, and distance
 */
export async function generateRouteOptions(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
  hazards: Hazard[]
): Promise<RouteOption[]> {
  const midLat = (startLat + endLat) / 2;
  const midLng = (startLng + endLng) / 2;
  const deltaLat = endLat - startLat;
  const deltaLng = endLng - startLng;

  // Waypoint candidates for alternative corridors
  const wp1 = { lat: midLat - deltaLng * 0.15, lng: midLng + deltaLat * 0.15 };
  const wp2 = { lat: midLat + deltaLng * 0.25, lng: midLng - deltaLat * 0.25 };

  // Attempt live OSRM routing in parallel
  const [osrmDirect, osrmBypass, osrmPerimeter] = await Promise.all([
    fetchOsrmRoute(startLat, startLng, endLat, endLng),
    fetchOsrmRoute(startLat, startLng, endLat, endLng, wp1),
    fetchOsrmRoute(startLat, startLng, endLat, endLng, wp2)
  ]);

  const source: 'osrm' | 'fallback' = osrmDirect ? 'osrm' : 'fallback';

  // Construct the 3 candidate corridors
  const directRoute = osrmDirect || generateRealisticCorridorPath(startLat, startLng, endLat, endLng, 'direct');
  const bypassRoute = osrmBypass || generateRealisticCorridorPath(startLat, startLng, endLat, endLng, 'bypass');
  const perimeterRoute = osrmPerimeter || generateRealisticCorridorPath(startLat, startLng, endLat, endLng, 'perimeter');

  // Candidate specifications
  const candidates: {
    id: 'fastest' | 'balanced' | 'safest';
    name: string;
    subtitle: string;
    raw: RawRoadRoute;
  }[] = [
    {
      id: 'fastest',
      name: 'Direct Corridor',
      subtitle: `Shortest travel distance (${directRoute.summary})`,
      raw: directRoute
    },
    {
      id: 'balanced',
      name: 'Intermediate Bypass',
      subtitle: `Moderate detour via ${bypassRoute.summary}`,
      raw: bypassRoute
    },
    {
      id: 'safest',
      name: 'Elevated Outer Perimeter',
      subtitle: `Perimeter corridor (${perimeterRoute.summary})`,
      raw: perimeterRoute
    }
  ];

  // Evaluate hazards and compute scores for each candidate
  const evaluatedRoutes = candidates.map((c) => {
    const hazardsOnRoute = findHazardsAlongPath(c.raw.path, hazards, 0.09); // 90m buffer

    let maxRiskScore = 0;
    let highRiskCount = 0;
    let submergedCount = 0;
    let totalHazardPenalty = 0;

    for (const h of hazardsOnRoute) {
      if (h.risk_score > maxRiskScore) maxRiskScore = h.risk_score;
      if (h.risk_level === 'HIGH') {
        highRiskCount++;
        totalHazardPenalty += 30;
      } else if (h.risk_level === 'MEDIUM') {
        totalHazardPenalty += 12;
      } else {
        totalHazardPenalty += 4;
      }
      if (h.is_water_filled) {
        submergedCount++;
        totalHazardPenalty += 8; // Extra penalty for invisible waterlogged craters
      }
    }

    let max_risk: RiskLevel = 'LOW';
    if (maxRiskScore >= 66) max_risk = 'HIGH';
    else if (maxRiskScore >= 31) max_risk = 'MEDIUM';

    // Safety score (0 to 100) strictly reflects road surface defect exposure
    const safetyScore = Math.max(10, Math.min(99, Math.round(100 - totalHazardPenalty)));

    // Extra delay penalty for slow-moving waterlogged corridors
    const hazardDelayMins = Math.round(hazardsOnRoute.length * 1.2 + highRiskCount * 2.5);
    const adjustedEtaMins = c.raw.durationMins + hazardDelayMins;

    return {
      id: c.id,
      name: c.name,
      subtitle: c.subtitle,
      distance_km: c.raw.distanceKm,
      eta_mins: adjustedEtaMins,
      hazards_count: hazardsOnRoute.length,
      max_risk,
      max_risk_score: maxRiskScore,
      safety_score: safetyScore,
      path_coordinates: c.raw.path,
      hazards_on_route: hazardsOnRoute,
      highRiskCount,
      submergedCount,
      routing_source: source,
      route_summary: '',
      is_recommended: false,
      composite_score: 0,
      recommendation_reason: ''
    };
  });

  // Minimum distance and ETA among candidates for normalization
  const minDistance = Math.min(...evaluatedRoutes.map(r => r.distance_km));
  const minEta = Math.min(...evaluatedRoutes.map(r => r.eta_mins));

  // Multi-Criteria Decision Analysis (MCDA)
  // Weights: Safety Index 60%, Duration Efficiency 25%, Distance Efficiency 15%
  for (const route of evaluatedRoutes) {
    const distEfficiency = Math.max(0, 100 - ((route.distance_km - minDistance) / minDistance) * 100);
    const timeEfficiency = Math.max(0, 100 - ((route.eta_mins - minEta) / minEta) * 100);
    const safetyIndex = route.safety_score;

    // Severe penalty if route has multiple high-risk submerged craters
    const highRiskPenalty = route.highRiskCount * 14;

    const compositeScore = Math.round(
      Math.max(15, Math.min(99, (safetyIndex * 0.60 + timeEfficiency * 0.25 + distEfficiency * 0.15) - highRiskPenalty))
    );

    route.composite_score = compositeScore;
  }

  // Pick highest scoring feasible candidate (not blindly safest)
  evaluatedRoutes.sort((a, b) => (b.composite_score || 0) - (a.composite_score || 0));
  const recommended = evaluatedRoutes[0];
  recommended.is_recommended = true;

  // Formulate objective summaries and explanations (without promising guaranteed safety)
  for (const r of evaluatedRoutes) {
    const highRiskPart = r.highRiskCount > 0
      ? `${r.highRiskCount} high-severity cavity spot${r.highRiskCount > 1 ? 's' : ''}`
      : 'zero high-risk craters';
    const subPart = r.submergedCount > 0 ? ` (${r.submergedCount} submerged by water)` : '';

    if (r.id === recommended.id) {
      r.recommendation_reason = `Recommended Safe Corridor: Achieves the highest composite feasibility score (${r.composite_score}/100) based on balanced travel time (${r.eta_mins} mins) and lowest road hazard exposure (${r.hazards_count} detected, ${highRiskPart}${subPart}). Source: ${source === 'osrm' ? 'OSRM Road Network' : 'Metropolitan Corridor Routing'}.`;
      r.route_summary = `Optimal balance of travel time and roadway safety. Avoids critical waterlogged craters while maintaining feasible travel duration.`;
    } else if (r.safety_score > recommended.safety_score) {
      r.recommendation_reason = `Higher road clearance (${r.safety_score}/100 safety) but requires a substantial distance detour (+${Math.round((r.distance_km - recommended.distance_km) * 10) / 10} km, +${r.eta_mins - recommended.eta_mins} mins).`;
      r.route_summary = `Substantial detour avoiding flood basins; travel duration is increased.`;
    } else {
      r.recommendation_reason = `Faster route corridor but exposes vehicle to ${r.hazards_count} roadway hazards (${r.highRiskCount} high-risk craters, ${r.submergedCount} submerged). Increased risk of vehicle tire or suspension impact.`;
      r.route_summary = `Direct path with elevated cavity risk. Passable only with reduced vehicle speed.`;
    }
  }

  // Restore standard presentation order: Safest, Balanced, Fastest
  const orderMap: Record<string, number> = { safest: 0, balanced: 1, fastest: 2 };
  evaluatedRoutes.sort((a, b) => (orderMap[a.id] ?? 99) - (orderMap[b.id] ?? 99));

  return evaluatedRoutes as RouteOption[];
}

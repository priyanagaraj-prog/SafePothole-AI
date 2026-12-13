import React from 'react';
import {
  ShieldAlert,
  MapPin,
  Route,
  Bell,
  CloudRain,
  Sun,
  CloudLightning,
  AlertTriangle,
  Droplets,
  ArrowRight,
  TrendingUp,
  Cpu,
  Layers,
  ChevronRight
} from 'lucide-react';
import { Hazard, WeatherData } from '../types.ts';

interface HomeDashboardProps {
  userLocation: { lat: number; lng: number };
  weather: WeatherData | null;
  hazards: Hazard[];
  onNavigateTab: (tab: string) => void;
  onSelectHazard: (hazard: Hazard) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  userLocation,
  weather,
  hazards,
  onNavigateTab,
  onSelectHazard
}) => {
  const activeHazards = hazards.filter(h => h.status === 'Active');
  const highRiskHazards = hazards.filter(h => h.risk_level === 'HIGH' && h.status !== 'Resolved');
  const waterfilledHazards = hazards.filter(h => h.is_water_filled && h.status !== 'Resolved');

  return (
    <div className="space-y-6">
      {/* Hero Welcome & Live Safety Status */}
      <div className="bg-gradient-to-r from-slate-900 via-cyan-950 to-blue-950 text-white rounded-3xl p-6 sm:p-8 shadow-lg border border-cyan-900/40 relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-semibold mb-4 border border-cyan-500/30">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            <span>Real-time Predictive Hazard Telemetry Active</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
            AI-Driven Water-Filled Pothole Risk Assessment & Safe Routing
          </h1>

          <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed">
            Protecting vehicles and drivers from concealed waterlogged roadway cavities through multi-source IoT sensor fusion, computer vision, and dynamic predictive risk routing.
          </p>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 mt-6">
            <button
              onClick={() => onNavigateTab('route')}
              className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-md shadow-cyan-500/25 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Route className="w-4 h-4" />
              <span>Find Safe Route</span>
            </button>

            <button
              onClick={() => onNavigateTab('alerts')}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs border border-white/20 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span>Passenger Warnings</span>
            </button>

            <button
              onClick={() => onNavigateTab('map')}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs border border-white/20 transition-all flex items-center gap-2 cursor-pointer"
            >
              <MapPin className="w-4 h-4" />
              <span>Explore Live Map</span>
            </button>
          </div>
        </div>

        {/* Decorative Water Ripple background graphic */}
        <div className="absolute -right-16 -bottom-16 w-80 h-80 rounded-full bg-cyan-500/10 pointer-events-none blur-2xl" />
      </div>

      {/* Critical High Risk Warning Banner (if any) */}
      {highRiskHazards.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3.5 animate-fadeIn">
          <div className="p-2 rounded-xl bg-red-100 text-red-600 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-red-900 text-sm">
                {highRiskHazards.length} High-Risk Waterlogged Road Segments Detected
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-red-200 text-red-800">
                Action Required
              </span>
            </div>
            <p className="text-xs text-red-700 mt-1 leading-relaxed">
              Submerged potholes over 12 cm depth are actively concealed by rainfall runoff near Anna Salai, OMR, and Velachery corridors. Check route recommendations before departure.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('map')}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-red-700 hover:text-red-900 shrink-0 underline"
          >
            <span>View Hazards</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Grid: Location, Weather & Hazard Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Card 1: Current GPS */}
        <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-semibold uppercase tracking-wider text-[10px]">Your Location</span>
              <MapPin className="w-4 h-4 text-cyan-600" />
            </div>
            <p className="text-base font-bold text-slate-900">Chennai Metro</p>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              {userLocation.lat.toFixed(4)}° N, {userLocation.lng.toFixed(4)}° E
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <span className="text-emerald-700 font-medium flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> GPS Locked
            </span>
            <button
              onClick={() => onNavigateTab('map')}
              className="text-cyan-600 font-semibold hover:underline"
            >
              Center Map
            </button>
          </div>
        </div>

        {/* Card 2: Current Weather */}
        <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-semibold uppercase tracking-wider text-[10px]">Live Weather & Rain</span>
              {weather?.condition === 'Heavy Rain' || weather?.condition === 'Severe Waterlogging' ? (
                <CloudLightning className="w-4 h-4 text-purple-600" />
              ) : (
                <CloudRain className="w-4 h-4 text-cyan-600" />
              )}
            </div>
            <p className="text-base font-bold text-slate-900">{weather?.condition || 'Moderate Rain'}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Precipitation: <strong className="text-blue-700">{weather?.rainfall_mmh} mm/h</strong>
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
            <span>Temp: {weather?.temperature_c}°C</span>
            <span>Humidity: {weather?.humidity_pct}%</span>
          </div>
        </div>

        {/* Card 3: Water-Filled Potholes */}
        <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-semibold uppercase tracking-wider text-[10px]">Water-Filled Traps</span>
              <Droplets className="w-4 h-4 text-cyan-600" />
            </div>
            <p className="text-2xl font-black text-cyan-700">{waterfilledHazards.length}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Submerged & optically hidden
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
            <span>Active IoT Telemetry</span>
            <span className="text-cyan-700 font-semibold">Sensor Synced</span>
          </div>
        </div>

        {/* Card 4: High-Risk Zones */}
        <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-2">
              <span className="font-semibold uppercase tracking-wider text-[10px]">High-Risk Corridors</span>
              <AlertTriangle className="w-4 h-4 text-red-500" />
            </div>
            <p className="text-2xl font-black text-red-600">{highRiskHazards.length}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Critical vehicle damage risk
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
            <span>Score ≥ 66/100</span>
            <span className="text-red-600 font-semibold">Reroute Advised</span>
          </div>
        </div>
      </div>

      {/* Nearby Active Hazards Feed */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-slate-900 text-base">
              Nearby Active Road Hazards & IoT Sensor Feeds
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live updates from ultrasonic depth sensors, citizen uploads, and weather tracking
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('map')}
            className="text-xs font-semibold text-cyan-600 hover:text-cyan-700 flex items-center gap-1"
          >
            <span>Open Map View</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {hazards.slice(0, 6).map((h) => {
            const isHigh = h.risk_level === 'HIGH';
            const isMed = h.risk_level === 'MEDIUM';

            return (
              <div
                key={h.id}
                onClick={() => onSelectHazard(h)}
                className="p-4 rounded-xl border border-slate-200 hover:border-cyan-500/80 bg-slate-50/50 hover:bg-white transition-all cursor-pointer shadow-2xs hover:shadow-xs group"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    isHigh
                      ? 'bg-red-100 text-red-700 border border-red-200'
                      : isMed
                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}>
                    {h.risk_level} RISK • {h.risk_score}/100
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {h.detection_source.includes('IoT') ? '📡 ESP32 IoT' : '📷 Vision AI'}
                  </span>
                </div>

                <h4 className="font-bold text-slate-900 text-sm line-clamp-1 group-hover:text-cyan-700 transition-colors">
                  {h.location_name}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">{h.road_name}</p>

                <div className="grid grid-cols-3 gap-1.5 p-2 mt-3 rounded-lg bg-white border border-slate-100 text-center text-xs">
                  <div>
                    <span className="text-[9px] text-slate-400 block uppercase">Depth</span>
                    <span className="font-bold text-slate-800">{h.depth_cm} cm</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 block uppercase">Water</span>
                    <span className="font-bold text-cyan-700">{h.water_level_cm} cm</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 block uppercase">Rain</span>
                    <span className="font-bold text-blue-700">{h.rainfall_mmh} mm</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                  {h.risk_explanation}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

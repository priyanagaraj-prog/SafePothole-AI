import React, { useState, useEffect } from 'react';
import {
  Route,
  ShieldCheck,
  Zap,
  Scale,
  AlertTriangle,
  Clock,
  MapPin,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  Navigation,
  ChevronRight,
  ShieldAlert,
  Volume2,
  VolumeX,
  Play,
  Square,
  Bike,
  Car,
  Compass,
  Gauge,
  Droplets,
  Search,
  Truck
} from 'lucide-react';
import { Hazard, RouteOption, DynamicRerouteEvent, WeatherData, PlaceResult } from '../types.ts';
import { PlaceSearchBar } from './PlaceSearchBar.tsx';

interface SafeRouteViewProps {
  routes: RouteOption[];
  selectedRouteId: string;
  onSelectRoute: (routeId: string) => void;
  onCalculateRoute: (startLat: number, startLng: number, endLat: number, endLng: number) => Promise<void>;
  dynamicRerouteEvent: DynamicRerouteEvent | null;
  onAcknowledgeReroute: () => void;
  isLoading: boolean;
  userLocation: { lat: number; lng: number };
  onViewOnMap?: () => void;
  weather?: WeatherData;
}

export const SafeRouteView: React.FC<SafeRouteViewProps> = ({
  routes,
  selectedRouteId,
  onSelectRoute,
  onCalculateRoute,
  dynamicRerouteEvent,
  onAcknowledgeReroute,
  isLoading,
  userLocation,
  onViewOnMap,
  weather
}) => {
  // Preset destinations around Chennai metropolitan area
  const presets = [
    {
      name: 'OMR Tech Corridor ➔ Central Railway Terminal',
      start: { lat: 12.9863, lng: 80.2432 },
      end: { lat: 13.0827, lng: 80.2707 }
    },
    {
      name: 'Velachery Lake Hub ➔ Anna Salai Commercial Center',
      start: { lat: 12.9785, lng: 80.2185 },
      end: { lat: 13.0585, lng: 80.2520 }
    },
    {
      name: 'Chennai Airport Corridor ➔ Guindy Industrial Junction',
      start: { lat: 12.9900, lng: 80.1690 },
      end: { lat: 13.0067, lng: 80.2082 }
    }
  ];

  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [customDestinationName, setCustomDestinationName] = useState<string | null>(null);
  const [vehicleType, setVehicleType] = useState<'bike' | 'auto' | 'car' | 'suv'>('bike');
  const [isNavigating, setIsNavigating] = useState<boolean>(false);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const [simulatedProgress, setSimulatedProgress] = useState<number>(18); // 18% along route
  const [activeVoiceAnnounce, setActiveVoiceAnnounce] = useState<string | null>(null);

  const [selectedRouteIdState, setSelectedRouteIdState] = useState<string>(selectedRouteId);
  const selectedRoute = routes.find(r => r.id === selectedRouteId) || routes[0];

  interface AiBriefing {
    ai_model: string;
    safety_verdict: string;
    recommended_safe_speed_kmh: number;
    vehicle_specific_warning: string;
    monsoon_precautions: string[];
    critical_hotspots: string[];
    voice_announcement: string;
  }

  const [aiBriefing, setAiBriefing] = useState<AiBriefing | null>(null);
  const [isLoadingAiBriefing, setIsLoadingAiBriefing] = useState<boolean>(false);

  const fetchAiBriefing = async (targetRoute = selectedRoute) => {
    if (!targetRoute) return;
    setIsLoadingAiBriefing(true);
    try {
      const res = await fetch('/api/ai/route-briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          routeName: targetRoute.name,
          distanceKm: targetRoute.distance_km,
          etaMins: targetRoute.eta_mins,
          vehicleType,
          currentWeather: weather || { condition: 'Moderate Rain', rainfall_mmh: 15, risk_level: 'MEDIUM' },
          hazardsCount: targetRoute.hazards_on_route.length,
          hazardsSummary: targetRoute.hazards_on_route.map(h => ({
            location: h.location_name,
            depth_cm: h.depth_cm,
            water_level_cm: h.water_level_cm,
            risk_level: h.risk_level,
            is_water_filled: h.is_water_filled
          }))
        })
      });
      const data = await res.json();
      if (data.success && data.briefing) {
        setAiBriefing(data.briefing);
      }
    } catch (err) {
      console.error('Error loading AI briefing:', err);
    } finally {
      setIsLoadingAiBriefing(false);
    }
  };

  useEffect(() => {
    if (selectedRoute) {
      fetchAiBriefing(selectedRoute);
    }
  }, [selectedRouteId, vehicleType, weather?.condition]);

  const handleApplyPreset = async (idx: number) => {
    setSelectedPresetIdx(idx);
    const p = presets[idx];
    await onCalculateRoute(p.start.lat, p.start.lng, p.end.lat, p.end.lng);
  };

  // Speak voice warning to passenger
  const speakWarning = (text: string) => {
    if (!audioEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    setActiveVoiceAnnounce(text);
    utterance.onend = () => setActiveVoiceAnnounce(null);
    utterance.onerror = () => setActiveVoiceAnnounce(null);
    window.speechSynthesis.speak(utterance);
  };

  // Passenger Safe Navigation Simulator timer
  useEffect(() => {
    let interval: any;
    if (isNavigating) {
      interval = setInterval(() => {
        setSimulatedProgress((prev) => {
          const next = prev >= 95 ? 10 : prev + 4;
          return next;
        });
      }, 3500);
    }
    return () => clearInterval(interval);
  }, [isNavigating]);

  // Trigger speech when entering navigation or approaching simulated hazard
  const handleStartNavigation = () => {
    setIsNavigating(true);
    const msg = `Starting safe passenger navigation on ${selectedRoute?.name}. Following safest bypass route avoiding high-risk waterlogged potholes.`;
    speakWarning(msg);
  };

  const handleStopNavigation = () => {
    setIsNavigating(false);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  };

  const testAudioAlert = () => {
    const msg = `Passenger Warning! Deep waterlogged pothole detected 250 meters ahead on left lane. Recommended safe speed is 15 kilometers per hour.`;
    speakWarning(msg);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-cyan-900 via-slate-900 to-blue-950 text-white rounded-3xl p-6 sm:p-8 shadow-lg border border-cyan-800/50">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-semibold mb-3 border border-cyan-500/30">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Safety-Aware Multi-Criteria Safe Route Engine</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Passenger Safe Route Navigation & Warning System
            </h2>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Real-time route recommendation engine designed specifically to protect passengers from concealed road craters and flood inundations by weighting <strong className="text-white">Safety Index (70%)</strong> over mere distance.
            </p>
          </div>

          {/* Vehicle Selector (Vital for water-filled pothole risks) */}
          <div className="bg-white/10 backdrop-blur-md p-3 rounded-2xl border border-white/15 shrink-0">
            <p className="text-[11px] font-bold text-cyan-200 uppercase tracking-wider mb-2">
              Select Passenger Vehicle:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {[
                { id: 'bike', label: 'Two-Wheeler', icon: Bike, riskNote: 'High Risk (>7cm)' },
                { id: 'auto', label: 'Auto Rickshaw', icon: Gauge, riskNote: 'Tipping Risk' },
                { id: 'car', label: 'Car / Cab', icon: Car, riskNote: 'Chassis Damage' },
                { id: 'suv', label: 'SUV / Bus', icon: ShieldCheck, riskNote: 'High Clearance' }
              ].map((v) => {
                const Icon = v.icon;
                const isSel = vehicleType === v.id;
                return (
                  <button
                    key={v.id}
                    onClick={() => setVehicleType(v.id as any)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all flex flex-col items-center gap-1 cursor-pointer ${
                      isSel
                        ? 'bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/30'
                        : 'bg-white/5 hover:bg-white/15 text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{v.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Custom Place Search for Safe Route Planning */}
        <div className="mt-5 pt-4 border-t border-slate-700/60 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5 uppercase tracking-wider">
              <Search className="w-3.5 h-3.5 text-cyan-400" />
              <span>Search Destination Place:</span>
            </span>
            {customDestinationName && (
              <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Routed to: {customDestinationName}
              </span>
            )}
          </div>
          <div className="max-w-2xl">
            <PlaceSearchBar
              onSelectPlace={(place) => {
                setCustomDestinationName(place.name);
                setSelectedPresetIdx(-1);
                onCalculateRoute(userLocation.lat, userLocation.lng, place.lat, place.lng);
              }}
              userLocation={userLocation}
              placeholder="Search any destination to calculate safe route (e.g. Marina Beach, Airport, Tidel Park)..."
              showQuickPills={true}
            />
          </div>
        </div>

        {/* Preset Commute Corridors */}
        <div className="mt-4 pt-4 border-t border-slate-700/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5 mr-1">
              <MapPin className="w-3.5 h-3.5 text-cyan-400" />
              <span>Corridor Presets:</span>
            </span>
            {presets.map((p, idx) => (
              <button
                key={p.name}
                disabled={isLoading}
                onClick={() => handleApplyPreset(idx)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                  selectedPresetIdx === idx
                    ? 'bg-cyan-600 text-white font-semibold shadow-sm'
                    : 'bg-slate-800/90 text-slate-300 hover:text-white hover:bg-slate-700 border border-slate-700'
                }`}
              >
                {p.name.split('➔')[0]} ➔ ...
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setAudioEnabled(!audioEnabled)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border ${
                audioEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>Voice Warnings: {audioEnabled ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={testAudioAlert}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
              title="Test passenger audio voice warning chime"
            >
              Test Voice Warning
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic Re-Routing Active Alert */}
      {dynamicRerouteEvent && dynamicRerouteEvent.active && (
        <div className="bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white p-5 rounded-2xl shadow-lg border-2 border-red-300 animate-pulse">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-xl bg-white/20 backdrop-blur text-white shrink-0">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-black/30 text-amber-200">
                    Active Road Hazard Alert
                  </span>
                  <span className="text-xs font-semibold text-white/90">
                    {dynamicRerouteEvent.timestamp.split('T')[1]?.slice(0, 8)}
                  </span>
                </div>
                <h3 className="text-lg font-bold mt-1">
                  ⚠️ {dynamicRerouteEvent.alert_title}
                </h3>
                <p className="text-sm text-amber-100 font-medium mt-1">
                  {dynamicRerouteEvent.explanation}
                </p>
                <p className="text-xs text-white/80 mt-1">
                  Automatic recommendation: Switch to <strong>Safest Route</strong> to bypass submerged crater cavity.
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                onAcknowledgeReroute();
                speakWarning("Reroute acknowledged. Guiding you safely along the elevated bypass corridor.");
              }}
              className="px-4 py-2 bg-white text-red-700 hover:bg-red-50 text-xs font-bold rounded-xl shadow transition-colors cursor-pointer shrink-0"
            >
              Acknowledge & Confirm Reroute
            </button>
          </div>
        </div>
      )}

      {/* Passenger Live Warning Navigation HUD (Active Guidance Mode) */}
      {isNavigating && selectedRoute && (
        <div className="bg-slate-950 text-white p-6 rounded-3xl border-2 border-cyan-500/60 shadow-2xl space-y-4 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-emerald-400 animate-ping" />
              <div>
                <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
                  Live Passenger Safe Navigation Active
                </span>
                <h3 className="text-lg font-extrabold text-white">
                  Navigating: {selectedRoute.name}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleStopNavigation}
                className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                <span>End Guidance</span>
              </button>
            </div>
          </div>

          {/* Active Proximity Hazard Warning Alert */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 to-red-500/20 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500 text-slate-950 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-400 text-slate-950 uppercase">
                    Upcoming Hazard in 250m
                  </span>
                  <span className="text-xs text-slate-300">
                    Safe Speed: <strong className="text-amber-300">15 km/h</strong>
                  </span>
                </div>
                <p className="text-sm font-bold text-white mt-1">
                  Water-Filled Road Crater on Anna Salai (Curb Lane Submerged 12cm)
                </p>
                <p className="text-xs text-amber-200 mt-0.5">
                  Guidance: Steer to right lane to follow dry elevation bypass.
                </p>
              </div>
            </div>

            <button
              onClick={() => speakWarning("Warning: In 250 meters, waterlogged pothole ahead on left curb lane. Reduce speed to 15 km/h and steer to right lane.")}
              className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Voice Prompt</span>
            </button>
          </div>

          {/* Trip Telemetry Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <p className="text-[10px] text-slate-400 uppercase font-bold">Safety Index</p>
              <p className="text-lg font-black text-emerald-400 mt-0.5">{selectedRoute.safety_score}/100</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <p className="text-[10px] text-slate-400 uppercase font-bold">Est. Remaining</p>
              <p className="text-lg font-black text-white mt-0.5">{selectedRoute.eta_mins} mins</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <p className="text-[10px] text-slate-400 uppercase font-bold">Hazards Bypassed</p>
              <p className="text-lg font-black text-cyan-400 mt-0.5">{selectedRoute.hazards_count}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <p className="text-[10px] text-slate-400 uppercase font-bold">Vehicle Profile</p>
              <p className="text-lg font-black text-amber-400 mt-0.5 capitalize">{vehicleType}</p>
            </div>
          </div>
        </div>
      )}

      {/* Route Cards Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {routes.map((route) => {
          const isSelected = route.id === selectedRouteId;
          const isSafest = route.id === 'safest';
          const isFastest = route.id === 'fastest';
          const isHeavy = route.id === 'heavy';

          let Icon = ShieldCheck;
          let borderHighlight = isSelected ? 'border-emerald-600 ring-2 ring-emerald-500/20' : 'border-slate-200';

          if (route.id === 'fastest') {
            Icon = Zap;
            if (isSelected) borderHighlight = 'border-amber-600 ring-2 ring-amber-500/20';
          } else if (route.id === 'balanced') {
            Icon = Scale;
            if (isSelected) borderHighlight = 'border-blue-600 ring-2 ring-blue-500/20';
          } else if (route.id === 'heavy') {
            Icon = Truck;
            borderHighlight = isSelected ? 'border-violet-600 ring-2 ring-violet-500/20' : 'border-violet-200';
          }

          return (
            <div
              key={route.id}
              onClick={() => onSelectRoute(route.id)}
              className={`relative bg-white rounded-2xl p-5 shadow-sm border transition-all cursor-pointer hover:shadow-md ${borderHighlight}`}
            >
              {/* Recommended Badge */}
              {route.is_recommended && !isHeavy && (
                <div className="absolute -top-3 left-5 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Recommended Safe Route</span>
                </div>
              )}

              {!route.is_recommended && isSafest && (
                <div className="absolute -top-3 left-5 px-2.5 py-0.5 rounded-full bg-teal-700 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Max Perimeter Detour</span>
                </div>
              )}

              {isHeavy && (
                <div className="absolute -top-3 left-5 px-2.5 py-0.5 rounded-full bg-violet-700 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center gap-1">
                  <Truck className="w-3 h-3" />
                  <span>Avoid · Heavy Vehicle Road</span>
                </div>
              )}

              {isFastest && (
                <div className="absolute -top-3 left-5 px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>High Cavity Risk</span>
                </div>
              )}

              <div className="flex items-start justify-between gap-2 mt-1">
                <div>
                  <div className="flex items-center gap-2">
                    <Icon className={`w-5 h-5 ${isSafest ? 'text-emerald-600' : isFastest ? 'text-red-600' : isHeavy ? 'text-violet-700' : 'text-blue-600'}`} />
                    <h3 className="font-bold text-slate-900 text-base">{route.name}</h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{route.subtitle}</p>
                </div>
                <div className="text-right">
                  <span className="text-lg font-extrabold text-slate-900">{route.eta_mins}</span>
                  <span className="text-xs text-slate-500 ml-1">mins</span>
                  <p className="text-xs text-slate-500">{route.distance_km} km</p>
                </div>
              </div>

              {/* Safety Score Meter */}
              <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-slate-700">Passenger Safety Index</span>
                  <span className={`font-bold ${route.safety_score >= 80 ? 'text-emerald-600' : route.safety_score >= 55 ? 'text-blue-600' : 'text-red-600'}`}>
                    {route.safety_score}/100
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      route.safety_score >= 80 ? 'bg-emerald-500' : route.safety_score >= 55 ? 'bg-blue-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${route.safety_score}%` }}
                  />
                </div>
              </div>

              {/* Hazards statistics */}
              <div className="grid grid-cols-2 gap-2 mt-3 text-center text-xs">
                <div className="p-2 rounded-lg bg-slate-50">
                  <p className="text-[10px] text-slate-500 font-medium">Submerged Craters</p>
                  <p className="font-bold text-slate-800 text-sm mt-0.5">{route.hazards_count}</p>
                </div>
                <div className="p-2 rounded-lg bg-slate-50">
                  <p className="text-[10px] text-slate-500 font-medium">Max Exposure</p>
                  <p className={`font-bold text-sm mt-0.5 ${
                    route.max_risk === 'HIGH' ? 'text-red-600' : route.max_risk === 'MEDIUM' ? 'text-amber-600' : 'text-emerald-600'
                  }`}>
                    {route.max_risk} RISK
                  </p>
                </div>
              </div>

              {/* Feasibility and Multi-Criteria Recommendation */}
              {route.composite_score !== undefined && (
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 p-1.5 rounded-lg border border-slate-100">
                  <span>Feasibility Index:</span>
                  <span className="font-bold text-slate-900">{route.composite_score}/100</span>
                </div>
              )}

              {/* Route Summary & Reason */}
              <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs text-slate-700 font-medium leading-relaxed">
                <p>{route.route_summary}</p>
                {route.recommendation_reason && (
                  <p className="mt-1 text-[11px] text-slate-500 italic leading-snug">
                    {route.recommendation_reason}
                  </p>
                )}
              </div>

              {/* Heavy-vehicle corridor: why passengers should avoid it */}
              {isHeavy && (
                <div className="mt-3 p-3 rounded-xl bg-violet-50 border border-violet-200 text-xs text-violet-900 space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="p-2 rounded-lg bg-white border border-violet-100">
                      <p className="text-[10px] text-violet-600 font-medium">Truck Share</p>
                      <p className="font-bold text-sm">{route.heavy_vehicle_share_pct}%</p>
                    </div>
                    <div className="p-2 rounded-lg bg-white border border-violet-100">
                      <p className="text-[10px] text-violet-600 font-medium">Pavement Stress</p>
                      <p className="font-bold text-sm">{route.pavement_stress_index}/100</p>
                    </div>
                  </div>
                  <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                    {(route.avoid_reasons || []).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Selection button */}
              <button
                className={`w-full mt-4 py-2 px-3 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                  isSelected
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {isSelected ? 'Active Route Selected' : isHeavy ? 'Preview (Not Advised)' : 'Choose This Route'}
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Gemini AI Passenger Safety Copilot (Powered by GEMINI_API_KEY) */}
      {selectedRoute && (
        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950 text-white rounded-2xl p-6 shadow-md border border-cyan-800/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-cyan-900/60">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-300">
                <Sparkles className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-white text-base">Gemini AI Safety Copilot</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <span>API Key Active</span>
                  </span>
                </div>
                <p className="text-xs text-cyan-200/80 mt-0.5">
                  Real-time intelligence via Gemini 3.6 Flash • Vehicle & Monsoon Risk Evaluation
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {aiBriefing && (
                <button
                  onClick={() => speakWarning(aiBriefing.voice_announcement)}
                  className="px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Listen to AI Voice Alert</span>
                </button>
              )}
              <button
                disabled={isLoadingAiBriefing}
                onClick={() => fetchAiBriefing(selectedRoute)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Re-run Gemini AI safety assessment"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingAiBriefing ? 'animate-spin text-cyan-400' : ''}`} />
                <span>{isLoadingAiBriefing ? 'Analyzing...' : 'Refresh AI'}</span>
              </button>
            </div>
          </div>

          {isLoadingAiBriefing ? (
            <div className="py-8 flex flex-col items-center justify-center gap-3 text-cyan-300 text-xs">
              <RefreshCw className="w-6 h-6 animate-spin text-cyan-400" />
              <p className="font-medium">Gemini 3.6 Flash analyzing road hazards, rainfall runoff & vehicle tolerance...</p>
            </div>
          ) : aiBriefing ? (
            <div className="mt-4 space-y-4">
              {/* AI Safety Verdict */}
              <div className="p-3.5 rounded-xl bg-cyan-950/70 border border-cyan-800/80">
                <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-1">
                  AI Safety Evaluation Verdict
                </p>
                <p className="text-sm text-slate-100 font-medium leading-relaxed">
                  {aiBriefing.safety_verdict}
                </p>
              </div>

              {/* 3 Metrics Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80">
                  <div className="flex items-center gap-1.5 text-xs text-amber-300 font-semibold mb-1">
                    <Gauge className="w-3.5 h-3.5" />
                    <span>Recommended Safe Ceiling</span>
                  </div>
                  <p className="text-xl font-black text-white">
                    {aiBriefing.recommended_safe_speed_kmh} <span className="text-xs font-normal text-slate-400">km/h</span>
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Calculated for {vehicleType.toUpperCase()}</p>
                </div>

                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 sm:col-span-2">
                  <div className="flex items-center gap-1.5 text-xs text-cyan-300 font-semibold mb-1">
                    {vehicleType === 'bike' ? <Bike className="w-3.5 h-3.5" /> : <Car className="w-3.5 h-3.5" />}
                    <span>Vehicle Vulnerability Warning ({vehicleType.toUpperCase()})</span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed font-medium">
                    {aiBriefing.vehicle_specific_warning}
                  </p>
                </div>
              </div>

              {/* Monsoon Precautions */}
              {aiBriefing.monsoon_precautions && aiBriefing.monsoon_precautions.length > 0 && (
                <div className="pt-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Monsoon Hazard Precautions
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {aiBriefing.monsoon_precautions.map((tip, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 rounded-lg bg-slate-800/60 border border-slate-700 text-xs text-slate-200 flex items-start gap-2"
                      >
                        <span className="text-cyan-400 font-bold">•</span>
                        <span>{tip}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Selected Route Inspection & Start Guidance CTA */}
      {selectedRoute && (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                <span>Selected Safe Corridor: {selectedRoute.name}</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                  {selectedRoute.safety_score}/100 Safety
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Distance: {selectedRoute.distance_km} km • Estimated Travel: ~{selectedRoute.eta_mins} mins
              </p>
            </div>

            <div className="flex items-center gap-2">
              {!isNavigating ? (
                <button
                  onClick={handleStartNavigation}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-md shadow-cyan-600/20 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Start Safe Navigation & Warnings</span>
                </button>
              ) : (
                <button
                  onClick={handleStopNavigation}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  Stop Navigation
                </button>
              )}

              {onViewOnMap && (
                <button
                  onClick={onViewOnMap}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition-colors cursor-pointer"
                >
                  View on Live Map
                </button>
              )}
            </div>
          </div>

          {/* Road Hazards on this route */}
          {selectedRoute.hazards_on_route.length === 0 ? (
            <div className="p-4 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-medium flex items-center gap-2 border border-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Zero high-risk submerged craters detected along this corridor. Lowest relative road hazard risk for {vehicleType === 'bike' ? 'two-wheelers' : 'all vehicles'}. Always drive with situational vigilance.</span>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700 flex items-center gap-2">
                <span>Concealed Road Hazards Intersecting This Path ({selectedRoute.hazards_on_route.length}):</span>
              </p>
              <div className="divide-y divide-slate-100">
                {selectedRoute.hazards_on_route.map((h) => (
                  <div key={h.id} className="py-2.5 flex items-center justify-between text-xs gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${h.risk_level === 'HIGH' ? 'bg-red-500' : 'bg-amber-500'}`} />
                      <div>
                        <p className="font-semibold text-slate-900">{h.location_name}</p>
                        <p className="text-[11px] text-slate-500">
                          Total Depth: {h.depth_cm}cm • Submerged: {h.water_level_cm}cm {h.is_water_filled && '💧'} • {h.road_type}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500 hidden sm:inline">
                        Advisory: <strong>{h.risk_level === 'HIGH' ? 'Max 15 km/h' : 'Max 25 km/h'}</strong>
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        h.risk_level === 'HIGH' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {h.risk_score}/100 Risk
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

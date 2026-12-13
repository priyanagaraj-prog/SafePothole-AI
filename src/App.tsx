import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar.tsx';
import { SimulationBar } from './components/SimulationBar.tsx';
import { HomeDashboard } from './components/HomeDashboard.tsx';
import { LiveMap } from './components/LiveMap.tsx';
import { SafeRouteView } from './components/SafeRouteView.tsx';
import { AlertsView } from './components/AlertsView.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { NoveltyModal } from './components/NoveltyModal.tsx';
import { CitizenFeedbackView } from './components/CitizenFeedbackView.tsx';
import { MunicipalDashboard } from './components/MunicipalDashboard.tsx';
import { WorkerDashboard } from './components/WorkerDashboard.tsx';
import {
  Hazard,
  WeatherData,
  Report,
  MaintenanceRecord,
  AnalyticsData,
  RouteOption,
  DynamicRerouteEvent,
  WeatherCondition,
  IssueType
} from './types.ts';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('map');
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [isNoveltyOpen, setIsNoveltyOpen] = useState<boolean>(false);

  const [hazards, setHazards] = useState<Hazard[]>([]);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [maintenanceRecords, setMaintenanceRecords] = useState<MaintenanceRecord[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  // User GPS position
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number }>({
    lat: 13.0400,
    lng: 80.2400
  });

  // Routing State
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('safest');
  const [dynamicRerouteEvent, setDynamicRerouteEvent] = useState<DynamicRerouteEvent | null>(null);
  const [selectedHazard, setSelectedHazard] = useState<Hazard | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Acquire live geolocation if permission granted
  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          // If within India or reasonable vicinity, use it, else default to realistic Chennai hub
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          if (lat >= 8 && lat <= 35 && lng >= 68 && lng <= 97) {
            setUserLocation({ lat, lng });
          }
        },
        () => {
          // Keep default
        }
      );
    }
  }, []);

  // Fetch all initial data
  const fetchData = async () => {
    try {
      const [hazRes, weaRes, repRes, mntRes, anaRes] = await Promise.all([
        fetch('/api/hazards'),
        fetch('/api/weather'),
        fetch('/api/reports'),
        fetch('/api/maintenance'),
        fetch('/api/analytics')
      ]);

      const [hazData, weaData, repData, mntData, anaData] = await Promise.all([
        hazRes.json(),
        weaRes.json(),
        repRes.json(),
        mntRes.json(),
        anaRes.json()
      ]);

      if (hazData.success) setHazards(hazData.hazards);
      if (weaData.success) setWeather(weaData.weather);
      if (repData.success) setReports(repData.reports);
      if (mntData.success) setMaintenanceRecords(mntData.records);
      if (anaData.success) setAnalytics(anaData.analytics);
    } catch (err) {
      console.error('Data fetch error:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Initialize Route Options
  const calculateRoutes = async (
    startLat = 12.9863,
    startLng = 80.2432,
    endLat = 13.0827,
    endLng = 80.2707
  ) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/route-recommendation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          start_lat: startLat,
          start_lng: startLng,
          end_lat: endLat,
          end_lng: endLng
        })
      });
      const data = await res.json();
      if (data.success && data.routes) {
        setRoutes(data.routes);
        const rec = data.routes.find((r: any) => r.is_recommended) || data.routes[0];
        setSelectedRouteId(rec ? rec.id : 'safest');
      }
    } catch (err) {
      console.error('Route calculation error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    calculateRoutes();
  }, []);

  // Refresh live weather from Open-Meteo
  const handleRefreshLiveWeather = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/weather?lat=${userLocation.lat}&lng=${userLocation.lng}&live=true`);
      const data = await res.json();
      if (data.success && data.weather) {
        setWeather(data.weather);
        await fetchData();
        await calculateRoutes();
      }
    } catch (err) {
      console.error('Weather sync error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Weather Simulation handler (Section 16)
  const handleSimulateWeather = async (condition: WeatherCondition) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/weather/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ condition })
      });
      const data = await res.json();
      if (data.success) {
        setWeather(data.weather);
        // Refresh hazards with new recalculated risk scores
        await fetchData();
        // Recalculate routes to reflect newly flooded segments
        await calculateRoutes();
      }
    } catch (err) {
      console.error('Weather simulation error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // IoT Sensor Telemetry Feed handler (Section 2)
  const handleTriggerSensorData = async () => {
    try {
      const potholeDepth = Math.round((12 + Math.random() * 8) * 10) / 10;
      const waterLevel = Math.round((6 + Math.random() * 10) * 10) / 10;
      const rainIntensity = weather?.rainfall_mmh ? Math.max(weather.rainfall_mmh, 15) : 24.0;

      const res = await fetch('/api/esp32/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id: 'ESP32-NODE-OMR-01',
          location_name: 'Old Mahabalipuram Road (Kandanchavadi)',
          latitude: 12.9690,
          longitude: 80.2440,
          baseline_height_cm: 25.0,
          ultrasonic_distance_cm: 25.0 + potholeDepth,
          pothole_depth_cm: potholeDepth,
          water_level_cm: waterLevel,
          rain_intensity_mmh: rainIntensity,
          rain_detected: true,
          temperature_c: 26.5,
          humidity_pct: 88,
          battery_pct: 92,
          wifi_rssi_dbm: -62,
          uptime_seconds: 48000
        })
      });
      const data = await res.json();
      if (data.success) {
        await fetchData();
      }
    } catch (err) {
      console.error('Sensor push error:', err);
    }
  };

  // Dynamic Re-Routing Event simulation (Section 7)
  const handleTriggerRerouteEvent = () => {
    // If currently not on route tab, navigate there
    if (activeTab !== 'route') {
      setActiveTab('route');
    }

    const event: DynamicRerouteEvent = {
      active: true,
      alert_title: 'Hazard Detected Ahead',
      hazard_ahead_name: 'High-Risk Submerged Pothole on Anna Salai Corridor',
      distance_ahead_m: 600,
      old_route_id: 'fastest',
      new_route_id: 'safest',
      explanation: 'Route dynamically updated because a High-Risk water-filled pothole (depth 16.5 cm, water level 11.2 cm) was detected 600 m ahead on the active corridor.',
      timestamp: new Date().toISOString()
    };

    setDynamicRerouteEvent(event);
    setSelectedRouteId('safest');
  };

  const handleAcknowledgeReroute = () => {
    setDynamicRerouteEvent(null);
  };

  // Community Verification handler (Section 9)
  const handleVerifyHazard = async (id: string, voteType: 'confirm' | 'incorrect' | 'resolved') => {
    try {
      const res = await fetch(`/api/hazards/${id}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vote_type: voteType, user_name: 'Citizen Driver' })
      });
      const data = await res.json();
      if (data.success) {
        await fetchData();
      }
    } catch (err) {
      console.error('Verification error:', err);
    }
  };

  // Admin update status handler (Section 10)
  const handleUpdateHazardStatus = async (id: string, status: Hazard['status']) => {
    try {
      const res = await fetch(`/api/hazards/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      const data = await res.json();
      if (data.success) {
        await fetchData();
      }
    } catch (err) {
      console.error('Status update error:', err);
    }
  };

  const unreadAlertsCount = hazards.filter(h => h.risk_level === 'HIGH' && h.status !== 'Resolved').length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Top Navigation with Segmented Portal Switcher */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isAdmin={isAdmin}
        setIsAdmin={setIsAdmin}
        weather={weather}
        onOpenInnovations={() => setIsNoveltyOpen(true)}
        unreadAlertsCount={unreadAlertsCount}
      />

      {/* Interactive Simulation & Demo Toolbar */}
      <SimulationBar
        currentWeather={weather?.condition || 'Moderate Rain'}
        onSimulateWeather={handleSimulateWeather}
        onTriggerSensorData={handleTriggerSensorData}
        onTriggerRerouteEvent={handleTriggerRerouteEvent}
        onRefreshLiveWeather={handleRefreshLiveWeather}
        isLoading={isLoading}
        isLiveWeather={weather?.is_live ?? true}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* PANEL 1: MUNICIPAL AUTHORITY ADMIN PANEL */}
        {isAdmin ? (
          <AdminDashboard
            hazards={hazards}
            reports={reports}
            maintenanceRecords={maintenanceRecords}
            analytics={analytics}
            userLocation={userLocation}
            activeTab={activeTab}
            onUpdateStatus={handleUpdateHazardStatus}
            onVerifyHazard={handleVerifyHazard}
            onNavigateTab={setActiveTab}
            onRefreshData={fetchData}
          />
        ) : (
          /* PANEL 2: PASSENGER SAFE ROUTE & WARNINGS SYSTEM */
          <>
            {activeTab === 'home' && (
              <HomeDashboard
                userLocation={userLocation}
                weather={weather}
                hazards={hazards}
                onNavigateTab={setActiveTab}
                onSelectHazard={(h) => {
                  setSelectedHazard(h);
                  setActiveTab('map');
                }}
              />
            )}

            {activeTab === 'map' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded bg-cyan-50 text-cyan-700 border border-cyan-200 text-[10px] font-bold uppercase">
                        Passenger Safety & Warning Map
                      </span>
                      <span className="text-xs text-slate-500 font-medium">OpenStreetMap + Leaflet.js</span>
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                      Live Geospatial Hazard Map & Safe Routes
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500">
                      High-precision geospatial map displaying submerged water-filled craters, flood inundation zones, and active route bypass polylines. Click any hazard to hear audio warnings.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setActiveTab('route')}
                      className="px-4 py-2 text-xs font-semibold rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                    >
                      <span>Safe Route Engine</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('alerts')}
                      className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer"
                    >
                      <span>Road Warnings ({unreadAlertsCount})</span>
                    </button>
                  </div>
                </div>

                <LiveMap
                  hazards={hazards}
                  userLocation={userLocation}
                  activeRoute={routes.find(r => r.id === selectedRouteId)}
                  weather={weather}
                  onSelectHazard={setSelectedHazard}
                  selectedHazard={selectedHazard}
                  onNavigateToRoute={() => setActiveTab('route')}
                  onSetRouteDestination={(lat, lng) => {
                    calculateRoutes(userLocation.lat, userLocation.lng, lat, lng);
                    setActiveTab('route');
                  }}
                  onSetRouteOrigin={(lat, lng) => {
                    setUserLocation({ lat, lng });
                  }}
                  onVerifyHazard={handleVerifyHazard}
                  onUpdateHazardStatus={handleUpdateHazardStatus}
                />
              </div>
            )}

            {activeTab === 'route' && (
              <SafeRouteView
                routes={routes}
                selectedRouteId={selectedRouteId}
                onSelectRoute={setSelectedRouteId}
                onCalculateRoute={calculateRoutes}
                dynamicRerouteEvent={dynamicRerouteEvent}
                onAcknowledgeReroute={handleAcknowledgeReroute}
                isLoading={isLoading}
                userLocation={userLocation}
                onViewOnMap={() => setActiveTab('map')}
                weather={weather}
              />
            )}

            {activeTab === 'alerts' && (
              <AlertsView
                hazards={hazards}
                weather={weather}
                onSelectHazard={(h) => {
                  setSelectedHazard(h);
                  setActiveTab('map');
                }}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'history' && (
              <HistoryView
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'feedback' && (
              <CitizenFeedbackView userLocation={userLocation} />
            )}

            {activeTab === 'municipal' && (
              <MunicipalDashboard />
            )}

            {activeTab === 'worker' && (
              <WorkerDashboard />
            )}
          </>
        )}
      </main>

      {/* Innovation / Novelty Modal */}
      <NoveltyModal
        isOpen={isNoveltyOpen}
        onClose={() => setIsNoveltyOpen(false)}
      />

      {/* Clean Footer */}
      <footer className="bg-white border-t border-slate-200 py-5 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-800">SafePothole AI</span>
            <span>•</span>
            <span>AI-Driven Predictive System for Water-Filled Pothole Risk Assessment and Safe Route Recommendation</span>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <button
              onClick={() => setIsNoveltyOpen(true)}
              className="text-cyan-700 font-semibold hover:underline"
            >
              System Innovations & Methodology
            </button>
            <span className="text-slate-300">|</span>
            <span title="Attribution: Weather data powered by Open-Meteo.com (CC BY 4.0)">
              Weather: Open-Meteo • Routing: OSRM + Leaflet
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

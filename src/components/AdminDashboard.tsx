import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Wrench,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Database,
  FileSpreadsheet,
  CheckCircle,
  Copy,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Droplets,
  Layers,
  Filter,
  Radio,
  MapPin,
  RefreshCw,
  Cpu,
  Battery,
  Wifi,
  Download,
  Send,
  UserCheck,
  XCircle,
  FileText
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { Hazard, MaintenanceRecord, AnalyticsData, Report, HazardStatus } from '../types.ts';
import { LiveMap, IOT_BEACONS, CHENNAI_FLOOD_ZONES } from './LiveMap.tsx';
import { ESP32TelemetryPanel } from './ESP32TelemetryPanel.tsx';

interface AdminDashboardProps {
  hazards: Hazard[];
  reports: Report[];
  maintenanceRecords: MaintenanceRecord[];
  analytics: AnalyticsData | null;
  userLocation: { lat: number; lng: number };
  activeTab?: string;
  onUpdateStatus: (id: string, status: HazardStatus) => Promise<void>;
  onVerifyHazard: (id: string, voteType: 'confirm' | 'incorrect' | 'resolved') => Promise<void>;
  onNavigateTab: (tab: string) => void;
  onRefreshData?: () => Promise<void>;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  hazards,
  reports,
  maintenanceRecords,
  analytics,
  userLocation,
  activeTab = 'admin-dash',
  onUpdateStatus,
  onVerifyHazard,
  onNavigateTab,
  onRefreshData
}) => {
  // Map activeTab to internal sub-tab if specified
  const getInitialSubTab = (): 'overview' | 'map' | 'maintenance' | 'reports' | 'iot' | 'analytics' | 'sql' => {
    if (activeTab === 'admin-map') return 'map';
    if (activeTab === 'admin-maintenance') return 'maintenance';
    if (activeTab === 'admin-reports') return 'reports';
    if (activeTab === 'admin-iot') return 'iot';
    if (activeTab === 'admin-analytics') return 'analytics';
    if (activeTab === 'admin-database') return 'sql';
    return 'overview';
  };

  const [activeAdminSubTab, setActiveAdminSubTab] = useState<'overview' | 'map' | 'maintenance' | 'reports' | 'iot' | 'analytics' | 'sql'>(getInitialSubTab());
  const [sqlSchema, setSqlSchema] = useState<string>('');
  const [copiedSql, setCopiedSql] = useState(false);
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [filterAuthority, setFilterAuthority] = useState<string>('all');
  const [isPingingNode, setIsPingingNode] = useState<string | null>(null);
  const [selectedHazardForMap, setSelectedHazardForMap] = useState<Hazard | null>(null);
  const [pingSuccessMessage, setPingSuccessMessage] = useState<string | null>(null);

  // Synchronize when parent activeTab changes
  useEffect(() => {
    setActiveAdminSubTab(getInitialSubTab());
  }, [activeTab]);

  const fetchSql = async () => {
    try {
      const res = await fetch('/api/database/schema');
      const text = await res.text();
      setSqlSchema(text);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCopySql = () => {
    if (!sqlSchema) {
      fetchSql().then(() => {
        navigator.clipboard.writeText(sqlSchema);
        setCopiedSql(true);
        setTimeout(() => setCopiedSql(false), 3000);
      });
      return;
    }
    navigator.clipboard.writeText(sqlSchema);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 3000);
  };

  // Simulate Triggering IoT Telemetry Ping
  const handleTriggerIoTPing = async (beaconCode: string) => {
    setIsPingingNode(beaconCode);
    try {
      const randomDepth = Math.round((10 + Math.random() * 15) * 10) / 10;
      const randomWater = Math.round((4 + Math.random() * 12) * 10) / 10;

      await fetch('/api/sensor-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id: beaconCode,
          latitude: 12.9863,
          longitude: 80.2432,
          pothole_depth: randomDepth,
          water_level: randomWater,
          temperature: 28.5,
          battery_pct: 91
        })
      });

      if (onRefreshData) await onRefreshData();

      setPingSuccessMessage(`Telemetry packet received from ${beaconCode}: Depth ${randomDepth}cm, Water ${randomWater}cm. Pothole risk dynamically re-assessed!`);
      setTimeout(() => setPingSuccessMessage(null), 4500);
    } catch (err) {
      console.error(err);
    } finally {
      setIsPingingNode(null);
    }
  };

  // Export Work Orders to CSV
  const handleExportCSV = () => {
    const headers = ['Record ID', 'Location', 'Priority', 'Score', 'Authority', 'Estimated Cost (INR)', 'Deadline', 'Status'];
    const rows = maintenanceRecords.map(m => [
      m.id,
      `"${m.location_name.replace(/"/g, '""')}"`,
      m.priority,
      m.priority_score,
      `"${m.authority_assigned}"`,
      m.estimated_cost_inr,
      m.repair_deadline,
      m.status
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `GCC_Pothole_WorkOrders_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredMaintenance = maintenanceRecords.filter(m => {
    if (filterPriority !== 'all' && m.priority.toLowerCase() !== filterPriority.toLowerCase()) return false;
    if (filterAuthority !== 'all' && !m.authority_assigned.toLowerCase().includes(filterAuthority.toLowerCase())) return false;
    return true;
  });

  const COLORS = ['#06b6d4', '#0284c7', '#3b82f6', '#f59e0b', '#ef4444'];

  return (
    <div className="space-y-6">
      {/* Top Header with Role & Authority Context */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
              Municipal Authority Operations Center
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Greater Chennai Corporation & Tamil Nadu Highways Department
            </span>
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-1.5">
            Metropolitan Road Cavity Risk Oversight & Maintenance Command
          </h2>
        </div>

        {/* Sub-tab Navigation Bar */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveAdminSubTab('overview')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeAdminSubTab === 'overview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Overview & KPIs
          </button>
          <button
            onClick={() => setActiveAdminSubTab('map')}
            className={`flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeAdminSubTab === 'map' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapPin className="w-3 h-3 text-cyan-400" />
            <span>Geospatial Map</span>
          </button>
          <button
            onClick={() => setActiveAdminSubTab('maintenance')}
            className={`flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeAdminSubTab === 'maintenance' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wrench className="w-3 h-3 text-amber-500" />
            <span>Maintenance Engine</span>
          </button>
          <button
            onClick={() => setActiveAdminSubTab('reports')}
            className={`flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeAdminSubTab === 'reports' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Citizen Reports</span>
            <span className="ml-1 px-1.5 py-0.2 text-[10px] rounded-full bg-cyan-100 text-cyan-800 font-bold">
              {reports.length}
            </span>
          </button>
          <button
            onClick={() => setActiveAdminSubTab('iot')}
            className={`flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeAdminSubTab === 'iot' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Radio className="w-3 h-3 text-indigo-600" />
            <span>IoT Fleet</span>
          </button>
          <button
            onClick={() => setActiveAdminSubTab('analytics')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeAdminSubTab === 'analytics' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Analytics & Trends
          </button>
          <button
            onClick={() => {
              setActiveAdminSubTab('sql');
              if (!sqlSchema) fetchSql();
            }}
            className={`flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeAdminSubTab === 'sql' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Database className="w-3 h-3 text-cyan-600" />
            <span>PostgreSQL Schema</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[10px] uppercase font-bold text-slate-400">Total City Potholes</p>
          <p className="text-xl font-extrabold text-slate-900 mt-1">{analytics?.totalPotholes || hazards.length}</p>
          <span className="text-[10px] text-slate-500 font-medium">Mapped across 4 corridors</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[10px] uppercase font-bold text-slate-400">Active Hazards</p>
          <p className="text-xl font-extrabold text-slate-900 mt-1">
            {hazards.filter(h => h.status === 'Active').length}
          </p>
          <span className="text-[10px] text-amber-600 font-semibold">Immediate hazard to traffic</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[10px] uppercase font-bold text-slate-400">Submerged Craters</p>
          <p className="text-xl font-extrabold text-cyan-700 mt-1">
            {hazards.filter(h => h.is_water_filled).length}
          </p>
          <span className="text-[10px] text-cyan-600 font-semibold">Hidden water concealment</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[10px] uppercase font-bold text-slate-400">High-Risk Severity</p>
          <p className="text-xl font-extrabold text-red-600 mt-1">
            {hazards.filter(h => h.risk_level === 'HIGH').length}
          </p>
          <span className="text-[10px] text-red-600 font-semibold">Risk score ≥ 66/100</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[10px] uppercase font-bold text-slate-400">Citizen Inflow</p>
          <p className="text-xl font-extrabold text-amber-600 mt-1">{reports.length}</p>
          <span className="text-[10px] text-slate-500 font-medium">Verified crowdsource reports</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[10px] uppercase font-bold text-slate-400">Works Completed</p>
          <p className="text-xl font-extrabold text-emerald-600 mt-1">
            {hazards.filter(h => h.status === 'Resolved').length}
          </p>
          <span className="text-[10px] text-emerald-600 font-semibold">Repaired & cold-asphalted</span>
        </div>
      </div>

      {/* SUB-VIEW 1: OVERVIEW & RAPID DISPATCH */}
      {activeAdminSubTab === 'overview' && (
        <div className="space-y-6">
          {/* Quick Action Bar */}
          <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 text-white p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md border border-slate-800">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded bg-cyan-500 text-slate-950 text-[10px] font-extrabold uppercase">
                  Automated Priority Engine Active
                </span>
                <span className="text-xs text-slate-300">Algorithmic SLA Scheduling</span>
              </div>
              <h3 className="font-extrabold text-lg">Metropolitan Hazard Priority & Dispatch Center</h3>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                The AI engine continuously ranks road defects by fusing ultrasonic cavity depth (35%), traffic density (25%), historical inundation frequency (20%), and live rainfall intensity (20%).
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                onClick={() => setActiveAdminSubTab('map')}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
              >
                <MapPin className="w-4 h-4" />
                <span>Geospatial Live Map</span>
              </button>
              <button
                onClick={() => setActiveAdminSubTab('maintenance')}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold border border-slate-700 transition-all cursor-pointer"
              >
                <span>Work Orders Queue</span>
              </button>
            </div>
          </div>

          {/* Dual Panel: Urgent Hazards Requiring Inspection & Municipal Action Log */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Urgent High-Risk Hazards */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Critical Submerged Potholes Ahead of Schedule</h4>
                  <p className="text-xs text-slate-500">Hazards with water concealment exceeding 5cm depth</p>
                </div>
                <button
                  onClick={() => setActiveAdminSubTab('map')}
                  className="text-xs font-semibold text-cyan-700 hover:text-cyan-800 flex items-center gap-1 cursor-pointer"
                >
                  <span>View All on Map</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-3">
                {hazards
                  .filter(h => h.risk_level === 'HIGH' && h.status !== 'Resolved')
                  .slice(0, 4)
                  .map((hazard) => (
                    <div
                      key={hazard.id}
                      className="p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200/80 transition-all flex items-start justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-red-100 text-red-700 border border-red-200">
                            SCORE {hazard.risk_score} • {hazard.risk_level}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {hazard.road_name}
                          </span>
                        </div>
                        <h5 className="font-bold text-slate-900 text-xs">
                          {hazard.location_name}
                        </h5>
                        <div className="flex items-center gap-3 text-[11px] text-slate-600 mt-1">
                          <span>Depth: <strong>{hazard.depth_cm} cm</strong></span>
                          <span>Water: <strong className="text-cyan-700">{hazard.water_level_cm} cm</strong></span>
                          <span>Source: {hazard.detection_source}</span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          onClick={() => onUpdateStatus(hazard.id, 'Aging')}
                          className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors cursor-pointer"
                        >
                          Dispatch Crew
                        </button>
                        <button
                          onClick={() => onUpdateStatus(hazard.id, 'Resolved')}
                          className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors cursor-pointer"
                        >
                          Mark Repaired
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* Quick Municipal Infrastructure Summary */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">Zone Workload & SLA Adherence</h4>
                    <p className="text-xs text-slate-500">Contractor allocations and repair timeline targets</p>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold border border-emerald-200">
                    SLA Compliance: 94.2%
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-3 rounded-xl border border-slate-100 bg-slate-50/50">
                    <div className="flex justify-between text-xs font-semibold text-slate-800 mb-1">
                      <span>GCC Zone 13 (Adyar / OMR Corridor)</span>
                      <span className="text-cyan-700 font-bold">5 Open Work Orders</span>
                    </div>
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div className="bg-cyan-600 h-full rounded-full" style={{ width: '70%' }}></div>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">Contractor: Chettinad Infra & Road Works Ltd • Avg response: 3.2 hrs</p>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-100 bg-slate-50/50">
                    <div className="flex justify-between text-xs font-semibold text-slate-800 mb-1">
                      <span>State Highways Metro Division (Anna Salai Arterial)</span>
                      <span className="text-cyan-700 font-bold">3 Open Work Orders</span>
                    </div>
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div className="bg-blue-600 h-full rounded-full" style={{ width: '45%' }}></div>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">Contractor: TN State Road Maintenance Unit • Avg response: 1.8 hrs</p>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-100 bg-slate-50/50">
                    <div className="flex justify-between text-xs font-semibold text-slate-800 mb-1">
                      <span>Chennai Metro Water & Drainage Board (Velachery Basin)</span>
                      <span className="text-cyan-700 font-bold">4 Storm Drain Clearing Works</span>
                    </div>
                    <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                      <div className="bg-indigo-600 h-full rounded-full" style={{ width: '85%' }}></div>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">Sump pumps deployed at 90% duty cycle</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Total Allocated Repair Budget: <strong>₹4,85,000 INR</strong></span>
                <button
                  onClick={handleExportCSV}
                  className="font-semibold text-cyan-700 hover:text-cyan-800 flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Work Orders CSV</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: GEOSPATIAL OPERATIONS MAP (ADMIN LEAFLET.JS MODEL) */}
      {activeAdminSubTab === 'map' && (
        <div className="space-y-4">
          <div className="bg-slate-900 text-white p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="px-2 py-0.5 rounded bg-cyan-500 text-slate-950 font-bold text-[10px] uppercase">
                  Admin Geospatial Command
                </span>
                <span className="text-xs text-slate-400">Leaflet.js Full Operational Model</span>
              </div>
              <h3 className="font-bold text-base text-white">Metropolitan Road Asset & Risk Map</h3>
              <p className="text-xs text-slate-300">
                Click any hazard marker to immediately modify status, inspect water level, or assign contractor directly.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-300 bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700">
                Displaying <strong>{hazards.length}</strong> hazards, <strong>{CHENNAI_FLOOD_ZONES.length}</strong> flood basins, <strong>{IOT_BEACONS.length}</strong> IoT nodes
              </span>
            </div>
          </div>

          <LiveMap
            hazards={hazards}
            userLocation={userLocation}
            mode="admin"
            onVerifyHazard={onVerifyHazard}
            onUpdateHazardStatus={onUpdateStatus}
            onSelectHazard={setSelectedHazardForMap}
            selectedHazard={selectedHazardForMap}
          />
        </div>
      )}

      {/* SUB-VIEW 3: MAINTENANCE PRIORITY ENGINE */}
      {activeAdminSubTab === 'maintenance' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {/* Header & Controls */}
          <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                Multi-Criteria Algorithmic Work Orders & Scheduling
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Formula: Priority = (0.35 × Severity) + (0.25 × Traffic Density) + (0.20 × Frequency) + (0.20 × Waterlogging Index)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Priority Filter */}
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="font-medium">Priority:</span>
                <select
                  value={filterPriority}
                  onChange={(e) => setFilterPriority(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-cyan-500"
                >
                  <option value="all">All Priorities</option>
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                </select>
              </div>

              {/* Authority Filter */}
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="font-medium">Authority:</span>
                <select
                  value={filterAuthority}
                  onChange={(e) => setFilterAuthority(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-cyan-500"
                >
                  <option value="all">All Authorities</option>
                  <option value="gcc">GCC Zones</option>
                  <option value="highways">State Highways</option>
                  <option value="drainage">Metro Drainage</option>
                </select>
              </div>

              <button
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Work Orders Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Priority</th>
                  <th className="p-3.5">Location & Cavity Details</th>
                  <th className="p-3.5">Score</th>
                  <th className="p-3.5">Assigned Agency</th>
                  <th className="p-3.5">Est. Cost</th>
                  <th className="p-3.5">SLA Target</th>
                  <th className="p-3.5">Action / Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMaintenance.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          m.priority === 'Critical'
                            ? 'bg-red-100 text-red-700 border border-red-200'
                            : m.priority === 'High'
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-blue-100 text-blue-800 border border-blue-200'
                        }`}
                      >
                        {m.priority.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3.5 max-w-xs">
                      <p className="font-bold text-slate-900">{m.location_name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{m.rationale}</p>
                    </td>
                    <td className="p-3.5 font-extrabold text-slate-900">{m.priority_score}/100</td>
                    <td className="p-3.5 text-slate-700 font-medium">{m.authority_assigned}</td>
                    <td className="p-3.5 font-mono font-bold text-slate-900">₹{m.estimated_cost_inr.toLocaleString()}</td>
                    <td className="p-3.5 font-medium text-slate-600">{m.repair_deadline}</td>
                    <td className="p-3.5">
                      {m.status === 'Completed' ? (
                        <span className="text-emerald-700 font-bold text-[11px] flex items-center gap-1 bg-emerald-50 px-2 py-1 rounded border border-emerald-200 w-fit">
                          <CheckCircle className="w-3 h-3" /> Resolved
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => onUpdateStatus(m.hazard_id, 'Resolved')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] transition-colors cursor-pointer shadow-xs"
                          >
                            Mark Repaired
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-VIEW 4: CITIZEN REPORTS QUEUE */}
      {activeAdminSubTab === 'reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Crowdsourced Citizen Hazard Moderation Queue</h3>
              <p className="text-xs text-slate-500">
                Direct citizen reports ingested with smartphone vision AI analysis, GPS coordinates, and photo evidence.
              </p>
            </div>
            <span className="text-xs text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200 font-medium">
              Total Ingested: <strong>{reports.length}</strong> reports
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {reports.map((r) => (
              <div key={r.id} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                <div className="flex items-start gap-3.5">
                  <div className="w-12 h-12 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-700 flex flex-col items-center justify-center font-mono font-bold text-[10px] shrink-0 shadow-xs">
                    <span>REP</span>
                    <span className="text-[9px] text-cyan-600 font-normal">AI</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-slate-900 text-sm">{r.report_id}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px] border border-slate-200">
                        {r.issue_type}
                      </span>
                      <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        r.severity === 'Critical' || r.severity === 'High'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        Severity: {r.severity}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}
                      </span>
                    </div>
                    <p className="font-bold text-slate-900 mt-1.5">{r.location_name}</p>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">{r.description || 'Reported via smartphone camera AI capture.'}</p>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">
                      Coordinates: {r.latitude}, {r.longitude}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3 text-emerald-600" />
                    <span>{r.status}</span>
                  </span>
                  <button
                    onClick={() => setActiveAdminSubTab('map')}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs border border-slate-200 transition-colors cursor-pointer"
                  >
                    Locate on Map
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-VIEW 5: IOT HARDWARE FLEET TELEMETRY */}
      {activeAdminSubTab === 'iot' && (
        <ESP32TelemetryPanel onRefreshParentData={onRefreshData} />
      )}

      {/* SUB-VIEW 6: PREDICTIVE ANALYTICS & TRENDS */}
      {activeAdminSubTab === 'analytics' && analytics && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Chart 1: Hazards by Road Type */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <h4 className="font-bold text-slate-900 text-sm mb-1">Hazards by Road Classification</h4>
            <p className="text-xs text-slate-500 mb-4">Comparison of total defects vs critical high-risk severity</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.hazardsByRoadType}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="count" fill="#0284c7" name="Total Defects" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="highRisk" fill="#ef4444" name="High Risk Submerged" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Rainfall vs Average Hazard Risk */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <h4 className="font-bold text-slate-900 text-sm mb-1">Precipitation vs Predicted Risk Index</h4>
            <p className="text-xs text-slate-500 mb-4">Non-linear exponential hazard surge as rainfall increases</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.rainfallRiskCorrelation}>
                  <XAxis dataKey="condition" tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="avgRisk" stroke="#ef4444" strokeWidth={3} name="Average Risk Score (0-100)" />
                  <Line type="monotone" dataKey="rainfall" stroke="#06b6d4" strokeWidth={2} name="Rainfall (mm/h)" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 3: Issue Type Distribution */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <h4 className="font-bold text-slate-900 text-sm mb-1">Road Issue Distribution</h4>
            <p className="text-xs text-slate-500 mb-4">Defect categories reported across the metropolitan grid</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.issueTypeDistribution}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="count"
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {analytics.issueTypeDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 4: Lifecycle Status */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <h4 className="font-bold text-slate-900 text-sm mb-1">Hazard Lifecycle Status</h4>
            <p className="text-xs text-slate-500 mb-4">Proportion of active road threats vs aging & repaired potholes</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.hazardLifecycleStatus} layout="vertical">
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="status" tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#10b981" radius={[0, 4, 4, 0]} name="Count" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 7: POSTGRESQL / SUPABASE DDL SCHEMA */}
      {activeAdminSubTab === 'sql' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px] uppercase border border-blue-200">
                  PostgreSQL / PostGIS Relational Schema
                </span>
                <span className="text-xs text-slate-500">Production Supabase Ready</span>
              </div>
              <h3 className="font-bold text-slate-900 text-base mt-1">
                Relational Database Definition & Spatial Index DDL
              </h3>
              <p className="text-xs text-slate-500">
                Full PostgreSQL SQL schema with PostGIS spatial indexing, tables for users, hazards, sensors, citizen reports, work orders, and RLS policies.
              </p>
            </div>

            <button
              onClick={handleCopySql}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
            >
              <Copy className="w-3.5 h-3.5 text-cyan-400" />
              <span>{copiedSql ? '✓ Copied SQL to Clipboard!' : 'Copy SQL Schema'}</span>
            </button>
          </div>

          <div className="relative rounded-xl bg-slate-950 p-4 font-mono text-xs text-cyan-400 overflow-x-auto max-h-[500px] leading-relaxed border border-slate-800">
            <pre>{sqlSchema || `-- Loading PostgreSQL schema from /api/database/schema...`}</pre>
          </div>
        </div>
      )}
    </div>
  );
};

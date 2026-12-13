import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Droplets,
  CloudRain,
  Radio,
  Battery,
  Wifi,
  HardDrive,
  Download,
  Code2,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Layers,
  ArrowRight,
  ShieldAlert,
  Send,
  Sliders,
  Copy,
  Check,
  FileJson,
  Activity,
  Gauge
} from 'lucide-react';
import { ESP32Node, ESP32TelemetryRecord } from '../types.ts';

interface ESP32TelemetryPanelProps {
  onRefreshParentData?: () => Promise<void>;
}

export const ESP32TelemetryPanel: React.FC<ESP32TelemetryPanelProps> = ({
  onRefreshParentData
}) => {
  const [nodes, setNodes] = useState<ESP32Node[]>([]);
  const [telemetryLogs, setTelemetryLogs] = useState<ESP32TelemetryRecord[]>([]);
  const [storageStats, setStorageStats] = useState<{
    data_directory: string;
    telemetry_file: string;
    telemetry_records_count: number;
    last_saved: string;
  } | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('ESP32-NODE-OMR-01');
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [arduinoCode, setArduinoCode] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Ingestion Simulator State
  const [simPotholeDepth, setSimPotholeDepth] = useState<number>(16.5);
  const [simWaterLevel, setSimWaterLevel] = useState<number>(11.0);
  const [simRainIntensity, setSimRainIntensity] = useState<number>(22.0);
  const [simDeviceSelect, setSimDeviceSelect] = useState<string>('ESP32-NODE-OMR-01');
  const [isSendingPacket, setIsSendingPacket] = useState(false);
  const [transmissionSuccess, setTransmissionSuccess] = useState<string | null>(null);

  const fetchTelemetryData = async () => {
    setIsLoading(true);
    try {
      const [nodesRes, logsRes, storeRes] = await Promise.all([
        fetch('/api/esp32/nodes'),
        fetch('/api/esp32/telemetry?limit=25'),
        fetch('/api/esp32/storage')
      ]);

      const [nodesData, logsData, storeData] = await Promise.all([
        nodesRes.json(),
        logsRes.json(),
        storeRes.json()
      ]);

      if (nodesData.success) setNodes(nodesData.nodes);
      if (logsData.success) setTelemetryLogs(logsData.records);
      if (storeData.success) setStorageStats(storeData.storage);
    } catch (err) {
      console.error('Error fetching ESP32 telemetry:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTelemetryData();
  }, []);

  const handleFetchCode = async () => {
    try {
      const res = await fetch('/api/esp32/code');
      const text = await res.text();
      setArduinoCode(text);
      setShowCodeModal(true);
    } catch (err) {
      console.error('Error fetching Arduino code:', err);
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(arduinoCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 3000);
  };

  const handleTransmitTelemetry = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSendingPacket(true);
    setTransmissionSuccess(null);

    try {
      const selectedNode = nodes.find(n => n.device_id === simDeviceSelect);
      const payload = {
        device_id: simDeviceSelect,
        location_name: selectedNode ? selectedNode.road_name : 'Monitored Road Sector',
        latitude: selectedNode ? selectedNode.latitude : 12.9863,
        longitude: selectedNode ? selectedNode.longitude : 80.2432,
        baseline_height_cm: 25.0,
        ultrasonic_distance_cm: 25.0 + Number(simPotholeDepth),
        pothole_depth_cm: Number(simPotholeDepth),
        water_level_cm: Number(simWaterLevel),
        rain_intensity_mmh: Number(simRainIntensity),
        rain_detected: Number(simRainIntensity) > 0.5,
        battery_pct: 92,
        wifi_rssi_dbm: -64,
        uptime_seconds: 36000
      };

      const res = await fetch('/api/esp32/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (data.success) {
        setTransmissionSuccess(
          `Payload ingested & saved to "${data.storage_file}". Hazard risk computed: ${data.telemetry.computed_risk_score}/100 (${data.telemetry.computed_risk_level})`
        );
        await fetchTelemetryData();
        if (onRefreshParentData) {
          await onRefreshParentData();
        }
      }
    } catch (err: any) {
      console.error('Error transmitting ESP32 telemetry:', err);
    } finally {
      setIsSendingPacket(false);
      setTimeout(() => setTransmissionSuccess(null), 6000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Hardware Architecture & File Storage */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-5 sm:p-6 text-white shadow-md border border-indigo-900/60">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Cpu className="w-3 h-3 text-cyan-400" />
                <span>ESP32 Microcontroller Ingestion Engine</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold flex items-center gap-1">
                <HardDrive className="w-3 h-3 text-emerald-400" />
                <span>Saved on Server: data/iot_telemetry_logs.json</span>
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              IoT Sensor Suite: Ultrasonic, Water-Level & Rain Telemetry
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              Real-time ingestion for road-deployed ESP32 modules integrating HC-SR04 ultrasonic distance sensing (pothole cavity depth), submersible water-level probes (inundation depth), and FC-37 optical rain gauges. Every reading is automatically persisted to disk storage on the server and fused into predictive route risk models.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={handleFetchCode}
              className="px-3.5 py-2 rounded-xl bg-indigo-600/80 hover:bg-indigo-600 text-white font-semibold text-xs border border-indigo-400/40 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="View ready-to-flash Arduino C++ Firmware Sketch"
            >
              <Code2 className="w-3.5 h-3.5 text-indigo-200" />
              <span>ESP32 Firmware Code</span>
            </button>
            <a
              href="/api/esp32/export"
              download="iot_telemetry_logs.json"
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              title="Download persisted JSON file from server"
            >
              <Download className="w-3.5 h-3.5 text-emerald-200" />
              <span>Download Server Logs JSON</span>
            </a>
            <button
              onClick={fetchTelemetryData}
              disabled={isLoading}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer"
              title="Refresh Telemetry"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Live Metrics Quick Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-indigo-900/50 text-xs">
          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Active ESP32 Nodes</span>
            <span className="text-lg font-extrabold text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              {nodes.length} Online
            </span>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Persisted Records</span>
            <span className="text-lg font-extrabold text-cyan-300">
              {storageStats?.telemetry_records_count ?? telemetryLogs.length} Records
            </span>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Sensors Ingested</span>
            <span className="text-lg font-extrabold text-indigo-300">
              3 Primary Triad
            </span>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Server File Path</span>
            <span className="text-xs font-mono font-bold text-emerald-400 truncate block">
              data/iot_telemetry_logs.json
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid: Live Deployed Nodes Cards & Ingestion Test Rig */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Deployed ESP32 Nodes with 3 Sensor Readouts */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 text-base">Deployed ESP32 Nodes & Live Sensor Datasets</h3>
              <span className="text-xs text-slate-500">({nodes.length} Active Nodes)</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {nodes.map((node) => {
              const tel = node.latest_telemetry;
              const isSelected = selectedNodeId === node.device_id;

              return (
                <div
                  key={node.device_id}
                  onClick={() => setSelectedNodeId(node.device_id)}
                  className={`rounded-2xl border p-4.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/20 ring-2 ring-indigo-500/20 shadow-md'
                      : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-xs'
                  }`}
                >
                  {/* Node Header */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-900 text-sm">{node.device_id}</span>
                        <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold text-[9px] uppercase">
                          {node.status}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-700 mt-0.5 line-clamp-1">{node.road_name}</p>
                    </div>

                    <div className="text-right text-[11px] text-slate-500 shrink-0">
                      <div className="flex items-center gap-1 justify-end font-semibold text-slate-700">
                        <Battery className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{node.battery_pct}%</span>
                      </div>
                      <div className="flex items-center gap-1 justify-end text-[10px] text-slate-400">
                        <Wifi className="w-3 h-3 text-cyan-600" />
                        <span>{node.wifi_rssi_dbm} dBm</span>
                      </div>
                    </div>
                  </div>

                  {/* 3 SENSORS DATASET DISPLAY */}
                  <div className="space-y-2.5">
                    {/* 1. Ultrasonic Sensor */}
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-slate-800 flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 text-indigo-600" />
                          <span>1. Ultrasonic Sensor</span>
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">HC-SR04 / JSN-SR04T</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-center text-xs mt-1.5">
                        <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Distance</span>
                          <span className="font-mono font-extrabold text-slate-800">
                            {tel?.ultrasonic_distance_cm ?? 41.5} cm
                          </span>
                        </div>
                        <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Baseline</span>
                          <span className="font-mono font-extrabold text-slate-600">
                            {tel?.baseline_height_cm ?? 25.0} cm
                          </span>
                        </div>
                        <div className="bg-indigo-50 p-1.5 rounded-lg border border-indigo-200">
                          <span className="text-[9px] uppercase font-bold text-indigo-700 block">Pothole Cavity</span>
                          <span className="font-mono font-extrabold text-indigo-950">
                            {tel?.pothole_depth_cm ?? 16.5} cm
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 2. Water-Level Sensor */}
                    <div className="p-2.5 rounded-xl bg-cyan-50/60 border border-cyan-200/80">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-cyan-950 flex items-center gap-1.5">
                          <Droplets className="w-3.5 h-3.5 text-cyan-600" />
                          <span>2. Water-Level Sensor</span>
                        </span>
                        <span className="text-[10px] font-mono text-cyan-700">Submersible Probe</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-center text-xs mt-1.5">
                        <div className="bg-white p-1.5 rounded-lg border border-cyan-100">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Standing Water</span>
                          <span className="font-mono font-extrabold text-cyan-800">
                            {tel?.water_level_cm ?? 12.0} cm
                          </span>
                        </div>
                        <div className="bg-white p-1.5 rounded-lg border border-cyan-100">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Concealment</span>
                          <span className="font-mono font-extrabold text-amber-700">
                            {tel?.concealment_pct ?? 73}%
                          </span>
                        </div>
                        <div className="bg-white p-1.5 rounded-lg border border-cyan-100">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Analog ADC</span>
                          <span className="font-mono font-extrabold text-slate-700">
                            {tel?.analog_water_value ?? 2460}/4095
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 3. Rain Sensor */}
                    <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-200/80">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-blue-950 flex items-center gap-1.5">
                          <CloudRain className="w-3.5 h-3.5 text-blue-600" />
                          <span>3. Rain Sensor</span>
                        </span>
                        <span className="text-[10px] font-mono text-blue-700">FC-37 / Optical</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-center text-xs mt-1.5">
                        <div className="bg-white p-1.5 rounded-lg border border-blue-100">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Precipitation</span>
                          <span className="font-mono font-extrabold text-blue-800">
                            {tel?.rain_intensity_mmh ?? 18.5} mm/h
                          </span>
                        </div>
                        <div className="bg-white p-1.5 rounded-lg border border-blue-100">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Rain Status</span>
                          <span className="font-bold text-blue-900 text-[10px] truncate block">
                            {tel?.rain_status ?? 'Moderate'}
                          </span>
                        </div>
                        <div className="bg-white p-1.5 rounded-lg border border-blue-100">
                          <span className="text-[9px] uppercase font-bold text-slate-400 block">Raw ADC</span>
                          <span className="font-mono font-extrabold text-slate-700">
                            {tel?.rain_analog_raw ?? 1420}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Computed Risk & Safe Speed footer */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Risk Score:</span>
                      <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        (tel?.computed_risk_score ?? 80) >= 70
                          ? 'bg-red-100 text-red-700 border border-red-200'
                          : (tel?.computed_risk_score ?? 80) >= 40
                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      }`}>
                        {tel?.computed_risk_score ?? 80}/100 ({tel?.computed_risk_level ?? 'HIGH'})
                      </span>
                    </div>

                    <div className="text-right text-[11px] text-slate-700 font-semibold">
                      Safe Speed: <span className="text-indigo-600 font-bold">{tel?.safe_speed_two_wheeler_kmh ?? 12} km/h</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Col: Telemetry Packet Ingestion & Test Rig */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold uppercase">
                Hardware Emulation / Test Rig
              </span>
            </div>
            <h3 className="font-bold text-slate-900 text-base">Inject ESP32 Sensor Telemetry</h3>
            <p className="text-xs text-slate-500 mb-4">
              Simulate or manually broadcast HTTP POST requests to <code className="bg-slate-100 px-1 py-0.5 rounded text-indigo-600 font-mono text-[11px]">/api/esp32/telemetry</code> to test backend risk recomputation and server file persistence.
            </p>

            <form onSubmit={handleTransmitTelemetry} className="space-y-4 text-xs">
              {/* Target Node Selection */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Target ESP32 Node</label>
                <select
                  value={simDeviceSelect}
                  onChange={(e) => setSimDeviceSelect(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                >
                  {nodes.map(n => (
                    <option key={n.device_id} value={n.device_id}>
                      {n.device_id} - {n.road_name.split('(')[0]}
                    </option>
                  ))}
                  <option value="ESP32-NODE-NEW-99">ESP32-NODE-NEW-99 (Register New Node)</option>
                </select>
              </div>

              {/* Slider 1: Ultrasonic Cavity Depth */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="font-bold text-slate-800 flex items-center gap-1">
                    <Radio className="w-3.5 h-3.5 text-indigo-600" /> Ultrasonic Pothole Depth
                  </span>
                  <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    {simPotholeDepth} cm
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="35"
                  step="0.5"
                  value={simPotholeDepth}
                  onChange={(e) => setSimPotholeDepth(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>0 cm (Smooth)</span>
                  <span>15 cm (Dangerous)</span>
                  <span>35 cm (Severe Cavity)</span>
                </div>
              </div>

              {/* Slider 2: Water-Level Sensor */}
              <div className="p-3 rounded-xl bg-cyan-50/60 border border-cyan-200">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="font-bold text-cyan-950 flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-cyan-600" /> Water-Level Sensor
                  </span>
                  <span className="font-mono font-bold text-cyan-800 bg-white px-2 py-0.5 rounded border border-cyan-200">
                    {simWaterLevel} cm
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="25"
                  step="0.5"
                  value={simWaterLevel}
                  onChange={(e) => setSimWaterLevel(parseFloat(e.target.value))}
                  className="w-full accent-cyan-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>0 cm (Dry)</span>
                  <span>10 cm (Submerged)</span>
                  <span>25 cm (Flood Trench)</span>
                </div>
              </div>

              {/* Slider 3: Rain Sensor */}
              <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="font-bold text-blue-950 flex items-center gap-1">
                    <CloudRain className="w-3.5 h-3.5 text-blue-600" /> Rain Gauge Intensity
                  </span>
                  <span className="font-mono font-bold text-blue-800 bg-white px-2 py-0.5 rounded border border-blue-200">
                    {simRainIntensity} mm/h
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="60"
                  step="1"
                  value={simRainIntensity}
                  onChange={(e) => setSimRainIntensity(parseFloat(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>0 mm/h (Dry)</span>
                  <span>20 mm/h (Moderate)</span>
                  <span>60 mm/h (Downpour)</span>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSendingPacket}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSendingPacket ? 'Transmitting to Server...' : 'Send ESP32 POST Request'}</span>
              </button>
            </form>

            {/* Ingestion Response Alert */}
            {transmissionSuccess && (
              <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-start gap-2 animate-fadeIn">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{transmissionSuccess}</span>
              </div>
            )}
          </div>

          {/* Server Persistence Specs Card */}
          <div className="bg-slate-900 text-white rounded-2xl p-4.5 border border-slate-800 text-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold flex items-center gap-1.5 text-cyan-300">
                <HardDrive className="w-4 h-4" /> Server Disk Storage Specs
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                SYNCED
              </span>
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Sensor readings are buffered and synced to the Node.js backend filesystem in <code className="text-emerald-300">/data/iot_telemetry_logs.json</code>, enabling persistent telemetry logs across restarts.
            </p>
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Total Logged Packets:</span>
              <span className="font-mono font-bold text-white">
                {storageStats?.telemetry_records_count ?? telemetryLogs.length} Records
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Server Ingested Telemetry Logs Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 text-base">Server Storage Telemetry Logs</h3>
            <p className="text-xs text-slate-500">
              Live chronological stream of ESP32 records persisted in <code className="bg-slate-100 px-1 py-0.5 rounded text-indigo-600 font-mono text-[11px]">/data/iot_telemetry_logs.json</code>.
            </p>
          </div>

          <a
            href="/api/esp32/export"
            download="iot_telemetry_logs.json"
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-semibold text-xs transition-colors flex items-center gap-1.5 w-fit"
          >
            <FileJson className="w-3.5 h-3.5 text-indigo-600" />
            <span>Export Raw JSON</span>
          </a>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase text-[10px]">
              <tr>
                <th className="p-3">Timestamp / ID</th>
                <th className="p-3">ESP32 Device</th>
                <th className="p-3">Ultrasonic Cavity</th>
                <th className="p-3">Water-Level Probe</th>
                <th className="p-3">Rain Gauge Rate</th>
                <th className="p-3">Calculated Risk</th>
                <th className="p-3">Safe Speed Advisory</th>
                <th className="p-3">Disk Storage Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {telemetryLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="p-3">
                    <p className="font-mono font-bold text-slate-900">{log.id.slice(0, 18)}...</p>
                    <p className="text-[10px] text-slate-400">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: 'short' })}
                    </p>
                  </td>
                  <td className="p-3">
                    <p className="font-bold text-slate-800">{log.device_id}</p>
                    <p className="text-[10px] text-slate-500 line-clamp-1">{log.location_name}</p>
                  </td>
                  <td className="p-3 font-mono">
                    <span className="font-bold text-indigo-900">{log.pothole_depth_cm} cm</span>
                    <span className="text-[10px] text-slate-400 block">Dist: {log.ultrasonic_distance_cm} cm</span>
                  </td>
                  <td className="p-3 font-mono">
                    <span className="font-bold text-cyan-800">{log.water_level_cm} cm</span>
                    <span className="text-[10px] text-slate-400 block">{log.concealment_pct}% concealed</span>
                  </td>
                  <td className="p-3 font-mono">
                    <span className="font-bold text-blue-800">{log.rain_intensity_mmh} mm/h</span>
                    <span className="text-[10px] text-slate-500 block">{log.rain_status}</span>
                  </td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                      log.computed_risk_score >= 70
                        ? 'bg-red-100 text-red-700 border border-red-200'
                        : log.computed_risk_score >= 40
                        ? 'bg-amber-100 text-amber-800 border border-amber-200'
                        : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    }`}>
                      {log.computed_risk_score}/100 ({log.computed_risk_level})
                    </span>
                  </td>
                  <td className="p-3">
                    <span className="text-slate-900 font-bold">🏍️ {log.safe_speed_two_wheeler_kmh} km/h</span>
                    <span className="text-slate-500 text-[10px] block">🚗 {log.safe_speed_car_kmh} km/h</span>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1 w-fit">
                      <CheckCircle className="w-3 h-3 text-emerald-600" />
                      <span>data/iot_telemetry_logs.json</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Code Viewer Modal */}
      {showCodeModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 text-white w-full max-w-4xl max-h-[85vh] rounded-2xl border border-slate-700 shadow-2xl flex flex-col overflow-hidden animate-fadeIn">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-bold uppercase">
                    Arduino IDE / PlatformIO
                  </span>
                  <span className="text-xs text-slate-400">ESP32 DevKit V1 C++ Firmware</span>
                </div>
                <h3 className="font-bold text-base sm:text-lg text-white">
                  Multi-Sensor Road Node Firmware (HC-SR04 + Water Probe + Rain Sensor)
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyCode}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copied to Clipboard!' : 'Copy Code'}</span>
                </button>
                <button
                  onClick={() => setShowCodeModal(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 overflow-y-auto font-mono text-xs text-slate-300 bg-slate-950/80 leading-relaxed">
              <pre className="whitespace-pre-wrap">{arduinoCode}</pre>
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>Endpoint: <code className="text-cyan-300">POST /api/esp32/telemetry</code></span>
              <button
                onClick={() => setShowCodeModal(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

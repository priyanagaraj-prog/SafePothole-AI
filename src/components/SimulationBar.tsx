import React, { useState } from 'react';
import {
  CloudSun,
  CloudRain,
  CloudLightning,
  Sun,
  Cpu,
  RefreshCw,
  Sliders,
  ChevronDown,
  ChevronUp,
  Radio,
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { WeatherCondition } from '../types.ts';

interface SimulationBarProps {
  currentWeather: WeatherCondition;
  onSimulateWeather: (condition: WeatherCondition) => Promise<void>;
  onTriggerSensorData?: () => Promise<void>;
  onTriggerRerouteEvent?: () => void;
  onRefreshLiveWeather?: () => Promise<void>;
  isLoading: boolean;
  isLiveWeather?: boolean;
}

export const SimulationBar: React.FC<SimulationBarProps> = ({
  currentWeather,
  onSimulateWeather,
  onTriggerSensorData,
  onTriggerRerouteEvent,
  onRefreshLiveWeather,
  isLoading,
  isLiveWeather = true
}) => {
  const [showDevPanel, setShowDevPanel] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const weatherOptions: { label: WeatherCondition; icon: any; color: string }[] = [
    { label: 'Normal Weather', icon: Sun, color: 'text-amber-500' },
    { label: 'Moderate Rain', icon: CloudSun, color: 'text-cyan-600' },
    { label: 'Heavy Rain', icon: CloudRain, color: 'text-blue-600' },
    { label: 'Severe Waterlogging', icon: CloudLightning, color: 'text-purple-600' }
  ];

  const handleSimulateSensor = async () => {
    if (!onTriggerSensorData) return;
    setStatusMessage('Simulating incoming ESP32 sensor packet...');
    await onTriggerSensorData();
    setStatusMessage('ESP32 telemetry packet ingested and verified.');
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const handleSimulateReroute = () => {
    if (!onTriggerRerouteEvent) return;
    onTriggerRerouteEvent();
    setStatusMessage('Dynamic safety reroute simulation event broadcasted.');
    setTimeout(() => setStatusMessage(null), 3500);
  };

  return (
    <div className="bg-slate-900 text-white border-b border-slate-800 shadow-sm transition-all text-xs">
      {/* Primary Bar: Clean, professional meteorological state */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-950 text-cyan-300 font-semibold uppercase tracking-wider text-[10px] border border-cyan-800/80">
            <Radio className="w-3 h-3 text-cyan-400 animate-pulse" />
            <span>Environmental Conditions</span>
          </div>

          <span className="text-slate-400 hidden md:inline text-[11px]">
            {isLiveWeather ? 'Live Synoptic Data (Open-Meteo)' : 'Simulated Weather Mode'}
          </span>
        </div>

        {/* Weather Scenarios */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-slate-800 rounded-xl p-0.5 border border-slate-700/80">
            {weatherOptions.map((opt) => {
              const Icon = opt.icon;
              const isSelected = currentWeather === opt.label;
              return (
                <button
                  key={opt.label}
                  disabled={isLoading}
                  onClick={() => onSimulateWeather(opt.label)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-600 text-white font-semibold shadow-xs'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                  }`}
                  title={`Apply scenario: ${opt.label}`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : opt.color}`} />
                  <span className="hidden sm:inline">{opt.label}</span>
                  <span className="sm:hidden">{opt.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          {onRefreshLiveWeather && (
            <button
              onClick={onRefreshLiveWeather}
              disabled={isLoading}
              className="hidden lg:flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-[11px] font-medium transition-colors cursor-pointer"
              title="Sync live weather conditions from Open-Meteo API"
            >
              <RefreshCw className={`w-3 h-3 text-cyan-400 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Sync Live API</span>
            </button>
          )}

          {/* Optional Evaluation / Developer Tools Toggle */}
          <button
            onClick={() => setShowDevPanel(!showDevPanel)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700/60 text-[11px] font-medium transition-colors cursor-pointer"
            title="Toggle Developer & Demonstration Tools"
          >
            <Sliders className="w-3 h-3 text-slate-400" />
            <span className="hidden sm:inline">Demo Tools</span>
            {showDevPanel ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Collapsible Demo Tools Drawer (Keeps main presentation clean while retaining testing capability) */}
      {showDevPanel && (
        <div className="bg-slate-950/90 border-t border-slate-800/80 px-4 py-2.5 animate-fadeIn">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-400 text-[11px]">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Evaluation Rig: Simulate hardware telemetry packets or dynamic reroute alerts for testing</span>
            </div>

            <div className="flex items-center gap-2">
              {onTriggerSensorData && (
                <button
                  onClick={handleSimulateSensor}
                  disabled={isLoading}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-800/80 hover:bg-emerald-900/60 font-medium transition-colors text-[11px] cursor-pointer"
                >
                  <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Simulate IoT Telemetry Packet</span>
                </button>
              )}

              {onTriggerRerouteEvent && (
                <button
                  onClick={handleSimulateReroute}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-950 text-amber-300 border border-amber-800/80 hover:bg-amber-900/60 font-medium transition-colors text-[11px] cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5 text-amber-400" />
                  <span>Simulate Sudden Route Hazard</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {statusMessage && (
        <div className="bg-emerald-950/80 border-t border-emerald-800/60 px-4 py-1.5 text-[11px] text-emerald-300 flex items-center justify-center gap-1.5 animate-fadeIn">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>{statusMessage}</span>
        </div>
      )}
    </div>
  );
};

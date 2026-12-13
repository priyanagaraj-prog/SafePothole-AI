import React, { useState } from 'react';
import {
  Bell,
  AlertTriangle,
  Clock,
  ShieldAlert,
  Droplets,
  CheckCircle2,
  Calendar,
  CloudRain,
  ChevronRight,
  Volume2,
  Route,
  Gauge
} from 'lucide-react';
import { Hazard, WeatherData } from '../types.ts';

interface AlertsViewProps {
  hazards: Hazard[];
  weather: WeatherData | null;
  onSelectHazard: (hazard: Hazard) => void;
  onNavigateTab: (tab: string) => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  hazards,
  weather,
  onSelectHazard,
  onNavigateTab
}) => {
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const activeAlerts = hazards.filter(h => h.status !== 'Resolved');
  const highRiskCount = hazards.filter(h => h.risk_level === 'HIGH' && h.status !== 'Resolved').length;
  const submergedCount = hazards.filter(h => h.is_water_filled && h.status !== 'Resolved').length;

  const handleSpeak = (h: Hazard, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    const safeSpeed = h.risk_level === 'HIGH' ? '15' : '25';
    const text = `Road Hazard Warning! Submerged pothole on ${h.location_name}. Total depth ${h.depth_cm} centimeters, submerged under ${h.water_level_cm} centimeters of standing water. Recommended safe speed is ${safeSpeed} kilometers per hour. ${h.recommended_action}`;

    const utterance = new SpeechSynthesisUtterance(text);
    setSpeakingId(h.id);
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Bell className="w-6 h-6 text-cyan-600" />
            <span>Passenger Road Hazard Warnings</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Real-time notifications warning passengers and commuters of concealed water-filled craters and safe driving speeds.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 text-xs font-bold rounded-full bg-red-100 text-red-700 border border-red-200">
            {highRiskCount} High-Risk Active
          </span>
          <span className="px-3 py-1 text-xs font-bold rounded-full bg-cyan-100 text-cyan-800 border border-cyan-200">
            {submergedCount} Submerged in Water
          </span>
        </div>
      </div>

      {/* Weather Alert Banner */}
      {weather && weather.rainfall_mmh > 10 && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-900 to-indigo-950 text-white shadow-sm flex items-start gap-4 border border-blue-800/60">
          <CloudRain className="w-7 h-7 text-cyan-300 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm">Met Department Precipitation Warning: {weather.condition}</span>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-cyan-400 text-slate-950">
                {weather.rainfall_mmh} mm/h
              </span>
            </div>
            <p className="text-xs text-slate-200 mt-1.5 leading-relaxed">
              Active rainfall runoff is actively concealing road cavities. Potholes deeper than 8cm become completely submerged and invisible within minutes. <strong>Two-wheelers are strongly advised to engage the Safest Route Engine.</strong>
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('route')}
            className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold shrink-0 transition-colors cursor-pointer"
          >
            Safe Route
          </button>
        </div>
      )}

      {/* Alerts Feed */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Active Hazard Warnings Ahead ({activeAlerts.length})
          </h3>
          <span className="text-xs text-slate-400">Click card to view on live map</span>
        </div>

        {activeAlerts.map((hazard) => {
          const isHigh = hazard.risk_level === 'HIGH';
          const isMed = hazard.risk_level === 'MEDIUM';
          const isSpeakingThis = speakingId === hazard.id;

          return (
            <div
              key={hazard.id}
              onClick={() => onSelectHazard(hazard)}
              className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200 hover:border-cyan-500 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 group hover:shadow-sm"
            >
              <div className="flex items-start gap-3.5">
                <div className={`p-2.5 rounded-xl shrink-0 ${
                  isHigh ? 'bg-red-100 text-red-600' : isMed ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'
                }`}>
                  <AlertTriangle className="w-5 h-5" />
                </div>

                <div>
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded ${
                      isHigh ? 'bg-red-100 text-red-700' : isMed ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                    }`}>
                      {hazard.risk_level} HAZARD • {hazard.risk_score}/100
                    </span>

                    {hazard.is_water_filled && (
                      <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-cyan-50 text-cyan-700 border border-cyan-200 flex items-center gap-1">
                        <Droplets className="w-3 h-3" />
                        <span>Submerged Under Water</span>
                      </span>
                    )}

                    <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 rounded flex items-center gap-1">
                      <Gauge className="w-3 h-3 text-amber-600" />
                      <span>Safe Speed: {isHigh ? '15 km/h' : '25 km/h'}</span>
                    </span>
                  </div>

                  <h4 className="font-bold text-slate-900 text-sm group-hover:text-cyan-700 transition-colors">
                    {hazard.location_name}
                  </h4>

                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {hazard.risk_explanation}
                  </p>

                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[11px] text-slate-700 mt-2">
                    <strong>Passenger Guidance:</strong> {hazard.recommended_action}
                  </div>

                  <div className="flex items-center gap-4 text-[11px] text-slate-400 mt-2">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Detected by {hazard.detection_source}
                    </span>
                    <span>Confidence: {hazard.confidence_score}%</span>
                  </div>
                </div>
              </div>

              <div className="flex sm:flex-col items-end justify-between gap-2.5 shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                <div className="text-right">
                  <span className="text-xs font-semibold text-slate-400">Total Depth</span>
                  <p className="text-sm font-bold text-slate-900">{hazard.depth_cm} cm</p>
                  <p className="text-[11px] text-cyan-700 font-semibold">{hazard.water_level_cm} cm water</p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={(e) => handleSpeak(hazard, e)}
                    className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                      isSpeakingThis
                        ? 'bg-amber-500 text-white border-amber-600 animate-pulse'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                    }`}
                    title="Read voice warning aloud"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isSpeakingThis ? 'Speaking...' : 'Voice Alert'}</span>
                  </button>

                  <button
                    onClick={() => onSelectHazard(hazard)}
                    className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shadow-xs"
                  >
                    <span>View Map</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

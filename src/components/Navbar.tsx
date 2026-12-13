import React from 'react';
import {
  ShieldAlert,
  MapPin,
  Route,
  Bell,
  Sparkles,
  CloudRain,
  Sun,
  CloudLightning,
  Clock,
  Volume2,
  Navigation,
  MessageSquareWarning,
  Building2,
  HardHat
} from 'lucide-react';
import { WeatherData } from '../types.ts';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  weather: WeatherData | null;
  onOpenInnovations: () => void;
  unreadAlertsCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  weather,
  onOpenInnovations,
  unreadAlertsCount
}) => {
  interface NavTabItem {
    id: string;
    label: string;
    icon: any;
    badge?: number;
  }

  // Navigation Tabs including connected Municipality & Worker Portals
  const navTabs: NavTabItem[] = [
    { id: 'map', label: 'Live Safe Map', icon: MapPin },
    { id: 'route', label: 'Safe Route Engine', icon: Route },
    { id: 'alerts', label: 'Passenger Hazard Warnings', icon: Bell, badge: unreadAlertsCount },
    { id: 'history', label: 'Saved Safe Routes', icon: Clock },
    { id: 'feedback', label: 'Report & Feedback', icon: MessageSquareWarning },
    { id: 'municipal', label: 'Municipality Portal', icon: Building2 },
    { id: 'worker', label: 'Worker Portal', icon: HardHat }
  ];

  const getWeatherIcon = (cond?: string) => {
    if (cond === 'Severe Waterlogging') return <CloudLightning className="w-4 h-4 text-purple-600 animate-pulse" />;
    if (cond === 'Heavy Rain') return <CloudRain className="w-4 h-4 text-blue-600 animate-bounce" />;
    if (cond === 'Moderate Rain') return <CloudRain className="w-4 h-4 text-cyan-600" />;
    return <Sun className="w-4 h-4 text-amber-500" />;
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
      {/* Top Banner indicating Passenger Safe Navigation Mode */}
      <div className="px-4 py-1.5 text-xs border-b bg-gradient-to-r from-cyan-950 via-slate-900 to-blue-950 text-cyan-100 border-cyan-900/50">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 font-semibold text-cyan-300">
              <Navigation className="w-3.5 h-3.5 text-cyan-400" />
              <span>SafePothole AI • Predictive Pothole Risk Assessment & Safe Route Navigation</span>
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-[11px]">
            <span className="hidden sm:inline-flex items-center gap-1.5 bg-cyan-950/80 px-2.5 py-0.5 rounded text-cyan-200 border border-cyan-700/60 shadow-xs">
              <Sparkles className="w-3 h-3 text-cyan-400 animate-pulse" />
              <span>Gemini 3.6 Flash AI: Active</span>
            </span>

            <span className="hidden lg:inline-flex items-center gap-1 bg-cyan-900/60 px-2 py-0.5 rounded text-cyan-200 border border-cyan-800/60">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
              GPS & Telemetry: Live
            </span>

            <span className="hidden md:inline-flex items-center gap-1 bg-slate-800/80 px-2 py-0.5 rounded text-slate-300 border border-slate-700">
              <Volume2 className="w-3 h-3 text-cyan-400" />
              <span>Early Audio Warnings: Ready</span>
            </span>

            <button
              onClick={onOpenInnovations}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[11px] font-semibold transition-colors cursor-pointer"
              title="View Project Technical Architecture & Safe Routing Innovations"
            >
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>System Novelty</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand / Logo */}
          <div
            className="flex items-center gap-3 cursor-pointer"
            onClick={() => setActiveTab('map')}
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md bg-gradient-to-br from-cyan-600 to-blue-700 shadow-cyan-600/20">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg text-slate-900 tracking-tight">
                  SafePothole<span className="text-cyan-600">AI</span>
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200">
                  Safe Route Mode
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Predictive Risk Assessment & Safe Route Recommendation
              </p>
            </div>
          </div>

          {/* Center / Right: Live Weather Condition Pill */}
          <div className="flex items-center gap-3">
            {weather && (
              <div
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-xs text-slate-700"
                title={`${weather.source} • ${weather.attribution}`}
              >
                {getWeatherIcon(weather.condition)}
                <span className="font-semibold text-slate-900">{weather.condition}</span>
                <span className="text-slate-400 hidden sm:inline">•</span>
                <span className="text-slate-600 hidden sm:inline">{weather.rainfall_mmh} mm/h</span>
                <span className="text-slate-400 hidden sm:inline">•</span>
                <span className="hidden sm:inline">{weather.temperature_c}°C</span>
                {weather.is_live && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Live Synoptic Weather Active" />
                )}
              </div>
            )}

            {/* Quick Action to Safe Route */}
            <button
              onClick={() => setActiveTab('route')}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs shadow-xs transition-colors cursor-pointer"
            >
              <Route className="w-3.5 h-3.5" />
              <span>Calculate Safe Route</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs Bar */}
        <nav className="flex items-center gap-1 overflow-x-auto py-2 scrollbar-none border-t border-slate-100">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-cyan-50 text-cyan-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    isActive ? 'text-cyan-600' : 'text-slate-500'
                  }`}
                />
                <span>{tab.label}</span>
                {tab.badge && tab.badge > 0 ? (
                  <span className="ml-1 px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-red-600 text-white">
                    {tab.badge}
                  </span>
                ) : null}
                {isActive && (
                  <span className="absolute -bottom-2 left-3 right-3 h-0.5 rounded-full bg-cyan-600" />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};

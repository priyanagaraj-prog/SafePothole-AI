import React from 'react';
import { Clock, Route, CheckCircle2, ShieldCheck, MapPin, ArrowRight, Play } from 'lucide-react';

interface HistoryViewProps {
  onNavigateTab: (tab: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ onNavigateTab }) => {
  const pastSafeTrips = [
    {
      id: 'trip-101',
      date: 'Today, 08:30 AM',
      from: 'OMR Tech Corridor',
      to: 'Central Railway Station',
      mode: 'Safest Route',
      distance_km: 14.8,
      eta_mins: 28,
      safety_score: 94,
      hazards_avoided: 3,
      vehicle: 'Two-Wheeler',
      status: 'Completed Safely'
    },
    {
      id: 'trip-102',
      date: 'Yesterday, 06:15 PM',
      from: 'Velachery Lake Hub',
      to: 'Anna Salai Commercial Center',
      mode: 'Safest Route',
      distance_km: 9.2,
      eta_mins: 22,
      safety_score: 91,
      hazards_avoided: 2,
      vehicle: 'Car / Cab',
      status: 'Completed Safely'
    },
    {
      id: 'trip-103',
      date: '3 Days Ago, 09:45 AM',
      from: 'Chennai Airport Corridor',
      to: 'Guindy Industrial Junction',
      mode: 'Balanced Safe Route',
      distance_km: 8.5,
      eta_mins: 19,
      safety_score: 86,
      hazards_avoided: 2,
      vehicle: 'Two-Wheeler',
      status: 'Completed Safely'
    }
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Clock className="w-6 h-6 text-cyan-600" />
            <span>Saved Safe Routes & Commute History</span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Historical log of safety-optimized routes navigated and water-filled hazard traps avoided.
          </p>
        </div>

        <button
          onClick={() => onNavigateTab('route')}
          className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs self-start sm:self-auto"
        >
          <Route className="w-4 h-4" />
          <span>Plan New Safe Route</span>
        </button>
      </div>

      {/* Safety Trips History */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Completed Safe Corridor Trips ({pastSafeTrips.length})</span>
          </h3>
          <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
            100% Zero Cavity Impacts
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {pastSafeTrips.map((trip) => (
            <div key={trip.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-900 text-sm">{trip.from} ➔ {trip.to}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                    {trip.mode}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700">
                    {trip.vehicle}
                  </span>
                </div>
                <p className="text-slate-500 text-xs">
                  {trip.date} • {trip.distance_km} km • {trip.eta_mins} mins
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Safety Score</span>
                  <p className="font-bold text-emerald-600 text-base">{trip.safety_score}/100</p>
                </div>

                <div className="px-3 py-1.5 rounded-xl bg-cyan-50 text-cyan-800 text-xs font-semibold border border-cyan-100">
                  Avoided {trip.hazards_avoided} Submerged Craters
                </div>

                <button
                  onClick={() => onNavigateTab('route')}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                  title="Recalculate and navigate this safe route again"
                >
                  <Play className="w-3 h-3 fill-slate-700" />
                  <span>Rerun</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

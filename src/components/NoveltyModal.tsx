import React from 'react';
import {
  Sparkles,
  ShieldCheck,
  Cpu,
  Clock,
  TrendingUp,
  Route,
  RefreshCw,
  Users,
  Wrench,
  X,
  ArrowDown,
  Droplets
} from 'lucide-react';

interface NoveltyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NoveltyModal: React.FC<NoveltyModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const innovations = [
    {
      num: '01',
      title: 'Water-Filled Pothole-Specific Risk Prediction',
      icon: DropletsIcon,
      desc: 'Unlike generic road defect tools, SafePothole AI specifically models the physical & optical concealment danger when rainwater fills asphalt cavities, calculating depth + water volume + vehicle wheel clearance impact.'
    },
    {
      num: '02',
      title: 'Multi-Source Data Fusion',
      icon: Cpu,
      desc: 'Integrates real-time IoT hardware (ultrasonic depth & rain sensors), smartphone vision AI, crowdsourced citizen reports, meteorology APIs, and municipal historical waterlogging frequency into a unified hazard model.'
    },
    {
      num: '03',
      title: 'Live Issue Intelligence & Freshness Decay',
      icon: Clock,
      desc: 'Hazards follow a dynamic lifecycle (Active → Aging → Expired → Resolved). Aging reports without recent confirmations lose algorithmic priority automatically, eliminating ghost hazards.'
    },
    {
      num: '04',
      title: 'Predictive Hazard Assessment',
      icon: TrendingUp,
      desc: 'Continuously updates risk levels in response to weather shifts. A dry minor depression automatically escalates to High-Risk when heavy rainfall or runoff causes stagnant pooling.'
    },
    {
      num: '05',
      title: 'Safety-Aware Multi-Criteria Routing',
      icon: Route,
      desc: 'Bypasses the traditional shortest-distance trap. Evaluates Safety Score + Hazard Exposure + Travel Time, giving drivers explicit tradeoffs (e.g. 12% longer but avoids 3 high-risk submerged potholes).'
    },
    {
      num: '06',
      title: 'Dynamic Live Re-Routing',
      icon: RefreshCw,
      desc: 'Real-time telemetry monitor along the active route. If a sensor or community report registers severe waterlogging ahead, the system issues a warning and recalculates an immediate safe detour.'
    },
    {
      num: '07',
      title: 'Community Verification Consensus',
      icon: Users,
      desc: 'Combines crowdsourced driver upvotes, dispute reports, and physical sensor telemetry into a mathematical confidence score (0–100%) that weights risk calculations.'
    },
    {
      num: '08',
      title: 'Municipal Maintenance Priority Engine',
      icon: Wrench,
      desc: 'Converts road defects into actionable work orders for highway authorities based on Risk Severity (35%) + Incident Frequency (20%) + Traffic Density (25%) + Waterlogging History (20%).'
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-slate-100 p-6 flex items-start justify-between z-10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-50 text-cyan-700 text-xs font-bold uppercase tracking-wider mb-2 border border-cyan-200">
              <Sparkles className="w-3.5 h-3.5 text-cyan-600" />
              <span>Project Novelty & Architectural Workflow</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              SafePothole AI Innovations & Scientific Methodology
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Innovations Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {innovations.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.num}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-cyan-400/60 transition-colors"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs font-bold text-cyan-600 bg-cyan-100/60 px-2 py-0.5 rounded">
                      {item.num}
                    </span>
                    <Icon className="w-4 h-4 text-slate-600" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{item.title}</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Complete End-to-End Workflow Diagram */}
          <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-3">
            <h3 className="font-bold text-sm text-cyan-300 uppercase tracking-wider">
              Complete End-to-End System Workflow
            </h3>
            <div className="text-xs text-slate-300 font-mono space-y-1.5 leading-relaxed bg-slate-950 p-4 rounded-xl border border-slate-800">
              <p className="text-amber-300 font-bold">1. Multi-Modal Ingestion:</p>
              <p className="pl-3 text-slate-400">GPS + Camera + Ultrasonic Sensor + Rain Gauge + User Reports</p>
              <p className="text-cyan-300 font-bold pt-1">2. Multi-Source Fusion & Severity Extraction:</p>
              <p className="pl-3 text-slate-400">Pothole Cavity Depth + Water Pooling Level + Edge Degradation</p>
              <p className="text-blue-300 font-bold pt-1">3. AI/ML Risk Scoring & Confidence Calculation:</p>
              <p className="pl-3 text-slate-400">Score 0–100 (LOW/MED/HIGH) + Confidence % + Environmental Weights</p>
              <p className="text-emerald-300 font-bold pt-1">4. Live Hazard Mapping & Safety Routing:</p>
              <p className="pl-3 text-slate-400">Safest vs Balanced vs Fastest Paths + Hazard Exposure Metrics</p>
              <p className="text-red-300 font-bold pt-1">5. Dynamic Re-Routing & Community Feedback Loop:</p>
              <p className="pl-3 text-slate-400">⚠ Hazard Ahead Warning ➔ Instant Alternative Detour ➔ Work Order Schedule</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end rounded-b-3xl">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800 transition-colors"
          >
            Close Overview
          </button>
        </div>
      </div>
    </div>
  );
};

function DropletsIcon(props: any) {
  return <Droplets {...props} />;
}

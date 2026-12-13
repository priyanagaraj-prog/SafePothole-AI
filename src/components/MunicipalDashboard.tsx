import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Building2,
  Lock,
  RefreshCw,
  Droplets,
  AlertTriangle,
  CalendarClock,
  Wrench,
  CheckCircle2,
  MessageSquareWarning,
  Star,
  MapPin,
  Repeat,
  Search,
  LogOut,
  X,
  PlusCircle,
  Filter,
  HardHat,
  UserCheck,
  Eye,
  Camera,
  Clock,
  ArrowRight,
  ShieldAlert,
  Sparkles,
  ChevronRight,
  Check
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import type {
  WorkCategory,
  ComplaintStatus,
  ComplaintPriority,
  MunicipalWorker,
  Complaint,
  ComplaintTimelineEntry
} from '../types.ts';

// ----------------------------------------------------------------------------
// Types (mirror server/municipalStore.ts)
// ----------------------------------------------------------------------------
type Kind = 'Drainage' | 'Pothole';
interface MaintenanceItem {
  asset_id: string;
  kind: Kind;
  name: string;
  location_name: string;
  latitude: number;
  longitude: number;
  zone: string;
  condition_label: string;
  is_problem: boolean;
  last_maintained: string | null;
  next_due: string;
  days_to_due: number;
  cycle_status: 'Overdue' | 'Due Soon' | 'On Track';
  month_bucket: 'Overdue' | 'Month 1' | 'Month 2' | 'Month 3';
  scheduled_date: string | null;
  assigned_crew: string | null;
  cycle_no: number;
  open_complaints: number;
}
interface Overview {
  cycle_days: number;
  today: string;
  kpis: {
    leaking_drains: number;
    blocked_or_overflowing: number;
    problem_potholes: number;
    overdue: number;
    due_soon: number;
    open_complaints: number;
    avg_rating: number;
    total_assets: number;
  };
  month_buckets: { overdue: number; month1: number; month2: number; month3: number };
  zones: { zone: string; leaking_drains: number; potholes: number; overdue: number; total: number }[];
}
interface DrainageAsset {
  id: string;
  name: string;
  road_name: string;
  location_name: string;
  latitude: number;
  longitude: number;
  zone: string;
  asset_type: string;
  condition: 'Leaking' | 'Overflowing' | 'Blocked' | 'Silted' | 'Good';
  leak_severity: string | null;
  source: string;
  notes?: string;
  updated_at: string;
}
interface Review {
  id: string;
  rating: number;
  category: string;
  review: string;
  name: string;
  created_at: string;
}
interface FeedbackSummary {
  count: number;
  average: number;
  distribution: { star: number; count: number }[];
  categories: { category: string; count: number; average: number }[];
}

type SubTab = 'overview' | 'cycle' | 'drainage' | 'complaints' | 'feedback';

const CONDITIONS = ['Leaking', 'Overflowing', 'Blocked', 'Silted', 'Good'] as const;
const COMPLAINT_STATUSES: ComplaintStatus[] = [
  'Registered',
  'Acknowledged',
  'In Progress',
  'Completed',
  'Forwarded to Municipality',
  'Crew Assigned',
  'Resolved',
  'Rejected'
];
const WORK_CATEGORIES: WorkCategory[] = [
  'Pothole Filling',
  'Road Repair',
  'Water Drainage',
  'Road Inspection',
  'Temporary Safety Measures'
];
const KEY_STORE = 'aquahole_municipal_key';

const categoryColor = (cat?: string) => {
  switch (cat) {
    case 'Pothole Filling': return 'bg-purple-100 text-purple-800 border-purple-200';
    case 'Road Repair': return 'bg-orange-100 text-orange-800 border-orange-200';
    case 'Water Drainage': return 'bg-cyan-100 text-cyan-800 border-cyan-200';
    case 'Road Inspection': return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'Temporary Safety Measures': return 'bg-amber-100 text-amber-800 border-amber-200';
    default: return 'bg-slate-100 text-slate-800 border-slate-200';
  }
};

const priorityColor = (pri?: string) => {
  switch (pri) {
    case 'Critical': return 'bg-red-100 text-red-800 border-red-300 font-bold';
    case 'High': return 'bg-amber-100 text-amber-800 border-amber-300 font-semibold';
    case 'Medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    default: return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};

const complaintStatusChip = (st?: string) => {
  switch (st) {
    case 'Registered': return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Acknowledged': return 'bg-purple-50 text-purple-700 border-purple-200';
    case 'In Progress': return 'bg-amber-50 text-amber-800 border-amber-300 animate-pulse';
    case 'Completed': return 'bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold';
    case 'Resolved': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Forwarded to Municipality': return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'Crew Assigned': return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    default: return 'bg-slate-50 text-slate-700 border-slate-200';
  }
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const addDaysStr = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

const statusChip = (s: MaintenanceItem['cycle_status']) =>
  s === 'Overdue'
    ? 'bg-red-50 text-red-700 border-red-200'
    : s === 'Due Soon'
    ? 'bg-amber-50 text-amber-700 border-amber-200'
    : 'bg-emerald-50 text-emerald-700 border-emerald-200';

const conditionColor = (it: MaintenanceItem) => {
  if (it.kind === 'Pothole') return it.is_problem ? '#7c3aed' : '#94a3b8';
  if (it.condition_label.startsWith('Leaking')) return '#dc2626';
  if (it.condition_label.startsWith('Blocked') || it.condition_label.startsWith('Overflowing')) return '#ea580c';
  if (it.condition_label.startsWith('Silted')) return '#ca8a04';
  return '#16a34a';
};

// ----------------------------------------------------------------------------
// Map
// ----------------------------------------------------------------------------
const OverviewMap: React.FC<{ items: MaintenanceItem[]; focus: MaintenanceItem | null }> = ({ items, focus }) => {
  const elRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    const map = L.map(elRef.current).setView([13.03, 80.23], 11);
   L.tileLayer(
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
  {
    attribution: 'Tiles &copy; Esri, HERE, Garmin, USGS, and the GIS User Community',
      maxZoom: 19
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    items.forEach((it) => {
      const color = conditionColor(it);
      L.circleMarker([it.latitude, it.longitude], {
        radius: it.kind === 'Drainage' ? 9 : 7,
        color: it.cycle_status === 'Overdue' ? '#000' : color,
        weight: it.cycle_status === 'Overdue' ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: 0.85
      })
        .bindPopup(
          `<div style="padding:10px;font-size:12px;min-width:200px">
            <b>${esc(it.name)}</b><br/>${esc(it.location_name)}<br/>
            <span style="color:#64748b">${esc(it.zone)}</span><br/>
            <b>${esc(it.condition_label)}</b><br/>
            Next due: ${esc(it.next_due)} (${it.days_to_due < 0 ? `${-it.days_to_due} days overdue` : `in ${it.days_to_due} days`})
          </div>`
        )
        .addTo(layer);
    });
  }, [items]);

  useEffect(() => {
    if (focus && mapRef.current) mapRef.current.flyTo([focus.latitude, focus.longitude], 16, { duration: 0.8 });
  }, [focus]);

  return <div ref={elRef} className="h-[360px] w-full rounded-xl border border-slate-200 overflow-hidden z-0" />;
};

// ----------------------------------------------------------------------------
// Main component
// ----------------------------------------------------------------------------
export const MunicipalDashboard: React.FC = () => {
  const [key, setKey] = useState<string>(() => {
    try {
      return sessionStorage.getItem(KEY_STORE) || '';
    } catch {
      return '';
    }
  });
  const [codeInput, setCodeInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<SubTab>('overview');

  const [overview, setOverview] = useState<Overview | null>(null);
  const [items, setItems] = useState<MaintenanceItem[]>([]);
  const [drainage, setDrainage] = useState<DrainageAsset[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [workers, setWorkers] = useState<MunicipalWorker[]>([]);
  const [fbSummary, setFbSummary] = useState<FeedbackSummary | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [focusItem, setFocusItem] = useState<MaintenanceItem | null>(null);

  // Complaints filters
  const [cSearch, setCSearch] = useState('');
  const [cCategory, setCCategory] = useState<string>('all');
  const [cPriority, setCPriority] = useState<string>('all');
  const [cStatus, setCStatus] = useState<string>('all');
  const [cWorker, setCWorker] = useState<string>('all');

  // Register complaint modal state
  const [regModalOpen, setRegModalOpen] = useState(false);
  const [regLocation, setRegLocation] = useState('');
  const [regDescription, setRegDescription] = useState('');
  const [regCategory, setRegCategory] = useState<WorkCategory>('Pothole Filling');
  const [regPriority, setRegPriority] = useState<ComplaintPriority>('High');
  const [regSeverity, setRegSeverity] = useState<ComplaintPriority>('High');
  const [regWorkerId, setRegWorkerId] = useState<string>('');
  const [regError, setRegError] = useState<string | null>(null);
  const [regBusy, setRegBusy] = useState(false);

  // View details / evidence modal
  const [viewComplaint, setViewComplaint] = useState<Complaint | null>(null);

  // Quick reassign worker state
  const [assigningComplaintId, setAssigningComplaintId] = useState<string | null>(null);

  // cycle table filters
  const [fKind, setFKind] = useState<'all' | Kind>('all');
  const [fStatus, setFStatus] = useState<'all' | MaintenanceItem['cycle_status']>('all');
  const [fProblem, setFProblem] = useState(false);
  const [fSearch, setFSearch] = useState('');

  // schedule / complete modal
  const [dialog, setDialog] = useState<{ mode: 'schedule' | 'complete'; item: MaintenanceItem } | null>(null);
  const [dDate, setDDate] = useState('');
  const [dCrew, setDCrew] = useState('');
  const [dNotes, setDNotes] = useState('');
  const [dError, setDError] = useState<string | null>(null);

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 3500);
  };

  const api = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const res = await fetch(path, {
        ...init,
        headers: { 'Content-Type': 'application/json', 'x-municipal-key': key, ...(init.headers || {}) }
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setKey('');
        try {
          sessionStorage.removeItem(KEY_STORE);
        } catch {
          /* ignore */
        }
      }
      return { ok: res.ok && data.success !== false, status: res.status, data };
    },
    [key]
  );

  const loadAll = useCallback(async () => {
    if (!key) return;
    setBusy(true);
    try {
      const [ov, cy, dr, cm, fb, wk] = await Promise.all([
        api('/api/municipal/overview'),
        api('/api/municipal/cycles'),
        api('/api/municipal/drainage'),
        api('/api/municipal/complaints'),
        api('/api/municipal/feedback'),
        api('/api/municipal/workers')
      ]);
      if (ov.ok) setOverview(ov.data.overview);
      if (cy.ok) setItems(cy.data.items);
      if (dr.ok) setDrainage(dr.data.drainage);
      if (cm.ok) setComplaints(cm.data.complaints);
      if (fb.ok) {
        setFbSummary(fb.data.summary);
        setReviews(fb.data.reviews);
      }
      if (wk.ok) setWorkers(wk.data.workers);
    } finally {
      setBusy(false);
    }
  }, [api, key]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const login = async () => {
    setLoginError(null);
    try {
      const res = await fetch('/api/municipal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: codeInput })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setKey(codeInput);
        try {
          sessionStorage.setItem(KEY_STORE, codeInput);
        } catch {
          /* ignore */
        }
        setCodeInput('');
      } else {
        setLoginError(data.error || 'Invalid access code');
      }
    } catch {
      setLoginError('Could not reach the server.');
    }
  };

  const logout = () => {
    setKey('');
    try {
      sessionStorage.removeItem(KEY_STORE);
    } catch {
      /* ignore */
    }
  };

  // ---------------- derived ----------------
  const filtered = useMemo(() => {
    const q = fSearch.trim().toLowerCase();
    return items.filter((i) => {
      if (fKind !== 'all' && i.kind !== fKind) return false;
      if (fStatus !== 'all' && i.cycle_status !== fStatus) return false;
      if (fProblem && !i.is_problem) return false;
      if (q && !`${i.name} ${i.location_name} ${i.zone}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, fKind, fStatus, fProblem, fSearch]);

  const attentionNow = useMemo(
    () => items.filter((i) => i.is_problem && (i.cycle_status === 'Overdue' || i.cycle_status === 'Due Soon')).slice(0, 6),
    [items]
  );

  const bucketData = overview
    ? [
        { name: 'Overdue', count: overview.month_buckets.overdue, color: '#dc2626' },
        { name: 'Month 1 (0–30d)', count: overview.month_buckets.month1, color: '#f59e0b' },
        { name: 'Month 2 (31–60d)', count: overview.month_buckets.month2, color: '#0ea5e9' },
        { name: 'Month 3 (61–90d)', count: overview.month_buckets.month3, color: '#10b981' }
      ]
    : [];

  // ---------------- actions ----------------
  const openDialog = (mode: 'schedule' | 'complete', item: MaintenanceItem) => {
    setDialog({ mode, item });
    setDError(null);
    setDNotes('');
    setDCrew(item.assigned_crew || '');
    setDDate(item.scheduled_date || (item.days_to_due < 0 ? overview?.today || '' : item.next_due));
  };

  const submitDialog = async () => {
    if (!dialog) return;
    setDError(null);
    const { mode, item } = dialog;
    const r =
      mode === 'schedule'
        ? await api(`/api/municipal/cycles/${encodeURIComponent(item.asset_id)}/schedule`, {
            method: 'POST',
            body: JSON.stringify({ scheduled_date: dDate, crew: dCrew })
          })
        : await api(`/api/municipal/cycles/${encodeURIComponent(item.asset_id)}/complete`, {
            method: 'POST',
            body: JSON.stringify({ crew: dCrew, notes: dNotes })
          });
    if (!r.ok) {
      setDError(r.data.error || 'Action failed');
      return;
    }
    setDialog(null);
    showToast(mode === 'schedule' ? `Maintenance scheduled for ${dDate}.` : 'Maintenance recorded. Next cycle starts now (90 days).');
    loadAll();
  };

  const updateCondition = async (id: string, condition: string) => {
    const r = await api(`/api/municipal/drainage/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ condition, leak_severity: condition === 'Good' ? null : undefined })
    });
    if (r.ok) {
      showToast('Drainage condition updated.');
      loadAll();
    }
  };

  const updateComplaint = async (id: string, status: string) => {
    const r = await api(`/api/municipal/complaints/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note: `Status updated to ${status} by municipal officer.` })
    });
    if (r.ok) {
      showToast(`Complaint ${id} → ${status}`);
      loadAll();
    }
  };

  const handleRegisterComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regLocation.trim()) {
      setRegError('Please specify the hazard location or landmark.');
      return;
    }
    if (regDescription.trim().length < 5) {
      setRegError('Please provide a description of the pothole or road hazard (at least 5 characters).');
      return;
    }
    setRegBusy(true);
    setRegError(null);
    try {
      const res = await api('/api/municipal/complaints/register', {
        method: 'POST',
        body: JSON.stringify({
          location_name: regLocation.trim(),
          description: regDescription.trim(),
          category: regCategory,
          priority: regPriority,
          severity: regSeverity,
          assigned_worker_id: regWorkerId || undefined,
          reporter_name: 'Municipal Control Room'
        })
      });
      if (res.ok) {
        showToast(`Complaint ${res.data.complaint.id} registered & dispatched successfully!`);
        setRegModalOpen(false);
        setRegLocation('');
        setRegDescription('');
        setRegWorkerId('');
        loadAll();
      } else {
        setRegError(res.data.error || 'Failed to register complaint');
      }
    } catch {
      setRegError('Could not reach server.');
    } finally {
      setRegBusy(false);
    }
  };

  const handleAssignWorker = async (complaintId: string, workerId: string) => {
    if (!workerId) return;
    const res = await api(`/api/municipal/complaints/${encodeURIComponent(complaintId)}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ worker_id: workerId })
    });
    if (res.ok) {
      showToast(`Complaint ${complaintId} assigned to ${res.data.complaint?.assigned_worker_name || 'worker'}.`);
      setAssigningComplaintId(null);
      loadAll();
    } else {
      showToast(res.data.error || 'Failed to assign worker');
    }
  };

  const filteredComplaints = useMemo(() => {
    const q = cSearch.trim().toLowerCase();
    return complaints.filter((c) => {
      if (cCategory !== 'all' && c.category !== cCategory) return false;
      if (cPriority !== 'all' && (c.priority !== cPriority && c.severity !== cPriority)) return false;
      if (cStatus !== 'all' && c.status !== cStatus) return false;
      if (cWorker !== 'all') {
        if (cWorker === 'unassigned') {
          if (c.assigned_worker_id) return false;
        } else if (c.assigned_worker_id !== cWorker) {
          return false;
        }
      }
      if (q) {
        const str = `${c.id} ${c.location_name} ${c.description} ${c.zone} ${c.assigned_worker_name || ''} ${c.category} ${c.status}`.toLowerCase();
        if (!str.includes(q)) return false;
      }
      return true;
    });
  }, [complaints, cCategory, cPriority, cStatus, cWorker, cSearch]);

  const complaintCounts = useMemo(() => {
    return {
      total: complaints.length,
      registered: complaints.filter((c) => c.status === 'Registered').length,
      acknowledged: complaints.filter((c) => c.status === 'Acknowledged').length,
      in_progress: complaints.filter((c) => c.status === 'In Progress').length,
      completed: complaints.filter((c) => c.status === 'Completed' || c.status === 'Resolved').length
    };
  }, [complaints]);

  // ---------------- login screen ----------------
  if (!key) {
    return (
      <div className="max-w-md mx-auto mt-10 bg-white rounded-2xl border border-slate-200 shadow-sm p-7 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-bold text-lg text-slate-900">Municipality Portal</h2>
            <p className="text-xs text-slate-500">Greater Chennai Corporation · authorised officers only</p>
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">Officer access code</label>
          <div className="relative mt-1">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="password"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && login()}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              placeholder="Enter access code"
            />
          </div>
          {loginError && <p className="text-xs text-red-600 mt-1">{loginError}</p>}
        </div>
        <button onClick={login} className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer">
          Sign in
        </button>
        <p className="text-[11px] text-slate-500">
          Prototype access code: <code className="px-1 py-0.5 rounded bg-slate-100">GCC-2026</code> (set <code>MUNICIPAL_ACCESS_KEY</code> in .env to change it).
        </p>
      </div>
    );
  }

  const subTabs: { id: SubTab; label: string; icon: any; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: MapPin },
    { id: 'cycle', label: '3-Month Maintenance Cycle', icon: Repeat, badge: overview?.kpis.overdue },
    { id: 'drainage', label: 'Drainage', icon: Droplets },
    { id: 'complaints', label: 'Citizen Complaints', icon: MessageSquareWarning, badge: overview?.kpis.open_complaints },
    { id: 'feedback', label: 'Ratings & Reviews', icon: Star }
  ];

  const Kpi: React.FC<{ label: string; value: React.ReactNode; tone: string; sub?: string }> = ({ label, value, tone, sub }) => (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
      <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">{label}</p>
      <p className={`text-3xl font-black mt-1 ${tone}`}>{value}</p>
      {sub && <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold uppercase">Municipal Authority</span>
            <span className="px-2 py-0.5 rounded bg-cyan-50 text-cyan-700 border border-cyan-200 text-[10px] font-bold uppercase flex items-center gap-1">
              <Repeat className="w-3 h-3" /> {overview?.cycle_days ?? 90}-day maintenance loop
            </span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Drainage & Road Maintenance Dashboard</h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Leaking drains, potholes and what must be maintained next, on a repeating 3-month cycle. Today: {overview?.today || '…'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={loadAll} className="px-3 py-2 text-xs font-semibold rounded-xl bg-white border border-slate-200 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer">
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={logout} className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-900 text-white hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer">
            <LogOut className="w-3.5 h-3.5" /> Sign out
          </button>
        </div>
      </div>

      {toast && <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-lg">{toast}</div>}

      {/* Sub tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200 pb-2">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
                active ? 'bg-cyan-50 text-cyan-800' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
              {t.badge ? <span className="ml-1 px-1.5 text-[10px] font-bold rounded-full bg-red-600 text-white">{t.badge}</span> : null}
            </button>
          );
        })}
      </div>

      {/* ------------------------------ OVERVIEW ------------------------------ */}
      {subTab === 'overview' && overview && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Leaking drains" value={overview.kpis.leaking_drains} tone="text-red-600" sub={`+ ${overview.kpis.blocked_or_overflowing} blocked / overflowing`} />
            <Kpi label="Problem potholes" value={overview.kpis.problem_potholes} tone="text-violet-700" sub="medium / high risk, active" />
            <Kpi label="Maintenance overdue" value={overview.kpis.overdue} tone="text-red-600" sub={`${overview.kpis.due_soon} due within 14 days`} />
            <Kpi label="Open complaints" value={overview.kpis.open_complaints} tone="text-amber-600" sub={`Citizen rating ${overview.kpis.avg_rating || '–'} / 5`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
            <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-bold text-slate-900 text-sm">Where the problems are</h3>
                <div className="flex gap-3 text-[10px] text-slate-600">
                  <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />Leaking</span>
                  <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-orange-600 inline-block" />Blocked / overflow</span>
                  <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-violet-600 inline-block" />Pothole</span>
                  <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-green-600 inline-block" />Good</span>
                </div>
              </div>
              <OverviewMap items={items} focus={focusItem} />
              <p className="text-[10px] text-slate-500 mt-1">Black outline = maintenance overdue.</p>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <h3 className="font-bold text-slate-900 text-sm mb-1">3-month maintenance calendar</h3>
              <p className="text-[11px] text-slate-500 mb-2">When assets fall due across the loop</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bucketData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} interval={0} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {bucketData.map((b) => (
                        <Cell key={b.name} fill={b.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <h3 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500" /> Needs attention now
              </h3>
              {attentionNow.length === 0 ? (
                <p className="text-xs text-slate-500">No problem assets are overdue or due within 14 days.</p>
              ) : (
                <div className="space-y-2">
                  {attentionNow.map((i) => (
                    <div key={i.asset_id} className="p-3 rounded-xl border border-slate-200 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {i.kind === 'Drainage' ? '💧' : '🕳️'} {i.name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{i.location_name}</p>
                        <p className="text-[11px] text-slate-700 font-medium">{i.condition_label}</p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusChip(i.cycle_status)}`}>
                          {i.cycle_status === 'Overdue' ? `${-i.days_to_due}d overdue` : `due in ${i.days_to_due}d`}
                        </span>
                        <div className="flex gap-1 justify-end">
                          <button onClick={() => setFocusItem(i)} className="text-[10px] font-semibold text-cyan-700 hover:underline cursor-pointer">Map</button>
                          <button onClick={() => openDialog('schedule', i)} className="text-[10px] font-semibold text-slate-700 hover:underline cursor-pointer">Schedule</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <h3 className="font-bold text-slate-900 text-sm mb-3">Hotspot zones</h3>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-100">
                    <th className="py-1.5 font-semibold">Zone</th>
                    <th className="py-1.5 font-semibold text-center">Leaking</th>
                    <th className="py-1.5 font-semibold text-center">Potholes</th>
                    <th className="py-1.5 font-semibold text-center">Overdue</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.zones.slice(0, 8).map((z) => (
                    <tr key={z.zone} className="border-b border-slate-50">
                      <td className="py-1.5 text-slate-800">{z.zone}</td>
                      <td className="py-1.5 text-center font-semibold text-red-600">{z.leaking_drains}</td>
                      <td className="py-1.5 text-center font-semibold text-violet-700">{z.potholes}</td>
                      <td className="py-1.5 text-center font-semibold text-amber-600">{z.overdue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------ CYCLE ------------------------------ */}
      {subTab === 'cycle' && (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200 text-xs text-cyan-900 flex items-start gap-2">
            <CalendarClock className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              Every drain and pothole is on a <b>90-day loop</b>. Crews can be scheduled up to 3 months ahead. When maintenance is marked complete, the next 90-day cycle starts automatically.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                value={fSearch}
                onChange={(e) => setFSearch(e.target.value)}
                placeholder="Search location, zone…"
                className="pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <select value={fKind} onChange={(e) => setFKind(e.target.value as any)} className="px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white">
              <option value="all">Drains + potholes</option>
              <option value="Drainage">Drainage only</option>
              <option value="Pothole">Potholes only</option>
            </select>
            <select value={fStatus} onChange={(e) => setFStatus(e.target.value as any)} className="px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white">
              <option value="all">Any status</option>
              <option value="Overdue">Overdue</option>
              <option value="Due Soon">Due soon</option>
              <option value="On Track">On track</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={fProblem} onChange={(e) => setFProblem(e.target.checked)} /> Problems only (leaking / blocked / risky)
            </label>
            <span className="text-xs text-slate-500 ml-auto">{filtered.length} assets</span>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-xs min-w-[900px]">
              <thead>
                <tr className="text-left text-slate-500 bg-slate-50 border-b border-slate-200">
                  <th className="p-3 font-semibold">Asset / Location</th>
                  <th className="p-3 font-semibold">Condition</th>
                  <th className="p-3 font-semibold">Last maintained</th>
                  <th className="p-3 font-semibold">Next due</th>
                  <th className="p-3 font-semibold">Visit scheduled</th>
                  <th className="p-3 font-semibold text-center">Cycle</th>
                  <th className="p-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((i) => (
                  <tr key={i.asset_id} className="border-b border-slate-100 hover:bg-slate-50/60 align-top">
                    <td className="p-3">
                      <p className="font-bold text-slate-900">{i.kind === 'Drainage' ? '💧' : '🕳️'} {i.name}</p>
                      <p className="text-slate-500">{i.location_name}</p>
                      <p className="text-slate-400 text-[10px]">{i.zone} · {i.asset_id}{i.open_complaints ? ` · ${i.open_complaints} open complaint(s)` : ''}</p>
                    </td>
                    <td className="p-3">
                      <span className="font-semibold" style={{ color: conditionColor(i) }}>{i.condition_label}</span>
                    </td>
                    <td className="p-3 text-slate-700">{i.last_maintained || 'Never'}</td>
                    <td className="p-3">
                      <p className="font-semibold text-slate-800">{i.next_due}</p>
                      <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusChip(i.cycle_status)}`}>
                        {i.cycle_status === 'Overdue' ? `${-i.days_to_due}d overdue` : i.cycle_status === 'Due Soon' ? `due in ${i.days_to_due}d` : `${i.month_bucket} · ${i.days_to_due}d`}
                      </span>
                    </td>
                    <td className="p-3 text-slate-700">
                      {i.scheduled_date ? (
                        <>
                          <p className="font-semibold">{i.scheduled_date}</p>
                          <p className="text-slate-500">{i.assigned_crew || 'Crew not set'}</p>
                        </>
                      ) : (
                        <span className="text-slate-400">Not scheduled</span>
                      )}
                    </td>
                    <td className="p-3 text-center font-semibold text-slate-700">#{i.cycle_no}</td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <button onClick={() => openDialog('schedule', i)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 mr-1.5 cursor-pointer">
                        <CalendarClock className="w-3 h-3 inline mr-1" />Schedule
                      </button>
                      <button onClick={() => openDialog('complete', i)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-500 cursor-pointer">
                        <Wrench className="w-3 h-3 inline mr-1" />Done
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">No assets match these filters.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ------------------------------ DRAINAGE ------------------------------ */}
      {subTab === 'drainage' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-xs min-w-[800px]">
            <thead>
              <tr className="text-left text-slate-500 bg-slate-50 border-b border-slate-200">
                <th className="p-3 font-semibold">Drainage point</th>
                <th className="p-3 font-semibold">Type</th>
                <th className="p-3 font-semibold">Zone</th>
                <th className="p-3 font-semibold">Source</th>
                <th className="p-3 font-semibold">Condition</th>
              </tr>
            </thead>
            <tbody>
              {[...drainage]
                .sort((a, b) => CONDITIONS.indexOf(a.condition) - CONDITIONS.indexOf(b.condition))
                .map((d) => (
                  <tr key={d.id} className="border-b border-slate-100 align-top">
                    <td className="p-3">
                      <p className="font-bold text-slate-900">{d.name}</p>
                      <p className="text-slate-500">{d.location_name}</p>
                      {d.notes && <p className="text-[10px] text-slate-400 mt-0.5">{d.notes}</p>}
                    </td>
                    <td className="p-3 text-slate-700">{d.asset_type}</td>
                    <td className="p-3 text-slate-700">{d.zone}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${d.source === 'Citizen Complaint' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                        {d.source === 'Citizen Complaint' ? 'Citizen-reported · verify' : d.source}
                      </span>
                    </td>
                    <td className="p-3">
                      <select
                        value={d.condition}
                        onChange={(e) => updateCondition(d.id, e.target.value)}
                        className="px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white font-semibold"
                      >
                        {CONDITIONS.map((c) => (
                          <option key={c} value={c}>{c}{c !== 'Good' && d.condition === c && d.leak_severity ? ` (${d.leak_severity})` : ''}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ------------------------------ COMPLAINTS ------------------------------ */}
      {subTab === 'complaints' && (
        <div className="space-y-4">
          {/* Header & Registration CTA */}
          <div className="bg-gradient-to-r from-slate-900 via-cyan-950 to-blue-950 rounded-2xl p-5 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  <Building2 className="w-4 h-4" />
                </span>
                <h3 className="font-bold text-base text-white">Complaint Management & Worker Dispatch</h3>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                Register road & drainage complaints, dispatch tasks to municipal workers, track real-time repair status, and review worker remarks with photo evidence.
              </p>
            </div>
            <button
              onClick={() => {
                setRegModalOpen(true);
                setRegError(null);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs shadow-md transition-colors cursor-pointer shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Register Pothole Complaint</span>
            </button>
          </div>

          {/* Metric Summary KPI Row */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs">
              <p className="text-[10px] font-bold text-slate-500 uppercase">Total Complaints</p>
              <p className="text-xl font-black text-slate-900 mt-0.5">{complaintCounts.total}</p>
            </div>
            <div className="bg-white rounded-xl border border-blue-200 p-3 shadow-xs bg-blue-50/20">
              <p className="text-[10px] font-bold text-blue-700 uppercase">Registered / New</p>
              <p className="text-xl font-black text-blue-700 mt-0.5">{complaintCounts.registered}</p>
            </div>
            <div className="bg-white rounded-xl border border-purple-200 p-3 shadow-xs bg-purple-50/20">
              <p className="text-[10px] font-bold text-purple-700 uppercase">Acknowledged</p>
              <p className="text-xl font-black text-purple-700 mt-0.5">{complaintCounts.acknowledged}</p>
            </div>
            <div className="bg-white rounded-xl border border-amber-200 p-3 shadow-xs bg-amber-50/20">
              <p className="text-[10px] font-bold text-amber-700 uppercase">In Progress</p>
              <p className="text-xl font-black text-amber-700 mt-0.5">{complaintCounts.in_progress}</p>
            </div>
            <div className="bg-white rounded-xl border border-emerald-200 p-3 shadow-xs bg-emerald-50/20 col-span-2 sm:col-span-1">
              <p className="text-[10px] font-bold text-emerald-700 uppercase">Completed</p>
              <p className="text-xl font-black text-emerald-700 mt-0.5">{complaintCounts.completed}</p>
            </div>
          </div>

          {/* Search & Multi-facet Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  value={cSearch}
                  onChange={(e) => setCSearch(e.target.value)}
                  placeholder="Search complaint ID, location, worker, description…"
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <select
                value={cCategory}
                onChange={(e) => setCCategory(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="all">All Categories</option>
                {WORK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>

              <select
                value={cPriority}
                onChange={(e) => setCPriority(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="all">All Priorities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>

              <select
                value={cStatus}
                onChange={(e) => setCStatus(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="Registered">Registered</option>
                <option value="Acknowledged">Acknowledged</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Forwarded to Municipality">Forwarded</option>
                <option value="Resolved">Resolved</option>
              </select>

              <select
                value={cWorker}
                onChange={(e) => setCWorker(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="all">All Workers</option>
                <option value="unassigned">Unassigned</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.id}>{w.name} ({w.specialty})</option>
                ))}
              </select>

              {(cSearch || cCategory !== 'all' || cPriority !== 'all' || cStatus !== 'all' || cWorker !== 'all') && (
                <button
                  onClick={() => {
                    setCSearch('');
                    setCCategory('all');
                    setCPriority('all');
                    setCStatus('all');
                    setCWorker('all');
                  }}
                  className="px-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                >
                  Reset
                </button>
              )}

              <span className="text-xs text-slate-500 ml-auto font-medium">
                Showing {filteredComplaints.length} of {complaints.length}
              </span>
            </div>
          </div>

          {/* Complaints List */}
          {filteredComplaints.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500 bg-white rounded-2xl border border-slate-200">
              <MessageSquareWarning className="w-8 h-8 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700">No complaints match your criteria</p>
              <p className="text-xs text-slate-400 mt-1">Try resetting filters or register a new pothole complaint above.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredComplaints.map((c) => {
                const isCompleted = c.status === 'Completed' || c.status === 'Resolved';
                const hasEvidence = c.completion_photo_url || c.completion_details || c.worker_remarks;

                return (
                  <div key={c.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 hover:border-slate-300 transition-colors">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      {/* Left: Info */}
                      <div className="min-w-0 flex-1 space-y-2">
                        {/* Badges Row */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-slate-900 text-white">
                            {c.id}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${categoryColor(c.category)}`}>
                            {c.category || c.type}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] border ${priorityColor(c.priority || c.severity)}`}>
                            Priority: {c.priority || c.severity}
                          </span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] border ${complaintStatusChip(c.status)}`}>
                            ● {c.status}
                          </span>
                        </div>

                        {/* Location & Description */}
                        <div>
                          <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                            <span>{c.location_name}</span>
                            <span className="text-slate-400 font-normal">· {c.zone}</span>
                          </p>
                          <p className="text-xs text-slate-700 mt-1 leading-relaxed bg-slate-50/70 p-2.5 rounded-xl border border-slate-100">
                            {c.description}
                          </p>
                        </div>

                        {/* Worker Assignment Card */}
                        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex-wrap text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-cyan-700 text-white flex items-center justify-center shrink-0">
                              <HardHat className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-[10px] text-slate-500 font-semibold uppercase">Assigned Worker</p>
                              {c.assigned_worker_name ? (
                                <p className="font-bold text-slate-900">
                                  {c.assigned_worker_name}
                                  {c.assigned_worker_id && (
                                    <span className="text-slate-400 font-normal ml-1">({c.assigned_worker_id})</span>
                                  )}
                                </p>
                              ) : (
                                <p className="font-semibold text-amber-600">Unassigned</p>
                              )}
                            </div>
                          </div>

                          <div className="ml-auto flex items-center gap-2">
                            {assigningComplaintId === c.id ? (
                              <div className="flex items-center gap-1.5">
                                <select
                                  defaultValue=""
                                  onChange={(e) => {
                                    if (e.target.value) handleAssignWorker(c.id, e.target.value);
                                  }}
                                  className="px-2 py-1 text-xs rounded border border-slate-300 bg-white"
                                >
                                  <option value="" disabled>Select worker…</option>
                                  {workers.map((w) => (
                                    <option key={w.id} value={w.id}>{w.name} · {w.specialty}</option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => setAssigningComplaintId(null)}
                                  className="text-[11px] text-slate-500 hover:text-slate-700"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setAssigningComplaintId(c.id)}
                                className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer flex items-center gap-1"
                              >
                                <UserCheck className="w-3 h-3 text-cyan-600" />
                                <span>{c.assigned_worker_id ? 'Reassign' : 'Assign Worker'}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Worker Remarks / Completion Preview */}
                        {c.worker_remarks && (
                          <div className="text-xs p-2 rounded-lg bg-purple-50/70 border border-purple-200 text-purple-900">
                            <span className="font-semibold text-purple-800">Worker Remark:</span> &ldquo;{c.worker_remarks}&rdquo;
                          </div>
                        )}

                        {c.completion_details && (
                          <div className="text-xs p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                            <span className="font-semibold text-emerald-800">Completion Record:</span> {c.completion_details}
                          </div>
                        )}

                        {/* Metadata Footer */}
                        <p className="text-[10px] text-slate-400">
                          Reported by {c.reporter_name} · {new Date(c.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                          {c.assigned_at && ` · Assigned ${new Date(c.assigned_at).toLocaleTimeString('en-IN')}`}
                          {c.completed_at && ` · Completed ${new Date(c.completed_at).toLocaleTimeString('en-IN')}`}
                        </p>
                      </div>

                      {/* Right: Actions & Status */}
                      <div className="shrink-0 flex flex-col items-start lg:items-end justify-between gap-3 min-w-[190px]">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Status Control</label>
                          <select
                            value={c.status}
                            onChange={(e) => updateComplaint(c.id, e.target.value)}
                            className="mt-1 block w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white font-semibold text-slate-800 shadow-2xs"
                          >
                            {COMPLAINT_STATUSES.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5 w-full">
                          <button
                            onClick={() => setViewComplaint(c)}
                            className="w-full px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                          >
                            <Eye className="w-3.5 h-3.5 text-cyan-400" />
                            <span>View Evidence & Timeline</span>
                          </button>

                          {c.completion_photo_url && (
                            <span className="flex items-center justify-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md py-0.5">
                              <Camera className="w-3 h-3 text-emerald-600" />
                              Photo Evidence Attached
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------ FEEDBACK ------------------------------ */}
      {subTab === 'feedback' && fbSummary && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <p className="text-4xl font-black text-slate-900">{fbSummary.average.toFixed(1)}<span className="text-lg text-slate-400"> / 5</span></p>
            <p className="text-xs text-slate-500">{fbSummary.count} reviews</p>
            <div className="mt-3 space-y-1.5">
              {fbSummary.categories.map((c) => (
                <div key={c.category} className="flex items-center justify-between text-xs">
                  <span className="text-slate-700">{c.category}</span>
                  <span className="font-semibold text-slate-900">{c.average} <span className="text-slate-400 font-normal">({c.count})</span></span>
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3 max-h-[520px] overflow-y-auto">
            {reviews.map((r) => (
              <div key={r.id} className="pb-3 border-b border-slate-100 last:border-0">
                <div className="flex items-center justify-between">
                  <span className="text-amber-500 text-sm">{'★'.repeat(r.rating)}<span className="text-slate-300">{'★'.repeat(5 - r.rating)}</span></span>
                  <span className="text-[10px] text-slate-400">{new Date(r.created_at).toLocaleDateString('en-IN')}</span>
                </div>
                {r.review && <p className="text-xs text-slate-800 mt-1">{r.review}</p>}
                <p className="text-[10px] text-slate-500 mt-0.5">{r.name} · {r.category}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ------------------------------ DIALOG ------------------------------ */}
      {dialog && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setDialog(null)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-bold text-slate-900">{dialog.mode === 'schedule' ? 'Schedule maintenance' : 'Mark maintenance complete'}</h3>
                <p className="text-xs text-slate-500">{dialog.item.name} · {dialog.item.location_name}</p>
              </div>
              <button onClick={() => setDialog(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            {dialog.mode === 'schedule' && overview && (
              <div>
                <label className="text-xs font-semibold text-slate-700">Crew visit date (within 3 months)</label>
                <input
                  type="date"
                  value={dDate}
                  min={overview.today}
                  max={addDaysStr(overview.today, overview.cycle_days)}
                  onChange={(e) => setDDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                />
                <p className="text-[11px] text-slate-500 mt-1">Latest allowed: {addDaysStr(overview.today, overview.cycle_days)}</p>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-700">Crew / team</label>
              <input
                value={dCrew}
                onChange={(e) => setDCrew(e.target.value)}
                maxLength={80}
                placeholder="e.g. SWD Crew B, Zone 13"
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
              />
            </div>

            {dialog.mode === 'complete' && (
              <>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Work done</label>
                  <textarea
                    value={dNotes}
                    onChange={(e) => setDNotes(e.target.value)}
                    maxLength={300}
                    rows={3}
                    placeholder="Replaced pipe joint, desilted chamber…"
                    className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                </div>
                <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                  The next 90-day cycle starts today.{' '}
                  {dialog.item.kind === 'Drainage' ? 'Drainage condition resets to Good and linked citizen complaints close.' : 'The pothole is marked resolved and routes stop avoiding it.'}
                </p>
              </>
            )}

            {dError && <p className="text-xs text-red-600 flex items-start gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />{dError}</p>}

            <button
              onClick={submitDialog}
              className={`w-full py-2.5 rounded-xl text-white text-sm font-semibold cursor-pointer flex items-center justify-center gap-2 ${
                dialog.mode === 'schedule' ? 'bg-slate-900 hover:bg-slate-800' : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
            >
              {dialog.mode === 'schedule' ? <CalendarClock className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
              {dialog.mode === 'schedule' ? 'Save schedule' : 'Record completion'}
            </button>
          </div>
        </div>
      )}

      {/* ------------------------------ REGISTER COMPLAINT MODAL ------------------------------ */}
      {regModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => !regBusy && setRegModalOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1 rounded bg-cyan-100 text-cyan-800">
                    <PlusCircle className="w-4 h-4" />
                  </span>
                  <h3 className="font-bold text-slate-900 text-base">Register Pothole Complaint</h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Creates an official municipal record and dispatches it directly to the assigned worker&apos;s field queue.
                </p>
              </div>
              <button
                onClick={() => setRegModalOpen(false)}
                disabled={regBusy}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRegisterComplaint} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700">Location / Landmark *</label>
                <input
                  type="text"
                  value={regLocation}
                  onChange={(e) => setRegLocation(e.target.value)}
                  placeholder="e.g. Velachery Main Road near Bypass Junction"
                  className="mt-1 w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">Hazard Description *</label>
                <textarea
                  value={regDescription}
                  onChange={(e) => setRegDescription(e.target.value)}
                  rows={3}
                  placeholder="Describe pothole depth, water pooling, traffic impact, and surrounding road conditions…"
                  className="mt-1 w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700">Work Category *</label>
                  <select
                    value={regCategory}
                    onChange={(e) => setRegCategory(e.target.value as WorkCategory)}
                    className="mt-1 w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-medium"
                  >
                    {WORK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Priority Level *</label>
                  <select
                    value={regPriority}
                    onChange={(e) => setRegPriority(e.target.value as ComplaintPriority)}
                    className="mt-1 w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-medium"
                  >
                    <option value="Critical">Critical (Immediate Hazard)</option>
                    <option value="High">High (Major Disruption)</option>
                    <option value="Medium">Medium (Moderate Risk)</option>
                    <option value="Low">Low (Routine Monitoring)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700">Estimated Severity</label>
                  <select
                    value={regSeverity}
                    onChange={(e) => setRegSeverity(e.target.value as ComplaintPriority)}
                    className="mt-1 w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-medium"
                  >
                    <option value="Critical">Critical (Deep &amp; Water-filled)</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">Assign to Municipal Worker</label>
                  <select
                    value={regWorkerId}
                    onChange={(e) => setRegWorkerId(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-medium text-slate-800"
                  >
                    <option value="">Leave Unassigned (Queue Only)</option>
                    {workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.specialty} · {w.active_tasks_count ?? 0} active)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {regError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{regError}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={regBusy}
                  onClick={() => setRegModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={regBusy}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-500 shadow-md cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {regBusy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <PlusCircle className="w-3.5 h-3.5" />}
                  <span>Register &amp; Dispatch</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------ EVIDENCE & TIMELINE MODAL ------------------------------ */}
      {viewComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setViewComplaint(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-sm px-2.5 py-0.5 rounded bg-slate-900 text-white">
                    {viewComplaint.id}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${categoryColor(viewComplaint.category)}`}>
                    {viewComplaint.category}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs border ${complaintStatusChip(viewComplaint.status)}`}>
                    ● {viewComplaint.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-cyan-600" />
                  <span className="font-semibold text-slate-800">{viewComplaint.location_name}</span>
                  <span>· {viewComplaint.zone}</span>
                </p>
              </div>
              <button
                onClick={() => setViewComplaint(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Visual Workflow Stepper */}
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2.5">
                Complaint Lifecycle &amp; Worker Progress
              </p>
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { id: 'Registered', label: '1. Registered', at: viewComplaint.created_at, done: true },
                  { id: 'Acknowledged', label: '2. Acknowledged', at: viewComplaint.acknowledged_at, done: Boolean(viewComplaint.acknowledged_at || viewComplaint.in_progress_at || viewComplaint.completed_at) },
                  { id: 'In Progress', label: '3. In Progress', at: viewComplaint.in_progress_at, done: Boolean(viewComplaint.in_progress_at || viewComplaint.completed_at) },
                  { id: 'Completed', label: '4. Completed', at: viewComplaint.completed_at, done: Boolean(viewComplaint.completed_at) }
                ].map((step, idx) => (
                  <div key={step.id} className="flex flex-col items-center">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold mb-1 ${
                      step.done ? 'bg-emerald-600 text-white shadow-xs' : 'bg-slate-200 text-slate-500'
                    }`}>
                      {step.done ? '✓' : idx + 1}
                    </div>
                    <span className={`text-[11px] font-semibold ${step.done ? 'text-slate-900' : 'text-slate-400'}`}>
                      {step.label}
                    </span>
                    {step.at && (
                      <span className="text-[9px] text-slate-400 mt-0.5">
                        {new Date(step.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Assigned Worker Info */}
            <div className="bg-cyan-50/50 p-3.5 rounded-xl border border-cyan-200/80 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-700 text-white flex items-center justify-center shrink-0">
                  <HardHat className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-cyan-800">Assigned Field Worker</p>
                  <p className="text-sm font-bold text-slate-900">
                    {viewComplaint.assigned_worker_name || 'No worker currently assigned'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {viewComplaint.assigned_worker_id ? `ID: ${viewComplaint.assigned_worker_id}` : 'Pending assignment'}
                  </p>
                </div>
              </div>
            </div>

            {/* Worker Remarks */}
            {viewComplaint.worker_remarks && (
              <div className="p-3.5 rounded-xl bg-purple-50/80 border border-purple-200 space-y-1">
                <p className="text-[10px] uppercase font-bold text-purple-700 flex items-center gap-1">
                  <UserCheck className="w-3 h-3" />
                  <span>Worker Remarks &amp; Progress Updates</span>
                </p>
                <p className="text-xs text-purple-950 italic font-medium">
                  &ldquo;{viewComplaint.worker_remarks}&rdquo;
                </p>
              </div>
            )}

            {/* Completion Details & Photo Evidence */}
            {(viewComplaint.completion_details || viewComplaint.completion_photo_url) && (
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                <p className="text-[10px] uppercase font-bold text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Work Completion Details &amp; Verification Evidence</span>
                </p>

                {viewComplaint.completion_details && (
                  <p className="text-xs text-slate-800 bg-white/80 p-2.5 rounded-lg border border-emerald-100">
                    {viewComplaint.completion_details}
                  </p>
                )}

                {viewComplaint.completion_photo_url && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-700 flex items-center gap-1">
                      <Camera className="w-3.5 h-3.5 text-cyan-700" />
                      <span>On-Site Repair Photographic Evidence:</span>
                    </p>
                    <div className="relative rounded-xl overflow-hidden border border-slate-200 shadow-sm max-h-64 bg-slate-950 flex items-center justify-center">
                      <img
                        src={viewComplaint.completion_photo_url}
                        alt={`Repair evidence for ${viewComplaint.id}`}
                        className="w-full h-auto max-h-64 object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Full Audit Timeline */}
            <div>
              <p className="text-xs font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>Audit Trail &amp; Activity Log</span>
              </p>
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {viewComplaint.timeline && viewComplaint.timeline.map((entry, index) => (
                  <div key={index} className="flex items-start gap-2.5 text-xs pb-2 border-b border-slate-100 last:border-0">
                    <span className="w-2 h-2 rounded-full bg-cyan-600 mt-1 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800">{entry.status}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {new Date(entry.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                        </span>
                      </div>
                      <p className="text-slate-600 text-[11px] mt-0.5">{entry.note}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setViewComplaint(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  HardHat,
  CheckCircle2,
  Clock,
  MapPin,
  AlertTriangle,
  Camera,
  UserCheck,
  RefreshCw,
  Search,
  Filter,
  ArrowRight,
  Sparkles,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  X,
  PlusCircle,
  FileText
} from 'lucide-react';
import type {
  Complaint,
  MunicipalWorker,
  WorkCategory,
  ComplaintStatus,
  ComplaintPriority
} from '../types.ts';

const SAMPLE_REPAIR_PHOTOS = [
  {
    name: 'Asphalt Cold Mix Patching',
    url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=700&auto=format&fit=crop&q=80'
  },
  {
    name: 'Bituminous Concrete Resurfacing',
    url: 'https://images.unsplash.com/photo-1578328819058-b69f3a3b0f6b?w=700&auto=format&fit=crop&q=80'
  },
  {
    name: 'Stormwater Culvert Cleared',
    url: 'https://images.unsplash.com/photo-1590486803833-1c5dc8ddd4c8?w=700&auto=format&fit=crop&q=80'
  }
];

export const WorkerDashboard: React.FC = () => {
  const [workers, setWorkers] = useState<MunicipalWorker[]>([]);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>('WKR-101');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals / Dialog state
  const [activeModal, setActiveModal] = useState<{
    mode: 'acknowledge' | 'start' | 'complete';
    complaint: Complaint;
  } | null>(null);

  const [modalRemarks, setModalRemarks] = useState<string>('');
  const [modalCompletionDetails, setModalCompletionDetails] = useState<string>('');
  const [modalPhotoUrl, setModalPhotoUrl] = useState<string>('');
  const [modalSubmitting, setModalSubmitting] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Expanded audit trails
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Load workers
  const fetchWorkers = async () => {
    try {
      const res = await fetch('/api/workers');
      const data = await res.json();
      if (data.success && Array.isArray(data.workers)) {
        setWorkers(data.workers);
        if (!selectedWorkerId && data.workers.length > 0) {
          setSelectedWorkerId(data.workers[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load workers:', err);
    }
  };

  // Load complaints for current worker
  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const url =
        selectedWorkerId === 'ALL'
          ? '/api/worker/complaints'
          : `/api/worker/complaints?worker_id=${encodeURIComponent(selectedWorkerId)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success && Array.isArray(data.complaints)) {
        setComplaints(data.complaints);
      }
    } catch (err) {
      console.error('Failed to load worker complaints:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedWorkerId]);

  useEffect(() => {
    fetchWorkers();
  }, []);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  const currentWorker = useMemo(() => {
    return workers.find((w) => w.id === selectedWorkerId);
  }, [workers, selectedWorkerId]);

  // Derived filtered complaints
  const filteredComplaints = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return complaints.filter((c) => {
      if (statusFilter !== 'all') {
        if (statusFilter === 'Completed' && (c.status === 'Completed' || c.status === 'Resolved')) {
          // matches
        } else if (c.status !== statusFilter) {
          return false;
        }
      }
      if (q) {
        const text = `${c.id} ${c.location_name} ${c.description} ${c.category} ${c.priority} ${c.status}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [complaints, statusFilter, searchQuery]);

  // Metrics
  const metrics = useMemo(() => {
    return {
      total: complaints.length,
      registered: complaints.filter((c) => c.status === 'Registered' || c.status === 'Forwarded to Municipality').length,
      acknowledged: complaints.filter((c) => c.status === 'Acknowledged').length,
      in_progress: complaints.filter((c) => c.status === 'In Progress').length,
      completed: complaints.filter((c) => c.status === 'Completed' || c.status === 'Resolved').length
    };
  }, [complaints]);

  // Open modal handlers
  const openActionModal = (mode: 'acknowledge' | 'start' | 'complete', complaint: Complaint) => {
    setActiveModal({ mode, complaint });
    setModalError(null);
    setModalRemarks('');
    setModalCompletionDetails('');
    setModalPhotoUrl(complaint.completion_photo_url || '');

    if (mode === 'acknowledge') {
      setModalRemarks('Task acknowledged. Preparing tools, crew, and dispatch materials.');
    } else if (mode === 'start') {
      setModalRemarks('Arrived on site. Traffic barricades positioned, excavating and cleaning pothole cavity.');
    } else if (mode === 'complete') {
      setModalCompletionDetails('Applied cold asphalt mix, compacted with plate vibrator, surface restored flush with road.');
      setModalRemarks('Work verified and completed safely. Carriageway opened to normal traffic.');
      setModalPhotoUrl(SAMPLE_REPAIR_PHOTOS[0].url);
    }
  };

  // Submit action to backend
  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModal) return;
    const { mode, complaint } = activeModal;
    setModalSubmitting(true);
    setModalError(null);

    const targetStatus: 'Acknowledged' | 'In Progress' | 'Completed' =
      mode === 'acknowledge' ? 'Acknowledged' : mode === 'start' ? 'In Progress' : 'Completed';

    try {
      const res = await fetch(`/api/worker/complaints/${encodeURIComponent(complaint.id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          worker_id: selectedWorkerId === 'ALL' ? complaint.assigned_worker_id || 'WKR-101' : selectedWorkerId,
          status: targetStatus,
          remarks: modalRemarks.trim() || undefined,
          completion_details: mode === 'complete' ? modalCompletionDetails.trim() || undefined : undefined,
          completion_photo_url: mode === 'complete' ? modalPhotoUrl.trim() || undefined : undefined
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Complaint ${complaint.id} updated to ${targetStatus}!`);
        setActiveModal(null);
        await fetchComplaints();
        await fetchWorkers();
      } else {
        setModalError(data.error || 'Failed to update task status.');
      }
    } catch {
      setModalError('Failed to communicate with server.');
    } finally {
      setModalSubmitting(false);
    }
  };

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

  const statusBadge = (st?: string) => {
    switch (st) {
      case 'Registered': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Acknowledged': return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'In Progress': return 'bg-amber-50 text-amber-800 border-amber-300 animate-pulse font-bold';
      case 'Completed': return 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold';
      case 'Resolved': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default: return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-cyan-950 via-slate-900 to-blue-950 rounded-2xl p-5 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30">
              <HardHat className="w-5 h-5 text-amber-400" />
            </span>
            <h1 className="font-bold text-lg text-white">Municipal Worker Field Portal</h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Live Synchronized
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl">
            View assigned pothole &amp; drainage complaints from the Municipality Dashboard. Acknowledge assignments, update on-site repair progress, and submit completion details with photographic proof.
          </p>
        </div>

        {/* Worker Switcher */}
        <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/80 flex items-center gap-2.5 shrink-0">
          <UserCheck className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="text-left">
            <label className="block text-[10px] font-bold text-slate-400 uppercase">Active Worker Identity</label>
            <select
              value={selectedWorkerId}
              onChange={(e) => setSelectedWorkerId(e.target.value)}
              className="bg-slate-900 text-white text-xs font-semibold rounded-lg px-2.5 py-1 border border-slate-600 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
            >
              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.specialty}) · {w.id}
                </option>
              ))}
              <option value="ALL">All Field Crew Tasks (Overseer View)</option>
            </select>
          </div>
          <button
            onClick={fetchComplaints}
            title="Refresh tasks"
            className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-cyan-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Active Worker Profile Card (if single worker selected) */}
      {currentWorker && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-600 to-blue-700 text-white flex items-center justify-center font-bold text-sm shadow-sm">
              {currentWorker.name.split(' ').map((n) => n[0]).join('')}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-slate-900 text-sm">{currentWorker.name}</span>
                <span className="text-xs text-slate-400">· {currentWorker.id}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200">
                  {currentWorker.specialty}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {currentWorker.role} · <span className="text-slate-700">{currentWorker.zone}</span> · Tel: {currentWorker.phone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs border-t sm:border-t-0 sm:border-l border-slate-100 pt-2 sm:pt-0 sm:pl-4">
            <div className="text-center sm:text-right">
              <span className="block text-[10px] uppercase font-bold text-slate-400">Active Workload</span>
              <span className="font-bold text-amber-600 text-sm">{metrics.in_progress + metrics.acknowledged + metrics.registered} Tasks</span>
            </div>
            <div className="text-center sm:text-right">
              <span className="block text-[10px] uppercase font-bold text-slate-400">Completed</span>
              <span className="font-bold text-emerald-600 text-sm">{metrics.completed} Tasks</span>
            </div>
          </div>
        </div>
      )}

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <button
          onClick={() => setStatusFilter('all')}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'all'
              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="text-[10px] font-bold uppercase block opacity-80">Total Assigned</span>
          <span className="text-xl font-black mt-0.5 block">{metrics.total}</span>
        </button>

        <button
          onClick={() => setStatusFilter('Registered')}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'Registered'
              ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
              : 'bg-white text-slate-800 border-blue-200 bg-blue-50/20 hover:bg-blue-50/50'
          }`}
        >
          <span className="text-[10px] font-bold uppercase block text-blue-700">1. Registered (New)</span>
          <span className="text-xl font-black mt-0.5 block text-blue-700">{metrics.registered}</span>
        </button>

        <button
          onClick={() => setStatusFilter('Acknowledged')}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'Acknowledged'
              ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
              : 'bg-white text-slate-800 border-purple-200 bg-purple-50/20 hover:bg-purple-50/50'
          }`}
        >
          <span className="text-[10px] font-bold uppercase block text-purple-700">2. Acknowledged</span>
          <span className="text-xl font-black mt-0.5 block text-purple-700">{metrics.acknowledged}</span>
        </button>

        <button
          onClick={() => setStatusFilter('In Progress')}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'In Progress'
              ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
              : 'bg-white text-slate-800 border-amber-200 bg-amber-50/20 hover:bg-amber-50/50'
          }`}
        >
          <span className="text-[10px] font-bold uppercase block text-amber-700">3. In Progress</span>
          <span className="text-xl font-black mt-0.5 block text-amber-700">{metrics.in_progress}</span>
        </button>

        <button
          onClick={() => setStatusFilter('Completed')}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer col-span-2 sm:col-span-1 ${
            statusFilter === 'Completed'
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
              : 'bg-white text-slate-800 border-emerald-200 bg-emerald-50/20 hover:bg-emerald-50/50'
          }`}
        >
          <span className="text-[10px] font-bold uppercase block text-emerald-700">4. Completed</span>
          <span className="text-xl font-black mt-0.5 block text-emerald-700">{metrics.completed}</span>
        </button>
      </div>

      {/* Search & Filter Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search task ID, location, category…"
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-900">{filteredComplaints.length}</strong> tasks
          </span>
          {statusFilter !== 'all' && (
            <button
              onClick={() => setStatusFilter('all')}
              className="text-cyan-700 font-semibold hover:underline cursor-pointer"
            >
              Clear filter
            </button>
          )}
        </div>
      </div>

      {/* Task List */}
      {filteredComplaints.length === 0 ? (
        <div className="p-12 text-center text-sm text-slate-500 bg-white rounded-2xl border border-slate-200">
          <HardHat className="w-10 h-10 mx-auto text-slate-300 mb-2" />
          <p className="font-semibold text-slate-800">No tasks found</p>
          <p className="text-xs text-slate-400 mt-1">
            {statusFilter !== 'all'
              ? `There are no complaints currently with status "${statusFilter}".`
              : 'No complaints are currently assigned to this worker queue.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredComplaints.map((c) => {
            const isRegistered = c.status === 'Registered' || c.status === 'Forwarded to Municipality';
            const isAcknowledged = c.status === 'Acknowledged';
            const isInProgress = c.status === 'In Progress';
            const isCompleted = c.status === 'Completed' || c.status === 'Resolved';

            return (
              <div
                key={c.id}
                className={`bg-white rounded-2xl border p-5 shadow-sm transition-all ${
                  isInProgress ? 'border-amber-300 ring-2 ring-amber-100' : isCompleted ? 'border-emerald-200' : 'border-slate-200'
                }`}
              >
                {/* Top Row: Meta Badges & Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-xs px-2.5 py-1 rounded bg-slate-900 text-white">
                      {c.id}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${categoryColor(c.category)}`}>
                      {c.category || c.type}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs border ${priorityColor(c.priority || c.severity)}`}>
                      Priority: {c.priority || c.severity}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs border ${statusBadge(c.status)}`}>
                      ● {c.status}
                    </span>
                  </div>

                  {/* Worker Action Buttons */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {isRegistered && (
                      <button
                        onClick={() => openActionModal('acknowledge', c)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 shadow-xs cursor-pointer flex items-center gap-1.5 transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Acknowledge Task</span>
                      </button>
                    )}

                    {isAcknowledged && (
                      <button
                        onClick={() => openActionModal('start', c)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 shadow-xs cursor-pointer flex items-center gap-1.5 transition-colors"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                        <span>Start Work On Site</span>
                      </button>
                    )}

                    {isInProgress && (
                      <button
                        onClick={() => openActionModal('complete', c)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-xs cursor-pointer flex items-center gap-1.5 transition-colors animate-pulse"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Complete Work &amp; Evidence</span>
                      </button>
                    )}

                    {isCompleted && (
                      <span className="px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-100/80 border border-emerald-200 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Repair Verified &amp; Closed</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Body Content */}
                <div className="py-3.5 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-cyan-600 shrink-0" />
                      <span>{c.location_name}</span>
                      <span className="text-xs text-slate-500 font-normal">· {c.zone}</span>
                    </h3>
                    <p className="text-xs text-slate-700 mt-1.5 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                      {c.description}
                    </p>
                  </div>

                  {/* 4-Step Visual Stepper */}
                  <div className="bg-slate-50/70 p-3 rounded-xl border border-slate-200">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2">
                      Live Workflow Synchronization (Municipality ↔ Worker)
                    </p>
                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="flex flex-col items-center">
                        <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-bold">
                          ✓
                        </div>
                        <span className="text-[10px] font-bold text-slate-900 mt-1">1. Registered</span>
                        <span className="text-[9px] text-slate-400">
                          {new Date(c.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      <div className="flex flex-col items-center">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          isAcknowledged || isInProgress || isCompleted
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}>
                          {isAcknowledged || isInProgress || isCompleted ? '✓' : '2'}
                        </div>
                        <span className={`text-[10px] font-bold mt-1 ${isAcknowledged || isInProgress || isCompleted ? 'text-slate-900' : 'text-slate-400'}`}>
                          2. Acknowledged
                        </span>
                        {c.acknowledged_at && (
                          <span className="text-[9px] text-slate-400">
                            {new Date(c.acknowledged_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col items-center">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          isInProgress || isCompleted
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}>
                          {isInProgress || isCompleted ? '✓' : '3'}
                        </div>
                        <span className={`text-[10px] font-bold mt-1 ${isInProgress || isCompleted ? 'text-slate-900' : 'text-slate-400'}`}>
                          3. In Progress
                        </span>
                        {c.in_progress_at && (
                          <span className="text-[9px] text-slate-400">
                            {new Date(c.in_progress_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col items-center">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          isCompleted ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'
                        }`}>
                          {isCompleted ? '✓' : '4'}
                        </div>
                        <span className={`text-[10px] font-bold mt-1 ${isCompleted ? 'text-slate-900' : 'text-slate-400'}`}>
                          4. Completed
                        </span>
                        {c.completed_at && (
                          <span className="text-[9px] text-slate-400">
                            {new Date(c.completed_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Worker Remarks Callout (if added) */}
                  {c.worker_remarks && (
                    <div className="p-3 rounded-xl bg-purple-50/70 border border-purple-200 text-xs text-purple-950 flex items-start gap-2">
                      <UserCheck className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-purple-800">Your Progress Remarks:</span>
                        <p className="mt-0.5 italic">&ldquo;{c.worker_remarks}&rdquo;</p>
                      </div>
                    </div>
                  )}

                  {/* Completion Details & Evidence Card (if completed) */}
                  {(c.completion_details || c.completion_photo_url) && (
                    <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 space-y-2 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Completion Evidence &amp; Repair Details</span>
                      </div>

                      {c.completion_details && (
                        <p className="text-slate-800 bg-white/90 p-2.5 rounded-lg border border-emerald-200">
                          {c.completion_details}
                        </p>
                      )}

                      {c.completion_photo_url && (
                        <div className="space-y-1">
                          <span className="font-semibold text-emerald-800 flex items-center gap-1">
                            <Camera className="w-3.5 h-3.5" /> Photographic Verification Evidence:
                          </span>
                          <div className="rounded-xl overflow-hidden border border-slate-200 max-h-56 bg-slate-900 flex items-center justify-center">
                            <img
                              src={c.completion_photo_url}
                              alt="Road Repair Evidence"
                              className="w-full h-auto max-h-56 object-cover"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer with Expandable Activity Log */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Assigned to: <strong className="text-slate-800">{c.assigned_worker_name || 'Field Crew'}</strong>
                  </span>

                  <button
                    onClick={() => setExpandedLogId(expandedLogId === c.id ? null : c.id)}
                    className="flex items-center gap-1 text-cyan-700 hover:text-cyan-800 font-semibold cursor-pointer"
                  >
                    <Clock className="w-3 h-3" />
                    <span>{expandedLogId === c.id ? 'Hide Timeline' : 'View Audit Log'}</span>
                    {expandedLogId === c.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                </div>

                {/* Accordion Audit Log */}
                {expandedLogId === c.id && c.timeline && (
                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-2 bg-slate-50/50 p-3 rounded-xl">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Audit Trail History</p>
                    {c.timeline.map((entry, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-600 mt-1.5 shrink-0" />
                        <div className="flex-1">
                          <span className="font-semibold text-slate-800">{entry.status}</span>
                          <span className="text-[10px] text-slate-400 ml-2">
                            {new Date(entry.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                          </span>
                          <p className="text-[11px] text-slate-600 mt-0.5">{entry.note}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ------------------------------ ACTION MODAL ------------------------------ */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !modalSubmitting && setActiveModal(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold text-cyan-700 uppercase tracking-wide">
                  Task Status Transition
                </span>
                <h3 className="font-bold text-slate-900 text-base">
                  {activeModal.mode === 'acknowledge'
                    ? 'Acknowledge Assigned Complaint'
                    : activeModal.mode === 'start'
                    ? 'Start Work On Site'
                    : 'Submit Work Completion Evidence'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeModal.complaint.id} · {activeModal.complaint.location_name}
                </p>
              </div>
              <button
                onClick={() => setActiveModal(null)}
                disabled={modalSubmitting}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleActionSubmit} className="space-y-3.5">
              {/* Remarks Field */}
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  {activeModal.mode === 'complete' ? 'Worker Remarks & Summary *' : 'Work Progress Note / Remarks *'}
                </label>
                <textarea
                  value={modalRemarks}
                  onChange={(e) => setModalRemarks(e.target.value)}
                  rows={2}
                  className="mt-1 w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  placeholder="Enter remarks to update the municipality dashboard…"
                  required
                />
              </div>

              {/* Complete Mode: Additional Details & Photo Upload */}
              {activeModal.mode === 'complete' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Work Completion Details (Materials &amp; Specs) *
                    </label>
                    <textarea
                      value={modalCompletionDetails}
                      onChange={(e) => setModalCompletionDetails(e.target.value)}
                      rows={2}
                      className="mt-1 w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                      placeholder="e.g. 50kg cold mix asphalt compacted to flush grade. Retroreflective paint applied."
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Repair Photo Proof (URL or Sample)
                    </label>
                    <input
                      type="url"
                      value={modalPhotoUrl}
                      onChange={(e) => setModalPhotoUrl(e.target.value)}
                      placeholder="https://... photo URL"
                      className="mt-1 w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />

                    {/* Quick Preset Samples */}
                    <div className="mt-2 space-y-1">
                      <p className="text-[10px] text-slate-500 font-semibold">Or pick a demonstration sample image:</p>
                      <div className="flex gap-2 flex-wrap">
                        {SAMPLE_REPAIR_PHOTOS.map((sample, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setModalPhotoUrl(sample.url)}
                            className="text-[10px] px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
                          >
                            📷 {sample.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    {modalPhotoUrl && (
                      <div className="mt-2 rounded-xl overflow-hidden border border-slate-200 max-h-40 bg-slate-900 flex items-center justify-center">
                        <img
                          src={modalPhotoUrl}
                          alt="Evidence preview"
                          className="w-full h-auto max-h-40 object-cover"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                    Upon submission, the Municipality Dashboard will automatically update to <strong>Completed</strong> and display this photographic evidence and your repair record.
                  </p>
                </>
              )}

              {modalError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={modalSubmitting}
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className={`px-5 py-2 rounded-xl text-xs font-bold text-white shadow-md cursor-pointer flex items-center gap-1.5 disabled:opacity-50 ${
                    activeModal.mode === 'complete'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : activeModal.mode === 'start'
                      ? 'bg-amber-600 hover:bg-amber-500'
                      : 'bg-purple-600 hover:bg-purple-500'
                  }`}
                >
                  {modalSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>
                    {activeModal.mode === 'acknowledge'
                      ? 'Confirm Acknowledgment'
                      : activeModal.mode === 'start'
                      ? 'Confirm Work Started'
                      : 'Submit Completion Evidence'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

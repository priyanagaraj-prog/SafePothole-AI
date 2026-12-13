import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Star,
  Send,
  MapPin,
  Locate,
  CheckCircle2,
  AlertTriangle,
  Building2,
  MessageSquareWarning,
  Clock,
  Droplets,
  RefreshCw
} from 'lucide-react';

interface Props {
  userLocation: { lat: number; lng: number };
}

type ComplaintType = 'Drainage leaking' | 'Drainage overflow / blocked' | 'Pothole' | 'Water-logging' | 'Open manhole';
type Severity = 'Low' | 'Medium' | 'High' | 'Critical';
type FeedbackCategory = 'Route accuracy' | 'Hazard warnings' | 'App experience' | 'Road condition' | 'Other';

interface TimelineEntry {
  status: string;
  at: string;
  note: string;
}
interface ComplaintView {
  id: string;
  type: ComplaintType;
  location_name: string;
  description: string;
  severity: Severity;
  status: string;
  zone: string;
  department: string;
  created_at: string;
  updated_at: string;
  timeline: TimelineEntry[];
}
interface FeedbackSummary {
  count: number;
  average: number;
  distribution: { star: number; count: number }[];
  categories: { category: string; count: number; average: number }[];
}
interface ReviewView {
  id: string;
  rating: number;
  category: string;
  review: string;
  name: string;
  created_at: string;
}

const COMPLAINT_TYPES: { value: ComplaintType; hint: string }[] = [
  { value: 'Drainage leaking', hint: 'A new drain / pipe is leaking onto the road' },
  { value: 'Drainage overflow / blocked', hint: 'Drain is choked or overflowing' },
  { value: 'Pothole', hint: 'Pothole or damaged road surface' },
  { value: 'Water-logging', hint: 'Standing water on the road' },
  { value: 'Open manhole', hint: 'Missing / broken manhole cover' }
];
const SEVERITIES: Severity[] = ['Low', 'Medium', 'High', 'Critical'];
const CATEGORIES: FeedbackCategory[] = ['Route accuracy', 'Hazard warnings', 'App experience', 'Road condition', 'Other'];
const LS_KEY = 'aquahole_my_complaints';

const statusStyle = (s: string) => {
  if (s === 'Resolved') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (s === 'Rejected') return 'bg-slate-100 text-slate-600 border-slate-200';
  if (s === 'In Progress' || s === 'Crew Assigned') return 'bg-blue-50 text-blue-700 border-blue-200';
  if (s === 'Acknowledged') return 'bg-cyan-50 text-cyan-700 border-cyan-200';
  return 'bg-amber-50 text-amber-700 border-amber-200';
};

const Stars: React.FC<{ value: number; size?: string }> = ({ value, size = 'w-4 h-4' }) => (
  <span className="inline-flex">
    {[1, 2, 3, 4, 5].map((n) => (
      <Star key={n} className={`${size} ${n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
    ))}
  </span>
);

/** Small Leaflet map: click to drop a pin where the problem is. */
const LocationPicker: React.FC<{
  value: { lat: number; lng: number };
  onChange: (p: { lat: number; lng: number }) => void;
}> = ({ value, onChange }) => {
  const elRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    const map = L.map(elRef.current, { zoomControl: true }).setView([value.lat, value.lng], 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);
    markerRef.current = L.circleMarker([value.lat, value.lng], {
      radius: 9,
      color: '#b91c1c',
      weight: 3,
      fillColor: '#ef4444',
      fillOpacity: 0.85
    }).addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([value.lat, value.lng]);
      mapRef.current.panTo([value.lat, value.lng]);
    }
  }, [value.lat, value.lng]);

  return <div ref={elRef} className="h-56 w-full rounded-xl border border-slate-200 overflow-hidden z-0" />;
};

export const CitizenFeedbackView: React.FC<Props> = ({ userLocation }) => {
  // ---------- complaint form ----------
  const [cType, setCType] = useState<ComplaintType>('Drainage leaking');
  const [cSeverity, setCSeverity] = useState<Severity>('Medium');
  const [cPos, setCPos] = useState<{ lat: number; lng: number }>(userLocation);
  const [cLocName, setCLocName] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cName, setCName] = useState('');
  const [cContact, setCContact] = useState('');
  const [cBusy, setCBusy] = useState(false);
  const [cError, setCError] = useState<string | null>(null);
  const [cSuccess, setCSuccess] = useState<{ id: string; department: string; zone: string; newAsset: boolean } | null>(null);

  // ---------- my complaints ----------
  const [myIds, setMyIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [myComplaints, setMyComplaints] = useState<ComplaintView[]>([]);
  const [trackBusy, setTrackBusy] = useState(false);

  // ---------- feedback ----------
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [fCategory, setFCategory] = useState<FeedbackCategory>('Route accuracy');
  const [fReview, setFReview] = useState('');
  const [fName, setFName] = useState('');
  const [fBusy, setFBusy] = useState(false);
  const [fError, setFError] = useState<string | null>(null);
  const [fThanks, setFThanks] = useState(false);
  const [summary, setSummary] = useState<FeedbackSummary | null>(null);
  const [reviews, setReviews] = useState<ReviewView[]>([]);

  const loadFeedback = async () => {
    try {
      const res = await fetch('/api/citizen/feedback');
      const data = await res.json();
      if (data.success) {
        setSummary(data.summary);
        setReviews(data.reviews);
      }
    } catch (e) {
      console.error('Feedback load error', e);
    }
  };

  const loadMine = async (ids = myIds) => {
    if (ids.length === 0) {
      setMyComplaints([]);
      return;
    }
    setTrackBusy(true);
    try {
      const res = await fetch(`/api/citizen/complaints?ids=${encodeURIComponent(ids.join(','))}`);
      const data = await res.json();
      if (data.success) setMyComplaints(data.complaints);
    } catch (e) {
      console.error('Complaint tracking error', e);
    } finally {
      setTrackBusy(false);
    }
  };

  useEffect(() => {
    loadFeedback();
    loadMine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitComplaint = async () => {
    setCError(null);
    setCSuccess(null);
    setCBusy(true);
    try {
      const res = await fetch('/api/citizen/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: cType,
          severity: cSeverity,
          latitude: cPos.lat,
          longitude: cPos.lng,
          location_name: cLocName,
          description: cDesc,
          reporter_name: cName,
          reporter_contact: cContact
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setCError(data.error || 'Could not submit complaint. Please try again.');
        return;
      }
      const c = data.complaint as ComplaintView;
      setCSuccess({ id: c.id, department: c.department, zone: c.zone, newAsset: !!data.new_drainage_asset_created });
      const ids = [c.id, ...myIds.filter((x) => x !== c.id)].slice(0, 30);
      setMyIds(ids);
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(ids));
      } catch {
        /* storage unavailable: ignore */
      }
      setCDesc('');
      setCLocName('');
      await loadMine(ids);
    } catch (e) {
      setCError('Network error. Please try again.');
    } finally {
      setCBusy(false);
    }
  };

  const submitFeedback = async () => {
    setFError(null);
    setFThanks(false);
    if (rating < 1) {
      setFError('Please choose a star rating.');
      return;
    }
    setFBusy(true);
    try {
      const res = await fetch('/api/citizen/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, category: fCategory, review: fReview, name: fName })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFError(data.error || 'Could not submit feedback.');
        return;
      }
      setFThanks(true);
      setRating(0);
      setFReview('');
      await loadFeedback();
    } catch {
      setFError('Network error. Please try again.');
    } finally {
      setFBusy(false);
    }
  };

  const total = summary?.count || 0;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold uppercase">
            Citizen Voice
          </span>
          <span className="text-xs text-slate-500 font-medium">Complaints go straight to the municipality</span>
        </div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Report a Problem & Rate SafePothole AI</h2>
        <p className="text-xs sm:text-sm text-slate-500">
          Spotted a new leaking drain or a pothole? Pin the spot and we forward it to the right municipal department. Your ratings help us improve routes and warnings.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ----------------------------- COMPLAINT BOX ----------------------------- */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
              <MessageSquareWarning className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Complaint Box</h3>
              <p className="text-xs text-slate-500">e.g. “A new drain is leaking around this location”</p>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">What is the problem?</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1.5">
              {COMPLAINT_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setCType(t.value)}
                  className={`text-left p-2.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                    cType === t.value ? 'border-cyan-600 bg-cyan-50 ring-2 ring-cyan-500/20' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-cyan-600" />
                    {t.value}
                  </span>
                  <span className="text-slate-500">{t.hint}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Where is it? (tap the map to drop the pin)</label>
              <button
                type="button"
                onClick={() => setCPos(userLocation)}
                className="text-[11px] font-semibold text-cyan-700 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Locate className="w-3 h-3" /> Use my location
              </button>
            </div>
            <div className="mt-1.5">
              <LocationPicker value={cPos} onChange={setCPos} />
            </div>
            <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> {cPos.lat.toFixed(5)}, {cPos.lng.toFixed(5)}
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Road / landmark name</label>
            <input
              value={cLocName}
              onChange={(e) => setCLocName(e.target.value)}
              maxLength={140}
              placeholder="e.g. Near Adyar Signal, Sardar Patel Road"
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Describe what you see</label>
            <textarea
              value={cDesc}
              onChange={(e) => setCDesc(e.target.value)}
              maxLength={800}
              rows={3}
              placeholder="Water is leaking from the drain cover and flowing onto the road since morning…"
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">How serious is it?</label>
            <div className="flex gap-2 mt-1.5 flex-wrap">
              {SEVERITIES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setCSeverity(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    cSeverity === s ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">Your name (optional)</label>
              <input
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                maxLength={60}
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Phone / email (optional)</label>
              <input
                value={cContact}
                onChange={(e) => setCContact(e.target.value)}
                maxLength={60}
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
          </div>

          {cError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> {cError}
            </div>
          )}

          {cSuccess && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Complaint {cSuccess.id} registered
              </p>
              <p className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" /> Forwarded to {cSuccess.department} · {cSuccess.zone}
              </p>
              {cSuccess.newAsset && <p>A new drainage point was added to the municipality's inspection list for field verification.</p>}
            </div>
          )}

          <button
            type="button"
            onClick={submitComplaint}
            disabled={cBusy}
            className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" /> {cBusy ? 'Sending…' : 'Send to Municipality'}
          </button>
        </section>

        {/* ----------------------------- RATINGS & REVIEWS ----------------------------- */}
        <section className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                <Star className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Rate & Review</h3>
                <p className="text-xs text-slate-500">Tell us how SafePothole AI worked for you</p>
              </div>
            </div>

            <div className="flex items-center gap-1" onMouseLeave={() => setHoverRating(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${n} star${n > 1 ? 's' : ''}`}
                  onMouseEnter={() => setHoverRating(n)}
                  onClick={() => setRating(n)}
                  className="p-0.5 cursor-pointer"
                >
                  <Star className={`w-8 h-8 transition-colors ${n <= (hoverRating || rating) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                </button>
              ))}
              <span className="ml-2 text-xs text-slate-500">{rating ? `${rating} / 5` : 'Tap to rate'}</span>
            </div>

            <div className="flex gap-2 flex-wrap">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setFCategory(c)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                    fCategory === c ? 'bg-cyan-600 text-white border-cyan-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <textarea
              value={fReview}
              onChange={(e) => setFReview(e.target.value)}
              maxLength={600}
              rows={3}
              placeholder="Write your review (optional)…"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
            <input
              value={fName}
              onChange={(e) => setFName(e.target.value)}
              maxLength={50}
              placeholder="Your name (optional)"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />

            {fError && <p className="text-xs text-red-600">{fError}</p>}
            {fThanks && (
              <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Thank you for your feedback!
              </p>
            )}

            <button
              type="button"
              onClick={submitFeedback}
              disabled={fBusy}
              className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" /> {fBusy ? 'Submitting…' : 'Submit Review'}
            </button>
          </div>

          {/* Summary */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center gap-5">
              <div className="text-center">
                <p className="text-4xl font-black text-slate-900">{summary ? summary.average.toFixed(1) : '–'}</p>
                <Stars value={summary?.average || 0} />
                <p className="text-[11px] text-slate-500 mt-1">{total} review{total === 1 ? '' : 's'}</p>
              </div>
              <div className="flex-1 space-y-1">
                {(summary?.distribution || []).map((d) => (
                  <div key={d.star} className="flex items-center gap-2 text-[11px] text-slate-600">
                    <span className="w-3">{d.star}</span>
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-400" style={{ width: `${total ? (d.count / total) * 100 : 0}%` }} />
                    </div>
                    <span className="w-5 text-right">{d.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-3 max-h-64 overflow-y-auto pr-1">
              {reviews.map((r) => (
                <div key={r.id} className="pb-3 border-b border-slate-100 last:border-0">
                  <div className="flex items-center justify-between">
                    <Stars value={r.rating} size="w-3.5 h-3.5" />
                    <span className="text-[10px] text-slate-400">{new Date(r.created_at).toLocaleDateString('en-IN')}</span>
                  </div>
                  {r.review && <p className="text-xs text-slate-700 mt-1">{r.review}</p>}
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {r.name} · {r.category}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* ----------------------------- MY COMPLAINTS ----------------------------- */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-500" /> My Complaints
          </h3>
          <button
            type="button"
            onClick={() => loadMine()}
            className="text-xs font-semibold text-cyan-700 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${trackBusy ? 'animate-spin' : ''}`} /> Refresh status
          </button>
        </div>
        {myComplaints.length === 0 ? (
          <p className="text-xs text-slate-500">Complaints you submit from this device appear here so you can follow their progress.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myComplaints.map((c) => (
              <div key={c.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{c.type}</p>
                    <p className="text-xs text-slate-500">{c.id} · {c.location_name}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${statusStyle(c.status)}`}>{c.status}</span>
                </div>
                <p className="text-xs text-slate-600">{c.department} · {c.zone}</p>
                <ol className="border-l-2 border-slate-200 ml-1.5 pl-3 space-y-1.5">
                  {c.timeline.map((t, i) => (
                    <li key={i} className="text-[11px] text-slate-600">
                      <span className="font-semibold text-slate-800">{t.status}</span> · {new Date(t.at).toLocaleString('en-IN')}
                      <br />
                      {t.note}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

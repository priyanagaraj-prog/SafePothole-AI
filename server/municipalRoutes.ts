import type { Express, Request, Response, NextFunction } from 'express';
import { db } from './db.ts';
import { municipalStore, CYCLE_DAYS } from './municipalStore.ts';
import type { ComplaintType, ComplaintStatus, DrainageCondition, Severity, Feedback, WorkCategory } from './municipalStore.ts';
import { HEAVY_CORRIDORS } from './heavyVehicleRouting.ts';

const COMPLAINT_TYPES: ComplaintType[] = ['Drainage leaking', 'Drainage overflow / blocked', 'Pothole', 'Water-logging', 'Open manhole'];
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
const CONDITIONS: DrainageCondition[] = ['Leaking', 'Overflowing', 'Blocked', 'Silted', 'Good'];
const SEVERITIES: Severity[] = ['Low', 'Medium', 'High', 'Critical'];
const FEEDBACK_CATEGORIES: Feedback['category'][] = ['Route accuracy', 'Hazard warnings', 'App experience', 'Road condition', 'Other'];

// Demo access code for the municipal portal. Override with MUNICIPAL_ACCESS_KEY in .env.
const accessKey = () => process.env.MUNICIPAL_ACCESS_KEY || 'GCC-2026';

function requireMunicipal(req: Request, res: Response, next: NextFunction) {
  const provided = req.header('x-municipal-key');
  if (!provided || provided !== accessKey()) {
    return res.status(401).json({ success: false, error: 'Municipal access code required' });
  }
  next();
}

const clean = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';

// Very small in-memory rate limiter for public POST endpoints (per IP, per minute)
const hits = new Map<string, number[]>();
function rateLimit(limit: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < 60_000);
    if (recent.length >= limit) {
      return res.status(429).json({ success: false, error: 'Too many submissions. Please wait a minute and try again.' });
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

export function registerMunicipalRoutes(app: Express) {
  // ======================= CITIZEN (public) =======================

  // Submit a complaint, e.g. "new drainage leaking around this location"
  app.post('/api/citizen/complaints', rateLimit(8), (req, res) => {
    try {
      const type = req.body.type as ComplaintType;
      const latitude = Number(req.body.latitude);
      const longitude = Number(req.body.longitude);
      const location_name = clean(req.body.location_name, 140);
      const description = clean(req.body.description, 800);
      const severity: Severity = SEVERITIES.includes(req.body.severity) ? req.body.severity : 'Medium';

      if (!COMPLAINT_TYPES.includes(type)) {
        return res.status(400).json({ success: false, error: `type must be one of: ${COMPLAINT_TYPES.join(', ')}` });
      }
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < 6 || latitude > 37 || longitude < 68 || longitude > 98) {
        return res.status(400).json({ success: false, error: 'A valid location in India is required (latitude / longitude).' });
      }
      if (!location_name) {
        return res.status(400).json({ success: false, error: 'Please enter a landmark or road name for the location.' });
      }
      if (description.length < 10) {
        return res.status(400).json({ success: false, error: 'Please describe the problem (at least 10 characters).' });
      }

      const result = municipalStore.createComplaint({
        type,
        latitude,
        longitude,
        location_name,
        description,
        severity,
        reporter_name: clean(req.body.reporter_name, 60),
        reporter_contact: clean(req.body.reporter_contact, 60)
      });

      res.status(201).json({
        success: true,
        message: `Complaint registered and forwarded to ${result.complaint.department}.`,
        complaint: municipalStore.publicComplaint(result.complaint),
        linked_asset_id: result.linked_asset?.id ?? null,
        new_drainage_asset_created: result.created_new_asset
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Track complaints by ID (comma separated), used by "My complaints"
  app.get('/api/citizen/complaints', (req, res) => {
    const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 30) : [];
    const list = municipalStore.complaints.filter((c) => ids.includes(c.id)).map((c) => municipalStore.publicComplaint(c));
    res.json({ success: true, count: list.length, complaints: list });
  });

  // Ratings & reviews
  app.post('/api/citizen/feedback', rateLimit(6), (req, res) => {
    const rating = Math.round(Number(req.body.rating));
    const category = FEEDBACK_CATEGORIES.includes(req.body.category) ? req.body.category : 'Other';
    const review = clean(req.body.review, 600);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, error: 'rating must be between 1 and 5' });
    }
    const f = municipalStore.addFeedback({ rating, category, review, name: clean(req.body.name, 50) });
    res.status(201).json({ success: true, message: 'Thank you for your feedback!', feedback: f, summary: municipalStore.feedbackSummary() });
  });

  app.get('/api/citizen/feedback', (req, res) => {
    res.json({
      success: true,
      summary: municipalStore.feedbackSummary(),
      reviews: municipalStore.feedback.slice(0, 20)
    });
  });

  // Public list of heavy-vehicle corridors (shown on the route page)
  app.get('/api/heavy-corridors', (req, res) => {
    res.json({ success: true, count: HEAVY_CORRIDORS.length, corridors: HEAVY_CORRIDORS });
  });

  // ======================= MUNICIPALITY (access code) =======================
  app.post('/api/municipal/login', (req, res) => {
    if (req.body && req.body.code === accessKey()) {
      return res.json({ success: true, officer: 'Municipal Officer' });
    }
    res.status(401).json({ success: false, error: 'Invalid access code' });
  });

  app.get('/api/municipal/overview', requireMunicipal, (req, res) => {
    res.json({ success: true, overview: municipalStore.getOverview(db.getAllHazards()) });
  });

  app.get('/api/municipal/drainage', requireMunicipal, (req, res) => {
    res.json({ success: true, count: municipalStore.drainage.length, drainage: municipalStore.drainage });
  });

  app.patch('/api/municipal/drainage/:id', requireMunicipal, (req, res) => {
    const patch: { condition?: DrainageCondition; leak_severity?: Severity | null; notes?: string } = {};
    if (req.body.condition !== undefined) {
      if (!CONDITIONS.includes(req.body.condition)) return res.status(400).json({ success: false, error: `condition must be one of ${CONDITIONS.join(', ')}` });
      patch.condition = req.body.condition;
    }
    if (req.body.leak_severity !== undefined) {
      if (req.body.leak_severity !== null && !SEVERITIES.includes(req.body.leak_severity)) {
        return res.status(400).json({ success: false, error: `leak_severity must be one of ${SEVERITIES.join(', ')} or null` });
      }
      patch.leak_severity = req.body.leak_severity;
    }
    if (req.body.notes !== undefined) patch.notes = clean(req.body.notes, 300);
    const updated = municipalStore.updateDrainage(req.params.id, patch);
    if (!updated) return res.status(404).json({ success: false, error: `Drainage asset ${req.params.id} not found` });
    res.json({ success: true, asset: updated });
  });

  // 3-month maintenance cycle: all drainage + pothole assets
  app.get('/api/municipal/cycles', requireMunicipal, (req, res) => {
    let items = municipalStore.getMaintenanceItems(db.getAllHazards());
    const kind = req.query.kind;
    if (kind === 'Drainage' || kind === 'Pothole') items = items.filter((i) => i.kind === kind);
    res.json({ success: true, cycle_days: CYCLE_DAYS, count: items.length, items });
  });

  app.get('/api/municipal/cycles/:id', requireMunicipal, (req, res) => {
    const c = municipalStore.getCycle(req.params.id);
    if (!c) return res.status(404).json({ success: false, error: 'Cycle not found' });
    res.json({ success: true, cycle: c });
  });

  // Schedule a crew visit (must be within the next 90 days)
  app.post('/api/municipal/cycles/:id/schedule', requireMunicipal, (req, res) => {
    municipalStore.syncHazardCycles(db.getAllHazards());
    const r = municipalStore.scheduleMaintenance(req.params.id, clean(req.body.scheduled_date, 10), clean(req.body.crew, 80));
    if (!r.ok) return res.status(400).json({ success: false, error: r.error });
    res.json({ success: true, cycle: r.cycle });
  });

  // Mark done -> loop restarts for another 90 days
  app.post('/api/municipal/cycles/:id/complete', requireMunicipal, (req, res) => {
    municipalStore.syncHazardCycles(db.getAllHazards());
    const r = municipalStore.completeMaintenance(req.params.id, clean(req.body.crew, 80), clean(req.body.notes, 300));
    if (!r.ok) return res.status(400).json({ success: false, error: r.error });

    // For a pothole the repair also clears the live hazard so routes stop avoiding it.
    const hz = db.getHazardById(req.params.id);
    if (hz) db.updateHazardStatus(hz.id, 'Resolved');

    res.json({
      success: true,
      message: `Maintenance recorded. Next maintenance cycle is due in ${CYCLE_DAYS} days.`,
      cycle: r.cycle
    });
  });

  // Workers directory
  app.get('/api/workers', (req, res) => {
    res.json({ success: true, count: municipalStore.workers.length, workers: municipalStore.getWorkers() });
  });

  app.get('/api/municipal/workers', requireMunicipal, (req, res) => {
    res.json({ success: true, count: municipalStore.workers.length, workers: municipalStore.getWorkers() });
  });

  // Municipality: Register a new pothole / road complaint
  app.post('/api/municipal/complaints/register', requireMunicipal, (req, res) => {
    try {
      const location_name = clean(req.body.location_name, 140);
      const description = clean(req.body.description, 800);
      const category: WorkCategory = WORK_CATEGORIES.includes(req.body.category) ? req.body.category : 'Pothole Filling';
      const severity: Severity = SEVERITIES.includes(req.body.severity) ? req.body.severity : 'Medium';
      const priority: Severity = SEVERITIES.includes(req.body.priority) ? req.body.priority : severity;
      const assigned_worker_id = clean(req.body.assigned_worker_id, 40) || undefined;
      const reporter_name = clean(req.body.reporter_name, 60) || 'Municipal Officer';
      const latitude = Number(req.body.latitude);
      const longitude = Number(req.body.longitude);

      if (!location_name) {
        return res.status(400).json({ success: false, error: 'Location / landmark is required.' });
      }
      if (description.length < 5) {
        return res.status(400).json({ success: false, error: 'Please enter a description (at least 5 characters).' });
      }

      const complaint = municipalStore.registerComplaint({
        location_name,
        description,
        category,
        severity,
        priority,
        assigned_worker_id,
        reporter_name,
        latitude: Number.isFinite(latitude) ? latitude : undefined,
        longitude: Number.isFinite(longitude) ? longitude : undefined
      });

      res.status(201).json({
        success: true,
        message: `Complaint ${complaint.id} registered and dispatched.`,
        complaint
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Municipality: Assign worker to complaint
  app.patch('/api/municipal/complaints/:id/assign', requireMunicipal, (req, res) => {
    const worker_id = clean(req.body.worker_id, 40);
    const note = clean(req.body.note, 300);
    if (!worker_id) {
      return res.status(400).json({ success: false, error: 'worker_id is required' });
    }
    const result = municipalStore.assignWorker(req.params.id, worker_id, note);
    if (!result.ok) {
      return res.status(400).json({ success: false, error: result.error });
    }
    res.json({ success: true, message: 'Worker assigned successfully.', complaint: result.complaint });
  });

  // Municipality: Get all complaints (with filtering support)
  app.get('/api/municipal/complaints', requireMunicipal, (req, res) => {
    const filter = {
      status: req.query.status ? String(req.query.status) : undefined,
      category: req.query.category ? String(req.query.category) : undefined,
      priority: req.query.priority ? String(req.query.priority) : undefined,
      worker_id: req.query.worker_id ? String(req.query.worker_id) : undefined,
      search: req.query.search ? String(req.query.search) : undefined
    };
    const list = municipalStore.getFilteredComplaints(filter);
    res.json({ success: true, count: list.length, complaints: list });
  });

  app.patch('/api/municipal/complaints/:id', requireMunicipal, (req, res) => {
    const status = req.body.status as ComplaintStatus;
    if (!COMPLAINT_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, error: `status must be one of ${COMPLAINT_STATUSES.join(', ')}` });
    }
    const updated = municipalStore.updateComplaint(req.params.id, status, clean(req.body.note, 300));
    if (!updated) return res.status(404).json({ success: false, error: `Complaint ${req.params.id} not found` });
    res.json({ success: true, complaint: updated });
  });

  // ======================= WORKER PORTAL =======================
  // Get complaints for a specific worker
  app.get('/api/worker/complaints', (req, res) => {
    const worker_id = req.query.worker_id ? String(req.query.worker_id) : undefined;
    const complaints = municipalStore.getComplaintsForWorker(worker_id);
    res.json({ success: true, count: complaints.length, complaints });
  });

  // Worker updates task status: Acknowledged -> In Progress -> Completed
  app.patch('/api/worker/complaints/:id/status', (req, res) => {
    const worker_id = clean(req.body.worker_id, 40);
    const status = req.body.status as 'Acknowledged' | 'In Progress' | 'Completed';
    const remarks = clean(req.body.remarks, 500);
    const completion_details = clean(req.body.completion_details, 600);
    const completion_photo_url = clean(req.body.completion_photo_url, 1000);

    if (!worker_id) {
      return res.status(400).json({ success: false, error: 'worker_id is required' });
    }
    if (!['Acknowledged', 'In Progress', 'Completed'].includes(status)) {
      return res.status(400).json({ success: false, error: 'status must be Acknowledged, In Progress, or Completed' });
    }

    const result = municipalStore.workerUpdateStatus(req.params.id, worker_id, {
      status,
      remarks: remarks || undefined,
      completion_details: completion_details || undefined,
      completion_photo_url: completion_photo_url || undefined
    });

    if (!result.ok) {
      return res.status(400).json({ success: false, error: result.error });
    }

    res.json({
      success: true,
      message: `Task status updated to ${status}.`,
      complaint: result.complaint
    });
  });

  app.get('/api/municipal/feedback', requireMunicipal, (req, res) => {
    res.json({ success: true, summary: municipalStore.feedbackSummary(), reviews: municipalStore.feedback });
  });
}

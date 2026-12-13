import fs from 'fs';
import path from 'path';
import type { Hazard } from '../src/types.ts';
import { haversineDistanceKm } from './routingEngine.ts';

/**
 * Municipal Operations Store
 * --------------------------
 * Additive module (does not touch the existing DatabaseStore). Holds:
 *  - Drainage assets (leaking / blocked / overflowing / silted / good)
 *  - 90-day maintenance cycles for drainage assets AND pothole hazards
 *  - Citizen complaints (forwarded to the municipality)
 *  - Citizen ratings & reviews
 * Persisted to data/municipal.json.
 */

export const CYCLE_DAYS = 90; // 3-month maintenance loop
export const DUE_SOON_DAYS = 14;

const DATA_DIR = path.join(process.cwd(), 'data');
const MUNICIPAL_FILE = path.join(DATA_DIR, 'municipal.json');

export type DrainageCondition = 'Leaking' | 'Overflowing' | 'Blocked' | 'Silted' | 'Good';
export type Severity = 'Low' | 'Medium' | 'High' | 'Critical';
export type AssetKind = 'Drainage' | 'Pothole';

export type WorkCategory =
  | 'Pothole Filling'
  | 'Road Repair'
  | 'Water Drainage'
  | 'Road Inspection'
  | 'Temporary Safety Measures';

export type ComplaintType =
  | 'Drainage leaking'
  | 'Drainage overflow / blocked'
  | 'Pothole'
  | 'Water-logging'
  | 'Open manhole';

export type ComplaintStatus =
  | 'Registered'
  | 'Acknowledged'
  | 'In Progress'
  | 'Completed'
  | 'Forwarded to Municipality'
  | 'Crew Assigned'
  | 'Resolved'
  | 'Rejected';

export interface MunicipalWorker {
  id: string;
  name: string;
  role: string;
  specialty: WorkCategory;
  phone: string;
  zone: string;
  avatar?: string;
  active_tasks_count?: number;
  completed_tasks_count?: number;
}

export const INITIAL_MUNICIPAL_WORKERS: MunicipalWorker[] = [
  {
    id: 'WKR-101',
    name: 'M. Murugan',
    role: 'Senior Pothole Patching Lead',
    specialty: 'Pothole Filling',
    phone: '+91 98401 22341',
    zone: 'Zone 9 · Teynampet'
  },
  {
    id: 'WKR-102',
    name: 'R. Anbarasan',
    role: 'Road Restoration Supervisor',
    specialty: 'Road Repair',
    phone: '+91 94440 55122',
    zone: 'Zone 13 · Adyar'
  },
  {
    id: 'WKR-103',
    name: 'S. Ramesh',
    role: 'Drainage & Desilting Operator',
    specialty: 'Water Drainage',
    phone: '+91 97910 88432',
    zone: 'Zone 14 · Perungudi'
  },
  {
    id: 'WKR-104',
    name: 'K. Vijay',
    role: 'Field Civil Road Inspector',
    specialty: 'Road Inspection',
    phone: '+91 98842 11984',
    zone: 'Zone 10 · Kodambakkam'
  },
  {
    id: 'WKR-105',
    name: 'P. Selvam',
    role: 'Hazard Safety & Barricading Specialist',
    specialty: 'Temporary Safety Measures',
    phone: '+91 93601 44519',
    zone: 'Zone 12 · Alandur'
  }
];

export interface DrainageAsset {
  id: string;
  name: string;
  road_name: string;
  location_name: string;
  latitude: number;
  longitude: number;
  zone: string;
  asset_type: 'Storm Water Drain' | 'Sewer Line' | 'Culvert' | 'Manhole / Chamber';
  condition: DrainageCondition;
  leak_severity: Severity | null;
  source: 'Municipal Survey' | 'Citizen Complaint';
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface CycleHistoryEntry {
  cycle_no: number;
  completed_on: string;
  crew: string;
  notes: string;
}

export interface MaintenanceCycle {
  asset_id: string;
  kind: AssetKind;
  last_maintained: string | null; // YYYY-MM-DD
  next_due: string; // YYYY-MM-DD  (always <= last_maintained + 90d, or a short emergency date)
  scheduled_date: string | null; // crew visit date set by the officer (within next 90 days)
  assigned_crew: string | null;
  cycle_no: number;
  history: CycleHistoryEntry[];
}

export interface ComplaintTimelineEntry {
  status: ComplaintStatus;
  at: string;
  note: string;
}

export interface Complaint {
  id: string;
  type: ComplaintType;
  category: WorkCategory;
  priority: Severity;
  latitude: number;
  longitude: number;
  location_name: string;
  description: string;
  severity: Severity;
  reporter_name: string;
  reporter_contact: string;
  status: ComplaintStatus;
  zone: string;
  department: string;
  linked_asset_id: string | null;
  assigned_worker_id: string | null;
  assigned_worker_name: string | null;
  assigned_at: string | null;
  acknowledged_at: string | null;
  in_progress_at: string | null;
  completed_at: string | null;
  worker_remarks: string | null;
  completion_details: string | null;
  completion_photo_url: string | null;
  created_at: string;
  updated_at: string;
  timeline: ComplaintTimelineEntry[];
}

export interface Feedback {
  id: string;
  rating: number; // 1-5
  category: 'Route accuracy' | 'Hazard warnings' | 'App experience' | 'Road condition' | 'Other';
  review: string;
  name: string;
  created_at: string;
}

export interface MaintenanceItem {
  asset_id: string;
  kind: AssetKind;
  name: string;
  location_name: string;
  latitude: number;
  longitude: number;
  zone: string;
  condition_label: string; // e.g. "Leaking (High)" or "HIGH risk · 14 cm deep"
  is_problem: boolean; // leaking / blocked / overflowing drains, active potholes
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

// ---------------------------------------------------------------------------
// Date helpers (IST calendar days, stored as YYYY-MM-DD)
// ---------------------------------------------------------------------------
export function todayStr(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

function parseDay(s: string): number {
  return Date.parse(`${s}T00:00:00Z`);
}

export function addDays(day: string, days: number): string {
  return new Date(parseDay(day) + days * 86400000).toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseDay(a) - parseDay(b)) / 86400000);
}

// ---------------------------------------------------------------------------
// Chennai Corporation zone anchors (approximate centroids, used to tag a zone)
// ---------------------------------------------------------------------------
const ZONE_ANCHORS: { zone: string; lat: number; lng: number }[] = [
  { zone: 'Zone 1 · Thiruvottiyur', lat: 13.1600, lng: 80.3000 },
  { zone: 'Zone 2 · Manali', lat: 13.1650, lng: 80.2650 },
  { zone: 'Zone 3 · Madhavaram', lat: 13.1480, lng: 80.2300 },
  { zone: 'Zone 4 · Tondiarpet', lat: 13.1260, lng: 80.2900 },
  { zone: 'Zone 5 · Royapuram', lat: 13.1000, lng: 80.2900 },
  { zone: 'Zone 6 · Thiru. Vi. Ka. Nagar', lat: 13.1180, lng: 80.2330 },
  { zone: 'Zone 7 · Ambattur', lat: 13.1140, lng: 80.1480 },
  { zone: 'Zone 8 · Anna Nagar', lat: 13.0850, lng: 80.2100 },
  { zone: 'Zone 9 · Teynampet', lat: 13.0450, lng: 80.2500 },
  { zone: 'Zone 10 · Kodambakkam', lat: 13.0520, lng: 80.2210 },
  { zone: 'Zone 11 · Valasaravakkam', lat: 13.0400, lng: 80.1700 },
  { zone: 'Zone 12 · Alandur', lat: 13.0050, lng: 80.2050 },
  { zone: 'Zone 13 · Adyar', lat: 13.0030, lng: 80.2560 },
  { zone: 'Zone 14 · Perungudi', lat: 12.9650, lng: 80.2300 },
  { zone: 'Zone 15 · Sholinganallur', lat: 12.9010, lng: 80.2279 }
];

export function nearestZone(lat: number, lng: number): string {
  let best = ZONE_ANCHORS[0];
  let bestD = Infinity;
  for (const z of ZONE_ANCHORS) {
    const d = haversineDistanceKm(lat, lng, z.lat, z.lng);
    if (d < bestD) {
      bestD = d;
      best = z;
    }
  }
  return bestD > 40 ? 'Outside Chennai limits' : best.zone;
}

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function getInitialComplaints(now: string): Complaint[] {
  return [
    {
      id: 'CMP-2026-0001',
      type: 'Pothole',
      category: 'Pothole Filling',
      priority: 'High',
      latitude: 13.0588,
      longitude: 80.2523,
      location_name: 'Anna Salai near Thousand Lights Flyover',
      description: 'Severe 14cm pothole in the left carriageway filling with stormwater and causing vehicle swerving.',
      severity: 'High',
      reporter_name: 'Municipal Inspection Team',
      reporter_contact: '+91 94440 10001',
      status: 'In Progress',
      zone: 'Zone 9 · Teynampet',
      department: 'Bus Route Roads Dept · Greater Chennai Corporation',
      linked_asset_id: null,
      assigned_worker_id: 'WKR-101',
      assigned_worker_name: 'M. Murugan',
      assigned_at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      acknowledged_at: new Date(Date.now() - 2.5 * 3600 * 1000).toISOString(),
      in_progress_at: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
      completed_at: null,
      worker_remarks: 'Cold mix asphalt and compactor deployed on site. Barricades placed, patching in progress.',
      completion_details: null,
      completion_photo_url: null,
      created_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
      updated_at: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
      timeline: [
        { status: 'Registered', at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(), note: 'Registered by Municipal Control Room.' },
        { status: 'Registered', at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(), note: 'Assigned to worker M. Murugan (Senior Pothole Patching Lead).' },
        { status: 'Acknowledged', at: new Date(Date.now() - 2.5 * 3600 * 1000).toISOString(), note: 'Acknowledged by M. Murugan. Crew and materials scheduled.' },
        { status: 'In Progress', at: new Date(Date.now() - 1 * 3600 * 1000).toISOString(), note: 'Work commenced. Cold mix asphalt and compactor deployed on site.' }
      ]
    },
    {
      id: 'CMP-2026-0002',
      type: 'Water-logging',
      category: 'Water Drainage',
      priority: 'Critical',
      latitude: 12.9788,
      longitude: 80.2189,
      location_name: 'Velachery Main Road, Near Lake Bypass',
      description: 'Major stormwater inlet blocked by debris. Over 25cm water pooling on road after rains.',
      severity: 'Critical',
      reporter_name: 'Traffic Police Adyar',
      reporter_contact: '+91 94440 22002',
      status: 'Acknowledged',
      zone: 'Zone 14 · Perungudi',
      department: 'Storm Water Drain Dept · Greater Chennai Corporation',
      linked_asset_id: 'DRN-203',
      assigned_worker_id: 'WKR-103',
      assigned_worker_name: 'S. Ramesh',
      assigned_at: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
      acknowledged_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      in_progress_at: null,
      completed_at: null,
      worker_remarks: 'Super sucker machine and suction pump arranged for clearance.',
      completion_details: null,
      completion_photo_url: null,
      created_at: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
      updated_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      timeline: [
        { status: 'Registered', at: new Date(Date.now() - 6 * 3600 * 1000).toISOString(), note: 'Registered by Municipal Operations for Water Drainage.' },
        { status: 'Registered', at: new Date(Date.now() - 5 * 3600 * 1000).toISOString(), note: 'Assigned to worker S. Ramesh (Drainage & Desilting Operator).' },
        { status: 'Acknowledged', at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(), note: 'Acknowledged by worker S. Ramesh. Task accepted.' }
      ]
    },
    {
      id: 'CMP-2026-0003',
      type: 'Pothole',
      category: 'Road Repair',
      priority: 'Medium',
      latitude: 13.0421,
      longitude: 80.2345,
      location_name: 'Pondy Bazaar, T. Nagar near Panagal Park',
      description: 'Multiple edge depressions and broken asphalt layer along pedestrian crossing.',
      severity: 'Medium',
      reporter_name: 'K. Senthil',
      reporter_contact: '+91 98840 33003',
      status: 'Completed',
      zone: 'Zone 9 · Teynampet',
      department: 'Bus Route Roads Dept · Greater Chennai Corporation',
      linked_asset_id: null,
      assigned_worker_id: 'WKR-102',
      assigned_worker_name: 'R. Anbarasan',
      assigned_at: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
      acknowledged_at: new Date(Date.now() - 22 * 3600 * 1000).toISOString(),
      in_progress_at: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
      completed_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
      worker_remarks: 'Bituminous overlay applied and leveled with tandem roller. Cured and opened to traffic.',
      completion_details: 'Edge milled, tack coat applied, 50mm Bituminous Concrete compacted. Road reopened with retroreflective marking.',
      completion_photo_url: 'https://images.unsplash.com/photo-1578328819058-b69f3a3b0f6b?w=700&auto=format&fit=crop&q=80',
      created_at: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
      updated_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
      timeline: [
        { status: 'Registered', at: new Date(Date.now() - 26 * 3600 * 1000).toISOString(), note: 'Complaint logged.' },
        { status: 'Registered', at: new Date(Date.now() - 24 * 3600 * 1000).toISOString(), note: 'Assigned to R. Anbarasan.' },
        { status: 'Acknowledged', at: new Date(Date.now() - 22 * 3600 * 1000).toISOString(), note: 'Acknowledged and materials requisitions approved.' },
        { status: 'In Progress', at: new Date(Date.now() - 18 * 3600 * 1000).toISOString(), note: 'Milling and surface preparation started.' },
        { status: 'Completed', at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(), note: 'Bituminous overlay completed and verified. Photographic evidence uploaded.' }
      ]
    },
    {
      id: 'CMP-2026-0004',
      type: 'Open manhole',
      category: 'Temporary Safety Measures',
      priority: 'Critical',
      latitude: 13.0070,
      longitude: 80.2086,
      location_name: 'GST Road, Guindy Industrial Estate Exit',
      description: 'Broken cast iron manhole frame exposed. Imminent wheel hazard for two-wheelers in water pool.',
      severity: 'Critical',
      reporter_name: 'Municipal Patrol Unit',
      reporter_contact: '+91 94440 44004',
      status: 'Registered',
      zone: 'Zone 12 · Alandur',
      department: 'Chennai Metro Water (CMWSSB)',
      linked_asset_id: null,
      assigned_worker_id: 'WKR-105',
      assigned_worker_name: 'P. Selvam',
      assigned_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      acknowledged_at: null,
      in_progress_at: null,
      completed_at: null,
      worker_remarks: null,
      completion_details: null,
      completion_photo_url: null,
      created_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
      updated_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      timeline: [
        { status: 'Registered', at: new Date(Date.now() - 45 * 60 * 1000).toISOString(), note: 'Registered by Municipal Officer.' },
        { status: 'Registered', at: new Date(Date.now() - 30 * 60 * 1000).toISOString(), note: 'Assigned to worker P. Selvam (Temporary Safety Measures).' }
      ]
    }
  ];
}

interface StoreShape {
  drainage: DrainageAsset[];
  cycles: MaintenanceCycle[];
  complaints: Complaint[];
  feedback: Feedback[];
  workers?: MunicipalWorker[];
  complaint_seq: number;
  feedback_seq: number;
}

export class MunicipalStore {
  drainage: DrainageAsset[] = [];
  cycles: MaintenanceCycle[] = [];
  complaints: Complaint[] = [];
  feedback: Feedback[] = [];
  workers: MunicipalWorker[] = [...INITIAL_MUNICIPAL_WORKERS];
  private complaintSeq = 0;
  private feedbackSeq = 0;

  constructor() {
    this.load();
  }

  // ------------------------------- persistence -------------------------------
  private load() {
    try {
      if (fs.existsSync(MUNICIPAL_FILE)) {
        const raw = fs.readFileSync(MUNICIPAL_FILE, 'utf-8');
        if (raw.trim().length > 0) {
          const parsed = JSON.parse(raw) as StoreShape;
          if (Array.isArray(parsed.drainage) && parsed.drainage.length > 0) {
            this.drainage = parsed.drainage;
            this.cycles = Array.isArray(parsed.cycles) ? parsed.cycles : [];
            this.workers = Array.isArray(parsed.workers) && parsed.workers.length > 0 ? parsed.workers : [...INITIAL_MUNICIPAL_WORKERS];
            this.complaints = Array.isArray(parsed.complaints)
              ? parsed.complaints.map((c: any) => ({
                  ...c,
                  category: c.category || (c.type === 'Pothole' ? 'Pothole Filling' : c.type === 'Water-logging' ? 'Water Drainage' : 'Road Repair'),
                  priority: c.priority || c.severity || 'Medium',
                  assigned_worker_id: c.assigned_worker_id || null,
                  assigned_worker_name: c.assigned_worker_name || null,
                  assigned_at: c.assigned_at || null,
                  acknowledged_at: c.acknowledged_at || null,
                  in_progress_at: c.in_progress_at || null,
                  completed_at: c.completed_at || null,
                  worker_remarks: c.worker_remarks || null,
                  completion_details: c.completion_details || null,
                  completion_photo_url: c.completion_photo_url || null
                }))
              : [];
            this.feedback = Array.isArray(parsed.feedback) ? parsed.feedback : [];
            this.complaintSeq = parsed.complaint_seq || this.complaints.length;
            this.feedbackSeq = parsed.feedback_seq || this.feedback.length;

            // If complaints list is minimal or empty, seed rich sample complaints
            if (this.complaints.length <= 1) {
              const samples = getInitialComplaints(new Date().toISOString());
              for (const sample of samples) {
                if (!this.complaints.some((c) => c.id === sample.id)) {
                  this.complaints.push(sample);
                }
              }
              if (this.complaintSeq < this.complaints.length) {
                this.complaintSeq = this.complaints.length;
              }
            }
            return;
          }
        }
      }
    } catch (err) {
      console.error('Municipal store: could not read data/municipal.json, re-seeding.', err);
    }
    this.seed();
    this.save();
  }

  save() {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      const shape: StoreShape = {
        drainage: this.drainage,
        cycles: this.cycles,
        complaints: this.complaints,
        feedback: this.feedback,
        workers: this.workers,
        complaint_seq: this.complaintSeq,
        feedback_seq: this.feedbackSeq
      };
      fs.writeFileSync(MUNICIPAL_FILE, JSON.stringify(shape, null, 2), 'utf-8');
    } catch (err) {
      console.error('Municipal store: failed to save data/municipal.json', err);
    }
  }

  // ---------------------------------- seed -----------------------------------
  private seed() {
    const now = new Date().toISOString();
    const today = todayStr();

    // SAMPLE DATA: replace with real GCC asset register when available.
    const raw: Array<
      Omit<DrainageAsset, 'zone' | 'created_at' | 'updated_at' | 'source'> & { ago: number }
    > = [
      { id: 'DRN-201', name: 'Thousand Lights SWD', road_name: 'Anna Salai', location_name: 'Anna Salai near Thousand Lights Flyover', latitude: 13.0588, longitude: 80.2523, asset_type: 'Storm Water Drain', condition: 'Leaking', leak_severity: 'High', notes: 'Seepage onto carriageway; pooling in left lane after rain.', ago: 96 },
      { id: 'DRN-202', name: 'Taramani Junction Drain', road_name: 'OMR Service Road', location_name: 'OMR Service Road, Taramani Junction', latitude: 12.9866, longitude: 80.2436, asset_type: 'Storm Water Drain', condition: 'Leaking', leak_severity: 'Medium', notes: 'Joint failure at chamber, slow leak.', ago: 71 },
      { id: 'DRN-203', name: 'Velachery Lake Bypass Culvert', road_name: 'Velachery Main Road', location_name: 'Velachery Main Road, Near Lake Bypass', latitude: 12.9788, longitude: 80.2189, asset_type: 'Culvert', condition: 'Overflowing', leak_severity: 'High', notes: 'Overflows at >15 mm/h rain.', ago: 84 },
      { id: 'DRN-204', name: 'Guindy Industrial Estate Drain', road_name: 'GST Road', location_name: 'GST Road, Guindy Industrial Estate Exit', latitude: 13.0070, longitude: 80.2086, asset_type: 'Storm Water Drain', condition: 'Blocked', leak_severity: 'Medium', notes: 'Silt and plastic waste blocking inlet.', ago: 93 },
      { id: 'DRN-205', name: 'Pondy Bazaar Main Drain', road_name: 'Pondy Bazaar', location_name: 'Pondy Bazaar, T. Nagar', latitude: 13.0421, longitude: 80.2345, asset_type: 'Storm Water Drain', condition: 'Silted', leak_severity: 'Low', ago: 52 },
      { id: 'DRN-206', name: 'Kotturpuram Gandhi Mandapam Drain', road_name: 'Gandhi Mandapam Road', location_name: 'Gandhi Mandapam Road, Kotturpuram', latitude: 13.0138, longitude: 80.2392, asset_type: 'Storm Water Drain', condition: 'Good', leak_severity: null, ago: 12 },
      { id: 'DRN-207', name: 'IIT Gate Sewer Chamber', road_name: 'Sardar Patel Road', location_name: 'Sardar Patel Road, Near IIT Madras Gate', latitude: 13.0034, longitude: 80.2342, asset_type: 'Manhole / Chamber', condition: 'Leaking', leak_severity: 'Low', ago: 40 },
      { id: 'DRN-208', name: 'Kandanchavadi OMR Drain', road_name: 'Old Mahabalipuram Road', location_name: 'Old Mahabalipuram Road (Kandanchavadi)', latitude: 12.9693, longitude: 80.2444, asset_type: 'Storm Water Drain', condition: 'Blocked', leak_severity: 'High', notes: 'Inlet grating missing; debris accumulation.', ago: 101 },
      { id: 'DRN-209', name: 'Little Mount Culvert', road_name: 'Sardar Patel Road', location_name: 'Little Mount, Saidapet', latitude: 13.0120, longitude: 80.2230, asset_type: 'Culvert', condition: 'Good', leak_severity: null, ago: 28 },
      { id: 'DRN-210', name: 'Adyar Bridge Road Drain', road_name: 'Adyar Bridge Road', location_name: 'Adyar Bridge Road, Adyar', latitude: 13.0090, longitude: 80.2570, asset_type: 'Storm Water Drain', condition: 'Silted', leak_severity: 'Low', ago: 76 },
      { id: 'DRN-211', name: 'Tondiarpet High Road Drain', road_name: 'Tondiarpet High Road', location_name: 'Tondiarpet High Road', latitude: 13.1262, longitude: 80.2905, asset_type: 'Sewer Line', condition: 'Leaking', leak_severity: 'Critical', notes: 'Sewage seeping through carriageway.', ago: 88 },
      { id: 'DRN-212', name: 'Perambur Barracks Road Drain', road_name: 'Perambur Barracks Road', location_name: 'Perambur Barracks Road', latitude: 13.1130, longitude: 80.2390, asset_type: 'Storm Water Drain', condition: 'Good', leak_severity: null, ago: 6 }
    ];

    this.drainage = raw.map((r) => {
      const { ago, ...rest } = r;
      void ago;
      return {
        ...rest,
        zone: nearestZone(r.latitude, r.longitude),
        source: 'Municipal Survey' as const,
        created_at: now,
        updated_at: now
      };
    });

    this.cycles = raw.map((r) => {
      const last = addDays(today, -r.ago);
      return {
        asset_id: r.id,
        kind: 'Drainage' as const,
        last_maintained: last,
        next_due: addDays(last, CYCLE_DAYS),
        scheduled_date: null,
        assigned_crew: null,
        cycle_no: 1 + (hashStr(r.id) % 4),
        history: []
      };
    });

    this.complaints = getInitialComplaints(now);
    this.feedback = [
      { id: 'FDB-0001', rating: 5, category: 'Route accuracy', review: 'The safest route avoided a flooded stretch near Velachery that I would have driven straight into.', name: 'Karthik R.', created_at: now },
      { id: 'FDB-0002', rating: 4, category: 'Hazard warnings', review: 'Early audio warning was useful. Would like warnings a little earlier at higher speeds.', name: 'Divya S.', created_at: now },
      { id: 'FDB-0003', rating: 4, category: 'App experience', review: 'Clean map and easy to compare routes.', name: 'Anonymous', created_at: now }
    ];
    this.complaintSeq = this.complaints.length;
    this.feedbackSeq = 3;
  }

  // --------------------------------- cycles ----------------------------------
  /** Make sure every known hazard has a 3-month cycle record (pothole kind). */
  syncHazardCycles(hazards: Hazard[]) {
    const today = todayStr();
    let changed = false;
    for (const h of hazards) {
      if (this.cycles.some((c) => c.asset_id === h.id)) continue;
      // Spread the initial inspection dates deterministically over the last cycle.
      const ago = 5 + (hashStr(h.id) % 88);
      const last = addDays(today, -ago);
      this.cycles.push({
        asset_id: h.id,
        kind: 'Pothole',
        last_maintained: last,
        next_due: addDays(last, CYCLE_DAYS),
        scheduled_date: null,
        assigned_crew: null,
        cycle_no: 1,
        history: []
      });
      changed = true;
    }
    if (changed) this.save();
  }

  getCycle(assetId: string): MaintenanceCycle | undefined {
    return this.cycles.find((c) => c.asset_id === assetId);
  }

  private classify(nextDue: string): Pick<MaintenanceItem, 'cycle_status' | 'month_bucket' | 'days_to_due'> {
    const days = diffDays(nextDue, todayStr());
    let cycle_status: MaintenanceItem['cycle_status'] = 'On Track';
    let month_bucket: MaintenanceItem['month_bucket'] = 'Month 3';
    if (days < 0) {
      cycle_status = 'Overdue';
      month_bucket = 'Overdue';
    } else {
      if (days <= DUE_SOON_DAYS) cycle_status = 'Due Soon';
      month_bucket = days <= 30 ? 'Month 1' : days <= 60 ? 'Month 2' : 'Month 3';
    }
    return { cycle_status, month_bucket, days_to_due: days };
  }

  /** Merged, computed view of every drainage asset + pothole hazard on a cycle. */
  getMaintenanceItems(hazards: Hazard[]): MaintenanceItem[] {
    this.syncHazardCycles(hazards);
    const items: MaintenanceItem[] = [];

    for (const d of this.drainage) {
      const c = this.getCycle(d.id);
      if (!c) continue;
      items.push({
        asset_id: d.id,
        kind: 'Drainage',
        name: d.name,
        location_name: d.location_name,
        latitude: d.latitude,
        longitude: d.longitude,
        zone: d.zone,
        condition_label: d.condition === 'Good' ? 'Good condition' : `${d.condition}${d.leak_severity ? ` (${d.leak_severity})` : ''}`,
        is_problem: d.condition !== 'Good',
        last_maintained: c.last_maintained,
        next_due: c.next_due,
        scheduled_date: c.scheduled_date,
        assigned_crew: c.assigned_crew,
        cycle_no: c.cycle_no,
        open_complaints: this.complaints.filter(
          (x) => x.linked_asset_id === d.id && x.status !== 'Resolved' && x.status !== 'Rejected'
        ).length,
        ...this.classify(c.next_due)
      });
    }

    for (const h of hazards) {
      const c = this.getCycle(h.id);
      if (!c) continue;
      const active = h.status !== 'Resolved' && h.status !== 'Expired';
      items.push({
        asset_id: h.id,
        kind: 'Pothole',
        name: h.is_water_filled ? 'Water-filled pothole' : 'Pothole',
        location_name: h.location_name,
        latitude: h.latitude,
        longitude: h.longitude,
        zone: nearestZone(h.latitude, h.longitude),
        condition_label: active
          ? `${h.risk_level} risk · ${h.depth_cm} cm deep${h.is_water_filled ? ' · water-filled' : ''}`
          : `${h.status}`,
        is_problem: active && (h.risk_level === 'HIGH' || h.risk_level === 'MEDIUM'),
        last_maintained: c.last_maintained,
        next_due: c.next_due,
        scheduled_date: c.scheduled_date,
        assigned_crew: c.assigned_crew,
        cycle_no: c.cycle_no,
        open_complaints: 0,
        ...this.classify(c.next_due)
      });
    }

    // Overdue first, then soonest due
    items.sort((a, b) => a.days_to_due - b.days_to_due);
    return items;
  }

  /** Officer sets a crew visit date. Must fall inside the next 3 months. */
  scheduleMaintenance(assetId: string, scheduledDate: string, crew: string): { ok: boolean; error?: string; cycle?: MaintenanceCycle } {
    const c = this.getCycle(assetId);
    if (!c) return { ok: false, error: `No maintenance cycle found for ${assetId}` };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate) || Number.isNaN(parseDay(scheduledDate))) {
      return { ok: false, error: 'scheduled_date must be YYYY-MM-DD' };
    }
    const today = todayStr();
    const max = addDays(today, CYCLE_DAYS);
    if (scheduledDate < today) return { ok: false, error: 'Scheduled date cannot be in the past' };
    if (scheduledDate > max) {
      return { ok: false, error: `Maintenance can only be scheduled up to ${CYCLE_DAYS} days (3 months) ahead — latest allowed date is ${max}` };
    }
    c.scheduled_date = scheduledDate;
    c.assigned_crew = crew.trim().slice(0, 80) || c.assigned_crew;
    // A scheduled visit earlier than the current due date pulls the due date forward.
    if (scheduledDate < c.next_due) c.next_due = scheduledDate;
    this.save();
    return { ok: true, cycle: c };
  }

  /** Mark maintenance done and roll the loop: next due = today + 90 days. */
  completeMaintenance(assetId: string, crew: string, notes: string): { ok: boolean; error?: string; cycle?: MaintenanceCycle } {
    const c = this.getCycle(assetId);
    if (!c) return { ok: false, error: `No maintenance cycle found for ${assetId}` };
    const today = todayStr();
    c.history.unshift({
      cycle_no: c.cycle_no,
      completed_on: today,
      crew: crew.trim().slice(0, 80) || c.assigned_crew || 'Municipal crew',
      notes: notes.trim().slice(0, 300)
    });
    c.history = c.history.slice(0, 12);
    c.last_maintained = today;
    c.next_due = addDays(today, CYCLE_DAYS);
    c.scheduled_date = null;
    c.cycle_no += 1;

    // Drainage: restore condition and close linked complaints
    const asset = this.drainage.find((d) => d.id === assetId);
    if (asset) {
      asset.condition = 'Good';
      asset.leak_severity = null;
      asset.updated_at = new Date().toISOString();
      for (const cmp of this.complaints) {
        if (cmp.linked_asset_id === assetId && cmp.status !== 'Resolved' && cmp.status !== 'Rejected') {
          this.setComplaintStatus(cmp, 'Resolved', 'Maintenance completed by municipal crew.');
        }
      }
    }
    this.save();
    return { ok: true, cycle: c };
  }

  // -------------------------------- drainage ---------------------------------
  updateDrainage(id: string, patch: { condition?: DrainageCondition; leak_severity?: Severity | null; notes?: string }): DrainageAsset | null {
    const d = this.drainage.find((x) => x.id === id);
    if (!d) return null;
    if (patch.condition) d.condition = patch.condition;
    if (patch.leak_severity !== undefined) d.leak_severity = patch.leak_severity;
    if (patch.condition === 'Good') d.leak_severity = null;
    if (patch.notes !== undefined) d.notes = patch.notes.slice(0, 300);
    d.updated_at = new Date().toISOString();
    this.save();
    return d;
  }

  nearestDrainage(lat: number, lng: number, maxKm: number): DrainageAsset | null {
    let best: DrainageAsset | null = null;
    let bestD = Infinity;
    for (const d of this.drainage) {
      const dist = haversineDistanceKm(lat, lng, d.latitude, d.longitude);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best && bestD <= maxKm ? best : null;
  }

  // ------------------------------- complaints --------------------------------
  private departmentFor(type: ComplaintType): string {
    switch (type) {
      case 'Pothole':
        return 'Bus Route Roads Dept · Greater Chennai Corporation';
      case 'Open manhole':
        return 'Chennai Metro Water (CMWSSB)';
      case 'Water-logging':
      case 'Drainage overflow / blocked':
      case 'Drainage leaking':
      default:
        return 'Storm Water Drain Dept · Greater Chennai Corporation';
    }
  }

  private setComplaintStatus(c: Complaint, status: ComplaintStatus, note: string) {
    c.status = status;
    c.updated_at = new Date().toISOString();
    c.timeline.push({ status, at: c.updated_at, note });
  }

  createComplaint(input: {
    type: ComplaintType;
    latitude: number;
    longitude: number;
    location_name: string;
    description: string;
    severity: Severity;
    reporter_name: string;
    reporter_contact: string;
  }): { complaint: Complaint; linked_asset: DrainageAsset | null; created_new_asset: boolean } {
    const now = new Date().toISOString();
    this.complaintSeq += 1;
    const id = `CMP-${new Date().getFullYear()}-${String(this.complaintSeq).padStart(4, '0')}`;
    const zone = nearestZone(input.latitude, input.longitude);

    let linked: DrainageAsset | null = null;
    let createdNew = false;
    const isDrainage = input.type === 'Drainage leaking' || input.type === 'Drainage overflow / blocked' || input.type === 'Open manhole';

    if (isDrainage) {
      const cond: DrainageCondition = input.type === 'Drainage leaking' ? 'Leaking' : input.type === 'Open manhole' ? 'Blocked' : 'Overflowing';
      const near = this.nearestDrainage(input.latitude, input.longitude, 0.12); // within 120 m
      if (near) {
        linked = near;
        if (near.condition === 'Good' || near.condition === 'Silted') {
          near.condition = cond;
          near.leak_severity = input.severity;
          near.notes = `Citizen complaint ${id}: ${input.description}`.slice(0, 300);
          near.updated_at = now;
        }
      } else {
        const assetId = `DRN-C${String(this.complaintSeq).padStart(3, '0')}`;
        linked = {
          id: assetId,
          name: `Citizen-reported drain (${input.location_name.slice(0, 40)})`,
          road_name: input.location_name.slice(0, 60),
          location_name: input.location_name,
          latitude: input.latitude,
          longitude: input.longitude,
          zone,
          asset_type: input.type === 'Open manhole' ? 'Manhole / Chamber' : 'Storm Water Drain',
          condition: cond,
          leak_severity: input.severity,
          source: 'Citizen Complaint',
          notes: `Pending field verification. ${input.description}`.slice(0, 300),
          created_at: now,
          updated_at: now
        };
        this.drainage.push(linked);
        // New leaking asset: needs a visit soon rather than waiting a full cycle.
        this.cycles.push({
          asset_id: assetId,
          kind: 'Drainage',
          last_maintained: null,
          next_due: addDays(todayStr(), input.severity === 'Critical' || input.severity === 'High' ? 3 : 7),
          scheduled_date: null,
          assigned_crew: null,
          cycle_no: 1,
          history: []
        });
        createdNew = true;
      }
    }

    const category: WorkCategory =
      input.type === 'Pothole'
        ? 'Pothole Filling'
        : input.type === 'Water-logging' || input.type === 'Drainage leaking' || input.type === 'Drainage overflow / blocked'
        ? 'Water Drainage'
        : input.type === 'Open manhole'
        ? 'Temporary Safety Measures'
        : 'Road Repair';

    const complaint: Complaint = {
      id,
      type: input.type,
      category,
      priority: input.severity,
      latitude: input.latitude,
      longitude: input.longitude,
      location_name: input.location_name,
      description: input.description,
      severity: input.severity,
      reporter_name: input.reporter_name || 'Anonymous',
      reporter_contact: input.reporter_contact,
      status: 'Forwarded to Municipality',
      zone,
      department: this.departmentFor(input.type),
      linked_asset_id: linked ? linked.id : null,
      assigned_worker_id: null,
      assigned_worker_name: null,
      assigned_at: null,
      acknowledged_at: null,
      in_progress_at: null,
      completed_at: null,
      worker_remarks: null,
      completion_details: null,
      completion_photo_url: null,
      created_at: now,
      updated_at: now,
      timeline: [
        {
          status: 'Forwarded to Municipality',
          at: now,
          note: `Auto-forwarded to ${this.departmentFor(input.type)} (${zone}).`
        }
      ]
    };
    this.complaints.unshift(complaint);
    this.save();
    return { complaint, linked_asset: linked, created_new_asset: createdNew };
  }

  registerComplaint(input: {
    location_name: string;
    description: string;
    severity?: Severity;
    priority?: Severity;
    category?: WorkCategory;
    assigned_worker_id?: string;
    latitude?: number;
    longitude?: number;
    reporter_name?: string;
  }): Complaint {
    const now = new Date().toISOString();
    this.complaintSeq += 1;
    const id = `CMP-${new Date().getFullYear()}-${String(this.complaintSeq).padStart(4, '0')}`;

    const lat = Number.isFinite(input.latitude) && input.latitude! >= 6 && input.latitude! <= 37 ? input.latitude! : 13.0450 + (Math.random() - 0.5) * 0.08;
    const lng = Number.isFinite(input.longitude) && input.longitude! >= 68 && input.longitude! <= 98 ? input.longitude! : 80.2400 + (Math.random() - 0.5) * 0.08;
    const zone = nearestZone(lat, lng);

    const category: WorkCategory = input.category || 'Pothole Filling';
    const severity: Severity = input.severity || 'Medium';
    const priority: Severity = input.priority || severity;

    let worker: MunicipalWorker | undefined;
    if (input.assigned_worker_id) {
      worker = this.workers.find((w) => w.id === input.assigned_worker_id);
    }

    const type: ComplaintType =
      category === 'Water Drainage'
        ? 'Drainage leaking'
        : category === 'Temporary Safety Measures'
        ? 'Open manhole'
        : 'Pothole';

    const timeline: ComplaintTimelineEntry[] = [
      {
        status: 'Registered',
        at: now,
        note: `Registered by Municipality Operations for ${category}. Priority: ${priority}.`
      }
    ];

    if (worker) {
      timeline.push({
        status: 'Registered',
        at: now,
        note: `Assigned directly to worker ${worker.name} (${worker.role}, ${worker.zone}).`
      });
    }

    const complaint: Complaint = {
      id,
      type,
      category,
      priority,
      latitude: Math.round(lat * 10000) / 10000,
      longitude: Math.round(lng * 10000) / 10000,
      location_name: input.location_name,
      description: input.description,
      severity,
      reporter_name: input.reporter_name || 'Municipal Control Room',
      reporter_contact: 'GCC Control Center',
      status: 'Registered',
      zone,
      department: 'Bus Route Roads Dept · Greater Chennai Corporation',
      linked_asset_id: null,
      assigned_worker_id: worker ? worker.id : null,
      assigned_worker_name: worker ? worker.name : null,
      assigned_at: worker ? now : null,
      acknowledged_at: null,
      in_progress_at: null,
      completed_at: null,
      worker_remarks: null,
      completion_details: null,
      completion_photo_url: null,
      created_at: now,
      updated_at: now,
      timeline
    };

    this.complaints.unshift(complaint);
    this.save();
    return complaint;
  }

  assignWorker(complaintId: string, workerId: string, note?: string): { ok: boolean; error?: string; complaint?: Complaint } {
    const c = this.complaints.find((x) => x.id === complaintId);
    if (!c) return { ok: false, error: `Complaint ${complaintId} not found` };
    const worker = this.workers.find((w) => w.id === workerId);
    if (!worker) return { ok: false, error: `Worker ${workerId} not found` };

    const now = new Date().toISOString();
    c.assigned_worker_id = worker.id;
    c.assigned_worker_name = worker.name;
    c.assigned_at = now;
    c.updated_at = now;

    if (c.status === 'Forwarded to Municipality' || !c.status) {
      c.status = 'Registered';
    }

    const customNote = note ? ` Note: ${note}` : '';
    c.timeline.push({
      status: c.status,
      at: now,
      note: `Assigned to worker ${worker.name} (${worker.role}, ${worker.zone}).${customNote}`
    });

    this.save();
    return { ok: true, complaint: c };
  }

  workerUpdateStatus(
    complaintId: string,
    workerId: string,
    update: {
      status: 'Acknowledged' | 'In Progress' | 'Completed';
      remarks?: string;
      completion_details?: string;
      completion_photo_url?: string;
    }
  ): { ok: boolean; error?: string; complaint?: Complaint } {
    const c = this.complaints.find((x) => x.id === complaintId);
    if (!c) return { ok: false, error: `Complaint ${complaintId} not found` };

    const worker = this.workers.find((w) => w.id === workerId);
    if (worker && (!c.assigned_worker_id || c.assigned_worker_id !== worker.id)) {
      c.assigned_worker_id = worker.id;
      c.assigned_worker_name = worker.name;
      c.assigned_at = c.assigned_at || new Date().toISOString();
    }

    const now = new Date().toISOString();
    c.status = update.status;
    c.updated_at = now;

    if (update.remarks) {
      c.worker_remarks = update.remarks.trim();
    }

    let timelineNote = `Worker status updated to "${update.status}".`;

    if (update.status === 'Acknowledged') {
      c.acknowledged_at = now;
      timelineNote = `Acknowledged by worker ${c.assigned_worker_name || 'assigned worker'}. Task accepted and queued for repair.`;
      if (update.remarks) timelineNote += ` Remark: "${update.remarks}"`;
    } else if (update.status === 'In Progress') {
      c.in_progress_at = now;
      timelineNote = `Work commenced on site by ${c.assigned_worker_name || 'worker'}.`;
      if (update.remarks) timelineNote += ` Progress note: "${update.remarks}"`;
    } else if (update.status === 'Completed') {
      c.completed_at = now;
      if (update.completion_details) {
        c.completion_details = update.completion_details.trim();
      }
      if (update.completion_photo_url) {
        c.completion_photo_url = update.completion_photo_url.trim();
      }
      timelineNote = `Work completed on site. Evidence and closure submitted.`;
      if (update.completion_details) timelineNote += ` Details: ${update.completion_details}.`;
      if (update.completion_photo_url) timelineNote += ` Photo evidence attached.`;
    }

    c.timeline.push({
      status: update.status,
      at: now,
      note: timelineNote
    });

    this.save();
    return { ok: true, complaint: c };
  }

  getWorkers(): MunicipalWorker[] {
    return this.workers.map((w) => {
      const active = this.complaints.filter(
        (c) => c.assigned_worker_id === w.id && c.status !== 'Completed' && c.status !== 'Resolved' && c.status !== 'Rejected'
      ).length;
      const completed = this.complaints.filter(
        (c) => c.assigned_worker_id === w.id && (c.status === 'Completed' || c.status === 'Resolved')
      ).length;
      return {
        ...w,
        active_tasks_count: active,
        completed_tasks_count: completed
      };
    });
  }

  getComplaintsForWorker(workerId?: string): Complaint[] {
    if (!workerId || workerId === 'ALL') {
      return this.complaints;
    }
    return this.complaints.filter((c) => c.assigned_worker_id === workerId);
  }

  getFilteredComplaints(filter?: {
    status?: string;
    category?: string;
    priority?: string;
    worker_id?: string;
    search?: string;
  }): Complaint[] {
    let list = this.complaints;
    if (!filter) return list;

    if (filter.status && filter.status !== 'all') {
      list = list.filter((c) => c.status === filter.status);
    }
    if (filter.category && filter.category !== 'all') {
      list = list.filter((c) => c.category === filter.category);
    }
    if (filter.priority && filter.priority !== 'all') {
      list = list.filter((c) => c.priority === filter.priority || c.severity === filter.priority);
    }
    if (filter.worker_id && filter.worker_id !== 'all') {
      list = list.filter((c) => c.assigned_worker_id === filter.worker_id);
    }
    if (filter.search) {
      const q = filter.search.toLowerCase().trim();
      list = list.filter(
        (c) =>
          c.id.toLowerCase().includes(q) ||
          c.location_name.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          (c.assigned_worker_name && c.assigned_worker_name.toLowerCase().includes(q)) ||
          c.zone.toLowerCase().includes(q)
      );
    }
    return list;
  }

  updateComplaint(id: string, status: ComplaintStatus, note: string): Complaint | null {
    const c = this.complaints.find((x) => x.id === id);
    if (!c) return null;
    this.setComplaintStatus(c, status, note.trim().slice(0, 300) || `Status changed to ${status}.`);
    this.save();
    return c;
  }

  /** Public view hides contact details. */
  publicComplaint(c: Complaint) {
    const { reporter_contact, ...rest } = c;
    void reporter_contact;
    return rest;
  }

  // -------------------------------- feedback ---------------------------------
  addFeedback(input: { rating: number; category: Feedback['category']; review: string; name: string }): Feedback {
    this.feedbackSeq += 1;
    const f: Feedback = {
      id: `FDB-${String(this.feedbackSeq).padStart(4, '0')}`,
      rating: input.rating,
      category: input.category,
      review: input.review,
      name: input.name || 'Anonymous',
      created_at: new Date().toISOString()
    };
    this.feedback.unshift(f);
    this.feedback = this.feedback.slice(0, 500);
    this.save();
    return f;
  }

  feedbackSummary() {
    const count = this.feedback.length;
    const avg = count ? this.feedback.reduce((s, f) => s + f.rating, 0) / count : 0;
    const distribution = [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: this.feedback.filter((f) => f.rating === star).length
    }));
    const categories = Array.from(new Set(this.feedback.map((f) => f.category))).map((category) => {
      const list = this.feedback.filter((f) => f.category === category);
      return {
        category,
        count: list.length,
        average: Math.round((list.reduce((s, f) => s + f.rating, 0) / list.length) * 10) / 10
      };
    });
    return { count, average: Math.round(avg * 10) / 10, distribution, categories };
  }

  // -------------------------------- overview ---------------------------------
  getOverview(hazards: Hazard[]) {
    const items = this.getMaintenanceItems(hazards);
    const activeItems = items.filter((i) => {
      if (i.kind !== 'Pothole') return true;
      const h = hazards.find((x) => x.id === i.asset_id);
      return h ? h.status !== 'Resolved' && h.status !== 'Expired' : true;
    });
    const bucket = (b: MaintenanceItem['month_bucket']) => activeItems.filter((i) => i.month_bucket === b);
    const zones = Array.from(new Set(activeItems.map((i) => i.zone))).map((zone) => {
      const list = activeItems.filter((i) => i.zone === zone);
      return {
        zone,
        leaking_drains: list.filter((i) => i.kind === 'Drainage' && i.is_problem).length,
        potholes: list.filter((i) => i.kind === 'Pothole' && i.is_problem).length,
        overdue: list.filter((i) => i.cycle_status === 'Overdue').length,
        total: list.length
      };
    }).sort((a, b) => b.leaking_drains + b.potholes + b.overdue - (a.leaking_drains + a.potholes + a.overdue));

    const openComplaints = this.complaints.filter((c) => c.status !== 'Resolved' && c.status !== 'Rejected');
    return {
      cycle_days: CYCLE_DAYS,
      today: todayStr(),
      kpis: {
        leaking_drains: this.drainage.filter((d) => d.condition === 'Leaking').length,
        blocked_or_overflowing: this.drainage.filter((d) => d.condition === 'Blocked' || d.condition === 'Overflowing').length,
        problem_potholes: activeItems.filter((i) => i.kind === 'Pothole' && i.is_problem).length,
        overdue: activeItems.filter((i) => i.cycle_status === 'Overdue').length,
        due_soon: activeItems.filter((i) => i.cycle_status === 'Due Soon').length,
        open_complaints: openComplaints.length,
        avg_rating: this.feedbackSummary().average,
        total_assets: activeItems.length
      },
      month_buckets: {
        overdue: bucket('Overdue').length,
        month1: bucket('Month 1').length,
        month2: bucket('Month 2').length,
        month3: bucket('Month 3').length
      },
      zones
    };
  }
}

export const municipalStore = new MunicipalStore();

export type HazardStatus = 'Active' | 'Aging' | 'Expired' | 'Resolved';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type IssueType = 'Pothole' | 'Waterlogging' | 'Water-filled pothole' | 'Road damage' | 'Road closure';
export type WeatherCondition = 'Normal Weather' | 'Moderate Rain' | 'Heavy Rain' | 'Severe Waterlogging';
export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'citizen' | 'field_inspector' | 'admin';
  created_at: string;
}

export interface Hazard {
  id: string;
  location_name: string;
  latitude: number;
  longitude: number;
  depth_cm: number;
  diameter_cm: number;
  water_level_cm: number;
  water_coverage_pct: number;
  rainfall_mmh: number;
  road_name: string;
  road_type: 'Arterial Highway' | 'Major City Road' | 'Suburban Street' | 'Residential Lane';
  traffic_density: 'High' | 'Medium' | 'Low';
  historical_waterlog_freq: number; // 0 to 10
  status: HazardStatus;
  detection_source: 'Ultrasonic + Water IoT Sensor' | 'Smartphone Vision AI' | 'Citizen Report' | 'Municipal Survey' | 'Multi-Sensor Fusion';
  device_id?: string;
  risk_score: number; // 0 to 100
  risk_level: RiskLevel;
  confidence_score: number; // 0 to 100
  risk_explanation: string;
  recommended_action: string;
  confirmations_count: number;
  disputes_count: number;
  is_water_filled: boolean;
  image_url?: string;
  created_at: string;
  updated_at: string;
}

export interface SensorData {
  id: string;
  device_id: string;
  latitude: number;
  longitude: number;
  water_level: number;
  pothole_depth: number;
  pothole_depth_cm?: number;
  rainfall: number;
  temperature?: number;
  battery_pct?: number;
  timestamp: string;
  // Extended sensor properties
  ultrasonic_distance_cm?: number;
  baseline_height_cm?: number;
  water_level_cm?: number;
  rain_detected?: boolean;
  rain_intensity_mmh?: number;
  analog_water_value?: number;
  rain_analog_raw?: number;
  wifi_rssi_dbm?: number;
  is_water_filled?: boolean;
  location_name?: string;
}

export interface ESP32TelemetryRecord {
  id: string;
  device_id: string;
  location_name?: string;
  latitude: number;
  longitude: number;
  
  // Ultrasonic Sensor (e.g. HC-SR04 / JSN-SR04T)
  ultrasonic_distance_cm: number;
  baseline_height_cm: number;
  pothole_depth_cm: number;
  
  // Water-Level Sensor (e.g. Submersible Probe / Capacitive Depth Sensor)
  water_level_cm: number;
  analog_water_value?: number;
  is_water_filled: boolean;
  concealment_pct: number;
  
  // Rain Sensor (e.g. FC-37 / Optical / Tipping Gauge)
  rain_detected: boolean;
  rain_intensity_mmh: number;
  rain_analog_raw?: number;
  rain_status: 'Dry' | 'Light Drizzle' | 'Moderate Rain' | 'Heavy Downpour';
  
  // Node Telemetry Health
  temperature_c?: number;
  humidity_pct?: number;
  battery_pct?: number;
  battery_voltage?: number;
  wifi_rssi_dbm?: number;
  uptime_seconds?: number;
  
  // Computed Risk & Safe Travel Guidance
  computed_risk_score: number;
  computed_risk_level: 'LOW' | 'MEDIUM' | 'HIGH';
  safe_speed_two_wheeler_kmh: number;
  safe_speed_car_kmh: number;
  hazard_id?: string;
  
  saved_to_disk: boolean;
  storage_file: string;
  timestamp: string;
}

export interface ESP32Node {
  device_id: string;
  node_name: string;
  road_name: string;
  latitude: number;
  longitude: number;
  status: 'Online' | 'Active Ping' | 'Standby';
  battery_pct: number;
  wifi_rssi_dbm: number;
  last_seen: string;
  latest_telemetry?: ESP32TelemetryRecord;
}

export interface WeatherForecastHour {
  time: string;
  temperature_c: number;
  precipitation_mm: number;
  weather_code: number;
  condition: string;
}

export interface WeatherData {
  id: string;
  condition: WeatherCondition;
  rainfall_mmh: number;
  temperature_c: number;
  humidity_pct: number;
  wind_speed_kmh: number;
  apparent_temperature_c?: number;
  weather_code?: number;
  is_live: boolean;
  source: string;
  attribution: string;
  location_name?: string;
  latitude: number;
  longitude: number;
  updated_at: string;
  forecast_hourly?: WeatherForecastHour[];
}

export interface Report {
  id: string;
  report_id: string; // e.g. REP-2026-0412
  user_id?: string;
  latitude: number;
  longitude: number;
  location_name: string;
  issue_type: IssueType;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  image_url?: string;
  description: string;
  status: 'Pending Review' | 'Verified' | 'Resolved' | 'Rejected';
  created_at: string;
}

export interface RouteOption {
  id: 'safest' | 'balanced' | 'fastest' | 'heavy';
  name: string;
  subtitle: string;
  distance_km: number;
  eta_mins: number;
  hazards_count: number;
  max_risk: RiskLevel;
  max_risk_score: number;
  safety_score: number; // 0 - 100
  composite_score?: number; // Multi-criteria decision score 0-100
  recommendation_reason?: string;
  routing_source?: 'osrm' | 'fallback';
  path_coordinates: [number, number][]; // [lat, lng] array
  hazards_on_route: Hazard[];
  route_summary: string;
  is_recommended?: boolean;
  // Heavy-vehicle corridor option (route the passenger is advised to AVOID)
  avoid?: boolean;
  avoid_reasons?: string[];
  corridor_id?: string;
  corridor_name?: string;
  heavy_vehicle_share_pct?: number;
  daily_heavy_vehicles?: number;
  pavement_stress_index?: number;
  leaking_drains_nearby?: number;
}

export interface DynamicRerouteEvent {
  active: boolean;
  alert_title: string;
  hazard_ahead_name: string;
  distance_ahead_m: number;
  old_route_id: string;
  new_route_id: string;
  explanation: string;
  timestamp: string;
}

export interface MaintenanceRecord {
  id: string;
  hazard_id: string;
  location_name: string;
  priority: PriorityLevel;
  priority_score: number;
  authority_assigned: string;
  estimated_cost_inr: number;
  repair_deadline: string;
  status: 'Open' | 'Scheduled' | 'In Progress' | 'Completed';
  rationale: string;
  updated_at: string;
}

export interface HazardVerification {
  id: string;
  hazard_id: string;
  user_name: string;
  vote_type: 'confirm' | 'incorrect' | 'resolved';
  comment?: string;
  timestamp: string;
}

export interface AnalyticsData {
  totalPotholes: number;
  activeHazards: number;
  waterfilledCount: number;
  highRiskCount: number;
  resolvedCount: number;
  avgConfidence: number;
  hazardsByRoadType: { name: string; count: number; highRisk: number }[];
  rainfallRiskCorrelation: { rainfall: number; avgRisk: number; condition: string }[];
  issueTypeDistribution: { name: string; count: number }[];
  statusBreakdown: { status: string; count: number }[];
}

export interface PlaceResult {
  id: string;
  name: string;
  display_name: string;
  category: 'Tech Park' | 'Transit Hub' | 'Landmark' | 'Commercial' | 'Hospital' | 'Intersection' | 'Locality';
  lat: number;
  lng: number;
  nearby_hazards_count: number;
  high_risk_hazards_count: number;
  submerged_hazards_count: number;
  corridor_safety: 'Clear & Safe' | 'Moderate Caution' | 'Hazardous Submerged Area';
  source: 'curated' | 'osm';
}

// ============================================================================
// Municipality & Worker Dashboard Types
// ============================================================================

export type WorkCategory =
  | 'Pothole Filling'
  | 'Road Repair'
  | 'Water Drainage'
  | 'Road Inspection'
  | 'Temporary Safety Measures';

export type ComplaintStatus =
  | 'Registered'
  | 'Acknowledged'
  | 'In Progress'
  | 'Completed'
  | 'Forwarded to Municipality'
  | 'Crew Assigned'
  | 'Resolved'
  | 'Rejected';

export type ComplaintPriority = 'Low' | 'Medium' | 'High' | 'Critical';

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

export interface ComplaintTimelineEntry {
  status: ComplaintStatus;
  at: string;
  note: string;
}

export interface Complaint {
  id: string; // e.g. CMP-2026-0001
  type: string;
  category: WorkCategory;
  priority: ComplaintPriority;
  latitude: number;
  longitude: number;
  location_name: string;
  description: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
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



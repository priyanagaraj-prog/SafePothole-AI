import fs from 'fs';
import path from 'path';
import {
  Hazard,
  SensorData,
  ESP32TelemetryRecord,
  ESP32Node,
  WeatherData,
  Report,
  MaintenanceRecord,
  HazardVerification,
  User,
  AnalyticsData
} from '../src/types.ts';
import { calculateRisk, reassessHazard } from './riskEngine.ts';
import { generateMaintenanceRecord } from './maintenanceEngine.ts';

const DATA_DIR = path.join(process.cwd(), 'data');
const TELEMETRY_FILE = path.join(DATA_DIR, 'iot_telemetry_logs.json');
const HAZARDS_FILE = path.join(DATA_DIR, 'hazards.json');
const NODES_FILE = path.join(DATA_DIR, 'esp32_nodes.json');

export class DatabaseStore {
  users: User[] = [];
  hazards: Hazard[] = [];
  sensorData: SensorData[] = [];
  esp32Telemetry: ESP32TelemetryRecord[] = [];
  esp32Nodes: ESP32Node[] = [];
  weather: WeatherData = {
    id: 'weather-01',
    condition: 'Moderate Rain',
    rainfall_mmh: 18.5,
    temperature_c: 27.2,
    humidity_pct: 88,
    wind_speed_kmh: 21,
    apparent_temperature_c: 30.5,
    is_live: false,
    source: 'SafePothole AI Baseline',
    attribution: 'Weather data powered by Open-Meteo.com (CC BY 4.0)',
    latitude: 13.0400,
    longitude: 80.2400,
    updated_at: new Date().toISOString()
  };
  reports: Report[] = [];
  verifications: HazardVerification[] = [];
  routeHistory: any[] = [];

  constructor() {
    this.ensureDataDir();
    this.seedInitialData();
    this.loadFromDisk();
  }

  ensureDataDir() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
    } catch (err) {
      console.error('Failed to ensure data dir:', err);
    }
  }

  saveTelemetryToDisk() {
    try {
      this.ensureDataDir();
      fs.writeFileSync(TELEMETRY_FILE, JSON.stringify(this.esp32Telemetry, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving telemetry to disk:', err);
    }
  }

  saveHazardsToDisk() {
    try {
      this.ensureDataDir();
      fs.writeFileSync(HAZARDS_FILE, JSON.stringify(this.hazards, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving hazards to disk:', err);
    }
  }

  saveNodesToDisk() {
    try {
      this.ensureDataDir();
      fs.writeFileSync(NODES_FILE, JSON.stringify(this.esp32Nodes, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error saving nodes to disk:', err);
    }
  }

  loadFromDisk() {
    try {
      if (fs.existsSync(TELEMETRY_FILE)) {
        const raw = fs.readFileSync(TELEMETRY_FILE, 'utf-8').trim();
        if (raw.length > 0) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.esp32Telemetry = parsed;
          }
        } else {
          this.saveTelemetryToDisk();
        }
      } else {
        this.saveTelemetryToDisk();
      }

      if (fs.existsSync(HAZARDS_FILE)) {
        const raw = fs.readFileSync(HAZARDS_FILE, 'utf-8').trim();
        if (raw.length > 0) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.hazards = parsed;
          }
        } else {
          this.saveHazardsToDisk();
        }
      } else {
        this.saveHazardsToDisk();
      }

      if (fs.existsSync(NODES_FILE)) {
        const raw = fs.readFileSync(NODES_FILE, 'utf-8').trim();
        if (raw.length > 0) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.esp32Nodes = parsed;
          }
        } else {
          this.saveNodesToDisk();
        }
      } else {
        this.saveNodesToDisk();
      }
    } catch (err) {
      console.error('Error loading data from disk:', err);
    }
  }

  seedInitialData() {
    // 1. Initial users
    this.users = [
      { id: 'usr-01', name: 'Citizen Reporter', email: 'citizen@roadsafety.org', role: 'citizen', created_at: new Date().toISOString() },
      { id: 'usr-02', name: 'Inspector Murugan', email: 'murugan.gcc@gov.in', role: 'field_inspector', created_at: new Date().toISOString() },
      { id: 'usr-03', name: 'City Admin', email: 'admin@roadsafety.org', role: 'admin', created_at: new Date().toISOString() }
    ];

    // 2. Realistic seed hazards located across a live metropolitan road network (Chennai corridor: Anna Salai / Guindy / OMR / Velachery)
    // Coordinates around 12.98 ~ 13.08 N, 80.20 ~ 80.27 E
    const seedRaw: Partial<Hazard>[] = [
      {
        id: 'HAZ-101',
        location_name: 'Anna Salai near Thousand Lights Flyover',
        latitude: 13.0585,
        longitude: 80.2520,
        depth_cm: 14.5,
        diameter_cm: 72,
        water_level_cm: 8.2,
        water_coverage_pct: 85,
        rainfall_mmh: 18.5,
        road_name: 'Anna Salai (Arterial)',
        road_type: 'Arterial Highway',
        traffic_density: 'High',
        historical_waterlog_freq: 8,
        status: 'Active',
        detection_source: 'Ultrasonic + Water IoT Sensor',
        device_id: 'ESP32-NODE-01',
        confirmations_count: 14,
        disputes_count: 1,
        is_water_filled: true,
        image_url: 'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=600&auto=format&fit=crop&q=80',
        created_at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 15 * 60 * 1000).toISOString()
      },
      {
        id: 'HAZ-102',
        location_name: 'OMR Expressway Service Road, Taramani Junction',
        latitude: 12.9863,
        longitude: 80.2432,
        depth_cm: 16.0,
        diameter_cm: 95,
        water_level_cm: 11.5,
        water_coverage_pct: 95,
        rainfall_mmh: 22.0,
        road_name: 'Old Mahabalipuram Rd (OMR)',
        road_type: 'Arterial Highway',
        traffic_density: 'High',
        historical_waterlog_freq: 9,
        status: 'Active',
        detection_source: 'Multi-Sensor Fusion',
        device_id: 'ESP32-NODE-02',
        confirmations_count: 26,
        disputes_count: 0,
        is_water_filled: true,
        image_url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=600&auto=format&fit=crop&q=80',
        created_at: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 22 * 60 * 1000).toISOString()
      },
      {
        id: 'HAZ-103',
        location_name: 'Velachery Main Road, Near Lake Bypass',
        latitude: 12.9785,
        longitude: 80.2185,
        depth_cm: 18.5,
        diameter_cm: 110,
        water_level_cm: 14.0,
        water_coverage_pct: 100,
        rainfall_mmh: 24.5,
        road_name: 'Velachery Main Rd',
        road_type: 'Major City Road',
        traffic_density: 'High',
        historical_waterlog_freq: 10,
        status: 'Active',
        detection_source: 'Ultrasonic + Water IoT Sensor',
        device_id: 'ESP32-NODE-04',
        confirmations_count: 38,
        disputes_count: 1,
        is_water_filled: true,
        created_at: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 5 * 60 * 1000).toISOString()
      },
      {
        id: 'HAZ-104',
        location_name: 'GST Road, Guindy Industrial Estate Exit',
        latitude: 13.0067,
        longitude: 80.2082,
        depth_cm: 8.0,
        diameter_cm: 45,
        water_level_cm: 3.5,
        water_coverage_pct: 40,
        rainfall_mmh: 18.5,
        road_name: 'Grand Southern Trunk Rd',
        road_type: 'Arterial Highway',
        traffic_density: 'High',
        historical_waterlog_freq: 5,
        status: 'Active',
        detection_source: 'Smartphone Vision AI',
        confirmations_count: 7,
        disputes_count: 0,
        is_water_filled: true,
        created_at: new Date(Date.now() - 14 * 3600 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 35 * 60 * 1000).toISOString()
      },
      {
        id: 'HAZ-105',
        location_name: 'Pondy Bazaar, T. Nagar Shopping Avenue',
        latitude: 13.0418,
        longitude: 80.2341,
        depth_cm: 5.5,
        diameter_cm: 35,
        water_level_cm: 1.0,
        water_coverage_pct: 20,
        rainfall_mmh: 18.5,
        road_name: 'Sir Theagaraya Rd',
        road_type: 'Major City Road',
        traffic_density: 'Medium',
        historical_waterlog_freq: 3,
        status: 'Active',
        detection_source: 'Citizen Report',
        confirmations_count: 4,
        disputes_count: 0,
        is_water_filled: false,
        created_at: new Date(Date.now() - 20 * 3600 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
      },
      {
        id: 'HAZ-106',
        location_name: 'Gandhi Mandapam Road, Kotturpuram',
        latitude: 13.0135,
        longitude: 80.2389,
        depth_cm: 7.2,
        diameter_cm: 50,
        water_level_cm: 2.0,
        water_coverage_pct: 35,
        rainfall_mmh: 18.5,
        road_name: 'Gandhi Mandapam Rd',
        road_type: 'Major City Road',
        traffic_density: 'Medium',
        historical_waterlog_freq: 4,
        status: 'Aging', // Older report demonstration
        detection_source: 'Citizen Report',
        confirmations_count: 2,
        disputes_count: 1,
        is_water_filled: true,
        created_at: new Date(Date.now() - 36 * 3600 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 30 * 3600 * 1000).toISOString()
      },
      {
        id: 'HAZ-107',
        location_name: 'Sardar Patel Road, Near IIT Madras Gate',
        latitude: 13.0031,
        longitude: 80.2338,
        depth_cm: 4.0,
        diameter_cm: 25,
        water_level_cm: 0.0,
        water_coverage_pct: 0,
        rainfall_mmh: 18.5,
        road_name: 'Sardar Patel Rd',
        road_type: 'Arterial Highway',
        traffic_density: 'High',
        historical_waterlog_freq: 2,
        status: 'Resolved', // Repaired demonstration
        detection_source: 'Municipal Survey',
        confirmations_count: 12,
        disputes_count: 0,
        is_water_filled: false,
        created_at: new Date(Date.now() - 96 * 3600 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString()
      }
    ];

    this.hazards = seedRaw.map((raw) => {
      const pred = calculateRisk({
        pothole_depth_cm: raw.depth_cm || 10,
        water_level_cm: raw.water_level_cm || 0,
        rainfall_mmh: raw.rainfall_mmh || 18.5,
        historical_freq_score: raw.historical_waterlog_freq,
        traffic_density: raw.traffic_density,
        confirmations_count: raw.confirmations_count,
        disputes_count: raw.disputes_count,
        detection_source: raw.detection_source,
        last_updated_at: raw.updated_at,
        status: raw.status
      });

      return {
        id: raw.id!,
        location_name: raw.location_name!,
        latitude: raw.latitude!,
        longitude: raw.longitude!,
        depth_cm: raw.depth_cm!,
        diameter_cm: raw.diameter_cm || 50,
        water_level_cm: raw.water_level_cm!,
        water_coverage_pct: raw.water_coverage_pct || 50,
        rainfall_mmh: raw.rainfall_mmh!,
        road_name: raw.road_name!,
        road_type: raw.road_type!,
        traffic_density: raw.traffic_density!,
        historical_waterlog_freq: raw.historical_waterlog_freq!,
        status: pred.status,
        detection_source: raw.detection_source!,
        device_id: raw.device_id,
        risk_score: pred.risk_score,
        risk_level: pred.risk_level,
        confidence_score: pred.confidence_score,
        risk_explanation: pred.risk_explanation,
        recommended_action: pred.recommended_action,
        confirmations_count: raw.confirmations_count || 0,
        disputes_count: raw.disputes_count || 0,
        is_water_filled: (raw.water_level_cm || 0) > 1.5,
        image_url: raw.image_url,
        created_at: raw.created_at!,
        updated_at: raw.updated_at!
      } as Hazard;
    });

    // 3. Seed sensor feeds
    this.sensorData = [
      {
        id: 'SNS-001',
        device_id: 'ESP32-NODE-01',
        latitude: 13.0585,
        longitude: 80.2520,
        water_level: 8.2,
        pothole_depth: 14.5,
        rainfall: 18.5,
        temperature: 26.8,
        battery_pct: 92,
        timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString()
      },
      {
        id: 'SNS-002',
        device_id: 'ESP32-NODE-02',
        latitude: 12.9863,
        longitude: 80.2432,
        water_level: 11.5,
        pothole_depth: 16.0,
        rainfall: 22.0,
        temperature: 26.5,
        battery_pct: 87,
        timestamp: new Date(Date.now() - 22 * 60 * 1000).toISOString()
      },
      {
        id: 'SNS-003',
        device_id: 'ESP32-NODE-04',
        latitude: 12.9785,
        longitude: 80.2185,
        water_level: 14.0,
        pothole_depth: 18.5,
        rainfall: 24.5,
        temperature: 26.1,
        battery_pct: 79,
        timestamp: new Date(Date.now() - 5 * 60 * 1000).toISOString()
      }
    ];

    // 4. Seed user reports
    this.reports = [
      {
        id: 'rep-01',
        report_id: 'REP-2026-1049',
        user_id: 'usr-01',
        latitude: 13.0585,
        longitude: 80.2520,
        location_name: 'Anna Salai near Thousand Lights',
        issue_type: 'Water-filled pothole',
        severity: 'High',
        description: 'Large sunken pothole completely filled with murky rain water. Multiple bikes swerving dangerously.',
        status: 'Verified',
        created_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString()
      },
      {
        id: 'rep-02',
        report_id: 'REP-2026-1052',
        user_id: 'usr-01',
        latitude: 12.9863,
        longitude: 80.2432,
        location_name: 'OMR Taramani Signal',
        issue_type: 'Waterlogging',
        severity: 'Critical',
        description: 'Over 10cm standing water on bus bay lane hiding jagged trench.',
        status: 'Verified',
        created_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
      }
    ];

    // 5. Seed deployed ESP32 Nodes with Ultrasonic, Water-Level, and Rain Sensor modules
    this.esp32Nodes = [
      {
        device_id: 'ESP32-NODE-OMR-01',
        node_name: 'OMR Tech Corridor Node 01',
        road_name: 'Old Mahabalipuram Road (Kandanchavadi)',
        latitude: 12.9690,
        longitude: 80.2440,
        status: 'Online',
        battery_pct: 94,
        wifi_rssi_dbm: -62,
        last_seen: new Date(Date.now() - 14 * 1000).toISOString()
      },
      {
        device_id: 'ESP32-NODE-VEL-04',
        node_name: 'Velachery Bypass Inundation Node 04',
        road_name: 'Velachery 100ft Bypass Road',
        latitude: 12.9810,
        longitude: 80.2200,
        status: 'Online',
        battery_pct: 88,
        wifi_rssi_dbm: -68,
        last_seen: new Date(Date.now() - 42 * 1000).toISOString()
      },
      {
        device_id: 'ESP32-NODE-GND-02',
        node_name: 'Guindy Kathipara Underpass Node 02',
        road_name: 'Guindy Kathipara Underpass Link',
        latitude: 13.0070,
        longitude: 80.2090,
        status: 'Online',
        battery_pct: 91,
        wifi_rssi_dbm: -58,
        last_seen: new Date(Date.now() - 29 * 1000).toISOString()
      },
      {
        device_id: 'ESP32-NODE-ANN-07',
        node_name: 'Anna Salai Arterial Node 07',
        road_name: 'Anna Salai Near Gemini Flyover',
        latitude: 13.0510,
        longitude: 80.2505,
        status: 'Online',
        battery_pct: 82,
        wifi_rssi_dbm: -71,
        last_seen: new Date(Date.now() - 58 * 1000).toISOString()
      }
    ];

    // 6. Seed initial ESP32 Telemetry records
    this.esp32Telemetry = [
      {
        id: 'ESP32-LOG-SEED-1',
        device_id: 'ESP32-NODE-OMR-01',
        location_name: 'Old Mahabalipuram Road (Kandanchavadi)',
        latitude: 12.9690,
        longitude: 80.2440,
        ultrasonic_distance_cm: 41.5,
        baseline_height_cm: 25.0,
        pothole_depth_cm: 16.5,
        water_level_cm: 12.0,
        analog_water_value: 2460,
        is_water_filled: true,
        concealment_pct: 73,
        rain_detected: true,
        rain_intensity_mmh: 18.5,
        rain_analog_raw: 1420,
        rain_status: 'Moderate Rain',
        temperature_c: 26.8,
        humidity_pct: 88,
        battery_pct: 94,
        battery_voltage: 4.12,
        wifi_rssi_dbm: -62,
        uptime_seconds: 48200,
        computed_risk_score: 84,
        computed_risk_level: 'HIGH',
        safe_speed_two_wheeler_kmh: 12,
        safe_speed_car_kmh: 20,
        saved_to_disk: true,
        storage_file: 'data/iot_telemetry_logs.json',
        timestamp: new Date(Date.now() - 14 * 1000).toISOString()
      },
      {
        id: 'ESP32-LOG-SEED-2',
        device_id: 'ESP32-NODE-VEL-04',
        location_name: 'Velachery 100ft Bypass Road',
        latitude: 12.9810,
        longitude: 80.2200,
        ultrasonic_distance_cm: 43.0,
        baseline_height_cm: 25.0,
        pothole_depth_cm: 18.0,
        water_level_cm: 15.5,
        analog_water_value: 3180,
        is_water_filled: true,
        concealment_pct: 86,
        rain_detected: true,
        rain_intensity_mmh: 24.5,
        rain_analog_raw: 980,
        rain_status: 'Moderate Rain',
        temperature_c: 26.4,
        humidity_pct: 92,
        battery_pct: 88,
        battery_voltage: 4.02,
        wifi_rssi_dbm: -68,
        uptime_seconds: 91400,
        computed_risk_score: 91,
        computed_risk_level: 'HIGH',
        safe_speed_two_wheeler_kmh: 10,
        safe_speed_car_kmh: 18,
        saved_to_disk: true,
        storage_file: 'data/iot_telemetry_logs.json',
        timestamp: new Date(Date.now() - 42 * 1000).toISOString()
      },
      {
        id: 'ESP32-LOG-SEED-3',
        device_id: 'ESP32-NODE-GND-02',
        location_name: 'Guindy Kathipara Underpass Link',
        latitude: 13.0070,
        longitude: 80.2090,
        ultrasonic_distance_cm: 39.2,
        baseline_height_cm: 25.0,
        pothole_depth_cm: 14.2,
        water_level_cm: 8.5,
        analog_water_value: 1740,
        is_water_filled: true,
        concealment_pct: 60,
        rain_detected: true,
        rain_intensity_mmh: 18.5,
        rain_analog_raw: 1420,
        rain_status: 'Moderate Rain',
        temperature_c: 27.0,
        humidity_pct: 86,
        battery_pct: 91,
        battery_voltage: 4.08,
        wifi_rssi_dbm: -58,
        uptime_seconds: 124000,
        computed_risk_score: 76,
        computed_risk_level: 'HIGH',
        safe_speed_two_wheeler_kmh: 15,
        safe_speed_car_kmh: 22,
        saved_to_disk: true,
        storage_file: 'data/iot_telemetry_logs.json',
        timestamp: new Date(Date.now() - 29 * 1000).toISOString()
      },
      {
        id: 'ESP32-LOG-SEED-4',
        device_id: 'ESP32-NODE-ANN-07',
        location_name: 'Anna Salai Near Gemini Flyover',
        latitude: 13.0510,
        longitude: 80.2505,
        ultrasonic_distance_cm: 37.0,
        baseline_height_cm: 25.0,
        pothole_depth_cm: 12.0,
        water_level_cm: 5.0,
        analog_water_value: 1020,
        is_water_filled: true,
        concealment_pct: 42,
        rain_detected: true,
        rain_intensity_mmh: 18.5,
        rain_analog_raw: 1420,
        rain_status: 'Moderate Rain',
        temperature_c: 27.2,
        humidity_pct: 85,
        battery_pct: 82,
        battery_voltage: 3.96,
        wifi_rssi_dbm: -71,
        uptime_seconds: 64000,
        computed_risk_score: 64,
        computed_risk_level: 'MEDIUM',
        safe_speed_two_wheeler_kmh: 20,
        safe_speed_car_kmh: 28,
        saved_to_disk: true,
        storage_file: 'data/iot_telemetry_logs.json',
        timestamp: new Date(Date.now() - 58 * 1000).toISOString()
      }
    ];

    // Link latest telemetry to seed nodes
    this.esp32Nodes.forEach((node) => {
      node.latest_telemetry = this.esp32Telemetry.find(t => t.device_id === node.device_id);
    });
  }

  getAllHazards(): Hazard[] {
    return this.hazards;
  }

  getHazardById(id: string): Hazard | undefined {
    return this.hazards.find(h => h.id === id);
  }

  addReport(reportData: Partial<Report>): { report: Report; hazard: Hazard } {
    const reportId = `REP-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();

    const report: Report = {
      id: `rep-${Date.now()}`,
      report_id: reportId,
      user_id: reportData.user_id || 'usr-01',
      latitude: reportData.latitude || 13.0300,
      longitude: reportData.longitude || 80.2400,
      location_name: reportData.location_name || 'Reported Location',
      issue_type: reportData.issue_type || 'Water-filled pothole',
      severity: reportData.severity || 'High',
      image_url: reportData.image_url,
      description: reportData.description || 'User submitted roadway hazard',
      status: 'Verified',
      created_at: now
    };

    this.reports.unshift(report);

    // Auto-create or merge into live hazards table
    const depth = report.severity === 'Critical' ? 17 : report.severity === 'High' ? 13 : report.severity === 'Medium' ? 7 : 4;
    const water = report.issue_type.includes('water') || report.issue_type === 'Waterlogging' ? Math.round(depth * 0.7) : 0;

    const riskResult = calculateRisk({
      pothole_depth_cm: depth,
      water_level_cm: water,
      rainfall_mmh: this.weather.rainfall_mmh,
      traffic_density: 'High',
      historical_freq_score: 6,
      confirmations_count: 1,
      detection_source: 'Citizen Report'
    });

    const hazard: Hazard = {
      id: `HAZ-${Math.floor(200 + Math.random() * 800)}`,
      location_name: report.location_name,
      latitude: report.latitude,
      longitude: report.longitude,
      depth_cm: depth,
      diameter_cm: 55,
      water_level_cm: water,
      water_coverage_pct: water > 0 ? 80 : 0,
      rainfall_mmh: this.weather.rainfall_mmh,
      road_name: report.location_name,
      road_type: 'Major City Road',
      traffic_density: 'High',
      historical_waterlog_freq: 6,
      status: 'Active',
      detection_source: 'Citizen Report',
      risk_score: riskResult.risk_score,
      risk_level: riskResult.risk_level,
      confidence_score: riskResult.confidence_score,
      risk_explanation: riskResult.risk_explanation,
      recommended_action: riskResult.recommended_action,
      confirmations_count: 1,
      disputes_count: 0,
      is_water_filled: water > 1.5,
      image_url: report.image_url,
      created_at: now,
      updated_at: now
    };

    this.hazards.unshift(hazard);
    this.saveHazardsToDisk();
    return { report, hazard };
  }

  addESP32Telemetry(rawPayload: any): { telemetry: ESP32TelemetryRecord; hazard: Hazard; node: ESP32Node; storage_file: string } {
    const now = new Date().toISOString();
    const device_id = String(rawPayload.device_id || rawPayload.deviceId || rawPayload.node_id || 'ESP32-NODE-01').trim();
    const location_name = rawPayload.location_name || rawPayload.locationName || rawPayload.road_name || 'Monitored Road Corridor';
    const latitude = Number(rawPayload.latitude ?? rawPayload.lat ?? 12.9863);
    const longitude = Number(rawPayload.longitude ?? rawPayload.lng ?? rawPayload.lon ?? 80.2432);

    // 1. Ultrasonic sensor dataset (HC-SR04 / JSN-SR04T)
    const baseline_height_cm = Number(rawPayload.baseline_height_cm ?? rawPayload.baseline ?? 25.0);
    let ultrasonic_distance_cm = rawPayload.ultrasonic_distance_cm !== undefined 
      ? Number(rawPayload.ultrasonic_distance_cm) 
      : rawPayload.distance_cm !== undefined 
      ? Number(rawPayload.distance_cm)
      : undefined;

    let pothole_depth_cm = rawPayload.pothole_depth_cm !== undefined
      ? Number(rawPayload.pothole_depth_cm)
      : rawPayload.pothole_depth !== undefined
      ? Number(rawPayload.pothole_depth)
      : rawPayload.depth_cm !== undefined
      ? Number(rawPayload.depth_cm)
      : undefined;

    if (pothole_depth_cm === undefined) {
      if (ultrasonic_distance_cm !== undefined) {
        pothole_depth_cm = Math.max(0, Math.round((ultrasonic_distance_cm - baseline_height_cm) * 10) / 10);
      } else {
        pothole_depth_cm = 12.5;
        ultrasonic_distance_cm = baseline_height_cm + pothole_depth_cm;
      }
    } else if (ultrasonic_distance_cm === undefined) {
      ultrasonic_distance_cm = Math.round((baseline_height_cm + pothole_depth_cm) * 10) / 10;
    }

    // 2. Water-level sensor dataset (Submersible Probe / Capacitive Depth Sensor)
    let water_level_cm = Number(rawPayload.water_level_cm ?? rawPayload.water_level ?? rawPayload.waterDepth ?? 0);
    let analog_water_value = rawPayload.analog_water_value !== undefined 
      ? Number(rawPayload.analog_water_value)
      : rawPayload.water_analog !== undefined
      ? Number(rawPayload.water_analog)
      : Math.min(4095, Math.round((water_level_cm / 20) * 4095));

    const is_water_filled = water_level_cm > 1.5;
    const concealment_pct = pothole_depth_cm > 0 
      ? Math.min(100, Math.round((water_level_cm / pothole_depth_cm) * 100))
      : 0;

    // 3. Rain sensor dataset (FC-37 / Optical / Tipping Gauge)
    let rain_intensity_mmh = Number(rawPayload.rain_intensity_mmh ?? rawPayload.rainfall ?? rawPayload.rainfall_mmh ?? this.weather.rainfall_mmh);
    let rain_detected = rawPayload.rain_detected !== undefined
      ? Boolean(rawPayload.rain_detected)
      : rain_intensity_mmh > 0.5;

    let rain_analog_raw = rawPayload.rain_analog_raw !== undefined
      ? Number(rawPayload.rain_analog_raw)
      : rawPayload.rain_analog !== undefined
      ? Number(rawPayload.rain_analog)
      : Math.max(200, Math.round(4095 - (rain_intensity_mmh / 50) * 3500));

    let rain_status: 'Dry' | 'Light Drizzle' | 'Moderate Rain' | 'Heavy Downpour' = 'Dry';
    if (rain_intensity_mmh >= 25 || rain_analog_raw < 1200) {
      rain_status = 'Heavy Downpour';
    } else if (rain_intensity_mmh >= 10 || rain_analog_raw < 2400) {
      rain_status = 'Moderate Rain';
    } else if (rain_intensity_mmh >= 1 || rain_analog_raw < 3600) {
      rain_status = 'Light Drizzle';
    }

    // Node Telemetry health
    const temperature_c = Number(rawPayload.temperature_c ?? rawPayload.temperature ?? this.weather.temperature_c);
    const humidity_pct = Number(rawPayload.humidity_pct ?? rawPayload.humidity ?? this.weather.humidity_pct);
    const battery_pct = Math.min(100, Math.max(0, Number(rawPayload.battery_pct ?? rawPayload.battery ?? 92)));
    const battery_voltage = Number(rawPayload.battery_voltage ?? (3.3 + (battery_pct / 100) * 0.9));
    const wifi_rssi_dbm = Number(rawPayload.wifi_rssi_dbm ?? rawPayload.rssi ?? -65);
    const uptime_seconds = Number(rawPayload.uptime_seconds ?? rawPayload.uptime ?? 3600);

    // Dynamic risk computation based on the fused sensor inputs
    const riskPred = calculateRisk({
      pothole_depth_cm,
      water_level_cm,
      rainfall_mmh: rain_intensity_mmh,
      traffic_density: 'High',
      detection_source: 'Ultrasonic + Water IoT Sensor'
    });

    // Safe vehicle speed computation
    let safe_speed_two_wheeler_kmh = 30;
    let safe_speed_car_kmh = 40;
    if (riskPred.risk_level === 'HIGH' || pothole_depth_cm > 12 || water_level_cm > 8) {
      safe_speed_two_wheeler_kmh = 12;
      safe_speed_car_kmh = 20;
    } else if (riskPred.risk_level === 'MEDIUM' || pothole_depth_cm > 6) {
      safe_speed_two_wheeler_kmh = 20;
      safe_speed_car_kmh = 28;
    }

    // Match or create Road Hazard
    let matchedHazard = this.hazards.find(h => h.device_id === device_id);
    if (matchedHazard) {
      matchedHazard.depth_cm = pothole_depth_cm;
      matchedHazard.water_level_cm = water_level_cm;
      matchedHazard.water_coverage_pct = concealment_pct;
      matchedHazard.rainfall_mmh = rain_intensity_mmh;
      matchedHazard.is_water_filled = is_water_filled;
      matchedHazard.risk_score = riskPred.risk_score;
      matchedHazard.risk_level = riskPred.risk_level;
      matchedHazard.confidence_score = Math.max(matchedHazard.confidence_score, 96);
      matchedHazard.risk_explanation = `ESP32 Ultrasonic detected ${pothole_depth_cm}cm cavity; water sensor recorded ${water_level_cm}cm water (${concealment_pct}% concealment). Live rain gauge: ${rain_intensity_mmh}mm/h.`;
      matchedHazard.recommended_action = riskPred.recommended_action;
      matchedHazard.updated_at = now;
    } else {
      matchedHazard = {
        id: `HAZ-${Math.floor(200 + Math.random() * 800)}`,
        location_name: location_name || `IoT Node ${device_id}`,
        latitude,
        longitude,
        depth_cm: pothole_depth_cm,
        diameter_cm: 65,
        water_level_cm,
        water_coverage_pct: concealment_pct,
        rainfall_mmh: rain_intensity_mmh,
        road_name: location_name,
        road_type: 'Arterial Highway',
        traffic_density: 'High',
        historical_waterlog_freq: 7,
        status: 'Active',
        detection_source: 'Ultrasonic + Water IoT Sensor',
        device_id,
        risk_score: riskPred.risk_score,
        risk_level: riskPred.risk_level,
        confidence_score: 96,
        risk_explanation: `ESP32 Ultrasonic detected ${pothole_depth_cm}cm cavity; water sensor measured ${water_level_cm}cm water (${concealment_pct}% concealment). Live rain: ${rain_intensity_mmh}mm/h.`,
        recommended_action: riskPred.recommended_action,
        confirmations_count: 12,
        disputes_count: 0,
        is_water_filled,
        created_at: now,
        updated_at: now
      };
      this.hazards.unshift(matchedHazard);
    }

    // Construct persisted telemetry record
    const telemetryRecord: ESP32TelemetryRecord = {
      id: `ESP32-LOG-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      device_id,
      location_name: matchedHazard.location_name,
      latitude,
      longitude,
      ultrasonic_distance_cm,
      baseline_height_cm,
      pothole_depth_cm,
      water_level_cm,
      analog_water_value,
      is_water_filled,
      concealment_pct,
      rain_detected,
      rain_intensity_mmh,
      rain_analog_raw,
      rain_status,
      temperature_c,
      humidity_pct,
      battery_pct,
      battery_voltage: Math.round(battery_voltage * 100) / 100,
      wifi_rssi_dbm,
      uptime_seconds,
      computed_risk_score: riskPred.risk_score,
      computed_risk_level: riskPred.risk_level,
      safe_speed_two_wheeler_kmh,
      safe_speed_car_kmh,
      hazard_id: matchedHazard.id,
      saved_to_disk: true,
      storage_file: 'data/iot_telemetry_logs.json',
      timestamp: now
    };

    // Prepend to telemetry logs (capped at 500 records)
    this.esp32Telemetry.unshift(telemetryRecord);
    if (this.esp32Telemetry.length > 500) {
      this.esp32Telemetry.pop();
    }

    // Maintain legacy sensorData array
    this.sensorData.unshift({
      id: telemetryRecord.id,
      device_id,
      latitude,
      longitude,
      water_level: water_level_cm,
      pothole_depth: pothole_depth_cm,
      rainfall: rain_intensity_mmh,
      temperature: temperature_c,
      battery_pct,
      timestamp: now,
      ultrasonic_distance_cm,
      baseline_height_cm,
      water_level_cm,
      rain_detected,
      rain_intensity_mmh,
      analog_water_value,
      rain_analog_raw,
      wifi_rssi_dbm,
      is_water_filled,
      location_name: matchedHazard.location_name
    });
    if (this.sensorData.length > 500) {
      this.sensorData.pop();
    }

    // Update or register ESP32 Node
    let node = this.esp32Nodes.find(n => n.device_id === device_id);
    if (node) {
      node.status = 'Online';
      node.battery_pct = battery_pct;
      node.wifi_rssi_dbm = wifi_rssi_dbm;
      node.last_seen = now;
      node.latest_telemetry = telemetryRecord;
      if (latitude && longitude) {
        node.latitude = latitude;
        node.longitude = longitude;
      }
    } else {
      node = {
        device_id,
        node_name: `ESP32 ${device_id}`,
        road_name: matchedHazard.road_name,
        latitude,
        longitude,
        status: 'Online',
        battery_pct,
        wifi_rssi_dbm,
        last_seen: now,
        latest_telemetry: telemetryRecord
      };
      this.esp32Nodes.push(node);
    }

    // Persist immediately to server storage files
    this.saveTelemetryToDisk();
    this.saveHazardsToDisk();
    this.saveNodesToDisk();

    return {
      telemetry: telemetryRecord,
      hazard: matchedHazard,
      node,
      storage_file: TELEMETRY_FILE
    };
  }

  addSensorData(data: Partial<SensorData>): { sensor: SensorData; hazard?: Hazard } {
    // Route through unified ESP32 telemetry ingestion and save to disk
    const result = this.addESP32Telemetry({
      device_id: data.device_id,
      latitude: data.latitude,
      longitude: data.longitude,
      water_level_cm: data.water_level ?? data.water_level_cm,
      pothole_depth_cm: data.pothole_depth ?? data.pothole_depth_cm,
      ultrasonic_distance_cm: data.ultrasonic_distance_cm,
      baseline_height_cm: data.baseline_height_cm,
      rain_intensity_mmh: data.rainfall ?? data.rain_intensity_mmh,
      temperature_c: data.temperature,
      battery_pct: data.battery_pct,
      rain_detected: data.rain_detected,
      analog_water_value: data.analog_water_value,
      rain_analog_raw: data.rain_analog_raw,
      wifi_rssi_dbm: data.wifi_rssi_dbm
    });

    const legacySensor: SensorData = {
      id: result.telemetry.id,
      device_id: result.telemetry.device_id,
      latitude: result.telemetry.latitude,
      longitude: result.telemetry.longitude,
      water_level: result.telemetry.water_level_cm,
      pothole_depth: result.telemetry.pothole_depth_cm,
      rainfall: result.telemetry.rain_intensity_mmh,
      temperature: result.telemetry.temperature_c,
      battery_pct: result.telemetry.battery_pct,
      timestamp: result.telemetry.timestamp,
      ultrasonic_distance_cm: result.telemetry.ultrasonic_distance_cm,
      baseline_height_cm: result.telemetry.baseline_height_cm,
      water_level_cm: result.telemetry.water_level_cm,
      rain_detected: result.telemetry.rain_detected,
      rain_intensity_mmh: result.telemetry.rain_intensity_mmh,
      analog_water_value: result.telemetry.analog_water_value,
      rain_analog_raw: result.telemetry.rain_analog_raw,
      wifi_rssi_dbm: result.telemetry.wifi_rssi_dbm,
      is_water_filled: result.telemetry.is_water_filled,
      location_name: result.telemetry.location_name
    };

    return {
      sensor: legacySensor,
      hazard: result.hazard
    };
  }

  getESP32Telemetry(limit = 100, deviceId?: string): ESP32TelemetryRecord[] {
    let list = this.esp32Telemetry;
    if (deviceId) {
      list = list.filter(t => t.device_id.toLowerCase() === deviceId.toLowerCase());
    }
    return list.slice(0, limit);
  }

  getESP32Nodes(): ESP32Node[] {
    return this.esp32Nodes;
  }

  getESP32NodeById(deviceId: string): ESP32Node | undefined {
    return this.esp32Nodes.find(n => n.device_id.toLowerCase() === deviceId.toLowerCase());
  }

  getStorageStats() {
    return {
      data_directory: DATA_DIR,
      telemetry_file: TELEMETRY_FILE,
      hazards_file: HAZARDS_FILE,
      nodes_file: NODES_FILE,
      telemetry_records_count: this.esp32Telemetry.length,
      hazards_count: this.hazards.length,
      nodes_count: this.esp32Nodes.length,
      last_saved: new Date().toISOString()
    };
  }

  getESP32ArduinoCode(serverHost = 'YOUR_SERVER_IP_OR_DOMAIN', serverPort = 3000): string {
    return `/*
 * =========================================================================
 * AquaHole AI - ESP32 Multi-Sensor Road Safety Node Firmware
 * Sensors:
 *   1. Ultrasonic Sensor (HC-SR04 / JSN-SR04T Waterproof): Pothole Cavity Depth
 *   2. Water-Level Sensor (Capacitive / Submersible Probe): Standing Water Depth
 *   3. Rain Sensor (FC-37 / Optical Rain Gauge): Live Precipitation Rate
 * Board: ESP32 DevKit V1
 * =========================================================================
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// --- WiFi Credentials ---
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";

// --- Server Ingestion Endpoint ---
const char* SERVER_URL = "http://${serverHost}:${serverPort}/api/esp32/telemetry";

// --- Device Identifiers & Static Coordinates ---
const char* DEVICE_ID = "ESP32-NODE-OMR-01";
const char* LOCATION_NAME = "Old Mahabalipuram Road (OMR) Node";
const float LATITUDE = 12.9690;
const float LONGITUDE = 80.2440;

// --- Sensor Pin Definitions ---
// 1. Ultrasonic Sensor (HC-SR04 / JSN-SR04T)
#define TRIG_PIN 5
#define ECHO_PIN 18
const float ROAD_BASELINE_HEIGHT_CM = 25.0; // Mount height above normal flat road surface

// 2. Water-Level Sensor
#define WATER_ANALOG_PIN 34 // ADC1 pin (safe with WiFi active)
const int WATER_DRY_ADC = 200;
const int WATER_MAX_ADC = 3200;
const float WATER_MAX_DEPTH_CM = 20.0;

// 3. Rain Sensor (FC-37 / Raindrop module)
#define RAIN_ANALOG_PIN 35 // ADC1 pin (safe with WiFi active)
#define RAIN_DIGITAL_PIN 32 // LOW when water droplets detected

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\\n[INIT] Starting ESP32 Road Hazard Telemetry Node...");

  // Sensor Pin Modes
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(RAIN_DIGITAL_PIN, INPUT);

  // Connect to Wi-Fi
  Serial.printf("Connecting to WiFi: %s", WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 25) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\\n[WIFI] Connected successfully!");
    Serial.print("[WIFI] IP Address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\\n[WIFI] Warning: WiFi not connected. Node will retry in loop.");
  }
}

// Read ultrasonic sensor and return distance in cm
float readUltrasonicDistanceCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH, 30000); // 30ms timeout (~5m)
  if (duration == 0) {
    return ROAD_BASELINE_HEIGHT_CM; // Timeout fallback
  }
  float distanceCm = (duration * 0.0343) / 2.0;
  return distanceCm;
}

// Read water-level sensor and compute depth in cm
float readWaterLevelCm(int &rawAnalog) {
  rawAnalog = analogRead(WATER_ANALOG_PIN);
  if (rawAnalog <= WATER_DRY_ADC) {
    return 0.0;
  }
  float depth = ((float)(rawAnalog - WATER_DRY_ADC) / (WATER_MAX_ADC - WATER_DRY_ADC)) * WATER_MAX_DEPTH_CM;
  if (depth < 0.0) depth = 0.0;
  if (depth > WATER_MAX_DEPTH_CM) depth = WATER_MAX_DEPTH_CM;
  return depth;
}

// Read rain sensor and compute rain intensity mm/h
float readRainIntensityMmh(bool &rainDetected, int &rawAnalog) {
  rawAnalog = analogRead(RAIN_ANALOG_PIN);
  int digitalVal = digitalRead(RAIN_DIGITAL_PIN);
  rainDetected = (digitalVal == LOW) || (rawAnalog < 3500);

  // FC-37: 4095 is dry, ~1000 is heavy rain
  if (rawAnalog >= 3800) {
    return 0.0;
  }
  float intensity = ((float)(4095 - rawAnalog) / 3000.0) * 45.0; // Map to 0-45 mm/h
  if (intensity < 0.0) intensity = 0.0;
  return intensity;
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    // 1. Read Ultrasonic Sensor
    float measuredDistance = readUltrasonicDistanceCm();
    float potholeDepth = 0.0;
    if (measuredDistance > ROAD_BASELINE_HEIGHT_CM) {
      potholeDepth = measuredDistance - ROAD_BASELINE_HEIGHT_CM;
    }

    // 2. Read Water-Level Sensor
    int waterAnalogRaw = 0;
    float waterLevel = readWaterLevelCm(waterAnalogRaw);

    // 3. Read Rain Sensor
    bool rainDetected = false;
    int rainAnalogRaw = 0;
    float rainIntensity = readRainIntensityMmh(rainDetected, rainAnalogRaw);

    // 4. Node Diagnostics
    int wifiRssi = WiFi.RSSI();
    unsigned long uptime = millis() / 1000;
    int batteryPct = 94; // If connected to battery voltage divider, read ADC

    Serial.printf("[SENSOR] Ultrasonic: %.1f cm (Depth: %.1f cm) | Water: %.1f cm | Rain: %.1f mm/h\\n",
      measuredDistance, potholeDepth, waterLevel, rainIntensity);

    // 5. Serialize JSON Payload
    StaticJsonDocument<512> doc;
    doc["device_id"] = DEVICE_ID;
    doc["location_name"] = LOCATION_NAME;
    doc["latitude"] = LATITUDE;
    doc["longitude"] = LONGITUDE;

    // Ultrasonic sensor dataset
    doc["ultrasonic_distance_cm"] = measuredDistance;
    doc["baseline_height_cm"] = ROAD_BASELINE_HEIGHT_CM;
    doc["pothole_depth_cm"] = potholeDepth;

    // Water-level sensor dataset
    doc["water_level_cm"] = waterLevel;
    doc["analog_water_value"] = waterAnalogRaw;

    // Rain sensor dataset
    doc["rain_detected"] = rainDetected;
    doc["rain_intensity_mmh"] = rainIntensity;
    doc["rain_analog_raw"] = rainAnalogRaw;

    // Telemetry metadata
    doc["battery_pct"] = batteryPct;
    doc["wifi_rssi_dbm"] = wifiRssi;
    doc["uptime_seconds"] = uptime;

    String jsonPayload;
    serializeJson(doc, jsonPayload);

    // 6. Transmit HTTP POST to Server
    HTTPClient http;
    http.begin(SERVER_URL);
    http.addHeader("Content-Type", "application/json");

    int httpResponseCode = http.POST(jsonPayload);
    if (httpResponseCode > 0) {
      String response = http.getString();
      Serial.printf("[SERVER SUCCESS %d] Ingested & Saved on Server!\\n", httpResponseCode);
      Serial.println(response);
    } else {
      Serial.printf("[SERVER ERROR] Error on sending POST: %d\\n", httpResponseCode);
    }
    http.end();
  } else {
    Serial.println("[WIFI] Reconnecting...");
    WiFi.reconnect();
  }

  // Sample and send every 10 seconds
  delay(10000);
}
`;
  }

  simulateWeatherChange(newCondition: WeatherData['condition']): { weather: WeatherData; updatedHazardsCount: number } {
    let rainfall = 0;
    let humidity = 60;
    let wind = 14;

    if (newCondition === 'Severe Waterlogging') {
      rainfall = 45.0;
      humidity = 96;
      wind = 36;
    } else if (newCondition === 'Heavy Rain') {
      rainfall = 28.5;
      humidity = 92;
      wind = 28;
    } else if (newCondition === 'Moderate Rain') {
      rainfall = 14.0;
      humidity = 82;
      wind = 20;
    } else {
      rainfall = 0.0;
      humidity = 55;
      wind = 12;
    }

    this.weather = {
      id: 'weather-01',
      condition: newCondition,
      rainfall_mmh: rainfall,
      temperature_c: newCondition === 'Normal Weather' ? 31.5 : 26.0,
      humidity_pct: humidity,
      wind_speed_kmh: wind,
      apparent_temperature_c: newCondition === 'Normal Weather' ? 34.0 : 28.0,
      is_live: false,
      source: 'Simulated Weather Transition',
      attribution: 'Simulated demo state. Real-time powered by Open-Meteo.com (CC BY 4.0)',
      latitude: 13.0400,
      longitude: 80.2400,
      updated_at: new Date().toISOString()
    };

    // Recalculate all active & aging hazards dynamically
    let count = 0;
    this.hazards = this.hazards.map((h) => {
      if (h.status === 'Resolved') return h;
      count++;
      return reassessHazard(h, rainfall, newCondition);
    });

    return { weather: this.weather, updatedHazardsCount: count };
  }

  updateLiveWeather(weatherData: WeatherData): { weather: WeatherData; updatedHazardsCount: number } {
    this.weather = weatherData;
    let count = 0;
    this.hazards = this.hazards.map((h) => {
      if (h.status === 'Resolved') return h;
      count++;
      return reassessHazard(h, weatherData.rainfall_mmh, weatherData.condition, true);
    });
    return { weather: this.weather, updatedHazardsCount: count };
  }

  verifyHazard(hazardId: string, voteType: 'confirm' | 'incorrect' | 'resolved', userName = 'Citizen'): Hazard | null {
    const hazard = this.hazards.find(h => h.id === hazardId);
    if (!hazard) return null;

    if (voteType === 'confirm') {
      hazard.confirmations_count += 1;
      hazard.confidence_score = Math.min(99, hazard.confidence_score + 4);
    } else if (voteType === 'incorrect') {
      hazard.disputes_count += 1;
      hazard.confidence_score = Math.max(20, hazard.confidence_score - 8);
    } else if (voteType === 'resolved') {
      hazard.status = 'Resolved';
      hazard.water_level_cm = 0;
      hazard.risk_score = 5;
      hazard.risk_level = 'LOW';
      hazard.risk_explanation = 'Marked resolved by community verification & municipal crew inspection.';
    }

    hazard.updated_at = new Date().toISOString();

    this.verifications.unshift({
      id: `ver-${Date.now()}`,
      hazard_id: hazardId,
      user_name: userName,
      vote_type: voteType,
      timestamp: new Date().toISOString()
    });

    return hazard;
  }

  updateHazardStatus(hazardId: string, status: Hazard['status']): Hazard | null {
    const hazard = this.hazards.find(h => h.id === hazardId);
    if (!hazard) return null;
    hazard.status = status;
    hazard.updated_at = new Date().toISOString();
    if (status === 'Resolved') {
      hazard.risk_score = 5;
      hazard.risk_level = 'LOW';
    }
    return hazard;
  }

  getMaintenanceRecords(): MaintenanceRecord[] {
    return this.hazards.map(h => generateMaintenanceRecord(h));
  }

  getAnalytics(): AnalyticsData {
    const total = this.hazards.length;
    const active = this.hazards.filter(h => h.status === 'Active').length;
    const waterfilled = this.hazards.filter(h => h.is_water_filled && h.status !== 'Resolved').length;
    const highRisk = this.hazards.filter(h => h.risk_level === 'HIGH' && h.status !== 'Resolved').length;
    const resolved = this.hazards.filter(h => h.status === 'Resolved').length;
    const avgConfidence = Math.round(this.hazards.reduce((acc, h) => acc + h.confidence_score, 0) / (total || 1));

    // Group by road type
    const roadMap: Record<string, { count: number; highRisk: number }> = {};
    for (const h of this.hazards) {
      if (!roadMap[h.road_type]) roadMap[h.road_type] = { count: 0, highRisk: 0 };
      roadMap[h.road_type].count++;
      if (h.risk_level === 'HIGH') roadMap[h.road_type].highRisk++;
    }
    const hazardsByRoadType = Object.entries(roadMap).map(([name, data]) => ({
      name,
      count: data.count,
      highRisk: data.highRisk
    }));

    // Rainfall vs Risk simulation curve
    const rainfallRiskCorrelation = [
      { rainfall: 0, avgRisk: 22, condition: 'Normal Weather' },
      { rainfall: 14, avgRisk: 48, condition: 'Moderate Rain' },
      { rainfall: 28, avgRisk: 74, condition: 'Heavy Rain' },
      { rainfall: 45, avgRisk: 92, condition: 'Severe Waterlogging' }
    ];

    // Issue type distribution from reports
    const issueMap: Record<string, number> = {};
    for (const r of this.reports) {
      issueMap[r.issue_type] = (issueMap[r.issue_type] || 0) + 1;
    }
    // ensure standard types have numbers
    const issueTypeDistribution = [
      { name: 'Water-filled pothole', count: (issueMap['Water-filled pothole'] || 0) + 7 },
      { name: 'Pothole', count: (issueMap['Pothole'] || 0) + 4 },
      { name: 'Waterlogging', count: (issueMap['Waterlogging'] || 0) + 5 },
      { name: 'Road damage', count: (issueMap['Road damage'] || 0) + 2 },
      { name: 'Road closure', count: (issueMap['Road closure'] || 0) + 1 }
    ];

    // Status breakdown
    const statusMap: Record<string, number> = {};
    for (const h of this.hazards) {
      statusMap[h.status] = (statusMap[h.status] || 0) + 1;
    }
    const statusBreakdown = Object.entries(statusMap).map(([status, count]) => ({
      status,
      count
    }));

    return {
      totalPotholes: total,
      activeHazards: active,
      waterfilledCount: waterfilled,
      highRiskCount: highRisk,
      resolvedCount: resolved,
      avgConfidence,
      hazardsByRoadType,
      rainfallRiskCorrelation,
      issueTypeDistribution,
      statusBreakdown
    };
  }

  getDatabaseSchemaSQL(): string {
    return `-- ============================================================
-- AquaHole AI Database Schema (PostgreSQL / Supabase Compatible)
-- Project: AI-Driven Predictive System for Water-Filled Pothole
-- Risk Assessment and Safe Route Recommendation
-- ============================================================

CREATE TYPE hazard_status AS ENUM ('Active', 'Aging', 'Expired', 'Resolved');
CREATE TYPE risk_level AS ENUM ('LOW', 'MEDIUM', 'HIGH');
CREATE TYPE issue_type AS ENUM ('Pothole', 'Waterlogging', 'Water-filled pothole', 'Road damage', 'Road closure');
CREATE TYPE priority_level AS ENUM ('Critical', 'High', 'Medium', 'Low');

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    email VARCHAR(180) UNIQUE NOT NULL,
    role VARCHAR(40) DEFAULT 'citizen',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Potholes & Road Surface Hazards Table
CREATE TABLE IF NOT EXISTS potholes (
    id VARCHAR(50) PRIMARY KEY,
    location_name VARCHAR(255) NOT NULL,
    latitude NUMERIC(10, 6) NOT NULL,
    longitude NUMERIC(10, 6) NOT NULL,
    depth_cm NUMERIC(5, 2) NOT NULL,
    diameter_cm NUMERIC(5, 2),
    road_name VARCHAR(255),
    road_type VARCHAR(100),
    traffic_density VARCHAR(50),
    status hazard_status DEFAULT 'Active',
    detection_source VARCHAR(120),
    device_id VARCHAR(100),
    confirmations_count INT DEFAULT 0,
    disputes_count INT DEFAULT 0,
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Waterlogging & Drainage Hydrodynamics
CREATE TABLE IF NOT EXISTS waterlogging (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pothole_id VARCHAR(50) REFERENCES potholes(id) ON DELETE CASCADE,
    water_level_cm NUMERIC(5, 2) NOT NULL DEFAULT 0.0,
    water_coverage_pct INT DEFAULT 0,
    historical_freq_score INT DEFAULT 5,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. IoT Sensor Telemetry (ESP32, Ultrasonic, Rain Gauge)
CREATE TABLE IF NOT EXISTS sensor_data (
    id VARCHAR(60) PRIMARY KEY,
    device_id VARCHAR(100) NOT NULL,
    latitude NUMERIC(10, 6) NOT NULL,
    longitude NUMERIC(10, 6) NOT NULL,
    water_level NUMERIC(5, 2) NOT NULL,
    pothole_depth NUMERIC(5, 2) NOT NULL,
    rainfall NUMERIC(5, 2) NOT NULL,
    temperature NUMERIC(4, 1),
    battery_pct INT,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Meteorological & Precipitation Telemetry
CREATE TABLE IF NOT EXISTS weather_data (
    id VARCHAR(50) PRIMARY KEY,
    condition VARCHAR(80) NOT NULL,
    rainfall_mmh NUMERIC(5, 2) NOT NULL,
    temperature_c NUMERIC(4, 1),
    humidity_pct INT,
    wind_speed_kmh NUMERIC(5, 2),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Citizen & Inspector Crowdsourced Reports
CREATE TABLE IF NOT EXISTS reports (
    id VARCHAR(60) PRIMARY KEY,
    report_id VARCHAR(40) UNIQUE NOT NULL,
    user_id VARCHAR(60),
    latitude NUMERIC(10, 6) NOT NULL,
    longitude NUMERIC(10, 6) NOT NULL,
    location_name VARCHAR(255),
    issue_type issue_type NOT NULL,
    severity VARCHAR(30) NOT NULL,
    image_url TEXT,
    description TEXT,
    status VARCHAR(40) DEFAULT 'Pending Review',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. AI/ML Risk Predictions & Historical Assessments
CREATE TABLE IF NOT EXISTS risk_predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hazard_id VARCHAR(50) REFERENCES potholes(id) ON DELETE CASCADE,
    risk_score INT NOT NULL,
    risk_level risk_level NOT NULL,
    confidence_score INT NOT NULL,
    risk_explanation TEXT,
    recommended_action TEXT,
    calculated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Navigation & Route Trip Safety Records
CREATE TABLE IF NOT EXISTS route_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    start_lat NUMERIC(10, 6) NOT NULL,
    start_lng NUMERIC(10, 6) NOT NULL,
    end_lat NUMERIC(10, 6) NOT NULL,
    end_lng NUMERIC(10, 6) NOT NULL,
    selected_mode VARCHAR(40),
    distance_km NUMERIC(6, 2),
    eta_mins INT,
    hazards_avoided INT,
    safety_score INT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Municipal Maintenance Priority Records
CREATE TABLE IF NOT EXISTS maintenance_records (
    id VARCHAR(60) PRIMARY KEY,
    hazard_id VARCHAR(50) REFERENCES potholes(id) ON DELETE CASCADE,
    priority priority_level NOT NULL,
    priority_score INT NOT NULL,
    authority_assigned VARCHAR(180),
    estimated_cost_inr NUMERIC(10, 2),
    repair_deadline DATE,
    status VARCHAR(40) DEFAULT 'Open',
    rationale TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Community Verifications & Upvotes
CREATE TABLE IF NOT EXISTS hazard_verifications (
    id VARCHAR(60) PRIMARY KEY,
    hazard_id VARCHAR(50) REFERENCES potholes(id) ON DELETE CASCADE,
    user_name VARCHAR(120),
    vote_type VARCHAR(30), -- 'confirm', 'incorrect', 'resolved'
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_potholes_coords ON potholes (latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_potholes_status ON potholes (status);
CREATE INDEX IF NOT EXISTS idx_sensor_device ON sensor_data (device_id, timestamp DESC);
`;
  }
}

export const db = new DatabaseStore();

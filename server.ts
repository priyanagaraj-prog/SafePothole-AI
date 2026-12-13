import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { db } from './server/db.ts';
import { calculateRisk } from './server/riskEngine.ts';
import { generateRouteOptions, haversineDistanceKm } from './server/routingEngine.ts';
import { getLiveWeather } from './server/weatherService.ts';
import {
  getGeminiStatus,
  analyzePotholeImageGemini,
  generateRouteSafetyBriefingGemini,
  generateHazardAdvisoryGemini
} from './server/geminiService.ts';
import { searchPlaces } from './server/placesService.ts';
import { registerMunicipalRoutes } from './server/municipalRoutes.ts';
import { generateHeavyVehicleRoute } from './server/heavyVehicleRouting.ts';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // JSON Body parsing with larger limit for base64 image uploads
  app.use(express.json({ limit: '15mb' }));

  // 1. Health check
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'SafePothole AI: AI-Driven Predictive System for Water-Filled Pothole Risk Assessment and Safe Route Recommendation',
      timestamp: new Date().toISOString()
    });
  });

  // 2. GET /api/hazards
  app.get('/api/hazards', (req, res) => {
    const { status, risk_level, water_filled } = req.query;
    let list = db.getAllHazards();

    if (status && typeof status === 'string') {
      list = list.filter(h => h.status.toLowerCase() === status.toLowerCase());
    }
    if (risk_level && typeof risk_level === 'string') {
      list = list.filter(h => h.risk_level.toLowerCase() === risk_level.toLowerCase());
    }
    if (water_filled === 'true') {
      list = list.filter(h => h.is_water_filled);
    }

    res.json({
      success: true,
      count: list.length,
      hazards: list
    });
  });

  // 3. GET /api/hazards/nearby
  app.get('/api/hazards/nearby', (req, res) => {
    const lat = parseFloat(req.query.lat as string) || 13.0400;
    const lng = parseFloat(req.query.lng as string) || 80.2400;
    const radiusKm = parseFloat(req.query.radius as string) || 5.0;

    const hazards = db.getAllHazards();
    const nearby = hazards.map(h => {
      const distanceKm = haversineDistanceKm(lat, lng, h.latitude, h.longitude);
      return { ...h, distance_from_user_km: Math.round(distanceKm * 100) / 100 };
    })
    .filter(h => h.distance_from_user_km <= radiusKm)
    .sort((a, b) => a.distance_from_user_km - b.distance_from_user_km);

    res.json({
      success: true,
      center: { lat, lng, radius_km: radiusKm },
      count: nearby.length,
      hazards: nearby
    });
  });

  // 4. POST /api/reports - Citizen / Inspector Report submission
  app.post('/api/reports', (req, res) => {
    try {
      const { latitude, longitude, location_name, issue_type, severity, description, image_url } = req.body;

      if (!latitude || !longitude || !issue_type) {
        return res.status(400).json({ error: 'Missing mandatory fields: latitude, longitude, issue_type are required' });
      }

      const result = db.addReport({
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        location_name: location_name || 'Reported Road Location',
        issue_type,
        severity: severity || 'High',
        description: description || '',
        image_url
      });

      res.status(201).json({
        success: true,
        message: 'Report verified and ingested into live road safety database.',
        report_id: result.report.report_id,
        report: result.report,
        created_hazard: result.hazard
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 5. POST /api/esp32/telemetry - Primary Ingestion for ESP32 with Ultrasonic, Water-Level, and Rain Sensors
  app.post('/api/esp32/telemetry', (req, res) => {
    try {
      const result = db.addESP32Telemetry(req.body);
      res.status(201).json({
        success: true,
        message: 'ESP32 multi-sensor telemetry ingested, risk computed, and saved to server storage.',
        telemetry: result.telemetry,
        hazard: result.hazard,
        node: result.node,
        storage_file: result.storage_file
      });
    } catch (err: any) {
      console.error('Error ingesting ESP32 telemetry:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/esp32/telemetry - Retrieve saved sensor logs from server
  app.get('/api/esp32/telemetry', (req, res) => {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const deviceId = req.query.deviceId ? String(req.query.deviceId) : undefined;
    const records = db.getESP32Telemetry(limit, deviceId);
    res.json({
      success: true,
      count: records.length,
      storage_file: 'data/iot_telemetry_logs.json',
      records
    });
  });

  // GET /api/esp32/nodes - Retrieve registered ESP32 nodes fleet
  app.get('/api/esp32/nodes', (req, res) => {
    const nodes = db.getESP32Nodes();
    res.json({
      success: true,
      count: nodes.length,
      nodes
    });
  });

  // GET /api/esp32/nodes/:deviceId - Retrieve specific ESP32 node status & history
  app.get('/api/esp32/nodes/:deviceId', (req, res) => {
    const { deviceId } = req.params;
    const node = db.getESP32NodeById(deviceId);
    if (!node) {
      return res.status(404).json({ error: `Node ${deviceId} not found` });
    }
    const history = db.getESP32Telemetry(25, deviceId);
    res.json({
      success: true,
      node,
      history
    });
  });

  // POST /api/esp32/simulate - Push synthetic ESP32 sensor packet for testing
  app.post('/api/esp32/simulate', (req, res) => {
    try {
      const {
        device_id = 'ESP32-NODE-OMR-01',
        pothole_depth_cm = 15.0,
        water_level_cm = 10.5,
        rain_intensity_mmh = 22.0,
        battery_pct = 90
      } = req.body;

      const node = db.getESP32NodeById(device_id);
      const result = db.addESP32Telemetry({
        device_id,
        location_name: node ? node.road_name : 'Simulated Urban Road Corridor',
        latitude: node ? node.latitude : 12.9863,
        longitude: node ? node.longitude : 80.2432,
        baseline_height_cm: 25.0,
        pothole_depth_cm: Number(pothole_depth_cm),
        ultrasonic_distance_cm: 25.0 + Number(pothole_depth_cm),
        water_level_cm: Number(water_level_cm),
        rain_intensity_mmh: Number(rain_intensity_mmh),
        battery_pct: Number(battery_pct),
        wifi_rssi_dbm: -64,
        uptime_seconds: Math.floor(1000 + Math.random() * 50000)
      });

      res.status(201).json({
        success: true,
        message: `Simulated ESP32 packet from ${device_id} saved to server.`,
        telemetry: result.telemetry,
        hazard: result.hazard,
        storage_file: result.storage_file
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/esp32/code - Ready-to-flash Arduino C++ Firmware Sketch
  app.get('/api/esp32/code', (req, res) => {
    const host = req.hostname || 'localhost';
    const code = db.getESP32ArduinoCode(host, PORT);
    res.type('text/plain').send(code);
  });

  // GET /api/esp32/storage - Server disk storage status
  app.get('/api/esp32/storage', (req, res) => {
    res.json({
      success: true,
      storage: db.getStorageStats()
    });
  });

  // GET /api/esp32/export - Download saved JSON dataset
  app.get('/api/esp32/export', (req, res) => {
    res.setHeader('Content-Disposition', 'attachment; filename="iot_telemetry_logs.json"');
    res.json(db.esp32Telemetry);
  });

  // 5b. Legacy POST /api/sensor-data (backwards compatibility)
  app.post('/api/sensor-data', (req, res) => {
    try {
      const { device_id, latitude, longitude, water_level, pothole_depth, rainfall, temperature, battery_pct } = req.body;

      if (!device_id || latitude === undefined || longitude === undefined) {
        return res.status(400).json({ error: 'device_id, latitude, and longitude are required' });
      }

      const result = db.addSensorData({
        device_id,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        water_level: parseFloat(water_level || 0),
        pothole_depth: parseFloat(pothole_depth || 0),
        rainfall: parseFloat(rainfall || db.weather.rainfall_mmh),
        temperature: temperature ? parseFloat(temperature) : undefined,
        battery_pct: battery_pct ? parseInt(battery_pct) : undefined
      });

      res.status(201).json({
        success: true,
        message: 'Sensor telemetry ingested & saved to server.',
        sensor_data: result.sensor,
        affected_hazard: result.hazard
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/sensor-data - List raw sensor readings
  app.get('/api/sensor-data', (req, res) => {
    res.json({
      success: true,
      count: db.sensorData.length,
      sensor_data: db.sensorData
    });
  });

  // 6. POST /api/risk-prediction - AI/ML Risk calculation endpoint
  app.post('/api/risk-prediction', (req, res) => {
    try {
      const {
        rainfall_intensity,
        water_level,
        pothole_depth,
        road_condition,
        historical_waterlogging_frequency,
        traffic_density
      } = req.body;

      const result = calculateRisk({
        pothole_depth_cm: parseFloat(pothole_depth || 10),
        water_level_cm: parseFloat(water_level || 0),
        rainfall_mmh: parseFloat(rainfall_intensity || db.weather.rainfall_mmh),
        historical_freq_score: historical_waterlogging_frequency !== undefined ? parseFloat(historical_waterlogging_frequency) : 5,
        traffic_density: traffic_density || 'Medium',
        road_type: road_condition || 'Major City Road'
      });

      res.json({
        success: true,
        prediction: result
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 7. POST /api/route-recommendation - Safety-aware route calculation using OSRM with metropolitan fallback
  app.post('/api/route-recommendation', async (req, res) => {
    try {
      const startLat = parseFloat(req.body.start_lat) || 12.9863;
      const startLng = parseFloat(req.body.start_lng) || 80.2432;
      const endLat = parseFloat(req.body.end_lat) || 13.0585;
      const endLng = parseFloat(req.body.end_lng) || 80.2520;

      const activeHazards = db.getAllHazards();
      const routes = await generateRouteOptions(startLat, startLng, endLat, endLng, activeHazards);
      // 4th option: heavy-vehicle corridor (flagged 'avoid' - truck-heavy roads form potholes quickly)
      routes.push(generateHeavyVehicleRoute(startLat, startLng, endLat, endLng, activeHazards));

      const recommended = routes.find(r => r.is_recommended) || routes[0];

      res.json({
        success: true,
        origin: { lat: startLat, lng: startLng },
        destination: { lat: endLat, lng: endLng },
        recommended_route_id: recommended.id,
        routes
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 8. GET /api/weather - Open-Meteo real-time weather integration with caching & fallback
  app.get('/api/weather', async (req, res) => {
    try {
      const lat = parseFloat(req.query.lat as string) || 13.0400;
      const lng = parseFloat(req.query.lng as string) || 80.2400;
      const refreshLive = req.query.live === 'true';

      // Fetch live weather if requested or if not currently running a manually simulated condition
      if (refreshLive || !db.weather.source.includes('Simulated')) {
        const live = await getLiveWeather(lat, lng);
        if (live.is_live) {
          db.updateLiveWeather(live);
        }
      }

      res.json({
        success: true,
        weather: db.weather
      });
    } catch {
      res.json({
        success: true,
        weather: db.weather
      });
    }
  });

  // 9. POST /api/weather/simulate - Demo mode weather transition
  app.post('/api/weather/simulate', (req, res) => {
    try {
      const { condition } = req.body;
      if (!condition) {
        return res.status(400).json({ error: 'Condition is required (Normal Weather, Moderate Rain, Heavy Rain, Severe Waterlogging)' });
      }

      const outcome = db.simulateWeatherChange(condition);

      res.json({
        success: true,
        message: `Weather transitioned to '${condition}'. ${outcome.updatedHazardsCount} hazards dynamically recalculated.`,
        weather: outcome.weather,
        updated_hazards_count: outcome.updatedHazardsCount
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 10. GET /api/analytics
  app.get('/api/analytics', (req, res) => {
    const analytics = db.getAnalytics();
    res.json({
      success: true,
      analytics
    });
  });

  // 11. PATCH /api/hazards/:id
  app.patch('/api/hazards/:id', (req, res) => {
    const { id } = req.params;
    const { status, depth_cm, water_level_cm } = req.body;

    let hazard = db.getHazardById(id);
    if (!hazard) {
      return res.status(404).json({ error: `Hazard ${id} not found` });
    }

    if (status) {
      db.updateHazardStatus(id, status);
    }
    if (depth_cm !== undefined) hazard.depth_cm = parseFloat(depth_cm);
    if (water_level_cm !== undefined) {
      hazard.water_level_cm = parseFloat(water_level_cm);
      hazard.is_water_filled = hazard.water_level_cm > 1.5;
    }

    res.json({
      success: true,
      hazard: db.getHazardById(id)
    });
  });

  // 12. POST /api/hazards/:id/verify - Community verification
  app.post('/api/hazards/:id/verify', (req, res) => {
    const { id } = req.params;
    const { vote_type, user_name } = req.body; // 'confirm' | 'incorrect' | 'resolved'

    if (!vote_type || !['confirm', 'incorrect', 'resolved'].includes(vote_type)) {
      return res.status(400).json({ error: 'vote_type must be confirm, incorrect, or resolved' });
    }

    const updated = db.verifyHazard(id, vote_type, user_name || 'Community Driver');
    if (!updated) {
      return res.status(404).json({ error: `Hazard ${id} not found` });
    }

    res.json({
      success: true,
      message: `Vote '${vote_type}' registered. Hazard confidence updated.`,
      hazard: updated
    });
  });

  // 13. AI Status & Capabilities (Powered by GEMINI_API_KEY)
  app.get('/api/ai/status', (req, res) => {
    res.json({
      success: true,
      status: getGeminiStatus()
    });
  });

  // 13b. POST /api/ai/route-briefing - Gemini 3.6 Flash Route Copilot Briefing
  app.post('/api/ai/route-briefing', async (req, res) => {
    try {
      const {
        routeName = 'Primary Navigation Corridor',
        distanceKm = 8.5,
        etaMins = 24,
        vehicleType = 'bike',
        currentWeather = db.weather,
        hazardsCount = 0,
        hazardsSummary = []
      } = req.body;

      const briefing = await generateRouteSafetyBriefingGemini({
        routeName,
        distanceKm: Number(distanceKm),
        etaMins: Number(etaMins),
        vehicleType,
        currentWeather,
        hazardsCount: Number(hazardsCount),
        hazardsSummary: Array.isArray(hazardsSummary) ? hazardsSummary : []
      });

      res.json({
        success: true,
        briefing
      });
    } catch (err: any) {
      console.error('Error generating AI route briefing:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // 13c. POST /api/ai/hazard-advisory - Gemini 3.6 Flash Hazard Specialist Advisory
  app.post('/api/ai/hazard-advisory', async (req, res) => {
    try {
      const { hazard_id } = req.body;
      let hazardData = hazard_id ? db.getHazardById(hazard_id) : null;

      if (!hazardData) {
        hazardData = {
          id: req.body.id || 'HAZ-CUSTOM',
          location_name: req.body.location_name || 'Monitored Road Point',
          depth_cm: Number(req.body.depth_cm || 15),
          water_level_cm: Number(req.body.water_level_cm || 8),
          rainfall_mmh: Number(req.body.rainfall_mmh || db.weather.rainfall_mmh),
          road_type: req.body.road_type || 'Arterial Road',
          traffic_density: req.body.traffic_density || 'Medium'
        } as any;
      }

      const advisory = await generateHazardAdvisoryGemini({
        location_name: hazardData.location_name,
        depth_cm: hazardData.depth_cm,
        water_level_cm: hazardData.water_level_cm,
        rainfall_mmh: hazardData.rainfall_mmh || db.weather.rainfall_mmh,
        road_type: hazardData.road_type,
        traffic_density: hazardData.traffic_density || 'Medium'
      });

      res.json({
        success: true,
        hazard_id: hazardData.id,
        advisory
      });
    } catch (err: any) {
      console.error('Error generating AI hazard advisory:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // 13d. POST /api/analyze-image & /api/ai/analyze-image - Gemini 3.6 Flash Vision Analysis
  const handleImageAnalysis = async (req: express.Request, res: express.Response) => {
    try {
      const { image_base64, filename } = req.body;
      const result = await analyzePotholeImageGemini(image_base64, filename);
      res.json({
        success: true,
        analysis: result
      });
    } catch (err: any) {
      console.error('Error analyzing road image with Gemini:', err);
      res.status(500).json({ error: err.message });
    }
  };

  app.post('/api/analyze-image', handleImageAnalysis);
  app.post('/api/ai/analyze-image', handleImageAnalysis);

  // 14. GET /api/places/search - Place search with geocoding & nearby hazard risk calculation
  app.get('/api/places/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const places = await searchPlaces(q, db.hazards);
      res.json({
        success: true,
        query: q,
        count: places.length,
        places
      });
    } catch (err: any) {
      console.error('Error searching places:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // 15. GET /api/maintenance - Authority maintenance priorities
  app.get('/api/maintenance', (req, res) => {
    const records = db.getMaintenanceRecords();
    res.json({
      success: true,
      count: records.length,
      records
    });
  });

  // 15. GET /api/reports - list submitted reports
  app.get('/api/reports', (req, res) => {
    res.json({
      success: true,
      count: db.reports.length,
      reports: db.reports
    });
  });

  // 16. GET /api/database/schema - Supabase/PostgreSQL schema export
  app.get('/api/database/schema', (req, res) => {
    res.type('text/plain').send(db.getDatabaseSchemaSQL());
  });

  // 16b. Municipal dashboard, citizen complaints & feedback, heavy-vehicle corridors
  registerMunicipalRoutes(app);

  // 17. Vite middleware setup
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SafePothole AI Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

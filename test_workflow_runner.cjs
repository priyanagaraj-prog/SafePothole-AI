const net = require('net');
const http = require('http');
const express = require('express');

// Test the connected Municipality and Worker portals
const { municipalStore } = require('./server/municipalStore.ts');
const { registerMunicipalRoutes } = require('./server/municipalRoutes.ts');
const { db } = require('./server/db.ts');
const { generateRouteOptions } = require('./server/routingEngine.ts');

const app = express();
app.use(express.json());
registerMunicipalRoutes(app);

// In-memory HTTP request simulator for standard sandbox compatibility
function makeRequest(app, method, url, body = null, headers = {}) {
  return new Promise((resolve) => {
    const rawBody = body ? JSON.stringify(body) : '';
    const socket = new net.Socket();
    const mockReq = new http.IncomingMessage(socket);
    mockReq.method = method;
    mockReq.url = url;
    mockReq.headers = {
      'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(rawBody)),
      ...headers
    };

    if (rawBody) {
      mockReq.push(rawBody);
    }
    mockReq.push(null);

    const mockRes = new http.ServerResponse(mockReq);
    let output = '';

    mockRes.write = (chunk) => {
      output += chunk;
      return true;
    };

    mockRes.end = (chunk) => {
      if (chunk) output += chunk;
      let data = output;
      try {
        data = JSON.parse(output);
      } catch (e) {}
      resolve({ status: mockRes.statusCode, data });
    };

    app(mockReq, mockRes);
  });
}

async function runTests() {
  console.log('========================================================');
  console.log('  SafePothole AI: Municipality & Worker Workflow Test   ');
  console.log('========================================================\n');

  // Test 1: Municipal Login
  console.log('[Test 1] Testing Municipal Officer Access Code Verification...');
  const validLogin = await makeRequest(app, 'POST', '/api/municipal/login', { code: 'GCC-2026' });
  if (validLogin.status !== 200 || !validLogin.data.success) {
    throw new Error(`Valid login failed: ${JSON.stringify(validLogin.data)}`);
  }
  const invalidLogin = await makeRequest(app, 'POST', '/api/municipal/login', { code: 'WRONG-KEY' });
  if (invalidLogin.status !== 401) {
    throw new Error(`Invalid login was not rejected!`);
  }
  console.log('  ✓ Access key GCC-2026 verified successfully.');
  console.log('  ✓ Invalid keys rejected with 401 Unauthorized.');

  // Test 2: Workers Directory
  console.log('\n[Test 2] Querying Municipal Workers Roster...');
  const workersRes = await makeRequest(app, 'GET', '/api/workers');
  if (workersRes.status !== 200 || !Array.isArray(workersRes.data.workers)) {
    throw new Error(`Failed to get workers: ${JSON.stringify(workersRes.data)}`);
  }
  console.log(`  ✓ Received ${workersRes.data.workers.length} registered municipal workers:`);
  workersRes.data.workers.forEach((w) => {
    console.log(`     - [${w.id}] ${w.name} · Role: ${w.role} · Specialty: ${w.specialty} (${w.zone})`);
  });

  // Test 3: Municipality Registers Complaint
  console.log('\n[Test 3] Municipality registers pothole complaint & assigns to WKR-101 (M. Murugan)...');
  const regPayload = {
    location_name: 'GST Road near Kathipara Flyover Entry',
    description: 'Deep 16cm water-filled crater causing acute two-wheeler skid hazard in monsoon drizzle.',
    category: 'Pothole Filling',
    priority: 'Critical',
    severity: 'Critical',
    assigned_worker_id: 'WKR-101',
    reporter_name: 'Control Room Officer GCC'
  };

  const regRes = await makeRequest(app, 'POST', '/api/municipal/complaints/register', regPayload, {
    'x-municipal-key': 'GCC-2026'
  });

  if (regRes.status !== 201 || !regRes.data.success) {
    throw new Error(`Registration failed: ${JSON.stringify(regRes.data)}`);
  }

  const registeredComplaint = regRes.data.complaint;
  console.log(`  ✓ Complaint registered successfully!`);
  console.log(`     - Unique ID: ${registeredComplaint.id}`);
  console.log(`     - Category: ${registeredComplaint.category}`);
  console.log(`     - Priority: ${registeredComplaint.priority}`);
  console.log(`     - Status: ${registeredComplaint.status}`);
  console.log(`     - Assigned Worker: ${registeredComplaint.assigned_worker_name} (${registeredComplaint.assigned_worker_id})`);

  // Test 4: Worker Queue Query
  console.log(`\n[Test 4] Querying Worker Dashboard queue for worker WKR-101...`);
  const workerQueueRes = await makeRequest(app, 'GET', `/api/worker/complaints?worker_id=WKR-101`);
  if (workerQueueRes.status !== 200 || !Array.isArray(workerQueueRes.data.complaints)) {
    throw new Error(`Worker queue failed: ${JSON.stringify(workerQueueRes.data)}`);
  }
  const taskInQueue = workerQueueRes.data.complaints.find((c) => c.id === registeredComplaint.id);
  if (!taskInQueue) {
    throw new Error(`Registered complaint ${registeredComplaint.id} not found in WKR-101 queue!`);
  }
  console.log(`  ✓ Task ${taskInQueue.id} successfully queued in WKR-101's field dashboard.`);
  console.log(`     - Status: ${taskInQueue.status}`);
  console.log(`     - Location: ${taskInQueue.location_name}`);

  // Test 5: Worker Acknowledges Task
  console.log(`\n[Test 5] Worker WKR-101 acknowledges the complaint...`);
  const ackRes = await makeRequest(app, 'PATCH', `/api/worker/complaints/${registeredComplaint.id}/status`, {
    worker_id: 'WKR-101',
    status: 'Acknowledged',
    remarks: 'Task accepted. Cold mix asphalt batch and plate compactor dispatched from depot.'
  });
  if (ackRes.status !== 200 || !ackRes.data.success) {
    throw new Error(`Worker acknowledgment failed: ${JSON.stringify(ackRes.data)}`);
  }
  console.log(`  ✓ Status transitioned to: ${ackRes.data.complaint.status}`);
  console.log(`     - Worker remarks: "${ackRes.data.complaint.worker_remarks}"`);
  console.log(`     - Acknowledged timestamp: ${ackRes.data.complaint.acknowledged_at}`);

  // Test 6: Worker Starts Work
  console.log(`\n[Test 6] Worker WKR-101 arrives on site and starts work (In Progress)...`);
  const startRes = await makeRequest(app, 'PATCH', `/api/worker/complaints/${registeredComplaint.id}/status`, {
    worker_id: 'WKR-101',
    status: 'In Progress',
    remarks: 'Arrived at site. Barricaded left carriageway, pumped standing water, cleaned crater cavity.'
  });
  if (startRes.status !== 200 || !startRes.data.success) {
    throw new Error(`Worker start work failed: ${JSON.stringify(startRes.data)}`);
  }
  console.log(`  ✓ Status transitioned to: ${startRes.data.complaint.status}`);
  console.log(`     - Worker remarks: "${startRes.data.complaint.worker_remarks}"`);
  console.log(`     - In Progress timestamp: ${startRes.data.complaint.in_progress_at}`);

  // Test 7: Worker Completes Work with Evidence
  console.log(`\n[Test 7] Worker completes work with completion details & repair photo...`);
  const completePayload = {
    worker_id: 'WKR-101',
    status: 'Completed',
    remarks: 'Pothole fully repaired flush to carriageway grade. Traffic restored safely.',
    completion_details: 'Applied 40kg high-grade cold mix asphalt, compacted in 2 lifts with plate compactor, edges sealed.',
    completion_photo_url: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=700'
  };

  const completeRes = await makeRequest(app, 'PATCH', `/api/worker/complaints/${registeredComplaint.id}/status`, completePayload);
  if (completeRes.status !== 200 || !completeRes.data.success) {
    throw new Error(`Worker completion failed: ${JSON.stringify(completeRes.data)}`);
  }
  console.log(`  ✓ Status transitioned to: ${completeRes.data.complaint.status}`);
  console.log(`     - Completion details: "${completeRes.data.complaint.completion_details}"`);
  console.log(`     - Photographic evidence: ${completeRes.data.complaint.completion_photo_url}`);
  console.log(`     - Completed timestamp: ${completeRes.data.complaint.completed_at}`);

  // Test 8: Municipality Dashboard Synchronization
  console.log(`\n[Test 8] Checking Municipality Dashboard for real-time synchronization...`);
  const muniListRes = await makeRequest(app, 'GET', '/api/municipal/complaints', null, {
    'x-municipal-key': 'GCC-2026'
  });
  if (muniListRes.status !== 200 || !Array.isArray(muniListRes.data.complaints)) {
    throw new Error(`Municipality complaints fetch failed: ${JSON.stringify(muniListRes.data)}`);
  }

  const synced = muniListRes.data.complaints.find((c) => c.id === registeredComplaint.id);
  if (!synced) {
    throw new Error(`Complaint ${registeredComplaint.id} not found in Municipality Dashboard!`);
  }

  if (synced.status !== 'Completed') {
    throw new Error(`Municipality status out of sync! Expected 'Completed', got '${synced.status}'`);
  }
  if (!synced.completion_details) {
    throw new Error('Completion details not reflected on Municipality Dashboard!');
  }
  if (!synced.completion_photo_url) {
    throw new Error('Completion photo evidence not reflected on Municipality Dashboard!');
  }

  console.log(`  ✓ Municipality Dashboard synchronized automatically!`);
  console.log(`     - Status: ${synced.status}`);
  console.log(`     - Worker remarks: "${synced.worker_remarks}"`);
  console.log(`     - Completion details: "${synced.completion_details}"`);
  console.log(`     - Photo URL: ${synced.completion_photo_url}`);
  console.log(`     - Audit trail entries: ${synced.timeline.length} events logged:`);
  synced.timeline.forEach((item, idx) => {
    console.log(`        [Step ${idx + 1}] ${item.status} @ ${item.at}`);
    console.log(`                 Note: ${item.note}`);
  });

  // Test 9: Preservation of Existing Features (Safe Route Engine & Hazards)
  console.log(`\n[Test 9] Verifying existing features are intact...`);
  const hazards = db.getAllHazards();
  console.log(`  ✓ DatabaseStore has ${hazards.length} hazards.`);
  const activePotholes = hazards.filter((h) => h.status !== 'Resolved');
  console.log(`  ✓ Active pothole hazards count: ${activePotholes.length}`);

  const mockWeather = {
    condition: 'Moderate Rain',
    rainfall_mmh: 8.5,
    temperature_c: 29,
    timestamp: new Date().toISOString()
  };
  const candidateRoutes = await generateRouteOptions(12.9863, 80.2432, 13.0827, 80.2707, hazards, mockWeather);
  console.log(`  ✓ Safe Route Recommendation engine computed ${candidateRoutes.length} real road routes.`);
  candidateRoutes.forEach((r) => {
    console.log(`     - Route: "${r.name}" · ${r.distance_km} km · Best Route: ${r.is_recommended}`);
  });

  console.log('\n========================================================');
  console.log('  ALL INTEGRATION TESTS PASSED 100% SUCCESSFULLY!       ');
  console.log('========================================================\n');
}

runTests().catch((err) => {
  console.error('\n❌ Integration test failed:', err);
  process.exit(1);
});

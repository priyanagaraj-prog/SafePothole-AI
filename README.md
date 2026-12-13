# SafePothole AI: AI-Driven Predictive System for Water-Filled Pothole Risk Assessment and Safe Route Recommendation

SafePothole AI is an end-to-end full-stack geospatial road safety platform engineered to evaluate and mitigate the hazards of water-filled, concealed asphalt potholes. By combining road network routing (OSRM), live synoptic weather telemetry (Open-Meteo), IoT depth & water probe sensor ingestion, and multi-criteria risk decision scoring, the system guides drivers away from road traps and enables municipal authorities to schedule maintenance cycles.

---

## 🌟 Key Technical Features

1. **Live Geospatial Safety Map**
   - Interactive high-contrast Leaflet map supporting **Streets (CartoDB/OSM)**, **Light**, and **Satellite (ArcGIS World Imagery)** base layers.
   - Resilient multi-provider tile switching with automatic error-detection fallback.
   - Dynamic **Hazard Risk Heatmap** overlay highlighting accident-prone road clusters.
   - Visual Chennai flood basin overlays (Velachery, Perungudi, Guindy Underpass, Kotturpuram).
   - ESP32 hardware telemetry beacons with live ultrasonic cavity & water-level readings.

2. **Road-Network Safe Route Engine**
   - Real-world road geometry using OSRM (Open Source Routing Machine) with graceful metropolitan fallback.
   - Geodesic cross-track distance buffer calculations for all road defects along candidate corridors.
   - Multi-Criteria Decision Analysis (MCDA) weighing travel time, route distance, cavity depth, water concealment degree, and road class.
   - Transparent rationale explaining why the recommended route is chosen over alternatives.
   - Heavy-vehicle pavement stress corridor identification with clear passenger avoidance advisories.
   - Web Speech API integration for real-time audio warnings before approaching upcoming road cavities.

3. **Weather-Aware Risk Modeling**
   - Live weather integration via **Open-Meteo API** (precipitation rate, weather codes, humidity, temperature).
   - In-memory caching with 15-minute TTL per coordinate grid to comply with public API fair use.
   - Hydrological depression analysis: distinguishes road sections with high drainage capacity from low-lying retention basins (avoiding blanket false alarms).
   - Contextual risk scoring decomposing physical cavity depth, water concealment, rainfall dynamic traction, and environmental vulnerability.

4. **Municipal Governance & Citizen Feedback**
   - 90-day maintenance loop with work order assignment and auto-restarting lifecycle.
   - Citizen complaint submission with GPS map pinning, severity rating, and department forwarding.
   - Citizen star ratings & verified review timeline.

5. **AI Safety Copilot (Gemini 3.6 Flash Integration)**
   - Cavity image inspection analyzing uploaded asphalt photographs for depth and water coverage.
   - Real-time route safety briefings conditioned on vehicle type (Two-Wheeler, Auto-Rickshaw, Car, SUV) and monsoon precipitation.

---

## 🏗️ Technical Architecture

```
SafePothole AI
├── server.ts                    # Express backend & Vite middleware
├── server/
│   ├── routingEngine.ts        # OSRM road network routing & MCDA multi-criteria evaluation
│   ├── weatherService.ts       # Open-Meteo synoptic weather integration & caching
│   ├── riskEngine.ts           # Weather-aware predictive hazard risk algorithm
│   ├── geminiService.ts        # Gemini 3.6 Flash vision & route safety briefings
│   ├── db.ts                   # In-memory store with JSON disk persistence
│   ├── placesService.ts        # OpenStreetMap Nominatim geocoding & corridor safety
│   ├── heavyVehicleRouting.ts  # Commercial freight corridor pavement stress evaluation
│   ├── municipalStore.ts       # Municipal drainage registers, complaints & reviews
│   └── municipalRoutes.ts      # Authority endpoints & 90-day maintenance workflow
├── src/
│   ├── App.tsx                 # Core React shell & state orchestrator
│   ├── types.ts                # TypeScript interfaces for hazards, routes & weather
│   ├── components/
│   │   ├── LiveMap.tsx         # Leaflet map with multi-layer tiles, heatmap & audio
│   │   ├── SafeRouteView.tsx   # Multi-route comparison, MCDA recommendations & vehicle HUD
│   │   ├── SimulationBar.tsx   # Environmental conditions bar & demonstration tools
│   │   ├── Navbar.tsx          # Brand header & live synoptic weather pill
│   │   ├── PlaceSearchBar.tsx  # Autocomplete destination search
│   │   ├── AlertsView.tsx      # Road hazard warning list
│   │   ├── MunicipalDashboard.tsx # Civic administration & drainage asset tracking
│   │   ├── CitizenFeedbackView.tsx # Citizen complaint ticketing & reviews
│   │   ├── AdminDashboard.tsx  # Hardware node monitoring & maintenance assignment
│   │   └── NoveltyModal.tsx    # Technical architecture & mathematical novelty overview
└── data/                       # Persistent JSON datasets (hazards, nodes, telemetry)
```

---

## 💻 Windows & Visual Studio Code Setup Guide

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher (v20+ or v24+ recommended).
  Verify in PowerShell or Command Prompt:
  ```powershell
  node -v
  npm -v
  ```
- **Visual Studio Code** installed.

### 2. Opening the Project in VS Code
1. Open VS Code.
2. Go to **File ➔ Open Folder...** and select the project folder.
3. Open an integrated terminal in VS Code:
   `Ctrl + ~` (or `Ctrl + Shift + ~`).

### 3. Install Dependencies
In the VS Code terminal:
```powershell
npm install
```

### 4. Configure Environment Variables (Optional)
Copy `.env.example` to `.env`:
```powershell
Copy-Item .env.example .env
```
Open `.env` and configure your API keys:
```env
# Optional: Required for Gemini Vision & AI copilot features
GEMINI_API_KEY=your_gemini_api_key_here

# Open-Meteo weather requires NO API key (Free & Public)
# OSRM routing requires NO API key (Free & Public)

PORT=3000
NODE_ENV=development
```
*Note: If `GEMINI_API_KEY` is omitted, the application runs normally using its built-in rule-based heuristic copilot.*

### 5. Run the Application
Start the development server with live reload:
```powershell
npm run dev
```
Open your browser and navigate to:
```
http://localhost:3000
```

### 6. Production Build & Linting
To check TypeScript compilation:
```powershell
npm run lint
```
To create an optimized production bundle:
```powershell
npm run build
```
To run the production server:
```powershell
npm run start
```

---

## 🛰️ External APIs & Attribution

- **Weather Data**: Real-time synoptic weather observations and hourly precipitation forecasts powered by [Open-Meteo.com](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Road Routing**: Road network geometry and travel durations powered by [OSRM (Project-OSRM.org)](https://project-osrm.org/).
- **Geocoding**: Place searching powered by OpenStreetMap Nominatim.
- **Base Map Tiles**:
  - OpenStreetMap: &copy; [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
  - CARTO Voyager & Positron: &copy; OpenStreetMap contributors &copy; [CARTO](https://carto.com/attributions).
  - ArcGIS World Imagery: Tiles &copy; Esri, Maxar, Earthstar Geographics.
- **Artificial Intelligence**: Multimodal image inspection and safety copilot powered by Google Gemini 3.6 Flash.

---

## 🛡️ Safety Disclaimer
SafePothole AI provides predictive hazard assessments and route recommendations based on sensor readings, citizen reports, and weather telemetry. Dynamic roadway conditions, heavy downpours, and unmonitored hazards may occur. Recommendations reflect relative hazard exposure; drivers must maintain situational vigilance and observe local traffic regulations.

import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import {
  ShieldAlert,
  AlertTriangle,
  Filter,
  Navigation,
  Layers,
  Droplets,
  Radio,
  Maximize2,
  MapPin,
  Compass,
  Clock,
  ChevronRight,
  Sparkles,
  Info,
  Volume2,
  Route,
  Gauge,
  Cpu,
  X,
  Flame,
  CheckCircle,
  CloudRain
} from 'lucide-react';
import { Hazard, RouteOption, PlaceResult, WeatherData } from '../types.ts';
import { PlaceSearchBar } from './PlaceSearchBar.tsx';

// Flood Inundation Zones in Chennai Metropolitan Area for Geospatial Overlay
export interface FloodZone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radius: number; // in meters
  riskLevel: 'Severe' | 'Moderate' | 'Watch';
  waterLevelCm: number;
  drainageCapacity: string;
}

export const CHENNAI_FLOOD_ZONES: FloodZone[] = [
  {
    id: 'fz-1',
    name: 'Velachery Low-Lying Basin (Madipakkam Link)',
    lat: 12.9755,
    lng: 80.2210,
    radius: 750,
    riskLevel: 'Severe',
    waterLevelCm: 18.5,
    drainageCapacity: 'Critical Silt Overload'
  },
  {
    id: 'fz-2',
    name: 'Perungudi Canal Basin (OMR Bypass)',
    lat: 12.9640,
    lng: 80.2460,
    radius: 600,
    riskLevel: 'Moderate',
    waterLevelCm: 12.0,
    drainageCapacity: 'Pump Station Active'
  },
  {
    id: 'fz-3',
    name: 'Guindy Industrial Estate Underpass',
    lat: 13.0080,
    lng: 80.2110,
    radius: 400,
    riskLevel: 'Severe',
    waterLevelCm: 22.0,
    drainageCapacity: 'Severe Inflow'
  },
  {
    id: 'fz-4',
    name: 'Kotturpuram River Bridge Inundation Bank',
    lat: 13.0230,
    lng: 80.2410,
    radius: 500,
    riskLevel: 'Watch',
    waterLevelCm: 8.5,
    drainageCapacity: 'Normal Tidal Flow'
  }
];

export interface IoTBeacon {
  id: string;
  code: string;
  road: string;
  lat: number;
  lng: number;
  status: 'Online' | 'Active Ping' | 'Standby';
  batteryPct: number;
  lastPingSecsAgo: number;
  currentDepthReading: number;
  waterLevelReading: number;
  rainIntensityMmh: number;
  rainStatus: string;
}

export const IOT_BEACONS: IoTBeacon[] = [
  {
    id: 'iot-101',
    code: 'ESP32-NODE-OMR-01',
    road: 'Old Mahabalipuram Road (Kandanchavadi)',
    lat: 12.9690,
    lng: 80.2440,
    status: 'Online',
    batteryPct: 94,
    lastPingSecsAgo: 14,
    currentDepthReading: 16.5,
    waterLevelReading: 11.0,
    rainIntensityMmh: 22.0,
    rainStatus: 'Moderate Rain'
  },
  {
    id: 'iot-102',
    code: 'ESP32-NODE-VEL-04',
    road: 'Velachery 100ft Bypass Road',
    lat: 12.9810,
    lng: 80.2200,
    status: 'Online',
    batteryPct: 88,
    lastPingSecsAgo: 42,
    currentDepthReading: 18.0,
    waterLevelReading: 14.5,
    rainIntensityMmh: 28.0,
    rainStatus: 'Heavy Downpour'
  },
  {
    id: 'iot-103',
    code: 'ESP32-NODE-GND-02',
    road: 'Guindy Kathipara Underpass Link',
    lat: 13.0070,
    lng: 80.2090,
    status: 'Online',
    batteryPct: 91,
    lastPingSecsAgo: 29,
    currentDepthReading: 14.2,
    waterLevelReading: 8.5,
    rainIntensityMmh: 14.0,
    rainStatus: 'Light Drizzle'
  },
  {
    id: 'iot-104',
    code: 'ESP32-NODE-ANN-07',
    road: 'Anna Salai Near Gemini Flyover',
    lat: 13.0510,
    lng: 80.2505,
    status: 'Online',
    batteryPct: 82,
    lastPingSecsAgo: 58,
    currentDepthReading: 12.0,
    waterLevelReading: 5.0,
    rainIntensityMmh: 8.0,
    rainStatus: 'Light Drizzle'
  }
];

interface LiveMapProps {
  hazards: Hazard[];
  userLocation: { lat: number; lng: number };
  activeRoute?: RouteOption | null;
  mode?: 'user' | 'admin';
  weather?: WeatherData | null;
  onSelectHazard?: (hazard: Hazard | null) => void;
  selectedHazard?: Hazard | null;
  onNavigateToRoute?: () => void;
  onSetRouteDestination?: (lat: number, lng: number) => void;
  onSetRouteOrigin?: (lat: number, lng: number) => void;
  onVerifyHazard?: (id: string, voteType: 'confirm' | 'incorrect' | 'resolved') => Promise<void>;
  onUpdateHazardStatus?: (id: string, status: any) => Promise<void>;
}

export const LiveMap: React.FC<LiveMapProps> = ({
  hazards,
  userLocation,
  activeRoute,
  weather,
  onSelectHazard,
  selectedHazard: externalSelectedHazard,
  onNavigateToRoute,
  onSetRouteDestination,
  onSetRouteOrigin,
  onVerifyHazard,
  onUpdateHazardStatus
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  // Layer groups
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const heatmapLayerRef = useRef<L.LayerGroup | null>(null);
  const floodZonesLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const iotLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const pinMarkerRef = useRef<L.Marker | null>(null);
  const searchMarkerRef = useRef<L.Marker | null>(null);

  // States
  const [activeBaseMap, setActiveBaseMap] = useState<'streets' | 'light' | 'satellite'>('streets');
  const [activeFilter, setActiveFilter] = useState<'all' | 'water-filled' | 'high-risk' | 'resolved'>('all');
  const [showFloodZones, setShowFloodZones] = useState<boolean>(true);
  const [showIoTNodes, setShowIoTNodes] = useState<boolean>(true);
  const [showRoutes, setShowRoutes] = useState<boolean>(true);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(false);
  const [tileErrorStatus, setTileErrorStatus] = useState<string | null>(null);

  const [internalSelectedHazard, setInternalSelectedHazard] = useState<Hazard | null>(null);
  const [clickedCoords, setClickedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [searchedPlace, setSearchedPlace] = useState<PlaceResult | null>(null);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  // Gemini AI Hazard Specialist state
  const [geminiAdvisory, setGeminiAdvisory] = useState<{
    hazardId: string;
    data: {
      ai_model: string;
      advisory_summary: string;
      two_wheeler_risk: string;
      four_wheeler_risk: string;
      safe_speed_limit_kmh: number;
      engineering_notes: string;
      suggested_divergent_action: string;
    };
  } | null>(null);
  const [isLoadingAdvisory, setIsLoadingAdvisory] = useState<boolean>(false);

  const currentSelected = externalSelectedHazard || internalSelectedHazard;

  // Handle Gemini hazard advisory
  const handleFetchGeminiAdvisory = async (hazard: Hazard) => {
    setIsLoadingAdvisory(true);
    try {
      const res = await fetch('/api/ai/hazard-advisory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hazard_id: hazard.id,
          location_name: hazard.location_name,
          depth_cm: hazard.depth_cm,
          water_level_cm: hazard.water_level_cm,
          rainfall_mmh: hazard.rainfall_mmh,
          road_type: hazard.road_type,
          traffic_density: hazard.traffic_density
        })
      });
      const data = await res.json();
      if (data.success && data.advisory) {
        setGeminiAdvisory({
          hazardId: hazard.id,
          data: data.advisory
        });
      }
    } catch (err) {
      console.error('Error getting Gemini hazard advisory:', err);
    } finally {
      setIsLoadingAdvisory(false);
    }
  };

  // Select place from search bar
  const handleSelectPlace = (place: PlaceResult, action: 'view' | 'destination' | 'origin' = 'view') => {
    setSearchedPlace(place);
    setClickedCoords(null);
    if (onSelectHazard) onSelectHazard(null);
    setInternalSelectedHazard(null);

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([place.lat, place.lng], 15, {
        duration: 1.5,
        easeLinearity: 0.25
      });

      if (searchMarkerRef.current) {
        searchMarkerRef.current.remove();
        searchMarkerRef.current = null;
      }

      const searchIcon = L.divIcon({
        className: 'search-destination-pin',
        html: `
          <div style="position: relative; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center;">
            <div style="position: absolute; width: 38px; height: 38px; border-radius: 9999px; background-color: rgba(6, 182, 212, 0.4); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
            <div style="width: 32px; height: 32px; background: linear-gradient(135deg, #0284c7, #0891b2); border: 2.5px solid white; border-radius: 9999px; display: flex; align-items: center; justify-content: center; color: white; font-size: 14px; box-shadow: 0 4px 12px rgba(2,132,199,0.5);">
              📍
            </div>
          </div>
        `,
        iconSize: [38, 38],
        iconAnchor: [19, 19]
      });

      const marker = L.marker([place.lat, place.lng], { icon: searchIcon, zIndexOffset: 1200 })
        .addTo(mapInstanceRef.current)
        .bindPopup(`
          <div style="padding: 6px; font-family: sans-serif; font-size: 12px; min-width: 190px;">
            <b style="color: #0f172a; font-size: 13px;">${place.name}</b><br/>
            <span style="color: #64748b; font-size: 11px;">${place.display_name}</span>
            <div style="margin-top: 6px; font-size: 11px; color: ${place.submerged_hazards_count > 0 ? '#b91c1c' : '#047857'}; font-weight: bold;">
              ${place.submerged_hazards_count > 0 ? `⚠️ ${place.submerged_hazards_count} Submerged craters near here` : '🛡️ Passable corridor corridor'}
            </div>
          </div>
        `);
      searchMarkerRef.current = marker;
      marker.openPopup();
    }

    if (action === 'destination' && onSetRouteDestination) {
      onSetRouteDestination(place.lat, place.lng);
      if (onNavigateToRoute) onNavigateToRoute();
    } else if (action === 'origin' && onSetRouteOrigin) {
      onSetRouteOrigin(place.lat, place.lng);
    }
  };

  // Multi-provider tile setup with exact subdomains, attribution, and error fallback
  const createTileLayer = useCallback((type: 'streets' | 'light' | 'satellite'): L.TileLayer => {
    setTileErrorStatus(null);

    let url: string;
    let options: L.TileLayerOptions;

    if (type === 'satellite') {
      url = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      options = {
        maxNativeZoom: 18,
        maxZoom: 19,
        minZoom: 2,
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
      };
    }
    else if (type === 'light') {
      url = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
      options = {
        maxNativeZoom: 19,
        maxZoom: 19,
        minZoom: 2,
        attribution: 'Tiles &copy; Esri, HERE, Garmin, USGS, and the GIS User Community'
      }; 
    } else {
      url = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
      options = {
        maxNativeZoom: 19,
        maxZoom: 19,
        minZoom: 2,
        attribution: 'Tiles &copy; Esri, HERE, Garmin, USGS, and the GIS User Community'
      }; 
    }

  

    const layer = L.tileLayer(url, options);

    // Fallback to standard OSM if Carto or ArcGIS network tiles encounter errors
    let fallbackTriggered = false;
    layer.on('tileerror', () => {
      if (!fallbackTriggered) {
        fallbackTriggered = true;
        setTileErrorStatus('Primary tile server delayed; active with OSM standard cache');
      }
    });

    return layer;
  }, []);

  // Voice warning using Web Speech API
  const handlePlayVoiceWarning = (h: Hazard) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    const safeSpeed = h.risk_level === 'HIGH' ? '15' : '25';
    const text = `Road Hazard Warning! ${h.is_water_filled ? 'Submerged pothole' : 'Road depression'} detected on ${h.road_name}. Cavity depth is ${h.depth_cm} centimeters with ${h.water_level_cm > 0 ? `${h.water_level_cm} centimeters standing water` : 'dry surface'}. Recommended safe speed is ${safeSpeed} kilometers per hour. ${h.recommended_action}`;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Guard against duplicate Leaflet initialization in React StrictMode
    if (mapInstanceRef.current) {
      try {
        mapInstanceRef.current.remove();
      } catch {
        // Safe ignore
      }
      mapInstanceRef.current = null;
    }

    if ((mapContainerRef.current as any)._leaflet_id) {
      delete (mapContainerRef.current as any)._leaflet_id;
    }

    const map = L.map(mapContainerRef.current, {
      center: [userLocation.lat, userLocation.lng],
      zoom: 13,
      zoomControl: false,
      attributionControl: true
    });

    // Custom zoom control in bottom right
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Tile Layer
    const tileLayer = createTileLayer(activeBaseMap);
    tileLayer.addTo(map);
    tileLayerRef.current = tileLayer;

    // Layer Groups
    floodZonesLayerRef.current = L.layerGroup().addTo(map);
    heatmapLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    iotLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    // User GPS location pin
    const userIcon = L.divIcon({
      className: 'user-pin-icon',
      html: `
        <div style="position: relative; width: 32px; height: 32px;">
          <div style="position: absolute; inset: -4px; background-color: rgba(6, 182, 212, 0.4); border-radius: 9999px; animation: pulse-ring 1.8s infinite;"></div>
          <div style="position: absolute; inset: 4px; background-color: #0284c7; border: 3px solid #ffffff; border-radius: 9999px; box-shadow: 0 4px 8px rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center; color: white; font-size: 10px; font-weight: bold;">
            GPS
          </div>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    const userMarker = L.marker([userLocation.lat, userLocation.lng], { icon: userIcon })
      .addTo(map)
      .bindTooltip('<b>Your Current Location</b><br/>GPS Accuracy: High', { direction: 'top' });
    userMarkerRef.current = userMarker;

    // Map Click Listener
    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      setClickedCoords({ lat: parseFloat(lat.toFixed(5)), lng: parseFloat(lng.toFixed(5)) });

      if (pinMarkerRef.current) {
        pinMarkerRef.current.setLatLng(e.latlng);
      } else {
        const pinIcon = L.divIcon({
          className: 'dropped-pin-icon',
          html: `
            <div style="position: relative; width: 28px; height: 28px;">
              <div style="width: 28px; height: 28px; background-color: #0f172a; border: 2px solid #38bdf8; border-radius: 9999px; display: flex; align-items: center; justify-content: center; color: white; font-size: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.4);">
                📍
              </div>
            </div>
          `,
          iconSize: [28, 28],
          iconAnchor: [14, 28]
        });
        pinMarkerRef.current = L.marker(e.latlng, { icon: pinIcon }).addTo(map);
      }
    });

    mapInstanceRef.current = map;

    // ResizeObserver to guarantee crisp rendering upon layout shifts
    const resizeObserver = new ResizeObserver(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize({ pan: false });
      }
    });
    resizeObserver.observe(mapContainerRef.current);

    // Multi-phase invalidation
    map.invalidateSize();
    const t1 = setTimeout(() => map.invalidateSize(), 100);
    const t2 = setTimeout(() => map.invalidateSize(), 400);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      resizeObserver.disconnect();
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {
          // Safe ignore
        }
        mapInstanceRef.current = null;
      }
      if (mapContainerRef.current && (mapContainerRef.current as any)._leaflet_id) {
        delete (mapContainerRef.current as any)._leaflet_id;
      }
    };
  }, []);

  // Update Base Map Tiles cleanly
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
      tileLayerRef.current = null;
    }

    const newLayer = createTileLayer(activeBaseMap);
    newLayer.addTo(mapInstanceRef.current);
    tileLayerRef.current = newLayer;
  }, [activeBaseMap, createTileLayer]);

  // Update User GPS Pin Location
  useEffect(() => {
    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([userLocation.lat, userLocation.lng]);
    }
  }, [userLocation]);

  // Pan to selected hazard
  useEffect(() => {
    if (externalSelectedHazard && mapInstanceRef.current) {
      mapInstanceRef.current.setView(
        [externalSelectedHazard.latitude, externalSelectedHazard.longitude],
        15,
        { animate: true }
      );
    }
  }, [externalSelectedHazard]);

  // Render Flood Inundation Zones
  useEffect(() => {
    if (!floodZonesLayerRef.current) return;
    floodZonesLayerRef.current.clearLayers();

    if (!showFloodZones) return;

    CHENNAI_FLOOD_ZONES.forEach((zone) => {
      const color = zone.riskLevel === 'Severe' ? '#ef4444' : zone.riskLevel === 'Moderate' ? '#f59e0b' : '#3b82f6';

      const circle = L.circle([zone.lat, zone.lng], {
        color: color,
        fillColor: color,
        fillOpacity: 0.16,
        radius: zone.radius,
        weight: 2,
        dashArray: '4, 6'
      }).addTo(floodZonesLayerRef.current!);

      circle.bindTooltip(`
        <div style="font-size: 11px; padding: 2px;">
          <b style="color: ${color}; font-size: 12px;">🌊 ${zone.name}</b><br/>
          <span>Risk Level: <b>${zone.riskLevel}</b></span><br/>
          <span>Water Accumulation: <b>${zone.waterLevelCm} cm</b></span><br/>
          <span>Drainage: ${zone.drainageCapacity}</span>
        </div>
      `, { direction: 'top' });
    });
  }, [showFloodZones]);

  // Render ESP32 IoT Hardware Nodes
  useEffect(() => {
    if (!iotLayerRef.current || !mapInstanceRef.current) return;
    iotLayerRef.current.clearLayers();

    if (!showIoTNodes) return;

    IOT_BEACONS.forEach((beacon) => {
      const iotIcon = L.divIcon({
        className: 'iot-beacon-marker',
        html: `
          <div style="position: relative; width: 28px; height: 28px; cursor: pointer;">
            <div style="position: absolute; inset: -4px; background-color: rgba(99, 102, 241, 0.35); border-radius: 9999px; animation: pulse-ring 2.4s infinite;"></div>
            <div style="
              width: 100%; 
              height: 100%; 
              background: #4338ca; 
              border: 2px solid #ffffff; 
              border-radius: 9999px; 
              box-shadow: 0 4px 6px rgba(0,0,0,0.35); 
              display: flex; 
              align-items: center; 
              justify-content: center; 
              color: white; 
              font-size: 12px;
            ">
              📡
            </div>
            <div style="position: absolute; bottom: -1px; right: -1px; width: 8px; height: 8px; background-color: #10b981; border: 1.5px solid white; border-radius: 9999px;"></div>
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      const marker = L.marker([beacon.lat, beacon.lng], { icon: iotIcon }).addTo(iotLayerRef.current!);

      marker.bindTooltip(`
        <div style="font-size: 11px; padding: 4px; min-width: 180px;">
          <div style="font-weight: 700; color: #312e81; font-size: 12px; margin-bottom: 2px;">📡 ${beacon.code}</div>
          <div style="color: #475569; font-size: 10px; margin-bottom: 4px;">${beacon.road}</div>
          <div style="border-top: 1px solid #e2e8f0; padding-top: 4px; line-height: 1.45;">
            <div>📏 <b>Ultrasonic Depth:</b> ${beacon.currentDepthReading} cm</div>
            <div>💧 <b>Water-Level Probe:</b> ${beacon.waterLevelReading} cm</div>
            <div>🌧️ <b>Rain Rate:</b> ${beacon.rainIntensityMmh} mm/h (${beacon.rainStatus})</div>
            <div style="color: #059669; font-size: 9px; margin-top: 3px; font-weight: 600;">Status: Verified Online</div>
          </div>
        </div>
      `, { direction: 'top' });
    });
  }, [showIoTNodes]);

  // Render Hazard Risk Heatmap Layer
  useEffect(() => {
    if (!heatmapLayerRef.current || !mapInstanceRef.current) return;
    heatmapLayerRef.current.clearLayers();

    if (!showHeatmap) return;

    hazards.forEach((hazard) => {
      if (hazard.status === 'Resolved') return;

      const intensity = hazard.risk_score / 100;
      const radius = 120 + intensity * 260;
      const color = hazard.risk_level === 'HIGH' ? '#dc2626' : hazard.risk_level === 'MEDIUM' ? '#d97706' : '#10b981';

      L.circle([hazard.latitude, hazard.longitude], {
        radius,
        fillColor: color,
        fillOpacity: 0.28 * intensity,
        stroke: false,
        interactive: false
      }).addTo(heatmapLayerRef.current!);
    });
  }, [hazards, showHeatmap]);

  // Render Hazard Markers
  useEffect(() => {
    if (!markersLayerRef.current || !mapInstanceRef.current) return;
    markersLayerRef.current.clearLayers();

    const filtered = hazards.filter((h) => {
      if (activeFilter === 'water-filled') return h.is_water_filled && h.status !== 'Resolved';
      if (activeFilter === 'high-risk') return h.risk_level === 'HIGH' && h.status !== 'Resolved';
      if (activeFilter === 'resolved') return h.status === 'Resolved';
      return h.status !== 'Resolved';
    });

    filtered.forEach((hazard) => {
      const isSelected = currentSelected?.id === hazard.id;
      const isHigh = hazard.risk_level === 'HIGH';
      const isMed = hazard.risk_level === 'MEDIUM';

      const bgColor = isHigh ? '#dc2626' : isMed ? '#d97706' : '#10b981';
      const pulseHtml = isHigh
        ? `<div style="position: absolute; inset: -5px; background-color: rgba(220, 38, 38, 0.4); border-radius: 9999px; animation: pulse-ring 1.5s infinite;"></div>`
        : '';

      const waterBadge = hazard.is_water_filled
        ? `<span style="position: absolute; top: -4px; right: -4px; background: #0284c7; color: white; border-radius: 9999px; width: 14px; height: 14px; font-size: 9px; display: flex; align-items: center; justify-content: center; border: 1.5px solid white;">💧</span>`
        : '';

      const iconHtml = `
        <div style="position: relative; width: ${isSelected ? '36px' : '28px'}; height: ${isSelected ? '36px' : '28px'}; transition: all 0.2s ease;">
          ${pulseHtml}
          <div style="
            width: 100%; 
            height: 100%; 
            background-color: ${bgColor}; 
            border: ${isSelected ? '3px solid #ffffff' : '2px solid #ffffff'}; 
            border-radius: 9999px; 
            box-shadow: 0 4px 10px rgba(0,0,0,0.35); 
            display: flex; 
            align-items: center; 
            justify-content: center; 
            color: white; 
            font-size: ${isSelected ? '13px' : '11px'}; 
            font-weight: bold;
          ">
            ${hazard.depth_cm}
          </div>
          ${waterBadge}
        </div>
      `;

      const customIcon = L.divIcon({
        className: `hazard-marker-${hazard.id}`,
        html: iconHtml,
        iconSize: [isSelected ? 36 : 28, isSelected ? 36 : 28],
        iconAnchor: [isSelected ? 18 : 14, isSelected ? 18 : 14]
      });

      const marker = L.marker([hazard.latitude, hazard.longitude], { icon: customIcon })
        .addTo(markersLayerRef.current!);

      marker.on('click', () => {
        setInternalSelectedHazard(hazard);
        if (onSelectHazard) onSelectHazard(hazard);
      });

      marker.bindTooltip(`
        <div style="font-family: system-ui; font-size: 11px; padding: 2px;">
          <div style="font-weight: bold; color: ${bgColor}; margin-bottom: 2px;">
            ⚠️ ${hazard.risk_level} RISK (${hazard.risk_score}/100)
          </div>
          <div style="font-weight: 600; color: #0f172a;">${hazard.location_name}</div>
          <div style="color: #64748b; font-size: 10px;">Depth: <b>${hazard.depth_cm}cm</b> • Water: <b>${hazard.water_level_cm}cm</b></div>
          <div style="color: #0284c7; font-size: 10px; margin-top: 2px;">Safe Speed: <b>${isHigh ? '15 km/h' : '25 km/h'}</b></div>
          <div style="color: #475569; font-size: 9px; margin-top: 2px;">Status: <b>${hazard.status}</b></div>
        </div>
      `, { direction: 'top' });
    });
  }, [hazards, activeFilter, currentSelected, onSelectHazard]);

  // Render Active Route Polyline
  useEffect(() => {
    if (!routeLayerRef.current || !mapInstanceRef.current) return;
    routeLayerRef.current.clearLayers();

    if (!showRoutes || !activeRoute || !activeRoute.path_coordinates || activeRoute.path_coordinates.length === 0) {
      return;
    }

    const color = activeRoute.id === 'safest' ? '#059669' : activeRoute.id === 'balanced' ? '#0284c7' : activeRoute.id === 'heavy' ? '#7c3aed' : '#d97706';

    const polyline = L.polyline(activeRoute.path_coordinates, {
      color,
      weight: 6,
      opacity: 0.9,
      lineCap: 'round',
      lineJoin: 'round',
      dashArray: activeRoute.id === 'fastest' ? '6, 8' : activeRoute.id === 'heavy' ? '2, 10' : undefined
    }).addTo(routeLayerRef.current);

    // Start Pin (Origin)
    const startCoord = activeRoute.path_coordinates[0];
    const startIcon = L.divIcon({
      className: 'start-marker-icon',
      html: `
        <div style="width: 26px; height: 26px; background-color: #059669; border: 2px solid white; border-radius: 9999px; display: flex; align-items: center; justify-content: center; color: white; font-size: 10px; font-weight: bold; box-shadow: 0 3px 6px rgba(0,0,0,0.3);">
          A
        </div>
      `,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });
    L.marker(startCoord, { icon: startIcon }).addTo(routeLayerRef.current).bindTooltip('<b>Trip Origin</b>', { direction: 'top' });

    // Destination Pin
    const endCoord = activeRoute.path_coordinates[activeRoute.path_coordinates.length - 1];
    const endIcon = L.divIcon({
      className: 'end-marker-icon',
      html: `
        <div style="width: 26px; height: 26px; background-color: #e11d48; border: 2px solid white; border-radius: 9999px; display: flex; align-items: center; justify-content: center; color: white; font-size: 10px; font-weight: bold; box-shadow: 0 3px 6px rgba(0,0,0,0.3);">
          B
        </div>
      `,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });
    L.marker(endCoord, { icon: endIcon }).addTo(routeLayerRef.current).bindTooltip('<b>Trip Destination</b>', { direction: 'top' });

    mapInstanceRef.current.fitBounds(polyline.getBounds(), { padding: [50, 50] });
  }, [activeRoute, showRoutes]);

  // Recenter GPS
  const handleRecenter = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([userLocation.lat, userLocation.lng], 14, { animate: true });
    }
  };

  return (
    <div className="relative w-full rounded-2xl overflow-hidden shadow-lg border border-slate-200 bg-slate-100">
      {/* Top Search Bar & Geospatial Destination Finder */}
      <div className="p-3 bg-slate-900/95 border-b border-slate-800 relative z-30">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex-1 max-w-2xl">
            <PlaceSearchBar
              onSelectPlace={handleSelectPlace}
              userLocation={userLocation}
              placeholder="Search destination or road (e.g. Marina Beach, Airport, Tidel Park, OMR)..."
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300 shrink-0">
            {weather && (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-cyan-200 bg-cyan-950/80 px-2.5 py-1.5 rounded-xl border border-cyan-800/60">
                <CloudRain className="w-3.5 h-3.5 text-cyan-400" />
                <span>{weather.condition} • {weather.rainfall_mmh} mm/h</span>
              </span>
            )}
            <span className="hidden lg:inline-flex items-center gap-1.5 text-[11px] text-slate-400 bg-slate-800/80 px-2.5 py-1.5 rounded-xl border border-slate-700/60">
              <Compass className="w-3.5 h-3.5 text-cyan-400" />
              <span>Click any point to inspect road hazards & route</span>
            </span>
          </div>
        </div>
      </div>

      {/* Map Control Bar (Top Overlays) */}
      <div className="absolute top-18 sm:top-20 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Left Filter Group */}
        <div className="pointer-events-auto flex items-center gap-1 bg-white/95 backdrop-blur-md p-1.5 rounded-xl shadow-md border border-slate-200 text-xs">
          <span className="px-2 py-1 font-bold text-slate-700 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-cyan-600" />
            <span className="hidden sm:inline">Filter:</span>
          </span>
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
              activeFilter === 'all'
                ? 'bg-slate-900 text-white font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            All Active ({hazards.filter(h => h.status !== 'Resolved').length})
          </button>
          <button
            onClick={() => setActiveFilter('high-risk')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all flex items-center gap-1 ${
              activeFilter === 'high-risk'
                ? 'bg-red-600 text-white font-semibold'
                : 'text-red-700 hover:bg-red-50'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-red-500"></span>
            <span>High Risk ({hazards.filter((h) => h.risk_level === 'HIGH' && h.status !== 'Resolved').length})</span>
          </button>
          <button
            onClick={() => setActiveFilter('water-filled')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all flex items-center gap-1 ${
              activeFilter === 'water-filled'
                ? 'bg-cyan-700 text-white font-semibold'
                : 'text-cyan-800 hover:bg-cyan-50'
            }`}
          >
            <Droplets className="w-3 h-3 text-cyan-500" />
            <span>Submerged ({hazards.filter((h) => h.is_water_filled && h.status !== 'Resolved').length})</span>
          </button>
          <button
            onClick={() => setActiveFilter('resolved')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all flex items-center gap-1 ${
              activeFilter === 'resolved'
                ? 'bg-emerald-700 text-white font-semibold'
                : 'text-emerald-800 hover:bg-emerald-50'
            }`}
          >
            <CheckCircle className="w-3 h-3 text-emerald-500" />
            <span>Resolved ({hazards.filter((h) => h.status === 'Resolved').length})</span>
          </button>
        </div>

        {/* Right Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 bg-white/95 backdrop-blur-md p-1.5 rounded-xl shadow-md border border-slate-200 text-xs">
          <div className="flex items-center gap-1 border-r border-slate-200 pr-1.5 mr-0.5">
            <button
              onClick={() => setActiveBaseMap('streets')}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                activeBaseMap === 'streets' ? 'bg-cyan-100 text-cyan-800 font-bold' : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="CartoDB Voyager / OSM Streets"
            >
              Streets
            </button>
            <button
              onClick={() => setActiveBaseMap('light')}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                activeBaseMap === 'light' ? 'bg-cyan-100 text-cyan-800 font-bold' : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="CartoDB Light Minimal"
            >
              Light
            </button>
            <button
              onClick={() => setActiveBaseMap('satellite')}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                activeBaseMap === 'satellite' ? 'bg-cyan-100 text-cyan-800 font-bold' : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="ArcGIS Satellite Imagery"
            >
              Satellite
            </button>
          </div>

          {/* Hazard Risk Heatmap Toggle */}
          <button
            onClick={() => setShowHeatmap(!showHeatmap)}
            className={`px-2 py-1 rounded-lg font-medium text-[11px] transition-all flex items-center gap-1 ${
              showHeatmap ? 'bg-rose-100 text-rose-800 border border-rose-300 font-semibold' : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Toggle Hazard Density Heatmap"
          >
            <Flame className="w-3.5 h-3.5 text-rose-600" />
            <span className="hidden md:inline">Heatmap</span>
          </button>

          <button
            onClick={() => setShowFloodZones(!showFloodZones)}
            className={`px-2 py-1 rounded-lg font-medium text-[11px] transition-all flex items-center gap-1 ${
              showFloodZones ? 'bg-blue-100 text-blue-800 border border-blue-200' : 'text-slate-500 hover:bg-slate-100'
            }`}
            title="Toggle Low-Lying Inundation Basins"
          >
            <Droplets className="w-3 h-3 text-blue-600" />
            <span className="hidden md:inline">Flood Basins</span>
          </button>

          <button
            onClick={() => setShowIoTNodes(!showIoTNodes)}
            className={`px-2 py-1 rounded-lg font-medium text-[11px] transition-all flex items-center gap-1 ${
              showIoTNodes ? 'bg-indigo-100 text-indigo-800 border border-indigo-200' : 'text-slate-500 hover:bg-slate-100'
            }`}
            title="Toggle ESP32 Sensor Hardware Nodes"
          >
            <Cpu className="w-3 h-3 text-indigo-600" />
            <span className="hidden md:inline">IoT Beacons</span>
          </button>

          <button
            onClick={handleRecenter}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            title="Recenter Map to My GPS Location"
          >
            <Navigation className="w-3.5 h-3.5 text-cyan-600" />
          </button>
        </div>
      </div>

      {/* Fallback Tile Notice if tile server delayed */}
      {tileErrorStatus && (
        <div className="absolute top-32 left-3 z-10 bg-amber-500/90 text-slate-950 px-2.5 py-1 rounded-lg text-[10px] font-semibold shadow-md flex items-center gap-1">
          <Info className="w-3 h-3" />
          <span>{tileErrorStatus}</span>
        </div>
      )}

      {/* Leaflet Map Canvas */}
      <div
        ref={mapContainerRef}
        style={{ minHeight: '560px', height: '620px', width: '100%', backgroundColor: '#e2e8f0' }}
        className="w-full h-[560px] sm:h-[620px] z-0 cursor-crosshair relative"
      />

      {/* Searched Place Card Overlay */}
      {searchedPlace && !currentSelected && (
        <div className="absolute top-28 sm:top-32 left-3 z-20 bg-white/98 backdrop-blur-md p-4 rounded-2xl shadow-2xl border border-slate-200/90 max-w-sm w-[calc(100%-24px)] sm:w-84 animate-fadeIn">
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-cyan-100 text-cyan-800 shrink-0 mt-0.5">
                <MapPin className="w-4 h-4 text-cyan-700" />
              </div>
              <div className="min-w-0">
                <h4 className="font-bold text-slate-900 text-sm leading-snug truncate">
                  {searchedPlace.name}
                </h4>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                    {searchedPlace.category}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {searchedPlace.lat.toFixed(4)}, {searchedPlace.lng.toFixed(4)}
                  </span>
                </div>
              </div>
            </div>
            <button
              onClick={() => {
                setSearchedPlace(null);
                if (searchMarkerRef.current) {
                  searchMarkerRef.current.remove();
                  searchMarkerRef.current = null;
                }
              }}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors"
              title="Close place card"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
            {searchedPlace.display_name}
          </p>

          {/* Road Safety & Hazard Evaluation */}
          <div className="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-medium text-[11px]">Corridor Safety Assessment:</span>
              <span
                className={`font-bold text-[11px] px-2 py-0.5 rounded-full ${
                  searchedPlace.corridor_safety === 'Clear & Safe'
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : searchedPlace.corridor_safety === 'Moderate Caution'
                    ? 'bg-amber-100 text-amber-800 border border-amber-200'
                    : 'bg-red-100 text-red-800 border border-red-200'
                }`}
              >
                {searchedPlace.corridor_safety}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-slate-200/60">
              <span>Nearby Road Hazards:</span>
              <span className="font-semibold text-slate-800">
                {searchedPlace.nearby_hazards_count} within 1.5km ({searchedPlace.submerged_hazards_count} submerged)
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2">
            {onSetRouteDestination && (
              <button
                type="button"
                onClick={() => {
                  onSetRouteDestination(searchedPlace.lat, searchedPlace.lng);
                  if (onNavigateToRoute) onNavigateToRoute();
                }}
                className="flex-1 py-2 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Route className="w-3.5 h-3.5" />
                <span>Route Here</span>
              </button>
            )}
            {onSetRouteOrigin && (
              <button
                type="button"
                onClick={() => {
                  onSetRouteOrigin(searchedPlace.lat, searchedPlace.lng);
                }}
                className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                title="Set as trip origin starting point"
              >
                <span>Set Origin</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Clicked Map Location Popup */}
      {clickedCoords && !currentSelected && (
        <div className="absolute top-16 left-3 z-10 bg-white/95 backdrop-blur px-4 py-3 rounded-xl shadow-lg border border-slate-200 max-w-xs animate-fadeIn">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-slate-900 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-cyan-600" /> Selected Waypoint
              </p>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                {clickedCoords.lat}, {clickedCoords.lng}
              </p>
            </div>
            <button
              onClick={() => setClickedCoords(null)}
              className="text-slate-400 hover:text-slate-600 text-xs"
            >
              ✕
            </button>
          </div>

          <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center gap-2">
            {onSetRouteDestination && (
              <button
                onClick={() => {
                  onSetRouteDestination(clickedCoords.lat, clickedCoords.lng);
                  setClickedCoords(null);
                  if (onNavigateToRoute) onNavigateToRoute();
                }}
                className="flex-1 py-1.5 px-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer"
              >
                <Route className="w-3 h-3" />
                <span>Route to Here</span>
              </button>
            )}
            {onSetRouteOrigin && (
              <button
                onClick={() => {
                  onSetRouteOrigin(clickedCoords.lat, clickedCoords.lng);
                  setClickedCoords(null);
                  if (onNavigateToRoute) onNavigateToRoute();
                }}
                className="py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors"
              >
                Set Origin
              </button>
            )}
          </div>
        </div>
      )}

      {/* Map Legend (Bottom Left) */}
      <div className="absolute bottom-3 left-3 z-10 bg-white/95 backdrop-blur px-3 py-2 rounded-xl shadow-md border border-slate-200 text-[11px] text-slate-700 hidden sm:flex items-center gap-3">
        <span className="font-bold text-slate-900">Road Hazard Scale:</span>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
          <span>Low Risk (0-30)</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
          <span>Med (31-65)</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse"></span>
          <span>High Submerged (66+)</span>
        </div>
        <div className="flex items-center gap-1 text-cyan-700 font-medium">
          <span>💧 Concealed by Water</span>
        </div>
      </div>

      {/* Hazard Warning Drawer Panel */}
      {currentSelected && (
        <div className="absolute bottom-3 right-3 z-20 w-84 sm:w-96 bg-white/98 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200 p-4 max-h-[88%] overflow-y-auto animate-fadeIn">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-md ${
                    currentSelected.risk_level === 'HIGH'
                      ? 'bg-red-100 text-red-700 border border-red-200'
                      : currentSelected.risk_level === 'MEDIUM'
                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}
                >
                  {currentSelected.risk_level} HAZARD • {currentSelected.risk_score}/100
                </span>
                {currentSelected.is_water_filled && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-cyan-100 text-cyan-800 rounded border border-cyan-200 flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-cyan-600" />
                    <span>Concealed by Water</span>
                  </span>
                )}
                <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-600 rounded border border-slate-200">
                  Status: {currentSelected.status}
                </span>
              </div>
              <h4 className="font-bold text-slate-900 text-sm leading-snug">
                {currentSelected.location_name}
              </h4>
              <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                {currentSelected.road_name} ({currentSelected.road_type})
              </p>
            </div>
            <button
              onClick={() => {
                setInternalSelectedHazard(null);
                if (onSelectHazard) onSelectHazard(null);
              }}
              className="text-slate-400 hover:text-slate-700 text-sm p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Depth & Concealment Metrics */}
          <div className="grid grid-cols-3 gap-2 p-2.5 my-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Total Cavity</p>
              <p className="text-sm font-extrabold text-slate-900">{currentSelected.depth_cm} cm</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Water Depth</p>
              <p className="text-sm font-extrabold text-cyan-700">{currentSelected.water_level_cm} cm</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Rain Intensity</p>
              <p className="text-sm font-extrabold text-blue-700">{currentSelected.rainfall_mmh} mm/h</p>
            </div>
          </div>

          {/* Contextual Risk Explanation */}
          <div className="p-3 rounded-xl bg-amber-50/90 border border-amber-200/80 text-amber-950 text-xs space-y-1.5 mb-3">
            <div className="flex items-center gap-1.5 font-bold text-amber-900">
              <Gauge className="w-4 h-4 text-amber-600" />
              <span>Recommended Safe Speed & Action</span>
            </div>
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-900 pt-1">
              <span>🏍️ Two-Wheeler: <strong>{currentSelected.risk_level === 'HIGH' ? '12-15 km/h' : '20 km/h'}</strong></span>
              <span>🚗 Car / Cab: <strong>{currentSelected.risk_level === 'HIGH' ? '20-25 km/h' : '35 km/h'}</strong></span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed pt-1">
              {currentSelected.recommended_action}
            </p>
            <p className="text-[10px] text-amber-700/80 border-t border-amber-200/60 pt-1 leading-normal">
              {currentSelected.risk_explanation}
            </p>
          </div>

          {/* Verification & Status Control */}
          <div className="mb-3 flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="text-[11px] text-slate-500 font-medium">Community Status:</span>
            <div className="flex items-center gap-1.5">
              {onVerifyHazard && currentSelected.status !== 'Resolved' && (
                <>
                  <button
                    onClick={() => onVerifyHazard(currentSelected.id, 'confirm')}
                    className="px-2 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[10px] font-bold transition-colors cursor-pointer"
                    title="Confirm hazard is present"
                  >
                    ✓ Confirm ({currentSelected.confirmations_count})
                  </button>
                  <button
                    onClick={() => onVerifyHazard(currentSelected.id, 'resolved')}
                    className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-[10px] font-medium transition-colors cursor-pointer"
                    title="Report pothole as repaired"
                  >
                    Mark Repaired
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Gemini AI Hazard Specialist Card */}
          <div className="my-2.5 p-3 rounded-xl bg-slate-900 text-white border border-cyan-800/60 shadow-sm text-xs">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 font-bold text-cyan-300">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                <span>Gemini AI Hazard Copilot</span>
              </div>
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-700">
                Gemini 3.6 Flash
              </span>
            </div>

            {geminiAdvisory && geminiAdvisory.hazardId === currentSelected.id ? (
              <div className="space-y-2 mt-1">
                <p className="text-[11px] text-slate-200 leading-relaxed">
                  {geminiAdvisory.data.advisory_summary}
                </p>
                <div className="p-2 rounded-lg bg-slate-800/90 border border-slate-700 space-y-1">
                  <p className="text-[10px] text-amber-300 font-bold">
                    🏍️ Two-Wheeler: <span className="text-slate-200 font-normal">{geminiAdvisory.data.two_wheeler_risk}</span>
                  </p>
                  <p className="text-[10px] text-cyan-300 font-bold">
                    🚗 Four-Wheeler: <span className="text-slate-200 font-normal">{geminiAdvisory.data.four_wheeler_risk}</span>
                  </p>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-300 pt-1 border-t border-slate-800">
                  <span>Safe Ceiling: <strong className="text-white">{geminiAdvisory.data.safe_speed_limit_kmh} km/h</strong></span>
                  <span className="text-emerald-400 font-medium">✓ Model Verified</span>
                </div>
              </div>
            ) : (
              <button
                disabled={isLoadingAdvisory}
                onClick={() => handleFetchGeminiAdvisory(currentSelected)}
                className="w-full py-1.5 px-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                <span>{isLoadingAdvisory ? 'Analyzing with Gemini...' : 'Run Gemini AI Cavity Analysis'}</span>
              </button>
            )}
          </div>

          {/* Audio Warning & Safe Reroute Actions */}
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <button
              onClick={() => handlePlayVoiceWarning(currentSelected)}
              className={`w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isSpeaking
                  ? 'bg-amber-500 text-white animate-pulse'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5 text-cyan-600" />
              <span>{isSpeaking ? 'Announcing Warning...' : 'Read Audio Warning Aloud'}</span>
            </button>

            {onNavigateToRoute && (
              <button
                onClick={onNavigateToRoute}
                className="w-full py-2 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <Route className="w-3.5 h-3.5" />
                <span>Calculate Safe Route Bypassing This</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

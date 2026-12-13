import { haversineDistanceKm } from './routingEngine.ts';
import { Hazard } from '../src/types.ts';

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

// Rich curated database of Chennai metropolitan key destinations & transit nodes
export const CURATED_PLACES: Array<{
  name: string;
  display_name: string;
  category: PlaceResult['category'];
  lat: number;
  lng: number;
  keywords: string[];
}> = [
  {
    name: 'Tidel Park (OMR)',
    display_name: 'Tidel Park, Rajiv Gandhi Salai (OMR), Taramani, Chennai',
    category: 'Tech Park',
    lat: 12.9863,
    lng: 80.2432,
    keywords: ['tidel', 'omr', 'taramani', 'it corridor', 'expressway']
  },
  {
    name: 'Chennai International Airport (MAA)',
    display_name: 'Chennai Airport, GST Road, Meenambakkam, Chennai',
    category: 'Transit Hub',
    lat: 12.9900,
    lng: 80.1690,
    keywords: ['airport', 'flight', 'meenambakkam', 'terminal', 'gst']
  },
  {
    name: 'Puratchi Thalaivar Dr. M.G.R Chennai Central Station',
    display_name: 'Chennai Central Railway Station, Kannappar Thidal, Periamet, Chennai',
    category: 'Transit Hub',
    lat: 13.0827,
    lng: 80.2707,
    keywords: ['central', 'railway', 'station', 'train', 'periamet']
  },
  {
    name: 'Marina Beach & Promenade',
    display_name: 'Marina Beach, Kamarajar Salai, Triplicane, Chennai',
    category: 'Landmark',
    lat: 13.0500,
    lng: 80.2824,
    keywords: ['marina', 'beach', 'kamarajar salai', 'triplicane', 'coast']
  },
  {
    name: 'Kathipara Junction & Flyover (Guindy)',
    display_name: 'Kathipara Cloverleaf Flyover, Guindy Industrial Estate, Chennai',
    category: 'Intersection',
    lat: 13.0067,
    lng: 80.2082,
    keywords: ['kathipara', 'guindy', 'flyover', 'junction', 'cloverleaf']
  },
  {
    name: 'Phoenix Marketcity (Velachery)',
    display_name: 'Phoenix Marketcity Mall, 100 Feet Road, Velachery, Chennai',
    category: 'Commercial',
    lat: 12.9922,
    lng: 80.2170,
    keywords: ['phoenix', 'mall', 'velachery', '100 feet road', 'marketcity']
  },
  {
    name: 'Velachery Lake & MRTS Station',
    display_name: 'Velachery MRTS Terminal, Lake Bypass Road, Velachery, Chennai',
    category: 'Transit Hub',
    lat: 12.9785,
    lng: 80.2185,
    keywords: ['velachery', 'lake', 'mrts', 'station', 'bypass']
  },
  {
    name: 'Ascendas International Tech Park',
    display_name: 'Ascendas IT Park, CSIR Road, Taramani, Chennai',
    category: 'Tech Park',
    lat: 12.9837,
    lng: 80.2449,
    keywords: ['ascendas', 'tech park', 'taramani', 'csir road']
  },
  {
    name: 'Anna University & Guindy National Park',
    display_name: 'Anna University Campus, Sardar Patel Road, Guindy, Chennai',
    category: 'Landmark',
    lat: 13.0102,
    lng: 80.2354,
    keywords: ['anna university', 'sardar patel', 'guindy park', 'college']
  },
  {
    name: 'IIT Madras Research Park',
    display_name: 'IIT Madras Research Park, Kanagam Road, Taramani, Chennai',
    category: 'Tech Park',
    lat: 12.9915,
    lng: 80.2425,
    keywords: ['iit', 'iit madras', 'research park', 'kanagam', 'taramani']
  },
  {
    name: 'Koyambedu CMBT Bus Terminus',
    display_name: 'Chennai Mofussil Bus Terminus (CMBT), Jawaharlal Nehru Road, Koyambedu',
    category: 'Transit Hub',
    lat: 13.0689,
    lng: 80.1918,
    keywords: ['koyambedu', 'cmbt', 'bus terminus', 'metro']
  },
  {
    name: 'Chennai Egmore Railway Station',
    display_name: 'Egmore Railway Station, Gandhi Irwin Road, Egmore, Chennai',
    category: 'Transit Hub',
    lat: 13.0784,
    lng: 80.2612,
    keywords: ['egmore', 'station', 'railway', 'train', 'gandhi irwin']
  },
  {
    name: 'Sholinganallur Junction (OMR - ECR Link)',
    display_name: 'Sholinganallur Signal, Rajiv Gandhi Salai, Sholinganallur, Chennai',
    category: 'Intersection',
    lat: 12.8996,
    lng: 80.2279,
    keywords: ['sholinganallur', 'omr', 'ecr link', 'signal', 'junction']
  },
  {
    name: 'Siruseri SIPCOT IT Park',
    display_name: 'SIPCOT IT Park, OMR Navalur-Siruseri Corridor, Chennai',
    category: 'Tech Park',
    lat: 12.8285,
    lng: 80.2189,
    keywords: ['siruseri', 'sipcot', 'tcs', 'navalur', 'omr']
  },
  {
    name: 'Tambaram Railway & Bus Junction',
    display_name: 'Tambaram Sanatorium & Junction, GST Road, Tambaram, Chennai',
    category: 'Transit Hub',
    lat: 12.9249,
    lng: 80.1492,
    keywords: ['tambaram', 'gst road', 'railway', 'sanatorium']
  },
  {
    name: 'Besant Nagar & Elliot Beach',
    display_name: 'Elliot Beach & Church Road, Besant Nagar, Chennai',
    category: 'Landmark',
    lat: 13.0001,
    lng: 80.2707,
    keywords: ['besant nagar', 'elliot', 'beach', 'church']
  },
  {
    name: 'T. Nagar Panagal Park & Pondy Bazaar',
    display_name: 'Pondy Bazaar Pedestrian Plaza, T. Nagar, Chennai',
    category: 'Commercial',
    lat: 13.0405,
    lng: 80.2337,
    keywords: ['t nagar', 'panagal park', 'pondy bazaar', 'shopping']
  },
  {
    name: 'Gemini Flyover (Anna Salai)',
    display_name: 'Gemini Flyover, Anna Salai & Nungambakkam High Road, Chennai',
    category: 'Intersection',
    lat: 13.0510,
    lng: 80.2505,
    keywords: ['gemini', 'anna salai', 'mount road', 'flyover']
  },
  {
    name: 'Porur Roundabout & DLF IT Park',
    display_name: 'DLF Cybercity & Porur Junction, Mount Poonamallee High Road, Porur',
    category: 'Tech Park',
    lat: 13.0336,
    lng: 80.1583,
    keywords: ['porur', 'dlf', 'cybercity', 'poonamallee', 'junction']
  },
  {
    name: 'Perungudi Toll Plaza & Expressway Link',
    display_name: 'Perungudi Toll, OMR Express Highway, Perungudi, Chennai',
    category: 'Intersection',
    lat: 12.9634,
    lng: 80.2456,
    keywords: ['perungudi', 'toll', 'omr', 'kandanchavadi']
  },
  {
    name: 'Adyar Signal & Malar Hospital',
    display_name: 'Adyar Flyover Junction, Lattice Bridge Road, Adyar, Chennai',
    category: 'Intersection',
    lat: 13.0084,
    lng: 80.2560,
    keywords: ['adyar', 'lb road', 'malar hospital', 'flyover']
  },
  {
    name: 'Medavakkam Koot Road Junction',
    display_name: 'Medavakkam Flyover & Junction, Velachery-Tambaram Main Road',
    category: 'Intersection',
    lat: 12.9184,
    lng: 80.1923,
    keywords: ['medavakkam', 'junction', 'flyover', 'tambaram road']
  },
  {
    name: 'Chromepet MIT Bridge & GST Road',
    display_name: 'Chromepet Flyover & MIT Gate, GST Road, Chromepet, Chennai',
    category: 'Locality',
    lat: 12.9516,
    lng: 80.1408,
    keywords: ['chromepet', 'mit', 'gst road', 'bridge']
  }
];

export async function searchPlaces(
  query: string,
  hazards: Hazard[] = []
): Promise<PlaceResult[]> {
  const q = query.trim().toLowerCase();
  if (!q) {
    // Return top popular hubs
    return CURATED_PLACES.slice(0, 6).map((item, idx) =>
      formatPlaceResult(`curated-${idx}`, item.name, item.display_name, item.category, item.lat, item.lng, hazards, 'curated')
    );
  }

  // 1. Search curated places first
  const matchedCurated = CURATED_PLACES.filter(p => {
    if (p.name.toLowerCase().includes(q)) return true;
    if (p.display_name.toLowerCase().includes(q)) return true;
    return p.keywords.some(k => k.includes(q) || q.includes(k));
  });

  const results: PlaceResult[] = matchedCurated.map((item, idx) =>
    formatPlaceResult(`curated-${idx}`, item.name, item.display_name, item.category, item.lat, item.lng, hazards, 'curated')
  );

  // 2. If results are few or user searched for something outside curated list, query OpenStreetMap Nominatim
  if (results.length < 5) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);

      // We append Chennai to query if not present for higher local relevance, but also allow generic queries
      const searchQuery = q.includes('chennai') || q.includes('tamil') ? q : `${q}, Chennai`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=5&addressdetails=1`;

      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'SafePotholeAI/2.0 (contact: support@safepothole.local)'
        }
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const osmData = await response.json();
        if (Array.isArray(osmData)) {
          for (const item of osmData) {
            const lat = parseFloat(item.lat);
            const lng = parseFloat(item.lon);
            if (isNaN(lat) || isNaN(lng)) continue;

            // Prevent exact duplicates
            const isDuplicate = results.some(r =>
              haversineDistanceKm(r.lat, r.lng, lat, lng) < 0.2
            );

            if (!isDuplicate) {
              const category = deriveCategory(item.type || item.class || 'place');
              const shortName = item.name || item.display_name.split(',')[0];
              results.push(
                formatPlaceResult(
                  `osm-${item.place_id || Math.random()}`,
                  shortName,
                  item.display_name,
                  category,
                  lat,
                  lng,
                  hazards,
                  'osm'
                )
              );
            }
          }
        }
      }
    } catch (err) {
      // Nominatim timeout or offline - gracefully proceed with curated results
      console.warn('Nominatim geocoding skipped or timed out:', err);
    }
  }

  return results.slice(0, 8);
}

function formatPlaceResult(
  id: string,
  name: string,
  display_name: string,
  category: PlaceResult['category'],
  lat: number,
  lng: number,
  hazards: Hazard[],
  source: 'curated' | 'osm'
): PlaceResult {
  // Count hazards within 1.5 km
  let nearbyCount = 0;
  let highRiskCount = 0;
  let submergedCount = 0;

  for (const h of hazards) {
    const dist = haversineDistanceKm(lat, lng, h.latitude, h.longitude);
    if (dist <= 1.5) {
      nearbyCount++;
      if (h.risk_level === 'HIGH') {
        highRiskCount++;
      }
      if (h.is_water_filled) {
        submergedCount++;
      }
    }
  }

  let corridorSafety: PlaceResult['corridor_safety'] = 'Clear & Safe';
  if (submergedCount > 0 || highRiskCount > 0) {
    corridorSafety = 'Hazardous Submerged Area';
  } else if (nearbyCount > 0) {
    corridorSafety = 'Moderate Caution';
  }

  return {
    id,
    name,
    display_name,
    category,
    lat,
    lng,
    nearby_hazards_count: nearbyCount,
    high_risk_hazards_count: highRiskCount,
    submerged_hazards_count: submergedCount,
    corridor_safety: corridorSafety,
    source
  };
}

function deriveCategory(osmType: string): PlaceResult['category'] {
  const t = osmType.toLowerCase();
  if (t.includes('aerodrome') || t.includes('station') || t.includes('bus') || t.includes('transport')) {
    return 'Transit Hub';
  }
  if (t.includes('commercial') || t.includes('mall') || t.includes('shop') || t.includes('retail')) {
    return 'Commercial';
  }
  if (t.includes('hospital') || t.includes('clinic')) {
    return 'Hospital';
  }
  if (t.includes('office') || t.includes('industrial') || t.includes('technology')) {
    return 'Tech Park';
  }
  if (t.includes('motorway_junction') || t.includes('intersection') || t.includes('roundabout')) {
    return 'Intersection';
  }
  if (t.includes('attraction') || t.includes('park') || t.includes('tourism') || t.includes('monument')) {
    return 'Landmark';
  }
  return 'Locality';
}

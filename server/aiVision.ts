import { GoogleGenAI } from '@google/genai';

export interface VisionAnalysisResult {
  pothole_detected: boolean;
  estimated_depth_cm: number;
  water_coverage_pct: number;
  water_level_cm: number;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  risk_probability_pct: number;
  confidence_score: number;
  analysis_mode: 'Gemini 3.8 Flash Vision AI' | 'Simulated Computer-Vision Heuristic';
  observations: string;
}

export async function analyzePotholeImage(imageBase64?: string, filename?: string): Promise<VisionAnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey && imageBase64 && imageBase64.includes(',')) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const parts = imageBase64.split(',');
      const mimeType = parts[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
      const base64Data = parts[1];

      const prompt = `Analyze this road photograph for pothole and waterlogging risks.
Respond ONLY with a JSON object in this exact schema:
{
  "pothole_detected": boolean,
  "estimated_depth_cm": number (e.g. 5 to 25),
  "water_coverage_pct": number (0 to 100),
  "water_level_cm": number (0 to 20),
  "severity": "Low" | "Medium" | "High" | "Critical",
  "risk_probability_pct": number (0 to 100),
  "confidence_score": number (0 to 100),
  "observations": string (short concise 1-2 sentence engineering assessment of depth and water obscuration)
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Data
                }
              }
            ]
          }
        ]
      });

      const text = response.text || '';
      const cleanJson = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanJson);

      return {
        pothole_detected: Boolean(parsed.pothole_detected ?? true),
        estimated_depth_cm: Number(parsed.estimated_depth_cm ?? 12),
        water_coverage_pct: Number(parsed.water_coverage_pct ?? 65),
        water_level_cm: Number(parsed.water_level_cm ?? 7),
        severity: parsed.severity || 'High',
        risk_probability_pct: Number(parsed.risk_probability_pct ?? 82),
        confidence_score: Number(parsed.confidence_score ?? 88),
        analysis_mode: 'Gemini 3.8 Flash Vision AI',
        observations: parsed.observations || 'Pothole detected with stagnant surface water accumulation.'
      };
    } catch (err) {
      console.warn('Gemini vision analysis failed or skipped; falling back to labeled heuristic simulation:', err);
    }
  }

  // Clearly labeled simulated AI computer vision analysis with realistic variation
  const seed = (filename ? filename.length : 14) + Date.now() % 10;
  const depth = 8 + (seed % 12); // 8 - 19 cm
  const waterPct = 30 + (seed * 5) % 65; // 30 - 95%
  const waterLevel = Math.round((depth * (waterPct / 100)) * 10) / 10;
  const isHigh = depth > 12 || waterLevel > 6;

  return {
    pothole_detected: true,
    estimated_depth_cm: depth,
    water_coverage_pct: waterPct,
    water_level_cm: waterLevel,
    severity: isHigh ? (depth > 15 ? 'Critical' : 'High') : 'Medium',
    risk_probability_pct: Math.min(95, Math.round(depth * 3.5 + waterLevel * 2.8)),
    confidence_score: 84,
    analysis_mode: 'Simulated Computer-Vision Heuristic',
    observations: `[Simulated Prototype Model] Detected circular asphalt cavity of ~${depth} cm estimated depth with ${waterPct}% surface water reflection obscuring bottom subgrade.`
  };
}

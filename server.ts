import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY tidak ditemukan di server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.post('/api/ai/recommend', async (req, res) => {
  try {
    const {
      currentWeightKg = 74,
      targetWeightKg = 64,
      heightCm = 168,
      activityLevel = 'moderate',
      fastingProtocol = '16:8',
      dietaryPreference = 'Makanan Indonesia seimbang tinggi protein',
      workoutFocus = 'Pembakaran lemak & penguatan core tanpa alat (Bodyweight)',
      targetDateStr = '2026-12-09',
      eatingWindowRange = '12:00 – 20:00',
    } = req.body || {};

    const ai = getGeminiClient();

    const prompt = `Buatkan program rekomendasi olahraga (beserta panduan gerakan langkah demi langkah) dan rekomendasi menu makan diet harian khusus untuk tanggal kalender ${targetDateStr} yang disesuaikan dengan jadwal Intermittent Fasting (${fastingProtocol}, Jendela Makan ${eatingWindowRange}) dalam Bahasa Indonesia.

Profil Pengguna:
- Tanggal Kalender Target: ${targetDateStr}
- Berat Badan Saat Ini: ${currentWeightKg} kg
- Target Berat Badan Ideal: ${targetWeightKg} kg
- Tinggi Badan: ${heightCm} cm
- Tingkat Aktivitas Harian: ${activityLevel}
- Protokol Intermittent Fasting: ${fastingProtocol} (Jendela Makan: ${eatingWindowRange})
- Preferensi Makanan / Diet: ${dietaryPreference}
- Fokus Olahraga: ${workoutFocus}

Pastikan setiap gerakan olahraga memilih salah satu nilai postureType dari daftar ini secara tepat: "squat", "plank", "pushup", "lunge", "jumping_jack", "mountain_climber", "glute_bridge", atau "high_knees".`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'Anda adalah pelatih kebugaran klinis dan ahli gizi olahraga profesional di Indonesia. Berikan rencana olahraga yang aman, efektif, disertai langkah contoh gerakan yang jelas serta menu makanan lokal Indonesia yang praktis, lezat, dan terukur kalorinya sesuai jendela makan Intermittent Fasting.',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            planTitle: {
              type: Type.STRING,
              description: 'Judul program olahraga dan diet personal.',
            },
            dailyCalorieTarget: {
              type: Type.NUMBER,
              description: 'Target kalori harian dalam kkal.',
            },
            proteinGrams: {
              type: Type.NUMBER,
              description: 'Target protein harian dalam gram.',
            },
            carbsGrams: {
              type: Type.NUMBER,
              description: 'Target karbohidrat harian dalam gram.',
            },
            fatGrams: {
              type: Type.NUMBER,
              description: 'Target lemak sehat harian dalam gram.',
            },
            summaryAdvice: {
              type: Type.STRING,
              description: 'Ringkasan strategi defisit/surplus kalori dan sinkronisasi waktu olahraga dengan jam puasa IF.',
            },
            workouts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  category: { type: Type.STRING },
                  setsReps: { type: Type.STRING },
                  durationMinutes: { type: Type.NUMBER },
                  caloriesBurned: { type: Type.NUMBER },
                  postureType: {
                    type: Type.STRING,
                    description:
                      'Nilai wajib salah satu dari: squat, plank, pushup, lunge, jumping_jack, mountain_climber, glute_bridge, high_knees',
                  },
                  targetMuscles: { type: Type.STRING },
                  breathingTip: { type: Type.STRING },
                  stepByStepMoves: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: [
                  'name',
                  'category',
                  'setsReps',
                  'durationMinutes',
                  'caloriesBurned',
                  'postureType',
                  'targetMuscles',
                  'breathingTip',
                  'stepByStepMoves',
                ],
              },
            },
            meals: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  mealTiming: {
                    type: Type.STRING,
                    description: 'Waktu makan sesuai jendela makan IF, misal Buka Puasa Pertama (12:00)',
                  },
                  menuName: { type: Type.STRING },
                  calories: { type: Type.NUMBER },
                  proteinG: { type: Type.NUMBER },
                  carbsG: { type: Type.NUMBER },
                  fatG: { type: Type.NUMBER },
                  portionGuide: { type: Type.STRING },
                  ingredients: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  prepTip: { type: Type.STRING },
                },
                required: [
                  'mealTiming',
                  'menuName',
                  'calories',
                  'proteinG',
                  'carbsG',
                  'fatG',
                  'portionGuide',
                  'ingredients',
                  'prepTip',
                ],
              },
            },
          },
          required: [
            'planTitle',
            'dailyCalorieTarget',
            'proteinGrams',
            'carbsGrams',
            'fatGrams',
            'summaryAdvice',
            'workouts',
            'meals',
          ],
        },
      },
    });

    const jsonText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error in /api/ai/recommend:', message);
    res.status(500).json({
      error: message || 'Gagal membuat rekomendasi AI.',
    });
  }
});

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IdealFit server running on http://localhost:${PORT}`);
  });
}

startServer();

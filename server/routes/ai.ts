import { Router } from 'express';
import { Type } from '@google/genai';
import { getAiClient } from '../lib/gemini.ts';

export const aiRouter = Router();

// Scan receipt (image base64 OR text) using Gemini
aiRouter.post('/scan-receipt', async (req, res) => {
  try {
    const { imageBase64, mimeType, receiptText } = (req.body ?? {}) as {
      imageBase64?: string;
      mimeType?: string;
      receiptText?: string;
    };

    if (!imageBase64 && !receiptText) {
      res.status(400).json({
        error: 'Kirimkan foto struk (imageBase64) atau teks struk (receiptText).',
      });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Kunci API Gemini belum dikonfigurasi pada server. Silakan atur GEMINI_API_KEY di Settings > Secrets atau file .env.',
      });
      return;
    }

    const parts: Array<
      | { inlineData: { mimeType: string; data: string } }
      | { text: string }
    > = [];

    if (imageBase64 && mimeType) {
      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;
      parts.push({
        inlineData: {
          mimeType,
          data: cleanBase64,
        },
      });
    }

    const promptText = receiptText
      ? `Ekstrak semua item belanja dari teks struk belanja Indonesia berikut:\n\n${receiptText}\n\nIdentifikasi nama toko, tanggal transaksi (format DD MMM YYYY seperti "28 Nov 2026" atau tanggal hari ini jika tidak tertera), daftar item (nama yang rapi dalam Bahasa Indonesia, jumlah angka, satuan seperti ikat/butir/gram/kg/botol/buah/bungkus, harga dalam Rupiah integer, apakah itu bahan makanan isFood boolean, perkiraan daya tahan simpan dalam hari estimatedDays jika bahan makanan misal sayuran daun 1-2 hari, tomat 3-4 hari, daging/ikan 2-3 hari, telur 10 hari, bumbu kering 14-30 hari, kategori category dari pilihan "produce" untuk buah & sayuran, "protein" untuk daging/ayam/ikan/seafood/telur, "pantry" untuk bumbu/bahan pokok/minyak/non-makanan, serta ikon dari: eco, egg, set_meal, nutrition, spa, water_drop, kitchen, cleaning_services).`
      : `Baca foto struk belanja ini dengan teliti. Ekstrak nama toko, tanggal (format DD MMM YYYY dalam Bahasa Indonesia, misal "28 Nov 2026"), daftar seluruh barang yang dibeli (nama item dalam Bahasa Indonesia yang rapi, jumlah angka, satuan seperti ikat/butir/gram/kg/botol/buah/bungkus, harga total item dalam Rupiah integer, isFood true jika bahan makanan/minuman/bumbu dan false jika barang rumah tangga non-pangan seperti sabun/tisu/plastik, perkiraan daya tahan simpan dalam hari estimatedDays, kategori category dari pilihan "produce" untuk buah & sayuran, "protein" untuk daging/ayam/ikan/seafood/telur, "pantry" untuk bumbu/bahan pokok/minyak/non-makanan, serta ikon kategori dari pilihan: eco, egg, set_meal, nutrition, spa, water_drop, kitchen, cleaning_services). Hitung total belanja yang akurat.`;

    parts.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: { parts },
      config: {
        systemInstruction:
          'Kamu adalah asisten pencatat struk belanja dapur Indonesia yang sangat teliti dan akurat. Selalu kembalikan JSON valid sesuai skema tanpa teks tambahan.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            storeName: {
              type: Type.STRING,
              description: 'Nama toko atau pasar tempat belanja',
            },
            dateLabel: {
              type: Type.STRING,
              description: 'Tanggal transaksi format singkat, contoh: 28 Nov 2026',
            },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  quantity: { type: Type.NUMBER },
                  unit: { type: Type.STRING },
                  price: { type: Type.INTEGER },
                  isFood: { type: Type.BOOLEAN },
                  estimatedDays: { type: Type.INTEGER },
                  category: {
                    type: Type.STRING,
                    description:
                      'produce (buah/sayur), protein (daging/ikan/telur), atau pantry (bumbu/pokok/lainnya)',
                  },
                  icon: { type: Type.STRING },
                },
                required: [
                  'name',
                  'quantity',
                  'unit',
                  'price',
                  'isFood',
                  'estimatedDays',
                  'category',
                  'icon',
                ],
              },
            },
            total: {
              type: Type.INTEGER,
              description: 'Total harga belanja dalam Rupiah',
            },
          },
          required: ['storeName', 'dateLabel', 'items', 'total'],
        },
      },
    });

    const raw = (response.text ?? '{}').trim();
    const parsed = JSON.parse(raw);
    res.json(parsed);
  } catch (err: unknown) {
    console.error('Error in /api/scan-receipt:', err);
    res.status(500).json({ error: 'Gagal memindai struk menggunakan Gemini AI.' });
  }
});

// Generate personalized recipe suggestions from current pantry
aiRouter.post('/suggest-recipes', async (req, res) => {
  try {
    const {
      pantryItems = [],
      allergies = [],
      preferences = [],
      portions = 2,
    } = (req.body ?? {}) as {
      pantryItems?: Array<{ name: string; quantity: number; unit: string; status: string }>;
      allergies?: string[];
      preferences?: string[];
      portions?: number;
    };

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Kunci API Gemini belum dikonfigurasi pada server. Silakan atur GEMINI_API_KEY di Settings > Secrets atau file .env.',
      });
      return;
    }

    const availableList = pantryItems
      .filter((i) => i.status !== 'empty')
      .map(
        (i) =>
          `${i.name} (${i.quantity} ${i.unit}, status: ${
            i.status === 'soon' ? 'segera digunakan' : 'segar'
          })`
      )
      .join(', ');

    const prompt = `Berdasarkan isi dapur berikut: [${availableList || 'Telur Ayam, Bawang Putih, Beras'}].
Preferensi masak: ${preferences.join(', ') || 'Rumahan hemat'}.
Hindari bahan / alergi: ${allergies.join(', ') || 'Tidak ada'}.
Porsi default: ${portions || 2} porsi.

Buatkan 2 ide resep masakan rumahan Indonesia yang hemat, praktis, dan memprioritaskan bahan yang berstatus "segera digunakan". Jangan pernah menggunakan bahan yang ada di daftar alergi.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        systemInstruction:
          'Kamu adalah koki rumahan Indonesia yang ahli membuat resep hemat, lezat, dan anti-mubazir.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              durationMinutes: { type: Type.INTEGER },
              difficulty: { type: Type.STRING },
              servings: { type: Type.INTEGER },
              estimatedCost: {
                type: Type.INTEGER,
                description: 'Perkiraan total biaya bahan masakan dalam Rupiah integer',
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Pilih dari: cepat, hemat, vegetarian',
              },
              tipNote: { type: Type.STRING },
              ingredients: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    amountText: { type: Type.STRING },
                    pantryMatchKey: { type: Type.STRING },
                  },
                  required: ['name', 'amountText', 'pantryMatchKey'],
                },
              },
              steps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'title',
              'durationMinutes',
              'difficulty',
              'servings',
              'estimatedCost',
              'tags',
              'tipNote',
              'ingredients',
              'steps',
            ],
          },
        },
      },
    });

    const raw = (response.text ?? '[]').trim();
    const parsed = JSON.parse(raw);
    res.json({ recipes: parsed });
  } catch (err: unknown) {
    console.error('Error in /api/suggest-recipes:', err);
    res.status(500).json({ error: 'Gagal membuat rekomendasi resep AI.' });
  }
});

// Generate 7-day weekly meal plan aligned with budget and pantry
aiRouter.post('/meal-plan', async (req, res) => {
  try {
    const {
      pantryItems = [],
      allergies = [],
      preferences = [],
      portions = 2,
      weeklyBudget = 175000,
      selectedIngredients = [],
      theme = 'Rumahan Nusantara',
      customPrompt = '',
      avoidMenus = [],
    } = (req.body ?? {}) as {
      pantryItems?: Array<{ name: string; quantity: number; unit: string; status: string }>;
      allergies?: string[];
      preferences?: string[];
      portions?: number;
      weeklyBudget?: number;
      selectedIngredients?: string[];
      theme?: string;
      customPrompt?: string;
      avoidMenus?: string[];
    };

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Kunci API Gemini belum dikonfigurasi pada server. Silakan atur GEMINI_API_KEY di Settings > Secrets atau file .env.',
      });
      return;
    }

    const availableList = pantryItems
      .filter((i) => i.status !== 'empty')
      .map((i) => `${i.name} (${i.quantity} ${i.unit}, status: ${i.status})`)
      .join(', ');

    const focusIngredients =
      Array.isArray(selectedIngredients) && selectedIngredients.length > 0
        ? `\nPrioritas bahan dapur yang ingin dipakai minggu ini: [${selectedIngredients.join(', ')}].`
        : '';

    const avoidList = Array.isArray(avoidMenus)
      ? avoidMenus.map((m) => m.trim()).filter(Boolean)
      : [];
    const avoidSection =
      avoidList.length > 0
        ? `\nUsahakan menu berbeda dan kreatif, hindari mengulang daftar menu sebelumnya: [${avoidList.join(', ')}].`
        : '';
    const customNote = customPrompt.trim()
      ? `\nPermintaan khusus pengguna: ${customPrompt.trim()}.`
      : '';

    const targetBudget = weeklyBudget || 175000;
    const prompt = `Susun rencana makan 7 hari (Senin sampai Minggu) untuk masakan rumahan Indonesia yang variatif dan kreatif dengan tema "${theme}".
Isi dapur saat ini: [${availableList || 'Telur Ayam, Bawang Putih, Bayam'}].${focusIngredients}${customNote}${avoidSection}
Target anggaran total mingguan MAKSIMAL: Rp${targetBudget} (pastikan jumlah estimatedCost selama 7 hari <= ${targetBudget}).
Porsi: ${portions || 2} orang.
Preferensi: ${preferences.join(', ') || 'Rumahan hemat'}.
Hindari alergi: ${allergies.join(', ') || 'Tidak ada'}.
Prioritaskan bahan berstatus "soon" di awal minggu (Senin–Rabu). Berikan estimasi biaya tambahan belanja harian dalam Rupiah integer.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        systemInstruction:
          'Kamu adalah perencana menu mingguan rumah tangga Indonesia yang hemat dan anti-mubazir.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              day: { type: Type.STRING },
              menuTitle: { type: Type.STRING },
              sideDish: { type: Type.STRING },
              estimatedCost: { type: Type.INTEGER },
              usesPantry: { type: Type.STRING },
            },
            required: ['day', 'menuTitle', 'sideDish', 'estimatedCost', 'usesPantry'],
          },
        },
      },
    });

    const raw = (response.text ?? '[]').trim();
    const parsed = JSON.parse(raw);
    res.json({ plan: parsed });
  } catch (err: unknown) {
    console.error('Error in /api/meal-plan:', err);
    res.status(500).json({ error: 'Gagal menyusun rencana makan mingguan.' });
  }
});

// Replace a single day's menu in the 7-day meal plan using AI
aiRouter.post('/meal-plan/replace-day', async (req, res) => {
  try {
    const {
      day = 'Hari',
      currentMenuTitle = '',
      excludedMenus = [],
      reason = '',
      pantryItems = [],
      selectedIngredients = [],
      allergies = [],
      preferences = [],
      portions = 2,
      dailyBudget = 25000,
    } = (req.body ?? {}) as {
      day?: string;
      currentMenuTitle?: string;
      excludedMenus?: string[];
      reason?: string;
      pantryItems?: Array<{ name: string; quantity: number; unit: string; status: string }>;
      selectedIngredients?: string[];
      allergies?: string[];
      preferences?: string[];
      portions?: number;
      dailyBudget?: number;
    };

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Kunci API Gemini belum dikonfigurasi pada server. Silakan atur GEMINI_API_KEY di Settings > Secrets atau file .env.',
      });
      return;
    }

    const availableList = pantryItems
      .filter((i) => i.status !== 'empty')
      .map((i) => `${i.name} (${i.quantity} ${i.unit}, status: ${i.status})`)
      .join(', ');

    const avoidList = Array.from(
      new Set([currentMenuTitle, ...excludedMenus].map((s) => s.trim()).filter(Boolean))
    );

    const focusIngredients =
      Array.isArray(selectedIngredients) && selectedIngredients.length > 0
        ? `\nPrioritas bahan dapur yang ingin dipakai: [${selectedIngredients.join(', ')}].`
        : '';

    const reasonText = reason.trim() ? `\nAlasan penggantian dari pengguna: ${reason.trim()}.` : '';
    const targetDailyBudget = Math.max(8000, Math.round(dailyBudget || 25000));

    const prompt = `Berikan 1 menu pengganti masakan rumahan Indonesia yang hemat untuk hari ${day}.
Isi dapur saat ini: [${availableList || 'Telur Ayam, Bawang Putih, Bayam'}].${focusIngredients}
Menu yang HARUS DIHINDARI (tidak disukai / sudah ada di hari lain): [${avoidList.join(', ') || 'Tidak ada'}].${reasonText}
Target anggaran maksimal hari ini: Rp${targetDailyBudget} (estimatedCost <= ${targetDailyBudget}).
Porsi: ${portions || 2} orang.
Preferensi: ${preferences.join(', ') || 'Rumahan hemat'}.
Hindari alergi: ${allergies.join(', ') || 'Tidak ada'}.
Pastikan nama menu berbeda dari daftar yang dihindari, dan berikan estimasi biaya tambahan belanja dalam Rupiah integer.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        systemInstruction:
          'Kamu adalah perencana menu rumah tangga Indonesia yang hemat dan anti-mubazir.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            day: { type: Type.STRING },
            menuTitle: { type: Type.STRING },
            sideDish: { type: Type.STRING },
            estimatedCost: { type: Type.INTEGER },
            usesPantry: { type: Type.STRING },
          },
          required: ['day', 'menuTitle', 'sideDish', 'estimatedCost', 'usesPantry'],
        },
      },
    });

    const raw = (response.text ?? '{}').trim();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    res.json({
      item: {
        day,
        menuTitle: String(parsed.menuTitle || 'Menu Rumahan Alternatif'),
        sideDish: String(parsed.sideDish || 'Sambal & pelengkap hemat'),
        estimatedCost: Math.max(0, Math.round(Number(parsed.estimatedCost) || targetDailyBudget)),
        usesPantry: String(parsed.usesPantry || 'Bumbu dapur'),
      },
    });
  } catch (err: unknown) {
    console.error('Error in /api/meal-plan/replace-day:', err);
    res.status(500).json({ error: 'Gagal mengganti menu harian dengan AI.' });
  }
});

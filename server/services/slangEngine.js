// ============================================================================
// slangEngine.js — Hybrid Backend NLP Resolver for Hinglish Mechanic Slang
// Works 100% offline. Groq cloud mode is optional (only if API key present).
// ============================================================================

const slangDictionary = require('../data/slangDictionary.js');

// ---------------------------------------------------------------------------
// 1. DEVANAGARI → LATIN TRANSLITERATION MAP
// ---------------------------------------------------------------------------
const DEVANAGARI_MAP = {
  // Consonants
  'क': 'ka', 'ख': 'kha', 'ग': 'ga', 'घ': 'gha', 'ङ': 'nga',
  'च': 'cha', 'छ': 'chha', 'ज': 'ja', 'झ': 'jha', 'ञ': 'nya',
  'ट': 'ta', 'ठ': 'tha', 'ड': 'da', 'ढ': 'dha', 'ण': 'na',
  'त': 'ta', 'थ': 'tha', 'द': 'da', 'ध': 'dha', 'न': 'na',
  'प': 'pa', 'फ': 'pha', 'ब': 'ba', 'भ': 'bha', 'म': 'ma',
  'य': 'ya', 'र': 'ra', 'ल': 'la', 'व': 'va',
  'श': 'sha', 'ष': 'sha', 'स': 'sa', 'ह': 'ha',
  // Vowels (independent forms)
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri',
  // Vowel signs (matras)
  'ा': 'a', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
  // Nasals / special
  'ं': 'n', 'ँ': 'n', 'ः': 'h',
  // Halant — strips the inherent vowel
  '्': '',
  // Nukta variants
  'क़': 'qa', 'ख़': 'kha', 'ग़': 'ga', 'ज़': 'za', 'फ़': 'fa',
  'ड़': 'da', 'ढ़': 'dha',
};

/**
 * Transliterate a Devanagari string to rough Latin/romanized form.
 * Non-Devanagari characters pass through unchanged.
 */
function transliterate(text) {
  if (!text) return '';
  let result = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (DEVANAGARI_MAP.hasOwnProperty(ch)) {
      result += DEVANAGARI_MAP[ch];
    } else {
      result += ch;
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// 2. HINDI NUMBER PARSING
// ---------------------------------------------------------------------------
const HINDI_NUMBERS = {
  'ek': 1, 'एक': 1,
  'do': 2, 'दो': 2,
  'teen': 3, 'तीन': 3,
  'char': 4, 'चार': 4,
  'panch': 5, 'पांच': 5,
  'chhe': 6, 'छह': 6, 'chhah': 6,
  'saat': 7, 'सात': 7,
  'aath': 8, 'आठ': 8,
  'nau': 9, 'नौ': 9,
  'das': 10, 'दस': 10,
};

function parseHindiNumber(word) {
  if (!word) return null;
  const lower = word.toLowerCase().trim();
  if (HINDI_NUMBERS.hasOwnProperty(lower)) return HINDI_NUMBERS[lower];
  const n = parseInt(lower, 10);
  return isNaN(n) ? null : n;
}

// ---------------------------------------------------------------------------
// 3. INTENT DETECTION
// ---------------------------------------------------------------------------
const INTENT_PATTERNS = {
  CREATE_BAY: [
    'nayi bike', 'naya vehicle', 'new bay', 'nayi gaadi',
    'naya bay', 'nayi gadi', 'new vehicle', 'new bike',
    'nayi scooty', 'naya scooter', 'bike add kar', 'gaadi add kar',
  ],
  OPEN_BILL: [
    'bill banao', 'bill bana', 'bill dikhao', 'bill kholo',
    'whatsapp bill', 'upi bill', 'qr dikhao', 'qr code', 'invoice banao',
  ],
  REMOVE_ITEM: [
    'hata do', 'hata de', 'nikal do', 'nikal de', 'remove', 'delete', 'cancel',
  ],
  CHECK_TOTAL: [
    'total kitna', 'kitna hua', 'bill kitna', 'total bata',
    'kitna hai total', 'bill bata', 'total bill', 'kitne ka hua',
  ],
  MARK_READY: [
    'ready ho gayi', 'ready hai', 'ho gaya', 'tayyar',
    'deliver', 'ho gayi', 'tayar', 'ready kar do',
    'deliver karo', 'vehicle ready',
  ],
};

function detectIntent(normalised) {
  for (const [intent, phrases] of Object.entries(INTENT_PATTERNS)) {
    for (const phrase of phrases) {
      if (normalised.includes(phrase)) return intent;
    }
  }
  return 'ADD_ITEMS';
}

// ---------------------------------------------------------------------------
// 4. TARGET BAY ROUTING
// ---------------------------------------------------------------------------
const VEHICLE_MODELS = [
  'activa', 'splendor', 'bullet', 'classic', 'pulsar',
  'jupiter', 'apache', 'access', 'maestro', 'dio',
  'ntorq', 'glamour', 'shine', 'unicorn', 'platina',
  'passion', 'xpulse', 'xtreme', 'fz', 'r15', 'mt15',
  'dominar', 'avenger', 'duke', 'hunter', 'meteor',
  'himalayan', 'continental', 'interceptor', 'burgman',
  'grazia', 'pleasure', 'destini', 'fascino', 'ray',
];

function detectTargetBay(normalised, bays, activeBayId) {
  if (!bays || !Array.isArray(bays) || bays.length === 0) {
    return activeBayId || null;
  }

  // 4a. Bay number mention: "bay 1", "bay 2", etc.
  const bayNumMatch = normalised.match(/bay\s*(\d+)/i);
  if (bayNumMatch) {
    const bayNum = parseInt(bayNumMatch[1], 10);
    const found = bays.find(
      (b) => b.bayNumber === bayNum || b.id === `bay-${bayNum}` || b.id === String(bayNum)
    );
    if (found) return found.id;
  }

  // 4b. Registration digits: 3-4 digit numbers
  const regDigits = normalised.match(/\b(\d{3,4})\b/g);
  if (regDigits) {
    for (const digits of regDigits) {
      const found = bays.find((b) => {
        const reg = (b.registration || b.registrationNumber || '').toLowerCase();
        return reg.includes(digits);
      });
      if (found) return found.id;
    }
  }

  // 4c. Vehicle model name
  for (const model of VEHICLE_MODELS) {
    if (normalised.includes(model)) {
      const found = bays.find((b) => {
        const veh = (b.vehicle || b.vehicleName || b.model || '').toLowerCase();
        return veh.includes(model);
      });
      if (found) return found.id;
    }
  }

  // 4d. Fallback
  return activeBayId || (bays[0] && bays[0].id) || null;
}

// ---------------------------------------------------------------------------
// 5. LABOUR CHARGE PARSING
// ---------------------------------------------------------------------------
const LABOUR_FORWARD_REGEX =
  /(?:labour|labor|lebor|majduri|majdoori|service\s*charge|लेबर|मजदूरी)(?:\s+(?:cost|charge|charges|fee|amount|ka|ki|ke|lagega|lagegi|lag\s*jayega|hoga|hogi|hai|is|will\s*be|approx|rs|rupees|rupaye|₹)){0,5}\s*[:\-₹]?\s*(\d{2,5})/i;
const LABOUR_REVERSE_REGEX =
  /(\d{2,5})\s*(?:rs|rupees|rupaye|₹)?\s*(?:ka|ki)?\s*(?:labour|labor|lebor|majduri|majdoori|service\s*charge|लेबर|मजदूरी)/i;

function parseLabour(text) {
  if (!text) return 0;
  const fwd = text.match(LABOUR_FORWARD_REGEX);
  if (fwd) return parseInt(fwd[1], 10);
  const rev = text.match(LABOUR_REVERSE_REGEX);
  if (rev) return parseInt(rev[1], 10);
  return 0;
}

// ---------------------------------------------------------------------------
// 6. BUILD SLANG INDEX — longest-phrase-first
// ---------------------------------------------------------------------------
function buildSlangIndex(dictionary) {
  const entries = []; // { phrase (lowercase latin), sku, oemName, mrp, defaultLabour, category }

  const items = Array.isArray(dictionary)
    ? dictionary
    : dictionary.items || dictionary.parts || dictionary.dictionary || Object.values(dictionary);

  if (!Array.isArray(items)) return entries;

  for (const item of items) {
    const slangNames = item.slang || item.slangNames || item.aliases || [];
    const allNames = Array.isArray(slangNames) ? slangNames : [slangNames];

    // Also add the oemName / name itself as a matchable phrase
    if (item.oemName) allNames.push(item.oemName);
    if (item.name && item.name !== item.oemName) allNames.push(item.name);

    for (const raw of allNames) {
      if (!raw) continue;
      const phrase = transliterate(String(raw)).toLowerCase().trim();
      if (phrase.length === 0) continue;
      entries.push({
        phrase,
        sku: item.sku || item.id || '',
        oemName: item.oemName || item.name || '',
        mrp: parseFloat(item.mrp || item.price || 0),
        defaultLabour: parseFloat(item.defaultLabour || item.labour || 0),
        category: item.category || '',
      });
    }
  }

  // Sort longest phrase first to avoid partial matches eating shorter ones
  entries.sort((a, b) => b.phrase.length - a.phrase.length);
  return entries;
}

// ---------------------------------------------------------------------------
// 7. SLANG-TO-SKU MATCHING
// ---------------------------------------------------------------------------
function matchSlang(transcript, slangIndex) {
  let remaining = transcript.replace(/-/g, ' ');
  const resolved = [];

  for (const entry of slangIndex) {
    const normalizedPhrase = entry.phrase.replace(/-/g, ' ');
    const idx = remaining.indexOf(normalizedPhrase);
    if (idx === -1) continue;

    // Ensure token boundaries so short words don't match inside unrelated words
    const charBefore = idx > 0 ? remaining[idx - 1] : ' ';
    const charAfter =
      idx + normalizedPhrase.length < remaining.length
        ? remaining[idx + normalizedPhrase.length]
        : ' ';
    if (/[a-z0-9]/.test(charBefore) || /[a-z0-9]/.test(charAfter)) {
      continue;
    }

    // --- Quantity detection ---
    let qty = 1;
    const before = remaining.substring(0, idx).trim();
    const words = before.split(/\s+/);
    const lastWord = words[words.length - 1];
    const parsedQty = parseHindiNumber(lastWord);
    if (parsedQty !== null && parsedQty > 0 && parsedQty <= 100) {
      qty = parsedQty;
    }

    resolved.push({
      sku: entry.sku,
      oemName: entry.oemName,
      slangUsed: entry.phrase,
      mrp: entry.mrp,
      qty,
      defaultLabour: entry.defaultLabour,
    });

    // Remove matched phrase to prevent double-matching
    remaining =
      remaining.substring(0, idx) + ' ' + remaining.substring(idx + normalizedPhrase.length);
  }

  return resolved;
}

// ---------------------------------------------------------------------------
// 8. GROQ CLOUD MODE (optional — only with API key)
// ---------------------------------------------------------------------------
async function tryGroqResolve(transcript, dictionary, apiKey) {
  if (!apiKey) return null;

  const dictSnippet = JSON.stringify(
    (Array.isArray(dictionary)
      ? dictionary
      : dictionary.items || dictionary.parts || dictionary.dictionary || Object.values(dictionary)
    ).map((i) => ({
      sku: i.sku || i.id,
      name: i.oemName || i.name,
      slang: i.slang || i.slangNames || i.aliases || [],
      mrp: i.mrp || i.price,
      defaultLabour: i.defaultLabour || i.labour || 0,
    }))
  );

  const systemPrompt = `You are a Hinglish mechanic slang resolver. Given a voice transcript and a parts dictionary, return a JSON object with:
{
  "items": [{ "sku": string, "oemName": string, "slangUsed": string, "mrp": number, "qty": number, "defaultLabour": number }],
  "labourCharge": number,
  "intent": "ADD_ITEMS"|"CREATE_BAY"|"CHECK_TOTAL"|"MARK_READY",
  "vehicle": string or null,
  "registration": string or null
}

Parts dictionary:
${dictSnippet}

Rules:
- Match Hinglish slang, Hindi words, Devanagari text to the closest part.
- Extract quantity from Hindi number words (ek=1, do=2, teen=3, char=4, panch=5, chhe=6, saat=7, aath=8, nau=9, das=10) or digits.
- Extract labour/labor/lebor/majduri amounts.
- Detect intent from phrases like "nayi bike" (CREATE_BAY), "total kitna" (CHECK_TOTAL), "ready ho gayi" (MARK_READY), else ADD_ITEMS.
- Return only valid JSON.`;

  const body = {
    model: 'llama-3.3-70b-versatile',
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: transcript },
    ],
    temperature: 0.1,
    max_tokens: 1024,
  };

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) return null;

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    return JSON.parse(content);
  } catch (_err) {
    // Any error → fall back to local engine silently
    return null;
  }
}

// ---------------------------------------------------------------------------
// 9. EXTRACT CREATE_BAY INFO
// ---------------------------------------------------------------------------
function extractNewBayInfo(normalised) {
  let vehicle = null;
  let registration = null;
  let customerName = null;
  let customerPhone = null;

  for (const model of VEHICLE_MODELS) {
    const idx = normalised.indexOf(model);
    if (idx !== -1) {
      // Capture model + optional variant token like "Pulsar 150", "Activa 6G", "Classic 350"
      const after = normalised.slice(idx).match(new RegExp(`(${model}(?:\\s+(?:6g|5g|125|150|160|180|200|220|350|plus|rtr|pro))?)`, 'i'));
      const rawModel = after ? after[1] : model;
      vehicle = rawModel
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      break;
    }
  }

  const phoneMatch =
    normalised.match(/\b(?:91[\s-]?)?([6-9]\d{9})\b/) ||
    normalised.match(/\b([6-9](?:[\s-]?\d){9})\b/);
  if (phoneMatch) {
    customerPhone = phoneMatch[1].replace(/[\s-]+/g, '');
  }

  const stopWords = new Set([
    'ka', 'ki', 'ke', 'hai', 'haii', 'he', 'h', 'is', 'number', 'no', 'phone',
    'mobile', 'and', 'aur', 'unka', 'uunka', 'uska',
  ]);
  const explicitNameMatch = normalised.match(
    /(?:naam+|namm+|nam+|name)\s*(?:hai+|he|is|h)?\s*[:\-]?\s*([a-z]{2,}(?:\s+[a-z]{2,})?)/i
  );
  const customerWordMatch = normalised.match(
    /(?:customer|grahak)\s+(?:hai+|is)?\s*([a-z]{2,}(?:\s+[a-z]{2,})?)/i
  );
  for (const cand of [explicitNameMatch, customerWordMatch]) {
    if (!cand) continue;
    const words = cand[1]
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !stopWords.has(w.toLowerCase()));
    if (words.length > 0) {
      customerName = words
        .slice(0, 2)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      break;
    }
  }

  const withoutPhones = normalised.replace(/\b[6-9]\d{9}\b/g, ' ');
  const regMatch = withoutPhones.match(/\b([a-z]{2}\s*\d{1,2}\s*[a-z]{1,3}\s*\d{1,4})\b/i);
  if (regMatch) {
    registration = regMatch[1].toUpperCase().replace(/\s+/g, '-');
  } else {
    const digitsMatch = withoutPhones.match(/\b(\d{4})\b/) || withoutPhones.match(/\b(\d{3})\b/);
    if (digitsMatch) registration = `MP-04-XX-${digitsMatch[1]}`;
  }

  return { vehicle, registration, customerName, customerPhone };
}

// ---------------------------------------------------------------------------
// 10. HINDI CONFIRMATION BUILDER
// ---------------------------------------------------------------------------
function buildHindiConfirmation(intent, resolvedItems, labourCharge, grandTotal, targetBayId, bays) {
  if (intent === 'CREATE_BAY') {
    return 'Nayi bay bana di gayi hai.';
  }
  if (intent === 'OPEN_BILL') {
    return `Bill khol diya hai. Total ₹${grandTotal} hai.`;
  }
  if (intent === 'REMOVE_ITEM') {
    if (!resolvedItems || resolvedItems.length === 0) {
      return 'Kaunsa part hatana hai, samajh nahi aaya.';
    }
    return `${resolvedItems.map((i) => i.oemName).join(', ')} hata diya gaya hai.`;
  }
  if (intent === 'CHECK_TOTAL') {
    return `Total bill ₹${grandTotal} hai.`;
  }
  if (intent === 'MARK_READY') {
    return 'Vehicle ready hai, deliver kar sakte hain.';
  }

  // Find bay display label
  let bayLabel = targetBayId || '';
  if (bays && Array.isArray(bays)) {
    const bay = bays.find((b) => b.id === targetBayId);
    if (bay) {
      const model = bay.vehicle || bay.vehicleName || bay.model || '';
      const reg = bay.registration || bay.registrationNumber || '';
      const regShort = reg.match(/(\d{3,4})/)?.[1] || reg;
      bayLabel = `${model} ${regShort}`.trim();
    }
  }

  // ADD_ITEMS (allow labour-only updates too)
  if ((!resolvedItems || resolvedItems.length === 0) && labourCharge > 0) {
    return bayLabel
      ? `${bayLabel} mein labour ₹${labourCharge} update hua. Total bill ₹${grandTotal}.`
      : `Labour ₹${labourCharge} update hua. Total bill ₹${grandTotal}.`;
  }

  if (!resolvedItems || resolvedItems.length === 0) {
    return 'Koi item match nahi hua. Kripya part ka naam likhein ya bolein.';
  }

  const itemNames = resolvedItems.map((it) => {
    const name = it.oemName || it.slangUsed;
    return it.qty > 1 ? `${it.qty}x ${name}` : name;
  });

  const itemStr = itemNames.length > 1
    ? itemNames.slice(0, -1).join(', ') + ' aur ' + itemNames[itemNames.length - 1]
    : itemNames[0];

  let msg = '';
  if (bayLabel) {
    msg = `${bayLabel} mein ${itemStr} add hua`;
  } else {
    msg = `${itemStr} add hua`;
  }

  if (labourCharge > 0) {
    msg += `, labour ₹${labourCharge}`;
  }

  msg += `. Total bill ₹${grandTotal}.`;
  return msg;
}

// ---------------------------------------------------------------------------
// 11. MAIN EXPORT — resolveVoiceCommand
// ---------------------------------------------------------------------------
async function resolveVoiceCommand({ transcript, activeBayId, bays, source, groqApiKey } = {}) {
  const startTime = Date.now();

  // Handle empty / missing transcript
  if (!transcript || typeof transcript !== 'string' || transcript.trim().length === 0) {
    return {
      success: false,
      message: 'Empty transcript received. Please speak again.',
      intent: null,
      targetBayId: activeBayId || null,
      resolvedItems: [],
      labourCharge: 0,
      grandTotal: 0,
      hindiConfirmation: 'Kuch sunai nahi diya, dobara bolo.',
      latencyMs: Date.now() - startTime,
      engineUsed: 'local_deterministic',
      source: source || 'unknown',
    };
  }

  // Normalise: transliterate Devanagari, lowercase, collapse whitespace
  const normalised = transliterate(transcript)
    .toLowerCase()
    .replace(/[,\.!?।]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Determine API key (env or passed in), ignoring placeholder values
  const rawKey = (groqApiKey || process.env.GROQ_API_KEY || '').trim();
  const apiKey = rawKey && !rawKey.startsWith('your_') ? rawKey : null;

  // ----- Try Groq Cloud first (if key available) -----
  let engineUsed = 'local_deterministic';
  let groqResult = null;

  if (apiKey) {
    groqResult = await tryGroqResolve(transcript, slangDictionary, apiKey);
    if (groqResult) {
      engineUsed = 'groq_llama_3_3';
    }
  }

  let intent, resolvedItems, labourCharge;

  if (groqResult) {
    // ---- Use Groq results ----
    intent = groqResult.intent || detectIntent(normalised);
    resolvedItems = Array.isArray(groqResult.items) ? groqResult.items : [];
    labourCharge = typeof groqResult.labourCharge === 'number' ? groqResult.labourCharge : 0;
  } else {
    // ---- Local deterministic engine ----
    intent = detectIntent(normalised);
    const slangIndex = buildSlangIndex(slangDictionary);
    resolvedItems = matchSlang(normalised, slangIndex);
    labourCharge = parseLabour(normalised);
  }

  // Target bay
  const targetBayId = detectTargetBay(normalised, bays || [], activeBayId);
  const hasExplicitLabour = labourCharge > 0;

  // If no explicit labour, sum up default labour from matched items
  if (labourCharge === 0 && resolvedItems.length > 0) {
    labourCharge = resolvedItems.reduce(
      (sum, it) => sum + (parseFloat(it.defaultLabour) || 0) * (it.qty || 1),
      0
    );
  }

  // Grand total = sum(mrp * qty) + labourCharge (delta; route updates with full bay total)
  const partsTotal = resolvedItems.reduce(
    (sum, it) => sum + (parseFloat(it.mrp) || 0) * (it.qty || 1),
    0
  );
  const grandTotal = partsTotal + labourCharge;

  // Build Hindi confirmation
  const hindiConfirmation = buildHindiConfirmation(
    intent, resolvedItems, labourCharge, grandTotal, targetBayId, bays
  );

  // Build response
  const response = {
    success: true,
    intent,
    targetBayId,
    resolvedItems,
    labourCharge,
    hasExplicitLabour,
    grandTotal,
    hindiConfirmation,
    latencyMs: Date.now() - startTime,
    engineUsed,
    source: source || 'unknown',
  };

  // Extra data for CREATE_BAY
  if (intent === 'CREATE_BAY') {
    response.newBayInfo = extractNewBayInfo(normalised);
  }

  return response;
}

// ---------------------------------------------------------------------------
// EXPRESS MIDDLEWARE HELPER (optional convenience)
// ---------------------------------------------------------------------------
function slangEngineMiddleware(req, res, next) {
  // Attach the groqApiKey from header if present
  if (req.headers['x-groq-api-key']) {
    req.groqApiKey = req.headers['x-groq-api-key'];
  }
  next();
}

// ---------------------------------------------------------------------------
// EXPORTS
// ---------------------------------------------------------------------------
module.exports = {
  resolveVoiceCommand,
  slangEngineMiddleware,
  // Expose internals for testing
  transliterate,
  parseHindiNumber,
  detectIntent,
  detectTargetBay,
  parseLabour,
  buildSlangIndex,
  matchSlang,
  buildHindiConfirmation,
  extractNewBayInfo,
  DEVANAGARI_MAP,
  HINDI_NUMBERS,
};

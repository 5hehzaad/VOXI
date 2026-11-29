// ============================================================================
// intakeParser.js — Indian RTO Plate Normalizer + Gate Intake NLP Extractor
// Works 100% offline with optional Groq Cloud enhancement when API key exists.
// ============================================================================

const { dictionary } = require('../data/slangDictionary');
const { transliterate, buildSlangIndex, matchSlang, parseLabour } = require('../services/slangEngine');

const RTO_LOCATIONS = {
  'MP-04': 'Bhopal, MP',
  'MP-09': 'Indore, MP',
  'MP-07': 'Gwalior, MP',
  'MP-20': 'Jabalpur, MP',
  'MH-12': 'Pune, MH',
  'MH-01': 'Mumbai, MH',
  'MH-02': 'Mumbai West, MH',
  'MH-14': 'Pimpri-Chinchwad, MH',
  'KA-01': 'Bengaluru, KA',
  'KA-03': 'Bengaluru East, KA',
  'KA-05': 'Bengaluru South, KA',
  'DL-01': 'New Delhi',
  'DL-03': 'South Delhi',
  'UP-32': 'Lucknow, UP',
  'UP-16': 'Noida, UP',
  'RJ-14': 'Jaipur, RJ',
  'GJ-01': 'Ahmedabad, GJ',
  'TN-01': 'Chennai, TN',
  'HR-26': 'Gurugram, HR',
  'TS-09': 'Hyderabad, TS',
};

const STATE_NAMES = {
  MP: 'Madhya Pradesh',
  MH: 'Maharashtra',
  KA: 'Karnataka',
  DL: 'Delhi',
  UP: 'Uttar Pradesh',
  RJ: 'Rajasthan',
  GJ: 'Gujarat',
  TN: 'Tamil Nadu',
  HR: 'Haryana',
  TS: 'Telangana',
  WB: 'West Bengal',
  PB: 'Punjab',
  BR: 'Bihar',
};

const TO_LETTER = { '0': 'O', '1': 'I', '5': 'S', '8': 'B', '2': 'Z', '6': 'G' };
const TO_DIGIT = { O: '0', Q: '0', D: '0', I: '1', L: '1', S: '5', B: '8', Z: '2', G: '6' };

function fixLetters(str) {
  return str.replace(/[015826]/g, (ch) => TO_LETTER[ch] || ch);
}

function fixDigits(str) {
  return str.replace(/[OQDILSBZG]/g, (ch) => TO_DIGIT[ch] || ch);
}

/**
 * Normalizes messy OCR or spoken Indian RTO registration plates.
 * Handles AA 00 AA 0000, AA 00 A 0000, and BH-series 00 BH 0000 AA.
 */
function normalizeIndianPlate(rawText) {
  const input = String(rawText || '').trim();
  if (!input) {
    return {
      plateNumber: 'UNSCANNED-BAY',
      shortCode: '',
      rtoLocation: '',
      rawText: '',
      isValid: false,
      confidence: 0,
    };
  }

  // Strip 10-digit mobile numbers, 2W/4W tags, & common plate sticker noise ("IND", punctuation, spaces)
  const withoutPhones = input
    .replace(/\b[6-9]\d{9}\b/g, ' ')
    .replace(/\b([0-9]{4})[24]\s*W\b/gi, '$1 ')
    .replace(/\b[24]\s*W\b/gi, ' ');
  const cleaned = withoutPhones
    .toUpperCase()
    .replace(/\bIND\b/g, '')
    .replace(/[^A-Z0-9]/g, '');

  // 1. Check BH-series anywhere in cleaned string (sliding match)
  for (let i = 0; i <= cleaned.length - 10; i++) {
    const sub = cleaned.slice(i, i + 10);
    const bhMatch = sub.match(/^([A-Z0-9]{2})(B[H8])([A-Z0-9]{4})([A-Z0-9]{2})$/);
    if (bhMatch) {
      const yr = fixDigits(bhMatch[1]);
      const num = fixDigits(bhMatch[3]);
      const ser = fixLetters(bhMatch[4]);
      if (/^\d{2}$/.test(yr) && /^\d{4}$/.test(num) && /^[A-Z]{2}$/.test(ser)) {
        const plateNumber = `${yr}-BH-${num}-${ser}`;
        return {
          plateNumber,
          shortCode: num,
          rtoLocation: 'Bharat Series (BH)',
          rawText: input.slice(0, 32),
          isValid: true,
          confidence: 96,
        };
      }
    }
  }

  // 2a. First check spaced/hyphenated Indian RTO pattern with word boundaries (preferred for transcripts)
  const spacedRto = withoutPhones
    .toUpperCase()
    .match(/\b([A-Z0-9]{2})[\s-]+([A-Z0-9]{2})[\s-]+([A-Z0-9]{1,2})[\s-]+([A-Z0-9]{4})\b/g);
  if (spacedRto) {
    for (const candidate of spacedRto) {
      const parts = candidate.split(/[\s-]+/);
      const state = fixLetters(parts[0]);
      const district = fixDigits(parts[1]);
      const series = fixLetters(parts[2]);
      const number = fixDigits(parts[3]);
      if (/^[A-Z]{2}$/.test(state) && /^\d{2}$/.test(district) && /^[A-Z]{1,2}$/.test(series) && /^\d{4}$/.test(number)) {
        const prefix = `${state}-${district}`;
        const plateNumber = `${prefix}-${series}-${number}`;
        const rtoLocation = RTO_LOCATIONS[prefix] || STATE_NAMES[state] || `${state} RTO`;
        return {
          plateNumber,
          shortCode: number,
          rtoLocation,
          rawText: candidate,
          isValid: true,
          confidence: 98,
        };
      }
    }
  }

  // 2b. Compact/no-space RTO scan (sliding across cleaned string so leading words don't block match)
  for (let i = 0; i <= cleaned.length - 9; i++) {
    for (const seriesLen of [2, 1]) {
      const totalLen = 2 + 2 + seriesLen + 4;
      if (i + totalLen > cleaned.length) continue;
      const slice = cleaned.slice(i, i + totalLen);
      const state = fixLetters(slice.slice(0, 2));
      const district = fixDigits(slice.slice(2, 4));
      const series = fixLetters(slice.slice(4, 4 + seriesLen));
      const number = fixDigits(slice.slice(4 + seriesLen));

      if (
        STATE_NAMES[state] &&
        /^\d{2}$/.test(district) &&
        /^[A-Z]{1,2}$/.test(series) &&
        /^\d{4}$/.test(number)
      ) {
        const prefix = `${state}-${district}`;
        const plateNumber = `${prefix}-${series}-${number}`;
        const rtoLocation = RTO_LOCATIONS[prefix] || STATE_NAMES[state];
        return {
          plateNumber,
          shortCode: number,
          rtoLocation,
          rawText: slice,
          isValid: true,
          confidence: 98,
        };
      }
    }
  }

  // 3. Fallback if only a 4-digit registration code was spoken/scanned (never leak raw sentence)
  const digitsOnly = withoutPhones.match(/\b(\d{4})\b/);
  if (digitsOnly) {
    return {
      plateNumber: `MP-04-XX-${digitsOnly[1]}`,
      shortCode: digitsOnly[1],
      rtoLocation: 'India RTO',
      rawText: input.slice(0, 32),
      isValid: false,
      confidence: 76,
    };
  }

  // 4. Never place raw spoken complaints/sentences into registrationNumber
  return {
    plateNumber: 'UNSCANNED-BAY',
    shortCode: '',
    rtoLocation: '',
    rawText: '',
    isValid: false,
    confidence: 0,
  };
}

// ---------------------------------------------------------------------------
// Expanded 30+ Indian 2W & 4W Vehicle Catalog
// ---------------------------------------------------------------------------
const VEHICLE_CATALOG = [
  // Two-Wheelers (2W)
  { name: 'Honda Activa 6G', type: '2W', aliases: ['activa 6g', 'activa 5g', 'activa 125', 'activa', 'scooty'] },
  { name: 'Honda Shine', type: '2W', aliases: ['cb shine', 'sp 125', 'shine'] },
  { name: 'Hero Splendor Plus', type: '2W', aliases: ['splendor plus', 'super splendor', 'splendor'] },
  { name: 'Hero Passion Pro', type: '2W', aliases: ['passion pro', 'passion'] },
  { name: 'Bajaj Pulsar 150', type: '2W', aliases: ['pulsar 150', 'pulsar 220', 'pulsar ns', 'pulsar'] },
  { name: 'Bajaj Platina', type: '2W', aliases: ['platina 110', 'platina'] },
  { name: 'TVS Jupiter', type: '2W', aliases: ['jupiter 125', 'jupiter'] },
  { name: 'TVS Apache RTR', type: '2W', aliases: ['apache rtr', 'apache 160', 'apache'] },
  { name: 'Royal Enfield Classic 350', type: '2W', aliases: ['classic 350', 'classic'] },
  { name: 'Royal Enfield Bullet 350', type: '2W', aliases: ['bullet 350', 'bullet', 'royal enfield'] },
  { name: 'Suzuki Access 125', type: '2W', aliases: ['access 125', 'access'] },
  { name: 'Yamaha FZ', type: '2W', aliases: ['yamaha fz', 'fzs', 'fz'] },
  { name: 'Ola S1 Pro', type: '2W', aliases: ['ola s1 pro', 'ola s1', 'ola scooter', 'ola'] },
  { name: 'TVS NTorq 125', type: '2W', aliases: ['ntorq 125', 'ntorq'] },
  { name: 'Honda Dio', type: '2W', aliases: ['honda dio', 'dio'] },
  { name: 'Bajaj Avenger', type: '2W', aliases: ['avenger'] },

  // Four-Wheelers (4W)
  { name: 'Maruti Suzuki Dzire', type: '4W', aliases: ['swift dzire', 'dzire', 'desire'] },
  { name: 'Maruti Suzuki Swift', type: '4W', aliases: ['maruti swift', 'swift'] },
  { name: 'Maruti WagonR', type: '4W', aliases: ['wagon r', 'wagonr'] },
  { name: 'Maruti Baleno', type: '4W', aliases: ['baleno'] },
  { name: 'Maruti Alto', type: '4W', aliases: ['alto k10', 'alto 800', 'alto'] },
  { name: 'Hyundai i20', type: '4W', aliases: ['hyundai i20', 'i20', 'i10', 'grand i10'] },
  { name: 'Hyundai Creta', type: '4W', aliases: ['creta'] },
  { name: 'Tata Nexon', type: '4W', aliases: ['nexon'] },
  { name: 'Tata Punch', type: '4W', aliases: ['tata punch', 'punch'] },
  { name: 'Mahindra Scorpio', type: '4W', aliases: ['scorpio n', 'scorpio'] },
  { name: 'Mahindra Bolero', type: '4W', aliases: ['bolero'] },
  { name: 'Honda City', type: '4W', aliases: ['honda city'] },
  { name: 'Toyota Innova', type: '4W', aliases: ['innova crysta', 'innova'] },
  { name: 'Kia Seltos', type: '4W', aliases: ['seltos'] },
];

function detectVehicle(normalised) {
  for (const entry of VEHICLE_CATALOG) {
    for (const alias of entry.aliases) {
      const re = new RegExp(`\\b${alias.replace(/\s+/g, '\\s+')}\\b`, 'i');
      if (re.test(normalised)) {
        return { vehicleModel: entry.name, vehicleType: entry.type, confidence: 96 };
      }
    }
  }
  if (/\b(car|gaadi|four wheeler|4w|sedan|suv)\b/i.test(normalised)) {
    return { vehicleModel: 'Four-Wheeler Car', vehicleType: '4W', confidence: 72 };
  }
  return { vehicleModel: 'Two-Wheeler', vehicleType: '2W', confidence: 65 };
}

// ---------------------------------------------------------------------------
// Symptom Rules → Reported Problem + Inferred OEM Parts
// ---------------------------------------------------------------------------
const SYMPTOM_RULES = [
  {
    patterns: ['brake kam', 'brake nahi', 'brake loose', 'brake awaaz', 'brake tight', 'brake lag'],
    label: 'Brake weakness / noise',
    sku: 'SKU-BRK-204',
  },
  {
    patterns: ['handle jam', 'handle jaam', 'handle tight', 'steering', 'wobble', 'babbling'],
    label: 'Handle jammed / steering play',
    sku: 'SKU-STR-101',
  },
  {
    patterns: ['clutch hard', 'clutch slip', 'pickup kam', 'pickup drop', 'pick up', 'mileage kam'],
    label: 'Clutch hard / pickup drop',
    sku: 'SKU-TRN-605',
  },
  {
    patterns: ['shocker leak', 'fork leak', 'shocker oil', 'shocker awaaz', 'suspension'],
    label: 'Shocker / fork oil leak',
    sku: 'SKU-SUS-308',
  },
  {
    patterns: ['chain dhili', 'chain dheeli', 'chain loose', 'chain awaaz'],
    label: 'Chain slack / sprocket noise',
    sku: 'SKU-TRN-601',
  },
  {
    patterns: ['start nahi', 'starting', 'self nahi', 'battery down', 'current nahi'],
    label: 'Starting / ignition issue',
    sku: 'SKU-IGN-901',
  },
  {
    patterns: ['ac thanda nahi', 'ac cooling', 'ac nahi', 'ac kam'],
    label: 'AC cooling issue',
    sku: null,
  },
  {
    patterns: ['engine se awaaz', 'engine awaaz', 'engine noise', 'vibration', 'vibrat'],
    label: 'Engine noise / vibration',
    sku: 'SKU-LUB-501',
  },
  {
    patterns: ['oil leak', 'tel leak', 'chamber leak', 'packing leak'],
    label: 'Engine oil leak',
    sku: 'SKU-ENG-402',
  },
  {
    patterns: ['puncture', 'tyre', 'hawa kam'],
    label: 'Tyre / puncture check',
    sku: null,
  },
];

function extractSymptomsAndParts(normalised, transcript) {
  const detectedLabels = [];
  const inferredSkus = new Set();

  for (const rule of SYMPTOM_RULES) {
    if (rule.patterns.some((p) => normalised.includes(p))) {
      detectedLabels.push(rule.label);
      if (rule.sku) inferredSkus.add(rule.sku);
    }
  }

  // Spoken parts from existing slang engine
  const slangIndex = buildSlangIndex(dictionary);
  const spokenMatches = matchSlang(normalised, slangIndex);
  const explicitLabour = parseLabour(normalised);

  const suggestedParts = [];
  const seenSkus = new Set();

  for (const item of spokenMatches) {
    if (seenSkus.has(item.sku)) continue;
    seenSkus.add(item.sku);
    suggestedParts.push({
      sku: item.sku,
      oemName: item.oemName,
      slangUsed: item.slangUsed,
      mrp: item.mrp,
      qty: item.qty || 1,
      defaultLabour: item.defaultLabour || 0,
      matchSource: 'spoken_part',
    });
  }

  for (const sku of inferredSkus) {
    if (seenSkus.has(sku)) continue;
    const dictItem = dictionary.find((d) => d.sku === sku);
    if (!dictItem) continue;
    seenSkus.add(sku);
    suggestedParts.push({
      sku: dictItem.sku,
      oemName: dictItem.oemName,
      slangUsed: dictItem.slang?.[0] || 'symptom',
      mrp: dictItem.mrp,
      qty: 1,
      defaultLabour: dictItem.defaultLabour || 0,
      matchSource: 'symptom_inferred',
    });
  }

  const estimatedLabour =
    explicitLabour > 0
      ? explicitLabour
      : suggestedParts.reduce((sum, p) => sum + (p.defaultLabour || 0) * (p.qty || 1), 0);

  let reportedProblem = '';
  if (detectedLabels.length > 0) {
    reportedProblem = detectedLabels.join(' · ');
  } else if (transcript && transcript.trim()) {
    // Strip leading plate/vehicle tokens and trailing labour cost phrases for a clean complaint
    let cleanedProblem = transcript
      .trim()
      .replace(/^(?:[A-Z]{2}\s*\d{1,2}\s*[A-Z]{1,2}\s*\d{3,5}(?:\s*[24]\s*W)?\s*)/i, '')
      .replace(/(?:aur\s+)?(?:labour|labor|lebor|majduri|service\s*charge)(?:\s+(?:cost|charge|charges|fee|ka|ki|lagega|lagegi|hoga|hogi|hai|is|will\s*be|rs|rupees|rupaye|₹)){0,5}\s*[:\-₹]?\s*\d{2,5}/gi, '')
      .replace(/(?:aur\s+)?\d{2,5}\s*(?:rs|rupees|rupaye|₹)?\s*(?:ka\s+)?(?:labour|labor|majduri)/gi, '')
      .replace(/^[,.\s]+|[,.\s]+$/g, '')
      .trim();
    reportedProblem = cleanedProblem || transcript.trim();
  }

  return {
    reportedProblem,
    suggestedParts,
    estimatedLabour,
    problemConfidence: detectedLabels.length > 0 ? 94 : 78,
  };
}

async function tryGroqIntakeParse(transcript, plateNumber, apiKey) {
  if (!apiKey) return null;
  const dictSnippet = JSON.stringify(
    dictionary.map((d) => ({ sku: d.sku, oemName: d.oemName, mrp: d.mrp, slang: d.slang.slice(0, 3) }))
  );
  const systemPrompt = `Extract vehicle gate intake fields from a Hinglish mechanic transcript. Return strict JSON:
{
  "vehicleModel": string,
  "vehicleType": "2W" | "4W",
  "reportedProblem": string,
  "customerName": string or null,
  "customerPhone": string or null,
  "spokenSkus": [{ "sku": string, "qty": number }],
  "inferredSkus": [{ "sku": string, "qty": number }],
  "estimatedLabour": number
}
Parts Catalog: ${dictSnippet}`;

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Plate: ${plateNumber || 'unknown'}\nTranscript: ${transcript}` },
        ],
        temperature: 0.1,
        max_tokens: 700,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    return content ? JSON.parse(content) : null;
  } catch (_err) {
    return null;
  }
}

const NAME_STOP_WORDS = new Set([
  'ka', 'ki', 'ke', 'ko', 'se', 'hai', 'haii', 'he', 'h', 'ho', 'is',
  'number', 'no', 'phone', 'mobile', 'mob', 'and', 'aur', 'unka', 'uunka',
  'uska', 'iska', 'gadi', 'gaadi', 'bike', 'car', 'labour', 'labor', 'cost',
]);

function extractCustomerDetails(normalised) {
  let customerPhone = '';
  const phoneMatch =
    normalised.match(/\b(?:91[\s-]?)?([6-9]\d{9})\b/) ||
    normalised.match(/\b([6-9](?:[\s-]?\d){9})\b/);
  if (phoneMatch) {
    customerPhone = phoneMatch[1].replace(/[\s-]+/g, '');
  }

  let customerName = '';
  const explicitNameMatch = normalised.match(
    /(?:naam+|namm+|nam+|name)\s*(?:hai+|he|is|h)?\s*[:\-]?\s*([a-z]{2,}(?:\s+[a-z]{2,})?)/i
  );
  const customerWordMatch = normalised.match(
    /(?:customer|grahak)\s+(?:hai+|is)?\s*([a-z]{2,}(?:\s+[a-z]{2,})?)/i
  );

  for (const candidateMatch of [explicitNameMatch, customerWordMatch]) {
    if (!candidateMatch) continue;
    const words = candidateMatch[1]
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !NAME_STOP_WORDS.has(w.toLowerCase()));
    if (words.length > 0) {
      customerName = words
        .slice(0, 2)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      break;
    }
  }

  return { customerName, customerPhone };
}

async function parseIntakeTranscript(transcript, plateNumber, groqApiKey) {
  const rawTranscript = String(transcript || '').trim();
  const normalised = transliterate(rawTranscript)
    .toLowerCase()
    .replace(/[,\.!?।]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Plate: prefer scanned plateNumber, else try extracting a valid plate/4-digit code from transcript
  const plateCandidate = (plateNumber && plateNumber.trim()) || rawTranscript;
  const plateInfo = normalizeIndianPlate(plateCandidate);
  const safePlateNumber =
    plateInfo.plateNumber && plateInfo.plateNumber.length <= 16
      ? plateInfo.plateNumber
      : 'UNSCANNED-BAY';

  // Customer info extraction
  const { customerName, customerPhone } = extractCustomerDetails(normalised);

  const rawKey = (groqApiKey || process.env.GROQ_API_KEY || '').trim();
  const apiKey = rawKey && !rawKey.startsWith('your_') ? rawKey : null;

  let groqData = null;
  let engineUsed = 'local_deterministic';
  if (apiKey && rawTranscript) {
    groqData = await tryGroqIntakeParse(rawTranscript, plateInfo.plateNumber, apiKey);
    if (groqData) engineUsed = 'groq_llama_3_3';
  }

  const localVehicle = detectVehicle(normalised);
  const localDetails = extractSymptomsAndParts(normalised, rawTranscript);

  let vehicleModel = localVehicle.vehicleModel;
  let vehicleType = localVehicle.vehicleType;
  let reportedProblem = localDetails.reportedProblem;
  let suggestedParts = localDetails.suggestedParts;
  let estimatedLabour = localDetails.estimatedLabour;
  let finalCustomerName = customerName;
  let finalCustomerPhone = customerPhone;

  if (groqData) {
    if (groqData.vehicleModel) vehicleModel = groqData.vehicleModel;
    if (groqData.vehicleType === '2W' || groqData.vehicleType === '4W') vehicleType = groqData.vehicleType;
    if (groqData.reportedProblem) reportedProblem = groqData.reportedProblem;
    if (groqData.customerName) finalCustomerName = groqData.customerName;
    if (groqData.customerPhone) finalCustomerPhone = groqData.customerPhone;
    if (typeof groqData.estimatedLabour === 'number' && groqData.estimatedLabour >= 0) {
      estimatedLabour = groqData.estimatedLabour;
    }
    const merged = [];
    const seen = new Set();
    for (const s of groqData.spokenSkus || []) {
      const d = dictionary.find((item) => item.sku === s.sku);
      if (d && !seen.has(d.sku)) {
        seen.add(d.sku);
        merged.push({
          sku: d.sku,
          oemName: d.oemName,
          slangUsed: d.slang?.[0] || 'spoken',
          mrp: d.mrp,
          qty: Math.max(1, Number(s.qty) || 1),
          defaultLabour: d.defaultLabour || 0,
          matchSource: 'spoken_part',
        });
      }
    }
    for (const s of groqData.inferredSkus || []) {
      const d = dictionary.find((item) => item.sku === s.sku);
      if (d && !seen.has(d.sku)) {
        seen.add(d.sku);
        merged.push({
          sku: d.sku,
          oemName: d.oemName,
          slangUsed: d.slang?.[0] || 'symptom',
          mrp: d.mrp,
          qty: Math.max(1, Number(s.qty) || 1),
          defaultLabour: d.defaultLabour || 0,
          matchSource: 'symptom_inferred',
        });
      }
    }
    if (merged.length > 0) suggestedParts = merged;
  }

  const plateDisplay = safePlateNumber !== 'UNSCANNED-BAY' ? safePlateNumber : 'New Vehicle';
  const hindiConfirmation = `${plateDisplay}, ${vehicleModel} ka intake taiyaar hai. ${suggestedParts.length} parts suggest hue hain.`;

  return {
    registrationNumber: safePlateNumber,
    shortCode: plateInfo.shortCode,
    rtoLocation: plateInfo.rtoLocation,
    vehicleModel,
    vehicleType,
    reportedProblem,
    customerName: finalCustomerName,
    customerPhone: finalCustomerPhone,
    suggestedParts,
    estimatedLabour,
    confidence: {
      plate: plateInfo.confidence || 0,
      model: localVehicle.confidence,
      problem: localDetails.problemConfidence,
    },
    hindiConfirmation,
    engineUsed,
  };
}

module.exports = {
  normalizeIndianPlate,
  parseIntakeTranscript,
  extractCustomerDetails,
  RTO_LOCATIONS,
  VEHICLE_CATALOG,
};

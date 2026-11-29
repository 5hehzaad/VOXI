const express = require('express');
const router = express.Router();
const { readDB, writeDB, resetDB } = require('../store/db');
const { resolveVoiceCommand } = require('../services/slangEngine');
const { dictionary } = require('../data/slangDictionary');
const { normalizeIndianPlate, parseIntakeTranscript } = require('../utils/intakeParser');

// Helper: compute bay total
function computeBayTotal(bay) {
  const itemsTotal = (bay.items || []).reduce((sum, item) => sum + (item.mrp * item.qty), 0);
  return itemsTotal + (bay.labourCharge || 0);
}

// Helper: attach totals to all bays
function baysWithTotals(bays) {
  return bays.map(bay => ({
    ...bay,
    total: computeBayTotal(bay)
  }));
}

// 1. GET /api/health
router.get('/health', (req, res) => {
  const rawKey = (process.env.GROQ_API_KEY || '').trim();
  const hasGroqKey = Boolean(rawKey && !rawKey.startsWith('your_'));
  res.json({
    status: 'ok',
    aiMode: hasGroqKey ? 'groq_cloud' : 'local_engine',
    keyStatus: hasGroqKey ? 'configured' : 'key_not_set'
  });
});

// 2. GET /api/bays
router.get('/bays', (req, res) => {
  const db = readDB();
  res.json({
    bays: baysWithTotals(db.bays),
    voiceLogs: db.voiceLogs || []
  });
});

// 3. POST /api/bays
router.post('/bays', (req, res) => {
  const db = readDB();
  const {
    registration,
    registrationNumber,
    vehicle,
    vehicleModel,
    vehicleType,
    rtoLocation,
    reportedProblem,
    plateSnapshot,
    customerName,
    customerPhone,
    items,
    labourCharge,
    status
  } = req.body;

  const cleanItems = Array.isArray(items)
    ? items.map(it => ({
        sku: it.sku || 'CUSTOM',
        oemName: it.oemName,
        slangUsed: it.slangUsed || 'intake',
        mrp: Math.max(0, Number(it.mrp) || 0),
        qty: Math.max(1, Number(it.qty) || 1)
      }))
    : [];

  const rawReg = String(registration || registrationNumber || '').trim();
  const safeReg = !rawReg
    ? 'UNSCANNED-BAY'
    : rawReg.length > 16
    ? normalizeIndianPlate(rawReg).plateNumber
    : rawReg.toUpperCase();

  const newBay = {
    id: 'bay-' + Date.now(),
    registration: safeReg,
    vehicle: vehicle || vehicleModel || '',
    vehicleType: vehicleType === '4W' ? '4W' : '2W',
    rtoLocation: rtoLocation || '',
    reportedProblem: reportedProblem || '',
    plateSnapshot: plateSnapshot || '',
    customerName: customerName || 'Walk-in Customer',
    customerPhone: customerPhone || '',
    status: status || (cleanItems.length > 0 ? 'In Progress' : 'Inspecting'),
    items: cleanItems,
    labourCharge: Math.max(0, Number(labourCharge) || 0),
    paid: false,
    paymentMethod: null,
    createdAt: new Date().toISOString()
  };
  db.bays.push(newBay);
  writeDB(db);
  res.json({ ...newBay, total: computeBayTotal(newBay) });
});

// 4. PATCH /api/bays/:id
router.patch('/bays/:id', (req, res) => {
  const db = readDB();
  const bay = db.bays.find(b => b.id === req.params.id);
  if (!bay) {
    return res.status(404).json({ error: 'Bay not found' });
  }

  const {
    status,
    registration,
    vehicle,
    vehicleType,
    reportedProblem,
    labourCharge,
    customerName,
    customerPhone,
    removeItemIndex,
    updateItem,
    addItem,
    paid,
    paymentMethod
  } = req.body;

  if (status !== undefined) bay.status = status;
  if (registration !== undefined) bay.registration = registration;
  if (vehicle !== undefined) bay.vehicle = vehicle;
  if (vehicleType !== undefined) bay.vehicleType = vehicleType === '4W' ? '4W' : '2W';
  if (reportedProblem !== undefined) bay.reportedProblem = reportedProblem;
  if (labourCharge !== undefined) bay.labourCharge = Math.max(0, Number(labourCharge) || 0);
  if (customerName !== undefined) bay.customerName = customerName;
  if (customerPhone !== undefined) bay.customerPhone = customerPhone;
  if (paid !== undefined) bay.paid = Boolean(paid);
  if (paymentMethod !== undefined) bay.paymentMethod = paymentMethod;

  if (addItem) {
    if (!bay.items) bay.items = [];
    const dictEntry = addItem.sku ? dictionary.find(d => d.sku === addItem.sku) : null;
    if (dictEntry) {
      bay.items.push({
        sku: dictEntry.sku,
        oemName: dictEntry.oemName,
        slangUsed: addItem.slangUsed || (dictEntry.slang && dictEntry.slang[0]) || 'manual',
        mrp: dictEntry.mrp,
        qty: Math.max(1, Number(addItem.qty) || 1)
      });
      if (bay.status === 'Inspecting') bay.status = 'In Progress';
    } else if (addItem.oemName) {
      bay.items.push({
        sku: addItem.sku || 'CUSTOM',
        oemName: addItem.oemName,
        slangUsed: addItem.slangUsed || 'manual',
        mrp: Math.max(0, Number(addItem.mrp) || 0),
        qty: Math.max(1, Number(addItem.qty) || 1)
      });
      if (bay.status === 'Inspecting') bay.status = 'In Progress';
    }
  }

  if (removeItemIndex !== undefined && bay.items && removeItemIndex >= 0 && removeItemIndex < bay.items.length) {
    bay.items.splice(removeItemIndex, 1);
  }

  if (updateItem && updateItem.index !== undefined && bay.items && updateItem.index >= 0 && updateItem.index < bay.items.length) {
    bay.items[updateItem.index].qty = Math.max(1, Number(updateItem.qty) || 1);
  }

  writeDB(db);
  res.json({ ...bay, total: computeBayTotal(bay) });
});

// 5. DELETE /api/bays/:id
router.delete('/bays/:id', (req, res) => {
  const db = readDB();
  const index = db.bays.findIndex(b => b.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Bay not found' });
  }
  db.bays.splice(index, 1);
  writeDB(db);
  res.json({ success: true });
});

// 6. POST /api/voice/resolve
router.post('/voice/resolve', async (req, res) => {
  const { transcript, activeBayId, source } = req.body;
  const groqApiKey = req.headers['x-groq-api-key'] || undefined;
  const db = readDB();
  const startTime = Date.now();

  try {
    const result = await resolveVoiceCommand({
      transcript,
      activeBayId,
      bays: db.bays,
      source,
      groqApiKey
    });

    const latencyMs = Math.max(1, Date.now() - startTime);
    result.latencyMs = latencyMs;

    if (result.intent === 'ADD_ITEMS' && result.success) {
      const targetBay = db.bays.find(b => b.id === result.targetBayId);
      if (targetBay) {
        if (!targetBay.items) targetBay.items = [];
        (result.resolvedItems || []).forEach(item => {
          targetBay.items.push({
            sku: item.sku,
            oemName: item.oemName,
            slangUsed: item.slangUsed,
            mrp: item.mrp,
            qty: item.qty
          });
        });
        if (result.labourCharge && result.labourCharge > 0) {
          if (result.hasExplicitLabour) {
            targetBay.labourCharge = result.labourCharge;
          } else {
            targetBay.labourCharge = (targetBay.labourCharge || 0) + result.labourCharge;
          }
        }
        if (targetBay.status === 'Inspecting' && ((result.resolvedItems || []).length > 0 || result.labourCharge > 0)) {
          targetBay.status = 'In Progress';
        }
        result.grandTotal = computeBayTotal(targetBay);
        if ((result.resolvedItems || []).length === 0 && result.labourCharge > 0) {
          result.hindiConfirmation = `${targetBay.vehicle} mein labour ₹${targetBay.labourCharge} update hua. Total bill ₹${result.grandTotal}.`;
        }
      }
    }

    if (result.intent === 'REMOVE_ITEM') {
      const targetBay = db.bays.find(b => b.id === result.targetBayId);
      if (targetBay && Array.isArray(targetBay.items)) {
        const skusToRemove = new Set((result.resolvedItems || []).map(i => i.sku));
        const beforeCount = targetBay.items.length;
        targetBay.items = targetBay.items.filter(item => !skusToRemove.has(item.sku));
        const removedCount = beforeCount - targetBay.items.length;
        result.grandTotal = computeBayTotal(targetBay);
        result.hindiConfirmation = removedCount > 0
          ? `${targetBay.vehicle} se ${removedCount} item hata diya gaya. Total bill ₹${result.grandTotal}.`
          : `${targetBay.vehicle} mein yeh part nahi mila.`;
      }
    }

    if (result.intent === 'OPEN_BILL') {
      const targetBay = db.bays.find(b => b.id === result.targetBayId);
      if (targetBay) {
        const total = computeBayTotal(targetBay);
        result.grandTotal = total;
        result.openBill = true;
        result.hindiConfirmation = `${targetBay.vehicle} (${targetBay.registration}) ka ₹${total} ka WhatsApp UPI bill khol diya hai.`;
      }
    }

    if (result.intent === 'CHECK_TOTAL') {
      const targetBay = db.bays.find(b => b.id === result.targetBayId);
      if (targetBay) {
        const total = computeBayTotal(targetBay);
        result.grandTotal = total;
        result.hindiConfirmation = `${targetBay.vehicle} ${targetBay.registration} ka total bill ₹${total} hai.`;
      }
    }

    if (result.intent === 'CREATE_BAY' && result.newBayInfo) {
      const initialItems = (result.resolvedItems || []).map(item => ({
        sku: item.sku,
        oemName: item.oemName,
        slangUsed: item.slangUsed,
        mrp: item.mrp,
        qty: item.qty
      }));
      const newBay = {
        id: 'bay-' + Date.now(),
        registration: result.newBayInfo.registration || 'MP-04-NEW',
        vehicle: result.newBayInfo.vehicle || 'Two-Wheeler',
        customerName: result.newBayInfo.customerName || 'Walk-in Customer',
        customerPhone: result.newBayInfo.customerPhone || '',
        status: initialItems.length > 0 ? 'In Progress' : 'Inspecting',
        items: initialItems,
        labourCharge: result.labourCharge || 0,
        createdAt: new Date().toISOString()
      };
      db.bays.push(newBay);
      result.targetBayId = newBay.id;
      result.grandTotal = computeBayTotal(newBay);
      result.hindiConfirmation = initialItems.length > 0
        ? `${newBay.vehicle} (${newBay.registration}) ke liye nayi bay bani aur ${initialItems.length} part add hue. Total ₹${result.grandTotal}.`
        : `${newBay.vehicle} (${newBay.registration}) ke liye nayi bay bana di gayi hai.`;
    }

    if (result.intent === 'MARK_READY') {
      const targetBay = db.bays.find(b => b.id === result.targetBayId);
      if (targetBay) {
        targetBay.status = 'Ready for Delivery';
        result.grandTotal = computeBayTotal(targetBay);
        result.hindiConfirmation = `${targetBay.vehicle} ready hai! Total bill ₹${result.grandTotal}.`;
      }
    }

    // Append voice log
    if (!db.voiceLogs) db.voiceLogs = [];
    db.voiceLogs.unshift({
      id: 'log-' + Date.now(),
      timestamp: new Date().toISOString(),
      transcript,
      intent: result.intent,
      targetBayId: result.targetBayId,
      resolvedItems: result.resolvedItems || [],
      labourCharge: result.labourCharge || 0,
      engineUsed: result.engineUsed || 'local_deterministic',
      latencyMs,
      source: source || 'unknown'
    });
    if (db.voiceLogs.length > 50) {
      db.voiceLogs = db.voiceLogs.slice(0, 50);
    }

    writeDB(db);

    res.json({
      ...result,
      bays: baysWithTotals(db.bays),
      voiceLogs: db.voiceLogs
    });
  } catch (err) {
    console.error('Voice resolve error:', err);
    res.status(500).json({ error: 'Voice resolution failed', message: err.message });
  }
});

// 7. GET /api/restock-summary
router.get('/restock-summary', (req, res) => {
  const db = readDB();
  const aggregated = {};

  // Aggregate physical spare parts across all bays (exclude labour-only service items)
  db.bays.forEach(bay => {
    (bay.items || []).forEach(item => {
      const dictEntry = dictionary.find(d => d.sku === item.sku) || {};
      const unitMrp = item.mrp || dictEntry.mrp || 0;
      const unitVoxi = dictEntry.voxiDeliverPrice || 0;
      if (unitMrp === 0 && unitVoxi === 0) return;

      if (!aggregated[item.sku]) {
        aggregated[item.sku] = {
          sku: item.sku,
          oemName: item.oemName || dictEntry.oemName || item.sku,
          qty: 0,
          mrp: unitMrp,
          wholesalePrice: dictEntry.wholesalePrice || 0,
          voxiDeliverPrice: unitVoxi
        };
      }
      aggregated[item.sku].qty += item.qty || 1;
    });
  });

  const items = Object.values(aggregated);

  let totalMRP = 0;
  let totalWholesale = 0;
  let totalVoxiDeliver = 0;

  items.forEach(item => {
    totalMRP += item.mrp * item.qty;
    totalWholesale += item.wholesalePrice * item.qty;
    totalVoxiDeliver += item.voxiDeliverPrice * item.qty;
  });

  const mechanicSavings = totalMRP - totalVoxiDeliver;
  const voxiMargin = totalVoxiDeliver - totalWholesale;

  // Generate Hinglish WhatsApp message
  let whatsappMessage = '🔧 *VOXI Restock Summary*\n\n';
  items.forEach(item => {
    whatsappMessage += `• ${item.oemName} x${item.qty} — ₹${item.mrp * item.qty}\n`;
  });
  whatsappMessage += `\n💰 Total MRP: ₹${totalMRP}`;
  whatsappMessage += `\n🚚 VOXI Deliver Price: ₹${totalVoxiDeliver}`;
  whatsappMessage += `\n✅ Aapki Savings: ₹${mechanicSavings}`;
  whatsappMessage += `\n\nVOXI se order karo, seedha delivery paao! 🏍️`;

  res.json({
    items,
    totalMRP,
    totalWholesale,
    totalVoxiDeliver,
    mechanicSavings,
    voxiMargin,
    whatsappMessage
  });
});

// 8. GET /api/dictionary
router.get('/dictionary', (req, res) => {
  res.json(dictionary);
});

// 9. POST /api/intake/ocr-plate
router.post('/intake/ocr-plate', async (req, res) => {
  const { imageBase64, rawOcrText } = req.body || {};
  const rawKey = (req.headers['x-groq-api-key'] || process.env.GROQ_API_KEY || '').trim();
  const apiKey = rawKey && !rawKey.startsWith('your_') ? rawKey : null;

  let candidateText = rawOcrText || '';
  let method = 'local_plate_normalizer';

  if (apiKey && imageBase64 && typeof imageBase64 === 'string' && imageBase64.startsWith('data:image')) {
    try {
      const visionRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'meta-llama/llama-4-scout-17b-16e-instruct',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Read only the Indian vehicle number plate characters from this image (e.g. MP04CJ8821). Reply with only the alphanumeric plate string.'
                },
                { type: 'image_url', image_url: { url: imageBase64 } }
              ]
            }
          ],
          temperature: 0,
          max_tokens: 30
        })
      });
      if (visionRes.ok) {
        const visionData = await visionRes.json();
        const extracted = visionData.choices?.[0]?.message?.content?.trim();
        if (extracted) {
          candidateText = extracted;
          method = 'groq_vision_ocr';
        }
      }
    } catch (_err) {
      // Fall back cleanly to local plate normalizer
    }
  }

  const normalized = normalizeIndianPlate(candidateText);
  res.json({
    ...normalized,
    method
  });
});

// 10. POST /api/intake/parse
router.post('/intake/parse', async (req, res) => {
  try {
    const { plateNumber, transcript, source } = req.body || {};
    const groqApiKey = req.headers['x-groq-api-key'] || undefined;
    const parsed = await parseIntakeTranscript(transcript, plateNumber, groqApiKey);
    res.json({
      success: true,
      source: source || 'intake',
      ...parsed
    });
  } catch (err) {
    console.error('Intake parse error:', err);
    res.status(500).json({ error: 'Intake parsing failed', message: err.message });
  }
});

// 11. POST /api/reset
router.post('/reset', (req, res) => {
  resetDB();
  res.json({ success: true, message: 'Database reset to demo data' });
});

module.exports = router;

<p align="center">
  <img src="https://img.shields.io/badge/VOXI-Voice--First%20Garage%20ERP-034f46?style=for-the-badge&labelColor=121211&logo=data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cGF0aCBkPSJNNCAxMnYtMm0zIDR2LTZtMyA4VjhtMyA4VjZtMyAxMFY0bTMgMTJ2LTZtMyA0di0yIiBzdHJva2U9IiNmMGQ3ZmYiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PC9zdmc+" alt="VOXI Badge"/>
</p>

<h1 align="center">🎙️ VOXI</h1>
<h3 align="center">Voice-First Garage ERP & Hinglish Slang-to-SKU Resolution Platform</h3>

<p align="center">
  <strong>Built for India's 5 million roadside mechanics who think in slang, bill in seconds.</strong>
</p>

<p align="center">
  <a href="https://voxi-garage-erp.onrender.com/"><img src="https://img.shields.io/badge/Live%20Demo-voxi--garage--erp.onrender.com-034f46?style=flat-square&logo=render&logoColor=white" alt="Live Demo"/></a>
  <a href="#-one-command-launch"><img src="https://img.shields.io/badge/docker%20compose%20up-one%20command-0041ca?style=flat-square&logo=docker&logoColor=white" alt="Docker"/></a>
  <img src="https://img.shields.io/badge/port-3000-34d399?style=flat-square" alt="Port 3000"/>
  <img src="https://img.shields.io/badge/.env-not%20required-ffa946?style=flat-square" alt="No .env needed"/>
  <img src="https://img.shields.io/badge/API%20keys-optional-f0d7ff?style=flat-square" alt="Zero keys"/>
  <img src="https://img.shields.io/badge/hackathon-Scaler%20x%20Wispr%20Flow-ff6c4c?style=flat-square" alt="Hackathon"/>
</p>

---

## 🏍️ The Problem

India's roadside two-wheeler mechanics service **80%** of the country's 250M+ vehicles. They operate with:

- **Zero digital billing** — handwritten chits that customers dispute
- **Slang-only vocabulary** — a steering ball race is *"katori"*, a swingarm is *"chimta"*, brake shoes are *"gutka"*
- **No inventory tracking** — parts run out mid-day, customers wait, revenue leaks
- **Exploitative wholesale middlemen** — mechanics overpay by 15–30% because they can't aggregate demand

**VOXI** is the voice-first ERP that speaks their language — literally.

---

## ✨ What VOXI Does

```
Mechanic says:  "Activa 3402 mein katori aur brake liner daal, labour 250"

VOXI resolves:  ✅ Steering Ball Race / Cone Set (SKU-STR-101) · ₹450
                ✅ Front/Rear Brake Shoe Set (SKU-BRK-204) · ₹220
                ✅ Labour · ₹250
                💰 Grand Total · ₹920
                ⚡ Resolved in 6ms · Local Deterministic Engine
```

### Core Features

| Feature | Description |
|---------|-------------|
| 🔧 **Ustaad Mode (सरल हिंदी)** | 1-click switch between `Full ERP (Judge View)` and zero-jargon Hindi Voice UI with Undo & Hindi bill readback |
| 📸 **Smart Gate Intake** | Scan HSRP number plate (`getUserMedia` + `Tesseract.js` + 3 zero-webcam test plates) + speak bike/car model & problem → auto-filled editable job card |
| 🎙️ **Hinglish Voice Commands** | Speak in Hindi/Hinglish slang → instant SKU resolution, labour cost extraction, bill opening (`OPEN_BILL`), & item removal |
| ⚡ **Wispr Flow Integration** | Hold `Ctrl+Win`, dictate anywhere — smart burst detection auto-submits dictated sentences without interrupting manual typing |
| 🧠 **Hybrid NLP Engine** | Deterministic local engine (0-key, <15ms) + optional Groq LLaMA 3.3 cloud mode |
| 🏭 **Live Workshop Grid** | 2W & 4W service bay cards with reported problem strip, inline editing, custom labour, and `UPI`/`Cash` paid status |
| 📲 **WhatsApp UPI Billing** | One-tap bilingual bill with scannable UPI QR code, Print/Save PDF receipt, and WhatsApp share |
| 🔊 **Hindi Voice Readback** | TTS confirmation in natural Hindi after every resolved command or new gate intake |
| 📦 **8 PM B2B Restock** | Aggregated daily parts consumption → automated WhatsApp restock prompt to mechanic |
| 📊 **Unit Economics Simulator** | Slide from 10 → 10,000 garages to see projected GMV, savings & margin |
| 📖 **Slang Dictionary** | Searchable database of 25 SKUs with all Hindi/phonetic aliases |

---

## 🚀 One-Command Launch

> 🌐 **Live Public Demo:** https://voxi-garage-erp.onrender.com/ *(Hosted via Docker with zero API keys — allow ~30s on first load if Render's free container is waking from idle)*

### Docker (Recommended — exactly what the evaluator runs)

```bash
git clone https://github.com/5hehzaad/VOXI.git
cd VOXI
docker compose up
```

*(Use `docker compose up --build` if rebuilding after local code edits.)*

Open **[http://localhost:3000](http://localhost:3000)** — that's it. No `.env` file. No API keys. Fully functional.

### Local Development

```bash
# Terminal 1 — Backend
cd server && npm install && cd ..
node server/index.js

# Terminal 2 — Frontend (hot reload)
cd client && npm install
npm run dev
```

Frontend dev server runs on `http://localhost:5173` with API proxy to `http://localhost:3000`.

### Quick Start (Root Scripts)

```bash
npm run build    # Install all deps + build client
npm start        # Start production server on :3000
npm run dev      # Start both server + client dev mode
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Port 3000 (Unified)                   │
│                                                         │
│  ┌──────────────────┐    ┌────────────────────────────┐ │
│  │   React + Vite   │    │    Express REST API        │ │
│  │   (client/dist)  │    │    /api/voice/resolve      │ │
│  │                  │    │    /api/intake/ocr-plate   │ │
│  │  Full ERP View   │◄──►│    /api/intake/parse       │ │
│  │  Ustaad Mode (HI)│    │    /api/bays               │ │
│  │  SmartIntakeModal│    │    /api/restock-summary    │ │
│  │  Restock & Dict  │    │    /api/dictionary         │ │
│  └──────────────────┘    │    /api/health & /reset    │ │
│                          └──────────┬─────────────────┘ │
│                                     │                   │
│                          ┌──────────▼─────────────────┐ │
│                          │  Local NLP & Plate Engine  │ │
│                          │  slangEngine + intakeParser│ │
│                          │  (Always-On 0-Key, <15ms)  │ │
│                          │  + Optional Groq LLaMA 3.3 │ │
│                          └──────────┬─────────────────┘ │
│                                     │                   │
│                          ┌──────────▼─────────────────┐ │
│                          │  Persistent JSON DB        │ │
│                          │  server/data/db.json       │ │
│                          │  (auto-seeded on boot)     │ │
│                          └────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
```

---

## 📂 Project Structure

```
VOXI/
├── Dockerfile                  # Multi-stage node:20-alpine build
├── docker-compose.yml          # Single service, port 3000
├── render.yaml                 # Render.com free-tier Docker Blueprint
├── .dockerignore               # Excludes host node_modules, dist, db.json
├── package.json                # Root convenience scripts
├── .env.example                # Placeholder env vars (not required)
├── .gitignore                  # node_modules, .env, client/dist
├── README.md                   # You are here
│
├── client/                     # React + Vite Frontend
│   ├── index.html              # Google Fonts + favicon + entry point
│   ├── public/favicon.svg      # VOXI waveform brand mark
│   ├── vite.config.js          # API proxy config for dev
│   ├── package.json
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css           # Design tokens (Cream + Emerald Night)
│       └── components/
│           ├── Navbar.jsx
│           ├── NightVoiceConsole.jsx
│           ├── UstaadModeView.jsx
│           ├── AudioWaveform.jsx
│           ├── SmartIntakeModal.jsx
│           ├── BayCard.jsx
│           ├── WhatsAppBillModal.jsx
│           ├── RestockDashboard.jsx
│           └── SlangDictionaryView.jsx
│
└── server/                     # Express REST Backend
    ├── index.js                # Entry: serves API + static client/dist
    ├── package.json
    ├── routes/
    │   └── api.js              # All REST endpoints
    ├── services/
    │   └── slangEngine.js      # Hybrid Hinglish Slang-to-SKU NLP resolver
    ├── utils/
    │   └── intakeParser.js     # Indian RTO plate normalizer + 2W/4W intake parser
    ├── store/
    │   └── db.js               # Persistent JSON DB with atomic R/W
    └── data/
        ├── slangDictionary.js  # 25 authentic slang-to-SKU records
        └── db.json             # Auto-generated persistent database
```

---

## 🔌 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check with AI mode status |
| `GET` | `/api/bays` | All service bays with computed totals |
| `POST` | `/api/bays` | Create a new 2W/4W vehicle service bay |
| `PATCH` | `/api/bays/:id` | Update bay status, problem, labour, items, payment (`UPI`/`Cash`), or customer info |
| `DELETE` | `/api/bays/:id` | Delete a service bay |
| `POST` | `/api/voice/resolve` | 🎙️ **Core** — Resolve Hinglish voice command to SKUs, labour, or actions (`OPEN_BILL`, `CREATE_BAY`, `REMOVE_ITEM`) |
| `POST` | `/api/intake/ocr-plate` | 📸 Normalize Indian RTO / BH-series plates (with optional Groq Vision OCR) |
| `POST` | `/api/intake/parse` | 🧠 Extract plate, 2W/4W model, reported problem, spoken/symptom-inferred parts, & labour |
| `GET` | `/api/restock-summary` | Aggregated daily parts usage + B2B economics |
| `GET` | `/api/dictionary` | Full 25-SKU slang dictionary |
| `POST` | `/api/reset` | Reset database to demo seed data |

### Example: Voice Resolution

```bash
curl -X POST http://localhost:3000/api/voice/resolve \
  -H "Content-Type: application/json" \
  -d '{
    "transcript": "Activa 3402 mein katori aur brake liner daal, labour 250",
    "source": "text"
  }'
```

**Response:**
```json
{
  "success": true,
  "intent": "ADD_ITEMS",
  "targetBayId": "bay-1",
  "resolvedItems": [
    {
      "sku": "SKU-STR-101",
      "oemName": "Steering Ball Race / Cone Set",
      "slangUsed": "katori",
      "mrp": 450,
      "qty": 1
    },
    {
      "sku": "SKU-BRK-204",
      "oemName": "Front/Rear Brake Shoe Set",
      "slangUsed": "brake liner",
      "mrp": 220,
      "qty": 1
    }
  ],
  "labourCharge": 250,
  "grandTotal": 920,
  "hindiConfirmation": "Activa 3402 mein Steering Ball Race aur Brake Shoe Set add hua, labour ₹250. Total bill ₹920.",
  "latencyMs": 6,
  "engineUsed": "local_deterministic"
}
```

---

## 🧠 Slang Engine — How It Works

The deterministic local engine resolves Hinglish mechanic slang with **zero API keys** and **sub-10ms latency**:

1. **Devanagari Transliteration** — `कटोरी` → `katori`, `चिमटा` → `chimta`, `लेबर` → `labour`
2. **Longest-Phrase-First Matching** — `"aage ka brake liner"` matches before `"brake"` alone
3. **Quantity Extraction** — `"2 brake liner"` → qty 2; supports Hindi numerals (`ek`, `do`, `teen`)
4. **Natural Labour Parsing** — Extracts `labour 250`, `"labour cost lagega 300"`, `"300 rupaye labour"`, `majduri 400`, `लेबर 500`
5. **Intent Detection** — Distinguishes `ADD_ITEMS` / `CREATE_BAY` / `OPEN_BILL` / `REMOVE_ITEM` / `CHECK_TOTAL` / `MARK_READY`
6. **Smart Gate Intake (`intakeParser.js`)** — Position-aware Indian RTO/BH plate normalization (`0↔O`, `1↔I/L`, `5↔S`), 30+ 2W/4W vehicle catalog, symptom-to-SKU inference, and Hinglish customer name/phone extraction
7. **Bay Routing** — Matches by registration digits (`3402`), vehicle model (`activa`), or bay number

**Optional Groq Cloud Mode:** Set `GROQ_API_KEY` for LLaMA 3.3 70B inference with automatic fallback to local engine on failure.

---

## 💰 B2B Restock Engine — Unit Economics

VOXI aggregates daily part consumption across all serviced bays and generates an **8:00 PM WhatsApp restock prompt** to the mechanic:

> *"Ustaad ji, aaj aapne ye parts use kiye — kal subah 8 baje dukaan pe bhijwa dein ₹XX saste mein?"*

| Metric | Per Garage/Day | 1,000 Garages/Month (30d) |
|--------|---------------|---------------------------|
| Avg. parts consumed | 8–12 | 240,000–360,000 |
| Parts GMV (VOXI delivery) | ₹800–₹1,200 | ₹2.4Cr–₹3.6Cr |
| Mechanic savings vs MRP (10–15%) | ₹80–₹180 | ₹24L–₹54L |
| **Voxi B2B margin (15%)** | ₹120–₹180 | **₹36L–₹54L** |

---

## 🎨 Design System

**"Editorial Cream + Emerald Night"** — a warm, tactile design language built for greasy thumbs on bright screens:

| Token | Value | Usage |
|-------|-------|-------|
| `--cream` | `#ffffeb` | Page canvas background |
| `--night` | `#121211` | Hero voice console gradient base |
| `--green` | `#034f46` | Emerald accent in night gradient |
| `--lav` | `#f0d7ff` | Slang-translated pills, Wispr Flow badges |
| `--orange` | `#ffa946` | In-progress status, labour highlights |
| `--mint` | `#34d399` | Ready/paid status, B2B margins |
| `--pink` | `#ffbcf2` | Inspecting status, Hindi readback |
| `--coral` | `#ff6c4c` | Live mic recording indicator |
| `--blue` | `#0041ca` | Primary CTA buttons (Scan Plate + Voice Intake) |
| `--ink` | `#1a1a1a` | Primary text, active card borders |

**Typography:** Plus Jakarta Sans (body) · DM Sans (secondary) · DM Serif Display (italic editorial emphasis only)

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18 · Vite · CSS Custom Properties |
| **Backend** | Node.js 20 · Express |
| **Database** | Persistent local JSON (atomic read/write) |
| **NLP Engine** | Custom deterministic Hinglish resolver |
| **Cloud AI** | Groq LLaMA 3.3 70B (optional) |
| **OCR / Plate Scan** | Tesseract.js (client, 4s timeout) · Position-aware Indian RTO normalizer (`intakeParser.js`) |
| **Voice Input** | Web Speech API (`hi-IN`) · Wispr Flow integration |
| **Voice Output** | Web Speech Synthesis API (`hi-IN`) |
| **Audio Viz** | AudioContext + AnalyserNode canvas |
| **Payments** | Dynamic UPI QR code generation |
| **Messaging** | WhatsApp `wa.me` deep links |
| **Container** | Docker · multi-stage Alpine build |

---

## ⚙️ Environment Variables & API Keys

| Variable / Header | Required | Default | Description |
|-------------------|----------|---------|-------------|
| `PORT` | No | `3000` | Unified Express HTTP port (serves both `/api/*` and the compiled React SPA) |
| `NODE_ENV` | No | `production` (in Docker) | Node runtime environment mode |
| `GROQ_API_KEY` | No | — | Optional Groq Cloud API key (`llama-3.3-70b-versatile`) for cloud LLM slang resolution. When omitted, VOXI automatically runs the offline deterministic Hinglish Slang Engine (`keyStatus: "key_not_set"`). |
| `x-groq-api-key` (HTTP Header) | No | — | Optional per-request Groq API key sent from the browser's `⚙️ Key` session input without modifying server files |

> [!NOTE]
> **Zero-Key Boot Guarantee:** The app boots and runs with **zero `.env` files and zero API keys**. All 25 street-mechanic SKUs, Hinglish + Devanagari parsing, bay billing, UPI QR generation, and 8 PM B2B restock summaries work 100% locally in `<15ms`. See [`.env.example`](.env.example) for placeholder values.

---

## 🧪 Testing the Pipeline

### Quick Smoke Test (no mic or webcam needed)

1. Launch the app → click **📸 Scan Plate + Voice Intake**, pick a Zero-Webcam Test Plate (`MH 12 DE 4590`), click a Hinglish intake preset, review, and confirm to open a new bay
2. Click any of the **4 stress-test chips** in the Night Voice Console and watch slang resolve to OEM SKUs in real time
3. Toggle **`🔧 उस्ताद मोड (सरल हिंदी)`** in the top navbar to test the zero-jargon Hindi mechanic UI (`बिल सुनें` & `वापस हटाओ`)
4. Click **📲 WhatsApp UPI Bill** to inspect the bilingual bill, UPI QR code, `Mark Paid`, and `Print / PDF` receipt
5. Switch to **8 PM B2B Restock** to view aggregated spare-parts depletion and the 10–10,000 garage unit economics simulator

### API Smoke Test

```bash
# Health check
curl http://localhost:3000/api/health

# Resolve a voice command
curl -X POST http://localhost:3000/api/voice/resolve \
  -H "Content-Type: application/json" \
  -d '{"transcript": "Splendor 1234 mein chain kit aur clutch plate, labour 300", "source": "text"}'

# Check all bays
curl http://localhost:3000/api/bays

# View restock summary
curl http://localhost:3000/api/restock-summary

# Reset demo data
curl -X POST http://localhost:3000/api/reset
```

---

## 🏆 Hackathon Context

**Scaler x Wispr Flow — "Build for Bharat" Hackathon (Round 2)**

VOXI addresses the intersection of:
- **Voice-first UX** for low-literacy, hands-busy users
- **Hinglish NLP** bridging India's code-switching language reality
- **B2B marketplace economics** with aggregated demand and next-morning delivery
- **Wispr Flow integration** as the ambient voice layer for any workflow

---

## 📜 License

MIT © 2026 VOXI

---

<p align="center">
  <strong>Built with 🛠️ for the mechanics who keep India moving.</strong>
</p>

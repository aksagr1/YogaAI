# YogaAI & FoodAI — Clinical Ayurvedic Yoga & Indian Diet Prescriber

[![Live App](https://img.shields.io/badge/Live%20Demo-yoga--ai--beige.vercel.app-2D5A3C?style=for-the-badge&logo=vercel)](https://yoga-ai-beige.vercel.app/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python%203.12-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React%2019-Vite%20%2B%20TypeScript-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-38B2AC?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-3ECF8E?style=flat-square&logo=supabase)](https://supabase.com/)
[![Gemini AI](https://img.shields.io/badge/Gemini-Multimodal%20Cascade-4285F4?style=flat-square&logo=google)](https://ai.google.dev/)

> **Live Application:** **[https://yoga-ai-beige.vercel.app/](https://yoga-ai-beige.vercel.app/)** *(Frontend on Vercel · FastAPI Backend on Render · PostgreSQL on Supabase)*

**YogaAI** is a full-stack clinical wellness application that unifies **Ayurvedic Tridosha constitutional wisdom**, **deterministic medical contraindication guardrails**, **Indian home-kitchen nutrition (`FoodAI`)**, and **resilient multimodal Gemini AI reasoning**.

Pure LLM prompts are unsafe for therapeutic movement prescriptions because generative models can hallucinate contraindicated postures for hypertensive, metabolic, endocrine, or injured users. YogaAI solves this with a **Three-Stage Hybrid Pipeline** where deterministic clinical rules always filter and rank safe candidates before an AI synthesizer assembles the final sequence—and strictly verifies every returned pose ID against the Stage 1 safety whitelist.

---

## Table of Contents

1. [Key Features](#key-features)
2. [System Architecture](#system-architecture)
3. [Clinical & Ayurvedic Engine Details](#clinical--ayurvedic-engine-details)
4. [Tech Stack & Design System](#tech-stack--design-system)
5. [Repository Structure](#repository-structure)
6. [API Reference](#api-reference)
7. [Database Schema](#database-schema)
8. [Local Development Setup](#local-development-setup)
9. [Testing & Verification](#testing--verification)
10. [Production Deployment (Supabase + Render + Vercel)](#production-deployment-supabase--render--vercel)
11. [Clinical Disclaimer](#clinical-disclaimer)

---

## Key Features

### 1. Three-Stage Yoga Prescriber (`YogaAI`)
- **Prakriti & Vikriti Assessment Wizard:** Guided 3-step onboarding evaluating lifelong baseline constitution (*Prakriti*) and current symptom state (*Vikriti*) across Vata, Pitta, and Kapha with a real-time Dosha meter and one-click clinical persona presets.
- **Biomarker & Safety Hub:** Supports manual entry, quick clinical presets, and **PDF / Photo Lab Report Upload** (PyMuPDF regex extraction for selectable PDFs + Multimodal Gemini extraction for lab screenshots and scanned PDFs).
- **Interactive Dosha & Safety Dashboard:** Recharts Tridosha radar chart, color-coded biomarker status badges (`optimal`, `borderline`, `elevated`, `low`), and transparent Stage 1 exclusion logs.
- **Guided Sequence Player:** Interactive studio timer with circular SVG progress ring, animated breathing pacer orb, optional Web Audio transition bell, *Pranayama* breath cues, comfort modifications, and anatomical safety alignment notes.
- **Curated Pose Library:** Searchable reference of **75 unique postures, *Pranayama*, and *Dhyana* practices** ([`data/asanas_seed.json`](data/asanas_seed.json)).

### 2. Indian Ayurvedic Diet Studio (`FoodAI`)
- Curated dataset of **27 everyday Indian home-cooked dishes, millets, gourds, dals, and herbal infusions** ([`data/indian_foods_seed.json`](data/indian_foods_seed.json)).
- Supports **Vegetarian (Indian Home)**, **Plant-Based / Vegan**, and **Sattvic (No Onion/Garlic)** preferences.
- Automatically applies blood pressure, glycemic/HbA1c, stress/cortisol, thyroid (TSH), Vitamin D, and GERD guardrails across four timed meal slots (*Pratah* Breakfast, *Madhyahna* Lunch, Afternoon Tonic, *Ratri* Dinner), complete with Indian kitchen prep tips, *Viruddha Ahara* pairing warnings, and *Pathya* / *Apathya* lists.

### 3. Free-Will Multimodal AI Chat (`Ask YogaAI`)
- Context-aware wellness drawer ([`WellnessChat.tsx`](frontend/src/components/WellnessChat.tsx)) synced with the user's live Dosha balance, biomarkers, active section, and current prescription.
- Supports open-ended questions about yoga postures, alignment, breathwork, Ayurveda, Indian cooking, and **image/PDF attachments** (meals, lab reports, posture photos).
- Backed by a **Free-Plan Resilient Gemini Service** ([`gemini_resilient.py`](backend/app/services/gemini_resilient.py)) with per-model cooldowns, TTL response caching, automatic model cascading (`gemini-3.5-flash-lite` → `gemini-3.5-flash` → `gemini-3.1-flash-lite` → `gemini-3.8-flash` → `gemini-3.7-flash`), and deterministic local fallbacks so `429` or `503` responses never interrupt the user experience.

---

## System Architecture

![YogaAI & FoodAI System Architecture](docs/system-architecture.png)

```mermaid
flowchart LR
    U["React 19 + Vite UI"] -->|Assessment, Biomarkers, PDF/Photo| API["FastAPI REST API"]
    API --> S1["Stage 1: Deterministic Clinical Guardrails"]
    S1 -->|Safe Whitelist| S2["Stage 2: Tridosha & Biomarker Vector"]
    S2 -->|Ranked Candidates| S3["Stage 3: Gemini Structured Synthesis + Whitelist Check"]
    S3 -->|Fallback if Offline/Busy| DET["Deterministic Clinical Builder"]
    API --> FOOD["FoodAI: Indian Ayurvedic Diet Engine"]
    API --> CHAT["Multimodal Chat + Resilient Gemini Cascade"]
    API --> DB[("PostgreSQL / SQLite via SQLAlchemy")]
```

---

## Clinical & Ayurvedic Engine Details

| Clinical Trigger | Deterministic Guardrail Applied | Prioritized Interventions |
| --- | --- | --- |
| **Elevated BP** (`Systolic > 135` or `Diastolic > 88 mmHg`) | Excludes full inversions (*Sirsasana*, *Sarvangasana*, *Halasana*), vigorous heating flows, and breath retention (*Kumbhaka*) | Grounding poses, head-level folds, *Anulom Vilom*, potassium/nitrate-rich *Lauki*, *Beetroot*, low-salt *Chaas* |
| **Sympathetic Overdrive** (`HRV < 35 ms`, `Cortisol > 22 µg/dL`, or `RHR > 85 bpm`) | Suppresses intense *Surya Namaskar*, *Kapalabhati*, and *Bhastrika* | *Viparita Karani*, *Balasana*, *Bhramari*, warm *Moong Khichdi*, *Tulsi-Cardamom* tea, *Haldi-Jaiphal* tonic |
| **Glycemic / Metabolic** (`Fasting Glucose >= 100` or `HbA1c >= 5.7%`) | Excludes sugar-dense porridges; boosts Kapha-pacifying vector | *Ardha Matsyendrasana*, *Bharadvajasana*, low-GI Indian millets (*Ragi*, *Jowar*, *Jau*), *Methi*, *Karela* |
| **Hypothyroid Signal** (`TSH > 4.5 mIU/L`) | Excludes deep cervical compression poses (*Sarvangasana*, *Halasana*) | Neck-neutral postures, thoroughly cooked greens with ginger/cumin, zinc/selenium-rich pumpkin seeds |
| **Hyperthyroid Signal** (`TSH < 0.4 mIU/L`) | Excludes excessive throat heat and stimulating breathwork | Cooling lunar practices (*Shitali*, *Chandra Bhedana*), cooling gourds (*Lauki*, *Turai*) |
| **Joint & Physical Flags** | Filters poses matching `knee_injury`, `wrist_injury`, `acute_lower_back_pain`, `cervical_spondylosis`, `acid_reflux_gerd`, `glaucoma_or_retinal`, `pregnancy` | Safe prop-supported modifications & non-irritating food pairings |

---

## Tech Stack & Design System

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, Framer Motion, Recharts, Lucide React |
| **Backend** | Python 3.12, FastAPI, Pydantic v2, Uvicorn, SQLAlchemy 2.0, SlowAPI, PyJWT, Passlib (bcrypt), PyMuPDF |
| **AI & Resilience** | `google-genai` (Multimodal Gemini cascade + structured outputs), optional Groq fallback, in-memory TTL cache & cooldowns |
| **Database** | PostgreSQL (Supabase Session Pooler) in production; SQLite (`yogaai.db`) for zero-config local dev |
| **Hosting** | Render (Dockerized FastAPI backend) + Vercel (React SPA frontend) |

**Botanical Minimalist Palette:**
- **Light Canvas (Warm Alabaster):** `#F7F9F5` · **Dark Canvas (Deep Forest Night):** `#0F1A14`
- **Primary Brand Accent (Deep Sage):** `#2D5A3C`
- **Dosha Indicators:** Sky Mist (`#6B8E9B`, Vata) · Turmeric Gold (`#C88A36`, Pitta) · Moss Olive (`#556B2F`, Kapha)
- **Typography:** *Cormorant Garamond* (editorial headings) + *Plus Jakarta Sans* (UI & tabular timers)

---

## Repository Structure

```text
YogaAI/
├── .env.example
├── .gitignore
├── render.yaml                         # Render Web Service blueprint
├── docs/
│   └── system-architecture.png         # System design & data flow diagram
├── data/
│   ├── asanas_seed.json                # 75 curated yoga poses, pranayama & dhyana
│   └── indian_foods_seed.json          # 27 Indian Ayurvedic home dishes & herbal tonics
├── backend/
│   ├── Dockerfile                      # Multi-service container binding ${PORT:-8000}
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py                     # FastAPI app, CORS, SlowAPI limiter, lifespan seed sync
│   │   ├── core/
│   │   │   ├── config.py               # Pydantic-settings + Docker/monorepo root resolver
│   │   │   ├── database.py             # SQLAlchemy engine + postgres:// normalizer
│   │   │   └── security.py             # JWT & bcrypt helpers
│   │   ├── models/entities.py          # User, DoshaProfile, BiomarkerLog, AsanaMaster, Prescription
│   │   ├── schemas/domain.py           # Pydantic v2 domain & structured output schemas
│   │   ├── engine/
│   │   │   ├── guardrails.py           # Stage 1 clinical filtering
│   │   │   ├── dosha.py                # Stage 2 Prakriti/Vikriti & biomarker scoring
│   │   │   ├── synthesizer.py          # Stage 3 AI synthesis + whitelist verification
│   │   │   ├── food_prescriber.py      # FoodAI clinical & Ayurvedic meal planner
│   │   │   └── chat_assistant.py       # Free-will multimodal chat + clinical fallback
│   │   ├── services/
│   │   │   ├── asana_loader.py         # Seed loader & DB idempotent sync
│   │   │   ├── gemini_resilient.py     # Free-tier model cascade, cooldowns & TTL cache
│   │   │   └── lab_parser.py           # PyMuPDF regex + Gemini multimodal lab parser
│   │   └── api/v1/
│   │       ├── deps.py                 # Bearer auth dependencies
│   │       └── routes.py               # REST endpoints
│   └── tests/
│       └── test_clinical_engine.py     # 10 unit & API integration tests
└── frontend/
    ├── vercel.json                     # SPA rewrite rules
    ├── vite.config.ts                  # Dev proxy (/api -> 127.0.0.1:8000)
    └── src/
        ├── App.tsx                     # Root navigation, theme toggle, persona quick-start
        ├── index.css                   # Tailwind v4 custom dark variant & botanical tokens
        ├── lib/api.ts                  # Typed fetch client
        ├── types/yoga.ts               # Shared TypeScript interfaces
        └── components/
            ├── PrakritiWizard.tsx      # 3-step Dosha check-in + live V/P/K meter
            ├── BiomarkerHub.tsx        # Joint safety flags + lab inputs + PDF/photo import
            ├── DoshaDashboard.tsx      # Recharts radar + biomarker flags + safety summary
            ├── SequencePlayer.tsx      # Circular timer, breath pacer & Web Audio bell
            ├── FoodAISection.tsx       # 4-slot Indian meal plan + Pathya/Apathya guide
            ├── AsanaLibrary.tsx        # Searchable 75-pose reference explorer
            └── WellnessChat.tsx        # Slide-up multimodal AI doubt clarifier
```

---

## API Reference

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Service health, Supabase configuration status, and per-model Gemini readiness |
| `POST` | `/api/v1/auth/register` | Register user account & return JWT |
| `POST` | `/api/v1/auth/login` | Authenticate user & return JWT |
| `GET` | `/api/v1/auth/me` | Return authenticated user profile |
| `GET` | `/api/v1/asanas` | List curated poses (optional `?category=` filter) |
| `POST` | `/api/v1/biomarkers/parse-pdf` | Extract metrics from PDF or PNG/JPG/WEBP lab reports |
| `POST` | `/api/v1/prescriptions/generate` | Run Three-Stage Yoga Prescriber (rate-limited `20/min`) |
| `GET` | `/api/v1/prescriptions/history` | Authenticated user's saved prescriptions |
| `GET` | `/api/v1/biomarkers/history` | Authenticated user's longitudinal biomarker logs |
| `GET` | `/api/v1/food/catalog` | List Indian Ayurvedic dishes (`?meal_slot=` filter) |
| `POST` | `/api/v1/food/prescribe` | Generate FoodAI Indian meal plan (rate-limited `30/min`) |
| `POST` | `/api/v1/chat/ask` | Context-aware free-will wellness Q&A (rate-limited `30/min`) |
| `POST` | `/api/v1/chat/ask-multimodal` | Multipart Q&A supporting image/PDF attachments (rate-limited `20/min`) |

---

## Database Schema

Defined in [`backend/app/models/entities.py`](backend/app/models/entities.py) and auto-created at startup:
- **`users`**: `id`, `email`, `password_hash`, `full_name`, `age`, `biological_sex`, `experience_level`, `created_at`
- **`dosha_profiles`**: `id`, `user_id`, `vata_score`, `pitta_score`, `kapha_score`, `dominant_prakriti`, `current_vikriti`, `questionnaire_answers`, `assessed_at`
- **`biomarker_logs`**: `id`, `user_id`, `systolic_bp`, `diastolic_bp`, `resting_hr`, `hrv_ms`, `fasting_glucose`, `hba1c`, `cortisol_ug_dl`, `tsh`, `vitamin_d`, `conditions`, `recorded_at`
- **`asanas_master`**: `id`, `sanskrit_name`, `english_name`, `category`, `phase`, `vata_effect`, `pitta_effect`, `kapha_effect`, `difficulty`, `intensity`, `default_duration_sec`, `contraindications`, `tags`, `breath_cues`, `modifications`, `benefits`, `anatomical_notes`
- **`prescriptions`**: `id`, `user_id`, `dosha_profile_id`, `biomarker_log_id`, `duration_mins`, `sequence_json`, `ai_rationale`, `created_at`

---

## Local Development Setup

### Prerequisites
- Python 3.12+
- Node.js 20+ and npm

### 1. Environment Configuration
Copy [`.env.example`](.env.example) to `.env` at the repository root and set your `GEMINI_API_KEY` (and optional `DATABASE_URL` if connecting to PostgreSQL instead of local SQLite).

### 2. Backend Setup (Virtual Environment)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Verify at `http://127.0.0.1:8000/health` and `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Testing & Verification

Run the backend test suite inside the virtual environment:
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
Tests in [`test_clinical_engine.py`](backend/tests/test_clinical_engine.py) verify dataset integrity, BP inversion/breath-retention exclusions, low-HRV/high-cortisol flow suppression, TSH thyroid rules, glucose twist prioritization, end-to-end prescription generation, FoodAI glycemic/GERD filtering, Wellness Chat responses, and Gemini `429`/`503` cascade & fallback behavior.

Verify the TypeScript & Vite production build:
```powershell
cd frontend
npm run build
```

---

## Production Deployment (Supabase + Render + Vercel)

1. **Database (Supabase PostgreSQL):**
   - In Supabase **Connect → Direct → URI → Session pooler**, copy the connection string and URL-encode any special characters in your password (e.g., `@` → `%40`).
2. **Backend (Render Web Service — Docker):**
   - Language: `Docker` · Root Directory: *(leave blank)* · Dockerfile Path: `backend/Dockerfile`
   - Set environment variables: `DATABASE_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_MODEL_CHAIN=gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.1-flash-lite,gemini-3.8-flash,gemini-3.7-flash`, `JWT_SECRET_KEY`, and `CORS_ORIGINS`.
3. **Frontend (Vercel):**
   - Import the repository with **Root Directory** set to `frontend` and Framework Preset **Vite**.
   - Set `VITE_API_BASE_URL` to your Render service URL (no trailing slash), plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
   - Add your live Vercel domain to `CORS_ORIGINS` on Render.

---

## Clinical Disclaimer

YogaAI & FoodAI are **educational and lifestyle wellness tools**. They combine Ayurvedic principles with deterministic clinical safety guardrails, but they do **not** provide medical diagnoses, prescribe pharmaceuticals, or replace licensed medical advice. Always consult a qualified healthcare professional before starting a new movement, breathwork, or dietary regimen—especially if you have cardiovascular, endocrine, metabolic, spinal, or prenatal conditions—and discontinue any posture immediately if you experience sharp pain, dizziness, or shortness of breath.

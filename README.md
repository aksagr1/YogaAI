# YogaAI — Ayurvedic & Clinical Yoga Prescriber

A production-grade AI Yoga Prescriber combining **deterministic Ayurvedic dosha logic and clinical safety guardrails** with **structured LLM sequence synthesis**.

## Architecture

- **Frontend (`frontend/`)**: React 19 + Vite + TypeScript + Tailwind CSS + Framer Motion + Recharts (Botanical Minimalist UI).
- **Backend (`backend/`)**: Python + FastAPI + Pydantic v2 + SQLAlchemy + Three-Stage Clinical Prescriber Engine.
- **Knowledge Base (`data/asanas_seed.json`)**: Curated database of foundational asanas, pranayamas, and meditations tagged with Tridosha effects (`-1` pacifying, `0` neutral, `+1` aggravating), clinical contraindications, and breath cues.

## Quickstart (Local Development)

### 1. Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```

## Clinical Disclaimer
YogaAI is an educational wellness tool and is **not** a substitute for licensed medical diagnosis, advice, or treatment. Always consult a qualified physician before beginning a new movement or breathwork regimen, especially with cardiovascular, metabolic, endocrine, or spinal conditions.

"""FastAPI application entrypoint for YogaAI Clinical Prescriber."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api.v1.routes import limiter, router as v1_router
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.services.asana_loader import sync_asanas_to_db
from app.services.gemini_resilient import get_gemini_status


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        sync_asanas_to_db(db)
    finally:
        db.close()
    yield


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Hybrid Ayurvedic & Clinical Safety Yoga Prescriber API",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(v1_router)


@app.get("/health")
def health_check() -> dict[str, object]:
    return {
        "status": "ok",
        "service": settings.app_name,
        "supabase_configured": bool(settings.supabase_url and settings.supabase_publishable_key),
        "gemini": get_gemini_status(),
    }

"""Application configuration via environment variables."""

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


def _resolve_root_dir() -> Path:
    """Resolve data root in both monorepo (<repo>/backend/app/...) and Docker (/app/app/...)."""
    container_root = Path(__file__).resolve().parents[2]
    if (container_root / "data").exists():
        return container_root
    return Path(__file__).resolve().parents[3]


ROOT_DIR = _resolve_root_dir()


class Settings(BaseSettings):
    app_name: str = "YogaAI Clinical Prescriber"
    app_env: str = "development"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    database_url: str = f"sqlite:///{(ROOT_DIR / 'backend' / 'yogaai.db').as_posix()}"

    jwt_secret_key: str = "dev-only-change-in-production-yogaai-secret-key"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440

    llm_provider: str = "gemini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_model_chain: str = "gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.1-flash-lite,gemini-3.8-flash,gemini-3.7-flash"
    gemini_cooldown_seconds: int = 45
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"

    supabase_url: str = ""
    supabase_publishable_key: str = ""

    asanas_seed_path: Path = ROOT_DIR / "data" / "asanas_seed.json"
    foods_seed_path: Path = ROOT_DIR / "data" / "indian_foods_seed.json"

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def gemini_models(self) -> list[str]:
        models = [m.strip() for m in self.gemini_model_chain.split(",") if m.strip()]
        if self.gemini_model and self.gemini_model not in models:
            models.insert(0, self.gemini_model)
        return models or ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite"]

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()

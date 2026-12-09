"""Resilient Multimodal Gemini Service tailored for Free-Plan rate limits.

Prevents 429 (quota/RPM) or 503 (server busy) errors from interrupting the app by:
1. Caching repeated text requests in-memory with a TTL.
2. Tracking per-model cooldowns so rate-limited models are skipped immediately.
3. Cascading across free-tier Gemini models (2.5-flash -> 2.5-flash-lite -> 2.0-flash -> 2.0-flash-lite).
4. Supporting multimodal image/PDF inputs via google-genai Part.from_bytes.
5. Returning None cleanly if all models are temporarily busy so callers use deterministic clinical fallbacks.
"""

import hashlib
import logging
import time
from threading import Lock
from typing import Any

from pydantic import BaseModel

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_LOCK = Lock()
_MODEL_COOLDOWN_UNTIL: dict[str, float] = {}
_RESPONSE_CACHE: dict[str, tuple[float, str, str]] = {}
_CACHE_TTL_SECONDS = 600
_MAX_CACHE_ENTRIES = 200


def _is_not_found_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "404" in msg or "not_found" in msg or "no longer available" in msg


def _is_rate_or_busy_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return any(
        token in msg
        for token in ("429", "resource_exhausted", "quota", "rate", "503", "unavailable", "busy", "overloaded")
    )


def _cache_key(prompt: str, schema_name: str, media_bytes: bytes | None) -> str:
    h = hashlib.sha256()
    h.update(schema_name.encode("utf-8"))
    h.update(prompt.encode("utf-8"))
    if media_bytes:
        h.update(media_bytes)
    return h.hexdigest()


def _get_cached(key: str) -> tuple[str, str] | None:
    now = time.monotonic()
    with _LOCK:
        entry = _RESPONSE_CACHE.get(key)
        if not entry:
            return None
        expires_at, text, model = entry
        if expires_at < now:
            _RESPONSE_CACHE.pop(key, None)
            return None
        return text, model


def _set_cached(key: str, text: str, model: str) -> None:
    now = time.monotonic()
    with _LOCK:
        if len(_RESPONSE_CACHE) >= _MAX_CACHE_ENTRIES:
            oldest_key = min(_RESPONSE_CACHE, key=lambda k: _RESPONSE_CACHE[k][0])
            _RESPONSE_CACHE.pop(oldest_key, None)
        _RESPONSE_CACHE[key] = (now + _CACHE_TTL_SECONDS, text, model)


def reset_gemini_state() -> None:
    """Clear cooldowns and cache (primarily for tests)."""
    with _LOCK:
        _MODEL_COOLDOWN_UNTIL.clear()
        _RESPONSE_CACHE.clear()


def get_gemini_status() -> dict[str, Any]:
    settings = get_settings()
    now = time.monotonic()
    with _LOCK:
        models_state = {
            m: ("cooldown" if _MODEL_COOLDOWN_UNTIL.get(m, 0.0) > now else "ready")
            for m in settings.gemini_models
        }
    return {
        "configured": bool(settings.gemini_api_key),
        "models": models_state,
        "cached_entries": len(_RESPONSE_CACHE),
    }


def generate_gemini_content(
    prompt: str,
    *,
    response_schema: type[BaseModel] | None = None,
    media_bytes: bytes | None = None,
    media_mime: str | None = None,
    use_cache: bool = True,
) -> tuple[str | None, str | None]:
    """Call Gemini with automatic free-tier model cascade and zero-crash fallback."""
    settings = get_settings()
    if not settings.gemini_api_key:
        return None, None

    schema_name = response_schema.__name__ if response_schema else "text"
    key = _cache_key(prompt, schema_name, media_bytes)
    if use_cache:
        cached = _get_cached(key)
        if cached is not None:
            return cached

    try:
        from google import genai
        from google.genai import types
    except Exception as exc:
        logger.warning("google-genai SDK unavailable: %s", exc)
        return None, None

    client = genai.Client(api_key=settings.gemini_api_key)

    contents: list[Any] | str
    if media_bytes and media_mime:
        contents = [
            types.Part.from_bytes(data=media_bytes, mime_type=media_mime),
            prompt,
        ]
    else:
        contents = prompt

    config: dict[str, Any] = {}
    if response_schema is not None:
        config["response_mime_type"] = "application/json"
        config["response_schema"] = response_schema

    now = time.monotonic()
    for model_name in settings.gemini_models:
        with _LOCK:
            cooldown_until = _MODEL_COOLDOWN_UNTIL.get(model_name, 0.0)
        if cooldown_until > now:
            continue

        try:
            response = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config or None,
            )
            text = (response.text or "").strip()
            if text:
                if use_cache:
                    _set_cached(key, text, model_name)
                return text, model_name
        except Exception as exc:
            if _is_not_found_error(exc):
                logger.warning("Gemini model %s unavailable (404); disabling for 1h.", model_name)
                with _LOCK:
                    _MODEL_COOLDOWN_UNTIL[model_name] = time.monotonic() + 3600
                continue
            if _is_rate_or_busy_error(exc):
                logger.warning(
                    "Gemini model %s hit rate/busy limit (%s); cascading to next model.",
                    model_name,
                    exc,
                )
                with _LOCK:
                    _MODEL_COOLDOWN_UNTIL[model_name] = time.monotonic() + settings.gemini_cooldown_seconds
                continue
            logger.warning("Gemini model %s failed (%s); trying next model.", model_name, exc)
            continue

    return None, None

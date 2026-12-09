"""Load and seed the curated Asana knowledge base."""

import json
from functools import lru_cache
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.entities import AsanaMaster
from app.schemas.domain import AsanaItem


@lru_cache
def load_asanas_from_seed() -> list[AsanaItem]:
    settings = get_settings()
    raw = json.loads(settings.asanas_seed_path.read_text(encoding="utf-8"))
    return [AsanaItem.model_validate(item) for item in raw]


def sync_asanas_to_db(db: Session) -> int:
    """Idempotently upsert all curated poses into asanas_master."""
    asanas = load_asanas_from_seed()
    existing_ids = {row[0] for row in db.query(AsanaMaster.id).all()}
    added = 0
    for item in asanas:
        if item.id not in existing_ids:
            db.add(AsanaMaster(**item.model_dump()))
            added += 1
    if added:
        db.commit()
    return added

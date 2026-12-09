"""Relational database schema compatible with PostgreSQL (JSONB/JSON) and SQLite."""

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), default="Practitioner")
    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    biological_sex: Mapped[str | None] = mapped_column(String(32), nullable=True)
    experience_level: Mapped[str] = mapped_column(String(32), default="beginner")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    dosha_profiles: Mapped[list["DoshaProfile"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    biomarker_logs: Mapped[list["BiomarkerLog"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    prescriptions: Mapped[list["Prescription"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class DoshaProfile(Base):
    __tablename__ = "dosha_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    vata_score: Mapped[float] = mapped_column(Float, nullable=False)
    pitta_score: Mapped[float] = mapped_column(Float, nullable=False)
    kapha_score: Mapped[float] = mapped_column(Float, nullable=False)
    dominant_prakriti: Mapped[str] = mapped_column(String(32), nullable=False)
    current_vikriti: Mapped[str] = mapped_column(String(32), nullable=False)
    questionnaire_answers: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    assessed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    user: Mapped["User"] = relationship(back_populates="dosha_profiles")


class BiomarkerLog(Base):
    __tablename__ = "biomarker_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    systolic_bp: Mapped[int | None] = mapped_column(Integer, nullable=True)
    diastolic_bp: Mapped[int | None] = mapped_column(Integer, nullable=True)
    resting_hr: Mapped[int | None] = mapped_column(Integer, nullable=True)
    hrv_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    fasting_glucose: Mapped[float | None] = mapped_column(Float, nullable=True)
    hba1c: Mapped[float | None] = mapped_column(Float, nullable=True)
    cortisol_ug_dl: Mapped[float | None] = mapped_column(Float, nullable=True)
    tsh: Mapped[float | None] = mapped_column(Float, nullable=True)
    vitamin_d: Mapped[float | None] = mapped_column(Float, nullable=True)
    conditions: Mapped[list[str]] = mapped_column(JSON, default=list)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    user: Mapped["User"] = relationship(back_populates="biomarker_logs")


class AsanaMaster(Base):
    __tablename__ = "asanas_master"

    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    sanskrit_name: Mapped[str] = mapped_column(String(120), nullable=False)
    english_name: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    phase: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    vata_effect: Mapped[int] = mapped_column(Integer, default=0)
    pitta_effect: Mapped[int] = mapped_column(Integer, default=0)
    kapha_effect: Mapped[int] = mapped_column(Integer, default=0)
    difficulty: Mapped[str] = mapped_column(String(24), default="beginner")
    intensity: Mapped[str] = mapped_column(String(24), default="gentle")
    default_duration_sec: Mapped[int] = mapped_column(Integer, default=60)
    contraindications: Mapped[list[str]] = mapped_column(JSON, default=list)
    tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    breath_cues: Mapped[str] = mapped_column(Text, default="")
    modifications: Mapped[str] = mapped_column(Text, default="")
    benefits: Mapped[list[str]] = mapped_column(JSON, default=list)
    anatomical_notes: Mapped[str] = mapped_column(Text, default="")
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)


class Prescription(Base):
    __tablename__ = "prescriptions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    dosha_profile_id: Mapped[int | None] = mapped_column(
        ForeignKey("dosha_profiles.id", ondelete="SET NULL"), nullable=True
    )
    biomarker_log_id: Mapped[int | None] = mapped_column(
        ForeignKey("biomarker_logs.id", ondelete="SET NULL"), nullable=True
    )
    duration_mins: Mapped[int] = mapped_column(Integer, nullable=False)
    sequence_json: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    ai_rationale: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    user: Mapped["User | None"] = relationship(back_populates="prescriptions")

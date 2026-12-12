from sqlalchemy import String, Integer, Float, Boolean, Text
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base

class Job(Base):
    __tablename__ = "jobs"
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(Text)
    area: Mapped[str] = mapped_column(String(120))
    distance_km: Mapped[float] = mapped_column(Float, default=0)
    budget: Mapped[int] = mapped_column(Integer)
    duration: Mapped[str] = mapped_column(String(80))
    when_text: Mapped[str] = mapped_column(String(120))
    required_skill: Mapped[str] = mapped_column(String(160), default="")
    verification_required: Mapped[bool] = mapped_column(Boolean, default=True)
    status: Mapped[str] = mapped_column(String(30), default="open")
    customer_name: Mapped[str] = mapped_column(String(120), default="Customer")

class Provider(Base):
    __tablename__ = "providers"
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    headline: Mapped[str] = mapped_column(String(180))
    skills: Mapped[str] = mapped_column(Text, default="")
    rating: Mapped[float] = mapped_column(Float, default=0)
    completed_jobs: Mapped[int] = mapped_column(Integer, default=0)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    credential_status: Mapped[str] = mapped_column(String(120), default="Not reviewed")
    area: Mapped[str] = mapped_column(String(120), default="")
    distance_km: Mapped[float] = mapped_column(Float, default=0)

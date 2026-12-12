from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from .database import Base, engine, get_db
from .models import Job
from .schemas import JobCreate, JobOut

app = FastAPI(title="Sahaja API", version="0.1.0", description="Prototype API for local service requests.")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    db = next(get_db())
    try:
        if db.query(Job).count() == 0:
            demo = [
                Job(title="Bakery counter support", category="Business support", description="Help pack orders during the evening rush.", area="Tilakwadi", distance_km=1.2, budget=350, duration="2 hours", when_text="Today · 4:00–6:00 PM", required_skill="Customer service", verification_required=True, status="open", customer_name="Crumb & Co."),
                Job(title="Class 10 maths revision", category="Tutoring", description="One-to-one algebra revision before a school test.", area="Shahapur", distance_km=3.1, budget=450, duration="90 minutes", when_text="Tomorrow · 5:00 PM", required_skill="Mathematics tutoring", verification_required=False, status="open", customer_name="Parent account"),
                Job(title="Electrician — switchboard repair", category="Skilled trades", description="Inspect a faulty switchboard. Qualified electrician only.", area="Angol", distance_km=4.2, budget=800, duration="1–2 hours", when_text="Today · Flexible", required_skill="Qualified electrical work", verification_required=True, status="open", customer_name="Local household"),
            ]
            db.add_all(demo)
            db.commit()
    finally:
        db.close()

@app.get("/health")
def health():
    return {"status": "ok", "service": "sahaja-api", "mode": "prototype"}

@app.get("/jobs", response_model=list[JobOut])
def list_jobs(category: str | None = None, area: str | None = None, db: Session = Depends(get_db)):
    q = db.query(Job).filter(Job.status == "open")
    if category:
        q = q.filter(Job.category == category)
    if area:
        q = q.filter(Job.area.ilike(f"%{area}%"))
    return q.order_by(Job.id.desc()).all()

@app.post("/jobs", response_model=JobOut, status_code=201)
def create_job(payload: JobCreate, db: Session = Depends(get_db)):
    job = Job(**payload.model_dump())
    db.add(job)
    db.commit()
    db.refresh(job)
    return job

@app.get("/jobs/{job_id}", response_model=JobOut)
def get_job(job_id: int, db: Session = Depends(get_db)):
    job = db.get(Job, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Request not found")
    return job

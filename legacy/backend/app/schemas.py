from pydantic import BaseModel, Field, ConfigDict

class JobCreate(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    category: str
    description: str = Field(min_length=5)
    area: str
    distance_km: float = 0
    budget: int = Field(gt=0)
    duration: str
    when_text: str
    required_skill: str = ""
    verification_required: bool = True
    status: str = "open"
    customer_name: str = "Demo customer"

class JobOut(JobCreate):
    id: int
    model_config = ConfigDict(from_attributes=True)

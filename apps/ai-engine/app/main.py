from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routers import ws, dataset, posture

app = FastAPI(title="FitSense AI Engine")

# Allow React Native / Browsers to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(ws.router)
app.include_router(dataset.router)
app.include_router(posture.router)

@app.api_route("/", methods=["GET", "HEAD"])
def root():
    return {"status": "ok", "service": "FitSense AI Engine"}

@app.api_route("/health", methods=["GET", "HEAD"])
def health_check():
    return {"status": "ok", "service": "FitSense AI Engine"}

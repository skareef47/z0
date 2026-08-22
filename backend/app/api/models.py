from fastapi import APIRouter
from app.ai.model_manager import model_manager
from app.ai.model_discovery import discover_and_validate_models

router = APIRouter(prefix="/models", tags=["AI Models"])


@router.get("/status")
def get_ai_models_status():
    """Returns runtime status of configured AI model paths and device acceleration."""
    return model_manager.get_status()


@router.get("/discovery")
def get_discovered_models():
    """Scans backend/models/ directory and returns inspected metadata for all .pt files."""
    return discover_and_validate_models()

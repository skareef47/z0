import os
import sys

# Ensure app package is importable
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.ai.model_discovery import discover_and_validate_models, format_registry_report

if __name__ == "__main__":
    models_dir = sys.argv[1] if len(sys.argv) > 1 else "models"
    result = discover_and_validate_models(models_dir)
    print(format_registry_report(result))

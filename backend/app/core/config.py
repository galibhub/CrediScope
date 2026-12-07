"""Application configuration with safe local defaults."""

from dataclasses import dataclass
import os
from pathlib import Path
from typing import Optional, Tuple

from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parents[2]
EXPECTED_THRESHOLD = 0.16866935789585114
DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "https://credi-scope-mu.vercel.app",
)


def _parse_cors_origins(raw: str | None) -> Tuple[str, ...]:
    if not raw:
        return DEFAULT_CORS_ORIGINS
    cleaned = raw.strip()
    if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in {"'", '"'}:
        cleaned = cleaned[1:-1]
    origins = tuple(
        origin.strip().strip("'\"")
        for origin in cleaned.split(",")
        if origin.strip().strip("'\"") and origin.strip().strip("'\"") != "*"
    )
    return origins or DEFAULT_CORS_ORIGINS


def _parse_max_batch_size(raw: str | None) -> int:
    if not raw:
        return 500
    try:
        value = int(raw)
    except ValueError:
        return 500
    return max(1, min(value, 500))


def _normalize_optional_str(raw: str | None) -> Optional[str]:
    if raw is None:
        return None
    stripped = raw.strip()
    return stripped or None


@dataclass(frozen=True)
class Settings:
    """Immutable runtime settings for the FastAPI backend."""

    app_title: str = "CrediScope API"
    app_description: str = (
        "Academic explainable credit-risk prototype for estimating serious "
        "delinquency within two years."
    )
    app_version: str = "1.0.0"
    model_dir: Path = BASE_DIR / "models"
    shap_dir: Path = BASE_DIR / "artifacts" / "shap"
    cors_origins: Tuple[str, ...] = DEFAULT_CORS_ORIGINS
    max_batch_size: int = 500
    log_level: str = "INFO"
    mongodb_uri: Optional[str] = None
    mongodb_database: str = "crediscope"

    @classmethod
    def from_env(cls, load_env_file: bool = True) -> "Settings":
        if load_env_file:
            load_dotenv(BASE_DIR / ".env", override=False)

        model_dir = Path(os.getenv("CREDISCOPE_MODEL_DIR", str(BASE_DIR / "models")))
        shap_dir = Path(
            os.getenv("CREDISCOPE_SHAP_DIR", str(BASE_DIR / "artifacts" / "shap"))
        )
        return cls(
            model_dir=model_dir,
            shap_dir=shap_dir,
            cors_origins=_parse_cors_origins(os.getenv("CORS_ORIGINS")),
            max_batch_size=_parse_max_batch_size(os.getenv("MAX_BATCH_SIZE")),
            log_level=os.getenv("LOG_LEVEL", "INFO").upper(),
            mongodb_uri=_normalize_optional_str(os.getenv("MONGODB_URI")),
            mongodb_database=os.getenv("MONGODB_DATABASE", "crediscope").strip() or "crediscope",
        )


settings = Settings.from_env()

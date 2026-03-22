from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="NEWCONTROL_")

    config_path: Path = Path(__file__).resolve().parent.parent.parent.parent / "config.example.json"

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field


class HardwareConfig(BaseModel):
    driver: str = "none"
    host: str = "127.0.0.1"
    port: int = 502
    unit_id: int = Field(default=1, alias="unitId")


class OutputConfig(BaseModel):
    id: str
    hardware_index: int = Field(alias="hardwareIndex")
    label: str
    view_id: str = Field(alias="viewId")
    modes: list[str] = Field(default_factory=lambda: ["on_off"])
    safety: str = "normal"


class ViewConfig(BaseModel):
    id: str
    title: str
    order: int = 0


class OverviewCardConfig(BaseModel):
    id: str
    view_id: str = Field(alias="viewId")
    order: int = 0


class UiConfig(BaseModel):
    theme: str = "dark"


class AppConfig(BaseModel):
    schema_version: int = Field(alias="schemaVersion")
    profile_id: str = Field(alias="profileId")
    profile_label: str = Field(default="", alias="profileLabel")
    hardware: HardwareConfig = Field(default_factory=HardwareConfig)
    views: list[ViewConfig] = Field(default_factory=list)
    outputs: list[OutputConfig] = Field(default_factory=list)
    overview_cards: list[OverviewCardConfig] = Field(
        default_factory=list, alias="overviewCards"
    )
    ui: UiConfig = Field(default_factory=UiConfig)

    model_config = {"populate_by_name": True}


def load_app_config(path: Path) -> AppConfig:
    raw: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    return AppConfig.model_validate(raw)

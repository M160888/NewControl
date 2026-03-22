from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from newcontrol.config import load_app_config
from newcontrol.drivers.base import OutputDriver
from newcontrol.drivers.factory import create_driver
from newcontrol.settings import Settings

settings = Settings()
_driver: OutputDriver | None = None
_config_path: Path | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _driver, _config_path
    _config_path = settings.config_path
    cfg = load_app_config(_config_path)
    _driver = create_driver(cfg.hardware)
    yield
    if _driver is not None:
        await _driver.close()
        _driver = None


app = FastAPI(title="NewControl", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/config")
async def get_config() -> dict:
    path = _config_path or settings.config_path
    cfg = load_app_config(path)
    return cfg.model_dump(by_alias=True)


@app.get("/api/state/outputs")
async def get_output_states() -> dict[str, bool]:
    if _driver is None:
        return {}
    cfg = load_app_config(_config_path or settings.config_path)
    out: dict[str, bool] = {}
    for o in cfg.outputs:
        idx = o.hardware_index
        bits = await _driver.read_coils(idx, 1)
        out[o.id] = bool(bits[0]) if bits else False
    return out


class SetOutputBody(BaseModel):
    on: bool


@app.post("/api/outputs/{output_id}/set")
async def set_output(output_id: str, body: SetOutputBody) -> dict[str, str]:
    if _driver is None:
        return {"error": "no driver"}
    on = body.on
    cfg = load_app_config(_config_path or settings.config_path)
    for o in cfg.outputs:
        if o.id == output_id:
            await _driver.write_coil(o.hardware_index, on)
            return {"ok": "true"}
    return {"error": "unknown output"}


@app.post("/api/outputs/all-off")
async def all_outputs_off() -> dict[str, str]:
    if _driver is None:
        return {"error": "no driver"}
    cfg = load_app_config(_config_path or settings.config_path)
    for o in cfg.outputs:
        await _driver.write_coil(o.hardware_index, False)
    return {"ok": "true"}


@app.websocket("/ws")
async def websocket_state(ws: WebSocket) -> None:
    await ws.accept()
    try:
        while True:
            if _driver is None:
                await ws.send_json({"type": "error", "message": "no driver"})
                await asyncio.sleep(1.0)
                continue
            cfg = load_app_config(_config_path or settings.config_path)
            states: dict[str, bool] = {}
            for o in cfg.outputs:
                bits = await _driver.read_coils(o.hardware_index, 1)
                states[o.id] = bool(bits[0]) if bits else False
            await ws.send_json({"type": "outputs", "states": states})
            await asyncio.sleep(0.5)
    except WebSocketDisconnect:
        return

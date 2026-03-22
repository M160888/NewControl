from __future__ import annotations

from newcontrol.config import HardwareConfig
from newcontrol.drivers.base import NullDriver, OutputDriver
from newcontrol.drivers.waveshare_modbus import WaveshareModbusTcpDriver


def create_driver(hw: HardwareConfig) -> OutputDriver:
    driver = hw.driver
    if driver == "none" or driver == "null":
        return NullDriver()
    if driver == "waveshare_modbus_tcp":
        return WaveshareModbusTcpDriver(
            host=hw.host,
            port=hw.port,
            unit_id=hw.unit_id,
        )
    raise ValueError(f"Unknown hardware driver: {driver!r}")

from __future__ import annotations

from pymodbus.client import AsyncModbusTcpClient

from newcontrol.drivers.base import OutputDriver


class WaveshareModbusTcpDriver(OutputDriver):
    """
    Waveshare Modbus POE ETH Relay 30CH — coils 0x0000..0x001D (30 channels).
    See: https://www.waveshare.com/wiki/Modbus_POE_ETH_Relay_30CH
    """

    def __init__(
        self,
        host: str,
        port: int = 502,
        unit_id: int = 1,
        channel_count: int = 30,
    ) -> None:
        self._host = host
        self._port = port
        self._unit_id = unit_id
        self._count = channel_count
        self._client = AsyncModbusTcpClient(host, port=port)

    @property
    def channel_count(self) -> int:
        return self._count

    async def read_coils(self, start: int, count: int) -> list[bool]:
        await self._client.connect()
        try:
            rr = await self._client.read_coils(
                address=start, count=count, device_id=self._unit_id
            )
            if rr.isError():
                raise RuntimeError(f"Modbus read_coils error: {rr}")
            bits = list(rr.bits)[:count]
            return bits
        finally:
            self._client.close()

    async def write_coil(self, address: int, on: bool) -> None:
        await self._client.connect()
        try:
            wr = await self._client.write_coil(
                address=address, value=on, device_id=self._unit_id
            )
            if wr.isError():
                raise RuntimeError(f"Modbus write_coil error: {wr}")
        finally:
            self._client.close()

    async def close(self) -> None:
        self._client.close()

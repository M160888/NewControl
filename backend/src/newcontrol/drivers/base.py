from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Sequence


class OutputDriver(ABC):
    """Abstract hardware bridge for discrete outputs (relays / MOSFETs)."""

    @property
    @abstractmethod
    def channel_count(self) -> int:
        """Number of addressable outputs on this device."""

    @abstractmethod
    async def read_coils(self, start: int, count: int) -> list[bool]:
        """Read output states (best effort; device may not support readback)."""

    @abstractmethod
    async def write_coil(self, address: int, on: bool) -> None:
        """Set single output on or off."""

    async def close(self) -> None:
        """Release connections (socket, serial, etc.)."""


class NullDriver(OutputDriver):
    """No hardware: used for UI development without a board."""

    def __init__(self, channel_count: int = 32) -> None:
        self._count = channel_count
        self._state = [False] * channel_count

    @property
    def channel_count(self) -> int:
        return self._count

    async def read_coils(self, start: int, count: int) -> list[bool]:
        end = min(start + count, self._count)
        return [self._state[i] for i in range(start, end)]

    async def write_coil(self, address: int, on: bool) -> None:
        if 0 <= address < self._count:
            self._state[address] = on

"""A bounded command-response interval on the existing HA coordinator."""

from __future__ import annotations

from datetime import timedelta
from time import monotonic
from typing import Any

from homeassistant.core import callback
from homeassistant.helpers.event import async_call_later

from .const import (
    COMMAND_POLL_SECONDS,
    COMMAND_POLL_WINDOW,
    SCAN_INTERVAL_DEFAULT,
    SCAN_INTERVAL_RUNNING,
)


def normal_interval(data: dict[str, Any] | None) -> timedelta:
    """Retain the integration's existing running/charging/parked policy."""
    data = data or {}
    running = data.get("POWER_MODE") != "off" or data.get("CHARGING") in (1, 2)
    return timedelta(
        seconds=SCAN_INTERVAL_RUNNING if running else SCAN_INTERVAL_DEFAULT
    )


class CommandPolling:
    """One extendable window; the coordinator remains the only poll scheduler."""

    def __init__(self, coordinator: Any) -> None:
        self.coordinator = coordinator
        self.deadline = 0.0
        self._cancel = None
        self._generation = 0
        self._pending: set[str] = set()

    def interval(self, data: dict[str, Any] | None) -> timedelta:
        if monotonic() < self.deadline:
            return timedelta(seconds=COMMAND_POLL_SECONDS)
        return normal_interval(data)

    @callback
    def start(self, key: str | None = None) -> None:
        """Called only after successful command submission, before refresh."""
        self._pending.add(key or "untracked")
        if self._cancel:
            self._cancel()
        self._generation += 1
        generation = self._generation
        self.deadline = monotonic() + COMMAND_POLL_WINDOW
        self.coordinator.update_interval = timedelta(seconds=COMMAND_POLL_SECONDS)

        @callback
        def finish(_now: Any) -> None:
            if generation != self._generation:
                return
            self._cancel = None
            self.deadline = 0.0
            self._pending.clear()
            self.coordinator.update_interval = normal_interval(self.coordinator.data)

        self._cancel = async_call_later(
            self.coordinator.hass, COMMAND_POLL_WINDOW, finish
        )

    @callback
    def complete(self, key: str) -> None:
        """One entity's feedback must not end another command's polling."""
        self._pending.discard(key)
        if not self._pending:
            self.cancel()

    @callback
    def cancel(self) -> None:
        """Stop the window on unload, including during API failures."""
        self._generation += 1
        if self._cancel:
            self._cancel()
            self._cancel = None
        self.deadline = 0.0
        self._pending.clear()
        self.coordinator.update_interval = normal_interval(self.coordinator.data)

"""Ocean Pulse component numbers."""

import logging
from typing import Any

from homeassistant.components.number import NumberEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import (
    OceanPulseBaseEntity,
    OceanPulseCoordinator,
    OceanPulseNumberEntityDescription,
)
from .const import DOMAIN
from .entities_number import NUMBERS
from .select import _async_send_command

_LOGGER = logging.getLogger(__name__)


class OceanPulseNumber(OceanPulseBaseEntity, NumberEntity):
    """Number entity for Ocean Pulse vehicle setpoints."""

    entity_description: OceanPulseNumberEntityDescription

    def __init__(
        self,
        coordinator: OceanPulseCoordinator,
        description: OceanPulseNumberEntityDescription,
    ) -> None:
        """Initialize Ocean Pulse number."""
        super().__init__(coordinator, -1)
        self.entity_description = description
        self._attr_unique_id = f"{coordinator.vin}_{description.key}"
        self._optimistic_value: float | None = None

    @property
    def available(self) -> bool:
        """Return True if the coordinator succeeded and the value exists."""
        return super().available and self._reported_value() is not None

    def _reported_value(self) -> float | None:
        if (
            value := self.coordinator.data.get(self.entity_description.state_key)
        ) is None:
            return None
        try:
            return float(value)
        except (TypeError, ValueError):
            return None

    @property
    def native_value(self) -> float | None:
        """Return the requested value, or what the car reports."""
        if self._optimistic_value is not None:
            return self._optimistic_value
        return self._reported_value()

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Return whether a set command is still waiting for the car."""
        return {
            "command_pending": self._optimistic_value is not None,
            "reported_state": self._reported_value(),
        }

    @callback
    def _handle_coordinator_update(self) -> None:
        """Drop the optimistic value once the car reports the requested value."""
        reported = self._reported_value()
        if (
            self._optimistic_value is not None
            and reported is not None
            # Allow for rounding in what the car reports back
            and abs(reported - self._optimistic_value)
            < self.entity_description.native_step / 2
        ):
            self._optimistic_value = None
            self.coordinator.async_end_command_polling(self.entity_description.key)

        super()._handle_coordinator_update()

    async def async_set_native_value(self, value: float) -> None:
        """Send the new value to the car."""
        desc = self.entity_description
        _LOGGER.info("Set %s to %s", desc.key, value)
        await _async_send_command(self, desc.command, {"value": value})

        # Takes a few polls to report the new value, so stop the number snapping back
        self._optimistic_value = value
        self.async_write_ha_state()
        self.coordinator.async_begin_command_polling(desc.key)
        await self.coordinator.async_request_refresh()


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    """Set up Ocean Pulse numbers."""
    coordinator: OceanPulseCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities(
        OceanPulseNumber(coordinator, description) for description in NUMBERS
    )

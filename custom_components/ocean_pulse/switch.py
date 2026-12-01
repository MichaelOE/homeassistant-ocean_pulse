"""Ocean Pulse component switches."""

from __future__ import annotations

import logging
from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import (
    OceanPulseBaseEntity,
    OceanPulseCoordinator,
    OceanPulseSwitchEntityDescription,
)
from .api import AuthenticationError
from .const import DOMAIN
from .entities_switch import SWITCHES

_LOGGER = logging.getLogger(__name__)


class OceanPulseSwitch(OceanPulseBaseEntity, SwitchEntity):
    """Switch entity for Ocean Pulse vehicle commands."""

    entity_description: OceanPulseSwitchEntityDescription

    def __init__(
        self,
        coordinator: OceanPulseCoordinator,
        description: OceanPulseSwitchEntityDescription,
    ) -> None:
        """Initialize Ocean Pulse switch."""
        super().__init__(coordinator, -1)
        self.entity_description = description
        self._attr_unique_id = f"{coordinator.vin}_{description.key}"
        self._optimistic_state: bool | None = None

    @property
    def available(self) -> bool:
        """Return True if the coordinator succeeded and the value exists."""
        return (
            super().available
            and self.coordinator.data.get(self.entity_description.state_key) is not None
        )

    @property
    def is_on(self) -> bool:
        """Return the switch state."""
        if self._optimistic_state is not None:
            return self._optimistic_state
        return bool(self.coordinator.data[self.entity_description.state_key])

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        value = self.coordinator.data.get(self.entity_description.state_key)
        return {
            "command_pending": self._optimistic_state is not None,
            "reported_state": None if value is None else "on" if value else "off",
        }

    @callback
    def _handle_coordinator_update(self) -> None:
        """Drop the optimistic state once the car reports the requested value."""
        reported = bool(self.coordinator.data.get(self.entity_description.state_key))
        if self.available and reported == self._optimistic_state:
            self._optimistic_state = None
            self.coordinator.async_end_command_polling(self.entity_description.key)
        super()._handle_coordinator_update()

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Turn the switch on."""
        await self._async_send(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Turn the switch off."""
        await self._async_send(False)

    async def _async_send(self, desired: bool) -> None:
        _LOGGER.info("Set %s to %s", self.entity_description.key, desired)
        try:
            await self.coordinator.api.send_command(
                self.coordinator.vin,
                self.entity_description.command,
                {"desired": desired},
            )
        except AuthenticationError as exc:
            self.coordinator.config_entry.async_start_reauth(self.hass)
            raise HomeAssistantError(
                "Ocean Pulse authentication expired, please re-pair the device"
            ) from exc
        except Exception as exc:
            raise HomeAssistantError(
                f"Running command '{self.entity_description.key}' failed"
            ) from exc

        # The car can take a few polls to report the new state, so stop the toggle snapping back
        self._optimistic_state = desired
        self.async_write_ha_state()
        self.coordinator.async_begin_command_polling(self.entity_description.key)
        await self.coordinator.async_request_refresh()


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    """Set up Ocean Pulse switches."""
    coordinator: OceanPulseCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities(
        OceanPulseSwitch(coordinator, description) for description in SWITCHES
    )

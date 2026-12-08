"""Ocean Pulse component switches."""

import logging
from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import (
    OceanPulseBaseEntity,
    OceanPulseCoordinator,
    OceanPulseSwitchEntityDescription,
)
from .const import DOMAIN
from .entities_switch import SWITCHES
from .select import _async_send_command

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

    def _reported_state(self) -> bool | None:  # ⬅ new
        """Return what the car reports, e.g. 'on'/'off' or True/False, as a bool."""
        value = self.coordinator.data.get(self.entity_description.state_key)
        if value is None:
            return None
        return self.entity_description.is_on_fn(value)

    @property
    def is_on(self) -> bool | None:
        """Return the requested state, or what the car reports."""
        if self._optimistic_state is not None:
            return self._optimistic_state
        return self._reported_state()

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Return whether a toggle is still waiting for the car."""
        reported = self._reported_state()
        return {
            "command_pending": self._optimistic_state is not None,
            "reported_state": None if reported is None else "on" if reported else "off",
        }

    @callback
    def _handle_coordinator_update(self) -> None:
        """Drop the optimistic state once the car reports the requested value."""
        if (
            self._optimistic_state is not None
            and self._reported_state() == self._optimistic_state
        ):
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
        # The command toggles, so sending it in the wanted state would flip it back
        if self.is_on == desired:
            return

        desc = self.entity_description
        _LOGGER.info("Set %s to %s", desc.key, desired)
        await _async_send_command(self, desc.command, None)

        # The car can take a few polls to report the new state, so stop the toggle snapping back
        self._optimistic_state = desired
        self.async_write_ha_state()
        self.coordinator.async_begin_command_polling(desc.key)
        await self.coordinator.async_request_refresh()


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    """Set up Ocean Pulse switches."""
    coordinator: OceanPulseCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities(
        OceanPulseSwitch(coordinator, description) for description in SWITCHES
    )

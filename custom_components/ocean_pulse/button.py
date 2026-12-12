"""Ocean Pulse component buttons."""

from __future__ import annotations

import logging

from homeassistant.components.button import ButtonEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import (
    OceanPulseBaseEntity,
    OceanPulseButtonEntityDescription,
    OceanPulseCoordinator,
)
from .api import AuthenticationError, OceanPulseAPI
from .const import DOMAIN
from .entities_button import BUTTON_ENTITIES

_LOGGER = logging.getLogger(__name__)


class OceanPulseButton(OceanPulseBaseEntity, ButtonEntity):
    """Button entity for OceanPulse vehicle commands."""

    def __init__(
        self,
        coordinator: OceanPulseCoordinator,
        description: OceanPulseButtonEntityDescription,
        # device_info: DeviceInfo,
    ) -> None:
        """Initialize OceanPulse vehicle sensor."""
        super().__init__(coordinator, -1)

        self.entity_description = description
        self._coordinator: OceanPulseCoordinator = coordinator
        # self._state = 0
        self._attr_unique_id = f"{self._coordinator.vin}_{description.key}"

    async def async_press(self) -> None:
        """Press the button."""
        _LOGGER.info("Press %s", self.entity_description.key)

        api: OceanPulseAPI = self._coordinator.api

        try:
            await api.send_command(
                self._coordinator.vin,
                self.entity_description.command,
                self.entity_description.command_data,
            )
        except AuthenticationError as exc:
            self._coordinator.config_entry.async_start_reauth(self.hass)
            raise HomeAssistantError(
                "Ocean Pulse authentication expired, please re-pair the device"
            ) from exc
        except Exception as exc:
            raise HomeAssistantError(
                f"Running command '{self.entity_description.key}' failed"
            ) from exc

        self._coordinator.async_begin_command_polling(self.entity_description.key)
        await self._coordinator.async_request_refresh()


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    _LOGGER.debug("Setup buttons")

    coordinator: OceanPulseCoordinator = hass.data[DOMAIN][entry.entry_id]

    entities = [OceanPulseButton(coordinator, but) for but in BUTTON_ENTITIES]
    _LOGGER.debug(
        "Setting up %d buttons for %s (VIN ...%s)",
        len(entities),
        coordinator.alias,
        coordinator.vin[-5:],
    )

    async_add_entities(entities)

    # Remove entities that are no longer provided
    ent_reg = entity_registry.async_get(hass)
    for key in (
        "doors_unlock",
        "doors_lock",
        "steering_wheel_heat_off",
        "steering_wheel_heat_on",
        "driver_seat_heat_med",
        "driver_seat_heat_off",
        "passenger_seat_heat_med",
        "passenger_seat_heat_off",
        "cabin_temperature_15",
        "cabin_climate_off",
    ):
        if entity_id := ent_reg.async_get_entity_id(
            "button", DOMAIN, f"{coordinator.vin}_{key}"
        ):
            ent_reg.async_remove(entity_id)

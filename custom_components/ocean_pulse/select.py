"""Ocean Pulse component selects."""

import logging
from typing import Any

from homeassistant.components.select import SelectEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import (
    OceanPulseBaseEntity,
    OceanPulseClimateSelectEntityDescription,
    OceanPulseCoordinator,
    OceanPulseSelectEntityDescription,
)
from .api import AuthenticationError
from .const import DOMAIN
from .entities_select import CLIMATE_SELECTS, SELECTS

_LOGGER = logging.getLogger(__name__)

CLIMATE_OFF = "Off"
CLIMATE_ON = "On"  # Shown while climate runs with a duration that was not chosen from Home Assistant


async def _async_send_command(
    entity: OceanPulseBaseEntity, command: str, data: dict[str, Any] | None
) -> None:
    """Send a vehicle command, starting reauth when the tokens have expired."""
    coordinator: OceanPulseCoordinator = entity.coordinator

    try:
        await coordinator.api.send_command(coordinator.vin, command, data)
    except AuthenticationError as exc:
        coordinator.config_entry.async_start_reauth(entity.hass)
        raise HomeAssistantError(
            "Ocean Pulse authentication expired, please re-pair the device"
        ) from exc
    except Exception as exc:
        raise HomeAssistantError(
            f"Running command '{entity.entity_description.key}' failed"
        ) from exc


class OceanPulseSelect(OceanPulseBaseEntity, SelectEntity):
    """Select entity for Ocean Pulse vehicle commands."""

    entity_description: OceanPulseSelectEntityDescription

    def __init__(
        self,
        coordinator: OceanPulseCoordinator,
        description: OceanPulseSelectEntityDescription,
    ) -> None:
        """Initialize Ocean Pulse select."""
        super().__init__(coordinator, -1)
        self.entity_description = description
        self._attr_unique_id = f"{coordinator.vin}_{description.key}"
        self._level_by_option = {
            option: level for level, option in description.levels.items()
        }
        self._optimistic_option: str | None = None

    @property
    def available(self) -> bool:
        """Return True if the coordinator succeeded and the value exists."""
        return (
            super().available
            and self.coordinator.data.get(self.entity_description.state_key) is not None
        )

    @property
    def current_option(self) -> str | None:
        """Return the selected option."""
        if self._optimistic_option is not None:
            return self._optimistic_option
        return self._reported_option()

    def _reported_option(self) -> str | None:
        desc = self.entity_description
        return desc.levels.get(self.coordinator.data.get(desc.state_key))

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {
            "command_pending": self._optimistic_option is not None,
            "reported_state": self._reported_option(),
        }

    @callback
    def _handle_coordinator_update(self) -> None:
        """Drop the optimistic option once the car reports the requested level."""
        if (
            self.available
            and self._optimistic_option is not None
            and self._reported_option() == self._optimistic_option
        ):
            self._optimistic_option = None
            self.coordinator.async_end_command_polling(self.entity_description.key)

        super()._handle_coordinator_update()

    async def async_select_option(self, option: str) -> None:
        """Send the selected level to the car."""
        desc = self.entity_description
        level = self._level_by_option[option]
        _LOGGER.info("Set %s to %s (level %s)", desc.key, option, level)
        await _async_send_command(self, desc.command, {desc.data_key: level})

        # Takes a few polls to report the new level, so stop the select snapping back
        self._optimistic_option = option
        self.async_write_ha_state()
        self.coordinator.async_begin_command_polling(self.entity_description.key)
        await self.coordinator.async_request_refresh()


class OceanPulseClimateSelect(OceanPulseBaseEntity, SelectEntity):
    """Start cabin climate for a chosen duration, or stop it."""

    entity_description: OceanPulseClimateSelectEntityDescription

    def __init__(
        self,
        coordinator: OceanPulseCoordinator,
        description: OceanPulseClimateSelectEntityDescription,
    ) -> None:
        """Initialize Ocean Pulse climate select."""
        super().__init__(coordinator, -1)
        self.entity_description = description
        self._attr_unique_id = f"{coordinator.vin}_{description.key}"
        self._minutes_by_option = {
            f"{minutes} min": minutes for minutes in description.durations
        }
        self._pending_option: str | None = None
        # The car only reports on/off, so remember the duration started from here
        self._running_option: str | None = None

    @property
    def available(self) -> bool:
        """Return True if the coordinator succeeded and the value exists."""
        return (
            super().available
            and self.coordinator.data.get(self.entity_description.state_key) is not None
        )

    def _is_running(self) -> bool:
        return bool(self.coordinator.data.get(self.entity_description.state_key))

    @property
    def current_option(self) -> str | None:
        """Return the requested option, or what the car reports."""
        if self._pending_option is not None:
            return self._pending_option

        if not self._is_running():
            return CLIMATE_OFF

        return self._running_option or CLIMATE_ON

    @property
    def options(self) -> list[str]:
        """Return the durations, plus "On" while running with an unknown duration."""
        options = [CLIMATE_OFF, *self._minutes_by_option]

        if self.current_option == CLIMATE_ON:
            options.append(CLIMATE_ON)

        return options

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {
            "command_pending": self._pending_option is not None,
            "reported_state": CLIMATE_ON if self._is_running() else CLIMATE_OFF,
        }

    @callback
    def _handle_coordinator_update(self) -> None:
        """Confirm the requested option, or follow climate stopping by itself."""
        running = self._is_running()

        if self._pending_option is not None:
            if self.available and running == (self._pending_option != CLIMATE_OFF):
                self._running_option = self._pending_option if running else None
                self._pending_option = None
                self.coordinator.async_end_command_polling(self.entity_description.key)
        elif not running:
            self._running_option = None

        super()._handle_coordinator_update()

    async def async_select_option(self, option: str) -> None:
        """Start climate for the chosen duration, or stop it."""
        if option == CLIMATE_ON:
            return
        desc = self.entity_description

        if option == CLIMATE_OFF:
            command, data = desc.off_command, None
        else:
            command = desc.on_command
            data = {"durationMinutes": self._minutes_by_option[option]}

        _LOGGER.info("Set %s to %s", desc.key, option)
        await _async_send_command(self, command, data)

        # The car can take a few polls to report the change, so stop the select snapping back
        self._pending_option = option
        self.async_write_ha_state()
        self.coordinator.async_begin_command_polling(self.entity_description.key)
        await self.coordinator.async_request_refresh()


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    """Set up Ocean Pulse selects."""
    coordinator: OceanPulseCoordinator = hass.data[DOMAIN][entry.entry_id]
    entities: list[SelectEntity] = [
        OceanPulseSelect(coordinator, description) for description in SELECTS
    ]
    entities.extend(
        OceanPulseClimateSelect(coordinator, description)
        for description in CLIMATE_SELECTS
    )
    async_add_entities(entities)

    # The climate command select was replaced by one switch per climate toggle
    ent_reg = er.async_get(hass)
    if entity_id := ent_reg.async_get_entity_id(
        "select", DOMAIN, f"{coordinator.vin}_climate_command"
    ):
        ent_reg.async_remove(entity_id)

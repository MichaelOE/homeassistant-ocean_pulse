"""Ocean Pulse component sensors."""

from __future__ import annotations

from datetime import datetime
import logging
import math

from homeassistant.components.sensor import RestoreSensor, SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.typing import StateType
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from . import (
    OceanPulseBaseEntity,
    OceanPulseCoordinator,
    OceanPulseSensorEntityDescription,
)
from .const import DOMAIN
from .entities_sensor import SENSORS_DIGITAL_TWIN

_LOGGER = logging.getLogger(__name__)


class OceanPulseSensor(OceanPulseBaseEntity, CoordinatorEntity, SensorEntity):
    """Sensor entity for Ocean Pulse."""

    entity_description: OceanPulseSensorEntityDescription

    def __init__(
        self,
        coordinator: OceanPulseCoordinator,
        sensor: OceanPulseSensorEntityDescription,
    ) -> None:
        """Initialize Ocean Pulse sensor."""
        super().__init__(coordinator, sensor.key)

        self._coordinator = coordinator
        self.vin = coordinator.vin
        self.entity_description = sensor
        self._attr_unique_id = f"{coordinator.vin}_{sensor.key}"

    @property
    def _data_key(self) -> str:
        """Key used to look up this sensor's raw value in coordinator data."""
        desc = self.entity_description
        return desc.source_key or desc.key

    @property
    def available(self) -> bool:
        """Return True if the coordinator succeeded and the value exists."""
        return (
            super().available and self.coordinator.data.get(self._data_key) is not None
        )

    @property
    def native_value(self) -> StateType | datetime:
        """Return the sensor value."""
        return self.entity_description.value_fn(
            self.coordinator.data.get(self._data_key)
        )

    @property
    def extra_state_attributes(self):
        if (attrs_fn := self.entity_description.attrs_fn) is None or not self.available:
            return None
        return attrs_fn(self.coordinator.data[self._data_key])


class OceanPulseTripSensor(OceanPulseSensor, RestoreSensor):
    """Retain trip readings through missing payloads, outages and HA restarts."""

    def __init__(
        self,
        coordinator: OceanPulseCoordinator,
        sensor: OceanPulseSensorEntityDescription,
    ) -> None:
        super().__init__(coordinator, sensor)
        self._last_value = None
        self._last_attributes = {}

    def _capture_trip(self) -> bool:
        # Never replace a recorded trip with an absent/malformed response.
        if not super().available:
            return False
        try:
            value = super().native_value
            if value is None or isinstance(value, bool):
                return False
            if not isinstance(value, datetime) and (
                not isinstance(value, (int, float)) or not math.isfinite(value)
            ):
                return False
            attrs_fn = self.entity_description.attrs_fn
            attributes = (
                attrs_fn(self.coordinator.data[self._data_key]) if attrs_fn else {}
            )
        except (TypeError, ValueError, OverflowError, OSError):
            # Invalid trip timestamps/attributes must not erase a valid reading.
            return False
        self._last_value = value
        self._last_attributes = attributes
        return True

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        if not self._capture_trip():
            if (stored := await self.async_get_last_sensor_data()) is not None:
                value = stored.native_value
                if isinstance(value, datetime) or (
                    isinstance(value, (int, float))
                    and not isinstance(value, bool)
                    and math.isfinite(value)
                ):
                    self._last_value = value
            if (
                self.entity_description.attrs_fn
                and (state := await self.async_get_last_state()) is not None
            ):
                self._last_attributes = {
                    key: value
                    for key, value in state.attributes.items()
                    if key
                    not in {
                        "last_known",
                        "unit_of_measurement",
                        "device_class",
                        "state_class",
                        "friendly_name",
                        "icon",
                        "attribution",
                    }
                }

    @property
    def available(self) -> bool:
        self._capture_trip()
        return self._last_value is not None

    @property
    def native_value(self):
        self._capture_trip()
        return self._last_value

    @property
    def extra_state_attributes(self):
        fresh = self._capture_trip()
        retained = self._data_key == "current_trip" and self.coordinator.data.get(
            "_retained_current_trip", False
        )
        return {**self._last_attributes, "last_known": not fresh or bool(retained)}


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    _LOGGER.debug("Setup sensors")

    coordinator: OceanPulseCoordinator = hass.data[DOMAIN][entry.entry_id]

    entities = [
        (
            OceanPulseTripSensor
            if description.key == "current_trip"
            or description.source_key == "previous_trip"
            else OceanPulseSensor
        )(coordinator, description)
        for description in SENSORS_DIGITAL_TWIN
    ]
    _LOGGER.debug(
        "Setting up %d sensors for %s (VIN ...%s)",
        len(entities),
        coordinator.alias,
        coordinator.vin[-5:],
    )
    async_add_entities(entities)

    # Remove entities that are no longer provided
    ent_reg = entity_registry.async_get(hass)
    for key in (
        "lat",
        "lon",
        "AMBIENT_TEMP",
        "last_update",
        "SEAT_HEAT_DRIVER",
        "SEAT_HEAT_PASSENGER",
        "SEAT_HEAT_REAR_LEFT",
        "SEAT_HEAT_REAR_RIGHT",
        "device_last_update",
        "LAST_PARKED_POLL_AT",
        "pulse_touch_installed_build",
    ):
        if entity_id := ent_reg.async_get_entity_id(
            "sensor", DOMAIN, f"{coordinator.vin}_{key}"
        ):
            ent_reg.async_remove(entity_id)

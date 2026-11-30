"""Ocean Pulse component sensors."""

from __future__ import annotations

from datetime import datetime
import logging

from homeassistant.components.sensor import SensorEntity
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


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    _LOGGER.debug("Setup sensors")

    coordinator: OceanPulseCoordinator = hass.data[DOMAIN][entry.entry_id]

    entities = [
        OceanPulseSensor(coordinator, description)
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
    ):
        if entity_id := ent_reg.async_get_entity_id(
            "sensor", DOMAIN, f"{coordinator.vin}_{key}"
        ):
            ent_reg.async_remove(entity_id)

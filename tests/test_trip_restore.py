"""Synthetic sensor restoration; no HA instance or vehicle connection."""
from datetime import datetime, timezone
import importlib.util
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import patch

ROOT = Path(__file__).parents[1]

class Base:
    def __init__(self, coordinator, *args):
        self.coordinator = coordinator
    @property
    def available(self):
        return self.coordinator.last_update_success
    async def async_added_to_hass(self):
        pass

class CoordinatorEntity: pass
class SensorEntity: pass
class RestoreSensor(SensorEntity):
    async def async_get_last_sensor_data(self):
        return getattr(self, "stored", None)
    async def async_get_last_state(self):
        return getattr(self, "stored_state", None)

package = types.ModuleType("trip_restore_test")
package.__path__ = [str(ROOT / "custom_components/ocean_pulse")]
package.OceanPulseBaseEntity = Base
package.OceanPulseCoordinator = object
package.OceanPulseSensorEntityDescription = object
mocks = {"trip_restore_test": package,
         "trip_restore_test.entities_sensor": types.SimpleNamespace(SENSORS_DIGITAL_TWIN=[]),
         "homeassistant.components.sensor": types.SimpleNamespace(SensorEntity=SensorEntity, RestoreSensor=RestoreSensor),
         "homeassistant.config_entries": types.SimpleNamespace(ConfigEntry=object),
         "homeassistant.core": types.SimpleNamespace(HomeAssistant=object),
         "homeassistant.helpers": types.SimpleNamespace(entity_registry=object),
         "homeassistant.helpers.entity_platform": types.SimpleNamespace(AddEntitiesCallback=object),
         "homeassistant.helpers.typing": types.SimpleNamespace(StateType=object),
         "homeassistant.helpers.update_coordinator": types.SimpleNamespace(CoordinatorEntity=CoordinatorEntity)}
with patch.dict(sys.modules, mocks):
    spec = importlib.util.spec_from_file_location("trip_restore_test.sensor", ROOT / "custom_components/ocean_pulse/sensor.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

class TripRestoreTests(unittest.IsolatedAsyncioTestCase):
    def sensor(self):
        coordinator = types.SimpleNamespace(vin="synthetic", data={}, last_update_success=True)
        desc = types.SimpleNamespace(key="current_trip", source_key=None,
            value_fn=lambda trip: trip.get("distanceKm") if isinstance(trip, dict) else None,
            attrs_fn=lambda trip: dict(trip))
        return module.OceanPulseTripSensor(coordinator, desc)

    async def test_restart_restores_native_units_and_marks_last_known(self):
        sensor = self.sensor()
        sensor.stored = types.SimpleNamespace(native_value=31.25)
        sensor.stored_state = types.SimpleNamespace(attributes={"distanceKm":31.25, "unit_of_measurement":"mi"})
        await sensor.async_added_to_hass()
        self.assertTrue(sensor.available)
        self.assertEqual(sensor.native_value, 31.25)
        self.assertTrue(sensor.extra_state_attributes["last_known"])
        self.assertNotIn("unit_of_measurement", sensor.extra_state_attributes)
        sensor.coordinator.data = {"current_trip":{"distanceKm":0}}
        self.assertEqual(sensor.native_value, 0)
        self.assertFalse(sensor.extra_state_attributes["last_known"])

    async def test_outages_missing_and_malformed_values_preserve_trip(self):
        sensor = self.sensor()
        sensor.coordinator.data = {"current_trip":{"distanceKm":12.5}}
        self.assertEqual(sensor.native_value, 12.5)
        for payload in ({}, {"current_trip":{}}, {"current_trip":{"distanceKm":float("nan")}}, {"current_trip":{"distanceKm":True}}):
            sensor.coordinator.data = payload
            self.assertTrue(sensor.available)
            self.assertEqual(sensor.native_value, 12.5)
            self.assertTrue(sensor.extra_state_attributes["last_known"])
        sensor.coordinator.last_update_success = False
        self.assertTrue(sensor.available)

    async def test_no_history_stays_unavailable_and_other_sensors_do_not_retain(self):
        sensor = self.sensor()
        await sensor.async_added_to_hass()
        self.assertFalse(sensor.available)
        self.assertIsNone(sensor.native_value)
        ordinary = module.OceanPulseSensor(sensor.coordinator, sensor.entity_description)
        self.assertFalse(ordinary.available)

    async def test_restored_timestamp_and_newer_live_data_take_precedence(self):
        sensor = self.sensor()
        sensor.stored = types.SimpleNamespace(native_value=datetime(2026, 1, 1, tzinfo=timezone.utc))
        await sensor.async_added_to_hass()
        self.assertIsInstance(sensor.native_value, datetime)
        sensor = self.sensor()
        sensor.stored = types.SimpleNamespace(native_value=99)
        sensor.coordinator.data = {"current_trip":{"distanceKm":4}}
        await sensor.async_added_to_hass()
        self.assertEqual(sensor.native_value, 4)

    async def test_invalid_timestamp_or_attributes_preserve_entire_previous_reading(self):
        sensor=self.sensor();sensor.coordinator.data={"current_trip":{"distanceKm":12.5}}
        self.assertEqual(sensor.native_value,12.5)
        def invalid(_): raise ValueError("bad timestamp")
        sensor.entity_description.value_fn=invalid
        self.assertEqual(sensor.native_value,12.5)
        sensor.entity_description.value_fn=lambda trip:trip["distanceKm"]
        sensor.entity_description.attrs_fn=invalid
        sensor.coordinator.data={"current_trip":{"distanceKm":20}}
        self.assertEqual(sensor.native_value,12.5)
        self.assertEqual(sensor.extra_state_attributes["distanceKm"],12.5)
        self.assertTrue(sensor.extra_state_attributes["last_known"])

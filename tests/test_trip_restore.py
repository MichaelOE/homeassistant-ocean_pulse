"""Synthetic sensor restoration; no HA instance or vehicle connection."""
import ast
from copy import deepcopy
from datetime import datetime, timezone
import importlib.util
import logging
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import AsyncMock, Mock, patch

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


class AuthStartupTests(unittest.IsolatedAsyncioTestCase):
    """Exercise the real entry setup and sensor setup with synthetic HA services."""

    async def asyncSetUp(self):
        class AuthFailed(Exception):
            pass

        self.auth_failed = AuthFailed
        self.entry = types.SimpleNamespace(
            entry_id="synthetic-entry",
            data={"vin": "synthetic", "device_id": "device",
                  "car_device_id": "car", "api_base_url": "https://example.invalid",
                  "profile_id": 0, "alias": "Test Ocean",
                  "access_token": "synthetic", "refresh_token": "synthetic-refresh"},
            async_start_reauth=Mock(),
        )
        self.coordinator = types.SimpleNamespace(
            vin="synthetic", alias="Test Ocean", data=None,
            last_update_success=False, last_exception=None,
            async_config_entry_first_refresh=AsyncMock(),
        )
        self.hass = types.SimpleNamespace(data={}, config_entries=types.SimpleNamespace(
            async_update_entry=Mock(), async_forward_entry_setups=AsyncMock()))
        self.frontend = types.ModuleType("trip_restore_test.frontend_setup")
        self.frontend.async_setup_frontend = AsyncMock()
        # Compile the production setup function, rather than duplicating its logic.
        source = ast.parse((ROOT / "custom_components/ocean_pulse/__init__.py").read_text())
        setup = next(node for node in source.body
                     if isinstance(node, ast.AsyncFunctionDef) and node.name == "async_setup_entry")
        tree = ast.Module(body=[ast.ImportFrom(module="__future__", names=[
            ast.alias(name="annotations")], level=0), setup], type_ignores=[])
        ast.fix_missing_locations(tree)
        self.scope = {
            "__package__": "trip_restore_test", "DOMAIN": "ocean_pulse",
            "CONF_ALIAS": "alias", "PLATFORMS": ["sensor", "button", "lock"],
            "callback": lambda fn: fn, "ConfigEntryAuthFailed": AuthFailed,
            "OceanPulseAPI": Mock(), "PulseDeviceLink": Mock(),
            "OceanPulseCoordinator": Mock(return_value=self.coordinator),
            "async_get_clientsession": Mock(),
            "homeassistant": types.SimpleNamespace(util=types.SimpleNamespace(
                dt=types.SimpleNamespace(utcnow=lambda: datetime.now(timezone.utc)))),
            "_LOGGER": logging.getLogger(__name__),
        }
        exec(compile(tree, "ocean_pulse/__init__.py", "exec"), self.scope)

    async def start(self):
        with patch.dict(sys.modules, {self.frontend.__name__: self.frontend}):
            return await self.scope["async_setup_entry"](self.hass, self.entry)

    async def test_auth_failure_loads_restored_trips_and_starts_reauth(self):
        snapshot = deepcopy(self.entry.data)
        error = self.auth_failed("synthetic expired authentication")
        self.coordinator.last_exception = error
        self.coordinator.async_config_entry_first_refresh.side_effect = error
        restored = []

        async def forward(hass_entry, platforms):
            self.assertIs(hass_entry, self.entry)
            self.assertIn("sensor", platforms)
            self.assertIs(self.hass.data["ocean_pulse"][self.entry.entry_id], self.coordinator)
            descs = [types.SimpleNamespace(
                key=key, source_key=source,
                value_fn=lambda trip: trip.get("distanceKm") if isinstance(trip, dict) else None,
                attrs_fn=None,
            ) for key, source in (("current_trip", None),
                                     ("previous_trip_distance", "previous_trip"),
                                     ("previous_trip_energy", "previous_trip"),
                                     ("battery", None))]
            registry = types.SimpleNamespace(async_get_entity_id=lambda *args: None)
            with patch.object(module, "SENSORS_DIGITAL_TWIN", descs), patch.object(
                module, "entity_registry", types.SimpleNamespace(async_get=lambda hass: registry)
            ):
                await module.async_setup_entry(self.hass, self.entry, restored.extend)
            for sensor, value in zip(restored, (31.25, 28.5, None, None)):
                sensor.stored = types.SimpleNamespace(native_value=value)
                await sensor.async_added_to_hass()

        self.hass.config_entries.async_forward_entry_setups.side_effect = forward
        self.assertTrue(await self.start())
        self.entry.async_start_reauth.assert_called_once_with(self.hass)
        self.assertFalse(self.coordinator.last_update_success)
        self.assertIs(self.coordinator.last_exception, error)
        self.assertEqual(self.coordinator.data, {})
        self.assertEqual(self.entry.data, snapshot)
        self.hass.config_entries.async_update_entry.assert_not_called()
        self.frontend.async_setup_frontend.assert_awaited_once_with(self.hass, self.entry)
        for sensor, value in zip(restored[:2], (31.25, 28.5)):
            self.assertTrue(sensor.available)
            self.assertEqual(sensor.native_value, value)
            self.assertTrue(sensor.extra_state_attributes["last_known"])
        self.assertFalse(restored[2].available)  # No saved trip must stay unavailable.
        self.assertFalse(restored[3].available)  # Live telemetry must stay unavailable.
        # A second restart with the same saved values must behave identically.
        second = module.OceanPulseTripSensor(self.coordinator, restored[0].entity_description)
        second.stored = types.SimpleNamespace(native_value=restored[0].native_value)
        await second.async_added_to_hass()
        self.assertEqual(second.native_value, 31.25)
        self.assertTrue(second.extra_state_attributes["last_known"])
        # Fresh telemetry after reauthentication replaces retained values, including zero.
        self.coordinator.last_update_success = True
        self.coordinator.data = {"current_trip": {"distanceKm": 0},
                                 "previous_trip": {"distanceKm": 7}}
        self.assertEqual(restored[0].native_value, 0)
        self.assertEqual(restored[1].native_value, 7)
        self.assertFalse(restored[0].extra_state_attributes["last_known"])

    async def test_successful_startup_keeps_live_data_and_does_not_request_reauth(self):
        self.coordinator.data = {"current_trip": {"distanceKm": 0}}
        self.coordinator.last_update_success = True
        self.assertTrue(await self.start())
        self.entry.async_start_reauth.assert_not_called()
        self.assertEqual(self.coordinator.data["current_trip"]["distanceKm"], 0)
        self.hass.config_entries.async_forward_entry_setups.assert_awaited_once()

    async def test_non_auth_setup_errors_still_propagate(self):
        self.coordinator.async_config_entry_first_refresh.side_effect = RuntimeError("synthetic network failure")
        with self.assertRaisesRegex(RuntimeError, "synthetic network failure"):
            await self.start()
        self.entry.async_start_reauth.assert_not_called()
        self.hass.config_entries.async_forward_entry_setups.assert_not_awaited()
        self.assertEqual(self.hass.data["ocean_pulse"], {})

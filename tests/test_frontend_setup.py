"""Optional UI setup must retain pairing data and order resource/dashboard setup."""
from copy import deepcopy
import importlib.util
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import AsyncMock, Mock, patch

ROOT = Path(__file__).parents[1]
PACKAGE = "ui_setup_test"
for name in ("homeassistant", "homeassistant.components", "homeassistant.components.http", "homeassistant.core", "homeassistant.helpers", "homeassistant.helpers.start", "homeassistant.config_entries"):
    sys.modules[name] = types.ModuleType(name)
sys.modules["homeassistant.core"].HomeAssistant = object
sys.modules["homeassistant.config_entries"].ConfigEntry = object
sys.modules["homeassistant.components.http"].StaticPathConfig = lambda *args: args
sys.modules["homeassistant.helpers.start"].async_at_started = lambda hass, cb: hass.callbacks.append(cb)
package = types.ModuleType(PACKAGE)
package.__path__ = [str(ROOT / "custom_components/ocean_pulse")]
sys.modules[PACKAGE] = package
spec = importlib.util.spec_from_file_location(PACKAGE + ".frontend_setup", ROOT / "custom_components/ocean_pulse/frontend_setup.py")
setup = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = setup
spec.loader.exec_module(setup)

class FrontendSetupTests(unittest.IsolatedAsyncioTestCase):
    async def test_setup_does_not_change_existing_pairing_or_coordinator(self):
        coordinator = object()
        hass = types.SimpleNamespace(data={"ocean_pulse": {"existing": coordinator}}, callbacks=[], http=types.SimpleNamespace(async_register_static_paths=AsyncMock()))
        entry = types.SimpleNamespace(entry_id="existing", data={"access_token":"synthetic", "refresh_token":"synthetic-refresh", "vin":"synthetic-vin"})
        snapshot = deepcopy(entry.data)
        await setup.async_setup_frontend(hass, entry)
        await setup.async_setup_frontend(hass, entry)
        self.assertEqual(entry.data, snapshot)
        self.assertIs(hass.data["ocean_pulse"]["existing"], coordinator)
        hass.http.async_register_static_paths.assert_awaited_once()
        self.assertEqual(len(hass.callbacks), 1)

    async def test_resource_registration_precedes_dashboard_creation(self):
        order = []
        async def resource(hass): order.append("resource")
        async def dashboard(hass, entry): order.append("dashboard")
        fake = types.ModuleType(PACKAGE + ".dashboard_setup")
        fake.async_ensure_dashboard = dashboard
        hass = types.SimpleNamespace(data={})
        with patch.object(setup, "async_register_resource", side_effect=resource), patch.dict(sys.modules, {fake.__name__:fake}):
            await setup._async_initialize_ui(hass, entry=types.SimpleNamespace(data={}))
        self.assertEqual(order, ["resource", "dashboard"])

    async def test_unload_only_cancels_pending_ui_callback(self):
        cancel = Mock()
        hass = types.SimpleNamespace(data={}, http=types.SimpleNamespace(async_register_static_paths=AsyncMock()))
        entry = types.SimpleNamespace(entry_id="existing", data={"dashboard_id":"owned", "refresh_token":"synthetic"})
        snapshot = deepcopy(entry.data)
        with patch.object(setup, "async_at_started", return_value=cancel):
            await setup.async_setup_frontend(hass, entry)
            await setup.async_unload_frontend(hass, entry)
        cancel.assert_called_once()
        self.assertEqual(entry.data, snapshot)

"""Verify fresh dashboard setup never changes the existing pairing/backend."""
from copy import deepcopy
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import types
import unittest
from unittest.mock import AsyncMock, Mock, patch
from zipfile import ZipFile

ROOT = Path(__file__).parents[1]
COMPONENT = ROOT / "custom_components/ocean_control_centre"
PACKAGE = "independent_dashboard_test"

class FakeFlow:
    def __init_subclass__(cls, **kwargs):
        super().__init_subclass__()
    def _async_current_entries(self):
        return getattr(self, "entries", [])
    def async_abort(self, **kwargs):
        return {"type": "abort", **kwargs}
    def async_show_form(self, **kwargs):
        return {"type": "form", **kwargs}
    def async_create_entry(self, **kwargs):
        return {"type": "create_entry", **kwargs}

for name in ("homeassistant", "homeassistant.components", "homeassistant.components.http", "homeassistant.core", "homeassistant.helpers", "homeassistant.helpers.start", "homeassistant.config_entries"):
    sys.modules[name] = types.ModuleType(name)
sys.modules["homeassistant.core"].HomeAssistant = object
sys.modules["homeassistant.components.http"].StaticPathConfig = lambda *args: args
sys.modules["homeassistant.helpers.start"].async_at_started = lambda hass, cb: hass.callbacks.append(cb)
sys.modules["homeassistant.config_entries"].ConfigEntry = object
sys.modules["homeassistant.config_entries"].ConfigFlowResult = dict
sys.modules["homeassistant.config_entries"].ConfigFlow = FakeFlow
sys.modules["homeassistant"].config_entries = sys.modules["homeassistant.config_entries"]
sys.modules["voluptuous"] = types.SimpleNamespace(Schema=lambda schema: schema)
package = types.ModuleType(PACKAGE)
package.__path__ = [str(COMPONENT)]
sys.modules[PACKAGE] = package

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module

init = load(PACKAGE, COMPONENT / "__init__.py")
flow = load(PACKAGE + ".config_flow", COMPONENT / "config_flow.py")
registration = sys.modules[PACKAGE + ".frontend_registration"]

class IndependentTests(unittest.IsolatedAsyncioTestCase):
    async def test_setup_preserves_pairing_and_only_serves_own_assets(self):
        original = {"pairing": {"token": "synthetic-existing-pairing"}, "vehicle": "existing"}
        snapshot = deepcopy(original)
        hass = types.SimpleNamespace(data={"ocean_pulse": original}, callbacks=[], http=types.SimpleNamespace(async_register_static_paths=AsyncMock()))
        entry = types.SimpleNamespace(data={})
        self.assertTrue(await init.async_setup_entry(hass, entry))
        self.assertTrue(await init.async_setup_entry(hass, entry))
        self.assertEqual(hass.data["ocean_pulse"], snapshot)
        self.assertIs(hass.data["ocean_pulse"], original)
        args = hass.http.async_register_static_paths.call_args.args[0]
        self.assertEqual(args[0][0], "/ocean_control_centre")
        self.assertIn("custom_components/ocean_control_centre/frontend", args[0][1])
        hass.http.async_register_static_paths.assert_awaited_once()
        self.assertEqual(len(hass.callbacks), 1)
        self.assertTrue(await init.async_unload_entry(hass, entry))
        self.assertEqual(hass.data["ocean_pulse"], snapshot)

    async def test_config_flow_has_no_pairing_fields_or_credentials(self):
        instance = flow.ConfigFlow()
        result = await instance.async_step_user()
        self.assertEqual(result["data_schema"], {})
        result = await instance.async_step_user({})
        self.assertEqual(result["type"], "create_entry")
        self.assertEqual(result["data"], {})
        instance.entries = [object()]
        self.assertEqual((await instance.async_step_user({}))["reason"], "single_instance_allowed")

    async def test_resource_url_does_not_use_ocean_pulse_route(self):
        self.assertEqual(registration.RESOURCE_URL, "/ocean_control_centre/ocean-control-centre.js")
        manifest = json.loads((COMPONENT / "manifest.json").read_text())
        self.assertEqual(manifest["domain"], "ocean_control_centre")
        self.assertEqual(manifest["requirements"], [])
        self.assertFalse((COMPONENT / "api.py").exists())
        self.assertFalse((ROOT / "custom_components/ocean_pulse").exists())

    async def test_resource_registration_precedes_dashboard_creation(self):
        order = []
        async def resource(hass):
            order.append("resource")
        async def dashboard(hass, entry):
            order.append("dashboard")
        fake = types.ModuleType(PACKAGE + ".dashboard_setup")
        fake.async_ensure_dashboard = dashboard
        hass = types.SimpleNamespace(data={"ocean_pulse": {"pairing": "existing"}})
        entry = types.SimpleNamespace(data={})
        with patch.object(init, "async_register_resource", side_effect=resource), patch.dict(sys.modules, {fake.__name__: fake}):
            await init._async_initialize_ui(hass, entry=entry)
        self.assertEqual(order, ["resource", "dashboard"])
        self.assertEqual(hass.data["ocean_pulse"], {"pairing": "existing"})

    async def test_unload_cancels_deferred_setup_without_removing_dashboard(self):
        cancel = Mock()
        hass = types.SimpleNamespace(data={}, callbacks=[], http=types.SimpleNamespace(async_register_static_paths=AsyncMock()))
        entry = types.SimpleNamespace(entry_id="separate", data={"dashboard_id": "existing-ui"})
        with patch.object(init, "async_at_started", return_value=cancel):
            await init.async_setup_entry(hass, entry)
            await init.async_unload_entry(hass, entry)
        cancel.assert_called_once()
        self.assertEqual(entry.data, {"dashboard_id": "existing-ui"})

    async def test_distribution_cannot_overwrite_original_component(self):
        subprocess.run([sys.executable, str(ROOT / "scripts/package.py")], check=True, capture_output=True)
        with ZipFile(ROOT / "dist/ocean-control-centre.zip") as archive:
            names = archive.namelist()
            self.assertIsNone(archive.testzip())
            self.assertFalse(any(name.startswith("custom_components/ocean_pulse/") for name in names))
            self.assertIn("custom_components/ocean_control_centre/frontend/ocean-lite.glb", names)
            self.assertIn("custom_components/ocean_control_centre/config_flow.py", names)

"""Native dashboard creation, preservation and shared-collection compatibility."""
from copy import deepcopy
from functools import wraps
import importlib.util
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import AsyncMock

ROOT = Path(__file__).parents[1]
PACKAGE = "dashboard_test"
for name in ("homeassistant", "homeassistant.components", "homeassistant.components.frontend", "homeassistant.components.lovelace", "homeassistant.components.lovelace.const", "homeassistant.config_entries", "homeassistant.core"):
    sys.modules[name] = types.ModuleType(name)
sys.modules["homeassistant.core"].HomeAssistant = object
sys.modules["homeassistant.config_entries"].ConfigEntry = object
frontend = sys.modules["homeassistant.components.frontend"]
frontend.async_panel_exists = lambda hass, path: path in hass.panels
sys.modules["homeassistant.components"].frontend = frontend
class ConfigNotFound(Exception):
    pass
sys.modules["homeassistant.components.lovelace.const"].ConfigNotFound = ConfigNotFound
package = types.ModuleType(PACKAGE)
package.__path__ = [str(ROOT / "custom_components/ocean_pulse")]
sys.modules[PACKAGE] = package
spec = importlib.util.spec_from_file_location(PACKAGE + ".dashboard_setup", ROOT / "custom_components/ocean_pulse/dashboard_setup.py")
module = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = module
spec.loader.exec_module(module)

class Dashboard:
    def __init__(self, config=None):
        self.config = config
        self.saves = 0
        self.fail_load = False
    async def async_load(self, force):
        if self.fail_load:
            raise RuntimeError("synthetic unreadable dashboard")
        if self.config is None:
            raise ConfigNotFound
        return self.config
    async def async_save(self, config):
        self.saves += 1
        self.config = deepcopy(config)

class Collection:
    def __init__(self, dashboards, items=None):
        self.dashboards = dashboards
        self.items = list(items or [])
        self.creates = 0
    def async_items(self):
        return self.items
    async def async_create_item(self, data):
        self.creates += 1
        item = {**data, "id": data["url_path"]}
        self.items.append(item)
        # Mirrors Lovelace's live change listener: register the store and panel.
        self.dashboards[item["url_path"]] = Dashboard()
        return item

class DashboardApi:
    def __init__(self, collection):
        self.storage_collection = collection
    def ws_list_item(self, hass, connection, message):
        raise AssertionError("A fake admin connection must never be used")

def environment(*, mapping=False):
    dashboards = {None: Dashboard({"views": [{"title": "Existing"}]} )}
    collection = Collection(dashboards)
    api = DashboardApi(collection)
    @wraps(api.ws_list_item)
    def require_admin(*args, **kwargs):
        raise AssertionError("No WebSocket handler should be invoked")
    def update(entry, *, data):
        entry.data = data
    lovelace = {"dashboards": dashboards} if mapping else types.SimpleNamespace(dashboards=dashboards)
    hass = types.SimpleNamespace(
        data={"lovelace": lovelace, "websocket_api": {"lovelace/dashboards/list": (require_admin, None)}, "ocean_pulse": {"pairing": "synthetic-existing-pairing"}},
        panels=set(), config_entries=types.SimpleNamespace(async_update_entry=update),
    )
    entry = types.SimpleNamespace(entry_id="separate-dashboard", data={})
    return hass, entry, dashboards, collection

class DashboardTests(unittest.IsolatedAsyncioTestCase):
    async def test_creates_native_live_dashboard_and_keeps_existing_pairing(self):
        hass, entry, dashboards, collection = environment()
        entry.data = {"access_token": "synthetic-access", "refresh_token": "synthetic-refresh", "vin": "synthetic-vin"}
        pairing = deepcopy(entry.data)
        original = deepcopy(dashboards[None].config)
        path = await module.async_ensure_dashboard(hass, entry)
        self.assertEqual(path, "ocean-control-centre")
        self.assertIs(module._live_collection(hass), collection)
        self.assertEqual(collection.creates, 1)
        self.assertTrue(collection.items[0]["show_in_sidebar"])
        self.assertEqual(entry.data["dashboard_id"], path)
        self.assertEqual({key: entry.data[key] for key in pairing}, pairing)
        view = dashboards[path].config["views"][0]
        self.assertEqual(view["type"], "panel")
        self.assertEqual(view["cards"], [{"type": "custom:ocean-control-centre", "demo": False, "remote_controls": True, "enable_3d": True}])
        self.assertEqual(dashboards[None].config, original)
        self.assertEqual(hass.data["ocean_pulse"], {"pairing": "synthetic-existing-pairing"})

    async def test_restarts_and_concurrent_calls_preserve_user_edits(self):
        import asyncio
        hass, entry, dashboards, collection = environment(mapping=True)
        await asyncio.gather(module.async_ensure_dashboard(hass, entry), module.async_ensure_dashboard(hass, entry))
        path = entry.data["dashboard_path"]
        dashboards[path].config = {"views": [{"cards": [{"type": "custom:ocean-control-centre", "colour": "#ff0000", "device_id": "chosen-vehicle"}]}]}
        edited = deepcopy(dashboards[path].config)
        await module.async_ensure_dashboard(hass, entry)
        self.assertEqual(collection.creates, 1)
        self.assertEqual(dashboards[path].saves, 1)
        self.assertEqual(dashboards[path].config, edited)

    async def test_existing_dashboard_or_other_panel_uses_a_free_address(self):
        hass, entry, dashboards, collection = environment()
        dashboards["ocean-control-centre"] = Dashboard({"views": []})
        hass.panels.add("ocean-control-centre-2")
        path = await module.async_ensure_dashboard(hass, entry)
        self.assertEqual(path, "ocean-control-centre-3")
        self.assertEqual(dashboards["ocean-control-centre"].config, {"views": []})
        self.assertEqual(dashboards["ocean-control-centre"].saves, 0)

    async def test_user_deleted_dashboard_is_not_recreated(self):
        hass, entry, dashboards, collection = environment()
        entry.data = {"dashboard_id": "deleted-dashboard", "dashboard_path": "deleted-dashboard"}
        self.assertIsNone(await module.async_ensure_dashboard(hass, entry))
        self.assertEqual(collection.creates, 0)

    async def test_empty_user_dashboard_is_not_reset(self):
        hass, entry, dashboards, collection = environment()
        path = await module.async_ensure_dashboard(hass, entry)
        dashboards[path].config = {"views": []}
        await module.async_ensure_dashboard(hass, entry)
        self.assertEqual(dashboards[path].config, {"views": []})
        self.assertEqual(dashboards[path].saves, 1)

    async def test_owned_interrupted_initial_save_can_be_completed(self):
        hass, entry, dashboards, collection = environment()
        collection.items = [{"id": "owned", "url_path": "ocean-control-centre"}]
        dashboards["ocean-control-centre"] = Dashboard()
        entry.data = {"dashboard_id": "owned", "dashboard_path": "ocean-control-centre"}
        await module.async_ensure_dashboard(hass, entry)
        self.assertEqual(dashboards["ocean-control-centre"].saves, 1)
        self.assertEqual(collection.creates, 0)

    async def test_unreadable_existing_config_is_not_overwritten(self):
        hass, entry, dashboards, collection = environment()
        path = await module.async_ensure_dashboard(hass, entry)
        dashboards[path].fail_load = True
        with self.assertRaises(RuntimeError):
            await module.async_ensure_dashboard(hass, entry)
        self.assertEqual(dashboards[path].saves, 1)

    async def test_unsupported_collection_does_not_write_or_replace_anything(self):
        hass, entry, dashboards, collection = environment()
        hass.data["websocket_api"] = {}
        self.assertIsNone(await module.async_ensure_dashboard(hass, entry))
        self.assertEqual(collection.creates, 0)
        self.assertEqual(entry.data, {})

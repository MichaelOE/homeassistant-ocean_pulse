"""Registration compatibility tests without starting a vehicle integration."""
import importlib.util
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import AsyncMock

for name in ("homeassistant", "homeassistant.components", "homeassistant.components.http", "homeassistant.core", "homeassistant.helpers", "homeassistant.helpers.start", "ocean_test"):
    sys.modules[name] = types.ModuleType(name)
sys.modules["homeassistant.core"].HomeAssistant = object
sys.modules["homeassistant.components.http"].StaticPathConfig = lambda *args: args
sys.modules["homeassistant.helpers.start"].async_at_started = lambda hass, cb: hass.callbacks.append(cb)
sys.modules["ocean_test.const"] = types.SimpleNamespace(DOMAIN="ocean_pulse")
spec = importlib.util.spec_from_file_location("ocean_test.frontend_registration", Path(__file__).parents[1] / "custom_components/ocean_pulse/frontend_registration.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class Resources:
    def __init__(self):
        self.loaded = False
        self.items = []
        self.async_create_item = AsyncMock()
        self.async_update_item = AsyncMock()
    async def async_load(self):
        self.items = [{"url": "/existing.js", "type": "module"}]
    def async_items(self):
        assert self.loaded
        return self.items


class RegistrationTests(unittest.IsolatedAsyncioTestCase):
    async def test_loads_before_create_and_preserves_other_resources(self):
        resources = Resources()
        hass = types.SimpleNamespace(data={"lovelace": types.SimpleNamespace(resources=resources)})
        await module.async_register_resource(hass)
        resources.async_create_item.assert_awaited_once_with({"url": module.RESOURCE_URL, "res_type": "module"})
        self.assertEqual(resources.items, [{"url": "/existing.js", "type": "module"}])

    async def test_existing_resource_is_updated_in_place(self):
        for previous in (module.RESOURCE_PATH, module.RESOURCE_PATH + "?v=old"):
            resources = Resources()
            resources.loaded = True
            other = {"id": "production", "url": "/ocean_control_centre/ocean-control-centre.js"}
            resources.items = [other, {"id": "dev", "url": previous}]
            await module.async_register_resource(types.SimpleNamespace(data={"lovelace": {"resources": resources}}))
            resources.async_create_item.assert_not_called()
            resources.async_update_item.assert_awaited_once_with("dev", {"url": module.RESOURCE_URL, "res_type": "module"})
            self.assertEqual(resources.items[0], other)

    async def test_current_resource_needs_no_update(self):
        resources = Resources()
        resources.loaded = True
        resources.items = [{"id": "dev", "url": module.RESOURCE_URL}]
        await module.async_register_resource(types.SimpleNamespace(data={"lovelace": {"resources": resources}}))
        resources.async_create_item.assert_not_called()
        resources.async_update_item.assert_not_called()

    async def test_yaml_missing_and_error_are_optional(self):
        for data in ({}, {"lovelace": {"resources": object()}}, {"lovelace": types.SimpleNamespace(resources=object())}):
            await module.async_register_resource(types.SimpleNamespace(data=data))
        resources = Resources()
        resources.async_load = AsyncMock(side_effect=RuntimeError())
        await module.async_register_resource(types.SimpleNamespace(data={"lovelace": {"resources": resources}}))
        resources.async_create_item.assert_not_called()

    async def test_static_registration_is_once(self):
        hass = types.SimpleNamespace(data={}, callbacks=[], http=types.SimpleNamespace(async_register_static_paths=AsyncMock()))
        await module.async_register_frontend(hass)
        await module.async_register_frontend(hass)
        hass.http.async_register_static_paths.assert_awaited_once()
        self.assertEqual(hass.callbacks, [])

if __name__ == "__main__":
    unittest.main()

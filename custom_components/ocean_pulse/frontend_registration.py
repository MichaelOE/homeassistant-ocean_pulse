"""Serve the optional frontend and register its module in storage dashboards."""
import asyncio
import logging
import json
from pathlib import Path

from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

from .const import DOMAIN

FRONTEND_URL = "/ocean_pulse_frontend"
RESOURCE_PATH = f"{FRONTEND_URL}/ocean-control-centre.js"
_VERSION = json.loads((Path(__file__).parent / "manifest.json").read_text())["version"]
RESOURCE_URL = f"{RESOURCE_PATH}?v={_VERSION}"
_REGISTERED = f"{DOMAIN}_frontend_registered"
_LOCK = f"{DOMAIN}_frontend_lock"
_LOGGER = logging.getLogger(__name__)


async def async_register_resource(hass: HomeAssistant) -> None:
    """Register/update only our module, preserving unrelated resources.

    Home Assistant has used both a mapping and a LovelaceData object here.
    YAML collections intentionally remain administrator-managed.
    """
    try:
        data = hass.data.get("lovelace")
        resources = data.get("resources") if isinstance(data, dict) else getattr(data, "resources", None)
        if resources is None or not hasattr(resources, "async_create_item"):
            _LOGGER.info("Add %s as a Lovelace module resource manually", RESOURCE_URL)
            return
        # Older collections are lazy-loaded. Listing before loading can otherwise
        # overwrite other installed resources on first startup.
        if not getattr(resources, "loaded", True):
            await resources.async_load()
            resources.loaded = True
        items = resources.async_items()
        for item in items:
            if item.get("url", "").split("?", 1)[0] != RESOURCE_PATH:
                continue
            if item.get("url") != RESOURCE_URL:
                if item.get("id") and hasattr(resources, "async_update_item"):
                    await resources.async_update_item(item["id"], {"url": RESOURCE_URL, "res_type": "module"})
                else:
                    _LOGGER.info("Update the existing dev module resource to %s manually", RESOURCE_URL)
            return
        await resources.async_create_item({"url": RESOURCE_URL, "res_type": "module"})
    except Exception:  # Optional UI must never prevent the integration starting.
        _LOGGER.warning("Automatic card registration unavailable; add %s manually", RESOURCE_URL)


async def async_register_frontend(hass: HomeAssistant) -> None:
    """Expose bundled assets once; entry setup schedules UI registration."""
    lock = hass.data.setdefault(_LOCK, asyncio.Lock())
    async with lock:
        if hass.data.get(_REGISTERED):
            return
        await hass.http.async_register_static_paths(
            [StaticPathConfig(FRONTEND_URL, str(Path(__file__).parent / "frontend"), False)]
        )
        hass.data[_REGISTERED] = True

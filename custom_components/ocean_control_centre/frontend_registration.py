"""Serve the optional frontend and register its module in storage dashboards."""
import asyncio
import logging
from pathlib import Path

from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant
from homeassistant.helpers.start import async_at_started

from .const import DOMAIN

FRONTEND_URL = "/ocean_control_centre"
RESOURCE_URL = f"{FRONTEND_URL}/ocean-control-centre.js"
_REGISTERED = f"{DOMAIN}_frontend_registered"
_LOCK = f"{DOMAIN}_frontend_lock"
_LOGGER = logging.getLogger(__name__)


async def async_register_resource(hass: HomeAssistant) -> None:
    """Add only our missing module, preserving every existing resource.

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
        if any(item.get("url", "").split("?", 1)[0] == RESOURCE_URL for item in items):
            return
        await resources.async_create_item({"url": RESOURCE_URL, "res_type": "module"})
    except Exception:  # Optional UI must never prevent the integration starting.
        _LOGGER.warning("Automatic card registration unavailable; add %s manually", RESOURCE_URL)


async def async_register_frontend(hass: HomeAssistant) -> None:
    """Expose bundled assets once and register after HA finishes starting."""
    lock = hass.data.setdefault(_LOCK, asyncio.Lock())
    async with lock:
        if hass.data.get(_REGISTERED):
            return
        await hass.http.async_register_static_paths(
            [StaticPathConfig(FRONTEND_URL, str(Path(__file__).parent / "frontend"), False)]
        )
        hass.data[_REGISTERED] = True
        async_at_started(hass, async_register_resource)

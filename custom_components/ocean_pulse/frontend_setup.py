"""Optional local dashboard lifecycle; vehicle pairing stays with Ocean Pulse."""
import asyncio
from functools import partial
import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.start import async_at_started

from .const import DOMAIN
from .frontend_registration import async_register_frontend, async_register_resource

_LOGGER = logging.getLogger(__name__)
_CALLBACKS = f"{DOMAIN}_ui_callbacks"
_LOCK = f"{DOMAIN}_ui_lock"


async def _async_initialize_ui(hass: HomeAssistant, *, entry: ConfigEntry) -> None:
    """Wait for Lovelace, register the card, then create its dashboard."""
    async with hass.data.setdefault(_LOCK, asyncio.Lock()):
        try:
            await async_register_resource(hass)
            from .dashboard_setup import async_ensure_dashboard
            await async_ensure_dashboard(hass, entry)
        except Exception:
            _LOGGER.exception("Automatic Ocean dashboard setup failed; the existing dashboards and vehicle integration were left intact")


async def async_setup_frontend(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Serve local assets and schedule the ready-made dashboard after HA starts."""
    await async_register_frontend(hass)
    callbacks = hass.data.setdefault(_CALLBACKS, {})
    key = getattr(entry, "entry_id", DOMAIN)
    if key not in callbacks:
        callbacks[key] = async_at_started(hass, partial(_async_initialize_ui, entry=entry))
    return True


async def async_unload_frontend(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Cancel pending setup; retain dashboard edits and vehicle pairing."""
    remove = hass.data.get(_CALLBACKS, {}).pop(getattr(entry, "entry_id", DOMAIN), None)
    if callable(remove):
        remove()
    return True

"""Independent dashboard integration; vehicle pairing stays with Ocean Pulse."""
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from .frontend_registration import async_register_frontend

async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Serve only local frontend assets. No vehicle setup or cloud requests."""
    await async_register_frontend(hass)
    return True

async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """No vehicle platforms, credentials or polling belong to this entry."""
    return True

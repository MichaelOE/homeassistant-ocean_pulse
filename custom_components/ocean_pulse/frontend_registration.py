"""Optional static frontend for the Ocean Control Centre.

No dashboards or resources are modified automatically; administrators can add
the module resource in Lovelace. Static registration is once per HA process.
"""
from pathlib import Path
import asyncio

from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

from .const import DOMAIN

FRONTEND_URL = "/ocean_pulse_frontend"
_REGISTERED = f"{DOMAIN}_frontend_registered"
_LOCK = f"{DOMAIN}_frontend_lock"


async def async_register_frontend(hass: HomeAssistant) -> None:
    """Expose the bundled card and assets without changing existing dashboards."""
    lock = hass.data.setdefault(_LOCK, asyncio.Lock())
    async with lock:
        if hass.data.get(_REGISTERED):
            return
        await hass.http.async_register_static_paths(
            [StaticPathConfig(FRONTEND_URL, str(Path(__file__).parent / "frontend"), False)]
        )
        hass.data[_REGISTERED] = True

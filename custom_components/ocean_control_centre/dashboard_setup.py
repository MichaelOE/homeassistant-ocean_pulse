"""Create a native, editable dashboard through HA's live dashboard collection."""
from __future__ import annotations

import asyncio
import inspect
import logging
from typing import Any

from homeassistant.components import frontend
from homeassistant.components.lovelace.const import ConfigNotFound
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)
_LOCK = f"{DOMAIN}_dashboard_lock"
DASHBOARD_ID = "dashboard_id"
DASHBOARD_PATH = "dashboard_path"
BASE_PATH = "ocean-control-centre"


def _field(data: Any, key: str) -> Any:
    return data.get(key) if isinstance(data, dict) else getattr(data, key, None)


def _live_collection(hass: HomeAssistant) -> Any:
    """Find HA's existing collection; never open a second writer to its store.

    HA currently retains this collection on its bound WebSocket list handler,
    wrapped with functools.wraps for admin checking. We only retrieve the owner;
    we do not invoke handlers, impersonate a connection or change authentication.
    Fail closed if that compatibility boundary changes.
    """
    direct = _field(hass.data.get("lovelace"), "dashboards_collection")
    if direct is not None:
        return direct
    command = hass.data.get("websocket_api", {}).get("lovelace/dashboards/list")
    if not command:
        return None
    handler = command[0] if isinstance(command, tuple) else command
    owner = getattr(inspect.unwrap(handler), "__self__", None)
    return getattr(owner, "storage_collection", None)


def default_dashboard() -> dict[str, Any]:
    """A ready-to-use full-width card; real actions require confirmation."""
    return {
        "title": "Ocean",
        "views": [{
            "title": "Ocean", "path": "vehicle", "type": "panel",
            "cards": [{
                "type": "custom:ocean-control-centre", "demo": False,
                "remote_controls": True, "enable_3d": True,
            }],
        }],
    }


async def async_ensure_dashboard(hass: HomeAssistant, entry: ConfigEntry) -> str | None:
    """Create only our new dashboard, retaining any user content and deletion."""
    async with hass.data.setdefault(_LOCK, asyncio.Lock()):
        data = hass.data.get("lovelace")
        dashboards = _field(data, "dashboards")
        collection = _live_collection(hass)
        if not isinstance(dashboards, dict) or not all(
            callable(getattr(collection, key, None))
            for key in ("async_items", "async_create_item")
        ):
            _LOGGER.warning("Automatic Ocean dashboard creation unavailable on this HA version; add the Ocean Control Centre card manually")
            return None

        items = list(collection.async_items())
        owned_id = entry.data.get(DASHBOARD_ID)
        item = next((item for item in items if item.get("id") == owned_id), None) if owned_id else None
        if owned_id and item is None:
            # A user's deliberate dashboard deletion must survive a restart.
            _LOGGER.info("The managed Ocean dashboard was removed; leaving it removed")
            return None
        if item is None:
            occupied = {item.get("url_path") for item in items} | set(dashboards)
            path = next((
                BASE_PATH if index == 1 else f"{BASE_PATH}-{index}"
                for index in range(1, 100)
                if (BASE_PATH if index == 1 else f"{BASE_PATH}-{index}") not in occupied
                and not frontend.async_panel_exists(hass, BASE_PATH if index == 1 else f"{BASE_PATH}-{index}")
            ), None)
            if path is None:
                _LOGGER.warning("No unused address available for an Ocean dashboard")
                return None
            item = await collection.async_create_item({
                "url_path": path, "title": "Ocean", "icon": "mdi:car-electric",
                "show_in_sidebar": True, "require_admin": False, "mode": "storage",
            })
            # Record only our entry's own new dashboard identity before saving its
            # initial content, so a later setup can recover an interrupted save.
            hass.config_entries.async_update_entry(entry, data={
                **entry.data, DASHBOARD_ID: item["id"], DASHBOARD_PATH: item["url_path"],
            })

        path = item["url_path"]
        dashboard = dashboards.get(path)
        if dashboard is None:
            _LOGGER.warning("HA did not register the new Ocean dashboard; its content was left untouched")
            return None
        try:
            await dashboard.async_load(False)
        except ConfigNotFound:
            await dashboard.async_save(default_dashboard())
        # Existing content, including an intentionally empty card list, wins.
        return path

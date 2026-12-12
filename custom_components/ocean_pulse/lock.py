"""Ocean Pulse component locks."""

from __future__ import annotations

from typing import Any

from homeassistant.components.lock import LockEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import (
    OceanPulseBaseEntity,
    OceanPulseCoordinator,
    OceanPulseLockEntityDescription,
)
from .api import AuthenticationError
from .const import DOMAIN
from .entities_lock import LOCKS


class OceanPulseLock(OceanPulseBaseEntity, LockEntity):
    """Lock entity for Ocean Pulse vehicle commands."""

    entity_description: OceanPulseLockEntityDescription

    def __init__(
        self,
        coordinator: OceanPulseCoordinator,
        description: OceanPulseLockEntityDescription,
    ) -> None:
        """Initialize Ocean Pulse lock."""
        super().__init__(coordinator, -1)
        self.entity_description = description
        self._attr_unique_id = f"{coordinator.vin}_{description.key}"

    @property
    def available(self) -> bool:
        """Return True if the coordinator succeeded and the value exists."""
        return (
            super().available
            and self.coordinator.data.get(self.entity_description.state_key) is not None
        )

    @property
    def is_locked(self) -> bool:
        """Return True if locked."""
        desc = self.entity_description
        return desc.is_locked_fn(self.coordinator.data[desc.state_key])

    @callback
    def _handle_coordinator_update(self) -> None:
        """Clear the pending state once the car reports the requested state."""
        if self.available and (
            (self._attr_is_locking and self.is_locked)
            or (self._attr_is_unlocking and not self.is_locked)
        ):
            self._attr_is_locking = self._attr_is_unlocking = False
            self.coordinator.async_end_command_polling(self.entity_description.key)
        super()._handle_coordinator_update()

    async def async_lock(self, **kwargs: Any) -> None:
        """Lock."""
        await self._async_send(self.entity_description.lock_command)
        self._attr_is_locking = True
        self.async_write_ha_state()
        self.coordinator.async_begin_command_polling(self.entity_description.key)
        await self.coordinator.async_request_refresh()

    async def async_unlock(self, **kwargs: Any) -> None:
        """Unlock."""
        await self._async_send(self.entity_description.unlock_command)
        self._attr_is_unlocking = True
        self.async_write_ha_state()
        self.coordinator.async_begin_command_polling(self.entity_description.key)
        await self.coordinator.async_request_refresh()

    async def _async_send(self, command: str) -> None:
        try:
            await self.coordinator.api.send_command(self.coordinator.vin, command, None)
        except AuthenticationError as exc:
            self.coordinator.config_entry.async_start_reauth(self.hass)
            raise HomeAssistantError(
                "Ocean Pulse authentication expired, please re-pair the device"
            ) from exc
        except Exception as exc:
            raise HomeAssistantError(f"Running command '{command}' failed") from exc


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    """Set up Ocean Pulse locks."""
    coordinator: OceanPulseCoordinator = hass.data[DOMAIN][entry.entry_id]
    async_add_entities(
        OceanPulseLock(coordinator, description) for description in LOCKS
    )

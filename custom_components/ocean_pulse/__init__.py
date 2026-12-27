"""The Ocean Pulse integration."""

import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta
import logging

import homeassistant
from homeassistant.components.button import ButtonEntityDescription
from homeassistant.components.lock import LockEntityDescription
from homeassistant.components.number import NumberEntityDescription
from homeassistant.components.select import SelectEntityDescription
from homeassistant.components.sensor import SensorEntityDescription
from homeassistant.components.switch import SwitchEntityDescription
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_ALIAS, Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.typing import StateType
from homeassistant.helpers.update_coordinator import (
    CoordinatorEntity,
    DataUpdateCoordinator,
    UpdateFailed,
)
from homeassistant.util import Any, Callable, dt as dt_util

from .api import AuthenticationError, OceanPulseAPI, PulseDeviceLink
from .command_polling import CommandPolling
from .const import DEVICE_MANUFACTURER, DEVICE_MODEL, DOMAIN
from .stats import TripStats

_LOGGER = logging.getLogger(__name__)

PLATFORMS: list[Platform] = [
    Platform.BINARY_SENSOR,
    Platform.BUTTON,
    Platform.DEVICE_TRACKER,
    Platform.LOCK,
    Platform.NUMBER,
    Platform.SELECT,
    Platform.SENSOR,
    Platform.SWITCH,
]


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up Ocean Pulse from a config entry."""
    hass.data.setdefault(DOMAIN, {})

    data = entry.data

    @callback
    def _async_persist_tokens(link: PulseDeviceLink) -> None:
        # The server rotates refresh tokens, so the new pair must survive restarts
        hass.config_entries.async_update_entry(
            entry,
            data={
                **entry.data,
                "access_token": link.access_token,
                "refresh_token": link.refresh_token,
            },
        )

    api = OceanPulseAPI(
        async_get_clientsession(hass), on_tokens_refreshed=_async_persist_tokens
    )

    link = PulseDeviceLink(
        vin=data["vin"],
        device_id=data["device_id"],
        car_device_id=data["car_device_id"],
        api_base_url=data["api_base_url"],
        profile_id=data["profile_id"],
        access_token=data.get("access_token"),
        refresh_token=data.get("refresh_token"),
    )
    api.link_device(link)

    coordinator = OceanPulseCoordinator(hass, entry, api, data["vin"], data[CONF_ALIAS])

    coordinator.time_difference_from_utc = homeassistant.util.dt.utcnow()

    try:
        await coordinator.async_config_entry_first_refresh()
    except ConfigEntryAuthFailed:
        # Load entities so RestoreSensor can recover saved trips even while the
        # cloud rejects authentication. Keep live entities unavailable and use
        # HA's normal reauth flow to retain the visible authentication warning.
        coordinator.data = {}
        coordinator.last_update_success = False
        entry.async_start_reauth(hass)
        _LOGGER.warning(
            "Authentication failed; restoring saved trip readings while awaiting reauthentication"
        )

    hass.data[DOMAIN][entry.entry_id] = coordinator

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    try:
        from .frontend_setup import async_setup_frontend

        await async_setup_frontend(hass, entry)
    except Exception:
        _LOGGER.warning(
            "Optional Ocean Control Centre frontend registration failed", exc_info=True
        )

    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a config entry."""
    if unload_ok := await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        hass.data[DOMAIN].pop(entry.entry_id)
        try:
            from .frontend_setup import async_unload_frontend

            await async_unload_frontend(hass, entry)
        except Exception:
            _LOGGER.warning(
                "Optional Ocean Control Centre unload failed", exc_info=True
            )

    return unload_ok


def _firmware_version(data: dict[str, Any]) -> str | None:
    """Return the firmware version shown on the device page."""
    if (version := data.get("installed_version")) is None:
        return None
    if (build := data.get("installed_build")) is None:
        return version
    return f"{version} (build {build})"


class OceanPulseCoordinator(DataUpdateCoordinator):
    """Ocean Pulse coordinator."""

    def __init__(
        self,
        hass: HomeAssistant,
        entry: ConfigEntry,
        api: OceanPulseAPI,
        vin: str,
        alias: str,
    ) -> None:
        """Initialize coordinator."""
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=f"OceanPulse coordinator for '{alias}'",
            update_interval=timedelta(seconds=30),
        )
        self.api = api
        self.vin = vin
        self.alias = alias
        self._previous_update_interval = self.update_interval
        self.time_difference_from_utc = None
        self.tripstats: TripStats = TripStats()
        self.chargestats: TripStats = TripStats()
        self._last_trip: dict[str, Any] | None = None
        self._previous_trip: dict[str, Any] | None = None
        self._command_polling = CommandPolling(self)
        self._previous_raw: dict[str, Any] | None = None
        self._data_changed_at: datetime | None = None

        entry.async_on_unload(self._command_polling.cancel)

    @callback
    def async_begin_command_polling(self, key: str | None = None) -> None:
        """Poll every 10 seconds for 120 seconds after an accepted command."""
        self._command_polling.start(key)

    @callback
    def async_end_command_polling(self, key: str) -> None:
        """Complete one command; retain fast polling while others are pending."""
        self._command_polling.complete(key)

    async def _async_update_data(self):
        """Fetch data from API."""
        try:
            async with asyncio.timeout(30):
                raw = await self.api.get_status(self.vin)
                data = dict(raw.get("status", {}))
                location = data.pop("LOCATION", {})
                lat, lon = location.get("lat"), location.get("lon")
                # The API sometimes sends out-of-range coordinates (e.g. 4204.97, 4114.97); keep the last good position instead
                if (
                    lat is None
                    or lon is None
                    or not (-90 <= lat <= 90 and -180 <= lon <= 180)
                ):
                    lat, lon = (
                        (self.data or {}).get("lat"),
                        (self.data or {}).get("lon"),
                    )
                data["lat"] = lat
                data["lon"] = lon
                data["device_id"] = raw.get("device_id")
                data["device_name"] = raw.get("device_name")

                # The API's own update timestamps are unreliable, so a different response is what marks new data
                if raw != self._previous_raw:
                    self._previous_raw = raw
                    self._data_changed_at = dt_util.utcnow()
                data["last_data_timestamp"] = self._data_changed_at

                # The API can keep a finished trip as PAUSED for hours before clearing current_trip, so the clear marks the end; keep the last trip visible
                if isinstance(trip := data.get("current_trip"), dict) and trip:
                    # A paused trip keeps its start time, so a new start time also means the last trip has finished, in case the clear was missed
                    if self._last_trip is not None and trip.get(
                        "startedAtMs"
                    ) != self._last_trip.get("startedAtMs"):
                        self._previous_trip = self._last_trip
                    self._last_trip = trip
                else:
                    if self._last_trip is not None:
                        self._previous_trip = self._last_trip
                    data["current_trip"] = self._last_trip
                    data["_retained_current_trip"] = True
                data["previous_trip"] = self._previous_trip

                _LOGGER.debug("Fetched raw data: %s", raw)
                _LOGGER.debug("Processed data: %s", data)

                self._previous_update_interval = self.update_interval

                self.update_interval = self._command_polling.interval(data)

                if self.update_interval != self._previous_update_interval:
                    _LOGGER.info(
                        "OceanPulse refresh rate changed from %s to %s",
                        self._previous_update_interval,
                        self.update_interval,
                    )

                self._async_update_device_versions(data)

                return data
        except AuthenticationError as ex:
            raise ConfigEntryAuthFailed(str(ex)) from ex
        except Exception as ex:
            raise UpdateFailed(f"Error communicating with API: {ex}") from ex

    @callback
    def _async_update_device_versions(self, data: dict[str, Any]) -> None:
        """Keep the device registry in sync when the firmware changes."""
        device_registry = dr.async_get(self.hass)
        # The device does not exist yet during the first refresh
        if (
            device := device_registry.async_get_device(identifiers={(DOMAIN, self.vin)})
        ) is None:
            return

        sw_version = _firmware_version(data)
        if sw_version is not None and device.sw_version != sw_version:
            device_registry.async_update_device(device.id, sw_version=sw_version)


class OceanPulseBaseEntity(CoordinatorEntity):
    """Common base for OceanPulse entities."""

    _attr_attribution = "Data provided by OceanPulse API"
    _attr_has_entity_name = True

    def __init__(
        self,
        coordinator: OceanPulseCoordinator,
        index: int,
    ) -> None:
        """Initialize entity."""
        super().__init__(coordinator)
        self.index = index
        self._coordinator = coordinator

        if self._coordinator is None:
            _LOGGER.warning(
                "OceanPulseBaseEntity: coordinator data is None - (%s)", self.index
            )
            return

        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, coordinator.vin)},
            manufacturer=DEVICE_MANUFACTURER,
            model=DEVICE_MODEL,
            name=coordinator.alias,
            sw_version=_firmware_version(coordinator.data),
            hw_version=coordinator.data.get("hardware", {}).get("model"),
        )


@dataclass
class OceanPulseButtonEntityDescription(ButtonEntityDescription):
    """Describes OceanPulse button entity."""

    def __init__(
        self,
        key: str,
        translation_key: str,
        icon: str,
        command: str,
        command_data: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(key)
        self.key = key
        self.translation_key = translation_key
        self.icon = icon
        self.command = command
        self.command_data = command_data


@dataclass(frozen=True, kw_only=True)
class OceanPulseNumberEntityDescription(NumberEntityDescription):
    """Describes Ocean Pulse number entity."""

    state_key: str
    command: str


@dataclass(frozen=True, kw_only=True)
class OceanPulseSwitchEntityDescription(SwitchEntityDescription):
    """Describes Ocean Pulse switch entity."""

    state_key: str
    command: str
    is_on_fn: Callable[[Any], bool] = bool


@dataclass(frozen=True, kw_only=True)
class OceanPulseBinarySensorEntityDescription(SensorEntityDescription):
    """Describes Ocean Pulse binary sensor entity."""

    value_fn: Callable[[Any], bool] = bool


@dataclass(frozen=True, kw_only=True)
class OceanPulseSensorEntityDescription(SensorEntityDescription):
    """Describes Ocean Pulse sensor entity."""

    source_key: str | None = None
    value_fn: Callable[[Any], StateType | datetime] = lambda value: value
    attrs_fn: Callable[[Any], dict[str, Any]] | None = None


@dataclass(frozen=True, kw_only=True)
class OceanPulseLockEntityDescription(LockEntityDescription):
    """Describes Ocean Pulse lock entity."""

    state_key: str
    lock_command: str
    unlock_command: str
    is_locked_fn: Callable[[Any], bool]


@dataclass(frozen=True, kw_only=True)
class OceanPulseSelectEntityDescription(SelectEntityDescription):
    """Describes Ocean Pulse select entity."""

    state_key: str
    command: str
    levels: dict[int, str]
    data_key: str = "level"


@dataclass(frozen=True, kw_only=True)
class OceanPulseClimateSelectEntityDescription(SelectEntityDescription):
    """Describes the Ocean Pulse cabin climate select entity."""

    state_key: str
    on_command: str
    off_command: str
    durations: tuple[int, ...]

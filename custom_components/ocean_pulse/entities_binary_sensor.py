"""All binary_sensor entities."""

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass,
    BinarySensorEntityDescription,
)
from homeassistant.const import EntityCategory

from . import OceanPulseBinarySensorEntityDescription as BinarySensorEntityDesc

BINARY_SENSORS: tuple[BinarySensorEntityDescription, ...] = (
    # Doors
    BinarySensorEntityDesc(
        key="DOOR_FL_OPEN",
        translation_key="door_fl_open",
        icon="mdi:car-door",
        device_class=BinarySensorDeviceClass.DOOR,
    ),
    BinarySensorEntityDesc(
        key="DOOR_FR_OPEN",
        translation_key="door_fr_open",
        icon="mdi:car-door",
        device_class=BinarySensorDeviceClass.DOOR,
    ),
    BinarySensorEntityDesc(
        key="DOOR_RL_OPEN",
        translation_key="door_rl_open",
        icon="mdi:car-door",
        device_class=BinarySensorDeviceClass.DOOR,
    ),
    BinarySensorEntityDesc(
        key="DOOR_RR_OPEN",
        translation_key="door_rr_open",
        icon="mdi:car-door",
        device_class=BinarySensorDeviceClass.DOOR,
    ),
    BinarySensorEntityDesc(
        key="TRUNK_OPEN",
        translation_key="trunk_open",
        icon="mdi:car-back",
        device_class=BinarySensorDeviceClass.OPENING,
    ),
    # Climate
    BinarySensorEntityDesc(
        key="CLIMATE_ON",
        translation_key="climate_on",
        icon="mdi:fan",
        device_class=BinarySensorDeviceClass.RUNNING,
    ),
    BinarySensorEntityDesc(
        key="AC_AUTO",
        translation_key="ac_auto",
        icon="mdi:air-conditioner",
        device_class=None,
        value_fn=lambda value: str(value).lower() in ("on", "true"),
    ),
    BinarySensorEntityDesc(
        key="FRONT_DEFROST",
        translation_key="front_defrost",
        icon="mdi:car-defrost-front",
        device_class=BinarySensorDeviceClass.HEAT,
    ),
    BinarySensorEntityDesc(
        key="REAR_DEFROST",
        translation_key="rear_defrost",
        icon="mdi:car-defrost-rear",
        device_class=BinarySensorDeviceClass.HEAT,
    ),
    BinarySensorEntityDesc(
        key="SCU_CONNECTED",
        translation_key="scu_connected",
        icon="mdi:car-connected",
        device_class=BinarySensorDeviceClass.CONNECTIVITY,
        entity_category=EntityCategory.DIAGNOSTIC,
    ),
    BinarySensorEntityDesc(
        key="SYNC_ON",
        translation_key="sync_on",
        icon="mdi:sync",
        device_class=BinarySensorDeviceClass.RUNNING,
        entity_category=EntityCategory.DIAGNOSTIC,
    ),
)

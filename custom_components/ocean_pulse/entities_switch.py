"""All switch entities."""

from . import OceanPulseSwitchEntityDescription


def _is_on(value: str) -> bool:
    return value == "on"


SWITCHES: tuple[OceanPulseSwitchEntityDescription, ...] = (
    OceanPulseSwitchEntityDescription(
        key="steering_wheel_heat",
        translation_key="steering_wheel_heat",
        icon="mdi:steering",
        state_key="STEERING_WHEEL_HEAT",
        command="CLIMATE_TOGGLE_SWH",
    ),
    OceanPulseSwitchEntityDescription(
        key="ac",
        translation_key="ac",
        icon="mdi:snowflake",
        state_key="AC_STATE",
        command="CLIMATE_TOGGLE_AC",
        is_on_fn=_is_on,
    ),
    OceanPulseSwitchEntityDescription(
        key="climate_auto",
        translation_key="climate_auto",
        icon="mdi:thermostat-auto",
        state_key="AC_AUTO",
        command="CLIMATE_TOGGLE_AUTO",
        is_on_fn=_is_on,
    ),
    OceanPulseSwitchEntityDescription(
        key="climate_sync",
        translation_key="climate_sync",
        icon="mdi:sync",
        state_key="SYNC_ON",
        command="CLIMATE_TOGGLE_SYNC",
    ),
    OceanPulseSwitchEntityDescription(
        key="recirculation",
        translation_key="recirculation",
        icon="mdi:autorenew",
        state_key="RECIRCULATION",
        command="CLIMATE_TOGGLE_RECIRC",
        # The car reports "inner" (recirculating) or "outer" (fresh air)
        is_on_fn=lambda value: value == "inner",
    ),
    OceanPulseSwitchEntityDescription(
        key="max_defrost",
        translation_key="max_defrost",
        icon="mdi:car-defrost-front",
        state_key="FRONT_DEFROST",
        command="CLIMATE_TOGGLE_MAX_DEFROST",
    ),
)

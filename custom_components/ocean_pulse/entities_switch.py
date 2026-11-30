"""All switch entities."""

from . import OceanPulseSwitchEntityDescription

SWITCHES: tuple[OceanPulseSwitchEntityDescription, ...] = (
    OceanPulseSwitchEntityDescription(
        key="steering_wheel_heat",
        translation_key="steering_wheel_heat",
        icon="mdi:steering",
        state_key="STEERING_WHEEL_HEAT",
        command="CLIMATE_TOGGLE_SWH",
    ),
)

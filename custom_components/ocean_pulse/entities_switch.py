"""All switch entities."""

from . import OceanPulseSwitchEntityDescription

SWITCHES: tuple[OceanPulseSwitchEntityDescription, ...] = (
    OceanPulseSwitchEntityDescription(
        key="steering_wheel_heat",
        name="Steering wheel heat",
        icon="mdi:steering",
        state_key="STEERING_WHEEL_HEAT",
        command="CLIMATE_TOGGLE_SWH",
    ),
)

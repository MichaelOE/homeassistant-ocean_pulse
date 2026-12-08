"""All select entities."""

from . import (
    OceanPulseClimateSelectEntityDescription,
    OceanPulseSelectEntityDescription,
)
from .const import CLIMATE_CONTROL_SEAT_HEAT

# Ordered Off, Low, Medium, High; level 0 means the car did not report a level
SEAT_HEAT_LEVELS: dict[int, str] = {
    level: name
    for level, (name, _icon) in sorted(CLIMATE_CONTROL_SEAT_HEAT.items(), reverse=True)
    if level != 0
}

SELECTS: tuple[OceanPulseSelectEntityDescription, ...] = (
    OceanPulseSelectEntityDescription(
        key="seat_heat_driver",
        translation_key="seat_heat_driver",
        icon="mdi:car-seat-heater",
        state_key="SEAT_HEAT_DRIVER",
        command="CLIMATE_SET_DRIVER_SEAT_HEAT",
        levels=SEAT_HEAT_LEVELS,
        options=list(SEAT_HEAT_LEVELS.values()),
    ),
    OceanPulseSelectEntityDescription(
        key="seat_heat_passenger",
        translation_key="seat_heat_passenger",
        icon="mdi:car-seat-heater",
        state_key="SEAT_HEAT_PASSENGER",
        command="CLIMATE_SET_PASS_SEAT_HEAT",
        levels=SEAT_HEAT_LEVELS,
        options=list(SEAT_HEAT_LEVELS.values()),
    ),
    OceanPulseSelectEntityDescription(
        key="seat_heat_rear_left",
        translation_key="seat_heat_rear_left",
        icon="mdi:car-seat-heater",
        state_key="SEAT_HEAT_REAR_LEFT",
        command="CLIMATE_SET_RL_SEAT_HEAT",
        levels=SEAT_HEAT_LEVELS,
        options=list(SEAT_HEAT_LEVELS.values()),
    ),
    OceanPulseSelectEntityDescription(
        key="seat_heat_rear_right",
        translation_key="seat_heat_rear_right",
        icon="mdi:car-seat-heater",
        state_key="SEAT_HEAT_REAR_RIGHT",
        command="CLIMATE_SET_RR_SEAT_HEAT",
        levels=SEAT_HEAT_LEVELS,
        options=list(SEAT_HEAT_LEVELS.values()),
    ),
    OceanPulseSelectEntityDescription(
        key="climate_fan_speed",
        translation_key="climate_fan_speed",
        icon="mdi:fan",
        state_key="FAN_SPEED",
        command="CLIMATE_SET_FAN_SPEED",
        levels={0: "Off", 1: "1", 2: "2", 3: "3", 4: "4", 5: "5", 6: "6", 7: "7"},
        options=["Off", "1", "2", "3", "4", "5", "6", "7"],
        data_key="value",
    ),
)

CLIMATE_SELECTS: tuple[OceanPulseClimateSelectEntityDescription, ...] = (
    OceanPulseClimateSelectEntityDescription(
        key="cabin_climate",
        translation_key="cabin_climate",
        icon="mdi:air-conditioner",
        state_key="CLIMATE_ON",
        on_command="PKC_CLIMATE_ON",
        off_command="PKC_CLIMATE_OFF",
        durations=(5, 15, 30, 60, 90, 120),
    ),
)

from homeassistant.components.number import NumberDeviceClass, NumberMode
from homeassistant.const import UnitOfTemperature

from . import OceanPulseNumberEntityDescription

NUMBERS: tuple[OceanPulseNumberEntityDescription, ...] = (
    OceanPulseNumberEntityDescription(
        key="driver_temp_setpoint",
        translation_key="driver_temp_setpoint",
        icon="mdi:thermometer",
        state_key="DRIVER_TEMP",
        command="CLIMATE_SET_DRIVER_TEMP",
        device_class=NumberDeviceClass.TEMPERATURE,
        native_unit_of_measurement=UnitOfTemperature.CELSIUS,
        native_min_value=18,
        native_max_value=32,
        native_step=0.5,
        mode=NumberMode.BOX,
    ),
)

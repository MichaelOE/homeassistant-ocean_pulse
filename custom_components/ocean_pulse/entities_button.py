"""Ocean Pulse component buttons."""

from homeassistant.helpers.entity import EntityDescription

from . import OceanPulseButtonEntityDescription

BUTTON_ENTITIES: list[EntityDescription] = [
    OceanPulseButtonEntityDescription(
        key="trunk_activate",
        translation_key="trunk_activate",
        icon="mdi:car-back",
        command="PKC_TRUNK_ACTIVATE",
    ),
]

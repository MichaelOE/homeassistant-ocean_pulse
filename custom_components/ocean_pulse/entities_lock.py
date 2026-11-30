"""All lock entities."""

from . import OceanPulseLockEntityDescription

LOCKS: tuple[OceanPulseLockEntityDescription, ...] = (
    OceanPulseLockEntityDescription(
        key="doors_lock",
        name="Door locks",
        icon="mdi:car-door-lock",
        state_key="LOCK_STATUS",
        lock_command="PKC_LOCK",
        unlock_command="PKC_UNLOCK",
        is_locked_fn=lambda value: str(value).lower() == "locked",
    ),
)

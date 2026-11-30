"""Set up the dashboard without asking for vehicle credentials or pairing."""
from __future__ import annotations

from typing import Any
import voluptuous as vol
from homeassistant import config_entries
from homeassistant.config_entries import ConfigFlowResult
from .const import DOMAIN

class ConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """One dashboard resource registration, independent of vehicle pairing."""
    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Confirm local dashboard setup; store no credentials."""
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return self.async_create_entry(title="Ocean Control Centre", data={})
        return self.async_show_form(step_id="user", data_schema=vol.Schema({}))

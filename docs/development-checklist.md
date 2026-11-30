# Independent b8 test package

- Temporary branch test/ocean-control-centre-isolated in the existing jdebardi/homeassistant-ocean_pulse fork. No new repository.
- Only custom_components/ocean_control_centre is shipped. No ocean_pulse backend, pairing client, cloud credentials or coordinator is included. The existing integration continues to own all pairing, polling, vehicle entities and supported actions.
- Config flow is an empty local confirmation, saves empty entry data, and allows one setup entry. Separate static/resource URL is /ocean_control_centre/ocean-control-centre.js.
- Local 24 frontend unit tests, 8 Python setup/registration/isolation tests and the desktop/tablet/mobile browser suite passed. ZIP path and checksum checks confirm no existing Ocean Pulse component can be overwritten.
- Home Assistant Marketplace source resolves the integration folder and manifest for the selected uninstalled repository version before its ownership check. Real UI confirmation for b8 remains to be checked after publishing.
- Existing main, feature branch and live HA pairing are untouched. The conflicting b7 install dialog was cancelled; no install or restart has been performed.
- After user testing and approval, transfer dashboard fixes to the upstream-ready feature branch and omit this temporary wrapper and publishing setup from the upstream PR.

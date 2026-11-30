# Ocean Control Centre — v1.2.6b1

First full-package test prerelease on the jdebardi fork. Includes the locally bundled 3D dashboard, vehicle controls, visual climate/security panels, energy history, native HA map support and automatic dashboard resource registration.

## Install through HACS

1. Back up Home Assistant. If switching from the upstream repository, use this fork as the replacement source for the existing OceanPulse integration; do not attempt to run both copies. Keep the existing HA integration/device configuration.
2. Add https://github.com/jdebardi/homeassistant-ocean_pulse as an Integration custom repository in HACS.
3. Enable beta/prerelease versions in HACS and download v1.2.6b1. Restart Home Assistant.
4. Remove any previous standalone /local/ocean-control-centre/ocean-control-centre.js resource before loading the packaged card.
5. In storage-managed dashboards, check Resources for /ocean_pulse_frontend/ocean-control-centre.js (JavaScript module), which should be registered automatically. Refresh the browser and add the Ocean Control Centre card. Select your existing vehicle, disable demo mode and initially leave remote controls disabled.

Registration adds a resource, not a dashboard. YAML-managed resources require a manual entry. All appearance options are available in the card editor. Real remote commands require confirmation once controls are enabled.

## Acceptance and rollback

This is a prerelease for real HA acceptance. Automated tests cover synthetic HA states and browser behavior; automatic registration and real telemetry still need checking on the installed HA version. Check existing entity values, history, the map, themes and resource registration.

To roll back, restore the backup or reinstall the previous integration version from its original source and restart HA. Remove the packaged dashboard resource if leaving this test version.

The integration ZIP is a complete manual-install alternative. The standalone ZIP is for frontend-only testing; HACS installs the integration directly from this release tag, including all bundled assets.

# Ocean Control Centre — v1.2.6b7

Full-package test prerelease on the jdebardi fork. Includes the locally bundled 3D dashboard, vehicle controls, visual climate/security panels, energy history, native HA map support and automatic dashboard resource registration.

## Changes in this prerelease

- Compact battery summary with visual lock, sleep and charging indicators. All three indicators jump to their relevant cards; charging opens Energy.
- Live up/down arrows in the bottom-right corner of each card save ordering in the current browser. The graphical editor still sets shared dashboard order; Location appears before Journeys by default.
- Energy graphs appear before the text measurements.
- Security uses a static top-down shot of the actual 3D model. Paint/wheels match the selected appearance when the renderer is available; a bundled still is used otherwise. Surrounding status indicators carry the live door/boot/lock state.

## Install through HACS

1. Back up Home Assistant. If switching from the upstream repository, use this fork as the replacement source for the existing OceanPulse integration; do not attempt to run both copies. Keep the existing HA integration/device configuration.
2. Add https://github.com/jdebardi/homeassistant-ocean_pulse as an Integration custom repository in HACS.
3. Enable beta/prerelease versions in HACS and download v1.2.6b7. Restart Home Assistant.
4. Remove any previous standalone /local/ocean-control-centre/ocean-control-centre.js resource before loading the packaged card.
5. In storage-managed dashboards, check Resources for /ocean_pulse_frontend/ocean-control-centre.js (JavaScript module), which should be registered automatically. Refresh the browser and add the Ocean Control Centre card. Select your existing vehicle, disable demo mode and initially leave remote controls disabled.

Registration adds a resource, not a dashboard. YAML-managed resources require a manual entry. All appearance options are available in the card editor. Real remote commands require confirmation once controls are enabled.

## Acceptance and rollback

This is a prerelease for real HA acceptance. Automated tests cover synthetic HA states and browser behavior; automatic registration and real telemetry still need checking on the installed HA version. Check existing entity values, history, the map, themes and resource registration.

To roll back, restore the backup or reinstall the previous integration version from its original source and restart HA. Remove the packaged dashboard resource if leaving this test version.

The integration ZIP is a complete manual-install alternative. The standalone ZIP is for frontend-only testing; HACS installs the integration directly from this release tag, including all bundled assets.

The standalone demo has an HA layout preview at `demo.html?ha=1`, which replaces demo settings with a settings cog to demonstrate the same custom editor used in HA, while clearly marking synthetic data. The HA installation has no Demo settings button.

- Model visual feedback begins immediately when a lock/unlock request is confirmed: two flashes for unlocking, one for locking. The action, summary lock indicator and Security readout show Locking… or Unlocking… and spin for up to 60 seconds, clearing on fresh target-state telemetry, failure or timeout. The underlying reported state is not changed optimistically. No vehicle hazard command is sent. The HA layout preview simulates a short telemetry delay to demonstrate the pending state.

- Boot/trunk requests show Opening… or Closing… with pending icons until fresh target-state telemetry, failure or a 60-second timeout. Unknown starting states use Activating… rather than guessing direction.
- Terminology follows the HA profile language: English (en) and US English (en-US) use Trunk; British English (en-GB) uses Boot. Action labels, confirmations and Security labels use the same wording.

- HA layout preview removes the redundant top banner and places the settings cog beside the connection pill. The banner and preview editor shortcut are standalone preview features, not extra HA dashboard chrome.

- Added a Home/Away/Unknown summary icon from the existing device tracker state, linking to the Location section. Named zones outside Home count as Away; unavailable tracker states remain Unknown. Jumping to a hidden Location section reveals it without enabling external map tiles automatically.

- Front seat buttons and climate indicators follow driving position consistently: RHD passenger left/driver right, LHD driver left/passenger right. On phones the two seat controls stay together on one row.

- Climate On/Off/Unknown joins the compact summary indicators and navigates to the Climate card. Five indicators fit alongside battery percentage, with tighter spacing on narrow phones.

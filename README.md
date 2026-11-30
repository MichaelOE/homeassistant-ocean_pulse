# Ocean Pulse — Fisker Ocean integration and dashboard

Home Assistant integration for Fisker Ocean vehicles using the Ocean Pulse aftermarket device (formerly My Fisker). It provides vehicle sensors, location and supported remote commands, plus the **Ocean Control Centre** dashboard.

## Target

The project provides sensor data and controls for **Fisker Ocean** vehicles through the **Ocean Pulse** device for use in Home Assistant.

## Method
The integration polls the cloud service at regular intervals for updated values.

## Features
- **Sensors** – all values exposed by the cloud API are available as sensors in Home Assistant
- **Device tracker** – the vehicle location is exposed as a `device_tracker`
- **Controls** – buttons for sending commands to the vehicle (see below)

### Sensors

<img width="407" height="2005" alt="billede" src="https://github.com/user-attachments/assets/8f5a139c-fca7-48b6-aed6-e25a328edf83" />

### Controls

<img width="405" height="539" alt="billede" src="https://github.com/user-attachments/assets/bd02a748-f56b-4316-8cc5-be098a625fe3" />


## Ocean Control Centre

Setup adds an **Ocean** dashboard to the Home Assistant sidebar with a full-width card already configured for live telemetry. It uses the integration's existing vehicle connection: no second account, pairing or polling loop is needed.

- **Vehicle overview:** locally bundled interactive 3D model, battery/range, and visual lock, sleep, charging, home/away and climate indicators. Select an indicator to jump to its detailed card. Drag to rotate; pinch to zoom. Wheel scrolling moves the page.
- **Quick controls:** climate preconditioning, lock/unlock, boot/trunk, supported front-seat heating and steering-wheel heating. Commands and confirmation prompts are enabled by default. The approval dialog offers “Don’t show this again” for this card/browser; use **Confirm vehicle commands** in card settings to suppress or restore prompts. Lock/boot controls show pending states until fresh vehicle telemetry confirms the result or the wait times out. Hazard feedback starts when the command is submitted.
- **Energy:** Recorder graphs for charge level, charging/discharging power and battery energy. Each graph has its own panel, numbered scale, units, timestamps and latest/minimum/maximum values. Missing readings remain gaps.
- **Security:** a static top-down vehicle image with visual door, boot and lock status. Unknown telemetry is shown as unknown.
- **Climate:** visual cabin layout, seat heat waves, steering heat, temperatures, fan, recirculation, A/C and defrost indicators. Driver/passenger placement follows the selected driving position.
- **Location:** embedded Home Assistant map. Showing the map is remembered per browser/dashboard/vehicle; the marker uses a car symbol and the full vehicle name. Telemetry updates preserve the live map, camera and page scroll position.
- **Layout and appearance:** independent desktop card columns, a single mobile column, configurable order, discreet live reorder arrows, paint/wheels and RHD/LHD settings. The card follows Home Assistant's light/dark theme and English Boot/Trunk terminology.

The cog beside the connection pill opens Home Assistant's card editor for administrators on editable dashboards. Existing card settings and dashboard edits are preserved on restart. The integration does not recreate a dashboard you deliberately deleted or overwrite another dashboard at the same address.

## Installation and setup

Install **Ocean Pulse** through Home Assistant Marketplace or HACS. If it is not listed, add `https://github.com/MichaelOE/homeassistant-ocean_pulse` as an Integration custom repository.

1. Install the integration and restart Home Assistant.
2. For a **new installation**, open **Settings → Devices & services → Add integration → Ocean Pulse**. In the [Pulse dashboard](https://www.oceanlinkpulse.com), choose **Pair a phone → Create pairing code**. Enter that code, your vehicle VIN and the alias used for entity names.
3. For an **existing Ocean Pulse installation**, keep its configured entry and pairing; an update does not require pairing again.
4. Refresh the browser and open **Ocean** in the sidebar. If you have several vehicles, select one in the card or its editor. Review RHD/LHD and appearance settings using the cog.

The dashboard reads existing HA entities and calls their existing supported services. The backend continues polling the cloud service at its configured intervals. Recorder must be enabled and recording the energy entities to populate history. A new installation may need time to collect history.

### Manual dashboard fallback

Storage-managed resources are registered automatically at `/ocean_pulse_frontend/ocean-control-centre.js`. YAML-managed resources require this module in your existing resource list:

```yaml
lovelace:
  resources:
    - url: /ocean_pulse_frontend/ocean-control-centre.js
      type: module
```

If your HA version does not support automatic dashboard creation, add an editable dashboard with a panel view and this card:

```yaml
type: custom:ocean-control-centre
demo: false
remote_controls: true
enable_3d: true
```

Avoid loading a second copy of the card from `/local/…` or another resource URL. For theme selection, open your HA profile and choose light, dark or automatic in the Theme controls.

## Supported remote actions

| Control | Integration support |
|---|---|
| Lock/unlock | Existing door command buttons |
| Boot/trunk | Existing activation button; the next label follows reported opening state |
| Climate preconditioning | 15-minute start and off commands |
| Front seats | Existing Medium/off commands; all reported Low/Medium/High levels are displayed |
| Steering heat | Existing heating switch |
## Installation

The dashboard exposes commands the integration actually supports. It does not invent other climate durations or seat commands. Telemetry feedback may arrive after the command has been submitted. After a successful command, HA polls every 10 seconds for 120 seconds, then resumes the normal running/parked interval. Further commands restart that window. Lock/boot confirmation can wait up to 150 seconds; the car’s own cloud-check schedule is unchanged.

## Development and releases

## Installation and setup

Install **Ocean Pulse** through Home Assistant Marketplace or HACS. If it is not listed, add `https://github.com/MichaelOE/homeassistant-ocean_pulse` as an Integration custom repository.

1. Install the integration and restart Home Assistant.
2. For a **new installation**, open **Settings → Devices & services → Add integration → Ocean Pulse**. In the [Pulse dashboard](https://www.oceanlinkpulse.com), choose **Pair a phone → Create pairing code**. Enter that code, your vehicle VIN and the alias used for entity names.
3. For an **existing Ocean Pulse installation**, keep its configured entry and pairing; an update does not require pairing again.
4. Refresh the browser and open **Ocean** in the sidebar. If you have several vehicles, select one in the card or its editor. Review RHD/LHD and appearance settings using the cog.

The dashboard reads existing HA entities and calls their existing supported services. The backend continues polling the cloud service at its configured intervals. Recorder must be enabled and recording the energy entities to populate history. A new installation may need time to collect history.

## Ocean Control Centre

Setup adds an **Ocean** dashboard to the Home Assistant sidebar with a full-width card already configured for live telemetry. It uses the integration's existing vehicle connection: no second account, pairing or polling loop is needed.

- **Vehicle overview:** locally bundled interactive 3D model, battery/range, and visual lock, sleep, charging, home/away and climate indicators. Select an indicator to jump to its detailed card. Drag to rotate; pinch to zoom. Wheel scrolling moves the page.
- **Quick controls:** climate preconditioning, lock/unlock, boot/trunk, supported front-seat heating and steering-wheel heating. Commands and confirmation prompts are enabled by default. The approval dialog offers “Don’t show this again” for this card/browser; use **Confirm vehicle commands** in card settings to suppress or restore prompts. Lock/boot controls show pending states until fresh vehicle telemetry confirms the result or the wait times out. Hazard feedback starts when the command is submitted.
- **Energy:** Recorder graphs for charge level, charging/discharging power and battery energy. Each graph has its own panel, numbered scale, units, timestamps and latest/minimum/maximum values. Missing readings remain gaps.
- **Security:** a static top-down vehicle image with visual door, boot and lock status. Unknown telemetry is shown as unknown.
- **Climate:** visual cabin layout, seat heat waves, steering heat, temperatures, fan, recirculation, A/C and defrost indicators. Driver/passenger placement follows the selected driving position.
- **Location:** embedded Home Assistant map. Showing the map is remembered per browser/dashboard/vehicle; the marker uses a car symbol and the full vehicle name. Telemetry updates preserve the live map, camera and page scroll position.
- **Layout and appearance:** independent desktop card columns, a single mobile column, configurable order, discreet live reorder arrows, paint/wheels and RHD/LHD settings. The card follows Home Assistant's light/dark theme and English Boot/Trunk terminology.

The cog beside the connection pill opens Home Assistant's card editor for administrators on editable dashboards. Existing card settings and dashboard edits are preserved on restart. The integration does not recreate a dashboard you deliberately deleted or overwrite another dashboard at the same address.

### Manual dashboard fallback

Storage-managed resources are registered automatically at `/ocean_pulse_frontend/ocean-control-centre.js`. YAML-managed resources require this module in your existing resource list:

```yaml
lovelace:
  resources:
    - url: /ocean_pulse_frontend/ocean-control-centre.js
      type: module
```

If your HA version does not support automatic dashboard creation, add an editable dashboard with a panel view and this card:

```yaml
type: custom:ocean-control-centre
demo: false
remote_controls: true
enable_3d: true
```

Avoid loading a second copy of the card from `/local/…` or another resource URL. For theme selection, open your HA profile and choose light, dark or automatic in the Theme controls.

## Supported remote actions

| Control | Integration support |
|---|---|
| Lock/unlock | Existing door command buttons |
| Boot/trunk | Existing activation button; the next label follows reported opening state |
| Climate preconditioning | 15-minute start and off commands |
| Front seats | Existing Medium/off commands; all reported Low/Medium/High levels are displayed |
| Steering heat | Existing heating switch |

The dashboard exposes commands the integration actually supports. It does not invent other climate durations or seat commands. Telemetry feedback may arrive after the command has been submitted. After a successful command, HA polls every 10 seconds for 120 seconds, then resumes the normal running/parked interval. Further commands restart that window. Lock/boot confirmation can wait up to 150 seconds; the car’s own cloud-check schedule is unchanged.

## Development and releases

The standalone preview uses synthetic data and cannot send real vehicle commands:

```sh
npm ci
npm test
python3 -m unittest discover -s tests -p 'test_*.py'
python3 -m http.server 8766 --bind 127.0.0.1 --directory custom_components/ocean_pulse/frontend
# Open http://127.0.0.1:8766/demo.html?ha=1
# In another terminal, after npx playwright install chromium:
npm run test:browser
```

See the [release and maintainer guide](docs/releasing.md), [dashboard architecture](docs/ocean-control-centre.md), [testing guide](docs/ocean-control-centre-testing.md) and [AI contributor instructions](AGENTS.md). GitHub Actions validates, builds and packages the integration and standalone preview before publishing a new manifest version from main. Prerelease versions remain prereleases.

Model and renderer assets are bundled locally. Preserve [NOTICE](NOTICE), [LICENSE](LICENSE) and the [asset licences and sources](custom_components/ocean_pulse/frontend/ASSET-NOTICES.md).

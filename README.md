# Ocean Pulse — Fisker Ocean integration and dashboard

Home Assistant integration for Fisker Ocean vehicles using the Ocean Pulse aftermarket device. It provides vehicle sensors, location and supported remote commands, plus the **Ocean Control Centre** dashboard.

## Target

The project provides sensor data and controls for **Fisker Ocean** vehicles through the **Ocean Pulse** device for use in Home Assistant.

## Method
The integration polls the cloud service at regular intervals for updated values.

## Features
- **Sensors** – all values exposed by the cloud API are available as sensors in Home Assistant
- **Device tracker** – the vehicle location is exposed as a `device_tracker`
- **Controls** – buttons for sending commands to the vehicle (see below)

### Sensors
<img width="406" height="2095" alt="billede" src="https://github.com/user-attachments/assets/55f0757d-274d-4204-8fd9-f77bc96a4306" />


### Controls

<img width="405" height="539" alt="billede" src="https://github.com/user-attachments/assets/bd02a748-f56b-4316-8cc5-be098a625fe3" />


## Ocean Control Centre

Setup adds an **Ocean** dashboard to the Home Assistant sidebar with a full-width card already configured for live telemetry. It uses the integration's existing vehicle connection: no second account, pairing or polling loop is needed.

- **Vehicle overview:** locally bundled v3.1.0 interactive 3D model (ready for seven window positions when the integration exposes them), battery/range, and visual lock, sleep, charging, home/away and climate indicators. Select an indicator to jump to its detailed card. Drag to rotate; pinch to zoom. Wheel scrolling moves the page.
- **Quick controls:** climate preconditioning, lock/unlock, boot/trunk, all four heated seats and steering-wheel heating. Climate is one status/control tile in both quick access and the cabin card: tap while off to choose a run time, or tap while on to stop. The last duration is offered first (15 minutes initially). Full-size seat icon tiles open direct Off/Low/Medium/High choices; lit waves show the reported level. Climate/heating and vehicle access have separate compact groups. Commands and confirmation prompts are enabled by default. The approval dialog offers “Don’t show this again” for this card/browser; use **Confirm vehicle commands** in card settings to suppress or restore prompts. Every command control spins and shows a pending state until fresh vehicle telemetry confirms the result or the 150-second wait times out. Seat and wheel confirmation uses vehicle-reported attributes rather than optimistic HA values. Commands use the existing coordinator’s bounded 10-second polling window; concurrent commands keep polling until their confirmations arrive or the window expires. Hazard feedback starts when the command is submitted.
- **Energy:** Recorder graphs for charge level, charging/discharging power and battery energy. Each graph has its own panel, numbered scale, units, timestamps and latest/minimum/maximum values. Missing readings remain gaps.
- **Security:** a static top-down vehicle image with visual door, boot and lock status. Unknown telemetry is shown as unknown.
- **Climate:** visual cabin layout with direct A/C, Auto, Sync, recirculation and max-defrost toggles, a fan icon that opens its supported speed choices, and matching driver/passenger setpoint layouts with one shared Set action (passenger adjustment stays hidden until a writable entity is available). Temperature limits/steps and fan options come from HA. Commands wait for vehicle feedback; measured cabin temperature stays separate from the setpoint. Driver/passenger placement follows the selected driving position. Older integration versions retain their available readouts.
- **Journeys:** distance, speed and efficiency use HA’s configured distance units (km, km/h and km/kWh, or mi, mph and mi/kWh), with numbers formatted in HA’s selected language. Sensor values and stored history retain their original units. Current and previous-trip sensors retain the last valid reading through missing data and restore it after HA restarts. Retained readings are marked **Last known**, including for users of other HA dashboards or automations. Sensors without any saved history remain unavailable until a trip is reported.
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
| --- | --- |
| Lock/unlock | Native door lock entity |
| Boot/trunk | Activation button; the next label follows reported opening state |
| Climate preconditioning | Duration selector using the options exposed by the integration; initially 15 minutes, then the last selected duration |
| All four seats | Supported Off/High/Medium/Low levels, with lit waves showing reported heat |
| Steering heat | Native heating switch |

The dashboard resolves the selected vehicle’s existing entities and services. Every command waits for fresh reported feedback or a 150-second timeout. Successful commands start an extendable 120-second window of 10-second HA polling; one command’s confirmation does not end another’s window. The car’s own cloud-check schedule is unchanged.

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

## Model release review

Before working on the dashboard, check [Model releases to review](docs/model-release-review.md). GitHub updates this list daily with newer model releases, their notes and review decisions. This tracks releases without automatically upgrading the bundled model.

Road-distance display defaults to miles, mph and mi/kWh when HA’s country is GB, preserving metric temperature and other units. Elsewhere Automatic follows HA’s distance units. The card’s **Distance units** setting can explicitly choose Miles or Kilometres. Range, odometer and trip readings share the same preference; source entities and Recorder history are unchanged.

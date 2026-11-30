# Ocean Control Centre

b11 fixes map interactions being interrupted by telemetry updates. The live map and dashboard remain attached while readings update, preserving your scroll position and map camera.

b10 adds a live settings cog, clearer energy graph axes/legends, a remembered vehicle map with its full car name, and independent desktop card columns. Remote commands default to enabled and still require confirmation.

b9 introduced a complete **Ocean** dashboard in the Home Assistant sidebar, with the live Ocean Control Centre card already installed in a full-width view.

A separate Home Assistant dashboard integration for an **existing Ocean Pulse installation**. Install this alongside Ocean Pulse: it does not replace `custom_components/ocean_pulse`, create another vehicle pairing, redeem pairing codes, store cloud credentials or start another polling loop.

The dashboard reads the states already exposed by Ocean Pulse. Optional remote actions use its existing HA buttons/switches and require confirmation. Controls are enabled by default and each vehicle command asks for confirmation.

## Fresh install through Marketplace

1. Leave your existing Ocean Pulse integration installed and paired.
2. In **Settings → Marketplace → Add from link**, add `https://github.com/jdebardi/homeassistant-ocean_pulse`.
3. In your fork’s existing Marketplace entry, use **Menu → Include pre-releases**, then **Menu → Install another version → Version** and select `v1.2.6b11`. This tag comes from the temporary `test/ocean-control-centre-isolated` branch and changes only the test package’s domain. The original main and feature branches are unchanged. The selected package is named Ocean Control Centre; stop if the dialog still reports an `ocean_pulse` ownership conflict.
4. Install and restart Home Assistant.
5. In **Settings → Devices & services → Add integration**, choose **Ocean Control Centre** and confirm. This setup asks for no pairing code, VIN or cloud account.
6. Refresh the browser and open **Ocean** in the sidebar. The complete dashboard and module resource are created automatically; the card discovers your existing Ocean Pulse vehicle. Demo mode is off; remote commands are enabled with confirmation. Use the card editor to select a vehicle if you have more than one.

**Updating from b8–b10:** install b11 and restart Home Assistant. Your existing Ocean Control Centre setup creates the dashboard automatically; there is no need to remove or add the integration again.

The dashboard is a normal editable Home Assistant dashboard. Your changes survive restarts; an intentionally deleted dashboard stays deleted. An occupied dashboard address is left alone and a free address is used. Automatic creation uses HA’s existing dashboard collection and falls back to manual setup if a future HA version changes that interface. On those versions, add a dashboard and use the card configuration below.

For HACS, add this repository as an **Integration** custom repository. The only integration folder is `custom_components/ocean_control_centre`. Its domain differs from Ocean Pulse, so Marketplace ownership does not collide.

YAML-managed resources require a manual entry:

```yaml
lovelace:
  resources:
    - url: /ocean_control_centre/ocean-control-centre.js
      type: module
```

Keep your existing entries. Do not also load a previous `/local/ocean-control-centre/…` or `/ocean_pulse_frontend/…` copy of this card.

The fallback manual card configuration is:

```yaml
type: custom:ocean-control-centre
demo: false
remote_controls: true
enable_3d: true
```

## Features

Locally bundled 3D model and renderer; compact battery/status shortcuts; visual Security and Climate; recorded energy graphs; native HA map; configurable card order; RHD/LHD seat placement; supported confirmed vehicle actions with pending feedback; and HA English Boot/Trunk terminology. Paint, wheels and appearance are editable in the card editor.

The card follows your HA theme: open your profile and use the Theme card to choose light/dark. The cog next to the connection pill opens HA’s card editor for administrators on editable dashboards. Existing explicit remote-controls settings are preserved; if b9 created your card with controls off, enable them once using this cog and save. Map opt-in is remembered per browser, dashboard and vehicle. Its marker shows a car symbol and the full vehicle name instead of tracker initials.

Vehicle pairing and telemetry remain owned by the existing Ocean Pulse integration. This package has no backend API client and requires no new car authentication.

## Removal

Remove the Ocean dashboard (and any other Ocean Control Centre cards) and its module resource, remove its independent HA config entry, then uninstall **Ocean Control Centre** from Marketplace. Leave **Ocean Pulse** installed. The separate package has no vehicle pairing to delete and does not implement any removal operation against Ocean Pulse.

## Preview and development

`frontend/demo.html` uses synthetic data only. `demo.html?ha=1` provides the HA-style layout preview. No real vehicle connection exists in either standalone preview.

```sh
npm ci
npm test
python3 -m unittest discover -s tests -p 'test_*.py'
python3 -m http.server 8766 --bind 127.0.0.1 --directory custom_components/ocean_control_centre/frontend
# A second terminal, after installing Playwright Chromium:
npm run test:browser
```

A reproducible local renderer/model build is in `scripts/build-ocean-frontend.sh`. Model, Three.js and ISO-symbol sources/licences are bundled under `frontend/`; preserve all notices. See [NOTICE](NOTICE), [LICENSE](LICENSE) and [asset notices](custom_components/ocean_control_centre/frontend/ASSET-NOTICES.md).

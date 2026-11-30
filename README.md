# Ocean Control Centre

A separate Home Assistant dashboard integration for an **existing Ocean Pulse installation**. Install this alongside Ocean Pulse: it does not replace `custom_components/ocean_pulse`, create another vehicle pairing, redeem pairing codes, store cloud credentials or start another polling loop.

The dashboard reads the states already exposed by Ocean Pulse. Optional remote actions use its existing HA buttons/switches and require confirmation. Controls are disabled by default.

## Fresh install through Marketplace

1. Leave your existing Ocean Pulse integration installed and paired.
2. In **Settings → Marketplace → Add from link**, add `https://github.com/jdebardi/homeassistant-ocean_pulse`.
3. In your fork’s existing Marketplace entry, use **Menu → Include pre-releases**, then **Menu → Install another version → Version** and select `v1.2.6b8`. This tag comes from the temporary `test/ocean-control-centre-isolated` branch and changes only the test package’s domain. The original main and feature branches are unchanged. The selected package is named Ocean Control Centre; stop if the dialog still reports an `ocean_pulse` ownership conflict.
4. Install and restart Home Assistant.
5. In **Settings → Devices & services → Add integration**, choose **Ocean Control Centre** and confirm. This setup asks for no pairing code, VIN or cloud account.
6. In storage-managed dashboards, the module resource `/ocean_control_centre/ocean-control-centre.js` is registered automatically. Refresh the browser, add the **Ocean Control Centre** card and select your existing vehicle. Disable demo mode and initially leave remote commands disabled.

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
remote_controls: false
enable_3d: true
```

## Features

Locally bundled 3D model and renderer; compact battery/status shortcuts; visual Security and Climate; recorded energy graphs; native HA map; configurable card order; RHD/LHD seat placement; supported confirmed vehicle actions with pending feedback; and HA English Boot/Trunk terminology. Paint, wheels and appearance are editable in the card editor.

Vehicle pairing and telemetry remain owned by the existing Ocean Pulse integration. This package has no backend API client and requires no new car authentication.

## Removal

Remove the Ocean Control Centre card and its module resource, remove its independent HA config entry, then uninstall **Ocean Control Centre** from Marketplace. Leave **Ocean Pulse** installed. The separate package has no vehicle pairing to delete and does not implement any removal operation against Ocean Pulse.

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

# Ocean Control Centre — installation and acceptance

This is an optional development frontend bundled with OceanPulse. The existing integration and its polling are preserved. Start with the standalone preview; approve it before replacing an existing installation.

## Standalone preview — no Home Assistant changes

Extract `ocean-control-centre-standalone.zip`. Serve its `ocean-control-centre` directory on localhost with any static web server, then open `demo.html`. For example, from that directory:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Open http://127.0.0.1:8765/demo.html. A web server is needed for JavaScript modules and automatic GLB loading; double-clicking the HTML file is not supported. The complete preview is local, including Three.js and the checksum-verified model. Configuration, paint, all six wheels, RHD/LHD, light/dark, synthetic opening states and simulated remote controls work without any vehicle connection. The map is illustrative, and history is generated synthetic data.

## Frontend-only Home Assistant test — after visual approval

This route keeps the working OceanPulse integration installed. Copy the whole `ocean-control-centre` frontend directory into `/config/www/ocean-control-centre/`. Restart HA if this is the first `www` directory. In Settings → Dashboards → Resources (advanced mode may be needed), add:

- URL: `/local/ocean-control-centre/ocean-control-centre.js`
- Type: JavaScript module

Create a separate dashboard, add the Ocean Control Centre card, and use its graphical editor to select the vehicle. Turn demo mode off and leave remote controls off. This uses only the original integration's existing HA states, Recorder history and native map. Enabling the map is a separate deliberate click; map tiles use HA's provider and may require internet access. Missing Recorder data or GPS has an explicit empty state.

If the visual card picker is unavailable, the equivalent card configuration is:

```yaml
type: custom:ocean-control-centre
demo: false
remote_controls: false
enable_3d: true
```

All appearance and history/location options are then editable graphically. When more than one vehicle exists, choose one on the card or in its editor. Units follow existing HA entity states. Missing/disabled entities are shown as unavailable; remote controls are offered only for registered supported buttons/switches.

## Integrated development package — after frontend acceptance

Back up HA. The integration ZIP contains `custom_components/ocean_pulse/`; copy that directory over the integration's existing directory and restart HA. Do this only at the integrated-test gate. The card resource is added automatically in supported storage-mode Lovelace installations, without creating or replacing dashboards. YAML resource collections remain manually managed.

If automatic registration is unavailable, add `/ocean_pulse_frontend/ocean-control-centre.js` as a JavaScript module. For YAML resources:

```yaml
lovelace:
  resources:
    - url: /ocean_pulse_frontend/ocean-control-centre.js
      type: module
```

Keep existing resource entries. Use either the frontend-only URL or the integrated URL, not duplicate registrations of the same card. Hard-refresh the browser after updates. The shipped component includes built assets, so the integration's existing HACS source/release distribution includes everything without an additional frontend dependency. Development Actions produce complete ZIPs rather than a public release. A production release through the existing main-branch workflow remains subject to product approval.

## Removal and rollback

Remove the card from the test dashboard, then remove its resource entry. For a frontend-only test, delete `/config/www/ocean-control-centre/`; the existing OceanPulse integration is unaffected. For an integrated test, restore the backed-up OceanPulse component or redownload the approved version through HACS and restart HA. Remove the integrated resource URL if leaving the test version. Automatic registration does not delete or rewrite user dashboards/resources on unload. No changes to the original vehicle account are made by installing the frontend.

## Acceptance matrix and honest verification limits

Automated unit and Chromium checks cover mapping, unknown telemetry, command confirmation/cancellation/failure, duplicate prevention, demo service isolation, history gaps, stale/missing GPS, RHD/LHD, actual GLB transforms, wheel families, asset fallback, light/dark and desktop/tablet/mobile emulation. Synthetic HA mocks cover Recorder calls and native map creation; no real vehicle commands are used.

Local HA acceptance must still verify actual registry permissions, the configured unit system/theme, Recorder retention, native map loading, auto-registration on the installed version and lifecycle. Compare reported doors/locks and freshness with original entities. Unknown telemetry never proves a safe state; the 3D model may retain a previous opening pose. Physical device performance and real touch behavior need target-device testing. Only enable remote commands after separate acceptance; every real command requires confirmation, and submitted commands require telemetry confirmation.

## Rebuild and reproduce

With Node 22+, Python 3 and network access:

```sh
bash scripts/build-ocean-frontend.sh
npm test
python3 -m unittest discover -s tests -p 'test_*.py'
npx playwright install --with-deps chromium
python3 -m http.server 8765 --bind 127.0.0.1 --directory custom_components/ocean_pulse/frontend
# In a second terminal:
npm run test:browser
python3 scripts/package-ocean-frontend.py
```

Runtime assets are local. Network access is needed only for dependency installation and the pinned model download during rebuilding. Model changes must pass checksum/contract review, preserve all supplied notices and be reviewed visually. See `ocean-control-centre-checklist.md` for outstanding gates and decisions.

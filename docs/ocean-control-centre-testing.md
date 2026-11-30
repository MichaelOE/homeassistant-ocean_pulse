# Ocean Control Centre — prototype installation and acceptance

Development branch only. Back up Home Assistant first. Do not replace a running integration with an untested branch without a recovery plan.

## Preview without replacing the integration

Copy frontend/ocean-control-centre.js into /config/www/ocean-control-centre/ from the feature branch. Add /local/ocean-control-centre/ocean-control-centre.js as a JavaScript module in Settings > Dashboards > Resources (advanced mode may be required). Create a new dashboard and add Ocean Control Centre. Start in demo mode with remote controls disabled. For 3D, run bash scripts/build-ocean-frontend.sh in a checkout with Node/npm/curl and network access; copy the generated ocean-renderer.js and ocean-lite.glb and asset notices to the same directory. Enable 3D in the editor.

## Integrated installation (after validation)

The branch registers /ocean_pulse_frontend/ocean-control-centre.js as a static URL. Add this as a Lovelace module resource manually; no existing dashboards are overwritten. Build the frontend assets before packaging. Automatic Lovelace resource insertion is intentionally deferred until its compatibility is validated.

## Acceptance matrix

- Demo mode: enable controls and press each; confirm no HA service call occurs.
- One and multiple vehicles, renamed entities, unavailable data, disabled entities, unknown button timestamps, no available device.
- Lock on = unlocked; missing lock state must not become locked. Compare all four doors and hatch with HA states. Confirm binary open poses are illustrative, not measured angles.
- Six wheel presets; fourteen paint presets and custom colour; check rendering on mobile and desktop.
- WebGL unavailable, failed asset download, context loss, resize, navigation and return; verify fallback.
- Verify HA history via native more-info dialog. Location detail uses HA's native tracker dialog; verify on target HA.
- Remote commands off by default; mock service calls and failure paths before enabling actual controls. Test cancellation, missing targets, device switching and duplicate clicks. No live commands during visual tests.
- Confirm no extra OceanPulse polling, no public network requests at runtime, and no changes to original dashboards.
- Check original integration setup/unload and HA logs. Verify mobile and desktop performance separately.

No target HA runtime or WebGL device has yet been tested.

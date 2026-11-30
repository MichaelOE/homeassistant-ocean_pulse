# Dashboard installation, testing and migration

## Integrated package

The integrated package is the original Ocean Pulse component (`ocean_pulse`) plus the dashboard. Update an existing paired installation through its owning repository; keep its HA config entry. After restart, UI setup registers `/ocean_pulse_frontend/ocean-control-centre.js` and creates an editable Ocean dashboard/card. No second integration or pairing is required. Fresh installations follow README's normal Ocean Pulse pairing flow.

The `ocean_control_centre` component in historical b8–b11 fork releases was temporary parallel test packaging. b12 is a different domain and cannot be installed as an update into that test repository entry. Keep the paired Ocean Pulse entry and credentials. Remove only the independent test package/config entry and old resource after preserving any card settings you want to copy; then update the original integration through its owning repository when the upstream integrated release is available. Do not uninstall a paired backend to bypass Marketplace directory ownership. Existing test dashboards are not silently overwritten; remove them yourself if no longer needed, or retain them while the new dashboard takes a free URL suffix. Load just one copy of the card module.

## Synthetic development checks

Serve `custom_components/ocean_pulse/frontend` on 127.0.0.1:8766. `demo.html` includes simulation tools; `demo.html?ha=1` shows the HA layout. They use synthetic telemetry only. npm test runs frontend unit checks; Python unittest discovery covers setup, registration and dashboard preservation; npm run test:browser exercises desktop/tablet/mobile visuals, controls and map lifecycle/scroll with stand-ins. No browser stand-in substitutes for testing a newly installed release in real HA.

## HA acceptance

After updating/restarting and refreshing cached frontend files, verify:

- Existing paired Ocean Pulse devices/entities still work, without entering a new pairing code.
- Ocean dashboard is created once; edits and intentional deletion persist, unrelated dashboards remain unchanged and occupied URLs are retained.
- Cog opens the correct native editor, saves only that card, and respects HA admin/editable-dashboard restrictions.
- Live readings and Recorder history populate; absent data remains unknown or a graph gap.
- Map opt-in survives refresh; pan/zoom/marker interaction remains stable through several telemetry updates without scrolling the page to the top.
- Cards stack independently on desktop, in configured order on mobile; reorder controls, RHD/LHD seats and light/dark themes work.
- Real remote commands are tested only with the vehicle owner's explicit approval and a safe context. Confirm cancellation sends nothing; each accepted action sends once; pending feedback ends on fresh telemetry or timeout. Synthetic tests alone do not prove real-car acceptance.

## Removal

To hide the dashboard, remove its native dashboard/card and module resource as desired. Removing a dashboard does not unpair the car. Uninstalling the full Ocean Pulse integration is separate and may remove paired configuration; do not do that merely to remove its dashboard.

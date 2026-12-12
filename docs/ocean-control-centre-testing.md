# Dashboard installation, testing and migration

## Integrated package

The integrated package is the original Ocean Pulse component (`ocean_pulse`) plus the dashboard. Update an existing paired installation through its owning repository; keep its HA config entry. After restart, UI setup registers `/ocean_pulse_frontend/ocean-control-centre.js` and creates an editable Ocean dashboard/card. No second integration or pairing is required. Fresh installations follow README's normal Ocean Pulse pairing flow.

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
- Climate duration survives card reload and telemetry updates, defaults to 15 minutes, and falls back if an option is removed. All four seats cycle through only offered levels; RHD swaps the front seats only.
- Trip sensors retain native values/units through missing payloads, failed polls and HA restart; last_known identifies retained data. A fresh zero replaces old data; sensors with no history remain unavailable.
- With previously saved trip readings, restart while authentication is rejected. Trip sensors restore with last_known: true, live readings/controls stay unavailable, and HA still shows its reauthentication prompt. Complete reauthentication through the existing entry and confirm a successful refresh replaces retained trips. Do not remove the paired integration. Non-authentication startup failures should still use normal setup retries.
- Every comfort command spins while awaiting feedback. Optimistic select/switch writes do not end the pending state; actual reported values do. Check per-command duplicate prevention, failure/timeout cleanup, concurrent command polling and vehicle/config cleanup.
- Front/rear defrost remains centred for clickable live entity readouts, including on mobile.
- Real remote commands are tested only with the vehicle owner's explicit approval and a safe context. Confirm cancellation sends nothing; each accepted action sends once; pending feedback ends on fresh telemetry or timeout. Synthetic tests alone do not prove real-car acceptance.

## Removal

To hide the dashboard, remove its native dashboard/card and module resource as desired. Removing a dashboard does not unpair the car. Uninstalling the full Ocean Pulse integration is separate and may remove paired configuration; do not do that merely to remove its dashboard.

The v3.1.0 window adapter is tested at closed, half and fully lowered positions with both translation and morph weights, independent panes, open doors/hatch, retained unknown input, and neutral security snapshots. Window motion in these tests is synthetic; the current integration has no window status/control binding.

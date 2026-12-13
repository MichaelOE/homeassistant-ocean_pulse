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
- Climate duration survives card reload and telemetry updates, defaults to 15 minutes, and falls back if an option is removed. All four seat dropdowns offer only supported levels; RHD swaps the front seats only.
- Trip sensors retain native values/units through missing payloads, failed polls and HA restart; last_known identifies retained data. A fresh zero replaces old data; sensors with no history remain unavailable.
- With previously saved trip readings, restart while authentication is rejected. Trip sensors restore with last_known: true, live readings/controls stay unavailable, and HA still shows its reauthentication prompt. Complete reauthentication through the existing entry and confirm a successful refresh replaces retained trips. Do not remove the paired integration. Non-authentication startup failures should still use normal setup retries.
- Every comfort command spins while awaiting feedback. Optimistic select/switch writes do not end the pending state; actual reported values do. Check per-command duplicate prevention, failure/timeout cleanup, concurrent command polling and vehicle/config cleanup.
- Front/rear defrost remains centred for clickable live entity readouts, including on mobile.
- Real remote commands are tested only with the vehicle owner's explicit approval and a safe context. Confirm cancellation sends nothing; each accepted action sends once; pending feedback ends on fresh telemetry or timeout. Synthetic tests alone do not prove real-car acceptance.

## Removal

To hide the dashboard, remove its native dashboard/card and module resource as desired. Removing a dashboard does not unpair the car. Uninstalling the full Ocean Pulse integration is separate and may remove paired configuration; do not do that merely to remove its dashboard.

The v3.1.0 window adapter is tested at closed, half and fully lowered positions with both translation and morph weights, independent panes, open doors/hatch, retained unknown input, and neutral security snapshots. Window motion in these tests is synthetic; the current integration has no window status/control binding.

For the 1.5.0 cabin controls, verify A/C, Auto, Sync, recirculation and max defrost target the selected vehicle, fan options match HA, and driver temperature honours HA’s displayed unit and min/max/step (including Fahrenheit). Several −/+ adjustments send nothing until Set. Cancel approval, change vehicle/limits while approving, and check no stale request is sent. An optimistic state change must keep the spinner; a fresh vehicle-reported value clears only that command. Test disabled/unavailable controls, older-version readout fallback, light/dark, RHD/LHD and mobile layouts.

In Journeys, mix km and mi distance entities plus km/h, mph and km/kWh readings, then switch HA’s distance system. All distance-bearing fields should follow the selected system exactly once, while energy/durations/timestamps and Last known stay intact. Check numeric punctuation in HA’s selected language. The dashboard does not change the entities’ configured units or history.

Check that starting climate from either icon tile offers the remembered duration first, and that confirmed On becomes a direct Stop control in both locations. No separate duration field should be visible. Select Low directly on each cabin seat dropdown: exactly one command should be sent, both seat views should stay disabled during optimistic updates, and fresh confirmation should update both selected values and illuminate one wave. Repeat from quick access and with unsupported/unavailable options; cancelled approvals must send nothing.

Verify full-size seat/fan icon hit targets open their native choices with keyboard and pointer input, without visible dropdown fields. Heat waves follow reported levels and the fan badge shows reported speed. Cancel a confirmation, then choose the same level/speed/time again; exactly one accepted command should be sent.

Adjust the driver temperature up and back to the reported value: the shared Set button must disappear without sending. Measure the fan/rear-seat and setpoint positions before editing, with Set visible, after reverting and while awaiting feedback; geometry must stay unchanged. Passenger −/+ controls must retain their layout space but stay completely hidden on 1.5.0. Test Fahrenheit rounding and an explicitly provided writable passenger number fixture separately; no passenger command may be inferred from a sensor alone.

Road-distance display defaults to miles, mph and mi/kWh when HA’s country is GB, preserving metric temperature and other units. Elsewhere Automatic follows HA’s distance units. The card’s **Distance units** setting can explicitly choose Miles or Kilometres. Range, odometer and trip readings share the same preference; source entities and Recorder history are unchanged.

Frontend module registration updates the existing resource in place using the installed integration version; styles inherit the same cache version. Reload the browser after upgrading/restarting HA. Unrelated resources are preserved; YAML-managed resources remain manually managed.

# Ocean Control Centre development checklist

Branch: `feature/ocean-control-centre`. Product approval precedes installation on the owner's existing Home Assistant. No merge to main or upstream submission is authorized yet.

## Implemented and locally checked

- [x] Inspected inherited Actions run 46335665926: build, assets and browser smoke tests passed; validation run 46335665918: HACS and Hassfest passed.
- [x] Responsive vehicle overview, security, energy, climate, journeys, location and diagnostics.
- [x] Embedded Recorder battery percentage, charge power, discharge power and reported battery energy graphs; 6h/24h/7d windows, empty/error states, unavailable gaps and bounded SVG paths.
- [x] Device/entity registry discovery; exact unique-key and device mapping; multiple vehicle selection; renamed, disabled, missing and ambiguous entities.
- [x] Native HA map embedded after an explicit click; stale and unavailable location handling; last_captured used for position age. No invented GPS timestamp.
- [x] RHD/LHD cabin layout with four seat heaters and steering heating, supported remote commands only.
- [x] Actual v3.0.0 lite GLB, original checksum, geometry, pivot hierarchy, paint material and six wheel presets.
- [x] Four doors, boot and handles animated from available binary telemetry; unknowns never labelled locked/closed. Last known 3D pose retained when telemetry disappears, with an explicit caveat.
- [x] Renderer binding API also supports lights, yaw, steering, speed with stale cutoff, roof and shared solar texture; these are not inferred from absent OceanPulse signals.
- [x] Keyboard orbit/zoom/reset, reduced motion, capped DPR/30fps, offscreen/background pause, teardown and 2D fallback.
- [x] Dark and light desktop/tablet/mobile layouts visually reviewed in Chromium at 1440, 768 and 390 CSS pixels. These are emulations, not physical-device benchmarks.
- [x] Standalone demo has paint/wheel/editor controls, theme switch, synthetic history/map, opening simulation and simulated remote actions; service isolation checked.
- [x] Storage-mode automatic module registration after HA startup, loading existing resources before adding; duplicate prevention; YAML/manual fallback.
- [x] Locked build/browser dependencies, local runtime assets, full model/Three.js/software notices, built assets committed for HACS source distribution.
- [x] Self-contained integration and standalone ZIP packaging with SHA-256 checksums.
- [x] Unit tests cover mapping, malformed telemetry, command confirmation/cancellation/failure/duplicates, location, history request isolation/gaps, registration compatibility and preserved resources.
- [x] Browser tests exercise actual model transforms, wheels, responsive layouts, themes, demo isolation, asset failure, synthetic HA registries/history/map and mock command confirmation.

## Delivery verification

- [ ] Verify Actions for the final implementation commit (development package and HACS/Hassfest jobs).
- [ ] Copy final successful package/screenshot artifacts to the user-facing outputs and record run IDs in the delivery message.

## Product-owner and installation gates

- [ ] Owner visual approval of standalone preview.
- [ ] Local Home Assistant acceptance: real entity discovery and HA-configured units/themes, Recorder retention/permissions and native map-card loading/provider, automatic registration on the installed HA version.
- [ ] Frontend-only installation against Darth with remote commands disabled; compare real telemetry with original entity dialogs.
- [ ] Physical phone/tablet and low-power device performance, touch scrolling and lifecycle checks.
- [ ] Integrated HACS installation/unload/restart check after frontend approval.
- [ ] Product approval for merge to main and upstream submission. No upstream PR created.

## Technical decisions and remaining limits

Use existing HA states, service calls and Recorder REST history; no OceanPulse polling changes or vehicle wake-ups. History refreshes at most once per five minutes while HA supplies state updates, or deliberately on a period change. No background timer polls the vehicle. Unit strings and timestamps use HA state metadata and locale; current-trip raw attributes retain their supplied units.

All commands use the existing button or explicit switch on/off service. Button timestamps can legitimately be `unknown`; unavailable buttons and ambiguous targets are disabled. A submitted service call does not prove physical completion. No commands retry automatically.

Map JavaScript comes from the installed HA frontend, not a new CDN or HACS card. Showing the map opts into that frontend's tile-provider network behavior. The standalone map is explicitly illustrative. A synthetic native map stand-in validates embedding, selection and privacy gating; real HA map tiles and permissions require the owner's local instance.

Native storage resource APIs differ by HA release. Registration is optional and guarded, defers until startup, preserves existing versioned registrations and never edits YAML. Failure leaves manual registration available. Registration mocks do not substitute for testing the installed HA version.

The 3D adapter offers model contract inputs beyond those exposed by OceanPulse. Production only maps doors, boot, handles, paint and wheels. Lamps, wheel motion, roof and solar remain at their model/default presentation until real supported signals exist; no actuator controls are invented.

No real VINs, telemetry, credentials or locations are included in fixtures. The demo's numeric data, 0/0 map test position and fake device identities are synthetic. No real vehicle commands have been sent.

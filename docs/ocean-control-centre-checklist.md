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

- [x] Verified development build [46337283286](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46337283286) on implementation 68acbea; unit tests, browser checks and both packages passed. HACS/Hassfest [46337283295](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46337283295) passed. Tested runtime assets committed by Actions as a34cca1.
- [x] Downloaded the successful CI package and screenshot artifacts, verified their SHA-256 digests and ZIP integrity, extracted the exact CI packages to outputs and visually inspected desktop/tablet/mobile screenshots. Interactive preview opened locally for product approval.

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

Additional local checks passed for all fourteen paint presets through the graphical editor, F7 wheel selection, reduced-motion animation, renderer disposal/reconnect and actual WebGL context loss with schematic fallback. These checks supplement the committed browser suite.

The first new build (46337179818) failed because Playwright 1.58.2 does not support the new ubuntu-latest (26.04) dependency installation. Pinning the development job to supported Ubuntu 24.04 resolved it. No application test failed in that run.

## Product review iteration — accessible controls

- Demo settings, theme and synthetic telemetry moved into one compact popover.
- Vehicle actions appear directly below the vehicle name. Climate, locks, steering heating and front seat heating select their next action from reported telemetry. Unknown locks/climate retain explicit choices.
- Seat heating displays three reported intensity bars. Existing integration buttons support Medium/Off only; no new vehicle commands or low/high setpoints were invented.
- Focus is retained across dynamic action changes; HA telemetry updates the controls while a button has focus.
- Added tests for action polarity, unknown state, front seat and steering toggles, mobile first-viewport accessibility and live telemetry refresh.
- Initial control iteration passed local browser tests and Actions development build 46338412720, plus HACS/Hassfest 46338412730.
- Follow-up: summary battery/range/charging shortcuts focus and scroll to Energy; locks to Security; connectivity/sleep to Diagnostics. Keyboard focus and reduced motion are respected.
- Boot activation uses the existing integration button; its action label follows reported open/closed telemetry. Synthetic activation toggles the demo in both directions. Unknown boot state is labelled Activate boot.
- Matching local SVG icons and one uniform button grid across climate, lock, boot, both front seats and steering heating; equal dimensions checked at desktop/tablet/mobile widths.
- Ordinary wheel input scrolls the dashboard instead of zooming. Trackpad Ctrl+wheel pinch and touchscreen pinch remain available, plus accessible keyboard zoom. Middle-button dolly is disabled. Caption now says pinch to zoom.
- Combined interaction revision passed Actions build 46339577073 and validation 46339577085. The subsequent visual revision below includes and rechecks these interactions.

## Visual Climate and Security panels

- Climate is an integrated cabin illustration with positioned driver/passenger setpoints, seat heat waves, a steering heater, front/rear defrost, airflow, recirculation, cabin/outside temperatures and HVAC status. The previous repeated metric list is removed.
- Security is a vehicle diagram with positioned individual door status, lock indicator and boot readout. Missing telemetry is explicitly Unknown and stays grey; status readouts open the corresponding HA entity details.
- Boot action/status artwork now uses a side view with a raised tailgate.
- HVAC symbols use familiar automotive conventions: fan, snowflake, thermometer, recirculation, heated seat/steering wheel, curved windscreen defrost and rectangular rear-window defrost. Reference terminology: [ISO 2575](https://www.iso.org/standard/68409.html) and [ISO 7000](https://www.iso.org/standard/78717.html). The initial UI symbols were independently drawn; the later symbol refinement below records the sourced defrost vectors. No application conformance certification is claimed.
- Verified implementation 012e84b: [development build 46340793439](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46340793439) passed all unit/browser/build/packaging steps; [validation 46340793503](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46340793503) passed HACS and Hassfest. Fifteen frontend unit tests and four registration tests pass. Desktop/tablet/mobile browser tests cover the visual panels, unknowns, navigation, dynamic actions, button dimensions/icons and wheel-versus-pinch behavior.

Downloaded the exact successful visual-revision CI packages and screenshots, verified both artifact SHA-256 digests and inner ZIP checksums/integrity, and updated the output packages and local extracted preview. Local emulated two-finger touchscreen pinch also passed; this is not a physical-device benchmark. The working integration is untouched and no real vehicle command was sent.

Final screenshot QA refinement: corrected heated-seat icon colour specificity so only reported active heaters use the warm colour, in both themes. Screenshot capture now waits for a fresh visible vehicle frame after page navigation and records separate light-theme vehicle images. Verified implementation 43c4853: [build 46341377515](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46341377515) passed unit tests, browser checks, build and packaging. [Validation 46341377561](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46341377561) passed HACS and Hassfest. Final artifact digests and ZIP integrity were checked; corrected CI light-theme vehicle images were visually inspected. Updated exact CI ZIPs and screenshots are in outputs.

## Cabin symbol refinement

- Cabin temperature moved inside the cabin diagram; outside temperature is centred above.
- Recirculation now has a clearer side-view cabin and loop arrow.
- Replaced approximate defrost drawings with Mrmw's CC0 vectorizations of ISO 7000-0635A and 0636A. Original assets, source links and notices are bundled locally; reference corner marks are omitted from the UI without changing glyph geometry.
- Seat heat intensity is shown by 1/2/3 lit wavy lines instead of separate bars, in the cabin and top control buttons. Active seat frames and steering heating glow amber. The lock control shows current-state green/red/unknown colouring independently of its next-action label.
- Verified implementation 50d0378: [development build 46343227468](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46343227468) passed unit tests, browser checks, build and packaging. [Validation 46343227461](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46343227461) passed HACS and Hassfest. Seat wave counts/colours, active steering heating, current lock colours, temperature placement and sourced defrost assets are covered by the browser checks. Exact CI artifact digests, package checksums and ZIP integrity were verified; mobile light-theme screenshot was visually reviewed. Updated packages, screenshots and extracted preview are in outputs.

## Central cabin layout

- Cabin temperature now sits between fan speed and recirculation, with A/C and Auto inside the same central cabin area. Master climate status sits beside outside temperature above the vehicle.
- Verified implementation ceed88e: [development build 46344218892](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46344218892) passed all checks and packaging; [validation 46344218883](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46344218883) passed HACS and Hassfest. Local browser checks passed at desktop, tablet and mobile sizes, and the mobile light-theme layout was visually inspected. Exact CI artifact digests, package checksums and ZIP integrity were verified; output packages, screenshots and extracted preview are updated.

## Compact summary, ordering and Security still

- Battery percentage and visual lock/sleep/charging indicators share a row, with accessible navigation to Security, Diagnostics and Energy. Missing states remain explicit unknowns.
- Card ordering is configurable through editor move-up/down buttons or card_order YAML. Default Location precedes Journeys; partial/duplicate/unknown entries are normalized.
- Energy graphs precede text metrics. Security uses an attributed top-down GLB still, matching appearance when the live renderer is available; the bundled still works without WebGL. The image is static and opening states remain in surrounding indicators.
- Local 17 frontend unit tests and desktop/tablet/mobile browser checks passed. New browser assertions cover editor reorder events, default order, same-row summary, graph-before-details layout and decoded portrait model image with no extra animation canvas. [CI build 46346994215](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46346994215) and [validation 46346994142](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46346994142) passed. v1.2.6b2 was published; release digests, ZIP checksums and manifest version were verified. Additional local mobile review verified paint-specific stills and fallback without 3D.

## Live reorder controls

- Up/down arrows at each section’s bottom-right reorder visible sections immediately. Boundary buttons are disabled. Layout is saved locally per browser/dashboard/configured vehicle/editor order, with session behavior if storage is unavailable. Shared order remains configurable in the HA editor.
- HA layout preview hides standalone demo settings and preserves a synthetic-data label. No real vehicle commands or HA instance changes were made.
- Local live reorder persistence/browser checks passed at desktop/tablet/mobile sizes; 18 frontend unit tests passed. Reorder controls are compact 24px arrows positioned in the existing card corner. The HA layout preview exposes the actual custom card editor through a settings cog, with simulation controls hidden. [Build 46348225861](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46348225861) and [validation 46348225854](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46348225854) passed and v1.2.6b3 was published.

- Model visual feedback: confirmed known-state unlock transitions flash both indicator materials twice; locking flashes once. Initial/unknown states do not trigger feedback, and no vehicle hazard command is sent.

## Immediate lock feedback

- Lock/unlock effects now begin on the confirmed request, before awaiting service or telemetry, rather than replaying on the later state change. The three lock readouts spin and show Locking…/Unlocking… while awaiting fresh target-state telemetry, with a 60-second limit. Failure/cancellation/lifecycle paths clear pending state; timeout does not change reported state.
- Twenty frontend unit tests pass, including pre-response feedback, target-state acknowledgement, failure/cancellation and deterministic timeout behavior. Browser checks cover exact flash counts, pending indicators and acknowledgement. The b4 browser build caught duplicate pending controls when the starting lock state was unknown. The pending path now renders only the requested lock action; no b4 release was published. Included in the following b5 revision.

## Boot confirmation and English terminology

- Boot requests now have immediate pending labels/icons, a 60-second timeout, fresh target-state acknowledgement, failure cleanup and lifecycle cleanup. Unknown starting state uses Activating… without inventing opening direction.
- All visible boot action/status wording follows HA locale language: en/en-US Trunk, en-GB Boot. The synthetic preview defaults to en-GB and supports demo_language for variant checks.
- 22 frontend unit tests pass, covering boot target-state acknowledgement, unknowns, timeout and language variants. Browser checks verify both opening and closing pending states, US Trunk labels and lock acknowledgement. [Build 46349370827](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46349370827) and [validation 46349370877](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46349370877) passed. The follow-up header refinement is recorded below.

## HA preview header refinement

- Removed the redundant HA-layout banner from the standalone HA preview. The settings cog now occupies a slotted header position beside the connection pill; that preview shortcut is not added to the actual HA dashboard editor. The ordinary synthetic demo retains its safety label.
- Focused phone/tablet/desktop header checks verify no horizontal overflow, cog adjacency, centred pill content and hidden banner. Combined verification is recorded in the final b7 result below.

- Added a Home/Away/Unknown summary icon from the existing device tracker state, linking to the Location section. Named zones outside Home count as Away; unavailable tracker states remain Unknown. Jumping to a hidden Location section reveals it without enabling external map tiles automatically.

## RHD/LHD seat control placement

- Top seat controls now follow the same RHD/LHD ordering as climate indicators. On phones, the seat controls are explicitly paired on one row, with boot/steering occupying the preceding row. Browser checks cover both driving positions at all three viewport widths. Combined verification is recorded in the final b7 result below.

- Climate On/Off/Unknown joins the compact summary indicators and navigates to the Climate card. Five indicators fit alongside battery percentage, with tighter spacing on narrow phones.

## Final verified b7 prerelease

[Build 46350660566](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46350660566) passed all 24 frontend unit tests, registration tests, browser checks, build, packaging and publication. [Validation 46350660619](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46350660619) passed HACS and Hassfest. [v1.2.6b7](https://github.com/jdebardi/homeassistant-ocean_pulse/releases/tag/v1.2.6b7) is published from 007370c with complete integration/standalone ZIPs and checksums. Release asset digests, inner checksums, ZIP integrity and manifest version were verified. Exact final CI screenshots and packages are saved in outputs. Local browser checks also passed all interactions, and focused header/summary fit checks passed at 320/390/768/1440px. Real HA installation and vehicle commands remain user acceptance work; this development session made no real HA or vehicle changes.

## HACS fork release selection

HACS showed only c67cff1 from unchanged main because this fork initially contained only prereleases. The current HACS download dialog hides version selection for commit-only repositories. Published original v1.2.5 as a normal release at unchanged c67cff1, leaving main and the b7 prerelease unchanged. [Publication run 46351657613](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46351657613) and [validation 46351657519](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46351657519) passed. The normal release is verified non-draft/non-prerelease, pointing at c67cff1. Users should Update information, Redownload, expand Need a different version?, then choose Release v1.2.6b7. Custom repository registration is sufficient; inclusion in the HACS directory is unnecessary. See hacs-fork-installation.md.

## Verified Marketplace install route

The user’s screenshot and Safari UI showed native Home Assistant Marketplace (/marketplace/repository/1477223966), not the HACS download dialog used by the earlier instructions. Its default Install confirmation has no version selector. Verified Menu → Install another version → Version; the list contains v1.2.6b7 and the other prereleases. Selected b7 and verified the confirmation explicitly says v1.2.6b7. Install was not pressed and no HA installation or restart was performed. Updated hacs-fork-installation.md to distinguish both UI routes.

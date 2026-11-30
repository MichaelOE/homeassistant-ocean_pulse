# Independent b11 test package

- Temporary branch `test/ocean-control-centre-isolated` in the existing `jdebardi/homeassistant-ocean_pulse` fork. No new repository; main and the original feature branch are unchanged.
- Only `custom_components/ocean_control_centre` is shipped. No Ocean Pulse backend, pairing client, cloud credentials or coordinator. Existing Ocean Pulse owns pairing, polling, vehicle entities and actions.
- Automatic native storage dashboard: sidebar title Ocean, full-width live card, demo off, remote controls enabled with per-action confirmation. Card resource registration precedes dashboard creation.
- Uses HA's existing live dashboard collection, never a second storage writer. Unsupported versions log a manual-setup fallback. No existing dashboard content is overwritten.
- Config entry remembers only its own dashboard identity. Repeated and concurrent setup preserve edits; intentional deletion stays deleted; occupied URLs use a suffix. b8 upgrades create the dashboard on restart without re-adding the integration.
- Local validation: 24 frontend unit tests and 18 Python setup/registration/isolation/dashboard tests. CI also runs HACS, Hassfest, full browser checks and release packaging.
- b8 publication and Marketplace preflight previously passed; its separate domain removed the old ownership conflict. b9 uses the same domain.
- No live installation, restart, vehicle pairing or remote command was performed as part of this release work. Actual HA dashboard setup awaits user installation/testing.
- After user testing and approval, transfer dashboard changes to the upstream-ready feature branch and omit the temporary isolated wrapper/publishing setup. Do not merge or submit that PR before approval.

## Verified b9 publication

[CI run 46355429241](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46355429241) passed HACS, Hassfest, 24 frontend unit tests, 18 Python tests, browser checks and packaging. [v1.2.6b9](https://github.com/jdebardi/homeassistant-ocean_pulse/releases/tag/v1.2.6b9) is published from ab3f4d8. Exact release asset digests, SHA256SUMS, archive integrity, isolated domain/version and included dashboard module were verified. ZIP SHA256: 804f20da2c33cd568c2f930d32d289b95f886063a8666bad441f3ec05e088454.

The user reported a Marketplace domain-change warning while b9 was still building. Observed b8 installed and configured under ocean_control_centre, despite the old Ocean Pulse repository display name. Selected Menu → Install another version → v1.2.6b9; the dialog now offers Update from b8 to b9 with no domain warning displayed. Update was not pressed; actual install-time validation and native dashboard creation await user testing. Keep MichaelOE Ocean Pulse installed and paired. Do not select b7 or older packages that contain the original backend domain.


## b10 changes

Live cog dispatches HA’s native ll-edit-card event at the containing card’s exact path; the HA editor owns saving and permissions. Unsupported or ambiguous layouts fall back to native dashboard editing without writing configuration. Remote controls default true for new cards/dashboards; explicit existing false settings remain respected.

Recorder charts have numbered scales, units, first/last timestamps, a series key, latest/minimum/maximum values and unavailable-data gaps. Map opt-in persists locally per dashboard/vehicle and its native name label shows a car symbol plus the full vehicle name. Desktop cards retain configured DOM order and span natural height in independent columns; ResizeObserver tracks resizing and async content. Mobile uses one column.

[b10 validation/publication run 46357583159](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46357583159) passed HACS, Hassfest, 24 frontend unit tests, 18 Python tests and the expanded desktop/tablet/mobile browser suite. Focused live-card browser checks also passed for the native cog event/path, map preference after rebuild, full vehicle label and vehicle switching. Earlier b10 run 46357209812 was correctly blocked by a test fixture that forgot to reselect one of two simulated vehicles; corrected before publication.

[v1.2.6b10](https://github.com/jdebardi/homeassistant-ocean_pulse/releases/tag/v1.2.6b10) is published from ccf312f. Release asset digests, inner SHA256SUMS, archive integrity, manifest domain/version and byte-identical final frontend sources were checked. ZIP SHA256: af319a3e514c809cba305182508c8f849f1b0c07806c1a216196f9bbabf44e02.

Each energy graph now encloses its own title, scale, time labels and legend in a bordered panel. The open preview was switched to http://127.0.0.1:8766/demo.html?ha=1 and refreshed after this change; four bordered graph panels were observed. Saved preview files and independent package outputs were updated. No b10 update, HA restart or real vehicle command was performed. Native HA editor integration is checked against current frontend source and a synthetic browser stand-in; actual installed b10 use awaits the user's test.

## b11 map interaction fix

Telemetry previously replaced the entire card DOM and reattached the native map. The replacement could also collapse measured masonry rows and clamp the document scroll. Updates now reconcile existing DOM, retain live map/renderer subtrees and measured row spans, and only attach a map when needed. Reused controls receive one current event handler.

Focused browser regression checks repeated six HA updates and explicit redraws after a simulated map pan: no map mount/unmount, same map and outer card, retained camera state and scroll position, and fresh telemetry. Existing settings and confirmed commands are also checked for duplicate handlers. [b11 run 46358553271](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46358553271) passed HACS, Hassfest, 24 frontend tests, 18 Python tests and the complete desktop/tablet/mobile browser suite. A negative control loaded b10 into the same regression scenario and correctly failed on map reconnects; b11 passed map lifecycle, camera, scroll and fresh-telemetry checks.

[v1.2.6b11](https://github.com/jdebardi/homeassistant-ocean_pulse/releases/tag/v1.2.6b11) was published from e9c58d1. Release asset digests, checksum, archive integrity, separate manifest domain/version and byte-identical frontend source were verified. ZIP SHA256: c3213db487729f7122e9483af715720fd0d85aaeeccf4c6555c2d40e42963121. The open local preview was refreshed, and saved preview/package outputs updated. No live HA update, restart or real vehicle command was performed; installed HA testing remains with the user.

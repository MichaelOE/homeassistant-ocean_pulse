# Independent b9 test package

- Temporary branch `test/ocean-control-centre-isolated` in the existing `jdebardi/homeassistant-ocean_pulse` fork. No new repository; main and the original feature branch are unchanged.
- Only `custom_components/ocean_control_centre` is shipped. No Ocean Pulse backend, pairing client, cloud credentials or coordinator. Existing Ocean Pulse owns pairing, polling, vehicle entities and actions.
- Automatic native storage dashboard: sidebar title Ocean, full-width live card, demo and remote controls off. Card resource registration precedes dashboard creation.
- Uses HA's existing live dashboard collection, never a second storage writer. Unsupported versions log a manual-setup fallback. No existing dashboard content is overwritten.
- Config entry remembers only its own dashboard identity. Repeated and concurrent setup preserve edits; intentional deletion stays deleted; occupied URLs use a suffix. b8 upgrades create the dashboard on restart without re-adding the integration.
- Local validation: 24 frontend unit tests and 18 Python setup/registration/isolation/dashboard tests. CI also runs HACS, Hassfest, full browser checks and release packaging.
- b8 publication and Marketplace preflight previously passed; its separate domain removed the old ownership conflict. b9 uses the same domain.
- No live installation, restart, vehicle pairing or remote command was performed as part of this release work. Actual HA dashboard setup awaits user installation/testing.
- After user testing and approval, transfer dashboard changes to the upstream-ready feature branch and omit the temporary isolated wrapper/publishing setup. Do not merge or submit that PR before approval.

Publication checks pending the b9 CI run and release asset verification.

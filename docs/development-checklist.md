# Independent b8 test package

- Temporary branch test/ocean-control-centre-isolated in the existing jdebardi/homeassistant-ocean_pulse fork. No new repository.
- Only custom_components/ocean_control_centre is shipped. No ocean_pulse backend, pairing client, cloud credentials or coordinator is included. The existing integration continues to own all pairing, polling, vehicle entities and supported actions.
- Config flow is an empty local confirmation, saves empty entry data, and allows one setup entry. Separate static/resource URL is /ocean_control_centre/ocean-control-centre.js.
- Local 24 frontend unit tests, 8 Python setup/registration/isolation tests and the desktop/tablet/mobile browser suite passed. ZIP path and checksum checks confirm no existing Ocean Pulse component can be overwritten.
- Home Assistant Marketplace source resolves the integration folder and manifest for the selected uninstalled repository version before its ownership check. Real UI confirmation for b8 remains to be checked after publishing.
- Existing main, feature branch and live HA pairing are untouched. The conflicting b7 install dialog was cancelled; no install or restart has been performed.
- After user testing and approval, transfer dashboard fixes to the upstream-ready feature branch and omit this temporary wrapper and publishing setup from the upstream PR.

## Verified b8 publication and Marketplace preflight

[Validation/build/publication run 46353561672](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46353561672) passed HACS, Hassfest, 24 frontend unit tests, 8 Python setup/registration/isolation tests and all browser checks. [v1.2.6b8](https://github.com/jdebardi/homeassistant-ocean_pulse/releases/tag/v1.2.6b8) is published from 4baa8b4 with the separate-domain ZIP and SHA256SUMS. Release asset digests, inner checksums and archive integrity were checked. ZIP contains ocean_control_centre only, with no ocean_pulse backend or pairing client.

Refreshed the user’s existing uninstalled fork entry in Marketplace and opened its b8 confirmation. Verified v1.2.6b8 is selected and the old ocean_pulse directory ownership conflict is absent. The entry may retain its old Ocean Pulse display name from repository metadata, but b8’s component manifest is Ocean Control Centre under ocean_control_centre. Install was not pressed; no installation, restart or pairing action was performed.

Verified original main remains c67cff1 and original feature/ocean-control-centre remains 0729ff5. The separate test branch alone was changed. After installation/restart, add the Ocean Control Centre integration and confirm its empty setup form; then add its dashboard card, disable demo mode and select the existing Ocean Pulse vehicle. No new vehicle pairing is required.

# Ocean Control Centre — development specification

Optional Lovelace card bundled with Ocean Pulse. No third-party frontend dependencies, direct OceanPulse API calls, polling changes or automatic vehicle commands.

## Architecture
- First prototype is a standalone web component under custom_components/ocean_pulse/frontend.
- Resolve entities by device registry membership, integration platform and stable unique-ID suffix (domain + description key). Never infer a command target from a friendly name. Keep VINs and locations out of logs and demo fixtures.
- Register static assets and the Lovelace resource once per HA instance in a later integration step, with a manual resource installation fallback. Do not replace user dashboards or modify existing config entries.
- Device selector, appearance, RHD/LHD, colour and remote control preference in a graphical card editor.
- Render actual HA units and unavailable states. Treat lock binary sensor on as unlocked; off as locked only when available.
- Call existing HA button.press or explicit switch.turn_on/off, with confirmation and error feedback. Never retry automatically; a successful service call is not confirmation of physical state.
- Demo mode uses synthetic telemetry and never calls a service.

## Delivery
1. Standalone responsive card with overview, security, climate, energy, trip and diagnostics.
2. Original vehicle artwork, state overlays, HA history/map integration and accessibility.
3. Resource registration and graphical editor; verify on supported HA versions.
4. Test renamed entities, multiple vehicles, missing entities, unavailable telemetry, permission errors, demo isolation, mobile/desktop, light/dark. Mock all commands before live tests.
5. Documentation and upstream review.

No real vehicle identifiers, coordinates, credentials or user telemetry may be committed. No upstream PR until prototype has been reviewed.

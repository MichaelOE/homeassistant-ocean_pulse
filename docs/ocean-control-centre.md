# Ocean Control Centre

An optional vehicle dashboard distributed with OceanPulse: an interactive local 3D model, battery/range and status overview, supported security controls, recorded energy graphs, RHD/LHD climate cabin, journey metrics, vehicle location and diagnostics.

Add it as a Lovelace card using the graphical editor. 3D is enabled by default; remote controls are disabled by default. Fourteen paint presets, custom colours, six wheel presets, driving position, vehicle selection, history visibility/period and location visibility can be configured without YAML.

The frontend uses existing HA entity states, exact device-registry membership and unique-ID keys, existing button/switch services and Recorder history. No direct OceanPulse API calls, additional polling or extra HACS frontend cards. Model assets and Three.js are bundled locally. Missing telemetry is unknown, not a closed/locked state. Real commands require confirmation and never retry automatically. Demonstration mode cannot call a real service.

Read [installation and acceptance](ocean-control-centre-testing.md) for standalone, frontend-only and integrated installation, manual resource fallback, removal and rollback. The [development checklist](ocean-control-centre-checklist.md) records implementation, validation, decisions and outstanding approval gates.

Card order is adjustable with move-up/down buttons in the graphical editor. The default is Energy, Security, Climate, Location, Journeys, Diagnostics. YAML uses `card_order: [energy, security, climate, location, journeys, diagnostics]`; omitted cards are appended once and unknown entries are ignored. Location visibility is controlled separately. Energy graphs precede sensor details. Summary lock/sleep/charging icons navigate to Security/Diagnostics/Energy. Security uses a static top-down model still rather than another interactive renderer; surrounding indicators show opening status.

Each live section has up/down arrows in its bottom-right corner. These save a local browser layout for the dashboard path, configured vehicle/name and editor card order. Other browsers keep the shared editor order. Changing the shared editor order starts a new local preference. Hidden Location is excluded from moves. If browser storage is blocked, reordering still works for the current card session. The standalone `demo.html?ha=1` view hides demo-only settings while retaining a synthetic-data label. Its Edit card button opens the same custom card editor used in HA. Its Edit card button opens the same custom card editor used in HA.

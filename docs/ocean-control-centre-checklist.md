# Integrated dashboard handoff checklist

- b11 frontend, map lifecycle fix and browser regression suite transferred into original ocean_pulse component.
- No temporary ocean_control_centre component, empty pairing flow or independent package publisher included.
- Backend pairing/polling/token/entity code preserved; __init__ adds optional UI setup/unload lifecycle hooks, manifest adds Lovelace dependency/version.
- Native editable dashboard/resource setup copied from tested wrapper and adapted to original domain/route. Config metadata merges existing pairing data.
- README, architecture, migration/testing, release guide, b12 release notes and AGENTS.md describe the integrated package. README excludes beta chronology and fork-specific installation instructions.
- One generic Actions workflow gates release publication on HACS, Hassfest, frontend/Python/browser checks and both distributions. No fork guard, hard-coded beta, PAT or vehicle credential.
- Local checks: 24 frontend unit tests and 15 Python UI tests passed. Integrated candidate Actions run [46359974660](https://github.com/jdebardi/homeassistant-ocean_pulse/actions/runs/46359974660) passed HACS, Hassfest, reproducible asset comparison, full browser checks and packaging. Original backend files were compared with upstream c67cff1 and verified unchanged except optional UI lifecycle hooks and manifest dependencies/version. Main publication is gated on the same checks.
- Live HA integrated-package migration and real-car commands have not been tested or performed by this handoff. Keep paired Ocean Pulse installed. Upstream PR submission remains a separate maintainer/user action.

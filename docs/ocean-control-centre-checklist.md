# Dashboard maintainer checklist

- Distribution includes the original ocean_pulse component, dashboard frontend, native UI setup modules and locally bundled licensed assets.
- Preserve backend pairing, token rotation, polling and entity/service identities when changing dashboard setup.
- Register the card resource before creating the native editable dashboard. Merge UI metadata with existing config entry data; preserve edits, deletion and occupied URLs.
- Keep README focused on product behaviour and installation. Keep architecture, testing, releasing and AGENTS.md instructions aligned with the implementation.
- One generic Actions workflow gates publication on HACS, Hassfest, reproducible asset comparison, frontend/Python/browser checks and both distributions. Keep versions in the manifest and publication write permission confined to the trusted main release job.
- Run frontend unit tests and Python UI tests; inspect full browser checks for desktop/tablet/mobile, map lifecycle/camera/scroll preservation and confirmed command behaviour. Test with synthetic data by default.
- Check release archive integrity, manifest/domain, local model/renderer, licences and SHA256SUMS.
- Complete installed-HA acceptance separately from synthetic browser testing. Keep existing paired configuration and obtain explicit approval before any real vehicle command.

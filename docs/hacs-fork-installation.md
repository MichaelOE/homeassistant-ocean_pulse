# Selecting the test prerelease in HACS

Add https://github.com/jdebardi/homeassistant-ocean_pulse as a custom repository of type Integration. No HACS directory registration is required.

If HACS shows c67cff1, it is offering the unchanged main branch, which does not contain Ocean Control Centre. A fork containing only prereleases can be classified as commit-only and hide the version selector in the HACS download dialog.

The original unchanged main code is now published separately as the normal v1.2.5 release to enable version selection. This is the previous integration, not the dashboard test version.

1. In HACS, open this fork's Ocean Pulse entry and choose the three-dot menu → Update information.
2. Open the three-dot menu → Redownload (or Download for a new install).
3. Expand Need a different version? and choose v1.2.6b7 from Release. Older HACS versions may instead provide Show beta versions.
4. Confirm the dialog explicitly says v1.2.6b7, then download and restart HA. Refresh the browser.

The full integration and local frontend are included. Main and upstream are unchanged. If release selection is still missing, close and reopen the HACS page after updating its information; do not install c67cff1 expecting the dashboard.

References: https://www.hacs.xyz/docs/faq/custom_repositories/ and https://www.hacs.xyz/docs/use/repositories/dashboard/. The HACS frontend download dialog uses commit/version classification to decide whether to show its version-selection expansion panel.

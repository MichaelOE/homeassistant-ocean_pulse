# Selecting the test prerelease in Marketplace or HACS

Use https://github.com/jdebardi/homeassistant-ocean_pulse as the custom integration repository. Inclusion in the public directory is not required.

## Home Assistant Marketplace: Install button

The Marketplace install confirmation does not contain version selection by default. Use the repository page's menu instead:

1. Cancel the normal Install dialog if it offers v1.2.5 or c67cff1.
2. On the Ocean Pulse repository page, open Menu → Install another version.
3. Select the Version field and choose v1.2.6b7, labelled Pre-release.
4. Confirm the dialog explicitly says it will install v1.2.6b7, then select Install.
5. Restart Home Assistant and refresh the browser.

This route was verified directly in the user's Marketplace UI. Selecting the version does not install it. Menu → Include pre-releases is also available on this screen.

## HACS interface: Download/Redownload button

For the separate HACS download dialog: Update information → Redownload (or Download) → Need a different version? → Release → v1.2.6b7. Older HACS versions may instead provide Show beta versions. Do not look for this expansion panel in the native Marketplace Install confirmation above.

## Version names

- c67cff1 is the unchanged main commit and does not contain Ocean Control Centre.
- v1.2.5 is the same original integration, published normally on this fork to support release-based selection. It is not the dashboard test version.
- v1.2.6b7 is the complete tested Ocean Control Centre prerelease, with the integration and bundled frontend. Main and upstream are unchanged.

References for the HACS interface: https://www.hacs.xyz/docs/faq/custom_repositories/ and https://www.hacs.xyz/docs/use/repositories/dashboard/. The Marketplace path above is based on the observed installed UI, whose controls differ from those HACS documentation pages.

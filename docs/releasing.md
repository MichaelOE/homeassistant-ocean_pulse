# Releasing Ocean Pulse with Ocean Control Centre

## What must be merged upstream

Ship the original `custom_components/ocean_pulse` integration, its bundled `frontend/`, `frontend_setup.py`, `frontend_registration.py`, `dashboard_setup.py`, tests, npm lockfile, build/package scripts and `.github/workflows/validate.yml`. Preserve existing pairing, refresh-token persistence, coordinator, polling and entity/service identities.

The temporary `custom_components/ocean_control_centre` wrapper is not part of this integrated tree. Its b8–b11 tags remain historical parallel-install test packages. Do not combine the two component folders in a HACS integration repository. The obsolete fork-only release, baseline and development workflows have been replaced by one validation/publication workflow to prevent competing publishers.

## Repository setup after merge

1. Enable **GitHub Actions** in the destination repository and allow the actions referenced by `.github/workflows/validate.yml`: checkout, setup-node, upload/download-artifact, HACS validation and Home Assistant Hassfest. Repository or organisation policy may require a maintainer to allow these actions.
2. Ensure workflow jobs can use `GITHUB_TOKEN` with `contents: write` for creating tags/releases. The workflow defaults to read access and grants write access only to its release job. No personal access token, cloud account, car credential or pairing secret is required.
3. Keep `main` as the publication branch, or update both main-branch conditions in the workflow if the destination uses a different default branch. The workflow publishes in the repository running it via `github.repository`/the checkout; there is no `jdebardi` release guard or hard-coded beta number.
4. Configure branch protection/rulesets for the validation jobs as desired. Fork PR workflows may require the maintainer's approval to run. PRs validate but cannot publish; only pushes to main or an explicit main-branch manual publication can publish.
5. Review the manifest version **before merging this PR**. `1.2.6b12` was used in the fork for the integrated prerelease. If upstream wants a different beta or stable version, change the manifest and matching release notes in the PR before merge. A successful push of a previously unpublished manifest version to main publishes it automatically.

References: [GITHUB_TOKEN permissions](https://docs.github.com/en/actions/tutorials/authenticate-with-github_token), [workflow triggers](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow).

## Normal release process

1. Work on a branch and update the code/docs. Keep built frontend assets committed so repository-based HACS/Marketplace downloads work without a user's Node installation.
2. If frontend dependencies or renderer/model sources changed, run `bash scripts/build-ocean-frontend.sh`. It uses `npm ci`, the committed lockfile, a pinned model revision and a checked SHA256; retain attribution and licence files. Rebuild and commit generated assets when they change.
3. Run `npm test`, `python3 -m unittest discover -s tests -p 'test_*.py'`, and browser checks using the README's local server command. Run `python3 scripts/package-ocean-frontend.py` to inspect local distributions.
4. Set the intended HA-compatible version in `custom_components/ocean_pulse/manifest.json`. Use a new version for every release; examples are `1.2.6b13`, `1.2.6rc1`, and `1.2.6`. HACS/Marketplace uses the integration manifest; it is the version source of truth. Add release notes at `docs/releases/<version>.md` if curated notes are wanted; otherwise GitHub generates notes.
5. Merge the reviewed branch into main. Do not create the tag manually. **Validate and release Ocean Pulse** runs HACS, Hassfest, 24 frontend unit tests, the Python dashboard/resource/setup tests, complete browser regression checks, and packaging. The release job depends on all checks passing.
6. After success, inspect the GitHub release and its assets. The workflow tags the exact checked commit and attaches:
   - `ocean-control-centre-integration.zip`: original `custom_components/ocean_pulse` backend plus dashboard/assets.
   - `ocean-control-centre-standalone.zip`: synthetic preview, with no vehicle connection.
   - `SHA256SUMS`: hashes of those archives.
7. Verify manifest version/domain, archive integrity, bundled renderer/model and checksums. Test the installed package in HA and refresh frontend caches before announcing broad availability.

PEP 440 `a`, `b`, `rc` and `dev` versions are published with GitHub's prerelease flag and do not replace Latest. Stable versions become Latest. Maintainers choose when a beta becomes stable; the workflow never silently promotes it. The same pipeline validates branches, PRs and scheduled runs but those events do not publish. A main push with an already published manifest version leaves that existing release/tag/assets untouched.

## Manual publication and failures

Open **Actions → Validate and release Ocean Pulse → Run workflow**, choose main and select **publish** to retry a missing release. Leave publish off for a validation-only manual run. Manual publication reruns validation/builds rather than publishing untested files.

If a required check fails, no release is made. Fix the failure and push a new commit. If upload/publication fails after checks pass, rerun the failed job or manually rerun the workflow. Existing published versions are skipped rather than overwritten. A tag that exists without a release stops publication for manual inspection; confirm its commit before resolving it. Never move a public tag to hide a changed package.

Actions has no need to commit assets or push another branch. The pipeline does not rely on a tag-push or release event to start another workflow: GitHub normally suppresses new workflow runs for events generated by `GITHUB_TOKEN`. Keep the build/validation and publish dependency in this workflow; splitting it requires an explicit, verified orchestration design.

## Moving test installations to an upstream integrated release

The b8–b11 fork packages used `ocean_control_centre`; b12 and upstream use the original `ocean_pulse` domain. The beta branch is retained for reference. Do not install an original-domain release into the Marketplace entry that owns the separate test domain or remove the paired Ocean Pulse integration to make an ownership warning disappear.

Back up custom dashboard settings, remove only the independent test integration/package and its old module resource, then update the existing paired Ocean Pulse installation through its owning repository when the upstream integrated release is available. Remove the temporary test dashboard if desired; an existing dashboard may occupy the Ocean URL, in which case automatic setup uses a free suffix and leaves the old dashboard alone. Verify that only one copy of the custom card module is loaded. Keep the original paired config entry and its stored pairing data.

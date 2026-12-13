# Releasing Ocean Pulse with Ocean Control Centre

## Release contents

Ship `custom_components/ocean_pulse`, its bundled `frontend/`, UI setup modules, tests, npm lockfile, build/package scripts and `.github/workflows/validate.yml`. Preserve existing pairing, refresh-token persistence, coordinator, polling and entity/service identities. One validation/publication workflow owns releases so publishers cannot race.

## Repository setup after merge

1. Enable **GitHub Actions** in the destination repository and allow the actions referenced by `.github/workflows/validate.yml`: checkout, setup-node, upload/download-artifact, HACS validation and Home Assistant Hassfest. Repository or organisation policy may require a maintainer to allow these actions.
2. Ensure workflow jobs can use `GITHUB_TOKEN` with `contents: write` for creating tags/releases. The workflow defaults to read access and grants write access only to its release job. No personal access token, cloud account, car credential or pairing secret is required.
3. Keep `main` as the publication branch, or update both main-branch conditions in the workflow if the destination uses a different default branch. The workflow publishes in the repository running it; no repository owner or release version is hard-coded.
4. Configure branch protection/rulesets for the validation jobs as desired. Fork PR workflows may require the maintainer's approval to run. PRs validate but cannot publish; only pushes to main or an explicit main-branch manual publication can publish.
5. Automatic publication runs only in the upstream/non-fork repository. Fork pushes validate without publishing; use an explicit manual publication when a fork release is intended. Review the manifest version before merging release changes. Change the manifest and matching release notes to the intended beta or stable version. A successful push of a previously unpublished manifest version to main publishes it automatically.

References: [GITHUB_TOKEN permissions](https://docs.github.com/en/actions/tutorials/authenticate-with-github_token), [workflow triggers](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow).

## Normal release process

1. Work on a branch and update the code/docs. Keep built frontend assets committed so repository-based HACS/Marketplace downloads work without a user's Node installation.
2. If frontend dependencies or renderer/model sources changed, run `bash scripts/build-ocean-frontend.sh`. It uses `npm ci`, the committed lockfile, a pinned model revision and a checked SHA256; retain attribution and licence files. Rebuild and commit generated assets when they change.
3. Run `npm test`, `python3 -m unittest discover -s tests -p 'test_*.py'`, and browser checks using the README's local server command. Run `python3 scripts/package-ocean-frontend.py` to inspect local distributions.
4. Set the intended HA-compatible version in `custom_components/ocean_pulse/manifest.json`. Use a new version for every release; examples are `1.2.6b13`, `1.2.6rc1`, and `1.2.6`. HACS/Marketplace uses the integration manifest; it is the version source of truth. Add release notes at `docs/releases/<version>.md` if curated notes are wanted; otherwise GitHub generates notes.
5. Merge the reviewed branch into main. Do not create the tag manually. **Validate and release Ocean Pulse** runs HACS, Hassfest, frontend/model unit tests, the Python dashboard/resource/setup tests, complete browser regression checks, and packaging. The release job depends on all checks passing.
6. After success, inspect the GitHub release and its assets. The workflow tags the exact checked commit and attaches:
   - `ocean-control-centre-integration.zip`: original `custom_components/ocean_pulse` backend plus dashboard/assets.
   - `ocean-control-centre-standalone.zip`: synthetic preview, with no vehicle connection.
   - `SHA256SUMS`: hashes of those archives.
7. Verify manifest version/domain, archive integrity, bundled renderer/model and checksums. Test the installed package in HA and refresh frontend caches before announcing broad availability.

PEP 440 `a`, `b`, `rc` and `dev` versions are published with GitHub's prerelease flag and do not replace Latest. Stable versions become Latest. Maintainers choose when a beta becomes stable; the workflow never silently promotes it. The same pipeline validates branches, PRs and scheduled runs but those events do not publish. A main push with an already published manifest version preserves its tag and assets. If curated notes exist at docs/releases/<version>.md, the workflow refreshes the release description from that file.

## Manual publication and failures

Open **Actions → Validate and release Ocean Pulse → Run workflow**, choose main and select **publish** to retry a missing release. Leave publish off for a validation-only manual run. Manual publication reruns validation/builds rather than publishing untested files.

If a required check fails, no release is made. Fix the failure and push a new commit. If upload/publication fails after checks pass, rerun the failed job or manually rerun the workflow. Existing published tags/assets are never overwritten; curated release descriptions can be refreshed. A tag that exists without a release stops publication for manual inspection; confirm its commit before resolving it. Never move a public tag to hide a changed package.

Actions has no need to commit assets or push another branch. The pipeline does not rely on a tag-push or release event to start another workflow: GitHub normally suppresses new workflow runs for events generated by `GITHUB_TOKEN`. Keep the build/validation and publish dependency in this workflow; splitting it requires an explicit, verified orchestration design.

## Model updates

Review docs/model-release-review.md before a model change. Update the pinned revision/checksum, asset notice, model cache version and renderer bindings together; rebuild and verify both archives. Record the adopted release in .github/model-release-reviews.json and regenerate the review page. The separate Track model releases workflow updates only that page, using a job-scoped contents: write token. It never changes runtime assets or publishes integration releases. Branch protection may require the maintainer to permit these documentation commits or run the script locally.

This fork schedules only the 3D model release check. Full integration validation runs on pushes, pull requests and manual dispatch, with no daily schedule.

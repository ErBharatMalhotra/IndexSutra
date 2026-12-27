# Versioned data repositories

The main repository contains application code, non-pack source snapshots,
the pack registry, and the pinned revisions in data/repositories.json.
Compressed packs live in the Tech, Science and World repositories. Each data
repository has a packs.json SHA-256 inventory. Domain routing is explicit
and every domain must appear exactly once.

Run npm run hydrate after cloning or changing the pinned revisions.
The command fetches the exact Git commits, verifies each pack against its
inventory and copies packs into the ignored data/indexes directory.
Build, test and validation commands hydrate automatically. Use
npm run hydrate -- --force to restore the pinned files after local edits.
Published site manifests point directly to immutable raw GitHub URLs.

## Refresh and review

The scheduled workflow hydrates the catalog and runs the existing importers
and validation. If packs change, it can open draft PRs in the data repositories
using the INDEXSUTRA_DATA_TOKEN repository secret. The token needs contents
and pull-request write access to the three data repositories. Without it,
the workflow uploads changed packs as an artifact and does not open an
incomplete main-repository PR.

Review and merge the data PRs before merging the matching main PR. Preserve
the proposed commits when merging, or update the pins to the actual merged
commits and re-run validation. A pin must reference a publicly accessible
commit containing the matching inventory and packs.

To add a domain, assign it to exactly one data repository before importing.
To update a pack manually, update its inventory, commit it in the data
repository, then update the revision in the main repository. Source
attribution and license notices remain in the main repository.

GitHub raw content has service limits and no dedicated database SLA. Monitor
availability and browser search latency as the catalog and audience grow.

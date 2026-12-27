# IndexSutra

An open, community-maintained resource index spanning technology, education, science, culture, public information and everyday topics.

## Explore

The website provides search, topic and type filters, source evidence, resource pages, contributor credits and listing badges. Static JSON exports and a local read-only HTTP API and MCP server support reuse.

An optional external search sends the entered query to Crossref, DataCite and Open Library only after the visitor selects the search button. Live results link to their providers and are excluded from local catalog counts.

## Run locally

Catalog packs are stored in three versioned data repositories. Run
`npm run hydrate` after cloning to fetch and verify the pinned packs.
See [Data repositories](docs/DATA-REPOSITORIES.md) for the layout and update process.

Requirements are Node.js 20+, Git and npm. The site itself needs no paid service.

```sh
npm ci
npm test
npm run dev
```

Open http://localhost:3000. Use `npm run build` to generate `dist/` and `npm start` to serve it. Rebuild after catalog changes.

## Coverage and quality

Run `npm run stats` or inspect `/api/v1/coverage.json` on the built site. Counts distinguish listings, curated sources, Wikidata entries, public GitHub repositories, successful HTTPS HEAD checks and product pricing reviews. These signals have different scopes. A public repository check does not validate a particular file, and a successful HEAD response does not certify safety or content quality.

The catalog includes licensed snapshots of Awesome lists, Public APIs and Awesome Selfhosted, selected curated sources, Wikidata official-website records, Crossref research metadata, DataCite dataset metadata and Project Gutenberg text catalog metadata. Wikidata imports are capped at 500 query rows per configured class, Crossref at 500 per topic and DataCite at 300 per topic. Coverage is broad and uneven, and the source list is not exhaustive. Prices remain unknown unless evidence is recorded.

See [Coverage and sources](docs/COVERAGE.md) for provenance, limits, refresh commands and quality checks.
See [Competitive position](docs/POSITIONING.md) for comparable strengths and the limits of size rankings.

Each build writes `build-stats.json` with generated file counts and uncompressed bytes by directory. The Pages workflow checks a 1 GB budget before publishing. The report excludes its own small file.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run validate` | Validate catalog IDs, URLs and fields |
| `npm run stats` | Report domain and evidence counts |
| `npm run import:curated` | Refresh licensed curated source snapshots |
| `npm run import:selfhosted` | Refresh structured Awesome Selfhosted data |
| `npm run import:wikidata -- --refresh` | Refresh a rotating subset of Wikidata classes |
| `npm run import:research -- --refresh` | Refresh a Crossref research topic |
| `npm run import:datacite -- --refresh` | Refresh a DataCite dataset topic |
| `npm run import:gutenberg -- --refresh` | Refresh the weekly text catalog metadata |
| `npm run audit:curated -- --refresh` | Check a rotating subset of GitHub repositories |
| `npm run audit:links` | Check up to 250 stale or new public HTTPS links |
| `npm run discover` | Find review candidates across all topics |
| `npm run review -- list` | List discovered candidates |
| `npm run mcp` | Run the local read-only MCP server |

The scheduled workflow prepares draft pull requests. Review source changes and merge approved proposals to publish them. GitHub Pages builds on pushes to main or master. Set `INDEXSUTRA_SITE_URL` to an HTTPS site base when building locally to generate a sitemap.

## Repository layout

```text
data/resources/       Individual community submissions
data/indexes/         Attributed source snapshots
src/                  Catalog, quality checks and static pages
public/               Interactive website
scripts/              Import, audit, build and server commands
test/                 Automated tests
docs/                 API, operations and data documentation
third-party/          Upstream license notices and attribution
```

## Contribute

Read [CONTRIBUTING.md](CONTRIBUTING.md), [the data format](docs/DATA.md) and [operations](docs/OPERATIONS.md). Use the website form to prepare a submission or open a pull request.

## License

Code is MIT-licensed. Original contributions are covered by [DATA-LICENSE.md](DATA-LICENSE.md). Imported datasets retain their upstream terms, including CC BY-SA 3.0 for the adapted Awesome Selfhosted snapshot. Linked projects retain their own licenses and trademarks.

## Static catalog v2

The static catalog before repository-hosted packs is described by `api/v2/manifest.json`. Read its
`base.path` relative to the manifest, then download and gunzip each
`delta.shards[].path` relative to the same directory. Concatenate the base
resources and delta arrays. IDs are unique across both. Existing v1 resource
pages and endpoints remain available as a legacy snapshot. New virtual records
are available through v2 shards and the shareable `/#resource/<id>` view.
The local Node search API includes both sets. To locate a virtual ID directly,
use the high byte of its unsigned 32-bit FNV-1a hash as the two-digit shard name.

### Biodiversity coverage

The GBIF importer indexes a sample of accepted species from named clades in the
GBIF Backbone Taxonomy. It does not cover the full backbone. Each record links
to its GBIF taxon page and attributes the [GBIF Secretariat dataset](https://doi.org/10.15468/39omei)
under CC BY 4.0. The manifest records selected clades and upstream counts.
Run `npm run import:gbif` to refresh the sample.


## Repository-hosted packs and static API v3

Read `api/v3/manifest.json` for the complete catalog. Its `base` points to the
v2 manifest. Add each pack's `count` records from its gzip-compressed JSON
array at `url`. Pack URLs are absolute or relative to the site root. Published
URLs are pinned to the Git commit used to build the site. Local builds copy
packs to `packs/`. The local HTTP search and resource endpoints include packs.

The USGS pack indexes earthquake events of magnitude 4.5 or greater from
2000 through 2024. Event estimates can change. The source importer compares
each year's query count with the USGS count endpoint before saving. Catalog
packs are public GitHub repository files, so their availability depends on
GitHub raw file access. The site loads them on demand for the Geology topic.

### RFC and FMHY discovery

The RFC Editor importer indexes bibliographic metadata, including current
status and obsolescence, in repository-hosted packs. It does not copy RFC
document text. Run `npm run import:rfc` to refresh it.

The FMHY explorer at `#source/fmhy` fetches link labels directly from the
selected live upstream wiki page. Visitors can explicitly load all listed
pages and filter the results. Notes remain on the FMHY wiki. The explorer
depends on GitHub raw access and is separate from the published catalog.
The local `refresh:fmhy` command remains available for local integrations.

### Official website discovery

Wikidata imports use the official website property (P856) on items directly
classified under each configured class. Each query is capped at 500 rows, so
coverage is a sample and may change as Wikidata changes. New sports and legal
classes use virtual records to keep the static build small. The source item
and snapshot date are shown on each record. A Wikidata website claim does not
establish that the linked site is currently reachable.

Additional Wikidata discovery covers productivity software, tourist attractions, fitness apps,
nonprofit organizations and trade unions. These are direct instance-of matches with HTTPS
official-website claims, capped at 500 rows per class. Records retain Wikidata item and class
provenance. These claims are not independent website or pricing verification.

ROR organization records are imported from the CC0 Research Organization Registry.
Only active records with display names are included. Organization types determine the
primary domain. Existing Wikidata items linked by ROR are cross-referenced instead of
indexed again. ROR IDs identify organizations, while website links are unverified.
Other cross-source overlaps may remain. The release DOI and checksum are recorded in
data/ror-manifest.json. Refresh with npm run import:ror -- --refresh.

Packed catalog search uses a generated trigram filter per pack. A negative filter result
skips the download, while possible matches are checked against the actual resource text.
Short queries fall back to the full catalog. Filters are built from the same searchable
fields as the browser and may produce false positives.

The public Quality page and `api/v1/quality.json` expose domain-level evidence coverage.
The ROR importer indexes active research organizations from a CC0 release, excluding
known Wikidata item matches. See [coverage](docs/COVERAGE.md) for limitations.

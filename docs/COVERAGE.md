# Coverage and evidence

## India Post historical PIN directory

Department of Posts, Ministry of Communications, Government of India, All India Pincode Directory, [Open Government Data Platform India](https://data.gov.in/catalog/all-india-pincode-directory), published under [Government Open Data License - India](https://data.gov.in/Godl). IndexSutra adapts the [CivicDataLab CSV mirror](https://ndp.ckan.civicdatalab.in/dataset/9cfd12ca-d2c9-43d1-b337-41255071235a/resource/3f78a17a-5f7a-4c6d-8159-adac3346e7d8/download/pincode_30052019.csv). The date 2019-05-30 is derived from the filename. The CSV SHA-256 is recorded in the manifest. PINs absent from the CSV retain a [2015 India Post repository](https://github.com/IndiaPost/pin) snapshot.

Each listing groups office names by PIN. CSV-based listings link to a third-party PostalPINCode.in JSON lookup, whose current contents may differ. Neither snapshot verifies present delivery status. The monthly refresh checks the mirrored CSV for changes.

## Home Assistant integrations

[Home Assistant Core](https://github.com/home-assistant/core) integration manifests are indexed from a pinned commit under the repository’s [Apache 2.0 license](https://github.com/home-assistant/core/blob/dev/LICENSE.md). Names, categories, connection classes and declared quality scales are recorded. The quality scale is Home Assistant’s declaration. Run `npm run import:home-assistant -- --refresh` for the weekly check.

## Open VSX

The [Open VSX registry](https://github.com/eclipse-openvsx/openvsx/wiki/Registry-API) supplies extension names, versions and namespace metadata. The importer takes the union of the first 9,000 results sorted by downloads, timestamp and rating because search rejects deeper offsets. Deprecated entries are excluded. Namespace verification does not certify extension safety. Run `npm run import:open-vsx -- --refresh` for the weekly check.

## Python Package Index

The [PyPI Simple Index](https://docs.pypi.org/api/index-api/) supplies registered project names. IndexSutra normalizes names and links to project pages. Registration does not establish installability, license, maintenance or safety. No package code is downloaded. Run `npm run import:pypi -- --refresh` for the weekly check.

## Official MCP Registry

The [MCP Registry API](https://modelcontextprotocol.org/registry/registry-aggregators)
supplies the latest published server versions. IndexSutra retains active
versions declaring a package registry type or supported remote transport.
Server names, versions, transport types and update timestamps are recorded.
Descriptions, credentials and configuration values are excluded. Publication
does not verify functionality, safety, licensing or price. The weekly refresh
uses `npm run import:mcp-registry -- --refresh` and follows all cursors.

## Flathub applications

The [Flathub AppStream catalogs](https://dl.flathub.org/repo/appstream/)
provide desktop and console application identifiers, names, categories,
architectures and declared project licenses. IndexSutra indexes these factual
fields and links to each Flathub listing. App descriptions, screenshots and
icons are excluded. Project licenses may be proprietary and do not establish
price or metadata licensing. Check the application listing for current terms.
The weekly refresh uses `npm run import:flathub -- --refresh` and Python 3.

## FAO AGROVOC

The [AGROVOC LOD release](https://www.fao.org/agrovoc/releases) supplies
agricultural thesaurus concepts and preferred labels. IndexSutra adapts English,
French, Spanish, Arabic, Russian and Chinese labels with attribution to FAO
under [CC BY IGO 3.0](https://creativecommons.org/licenses/by/3.0/igo/).
Other language contributions are excluded because their rights may differ.
Labels are searchable and link to the original concept. The monthly refresh
uses `npm run import:agrovoc -- --refresh` and records the archive SHA-256.

## USDA branded foods

The [USDA FoodData Central downloads](https://fdc.nal.usda.gov/download-datasets/)
provide branded-food metadata under [CC0](https://fdc.nal.usda.gov/).
The importer retains records with a barcode, brand and market country,
excludes discontinued entries, and selects the latest modified record for
each barcode and country. A listing describes a source snapshot and does not
establish current availability, ingredients or nutritional suitability.
The monthly refresh uses `npm run import:fdc-branded -- --refresh` and
requires Python 3 with SQLite. Archive SHA-256 is recorded in the manifest.

## CISA Known Exploited Vulnerabilities

The [CISA KEV catalog](https://www.cisa.gov/known-exploited-vulnerabilities-catalog)
is matched by CVE ID to existing NVD records. Catalog version, date added,
remediation due date and the reported ransomware-use flag are displayed as
separate evidence. Absence from KEV does not establish that a vulnerability
has never been exploited. Dates are CISA catalog information and may change.
The daily refresh uses `npm run import:cisa-kev -- --refresh`. No exploit
payloads or advisory text are copied.

## World Bank country profiles

The [World Bank country API](https://datahelpdesk.worldbank.org/knowledgebase/articles/898590-country-api-queries)
supplies country, economy and aggregate profiles. Region and income classifications
are stored as reported and can change. Run `npm run import:wb-countries -- --refresh`
for the monthly check. Aggregate groups are indexed under finance.

## USGS reports

The [USGS Publications Warehouse API](https://pubs.usgs.gov/documentation/web_service_documentation) supplies numbered report metadata. The weekly importer pages through reports from 1880 onward in five-year windows, retaining USGS Numbered Series records and earlier discoveries. Identifiers and DOI are recorded where available. Full text is excluded.

## IzzyOnDroid

The [IzzyOnDroid repository](https://apt.izzysoft.de/fdroid/repo) supplies signed
Android app metadata. The importer verifies the repository signature against
the [published fingerprint](https://carmel.qumran.org/repo/info), then checks the
index SHA-256 and size. Package IDs already in the F-Droid snapshot are excluded.
App licenses vary and are recorded as declared. No APKs are copied. Run
`npm run import:izzy -- --refresh` for the weekly check. Python and OpenSSL are required.

## NASA/JPL small bodies

The [SBDB Query API](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html) supplies
named asteroid and comet metadata. IndexSutra stores the SPK-ID, designation,
name and orbit class and links to the JPL record. The monthly refresh pages by
SPK-ID and rejects duplicate IDs or changes in the reported count during paging.
Unnamed objects and orbital solutions are excluded. Consult JPL for current data.
Run `npm run import:jpl-small-bodies -- --refresh` to check the snapshot.

## Cleveland Museum of Art

The [Cleveland Open Access dataset](https://www.clevelandart.org/open-access)
provides CC0 metadata. IndexSutra streams the [official repository](https://github.com/ClevelandMuseumArt/openaccess)
and indexes CC0-designated artworks with accession numbers. The manifest records
the source commit, byte count and SHA-256. Images and essays are excluded and
image rights should be checked separately. Run `npm run import:cleveland -- --refresh`
for the weekly source check.

## OpenFootball

The [OpenFootball JSON repository](https://github.com/openfootball/football.json)
declares its data public domain. IndexSutra indexes league-season files with
fixtures, preserving the source path, title and fixture count. The source commit
is recorded in `data/openfootball-manifest.json`. Match rows are not copied.
Run `npm run import:openfootball -- --refresh` for the weekly check. Python 3
is required for archive inspection.

The [APIs.guru directory](https://github.com/APIs-guru/openapi-directory) supplies one preferred OpenAPI specification link per API entry. IndexSutra stores titles, categories, version and source links, not the specification bodies. Directory inclusion does not verify API uptime, pricing or access. The weekly refresh uses `npm run import:apis-guru -- --refresh`.

The [Art Institute of Chicago public API dump](https://github.com/art-institute-of-chicago/api-data) supplies artwork metadata. Only records flagged public domain are indexed. The snapshot records the archive ETag and SHA-256. Images and essays are excluded, and image rights should be checked with the museum. Run `npm run import:artic -- --refresh` to refresh the archive.

The [Debian trixie archive](https://deb.debian.org/debian/dists/trixie/) supplies package metadata for the main amd64 index, including architecture-independent packages. Listings preserve package name, version, section, architecture and source package. The importer checks the compressed index SHA-256 against the HTTPS Release file; it does not independently verify the Release signature. Debug and transitional packages are excluded. Package licenses vary, so consult the linked package copyright information. Run `npm run import:debian -- --refresh` for the weekly refresh.

The [U.S. Census API discovery feed](https://api.census.gov/data.json) supplies dataset titles and API endpoints. Only public records explicitly marked CC0 are imported. API access may require a key. Run `npm run import:census -- --refresh` for the weekly refresh.

World Development Indicators metadata is indexed from the [World Bank API](https://api.worldbank.org/v2/indicator?source=2&format=json). Each record retains the indicator code and source organization. The [World Bank terms](https://data.worldbank.org/summary-terms-of-use) generally permit reuse under CC BY 4.0 with additional terms and exceptions for third-party data. Check individual indicator metadata before reusing data values. This index contains catalog metadata only.

Run `npm run import:worldbank -- --refresh` for the weekly indicator refresh.

IndexSutra indexes resources across all configured topics together. The taxonomy lives in `src/catalog.js`. Topic totals are available through `npm run stats` and the built `api/v1/coverage.json`. A resource is one canonical URL, not a unique organization or an independently certified product.

The coverage report also includes `byType` and `bySource` counts for the whole catalog and each domain. These expose uneven coverage and dependence on individual sources. Missing keys mean zero entries in that breakdown. Counts describe listings, not verified quality.

## Sources

- `data/indexes/geonames.json` adapts populated places from the [GeoNames cities15000 dump](https://download.geonames.org/export/dump/). Credit: [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). IndexSutra selects names, up to eight aliases, country, coordinates and population metadata. The source does not guarantee accuracy. Run `npm run import:geonames -- --refresh`.

- `data/indexes/worldbank-projects.json` indexes [World Bank Projects & Operations](https://datacatalog.worldbank.org/search/dataset/0037800/world-bank-projects-operations), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Titles, project IDs, countries, dates and sectors are adapted from the public Projects API. Multi-sector records retain recognized sectors in tags, with the first used as the primary domain. Run `npm run import:worldbank-projects -- --refresh` for weekly updates.

- `data/indexes/glottolog.json` adapts language-level records from [Glottolog](https://glottolog.org/), by Harald Hammarström, Robert Forkel, Martin Haspelmath and Sebastian Bank, Max Planck Institute for Evolutionary Anthropology. The [CLDF metadata](https://github.com/glottolog/glottolog-cldf) is licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). IndexSutra selects language-level entries, formats summaries and adds catalog links. Families and dialects are excluded. The manifest pins the source revision. Run `npm run import:glottolog -- --refresh`.

- `data/indexes/fooddata.json` indexes food names, identifiers and categories from USDA [FoodData Central](https://fdc.nal.usda.gov/download-datasets/) SR Legacy and the latest Foundation Foods release. [USDA publishes the data under CC0](https://fdc.nal.usda.gov/). Individual nutrient values are not copied. The importer records archive checksums and checks weekly for updated Foundation releases. Run `npm run import:fooddata -- --refresh`.

- `data/indexes/met-collection.json` samples up to 500 public-domain objects per department from the [Metropolitan Museum Open Access CSV](https://github.com/metmuseum/openaccess), released under CC0. Only title, object ID, department, date and artist metadata are indexed. No images are copied. The importer checks the Git LFS SHA-256 and skips unchanged snapshots. Run `npm run import:met -- --refresh`.

- `data/indexes/federal-register.json` indexes titles and publication metadata for U.S. rules and proposed rules from the [Federal Register API](https://www.federalregister.gov/developers/documentation/api/v1). The web rendition is unofficial. Official GovInfo PDFs are linked when provided. The weekly refresh samples up to 150 recent documents per configured agency. Run `npm run import:federalregister -- --refresh`.

- `data/indexes/eu-data.json` contains dataset titles and identifiers from the [European data portal SPARQL endpoint](https://data.europa.eu/en/about/sparql). The portal's [copyright notice](https://data.europa.eu/en/copyright-notice) describes its metadata waiver. Dataset rights remain with the original publishers. English titles are sampled at up to 500 bindings per theme. Run `npm run import:eudata -- --refresh` for the weekly refresh.

- `data/indexes/openlibrary.json` indexes Open Library work identifiers, titles, first publication years and credited author names from configured subject endpoints. The [catalog data is dedicated to the public domain](https://openlibrary.org/help/faq/using). The [subject API](https://openlibrary.org/dev/docs/api/subjects) is experimental. Requests are paced and limited to 50 works per subject, so this is a sample. No book text, covers or descriptions are copied. A work listing does not establish access rights to any edition. Run `npm run import:openlibrary -- --refresh` for the weekly refresh.

- `data/indexes/awesome.json` and `awelist.json` are CC0 list references. `public-apis.json` is MIT-licensed API metadata.
- `data/indexes/curated-resources.json` contains links from the sources in `data/source-candidates.json`. Each record identifies a pinned source revision and license. The manifest records source counts and notices in `third-party/curated/`. Unsupported formats and links are not silently converted into verified resources.
- `data/indexes/selfhosted.json` adapts [Awesome Selfhosted Data](https://github.com/awesome-selfhosted/awesome-selfhosted-data) under CC BY-SA 3.0. Its authors and license are in `third-party/selfhosted-AUTHORS.txt` and `third-party/selfhosted-LICENSE.txt`. The adapted dataset is distributed under CC BY-SA 3.0. Changes include HTTPS selection, normalization, classification and deduplication.
- `data/indexes/wikidata.json` uses [Wikidata structured data](https://www.wikidata.org/wiki/Wikidata:Licensing), available under CC0. It selects English labels, official website statements and optional English descriptions for configured classes. Each entry links its Wikidata item. Queries are capped at 500 rows per class, not a complete census. Wikidata snapshots record query dates.
- `data/indexes/official-resources.json` contains manually selected public reference sites. They remain subject to link and pricing checks.
- `data/indexes/papers-*.json` contains Crossref journal-article metadata selected by topic and title match. Titles, DOI and journal/year are bibliographic facts. Abstracts and article text are not imported. Records do not certify peer review, open access or scientific validity. The initial query is capped at 500 results per topic. See [Crossref metadata licensing](https://www.crossref.org/documentation/retrieve-metadata/rest-api/rest-api-metadata-license-information/).
- `data/indexes/datacite-*.json` contains DataCite dataset titles, DOI, publisher and year, selected by domain title queries capped at 300 results. [DataCite metadata is CC0](https://support.datacite.org/docs/harvesting-datacite-doi-metadata). This does not establish the dataset's own license or access rights. The DOI metadata is checked during import.
- `data/indexes/gutenberg-*.json` contains Project Gutenberg text catalog metadata only. The [official CSV feed](https://www.gutenberg.org/ebooks/offline_catalogs.html) is updated weekly and its [catalog data are public domain](https://dev.gutenberg.org/policy/robot_access.html). Text, audio and cover files are not copied. Books are classified by editorial bookshelves, with exact title/author/language duplicates removed. Access and copyright status can vary by jurisdiction.

## Evidence

GitHub checks establish that the repository was public at the recorded date and whether it was archived. They do not establish that a linked subdirectory exists, that code is safe, or that a hosted service is free. Unavailable repositories are excluded from the published catalog when checked.

HTTPS link checks use HEAD, with a limited GET fallback for 405 or 501 responses. Checks validate public IPv4 addresses, pin the connection address and do not follow redirects. Only a 2xx response is counted as reachable. Redirects, network failures and access restrictions remain visible as their recorded statuses. A 2xx response does not establish content quality. Checks are refreshed after 30 days; the scheduled workflow checks up to 1,000 new or stale links per run. Crossref records are checked against the metadata API at import and do not repeatedly probe the shared DOI resolver.

HEAD 404 and 410 responses are checked again with a limited GET request. Entries with a second 404 or 410 are excluded from the published catalog. Later scheduled checks can restore them if the link changes its response.

Pricing evidence is separate from list access and repository licenses. Unknown prices remain unknown. The site orders results by recorded source evidence, which is not a security or quality certification.

## Refresh and review

Run `npm ci` before importing. Use `npm run import:curated`, `npm run import:selfhosted`, then `npm run import:wikidata -- --refresh`. Run `npm run audit:curated -- --refresh` and `npm run audit:links` to refresh evidence. For an initial full GitHub check, omit `--refresh`. For all eligible HTTPS links, use `npm run audit:links -- --all`. GitHub checks require an authenticated `gh` CLI or `GITHUB_TOKEN`.

Run `npm run import:datacite -- --refresh` to refresh one rotating DataCite domain. Use `--resume` on an initial import to reuse recent locally cached responses.
Run `npm run import:gutenberg -- --refresh` for a weekly catalog refresh. For a locally downloaded official CSV use `--file=PATH`.

The scheduled workflow creates a draft PR. Check source terms, source changes, duplicate URLs and evidence before merging. Repository search candidates are balanced across domains and remain unreviewed until approved. Publication requires a merge. Counts can change when upstream records change or become unavailable.

## Research Organization Registry

The [ROR data dump](https://ror.readme.io/docs/data-dump) is CC0. IndexSutra imports
active organizations with display names and assigns a primary domain from ROR types.
Organizations already linked to an indexed Wikidata item are cross-referenced rather than
counted twice. The release DOI, checksum, exclusions and domain totals are in
`data/ror-manifest.json`. ROR website links are not independently checked. Other overlaps
across sources can remain. Run `npm run import:ror -- --refresh` for the monthly refresh.

The [quality dashboard](https://erbharatmalhotra.github.io/IndexSutra/quality/) and `api/v1/quality.json` distinguish
recorded link results, stale checks, repository evidence and product pricing reviews.
A recorded source alone does not establish that a website is currently reachable.

Public-link auditing rotates eligible domains and hosts to distribute the request budget.
Packed registry records and shared bibliographic resolvers are excluded from these
website HEAD checks. Their source metadata is checked during import. A 404 or 410
is excluded from the public catalog only after a separate GET confirms it.
Redirects and network errors remain separate outcomes.

## Clinical study registrations

The [ClinicalTrials.gov API](https://clinicaltrials.gov/data-api/about-api) supplies
registration identifiers, titles, conditions, study types, status and start dates.
IndexSutra indexes these metadata fields and links to each original record.
The snapshot manifest records the API total and imported count. Registration or
recruitment status does not establish treatment effectiveness or safety. Study data
may be subject to third-party rights; consult the
[terms](https://clinicaltrials.gov/about-site/terms-conditions) for reuse.
Run `npm run import:clinical-trials -- --refresh` for the monthly refresh.

## Canada Open Government datasets

The [Canada Open Government API](https://open.canada.ca/en/access-our-application-programming-interface-api)
supplies active public dataset metadata. Only records explicitly marked
`ca-ogl-lgo` are included. The publisher and source link accompany the
[Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada/).
Metadata is adapted and classified by IndexSutra using portal topics, title rules
and subjects. Dataset contents are not copied. Check individual records for third-party rights.
Run `npm run import:canada -- --refresh` for the weekly refresh.

## UK Government Data Catalogue

The [UK catalog API](https://guidance.data.gov.uk/get_data/api_documentation/) supplies
public dataset metadata. Records are limited to explicit UK Open Government Licence
identifiers and recognized licence URLs. The original publisher and record link are
retained. Where the source gives a generic OGL identifier, IndexSutra does not assume a
licence version. See the [Open Government Licence](https://www.nationalarchives.gov.uk/doc/open-government-licence/).
Titles and primary themes guide classification. Dataset contents are not copied.
Run `npm run import:ukdata -- --refresh` for the weekly refresh.
# Bulk Open Library works

The monthly [Open Library works dump](https://openlibrary.org/developers/dumps) supplies bibliographic metadata. IndexSutra selects works with a configured subject and an author identifier, excludes works already indexed through the older API, and keeps a deterministic hash sample of up to 10,000 works per domain. This is a sample of the dump, not a complete catalog. The source work and author identifiers remain available in each listing. No book text, covers or descriptions are imported. Rights and access vary by edition.

The monthly workflow downloads the official dump and proposes changes in a draft pull request. To reproduce a snapshot locally, run `npm run download:openlibrary-dump -- --date=YYYY-MM-DD` followed by `npm run import:openlibrary-dump -- --date=YYYY-MM-DD`. The compressed download is several GB and stays in the ignored local cache. The importer also accepts `--per-domain=10000`.

The OpenAlex topic and DOAJ-listed journal snapshots contain OpenAlex CC0 metadata. Journal inclusion and open-access flags are reported by OpenAlex and do not establish access rights to every article. See [OpenAlex data](https://help.openalex.org/data/) and [source attributes](https://help.openalex.org/data/sources/attributes/).
## NIST National Vulnerability Database

The annual NVD 2.0 feeds from 2002 through the current year are indexed as
security reference records. Each record links to its official CVE detail page
and retains publication and modification timestamps, NVD status, available
CVSS score and version, and recorded CWE identifiers. Rejected records are
excluded. The feed year is preserved separately from the CVE identifier.

Run `npm run import:nvd` to rebuild, or `npm run import:nvd -- --refresh`
for the weekly metadata check. The importer verifies each downloaded
uncompressed feed against NVD's published size and SHA-256. The manifest
records per-year checksums and counts. Scores can change; consult the NVD
record and vendor advisories before making remediation decisions.

This product uses data from the NVD API but is not endorsed or certified by
the NVD. Source: https://nvd.nist.gov/vuln/data-feeds

## OurAirports

Worldwide airport, heliport, seaplane base, balloonport and closed-airport
records come from the [public-domain OurAirports downloads](https://ourairports.com/data/).
The importer pins the upstream Git revision and records SHA-256 hashes of the
airport and country CSV files. Locations, codes and scheduled-service flags
are community-maintained and may be incomplete. Consult the relevant aviation
authority for operational decisions.

Run `npm run import:ourairports -- --refresh` for the weekly refresh.

## National Library of Medicine MeSH

MeSH 2027 descriptors and supplementary concept records are indexed from
[NLM XML releases](https://nlmpubs.nlm.nih.gov/projects/mesh/MESH_FILES/xmlmesh/).
Records retain the preferred label, NLM identifier, release version, and
available tree numbers or mapped descriptor identifiers. The index is a
discovery aid and provides no medical recommendations.

NLM is the source and does not endorse IndexSutra. See the
[MeSH terms](https://www.nlm.nih.gov/databases/download/terms_and_conditions_mesh.html).
The manifest records release version, upstream ETags and SHA-256 hashes.
Run `npm run import:mesh -- --refresh` for the weekly release check.

## UniProtKB/Swiss-Prot

Reviewed protein metadata is indexed from the
[UniProt Consortium](https://www.uniprot.org/UniProt/) under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The catalog retains accessions, names, gene aliases, organism identifiers,
existence evidence and release information. Protein sequences are not imported.
Metadata has been reformatted for discovery. The manifest records the release,
expected and processed counts and stream SHA-256. Run
`npm run import:uniprot -- --refresh` for the weekly release check.

## World Bank source-specific indicators

The [World Bank Indicators API](https://datahelpdesk.worldbank.org/knowledgebase/articles/898581)
also exposes indicators outside the World Development Indicators source.
The catalog indexes source-specific indicator metadata, excluding codes already
covered by the WDI importer. Records retain the source ID, name and organization.
The indicator page includes its source ID. No observations are copied.
The [World Bank terms](https://data.worldbank.org/summary-terms-of-use) generally
permit CC BY 4.0 reuse with exceptions. Check indicator metadata for third-party terms.
Run `npm run import:worldbank-catalog -- --refresh` for the weekly refresh.

## Homebrew formulae and casks

The [Homebrew JSON APIs](https://formulae.brew.sh/docs/api/) supply package
identifiers and versions for macOS and Linux formulae and macOS casks.
Listings refer to Homebrew distribution entries, which may also have packages
in other distribution catalogs. Disabled and deprecated entries are excluded.
Some casks are proprietary or paid. Package availability does not establish
pricing or software safety. No binaries or installation scripts are copied.
Run `npm run import:homebrew -- --refresh` for the weekly refresh.

## OpenAlex article metadata

OpenAlex releases its metadata under CC0. IndexSutra samples DOI-bearing
articles across domains represented in the OpenAlex topic catalog. Topic
filters span subfields and results are ordered by citation count, which favors
established literature. Retracted records and correction notices are excluded
when importing. Open access is reported by OpenAlex and does not establish
article reuse rights or validity. Existing Crossref and DataCite DOI listings
are excluded. No abstracts or article text are copied.

Run npm run import:openalex-works -- --refresh to refresh a rotating subset
of domains. An optional OPENALEX_API_KEY provides a dedicated API budget.
See https://help.openalex.org/access/pricing/ for terms.

## OpenAlex journal sources

The [OpenAlex sources API](https://api.openalex.org/sources) supplies CC0
metadata for journals outside the DOAJ-flagged subset. The importer requires
more than 100 indexed works, a checksum-valid ISSN-L and topic metadata.
OpenAlex IDs and ISSN-L values are deduplicated against the DOAJ snapshot.
The domain is inferred from the leading topic. Inclusion does not certify
peer review, quality, access or journal legitimacy.

Run npm run import:openalex-journals -- --refresh for the weekly refresh.
The importer caches projected pages locally for same-day retries.

## Mozilla Firefox extensions

The public [Mozilla Add-ons API](https://mozilla.github.io/addons-server/topics/api/addons)
supplies extension names, IDs, versions and stated licenses. The importer samples
up to 500 public extensions per category, ordered by users, and excludes
disabled and experimental entries. Counts are a sample, not the full catalog.
Popularity does not establish safety. Permissions, licensing and pricing
must be checked on the listing. No extension code, images or descriptions
are copied. Run npm run import:mozilla-addons -- --refresh weekly.


## UNESCO World Heritage List

The UNESCO DataHub [World Heritage List](https://data.unesco.org/explore/dataset/whc001/) provides site names, inscription years, countries, categories and coordinates under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). IndexSutra selects and reformats these fields, credits UNESCO on each record, and excludes images and descriptive essays. The adapted UNESCO metadata remains available under CC BY-SA 4.0. The importer checks the source license before refreshing. Run `npm run import:unesco-heritage -- --refresh` for the weekly snapshot.

## CRAN R packages

The [CRAN package index](https://cran.r-project.org/src/contrib/PACKAGES.gz) and [available package titles](https://cran.r-project.org/web/packages/available_packages_by_name.html) supply package names, versions, declared licenses and publication dates. References in [CRAN Task Views](https://cran.r-project.org/web/views/) determine primary topic placement where available. Unmatched packages are placed in science. Titles and factual metadata are indexed without package code. Package licenses vary and should be checked individually. Refresh with `npm run import:cran -- --refresh`.

## MusicBrainz core artists

The [MusicBrainz core database](https://musicbrainz.org/doc/MusicBrainz_Database/Download) is available under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The importer streams the artist table of the latest official full export using Python 3 standard-library bzip2 and tar support. It indexes typed artist records, excludes the special Various Artists and Deleted Artist placeholders, and shards by the first two MBID characters. It records the snapshot and a locally computed artist-table SHA-256. The full archive signature is not verified. No recordings, images, biographies or supplementary data are imported. Run `npm run import:musicbrainz -- --refresh` for the weekly snapshot.

## United States Code

The [Office of the Law Revision Counsel release](https://uscode.house.gov/download.html) supplies USLM section identifiers and headings. The importer excludes reserved, repealed, transferred and omitted headings, records the release point and locally computed archive SHA-256, and links each section to the official site. Statutory text is not copied. Section links point to the indexed release point. Consult the official text, notes and currency information for legal research. Run `npm run import:uscode -- --refresh` for the weekly check. Python 3 standard-library ZIP and XML support is required.

## U.S. Energy Information Administration

The [EIA bulk downloads](https://www.eia.gov/opendata/bulk-downloads.php) provide time-series metadata. The importer selects records explicitly marked with copyright `None` from SEDS, INTL, COAL, NG, PET, EMISS, STEO and ELEC. It stores identifiers, names, units, frequency and date ranges, excluding observations. The linked series API requires a free EIA API key. Bulk ZIPs can be downloaded without a key. Archive hashes are computed locally. Run `npm run import:eia -- --refresh` for the weekly check. Python 3 handles ZIP extraction.

## Socrata government datasets

The [Socrata discovery catalog](https://dev.socrata.com/consumers/getting-started)
provides dataset metadata from participating portals. The weekly importer searches
all 35 domains and accepts official .gov entries with explicit public-domain,
CC0 or CC BY 3.0/4.0 metadata and a matching title. It retains the publisher,
license link and source URL. Metadata is reformatted and no dataset rows are
copied. Results are capped at 1,000 per search term, and some domains have no
eligible matches. Other terms and licenses are excluded. Run
`npm run import:socrata -- --refresh` to check the weekly snapshot.

## Hugging Face Hub

The [Hub API](https://huggingface.co/docs/hub/api) supplies public model and
dataset metadata. The weekly importer samples up to 5,000 of each by downloads
and retains previously discovered entries. Public visibility does not establish
free access or reuse rights. Gating and declared license tags are shown when
available. No weights, model cards or dataset rows are copied. Popularity is a
sampling bias, and counts are a snapshot. Run
`npm run import:hugging-face -- --refresh` to check the snapshot.

## IANA media types

The [IANA media type registry](https://www.iana.org/assignments/media-types/)
provides registered type templates. IndexSutra indexes the template identifiers
and links to the registry. The [IANA/IETF statement](https://www.iana.org/help/licensing-terms)
permits free use of protocol registry data. No registration contact details are copied.
The weekly importer covers nine media categories.

## npm packages

The [npm registry search API](https://github.com/npm/registry/blob/main/docs/REGISTRY-API.md)
supplies package names, versions, keywords and declared licenses. The weekly
importer samples up to 250 results per configured keyword and requires the
keyword to be explicitly present in the package metadata. Packages may have
multiple uses and licenses. Search ranking is not a security assessment.

Previously indexed npm packages found again in the weekly search have their version and license refreshed without changing their listing ID. Packages absent from sampled results retain their last observed metadata.

## Google Fonts

The weekly importer matches open-source families from the official Google Fonts
metadata feed to family directories and license files in a pinned
[Google Fonts repository](https://github.com/google/fonts). Ambiguous or unmatched
names are excluded. Listings link to the specimen and the specific license file.
Font binaries are not redistributed. Subsets and categories are metadata
declarations and do not guarantee coverage of every character in a language.

## Smithsonian Open Access

The weekly importer samples hash shards 00 through 07 from twelve selected
[Smithsonian Open Access](https://www.si.edu/openaccess) units. It retains
only records whose metadata access is explicitly CC0 and which have a
Smithsonian or N2T record link. Each listing points to its collection record
and the source shard. The manifest records shard hashes and exclusions.
This is a partial collection index. No images or recordings are redistributed,
and individual media may have different rights.

## WordPress.org plugins

The [WordPress.org plugin API](https://api.wordpress.org/plugins/info/1.2/)
provides directory metadata. The monthly refresh pages through the directory,
deduplicates slugs and checks the observed count against the reported total.
Domain assignment uses declared tags, with prior assignments retained to keep
listing IDs stable. Versions, update dates and installation counts are source
declarations. Directory inclusion does not certify security or compatibility.

## Obsidian community plugins

The weekly importer indexes plugin identifiers and repository references from
the official [community directory](https://github.com/obsidianmd/obsidian-releases).
Source links are pinned to a commit. Directory membership does not establish
pricing or security.

## NIST security and privacy controls

The weekly importer reads the pinned [NIST OSCAL catalog](https://github.com/usnistgov/oscal-content)
for SP 800-53 revision 5. It indexes control and enhancement identifiers,
titles, families and status, with links to the NIST explorer and source revision.
The [NIST license notice](https://github.com/usnistgov/oscal-content/blob/main/LICENSE.md)
applies to the source. The manifest records the catalog version and SHA-256.
Listings are references, not compliance assessments or certifications.

## IANA service registry

## NAICS industry classification

The monthly importer reads the U.S. Census Bureau's
[2022 six-digit NAICS codes](https://www.census.gov/naics/2022NAICS/6-digit_2022_Codes.xlsx).
The index retains industry codes and titles. These classify establishments in
the U.S. statistical system and do not identify individual companies.

## O*NET occupations and tasks

The weekly importer reads the current [O*NET Database](https://www.onetcenter.org/database.html)
occupation and task tables. Listings retain the O*NET-SOC code and task identifier.
Source attribution and exceptions are described in the [license](https://www.onetcenter.org/license_db.html).
Descriptions are excerpted and domain assignments follow broad occupational groups.

## IANA service registry

The weekly protocol importer also indexes HTTP status codes, DNS record types,
URI schemes, link relations and character sets from the official IANA CSV
registries. Entries link to their registry and retain source references.

The weekly importer also indexes named entries from the
[IANA service registry](https://www.iana.org/assignments/service-names-port-numbers/).
Each listing identifies a registered port and transport. A registration does
not establish that a service is running or safe to expose.

## IANA language registry

The weekly importer indexes registered BCP 47 language, script, region, variant,
extlang and historical tag records from the [IANA registry](https://www.iana.org/assignments/language-subtag-registry).
Deprecated records remain marked for reference. Registry membership does not
establish translation support or the number of speakers.

## Europe PMC open-access research

The weekly importer samples journal articles and reviews across twelve subject
queries using the [Europe PMC REST API](https://europepmc.org/RestfulWebService).
It requires an explicit CC BY or CC0 license, open-access status and a DOI,
excludes retraction and editorial records, and deduplicates DOIs against other
catalog sources. Citation metadata is retained with author and source links.
The index does not redistribute abstracts or full text. Check the article for
the exact license version and complete attribution. Query-based domain labels
are approximate and the sample is not a comprehensive literature index.

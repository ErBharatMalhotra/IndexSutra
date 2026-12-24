# Architecture

## Data flow

```text
GitHub search -> candidate artifact -> human review -> resource JSON -> validation
                                                        |
                                                        v
                                           static build + JSON exports
                                                        |
                                           website / local API / MCP
```

The repository is the source of truth. Individual records live in `data/resources/` and attributed snapshots in `data/indexes/`. The website loads a generated catalog and searches it in the browser. The build emits static JSON, individual resource files and SVG badges. The Node HTTP server serves the build and exposes a filtered read API.

The MCP server uses stdio and reads the repository catalog. It does not run third-party tools or install packages.

## Discovery

The discovery script searches selected public GitHub topics, skips canonical matching catalog URLs and writes suggestions to a local cache. GitHub Actions schedules it daily and uploads the result as an artifact. Topic coverage is incomplete, search results are rate-limited, and scheduled runs may be delayed.

Daily link checks rotate through seven deterministic shards and contact only allowlisted source hosts using HEAD without following redirects. Scheduled runs restore the previous report baseline from the Actions cache when available and upload a new report. Header changes are hints for review.

No discovered repository is automatically approved. A human must inspect the source, deduplicate alternate URLs and create a catalog record.

## Trust boundaries

- Resource descriptions and external links are untrusted input.
- Validation checks structure, not the truth or safety of a project.
- The frontend escapes displayed text and permits only HTTPS external links.
- CI workflows use read-only repository permissions except the explicitly triggered Pages deployment.
- No user accounts, payment processing or hosted model inference are required.

# Architecture

## Catalog

Individual submissions live in `data/resources/`. Source adapters generate attributed snapshots in `data/indexes/`. The catalog loader validates fields and canonical URL uniqueness, attaches scoped evidence and excludes confirmed missing links and unavailable GitHub repositories. Imported source metadata remains available for future rechecks.

The website fetches a compact search index and loads full resource details on demand. Static builds also generate individual HTML pages, paginated topic pages, JSON exports, badges and sitemaps. The Node server exposes a filtered read-only HTTP API. The stdio MCP server reads the same catalog.

## Updates

Scheduled jobs refresh licensed source snapshots, rotate Wikidata classes and Crossref topics, check GitHub repositories and public HTTPS links, and discover GitHub candidates across domains. The workflow opens a draft pull request for review. A merge triggers validation and Pages deployment.

Source adapters have different evidence scopes. GitHub visibility is repository-level. HTTP status is a link response at a date. Crossref metadata identifies a publication. Wikidata website claims are sourced statements. None of these checks certifies content safety or quality.

## Trust boundaries

- External names, descriptions and URLs are untrusted and escaped when rendered.
- The public link checker rejects private addresses, pins the resolved public address and does not follow redirects.
- Source licenses and notices are retained. Unclear licenses are not imported by the curated adapter.
- Submission and discovery proposals require human review before merging.
- The application does not execute indexed projects or require paid model inference.

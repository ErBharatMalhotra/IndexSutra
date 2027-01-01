# Developer access

## Static exports

Static search data is partitioned by topic at `/data/search/<domain>.json.gz` as gzip-compressed JSON. The website uses the browser's DecompressionStream API. Download and gunzip the shards for programmatic use. The former internal uncompressed search files and `/data/catalog.json` are no longer generated. The public `/api/v1/resources.json` and domain/type endpoints remain uncompressed JSON.

After building, serve `dist/` from any static host.

| Path | Response |
| --- | --- |
| `/api/v1/resources.json` | Version, count and all resources |
| `/api/v1/types.json` | Category labels and counts |
| `/api/v1/coverage.json` | Counts by topic and evidence scope |
| `/api/v1/domains/<domain>.json` | Resources for a topic |
| `/api/v1/types/mcp.json` | Resources of one category |
| `/api/v1/resources/<id>.json` | One resource |
| `/badges/listed.svg` | Shared listing badge, linked to the individual resource in README Markdown |

Legacy per-resource badge URLs remain available for previously published entries.

The website also offers an opt-in live search of Crossref, DataCite and Open Library. Queries are sent directly to those providers after the visitor requests it. These transient results are outside the local catalog and its coverage counts. Provider availability and rate limits apply.

For GitHub Pages, prefix paths with the repository base URL. Static files do not support server-side query parameters.

## Local HTTP API

Run `npm run dev` or build and run `npm start`.

```text
GET /api/v1/resources?q=coding&type=agent&limit=20&offset=0
GET /api/v1/resources/opencode
GET /api/v1/types
```

Search matches all whitespace-separated words across names, summaries, types and tags. Optional filters include `type`, `domain`, `tag` and `pricing`. Use `GET /api/v1/domains` for topic labels and counts. Limit defaults to 30 and is capped at 100. Responses include `total`, `limit`, `offset` and `resources`.

The `quality` filter accepts `public-repo`, `active-repo` (public and not archived), or `reachable-link` (a successful HTTPS HEAD or limited GET check). These are source signals and do not certify code or content.

The local server is read-only and binds to 127.0.0.1 by default. It is a development server, not a hardened public service.

## MCP

Run `node scripts/mcp.js` from the project directory. Configure your MCP client with the absolute path to that file.

```json
{
  "mcpServers": {
    "indexsutra": {
      "command": "node",
      "args": ["/absolute/path/to/IndexSutra/scripts/mcp.js"]
    }
  }
}
```

Available tools are `search_resources`, `get_resource`, `list_categories` and `list_domains`. The server reads only the local catalog. On Windows, escape backslashes in JSON or use forward slashes in the path.
# Identifier search

The catalog search also matches IndexSutra IDs and recorded source identifiers, including DOI, ClinicalTrials.gov, ROR, RFC, OpenAlex and Open Library identifiers. Use the identifier as the `q` parameter. Search uses the metadata recorded in the snapshot and does not resolve external URLs.

## Packed API v3 visibility

The v3 manifest lists raw pack `count` and published `visibleCount`. The
site-root-relative `overlays` URL points to a gzip JSON object keyed by resource
ID. Apply each overlay to its raw record and omit records with
`unavailable: true`. The source snapshot remains intact for provenance. The
manifest total and website search count only visible records.


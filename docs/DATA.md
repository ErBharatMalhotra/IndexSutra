# Catalog format

Each resource is a JSON object in `data/resources/<id>.json`. IDs are stable lowercase slugs. Changing an ID breaks links and badges.

A machine-readable description is available in [resource.schema.json](resource.schema.json). The built-in validator also checks catalog-wide duplicates and filename consistency.

```json
{
  "id": "example-tool",
  "type": "tool",
  "name": "Example Tool",
  "summary": "A short original description.",
  "url": "https://example.org",
  "source": "https://example.org/docs",
  "tags": ["coding", "local"],
  "pricing": "unknown",
  "reviewedAt": null
}
```

Required fields are `id`, `type`, `name`, `summary`, `url`, `source` and `tags`. URLs must use HTTPS. Tags use lowercase letters, digits and hyphens.

Supported types are `tool`, `agent`, `mcp`, `skill`, `api`, `model`, `dataset`, `framework`, `plugin`, `prompt`, `workflow`, `project`, `list`, `website`, `course`, `book`, `paper`, `reference`, `community`, `software` and `service`.

Optional `domain` selects a topic from the schema. Entries without a domain default to `ai`. Optional `via` points to the upstream index. Optional `access` holds upstream-reported `auth` and `cors` strings for API references. These values require independent verification.

Optional fields include `pricing` with `free`, `freemium`, `paid` or `unknown`, `reviewedAt` as YYYY-MM-DD or null, and `contributor` as a GitHub handle. A free software license does not necessarily mean a hosted service is free.

The `source` URL should support the description. One URL does not prove every claim. Reviewers should check details before assigning a date. Entries do not currently carry per-claim evidence or structured pricing limits.

The validator rejects duplicate IDs and canonical URLs. GitHub repository URLs are compared without query strings, fragments, trailing slashes or the .git suffix. Other alternate URLs still require human review.

## Imported snapshots

Arrays in `data/indexes/*.json` are loaded alongside individual records. The import scripts pin provenance to an upstream commit and check the source license before writing. The Awesome sources are CC0. Public APIs is MIT and its notice is included in `third-party/`. Review snapshot diffs before merging. Do not import sources with unclear redistribution terms.

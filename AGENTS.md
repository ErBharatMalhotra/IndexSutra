# Project guidance

IndexSutra is a community-maintained AI resource index. The source of truth is `data/resources/` and `data/indexes/`.

## Development

- Use Node.js 20 or newer and the built-in modules already in the project.
- Run `npm test`, `npm run validate` and `npm run build` after changes.
- Keep the static site deployable under a repository subpath.
- Keep public read APIs and the MCP server free of write or execution capabilities.

## Catalog changes

- Add one JSON file per resource, named after its stable ID.
- Use original descriptions and link an official source.
- Leave unknown pricing and review dates unknown.
- Never publish discovery candidates without review.
- Never commit tokens, private data or generated caches.

## Boundaries

Do not treat catalog validation or badges as security certification. Review new external hosts before adding them to the link-check allowlist.

- Imported snapshots must retain provenance and license notices. Run importers deliberately and review their diffs.

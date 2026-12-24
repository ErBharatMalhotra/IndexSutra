# IndexSutra

An open, community-maintained index of resources across AI, development, security, education, media, gaming, reading, science, business and other topics. Browse curated lists, APIs, software, courses and more.

## Getting started

Requirements: Node.js 20 or newer. No paid services or package installation are required for the local site.

```sh
npm run validate
npm test
npm run dev
```

Open http://localhost:3000. Set `PORT` to use a different port. The development command builds once and starts the server. Re-run it after editing source files.

## What is included

- Searchable, categorized directory with shareable filters, resource details and curated collections
- Resource submissions as downloadable JSON, plus a GitHub issue link when configured
- Listed-project SVG badges and optional contributor badges generated from accepted entries
- Scheduled GitHub discovery across AI and rotating non-AI topics, producing review candidates
- Reproducible imports from CC0 Awesome indexes and the MIT Public APIs list
- Topic, resource-type, tag and pricing filters with shareable URLs
- Static JSON exports, a local filtered search API and a read-only MCP server
- Validation, tests, CI and an optional GitHub Pages deployment workflow

The catalog contains approximately 3,900 entries. It includes curated-list references, 2,670 API references and individually added resources, including links to FMHY sections. Imported entries retain their upstream source and revision. They have not all been independently reviewed. Pricing remains unknown until a product or list-access review provides evidence. Repository licenses are shown separately. A listing does not certify safety or quality.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Build and serve locally |
| `npm run build` | Generate the static site in `dist/` |
| `npm start` | Serve the existing build |
| `npm run validate` | Validate all catalog records |
| `npm test` | Run automated tests |
| `npm run import:awesome` | Refresh the CC0 sindresorhus Awesome snapshot |
| `npm run import:awelist` | Refresh the CC0 awelist snapshot |
| `npm run import:public-apis` | Refresh the MIT Public APIs snapshot |
| `npm run discover` | Fetch GitHub suggestions into `.cache/candidates.json` |
| `npm run check:links` | Check approved source hosts and write a link report |
| `npm run mcp` | Start the local stdio MCP server |

Discovery uses the GitHub Search API. An optional `GITHUB_TOKEN` environment variable increases the available rate limit. Do not commit tokens. The scheduled workflow uploads candidates for review and never publishes them automatically.

The daily link workflow checks a rotating seventh of the catalog on hosts listed in `data/check-hosts.json` and does not follow redirects. HTTP errors and redirects need review because some sites reject automated requests. To compare future checks against a baseline, run `npm run check:links -- --save-baseline` and review the generated `data/link-baseline.json` before committing it. Reports flag changes in available response headers or status. Scheduled runs retain their previous baseline in the GitHub Actions cache when available.

## Repository layout

```text
data/resources/       One JSON file per manually added resource
data/indexes/         Imported, attributed catalog snapshots
public/               Website source
src/catalog.js        Types, validation, search and badge generation
scripts/              Build, server, discovery and MCP entry points
test/                 Automated tests
docs/                 Architecture, API, schema and roadmap
.github/workflows/    Validation, discovery and Pages deployment
dist/                 Generated output (ignored by Git)
```

## Publish

Create a GitHub repository and push this project. In repository Settings → Pages, select GitHub Actions as the source. The **Publish GitHub Pages** workflow runs on pushes to main or master and can also be run manually. The build uses the GitHub repository name for submission links. For a local build, set `INDEXSUTRA_REPOSITORY=owner/repo` to enable them.

GitHub Pages serves static files only. The filtered HTTP API requires the Node server. The MCP server runs locally and reads the catalog from the repository.

## Contribute

Read [CONTRIBUTING.md](CONTRIBUTING.md), [the data format](docs/DATA.md) and [the architecture](docs/ARCHITECTURE.md). Add or correct a record through a pull request. Use the website form to prepare a JSON file when convenient.

## License

Code is MIT-licensed. Original catalog descriptions are available under CC0 as described in [DATA-LICENSE.md](DATA-LICENSE.md). Imported data retains its upstream terms and attribution. The Public APIs MIT notice is in [third-party/public-apis-LICENSE.txt](third-party/public-apis-LICENSE.txt). Linked resources retain their own licenses and trademarks.

## Imported sources

- [sindresorhus/awesome](https://github.com/sindresorhus/awesome) and [awelist/awesome](https://github.com/awelist/awesome) publish CC0 list indexes.
- [Public APIs](https://github.com/public-apis/public-apis) provides the MIT-licensed API snapshot. Authentication and CORS values are upstream claims and may have changed.
- [FMHY](https://fmhy.net/) section links are navigation references. Its underlying listings are not copied into this catalog.

Import commands fetch the latest upstream revision and replace their own snapshot. Review the diff, source licenses and duplicates before committing. Imports are not run automatically by scheduled workflows.

## Free list access

The Free filter on curated lists means the index itself was publicly readable at the recorded check date. Linked products may have separate prices. Unchecked entries remain unknown. Run `npm run check:list-access` for a report, or append `-- --save` to update `data/list-access.json` after reviewing the results. The checker only requests public GitHub and FMHY pages without credentials or redirects.

See [Operations](docs/OPERATIONS.md) for the local FMHY explorer, review queue, pricing evidence, scheduled draft PRs and deployment settings.

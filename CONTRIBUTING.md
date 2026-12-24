# Contributing

Thank you for improving IndexSutra.

## Add a resource

1. Search the directory for an existing entry.
2. Create `data/resources/your-resource-id.json` using the format in [docs/DATA.md](docs/DATA.md).
3. Link to an official source and write a short original description.
4. Leave unknown fields unknown. Only add a review date after checking the source.
5. Run `npm run validate` and `npm test`.
6. Open a pull request explaining the resource and source.

The website can also prepare a downloadable JSON file or a prefilled GitHub issue when the repository is configured.

## Review guidelines

- Check relevance, source ownership, duplicate URLs and accurate descriptions.
- Never add credentials, private data, copied marketing text or unsupported claims.
- A project owner may submit their own work. Apply the same review standards to every entry.
- A maintainer verifies any claimed contributor handle before merging it.
- A listed-project badge means inclusion only. It does not imply endorsement, security review or a quality ranking.
- Automated discovery produces suggestions. A maintainer decides what to publish.

## Code contributions

Run the test suite and build before opening a pull request. Describe the change and any compatibility implications.

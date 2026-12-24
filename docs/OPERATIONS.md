# Operations

## Local development

Run `npm run dev` to build and start the site. Development mode refreshes the FMHY wiki link explorer in the background and every 24 hours while the server runs. Git is required for that explorer. Run `npm run refresh:fmhy` to refresh it manually. The cache stays in `.cache/` and is never committed. The explorer extracts link labels and destinations, with source links; notes remain at FMHY.

The static site includes the full IndexSutra topic directory and source-attributed catalog snapshots. The FMHY wiki explorer requires the Node server and local cache. On static hosting, its page links to the original FMHY site. Obtain appropriate rights before redistributing any additional source content.

## Review and publishing

Run `npm run discover`, then `npm run review -- list`. Use `npm run review -- approve ID` after checking a candidate, or `npm run review -- reject ID reason` to record a rejection. Approved records and decisions are local changes to review and commit. `npm run review -- propose 10` prepares unreviewed drafts for a pull request.

The scheduled Catalog Updates workflow refreshes licensed snapshots and proposes new records in a draft PR. It stops proposing while an earlier catalog PR is open. Review the diff and source terms before merging. The issue workflow prepares a draft PR when the repository owner labels a valid submission `catalog-review`. Issue submissions are treated as data.

Set repository variables `CATALOG_COMMIT_NAME` and `CATALOG_COMMIT_EMAIL` to the desired public commit identity. GitHub Actions needs permission to create pull requests. Drafts require human review and merging. No automated workflow directly merges changes.

## Pricing

`npm run pricing` reports coverage. After checking the provider's pricing page, run `npm run pricing -- ID freemium https://example.org/pricing "Review note"` to record a product-level review. Unknown remains the default.

`npm run audit:licenses -- --save` checks public GitHub repository licenses using a GitHub token or authenticated gh CLI. A repository license describes the code and does not establish hosted-service pricing. List-access checks are separate. Recheck prices and source links regularly.

## Deployment

GitHub Pages builds the static catalog after pushes to main or master. Enable Pages with GitHub Actions as its source. The Node API and local FMHY explorer require a Node server; static JSON and badges work on Pages. Set repository variables for the automation identity before enabling the proposal workflows.

Run `npm run audit:lists -- --save` to verify public GitHub list visibility in batches. The result records list access, not the prices of linked resources. Repository and product pricing are checked separately.

To run the local FMHY refresh with `npm start`, set `INDEXSUTRA_FMHY_REFRESH=1`. The default production server does not fetch source data automatically.

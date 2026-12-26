# Lifespan.wiki

A small, independent trial finder for people looking for aging research, relatives helping them and communities following the evidence. The application runs from plain static files. No analytics, accounts, trackers, API key or database are required.

## Run it

Open `portable/Lifespan.html` after building, or serve the `dist` directory from any static host. On a laptop, run `python -m http.server 8080 --bind 127.0.0.1 --directory dist` and open http://127.0.0.1:8080/. Browser location services normally require HTTPS or localhost. Print, calendar downloads, local storage and clipboard support depend on browser permissions. City search needs no permission.

For an example search, enter San Antonio, Texas and age 68. Try the plain-language guide filter. The results will change as studies enroll or close. Treat all results as leads for a conversation with the research team.

## How the listings work

The initial December 22, 2026 ClinicalTrials.gov snapshot contains 25 hand-selected studies with editorial summaries plus 387 additional listings. The 412 distinct study IDs span 529 listed locations in 49 countries and regions. A location is a registry entry and may share a facility with other studies. The initial study-wide counts are 311 recruiting and 101 not yet recruiting. The finder flags past completion months as “Check with site” and omits them from recruiting results. Study and site recruitment can differ.

- The full search ranks open studies first and prioritizes guides within a status group. Locations are matched locally against cities, regions, countries and exact US state abbreviations. Nearby distances use straight lines to registry coordinates that can refer to city centers. The location filter and the recruiting filter together require an explicitly recruiting matching site.
- The 25 guides summarize entry criteria and practical commitments, with team contacts for study inquiries. Read `data/README.md` for details. Volunteer eligibility cannot be inferred from age alone.
- `data/collect.py` retrieves an additional set of recruiting and upcoming interventional studies using a fixed registry query for aging, ageing, biological aging, healthy aging, longevity and frailty. `data/index.mjs` retains entries with a specified adult minimum age, a city, a country and an aging-related condition. It excludes duplicate study IDs and groups records by the first intervention type. Condition and intervention matches are approximate. The additional listings are marked and link to the official registry for full details and contacts. Their abbreviated fields are not medical summaries.
- The online site downloads a shared JSON feed from GitHub at startup and checks every six hours while visible. “Check for updates” also works on demand. Search criteria, bookmarks and location are never sent in that request. The portable HTML opens with its own data and only requests an update when you choose to. If the download fails, the current data remain visible with the source date. A saved study that leaves the selection retains its registry link.
- The calendar includes guided studies and other saved listings. Exports are explicit check-in reminders. A month without an exact day uses the first of that month, or today if that month has already started, for reminders. Actual study dates and publication dates can differ. Downloaded calendars and printed documents may reveal which studies somebody is considering.
- The evidence board compares selected outcomes and limitations. Its 8 comparisons link to 29 distinct papers. There is no composite score or treatment recommendation.

## Update and verify

[GitHub Actions](https://github.com/KhosrowII/rapamycin-wiki/actions/workflows/lifespan.yml) runs the registry job daily at 15:17 UTC, on relevant pushes to main and on manual dispatch. Its scheduled start may be delayed. A successful run publishes [snapshot.json](https://github.com/KhosrowII/rapamycin-wiki/blob/lifespan-data/snapshot.json) and the [latest receipt](https://github.com/KhosrowII/rapamycin-wiki/blob/lifespan-data/receipt.json) together on the `lifespan-data` branch. This does not redeploy code or alter reviewed summaries. Look for `reviewQueue` in the receipt. A material change holds the affected guide for review. New matching studies can appear as registry listings. The evidence comparisons are editorial and maintained separately.

The source snapshot on `main` is a dated fallback. For a release build, run these commands in `lifespan/` with Python 3.10+ and Node 22.

```sh
python -B -m unittest discover -s data
python -B data/update.py
python -B data/update.py --check
npm ci --ignore-scripts
npm test
```

See [data maintenance](data/README.md) for review and reapproval. For an offline data build with Node alone, use `node build.mjs`. The build emits `dist/records.js`, `portable/snapshot.json` and a single portable HTML file. Host `dist/` to release the interface. A fork must configure its own feed branch, change the repository guard in the workflow and update the URL in `dist/app.js` before use.

[Submit a correction](https://github.com/KhosrowII/rapamycin-wiki/issues/new?template=correction.yml) with a public source and a study ID. Omit personal or medical information. Only the study team can address participation questions.

## An optional forum embed

Only use the following after hosting the static directory at a public URL where framing is allowed. Replace the example host with your public host. The embedded view is designed for a column at least 320 pixels wide. Set a descriptive title and retain an ordinary link alongside it in case a browser restricts embedded storage.

```html
<iframe title="Healthy aging trial finder" src="https://example.org/?embed=1" loading="lazy" width="100%" height="780" style="border:0" referrerpolicy="no-referrer"></iframe>
```

The calendar and evidence board can be opened at `/#calendar` and `/#evidence`. Direct item links use a registry ID such as `/#NCT06658093` or a topic such as `/#rapamycin`. Search filters and precise coordinates are never placed in links. Bookmarks use the browser's local storage.

## Sources and credits

The registry data are adapted from [ClinicalTrials.gov](https://clinicaltrials.gov/), U.S. National Library of Medicine, under its [terms and conditions](https://clinicaltrials.gov/about-site/terms-conditions). The [NIH guide](https://clinical.nih.gov/what-expect-during-clinical-trial) and [NLM participant questions](https://support.nlm.nih.gov/knowledgebase/article/KA-03845/en-us) inform the taking-part guide. Research sources are attached to each evidence entry in `data/evidence.json`. This is an independent selection. No affiliation with a sponsor, forum, government agency or research institution is implied.

The artwork in `dist/assets/trail.webp` was made with the built-in image generation tool. See ARTWORK.md for the prompt. DM Sans and Fraunces are distributed through Fontsource, and icons use Lucide. Their license texts are in `dist/assets`.

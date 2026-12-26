# Healthy aging trial data

This is a curated starting point for conversations with study coordinators. It cannot determine eligibility, recommend a treatment or confirm an open appointment. Check the linked registry entry and ask the study team before making travel plans or decisions about care.

There are two types of entry. Guides include human-written summaries. Registry listings come directly from a broader search and link to the original records. The initial December 22, 2026 snapshot included 25 guides and 387 additional registry listings. See [the update receipt](receipt.json) for the actual counts and dates in this copy.

## What the selection covers

The initial search combined registry conditions such as healthy aging, aging and longevity with study titles about biological aging and interventions including rapamycin, exercise, supplements and nutrition. Follow-up searches included mobility, physical function and frailty. The selection prioritizes interventions and outcomes relevant to aging, explicit criteria, study locations and usable inquiry contacts. It includes people with specific eligibility requirements as well as healthy volunteers. Disease treatment alone or a drug name alone was insufficient for selection. A number of studies evaluate short-term measurements such as blood markers. These cannot by themselves establish that people will live longer.

Coverage is selective. A missing entry, city or country does not establish that no suitable local trial exists. Search [ClinicalTrials.gov](https://clinicaltrials.gov/search) as well. The inclusion of a study does not establish that it is safe, effective or endorsed by the U.S. government. Only the research team can determine eligibility.

Every update also searches for recruiting and upcoming interventional studies using the fixed condition query in `collect.py`. The search includes healthy aging, healthy ageing, longevity, biological aging, aging and frailty. The site keeps registry listings with a matching aging-related condition, a specified minimum age of at least 18 years and a site with both a city and a country. It deduplicates by NCT identifier, giving a current guide precedence. It groups the extra records by first intervention type and displays the first listed primary outcome and its time frame. The registry entries omit contact names, telephone numbers and email addresses. Readers can find current contacts through the original source.

## Data and editorial changes

Source data come from the [U.S. National Library of Medicine, ClinicalTrials.gov](https://clinicaltrials.gov/), using the [public API](https://clinicaltrials.gov/data-about-studies/learn-about-api). See the [terms and conditions](https://clinicaltrials.gov/about-site/terms-conditions). Registry contacts are for study inquiries. Do not use them for marketing or promotions.

- The selection file contains an ordered list of NCT identifiers and original editorial copy. Titles are shortened. Categories, intervention labels, questions, key criteria, activities, time commitments and short outcome labels summarize selected sections of the registry. The summaries omit details, including some risks and exclusions. Notes may highlight discrepancies. The VITAL-H note compares the [ARPA-H announcement](https://arpa-h.gov/explore-funding/awards/4176) with the [registered protocol](https://clinicaltrials.gov/study/NCT07923630). The registry determines what the listing displays.
- Each record includes its NCT identifier, source URL, official title or brief title when necessary, listed conditions, lead sponsor and registry enrollment count and type. Projected enrollment does not tell readers how many places are left.
- Age bounds are converted from a registry string to whole years. Missing bounds are null. Individual groups can have narrower age limits. For example, FAXAge includes a separate reference group. The registry sex and healthy-volunteer fields are preserved and cannot resolve other eligibility requirements.
- Study and site recruitment statuses are separate. A blank site status means the registry did not supply one. Site coordinates may refer to a city center. Distances calculated with them are approximate and cannot establish an address or travel time.
- Site details include only the facility, city, state, country or territory, postal code, status, available registry coordinates and study inquiry contacts. Contact and backup entries with a telephone number or email address are retained, ignoring other investigator roles. Whitespace is trimmed, telephone extensions appended and duplicates removed within a single contact list. Central contacts may also appear at individual sites. Names, including facility spellings, are as supplied.
- Date fields preserve the precision and estimated or actual designation of the source. Primary completion means collection of the final data for the primary outcome. It does not predict a publication date. A start date does not confirm that enrollment has opened. The last public update, sponsor verification month and registry processing date can differ.
- Only the fields described here are exported. The full registry records, including detailed protocol descriptions, remain available through the source links. No visitor information is sent to the API by this script.

## Scheduled or manual update

Use Python 3.10 or newer and Node.js 22. Neither the registry update nor the website build needs third-party packages. Run these commands from the website root.

```sh
python -B data/update.py
python -B data/update.py --check
python -B -m unittest discover -s data
node build.mjs
```

The first command refreshes the selected studies and discovers new registry entries in a single run. It sends only fixed public queries and study identifiers. It compares the registry version before and after the download, verifies every record and checks the expected number of pages and results. Unexpected duplicates, invalid fields, inconsistent versions, missing selected IDs, or a loss of more than half of the previous raw results, published studies or locations stop the update. A failed validation leaves the old files intact.

The second command verifies the local files offline. `data/receipt.json` records the registry processing date, UTC retrieval time, study and site counts, guides awaiting review and checksums of the three source datasets. Counts use the website's own filters in `index.mjs`. A study-wide recruiting flag can include sites that have not opened. The recruiting site count requires both the study and the site to be recruiting. The third command exercises the update and failure paths with offline tests.

For a scheduled build, run this sequence with no review flags. Only publish after the commands and website tests succeed. Keep `data/trials.json`, `data/discovery.json` and `data/receipt.json` from the same run together. Downloaded offline copies do not update by themselves.

## Editorial review

Changes to study descriptions, design, interventions, outcomes, eligibility criteria or conditions automatically remove the affected guide. The update still processes the remaining records. A held study can appear as a registry-only entry if it meets the broader search rules. No previous editorial summary is included for it. Site, status, contact and date changes alone do not block guides.

The updater prints a URL for each held guide and lists it in the receipt's `reviewQueue`. Check the registered protocol, revise the corresponding text in `data/selection.json`, then confirm the actual reviewed ID in place of the example below. Repeat the flag for each record that you have checked.

```sh
python -B data/update.py --reviewed NCT06658093
python -B data/update.py --check
node build.mjs
```

Keep the revised selection file alongside the updated datasets. For a new guide, add a key in `selection.json`, omit the review field, verify the source and use the same review process. The script calculates a content fingerprint for each reviewed protocol. The fingerprint detects edits to the underlying record, including changes to estimated enrollment. It cannot detect every conflict between a registry and a site's own information. Never pass all pending IDs to a scheduled job for automatic approval.

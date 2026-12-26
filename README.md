# Lifespan.wiki

[Open the trial finder](https://lifespan-trial-finder.quiet-macaw-6492.chatgpt.site/) · [Calendar](https://lifespan-trial-finder.quiet-macaw-6492.chatgpt.site/#calendar) · [Evidence](https://lifespan-trial-finder.quiet-macaw-6492.chatgpt.site/#evidence) · [Report a correction](https://github.com/KhosrowII/rapamycin-wiki/issues/new?template=correction.yml)

Find selected human studies on aging, compare locations and commitments, and prepare questions for the study coordinator. Age and location filters stay in your browser. A listing cannot confirm enrollment, eligibility, safety or benefit.

The current [site and data pipeline](lifespan/) live alongside the original project below. The [daily registry job](https://github.com/KhosrowII/rapamycin-wiki/actions/workflows/lifespan.yml) refreshes the [public feed](https://github.com/KhosrowII/rapamycin-wiki/tree/lifespan-data) from ClinicalTrials.gov. Check the [last successful receipt](https://github.com/KhosrowII/rapamycin-wiki/blob/lifespan-data/receipt.json) for dates, coverage and guides awaiting review.

The optional [educational Reddit quiz](community/) is available as source for moderator-led testing. It does not post automatically.

## Original project

# Rapamycin Wiki & Longevity Trial Finder

A Next.js app that combines:

- **Longevity Leaderboard**  
  Aggregates DrugAge, NIH-ITP & Orba data with GRADE badges.
- **Clinical Trial Calendar**  
  Auto-refreshing calendar of recruiting trials for rapalogs, senolytics, NMN, etc.

## 🚀 Quickstart

```bash
git clone https://github.com/KhosrowII/rapamycin-wiki.git
cd rapamycin-wiki
npm install
# fetch initial trials
python scripts/fetch_trials.py
npm run dev
```

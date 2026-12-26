// Compute the receipt with the same inclusion and deduplication logic as the website.
import fs from 'node:fs';
import {broader} from './index.mjs';

const {snapshot, raw} = JSON.parse(fs.readFileSync(0, 'utf8'));
const registry = broader(raw, snapshot.trials);
const all = [...snapshot.trials, ...registry];
const sites = all.flatMap(r => r.locations);
if (new Set(all.map(r => r.id)).size !== all.length) throw Error('Duplicate study');
if (!registry.length || !sites.length) throw Error('No usable registry studies or sites');
for (const r of all) {
  if (!r.title?.trim() || !r.sponsor?.trim() || !r.status || r.url !== 'https://clinicaltrials.gov/study/' + r.id)
    throw Error('Incomplete result ' + r.id);
  if (r.maxAge !== null && r.maxAge < (r.minAge ?? 0)) throw Error('Invalid age range for ' + r.id);
}
console.log(JSON.stringify({
  rawRecords: raw.records.length,
  guides: snapshot.trials.length,
  registryOnly: registry.length,
  total: all.length,
  recruiting: all.filter(r => r.status === 'RECRUITING').length,
  upcoming: all.filter(r => r.status === 'NOT_YET_RECRUITING').length,
  sites: sites.length,
  recruitingSites: all.filter(r => r.status === 'RECRUITING')
    .flatMap(r => r.locations).filter(l => l.status === 'RECRUITING').length,
  countries: new Set(sites.map(l => l.country).filter(Boolean)).size,
  awaitingReview: snapshot.reviewQueue.length,
}));

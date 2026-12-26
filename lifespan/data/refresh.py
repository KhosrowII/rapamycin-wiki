"""Refresh a reviewed selection from the public ClinicalTrials.gov API (Python 3.10+)."""
import argparse
import copy
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import time
import urllib.parse
import urllib.request

HOME = Path(__file__).resolve().parent
API = 'https://clinicaltrials.gov/api/v2/'
NOTES = HOME / 'selection.json'
OUTPUT = HOME / 'trials.json'
STATUSES = {
    'NOT_YET_RECRUITING', 'RECRUITING', 'ENROLLING_BY_INVITATION', 'ACTIVE_NOT_RECRUITING',
    'COMPLETED', 'SUSPENDED', 'TERMINATED', 'WITHDRAWN', 'UNKNOWN'
}


def registry_version():
    version = fetch('version')['dataTimestamp']
    dt.datetime.fromisoformat(version.replace('Z', '+00:00'))
    return version


def iso_date(value, partial=False):
    if partial and re.fullmatch(r'\d{4}-\d{2}', value):
        value += '-01'
    return dt.date.fromisoformat(value)


def validate_location(site):
    geo = site.get('geoPoint')
    if geo is not None and not (-90 <= geo['lat'] <= 90 and -180 <= geo['lon'] <= 180):
        raise ValueError('Invalid registry site coordinates')
    if site.get('status') and site['status'] not in STATUSES:
        raise ValueError('Invalid site recruitment status')
    if any(not isinstance(site.get(k, ''), str) for k in ('city', 'country', 'state', 'facility', 'zip')):
        raise ValueError('Invalid registry location data')


def fetch(route):
    req = urllib.request.Request(API + route, headers={
        'Accept': 'application/json', 'User-Agent': 'Lifespan-Trials-Refresh/1.0'
    })
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=35) as response:
                return json.load(response)
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(2 ** (attempt + 1))


def save(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile('w', dir=path.parent, delete=False, encoding='utf-8') as f:
        json.dump(value, f, ensure_ascii=False, indent=2, allow_nan=False)
        f.write(chr(10))
    os.replace(f.name, path)


def age(text):
    if not text:
        return None
    match = re.fullmatch(r'(\d+) Years?', text)
    if not match:
        raise ValueError(f'Unexpected age unit {text!r}. Review manually.')
    return int(match[1])


def contacts(entries):
    result = []
    for c in entries:
        if c.get('role') not in ('CONTACT', 'BACKUP') or not (c.get('phone') or c.get('email')):
            continue
        row = {k: c.get(k, '').strip() for k in ('name', 'phone', 'email')}
        if row['phone'] and c.get('phoneExt'):
            row['phone'] += ' ext. ' + c['phoneExt']
        if row not in result:
            result.append(row)
    return result


def location(site):
    loc = {k: site.get(k, '') for k in ('facility', 'city', 'state', 'country', 'zip', 'status')}
    loc['contacts'] = contacts(site.get('contacts', []))
    loc['geoPoint'] = site.get('geoPoint')
    return loc


def scientific_version(study):
    # A changed protocol can make an editorial summary unsafe. Status or site updates alone are fine.
    protocol = study['protocolSection']
    content = {key: protocol.get(key) for key in (
        'descriptionModule', 'designModule', 'armsInterventionsModule',
        'outcomesModule', 'eligibilityModule', 'conditionsModule'
    )}
    data = json.dumps(content, sort_keys=True, ensure_ascii=False).encode('utf-8')
    return hashlib.sha256(data).hexdigest()


def record(study, editorial):
    p = study['protocolSection']
    identifier = p['identificationModule']['nctId']
    if p['designModule'].get('studyType') != 'INTERVENTIONAL':
        raise ValueError('Not an interventional study: ' + identifier)
    s = p['statusModule']
    e = p['eligibilityModule']
    c = p.get('contactsLocationsModule', {})
    data = {
        'id': identifier,
        'url': 'https://clinicaltrials.gov/study/' + identifier,
        'title': editorial['title'],
        'officialTitle': p['identificationModule'].get('officialTitle') or p['identificationModule']['briefTitle'],
        'category': editorial['category'],
        'intervention': editorial['intervention'],
        'summary': editorial['summary'],
        'eligibility': editorial['eligibility'],
        'commitment': editorial['commitment'],
        'outcome': editorial['outcome'],
        'note': editorial.get('note', ''),
        'conditions': p['conditionsModule'].get('conditions', []),
        'status': s['overallStatus'],
        'minAge': age(e.get('minimumAge')),
        'maxAge': age(e.get('maximumAge')),
        'sex': e.get('sex', ''),
        'healthy': e.get('healthyVolunteers'),
        'sponsor': p['sponsorCollaboratorsModule']['leadSponsor']['name'],
        'verified': s.get('statusVerifiedDate', ''),
        'updated': s['lastUpdatePostDateStruct']['date'],
        'enrollment': p['designModule'].get('enrollmentInfo', {}).get('count'),
        'enrollmentType': p['designModule'].get('enrollmentInfo', {}).get('type', ''),
        'locations': [location(site) for site in c.get('locations', [])],
        'contacts': contacts(c.get('centralContacts', [])),
    }
    for field in ('start', 'primaryCompletion', 'completion'):
        info = s.get(field + 'DateStruct', {})
        data[field] = info.get('date', '')
        data[field + 'Type'] = info.get('type', '')
    return data


def validate(snapshot):
    if not snapshot['trials'] and not snapshot.get('reviewQueue'):
        raise ValueError('Empty study selection')
    processed = iso_date(snapshot['asOf'])
    ids = set()
    for r in snapshot['trials'] + snapshot.get('reviewQueue', []):
        key = r['id']
        if key in ids or not re.fullmatch('NCT[0-9]{8}', key):
            raise ValueError('Invalid or duplicate study: ' + key)
        ids.add(key)
        if r['url'] != 'https://clinicaltrials.gov/study/' + key or iso_date(r['updated']) > processed:
            raise ValueError('Check link or processing date: ' + key)
        if r['status'] not in STATUSES:
            raise ValueError('Unknown study status: ' + key)
    for r in snapshot['trials']:
        key = r['id']
        if not all(r[k].strip() for k in ('title','category','intervention','summary','eligibility','outcome','commitment','status')):
            raise ValueError('Missing required field: ' + key)
        for field in ('start','primaryCompletion','completion'):
            if r[field]:
                iso_date(r[field], partial=True)
        if r['maxAge'] is not None and (r['minAge'] or 0) > r['maxAge']:
            raise ValueError('Invalid ages: ' + key)
        for site in r['locations']:
            validate_location(site)


def check_selection(data, selection):
    validate(data)
    held = {r['id'] for r in data.get('reviewQueue', [])}
    if held - selection.keys() or [r['id'] for r in data['trials']] != [k for k in selection if k not in held]:
        raise ValueError('Study selection differs from the exported snapshot')
    for r in data['trials']:
        if any(r[k] != v for k, v in selection[r['id']].items() if k != 'review'):
            raise ValueError('Editorial data differs for ' + r['id'])


def refresh(selection, accept, *, version=None):
    ids = list(selection)
    if not ids or not all(re.fullmatch('NCT[0-9]{8}', i) for i in ids):
        raise ValueError('Expected a selection of NCT identifiers')
    if accept - set(ids):
        raise ValueError('Unrecognized study in --reviewed')
    source = {}
    input_date = (version or registry_version())[:10]
    for offset in range(0, len(ids), 50):
        query = urllib.parse.urlencode({'filter.ids': ','.join(ids[offset:offset+50]), 'pageSize': 50})
        batch = fetch('studies?' + query)
        for study in batch['studies']:
            key = study['protocolSection']['identificationModule']['nctId']
            if key in source:
                raise ValueError('Repeated study ' + key)
            source[key] = study
    if source.keys() != selection.keys():
        raise ValueError('Unexpected or missing records: ' + str(source.keys() ^ selection.keys()))
    dates = {r['derivedSection']['miscInfoModule']['versionHolder'] for r in source.values()}
    if dates != {input_date}:
        raise ValueError('Version dates differ across API responses. Retry after the registry refresh.')
    held = []
    reviewed = copy.deepcopy(selection)
    for key in ids:
        fingerprint = scientific_version(source[key])
        if key in accept:
            reviewed[key]['review'] = fingerprint
        if reviewed[key].get('review') != fingerprint:
            # Omit all curated text. The independent registry search may still find this study.
            state = source[key]['protocolSection']['statusModule']
            held.append({'id': key, 'url': 'https://clinicaltrials.gov/study/' + key,
                         'status': state['overallStatus'], 'updated': state['lastUpdatePostDateStruct']['date']})
    skipped = {r['id'] for r in held}
    snapshot = {
        'asOf': input_date,
        'fetchedAt': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
        'source': 'ClinicalTrials.gov',
        'trials': [record(source[key], reviewed[key]) for key in ids if key not in skipped],
        'reviewQueue': held,
    }
    check_selection(snapshot, reviewed)
    selection.update(reviewed)
    return snapshot


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=OUTPUT)
    parser.add_argument('--reviewed', action='append', default=[], metavar='NCTID',
                        help='Confirm one reviewed new or revised protocol. Repeat per study.')
    parser.add_argument('--check', action='store_true', help='Check saved snapshot offline.')
    args = parser.parse_args()
    selection = json.loads(NOTES.read_text(encoding='utf-8'))
    if args.check:
        data = json.loads(args.output.read_text(encoding='utf-8'))
        check_selection(data, selection)
    else:
        data = refresh(selection, set(args.reviewed))
        if args.reviewed:
            save(NOTES, selection)
        save(args.output, data)
    print(f"{data['source']} / {data['asOf']} / {len(data['trials'])} guides")
    for item in data.get('reviewQueue', []):
        print('Guide withheld pending review:', item['url'])


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, OSError) as err:
        sys.exit('Could not verify snapshot: ' + str(err))

"""Refresh guides and the registry index together, or verify both without network access."""
import argparse
import datetime as dt
import hashlib
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from collect import collect, validate_discovery
from refresh import HOME, check_selection, iso_date, refresh, registry_version, save


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def digest(obj):
    normalized = json.dumps(obj, sort_keys=True, ensure_ascii=False, allow_nan=False)
    return hashlib.sha256(normalized.encode('utf-8')).hexdigest()


def count(snapshot, raw):
    payload = json.dumps({'snapshot': snapshot, 'raw': raw}, allow_nan=False).encode('utf-8')
    output = subprocess.run(['node', str(HOME / 'count.mjs')], input=payload,
                            stdout=subprocess.PIPE, check=True, timeout=45)
    return json.loads(output.stdout)


def receipt(snapshot, raw, selection, version):
    check_selection(snapshot, selection)
    validate_discovery(raw)
    if snapshot['asOf'] != raw['asOf'] or raw['asOf'] != version[:10]:
        raise ValueError('Mixed registry processing dates')
    if iso_date(raw['asOf']) > dt.datetime.now(dt.timezone.utc).date():
        raise ValueError('Invalid future processing date')
    selected = {r['id']: r for r in snapshot['trials'] + snapshot['reviewQueue']}
    for row in raw['records']:
        key = row['identificationModule']['nctId']
        if key in selected:
            status = row['statusModule']
            if selected[key]['status'] != status['overallStatus'] or selected[key]['updated'] != status['lastUpdatePostDateStruct']['date']:
                raise ValueError('Registry search and guide versions conflict for ' + key)
    return {
        'source': 'ClinicalTrials.gov',
        'asOf': snapshot['asOf'],
        'registryTimestamp': version,
        'fetchedAt': snapshot['fetchedAt'],
        'counts': count(snapshot, raw),
        'reviewQueue': snapshot['reviewQueue'],
        'sha256': {name: digest(obj) for name, obj in (
            ('selection.json', selection), ('trials.json', snapshot), ('discovery.json', raw)
        )}
    }


def check(directory):
    saved = read(directory / 'receipt.json')
    computed = receipt(read(directory / 'trials.json'), read(directory / 'discovery.json'),
                       read(directory / 'selection.json'), saved['registryTimestamp'])
    if computed != saved:
        raise ValueError('Counts, source or digest mismatch. Rebuild both datasets before publishing.')
    return saved


def install(directory, files):
    # Stage and check every file before replacing any of them. The receipt is installed last.
    with tempfile.TemporaryDirectory(dir=directory) as temp:
        stage = Path(temp)
        for name, obj in files.items():
            save(stage / name, obj)
        check(stage)
        old = {}
        try:
            for name in files:
                path = directory / name
                previous = path.read_bytes() if path.exists() else None
                if previous is not None and read(path) == files[name]:
                    continue
                os.replace(stage / name, path)
                old[name] = previous
        except OSError:
            for name, data in old.items():
                if data is None:
                    (directory / name).unlink()
                else:
                    (stage / name).write_bytes(data)
                    os.replace(stage / name, directory / name)
            raise


def update(directory, reviewed):
    selection = read(directory / 'selection.json')
    version = registry_version()
    previous = read(directory / 'receipt.json') if (directory / 'receipt.json').exists() else None
    if previous and previous['registryTimestamp'] > version:
        raise ValueError('Registry API returned an older dataset than the active snapshot')
    snapshot = refresh(selection, reviewed, version=version)
    raw = collect(version=version)
    if version != registry_version():
        raise ValueError('Registry changed during the refresh. Retry with one consistent version.')
    snapshot['fetchedAt'] = dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')
    report = receipt(snapshot, raw, selection, version)
    if previous:
        for field in ('rawRecords', 'total', 'sites'):
            if 2 * report['counts'][field] < previous['counts'][field]:
                raise ValueError('Unexpected loss of over half of ' + field + '. Check the registry search.')
    install(directory, {'selection.json': selection, 'trials.json': snapshot,
                        'discovery.json': raw, 'receipt.json': report})
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    opts = parser.add_mutually_exclusive_group()
    opts.add_argument('--check', action='store_true', help='Verify the current files offline')
    opts.add_argument('--reviewed', action='append', default=[], metavar='NCTID',
                      help='Approve one revised guide after manual review. Repeat per study.')
    args = parser.parse_args()
    result = check(HOME) if args.check else update(HOME, set(args.reviewed))
    print('ClinicalTrials.gov processed', result['asOf'], '/ fetched', result['fetchedAt'])
    print(json.dumps(result['counts'], sort_keys=True))
    for item in result['reviewQueue']:
        print('Guide withheld pending review:', item['url'])


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError) as err:
        sys.exit('Could not verify registry update: ' + str(err))

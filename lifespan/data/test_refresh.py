"""Offline regression tests for the curated study export."""
import json
from copy import deepcopy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import collect
import refresh
import update


def sample():
    item = {
        'protocolSection': {
            'identificationModule': {'nctId': 'NCT00000001', 'briefTitle': 'Test title'},
            'sponsorCollaboratorsModule': {'leadSponsor': {'name': 'Test lab'}},
            'eligibilityModule': {'minimumAge': '65 Years', 'sex': 'ALL'},
            'designModule': {'studyType': 'INTERVENTIONAL'},
            'conditionsModule': {'conditions': ['Aging']},
            'statusModule': {'overallStatus': 'RECRUITING',
                             'startDateStruct': {'date': '2025-01', 'type': 'ACTUAL'},
                             'lastUpdatePostDateStruct': {'date': '2026-06-30'}},
            'contactsLocationsModule': {'locations': [
                {'city': 'A', 'status': 'RECRUITING'},
                {'city': 'B', 'status': 'COMPLETED'},
                {'city': 'C'}
            ]},
            'outcomesModule': {'primaryOutcomes': [{'measure': 'Walking speed'}]},
        },
        'derivedSection': {'miscInfoModule': {'versionHolder': '2026-07-01'}},
    }
    selection = {'NCT00000001': {k: 'test' for k in (
        'title', 'category', 'intervention', 'summary', 'eligibility', 'commitment', 'outcome'
    )}}
    selection['NCT00000001']['review'] = refresh.scientific_version(item)
    return item, selection


def run_refresh(item, selection, accept=None):
    batch = [] if item is None else [item]
    replies = [{'dataTimestamp': '2026-07-01T05:00:00'}, {'studies': batch}]
    with patch.object(refresh, 'fetch', side_effect=replies):
        return refresh.refresh(selection, accept or set())


class TestRegistry(unittest.TestCase):
    def test_snapshot(self):
        snapshot = json.loads(refresh.OUTPUT.read_text(encoding='utf-8'))
        refresh.check_selection(snapshot, json.loads(refresh.NOTES.read_text(encoding='utf-8')))

    def test_new_protocol_requires_review(self):
        item, selection = sample()
        item['protocolSection']['eligibilityModule']['minimumAge'] = '70 Years'
        held = run_refresh(item, selection)
        self.assertEqual(held['trials'], [])
        self.assertEqual(held['reviewQueue'][0]['id'], 'NCT00000001')
        self.assertNotIn('summary', held['reviewQueue'][0])
        result = run_refresh(item, selection, {'NCT00000001'})
        self.assertEqual(result['trials'][0]['minAge'], 70)
        self.assertEqual(result['reviewQueue'], [])
        self.assertEqual(run_refresh(item, selection)['trials'], result['trials'])

    def test_held_guide_does_not_block_others(self):
        item, selection = sample()
        second = deepcopy(item)
        second['protocolSection']['identificationModule']['nctId'] = 'NCT00000002'
        selection['NCT00000002'] = dict(selection['NCT00000001'])
        item['protocolSection']['outcomesModule']['primaryOutcomes'][0]['measure'] = 'Balance'
        second['protocolSection']['statusModule']['overallStatus'] = 'COMPLETED'
        with patch.object(refresh, 'fetch', return_value={'studies': [item, second]}):
            shot = refresh.refresh(selection, set(), version='2026-07-01T00:00:00')
        self.assertEqual([s['id'] for s in shot['trials']], ['NCT00000002'])
        self.assertEqual(shot['trials'][0]['status'], 'COMPLETED')
        self.assertEqual([s['id'] for s in shot['reviewQueue']], ['NCT00000001'])
        self.assertNotIn('summary', shot['reviewQueue'][0])

    def test_held_record_discovered_with_no_stale_summary(self):
        item, selection = sample()
        item['protocolSection']['eligibilityModule']['minimumAge'] = '70 Years'
        item['protocolSection']['contactsLocationsModule']['locations'][0]['country'] = 'Test land'
        held = run_refresh(item, selection)
        raw = {'asOf': held['asOf'], 'records': [item['protocolSection']], 'totalCount': 1}
        report = update.receipt(held, raw, selection, '2026-07-01T05:00:00')
        self.assertEqual(report['counts']['guides'], 0)
        self.assertEqual(report['counts']['awaitingReview'], 1)
        self.assertEqual(report['counts']['registryOnly'], 1)

    def test_site_status_and_date_precision(self):
        item, selection = sample()
        row = run_refresh(item, selection)['trials'][0]
        self.assertEqual([s['status'] for s in row['locations']], ['RECRUITING', 'COMPLETED', ''])
        self.assertEqual(row['start'], '2025-01')
        self.assertEqual(row['startType'], 'ACTUAL')
        self.assertIsNone(row['maxAge'])
        self.assertIsNone(row['healthy'])
        self.assertIsNone(row['locations'][0]['geoPoint'])

    def test_closure_is_imported(self):
        item, selection = sample()
        item['protocolSection']['statusModule']['overallStatus'] = 'WITHDRAWN'
        self.assertEqual(run_refresh(item, selection)['trials'][0]['status'], 'WITHDRAWN')

    def test_missing_or_mixed_snapshot(self):
        item, selection = sample()
        with self.assertRaisesRegex(ValueError, 'missing records'):
            run_refresh(None, selection)
        item['derivedSection']['miscInfoModule']['versionHolder'] = '2026-06-30'
        with self.assertRaisesRegex(ValueError, 'Version dates'):
            run_refresh(item, selection)

    def test_contact_roles(self):
        entries = [{'role': 'PRINCIPAL_INVESTIGATOR', 'name': 'A', 'phone': '123'},
                   {'role': 'CONTACT', 'name': 'B'},
                   {'role': 'BACKUP', 'name': 'C', 'phone': '1', 'phoneExt': '2'}]
        self.assertEqual(refresh.contacts(entries * 2), [{'name': 'C', 'phone': '1 ext. 2', 'email': ''}])

    def test_discovery_page_guard_and_contact_stripping(self):
        item, _ = sample()
        locs = item['protocolSection']['contactsLocationsModule']
        locs['centralContacts'] = [{'email': 'example@example.org'}]
        locs['locations'][0]['contacts'] = [{'phone': '123'}]
        version = '2026-07-01T05:00:00'
        with patch.object(collect, 'fetch', return_value={'studies': [item], 'totalCount': 2}):
            with self.assertRaisesRegex(ValueError, 'Incomplete'):
                collect.collect(version=version)
        with patch.object(collect, 'fetch', return_value={'studies': [item], 'totalCount': 1}):
            raw = collect.collect(version=version)
            result = raw['records'][0]['contactsLocationsModule']
            self.assertNotIn('centralContacts', result)
            self.assertNotIn('contacts', result['locations'][0])
        with patch.object(collect, 'fetch', return_value={'studies': [item, item], 'totalCount': 2}):
            with self.assertRaisesRegex(ValueError, 'Duplicate'):
                collect.collect(version=version)
        with patch.object(collect, 'fetch', return_value={'studies': [item], 'totalCount': 1}):
            with self.assertRaisesRegex(ValueError, 'date changed'):
                collect.collect(version='2026-08-01T05:00:00')

    def test_bad_update_preserves_all_prior_files(self):
        _, selection = sample()
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for name, value in [('selection.json', selection), ('discovery.json', {}), ('trials.json', {})]:
                refresh.save(folder / name, value)
            previous = {p.name: p.read_bytes() for p in folder.iterdir()}
            with patch.object(update, 'registry_version', return_value='2026-07-01T05:00:00'), \
                 patch.object(update, 'refresh', return_value={}), \
                 patch.object(update, 'collect', side_effect=ValueError('Incomplete')):
                with self.assertRaisesRegex(ValueError, 'Incomplete'):
                    update.update(folder, set())
            self.assertEqual(previous, {p.name: p.read_bytes() for p in folder.iterdir()})

    def test_receipt_checks_for_unannounced_edits(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for name in ('selection.json', 'trials.json', 'discovery.json', 'receipt.json'):
                (folder/name).write_bytes((refresh.HOME/name).read_bytes())
            update.check(folder)
            data = update.read(folder/'discovery.json')
            data['records'][0]['identificationModule']['briefTitle'] += ' Edit'
            refresh.save(folder/'discovery.json', data)
            with self.assertRaisesRegex(ValueError, 'mismatch'):
                update.check(folder)


if __name__ == '__main__':
    unittest.main()

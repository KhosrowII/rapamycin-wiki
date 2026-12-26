"""Retrieve additional adult registry studies. No user search information is sent."""
import re
from pathlib import Path
from urllib.parse import urlencode
from refresh import fetch, iso_date, registry_version, save, validate_location
ROOT = Path(__file__).resolve().parent
TERM = 'AREA[Condition]("Healthy Aging" OR "Healthy Ageing" OR "Longevity" OR "Biological Aging" OR "Healthy Longevity" OR "Aging" OR "Frailty")'
FIELDS = "NCTId,BriefTitle,Condition,LeadSponsorName,OverallStatus,MinimumAge,MaximumAge,Sex,HealthyVolunteers,Location,LastUpdatePostDate,InterventionType,InterventionName,PrimaryOutcomeMeasure,PrimaryOutcomeTimeFrame,StartDate,PrimaryCompletionDate,CompletionDate,StartDateType,PrimaryCompletionDateType,CompletionDateType"
def validate_discovery(raw):
    rows = raw['records']
    processed = iso_date(raw['asOf'])
    if not rows or raw['totalCount'] != len(rows):
        raise ValueError('Incomplete registry search')
    ids = set()
    for item in rows:
        ident = item['identificationModule']
        key = ident['nctId']
        if key in ids or not re.fullmatch(r'NCT[0-9]{8}', key):
            raise ValueError('Duplicate or invalid registry study ' + key)
        ids.add(key)
        if item['designModule']['studyType'] != 'INTERVENTIONAL':
            raise ValueError('Unexpected study type for ' + key)
        status = item['statusModule']
        if status['overallStatus'] not in ('RECRUITING', 'NOT_YET_RECRUITING'):
            raise ValueError('Unexpected registry status for ' + key)
        if iso_date(status['lastUpdatePostDateStruct']['date']) > processed:
            raise ValueError('Registry record newer than stated version for ' + key)
        for name in ('startDateStruct', 'primaryCompletionDateStruct', 'completionDateStruct'):
            if status.get(name):
                iso_date(status[name]['date'], partial=True)
        if not ident['briefTitle'].strip() or not item['sponsorCollaboratorsModule']['leadSponsor']['name'].strip():
            raise ValueError('Missing title or sponsor for ' + key)
        if not item['conditionsModule']['conditions'] or not item['eligibilityModule']:
            raise ValueError('Missing eligibility or conditions for ' + key)
        module = item.get('contactsLocationsModule', {})
        if 'centralContacts' in module:
            raise ValueError('Unexpected central contacts for ' + key)
        for site in module.get('locations', []):
            if 'contacts' in site:
                raise ValueError('Unexpected registry site contacts for ' + key)
            validate_location(site)


def collect(*, version=None):
    date = (version or registry_version())[:10]
    params = {
        'query.term': TERM, 'filter.overallStatus': 'RECRUITING|NOT_YET_RECRUITING',
        'filter.advanced': 'AREA[StudyType]INTERVENTIONAL', 'pageSize': 200,
        'countTotal': 'true', 'fields': FIELDS + ',VersionHolder,StudyType',
    }
    studies = []
    expected = None
    tokens = set()
    while True:
        batch = fetch('studies?' + urlencode(params))
        if expected is None:
            expected = batch['totalCount']
        if batch.get('totalCount', expected) != expected or not batch['studies']:
            raise ValueError('Unexpected empty page or changed search size')
        for entry in batch['studies']:
            if entry['derivedSection']['miscInfoModule']['versionHolder'] != date:
                raise ValueError('Registry date changed during discovery')
            study = entry['protocolSection']
            locations = study.get('contactsLocationsModule', {})
            locations.pop('centralContacts', None)
            for site in locations.get('locations', []):
                site.pop('contacts', None)
            studies.append(study)
        token = batch.get('nextPageToken')
        if not token:
            break
        if token in tokens or len(studies) >= expected:
            raise ValueError('Invalid pagination in registry response')
        tokens.add(token)
        params['pageToken'] = token
    result = {'asOf': date, 'totalCount': expected, 'records': studies}
    validate_discovery(result)
    return result


if __name__ == '__main__':
    raw = collect()
    save(ROOT / 'discovery.json', raw)
    print(raw['totalCount'], 'registry records before adult and location filters, processed', raw['asOf'])

/** Build searchable registry-only entries, retaining the reviewed records first. */
export function broader(raw, reviewed) {
  const known = new Set(reviewed.map(t=>t.id)), more=[];
  const age = x=> !x ? null : /^\d+ Years?$/.test(x) ? parseInt(x,10) : -1;
  const labels={BEHAVIORAL:'Behavioral',DRUG:'Medication',DEVICE:'Device',DIETARY_SUPPLEMENT:'Supplements',BIOLOGICAL:'Biological',PROCEDURE:'Procedure'};
  for(const row of raw.records){
    const {nctId:id,briefTitle:title}=row.identificationModule;
    const sites=(row.contactsLocationsModule?.locations||[]).filter(l=>l.country&&l.city);
    const ages=row.eligibilityModule||{},minAge=age(ages.minimumAge),maxAge=age(ages.maximumAge);
    const s=row.statusModule,conds=row.conditionsModule?.conditions||[];
    if(!/^NCT\d{8}$/.test(id)||!title||known.has(id)||!sites.length||minAge==null||minAge<18||maxAge===-1)continue;
    if(!conds.some(c=>/\b(ageing|aging|longevity|frailty)\b/i.test(c)))continue;
    const treatments=row.armsInterventionsModule?.interventions||[],first=row.outcomesModule?.primaryOutcomes?.[0];
    const named=treatments.map(t=>t.name).join(', '),type=treatments[0]?.type;
    const category=labels[type]||'Other';
    const t={id,url:'https://clinicaltrials.gov/study/'+id,title,category,intervention:named,registry:true,
      summary:'Listed conditions · '+conds.slice(0,3).join(', '),conditions:conds,
      eligibility:'Check the registry for full entry criteria, including any requirements specific to a study group.',
      commitment:'See the protocol or ask the team about visits, procedures and total participation time.',
      outcome:first?.measure||'See the registry for study outcomes.',timeFrame:first?.timeFrame||'',
      minAge,maxAge,healthy:ages.healthyVolunteers,sex:ages.sex,sponsor:row.sponsorCollaboratorsModule.leadSponsor.name,
      updated:s.lastUpdatePostDateStruct.date,status:s.overallStatus,locations:sites,contacts:[]};
    for(const k of ['start','primaryCompletion','completion']){
      const info=s[k+'DateStruct'];t[k]=info?.date||'';t[k+'Type']=info?.type||'';
    }
    known.add(id);more.push(t);
  }
  return more.sort((a,b)=>b.updated.localeCompare(a.updated)||a.id.localeCompare(b.id));
}

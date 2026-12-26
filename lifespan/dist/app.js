'use strict';
const $=(q,el=document)=>el.querySelector(q);
const $$=(q,el=document)=>Array.from(el.querySelectorAll(q));
const escapeHtml = v=> String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escapeHtml;
const icon=(name,size=19)=>`<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]||''}</svg>`;
const link=(url,name,cls='out')=>`<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${e(url)}">${e(name)}${icon('external-link',15)}</a>`;
const btn=(action,body,cls='',extra='')=>`<button type="button" class="${cls}" data-act="${action}" ${extra}>${body}</button>`;
const select=(key,items,value,label)=>`<select aria-label="${e(label)}" id="${key}">${items.map(([k,v])=>`<option value="${e(k)}" ${String(value)===String(k)?'selected':''}>${e(v)}</option>`).join('')}</select>`;
const uniq=a=>[...new Set(a.filter(Boolean))];
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const format=(s,detail=true)=>{
 if(!s)return 'Not listed';const bits=s.split('-');if(bits.length<2)return s;
 const d=new Date(s.slice(0,7)+(bits.length>2?s.slice(7,10):'-01')+'T12:00:00Z');
 return isNaN(+d)?s:d.toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:detail&&bits.length>2?'numeric':undefined,year:'numeric'});
};
const statusLabel={RECRUITING:'Recruiting',NOT_YET_RECRUITING:'Not yet recruiting',ACTIVE_NOT_RECRUITING:'Enrollment closed',COMPLETED:'Completed',ENROLLING_BY_INVITATION:'By invitation',SUSPENDED:'Suspended',TERMINATED:'Terminated',WITHDRAWN:'Withdrawn',UNKNOWN:'Status unknown',CHECK_DATE:'Check with site'};
const statusText=s=>Object.hasOwn(statusLabel,s)?statusLabel[s]:'Check with site';
const status=s=>`<span class="status ${s==='RECRUITING'?'green':s==='NOT_YET_RECRUITING'?'gold':'gray'}">${statusText(s)}</span>`;
const phoneLink=s=>{const [n,ext]=s.split(/\s+ext\.?\s*/i);return n.replace(/[^+\d]/g,'')+(ext?';ext='+ext.replace(/\D/g,''):'')};
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('lsw-'+k))??d}catch{return d}};
let durable=true;
function write(k,v){try{localStorage.setItem('lsw-'+k,JSON.stringify(v))}catch{durable=false}}
const trialData=[...DATA.trials,...DATA.additional];
const aliases={'United Kingdom':'UK Britain','United States':'USA US','Korea, Republic of':'South Korea'};
const states=Object.fromEntries('Alabama AL|Alaska AK|Arizona AZ|Arkansas AR|California CA|Colorado CO|Connecticut CT|Delaware DE|Florida FL|Georgia GA|Hawaii HI|Idaho ID|Illinois IL|Indiana IN|Iowa IA|Kansas KS|Kentucky KY|Louisiana LA|Maine ME|Maryland MD|Massachusetts MA|Michigan MI|Minnesota MN|Mississippi MS|Missouri MO|Montana MT|Nebraska NE|Nevada NV|New Hampshire NH|New Jersey NJ|New Mexico NM|New York NY|North Carolina NC|North Dakota ND|Ohio OH|Oklahoma OK|Oregon OR|Pennsylvania PA|Rhode Island RI|South Carolina SC|South Dakota SD|Tennessee TN|Texas TX|Utah UT|Vermont VT|Virginia VA|Washington WA|West Virginia WV|Wisconsin WI|Wyoming WY|District of Columbia DC'.split('|').map(s=>[s.slice(0,-3),s.slice(-2)]));
function displayStudy(t){
 if(!t.completion||!['RECRUITING','NOT_YET_RECRUITING'].includes(t.status)||t.completion.slice(0,7)>=localYM())return {...t};
 return {...t,status:'CHECK_DATE',dateWarning:`The registry says “${statusText(t.status)},” but its study completion date (${format(t.completion)}) has passed. Ask the team if enrollment is still open.`,
  locations:t.locations.map(l=>['RECRUITING','NOT_YET_RECRUITING'].includes(l.status)?{...l,status:'CHECK_DATE'}:l)};
}
let trials=trialData.map(displayStudy);
const stored=read('saved',[]);
const saved=new Set(Array.isArray(stored)?stored.filter(id=>typeof id==='string'&&/^NCT\d{8}$/.test(id)):[]);
const study=id=>trials.find(t=>t.id===id);
const one=(n,a,b=a+'s')=>n+' '+(n===1?a:b);
const ageRange=t=>t.minAge!=null&&t.maxAge!=null?`${t.minAge}–${t.maxAge}`:t.minAge!=null?`${t.minAge}+`:t.maxAge!=null?`Up to ${t.maxAge}`:'See study';
const prettySex=t=>t.sex==='MALE'?'Male':t.sex==='FEMALE'?'Female':'All sexes';
const place=l=>uniq([l.city,l.state,l.country==='United States'?'USA':l.country]).join(', ');
let cats=uniq(trials.map(t=>t.category)).sort();
const initial=()=>({text:'',age:'',where:'',recruit:[],topics:[],healthy:false,guides:false,sex:'ALL',order:'open',geo:null,radius:'100',page:1});
let f=initial(),tab='finder',filtersOpen=false,calendarSaved=false,calFilter='all',calView='list',calMonth=localYM(),paperOpen=false;
let pick=[],quizIndex=0,answers={},scope='All',viewLimit=6,live='',turn,checking=false,changeSet=[];
const panel=$('#panel'), main=$('#content');
const widget=new URLSearchParams(location.search).has('embed')||location.hash==='#widget';
document.body.classList.toggle('widget',widget);
function localYM(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}
function say(s){const n=$('#notice');n.textContent=s;n.hidden=false;clearTimeout(turn);turn=setTimeout(()=>n.hidden=true,3700)}
function showDialog(html,wide=false){
 panel.className=wide?'wide':'';panel.innerHTML=`<div class="dialog-top">${btn('close',icon('x',23),'square','aria-label="Close window"')}</div>${html}`;
 if(!panel.open)panel.showModal();
 document.body.classList.add('locked');panel.scrollTop=0;$('.dialog-top button',panel).focus({preventScroll:true});
}
panel.addEventListener('close',()=>{if(!panel.open)document.body.classList.remove('locked')});
panel.addEventListener('click',ev=>{if(ev.target===panel){const r=panel.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)panel.close()}});
const logo=`<a class="brand" href="#finder" aria-label="Lifespan.wiki home"><img src="assets/mark.svg" width="39" height="39" alt=""><span>Lifespan<span class="wiki">.wiki</span></span></a>`;
function header(){
 const nav=[['finder','Trial finder'],['calendar','Calendar'],['evidence','Evidence'],['guide','Taking part']];
 $('#header').innerHTML=`<div class="wrap top">${logo}<nav aria-label="Main">${nav.map(([id,text])=>`<a href="#${id}" ${tab===id?'aria-current="page"':''}>${text}</a>`).join('')}</nav><a class="save-nav" href="#saved" ${tab==='saved'?'aria-current="page"':''}>${icon('bookmark',18)}Saved <span id="save-count">${saved.size}</span></a></div>`;
 $('#footer').innerHTML=`<div class="wrap foot"><div>${logo}<p>Independent guide to selected aging studies. A listing does not establish eligibility, safety or benefit.</p></div><div>${link('https://clinicaltrials.gov/','ClinicalTrials.gov')} · U.S. National Library of Medicine<br>Registry snapshot ${format(DATA.asOf)} · ${btn('about','Sources & privacy','textbtn')}<br>Check current details with the research team.</div></div>`;
}
function route(){
 if(panel.open)panel.close();const key=location.hash.slice(1);
 tab=['finder','calendar','evidence','guide','saved'].includes(key)?key:'finder';
 document.title=({finder:'Find a longevity trial',calendar:'Trial calendar',evidence:'Evidence',guide:'Taking part',saved:'Saved trials'})[tab]+' · Lifespan.wiki';
 header();({finder,calendar,evidence,guide,saved:savedPage})[tab]();window.scrollTo(0,0);
 if(study(key))details(key);if(EVIDENCE.some(x=>x.id===key))showEvidence(key);
}
window.addEventListener('hashchange',route);
function subhead(title,body,action=''){return `<div class="subhead"><div><h1>${title}</h1><p>${body}</p></div>${action}</div>`}
function finder(){
 const places=uniq(trials.flatMap(t=>t.locations.flatMap(l=>[l.city,l.state,l.country]))).sort();
 main.innerHTML=`<section class="hero"><div class="land"></div><div class="wrap hero-copy"><h1>Find a longevity trial</h1><p>Explore research on healthy aging and find studies looking for volunteers near you.</p></div></section>
 <div class="wrap searchhold">
 <form id="find" role="search">
 <label class="field">${icon('search',23)}<span>Study or topic<input type="search" name="text" value="${e(f.text)}" placeholder="e.g. rapamycin, exercise" maxlength="120" autocomplete="off"></span></label>
 <div class="field">${icon('map-pin',23)}<label for="place">Location<input type="search" id="place" name="where" placeholder="City or region" list="places" value="${e(f.where)}" maxlength="90" autocomplete="off"></label><datalist id="places">${places.map(x=>`<option value="${e(x)}"></option>`).join('')}</datalist>${btn('near',icon('locate-fixed',21),'square locate','aria-label="Find trials near my location" title="Near me"')}</div>
 <label class="field age">${icon('user-round',22)}<span>Age<input name="age" type="number" inputmode="numeric" placeholder="Any" min="0" max="120" step="1" value="${e(f.age)}" autocomplete="off"></span></label>
 <button class="primary find" type="submit">Find trials</button></form>
 <div id="geo"></div></div>
 <div class="wrap layout"><aside id="filters" aria-label="Refine study results"></aside><section id="res" aria-label="Results"></section></div>`;
 $('#find').addEventListener('submit',ev=>{ev.preventDefault();syncSearch();filterChanged(true)});
 $('#place').addEventListener('input',()=>{if(f.geo){f.geo=null;f.order='open';renderGeo()}});
 renderGeo();renderFilters();renderResults();
}
function syncSearch(){
 const form=$('#find');if(!form)return;
 const d=new FormData(form);f.text=d.get('text').trim();f.where=d.get('where').trim();f.age=d.get('age');
}
function renderGeo(){
 if(!$('#geo'))return;$('#geo').innerHTML=f.geo?`<div class="row">${icon('locate-fixed')}Using approximate location ${select('radius',[[25,'Within 25 miles'],[50,'Within 50 miles'],[100,'Within 100 miles'],[250,'Within 250 miles'],[10000,'Any distance']],f.radius,'Distance')}${btn('geoclear','Remove','textbtn')}</div><small>Distances are straight-line estimates. Sites without coordinates are excluded.</small>`:'';
}
function geoAsk(){
 showDialog(`<h2 id="panel-title">Find nearby sites</h2><p>Your browser will ask to use your location. We calculate approximate distance on this device. We don’t store or send your coordinates to the registry.</p><p>You can also enter a city or state in the search bar.</p><div id="geo-note" role="status"></div>${btn('geostart','Use my location','primary')}`)
}
function geoStart(){
 const msg=$('#geo-note');msg.textContent='Checking your location…';
 const error=()=>msg.textContent='Location unavailable. Close this window and search by city, state or country.';
 if(!navigator.geolocation)return error();
 navigator.geolocation.getCurrentPosition(pos=>{
  if(!panel.open||!msg.isConnected||!$('#place'))return;
  syncSearch();f.geo={lat:pos.coords.latitude,lon:pos.coords.longitude};f.where='';$('#place').value='';f.order='distance';panel.close();renderGeo();filterChanged(true);
 },error,{timeout:10000,maximumAge:60000});
}
function miles(point){if(!point||!f.geo)return Infinity;const r=Math.PI/180;
 const a=Math.sin((point.lat-f.geo.lat)*r/2)**2+Math.cos(f.geo.lat*r)*Math.cos(point.lat*r)*Math.sin((point.lon-f.geo.lon)*r/2)**2;
 return 7918*Math.asin(Math.min(1,Math.sqrt(a)))}
function inArea(l){
 if(f.geo)return miles(l.geoPoint)<=+f.radius;
 if(!f.where)return true;
 const loc=norm([l.city,l.state,l.country,aliases[l.country]||'',l.country==='United States'?states[l.state]:'',l.zip].join(' '));
 return norm(f.where).split(' ').every(word=>word.length<=2?loc.split(' ').includes(word):loc.includes(word));
}
function matches(t,ignore=''){
 if(f.age!==''&&((t.minAge!=null&&+f.age<t.minAge)||(t.maxAge!=null&&+f.age>t.maxAge)))return false;
 if(f.guides&&t.registry)return false;
 if(f.healthy&&t.healthy!==true)return false;
 if(f.sex!=='ALL'&&t.sex!=='ALL'&&f.sex!==t.sex)return false;
 if(ignore!=='topics'&&f.topics.length&&!f.topics.includes(t.category))return false;
 if(f.text){
 const bag=norm([t.title,t.officialTitle,t.id,t.category,t.summary,t.intervention,t.sponsor,...(t.conditions||[])].join(' '));
 if(!norm(f.text).split(' ').every(w=>bag.includes(w)||(w==='rapamycin'&&bag.includes('sirolimus'))||(w==='sirolimus'&&bag.includes('rapamycin'))))return false;
 }
 const sites=t.locations.filter(inArea);
 if((f.where||f.geo)&&!sites.length)return false;
 if(ignore!=='recruit'&&f.recruit.length){
 if(!f.recruit.includes(t.status))return false;
 if((f.where||f.geo)&&t.status==='RECRUITING'&&!sites.some(l=>l.status==='RECRUITING'))return false;
 }
 return true;
}
function nearest(t){return Math.min(...t.locations.filter(inArea).map(l=>miles(l.geoPoint)))}
function getResults(){
 const priority=t=>t.status==='RECRUITING'?((!f.geo&&!f.where)||t.locations.some(l=>inArea(l)&&l.status==='RECRUITING')?0:1):t.status==='NOT_YET_RECRUITING'?2:3;
 return trials.filter(t=>matches(t)).sort((a,b)=>f.order==='distance'?nearest(a)-nearest(b):f.order==='updated'?String(b.updated).localeCompare(String(a.updated)):f.order==='name'?a.title.localeCompare(b.title):priority(a)-priority(b)||Number(!!a.registry)-Number(!!b.registry));
}
function renderFilters(){
 const check=(key,k,label,n,checked)=>`<label class="check"><input type="checkbox" name="${key}" value="${e(k)}" ${checked?'checked':''}><span>${label}</span>${n!==''?`<span class="count">${n}</span>`:''}</label>`;
 const el=$('#filters');el.classList.toggle('expanded',filtersOpen);
 const states=uniq(trials.map(t=>t.status)).sort((a,b)=>Object.keys(statusLabel).indexOf(a)-Object.keys(statusLabel).indexOf(b));
 el.innerHTML=`<div class="between filt-title"><h2>${icon('sliders-horizontal',20)} Filters</h2>${btn('reset','Reset all','textbtn')}</div>
 <fieldset><legend>Recruitment status</legend>${states.map(s=>check('recruit',s,statusText(s),trials.filter(t=>matches(t,'recruit')&&t.status===s&&(!(f.where||f.geo)||s!=='RECRUITING'||t.locations.some(l=>inArea(l)&&l.status==='RECRUITING'))).length,f.recruit.includes(s))).join('')}</fieldset>
 <fieldset><legend>Listing type</legend>${check('guides','yes','Plain-language guides only','',f.guides)}</fieldset>
 <fieldset><legend>Study focus</legend>${cats.map(c=>check('topics',c,e(c),trials.filter(t=>matches(t,'topics')&&t.category===c).length,f.topics.includes(c))).join('')}</fieldset>
 <fieldset><legend>Who can join</legend>${check('healthy','yes','Accepts healthy volunteers','',f.healthy)}<label class="sex">Sex eligibility ${select('sex',[['ALL','Any'],['FEMALE','Female'],['MALE','Male']],f.sex,'Sex eligibility')}</label></fieldset>
 ${btn('filters','Show results','primary mobileonly')}
 <div class="side-note">${icon('book-open',21)}<strong>New to clinical trials?</strong><p>Learn what to ask before deciding whether to take part.</p><a href="#guide">Read the guide</a></div>`;
}
function filterChanged(move=false){f.page=1;const focused=document.activeElement;const key=focused?.name;const val=focused?.value;renderFilters();renderResults();if(key)$$('#filters input').find(x=>x.name===key&&x.value===val)?.focus({preventScroll:true});if(move){filtersOpen=false;$('#filters').classList.remove('expanded');$('#res').scrollIntoView({block:'start'})}}

function saveButton(t,full=false){
 const on=saved.has(t.id);return btn('save:'+t.id,icon('bookmark',20)+(full?(on?'Saved':'Save study'):''),'save '+(full?'secondary':'square'),`data-save="${t.id}" aria-label="${on?'Unsave':'Save'} ${e(t.title)}" aria-pressed="${on}"`);
}
function saveToggle(id){
 const adding=!saved.has(id);adding?saved.add(id):saved.delete(id);write('saved',[...saved]);$('#save-count').textContent=saved.size;
 $$('[data-save="'+id+'"]').forEach(b=>{const active=document.activeElement===b;const p=b.parentElement; b.outerHTML=saveButton(study(id),b.classList.contains('secondary'));if(active)p.querySelector('[data-save]')?.focus({preventScroll:true})});
 if(tab==='saved')savedPage();if(tab==='calendar'&&calendarSaved)calendar();

 say(adding?(durable?'Saved on this device':'Saved for this visit only'):'Removed from saved trials');
}
function orderedSites(t,limit=false){
 let sites=t.locations.filter(l=>!limit||inArea(l));
 return sites.sort((a,b)=>Number(inArea(b))-Number(inArea(a))||Number(b.status==='RECRUITING')-Number(a.status==='RECRUITING')||(f.geo?miles(a.geoPoint)-miles(b.geoPoint):0));
}
const siteSummary=(t,limit=false)=>{
 const ls=orderedSites(t,limit),names=uniq(ls.map(place)),dist=ls[0]&&Number.isFinite(miles(ls[0].geoPoint))?' · ~'+Math.round(miles(ls[0].geoPoint))+' mi':'';
 return (names[0]||'See registry')+(names.length>1?' + '+(names.length-1)+' more':'')+dist;
};
function card(t,limit=true){
 const check=limit&&t.status==='RECRUITING'&&(f.geo||f.where)&&!t.locations.some(l=>inArea(l)&&l.status==='RECRUITING');
 return `<article class="trial">
 <div class="between"><div class="row smallgap">${check?status(''):status(t.status)}<span class="tag">${e(t.category)}</span>${t.registry?`<span class="small">Registry listing</span>`:`<span class="guide-flag">${icon("book-open",15)} Guide</span>`}</div>${saveButton(t)}</div>
 <h3>${btn('detail:'+t.id,e(t.title),'titlebtn')}</h3>
 <p>${e(t.summary)}</p>
 <div class="facts"><span>${icon('map-pin',18)}${e(siteSummary(t,limit))}</span><span>${icon('users-round',18)}Ages ${ageRange(t)}</span>${t.sex&&t.sex!=='ALL'?`<span>${prettySex(t)} only</span>`:''}${t.healthy?`<span>${icon('heart-pulse',18)}Healthy volunteers</span>`:''}</div>
 <div class="card-bottom"><span>${icon('landmark',17)}${e(t.sponsor)}</span>${btn('detail:'+t.id,'View details','soft')}</div></article>`;
}
function renderResults(){
 const r=getResults(),n=r.length,pages=Math.ceil(n/viewLimit);f.page=Math.max(1,Math.min(f.page,pages));
 const options=[['open','Recruiting first'],['updated','Recently updated'],['name','Study name']];if(f.geo)options.unshift(['distance','Distance']);
 const active=[f.age!==''?'Age '+f.age:'',f.text,f.where,...f.topics,...f.recruit.map(statusText),f.healthy?'Healthy volunteers':'',f.guides?'Plain-language guides':'',f.sex!=='ALL'?f.sex.toLowerCase():''].filter(Boolean);
 $('#res').innerHTML=`<div class="between listtop"><h2 aria-live="polite">${one(n,'trial')}${active.length||f.geo?' found':''}</h2>
 <div class="row smallgap">${btn('filters',icon('sliders-horizontal',17)+' Filters','mobileonly secondary','aria-expanded="'+filtersOpen+'"')}<label class="sort"><span>Sort by</span>${select('sort',options,f.order,'Sort trials by')}</label></div></div>
 ${active.length?`<div class="row applied">${active.map(x=>`<span>${e(x)}</span>`).join('')}${btn('reset','Clear all','textbtn')}</div>`:''}
 <div class="coverage">${btn('about',icon('info',16)+one(r.filter(t=>!t.registry).length,'guide')+' · '+one(r.filter(t=>t.registry).length,'registry listing'),'textbtn')}<span class="date-label">${format(DATA.asOf)}</span>${btn('refresh',icon('refresh-cw',15)+(checking?' Checking…':' Check for updates'),'textbtn',checking?'disabled':'')}</div>
 <div class="records">${r.slice((f.page-1)*viewLimit,f.page*viewLimit).map(t=>card(t)).join('')}</div>
 ${!n?`<div class="empty">${icon('search',32)}<h3>No matching trials in this selection</h3><p>Try a state instead of a city, remove a filter or search the full registry. Only selected studies are included.</p><div class="row">${btn('reset','Clear filters','primary')}${link('https://clinicaltrials.gov/','Search the full registry')}</div></div>`:''}
 ${pages>1?`<nav aria-label="Result pages" class="pages">${btn('page:'+(f.page-1),'Previous','secondary',f.page===1?'disabled':'')}<span>Page ${f.page} of ${pages}</span>${btn('page:'+(f.page+1),'Next','secondary',f.page===pages?'disabled':'')}</nav>`:''}

 <div class="small registry" role="status">${registryNote()}</div>`;
}
function registryNote(){return `Selected ClinicalTrials.gov records · ${live||'Snapshot '+format(DATA.asOf)}. ${changeSet.length?btn('changes','Review '+one(changeSet.length,'update'),'textbtn'):''}`}
function contactsHTML(list){
 return list.map(c=>`<div class="contact"><strong>${e((c.name||'Study coordinator').replace(/,,/g,','))}</strong>
 ${c.phone?`<a href="tel:${e(phoneLink(c.phone))}">${icon('phone',16)}${e(c.phone)}</a>`:''}${c.email?`<a href="mailto:${e(c.email)}">${icon('mail',16)}${e(c.email)}</a>`:''}</div>`).join('')
}
function headFacts(t){return `<div class="row smallgap">${status(t.status)}<span class="tag">${e(t.id)}</span></div>
 <h2 id="panel-title">${e(t.title)}</h2><p>${e(t.summary)}</p>${t.registry?`<p class="small">Registry listing · No plain-language guide. Confirm procedures and study criteria in the official record.</p>${link(t.url,'View registry & contacts','primary')}`:''}`}
function sitesView(t){
 const sites=orderedSites(t),contacts=t.contacts||[];
 return `<h3>Locations & contacts</h3>
 <p class="small">Study-wide status can differ from local availability. Confirm openings before making travel plans.</p>
 ${sites.map((l,i)=>`<details class="facility" ${i===0?'open':''}><summary><span>${e(place(l)||l.facility)}${f.geo&&Number.isFinite(miles(l.geoPoint))?' · ~'+Math.round(miles(l.geoPoint))+' mi':''}</span>${status(l.status)}</summary>
 <div><strong>${e(l.facility)}</strong>${contactsHTML(l.contacts||[])}${!l.contacts?.length?'<p class="small">See the study contact or the registry for this location.</p>':''}</div></details>`).join('')}
 ${contacts.length?`<h4>Study contacts</h4>${contactsHTML(contacts)}`:!sites.some(l=>l.contacts?.length)?'<p>No public contact in this record. Check the registry for updates.</p>':''}`;
}
function dates(t){return [['Study start',t.start,t.startType],['Primary completion',t.primaryCompletion,t.primaryCompletionType],['Study completion',t.completion,t.completionType]]}
function details(id){
 const t=study(id);if(!t)return;
 showDialog(`${headFacts(t)}
 <div class="row dialog-actions">${saveButton(t,true)}${btn('print:'+id,icon('printer',17)+' Print','secondary')}${btn('copy:'+id,icon('copy',17)+' Copy summary','secondary')}</div>
 ${t.dateWarning?`<div class="notice">${e(t.dateWarning)}</div>`:''}
 <h3>Who can take part?</h3>
 <p><strong>Ages ${ageRange(t)} · ${prettySex(t)}</strong>${t.healthy!=null?' · '+(t.healthy?'Accepts healthy volunteers':'Specific health criteria apply'):''}</p>
 <p>${e(t.eligibility)}</p>
 <p class="small">These are selected criteria. Only the study team can confirm eligibility.</p>
 ${t.registry?`<h3>Listed interventions</h3><p>${e(t.intervention||'See registry')}</p>`:''}<h3>What’s involved</h3><p>${e(t.commitment)}</p>
 <h3>${t.registry?'First listed primary measure':'What researchers measure'}</h3><p>${e(t.outcome)}</p>${t.timeFrame?`<p>Time frame · ${e(t.timeFrame)}</p>`:''}${t.note?`<p class="notice">${e(t.note)}</p>`:''}
 ${t.registry?`<h3>Locations</h3>${orderedSites(t).map(l=>`<p>${e(place(l))} · ${e(statusText(l.status))}<br>${e(l.facility)}</p>`).join('')}${link(t.url+'#contacts-and-locations','Find the study team')}`:sitesView(t)}
 <div class="questions"><h3>Questions for the coordinator</h3><p>${e(message(t))}</p>${btn('ask:'+id,icon('copy',17)+' Copy questions','secondary')}</div>
 <h3>Study timeline</h3><dl>${dates(t).map(([label,d,type])=>`<div><dt>${label}</dt><dd>${format(d)}${type==='ESTIMATED'?' (estimated)':''}</dd></div>`).join('')}</dl>
 <p class="small">Primary completion means the team expects to finish collecting the main outcome. Results can come later.</p>
 ${btn('remind:'+id,icon('calendar-plus',17)+' Set a 30-day check-in','secondary')}
 <h3>Official record</h3><p>${e(t.officialTitle||t.title)}</p><p class="small">${e(t.sponsor)} · Updated ${format(t.updated)}</p>${link(t.url,'Check on ClinicalTrials.gov','primary')}
 <p class="small">Participation can involve risks. Discuss them with the study team and a clinician you trust.</p>`);
}
function message(t){return `Hello, I’m interested in ${t.id}. Is your site enrolling, and how can I check whether I qualify? How many visits are in person? Are there costs or travel reimbursements? What risks or alternatives should I discuss with my clinician?`}
function summary(t){
 return [t.title+' ('+t.id+')',statusText(t.status)+' · Ages '+ageRange(t),t.summary,t.commitment,...uniq(t.locations.map(place)),t.url].join('\n')
}
async function copyText(value,button){
 try{await navigator.clipboard.writeText(value);if(button?.isConnected){const old=button.innerHTML;button.textContent='Copied';setTimeout(()=>button.innerHTML=old,2300)}else say('Copied')}
 catch{
 const box=document.createElement('textarea');box.readOnly=true;box.value=value;box.className='copybox';box.setAttribute('aria-label','Text to copy');
 button.parentElement.after(box);box.focus();box.select();try{if(document.execCommand('copy')){box.remove();button.focus();say('Copied')}else box.before('Select the text and copy it.')}catch{box.before('Select the text and copy it.')}}
}
function savedPage(){
 const list=[...saved].map(study).filter(Boolean),missing=[...saved].filter(id=>!study(id));
 main.innerHTML=`<div class="wrap inner">${subhead('Saved trials','This shortlist stays in this browser. Clearing site data will remove it.')}
 ${missing.map(id=>`<p class="notice">${link('https://clinicaltrials.gov/study/'+id,id)} is outside the current selection. Check its official enrollment status. ${btn('save:'+id,'Remove','textbtn')}</p>`).join('')}
 ${list.length?`<div class="row toolbar">${btn('compare',icon('columns-2')+' Compare trials','primary',list.length<2?'disabled':'')}${btn('print:all',icon('printer')+' Print shortlist','secondary')}${btn('copy:all',icon('copy')+' Copy summaries','secondary')}${btn('savecal',icon('calendar-days')+' View calendar','secondary')}</div><div class="records savedgrid">${list.map(t=>card(t,false)).join('')}</div>`:
 missing.length?'':`<div class="empty">${icon('bookmark',36)}<h2>Your shortlist is empty</h2><p>Use the bookmark on a trial to save it here. Compare visits, age ranges and locations side by side.</p><a class="primary" href="#finder">Find trials</a></div>`}</div>`;
}
function comparison(){
 const list=[...saved].map(study).filter(Boolean);pick=pick.filter(id=>saved.has(id)&&study(id));if(!pick.length)pick=list.slice(0,3).map(t=>t.id);
 const pair=pick.map(study);
 showDialog(`<h2 id="panel-title">Compare saved trials</h2>
 ${list.length>3?`<p>Choose up to three studies.</p><div class="pills">${list.map(t=>btn('choose:'+t.id,e(t.title),'secondary','aria-pressed="'+pick.includes(t.id)+'" '+((pick.length===3&&!pick.includes(t.id))||(pick.length===1&&pick.includes(t.id))?'disabled':''))).join('')}</div>`:''}
 <div class="compare">${[['Study',t=>btn('detail:'+t.id,e(t.title),'textbtn')],['Status',t=>status(t.status)],['Locations',t=>e(uniq(t.locations.map(place)).join(' · '))],['Age & sex',t=>ageRange(t)+' · '+prettySex(t)],['Key criteria',t=>e(t.eligibility)],['Time & visits',t=>e(t.commitment)],['Main outcome',t=>e(t.outcome)],['Check details',t=>link(t.url,t.id)]].map(([name,row])=>`<h3>${name}</h3><div class="compare-row" style="--n:${pair.length}">${pair.map(t=>`<div><b>${e(t.id)}</b>${row(t)}</div>`).join('')}</div>`).join('')}</div>`,true);
}
function printList(ids){
 const items=ids.map(study).filter(Boolean);if(!items.length)return;
 $('#paper').innerHTML=items.map(t=>`<section><h2>Lifespan.wiki · ${e(t.id)}</h2><h1>${e(t.title)}</h1><p>${statusText(t.status)} · Ages ${ageRange(t)} · ${prettySex(t)} · Record updated ${format(t.updated)}</p>
 <p>${e(t.summary)}</p><h3>Selected criteria</h3><p>${e(t.eligibility)}</p><h3>Visits and participation</h3><p>${e(t.commitment)}</p><h3>Contacts</h3>
 ${t.registry?'<p>See the registry link below for team contacts.</p>':''}${t.locations.map(l=>`<div>${e(l.facility)} · ${e(place(l))} · ${statusText(l.status)} ${contactsHTML(l.contacts||[])}</div>`).join('')}${contactsHTML(t.contacts||[])}
 <h3>Ask before joining</h3><p>${e(message(t))}</p><p>Only the research team can confirm eligibility. Check the current registry before making plans.</p><b>${e(t.url)}</b></section>`).join('');
 if(panel.open)panel.close();document.body.classList.add('printing');window.print()
}
window.addEventListener('afterprint',()=>document.body.classList.remove('printing'));

const eventList=()=>trials.filter(t=>calendarSaved?saved.has(t.id):!t.registry||saved.has(t.id)).flatMap(t=>dates(t)
 .map(([title,date,type],i)=>({t,title,date,type,i})).filter(x=>x.date&&(x.date.length===7?x.date>=localYM():x.date>=localYM()+'-'+String(new Date().getDate()).padStart(2,'0'))&&(calFilter==='all'||String(x.i)===calFilter)))
 .sort((a,b)=>a.date.localeCompare(b.date));
function calendar(){
 const list=eventList(),months=uniq(list.map(x=>x.date.slice(0,7)));
 if(!months.includes(calMonth))calMonth=months[0]||localYM();
 const active=calView==='month'?list.filter(x=>x.date.startsWith(calMonth)):list;
 main.innerHTML=`<div class="wrap inner">${subhead('Trial calendar','Dates for the guides and any extra studies you save. Primary completion marks the end of data collection for the main outcome. Publication may come later.',btn('export',icon('calendar-plus')+' Export reminders','secondary',active.length?'':'disabled'))}
 <div class="row toolbar">${select('cal-type',[['all','All milestones'],['0','Study starts'],['1','Primary completions'],['2','Study completions']],calFilter,'Milestone type')}
 <label class="check compact"><input type="checkbox" id="cal-save" ${calendarSaved?'checked':''}>Saved only</label>
 <div class="seg">${btn('calview:list','Upcoming','','aria-pressed="'+(calView==='list')+'"')}${btn('calview:month','By month','','aria-pressed="'+(calView==='month')+'"')}</div>
 </div>
 ${calView==='month'&&months.length?`<div class="row months">${select('month',months.map(m=>[m,format(m)]),calMonth,'Month')}</div>`:''}
 ${active.length?`<div class="small callout">${icon('info')}Calendar downloads set reminders to check the registry. When only a month is listed, the reminder falls on the first or today if the month has begun. Confirm dates before making plans.</div>`:`<div class="empty"><h3>No upcoming dates for this selection</h3><p>Change the milestone filter or browse trials to add to your shortlist.</p><a class="primary" href="#finder">Find trials</a></div>`}
 <div class="agenda">${uniq(active.map(x=>x.date.slice(0,7))).map(m=>`<div class="agenda-month"><h2>${format(m)}</h2><div>${active.filter(x=>x.date.startsWith(m)).map(({t,title,date,type,i})=>`<div class="event"><div><strong>${date.length===7?'Month only':format(date)}</strong><small>${type==='ACTUAL'?'Actual':'Estimated'}</small></div><div><span class="event-label">${title}</span><h3>${btn('detail:'+t.id,e(t.title),'titlebtn')}</h3></div><div class="row smallgap">${btn('event:'+t.id+':'+i,icon('calendar-plus',20),'square','aria-label="Download a check-in reminder for '+e(t.title)+'" title="Download a calendar reminder"')}${saveButton(t)}</div></div>`).join('')}</div></div>`).join('')}</div></div>`;
}
function download(name,type,content){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2500)
}
function ics(items){
 const esc=x=>String(x).replace(/\\/g,'\\\\').replace(/([,;])/g,'\\$1').replace(/\r?\n/g,'\\n');
 const fold=s=>{let line='',out='';for(const c of s){if(new TextEncoder().encode(line+c).length>73){out+=line+'\r\n ';line=''}line+=c}return out+line};
 const stamp=new Date().toISOString().replace(/[:-]|\.\d{3}/g,'');
 const entries=items.map(({t,title,date,type,i})=>{
 const day=(date.length===7?date+'-'+(date===localYM()?String(new Date().getDate()).padStart(2,'0'):'01'):date).replaceAll('-','');
 return ['BEGIN:VEVENT','UID:'+t.id+'-'+i+'-'+day+'@lifespan.wiki','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+day,
 'SUMMARY:'+esc('Check '+t.title+' · '+title),'DESCRIPTION:'+esc((type==='ESTIMATED'?'Estimated milestone · ':'')+format(date)+'. Check the registry for updates. This is a reminder only. '+t.url),'URL:'+t.url,'TRANSP:TRANSPARENT','END:VEVENT'];
 });
 download('lifespan-reminders.ics','text/calendar;charset=utf-8',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Lifespan.wiki//Check-ins//EN','CALSCALE:GREGORIAN',...entries.flat(),'END:VCALENDAR',''].map(fold).join('\r\n'));say('Calendar file ready. Import it in your calendar app.');
}
function evidence(){
 const items=EVIDENCE.filter(t=>scope==='All'||t.category===scope);
 main.innerHTML=`<div class="wrap inner">${subhead('Longevity evidence','Compare what researchers measured in people with what they observed in mice. Each entry summarizes selected papers, including null results.',btn('quiz',icon('circle-help')+' Test your knowledge','primary'))}
 <div class="row toolbar pills">${['All',...uniq(EVIDENCE.map(x=>x.category))].map(k=>btn('scope:'+k,k==='All'?'All interventions':e(k),'secondary','aria-pressed="'+(scope===k)+'"')).join('')}</div>
 <div class="e-table"><div class="e-row e-head"><span>Intervention</span><span>Human studies</span><span>Mouse studies</span><span></span></div>
 ${items.map(t=>btn('evidence:'+t.id,`<strong>${e(t.name)}</strong><span><small>Human studies</small>${e(t.human.label)}</span><span><small>Mouse studies</small>${e(t.mouse.label)}</span>${icon('book-open',19)}`,'e-row')).join('')}</div>
 <div class="small callout">${icon('info')}Different studies measure different outcomes. Mouse lifespan, human biomarkers and everyday function cannot be averaged into a single score. Select an entry to see sources and limitations.</div></div>`;
}
function showEvidence(id,fromQuiz=false){
 const obj=EVIDENCE.find(x=>x.id===id);
 showDialog(`<div class="eyebrow">${e(obj.category)}</div><h2 id="panel-title">${e(obj.name)}</h2><p>${e(obj.summary)}</p>
 ${[['human','Human studies'],['mouse','Mouse studies']].map(([k,title])=>{
 const m=obj[k];return `<div class="evblock"><h3>${title}</h3><p>${e(m.finding)}</p><p><strong>Limits.</strong> ${e(m.limitations)}</p>
 <div class="refs">${m.sources.map(s=>link(s.url,s.title)).join('')}</div></div>`}).join('')}
 <p class="small">These selected findings are for learning. They cannot tell you whether an intervention is appropriate for you.</p>
 ${fromQuiz?btn('returnQuiz','Back to question','primary'):btn('topic:'+id,'Look for related trials','primary')}`);
}
function quiz(){
 const t=EVIDENCE[quizIndex],choice=answers[quizIndex],done=choice!=null;
 if(!t){const score=EVIDENCE.filter((x,i)=>answers[i]===x.correct).length;
 showDialog(`<div class="eyebrow">What held up?</div><h2 id="panel-title">${score} of ${EVIDENCE.length} correct</h2><p>Explore the evidence board for study methods and limitations.</p>${btn('restart','Try again','primary')}`);return}
 showDialog(`<div class="eyebrow">What held up? · ${quizIndex+1} of ${EVIDENCE.length}</div><h2 id="panel-title" class="question">${e(t.question)}</h2>
 <div class="answers">${t.answers.map((a,i)=>btn('answer:'+i,`<strong>${done&&i===t.correct?'✓':String.fromCharCode(65+i)}</strong>${e(a)}`,(done&&i===t.correct?'correct':i===choice?'incorrect':''),done?'disabled':'')).join('')}</div>
 ${done?`<p aria-live="polite"><b>${choice===t.correct?'Correct.':'The answer is '+String.fromCharCode(65+t.correct)+'.'}</b> ${e(t.explanation)}</p>
 <div class="row">${btn('next',quizIndex===EVIDENCE.length-1?'See my score':'Next question','primary')}${btn('quizSource:'+t.id,'Review sources','textbtn')}</div>`:''}`)
}
const advice=[
 ['map-pin','Start with the practical details','Check age limits, the study location and the number of visits. A trial can be open overall while a nearby site has stopped enrolling.'],
 ['phone','Call the study team','Ask whether the location is accepting volunteers and what the screening process involves. Use the contact on the official registry. Ask for a secure way to share medical information.'],
 ['clipboard-list','Ask about risks and costs','Ask about possible harms, a placebo group, tests, travel, reimbursement and alternatives. Talk with your own clinician before making decisions about treatment.'],
 ['book-open','Take time to decide','Read the consent form, ask questions and keep a copy. Participation is voluntary. You can decline or leave a study. Ask the team how to stop safely.']
];
function guide(){
 main.innerHTML=`<div class="wrap inner guide">${subhead('Taking part in research','A short guide for volunteers, family members and anyone helping someone look for a trial.')}
 <div class="guidegrid"><div>${advice.map(([ic,h,p])=>`<article><span>${icon(ic,23)}</span><div><h2>${h}</h2><p>${p}</p></div></article>`).join('')}</div>
 <aside><h2>For your first call</h2><p>Keep the study ID, the site name and a few questions handy. Use Saved to print these for any trial.</p>
 ${btn('copyguide',icon('copy')+' Copy call checklist','primary')}
 <h3>Independent resources</h3>${link('https://clinical.nih.gov/what-expect-during-clinical-trial','NIH participant guide')}${link('https://support.nlm.nih.gov/knowledgebase/article/KA-03845/en-us','NLM questions to ask')}${link('https://clinicaltrials.gov/','Full trial registry')}</aside></div></div>`;
}
function about(){
 showDialog(`<h2 id="panel-title">Sources & privacy</h2><h3>How we select studies</h3><p>This independent guide covers ${trials.length} human studies on healthy aging, physical function and related outcomes. The first ${DATA.trials.length} have plain-language summaries. The collection is intentionally limited and does not cover every trial or country.</p>
 <p>For the guides, we chose records that listed a recruiting or upcoming study, a public study contact and a clear connection to aging research. We summarize goals, participation and selected eligibility details and standardize dates and locations.</p>
 <p>Additional registry listings come from an aging, frailty and longevity keyword search, processed ${format(DATA.extraDate)}. These are adult interventional trials with a study city, tagged by the first listed intervention type. They include related conditions and studies that may have narrow eligibility. Registry text has not had an editorial review.</p><p>Source · ${link('https://clinicaltrials.gov/','ClinicalTrials.gov')}, U.S. National Library of Medicine. Registry snapshot ${format(DATA.asOf)}, processed ${format(DATA.fetchedAt.slice(0,10))}. Study sponsors submit and update records. A listing is no endorsement. Check the official record and local team for current details.</p>
 <h3>Checking for changes</h3><p>We check ClinicalTrials.gov daily for newly listed studies, changes and closures. A guide may disappear if the protocol needs a new review. “Check with site” means the listed completion month has passed or local enrollment is unclear. If the update fails, the last available snapshot stays on screen. Always confirm details with the study team.</p>
 <h3>Reading the evidence</h3><p>We compare selected published results and their limitations. The selection is not a systematic review or individual medical advice.</p>
 <h3>Your information</h3><p>Search terms, age and optional location stay in this page’s memory. Only bookmarked trial IDs are saved in browser storage. This site downloads the same public data file from GitHub for everyone. Your filters and saved studies are not included. Hosting providers may receive standard web requests, including your IP address. We include no advertising or tracking scripts. External sites and your browser’s location service have their own privacy practices.</p>
 <h3>Help improve this guide</h3><p>Spot an error? Include the study ID or paper and a public source. GitHub reports are public. Leave out personal and medical information.</p><p>${link('https://github.com/KhosrowII/rapamycin-wiki/issues/new?template=correction.yml','Report a correction')}</p>
 ${link('https://clinicaltrials.gov/about-site/terms-conditions','ClinicalTrials.gov terms')}`);
}


const feedURL='https://raw.githubusercontent.com/KhosrowII/rapamycin-wiki/lifespan-data/snapshot.json';
function validateFeed(data){
 const day=/^\d{4}-\d{2}-\d{2}$/,date=/^\d{4}-\d{2}(-\d{2})?$/;
 if(data.source!=='ClinicalTrials.gov'||!day.test(data.asOf)||data.asOf<DATA.asOf||data.extraDate!==data.asOf||
   !Number.isFinite(Date.parse(data.fetchedAt))||Date.parse(data.fetchedAt)<Date.parse(DATA.fetchedAt)||
   !Array.isArray(data.trials)||!Array.isArray(data.additional))throw Error('Older or incomplete feed');
 const rows=[...data.trials,...data.additional],seen=new Set();
 if(!rows.length)throw Error('Empty feed');
 const contactsOK=list=>!list||(Array.isArray(list)&&list.every(c=>c&&['name','email','phone'].every(k=>!c[k]||typeof c[k]==='string')));
 for(const t of rows){
  if(!/^NCT\d{8}$/.test(t.id)||seen.has(t.id)||t.url!=='https://clinicaltrials.gov/study/'+t.id||
   !Object.hasOwn(statusLabel,t.status)||!day.test(t.updated)||!['title','summary','category'].every(k=>typeof t[k]==='string'&&t[k])||
   [t.minAge,t.maxAge].some(a=>a!=null&&!Number.isInteger(a))||
   [t.start,t.completion,t.primaryCompletion].some(d=>d&&(!date.test(d)||typeof d!=='string'))||
   (t.conditions&&!Array.isArray(t.conditions))||!contactsOK(t.contacts)||
   !Array.isArray(t.locations)||!t.locations.every(l=>l&&contactsOK(l.contacts)))throw Error('Incomplete trial record');
  seen.add(t.id);
 }
 return rows.map(displayStudy);
}
async function refresh(background=false){
 if(checking)return;
 checking=true;
 const control=$('[data-act="refresh"]');
 if(control){control.disabled=true;control.textContent='Checking…'}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const response=await fetch(feedURL,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache'});
  if(!response.ok)throw Error('Feed unavailable');
  const next=await response.json(),updated=validateFeed(next);
  // Keep the visible record and its controls consistent while someone reads a dialog.
  if(panel.open)await new Promise(resolve=>panel.addEventListener('close',resolve,{once:true}));
  const baseline=new Map(trialData.map(t=>[t.id,displayStudy(t)]));
  changeSet=updated.map(u=>({t:baseline.get(u.id),u})).filter(({t,u})=>!t||u.updated!==t.updated||u.status!==t.status||!!u.registry!==!!t.registry);
  const active=new Set(updated.map(u=>u.id));
  for(const [id,t] of baseline)if(!active.has(id))changeSet.push({t,u:null});
  for(const k of ['trials','additional','asOf','fetchedAt','extraDate'])DATA[k]=next[k];
  trials=updated;cats=uniq(trials.map(t=>t.category)).sort();
  live='Registry data '+format(DATA.asOf)+' · Fetched '+format(DATA.fetchedAt.slice(0,10));
  if(!background)changes();
  else if(!study(location.hash.slice(1))&&/^#NCT\d{8}$/.test(location.hash))missingStudy(location.hash.slice(1));
  else if(!baseline.has(location.hash.slice(1))&&study(location.hash.slice(1)))details(location.hash.slice(1));
 }catch{
  live='Update unavailable · Showing '+format(DATA.asOf);
  if(!background&&!panel.open)showDialog(`<h2 id="panel-title">Registry check unavailable</h2><p>No records were replaced. Keep using the last available data and check the official record before making plans.</p>${btn('close','Done','primary')}`);
 }finally{
  clearTimeout(timer);checking=false;header();
  if(tab==='finder'){
   $('#places').innerHTML=uniq(trials.flatMap(t=>t.locations.flatMap(l=>[l.city,l.state,l.country]))).sort().map(x=>`<option value="${e(x)}"></option>`).join('');
   renderFilters();renderResults();
  }else if(tab==='calendar')calendar();else if(tab==='saved')savedPage();
 }
}
function missingStudy(id){
 showDialog(`<h2 id="panel-title">Study outside this selection</h2><p>This study may have changed status or be awaiting review. Check the official record for details.</p>${link('https://clinicaltrials.gov/study/'+id,id)}`);
}
function changes(){
 showDialog(`<h2 id="panel-title">Registry updates</h2><p>${e(live)}. ${changeSet.length?one(changeSet.length,'change'):'No changes'} since the bundled snapshot.</p>
 ${changeSet.map(({t,u})=>`<h3>${link((u||t).url,(u||t).title)}</h3><p>${!u?'No longer in the selection':!t?'New listing':t.status!==u.status?statusText(t.status)+' to '+statusText(u.status):'Record updated'} · ${format((u||t).updated)}</p>`).join('')}
 <p>Always check current enrollment with the study team.</p>${btn('close','Done','primary')}`);
}
function act(button){
 const [action,key,arg]=button.dataset.act.split(':');
 switch(action){
 case 'close':panel.close();break;
 case 'reset':f=initial();filtersOpen=false;finder();break;
 case 'filters':filtersOpen=!filtersOpen;renderFilters();renderResults();$(filtersOpen?'#filters':'#res').scrollIntoView({block:'start'});break;
 case 'near':geoAsk();break;
 case 'geostart':geoStart();break;
 case 'geoclear':f.geo=null;f.order='open';renderGeo();filterChanged();break;
 case 'page':f.page=+key;renderResults();$('#res').scrollIntoView({block:'start'});break;
 case 'detail':details(key);break;
 case 'save':saveToggle(key);break;
 case 'print':printList(key==='all'?[...saved]:[key]);break;
 case 'ask':copyText(message(study(key)),button);break;
 case 'copyguide':copyText('Questions for the research team\n\n'+message({id:'your study'})+'\n\nWill I receive a placebo? Can I have a copy of the consent form to review? How would I leave the study?',button);break;
 case 'copy':copyText((key==='all'?[...saved]:[key]).map(study).filter(Boolean).map(summary).join('\n\n'),button);break;
 case 'compare':pick=[];comparison();break;
 case 'choose':{
 if(pick.includes(key))pick=pick.filter(x=>x!==key);else if(pick.length<3)pick.push(key);comparison();break;
 }
 case 'about':about();break;
 case 'remind':{const d=new Date();d.setDate(d.getDate()+30);const date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 ics([{t:study(key),title:'Check enrollment',date,i:'follow-up'}]);button.textContent='Reminder file created';break}
 case 'savecal':calendarSaved=true;calFilter='all';location.hash='calendar';break;
 case 'calview':calView=key;calendar();break;
 case 'event':ics(eventList().filter(x=>x.t.id===key&&x.i===+arg));break;
 case 'export':ics(eventList().filter(x=>calView==='list'||x.date.startsWith(calMonth)));break;
 case 'evidence':showEvidence(key);break;
 case 'quizSource':showEvidence(key,true);break;
 case 'returnQuiz':quiz();break;
 case 'scope':scope=key;evidence();break;
 case 'quiz':case 'restart':quizIndex=0;answers={};quiz();break;
 case 'answer':answers[quizIndex]=+key;quiz();break;
 case 'next':quizIndex++;quiz();break;
 case 'topic':f=initial();f.text=({exercise:'exercise',nr:'nicotinamide riboside','calorie-restriction':'fasting'})[key]||EVIDENCE.find(x=>x.id===key).name;if(location.hash==='#finder'){panel.close();finder()}else location.hash='finder';break;
 case 'refresh':refresh();break;
 case 'changes':changes();break;
 }
}
document.addEventListener('click',ev=>{const b=ev.target.closest('button[data-act]');if(b&&!b.disabled)act(b)});
document.addEventListener('change',ev=>{
 const x=ev.target;
 if(x.id==='sort'){f.order=x.value;f.page=1;renderResults();$('#sort').focus({preventScroll:true});return}
 if(x.id==='radius'){f.radius=x.value;filterChanged();return}
 if(x.closest('#filters')){
  if(x.name==='guides')f.guides=x.checked;
  else if(x.name==='healthy')f.healthy=x.checked;
  else if(x.id==='sex')f.sex=x.value;
  else if(['topics','recruit'].includes(x.name))f[x.name]=$$('input[name="'+x.name+'"]:checked').map(el=>el.value);
  filterChanged();if(x.id==='sex')$('#sex')?.focus({preventScroll:true});
 }
 if(x.id==='cal-save'){calendarSaved=x.checked;calendar()}
 if(x.id==='cal-type'){calFilter=x.value;calendar()}
 if(x.id==='month'){calMonth=x.value;calendar()}
});
route();
if(/^https?:$/.test(location.protocol)){
 refresh(true);
 setInterval(()=>{if(!document.hidden&&!panel.open)refresh(true)},6*60*60*1000);
}

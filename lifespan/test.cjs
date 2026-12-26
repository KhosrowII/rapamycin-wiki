const {JSDOM,VirtualConsole}=require('jsdom');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('portable/Lifespan.html','utf8');
const start=html.indexOf('const DATA=')+'const DATA='.length;
const end=html.indexOf(';\nconst EVIDENCE=',start);
assert(start>='const DATA='.length && end>start,'Missing bundled registry snapshot');
const bundled=JSON.parse(html.slice(start,end));
const evidence=JSON.parse(fs.readFileSync('data/evidence.json','utf8'));
const settle=()=>new Promise(resolve=>setTimeout(resolve,40));

// Local synthetic data only. The full scenario must survive a change of city,
// closed or held guides, and the last reminder date passing in the real registry.
function fixture() {
  const nextYear=new Date().getFullYear()+1;
  const asOf=new Date().toISOString().slice(0,10);
  const make=(number,city,status,registry=false)=>{
    const id='NCT'+String(number).padStart(8,'0');
    return {
      id,registry,status,city,title:'Test study '+number+' · Activity and mobility',
      url:'https://clinicaltrials.gov/study/'+id,category:'Exercise',
      officialTitle:'Test study '+number,intervention:'Walking',conditions:['Healthy aging'],
      summary:'Test only',eligibility:'Screening',commitment:'Two visits',outcome:'Mobility',
      minAge:60,maxAge:80,healthy:true,sex:'ALL',sponsor:'Test center',verified:asOf.slice(0,7),updated:asOf,
      locations:[{city,state:'Texas',country:'United States',status,facility:'Test clinic',contacts:[]}],
      contacts:registry?[]:[{name:'Test team',phone:'+1 (210) 555-0100',email:'test@example.org'}],
      start:status==='RECRUITING'?'2020-01-01':nextYear+'-04',startType:status==='RECRUITING'?'ACTUAL':'ESTIMATED',
      primaryCompletion:nextYear+'-08-22',primaryCompletionType:'ESTIMATED',
      completion:nextYear+'-09',completionType:'ESTIMATED'
    };
  };
  const trials=[make(1,'San Antonio','RECRUITING'),make(2,'San Antonio','NOT_YET_RECRUITING'),
                {...make(3,'San Antonio','RECRUITING'),maxAge:65}];
  const additional=Array.from({length:32},(_,i)=>make(i+4,i?'Dallas':'San Antonio','RECRUITING',true));
  return {asOf,extraDate:asOf,fetchedAt:new Date().toISOString(),trials,additional,source:'ClinicalTrials.gov'};
}

async function run(data,check) {
  const errors=[],events=new VirtualConsole();
  const observed={printed:0,requests:0};
  events.on('jsdomError',err=>errors.push(err.message));
  const source=data===bundled?html:html.slice(0,start)+JSON.stringify(data)+html.slice(end);
  const {window:w}=new JSDOM(source,{
    url:'https://local.example/',runScripts:'dangerously',virtualConsole:events,beforeParse(w){
      w.HTMLElement.prototype.scrollIntoView=()=>{};w.scrollTo=()=>{};
      w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
      w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
      w.print=()=>{observed.printed++};
      w.URL.createObjectURL=b=>{observed.blob=b;return 'blob:file'};
      w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click=()=>{};
      w.fetch=async()=>{observed.requests++;throw Error('mock offline')};w.TextEncoder=TextEncoder;
    }
  });
  const d=w.document,$=s=>d.querySelector(s),$$=s=>Array.from(d.querySelectorAll(s));
  const click=v=>{const b=$('[data-act="'+v+'"]');assert(b,'Missing action '+v);b.click()};
  const view=x=>{w.location.hash=x;w.route()};
  try {
    // Flush the initial background refresh before testing the manual retry.
    await settle();
    assert.deepEqual(errors,[]);
    assert.match($('.brand img').src,/^data:image/);assert(!d.querySelector('script[src]'));
    const count=data.trials.length+data.additional.length;
    assert.equal(Number($('.listtop h2').textContent.split(' ')[0].replaceAll(',','')),count);
    assert.equal($$('.trial').length,Math.min(count,6));
    if(check)await check({w,$,$$,click,view,observed});
    await settle();
    assert.deepEqual(errors,[]);
  } finally {
    w.close();
  }
}

async function scenarios({w,$,$$,click,view,observed}) {
  $('#place').value='San Antonio TX';$('[name=age]').value='68';$('#find').requestSubmit();
  const ids=['NCT00000001','NCT00000002'];
  for(const id of ids)assert($('[data-save="'+id+'"]'));
  assert.equal($$('.trial').length,3);
  $('[name=guides]').click();assert.equal($$('.trial').length,2);
  $('[value=RECRUITING]').click();assert.equal($$('.trial').length,1);
  click('detail:'+ids[0]);assert($('#panel a[href^="tel:"]'));assert($('#panel a[href^="mailto:"]'));
  click('save:'+ids[0]);click('close');$('[value=RECRUITING]').click();click('save:'+ids[1]);click('reset');
  assert.deepEqual(JSON.parse(w.localStorage.getItem('lsw-saved')),ids);
  view('saved');assert.equal($$('.trial').length,2);click('compare');
  assert.equal($$('.compare-row')[0].children.length,2);click('close');
  click('print:all');assert.equal(observed.printed,1);assert.equal($$('#paper section').length,2);
  w.dispatchEvent(new w.Event('afterprint'));
  view('calendar');click('export');assert(observed.blob);
  const file=new w.FileReader();
  const body=await new Promise((ok,fail)=>{file.onload=()=>ok(file.result);file.onerror=fail;file.readAsText(observed.blob)});
  assert(body.includes('BEGIN:VEVENT'));assert(!body.includes('undefined'));
  assert(body.split('\r\n').every(l=>Buffer.byteLength(l)<=75));
  const year=new Date().getFullYear()+1;
  assert(body.includes('DTSTART;VALUE=DATE:'+year+'0401'));
  assert(body.includes('DTSTART;VALUE=DATE:'+year+'0822'));
  click('calview:month');assert($('#month'));
  view('evidence');assert.equal($$('button.e-row').length,evidence.length);
  click('quiz');click('answer:'+evidence[0].correct);click('quizSource:'+evidence[0].id);
  assert.equal($$('.refs a').length,evidence[0].mouse.sources.length+evidence[0].human.sources.length);
  click('returnQuiz');click('next');
  for(let i=1;i<evidence.length;i++){click('answer:0');click('next')}
  assert($('#panel-title').textContent.includes('of '+evidence.length));click('close');
  view('guide');assert($('.guide aside a'));view('finder');
  for(let i=2;i<=5;i++)click('page:'+i);
  const registryButton=$$('.trial').find(v=>v.textContent.includes('Registry listing'));
  assert(registryButton);registryButton.querySelector('.titlebtn').click();
  assert($('#panel').textContent.includes('Registry listing'));click('close');
  $('#place').value='Definitely Not A City';$('#find').requestSubmit();assert($('.empty'));click('reset');
  await settle();
  const before=observed.requests;
  await w.refresh();
  assert(observed.requests>before,'Manual refresh should retry the offline fetch');
  assert.match($('#panel-title').textContent,/unavailable/i);click('close');
  assert.equal($$('.trial').length,6);
}

(async()=>{
  await run(bundled);
  await run(fixture(),scenarios);
  const onlyRegistry=fixture();
  onlyRegistry.trials=[];
  onlyRegistry.additional=onlyRegistry.additional.slice(0,2);
  await run(onlyRegistry,async({$,view})=>{
    $('[name=guides]').click();assert($('.empty'));
    view('calendar');assert($('.empty'));assert($('[data-act="export"]').disabled);
  });
  console.log('Pass: '+(bundled.trials.length+bundled.additional.length)+' bundled listings. Filters, saved, comparison, print, reminders, evidence, quiz, registry-only, offline retry.');
})().catch(err=>{console.error(err);process.exitCode=1});

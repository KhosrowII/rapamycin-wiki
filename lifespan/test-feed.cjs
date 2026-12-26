const assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require('jsdom');
const fs=require('node:fs');
const html=fs.readFileSync('portable/Lifespan.html','utf8');
const original=JSON.parse(fs.readFileSync('portable/snapshot.json','utf8'));
const errors=[],calls=[],consoleEvents=new VirtualConsole();
consoleEvents.on('jsdomError',e=>errors.push(e.message));
const incoming=structuredClone(original);
const removed=incoming.additional.pop();
const newStudy=structuredClone(removed);
Object.assign(newStudy,{id:'NCT99999999',url:'https://clinicaltrials.gov/study/NCT99999999',status:'RECRUITING',completion:'2000-07',title:'Test <img src=x> trial'});
incoming.additional.push(newStudy);
let payload=incoming;
const {window:w}=new JSDOM(html,{
 url:'https://example.org/',runScripts:'dangerously',virtualConsole:consoleEvents,
 beforeParse(w){
  w.scrollTo=()=>{};
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
  w.localStorage.setItem('lsw-saved',JSON.stringify([removed.id,newStudy.id]));
  w.fetch=async(url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>structuredClone(payload)}};
 }
});
const d=w.document;
(async()=>{
 await new Promise(resolve=>setTimeout(resolve,50));
 assert.equal(calls.length,1);
 assert.equal(calls[0].url,'https://raw.githubusercontent.com/KhosrowII/rapamycin-wiki/lifespan-data/snapshot.json');
 assert.equal(calls[0].opts.credentials,'omit');
 assert.equal(calls[0].opts.referrerPolicy,'no-referrer');
 assert.match(d.querySelector('.registry').textContent,/Fetched/);
 assert.equal(w.eval("study('NCT99999999').status"),'CHECK_DATE');
 d.querySelector('[name=text]').value='NCT99999999';
 d.querySelector('#find').requestSubmit();
 assert.equal(d.querySelectorAll('.trial').length,1);
 assert.equal(d.querySelector('.trial img'),null);
 d.querySelector('[value=RECRUITING]').click();
 assert.equal(d.querySelectorAll('.trial').length,0);
 w.savedPage();
 assert(d.querySelector('#content a[href="'+removed.url+'"]'));
 w.finder();
 for(const invalid of [{...original,asOf:'2000-01-01'},{...original,trials:[...original.trials,original.additional[0]]},
                       {...incoming,additional:[{...newStudy,url:'javascript:alert(1)'}]}]){
  payload=invalid;
  await w.refresh(true);
  assert.match(d.querySelector('.registry').textContent,/unavailable/);
  assert.equal(w.eval("study('NCT99999999').status"),'CHECK_DATE');
 }
 payload=original;
 await w.refresh();
 assert.equal(d.querySelector('#panel-title').textContent,'Registry updates');
 assert.equal(w.eval("study('NCT99999999')"),undefined);
 assert.deepEqual(errors,[]);
 console.log('Pass: automatic download, saved links, stale dates, escaping, invalid and stale feed rejection, manual recovery.');
})().catch(e=>{console.error(e,errors);process.exitCode=1}).finally(()=>w.close());

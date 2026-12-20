// GPT-6 Codex · 예시 본문과 메모리 폴더로 검증한다. 로컬 폴더와 외부 서비스는 열지 않는다.
'use strict';
const ok=require('node:assert/strict'),F=require('../web/inbound.js'),W=require('../web/watch.js'),A=require('../web/authority.js'),C=require('../web/comparison.js');
let checks=0;
const check=(v,msg)=>{ok(v,msg);checks++};
const base='Hain Celestial | 2025-03-31\n',report=base+'보고 비율 4.23배\n',limit=base+'약정 한도 4.25배\n';
async function doc(text,file='test.txt'){
 const row=F.parse(file,text);
 return {...row,meta:W.metadata(row),hash:await F.digest(F.canonical(row.rows))}
}
function makeReport(g){
 return A.review({i:3,name:g.meta.name,period:g.meta.period,unit:g.unit,extra:g.files.flatMap(t=>t.rows)},null,{})
}
async function test(){
 const x=await doc(report),y=await doc(limit,'limit.txt');
 const g=[...W.candidates([x,y]).values()][0];
 check(x.meta.name==='Hain Celestial'&&x.meta.period==='2025-03-31','issuer date');
 check(!C.check(makeReport([...W.candidates([x]).values()][0])).ready,'no limit, no graph');
 check(C.check(makeReport(g)).delta==='0.02배','paired source');
 const initial=makeReport([...W.candidates([x]).values()][0]),next=makeReport(g);
 check(initial.draft.includes('numerical covenant limit')&&!next.draft.includes('numerical covenant limit'),'only the stated number is resolved');
 check([initial,next].every(r=>r.draft.includes('effective dates of the signed agreement')&&r.draft.includes('amendments')),'a number never proves the signed agreement is valid');
 const quarter=await doc(report.replace('03-31','06-30'));
 const company=await doc(limit.replace('Hain Celestial','NOV Inc.'));
 const extra=await doc(report+'계약 번호: A-23\n'),extra2=await doc(limit+'계약 번호: B-23\n');
 const metric=await doc(report+'지표: 담보부 레버리지\n'),metric2=await doc(limit+'지표: 이자보상\n');
 check(W.candidates([x,y,quarter,company,extra,extra2,metric,metric2]).size===7,'separate date, issuer, contract and metric');
 check(W.candidates([extra,await doc(limit+'계약 번호: A-23\n')]).size===1,'contract equality');
 check(W.candidates([x,await doc(report.replace('4.23','  4.23'),'again.md')]).get(x.meta.key).files.length===1,'whitespace normalized');
 check(W.candidates([x,await doc(limit.replace('배','%'))]).get(x.meta.key).error,'unit mismatch');
 check(W.candidates([{...x,id:'test-a'},{...y,id:'test-a'}]).get(x.meta.key).error,'same document ID with unequal content');
 for(const text of ['보고 비율 4.23배',base+'회 사\n기준일 2025-06-30',base+'차주: Another Issuer\n',base+'계약 번호: L1\n계약 번호: L2\n',base+'지표: A\n지표: B\n',report+'약정 한도 2%\n','Hain Celestial | 2025-02-30\n','068 | 2025-02-28\n']){
  await ok.rejects(()=>doc(text));checks++
 }
 const high=[...W.candidates([y,await doc(report.replace('4.23','4.31'))]).values()][0];
 check(C.check(makeReport(high)).relation==='above','above');
 const conflict=[...W.candidates([x,y,await doc(report.replace('4.23','4.31'),'both.txt')]).values()][0];
 check(!C.check(makeReport(conflict)).ready,'conflicting values held');
 const meta=W.metadata(F.parse('example.csv','회사명: Hain Celestial\n기준일: 2025-03-31\n보고 비율 4.23배'));
 check(meta.key===x.meta.key,'labelled issuer and period');
 let changed=0,done=0,closed=0,reads=0,flag=false,events=[],edits=[],old=[];
 const file=(name,body)=>({name,version:name+body,size:body.length,async read(){reads++;return new File([body],name)}});
 let files=[file('report.txt',report)];
 const watch=W.watcher({
  interval:500000,pick:async()=>({name:'QA',scan:async()=>{if(flag)throw Error('권한을 확인하세요.');return files},close:async()=>{closed++}}),
  changed:()=>changed++,tick:()=>done++,arrive:(g,m)=>{events.push([g,m]);return {entry:'id'+events.length,summary:'확인'}},
  withdraw:(id,msg)=>old.push([id,msg])
 });
 try{
  await watch.choose('local');
  check(!reads&&!events.length&&watch.state.phase==='preview','preview holds');
  await watch.start();check(reads===1&&events.length===1,'consent');
  const before=changed;await watch.scan();check(reads===1&&done===1&&changed===before,'quiet poll');
  files.push(file('limit.txt',limit));await watch.scan();
  check(events.length===2&&events[1][1].prior==='id1'&&watch.state.updated===1,'prior linked');
  files.push(file('copy.txt',limit));await watch.scan();
  check(events.length===2&&watch.state.duplicates===1,'duplicate skipped');
  files.push(file('missing.txt','보고 비율 4.23배\n'));await watch.scan();
  check(events.length===2&&watch.state.unassigned===1,'no implicit assignment');
  files=[file('report.txt',report),file('limit.txt',limit.replace('배','%'))];await watch.scan();
  check(old.length===1&&old[0][0]==='id2'&&watch.state.unassigned===2,'conflicting change invalidates old');
  files=[file('report.txt',report),file('limit.txt',limit)];await watch.scan();
  check(events.length===3&&events[2][1].prior==='id2','new proof resolves conflict');
  files=[];await watch.scan();check(old.at(-1)[0]==='id3','source removed');
  files=[file('next.txt',report)];await watch.scan();
  flag=true;await watch.scan();check(old.at(-1)[0]==='id4'&&watch.state.phase==='broken','permission loss');
  await watch.stop();check(closed===1,'handle released');
  flag=false;await watch.choose('drive');const pending=watch.start();await watch.stop(true);await pending;
  check(events.length===4&&watch.state.phase==='idle'&&watch.state.files.length===0&&closed===2,'stop discards in-flight batch')
 }finally{await watch.stop(true)}
 console.log(JSON.stringify({checks,groups:7,events:events.length,withdrawals:old.length}))
}
test().catch(e=>{console.error(e);process.exitCode=1});

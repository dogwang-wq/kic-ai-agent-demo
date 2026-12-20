// GPT-6 Codex · 응답과 당시 자료, 업무 배정 확인. API 키는 이 탭에 전달되지 않는다.
(function(g){
'use strict';
const S=g.KicSession,valid=new WeakMap(),prior=new WeakMap(),attended=new WeakSet();
const today=()=>S?.info?.serviceDay||new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const clean=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s.,&()_'-]/g,'');
const lookup=(name,period)=>S?.info?.secdates?.find(x=>x.date===period&&clean(x.name)===clean(name));
const day=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const dateFor=input=>input.as61||(input.i===3?today():input.cutoff)||today();
function labels(row,doc){
 const x=row.input,asof=dateFor(x),p=lookup(x.name,x.period);
 const received=doc?(doc.received61||doc.received?.slice(0,10)||today()):(x.received61||p?.submitted||today());
 return {asof,labels:{name:x.name||'',contract:x.standard?.id||row.watch?.contract||'',received}}
}
function guard(input){
 if(!S?.info?.hiring||input.i!==3)return;
 const p=lookup(input.name,input.period),cutoff=dateFor(input);
 if(!day(cutoff)||cutoff>today())throw Error('오늘까지의 자료 확인일을 지정하세요.');
 if(input.pre61&&(input.pre61.issuer!==input.name||input.pre61.at>cutoff))throw Error('이전 검토의 차주와 자료 확인일이 맞는지 확인하세요.');
 if(input.period>cutoff)throw Error('비율을 측정한 날 이후로 자료 확인일을 선택하세요.');
 if(p?.submitted>cutoff)throw Error('이 공시의 제출일은 '+p.submitted+'이에요. 그 전에는 공시를 볼 수 없어요.');
 const full=input.extra?.[0]?.full;
 const raw=full&&input.rawSource61&&S.info.secdates?.find(y=>y.sha===input.rawSource61);
 if(raw&&(!p||p.sha!==raw.sha))throw Error('첨부한 공시 원본과 회사명 또는 측정일이 달라요.');
 const received=input.received61||(raw?raw.submitted:today());
 if(!day(received)||received>cutoff||input.standard?.received>cutoff)throw Error('자료 확인일까지 받은 문서만 쓸 수 있어요. 실제 수신일을 확인하세요.');
 input.as61=cutoff;input.received61=received
}
const proof=x=>({seal:x.permit,content:{
 source:x.sourceHash,context:x.caseHash??x.questionHash??'',models:x.models,
 outputs:x.steps.map(s=>s.outputHash),receipts:x.steps.map(s=>s.receipt.response),
 roles:x.steps.map(s=>s.role),phases:x.steps.map(s=>s.phase),outcome:x.outcome??null,
 placement:x.placement,filing:x.filing??null,printed:x.printed??null,
 flags:x.steps.map(s=>({reference:s.reference??null,assessment:s.assessment??null}))}});
const key=x=>JSON.stringify([proof(x),x.steps.map(s=>[s.model,s.answer,s.reads])]);
function active(x){return !!x&&valid.has(x)&&valid.get(x)===key(x)}
const log=[];
async function desk(action,data={}){
 const start=performance.now(),row={time:new Date().toISOString(),action,name:data.id||data.name||data.task||data.proof?.content?.placement?.type||'',cutoff:data.cutoff,query:data.query||'',n:0};
 try{
  for(let i=0;i<2;i++){
   row.n++;
   try{
    const x=await S.api('desk',{...data,action});
    row.result=action==='verify'?(x.active?'서명 일치':'반영 잠금'):action==='public'?(x.found?('재무값 '+x.facts.length+'개 · 관련 공시 '+x.documents.length+'건'):'해당 자료 없음'):action==='search'?('원문 '+x.rows.length+'행'):action==='contract'?(x.trial?'조항 제외':'조항 '+x.item):action==='review'?x.why:action==='team'?x.policy.version.slice(0,12):'확인';
    return x
   }catch(err){if(i||!['list','team','example','verify','public','search','contract','annual','locate','quiz','evidence'].includes(action)||!(err.status>=500||err instanceof TypeError||err.name==='TimeoutError'))throw err}
  }
 }catch(err){row.result=err.message;throw err}
 finally{row.ms=Math.round(performance.now()-start);log.unshift(row);if(log.length>80)log.pop()}
}
async function check(x,body,r){
 const p=x?.placement;
 if(!x?.permit||!p||p.period!==body.period||p.focus!==body.focus||p.type!==(body.format||'direct')||!p.permissions?.read||!p.permissions?.math||
    (body.company&&p.company!==body.company)||(r&&p.company&&p.company!==r.meta.name)||p.cutoff&&p.cutoff<p.period)throw Error('이 안건과 같은 기간·업무의 배정 기록이 없어 자동 반영을 멈췄어요.');
 if(!await refresh(x)){
  const error=Error('검토 후 업무 자격이나 근거가 바뀌었어요. 자동 반영을 멈췄어요.');
  if(prior.has(x)&&prior.get(x)===key(x))error.code='PRIOR_EVIDENCE';
  throw error
 }
 return true
}
async function refresh(x){
 if(!x?.permit)return false;
 const signed=key(x);
 valid.delete(x);prior.delete(x);
 const status=await desk('verify',{proof:proof(x)});
 if(status.archived&&!status.active&&key(x)===signed)prior.set(x,signed);
 if(status.active&&key(x)===signed){
  valid.set(x,signed);return true
 }
 return false
}
async function opened(x,id){
 if(!active(x)||x.placement.replay||!x.citedIds?.includes(id))return false;
 const result=await desk('opened',{proof:proof(x),sourceId:id});
 if(result.opened)attended.add(x);return result.opened
}
g.KicGate={desk,today,lookup,check,proof,labels,active,refresh,opened,read:x=>attended.has(x),dateFor,guard,day,log}
})(window);

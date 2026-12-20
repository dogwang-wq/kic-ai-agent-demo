// GPT-6 Codex · 서버 확인을 마친 조건만 같은 계약의 후속 자료에 적용한다.
(function(g){
'use strict';
const cache=new Map(),running=new Map(),W=()=>g.KicWork,M=()=>g.KicMonitor,K=()=>g.KicGate;
const lookup=(r,v)=>cache.get(M().fixed(r,v));
const stamp=async key=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('kic-condition-v1|'+key)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const list=(r,v)=>lookup(r,v)?.history||[];
const last=(r,v)=>list(r,v).at(-1);
function syncKey(key,force=false){
 if(!key)return;
 if(running.has(key))return running.get(key);
 if(cache.has(key)&&!force)return;
 const task=(async()=>{
  try{
   const scope=await stamp(key),pkg=await K().desk('conditions',{scope});
   if(!pkg||pkg.scope!==scope||!Array.isArray(pkg.history))throw Error('점검할 조건을 확인할 수 없어요.');
   cache.set(key,pkg)
  }catch(err){cache.set(key,{error:err.message||'봉인된 조건을 읽지 못했어요.'})}
  finally{running.delete(key)}
 })();running.set(key,task);return task
}
function prepare(rows,force=false){
 const pending=[];
 for(const r of rows){
  if(!M().usable(r))continue;
  for(const v of (r.book?r.book.loans:[null])){
   const p=syncKey(M().fixed(r,v),force);if(p)pending.push(p)
  }
 }
 if(pending.length)return Promise.all(pending)
}
function unit(r,v){
 if(!v)return r.report.form?.unit||r.report.unit||'배';
 if(!v.op&&!v.unit)return /^(?:TOTAL|NET|SECURED|SECURED_NET|FIRST_LIEN|FIRST_LIEN_NET)$/.test(v.basis)?'배':'';
 return ['GE','GT','LE','LT'].includes(v.op)?g.KicCoverage.unit(v):''
}
async function freeze(r,v,fields,prior){
 const key=M().fixed(r,v),old=lookup(r,v);
 if(!key||!old?.history||old.error||running.has(key))throw Error('현재 조건을 읽을 수 없어요. 안건을 다시 열어 주세요.');
 if(!unit(r,v))throw Error('비교 방향과 단위를 원문에서 확인한 뒤 점검 조건을 봉인하세요.');
 const condition={...fields,previous:prior,period:r.report.meta.period,cutoff:K().dateFor(r.input),unit:unit(r,v)};
 const saved=await K().desk('freeze',{scope:old.scope,condition,approved:true}),recent=saved?.history?.at(-1);
 if(saved?.scope!==old.scope||!recent||recent.content.previous!==prior)throw Error('저장한 판을 다시 열어 확인하세요.');
 cache.set(key,saved);return recent
}
const fixed=x=>{
 const [a,b='']=String(x??'').split('.');
 if(!/^-?\d{1,18}$/.test(a)||!/^\d{0,8}$/.test(b)||String(x).split('.').length>2)return null;
 return BigInt(a+b.padEnd(8,'0'))
};
const decimal=x=>{
 const raw=String(x<0n?-x:x).padStart(9,'0'),d=raw.slice(-8).replace(/0+$/,'');
 return (x<0n?'-':'')+raw.slice(0,-8)+(d?'.'+d:'')
};
function check(r,v,lines){
 const data=lookup(r,v),p=r.report.meta.period;
 if(!data)return null;
 if(data.error)return {key:'error:'+data.error,alert:true,invalid:true,why:data.error};
 const found=data.history.filter(({content:x})=>x.period<p&&x.cutoff<=K().dateFor(r.input)&&Date.parse(x.recorded)<=Date.parse(r.when)).at(-1);
 if(!found)return null;
 const {content:x,signature}=found;
 const out={version:x.revision,prior:x.period,signature,condition:x.terms,alert:false,why:'',time:x.recorded};
 const reasons=[];
 if(x.watch){
  const hit=lines(r,v,false,x).find(a=>W().sg(a.text).toLowerCase().includes(W().sg(x.watch).toLowerCase()));
  if(hit){out.id=hit.id;out.hash=hit.hash;out.file=hit.file;out.where=hit.where;out.hit=hit.text;out.alert=true}
  reasons.push('점검 문구 “'+x.watch+'”'+(hit?' 발견 · '+hit.id:' 미발견'))
 }
 if(x.buffer){
  const f=r.report.form,c=(!v&&f?.closed)?W().calc(r):null;
  const eligible=v?!v.reason&&K().active(r.report.device?.result)&&!g.KicDocket.status(r,v).unsafe&&!v.quoted&&!v.scanOnly&&!v.alternatives&&!v.quotedThreshold&&!!unit(r,v):!!f?.closed;
  const a=fixed(v?v.actual:c?.raw??f?.raw??f?.a),l=fixed(v?v.cap:f?.l);
  const min=v?g.KicCoverage.lower(v):g.KicForm.METRIC[r.input.standard?.metric]?.op==='ge';
  const strict=v?.op==='LT'||v?.op==='GT';
  const ready=eligible&&fixed(x.buffer)!=null&&fixed(x.buffer)>=0n&&x.unit===unit(r,v)&&a!=null&&l!=null&&!r.report.device?.disputed&&r.report.device?.stage!=='stopped';
  if(ready){
   const gap=min?a-l:l-a,u=x.unit==='%'?'%p':x.unit;
   out.near=gap<=fixed(x.buffer);out.gap=decimal(gap);out.margin=x.buffer;
   out.actual=decimal(a);out.limit=decimal(l);out.unit=x.unit;out.op=v?.op||(min?'GE':'LE');
   out.outside=gap<0n||gap===0n&&strict;
   if(out.near)out.alert=true;
   reasons.push((min?'하한':'상한')+' '+out.limit+x.unit+' · 기재값 '+out.actual+x.unit+' · '+(gap===0n?(strict?'경계값 미충족':'경계값 도달'):(gap<0n?'기준 이탈 '+decimal(-gap):'남은 폭 '+out.gap)+u)+' · 재검토 기준 '+x.buffer+u+' 이내')
  }else{out.alert=true;out.missing=true;reasons.push('비율과 기준을 같은 조건에서 확인하지 못해 수치 점검을 보류했어요.')}
 }
 out.why=reasons.join(' / ');out.key=JSON.stringify([signature,out.id,out.hash,out.actual,out.limit,out.missing,out.unit,out.op,out.outside]);return out
}
function apply(r,v,lines){
 if(!M().usable(r))return false;
 const prior=(r.book||r).practice61?.[v?.id||'main']?.inspection;
 const hit=check(r,v,lines);
 if(prior?.key===hit?.key)return false;
 const b=W().stamp(r,v);
 if(!hit){delete b.inspection;return !!prior}
 b.inspection=hit;
 if(hit.alert)b.confirmed=false;
 W().record(r,v,hit.alert?'봉인 조건 재검토':'봉인 조건 대조',hit.why);return true
}
g.KicConditions={prepare,apply,freeze,list,lookup,last,unit};
})(window);


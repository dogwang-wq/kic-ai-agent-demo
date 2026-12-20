// GPT-6 Codex · 같은 계약에서 새로 도착한 근거만 점검. 문구가 보인다는 사실과 조건 충족은 구분한다.
(function(g){
'use strict';
const W=()=>g.KicWork,K=()=>g.KicGate,D=()=>g.KicDocket;
const shape=s=>W().sg(s).toLocaleLowerCase('en-US');
const status=(r,loan)=>((r.book||r).practice61||{})[loan?.id||'main'];
const usable=r=>!!(r?.report&&r.input.i===3&&!r.playback&&!r.report.withdrawn&&!r.watch?.replacedBy&&!r.lostPermit);
const fixed=(r,v)=>{
 if(!usable(r)||v&&(v.reason||v.quoted||!K().active(r.report.device?.result)))return '';
 const x=W().scope(r,v),parts=x.split('|');
 if(parts.length!==4||parts.some(n=>!n||['na','n/a','other','기타','공시 약정','미확인'].includes(n)))return '';
 if(v&&r.book.loans.filter(y=>W().scope(r,y)===x).length!==1)return '';
 return x
};
const lines=(r,v,own,prior)=>{
 const items=[];
 if(!own&&!r.book?.loans?.length&&!v){
  for(const x of r.report.rows)if(!x.quarantined)items.push({id:x.id,text:x.text,file:x.file,where:x.where,hash:r.id})
 }else if(v){
  if(!own)for(const x of r.report.rows)if(v.refs.includes(x.id)&&!x.quarantined)items.push({id:x.id,text:x.text,file:x.file,where:x.where,hash:r.id});
  const docs=r.book.docs.filter(x=>x.loan===v.id&&!x.retired);
  for(const [i,x]of docs.entries()){
   if(x.fixture||!x.verifiedLink||!K().active(x.result)||own&&(prior.baseline||[]).includes(x.hash))continue;
   if((x.received61||x.result?.placement?.received||'')>K().dateFor(r.input))continue;
   for(const s of x.rows||[])if(!s.quarantined)items.push({id:i?'D'+(i+1)+'-'+s.id:s.id,text:s.text,file:x.file,where:s.id+'행',hash:x.hash})
  }
 }
 return items
};
const loans=r=>r.book?r.book.loans:[null];
function sync(rows){
 const changed=new Set(),marked=[];
 for(const r of rows){
  if(!usable(r))continue;
  for(const v of loans(r)){
   if(g.KicConditions?.apply(r,v,lines))changed.add(r);
   const b=status(r,v);if(!b?.watch||b.sealedAt)continue;
   const k=fixed(r,v);if(!k)continue;
   marked.push({r,v,k,b})
  }
 }
 for(const r of rows){
  if(!usable(r))continue;
  for(const v of loans(r)){
   const existing=status(r,v);
   if(!marked.length&&!existing?.trigger)continue;
   const k=fixed(r,v),p=r.report.meta.period;
   const by=marked.filter(i=>i.k===k&&(i.r===r&&i.v===v||
     i.r!==r&&i.r.report.meta.period<=p&&String(i.b.markedAt||i.r.when)<=r.when&&K().dateFor(i.r.input)<=K().dateFor(r.input)));
   by.sort((a,b)=>b.r.report.meta.period.localeCompare(a.r.report.meta.period)||b.r.when.localeCompare(a.r.when));
   let hit;
   for(const prev of by){
    const needle=shape(prev.b.watch);if(needle.length<2)continue;
    const item=lines(r,v,prev.r===r,prev.b).find(x=>shape(x.text).includes(needle));
    if(!item)continue;
    const key=JSON.stringify([prev.r.id,prev.v?.id,prev.b.markedAt,needle,item.hash,item.id]);
    hit={key,id:item.id,origin:prev.r.id,prior:prev.r.report.meta.period,condition:prev.b.terms,needle:prev.b.watch,
     file:item.file,where:item.where,checked:existing?.trigger?.key===key&&existing.trigger.checked};
    break
   }
   if((hit?.key||'')===(existing?.trigger?.key||''))continue;
   const b=W().stamp(r,v);
   if(!hit){
    W().record(r,v,'재점검 근거 변경','이전 문구에 대한 확인을 해제했어요.');delete b.trigger
   }else{
    b.trigger=hit;b.confirmed=false;
    W().record(r,v,'점검 문구 발견',hit.needle+' · '+hit.id+' · '+hit.prior+' 기준')
   }
   changed.add(r)
  }
 }
 return [...changed]
}
g.KicMonitor={sync,fixed,usable};
})(window);

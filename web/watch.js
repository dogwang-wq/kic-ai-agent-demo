// GPT-6 Codex · 한 탭이 선택한 문서함. 원문·파일명·폴더 권한은 저장하지 않는다.
(function(G){
'use strict';
const R=G.KicReview||require('./review.js'),F=G.KicInput||require('./inbound.js');
const day=String.raw`20\d\d(?:[-./]\s?\d{1,2}[-./]\s?\d{1,2}|년\s*\d{1,2}월\s*\d{1,2}일)`;
const head=new RegExp('^(?:회사명\\s*[:：]\\s*)?([^|｜<>]{1,72}?)\\s*[|｜]\\s*(?:기준일\\s*[:：]?\\s*)?('+day+')\\s*$','iu');
const label=/^(?:회사명|차주|법인명|borrower|company|issuer)\s*[:：]\s*([^|<>]{1,72})$/iu;
const typeRE=/\.(?:txt|md|html?|eml|json|csv|pdf|png|jpe?g)$/i;
const list=x=>[...new Set(x.filter(Boolean))];
const MAX=16*1024*1024;
function metadata(doc){
 if(doc.rows[0]?.full){
  const name=doc.company,period=doc.day,contract='SEC 10-Q',metric='leverage';
  if(!name||!period)throw Error('표지에서 회사나 기준일을 찾지 못했어요. 새 검토에서 직접 확인하세요.');
  return {name,period,unit:'배',contract,metric,key:JSON.stringify([name,period,contract,metric])}
 }
 const src=R.publicMatch(doc.rows);
 if(src){
  const {name,period,unit}=src,contract='SEC EDGAR',metric=src.prefix;
  return {name,period,unit,contract,metric,key:JSON.stringify([name,period,contract,metric])}
 }
 const all=doc.rows.map(x=>x.text.normalize('NFKC').trim());
 const text=all.join('\n');
 const names=list(all.map(t=>(t.match(head)||t.match(label))?.[1].trim()).filter(Boolean));
 const scoped=R.scope.identity(all);
 const days=R.dateList(text),contracts=list([scoped.contract]),metrics=list([scoped.metric]);
 const units=list([...text.matchAll(/(?:보고\s*비율|실제\s*비율|당기\s*비율|기재\s*비율|공시\s*비율|한도|상한|ratio|limit|reported|actual|maximum|shall not exceed)\s*(?:은|는|is|was)?\s*[:=]?\s*[0-9]+(?:\.[0-9]+)?\s*(배|x\b|%|×|:1\.00)/giu)].map(m=>m[1]==='%'?'%':'배'));
 const name=names[0],period=days[0];
 if(names.length!==1||!/[\p{L}]/u.test(name))throw Error('회사를 하나로 확인할 수 없습니다. 첫 줄에 회사명 | 기준일을 적어 주세요.');
 if(days.length!==1||!Number.isFinite(Date.parse(period))||new Date(period).toISOString().slice(0,10)!==period)throw Error('기준일을 하나로 확인할 수 없습니다. 날짜별로 나눠 주세요.');
 if(contracts.length>1||metrics.length>1)throw Error('계약이나 지표가 여러 개라 자동으로 연결하지 않았습니다.');
 if(units.length>1)throw Error('배와 %가 섞여 있습니다. 같은 단위끼리 나눠 주세요.');
 const unit=units[0]||'',contract=contracts[0]||'',metric=metrics[0]||'';
 const key=JSON.stringify([name,period,contract,metric]);
 return {name,period,unit,contract,metric,key}
}
function candidates(docs){
 const groups=new Map();
 for(const doc of docs){
  const k=doc.meta.key;
  if(!groups.has(k))groups.set(k,{meta:doc.meta,files:[],ids:new Set()});
  const group=groups.get(k);
  if(group.ids.has(doc.hash))continue;
  group.files.push(doc);group.ids.add(doc.hash)
 }
 for(const g of groups.values()){
  g.files.sort((a,b)=>a.file.localeCompare(b.file));
  const units=list(g.files.map(d=>d.meta.unit));
  g.unit=units[0]||'배';
  g.signature=g.files.map(t=>t.hash).sort().join('-');
  if(units.length>1)g.error='같은 회사와 기준일의 단위가 다릅니다. 계약 번호와 지표를 구분해 주세요.';
  else if(g.files.some(d=>d.rows[0]?.full)&&g.files.length>1)g.error='같은 분기 공시가 여러 건이에요. 원본을 하나씩 확인하세요.';
  else if(!g.files[0].rows[0]?.full&&g.files.flatMap(x=>x.rows).length>4400)g.error='안건의 원문이 너무 깁니다. 필요한 부분만 남겨 주세요.';
  else if(g.files.some(d=>d.id&&g.files.some(x=>x!==d&&x.id===d.id)))g.error='같은 문서 번호에 내용이 다른 파일이 있습니다. 최신본을 확인하세요.'
 }
 return groups
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function picker(mode,session,preferNative=false){
 if(mode==='mcp'&&session.info.inbox){
  let pulse;
  const scan=async()=>{
   const v=await session.api('inbox/list',{});
   pulse={source:v.source,checked:v.checked,changed:v.changed,interval:v.interval};
   return v.files.map(x=>({...x,read:async()=>{
    const bytes=await session.api('inbox/read',{version:x.version});
    if(bytes.byteLength!==x.size)throw Error('파일 크기가 달라졌어요. 다시 확인하세요.');
    return new File([bytes],x.name,{lastModified:x.modified})
   }}))
  };
  return {name:session.info.inbox,mode,scan,get pulse(){return pulse},close:async()=>{}}
 }
 if(!preferNative&&typeof G.showDirectoryPicker==='function'){
  const handle=await G.showDirectoryPicker({id:mode==='drive'?'kic-drive':'kic-local',mode:'read'});
  if(!handle.name||handle.name.startsWith('.'))throw Error('업무용 하위 폴더를 선택하세요.');
  const scan=async()=>{
   const files=[];
   if(await handle.queryPermission({mode:'read'})!=='granted')throw Error('읽기 권한이 해제됐습니다. 다시 연결해 주세요.');
   for await(const [name,child] of handle.entries()){
    if(child.kind!=='file'||!typeRE.test(name)||/^[.~]|[\x00-\x1f\\/\u202a-\u202e\u2066-\u2069]/u.test(name))continue;
    if(files.length>=60)throw Error('문서가 60개를 넘습니다. 하위 폴더를 선택하세요.');
    const file=await child.getFile();
    files.push({name,size:file.size,version:file.size+'-'+file.lastModified,modified:file.lastModified,
     async read(){const f=await child.getFile();if(f.size!==file.size||f.lastModified!==file.lastModified)throw Error('저장 중인 파일입니다. 다시 확인하세요.');return f}})
   }
   return files.sort((a,b)=>a.modified-b.modified||a.name.localeCompare(b.name))
  };
  return {name:handle.name,mode,scan,close:async()=>{}}
 }
 if(session.info.folder){
  const v=await session.api('folder/open',{}),handle=v.handle;
  const scan=async()=>{
   const {files}=await session.api('folder/list',{handle});
   return files.map(x=>({...x,read:async()=>new File([await session.api('folder/read',{handle,version:x.version})],x.name,{lastModified:x.modified})}))
  };
  return {name:v.folder,mode,scan,close:()=>session.api('folder/close',{handle}).catch(()=>{})}
 }
 throw Error('이 브라우저의 폴더 선택을 사용할 수 없습니다. 폴더 접근을 허용한 Edge나 Chrome에서 열어 주세요.')
}
function watcher(ops){
 let next=0,batch=null;
 const reset=()=>({phase:'idle',folder:'',kind:'',files:[],events:[],checked:'',failure:'',note:'',checking:false,received:0,duplicates:0,unassigned:0,updated:0});
 let state=reset();
 const paint=()=>ops.changed(state);
 const current=t=>t===batch&&!!t&&!t.stop.signal.aborted;
 function mark(type,file,detail='',id=''){
  state.events.unshift({type,file,detail,id,at:new Date().toISOString()});
  if(state.events.length>100)state.events.length=100
 }
 async function stop(clear=false){
  const t=batch;batch=null;next++;
  if(t){clearTimeout(t.timer);t.stop.abort();t.docs.clear();t.groups.clear()}
  if(clear)state=reset();else Object.assign(state,{phase:'stopped',checking:false,failure:'',note:'연결을 끊었습니다. 지금까지 검토한 안건은 이 탭에 남습니다.'});
  if(!clear)paint();
  if(t)await t.source.close().catch(()=>{})
 }
 async function choose(mode,preferNative=false){
  if(batch||state.phase==='picking')return;
  const n=++next;
  state={...reset(),phase:'picking',kind:mode};paint();
  let source;
  try{
   source=await ops.pick(mode,preferNative);
   const files=await source.scan();
   if(n!==next){await source.close();return}
   batch={source,stop:new AbortController(),docs:new Map(),groups:new Map(),timer:0,n,steps:0};
   Object.assign(state,{phase:'preview',connection:n,pulse:source.pulse,files:files.map(f=>({name:f.name,size:f.size})),folder:source.name});
  }catch(e){
   if(source)await source.close().catch(()=>{});
   if(n!==next)return;
   state.phase='idle';state.failure=e.name==='AbortError'?'폴더를 선택하지 않았습니다.':/[가-힣]/.test(e.message)?e.message:'선택한 폴더를 열 수 없습니다. 읽기 권한을 확인하세요.'
  }
  paint()
 }
 function start(){
  if(!batch||state.phase!=='preview')return;
  state.phase='active';paint();return scan()
 }
 function schedule(t){
  clearTimeout(t.timer);
  if(current(t)&&state.phase==='active')t.timer=setTimeout(()=>scan(),ops.interval||5000)
 }
 async function scan(force=false){
  const t=batch;
  if(!current(t)||state.checking||state.phase!=='active')return;
  state.checking=true;clearTimeout(t.timer);
  let quiet=false;
  try{
   let found=await t.source.scan();
   if(!current(t))return;
   state.pulse=t.source.pulse;
   if(found.length>60)throw Error('문서가 60개를 넘습니다. 폴더를 나눠 주세요.');
   const modified=force||found.length!==t.docs.size||found.some(f=>f.version!==t.docs.get(f.name)?.version||t.docs.get(f.name)?.retry);
   if(!modified&&t.steps&&!state.failure&&!state.note){
    state.checked=new Date().toISOString();quiet=true;return
   }
   if(modified){
    // 저장하던 중의 값과 파일 이동을 한 번 더 확인한다.
    await wait(360);if(!current(t))return;
    const fresh=await t.source.scan();if(!current(t))return;
    if(found.length!==fresh.length||found.some(f=>!fresh.some(x=>x.name===f.name&&x.version===f.version))){
     state.note='저장 중인 자료가 있습니다. 다음 확인 때 다시 읽습니다.';return
    }
    found=fresh
   }
   state.failure='';state.note='';t.steps++;
   const upcoming=new Map(),events=[],errors=[];
   let chars=0;
   for(const f of found){
    const old=t.docs.get(f.name);
    if(!current(t))return;
    if(old?.version===f.version&&!force&&!old.retry){upcoming.set(f.name,old);chars+=old.chars||0;continue}
    try{
     if(!f.size||f.size>MAX)throw Error('파일이 비었거나 16MB를 초과합니다.');
     const file=await f.read();
     if(!current(t))return;
     const doc=await F.fileRows(file,t.stop.signal);
     const hash=await F.digest(F.canonical(doc.rows));
     if(!current(t))return;
     const supplement=!!ops.isSupplement?.(doc);
     const meta=supplement?null:metadata(doc),size=doc.rows.reduce((a,v)=>a+v.text.length,0);
     if(chars+size>1750000)throw Error('선택한 문서함의 내용이 너무 큽니다. 폴더를 나눠 주세요.');
     const nextDoc={...doc,meta,supplement,hash,chars:size,version:f.version};
     chars+=size;
     upcoming.set(f.name,nextDoc);
     if(old?.hash===hash){if(old.version!==f.version)events.push(['duplicate',f.name,'같은 내용이라 이전 검토를 유지했습니다.']);continue}
     if([...upcoming.values()].some(z=>z!==nextDoc&&z.hash===hash)||[...t.docs.values()].some(z=>z.hash===hash))events.push(['duplicate',f.name,'본문이 같아 다시 맡기지 않았습니다.'])
    }catch(e){
     if(!current(t))return;
     const detail=/[가-힣]/.test(e.message)?e.message:'파일 형식이나 읽기 권한을 확인하세요.';
     upcoming.set(f.name,{version:f.version,error:detail,retry:!!e.status||e.name==='NotReadableError'});
     if(detail!==old?.error)errors.push(['hold',f.name,detail])
    }
   }
   if(!current(t))return;
   t.docs=upcoming;
   const groups=candidates([...upcoming.values()].filter(d=>d.meta));
   for(const event of events){state.duplicates++;mark(...event)}
   for(const event of errors)mark(...event);
   state.unassigned=[...upcoming.values()].filter(d=>d.error).length;
   if(state.pulse?.source&&ops.prior){
    for(const before of ops.prior(state.pulse.source)){
     if(!t.groups.has(before.key))t.groups.set(before.key,{...before,signature:''})
    }
   }
   for(const [key,g] of groups){
    const old=t.groups.get(key);
    if(g.error)state.unassigned+=g.files.length;
    const names=g.files.map(d=>d.file);
    if(old?.signature===g.signature&&(old.entry||old.foreign)&&!old.error&&old.names.every(n=>names.includes(n)))continue;
    const changed=g.files.filter(d=>!old?.hashes.includes(d.hash));
    const removed=(old?.names||[]).filter(f=>!names.includes(f));
    const title=(changed.map(d=>d.file).join(', ')||removed.join(', ')||names.join(', ')).slice(0,180);
    if(g.error){
     if(old?.entry)ops.withdraw(old.entry,g.error);
     if(old?.error!==g.error)mark('hold',title,g.error);
     t.groups.set(key,{signature:g.signature,entry:old?.entry||'',names,hashes:[...g.ids],error:g.error});continue
    }
    try{
     const {entry,summary,reused,foreign}=ops.arrive(g,{sourceId:state.pulse?.source||'',prior:old?.entry||'',title,removed,names,kind:state.kind,signature:g.signature,changed:changed.map(c=>c.file),connection:t.n});
     t.groups.set(key,{signature:g.signature,entry,foreign,names,hashes:[...g.ids]});
     if(reused)state.duplicates++;else if(old?.entry)state.updated++;else state.received++;
     mark(reused?'duplicate':old?.entry?'update':'new',title,summary,entry)
    }catch(e){
     if(old?.entry)ops.withdraw(old.entry,'새 파일을 검토하지 못해 이전 수치를 보류합니다.');
     const msg=/[가-힣]/.test(e.message)?e.message:'안건을 만들지 못했습니다. 자료를 확인하세요.';
     if(old?.error!==msg)mark('hold',title,msg);
     t.groups.set(key,{entry:old?.entry||'',names,hashes:[...g.ids],error:msg});state.unassigned++
    }
   }
   for(const [k,old] of Array.from(t.groups)){
    if(groups.has(k))continue;
    if(old.entry)ops.withdraw(old.entry,'근거 파일이 사라지거나 바뀌어 이전 검토를 보류했습니다.');
    mark('removed',old.names.join(', '),'근거를 다시 확인하세요.',old.entry);
    t.groups.delete(k)
   }
   const attached=[...upcoming.values()].filter(doc=>doc.supplement);
   if(ops.supplements){
    const unresolved=await ops.supplements(attached,t.n,state.kind,state.pulse?.source||'');
    if(!current(t))return;
    state.unassigned+=unresolved||0
   }
   state.files=found.map(f=>({name:f.name,size:f.size,error:upcoming.get(f.name)?.error||''}));
   state.checked=new Date().toISOString()
  }catch(e){
   if(current(t)){
    state.failure=/[가-힣]/.test(e.message)?e.message:'폴더를 읽지 못했습니다. 마지막 검토 결과를 확인하세요.';
    for(const g of t.groups.values())if(g.entry)ops.withdraw(g.entry,'폴더 연결이 끊겨 마지막 검토를 보류했습니다.');
    state.phase='broken'
   }
  }finally{if(current(t)){state.checking=false;if(quiet&&ops.tick)ops.tick(state);else paint();schedule(t)}}
 }
 return {choose,start,stop,scan,refresh:paint,get state(){return state}}
}
const api={metadata,candidates,picker,watcher};
if(typeof module==='object'&&module.exports)module.exports=api;else G.KicFolder=api;
})(globalThis);

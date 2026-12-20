// GPT-6 Codex · 검토함의 계약별 미결 요청, 회신과 복구
(function(G){
'use strict';
const D=G.KicDocket,W=G.KicWorkbook,S=G.KicSession,F=G.KicInput;
const stamp=D.stamp, el=k=>document.getElementById(k), delay=ms=>new Promise(r=>setTimeout(r,ms));
const status={waiting:'계약 선택 필요',queued:'검토 대기',running:'심의관 검토 중',received:'원문 수신',review:'운용역 확인',matched:'한도 근거 일치',conflict:'근거 충돌',hold:'추가 확인',withdrawn:'근거 철회',stopped:'검토 중단',interrupted:'전송 확인 필요'};
const stages={queued:'검토 순서 대기',independent:'약정과 수치를 각각 확인하고 있어요.',individuals:'첫 의견을 받은 뒤 상대의 근거를 읽고 있어요.',cross:'두 심의관이 원문과 상대 의견을 대조하고 있어요.'};
const clock=t=>new Date(t).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const lines=s=>String(s||'').replaceAll('\r','').split('\n').filter(Boolean);
const isLive=row=>row&&!row.lostPermit&&!row.report.withdrawn&&!row.watch?.replacedBy;
const actionNames={agreement:'기준일에 적용되는 약정서와 개정 이력',certificate:'권한 있는 담당자가 서명한 준수확인서',schedule:'약정상 차입금·EBITDA 산출표와 원장 대사 내역',waiver:'검사 면제 또는 면책의 대상 기간과 효력 증빙',reply:'향후 검사 일정과 이행 계획'};
const desc={forecast:'an updated covenant compliance forecast and plans to address any projected shortfall',payment:'confirmation of any outstanding interest payment, the applicable grace period and subsequent payment or cure',effective:'evidence of the effective date, satisfaction of conditions precedent and any later amendment or superseding terms',adjustment:'the applicable base limit and any adjustments or elections effective at the reporting date',agreement:'the operative limit clause or schedule and the provision defining the measurement period',certificate:'the signed compliance certificate and evidence of signing authority',schedule:'the covenant calculation schedule and reconciliation of the numerator and denominator to the ledger',waiver:'documentation of any waiver, including the obligations covered and its effective dates',reply:'the next testing date and compliance plan'};
function setup(office){
 const {e,ctrl,notify,refresh,modal,lookup,rows}=office;
 let stopped=false,review=null,currentId='',focused='',queue=Promise.resolve(),picked=null,folderKeep=false,waiting=[],scanNo=0,viewError='',editTimer;
 const consent=(id,checked)=>W.consent(id,checked);
 const current=()=>review&&office.isOpen()&&!!review.book;
 const choose=v=>review.book.loans.find(x=>x.id===v)||review.book.loans[0];
 const link=(key,label,cls='',value='',extra='')=>ctrl('follow-'+key,label,cls,value,extra);
 const remember=async(row,strict=false)=>{
  if(!row?.book?.remember||stopped)return;
  try{
   await W.save(row,office.edit(row),office.mirror(row));row.bookSaveError='';
   if(current()&&row===review&&el('save58'))el('save58').textContent='기기 보관 중 · '+clock(row.savedTime)
  }catch(err){
   row.bookSaveError=err.message||'기기 보관에 실패했어요.';
   if(current()&&row===review&&el('save58'))el('save58').textContent=row.bookSaveError;
   notify(row.bookSaveError);
   if(strict)throw Error('전송 전 기록을 보관하지 못해 멈췄어요. '+row.bookSaveError)
  }
 };
 const refreshView=row=>{
  refresh(row);
  if(current()&&review===row){
   const typing=document.activeElement?.matches('#workshop textarea,#workshop input');
   if(!typing)render(true);else if(el('save58'))el('save58').textContent='새 결과가 있어요. 입력 뒤 새로 확인하세요.'
  }
 };
 const keepChange=row=>{remember(row);refreshView(row)};
 const sendable=(row,doc)=>!stopped&&isLive(row)&&!doc.retired&&doc.status!=='withdrawn'&&(!doc.auto||office.permitted(doc.connection));
 function receive(row,doc,result){
  const v=row.book.loans.find(x=>x.id===doc.loan);
  if(!v)return;
  const before={open:doc.beforeOpen||D.status(row,v).open};
  doc.result=result;doc.status=result.outcome.state;doc.reason=result.printed?.reason||result.outcome.why;doc.end=stamp();
  if(doc.status==='matched'&&(v.reason||doc.fixture||!doc.verifiedLink)){
   doc.status='review';doc.reason=doc.fixture?'시험용 자료예요. 실제 약정의 근거로 사용하지 않아요.':'약정 또는 연결 범위 확인이 남았어요. 자동으로 요청을 닫지 않았어요.'
  }
  const after=D.status(row,v);
  doc.diff={prior:before.open.slice(),next:after.open.slice(),cleared:before.open.filter(k=>!after.open.includes(k)),added:after.open.filter(k=>!before.open.includes(k))};
  row.book.notified=false;
  D.record(row,status[doc.status],v.id,doc.file+' · '+doc.reason);
  if(doc.diff.cleared.length)D.record(row,'미결 요청 변경',v.id,doc.diff.cleared.map(k=>D.names[k]).join(', ')+' 대조 완료 · 남은 요청 '+after.open.length+'건');
 }
 async function check(row,doc,recover=false){
  if(stopped||!isLive(row)||doc.retired)return;
  const v=row.book.loans.find(x=>x.id===doc.loan);if(!v)return;
  let ticket='',complete=false;
  const allowed=()=>recover?!stopped&&isLive(row)&&!doc.retired:sendable(row,doc);
  try{
   if(!allowed())throw Error('문서함 연결이 종료돼 새 자료를 보내지 않았어요.');
   const body=D.payload(row,v,doc);
   doc.status='running';doc.stage='queued';doc.reason=stages.queued;
   if(!recover){
    if(S.metered?.()||S.info.reviewAccess==='archive')await S.available();
    if(!allowed())throw Error('연결이 종료되어 전송을 취소했습니다.');
    doc.resumeKey=D.token();doc.submitted=stamp();D.record(row,'보완 자료 검토 접수',v.id,doc.file);
    await remember(row,true);
    if(!allowed())throw Error('문서함 연결을 확인하세요.');
    ticket=(await S.api('evidence',{...body,...(S.info.hiring?G.KicGate.labels(row,doc):{}),scope:'public-claude',resumeKey:doc.resumeKey})).id;
    if(!ticket)throw Error('서버의 접수 번호를 확인하지 못했어요.')
   }
   refreshView(row);
   const start=Date.now();
   while(Date.now()-start<450000){
    if(!allowed())throw Error('자료 변경 또는 연결 해제로 응답을 반영하지 않았어요.');
    const j=recover?await S.api('progress',{resumeKey:doc.resumeKey}):await S.api('jobs/'+ticket);
    if(!allowed())throw Error('문서함에서 자료가 바뀌어 응답 반영을 멈췄어요.');
    if(j.state==='done'){
     await D.validate(j.result,body);
     if(!allowed())throw Error('최신 자료인지 확인하세요.');
     receive(row,doc,j.result);complete=true;await remember(row,true);return
    }
    if(j.state==='stopped'){complete=true;throw Error(j.reason)}
    const stage=j.events?.at(-1)?.event;
    if(stage&&stage!==doc.stage){doc.stage=stage;doc.reason=stages[stage]||'원문 인용 위치를 대조하고 있어요.';refreshView(row)}
    await delay(780)
   }
   throw Error('응답을 받지 못했어요. 계속하기 전에 전송 기록을 확인하세요.')
  }catch(err){
   if(stopped||doc.retired||doc.status==='withdrawn')return;
   doc.status=!complete&&doc.resumeKey?'interrupted':'stopped';doc.reason=/[가-힣]/.test(err.message)?err.message:'서버 상태를 확인할 수 없어요. 자동으로 다시 보내지 않아요.';
   D.record(row,'보완 검토 보류',v.id,doc.reason)
  }finally{
   if(!stopped&&ticket&&(complete||!allowed()))S.api('jobs/'+ticket,{}).catch(()=>{});
   if(!stopped)keepChange(row)
  }
 }
 function enqueue(row,doc,recover=false){
  if(doc.status==='queued'||doc.status==='running')return;
  if(!recover){const loan=row.book.loans.find(v=>v.id===doc.loan);doc.beforeOpen=loan?D.status(row,loan).open.slice():[]}
  doc.status='queued';doc.reason=stages.queued;
  queue=queue.catch(()=>{}).then(()=>check(row,doc,recover))
 }
 function connect(row,doc,v,invoke=false,auto=false,verified=false){
  if(!row.book||!isLive(row)||doc.retired)return;
  if(!row.book.docs.includes(doc))row.book.docs.unshift(doc);
  doc.loan=v?.id||'';doc.auto=auto;doc.verifiedLink=verified;
  row.book.notified=false;
  doc.reason=!v?'자료의 차주, 대출과 기준일을 골라 주세요.':'원문을 읽었어요. 외부 AI에는 보내지 않았어요.';
  doc.status=v?'received':'waiting';
  D.record(row,v?'보완 자료 수신':'연결할 계약 확인',v?.id,doc.file);
  if(v&&invoke&&!doc.fixture)enqueue(row,doc);
  keepChange(row)
 }
 function resolvePending(row){
  if(!isLive(row)||!row.book?.loans?.length)return;
  for(const doc of row.book.docs.filter(t=>t.status==='waiting'&&t.staged)){
   const hits=D.candidates(doc,[row]).filter(c=>c.exact);
   delete doc.staged;
   connect(row,doc,hits.length===1?hits[0].loan:null,!!doc.allow,false,hits.length===1);
   delete doc.allow
  }
 }
 function scanPending(){
  const active=rows().filter(x=>x.book&&isLive(x));
  for(const doc of waiting.slice()){
   if(doc.connection!==scanNo)continue;
   const same=active.filter(x=>x.watch?.connection===scanNo);
   if(same.some(x=>G.KicDevice.busy(x.report.device)))continue;
   const possible=same.length?same:active;
   const hits=D.candidates(doc,possible).filter(c=>c.exact);
   if(hits.length!==1)continue;
   const {row,loan}=hits[0];
   const prior=row.book.docs.find(t=>t.hash===doc.hash&&!t.retired);
   if(!prior)connect(row,doc,loan,!doc.fixture&&same.length>0&&office.permitted(doc.connection),true,true);
   waiting=waiting.filter(x=>x!==doc)
  }
 }
 async function supplements(all,connection,mode,sourceId){
  scanNo=connection;
  const batch=await Promise.all(all.map(async doc=>{
   try{const d=await D.documentInfo(doc);d.connection=connection;d.origin=mode;d.sourceId=sourceId;d.folder=true;d.version=doc.version;return d}
   catch(err){return {file:doc.file,connection,origin:mode,invalid:true,reason:err.message,hash:doc.hash}}
  }));
  if(stopped||!office.live(connection))return 0;
  const only=new Map(batch.map(d=>[d.hash,d]));
  for(const row of rows().filter(x=>x.book)){
   let dirty=false;
   for(const doc of row.book.docs.filter(t=>t.folder&&t.origin===mode&&!t.retired)){
    if(doc.sourceId&&doc.sourceId!==sourceId)continue;
    if(!isLive(row))continue;
    const now=only.get(doc.hash);
    if(now){
     if(doc.status==='withdrawn'){only.delete(doc.hash);continue;}
     doc.connection=connection;only.delete(doc.hash);continue
    }
    if((doc.connection!==connection&&!(sourceId&&sourceId===doc.sourceId))||doc.status==='withdrawn')continue;
    doc.status='withdrawn';row.book.notified=false;doc.reason='연결된 원본이 바뀌거나 사라졌어요. 이전 근거를 제외했어요.';
    D.record(row,'회신 근거 철회',doc.loan,doc.file);dirty=true;
   }
   if(dirty)keepChange(row)
  }
  waiting=[...only.values()];scanPending();return waiting.length
 }
 async function stage(row,raw,invoke){
  let doc=await D.documentInfo(raw);
  if(row.book.docs.some(t=>t.hash===doc.hash&&!t.retired))return;
  doc.staged=true;doc.allow=invoke;row.book.docs.push(doc);
  if(row.book.loans.length)resolvePending(row);
  await remember(row)
 }
 function prior(sourceId){
  return rows().filter(x=>x.book&&isLive(x)&&x.watch&&x.watch.sourceId===sourceId&&x.watch.contract==='SEC 10-Q')
   .map(x=>({entry:x.id,names:x.watch.files.map(f=>f.name),hashes:x.watch.files.map(f=>f.hash),
     key:JSON.stringify([x.input.name,x.input.period,x.watch.contract,x.watch.metric])}))
 }
 function carry(row){
  const prev=row.watch?.prior&&lookup(row.watch.prior);
  if(!prev?.book||prev.input.period!==row.input.period||D.norm(prev.input.name)!==D.norm(row.input.name))return;
  const consistent=(x,t)=>(!x.op&&!t.op||x.op===t.op&&x.unit===t.unit&&x.metric===t.metric)&&['facility','borrower','basis','period'].every(k=>!!x[k]&&!['NA','OTHER','공시 약정'].includes(x[k])&&D.norm(x[k])===D.norm(t[k]));
  for(const v of row.book.loans){
   const old=prev.book.loans.filter(x=>consistent(x,v));
   if(old.length!==1||row.book.loans.filter(x=>consistent(x,v)).length!==1)continue;
   const src=old[0];
   if(!src.due&&!src.noDue58&&!src.note&&!src.edited&&!src.draft)continue;
   v.due=src.due;v.noDue58=!!src.noDue58;v.note=src.note;
   if(src.edited||src.draft){v.edited=true;v.draft=src.draft;v.basedOn=null}
   D.record(row,'정정 전 메모와 문안 유지',v.id,'같은 차주·계약·지표와 기준일을 대조했어요. 이전 확인 표시는 옮기지 않았어요.')
  }
 }
 function changed(row){
  if(!row.book)return;
  if(row.report.device?.stage==='done'&&!row.book.loans.length){
   D.prepare(row);carry(row);resolvePending(row);scanPending()
  }
  remember(row)
 }
 const rootHash=row=>F.digest(F.canonical(row.input.extra));
 async function init(row,data,keep){
  if(!D.isFull(row))return;
  D.init(row,keep);
  row.book.rootHash=await rootHash(row);
  for(const doc of data||[])await stage(row,doc,row.input.useDevice);
  await remember(row,true)
 }
 function reuse(g,meta){
  if(!g.files[0]?.rows[0]?.full)return;
  const same=rows().find(v=>isLive(v)&&v.book?.rootHash===g.files[0].hash&&v.input.period===g.meta.period&&D.norm(v.input.name)===D.norm(g.meta.name));
  if(!same)return;
  if(same.watch&&(same.watch.sourceId||'')!==(meta.sourceId||'')){
   return {entry:'',summary:'다른 수신 경로에서 보관한 공시와 같아요. 기존 연결을 유지하고 재전송하지 않았어요.',reused:true,foreign:true}
  }
  if(same.watch)Object.assign(same.watch,meta,{prior:same.watch.prior||'',files:g.files.map(f=>({name:f.file,hash:f.hash})),epoch:office.epoch()});
  if(folderKeep)same.book.remember=true;
  D.record(same,'같은 공시 재수신','','중복 AI 요청 없이 이전 기록을 유지했어요.');
  remember(same);
  return {entry:same.id,summary:'보관한 공시와 같아 다시 전송하지 않았어요.',reused:true}
 }
 async function restore(){
  if(!W.allowed)return;
  let list;
  try{list=await W.restore()}catch{notify('기기 보관함을 열지 못했어요. 이 탭에서만 검토할 수 있어요.');return}
  if(!list.length||stopped)return;
  const restored=[];
  for(const saved of list){
   try{
    if(saved.error||lookup(saved.id))throw Error();
    const row=office.rebuild(saved);
    if(row.book.rootHash!==await rootHash(row))throw Error();
    const d=row.report.device;
    if(d?.stage==='done'){
     try{await G.KicDevice.check(row.report,d.result,G.KicDevice.body(row))}
     catch(err){
      if(err.code!=='PRIOR_EVIDENCE')throw err;
      row.lostPermit=true;d.disputed=true;d.message='이전 배정으로 검토한 기록이에요. 지금은 근거만 볼 수 있어요.';
      row.report.comparisonVerified=false;row.report.heading='업무 자격 재확인 필요'
     }
     if(row.book.loans.length)D.prepare(row)
    }
    for(const doc of row.book.docs){
     doc.auto=false;doc.connection=-1;delete doc.allow;
     if(doc.result&&doc.loan){
      const v=row.book.loans.find(x=>x.id===doc.loan);
      try{await D.validate(doc.result,D.payload(row,v,doc))}
      catch(err){
       if(err.code!=='PRIOR_EVIDENCE')throw err;
       doc.reason='이전 배정 기록은 열람만 가능해요. 회신을 새로 검토하세요.';doc.status='stopped';doc.lostPermit=true;
      }
     }
    }
    if(stopped)return;
    office.add(row,saved);restored.push(row)
   }catch{notify('일부 보관 기록의 원문 지문과 실행 기록을 대조하지 못했어요. 해당 결과는 표시하지 않아요.')}
  }
  if(restored.length){
   office.restored(restored);
   for(const row of restored){
    if(row.lostPermit)continue;
    if(G.KicDevice.busy(row.report.device))office.recover(row);
    else if(row.report.device?.stage==='done'&&!row.book.loans.length)changed(row);
    for(const doc of row.book.docs)if(['running','queued'].includes(doc.status)){
     doc.status='interrupted';
     if(doc.resumeKey)enqueue(row,doc,true);else doc.reason='전송 전 접속이 끝났어요. 검토할 자료를 다시 선택하세요.'
    }
   }
  }
 }
 function open(row,loanId='',pending=null,focusDraft=false){
  if(!row?.book?.loans?.length)return notify('공시 검토가 끝난 뒤 계약별 근거를 열 수 있어요.');
  review=row;currentId=loanId||D.focused(row).id;
  if(!choose(currentId))return;
  currentId=choose(currentId).id;D.select(row,currentId,!!loanId);picked=pending;focused='';
  office.select(row);
  const mark=!row.book.notified&&row.book.docs.length;
  row.book.notified=true;
  if(mark)remember(row);
  render(false);
  if(focusDraft&&el('draft58')){
   el('draft58').scrollIntoView({block:'center'});el('draft58').focus({preventScroll:true})
  }
 }
 // Keep the proposed response date visible and separate from a date set by the manager.
 const dueDate=G.KicDue.get;
 function draft(row,v,proposed){
  const pending=D.status(row,v).open;
  if(!pending.length)return '';
  if(S.info.hiring)G.KicWork.stamp(row,v);
  const by=proposed===undefined?dueDate(row,v):proposed;
  const metric=v.op?G.KicCoverage.metric(v):({TOTAL:'Total Leverage Ratio',NET:'Net Leverage Ratio',SECURED:'Secured Leverage Ratio',SECURED_NET:'Secured Net Leverage Ratio',FIRST_LIEN:'First Lien Leverage Ratio',FIRST_LIEN_NET:'First Lien Net Leverage Ratio'})[v.basis]||(v.quoted?'Consolidated Leverage Ratio':'Leverage covenant');
  if(G.KicCoverage.scopePending(v)){
   const hint=v.scanOnly||v.facility==='NA'?'':v.facility+' | ';
   const description=metric==='financial covenant'||v.scanOnly?'the financial covenants':'the '+metric;
   return ['Subject — '+row.input.name+' | '+hint+'Confirmation of covenant scope | '+row.input.period,'',
    'Please confirm which borrower, if any, was subject to '+description+' as of '+row.input.period+'.',
    'Please provide the applicable clause and any amendments, exemptions or exclusions for that period.',
    ...(G.KicCoverage.conflict(v,'entity','limit','breach','trigger','revision','conflicting_actual','dispute')?['Please provide '+G.KicCoverage.request(v,'agreement','en')+'.']:[]),
    ...(v.partyRefs?.length?['Please distinguish each co-borrower, any guarantor and the entities covered by this specific test.']:[]),
    by?'Please respond by '+by+'.':'Please confirm when the supporting documents will be available.'].join('\n')
  }
  return ['Subject — '+row.input.name+' | '+v.facility+' | '+metric+' | '+row.input.period,'',
   G.KicCoverage.conflict(v,'breach')?'Please clarify the reported compliance status of '+v.borrower+' for the '+metric+' under the '+v.facility+' as of '+row.input.period+'.':
   G.KicCoverage.conflict(v,'testing','waiver','trigger')?'Please confirm whether the '+metric+' applied to '+v.borrower+' under the '+v.facility+' as of '+row.input.period+', including the testing trigger, any waiver period and the next required test.':'Please provide the following for the '+metric+' applicable to '+v.borrower+' under the '+v.facility+' as of '+row.input.period+'.',
   ...pending.map((k,i)=>{const text=G.KicPractice?.phrase(row,v,k)||G.KicCoverage.request(v,k,'en')||desc[k];return (i+1)+'. '+text[0].toUpperCase()+text.slice(1)+'.'}),'',by?'Please respond by '+by+'.':'Please confirm when these materials will be available.',
   'Please identify the agreement and applicable testing period in your response.'].join('\n')
 }
 // A contract retains its own evidence, author edits and due date at every entry point.
 function snapshot(row){
  if(!row?.book?.loans.length)return null;
  const r=row.report,b=row.book;
  const contracts=b.loans.map(v=>{
   const s=D.status(row,v),auto=draft(row,v),edited=!!(v.edited||v.draft);
   const label=D.display(v,b),stale=edited&&v.basedOn!==auto;
   const inconsistent=edited&&G.KicDue.issue(v.draft,auto);
   const hold=inconsistent?inconsistent.message:!isLive(row)?'이전 기록 · 원문 확인 필요':s.unsafe?'보완 자료 확인 필요':stale?'수정본과 현재 요청 대조 필요':'';
   const requests=s.open.map((k,i)=>({key:k,number:i+1,contract:v.id,what:(b.loans.length>1?label+' · ':'')+(G.KicCoverage.request(v,k)||D.names[k]),refs:v.refs,en:G.KicCoverage.request(v,k,'en')||desc[k]}));
   const closed=s.resolved.map(k=>({key:k,what:G.KicCoverage.request(v,k)||D.names[k],note:v.manual[k]?.confirmed?v.manual[k].note:'한도 조항 수신 · 발효 여부 별도 확인'}));
   const sources=s.docs.map(d=>({file:d.file,status:d.status,reason:d.reason||'',refs:d.result?.outcome?.refs||[],trial:!!d.fixture}));
   return {id:v.id,borrower:v.borrower,label,metric:D.grades[v.basis]||'지표 확인',due:auto?dueDate(row,v):v.due,note:v.note,requests,closed,sources,hold,edited,auto,draft:edited?v.draft:auto}
  });
  const items=contracts.flatMap(x=>x.requests);
  const summary=contracts.map(x=>[x.label+' · '+x.metric+' · 미결 '+x.requests.length+'건'+(x.due?' · 회신 기한 '+x.due:''),
    ...x.requests.map(k=>k.number+'. '+(G.KicCoverage.request(b.loans.find(v=>v.id===x.id),k.key)||D.names[k.key])),...x.closed.map(k=>'확인한 자료  '+k.what+' · '+k.note),
    ...(x.hold?['문안 사용 보류  '+x.hold]:[]),...(x.note?['운용역 메모  '+x.note]:[])] .join('\n')).join('\n\n');
  const memo=r.memo.replace(/^추가 요청 .*$/m,()=>summary);
  const body=contracts.map(x=>x.hold?'문안 사용 보류 · '+x.label+' · '+x.hold:x.draft||x.label+' · 작성된 요청이 없어요.').join('\n\n');
  const direct={...r.direct,request:items.length?items.map(x=>x.what).join(' · '):'남은 요청 없음'};
  return {contracts,items,report:{...r,memo,direct,draft:body,items,base:items.slice(0,1),more:items.slice(1)}}
 }
 const amount=v=>Number(v).toFixed(Math.max(2,String(v).split('.')[1]?.length||0));
 function ref(id){return link('root',e(id)+' ↗','link',id)}
 const doneKey=d=>d.status==='matched'||d.status==='review'||d.status==='received';
 function docCard(doc){
  const v=review.book.loans.find(x=>x.id===doc.loan),out=doc.result?.outcome;
  const linkNames=(out?.refs||[]).slice(0,6).map(k=>link('quote',k+' ↗','link',doc.hash+'|'+k)).join('');
  const on=doc.status==='running'||doc.status==='queued';
  const before=doc.diff?.prior?.length,now=doc.diff?.next?.length;
  const notes=doc.result?.steps.map((s,i)=>'<div class="follow-said"><b>'+(i<2?'독립':'교차')+' · '+(s.role==='basis'?'약정':'수치')+'</b><p>'+e(s.answer.finding)+'<br>'+e(s.answer.note)+'</p></div>').join('')||'';
  const body=doc.rows.map(r=>'<div class="follow-line" id="ev-'+doc.hash+'-'+r.id+'"><b>'+r.id+'</b><span>'+e(r.text)+'</span></div>').join('');
  return '<article class="follow-doc '+e(doc.status)+'" data-doc="'+e(doc.hash)+'"><div class="follow-caption"><b>'+e(doc.file)+'</b><span>'+e(status[doc.status]||'원문 확인')+'</span></div>'+
   '<small>'+e(doc.fixture?'시험용 · ':'')+e(D.types[out?.kind||doc.kind])+' · '+doc.rows.length+'행 · '+e(doc.source)+' · '+clock(doc.at)+'</small>'+
   (on?'<div class="follow-progress" role="status"><i></i><span>'+e(doc.reason)+'</span></div>':'<p>'+e(doc.reason)+'</p>')+
   (out?.observed&&doc.verifiedLink?'<small>조항 수신만 기록했어요. 적용 판단은 보류했어요.</small>':'')+
   (out?.dateConflict&&out.table?'<small>심의관이 적은 발효일과 검사일이 달라 한도표의 분기 말일로 대조했어요.</small>':'')+
   (before!=null&&before!==now?'<strong>미결 요청 '+before+'건 → '+now+'건</strong>':'')+
   (linkNames?'<div class="follow-links">'+linkNames+'</div>':'')+
   (notes?'<details><summary>심의관의 독립 의견과 상호 검증</summary>'+notes+'</details>':'')+
   (doc.removed.length?'<details><summary>취소선으로 제외한 문구 '+doc.removed.length+'곳</summary><p class="follow-struck">'+e(doc.removed.join(' · '))+'</p></details>':'')+
   '<details class="follow-raw"><summary>원문 '+doc.rows.length+'행 보기</summary><div>'+body+'</div></details>'+
   (doc.status==='interrupted'?link('recover','전송 상태만 확인','soft',doc.hash):'')+
   (isLive(review)&&!doc.retired&&['received','interrupted','stopped','waiting','withdrawn'].includes(doc.status)&&doc.status!=='withdrawn'?link('pick',v?'이 자료 다시 검토':'연결할 계약 선택','soft',doc.hash):'')+
   (!on&&!doc.retired&&isLive(review)?link('retire','이번 판단에서 제외','link',doc.hash):'')+'</article>'
 }
 function optionList(row,doc,current){
  const choices=D.candidates(doc,[row]);
  return '<option value="">계약을 선택해 주세요</option>'+choices.map(({loan,conflict,exact})=>'<option value="'+loan.id+'" '+(conflict?'disabled':'')+(current&&current===loan.id&&!conflict?' selected':'')+'>'+e(D.display(loan,row.book))+' · '+e(loan.borrower)+(conflict?' · 정보 불일치':exact?' · 근거 일치':' · 직접 확인')+'</option>').join('')
 }
 function preview(){
  if(!picked)return '';
  const c=D.candidates(picked,[review]),hits=c.filter(x=>x.exact),only=hits.length===1?hits[0].loan.id:'';
  const conflict=c.every(x=>x.conflict),h=only||picked.loan||'';
  const first=picked.rows.slice(0,9).map(x=>x.text).join(' ').slice(0,550);
  return '<section class="follow-preview"><h3>'+e(picked.file)+'</h3><p>'+e(picked.source)+' · '+picked.rows.length+'행'+(picked.removed.length?' · 취소선 '+picked.removed.length+'곳 제외':'')+'</p>'+
  '<details><summary>문서 첫 부분 확인</summary><p>'+e(first)+'</p></details>'+
  '<label><b>이 자료가 보완하는 계약</b><select id="associate58">'+optionList(review,picked,h)+'</select></label>'+
  '<p>'+(conflict?'기준일이나 차주 정보가 달라요. 원본을 확인하세요.':only?'공시와 일치하는 단서를 찾았어요. 계약명을 확인하세요.':'약칭과 기준일을 확인하고 대상 계약을 직접 골라 주세요. 선택만으로 요청을 닫지 않아요.')+'</p>'+
  (picked.status==='interrupted'?'<p>앞선 전송 여부가 불명확해요. 다시 맡기면 중복 비용이 발생할 수 있어요.</p>':'')+
  (picked.fixture?'<p class="follow-alert">수신 시험용 회신입니다. 외부에 전송하지 않고 요청을 유지합니다.</p><input type="checkbox" hidden disabled id="authorize58">':'<label class="keep58"><input type="checkbox" id="authorize58"><span><b>이 공개 증빙을 Claude에 맡기기</b><small>공시 근거와 차주, 계약, 기준일, 보완 자료 본문을 Anthropic에 전송합니다.<br>선택하지 않으면 이 기기에서만 자료를 연결합니다.</small></span></label>')+
  '<div class="w-actions">'+link('attach','선택한 계약에 연결','primary','',conflict?'disabled':'')+link('drop','취소','soft')+'</div></section>'
 }
 function taskText(row,v,k,s){
  const done=s.resolved.includes(k),manual=v.manual[k];
  const files=s.docs.filter(d=>!d.fixture&&doneKey(d)&&d.status!=='withdrawn'&&d.loan===v.id&&
    (d.result?.outcome?.kind===k||d.kind===k||d.kind==='reply'||(['effective','adjustment'].includes(k)&&d.kind==='agreement')));
  const select=files.length?'<select id="evidence58-'+k+'" aria-label="확인한 자료"><option value="">근거 선택</option>'+files.map(d=>'<option value="'+e(d.hash)+'">'+e(d.file)+'</option>').join('')+'</select>':'';
  return '<li class="'+(done?'resolved':'')+'"><i aria-hidden="true">'+(done?'✓':s.open.indexOf(k)+1)+'</i><div><div class="follow-caption"><b>'+e(G.KicCoverage.request(v,k)||D.names[k])+'</b><span>'+(done?(manual?.confirmed?'직접 확인':'조항 수신'):'미결')+'</span></div>'+
  (done&&manual?.confirmed?'<p>'+e(manual.note)+'</p>'+link('undo','확인 되돌리기','link',k):
  !done&&files.length&&!s.unsafe&&isLive(row)?'<details><summary>직접 확인한 근거 남기기</summary>'+select+'<input id="note58-'+k+'" maxlength="230" placeholder="확인한 쪽·행과 내용을 적어 주세요" aria-label="직접 확인한 근거">'+link('done','확인 기록','soft',k)+'</details>':'')+'</div></li>'
 }
 function offsetHeader(){
  const head=document.querySelector('#workshop.folio58 .w-head');
  if(head)head.parentElement.style.setProperty('--follow-head-height',head.getBoundingClientRect().height+'px')
 }
 G.addEventListener('resize',offsetHeader);
 function render(keep){
  if(!review)return;
  const row=review,b=row.book,v=choose(currentId),s=D.status(row,v),r=row.report,allowed=isLive(row);
  const open=s.open,auto=draft(row,v),defaultDue=auto?dueDate(row,v):v.due;
  const edited=!!v.edited||!!v.draft,raw=edited?v.draft:auto,stale=edited&&v.basedOn!==auto;
  const prev=rows().filter(other=>other!==row&&isLive(other)&&D.norm(other.input.name)===D.norm(row.input.name)&&other.input.period<row.input.period)
    .sort((x,y)=>y.input.period.localeCompare(x.input.period)).flatMap(other=>(other.book?.loans||[]).filter(x=>!x.reason&&x.facility===v.facility&&x.borrower===v.borrower&&x.basis===v.basis&&x.actual&&x.cap))[0];
  const agenda=G.KicCoverage.conflict(v,'breach')?'위반 여부와 치유 내역 확인':G.KicCoverage.conflict(v,'dispute')?'확인서 유효성과 이의 제기 내역 확인':G.KicCoverage.conflict(v,'revision','conflicting_actual')?'정정·조정 전후 보고값 대조':G.KicCoverage.conflict(v,'trigger')?'검사 조건과 당기 적용 여부 확인':G.KicCoverage.conflict(v,'limit')?'개정 전후 기준과 발효일 확인':G.KicCoverage.scopePending(v)?'적용 차주와 검사 의무 확인':r.filing.paymentRisk&&open.includes('payment')?'이자 납부 내역 확인':s.partial&&!s.unsafe?'한도표 수신 · 발효 근거 확인':s.urgent?v.op?G.KicCoverage.dir(v)+'과 예외 근거 확인':'한도와 예외 근거 확인':s.blocked?'변경된 근거 확인':s.late?'회신 기한 경과':open.length?'남은 증빙 확인':'운용역 최종 확인';
  const candidates=v.op?'':(v.reason&&v.condition==='ordinary'&&v.cap&&!v.actual&&Number(v.cap)>0&&v.refs.some(id=>row.report.rows.some(line=>line.id===id&&(line.text.match(/\d+(?:\.\d+)?/g)||[]).some(n=>Number(n)===Number(v.cap))))?'상한 후보 '+amount(v.cap)+'배 · 당기 실적 미확인':'');
  const summary=s.docs.some(d=>['conflict','withdrawn'].includes(d.status))?'근거가 바뀌어 비교를 보류했어요.':v.op?'보고값 '+G.KicCoverage.fmt(v)+'　/　'+G.KicCoverage.bound(v)+'　·　'+G.KicCoverage.gap(v):candidates?candidates:v.reason||!v.actual||!v.cap?(v.reason||'직접 대조가 필요해요.'):(v.quoted?'공시 기재값만 대조 · 조정 여부 확인　':'')+'보고 '+amount(v.actual)+'배　/　'+(v.quoted?'기본 한도 ':'한도 ')+amount(v.cap)+'배';
  const outside=(r.filing?.scan?.separate||[]).filter(x=>!b.loans.some(loan=>x.refs.length&&x.refs.every(id=>loan.refs.includes(id))));
  const previous=office.pending?.(row)?.text||office.edit(row).text;
  const uncited=r.filing?.scan?.uncited||[];
  const pane=el('workshop'),old=pane.querySelector('.w-body'),pos=old?.scrollTop||0,outer=pane.scrollTop;
  const expanded=keep?[...document.querySelectorAll('.follow-doc details[open]')].map(x=>x.closest('[data-doc]').dataset.doc+'|'+x.querySelector('summary').innerText):[];
  const prior=b.docs.filter(d=>!d.retired&&(!d.loan||d.loan===v.id));
  const controls=link('card','심의관 검토 보기','soft',row.id);
  const support=allowed?'<label class="follow-upload"><input id="annex58" type="file" accept=".htm,.html,.txt,.md,.csv,.eml,.json,.pdf,.jpg,.jpeg,.png"><strong>＋ 보완 자료 선택</strong><span>약정서 · 산출표 · 회신 파일</span></label>':'';
  const keepControl=W.allowed?(b.remember?'<span id="save58">'+e(row.bookSaveError||'이 브라우저에 보관 중')+'</span>'+link('forget','기기 보관 해제','link'):consent('keep58')+link('keep','보관 시작','soft')):W.notice70();
  modal(row,'계약별 요청과 회신',row.input.name+'　·　'+row.input.period, `
   <div class="w-body follow-body">${S.info.hiring?G.KicPractice.belt(row,v):''}
    <div class="follow-tabs" aria-label="검토할 계약">${b.loans.map(x=>link('loan',e(D.display(x,b)),'soft',x.id,'aria-pressed="'+(v===x)+'"')).join('')}</div>
    <section class="follow-head"><div><small>${e(v.op?G.KicCoverage.owner(v):v.borrower)}　·　${e(v.op?G.KicCoverage.title(v):(D.grades[v.basis]||'지표 확인'))}　·　${e(D.conditions[v.condition]||'적용 확인')}</small>
     <h3>${e(allowed?agenda:'검토 중단 · 이전 기록')}</h3><p>${e(allowed?summary:'이전 원문이 바뀌었어요. 최신 공시에서 다시 확인하세요.')}</p>
     ${allowed&&prev&&!v.op&&!v.reason&&v.actual&&v.cap?'<p>이전 공시 '+e(prev.period)+'　'+amount(prev.actual)+'배 → '+amount(v.actual)+'배　·　한도 '+amount(prev.cap)+'배 → '+amount(v.cap)+'배</p>':''}</div>
     <div><strong>${open.length}<small> / ${v.tasks.length}</small></strong><span>남은 요청</span></div></section>
    <div class="follow-grid">
     <div><h3>근거와 보완 자료</h3><div class="follow-pills">${v.refs.slice(0,8).map(ref).join('')}</div>
      ${v.definition?'<p class="follow-note">차주 명칭을 '+e(v.definition)+'의 정의와 대조했어요.</p>':v.identityRef?'<p class="follow-note">차주 약칭과 법인명 '+ref(v.identityRef)+'</p>':''}
      ${r.filing.paymentRisk?'<p class="follow-alert">'+e(r.filing.paymentRisk.text)+' '+ref(r.filing.paymentRisk.id)+'</p>':''}
      ${picked?preview():support}
      ${prior.map(docCard).join('')||'<p class="follow-note">새 자료를 연결하면 이 계약에 미치는 영향과 달라진 요청을 표시해요.</p>'}
      ${outside.length?'<details class="follow-scan"><summary>별도로 확인할 계약 후보 '+outside.length+'건</summary>'+outside.map(x=>'<p><b>'+e(x.facility)+'</b><br>'+e(x.why)+'</p><div class="follow-pills">'+x.refs.map(ref).join('')+'</div>').join('')+'</details>':''}
      ${uncited.length?'<details class="follow-scan"><summary>약정 적용 범위를 더 확인할 원문 '+(uncited.length+r.filing.scan.extra)+'개</summary><p>같은 지표가 다른 계약이나 기간에도 적용되는지 확인하세요.</p><div class="follow-pills">'+uncited.map(ref).join('')+'</div></details>':''}
      <details class="follow-audit"><summary>이 계약의 변경 기록</summary>${b.events.filter(z=>!z.loan||z.loan===v.id).map(z=>'<p><small>'+clock(z.at)+'</small><br><b>'+e(z.title)+'</b><br>'+e(z.detail)+'</p>').join('')}
      ${b.docs.filter(d=>d.retired&&d.loan===v.id).map(docCard).join('')}</details>
     </div>
     <div><h3>요청별 확인 상태</h3><ul class="follow-tasks">${v.tasks.map(k=>taskText(row,v,k,s)).join('')}</ul>
      <div class="follow-deadline"><label for="due58">회신 기한${defaultDue&&!v.due&&!edited?'<small class="defaultDue69">제안일 · 지우면 기한 미지정</small>':''}</label><input id="due58" type="date" value="${e(defaultDue)}" data-initial="${e(defaultDue)}" ${allowed?'':'disabled'}>${s.late?'<b>기한 경과</b>':''}</div>
      <label for="memo58" class="follow-label">운용역 메모</label><textarea id="memo58" rows="2" maxlength="850" ${allowed?'':'disabled'} placeholder="판단을 미룬 이유나 다음 확인 사항">${e(v.note)}</textarea>
      <div class="follow-caption"><h3>자료 요청서 초안</h3><span>${edited?'수정본':'미결 항목 반영'}</span></div>
      ${stale?'<p class="follow-alert">자료가 바뀌어도 수정본을 유지했어요. 남은 요청과 대조하세요.</p><details><summary>현재 미결 항목으로 만든 문안</summary><pre>'+e(auto||'남은 요청 없음')+'</pre></details>':''}
      ${previous?'<details><summary>이전에 작성한 공시 문안 · 참고용</summary><pre>'+e(previous)+'</pre></details>':''}
      ${KicHistory66.note(row,v)}<textarea id="draft58"  rows="7" maxlength="6500" ${allowed?'':'disabled'} placeholder="현재 남은 요청이 없어요.">${e(raw)}</textarea>
      <p class="follow-note">검토용 초안입니다. 최종 판단과 발송은 운용역이 맡습니다.</p>
      ${allowed?KicHistory66.controls(row,v)+'<div class="w-actions">'+link('save','수정본 보관','primary')+(window.KicMail?.button('draft58')||'')+link('export','문안 내려받기','soft')+'</div>':''}
     </div>
    </div>
    <div class="follow-store">${keepControl}</div>
   </div>`,controls);
  offsetHeader();
  if(el('draft58')){
   el('draft58').dataset.base=edited?v.basedOn??'':auto;
   bindDraft(el('draft58'),row,v)
  }
  for(const d of document.querySelectorAll('.follow-doc details'))if(expanded.includes(d.closest('[data-doc]').dataset.doc+'|'+d.querySelector('summary').innerText))d.open=true;
  if(keep){pane.querySelector('.w-body').scrollTop=pos;pane.scrollTop=outer}
  if(viewError){notify(viewError);viewError=''}
 }
 // 입력할 때 이미 해당 지표에 기록했다. 뒤에 가려진 양식으로 갱신된 기한과 문안을 덮지 않는다.
 function resumeReview(row){
  if(!current()||review!==row)return;
  const selected=D.focused(row);if(!selected)return;
  const keep=currentId===selected.id;
  if(!keep){currentId=selected.id;picked=null;focused=''}
  render(keep)
 }
 function bindDraft(field,row,v){
   G.KicDue.bind(field,()=>draft(row,v),()=>!isLive(row)||D.status(row,v).unsafe||!draft(row,v)?'요청할 자료와 유효한 근거를 확인하세요.':
    v.edited&&v.basedOn!==draft(row,v)?'요청 항목이 변경됐습니다. 현재 자료와 대조한 뒤 수정본을 보관하세요.':'')
 }
 function stash(){
  if(!current())return;
  const v=choose(currentId);
  if(el('memo58'))v.note=el('memo58').value;
  const t=el('draft58');
  if(t?.dataset.edited){v.edited=true;v.draft=t.value;v.basedOn=t.dataset.base??draft(review,v)}
  const input=el('due58');
  if(input&&input.value!==input.dataset.initial){
   const auto=G.KicDue.write(review,v,input.value,draft);
   input.dataset.initial=input.value;
   if(t){
    const edited=v.edited||v.draft;
    t.value=edited?v.draft:auto;t.dataset.base=edited?v.basedOn??'':auto;
    bindDraft(t,review,v)
   }
   const hint=document.querySelector('.follow-deadline .defaultDue69');if(hint)hint.hidden=true;
  }
 }
 document.addEventListener('input',ev=>{
  if(!current()||!['due58','draft58','memo58'].includes(ev.target.id))return;
  if(ev.target.id==='draft58'){
   ev.target.dataset.edited='yes';
   if(ev.target.dataset.base==null)ev.target.dataset.base=draft(review,choose(currentId))
  }
  stash();clearTimeout(editTimer);const row=review;
  editTimer=setTimeout(()=>remember(row),280)
 });
 document.addEventListener('change',async ev=>{
  if(!current())return;
  const node=ev.target;
  if(node.id==='annex58'&&node.files[0]){
   const row=review;node.disabled=true;
   try{
    const raw=await F.fileRows(node.files[0],new AbortController().signal);
    if(raw.rows[0]?.full)throw Error('새 공시 전문은 새 검토에서 시작하세요.');
    const doc=await D.documentInfo(raw);
    if(row.book.docs.some(t=>t.hash===doc.hash&&!t.retired))throw Error('같은 자료가 이미 연결돼 있어요. 추가 전송하지 않았어요.');
    if(!current()||row!==review)return;
    picked=doc;render(true);document.querySelector('.follow-preview')?.scrollIntoView({block:'nearest'})
   }catch(err){node.disabled=false;node.value='';notify(err.message)}
  }else if(['due58','draft58','memo58'].includes(node.id)){
   stash();remember(review);
   if(node.id==='due58'&&choose(currentId).edited)render(true)
  }
 });
 async function act(a,value){
  if(a==='open')return open(lookup(value));
  if(a==='due'){
   const [id,contract]=value.split('|'),row=lookup(id);
   if(row?.book?.loans.some(v=>v.id===contract))open(row,contract);
   return
  }
  if(a==='metric'){
   const [id,k]=value.split('|');const row=lookup(id);
   if(!row?.book?.loans.some(v=>v.id===k))return;
   D.select(row,k);return office.card(row)
  }
  if(a==='card')return office.card(lookup(value));
  if(a==='place'){
   const doc=waiting.find(d=>d.hash===value);
   if(!doc||doc.invalid)return notify(doc?.reason||'수신함을 다시 확인하세요.');
   const row=lookup(el('map58-'+value)?.value);
   if(!row)return notify('대조할 공시를 선택하세요.');
   return open(row,'',doc)
  }
  if(!current())return;
  stash();
  const row=review,book=row.book,v=choose(currentId),doc=book.docs.find(t=>t.hash===value&&!t.retired);
  const selected=()=>book.docs.find(t=>!t.retired&&t.hash===el('evidence58-'+value)?.value&&t.loan===v.id);
  const focus=k=>el(k)?.scrollIntoView({block:'nearest'});
  if(a==='loan'){if(!D.select(review,value))return;currentId=value;picked=null;render(false);return}
  if(a==='root'&&row.report.rows.some(x=>x.id===value)){remember(row);office.source(row,value);return}
  if(a==='quote'){
   const [hash,id]=value.split('|'),n=el('ev-'+hash+'-'+id);
   if(!n)return;
   n.closest('details').open=true;document.querySelectorAll('.follow-line.hot').forEach(s=>s.classList.remove('hot'));
   n.classList.add('hot');n.scrollIntoView({block:'center'});return
  }
  if(a==='keep'){
   if(!el('keep58')?.checked)return notify('기기에 보관할 범위를 확인하고 선택해 주세요.');
   book.remember=true;try{await remember(row,true)}catch(err){book.remember=false;throw err}
   render(true);notify('같은 브라우저로 다시 접속하면 이 안건을 이어서 볼 수 있어요.');return
  }
  if(a==='forget'){
   const button=document.querySelector('[data-w=follow-forget]');
   if(button)button.outerHTML=link('confirmForget','이 기기의 보관본 삭제 · 현재 탭은 유지','soft')+link('drop','취소','link');return
  }
  if(a==='confirmForget'){await W.forget(row);render(true);notify('이 안건은 현재 탭에서만 볼 수 있어요.');return}
  if(!isLive(row))return notify('철회되거나 교체된 공시예요. 최신 안건을 확인하세요.');
  if((a==='save'||a==='export')&&!G.KicDue.check(el('draft58')))return;
  if(a==='save'){
   const text=el('draft58').value;
   v.basedOn=draft(row,v);v.edited=text!==v.basedOn;v.draft=v.edited?text:'';
   KicHistory66.save('draft58',row,v,v.basedOn,text);
   D.record(row,'운용역 수정본 보관',v.id,dueDate(row,v)?'회신 기한 '+dueDate(row,v):'기한 미지정');
   await remember(row);refreshView(row);notify(row.bookSaveError|| (book.remember?'이 기기에 수정본을 보관했어요.':'이 탭에 수정본을 보관했어요.'));return
  }
  if(a==='export'){
   const text=el('draft58').value.trim();
   if(v.edited&&v.basedOn!==draft(row,v))return notify('보완 자료로 요청이 바뀌었어요. 문안을 대조한 뒤 수정본을 보관해 주세요.');
   if(!text||D.status(row,v).unsafe)return notify('미결 근거와 문안을 다시 확인하세요.');
   office.download('검토용_'+v.id+'_'+row.input.period+'.txt',text);return
  }
  if(a==='pick'&&doc){picked=doc;render(true);document.querySelector('.follow-preview')?.scrollIntoView({block:'center'});return}
  if(a==='drop'){picked=null;return render(true)}
  if(a==='attach'&&picked){
   const v2=book.loans.find(x=>x.id===el('associate58').value);
   if(!v2)return notify('대상 계약을 먼저 선택하세요.');
   const candidates=D.candidates(picked,[row]),hit=candidates.find(x=>x.loan===v2);
   if(!hit||hit.conflict)return notify('차주 또는 기준일이 달라 연결하지 않았어요.');
   if(picked.folder&&!book.docs.includes(picked)&&!waiting.some(t=>t.hash===picked.hash&&t.connection===picked.connection))return notify('폴더에 있는 자료가 달라졌어요. 다시 확인하세요.');
   if(picked.loan&&picked.loan!==v2.id)return notify('다른 계약에 연결된 기록이에요. 원문을 확인한 뒤 기존 연결을 제외하세요.');
   if(book.docs.some(d=>d!==picked&&!d.retired&&d.hash===picked.hash))return notify('같은 자료를 이미 수신했어요.');
   const approved=el('authorize58').checked;
   if(picked.fixture&&approved)return notify('시험용 회신은 외부에 보내지 않아요. 원문만 연결하세요.');
   if(picked.status==='interrupted'&&!approved)return notify('전송 상태를 먼저 확인하세요.');
   const docRef=picked;picked=null;currentId=v2.id;
   waiting=waiting.filter(t=>t.hash!==docRef.hash);
   if(docRef.result){(docRef.previous||=[]).push(docRef.result);delete docRef.result}
   connect(row,docRef,v2,approved,false,hit.exact&&candidates.filter(c=>c.exact).length===1);
   render(true);return
  }
  if(a==='recover'&&doc?.resumeKey){enqueue(row,doc,true);return render(true)}
  if(a==='retire'&&doc){
   const node=document.querySelector('[data-doc="'+doc.hash+'"] [data-w=follow-retire]');
   if(node)node.outerHTML=link('retireYes','이 근거를 제외하고 요청 다시 열기','soft',doc.hash)+link('drop','취소','link');
   return
  }
  if(a==='retireYes'&&doc){
   doc.retired=stamp();D.record(row,'운용역이 근거 제외',doc.loan,doc.file);picked=null;keepChange(row);return
  }
  if(a==='done'&&v.tasks.includes(value)){
   const item=selected(),note=el('note58-'+value)?.value.trim();
   if(!item||!note||item.fixture||!doneKey(item)||D.status(row,v).unsafe)return notify('같은 계약의 자료와 확인한 위치를 적어 주세요.');
   v.manual[value]={hash:item.hash,note,at:stamp(),confirmed:true};
   D.record(row,'운용역이 직접 확인한 자료',v.id,D.names[value]+' · '+item.file+' · '+note);keepChange(row);return
  }
  if(a==='undo'&&v.manual[value]){
   v.manual[value].confirmed=false;D.record(row,'확인 되돌림',v.id,D.names[value]);keepChange(row)
  }
 }
 function filesPanel(){
  const list=rows().filter(x=>x.book?.loans?.length&&isLive(x));
  return waiting.length?'<div class="waiting58"><h3>공시와 연결할 자료</h3>'+waiting.map(d=>'<div><b>'+e(d.file)+'</b><p>'+e(d.reason||'차주·계약·기준일을 확인하기 전에는 전송하지 않아요.')+'</p>'+
    (!d.invalid&&list.length?'<select id="map58-'+e(d.hash)+'" aria-label="자료를 받을 공시"><option value="">공시 선택</option>'+list.map(row=>'<option value="'+row.id+'">'+e(row.input.name)+' · '+e(row.input.period)+'</option>').join('')+'</select>'+link('place','계약 대조','soft',d.hash):'')+'</div>').join('')+'</div>':''
 }
 function graph(row){
  if(!row?.book||!isLive(row)||!row.report.filing)return '';
  if(!row.report.filing.facilities&&!row.report.filing.quotedOnly&&!row.book.docs.some(t=>!t.retired&&['conflict','withdrawn'].includes(t.status)))return '';
  const b=row.book,selected=D.focused(row);
  return '<section class="loan-bars58" data-short70="'+(b.loans.length<=3)+'"><div><b>'+(row.report.filing.quotedOnly?'공시 표기값만 대조':'지표별 약정 기준')+'</b><span>보고값 / '+(row.report.filing.quotedOnly?'기본 ':'')+'기준</span></div>'+b.loans.map(v=>{
   const t=D.status(row,v),conflict=t.docs.some(d=>['conflict','withdrawn'].includes(d.status)),hold=!!(v.reason||!v.actual||!v.cap||conflict);
   if(v.op)return '<button type="button" class="ax-btn" data-w="follow-metric" aria-pressed="'+(v===selected)+'" data-v="'+row.id+'|'+v.id+'"><span>'+e(D.display(v,b))+'</span><strong>'+e(conflict?'변경 근거 확인':G.KicCoverage.fmt(v)+' / '+G.KicCoverage.bound(v))+'</strong><small>'+e(conflict?'적용 시점을 확인하세요.':v.comparisonNote||v.reason||G.KicCoverage.gap(v))+'</small></button>';
   const delta=hold?'':Number(v.cap)-Number(v.actual);
   return '<button type="button" class="ax-btn" data-w="follow-metric" aria-pressed="'+(v===selected)+'" data-v="'+row.id+'|'+v.id+'"><span>'+e(D.display(v,b))+'</span><strong>'+(hold?(conflict?'변경 근거 확인':'대조 필요'):amount(v.actual)+' / '+amount(v.cap)+'배')+'</strong>'+
    (hold?'<small>'+e(conflict?'한도와 적용 시점을 다시 확인하세요.':v.reason||'산출표를 확인하세요.')+'</small>':'<small>'+(v.quoted?'부채 범위와 예외 조정 확인 필요':delta===0?'한도 도달':(delta<0?'한도 초과 ':'남은 여유 ')+KicReview.digits(Math.abs(delta))+'배')+'</small>')+'</button>'
  }).join('')+'</section>'
 }
 function hero(row){
  if(!row?.book?.loans?.length||!isLive(row))return '';
  const selected=D.focused(row),v=D.priority(row,selected),b=row.book,count=b.loans.reduce((n,l)=>n+D.status(row,l).open.length,0);
  const due=b.loans.filter(x=>D.status(row,x).late).sort((x,y)=>x.due.localeCompare(y.due));
  const urgent=due.length?'<div class="overdue58">'+due.map(x=>link('due',e(D.display(x,b))+' · '+e(x.due)+' 기한 경과 ↗','link',row.id+'|'+x.id)).join('')+'</div>':'';
  const change=!D.status(row,selected).unsafe&&b.events.find(x=>x.title==='미결 요청 변경'&&x.loan===v.id);
  const summary=row.report.filing?.coverage&&b.loans.length>1?'전체 지표 미결 '+count+'항목':'미결 요청 '+count+'건';
  return '<div class="case58"><div><b>'+e(v.label)+'　·　'+summary+'</b><span>'+e(v.next)+'</span>'+
   (change?'<small>'+e(change.detail)+'</small>':'')+urgent+'</div>'+link('open','계약별 요청과 회신　→','primary',row.id)+'</div>'
 }
 function folderStart(keep){folderKeep=keep;waiting=[]}
 function folderStop(){waiting=[];folderKeep=false;scanNo=-1}
 G.addEventListener('kic-stop',()=>{stopped=true;folderStop()});
 return {snapshot,prior,graph,draft,resumeReview,setDue:(row,v,date)=>G.KicDue.write(row,v,date,draft),init,changed,remember,consent,restore,open,act,filesPanel,hero,supplements,reuse,folderStart,folderStop,get keep(){return folderKeep}}
}
G.KicFollow={setup};
})(window);

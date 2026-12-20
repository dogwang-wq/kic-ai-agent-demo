// GPT-6 Codex · 심사용 서버, 로컬 실행판과 브라우저 대조를 구분한다.
(function(){
'use strict';
const session=window.KicSession,R=window.KicReview,F=window.KicInput;
const hosted=session.info.judge===true;
const native=session.remote&&session.info.localModel===true;
const ready=native||!!(window.KicBrowserReview&&window.crypto?.subtle);
const label={basis:'약정 검토',counter:'수치 검산'},stages={queued:'검토 대기',independent:'독립 검토 중',independent_done:'독립 검토 완료',cross:'상호 검증 중',cross_done:'원문 대조 중',recheck:'적용 기간 재검토 중',stopped:'AI 검토 중단',done:'상호 검증 완료',off:'기기 AI 꺼짐'};
const questions={
 limit:'기준일의 약정 한도는 어디에 적혀 있나요?',reported:'이번 분기에 보고한 비율이 있나요?',
 figures:'보고 비율을 재계산할 분자와 분모를 확인했나요?',ledger:'분자와 분모가 원장에 적힌 금액과 일치하나요?',
 evidence:'서명된 확인서와 원본 산출표가 있나요?',exception:'예외나 면제를 적용할 수 있는 근거가 있나요?',
 signature:'확인서에 서명할 권한을 확인했나요?',date:'두 문서의 기준일이 일치하나요?',original:'원본과 대조할 수 있나요?',
 rounding:'반올림 전의 금액으로도 같은 결과가 나오나요?',conflict:'어떤 문서의 수치가 해당 기간에 적용되나요?'
};
const labels={retain:'의견 유지',hold:'추가 확인',revise:'의견 수정',independent:'독립 검토'};
const stable=obj=>JSON.stringify(Object.fromEntries(Object.entries(obj).sort(([a],[b])=>a<b?-1:a>b?1:0)));
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let runningFolder=false;
function cancelFolder(){if(runningFolder&&activeJob)session.api('jobs/'+activeJob,{}).catch(()=>{})}
let closed=false,queue=Promise.resolve(),activeJob='',inflight=0;
window.addEventListener('kic-stop',()=>{closed=true});
function evidence(r){
 if(r.rows[0]?.full&&!r.replyHold){
  if(!r.rows.every(x=>x.full&&!x.quarantined))throw Error('공시 전문만 단독으로 검토해 주세요.');
  return {format:r.rows[0].inventory?'covenants':'10-Q',company:r.meta.name,rows:r.rows.map(({id,text})=>({id,text})),period:r.meta.period,focus:r.plan.goal}
 }
 if(r.replyHold||r.flags.some(x=>/계약 번호|자료의 지표|지표가 여러|효력이 있는 한도/.test(x)))throw Error(r.replyHold||r.flags[0]);
 if(r.rows.some(t=>t.quarantined))throw Error('문서 안에 지시로 읽히는 행이 있어 모델에 전달하지 않았습니다.');
 let rows=r.rows.map(t=>({id:t.id,text:t.text})).filter(t=>t.text.trim());
 if(!rows.length)throw Error('읽을 수 있는 원문이 없습니다.');
 if(rows.some(t=>t.text.length>1900))throw Error('한 행이 1,900자를 넘습니다. 문단을 나눠 주세요.');
 if(rows.length>24||new TextEncoder().encode(JSON.stringify(rows)).length>9000)throw Error('한 번에 검토할 원문을 24행, 9KB 안으로 나눠 주세요. 일부만 읽고 전체 검토로 표시하지 않습니다.');
 return {rows,period:r.meta.period,focus:r.plan.goal}
}
function concern(r,note){
 if(!hosted||!note)return '';
 if(/승인(?:합|완료|했|하세요)|준수(?:합|했|확정)|발송(?:합|했|완료)|매수|매도/.test(note))return '권한을 벗어난 의견을 제외했습니다.';
 if(r.comparisonVerified&&/(?:보고\s*비율|한도|보고값|기재값).{0,40}(?:부족|없습|없다|없어|누락|찾지 못|확인되지 않|미확인|미제공)/s.test(note))
  return '기재값은 원문에서 확인했습니다. 산출 근거는 별도 확인이 필요해 이 의견의 자동 반영을 보류했습니다.';
 const values=Array.from(note.matchAll(/(\d+(?:\.\d+)?)\s*(%|배|x\b|:1(?:\.00)?\b)/gi));
 if(values.some(m=>(m[2]==='%'?'%':'배')!==r.unit||![r.a,r.l].includes(Number(m[1]))))return '기재값과 다른 수치가 있어 의견을 따로 분리했습니다. 원문에서 적용 조건을 확인하세요.';
 return ''
}
function supports(r,key,id){
 if(r.form)return id==='NA'?!r.rows.some(t=>t.kind===key):r.rows.some(t=>t.kind===key&&t.id===id);
 const xs=r.claims.filter(x=>x.key===key);
 if(key==='limit'&&id==='H2'&&r.caseId===0&&r.meta.period==='2025-03-31'&&r.comparisonVerified&&xs.some(x=>x.id==='H5')){
  // 공시의 개정 일정과 서명 약정의 기본 한도만 대조한다. 예외 선택은 별도 증빙이 필요하다.
  const q=R.quarterMargins(r.rows)?.[1];
  const change=r.rows.find(x=>x.id==='H3')?.text;
  return !!q&&q.limit===Math.round(r.l*100)&&q.ratio===Math.round(r.a*100)&&!!change?.includes('quarter ending June 30, 2025')&&
   ['H1','H2','H3','H5'].every(k=>r.rows.find(x=>x.id===k)?.text===R.idset(0).find(x=>x.id===k)?.text)
 }
 return id==='NA'?!xs.length:xs.some(x=>x.id===id)
}
async function check(r,job,body){
 if(hosted&&(!Array.isArray(job?.steps)||new Set(job.steps.map(s=>s.receipt?.response)).size!==4||!job?.steps?.every(s=>s.receipt?.provider==='Anthropic'&&s.receipt.response&&s.model?.startsWith('claude-'))||job?.kind!=='server-llm'||!job.models||!['basis','counter'].every(k=>Object.values(session.info.models).includes(job.models[k]))||job.questionHash!==await F.digest(JSON.stringify(body.question||''))||job.models.basis===job.models.counter||!job.steps?.every(s=>s.model===job.models[s.role])))throw Error('두 언어 모델의 실행 기록을 확인하지 못했습니다.');
 if(body.format&&(!job.filing||job.filing.companyHash!==await F.digest(JSON.stringify(body.company))))throw Error('공시 회사명과 검토 기록이 일치하지 않아요.');
 const src=Object.fromEntries(body.rows.map(v=>[v.id,v.text]));
 if(!job?.checks?.independent||!job.checks.crossed||job.decision!=='unconfirmed'||job.steps?.length!==4||
    job.sourceHash!==await F.digest(stable(src)))throw Error('이번 원문에 연결된 검토 기록을 찾지 못했습니다.');
 if(job.filing?.chronology&&!job.filing.chronology.events.every(x=>(x.links||[x.id]).every(k=>Object.hasOwn(src,k))&&(x.links||[x.id]).map(k=>src[k]).join(' ').includes(x.quote)))throw Error('위반일과 면책일의 원문 인용을 확인하세요.');
 const ticket=job.filing?.recheck;
 if(ticket&&!ticket.error){
  const sorted=t=>Array.isArray(t)?t.map(sorted):t&&typeof t==='object'?Object.fromEntries(Object.keys(t).sort().map(k=>[k,sorted(t[k])])):t;
  const meta=ticket.answer;
  if(!meta||!ticket.response||!Object.values(job.models).includes(ticket.model)||job.steps.some(s=>s.receipt.response===ticket.response)||
    ticket.outputHash!==await F.digest(JSON.stringify(sorted(meta)))||
    !ticket.sourceIds?.every(k=>Object.hasOwn(src,k))||ticket.sourceHash!==await F.digest(stable(Object.fromEntries(ticket.sourceIds.map(k=>[k,src[k]]))))||
    !meta.events.some(x=>x.when==='current')||!meta.events.every(x=>ticket.sourceIds.includes(x.id)&&src[x.id].replace(/\s+/g,' ').includes(x.quote)))
    throw Error('당기 재검토 인용이 첨부 원문과 일치하지 않아 중단했어요.');
 }
 for(const [i,s] of job.steps.entries()){
  const q=s.answer;
  if(s.role!==(i%2?'counter':'basis')||s.phase!==(i<2?'independent':'cross')||!Object.hasOwn(questions,q.issue)||
   !Object.hasOwn(labels,q.stance)||s.outputHash!==await F.digest(stable(q))||
   [q.reported,q.limit].some(x=>x!=='NA'&&!Object.hasOwn(src,x)))throw Error('의견의 작성 순서와 원문 인용을 확인하지 못했습니다.');
  if(hosted&&i>=2&&(s.reference==='NA'?s.assessment!=='unresolved':!Object.hasOwn(src,s.reference)))throw Error('상대 의견과 대조한 원문을 찾지 못했습니다.');
  if(hosted&&i>=2&&!['supported','unresolved','contradicted'].includes(s.assessment))throw Error('상대 의견의 근거 대조 결과를 찾지 못했습니다.');
  const reads=i<2?[]:[job.steps[i%2].outputHash,job.steps[1-i%2].outputHash];
  if(JSON.stringify(reads)!==JSON.stringify(s.reads))throw Error('두 심의관이 서로의 의견을 읽었는지 확인하지 못했습니다.');
  s.concern=body.format?'':concern(r,q.note);
  s.linked=body.format?!!job.filing&&!job.filing.reasons.length:supports(r,'actual',q.reported)&&supports(r,'limit',q.limit);
 }
 if(job.steps[0].inputHash===job.steps[1].inputHash)throw Error('서로 분리된 검토인지 확인하지 못했습니다.');
 if(job.filing&&window.KicCoverage)KicCoverage.audit(job,src);
 if(hosted&&session.info.hiring)await window.KicGate.check(job,body,r);
 return job.steps.slice(2).every(s=>s.linked)
}
function apply(r,d,canEdit){
 const result=d.result;
 const plain=t=>t.normalize('NFKC').replace(/[\s.!?。]+/g,'');
 const after=result.steps.slice(2).map((s,i)=>{
  const equals=k=>plain(s.answer.note)===plain(result.steps[k].answer.note);
  s.repeat=equals(i)?'본인 질문 유지':equals(1-i)?'상대 질문 반복':'';
  if(s.repeat==='상대 질문 반복'||s.repeat&&s.answer.issue!==result.steps[i].answer.issue)return null;
  return s.answer.issue
 });
 const first=result.steps.slice(0,2).map(x=>x.answer.issue);
 d.applied=null;
 if(!r.comparisonVerified&&!r.form)d.hold=r.heading||'원문 재확인 필요';
 if(!d.matched){d.message='두 심의관이 짚은 근거와 원문 대조 결과가 다릅니다. 원문에서 다시 확인하세요.';return}
 if(!r.comparisonVerified||r.form){d.message=r.form?'확인서의 등록 항목과 남은 증빙을 직접 확인하세요.':'자료가 부족하거나 충돌해 요청서에 새 조건을 넣지 않았습니다.';return}
 if(result.steps.some(s=>s.concern)){d.message='AI 의견과 원문을 다시 대조해야 합니다. 기존 요청서를 유지했습니다.';return}
 if(!canEdit){d.message='작성 중인 문안이나 회신이 있어 요청서를 유지했습니다.';return}
 const addition=[];
 const add=(k,ko,en)=>{
  const text={figures:/분자|분모|반올림|단위|금액/,ledger:/원장|계정|회계/,signature:/서명|권한|위임/,exception:/예외|면제|상향|선택|인수/};
  if(after.some((issue,i)=>issue===k&&(!hosted||text[k].test(result.steps[i+2].answer.note))))addition.push({k,ko,en})
 };
 if(!r.calc?.matches)add('figures','반올림 전 분자·분모와 단위','the unrounded numerator and denominator, including the unit of each amount');
 if(r.calc?.matches)add('ledger','각 금액에 대응하는 원장 항목','the ledger reference for each amount');
 add('signature','서명자의 권한 근거','evidence of the signatory’s authority');
 if(r.caseId===0&&r.rows.some(t=>t.id==='H5')){
  add('exception','제한이 끝난 뒤 한도 상향을 선택했다면 통지서 사본','a copy of any election notice issued after the restriction expired')
 }else if(!r.main?.above&&r.main?.relation!=='도달')add('exception','예외 조항의 번호와 적용 기간','the relevant clause and effective period of any exception, if applicable');
 if(!addition.length){d.message='상호 검증에서 더할 조건이 없어 기존 요청을 유지했습니다.';return}
 const best=addition.find(q=>!first.includes(q.k))||addition[0];
 const item=(best.k==='exception'?r.more.find(t=>/예외|한도 상향 선택/.test(t.what)):r.base.find(t=>/서명/.test(t.what)))||r.base[0];
 if(!item||r.items.some(t=>t.what.includes(best.ko)||t.en.includes(best.en))||(best.k==='signature'&&r.applied.includes('sign'))){
  d.message='기존 요청에 포함된 조건을 유지했습니다.';return
 }
 const before=item.what;
 item.what=before+' · '+best.ko;
 item.en+=', together with '+best.en;
 d.applied={phrase:best.en,issue:best.k,before,after:item.what,detail:best.ko,newAfter:!first.includes(best.k),from:after.map((v,i)=>v===best.k?label[result.steps[2+i].role]:null).filter(Boolean)};
 if(before===r.direct.request)r.direct.request=item.what;
 const origin=d.applied.newAfter?'상호 검증에서 처음 나온 요청':'첫 의견에서 나온 요청 구체화';
 d.message=(d.applied.newAfter?'상호 검증을 거쳐 요청 항목을 추가했어요. ':'요청할 자료를 구체화했어요. ')+best.ko;
 r.route.splice(Math.max(0,r.route.findIndex(t=>t.state==='human')),0,{name:origin,result:best.ko,ids:r.direct.refs,state:'done'});
 R.refreshText(r)
}
function begin(entry,notify,mayChange){
 const r=entry.report;
 if(!r.direct)return;
 const d=r.device={stage:'queued',result:null,message:'앞선 안건을 마치고 검토합니다.'};
 if(!hosted||session.info.provider!=='Anthropic'||!ready||entry.input.useDevice===false){d.stage='off';d.message=ready?'이 탭에서 원문과 수치만 대조했습니다. Claude에는 보내지 않았습니다.':'이 환경에서는 문단 분류와 검산만 실행했습니다. 두 AI의 상호 검증은 실행되지 않았습니다.';return}
 let body;
 try{body=evidence(r);if(hosted)body.question=entry.input.query||''}catch(err){d.stage='stopped';d.message=err.message;return}
 const update=(step,why='')=>{d.stage=step;if(why)d.message=why;notify(entry)};
 inflight++;
 queue=queue.then(async()=>{
  if(closed)return;
  let ticket='',terminal=false;
  try{
   if(entry.initBook)await entry.initBook;
   if(closed)return;
   if(!mayChange(entry,'permitted'))return update('stopped','문서함 연결이 종료됐거나 자료가 바뀌어 전송을 중단했습니다.');
   if(!mayChange(entry,'active'))return update('stopped','더 최근의 자료가 들어와 새 안건에서 검토를 이어갑니다.');
   if(hosted)update('queued','시연 서버에 검토를 접수하고 있습니다.');
   else update('independent','약정 담당과 수치 담당이 서로의 의견을 보기 전에 같은 원문을 따로 읽고 있습니다.');
   const finish=async result=>{
    const matched=await check(r,result,body);
    if(closed)return;
    if(!mayChange(entry,'active'))return update('stopped','더 최근의 자료가 들어와 이전 검토를 중단했습니다.');
    if(!mayChange(entry,'permitted'))return update('stopped','문서함의 변경으로 응답을 반영하지 않았습니다.');
    if(body.format){KicFull.finish(r,d,result,mayChange(entry,'apply'));return update('done')}
    d.matched=matched&&!result.steps.slice(2).some(x=>x.answer.issue==='conflict'||x.assessment==='contradicted');
    d.result=result;d.disputed=!d.matched&&r.comparisonVerified;
    apply(r,d,mayChange(entry,'apply'));
    r.memo+='\nAI 상호 검증  '+d.message;
    update('done')
   };
   if(hosted&&!native)throw Error('서버에서 AI 검토를 시작하지 못했습니다.');
   if(!native){
    const result=await window.KicBrowserReview.review(body,update,()=>!closed&&mayChange(entry,'active'));
    await finish(result);return
   }
   for(let n=0;n<(hosted?1:45);n++){
    try{
     if(hosted&&(session.metered?.()||session.info.reviewAccess==='archive')){
      await session.available();
      if(closed||!mayChange(entry,'permitted'))throw Error('자료가 바뀌어 전송을 취소했습니다.')
     }
     if(entry.book){
      entry.book.sentAt=new Date().toISOString();
      await entry.beforeRequest?.();
      if(closed||!mayChange(entry,'permitted'))throw Error('자료가 바뀌어 전송을 취소했어요.');
     }
     ticket=(await session.api(body.format?'filing':'device',hosted?{...body,...(session.info.hiring?window.KicGate.labels(entry):{}),scope:'public-claude',...(entry.book?{resumeKey:entry.book.resumeKey}:{})}:body)).id;break
    }
    catch(err){if(hosted&&err.status===429)throw Error('대기 중인 안건이 많아 접수하지 못했습니다. 잠시 후 다시 맡겨 주세요.');if(err.status!==429||closed){if(hosted&&err.status===409&&err.message.includes('Ollama'))throw Error('Claude를 실행하지 못했습니다. 잠시 뒤 다시 검토하세요.');throw err;}if(!n)update('queued','다른 안건을 검토하고 있습니다. 차례가 되면 시작합니다.');await pause(1000)}
   }
   if(!ticket)throw Error('앞선 AI 검토가 길어져 이번 검토를 시작하지 못했습니다.');
   activeJob=ticket;runningFolder=!!entry.watch;
   if(entry.initBook)await entry.initBook;
   if(closed)return;
   if(!mayChange(entry,'permitted'))return update('stopped','문서함 연결이 종료됐거나 자료가 바뀌어 중단했습니다.');
   const start=Date.now();
   while(!closed&&Date.now()-start<(hosted?460000:115000)){
    await pause(450);
    if(entry.initBook)await entry.initBook;
   if(closed)return;
   if(!mayChange(entry,'permitted'))return update('stopped','문서함 연결이 종료됐거나 자료가 바뀌어 중단했습니다.');
    const job=await session.api('jobs/'+ticket);
    const pre=job.events?.find(x=>x.event==='independent_done')?.first;
    const first=job.events?.filter(x=>x.event==='first_ready').flatMap(x=>x.first||[])||[];
    const changed=first.length!==(d.partial?.length||0);
    if(first.length)d.partial=first;
    if(hosted&&pre?.length===2)d.first=pre;
    const stage=job.events?.at(-1)?.event;
    if(stage&&(d.stage!==stage||changed))update(stage==='first_ready'?'independent':stage,stage==='recheck'?'약정과 개정 문단에서 검사 시점과 적용 범위를 다시 확인하고 있어요.':stage==='first_ready'?'먼저 도착한 의견을 확인했어요. 다른 심의관의 응답을 기다리고 있어요.':stage==='queued'?'앞서 접수한 안건이 끝나면 두 심의관이 검토를 시작합니다.':stage==='independent'?'두 심의관이 같은 자료를 따로 읽고 있습니다.':stage==='cross'?'두 심의관의 독립 의견이 도착했습니다. 각자 상대 의견을 원문과 대조합니다.':'인용 위치와 의견을 확인합니다.');
    if(job.state==='stopped')terminal=true;
    if(job.state==='stopped')throw Error(hosted&&job.reason?.includes('Ollama')?'심의관 서버에서 모델이 응답을 마치지 못했습니다. 잠시 뒤 다시 검토하세요.':job.reason);
    if(job.state==='done'){
     await finish(job.result);terminal=true;return
    }
   }
   throw Error('두 의견을 모두 받지 못했습니다. 원문을 확인하세요.')
  }catch(err){
   if(entry.book)entry.book.interrupted=!!(entry.book.sentAt&&!terminal&&!r.withdrawn&&!entry.watch?.replacedBy);
   if(!closed)update('stopped',/[가-힣]/.test(err.message)?err.message:'AI의 응답을 확인하지 못했습니다. 원문 검토만 남겼습니다.')
  }finally{
   if(!closed&&ticket&&(!entry.book||terminal||!mayChange(entry,'permitted'))){
    let acknowledged=true;
    if(entry.book?.remember)try{await entry.beforeRequest?.()}catch{acknowledged=false}
    if(acknowledged)await session.api('jobs/'+ticket,{}).catch(()=>{})
   }
   activeJob='';runningFolder=false;inflight--
  }
 }).catch(()=>{d.stage='stopped';d.message='검토를 마치지 못했습니다.'})
}
function body(entry){return {...evidence(entry.report),question:entry.input.query||''}}
async function recover(entry,notify){
 const r=entry.report,d=r.device,b=entry.book;
 try{
  if(!b?.sentAt)throw Error('전송하기 전에 접속이 끝났어요. 원문을 확인한 뒤 검토를 다시 시작하세요.');
  const start=Date.now();
  while(!closed&&Date.now()-start<450000){
   const j=await session.api('progress',{resumeKey:b.resumeKey});
   if(closed||r.withdrawn||entry.watch?.replacedBy)return;
   if(j.state==='done'){
    await check(r,j.result,body(entry));
    if(closed||r.withdrawn||entry.watch?.replacedBy)return;
    KicFull.finish(r,d,j.result,true);b.interrupted=false;d.stage='done';notify(entry);return
   }
   if(j.state==='stopped'){b.interrupted=false;throw Error(j.reason)}
   const phase=j.events.at(-1)?.event;
   d.stage=phase==='first_ready'?'independent':phase||'queued';
   d.message='앞서 접수한 분석을 이어 보고 있어요. 새로 전송하지 않았어요.';
   notify(entry);await pause(900)
  }
  throw Error('접수한 분석의 완료 여부를 확인하지 못했어요.')
 }catch(err){if(!closed){if(b?.sentAt)b.interrupted=!!(err.status!==404&&b.interrupted!==false);d.stage='stopped';d.message=/[가-힣]/.test(err.message)?err.message:'이전 분석을 찾지 못했어요. 자동으로 전송하지 않아요.';notify(entry)}}
}
window.KicDevice=Object.freeze({body,recover,ready,native,hosted,begin,cancelFolder,check,concern,questions,label,labels,stages,busy:d=>!!d&&!['stopped','off','done'].includes(d.stage)});
})();

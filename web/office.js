// GPT-6 Codex · AI 심의관. 한 문서의 변경, 요청, 검토 근거와 검산을 한 작업으로 추적
(function(){
'use strict';
if(typeof window==='object'&&window.initFailed)return;
const R=window.KicReview,P=window.KicAuthority,F=window.KicInput,S=window.ReviewRuns,D=R.db;
const el=id=>document.getElementById(id),one=(s,n=document)=>n.querySelector(s),all=(s,n=document)=>[...n.querySelectorAll(s)];
const desk=el('astra'),dialog=el('workshop'),prompt=el('astraPrompt'),caseIndex=()=>+desk.dataset.case;
const e=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const lines=v=>e(v).replaceAll('\n','<br>');
const ctrl=(a,t,c='',v='',attr='')=>`<button type="button" data-w="${a}" class="wb ${c}" data-v="${e(v)}" ${attr}>${t}</button>`;
const dot=(t,c='')=>`<span class="wtag ${c}">${e(t)}</span>`;
const bit=(k,t)=>`<div class="w-bit"><small>${e(k)}</small><b>${e(t)}</b></div>`;
const tip=(t,c='')=>`<div class="w-tip ${c}">${t}</div>`;
const date=t=>new Date(t).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'});
const longDate=t=>new Date(t).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
const short=t=>t?.slice(0,10)||'';
const id=()=>crypto.getRandomValues(new Uint32Array(3)).join('-');
const unique=list=>[...new Set(list)];
const nextKey=i=>['H','N','B'][i]+'_adaptive';
const spell={adaptive:'난이도별 배정',fixed:'고정 배정',single:'단독 검토'};
const who={basis:'약정 검토',counter:'차주 관점',single:'단독 검토'};
const tagmodel=v=>String(v).replace(/^gpt-/,'GPT-').replace(/-(sol|astra|luna)$/i,(_,m)=>' '+m[0].toUpperCase()+m.slice(1));
const Session=window.KicSession,passkey=Session.workKey;
const fresh=()=>({history:[],rules:[],ledger:[],edits:{},events:[],jobs:[],mirror:{},listening:false,cycle:'',skip:[]});
// 직접 넣은 파일, 붙여넣은 문서와 표준 양식은 페이지 메모리에서만 검토한다.
// 사용자가 '대조 기록 보관'으로 따로 보관한 수기 항목과 내장 시험 파일은 구분한다.
function transient(x){
 const q=x.input;
 return !!(q&&(q.i===3||q.standard||(!x.fixture&&q.extra?.some(t=>!t.manual))));
}
function sessionView(s){
 const omit=new Set(s.history.filter(transient).map(x=>x.id));
 if(!omit.size)return s;
 const clean=obj=>Object.fromEntries(Object.entries(obj).filter(([key])=>!omit.has(key)));
 return {...s,history:s.history.filter(x=>!omit.has(x.id)),events:s.events.filter(x=>!omit.has(x.ref)),
  edits:clean(s.edits),mirror:clean(s.mirror),
  jobs:s.jobs.filter(x=>!omit.has(x.ref)).map(x=>omit.has(x.parent)?{...x,parent:'',local:{cutoff:x.local?.cutoff,cut:x.local?.cut}}:x)};
}
let state=fresh(),storage=true,study=null,studyClose=0;
try{let previous=Session.mode==='demo'&&JSON.parse(sessionStorage.getItem(passkey));if(Array.isArray(previous?.history)&&Array.isArray(previous?.rules)){
 const all={...state,...previous};
 state=sessionView(all);if(state!==all)sessionStorage.setItem(passkey,JSON.stringify(state))
}}catch{storage=false}
let service={live:false,remaining:0,...Session.info},busy=false,view='',active=null,focusId='',currentTab='',flow=null,receiver,important=null;
const pollers=new Map(),journal=message=>{state.events.unshift({time:new Date().toISOString(),message});persist()};
let lostLocal=false,canResume=false,savedAt='',saving=false;
const checkpointKey='kic46.resume',temporaryKey='kic46.transient';
const hosted=Session.info.judge===true;
const checkpointEnabled=Session.mode==='demo'&&Session.remote&&!!crypto.subtle;
try{
 lostLocal=Session.mode==='demo'&&sessionStorage.getItem(temporaryKey)==='yes';
 canResume=checkpointEnabled&&!!sessionStorage.getItem(checkpointKey)
}catch{}
function persist(){
 if(Session.mode!=='demo')return;
 try{
  if(state.history.some(transient))sessionStorage.setItem(temporaryKey,'yes');
  sessionStorage.setItem(passkey,JSON.stringify(sessionView(state)));storage=true
 }
 catch{storage=false;el('pulse').hidden=false;el('pulse').textContent='이 탭에서 기록을 저장할 수 없습니다. 새로고침 전에 문안을 내려받으세요.'}
}
let toast;
function say(t){
 clearTimeout(toast);const box=el('pulse'),status=dialog.open&&one('#w-status',dialog);
 if(status){box.hidden=true;status.textContent=t;layOutSentences(dialog,'#w-status');return}
 box.hidden=false;box.textContent=t;
 toast=setTimeout(()=>{box.hidden=true},4400)
}
// 실제 모델이 읽은 원문과 고른 확인 항목만 요약에 쓴다. 생성한 문장은 별도 기록에 남긴다.
const Device=window.KicDevice;
let Follow;
const engineLabel=hosted?'Claude':Device.native?'기기 언어 모델':'브라우저 분류기';
let folderAI=false,folderEpoch=0;
const opinion=s=>s.concern||s.answer.note;
function reviewedNote(r,s){
 if(s.concern||r.caseId!==1)return opinion(s);
 const raw=s.answer.note;
 if(/제출된|제출한/.test(raw)&&/서명/.test(raw))return '준수확인서를 제출했나요? 권한 있는 임원이 서명했는지 확인하세요.'+(/산정|산식|계산 방식/.test(raw)?' 산정 근거도 요청했습니다.':'');
 if(/비율.{0,15}금액.{0,12}(?:계산|산정)/.test(raw))return '공시 비율의 분자와 분모를 확인하고 약정 산식과 대조해야 합니다.';
 return raw
}
const stateOf=d=>d?.stage==='off'&&hosted?'이 탭에서만 대조':Device.stages[d?.stage]||'검토 준비';
function deviceMayChange(row,mode){
 if(mode==='permitted')return !row.watch||!hosted||folderAI&&row.watch.epoch===folderEpoch&&Watch.state.phase==='active'&&!row.watch.replacedBy&&!row.report.withdrawn;
 if(row.report.withdrawn)return false;
 if(state.history.find(x=>personal(x)&&currentGroup(x)===currentGroup(row))?.id!==row.id)return false;
 if(mode==='active')return true;
 if(writing.has(row.id)||replyNotes.has(row.id)||state.edits[row.id]||state.mirror[row.id])return false;
 if(active?.id===row.id&&view==='response')return false;
 return !(active?.id===row.id&&currentTab==='draft'&&((el('w-draft')?.value??row.report.draft)!==row.report.draft||!!el('w-return')?.value))
}
function deviceNotice(row){
 if(row.book)Follow.changed(row);
 if(!row.report.device)return;
 if(study)return;
 const d=row.report.device;

 if(row.watch&&(!Device.busy(d)||view==='folder'&&Watch.state.phase==='active'))window.KicWatch?.refresh();
 if(caseIndex()===3&&currentRun(3)?.id===row.id)sync();
 else AstraDesk.updatePersonal(localRows());
 if(hosted)ReviewStage.update(row);
 if(!dialog.open||active?.id!==row.id)return;
 if(view==='watch-detail'&&!Device.busy(d)){watchDetail(row);return}
 if(view!=='result')return;
 const caption=one('.w-cap small span',dialog);
 if(caption&&row.input.i===3&&!caption.textContent.startsWith('현재 질문'))caption.textContent=titleOf(row);
 const node=one('.kd-status',dialog);
 if(node)node.outerHTML=deviceBar(row.report);
 if(currentTab==='draft'&&one('.kd-preliminary',dialog)&&!Device.busy(d))one('.kd-preliminary',dialog).textContent=d.message;
 if(!Device.busy(d)&&currentTab!=='sources'&&(currentTab!=='draft'||!el('w-draft')?.matches(':focus')&&!el('w-return')?.matches(':focus')&&deviceMayChange(row,'apply'))){
  const top=dialog.scrollTop,inside=one('.w-body',dialog)?.scrollTop||0;
  result(row,currentTab,focusId);
  dialog.scrollTop=top;if(one('.w-body',dialog))one('.w-body',dialog).scrollTop=inside
 }else if(currentTab==='agents'&&one('.kd-phase',dialog))one('.kd-phase',dialog).textContent=d.message
}
function deviceBar(r){
 const d=r.device;
 if(!d)return '';
 const busy=Device.busy(d),halt=d.stage==='stopped'||d.disputed||d.hold;
 const title=d.hold&&d.message===d.hold?'판단 보류':d.disputed?'근거 불일치':d.hold?'판단 보류 · '+d.hold:stateOf(d);
 const summary=hosted&&busy&&d.first?.length===2&&r.caseId===1?'첫 의견을 받았습니다. 서명 요건과 산정 근거를 원문에 대조하고 있습니다.':hosted&&busy&&d.first?.length===2?'약정 · '+(Device.concern(r,d.first[0].note)||d.first[0].note||Device.questions[d.first[0].issue])+'　수치 · '+(Device.concern(r,d.first[1].note)||d.first[1].note||Device.questions[d.first[1].issue]):d.message;
 return `<div class="kd-status ${busy?'busy':halt?'hold':d.stage==='off'?'off':''}" role="status" data-phase="${e(d.stage)}"><i></i><b>${e(title)}</b><span>${e(summary)}</span>${d.stage==='off'?'':(hosted&&r.device&&caseIndex()===3&&currentRun(3)?.report===r?ctrl('cardBack','검토 카드','link'):'')+ctrl('tab','검토 과정','link','agents')}</div>`
}
function deviceDigest(r){
 const d=r.device;
 if(!d?.result){
  if(!hosted||!Device.busy(d))return '';
  return '<section class="w-applied"><h3>두 심의관의 검토 진행 상황</h3><p class="kd-phase">'+e(d.message)+'</p><small>아래는 브라우저에서 먼저 찾은 근거입니다. 두 심의관의 의견이 도착하면 처음 짚은 쟁점과 대조 결과를 위에 표시합니다.</small></section>'
 }
 const [a,b,x,y]=d.result.steps;
 const typ={ordinary:'당기 적용',conditional:'조건부',not_tested:'검사 불요',waived:'검사 면제',unresolved:'적용 미확인'};
 const ck=r.filing?.recheck,rev=r.filing?.chronology||r.filing?.scopeReview||ck?.answer;
 const money=r.filing?.unitCheck;
 const contracts57=r.filing?.facilities;
 const detail57=r.filing?.coverage?KicCoverage.record(r,chip):contracts57?'<section class="w-note"><h3>계약별 대조 · '+contracts57.length+'건</h3>'+contracts57.map(v=>'<div class="note56"><b>'+e(v.facility)+'</b><p>'+e(v.borrower)+'　·　'+e(v.period)+'　·　'+e(typ[v.condition]||'적용 미확인')+'</p><p>'+e(v.reason||'공시 '+v.actual+'배　/　한도 '+v.cap+'배')+'</p>'+refs(v.refs)+'</div>').join('')+'</section>':'';
 const unit56=money?'<section class="w-note"><h3>단위 환산 검산 후보</h3><p>'+e(money.n)+' ÷ '+e(money.d)+' = '+e(money.ratio)+'배 · 천 달러 기준</p>'+refs(money.rows)+'<p>차입 범위 확인 전에는 비교하지 않아요.</p></section>':'';
 const detail56=ck?.sourceIds?.length?'<section class="w-note"><h3>적용 시점 재검토 · '+e(rev?.label||'확인 보류')+'</h3><small>'+e(ck.model)+' · 원문 '+ck.sourceIds.length+'행 · 기존 의견을 보내지 않았어요.</small>'+(rev?
 '<p>'+(r.filing.scopeReview?'재검토 의견에서 추정한 선행 위반을 원문으로 확인할 수 없어요. ':r.filing.chronology?'날짜 대조로 재검토 의견을 정정했어요. 원문 기준 · ':e(rev.entity)+' · ')+e(rev.facility)+'</p>'+rev.events.map(v=>'<div class="note56"><b>'+({prior:'이전',current:'당기',later:'이후'})[v.when]+'</b> '+refs(v.links||[v.id])+' '+e(v.fact.replace(/검사 면제\(검사 안 함\)/g,'검사 불요'))+'<blockquote lang="en">'+e(v.quote)+'</blockquote></div>').join('')+
 (rev.amounts?'<p>단위 환산 검산 후보　'+e(rev.amounts.n)+' ÷ '+e(rev.amounts.d)+' = '+e(rev.amounts.ratio)+'배　'+refs([...new Set(rev.amounts.rows)])+'</p>':'')+
 '<p><b>다음 확인 사항</b>　'+e(r.filing.nextEvidence)+'</p>':'<p>'+e(ck.error)+'</p>')+'<small>재검토 의견은 참고용이에요. 기존 보류를 해제하지 않아요.</small></section>':'';
 const side=(s,key)=>s.answer[key]==='NA'?'미확인':s.answer[key];

 function detail(first,second){
  const same=first.answer.issue===second.answer.issue;
  const rowsSame=['reported','limit'].every(k=>first.answer[k]===second.answer[k]);
  const item=(s,phase,after=false)=>`<div class="kd-opinion"><div class="w-row"><h4>${phase}</h4>${dot(s.linked?'인용 근거 확인':'선택한 행 재확인',s.linked?'ok':'warn')}</div>
   ${r.filing?'<p>'+(r.filing.coverage?'대표 레버리지 검산 항목<br>':'')+e(s.answer.entity)+' · '+e(s.answer.metric)+'<br>'+e(typ[s.answer.condition])+'　'+(s.answer.conditionRow==='NA'?'':chip(s.answer.conditionRow))+'<br>보고값 '+(s.answer.actual==='NA'?'미확인':e(s.answer.actual)+'배')+' · 상한 후보 '+(s.answer.cap==='NA'?'미확인':e(s.answer.cap)+'배')+'</p>':''}
   <div class="kd-picks">보고 비율 ${side(s,'reported')==='미확인'?'미확인':chip(s.answer.reported)}　약정 한도 ${side(s,'limit')==='미확인'?'미확인':chip(s.answer.limit)}</div>
   ${r.caseId===0&&s.linked&&s.answer.limit==='H2'?'<div class="kd-picks">공시 '+chip('H2')+'의 적용 기간과 약정 '+chip('H5')+'의 기본 한도를 대조했습니다. 완화기간 종료일과 상향 제한 해제 여부를 먼저 확인합니다.</div>':''}
   ${r.caseId!=null?'<div class="kd-picks">관련 원문　'+refs(r.direct.evidence)+'</div>':''}
   <b>${hosted?e(reviewedNote(r,s))+(reviewedNote(r,s)!==opinion(s)?'<small>원문 대조 요약 · AI 원문은 아래에서 확인하세요.</small>':''):after&&same?'상대 의견을 읽고 같은 항목을 유지했습니다.':e(Device.questions[s.answer.issue])}</b>
   ${hosted&&after?'<p><b>상대가 짚은 사항</b>　'+e(reviewedNote(r,s.role==='basis'?b:a))+'<br>'+e(({supported:'증빙이 있다고 응답 · 원문 재확인 필요',unresolved:'증빙 추가 확인 필요',contradicted:'상충 가능성 · 검토 보류'})[s.assessment])+(s.reference&&s.reference!=='NA'?'　'+chip(s.reference,'대조 문단 '+s.reference):'　직접 근거 없음')+'</p>':''}
   ${after?'<div class="kd-change">'+(rowsSame?'인용한 행 유지':'인용한 행 변경')+'　·　'+(first.answer.note===second.answer.note?'의견 문장 유지':'의견 문장 변경')+'</div>':''}
   <details><summary>${s.concern?'자동 반영에서 제외한 AI 원문':d.result.kind==='classifiers'?'분류와 대조 결과':'AI가 쓴 의견'} · 원문 대조 필요</summary><p class="w-copy-exact">${e(s.answer.note)}</p><small>${after?'첫 의견과 대조　'+(s.repeat|| (same&&rowsSame?(first.answer.note===second.answer.note?'의견 유지':'같은 항목에 질문 문구 변경'):'항목 또는 인용 변경'))+'<br>':''}의견은 확인이 필요합니다. 수치와 근거는 선택한 원문에서 확인하세요.</small></details>
   <details><summary>실행 기록 · ${s.seconds}초</summary>${fingerprint(s)}</details></div>`;
  return `<article class="w-note kd-note"><div class="w-row"><h3>${Device.label[first.role]}${hosted?' · '+e(first.model):''}</h3>${dot(same?'확인 항목 유지':'확인 항목 변경',same?'':'ok')}</div>${item(first,'처음 확인한 항목')}${item(second,'상대 의견 검토 후',true)}</article>`
 }
 return `<section class="kd-results"><div class="w-row"><h3>두 심의관이 짚은 근거</h3>${dot('독립 검토 후 상호 검증','ok')}</div>
 <p class="w-over">${e(d.result.engine)} · ${d.result.kind==='server-llm'?'두 언어 모델이 서로의 첫 의견을 보기 전에 독립적으로 검토했습니다.':d.result.kind==='classifiers'?'두 분류기가 근거를 찾고 규칙에 따라 요청 항목을 골랐습니다.':'한 언어 모델을 역할별로 나눠 실행했습니다.'}<br> 이후 상대 의견과 본인 의견을 원문에 대조했습니다.${hosted?'<br>'+e(d.result.assignment||'')+'<br>등록 공시와 한 줄로 확인된 수치는 대조 도구가 원문에 연결합니다.':''}</p>
 
 ${detail57}${unit56}${detail56}
 ${r.filing?'<section class="w-note"><h3>'+(r.filing.coverage?.scope==='covenants'?'제공 자료 ':'공시 본문·표 ')+r.rows.length+'행 대조</h3><p>'+e(r.general)+'</p>'+r.filing.reasons.map(t=>'<p>'+e(t)+'</p>').join('')+(r.filing.signals||[]).map(t=>'<p>'+chip(t.id)+' '+e(t.note)+'<br><small>'+e(t.quote)+'</small></p>').join('')+r.filing.risks.map(t=>'<p>위험 신호 후보　'+chip(t.id)+' '+e(t.text)+'</p>').join('')+'</section>':''}
 <div class="w-pair">${detail(a,x)}${detail(b,y)}</div>
 ${d.applied?'<div class="w-applied"><h3>'+e(d.applied.newAfter?'상호 검증에서 처음 나온 요청':'처음 요청한 자료를 구체화했어요')+'</h3><p>'+e(d.applied.from.join(' · '))+'에서 선택한 확인 항목을 반영했습니다.</p><p>'+e(d.applied.before)+' → <b>'+e(d.applied.after)+'</b></p>'+ctrl('tab','영문 초안에서 확인 →','link','draft')+'</div>':tip(e(d.message),d.matched?'':'amber')}
 <details><summary>입력 범위와 검토 순서</summary><p>원문 ${d.result.inputs.length}개 행을 검토했습니다. ${hosted?'시연 서버와 Anthropic이 질문과 원문 행을 처리했습니다. 파일 경로는 전송하지 않았습니다.':'외부 서버로 보내지 않았습니다.'}</p><div class="w-hash">원문 SHA-256<code>${e(d.result.sourceHash)}</code></div>${refs(d.result.inputs)}</details></section>`
}
function deviceHome(row,box){
 const r=row.report,d=r.device;
 if(!hosted||r.withdrawn||!d||d.stage==='off')return false;
 box.innerHTML=ReviewStage.home(row);
 return true
}
function recoverRoot(row){
 if(!row?.book?.sentAt||!row.book.interrupted||row.report.withdrawn||row.watch?.replacedBy||row.report.device.stage!=='stopped')return;
 row.report.device.stage='queued';row.report.device.message='이미 접수한 검토를 찾고 있어요. 자료를 다시 보내지 않아요.';
 Device.recover(row,deviceNotice);viewReviewCard(row)
}
function viewReviewCard(row){
 if(!row?.report?.device)return;
 const trigger=dialog.open?el('w-submit')||one('.w-foot button',dialog):one('.ax-discHead .ax-all',desk);
 const rect=trigger?.getBoundingClientRect();
 if(dialog.open)dialog.close();
 active=null;view='';currentTab='review';
 switchOrigin(3,row);sync();
 ReviewStage.start(row,rect,(tab,id)=>{
   if(tab==='follow')return Follow.open(row,id);
   if(tab==='resume')return recoverRoot(row);
   if(tab==='amend')return rerun(row,false);
   result(row,tab,id);
 },!!(editOf(row).text||pendingText(row)))
}

function dataFor(i){return study?null:state.history.find(x=>x.input.i===i&&!x.cycle)}
function recorded(key){
 const receipt=key==='H_demo'?window.KicDemo.receipt:S.data[key]||window.ReviewStress[key],i=receipt.case;
 const input={i,goal:receipt.goal,query:key==='H_demo'?window.KicDemo.query:receipt.goal==='terms'?'기본 한도와 예외 조항을 검토해 주세요.':'분기 공시와 기본 한도를 검토해 주세요.',omit:receipt.omit,rules:[]};
 return {id:key,input,when:receipt.ended,kind:'archive',receipt,meta:'저장된 AI 검토'}
}
function materialize(entry){if(!entry.report)Object.defineProperty(entry,'report',{value:P.review(entry.input,entry.receipt,S.data),configurable:true});return entry}
function currentRun(i=caseIndex()){
 if(i===3){
  const pick=state.history.find(row=>personal(row)&&currentGroup(row)===desk.dataset.local);
  if(!pick)throw Error('직접 입력한 안건을 다시 선택하세요.');
  return materialize(pick)
 }
 return materialize(dataFor(i)||recorded(nextKey(i)))
}
function entryBy(key){return state.history.find(x=>x.id===key)||(S.data[key]||window.ReviewStress[key]||key==='H_demo'?recorded(key):null)}
function inputs(i){return {i,query:prompt.value.trim(),omit:[],rules:state.rules.filter(x=>x.enabled).map(x=>({...x}))}}
const sharedLetter=row=>hosted&&Session.info.hiring&&!study&&row?.report&&row.input?.i===3&&!row.book;
const editOf=entry=>{
 const edit=study?{}:(state.edits[entry.id]||{});
 return sharedLetter(entry)&&edit.base61!=null&&edit.base61!==KicWork.letter(entry).auto?
  {changes:edit.changes,stale:edit.text}:edit
};
function letterReport(row){
 const r=row.report;if(!sharedLetter(row))return r;
 const plan=KicWork.stamp(row,null),{auto,requested:items}=KicWork.letter(row);
 const summary=items.map(x=>x.what).join(' · ')||'추가 요청 없음';
 const links=unique(items.flatMap(x=>x.refs||x.ids||[]));
 const route=(r.route||[]).map(x=>x.name==='담당자에게 인계'?{...x,name:'운용역 확인',result:items.length+'건 요청 초안 · 발송 및 최종 판단 보류'}:
  x.name==='요청서에 반영'?{...x,result:summary,ids:links}:x);
 const direct=r.direct?{...r.direct,request:summary,evidence:links}:r.direct;
 const memo=r.memo.replace(/^추가 요청 .*$/m,()=> '추가 요청  '+(items.map(x=>x.what).join(' · ')||'없음')+'\n회신 기한  '+plan.due);
 return {...r,direct,route,items,base:items,more:[],draft:auto,memo}
}
// Uncommitted edits never leave this page or enter the tutorial.
const writing=new Map(),replyNotes=new Map();
window.addEventListener('beforeunload',ev=>{
 if(closedSession||(!writing.size&&!replyNotes.size))return;
 ev.preventDefault();ev.returnValue=true
});
const pendingText=row=>!study&&writing.get(row.id);
const currentReport=row=>Follow?.snapshot(row)?.report||letterReport(row);
const tracked=row=>Follow?.snapshot(row)?.items||editOf(row).requests||letterReport(row).items;
function trackText(row,text){
 const original=sharedLetter(row)?KicWork.letter(row).items:row.report.items;
 const canonical=x=>x.trim().replace(/[.。]+$/,'').replace(/\s+/g,' ').toLowerCase();
 const match=/^\s*(?:\d{1,3}[.)、]|[-*•])\s+(.+)$/;
 const found=[],outside=[];
 const boilerplate=new Set(letterReport(row).draft.split('\n').filter(x=>!match.test(x)).map(canonical));
 for(const line of text.split('\n')){
  const m=match.exec(line);
  if(m)found.push(m[1].trim());
  else if(line.trim()&&!boilerplate.has(canonical(line))&&!/^subject\s*:/i.test(line.trim()))outside.push(line.trim())
 }
 const used=new Set();
 const requests=found.map(body=>{
  const same=original.find(q=>canonical(q.en)===canonical(body));
  const item=same||{what:body,en:body,refs:[],manual:true};
  if(used.has(item.what))throw Error('같은 요청이 두 번 들어갔습니다. 중복된 줄을 정리하세요.');
  used.add(item.what);return item
 });
 const before=tracked(row);
 return {requests,outside,added:requests.filter(a=>!before.some(b=>b.what===a.what)),removed:before.filter(b=>!used.has(b.what))}
}
function requestPreview(row,text){
 try{
  const delta=trackText(row,text);
  const list=(name,group)=>group.length?'<p><b>'+name+'</b> '+group.map(x=>e(x.what||x)).join(' · ')+'</p>':'';
  return '<b>작성 중 · 회신 대조에 반영할 항목 '+delta.requests.length+'개</b>'+list('추가',delta.added)+list('제외',delta.removed)+
   list('번호가 없어 대조에서 빠지는 문장',delta.outside)+
   '<p>새로고침 전에 보관하세요. 요청마다 새 줄에 번호를 붙이세요. 수정본 보관을 누르면 이 목록으로 회신을 대조합니다.</p>'
 }catch(err){return e(err.message)}
}
function rememberWriting(){
 if(study||!active||!el('w-draft'))return;
 const text=el('w-draft').value,reason=el('w-return').value,ed=editOf(active);
 if(text===(ed.text||letterReport(active).draft)&&reason===(ed.reason||''))writing.delete(active.id);
 else writing.set(active.id,{text,reason});
 const preview=el('w-sync');
 preview.hidden=!writing.has(active.id);
 preview.innerHTML=preview.hidden?'':requestPreview(active,text)
}
function changeLog(entry,t){
 if(entry.book?.rootHash)Follow.remember(entry);
 state.events.unshift({time:new Date().toISOString(),message:entry.report.meta.name+' · '+t,ref:entry.id});persist();sync()
}
function titleOf(entry){
 if(entry.input.i===3)return (entry.watch?'폴더 수신':entry.report?.filing?.coverage?.scope==='10-Q'||entry.input?.extra?.some(x=>x.full&&!x.inventory)?'분기보고서 전문':'직접 입력')+' · '+(entry.report?.device?.stage&&entry.report.device.stage!=='off'?stateOf(entry.report.device):'이 탭에서 검토');
 if(entry.id==='H_demo')return '시연 영상 속 검토 · 저장 기록';
 return entry.cycle?'수신 시험본':entry.kind==='live'?'새 AI 실행':entry.kind==='archive'?'저장된 AI 검토':entry.kind==='inbound'?'수신 후 재검토':entry.kind==='file'?'추가 자료 검토':'브라우저 검토'
}
function nameOf(i){return D.cases[i]?.name||'새 안건'}
function titlebar(title,sub,nav=''){
 const safeTitle=e(title).replace(/(?:　| )(\d{4}-\d{2}-\d{2})$/,' <time class="w-title-date">$1</time>');
 const safeSub=e(sub).split('　').map(part=>'<span>'+part+'</span>').join(' ');
 return `<div class="w-head"><div class="w-cap"><img alt="" src="mark.svg"><div><small>${safeSub}</small><h2 id="wh-title" tabindex="-1">${safeTitle}</h2></div></div><div class="w-actions">${nav}${ctrl('close','<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8"><path d="M5 5L19 19 M19 5L5 19"/></svg>','plain x','','aria-label="업무실로 돌아가기"')}</div></div>`
}
// 화면 설명만 문장 단위로 읽도록 배치한다. 인용과 입력, 원문, 지문은 그대로 둔다.
function layOutSentences(host,selector){
 for(const block of all(selector,host)){
  if(block.closest('[lang=en],blockquote,.w-query,.w-hash,.w-sourcelist,.w-openlines,.w-unbound,.w-file,.w-inlet,.w-copy-exact'))continue;
  const nodes=[],walk=document.createTreeWalker(block,NodeFilter.SHOW_TEXT);
  while(walk.nextNode())nodes.push(walk.currentNode);
  let previous='';
  for(const t of nodes){
   const text=t.data;
   if(t.parentElement.closest('code,pre,button.wb,textarea,input,[lang=en],blockquote')){previous='';continue}
   const pieces=text.split(/(?<=[가-힣][.?!])[ \u3000]+(?=\S)/u);
   if(/^[ \u3000]+\S/.test(text)&&/[가-힣][.?!]$/u.test(previous)){pieces[0]=pieces[0].trimStart();pieces.unshift('')}
   if(pieces.length>1){
    const f=document.createDocumentFragment();
    pieces.forEach((part,j)=>{if(j){const br=document.createElement('br');br.className='w-sentence';f.append(br)}f.append(part)});
    t.replaceWith(f)
   }
   previous=text
  }
 }
}
function show(which,title,sub,body,nav='',style=''){
 const focus=document.activeElement?.dataset?.w, v=document.activeElement?.dataset?.v;
 view=which;dialog.className='w-window '+style;
 dialog.innerHTML=titlebar(title,sub,nav)+body+'<div id="w-status" role="status" aria-live="polite"></div>';
 layOutSentences(dialog,'p:not(.w-query),.w-foot #w-progress,.w-tip,.w-risk li,.w-line h4+div,.w-audit small,.w-over:not(p),#w-when-rule');
 if(!dialog.open)dialog.showModal();
 const dest=focus&&['tab','source','stage','agent'].includes(focus)?all('[data-w]',dialog).find(b=>b.dataset.w===focus&&b.dataset.v===v):null;
 (dest||el('wh-title')).focus({preventScroll:true});dialog.scrollTop=0
}
function shut(){if(dialog.open)dialog.close();view='';active=null;sync()}
dialog.addEventListener('close',ev=>{if(dialog.open||study||studyClose>0){if(studyClose>0)studyClose--;return;}view='';if(flow?.controller)flow.controller.abort();sync()});
function warning(msg){const x=el('w-status');if(x){x.textContent=msg;layOutSentences(dialog,'#w-status');x.scrollIntoView({block:'nearest'})}else say(msg)}
function nav(title='작업 기록',action='records'){return ctrl(action,title,'quiet')}
function chip(id,txt=id){return ctrl('source',e(txt),'source',id)}
function refs(ids){return unique(ids.filter(Boolean)).map(id=>chip(id)).join(' ')}
function tagOf(rec){return rec?.mode?spell[rec.mode]:''}
function download(name,text,format='text/plain;charset=utf-8'){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:format}));
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),15000)
}
function switchOrigin(i,row){
 if(i===3){
  const key=currentGroup(row);
  if(caseIndex()!==3||desk.dataset.local!==key){
   const search=el('astraSearch');
   if(search.value&&!row.report.meta.name.toLowerCase().includes(search.value.toLowerCase()))search.value='';
   AstraDesk.select(3,key);
   try{history.replaceState(null,'','#local')}catch{}
  }
  return
 }
 if(i<3&&caseIndex()!==i){current=i;AstraDesk.select(i);history.replaceState(null,'','#home'+i)}
}
function runNow(input,kind='local',opt={}){
 const start=performance.now();
 try{
  if(hosted&&Session.info.hiring)KicGate.guard(input);
  const report=P.review(input,opt.receipt,S.data);
  if(opt.parent&&entryBy(opt.parent)?.cycle&&!opt.cycle)opt.cycle=entryBy(opt.parent).cycle;
  const {companions=[],keepBook=false,...meta58}=opt;
  const row={id:id(),input,kind,when:new Date().toISOString(),ms:+(performance.now()-start).toFixed(1),...meta58};
  Object.defineProperty(row,'report',{value:report,configurable:true});
  if(input.i===3&&opt.parent){
   const before=entryBy(opt.parent);
   if(before?.input.i===3){
    const x=before.input;
    if(input.name===x.name&&input.period===x.period&&input.unit===x.unit&&input.standard?.metric===x.standard?.metric&&input.standard?.id===x.standard?.id)row.group=currentGroup(before);
    else delete row.parent
   }
  }
  state.history.unshift(row);
  const size=JSON.stringify(state).length;
  if(size>(state.history.some(v=>v.input?.extra?.[0]?.full)?20000000:3500000)){state.history.shift();throw Error('이 탭에 남길 수 있는 작업량을 넘었습니다. 필요한 부분만 넣거나 새 탭에서 시작하세요.')}
  if(input.i===3){
   report.recipient=entryBy(row.parent)?.report?.recipient||'borrower';
   report.inbound=!!opt.watch;
   R.refreshText(report);
   if(hosted&&KicDocket.isFull(row)){
    const initBook=Follow.init(row,companions,keepBook);
    Object.defineProperty(row,'initBook',{value:initBook});
    Object.defineProperty(row,'beforeRequest',{value:()=>Follow.remember(row,true)});
    initBook.catch(err=>say(err.message))
   }
   Device.begin(row,deviceNotice,deviceMayChange)
  }
  if(row.parent&&!opt.cycle)inheritResponses(row);
  if(!opt.cycle&&!opt.background&&(!opt.silent||caseIndex()===input.i))switchOrigin(input.i,row);changeLog(row,titleOf(row)+' · '+report.heading);
  if(!opt.silent){
   if(hosted&&report.device&&report.device.stage!=='off')viewReviewCard(row);
   else openReview(row,opt.startTab||'review')
  }
  return row
 }catch(err){
  if(opt.silent)throw err;
  if(dialog.open)warning(err.message);
  else prepare(input.i,{...input,error:err.message})
 }
}
function showArchived(key,tab='agents'){const row=recorded(key);result(row,tab)}
function result(entry,tab='review',focus='',sourceContext){
 if(!entry)return warning('작업 기록을 찾지 못했습니다.');
 if(tab==='draft'&&entry.book?.loans.length)return Follow.open(entry,entry.selectedLoan,null,true);
 active=materialize(entry);currentTab=tab;const r=active.report;
 focusId=focus||r.rows.find(p=>p.id===r.plan.ids[0])?.id||r.rows[0]?.id||'';
 const local=active.kind!=='archive'&&active.kind!=='live'&&(!r.device||r.device.stage==='off'||r.device.stage==='stopped');
 const tabs=[['review','검토 결과'],['agents',local?'분석 근거':'AI 상호 검증'],['sources',r.filing?.coverage?'원문 '+r.rows.length.toLocaleString('ko-KR')+'행':'근거 '+r.rows.length],['draft','자료 요청서'],['memo','검토 메모']];
 const shortLabels={review:'결과',agents:local?'분석':'검증',sources:r.filing?.coverage?'원문':'근거',draft:'요청서',memo:'메모'};
 const menu=`<nav class="w-tabs" aria-label="검토 작업">${tabs.map(([k,t])=>ctrl('tab','<span class="w-tab-full">'+e(t)+'</span><span class="w-tab-short" aria-hidden="true">'+shortLabels[k]+'</span>','tab '+(tab===k?'on':''),k,'aria-label="'+e(t)+'" aria-current="'+(tab===k?'page':'false')+'"')).join('')}</nav>`;
 let page=({review:reviewPane,agents:agentsPane,sources:()=>sourcesPane(sourceContext),draft:draftPane,memo:memoPane})[tab]();
 if(hosted&&r.device&&tab==='review')page=(entry.book?.loans?.length&&!r.withdrawn?Follow.hero(entry):ReviewStage.next(r))+page;
 if(hosted&&Session.info.hiring&&tab==='review'&&!study)page=KicPractice.belt(entry)+page;
 if(hosted&&tab==='sources'&&r.device?.stage==='done')page=page+ReviewStage.afterSource(r);
 const sub=(!study&&asked.has(active.id)&&tab==='review'?'현재 질문 · 기존 근거 대조':titleOf(active))+'　'+date(active.when)+'　'+(local?'문단 분류와 검산':r.device&&r.device.stage!=='off'?(engineLabel):tagOf(active.receipt));
 const navs=ctrl('amend','조건 바꾸기','soft')+nav();
 show('result',r.meta.name+'　'+r.meta.period,sub,menu+deviceBar(r)+'<div class="w-body">'+(r.withdrawn||r.device?.disputed?tip(e(r.withdrawn||r.device.message),'amber'):'')+(active.watch?.replacedBy?tip('더 최근에 받은 자료가 있습니다. 이 화면은 이전 기록입니다. '+ctrl('past','새 검토 보기','link',active.watch.replacedBy),'amber'):'')+page+'</div>',navs,'wide');

 if(tab==='agents'&&r.filing?.coverage)KicCoverage.filters(active,dialog);
 if(tab==='sources'){
  if(r.filing?.coverage)requestAnimationFrame(()=>{if(currentTab==='sources')one('.w-quote mark',dialog)?.scrollIntoView({block:'center',behavior:'instant'})});
  const item=one('.w-sourcelist .selected',dialog);
  if(item){
   const list=item.parentElement,at=item.getBoundingClientRect(),view=list.getBoundingClientRect();
   if(at.bottom>view.bottom)list.scrollTop+=at.bottom-view.bottom;
   if(at.right>view.right)list.scrollLeft+=at.right-view.right;
  }
 }
}
function deltaBlock(entry){
 const r=entry.report;
 const previous=entry.parent&&entryBy(entry.parent);
 if(!previous)return '';
 const p=materialize(previous).report;const oldEd=editOf(previous);
 const base=rep=>rep.items.map(q=>q.what===rep.device?.applied?.after?rep.device.applied.before:q.what);
 const before=base(p),after=base(r);
 const added=after.filter(q=>!before.includes(q)),closed=before.filter(q=>!after.includes(q));
 const gained=r.ids.filter(x=>!p.ids.includes(x)&&!x.startsWith('U')),lost=p.ids.filter(x=>!r.ids.includes(x)&&!x.startsWith('U'));
 return `<div class="w-diff"><div class="w-row"><b>이전 검토와 달라진 점</b>${ctrl('past','이전 기록 ↗','link',entry.parent)}</div>
 <div class="w-bridge">${p.heading===r.heading?'<b>'+e(gained.includes('H8')?'가산 상한을 확인해 계산표 요청으로 바꿨습니다.':added.length||closed.length?'요청 항목이 달라졌습니다.':'판단 유지 · '+r.heading)+'</b>':'<span>'+e(p.heading)+'</span>→<b>'+e(r.heading)+'</b>'}</div>
 ${oldEd.text||oldEd.reason?ctrl('edited',oldEd.reason?'이전 보완 요청 사유 확인 ↗':'이전 수정본 확인 ↗','link',previous.id):''}${gained.length?'<div>다시 확인한 원문　'+refs(gained)+'</div>':''}
 ${lost.length?'<div>검토에서 제외　'+e(lost.join(', '))+'</div>':''}
 ${added.length?'<p><b>추가</b>　'+e(added.join(' · '))+'</p>':''}
 ${closed.length&&!r.withdrawn&&!r.device?.disputed?'<p><b>요청에서 제외</b>　'+e(closed.join(' · '))+'</p>':''}
 ${!added.length&&!closed.length?'<p>요청 항목은 그대로입니다. 보완본의 효력과 진위는 별도로 확인하세요.</p>':''}
 </div>`
}
function hero(r){
 const paused=r.withdrawn||r.device?.disputed;
 const prob=r.i===3?!KicCompare.check(r).ready:r.flags.length||!r.termsReady||r.a==null;
 let units=prob?dot('원문 확인','warn'):dot('최종 판단 보류','warn');
 const desc=r.i===3&&!KicCompare.check(r).ready?KicCompare.check(r).reason:active.receipt&&!active.receipt.checks.sourceAndValue?'AI 답변을 원문과 대조하지 못했습니다. 수치와 문구를 다시 확인하세요.':r.firstIssue;
 return `<section class="w-hero">${units}${r.sim?dot('가정 검산','glass'):''}<h3>${e(paused?'근거 재확인까지 검토 보류':r.heading)}</h3>
 <div class="w-facts">${e(paused?'검토 당시의 수치와 요청 기록입니다.':r.factsLine)}</div>${r.i===3?compareMarkup(active):''}<p>${e(desc)}</p><div class="w-actions">${ctrl('tab','요청서 검토　→','white','draft')}${ctrl(r.form?'amend':'attachMore',r.form?'문서 다시 대조':'보완 자료 등록','trans')}</div>
 </section>`
}
function stepLine(n,title,txt,links='',last=false){
 return `<div class="w-line ${last?'last':''}"><span>${n}</span><div><h4>${e(title)}</h4><div>${txt}</div>${links?'<div class="w-cites">'+links+'</div>':''}</div></div>`
}
function supervisor(r){
 const list=r.route.map(x=>`<div class="w-audit"><i class="${x.state}"></i><div><b>${e(x.name)}</b><small>${e(x.result)}</small>${refs(x.ids)}</div></div>`).join('');
 const stamps=r.permission?.admissions||[];
 return `<section class="w-steps"><h3>검토 과정</h3>${list}
 ${stamps.length?'<details><summary>역할별 문구 반영 권한</summary><p>이 회사의 전체 문단과 누락 시험에서 검산과 인용 대조를 마친 역할만 지정된 문구를 제안할 수 있습니다. 실행마다 다시 검증합니다.</p>'+stamps.map(x=>'<div class="w-item"><b>'+e(who[x.role])+' · '+e(tagmodel(x.model))+'</b><p>'+e(x.trials.filter(t=>t.ok).length)+' / '+e(x.trials.length)+'회 대조 · '+(x.qualified?'제안 가능':'승격 보류')+'</p></div>').join('')+'</details>':''}
 </section>`
}
function chosenText(r){
 const evidence=r.permission?.recommendations||[];
 if(r.secondary)return tip('<b>공시 설명 '+e(r.secondary.value)+' · 약정 원문 미확인</b><br>'+e(r.secondary.why)+' '+chip(r.secondary.id),'amber');
 if(!r.permission)return '';
 const changed=r.changes.map(k=>{
  const q=evidence.find(t=>t.key===k.key);
  const whoAdded=q.newRoles.map(x=>who[x]).join(', ');
  return `<div class="w-impact"><div>${dot(whoAdded?whoAdded+' · 검증 후 추가':'첫 검토에서 확인',whoAdded?'ok':'')} ${refs(q.scope)}</div><p><span>${e(k.before)}</span>　→　<b>${e(k.after)}</b></p></div>`
 }).join('');
 if(!changed)return r.permission.paired?tip('원문과 대조할 수 있는 새로운 요청 조건이 없어 기본 요청만 남겼습니다.'):'';
 return '<section class="w-applied"><h3>요청서에서 달라진 문구</h3>'+(r.changes.some(x=>x.key==='election')?'<p>저장된 의견에 H5 뒤의 상향 제한과 완화기간 정의를 보충 대조해 두 문안을 구성했습니다. 당시 AI가 직접 인용한 범위는 H5 발췌까지입니다.</p>':'')+changed+'</section>'
}
function stressSection(i){
 if(i===2)return '';
 const key=i?'N_contract':'H_contract',v=window.ReviewStress[key];
 const r=materialize(recorded(key)).report;
 return `<section class="w-stress"><div class="w-row"><h3>두 심의관이 찾은 수치가 약정에도 있을까요?</h3>${dot('약정 원문 확인 필요','warn')}</div><p>${e(v.omit[0])} 원문만 뺐습니다. 두 AI는 공시에 적힌 ${e(v.steps[2].answer.limit)}와 ${e(v.steps[3].answer.limit)}를 각각 답했습니다. 당기 약정 원문이 없어 자동 검산을 멈췄습니다.</p>
 <div class="w-actions">${ctrl('archive','검토 의견과 인용 보기','soft',key)}${ctrl('past','보류 사유와 요청서','',key)}${i===0?ctrl('past','이후 개정만 남긴 경우','','H_future'):''}</div>
 <small>기본 6조건과 분리한 추가 시험입니다. 두 AI 모두 공시와 약정 본문의 차이를 설명할 수 있습니다. 여기서는 원문을 갖추었는지 확인합니다.</small></section>`
}


const asked=new Map();
const routes={
 bridge:'지난 분기와 비교해 한도 여유가 왜 바뀌었나요?',
 exception:'인수 예외 적용 시 한도는 몇 배인가요?',
 priority:'우선순위대로 요청할 자료를 알려 주세요.',
 open:'남은 요청을 보여 주세요.',
 gap:'한도까지 얼마나 남았나요?',
 hold:'왜 판단을 보류했나요?',
 memo:'검토 메모 열기',sources:'근거 원문 열기'
};
async function clarify(row,query){
 active=row;
 const running=!!service.intent;
 const initial=()=>'<p class="w-over">'+e(query)+'</p>';
 show('clarify','맡길 일을 확인해 주세요',row.report.meta.name+' · '+row.report.meta.period,
 '<div class="w-body">'+initial()+'<div id="ka-route"></div></div>','','thin');
 const target=el('ka-route');
 let task='';
 if(running){
  target.textContent='이 컴퓨터에서 질문을 읽고 가능한 작업을 찾고 있습니다.';
  try{task=(await Session.api('intent',{query})).task}catch{}
  if(!target.isConnected||active!==row||!dialog.open)return
 }
 const found=Object.hasOwn(routes,task);
 const allowed=Object.keys(routes).filter(k=>row.input.i===0||!['bridge','exception'].includes(k));
 const advice=found&&allowed.includes(task);
 target.innerHTML=(advice?'<h3>기기 AI가 찾은 작업</h3>'+ctrl('confirmTask',routes[task],'primary',task):
  '<h3>이 질문은 바로 처리하기 어렵습니다.</h3>')+
  '<p>원하는 작업을 선택하세요. 선택 전에는 안건과 요청서를 바꾸지 않습니다.</p><div class="w-actions sp">'+allowed.filter(k=>k!==task).map(k=>ctrl('confirmTask',routes[k],'soft',k)).join('')+'</div>'
}
function needsChoice(query,i){
 if(!query||query.length>640||R.questionType(query)||/\b[HBN]\d+|[0-9]%|EBITDA|원문 전체|초기 자료|복원|검토해|승인|매수|매도|발송|보내|서명해|확정|송부|제외|빼고|기준일|\d{4}-\d\d/i.test(query))return false;
 const plan=R.task(i,query,[]);
 if(plan.stop&&!plan.stop.startsWith('지시에서 검토할'))return false;
 return !!plan.stop||/[?？]|왜|어떻|어떡|몇|언제|어디|누구|알려|설명|있는지|맞아|무엇|뭐|어떤|어느/.test(query)
}
function answerPanel(row){
 if(study||row.report.withdrawn||row.report.device?.disputed)return '';
 const r=row.report,query=asked.get(row.id)||(!row.receipt&&!r.sim&&row.input.query);
 if(!query||!R.questionType(query)||directTasks.some(x=>x[1]===query))return '';
 const {requested,values}=replyState(row);
 if((pendingText(row)||replyNotes.has(row.id))&&['priority','open'].includes(R.questionType(query)))
  return tip('작성 중인 요청서나 회신이 있습니다. 보관한 뒤 남은 항목을 정리하세요. '+(pendingText(row)?ctrl('tab','작성 중인 문안 확인','link','draft'):ctrl('replyCurrent','회신 확인','link')),'amber');
 const a=R.answer(currentReport(row),query,requested,values);
 if(!a)return '';
 const follow=a.follow==='exception'?ctrl('askCase','인수 예외 적용 시 한도 →','soft','적격 인수 예외를 적용하면 한도가 몇 배인가요?'):
  a.follow==='priority'?ctrl('askCase','운용사에 물을 3가지 →','soft','외부 운용사에 물어볼 사항을 우선순위대로 세 가지만 정리해 줘'):'';
 const list=a.chosen?'<ol>'+a.chosen.map((x,i)=>'<li><b>'+e(x.what)+'</b> '+refs(x.refs)+'<small>'+(x.manual?'운용역이 추가한 요청':values[x.index]?.proof?'회신 원문 대조 중':'근거 확인 필요')+'</small></li>').join('')+'</ol>':'';
 const letter=a.letter&&!row.book?.loans.length?'<details><summary>선택한 항목으로 만든 영문 초안 · 미발송</summary><textarea id="ka-english" rows="7" readonly aria-label="우선 요청 영문 초안">'+e(a.letter)+'</textarea>'+ctrl('copy','초안 복사','soft','ka-english')+'</details>':'';
 return '<section class="ka-answer'+(a.blocked?' ka-hold':'')+'" aria-label="맡긴 일에 대한 답"><div class="ka-caption">현재 안건의 근거로 대조 · '+e(r.meta.period)+'</div><h3>'+e(a.title)+'</h3>'+
  list+a.paragraphs.map(t=>'<p>'+e(t)+'</p>').join('')+refs(a.refs)+letter+
  '<div class="w-actions sp">'+follow+(a.blocked?ctrl('attachMore','근거 보완','primary'):ctrl('tab','전체 요청서 검토','primary','draft'))+
  (r.form?'':ctrl('replyCurrent','회신 대조'))+'</div></section>'
}
function answerHere(row,query){
 const q=query.trim();
 if(!q||!R.questionType(q)||/빼|제외|가리|복원|복구|초기 자료|누락|%|퍼센트|\d{4}-\d\d-|가정.*감소|감소.*가정/.test(q))return false;
 const plan=R.task(row.input.i,q,row.report.omit);
 if(plan.stop){prepare(row.input.i,{...row.input,query:q,error:plan.stop,parent:row.id});return true}
 asked.set(row.id,q);
 result(row,'review');
 prompt.value='';prompt.dispatchEvent(new Event('input',{bubbles:true}));
 return true
}
function reviewPane(){
 const r=currentReport(active),receipt=active.receipt;
 const flags=r.flags.map(t=>'<li>'+e(t)+'</li>').join('');
 if(r.filing?.coverage&&!r.withdrawn){
   const f=r.filing,c=f.coverage;
   return '<div class="w-body">'+(c.total?'<section class="w-note"><h3>'+e(r.firstIssue)+'</h3><p>'+e(f.change)+'</p></section>':'')+KicCoverage.record(r,chip)+'<section class="w-note"><h3>판단 보류 사유</h3><ul>'+flags+'</ul></section></div>'
 }
 const c=r.calc;
 const calc=!r.withdrawn&&!r.device?.disputed&&c?.ratio!=null?`<div class="w-calc"><b>입력 산출표 검산</b><strong>${e(c.n.val)} ÷ ${e(c.d.val)}${c.unit==='%'?' × 100':''} = ${e(c.ratio.toFixed(9).replace(/(\.\d{2,}?)0+$/,'$1'))}${e(c.unit)}</strong>
 <p>${e(c.money)} 기준 · ${c.above?'반올림 전 기본 한도 초과':r.l!=null?'반올림 전 기본 한도 이내':'한도 확인 필요'} · 입력값 기준</p>${refs([c.n.id,c.d.id])}</div>`:'';
 const stress=r.sim?`<div class="w-calc"><b>가정 · 실제 위반을 뜻하지 않습니다</b><strong>${e(r.a)} ÷ (1 − ${e(r.plan.cut)}%) = ${e(r.sim.ratio.toFixed(9))}배</strong><p>담보부 순부채를 고정하고 약정 EBITDA만 줄였습니다. 공시된 표시값으로 계산했습니다.</p>${refs(['H1','H5','H6'])}</div>`:r.plan.goal==='stress'?tip('비율, 산식 또는 기본 한도 근거가 부족해 가정 검산을 멈췄습니다.','amber'):'';
 const add=r.more.map(v=>v.what);
 const extra=r.i===0&&r.ids.includes('H3')?' 6월 말부터의 개정 한도는 3월 말에 적용하지 않았습니다.':'';
 const detail=r.main&&r.termsReady?'보고 비율과 한도의 차이는 '+R.digits(Math.abs(r.main.gap))+r.main.unit+'입니다.'+(r.reason===r.general?'':' '+r.general):r.general;
 const input=active.input;
 const confirmed=receipt&&receipt.mode!=='single'&&receipt.checks.independent&&receipt.checks.crossed;
 const status=r.device?.result?'독립 검토와 상호 검증':receipt?(confirmed?'독립 검토와 상호 검증':'단독 검토 · 비교용'):'근거 탐색과 수치 대조';
 const labs=r.device?.stage==='stopped'?'서버 검토 미완료 · 브라우저 대조만 표시':r.device?.result?e(r.device.result.engine):receipt?receipt.plan.models.map(tagmodel).join(' / '):hosted&&r.device&&r.device.stage!=='off'?'수치 대조는 브라우저에서, AI 검토는 Claude에서 진행합니다.':'이 브라우저에서 실행 · 외부 전송 없음';
 const supports=unique([...r.basis.leads,...r.counter.leads].map(x=>x.id));
 const affected=r.items.filter(x=>x.refs.length).flatMap(x=>x.refs);
 return `<div class="w-split"><div class="w-left">
 ${answerPanel(active)}${hero(r)}${r.timeLocked.length?tip('<b>시점 제한</b>　'+e(r.cutoff)+' 이후에 공개된 '+r.timeLocked.length+'개 문단을 제외했습니다. '+ctrl('amend','확인일 변경','link'),'amber'):''}${deltaBlock(active)}${chosenText(r)}
 ${active.book?.remember?tip('이 공시와 후속 자료를 이 브라우저에 보관하고 있어요.'):active.watch?tip('문서함에서 받은 자료와 수신 이력은 새로고침하면 사라집니다. '+ctrl('reviewDelta','수신 내역 ↗','link',active.id)):transient(active)?tip('새로고침할 때 보관하지 않은 내용은 사라집니다. 장기 보관하려면 검토서를 저장하세요.'):''}
 ${openLines(r)}${flags&&!r.form?'<div class="w-risk"><b>다시 확인할 원문</b><ul>'+flags+'</ul>'+refs(r.added.map(x=>x.id).slice(0,6))+'</div>':''}
 ${(active.input.notes||[]).map(t=>tip(e(t),'amber')).join('')}
 ${stress}${calc}
 <div class="w-row w-section"><h3>어떤 근거로 판단을 멈췄나요?</h3>${ctrl('tab','근거 보기 ↗','link','sources')}</div>
 ${stepLine(1,'당기 자료와 약정 대조',e(r.direct?.basis||detail),refs(r.direct?.refs||r.cross[0].verified.map(x=>x.id)))}
 ${stepLine(2,'다시 확인할 조건',e(r.direct?.question||r.reason+extra),refs(r.direct?.evidence||unique(affected).slice(0,6)))}
 ${stepLine(3,'요청서에 반영',e(r.direct?.request||add.join(' · ')),ctrl('tab','미발송 문안 열기 →','link','draft'),true)}
 </div><aside class="w-aside"><section><h3>맡긴 일</h3>
 <p class="w-query">${e(!study&&asked.get(active.id)||input.query||(r.i===3?'보고 비율과 약정 한도 비교':R.emphasis[r.plan.goal]))}</p>
 ${!asked.has(active.id)&&!R.questionType(input.query)&&input.query&&input.query!==R.emphasis[r.plan.goal]&&r.i!==3?'<div class="w-over">'+e(R.emphasis[r.plan.goal])+'</div>':''}
 ${r.omit.length?tip('검토에서 제외　'+e(r.omit.join(' · ')),'amber'):''}
 ${r.restore.length?tip('원문과 다시 일치　'+refs(r.restore),'good'):''}
 ${r.i!==3&&r.added.length?'<p>추가 자료 '+r.added.length+'행 · '+refs(r.added.slice(0,2).map(x=>x.id))+'</p>':''}
 <div class="w-row"><b>${r.i===3?'입력 자료 '+r.rows.length+'행':r.rows.length+'개 근거'}</b>${ctrl('amend',r.i===3?'자료 수정':'문단 선택','link')}</div>
 </section><section><h3>${e(status)}</h3><p>${e(labs)}</p>
 ${receipt?dot(receipt.plan.difficulty)+dot(receipt.checks.sourceAndValue?'인용·수치 대조 완료':'인용·수치 확인 필요',receipt.checks.sourceAndValue?'ok':'warn'):refs(supports)}
 ${ctrl('tab',receipt||r.device?.result?'검토 의견 비교하기　↗':'분류 결과와 검산 보기　↗','wide soft','agents')}
 </section>${liveCard(r)}${supervisor(r)}<section><h3>운용역 검토</h3><p>수정과 보완 요청 사유는 이 탭에 남습니다. AI는 발송하거나 승인할 수 없습니다.</p>
 ${r.form?ctrl('amend','확인서 보완','wide soft'):ctrl('replyCurrent','회신 대조','wide soft')}${ctrl('tab','검토 메모 열기','wide','memo')}${ctrl('exportReport','검토서 저장','wide')}${r.i===0?ctrl('archiveTrend','과거 기록 · 4개 분기 추이','wide'):''}${r.i!==3?ctrl('correction','교정 후 재시험','wide',''):''}</section>
 </aside></div>`
}
function liveCard(r){
 if(!r.rows.length)return '<section><h3>시점 확인</h3><p>사용할 공개 자료가 없어 외부 AI 검토도 중단했습니다.</p></section>';
 if(r.i===3&&hosted)return '<section><h3>자료 처리 범위</h3><p>'+(active.input.useDevice===false?'이 탭에서만 원문과 수치를 대조했습니다.':'시연 서버를 거쳐 Anthropic에 질문, 기준일, 업무 유형과 검토용 원문을 보냅니다. 생성한 의견은 발송 전에 근거와 대조하세요.')+'</p>'+checkpointControl(active)+'</section>';
 if(r.i===3)return '<section><h3>자료 보호</h3><p>직접 넣은 자료는 이 기기 안에서만 검토합니다. 외부 AI는 등록된 공개 문단만 읽을 수 있습니다.</p>'+checkpointControl(active)+'</section>';
 return `<section class="w-livesec"><h3>${service.live?'두 AI에 새로 맡기기':'두 AI의 실제 검토 기록'}</h3><p>${service.live?'선택한 공개 원문만 보냅니다. 직접 입력한 글과 첨부는 이 탭에 남습니다.':'독립 검토와 상호 검증이 요청 문안을 어떻게 바꿨는지 확인하세요.'}</p>${service.live?ctrl('prelive','배정과 전송 범위 확인 →','wide primary'):ctrl('archive','저장된 AI 답변 보기','wide soft',nextKey(r.i))}${ctrl('team','배정 시험 비교','wide plain')}</section>`
}


let agentStage='compare';
function diffText(a,b){
 const words=s=>s.trim().split(/\s+/).slice(0,210);
 const x=words(a),y=words(b),d=Array.from({length:x.length+1},()=>Array(y.length+1).fill(0));
 for(let i=1;i<=x.length;i++)for(let j=1;j<=y.length;j++)d[i][j]=x[i-1]===y[j-1]?1+d[i-1][j-1]:Math.max(d[i-1][j],d[i][j-1]);
 let i=x.length,j=y.length;const keep=new Set();
 while(i>0&&j>0){if(x[i-1]===y[j-1]){keep.add(j-1);i--;j--}else if(d[i-1][j]>d[i][j-1])i--;else j--}
 return y.map((w,k)=>keep.has(k)?e(w):'<mark>'+e(w)+'</mark>').join(' ')+(b.trim().split(/\s+/).length>210?'…':'')
}
function receiptStep(s){
 const a=s.answer;
 return `<article class="w-note"><div class="w-row"><h3>${who[s.role]}</h3>${dot(s.phase==='independent'?'독립 검토':'상호 검증',s.phase==='cross'?'ok':'')}</div>
 <p class="w-over">${e(tagmodel(s.model))} · ${e(s.seconds)}초</p>
 <div class="w-keyvals">${bit('당기 비율',a.reported==='NA'?'미확인':a.reported)}${bit('기본 한도',a.limit==='NA'?'미확인':a.limit)}</div>
 <h4>검토 의견</h4><p>${e(a.reason)}</p>
 <h4>${s.phase==='cross'?'상대 의견을 검토한 결과':'판단을 바꿀 조건'}</h4><p>${e(a.challenge)}</p>
 <h4>요청할 근거</h4><p>${e(a.request)}</p>
 <details><summary>인용문 ${a.observations.length}개 · ${s.audit.valid?'원문 일치':'확인 필요'}</summary>
 ${a.observations.map(o=>'<blockquote lang="en">'+chip(o.id)+' '+e(o.quote)+'</blockquote>').join('')}</details>
 <details><summary>실행 시각과 입출력 지문</summary>
 ${fingerprint(s)}</details>
 </article>`
}
function fingerprint(s){
 return `<div class="w-hash"><p>${date(s.started)} 시작 · ${date(s.ended)} 종료 · KST</p>입력 SHA-256<code>${e(s.inputHash)}</code>답변 SHA-256<code>${e(s.outputHash)}</code>${s.reads?'상호 검증에 사용한 검토 의견의 SHA-256'+s.reads.map(x=>'<code>'+e(x)+'</code>').join(''):'상대 의견을 보기 전에 작성했습니다.'}</div>`
}
function tryIntro(r){
 const a=r.receipt;
 const diag=a&&a.mode!=='single';
 return `<div class="w-ribbon"><div><h3>${diag?'두 심의관이 각자 검토한 뒤 서로의 근거를 확인했습니다':'한 심의관이 같은 원문을 검토했습니다'}</h3>
 <p>${e(a.inputs.length)}개 문단 · ${a.omit.length?'제외 '+e(a.omit.join(', '))+' · ':''}${e(a.plan.difficulty)}　${e(a.plan.signals.join(' · ')||'추가 예외 신호 없음')}</p></div>${ctrl('receipt','실행 기록 저장','')}</div>`
}
function beforeAfter(s,b){
 const a=s.answer,p=b.answer;
 const old=s.audit.ratios.join('/'),now=b.audit.ratios.join('/');
 return `<article class="w-note"><div class="w-row"><h3>${who[s.role]}</h3>${dot(old===now?'비율·한도 유지':'수치 변경',old===now?'ok':'warn')}</div>
 <p class="w-over">${e(tagmodel(s.model))}　${refs(s.answer.observations.map(x=>x.id))}</p>
 <div class="w-question"><h4>처음 짚은 쟁점</h4><p>${e(a.challenge)}</p></div>
 <div class="w-question alt"><h4>상호 검증 후 의견</h4><p>${e(p.challenge)}</p></div>
 <div class="w-change"><h4>처음 요청한 자료</h4><p>${e(a.request)}</p><h4>검증 후 요청한 자료</h4><p>${diffText(a.request,p.request)}</p></div>
 <div class="w-row"><small>검증 후 인용</small><div>${refs(b.answer.observations.map(o=>o.id))}</div></div></article>`
}
function inputValues(r,key){
 const label=key==='actual'?'보고 비율':'약정 한도';
 const rows=r.rows.filter(t=>!t.quarantined&&(r.form?t.kind===key:r.claims.some(c=>c.key===key&&t.id===c.id)));
 const values=rows.slice(0,5).map(t=>'<div class="w-item">'+chip(t.id)+' '+e(t.text.slice(0,170))+(t.text.length>170?'…':'')+'</div>').join('');
 return '<h4>'+label+' 원문</h4>'+(values||'<p>'+label+'에 해당하는 원문을 찾지 못했습니다.</p>');
}
function agentsPane(){
 const r=currentReport(active),v=active.receipt;
 if(!v){
  const panels=[r.basis,r.counter].map((rv,j)=>{
   const cr=r.cross[j];
   return `<article class="w-note"><div class="w-row"><h3>${j?'보고 수치 대조':'약정 검토'}</h3>${dot(rv.model)}</div>
   <p>${j?'유사한 예문을 찾아 보고값과 산식에 관한 문단을 먼저 골랐습니다.':'예문에 나온 단어와 글자 조합을 바탕으로 약정 조건과 증빙을 찾았습니다.'}</p>
   <h4>우선 확인할 원문</h4>
   ${rv.leads.map(t=>{const p=r.rows.find(x=>x.id===t.id);return '<div class="w-item">'+chip(t.id)+' <b>'+e(R.labelName[t.label])+'</b><p lang="en">'+e(p.text.slice(0,158))+(p.text.length>158?'…':'')+'</p></div>'}).join('')||'<p>분류 가능한 문장을 찾지 못했습니다.</p>'}
   ${r.direct?inputValues(r,j?'actual':'limit'):`<h4>상대가 찾은 수치 대조</h4>
   ${cr.verified.map(x=>'<div class="w-item">'+chip(x.id)+' '+e({actual:'공시 비율',limit:'기본 한도',cost:'개장 전 비용'}[x.key])+' · <b>'+e(x.val)+(x.key==='cost'?'백만 달러':r.unit)+'</b><p>'+e(x.quote)+'</p></div>').join('')||'<p>공개 자료 대조표에 해당하는 근거가 부족합니다.</p>'}`}
   ${cr.look.length?'<p>상대가 추가로 찾은 문단　'+refs(cr.look)+'</p>':''}</article>`
  }).join('');
  return `${deviceDigest(r)}<div class="w-ribbon"><div><h3>브라우저에서 먼저 찾은 근거</h3><p>이 탭에서 두 분류기가 문단을 고르고 수치와 인용을 대조했습니다.</p></div>${ctrl('receipt','작업 내역 저장')}</div>
  ${r.direct?'<section class="w-applied w-local-check"><h3>검토 후 요청할 자료</h3>'+stepLine(1,'수치 대조',e(r.direct.basis),refs(r.direct.refs))+stepLine(2,'확인할 조건',e(r.direct.question),refs(r.direct.evidence))+stepLine(3,'요청서에 반영',e(r.direct.request),ctrl('tab','요청서 보기 →','link','draft'),true)+'</section>':''}
  <div class="w-pair">${panels}</div>${r.added.length&&!r.direct?localSources(r):''}
  ${tip('같은 공개 예문으로 학습한 분류기가 각자 문단을 골랐습니다. 한 문단에서 같은 수치를 찾아도 근거 자료는 한 건으로 봅니다.')}
  ${liveCard(r)}`
 }
 const pair=v.mode!=='single',f=v.steps.filter(s=>s.phase==='independent'),c=v.steps.filter(s=>s.phase==='cross');
 const stage=['independent','cross','compare'].includes(agentStage)?agentStage:'compare';
 const content=pair&&stage==='compare'?f.map(s=>beforeAfter(s,c.find(b=>b.role===s.role))).join(''):(stage==='cross'&&pair?c:f).map(receiptStep).join('');
 return tryIntro(active)+(pair?`<div class="w-segments">${[['compare','바뀐 요청'],['independent','독립 검토'],['cross','상호 검증']].map(([k,t])=>ctrl('stage',t,'seg '+(stage===k?'on':''),k)).join('')}</div>`:'')+
 (pair&&stage==='compare'?'<p class="w-over">처음 요청한 내용에서 달라진 표현을 초록색으로 표시했습니다. 앞뒤 문장을 함께 읽고 요청 범위가 바뀌었는지 확인하세요.</p>':'')+
 `${chosenText(r)}<div class="w-pair">${content}</div>
 ${tip((v.checks.sourceAndValue?'인용한 문자열과 기준 수치가 원문 대조를 통과했습니다. 문장 전체의 해석과 실제 약정 준수는 별도 확인이 필요합니다.':'인용 또는 기준 수치의 대조에 실패했습니다. AI 문구를 보류하고 원문을 다시 확인하세요.'),v.checks.sourceAndValue?'good':'amber')}
 <div class="w-row w-section">${ctrl('team','배정별 비교 시험','soft')}${ctrl('tab','자료 요청서 열기 →','primary','draft')}</div>`
}
function localSources(r){
 if(r.rows[0]?.full&&!r.filing)return '';
 if(r.filing?.facilities){
  const matches=r.filing.facilities.filter(t=>t.refs.includes(focusId));
  if(r.filing.coverage){
   const terms=r.filing.coverage.other.filter(t=>t.ref===focusId);
   const labels=unique(terms.flatMap(t=>(t.details||[]).map(m=>m.reason))).filter(Boolean);
   const topics=labels.length?'<h3>이 문단에서 확인할 조건</h3><p>'+labels.map(e).join(' · ')+'</p><p>원문에서 찾은 조건의 적용 대상과 예외를 확인하세요.</p>':'';
   return '<section class="w-unbound">'+(matches.length?'<h3>지표별 원문 대조</h3>':'')+(matches.map(v=>'<div data-metric69="'+r.filing.facilities.indexOf(v)+'"><p><b>'+e(KicCoverage.title(v))+'</b>　'+e(v.facility)+'<br>'+e(KicCoverage.fmt(v)+' / '+KicCoverage.bound(v)+' · '+KicCoverage.gap(v))+'</p>'+refs(v.refs)+'</div>').join('')||(!topics?'<p>이 행에서 재무약정 수치를 특정하지 못했습니다.</p>':''))+topics+'</section>'
  }
  return '<section class="w-unbound"><h3>계약별 인용</h3>'+(matches.length?matches.map(v=>'<p><b>'+e(v.facility)+'</b>　'+e(v.period)+'</p><p>'+e(v.reason||'공시 '+v.actual+'배　/　한도 '+v.cap+'배')+'</p>'+refs(v.refs)).join(''):'<p>이 행은 계약별 대조에 쓰이지 않았어요.</p>')+'</section>'
 }
 const facts=r.claims.map(c=>'<p>'+chip(c.id)+' '+e(c.quote)+'</p>').join('');
 return '<section class="w-unbound"><h3>추가 자료의 기재값</h3>'+(facts||'<p>새 수치가 없거나 원문에 연결되지 않았습니다.</p>')+'<p>서명 진위, 예외의 효력과 회신 주체는 직접 확인해야 합니다.</p></section>'
}
// 과거 세 줄 예시는 입력값으로 유지하고 일치하는 공개 문단을 별도로 대조한다.
const typed67=p=>p?.file==='붙여넣은 원문'&&p.id.startsWith('U');
function title67(p){
 if(p.full)return p.text.slice(0,52)+(p.text.length>52?'…':'');
 if(!typed67(p))return p.label||p.file;
 if(/^약정 한도 /.test(p.text))return '약정 한도';
 if(/^보고 비율 /.test(p.text))return '보고 비율';
 if(/^[^|]+[|] *20\d\d-\d\d-\d\d$/.test(p.text))return '회사명과 기준일';
 return '직접 입력한 내용'
}
function example67(r,selected){
 if(!sampleCase||r.i!==3||r.meta.name!==sampleCase.name||r.meta.period!==sampleCase.date||r.unit!=='배'||r.rows.length!==3||r.rows.some(p=>!typed67(p)||p.quarantined)||r.rows.map(p=>p.text).join('\n')!==sampleText)return '';
 const limit=selected.id==='U3',ids=limit?['H5','H2']:['H1'];
 const render=id=>{
  const p=D.passages.find(x=>x.id===id),url=D.sources[p.file].source;
  const value=id==='H1'?'4.23:1.00':'4.25:1.00';
  const at=p.text.indexOf(value),end=id==='H5'?p.text.indexOf('; provided further'):p.text.length;
  const text=end>at?p.text.slice(0,end):p.text;
  const shown=at<0?e(text):e(text.slice(0,at))+'<mark>'+e(value)+'</mark>'+e(text.slice(at+value.length));
  return `<section class="ref67"><div><b>${id==='H5'?'대출 약정':'분기보고서'}　${e(p.where)}</b><a href="${e(url)}" target="_blank" rel="noopener noreferrer">SEC 원문 열기 ↗</a></div><blockquote lang="en">${shown}${text.length<p.text.length?'…':''}</blockquote>${text.length<p.text.length?'<details><summary>기존 발췌 보기</summary><p lang="en">'+e(p.text)+'</p></details>':''}</section>${supplement71(p)}`
 };
 return '<section class="match67"><h3>Hain 공개 자료 대조</h3><p>입력한 세 줄과 일치하는 공개 자료입니다. 이번 검토에 제출된 자료는 입력한 세 줄입니다.</p>'+ids.map(render).join('')+'</section>'
}
function hain68(entry){
 const r=entry.report,doc=window.KicLibrary.find(x=>x.id==='H');
 if(!doc||!r.rows[0]?.full||entry.input.rawSource61!==doc.sha||r.meta.period!==doc.date||r.meta.name!==doc.name)return;
 const rows=r.rows,find=re=>rows.find(x=>re.test(x.text))?.id;
 return {doc,first:rows[0].id,ratio:find(/interest coverage ratio were 4\.23:1\.00/i),limit:find(/4\.25:1\.00 thereafter/i),next:find(/4\.75:1\.00 for the quarter ending June 30, 2025/i),end:rows.findLast(x=>x.text.includes('/s/'))?.id||rows.at(-1).id}
}
function index68(x,focus){
 if(!x)return '';
 return `<nav class="index68" aria-label="공시 전문 위치">${Object.entries({first:'표지',ratio:'보고 비율',limit:'당기 한도',next:'후속 개정',end:'서명란'}).map(([key,label])=>x[key]?ctrl('hain68',label,'chip',key,'aria-pressed="'+(focus===x[key])+'"'):'').join('')}<a href="${e(x.doc.url)}" target="_blank" rel="noopener noreferrer">SEC 10-Q 전문 ↗</a></nav>`
}
function supplement71(p){
 const extra=R.context71(p);if(!extra)return '';
 return `<section class="ref67 relief71"><div><b>한도 상향 제한　·　제2차 변경약정 제1.2조와 제1.6조</b></div>
 <p>${e(extra.rule)}<br>${e(extra.limit)}</p>
 <details><summary>상향 제한과 완화기간 종료일의 원문 보기</summary>
 <p>신용약정 제7.11조 (b)항의 단서 (B)입니다. 기존 검토의 H5 발췌 뒤에 이어지는 원문으로, 보충 대조용입니다.</p>
 <blockquote lang="en">${e(extra.restriction)}</blockquote>
 <p>${e(extra.dates)}</p><blockquote lang="en">${e(extra.definition)}</blockquote>
 <a href="${e(D.sources[p.file].source)}" target="_blank" rel="noopener noreferrer">SEC 제2차 변경약정 원문 ↗</a></details></section>`;
}
function terms68(x,focus,filing,selected){
 // This separate exhibit covers secured leverage only. A single 10-Q paragraph
 // may also report total leverage and interest coverage.
 if(filing?.coverage&&selected?.basis!=='SECURED')return '';
 if(!x||![x.limit,x.ratio,x.next].includes(focus))return '';
 const p=D.passages.find(x=>x.id==='H5'),url=D.sources[p.file].source;
 return `<section class="ref67"><div><b>참고 자료　·　담보부 레버리지 약정 § 7.11(b)</b><a href="${e(url)}" target="_blank" rel="noopener noreferrer">SEC 약정 원문 ↗</a></div><p>약정서는 이번 10-Q와 별도 문서입니다. 아래에서 상향이 제한되는 기간을 확인하세요.</p><details><summary>기본 한도와 예외 조항 보기</summary><blockquote lang="en">${e(p.text)}</blockquote></details></section>${supplement71(p)}`
}
function sourcesPane(context={}){
 const r=active.report;
 if(!r.rows.length)return tip('자료 확인일까지 공개된 문단이 없습니다. 확인일을 바꿔 다시 검토하세요.','amber')+ctrl('amend','확인일 변경','primary');
 let selected=r.rows.find(x=>x.id===focusId)||r.rows[0];
 const f=D.sources[selected.file],idx=r.rows.indexOf(selected);
 let orig=selected.id.startsWith('U')?null:f;
 const focus=selected.id,typed=typed67(selected),related=example67(r,selected),h=hain68(active),library=selected.full&&window.KicLibrary.find(x=>x.sha===active.input.rawSource61);
 const hints=[r.basis,r.counter].map(x=>x.ranked.find(z=>z.id===focus)).map(z=>R.labelName[z?.label]||'미분류');
 const loanMatches=r.filing?.facilities?.filter(t=>t.refs.includes(focus))||[];
 const quotations=[];
 if(r.filing?.facilities){
  for(const [i,step] of r.device.result.steps.slice(2).entries()){
   const inv=JSON.parse(step.answer.facilities||'[]');
   const cited=inv.filter(v=>[v.reported,v.limit,v.nameRow,v.conditionRow].includes(focus));
   const term=r.filing.coverage?.other.some(t=>t.ref===focus&&!t.contextOnly&&t.reviewers?.[i+2]?.some(s=>s&&s!=='NA'));
   hints[i]=unique(cited.flatMap(v=>{
    const types=[];
    if(v.reported===focus)types.push('보고 비율');
    if(v.limit===focus)types.push('적용 한도');
    if(v.nameRow===focus)types.push('계약명');
    if(v.conditionRow===focus)types.push('검사 조건');
    for(const m of loanMatches){
     if(m.actual&&v.reported===focus&&Number(m.actual)===Number(v.actual))quotations.push(v.actual);
     if(m.cap&&v.limit===focus&&Number(m.cap)===Number(v.cap))quotations.push(v.cap)
    }
    return types
   }).concat(term?['기타 계약 조건']:[])).join(' · ')||'최종 검토에서 이 행을 인용하지 않았습니다.'
  }
 }
 const quote=selected.text;
 const cite=active.receipt?.steps.flatMap(s=>s.answer.observations).filter(t=>t.id===focus)||[];
 const display=r.i===3&&KicCompare.check(r);
 const grounded=display?.ready&&[display.a.id,display.l.id].includes(focus)&&r.claims.find(t=>t.id===focus&&['limit','actual'].includes(t.key));
 // Never infer a highlight from another metric, an earlier selection or the first
 // number in a shared paragraph. Multi-covenant views use validated offsets only.
 const scoped=!!r.filing?.coverage;
 const marks=scoped?[]:unique([...quotations,...cite.map(c=>c.quote),grounded&&(grounded.quote||quote)].filter(q=>q&&quote.includes(q))).sort((a,b)=>b.length-a.length);
 if(focus==='H5'&&!study&&R.questionType(asked.get(active.id)||active.input.query)==='exception'){
  const relevant=quote.match(/after the consummation of a Specified Acceptable Acquisition.*?end of the Initial Leverage Ratio Increase;/);
  if(relevant)marks.unshift(relevant[0])
 }
 const exact69=scoped&&!context.index68?KicCoverage.mark(active,focus,quote,context.metricIndex):null;
 const target68=h&&(!scoped||context.index68)&&(focus===h.ratio?'4.23:1.00':focus===h.limit?'4.25:1.00':focus===h.next?'4.75:1.00':'');
 if(target68&&quote.includes(target68))marks.unshift(target68);
 let hl=e(quote);if(marks[0]){const a=quote.indexOf(marks[0]);hl=e(quote.slice(0,a))+'<mark>'+e(marks[0])+'</mark>'+e(quote.slice(a+marks[0].length))}
 if(exact69)hl=exact69.html;
 return `${index68(h,focus)}<div class="w-sources"><aside><input id="in-source" type="search" placeholder="문단 번호, 단어, 숫자" aria-label="근거 문단 검색" maxlength="80">
 <div class="w-sourcelist">${r.rows.map((p,j)=>ctrl('source',`<span>${e(p.id)}</span><div><b>${e(title67(p))}</b><small>${e(p.where)}</small></div>`,'s-entry '+(p.id===focus?'selected':''),p.id,'data-idx="'+j+'"')).join('')}</div><p id="no-search" hidden>일치하는 문단이 없습니다.</p></aside>
 <article><div class="w-row"><h3>${e(focus)}　${e(selected.inventory?'직접 제출 자료':selected.full?'분기보고서 본문과 표':title67(selected))}</h3>${dot(orig||library?'SEC EDGAR':active.watch?'문서함 수신':selected.full&&!selected.inventory?'첨부한 분기보고서':r.i===3?'직접 입력':'이 탭의 첨부')}</div>
 <p class="w-over">${typed?'입력 내용':e(selected.file)} · ${e(selected.where)}</p>${orig?'<p class="w-over"><a target="_blank" rel="noreferrer" class="wb link" href="'+e(R.filed[selected.file].index)+'">SEC 제출일 '+e(R.filed[selected.file].filingDate)+' ↗</a>　자료 확인일 '+e(r.cutoff)+'</p>':''}
 ${library&&!h?'<a class="wb link" target="_blank" rel="noopener noreferrer" href="'+e(library.url)+'">SEC 10-Q 전문 ↗</a>':''}
 ${selected.quarantined?tip('지시처럼 보이는 표현이 있어 이 행을 판단 근거에서 제외했습니다.','amber'):''}
 ${supplement71(selected)}
 ${selected.match?tip('공개 자료 '+e(selected.match)+' 문단과 일치합니다. 회사가 보낸 회신이라는 증거는 없습니다.'):''}
 ${exact69?'<p class="focus69">'+e(exact69.caption)+(active.clause69?.supplement||exact69.supplement?'　·　문단 검색으로 찾은 구절입니다. 적용 여부를 확인하세요.':'')+'</p>':''}<blockquote class="w-quote" lang="${/[가-힣]/.test(quote)?'ko':'en'}">${hl}</blockquote>
 ${exact69?.html?.includes('context-number69')?'<small>파란색은 선택한 구절입니다. 초록색은 같은 문장에 있는 금액·비율·기간입니다.</small>':''}
 ${terms68(h,focus,r.filing,exact69)}${related|| (typed?'<small>직접 입력한 문장입니다. 공시나 약정서가 필요하면 조건 바꾸기에서 해당 문서를 추가하세요.</small>':exact69?'':target68&&marks.length?'<small>선택한 항목의 공시 수치를 표시했습니다.</small>':scoped?'<small>원문 문단 전체를 표시했습니다. 해당 계약에 적용할 구절을 확인하세요.</small>':marks.length?'<small>수치 대조 또는 심의관이 인용한 부분을 표시했습니다.</small>':'')}
 <div class="w-keyvals">${bit('약정 검토 분류',hints[0])}${bit('수치 대조 분류',hints[1])}</div>
 ${selected.publicSource&&window.KicSamples.some(t=>t.url===selected.publicSource&&t.name===r.meta.name&&t.day===r.meta.period)?'<a class="wb soft" href="'+e(selected.publicSource)+'" target="_blank" rel="noreferrer">SEC 공시 원문 ↗</a>':''}
 ${orig?`<a class="wb soft" href="${e(orig.source)}" target="_blank" rel="noreferrer">SEC 원문 열기 ↗</a>
 <details><summary>출처와 대조 위치</summary><p>2026. 12. 16 발췌 · 정규화한 본문 ${e(selected.start)}–${e(selected.end)}자</p><div class="w-hash">보관본 SHA-256<code>${e(orig.sha256)}</code></div></details>`:localSources(r)}
 <div class="w-row w-section">${ctrl('source','‹ 이전 문단','link',r.rows[Math.max(idx-1,0)].id,idx===0?'disabled':'')}${ctrl('source','다음 문단 ›','link',r.rows[Math.min(idx+1,r.rows.length-1)].id,idx===r.rows.length-1?'disabled':'')}</div>
 </article></div>`
}
function changeRecipient(select){
 const r=active?.report;
 if(!r?.direct||!['borrower','manager'].includes(select.value))return;
 if(editOf(active).text||el('w-draft')?.value!==letterReport(active).draft||el('w-return')?.value){
  select.value=r.recipient||'borrower';
  return warning('직접 쓴 내용은 그대로 남겨 두었습니다. 요청 대상을 바꾸려면 조건 바꾸기에서 새 검토를 시작하세요.')
 }
 r.recipient=select.value;
 R.refreshText(r);
 if(sharedLetter(active))KicWork.stamp(active,null).recipient=select.value==='manager'?'해외 운용사':'차주';
 el('w-draft').value=letterReport(active).draft;
 changeLog(active,r.recipient==='manager'?'자료 요청 대상 · 외부 운용사':'자료 요청 대상 · 차주 재무 담당자');
 say(r.recipient==='manager'?'운용사가 차주와 확인한 뒤 증빙을 전달하도록 영문을 바꿨습니다.':'차주에게 증빙을 직접 요청하는 문안입니다.')
}
function draftPane(){
 const r=letterReport(active),ed=editOf(active),working=pendingText(active),doc=working?working.text:ed.text||r.draft;
 if(r.form&&!r.items.length&&!ed.text&&!working)return '<section class="w-left"><h3>운용역 원문 대조</h3><p>'+e(r.form.reason)+'</p><p>외부 요청 항목이 없습니다. 원장과 서명 권한, 개정 이력을 확인하세요.</p>'+ctrl('tab','근거 확인 →','primary','review')+'</section>';
 const primary=ed.requests|| (sharedLetter(active)?r.items:r.direct?r.items.filter(x=>x.what===r.direct.request):r.base);
 const more=ed.requests||sharedLetter(active)?[]:r.direct?r.items.filter(x=>x.what!==r.direct.request):r.more;
 const bad=active.receipt&&!active.receipt.checks.sourceAndValue;
 return `<div class="w-split"><div class="w-left">
 ${ed.stale?tip('근거나 기한이 달라져 새 초안을 표시했어요. 이전 수정본은 아래 기록에서 확인하세요.','amber'):''}
 <div class="w-row"><h3>자료 요청서</h3>${dot('외부 발송 안 함','ok')}</div>
 ${bad?tip('AI 답변에 검증되지 않은 항목이 있습니다. 해당 답변은 반영하지 않고 원문 기준의 요청 목록을 만들었습니다.','amber'):''}
 ${ed.reason?tip('<b>운용역 보완 요청</b>　'+e(ed.reason)+'<br>수정본을 남기거나 조건을 바꿔 재검토하세요.','amber'):''}
 ${Device.busy(r.device)?'<p class="w-over kd-preliminary">브라우저가 먼저 만든 초안입니다. 두 심의관이 대조하는 중입니다. 직접 수정하면 문안을 유지합니다.</p>':''}
 <p class="w-over">${ed.text?'운용역 수정본':'검토한 근거와 부족한 증빙으로 구성한 영문 초안'} · ${ed.changes?.filter(x=>!x.reason).length||0}회 수정 · ${ed.changes?.filter(x=>x.reason).length||0}회 보완 요청</p>
 ${r.direct?`<div class="kw-recipient"><label for="w-recipient">요청 대상</label><select id="w-recipient" ${ed.text||ed.reason?'disabled':''}>
 <option value="borrower">차주 재무 담당자</option><option value="manager" ${r.recipient==='manager'?'selected':''}>외부 운용사</option></select>
 <span>${ed.text||ed.reason?'보관한 문안의 요청 대상입니다.':'선택한 상대에 맞춰 영문을 바꿉니다.'}</span></div>`:''}
 ${ReviewStage.change(r,doc)}
 ${KicHistory66.note(active)}<textarea id="w-draft" data-due-line="${e(KicDue.expected(r.draft))}" aria-label="자료 요청 영문 초안" lang="en" rows="14" maxlength="9200">${e(doc)}</textarea>
 <div id="w-sync" class="w-tip" ${working?'':'hidden'}>${working?requestPreview(active,doc):''}</div>
 ${ed.requests&&!working?tip('<b>보관한 요청 '+ed.requests.length+'개</b> · 회신 대조에 반영했습니다.'+(ed.outside?.length?'<p>번호가 없어 제외한 문장 '+ed.outside.map(e).join(' · ')+'</p>':''),ed.outside?.length?'amber':'good'):''}
 ${KicHistory66.controls(active)}<div class="w-actions sp">${ctrl('saveDraft','수정본 보관','primary')}${ctrl('copy','복사','','w-draft')}${window.KicMail?.button('w-draft')||''}${ctrl('docSave','TXT 저장','','w-draft')}${ctrl(r.form?'amend':'replyCurrent',r.form?'확인서 보완':'회신 대조','soft')}</div>
 <label class="w-label" for="w-return">보완 요청 사유</label><input id="w-return" maxlength="300" placeholder="추가 확인이 필요한 근거를 남겨 주세요." value="${e(working?working.reason:ed.reason||'')}">
 <div class="w-actions sp">${ctrl('reject','보완 요청 기록','danger')}${ctrl('amend','근거 수정 후 재검토','soft')}</div>
 ${(ed.changes||[]).map((v,i)=>'<details><summary>'+date(v.time)+' · '+(v.reason?'보완 요청':'수정')+'</summary><p>'+lines(v.reason||v.text)+'</p></details>').join('')}
 </div><aside class="w-aside"><section><h3>${ed.requests?'회신 대조 목록':r.direct?'질문에 따라 요청할 자료':'먼저 필요한 자료'}</h3>${r.direct?'<p class="w-over">'+e(r.direct.question)+'</p>':''}${primary.map(x=>'<div class="w-item">'+e(x.what)+' '+refs(x.refs)+'</div>').join('')}</section>
 <section class="w-mint" ${ed.requests?'hidden':''}><h3>${r.direct?'그 밖에 필요한 자료':'조건을 대조해 추가한 항목'}</h3>${more.map(x=>'<div class="w-item">'+e(x.what)+' '+refs(x.refs)+'</div>').join('')}
 ${r.applied.length?tip('직접 교정한 요청 항목 '+r.applied.length+'개를 적용했습니다.','good'):''}</section>
 ${active.receipt?'<section><h3>AI가 요청한 근거</h3><p>'+e(active.receipt.steps.at(-1).answer.request)+'</p>'+ctrl('tab','답변 비교','wide soft','agents')+'</section>':''}
 ${r.i<3?ctrl('correction','교정 후 재시험','wide soft'):''}
 </aside></div>`
}
function memoPane(){
 const r=currentReport(active),ed=active.book?.loans.length?{}:editOf(active);
 const rs=replyState(active);const text=(r.withdrawn||r.device?.disputed?'검토 보류  '+(r.withdrawn||r.device.message)+'\n이전 검토 기록\n':'')+(ed.requests?r.memo.replace(/^추가 요청 .*$/m,()=> '보관한 요청  '+ed.requests.map(x=>x.what).join(' · ')):r.memo)+(rs.any?'\n회신 대조  '+rs.total+'개 중 '+rs.done+'개 직접 대조. 수치와 진위는 별도 확인이 필요합니다.':'')+(ed.reason?'\n운용역 보완 요청 사유  '+ed.reason:ed.text?'\n운용역이 요청서를 수정했습니다.':'')+(active.receipt?'\n검토 방식  '+tagOf(active.receipt)+' · '+date(active.when):'\n'+(r.device?.result?(hosted?'Claude 독립 검토와 상호 검증':'기기 모델의 독립 검토와 상호 검증'):'문단 분류와 규칙 검산')+' · '+date(active.when));
 return `<div class="w-split"><div class="w-left"><h3>내부 검토 메모</h3><p class="w-over">현재 작업의 수치, 가정과 요청 근거가 담깁니다.</p>
 <textarea aria-label="내부 검토 메모" id="w-memo" rows="15" readonly>${e(text)}</textarea>
 <div class="w-actions sp">${ctrl('exportReport','검토서 저장','primary')}${ctrl('copy','메모 복사','','w-memo')}${ctrl('docSave','TXT 저장','','w-memo')}${ctrl('receipt','JSON 저장')}</div>
 <p class="w-over">검토서에는 근거표, 판단을 멈춘 기록, 미발송 요청서와 선택한 원문이 담깁니다. 저장한 HTML을 브라우저로 열어 인쇄할 수 있습니다. 첨부한 자료와 수기 대조한 내용도 함께 저장됩니다.</p>
 </div><aside class="w-aside"><section><h3>검토 기준</h3><p>${e(r.meta.name)}<br>${e(r.meta.period)}<br>${e(r.form?.metric||R.metric(r.i))}</p>${dot('준수 여부 미확정','warn')}</section><section><h3>원문으로 돌아가기</h3>
 ${refs(r.direct?.refs||r.cross[0].verified.map(x=>x.id))}${ctrl('tab','요청서 확인','wide soft','draft')}${ctrl(r.form?'amend':'replyCurrent',r.form?'확인서 보완':'회신 대조','wide')}</section></aside></div>`
}


const choices=[['지난 분기보다 한도 여유가 왜 줄었나요?','인수 예외 적용 시 한도는 몇 배인가요?','외부 운용사에 물을 질문 세 가지를 우선순위대로 정리해 주세요.','H1 문단 빼고 검토해 줘','EBITDA가 1% 줄면?','가산액 증빙을 요청해 줘'],['N2 빼고 검토해 줘','확인서 서명 요건 검토','제출 기록을 요청해 줘'],['B1 빼고 검토해 줘','비용 분류 조항 대조','회신 요청서 작성']];
const directTasks=[
 ['한도 비교','보고 비율이 약정 한도와 얼마나 차이 나는지 확인해 주세요.','review'],
 ['원문 확인','비율과 한도의 원문 근거를 찾아 주세요.','sources'],
 ['자료 요청서','검산에 필요한 증빙을 요청하는 초안을 작성해 주세요.','draft'],
 ['검토 메모','확인한 수치와 판단을 보류한 이유를 검토 메모로 정리해 주세요.','memo']
];
function primaryView(input){
 if(R.questionType(input.query)&&!directTasks.some(t=>t[1]===input.query))return 'review';
 if(input.i!==3)return 'review';
 const q=(input.query||'').trim();
 const preset=directTasks.find(([,query])=>query===q);
 if(preset)return preset[2];
 if(/(?:메모|보고용|보고서로)/.test(q))return 'memo';
 if(/(?:요청서|요청 문안|요청 초안|초안|요청하는 글)/.test(q))return 'draft';
 if(/(?:원문 근거|원문 확인|근거 문장|근거 위치|원문 위치|근거 찾|근거를 찾)/.test(q))return 'sources';
 return 'review'
}
function markTask(){
 const q=el('w-query')?.value.trim()||'';
 for(const button of all('.w-askbox [data-w=example]',dialog)){
  const on=q===button.dataset.v;
  button.classList.toggle('on',on);button.setAttribute('aria-pressed',String(on))
 }
}

function standardPanel(s,open=false){
 const fields=[['id','계약 번호','text'],['effective','약정 효력일','date'],['signer','등록된 서명자 표기','text'],['title','직함 표기 · 선택','text'],['received','수령일 · 선택','date']];
 const vals={secured:'담보부 레버리지',net:'순레버리지',cap:'총자본 대비 부채'};
 return `<details class="w-std" id="w-standard" ${open?'open':''}><summary>약정서와 준수확인서 따로 대조하기</summary>
 ${flow?.unpaired66?`<div class="match66"><b>원문에서 읽은 값입니다</b><p>등록 원장과 다른 항목은 아래에서 수정하세요.</p><label><input id="confirm66" type="checkbox"> 계약 번호와 효력일, 등록 서명자를 원장과 대조했습니다.</label><button type="button" data-w="unpair66">원래 자료로 돌아가기</button></div>`:''}
 <p>표준 양식에 적힌 계약 번호, 측정일과 서명자 표기를 등록값과 대조합니다. 승인된 공개 자료만 사용하세요.</p>
 <div class="w-stdgrid"><label>상한형 지표<select id="reg-metric">${Object.entries(vals).map(([k,v])=>'<option value="'+k+'" '+(s.metric===k?'selected':'')+'>'+e(v)+'</option>').join('')}</select></label>
 ${fields.map(([k,t,typ])=>`<label>${e(t)}<input id="reg-${k}" type="${typ}" maxlength="92" value="${e(s[k]||'')}"></label>`).join('')}</div>
 <label class="w-label" for="reg-contract">약정서 원문</label><textarea id="reg-contract" rows="5" maxlength="24000" placeholder="Borrower: …&#10;Facility ID: …&#10;Effective date: YYYY-MM-DD&#10;Consolidated Secured Leverage Ratio shall not exceed …x.">${e(s.contract||'')}</textarea>
 <label class="w-label" for="reg-certificate">준수확인서 원문</label><textarea id="reg-certificate" rows="6" maxlength="24000" placeholder="Borrower: …&#10;Facility ID: …&#10;As of YYYY-MM-DD&#10;Consolidated Secured Leverage Ratio Actual: …x&#10;By: /s/ …">${e(s.certificate||'')}</textarea>
 <p>약정서와 준수확인서를 각각 아래 양식으로 대조합니다. 위의 자료 입력란과 첨부는 비워 두세요.</p>
 </details>`
}
function useStandard(){
 if(!el('reg-contract'))return null;
 const data=Object.fromEntries(['id','effective','signer','title','received','metric','contract','certificate'].map(k=>[k,el('reg-'+k).value]));
 return data.contract.trim()||data.certificate.trim()?data:null
}
function openLines(r){
 const f=r.form;if(!f)return '';
 return `<section class="w-openlines"><div class="w-row"><h3>약정과 확인서의 기재 대조</h3>${dot((f.rows.length-f.open.filter(q=>q.id).length)+' / '+f.rows.length+'행 인식')}</div>
 <p class="w-over">${e(f.metric)}　·　${e(f.reason)}</p>
 ${f.open.map(item=>`<div class="w-item">${item.id?chip(item.id):dot('누락','warn')}<b>${e(item.tag)}</b>
 ${item.id?'<blockquote>'+e(f.rows.find(x=>x.id===item.id)?.text)+'</blockquote>':''}</div>`).join('')}
 <details><summary>두 문서에서 읽은 행 보기</summary>${f.rows.map(x=>'<div class="w-item">'+chip(x.id)+' '+e(x.file)+' '+e(x.where)+'<p>'+e(x.text)+'</p></div>').join('')}</details>
 </section>`
}


// 신규 안건은 문장·첨부와 함께 이 페이지의 메모리에만 둔다.
const samplePeriod=R.quarterMargins(D.passages)?.[1];
const sampleCase=samplePeriod&&{
 name:D.cases[0].name,date:D.cases[0].period,unit:'배',
 value:R.digits(samplePeriod.ratio/100)+'배',limit:R.digits(samplePeriod.limit/100)+'배'
};
const sampleText=sampleCase?[sampleCase.name+' | '+sampleCase.date,'보고 비율 '+sampleCase.value,'약정 한도 '+sampleCase.limit].join('\n'):'';
function initialForm(i,opts={}){
 const data=opts.extra||[],pasted=i===3?data.filter(row=>row.file==='붙여넣은 원문'):[];
 const uploads=pasted.length?data.filter(row=>row.file!=='붙여넣은 원문'):data;
 const grouped=new Map();
 for(const row of uploads){
  const label=row.file||'이전 검토의 추가 자료';
  if(!grouped.has(label))grouped.set(label,{file:label,rows:[],notes:opts.notes||[],rawSource61:row.full?opts.rawSource61:undefined});
  grouped.get(label).rows.push(row)
 }
 const raw=pasted.reduce((res,r)=>{
  if(res.length&&/^.+행 · /.test(r.where||''))res[res.length-1]+=r.text;
  else res.push(r.text);return res
 },[]).join('\n');
 return {i,sourceCase:opts.sourceCase,pre61:opts.pre61,as61:opts.as61,received61:opts.received61,useDevice:opts.useDevice,cutoff:opts.cutoff||R.snapshot,standard:opts.standard||null,query:opts.query||'',omit:[...(opts.omit||[])],parent:opts.parent,folder:opts.folder||'',name:opts.name||'',period:opts.period||'',unit:opts.unit||'배',
  files:Array.from(grouped.values()),controller:new AbortController(),text:raw,loading:false,requireExtra:opts.requireExtra,reason:opts.reason||'',auto:{},locked:new Set(opts.name?['name','period','unit']:[]),sample:false};
}
let formAlternates=new Map();
function prepare(i,opts={}){
 if(Session.info.reviewAccess==='archive'){
  const detail=Session.info.recordedOnly?'새 공시를 검토하려면 실시간 실행판을 여세요. Windows에서는 START.cmd를 실행하고 운영자 창에서 Claude 전용 키를 입력하세요.':'새 공시를 검토하려면 심사용 주소로 접속하세요.';
  return show('recorded70','저장된 검토 전용','공개 자료 · 추가 호출 없음',
   '<section class="arch-note70"><h3>약정 한도표를 받은 뒤 무엇이 달라질까요?</h3><p>NRP의 기존 요청서와 보완 후 요청서를 비교할 수 있습니다.</p>'+ctrl('archive70','회신 검토 체험','primary')+'<p>'+e(detail)+'</p></section>')
 }
 if(flow?.loading)flow.controller.abort();
 formAlternates=new Map();
 flow=initialForm(i,opts);
 renderForm(opts.error||'');
 if(opts.files)readFiles(opts.files);
 else if(opts.full68)loadHain68()

}
function switchForm(i){
 if(!flow||i===(flow.sourceCase??flow.i)||![0,1,2,3].includes(i))return;
 if(flow.loading){el('w-company').value=String(flow.sourceCase??flow.i);return}
 stashForm();
 formAlternates.set(flow.sourceCase??flow.i,flow);
 flow=formAlternates.get(i)||(hosted&&i<3?initialForm(3,serverSource(i)):initialForm(i));
 renderForm();
 if(hosted&&i===0&&!flow.files.length&&!flow.text)loadHain68()
}
async function loadHain68(){
 const target=flow;
 if(!target||target.loading)return;
 target.loading=true;el('w-submit').disabled=true;el('w-company').disabled=true;el('w-file').disabled=true;el('w-text').readOnly=true;
 el('w-progress').textContent='Hain 10-Q 원본 확인 중';
 try{
  const file=await SecDesk.original(KicLibrary.find(x=>x.id==='H'));
  if(flow!==target||view!=='prepare')return;
  target.loading=false;await readFiles([file])
 }catch{
  if(flow===target&&view==='prepare'){target.loading=false;renderForm('Hain 10-Q를 확인하지 못했습니다. SEC 원본 HTML을 첨부하세요.')}
 }
}
function collectSuggestedFields(){
 const src=[el('w-text').value,...flow.files.map(f=>f.rows.map(x=>x.text).join('\n'))].filter(t=>t.trim());
 const values={name:'',period:'',unit:'배'};
 // 전체 원문은 검토 시작 시 검증한다. 짧고 명확한 머리글만 자동으로 옮긴다.
 if(src.length&&src.every(x=>x.length<=24000)){
  const names=[],units=[],dates=[];
  for(const text of src){
   const first=text.trim().split(/\r?\n/,1)[0].trim();
   const pub=D.cases.findIndex(c=>first==='SEC EDGAR | '+c.name+' | '+c.period);
   if(pub>=0){names.push(D.cases[pub].name);dates.push(D.cases[pub].period);units.push(R.units[pub]);continue}
   const header=first.match(/^(?:회사명\s*[:：]\s*)?([^|<>]{1,72}?)\s*[|｜]\s*(?:기준일\s*[:：]?\s*)?(20\d\d[-./]\s?\d\d?[-./]\s?\d\d?)\s*$/u);
   const label=first.match(/^(?:회사명|차주|borrower|company)\s*[:：]\s*([^|<>]{1,72})$/iu);
   const name=(header||label)?.[1].trim();
   if(name&&/[\p{L}]/u.test(name))names.push(name);
   const days=R.dateList(text);
   if(days.length===1&&Number.isFinite(Date.parse(days[0]))&&new Date(days[0]).toISOString().slice(0,10)===days[0])dates.push(days[0]);
   for(const hit of text.matchAll(/(?:보고\s*비율|기재\s*비율|공시\s*비율|당기\s*비율|약정\s*한도|기본\s*한도|상한|limit|reported ratio|actual ratio)\s*[:：=]?\s*\d+(?:\.\d+)?\s*(배|x\b|%|×)/gi))units.push(hit[1]==='%'?'%':'배');
  }
  if(names.length===src.length&&unique(names).length===1)values.name=names[0];
  if(dates.length===src.length&&unique(dates).length===1)values.period=dates[0];
  if(unique(units).length===1)values.unit=units[0];
 }
 for(const k of ['name','period','unit']){
  if(flow.locked.has(k))continue;
  const box=el('w-'+k);if(!box)continue;
  if(!box.value||box.value===flow.auto[k]||k==='unit'){
   box.value=values[k];flow.auto[k]=values[k]
  }
 }
}
function intakeHint(update=false){
 if(!flow||view!=='prepare'||flow.i!==3||!el('w-text'))return;
 if(update)collectSuggestedFields();
 const doc=el('w-text').value,filled=!!doc.trim()||flow.files.length>0,hasName=!!el('w-name').value.trim(),hasDate=!!el('w-period').value;
 el('sec-pick')?.syncSelection?.();const manual=!!useStandard(),sample=el('w-sample'),status=el('w-input-tip');
 if(sample){
  sample.dataset.reset='0';
  sample.disabled=flow.loading||manual||filled||hasName||hasDate||el('w-unit').value!=='배';
 }
 if(status){
  status.textContent=manual?'약정서와 준수확인서의 계약 번호와 서명자를 대조합니다.':!filled?'회사명과 날짜를 예시처럼 쓰면 아래 칸에 자동으로 채워집니다.':
   !hasName&&!hasDate?'아래에 회사명과 비율 기준일을 입력하세요.':!hasName?'아래에 원문에 적힌 회사명을 입력하세요.':!hasDate?'아래에서 보고 비율의 기준일을 선택하세요.':
   '원문과 회사명, 기준일, 단위가 같은지 확인하세요.';
  status.dataset.state=filled&&hasName&&hasDate?'ready':''
 }
 KicIntake66.hint(flow,manual);
 const blocked=flow.loading||manual||filled||hasName||hasDate;
 for(const b of all('[data-w="rec66"]',dialog))b.disabled=blocked;
 if(flow.unpaired66&&el('w-status')&&!manual)el('w-status').textContent='두 원문을 확인하거나 원래 자료로 돌아가세요.';
}
async function useSample(){
 const button=el('w-sample'),select=el('sec-pick');
 if(!button||button.disabled||!select||select.disabled||flow.i!==3||flow.loading)return;
 const item=window.KicLibrary.find(x=>x.id==='H');
 if(!item)return warning('Hain 공시 전문을 찾을 수 없습니다. SEC 원본 HTML을 첨부하세요.');
 select.value='fullH';
 return select.oninput()
}
function formProblem(id,message){
 const target=el(id);
 if(!target)return warning(message);
 target.setAttribute('aria-invalid','true');
 target.setAttribute('aria-errormessage','w-status');
 el('w-status').textContent=message;layOutSentences(dialog,'#w-status');
 target.scrollIntoView({block:'center'});target.focus({preventScroll:true})
}
function previewDate(){
 if(!el('w-cutoff'))return;
 const date=el('w-cutoff').value;
 let skipped=0;
 const pairs=R.idset(flow.i);
 for(const b of all('[data-pass]',dialog)){
  const p=pairs.find(q=>q.id===b.value);if(!p)continue;
  const locked=R.filed[p.file].filingDate>date;
  b.closest('label').classList.toggle('w-later',locked);b.disabled=locked;
  if(locked)skipped++;
  b.closest('label').title='SEC 제출 '+R.filed[p.file].filingDate
 }
 el('w-when-rule').textContent=skipped?date+' 뒤에 공개된 '+skipped+'개 문단을 자동 제외합니다.':'측정일은 '+D.cases[flow.i].period+'입니다. 자료 확인일까지 제출된 원문만 씁니다.'
}
function stashForm(){
 if(!flow||view!=='prepare')return;
 flow.cutoff=el('w-cutoff')?.value||R.snapshot;flow.query=el('w-query')?.value||'';flow.text=el('w-text')?.value||'';
 flow.omit=all('input[data-pass]',dialog).filter(x=>!x.checked).map(x=>x.value);
 if(flow.i===3){flow.as61=el('pr-asof')?.value;flow.received61=el('pr-received')?.value;flow.name=el('w-name').value;flow.period=el('w-period').value;flow.unit=el('w-unit').value;flow.standard=useStandard();flow.useDevice=!!el('w-device')?.checked;flow.keepBook=!!el('keep-file58')?.checked}
}
let checking70=null;
function capacity70(){
 if(!Session.metered?.())return;
 const count=Session.info.remaining,limit=Session.info.publicLimit,unknown=Session.stale,none=!unknown&&count===0;
 service.remaining=count;
 const header=unknown?'시연 한도 확인 필요':none?'오늘 일반 시연 한도 소진':'오늘 일반 시연 '+count+' / '+limit+'건 남음';
 const tools=ctrl('capacity70','다시 확인','link')+ctrl('archive70','저장된 검토 보기','link');
 for(const area of [el('limit70'),el('available70')].filter(Boolean)){
  const short=area.id==='limit70';
  area.dataset.empty=String(none||unknown);
  const sub=unknown?'접수 전 한도를 다시 확인하세요.':none?'한국 시간 오전 9시에 다시 열립니다.':'전체 이용자가 함께 사용합니다. 공시와 추가 자료는 각각 한 건입니다.';
  const markup='<b>'+e(header)+'</b>'+(!short?'<small>'+e(sub)+'</small>':'')+
   (none||unknown?'<div>'+tools+'</div>':'');
  if(area.innerHTML!==markup)area.innerHTML=markup
 }
 const go=el('w-submit'),check=el('w-device');
 if(go&&el('available70')){
  const allow=check&&!check.checked&&!flow?.files?.some(f=>f.rows[0]?.full);
  go.disabled=!!(flow?.loading||checking70||((none||unknown)&&!allow));
  go.setAttribute('aria-describedby','available70')
 }
}
window.addEventListener('kic-capacity',capacity70);
async function checkAndSubmit70(){
 if(checking70||!flow||flow.loading)return;
 const storage=!!el('keep-file58')?.checked,meter=!!(Session.metered?.()&&flow.i===3&&el('w-device')?.checked);
 if(!storage&&!meter)return submitForm();
 const target=flow,button=el('w-submit'),notice=el('w-progress'),hint=notice?.textContent;
 checking70=target;capacity70();
 if(button)button.disabled=true;
 try{
  if(meter)await Session.available();
  if(storage){
   if(target!==flow||button!==el('w-submit')||!dialog.open||view!=='prepare'||flow.loading)return;
   if(notice)notice.textContent='기기 보관 가능 여부를 확인합니다.';
   await window.KicWorkbook.prepare();
   if(el('keep-file58')?.checked!==true)return
  }else if(el('keep-file58')?.checked)return;
  if(target===flow&&button===el('w-submit')&&dialog.open&&view==='prepare'&&!flow.loading)submitForm()
 }catch(ex){if(target===flow&&view==='prepare')warning(ex.message)}
 finally{checking70=null;if(notice)notice.textContent=hint;if(button&&button===el('w-submit')&&!flow?.loading)button.disabled=false;capacity70()}
}
function renderForm(error=''){
 const i=flow.i,isNew=i===3;
 const types='.txt,.md,.csv,.htm,.html,.pdf,.png,.jpg,.jpeg,.eml,.json';
 const opts=[...D.cases.map(x=>x.name),'새 안건 · 직접 입력'];
 const head=flow.parent?'자료 보완과 재검토':'새 검토 맡기기';
 const selection=R.idset(i).map(p=>`<label class="w-check"><input type="checkbox" data-pass value="${p.id}" ${flow.omit.includes(p.id)?'':'checked'}><span>${p.id}</span><div>${e(p.label)}<small>${e(p.where)}</small></div></label>`).join('');
 const source=`<div class="w-target"><label class="w-label" for="w-company">검토할 안건</label>
 <select id="w-company">${[3,0,1,2].map(j=>'<option value="'+j+'" '+((flow.sourceCase??i)===j?'selected':'')+'>'+e(opts[j])+'</option>').join('')}</select></div>`;
 const query=`<div class="w-askbox"><div class="w-row"><label for="w-query" class="w-label">심의관에게 맡길 일 <small>선택</small></label>
 <div class="w-actions">${isNew?directTasks.map(([label,t])=>ctrl('example',e(label),'chip',t,'aria-pressed="false"')).join(''):choices[i].map(t=>ctrl('example',e(t),'chip',t)).join('')}</div></div>
 <textarea id="w-query" rows="2" maxlength="640" placeholder="${isNew?'비워 두면 보고 비율을 약정 한도와 비교하고 필요한 증빙을 정리합니다.':'확인할 조건이나 요청할 자료를 적어 주세요.'}">${e(flow.query)}</textarea></div>`;
 const drop=`<label class="w-drop" id="w-drop"><input type="file" id="w-file" accept="${types}" multiple aria-label="자료 파일 선택"><b>＋ 파일 선택 또는 여기에 놓기</b><small>SEC 10-Q 원본 HTML 한 건과 약정서, 회신을 함께 넣을 수 있습니다.　PDF · 이미지 · 텍스트 · EML · JSON도 지원해요.　16MB 이하</small></label>
 <div id="attached">${flow.files.map((d,n)=>`<div class="w-row w-file"><div>${e(d.file)}<small>${d.rows[0]?.full?"10-Q 본문·표 전체 · ":""}${d.rows.length}행　${e(d.notes?.join(' '))}</small></div>${ctrl('unpick','제외','link',n)}</div>`).join('')}</div>`;
 const fullDoc=flow.files.find(f=>f.rows[0]?.full);
 const text=`<div class="w-row w-dochead"><label class="w-label" for="w-text">${isNew?'검토할 자료':'원문 붙여넣기'}</label>
 ${!fullDoc&&isNew&&flow.sourceCase==null&&sampleCase?ctrl('sample','Hain 공시 전문 넣기','link','','id="w-sample"'):''}</div>
 ${isNew&&flow.sourceCase==null&&!flow.parent?window.SecDesk.menu():''}<textarea id="w-text" ${fullDoc?'hidden readonly style="display:none"':''} maxlength="600000" rows="4" ${isNew?'aria-describedby="w-input-tip"':''} placeholder="${isNew?'회사명 | 2025-03-31&#10;보고 비율 4.23배&#10;약정 한도 4.25배':'기존 자료와 대조할 원문을 붙여 넣으세요.'}">${e(flow.text)}</textarea>`;
 const caution=flow.reason?tip('<b>운용역 보완 요청 사유</b><br>'+e(flow.reason),'amber'):'';
 const deviceOption=Device.ready?`<label class="kd-toggle"><input id="w-device" type="checkbox" ${flow.useDevice===false?'':'checked'}><span><b>${engineLabel}로 상호 검증</b><small>${hosted?'공개 자료만 넣으세요. 질문과 검토 업무, 회사명, 기준일, 문서 본문을 Anthropic에 전송합니다.<br>같은 계약의 추가 자료는 해당 공시의 근거와 함께 전송합니다.':'같은 원문을 따로 읽고 서로의 근거를 대조합니다. 외부로 보내지 않습니다.'}</small></span></label>`:'<p class="kd-unavailable">이 환경에서는 원문과 수치만 대조합니다. 기기 AI는 사용할 수 없습니다.</p>';
 const direct=`${!fullDoc&&flow.sourceCase==null&&!flow.parent&&!flow.unpaired66?KicIntake66.recommendations():''}<section id="case66" class="match66" hidden aria-live="polite"></section><div class="w-direct-source">${text}${drop}</div>
 <p id="w-input-tip" aria-live="polite"></p>${!fullDoc&&!flow.unpaired66?'<details class="help66"><summary>같은 약정의 이전 분기와 비교하려면</summary>기준일별로 한 건씩 검토하세요. 회사명과 단위가 같고 다음 두 줄이 원문에 있으면 이 탭에서 추이를 연결합니다.<br>계약 번호: LN-041<br>지표: 담보부 레버리지</details>':''}
 ${flow.pre61?`<div class="pr-origin">${KicPractice.preLink(flow.pre61)} ${ctrl('detach-pre','이전 검토와 분리','link')}</div>`:''}
 <div class="w-fields">
 <label>회사명<input id="w-name" value="${e(flow.name)}" maxlength="72" placeholder="원문과 같은 이름" autocomplete="off" required></label>
 <label>비율 기준일<input type="date" id="w-period" value="${e(flow.period)}" required></label>
 <label>비율 단위<select id="w-unit"><option value="배">배수 (×)</option><option ${flow.unit==='%'?'selected':''}>%</option></select></label></div>
 ${hosted&&Session.info.hiring?KicPractice.dates(flow):''}${query}${hosted?'':deviceOption}${standardPanel(flow.standard||{},!!flow.standard)}`;
 const preset=isNew?'':`<div class="w-when"><label for="w-cutoff">자료 확인일</label><input id="w-cutoff" type="date" max="${R.snapshot}" value="${e(flow.cutoff)}">${ctrl('when','분기 말 당시','link',D.cases[i].period)}${ctrl('when','전체 자료','link',R.snapshot)}</div>
 <small id="w-when-rule">확인일까지 SEC에 제출된 원문만 씁니다.</small>
 ${query}
 <div class="w-row w-section"><h3>추가 자료</h3><small>공개 자료만 사용하세요</small></div>
 ${drop}${text}`;
 const origin=flow.sourceCase!=null&&flow.text?(()=>{try{return R.analyze({i:3,extra:R.asRows(flow.text),name:flow.name,period:flow.period,unit:flow.unit,cutoff:flow.cutoff})}catch{return null}})():null;
 const example=origin?'<section class="w-example-card"><div class="w-sampletag">'+e(origin.meta.name)+' · '+e(origin.meta.period)+'</div><h3>'+e(origin.factsLine)+'</h3><p>'+e(origin.reason)+'</p><small>자료 확인일 '+e(origin.cutoff)+'<br>선택한 공시와 약정 원문을 그대로 대조합니다.</small></section>':sampleCase?`<section class="w-example-card"><div class="w-sampletag"><i></i>Hain Celestial · 입력 예시</div>
 <h3>수치만 간단히 비교할 때</h3>
 <pre>${e(sampleText)}</pre>
 <small>위 세 줄로는 입력한 비율만 비교합니다. 다른 약정도 확인하려면 ‘Hain 공시 전문 넣기’를 선택하세요.</small></section>`:'';
 const directions=`<section class="w-writing"><h3>어떤 자료가 필요한가요?</h3>
 <div><b>계약별 약정을 모두 검토하려면</b><p>10-Q 본문과 표를 넣거나, 계약명과 지표별 조건이 있는 원문을 붙여 넣으세요. 이자보상비율 등 하한도 따로 확인합니다.</p></div>
 <div><b>원래 금액으로 검산하려면</b><p>같은 자료에 분자와 분모를 적고, 금액 단위를 맞춰 주세요.</p></div>
 <div><b>문서를 여러 개 넣을 때</b><p>10-Q 한 건에 약정서와 회신을 함께 넣을 수 있습니다. 적용 대상이 불분명하면 계약을 직접 선택하세요.</p></div></section>`;
 const pick=`<section><div class="w-row"><h3>검토할 공개 문단</h3>${ctrl('all-on','모두 선택','link')}</div>
 <p>문단을 선택 해제하면 해당 근거가 없을 때 판단과 요청서가 어떻게 달라지는지 볼 수 있습니다.</p><div class="w-pick">${selection}</div></section>
 <section class="w-livesec"><h3>이 탭에서 먼저 검토합니다</h3><p>첨부 자료와 지시문은 외부 AI로 보내지 않습니다.</p>${service.live?'<small>검토를 마친 뒤 공개 문단만 AI에 추가로 맡길 수 있습니다.</small>':''}</section>`;
 const form=`<div class="w-body"><div class="w-split formgrid"><div class="w-left">
 <div class="source70">${source}${isNew&&Session.metered?.()?'<aside class="allow70" id="available70" role="status"></aside>':''}</div>${caution}${isNew?direct:preset}${fullDoc&&hosted?Follow.consent('keep-file58',flow.keepBook):''}
 </div><aside class="w-aside"> ${fullDoc?'<section class="w-example-card"><div class="w-sampletag">SEC 10-Q · '+fullDoc.rows.length+'행</div><h3>'+e(flow.name||'공시 표지 확인')+'</h3><p>'+e(flow.period||'기준일을 입력하세요.')+'</p></section><section class="w-writing"><h3>두 심의관이 확인할 내용</h3><div><b>약정 조건</b><p>차주와 계약별로 적용 기간, 변경과 면제 조건을 확인합니다.</p></div><div><b>보고 수치</b><p>레버리지 상한과 이자보상비율 하한 등 각 지표를 따로 대조합니다.</p></div><div><b>검토 범위</b><p>본문과 표를 읽고, 자료 제출과 차입 제한 등은 검토 기록에 분류합니다.<br>그림 속 글자와 별도 첨부 계약서는 포함되지 않습니다.</p></div></section>':isNew?example+(origin?'<section class="w-writing"><h3>대조할 근거</h3>'+origin.rows.filter(t=>!t.id.startsWith('U')).map(t=>'<div><b>'+e(t.id)+' · '+e(t.where)+'</b><p>'+e(t.label)+'</p></div>').join('')+'</section>':directions):pick}</aside></div></div>
 <footer class="w-foot">${isNew&&hosted?deviceOption:''}<small id="w-progress" role="status">${flow.loading?'파일을 읽고 있습니다.':isNew&&hosted?'':isNew?'이 기기에서만 검토합니다. 따로 보관하지 않으면 새로고침할 때 직접 넣은 자료와 결과가 사라집니다.':'첨부와 붙여넣은 원문은 새로고침하면 사라집니다.'}</small>${ctrl('submit','검토 시작　→','primary','','id="w-submit"'+(flow.loading?' disabled':''))}</footer>`;
 show('prepare',head,isNew?'공개 자료만 사용하세요':'약정 사후관리 · '+nameOf(i),form,isNew?'':nav('수신 시험','setup'),isNew?'form direct':'form');
 if(isNew){
  if(Session.metered?.()){capacity70();Session.capacity()}
  window.SecDesk.bind(()=>{flow.auto={};flow.locked.clear();flow.sample=false;intakeHint(false)},readFiles);intakeHint(true);markTask();
  if(!error&&!flow.standard&&!flow.files.length&&window.innerWidth>840)el('w-text').focus({preventScroll:true})
 }else{previewDate();layOutSentences(dialog,'#w-when-rule')}
 if(error)warning(error);
}
async function readFiles(list){
 if(!flow||flow.loading)return;
 const target=flow,files=Array.from(list);if(!files.length)return;
 stashForm();
 if(files.length+flow.files.length>6)return warning('한 번에 여섯 개 이하로 넣어 주세요.');
 target.loading=true;el('w-submit').disabled=true;el('w-file').disabled=true;el('w-company').disabled=true;intakeHint();
 const update=s=>{if(target===flow&&el('w-progress'))el('w-progress').textContent=s};
 const buffer=[];
 try{
  for(const f of files){
   update(f.name+' · 본문 확인 중');
   const data=await F.fileRows(f,target.controller.signal,update);
   if(target!==flow||view!=='prepare')return;
   buffer.push(data)
  }
  const all=target.files.concat(buffer);
  const originals=all.filter(f=>f.rows[0]?.full);
  if(originals.length>1||originals.length&&target.i!==3)throw Error('한 안건에는 공시 전문 한 건과 관련 자료를 넣어 주세요.');
  if(originals.length)for(const extra of all.filter(f=>!f.rows[0]?.full))await KicDocket.documentInfo(extra);
  if(!all.some(f=>f.rows[0]?.full)&&target.files.concat(buffer).flatMap(x=>x.rows).length>4400)throw Error('필요한 문단만 넣어 주세요. 총 4,400행까지 읽습니다.');
  stashForm();
  if(originals.length){
   target.name=target.name||originals[0].company||'';target.period=target.period||originals[0].day||'';target.unit='배';
  }
  target.files.push(...buffer);target.loading=false;renderForm();
  if(el('case66')&&!el('case66').hidden)el('case66').scrollIntoView({block:'center'});else el('attached').scrollIntoView({block:'nearest'});
 }catch(x){if(target===flow&&view==='prepare'){stashForm();target.loading=false;renderForm(x.message)}}
}
function pair66(){
 stashForm();
 if(!flow.standard&&KicIntake66.transfer(flow)){
  renderForm();el('w-standard').scrollIntoView({block:'start'});el('reg-id').focus({preventScroll:true})
 }
}
function submitForm(){
 stashForm();if(flow.loading)return;
 try{
  const i=flow.i;
  if(flow.unpaired66&&(!flow.standard||!el('confirm66')?.checked)){el('w-standard').open=true;return formProblem('confirm66','원문에서 옮긴 값을 등록 원장과 대조하세요.')}
  if(i===3&&!flow.standard&&KicIntake66.inspect(flow)){
   const q=KicIntake66.inspect(flow);
   if(q.issues.length)return formProblem('w-text',q.issues.join(' '));
   return pair66()
  }
  const original=flow.files.find(d=>d.rows[0]?.full);
  const companions=original?flow.files.filter(d=>d!==original):[];
  let extra=original?original.rows.slice():flow.files.flatMap(d=>d.rows);
  if(flow.text.trim()){
   const multi=i===3&&!flow.standard&&!original&&flow.sourceCase==null&&!flow.parent&&hosted&&flow.useDevice!==false&&KicCoverage.multi([{text:flow.text}]);
   extra=extra.concat(R.asRows(flow.text,'붙여넣은 원문',multi))
  }
  if(extra.some(x=>x.full)&&(flow.text.trim()||flow.files.filter(f=>f.rows[0]?.full).length!==1))return formProblem('w-text','10-Q는 한 건씩 첨부하고 요청 사항은 심의관에게 맡길 일에 적어 주세요.');
  if(i===3&&!flow.standard&&!extra.length)return formProblem('w-text','원문을 붙여 넣거나 파일을 선택하세요. 처음이라면 ‘Hain 공시 전문 넣기’로 시작해 보세요.');
  if(i===3&&!flow.name.trim())return formProblem('w-name','자료에 적힌 회사명을 입력하세요.');
  if(flow.pre61&&flow.pre61.issuer!==flow.name.trim())return formProblem('w-name','이전 검토의 차주와 달라요. 다른 회사라면 이전 검토와 분리해 주세요.');
  if(i===3&&!flow.period)return formProblem('w-period','비율을 측정한 날짜를 선택하세요.');
  if(flow.standard&&extra.length)return formProblem('reg-contract','두 문서를 따로 대조하려면 위의 붙여넣기 칸과 첨부를 비워 주세요.');
  if(!flow.standard&&flow.requireExtra&&!extra.length)throw Error('검토할 자료를 넣어 주세요.');
  if(new Set(flow.files.map(d=>d.file)).size!==flow.files.length)throw Error('같은 파일명이 있습니다. 이름을 구분하거나 한 번에 하나씩 넣어 주세요.');
  if(i===3&&!flow.standard&&!original&&flow.sourceCase==null&&!flow.parent&&hosted&&flow.useDevice!==false&&!R.publicMatch(extra)&&KicCoverage.multi(extra)){
   extra=extra.map(x=>({...x,full:true,inventory:true}))
  }
  const info={...inputs(i),sourceCase:flow.sourceCase??R.publicMatch(extra)?.i,useDevice:flow.useDevice,query:flow.query.trim(),omit:flow.omit,extra,notes:unique(flow.files.flatMap(x=>x.notes||[])),name:flow.name.trim(),period:flow.period,unit:flow.unit,standard:flow.standard,cutoff:flow.cutoff,pre61:flow.pre61,rawSource61:original?.rawSource61,as61:flow.as61,received61:flow.received61||flow.standard?.received||''};
  const entry=runNow(info,extra.length||flow.standard?'file':'local',{parent:flow.parent,operatorNote:flow.reason,companions,keepBook:!!flow.keepBook,startTab:primaryView(info)});
  if(entry){flow=null;formAlternates.clear()}
 }catch(x){warning(x.message)}
}
function teamPage(i=caseIndex(),key=nextKey(i),old=false){
 if(hosted&&Session.info.hiring&&!old&&!study)return KicPractice.open('team',dialog.open&&active?.report?active:currentRun(i));
 if(i===3){say('이 안건의 배정은 검토 결과에서 확인하세요.');return}
 const sum=S.summary,rec=S.data[key],model=rec.plan;
 const methods=['single','fixed','adaptive'];
 const base=rec.omit.length?key.split('_')[0]+'_blind':key.split('_')[0];
 const fixed=base+'_fixed',adaptive=base+'_adaptive';
 const compare=methods.map(m=>{
  const row=sum.methods[m],file=base+'_'+m;
  return `<tr><th>${spell[m]}</th><td>${row.final} / ${row.n}</td><td>${row.median.toFixed(2)}초</td><td>${ctrl('archive',S.data[file]?'답변 보기 ↗':'같은 배정 ↗','link',S.data[file]?file:adaptive)}</td></tr>`
 }).join('');
 const k=['H','N','B'][i];
 const body=`<div class="w-body">
 ${hosted?tip('<b>실시간 검토</b>　'+e(Session.info.models.basis)+'와 '+e(Session.info.models.counter)+'가 맡습니다. 역할 배정과 이유는 실행 후 AI 상호 검증에서 확인하세요.<br>아래는 이전 모델로 실행한 비교 시험입니다.'):''}
 <div class="w-row w-company"><div class="w-segments">${R.names.map((n,j)=>ctrl('teamCase',e(n),'seg '+(i===j?'on':''),j)).join('')}</div>
 <div class="w-segments">${ctrl('teamKey','원문 전체','seg '+(rec.omit.length?'':'on'),k+'_adaptive')}${ctrl('teamKey','핵심 문단 제외','seg '+(rec.omit.length?'on':''),k+'_blind_adaptive')}</div></div>
 <section class="w-bench"><div><small>${e(D.cases[i].period)}　${e(model.difficulty)}　${rec.omit.length?'제외 '+rec.omit.join():'전체 '+rec.inputs.length+'문단'}</small><h3>${e(model.signals.join(' · ')||'기본 한도와 서명 요건')}</h3>
 <p>${e(rec.omit.length?'원문을 일부러 뺀 비교 시험입니다.':'당시 자료로 검토한 실행 기록입니다.')}</p></div>${ctrl('archive','검토 의견 비교　→','white',key)}</section>
 <div class="w-pair">${model.models.map((x,j)=>`<article class="w-note"><div class="w-row"><h3>${j?'차주 관점':'약정 검토'}</h3>${dot(tagmodel(x),j?'ok':'')}</div><p>${e(rec.steps[j].answer.challenge)}</p><small>${e(rec.steps[j].seconds)}초 · 독립 검토</small></article>`).join('')}</div>
 <div class="w-row w-section"><h3>같은 자료로 배정만 바꿨습니다</h3>${ctrl('saveBench','검증표 저장','link')}</div>
 <p>세 회사의 전체 문단과 문단을 뺀 경우까지 여섯 조건입니다. 두 수치와 원문 인용 대조에서는 세 방식이 같았습니다.</p>
 <div class="w-table"><table><thead><tr><th>배정</th><th>대조 통과</th><th>중앙값</th><th>선택한 안건</th></tr></thead><tbody>${compare}</tbody></table></div>
 <p class="w-over">${sum.sessions}회 검토 · 모델 응답 ${sum.calls}건 · 인용 ${sum.matched}/${sum.refs}건 원문 일치 · 2026. 12. 16</p>
 <details><summary>독립 검토, 난이도와 채점 방법</summary><p>두 심의관이 같은 원문을 독립적으로 검토한 뒤 상대 의견을 원문과 대조합니다. 실행 기록에서 검토 시각과 각 단계에 사용한 자료의 지문을 확인할 수 있습니다.</p><p>개정, 인수 예외, 개장 전 비용, 가정 검산 신호 수로 배정을 나눕니다. 신호가 없으면 Sol과 Luna, 하나면 Sol 두 세션, 둘 이상은 Astra와 Sol입니다. 고정 배정은 Sol 두 세션입니다. Boyd는 배정이 같아 결과를 한 번만 수집했습니다.</p><p>두 비율이 사전 기준과 일치하며, 인용문이 지정 문단에 있고 반론과 요청이 비어 있지 않은지 봤습니다. 답변의 모든 주장이나 법적 해석의 정확도를 채점하지 않았습니다. 두 가지 자료 조건은 같은 회사에서 나왔습니다.</p></details>
 ${stressSection(i)}<div class="w-row w-section"><h3>운용역이 정하는 범위</h3>${ctrl('correction','교정 후 재시험 →','soft',i)}</div>
 <p>분류, 근거 대조와 요청 초안까지 맡깁니다. 교정한 문구는 같은 회사에서 다시 시험한 뒤 반영할 수 있습니다. 약정 준수 확정과 발송 권한은 없습니다.</p>
 </div>`;
 show('team','AI 심의관 팀','실제 실행 기록 · 모델 배정과 역할 검증',body,nav(),'wide')
}
let ruleTest=null;
function trainPage(i,kind,sourceId=''){
 const options=[['change','delta','all'],['sign','delta','all'],['project','all']][i];
 if(!options.includes(kind))kind=options[0];
 const test=R.rehearse(i,kind),approved=state.rules.find(x=>x.i===i&&x.kind===kind&&x.enabled);
 ruleTest={...test,sourceId};
 show('train','교정 후 재시험',nameOf(i)+' · 요청서의 문구만 변경',
 `<div class="w-body"><div class="w-training">
 <h3>앞으로 어떤 자료를 더 요청할까요?</h3><p>같은 회사의 다음 검토에서 조건이 맞을 때만 반영합니다. 교정 전 기록은 유지됩니다.</p>
 <div class="w-actions">${options.map(k=>ctrl('rule',e(R.policies[k].title),'chip '+(kind===k?'on':''),k)).join('')}</div>
 <div class="w-question"><h4>${e(test.title)}</h4><p>${e(R.policies[kind].why)}</p>${test.example?'<blockquote lang="en">'+e(test.example)+'</blockquote>':''}</div>
 <div class="w-row w-section"><h3>문구가 필요한 경우만 추가했나요?</h3>${dot(test.results.filter(x=>x.pass).length+' / '+test.results.length+' 일치',test.passed?'ok':'warn')}</div>
 ${test.results.map(t=>`<div class="w-row w-test"><span>${e(t.name)}</span><span>${t.changed?'문구 추가':'유지'}　${dot(t.pass?'일치':'다시 검토',t.pass?'ok':'warn')}</span></div>`).join('')}
 ${test.passed?tip('선택한 공개 문단과 내부 변형 예문으로 방금 재시험했습니다. 실제 기관의 심사 결과와는 별개입니다.','good'):tip('근거를 빼도 같은 요구가 남아 적용을 막았습니다.','amber')}
 <label class="w-label" for="op-why">교정 근거와 이유</label><textarea id="op-why" maxlength="350" rows="2" placeholder="근거 문단과 바꾸려는 이유를 적어 주세요.">${e(approved?.note||'')}</textarea>
 <div class="w-actions sp">${approved?ctrl('undo','이 교정 적용 해제','danger',approved.id):ctrl('adopt','직접 승인하고 재검토','primary','',test.passed?'':'disabled')}${ctrl('teamCase','배정 시험으로','soft',i)}</div>
 <small>적용 범위는 이 탭의 같은 회사와 문서 조건으로 제한됩니다. 모델의 가중치는 바꾸지 않습니다.</small>
 </div></div>`,nav());
}
function adopt(){
 const t=ruleTest,note=el('op-why').value.trim();
 if(!t||!R.rehearse(t.i,t.kind).passed)return warning('재시험을 통과하지 못했습니다.');
 if(!note)return warning('교정 근거와 이유를 남겨 주세요.');
 const ids=R.idset(t.i).map(x=>x.id),ref=ids.find(v=>new RegExp('\\b'+v+'(?![0-9])','i').test(note));
 if(!ref)return warning('근거 문단 번호를 포함해 주세요. 이 안건에는 '+ids.join(', ')+' 문단이 있습니다.');
 const prev=t.sourceId?entryBy(t.sourceId):currentRun(t.i);
 state.rules.push({i:t.i,kind:t.kind,note,ref,enabled:true,id:id(),time:new Date().toISOString()});
 journal(nameOf(t.i)+' · '+t.title+' 교정 적용');
 const work={...prev.input,query:'자료 요청서를 다시 검토해 주세요.',rules:state.rules.filter(x=>x.enabled).map(x=>({...x}))};
 runNow(work,'local',{parent:prev.id,startTab:'draft'});
}


function recordPage(){
 const rows=state.history.map(row=>{
  const r=materialize(row).report,ed=editOf(row);
  return ctrl('past',`<div><b>${e(r.meta.name)}　${e(r.heading)}</b><small>${e(titleOf(row))} · ${date(row.when)}${r.omit.length?' · 제외 '+r.omit.join(', '):''}</small></div>${dot(ed.reason?'보완 요청':ed.text?'수정본':r.flags.length?'원문 확인':'검토 기록',ed.reason||r.flags.length?'warn':'')}`,'wh-row',row.id)
 }).join('');
 const jobs=state.jobs.map(job=>ctrl('job',`<div><b>${e(nameOf(job.c))} · 두 AI 신규 실행</b><small>${date(job.at)}　${e(job.message||'진행 중')}</small></div>${dot(job.state==='done'?'완료':job.state==='stopped'?'중단':'진행 중',job.state==='done'?'ok':'warn')}`,'wh-row',job.id)).join('');
 const archive=R.names.map((name,i)=>ctrl('archive','<div><b>'+e(name)+'</b><small>2026. 12. 16 · 심의관별 검토와 상호 검증</small></div>검토 의견 보기 ↗','wh-row',nextKey(i))).join('');
 const events=state.events.map(ev=>'<p><small>'+date(ev.time)+'</small>　'+e(ev.message)+'</p>').join('');
 const editUI=Object.entries(state.edits).filter(([k,v])=>v.reason||v.text).map(([key,v])=>ctrl('edited','<div><b>'+e(nameOf(entryBy(key)?.input.i))+'　'+(v.reason?'보완 요청 사유':'수정본')+'</b><small>'+e((v.reason||v.text).slice(0,86))+'</small></div>요청서 ↗','wh-row',key)).join('');
 const rules=state.rules.map(r=>'<div class="w-item"><b>'+e(nameOf(r.i))+' · '+e(R.policies[r.kind].title)+'</b><p>'+e(r.note)+'</p>'+(r.enabled?ctrl('undo','적용 해제','link',r.id):dot('해제됨'))+'</div>').join('');
 show('records','작업 기록',storage?'이 탭의 기록 · 직접 넣은 원문은 따로 보관할 때만 이어집니다':'저장소를 쓸 수 없습니다',
 `<div class="w-body"><div class="w-split"><div class="w-left">${canResume?ctrl('resume','보관한 안건 열기','primary'):''}${jobs?'<h3>외부 AI 실행</h3>'+jobs+'<br>':''}<div class="w-row"><h3>이 탭에서 맡긴 일</h3>${dot(state.history.length+'건')}</div>
 ${rows||'<p class="w-over">아직 맡긴 일이 없습니다. 공개 문단을 빼거나 자료를 붙여 새로 검토해 보세요.</p>'}
 ${editUI?'<h3 class="w-section">요청서 수정과 보완 요청</h3>'+editUI:''}
 <h3 class="w-section">보관한 검토</h3>
 ${ctrl('archive','<div><b>Hain Celestial　시연 영상 속 검토</b><small>'+date(window.KicDemo.receipt.started)+'　증빙 요청 · 공개 원문 11개</small></div>검토 의견 보기 ↗','wh-row','H_demo')}
 ${archive}
 ${ctrl('oldHistory','<div><b>Hain Celestial</b><small>2026. 12. 10 · 한 모델에 맡긴 다섯 역할과 기존 요청서</small></div>검토 의견 보기 ↗','wh-row')}
 </div><aside class="w-aside"><section><h3>운용역 교정</h3>${rules||'<p>승인한 문구가 없습니다.</p>'}${caseIndex()===3?'<p>교정과 재시험은 공개 안건에서만 가능합니다.</p>':ctrl('correction','교정과 재시험','wide soft',caseIndex())}</section>
 <section><h3>검토함</h3>${ctrl('inbox','이전 검토함 · 과거 자료','wide')}${ctrl('log','이전 검토함의 변경 기록','wide')}${ctrl('setup','수신 시험 기록','wide')}</section>
 <section><h3>변경 이력</h3>${events||'<p>변경 내용이 없습니다.</p>'}</section>
 </aside></div></div>`,nav('새 검토','new'),'wide')
}
const demoFixtures=Gfixtures();
function Gfixtures(){return window.KicFixtures}
let channelId='kic-extract-'+id();
async function receive(index,fromOther=false){
 if(!Number.isInteger(index)||!demoFixtures[index])return;
 if(!state.listening||!state.cycle)return warning('수신 시험을 먼저 시작하세요.');
 if(busy)return;
 busy=true;
 try{
  const doc=F.parse(demoFixtures[index].file,demoFixtures[index].text);
  const stamp=await F.identify(doc,state.ledger,state.cycle);
  const prior=state.history.find(x=>x.cycle===state.cycle);
  if(!prior)throw Error('수신 시험의 기준 검토를 찾지 못했습니다.');
  if(stamp.category!=='duplicate'){
   const row=runNow({...inputs(0),query:'회신 근거를 대조해 요청서를 다시 검토해 주세요.',omit:['H1','H8'],extra:doc.rows},'inbound',{parent:prior.id,silent:true,cycle:state.cycle,fixture:doc.file});
   stamp.entry=row.id
  }else stamp.entry=prior.id;
  state.ledger.unshift(stamp);
  journal('수신 시험 · '+stamp.file+' · '+({arrival:'최초 입고',duplicate:'내용 중복',replace:'보완본 대조'})[stamp.category]);
  if(view==='setup')setupPage();
  else{sync();say('시험용 공개 문단이 도착했습니다. 기관 연동에서 결과를 확인하세요.')}
  if(fromOther)receiver?.postMessage({type:'received',index,category:stamp.category})
 }catch(err){warning(err.message)}finally{busy=false}
}
function openChannel(){
 if(!('BroadcastChannel'in window))return;
 if(!receiver){
  try{receiver=new BroadcastChannel(channelId);receiver.onmessage=({data})=>{
   if(state.listening&&data?.type==='sample'&&Number.isInteger(data.index))receive(data.index,true)
  }}catch{}
 }
}
function startListening(){
 receiver?.close();receiver=null;channelId='kic-extract-'+id();
 const cycle=id(),prev=currentRun(0);
 const row=runNow({...inputs(0),query:'공시 비율과 가산 한도 근거를 확인해 주세요.',omit:['H1','H8']},'inbound',{silent:true,cycle,parent:prev.id,fixture:'시험 시작 · 근거 두 개 제외'});
 state.cycle=cycle;state.listening=true;openChannel();journal('수신 시험 시작 · H1과 H8을 뺀 상태에서 대기');setupPage()
}
function setupPage(){
 const rows=state.ledger.filter(e=>e.scope===state.cycle),recent=state.history.find(x=>x.cycle===state.cycle);
 const r=recent?materialize(recent).report:null;
 const running=state.listening;
 const steps=demoFixtures.map(({file,title,why},i)=>{
  const event=rows.find(x=>x.file===file);
  return `<div class="w-inlet"><div class="w-ico">${i+1}</div><div><b>${e(title)}</b><small>${e(why)}</small>
  ${ctrl('sampleSave',e(file)+' ↓','link',i)}</div>${ctrl('arrive',event?'다시 수신':'수신 시험',event?'soft':'',i,running?'':'disabled')}</div>`
 }).join('');
 const log=state.ledger.map(x=>ctrl('past',`<div><b>${e(x.file)}</b><small>${date(x.time)} · 본문 지문 ${short(x.fingerprint)}</small></div>${dot({arrival:'최초 입고',duplicate:'중복 · 건너뜀',replace:'보완본'}[x.category],x.category==='duplicate'?'':'ok')}`,'wh-row',x.entry)).join('');
 const controls=running?ctrl('stopListening','수신 중지','white'):ctrl('startListening',state.cycle?'새 시험 시작 →':'수신 시험 시작 →','white');
 const latest=recent?`<div class="w-calc"><div class="w-row"><b>${state.listening?'시험 수신함':'마지막 시험'}</b>${dot(rows.length+'회 수신')}</div><strong>${e(r.heading)}</strong><p>${e(r.factsLine)}</p>
 ${['H1','H8'].map((id,i)=>'<div class="w-row w-test"><span>'+id+' · '+(i?'가산 상한':'공시 비율')+'</span>'+dot(r.ids.includes(id)?'일치':'없음',r.ids.includes(id)?'ok':'warn')+'</div>').join('')}
 <p>${e(r.firstIssue)}</p>${ctrl('past','변경 전후 보기 →','primary wide',recent.id)}</div>`:'';
 show('setup','기관 연동 시험','시험용 편지와 기관 파일 · 실제 회신 및 외부 연결 없음',
 `<div class="w-body"><section class="w-bench"><div><small>Hain Celestial · 공시 원문 H1, H8</small><h3>${running?'이 탭에서 새 자료를 받으면 다시 검토합니다':'공시 두 문단을 뺀 상태에서 시작합니다'}</h3><p>원문 지문 대조 → 중복 제외 → 변경된 근거로 재검토</p></div>${controls}</section>
 <div class="w-split formgrid"><div class="w-left"><h3>자료를 순서대로 넣어 보세요</h3><p class="w-over">${Session.info.recordedOnly?'번호 순서대로 수신 시험을 누르세요. 원래 안건에는 영향을 주지 않습니다.':'업무실과 분리한 시험본입니다. 파일을 내려받아 직접 첨부할 수도 있습니다.'}</p>
 ${steps}<div class="w-actions sp">${running&&receiver?'<a href="sender.html#'+channelId+'" rel="noopener noreferrer" target="_blank" class="wb soft">별도 탭에서 입고 시험 ↗</a>':''}${Session.info.recordedOnly?'':ctrl('attach','파일 직접 넣기','')}</div>
 <h3 class="w-section">수신 기록</h3>${log||'<p>아직 자료가 도착하지 않았습니다.</p>'}
 </div><aside class="w-aside">${latest}
 <section><h3>내 PC 파일 연동하기</h3>${Session.info.recordedOnly?'<p>저장된 검토 전용입니다. 실제 폴더를 연결하려면 실시간 실행판을 여세요.</p>':'<p>문서함에서 이 PC의 폴더 또는 Google Drive 동기화 폴더를 선택합니다.</p>'+ctrl('folder','문서함 열기','soft wide')}</section>
 <section><h3>기관 수신 시험 범위</h3><p>이 탭에서 연 시험용 입고함의 공개 자료만 받습니다. 브라우저를 닫으면 대기하지 않습니다.</p>
 <div class="w-item">편지 파일 · UTF-8 본문과 텍스트 첨부</div><div class="w-item">기관 파일 · 문서 번호, 회사, 기준일, 본문</div><div class="w-item">수신함 · 정규화한 행의 지문과 변경 이력</div></section>
 <section><h3>상시 운영 전 확인</h3><p>기관이 허용한 읽기 권한, 알림 또는 조회 방식, 보관 공간과 내부 실행 환경을 먼저 확인합니다.</p>
 <details><summary>도입 시 연결 순서</summary><p>승인된 수신 계정과 문서함에서 새 문서 번호만 확인합니다. 전용 서버가 마지막 확인 위치를 저장하고 재시도합니다. 문서 권한, 발신자, 서명과 정정 이력을 확인한 뒤 담당자에게 검토 결과를 전달합니다.</p><p>발송과 최종 승인은 별도 업무로 남깁니다. 현재는 계정 연결, 24시간 서버와 자동 발송을 사용하지 않습니다.</p></details></section></aside></div></div>`,nav(),'wide')
}
async function discover(){
 if(!Session.remote)return;
 try{const info=await Session.api('info');if(info.app==='kic-desk-46')service=info}catch{}
}
const billable='새 AI 실행은 실행판의 기존 ChatGPT 구독 한도를 사용합니다. API 키와 결제 기능을 쓰지 않습니다.';
function chooseLive(form,mode='adaptive'){
 const input=form||active.input,i=input.i;
 if(!service.live||i>2)return teamPage(i===3?caseIndex():i);
 const src=R.idset(i).filter(p=>!materialize(active).report.omit.includes(p.id));
 const plan=active.report.plan;
 if(src.length===0){result(active,'review');return warning('선택한 시점에 공개된 문단이 없습니다. 확인일과 검토 자료를 바꿔 주세요.')}
 const data=src.map(x=>x.text).join(' ').toLowerCase();
 const signals=[['amendment','개정 시점'],['acquisition','인수 예외'],['pre-opening','비용 분류']].filter(([k])=>data.includes(k)).map(x=>x[1]);
 if(plan.goal==='stress')signals.push('가정 검산');
 const models=mode==='fixed'||signals.length===1?['Sol','Sol']:signals.length>=2?['Astra','Sol']:['Sol','Luna'];
 const terms=Object.keys(R.emphasis).includes(plan.goal)?plan.goal:'review';
 important={case:i,mode,goal:terms,omit:active.report.omit};
 const denied=busy||state.jobs.some(j=>j.state==='running')||(service.remaining!==null&&service.remaining<1);
 show('prelive','두 AI에 공개 문단 맡기기',nameOf(i)+' · '+D.cases[i].period,
 `<div class="w-body"><div class="w-segments">${ctrl('prelive','난이도별 배정','seg '+(mode==='adaptive'?'on':''),'adaptive')}${ctrl('prelive','고정 배정','seg '+(mode==='fixed'?'on':''),'fixed')}</div>
 <div class="w-keyvals">${bit('약정 검토',models[0])}${bit('차주 관점',models[1])}</div>
 <h3>${e(R.emphasis[terms])}</h3>
 <p>자료 확인일　${e(active.report.cutoff)} · 원문 ${src.length}개${active.report.omit.length?' · 제외 '+e(active.report.omit.join(', ')):''}</p>
 ${terms==='stress'?tip('이 탭의 계산 조건　담보부 순부채 고정 · 약정 EBITDA '+e(plan.cut)+'% 감소') :''}
 <p>${e(signals.join(' · ')||'기본 검토')} · 각 심의관이 먼저 원문을 독립적으로 검토합니다. 그다음 서로의 의견을 원문과 대조합니다.</p>
 ${tip('외부로 보내는 자료는 아래 공개 문단과 정해진 업무 유형입니다. 직접 쓴 지시문, 첨부, 교정 내용과 회신은 보내지 않습니다.'+(terms==='stress'?' 입력한 감소율은 이 탭에서만 계산합니다. 외부 AI에는 일반적인 하방 검토만 요청합니다.':''),'good')}
 <details><summary>검토할 공개 원문 ${src.length}개 확인</summary>${src.map(p=>'<div class="w-item"><b>'+p.id+' '+e(p.where)+'</b><p lang="en">'+e(p.text)+'</p></div>').join('')}</details>
 <p>${e(billable)}</p>${denied?tip('먼저 실행 중인 작업이나 실행판의 남은 횟수를 확인하세요.','amber'):''}
 <div class="w-actions sp">${ctrl('sendPublic','공개 원문으로 4회 호출','primary','','id="w-send" '+(denied?'disabled':''))}${ctrl('tab','검토로 돌아가기','','review')}</div></div>`,'','thin')
}
async function api(path,opts={}){
 return Session.api('jobs'+path,opts.body?JSON.parse(opts.body):null)
}
async function sendPublic(){
 if(!service.live||!important||busy)return;
 busy=true;el('w-send').disabled=true;
 try{
  const spec={...important},when=new Date().toISOString(),parent=active?.id;
  const local={cutoff:active.report.cutoff,cut:active.report.plan.cut,query:active.report.plan.query};
  if(Session.metered?.())await Session.available();
  const j=await api('',{method:'POST',body:JSON.stringify(spec)});
  const job={spec,local,c:spec.case,at:when,state:'running',id:j.id,parent,events:[]};
  state.jobs.unshift(job);persist();if(!Session.metered?.()&&service.remaining!==null)service.remaining--;jobPage(job);watchJob(job);sync();
 }catch(t){warning(t.message);if(el('w-send'))el('w-send').disabled=false}
 finally{busy=false}
}
function jobPage(job){
 if(job.state==='done'&&entryBy(job.ref))return result(entryBy(job.ref),'agents');
 const done=job.events.map(a=>a.event),first=job.events.find(a=>a.event==='independent_done');
 const desc=job.state==='stopped'?job.message:first?'상대 의견을 원문과 대조하고 있습니다.':done.includes('independent')?'각자 원문을 검토하고 있습니다.':'배정과 구독 사용 가능 여부를 확인하고 있습니다.';
 const stages=[['plan','배정 확인'],['independent','독립 검토'],['independent_done','독립 검토 완료'],['cross','상호 검증'],['cross_done','인용과 수치 대조']];
 show('job','두 AI의 공개 문단 검토',nameOf(job.c)+' · 새 실행 · '+date(job.at),
 `<div class="w-body"><section class="w-bench"><div><small>${job.state==='stopped'?'실행 중단':'진행 중　실제 실행 이벤트에 따라 갱신됩니다'}</small><h3>${e(desc)}</h3><p>${e(spell[job.spec.mode])}　${e(R.emphasis[job.spec.goal])}</p></div></section>
 ${stages.map(([k,t],n)=>{const ev=job.events.find(x=>x.event===k);return '<div class="w-row w-test"><b>'+e(t)+'</b>'+(ev?dot(date(ev.time),'ok'):dot(job.state==='stopped'?'미완료':'대기'))+'</div>'}).join('')}
 ${first?'<div class="w-pair">'+first.rows.map(s=>'<div class="w-item"><b>'+who[s.role]+' · '+e(tagmodel(s.model))+'</b><p>'+e(s.answer.challenge)+'</p></div>').join('')+'</div>':''}
 <p>${job.state==='stopped'?'이전 답변으로 바꾸지 않았습니다. 실행판과 모델 상태를 확인하세요.':'화면을 닫아도 로컬 실행판에서 검토가 이어집니다. 작업 기록에서 돌아올 수 있습니다.'}</p>
 <div class="w-actions sp">${ctrl('records','작업 기록')}${ctrl('close','업무실로','primary')}</div></div>`,'','thin');
 dialog.dataset.job=job.id
}
async function watchJob(job){
 if(pollers.has(job.id)||job.state!=='running')return;
 pollers.set(job.id,true);
 let errCount=0;
 try{
  while(job.state==='running'){
   try{
    const v=await api('/'+job.id);
    const changed=v.events.length!==job.events.length;
    job.events=v.events;
    if(v.state==='stopped'){job.state='stopped';job.message=v.reason}
    if(v.state==='done'){
     const r=v.result;
     const safe={i:job.c,query:{terms:'약정 조항 검토',review:'분기 공시 검토',request:'누락 증빙 요청서 작성',stress:'약정과 하방 검토'}[r.goal],omit:r.omit,rules:[]};
     const base=job.parent&&entryBy(job.parent);
     if(job.local){
      safe.cutoff=job.local.cutoff;
      if(r.goal==='stress')safe.query='약정 EBITDA '+(job.local.cut||1)+'% 감소 가정';
      if(base){
       const input=base.input;
       const inScope=Object.assign({},input,{i:job.c,query:job.local.query,cutoff:job.local.cutoff});
       const check=R.analyze(inScope);
       if(check.plan.goal===r.goal&&check.omit.length===r.omit.length&&check.omit.every(x=>r.omit.includes(x)))Object.assign(safe,inScope);
      }
     }
     if(r.goal==='stress'&&!job.local)safe.query='약정 EBITDA 1% 감소 가정';
     const ref=runNow(safe,'live',{receipt:r,silent:true,parent:job.parent});
     job.state='done';job.ref=ref.id;job.message='독립 검토와 상호 검증 완료';
    }
    persist();
    errCount=0;
    if(changed||job.state!=='running'){
     if(view==='job'&&dialog.dataset.job===job.id)jobPage(job);
     else if(job.state==='done')say(nameOf(job.c)+' 검토가 도착했습니다. 작업 기록에서 확인하세요.');
     else if(job.state==='stopped')say(job.message);
     sync()
    }
   }catch(x){
    if(++errCount>=3){job.state='stopped';job.message='로컬 실행판과 연결이 끊겼습니다. 작업 기록에서 다시 확인하세요.';persist();if(view==='job')jobPage(job);else say(job.message);sync();break}
   }
   if(job.state==='running')await new Promise(res=>setTimeout(res,1200))
  }
 }finally{pollers.delete(job.id)}
}


// Link every response to the exact requested items on its own review version.
function inheritResponses(row){
 const from=entryBy(row.parent);
 if(!from||from.input.i!==row.input.i)return;
 materialize(from);
 const old=replyState(from),r=row.report;
 if(from.report.meta.name!==r.meta.name||from.report.meta.period!==r.meta.period)return;
 const direct=r.i===3;
 if(direct&&(currentGroup(from)!==currentGroup(row)||from.input.unit!==row.input.unit))return;
 // Never migrate a check to a different company, changed question or new source.
 const priorEd=editOf(from);
 if(priorEd.requests&&row.kind==='file'&&(row.watch||row.input.extra?.some(x=>x.manual)||direct)&&!row.watch?.unitChanged){
  const extra=priorEd.requests.filter(q=>q.manual&&!r.items.some(v=>v.what===q.what));
  if(extra.length){
   const requests=[...r.items,...extra];
   const text=R.refreshText({...r,items:requests}).draft;
   state.edits[row.id]={text,requests,changes:[],carried:true}
  }
 }
 if(!old.any)return;
 const next={};
 for(const q of tracked(row)){
  const index=old.requested.findIndex(p=>p.what===q.what&&p.en===q.en);
  const v=old.values[index];
  if(v&&(v.proof||v.file))next['item:'+q.what]={...v,checked:false}
 }
 if(Object.keys(next).length){state.mirror[row.id]=next;row.recheck=true}
}
function replyState(entry){
 const saved=study?{}:(state.mirror[entry.id]||{});
 const requested=tracked(entry);
 const values=requested.map(row=>Object.hasOwn(saved,'item:'+row.what)?saved['item:'+row.what]:Object.hasOwn(saved,row.what)&&row.what!=='_log'?saved[row.what]:{proof:'',file:'',checked:false});
 const done=values.filter(x=>x.checked&&x.proof?.trim()&&x.file?.trim()).length;
 return {saved,values,requested,done,total:requested.length,any:values.some(v=>v.proof||v.file)}
}
function responseForm(entry){
 if(entry.report?.withdrawn)return watchDetail(entry);
 active=materialize(entry);const r=active.report,s=replyState(active);
 if(pendingText(active))return result(active,'draft'),warning('작성 중인 문안이 있습니다. 수정본을 보관한 뒤 회신을 대조하세요.');
 if(!s.total)return result(active,'draft'),warning('번호가 있는 요청이 없습니다. 항목마다 번호를 붙여 보관하세요.');
 const notes=replyNotes.get(active.id),shown=notes?notes.filter(x=>x.checked&&x.proof&&x.file).length:s.done;
 const items=s.requested.map((row,j)=>{
  const v=replyNotes.get(active.id)?.[j]||s.values[j];
  return `<div class="w-response" data-item="${j}"><div class="w-row"><h4>${j+1}. ${e(row.what)}</h4><div>${row.refs.map(x=>dot(x)).join(' ')}</div></div>
  <label>문서명과 위치<input class="r-file" data-r="${j}" maxlength="165" value="${e(v.file||'')}" placeholder="문서명 · 쪽 또는 행"></label>
  <label>확인한 원문<textarea class="r-proof" data-r="${j}" rows="2" maxlength="1700" placeholder="확인한 문장을 원문 그대로 붙여넣어 주세요.">${e(v.proof)}</textarea></label>
  <label class="w-check"><input type="checkbox" class="r-check" data-r="${j}" ${v.checked?'checked':''} ${!v.file?.trim()||!v.proof?.trim()?'disabled':''}>담당자가 원문과 대조함</label></div>`
 }).join('');
 const gap=r.firstIssue;
 show('response','회신 대조',r.meta.name+' · '+r.meta.period+' · '+titleOf(active),`<div class="w-body"><div class="w-split"><div>
 <h3>요청한 자료 ${s.total}개</h3><p>각 항목에 출처와 확인한 문장을 남겨 주세요. 공개 자료만 넣을 수 있습니다. ${transient(active)?'이 검토는 새로고침하면 사라집니다.':'보관한 문장과 확인 표시는 이 탭을 새로고침해도 남습니다.'}</p>
 ${active.recheck&&s.any&&!s.done?tip('이전 검토의 인용문과 위치는 남겨 두었어요. 새 검토에 맞는지 다시 확인할 수 있도록 확인 표시는 해제했어요.'):''}
 ${items}</div>
 <aside class="w-aside"><section><h3>요청 당시 판단</h3><p>${e(r.heading)}</p><p>${e(gap)}</p>${ctrl('tab','작성한 요청서 확인','wide soft','draft')}</section>
 <section><h3>대조와 재검토</h3><p>수기 대조는 확인 기록입니다. 공시 수치나 판단을 바꾸려면 원문을 넣고 다시 검토하세요. 지운 값도 수정 기록에서 확인할 수 있습니다.</p><p>회신이 완료돼도 서명 진위와 최종 판단은 담당자에게 남습니다.</p>${ctrl('replyFile','파일로 보완하기','wide soft')}</section>
 ${(s.saved._log||[]).map(x=>'<details><summary>'+date(x.time)+' · '+x.done+'항목 대조</summary>'+x.values.map((a,k)=>a.proof?'<p><b>'+e(x.labels?.[k]||r.items[k]?.what||'이전 항목')+'</b><br>'+e(a.file)+'<br>'+e(a.proof)+'</p>':'').join('')+'</details>').join('')}
 </aside></div></div>
 <footer class="w-foot">${hosted&&active.input.i===3?'<label class="kd-toggle"><input type="checkbox" id="reply-server"><span><b>Claude에도 재검토 맡기기</b><small>기존 원문과 대조한 회신 인용문, 질문, 기준일과 업무 유형을 Anthropic에 보냅니다. 선택하지 않으면 이 탭에서만 대조합니다.</small></span></label>':''}<small id="r-progress">${s.total}개 중 ${shown}개 직접 대조</small><div class="w-actions">${ctrl('saveResponse','대조 기록 보관','soft')}${ctrl('checkResponse','보관 후 재검토','primary')}</div></footer>`,'','wide');
}
function responseProgress(target){
 const k=target.dataset.r;
 if(k==null)return;
 const block=target.closest('[data-item]'),check=one('.r-check',block);
 if(!target.classList.contains('r-check')){check.checked=false;check.disabled=!one('.r-file',block).value.trim()||!one('.r-proof',block).value.trim()}
 replyNotes.set(active.id,all('.w-response',dialog).map(n=>({file:one('.r-file',n).value,proof:one('.r-proof',n).value,checked:one('.r-check',n).checked})));
 el('r-progress').textContent=tracked(active).length+'개 중 '+all('.r-check:checked',dialog).length+'개 직접 대조'
}
function saveResponse(action){
 const r=active.report,grid=all('.w-response',dialog),values=grid.map(x=>({file:one('.r-file',x).value.trim(),proof:one('.r-proof',x).value.trim(),checked:one('.r-check',x).checked}));
 const prev=replyState(active);
 const changed=JSON.stringify(values)!==JSON.stringify(prev.values);
 if(!values.some(x=>x.proof)&&action!=='replyFile'&&!prev.any)return warning('하나 이상의 항목에 출처와 원문을 남겨 주세요.');
 if(values.some(x=>Boolean(x.file)!==Boolean(x.proof)))return warning('대조 중인 항목의 문서 위치와 원문을 함께 적어 주세요.');
 const checked=values.filter(x=>x.checked);
 if(action==='checkResponse'&&!checked.length)return warning('원문을 넣은 뒤 직접 대조한 항목을 표시하세요.');
 if(changed){
  const item=Object.fromEntries(prev.requested.map((row,j)=>['item:'+row.what,values[j]]));
  item._log=[{time:new Date().toISOString(),done:checked.length,values,labels:prev.requested.map(x=>x.what)},...(prev.saved._log||[])];
  state.mirror[active.id]=item;
  changeLog(active,'회신 대조 '+checked.length+' / '+values.length);
 }
 replyNotes.delete(active.id);
 if(action==='replyFile')return rerun(active,true);
 if(action==='checkResponse'){
  const newRows=values.flatMap((v,j)=>v.checked?R.asRows(v.proof,v.file).map(p=>({...p,where:'회신 '+(j+1)+' · '+p.where,manual:true})):[]);
  const latestExtra=(active.input.extra||[]).filter(x=>!x.manual);
  let wrk={...active.input,useDevice:hosted?!!el('reply-server')?.checked:active.input.useDevice,query:active.input.query||'회신 근거를 대조해 요청서를 다시 작성해 주세요.',omit:r.omit,extra:latestExtra.concat(newRows),rules:state.rules.filter(x=>x.enabled).map(x=>({...x}))};
  const old=active;
  const row=runNow(wrk,'file',{parent:old.id});
  if(row){
   persist();sync();if(!ReviewStage.isOpen(row))result(row)
  }
 }else{shut();say('현재 요청 '+values.length+'개 중 '+checked.length+'개를 대조했습니다.')}
}


function orbit(j){
 return '<svg viewBox="-21 -21 42 42" class="ax-orbit" aria-hidden="true" style="color:'+['#205bf5','#8150db','#008578'][j]+'"><g stroke="currentColor" stroke-width="1.1" fill="none">'+Array.from({length:[9,13,14][j]},(_,k)=>'<ellipse rx="'+[17.5,9,5.2][j]+'" ry="'+[7.5,17,12][j]+'" cy="'+[0,0,6][j]+'" transform="rotate('+(k*[20,13.85,25.72][j])+')"/>').join('')+'</g></svg>'
}
const arrow='<svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';

// Hover comparison and this calculator never change the review record.
function calcSide(entry){
 active=materialize(entry);const r=active.report;
 if(r.i!==0||!r.termsReady||r.a==null||!r.ids.includes('H6'))return result(entry);
 const old=r.rows.find(p=>p.id==='H11')?.text.match(/were ([\d.]+):1/);
 const oldLimit=r.rows.find(p=>p.id==='H2')?.text.match(/([\d.]+):1\.00 until December 31, 2024/);
 const formula=old&&oldLimit?`<div class="w-dmath"><div><b>12월 말</b><strong>${e(oldLimit[1])} − ${e(old[1])} = ${(Number(oldLimit[1])-Number(old[1])).toFixed(2)}배</strong>${refs(['H2','H11'])}</div><div><b>3월 말</b><strong>${r.l} − ${r.a} = ${(r.l-r.a).toFixed(2)}배</strong>${refs(['H5','H1'])}</div></div>`:'';
 show('calc','한도까지 남은 폭','Hain Celestial · 2025. 03. 31',`<div class="w-body">
 ${formula}
 <p>약정 한도가 0.75배 낮아지고 공시 비율이 0.17배 올라, 두 값의 차이가 총 0.92배 줄었습니다.</p>
 <div class="w-section w-row"><h3>약정 EBITDA가 줄어든다면?</h3>${dot('가정 검산','warn')}</div>
 <p>담보부 순부채를 고정하고 공시된 4.23배를 기준으로 계산합니다. 약정상 실제 가산액은 확인하지 못했습니다. ${refs(['H6','H8'].filter(x=>r.ids.includes(x)))}</p>
 <div class="w-calc-live">
 <div class="w-row"><label for="calc-cut">약정 EBITDA 감소율</label><b id="calc-percent"></b></div>
 <input id="calc-cut" aria-label="약정 EBITDA 감소율" type="range" step=".0001" min="0" max="3" value="1">
 <div class="w-actions">${[0,.47,.4706,1,2,3].map(n=>ctrl('calcRate',n?n+'%':'공시 기준','chip',n)).join('')}</div>
 <div id="w-projection" aria-live="polite"></div></div>
 <p class="w-over">표시값을 쓰면 감소율 약 ${((1-r.a/r.l)*100).toFixed(6)}%에서 기본 한도와 만납니다. 공시 전의 반올림과 인수 예외를 고려한 실제 경계는 달라질 수 있습니다.</p>
 <div class="w-actions">${ctrl('calcSave','이 가정으로 재검토 →','primary','','id="calc-start"')}${ctrl('close','기록 없이 돌아가기','')}</div></div>`,'','thin');
 calcLocal()
}
function calcLocal(){
 const elr=el('calc-cut');if(!elr)return;
 const r=active.report,cut=Number(elr.value),x=R.arithmetic(r.a,r.l,'배',cut);
 el('calc-percent').textContent=cut+'%';el('calc-start').disabled=cut===0;
 const rank=x.relation==='도달'?'한도 도달':x.above?'기본 한도 초과':'기본 한도 미만';
 el('w-projection').innerHTML=`<p>4.23 ÷ (1 − ${cut}%) = <b>${x.ratio.toFixed(9)}배</b></p><div class="w-dvalue ${x.above?'beyond':''}"><b>${Math.abs(x.gap).toFixed(9)}배</b>　${rank}</div>`
}


function liveProgress(job){
 const ev=t=>job.events.find(x=>x.event===t),pending=ev('independent'),plan=ev('plan')?.plan;
 const first=ev('independent_done')?.rows,isCross=ev('cross'),last=ev('cross_done');
 const stage=last?'원문 대조 중':isCross?'상호 검증 중':first?'독립 검토 완료':pending?'독립 검토 중':'배정 확인 중';
 const squeeze=x=>x.length>58?x.slice(0,58)+'…':x;
 const row=(idx,title,tag,line,end)=>`<div class="ax-turn"><button class="ax-btn ax-said" data-w="job" data-v="${e(job.id)}">${orbit(idx)}<strong>${e(title)}</strong><span>${e(tag)}</span><div>${e(line)}</div></button><button class="ax-btn ax-end" data-w="job" data-v="${e(job.id)}">${e(end)}${arrow}</button></div>`;
 const rows=['basis','counter'].map((role,j)=>{
  const a=first?.find(x=>x.role===role);
  const label=tagmodel(plan?.models[j]||'확인 중').split(' ').at(-1);
  const line=a?squeeze(a.answer.challenge):pending?(j?'약정 예외와 회사에 유리한 해석을 따로 확인하고 있습니다.':'기준일에 적용할 약정과 당시 공시를 따로 읽고 있습니다.'):'배정된 모델의 실행 가능 여부를 확인합니다.';
  return row(j,who[role],a?'의견':pending?'검토':'배정',line,label)
 });
 const next=last?'각자 인용한 문장과 숫자를 원문에 대조하고 있습니다.':isCross?'서로의 의견을 읽고 근거가 다른 부분을 확인합니다.':first?'각자 작성한 검토 의견을 바탕으로 상호 검증을 시작합니다.':'두 심의관이 모두 검토를 마치면 서로의 의견을 확인합니다.';
 rows.push(row(2,'상호 검증',last?'검산':isCross?'진행':'대기',next,'진행 기록'));
 return `<div class="ax-discHead"><h2>AI 심의관 논의</h2><span role="status">${stage}</span><button data-w="job" data-v="${e(job.id)}" class="ax-btn ax-all"><i class="w-spinner"></i>새 검토${arrow}</button></div><div class="ax-turns">${rows.join('')}</div>`
}
function refreshDiscussion(i,entry){
 const box=one('.ax-discussion',desk),r=letterReport(entry);
 if(!box||deviceHome(entry,box))return;
 if(r.withdrawn){
  box.innerHTML=`<div class="ax-discHead"><h2>이전 검토 보류</h2><span>${date(entry.watch.withdrawnAt)}</span></div><div class="kw-frozen"><div>${orbit(0)}<div><b>원문을 다시 받아야 합니다.</b><p>근거가 사라져 당시의 수치와 요청서는 기록으로만 남겼습니다.</p></div></div>
  <button type="button" data-w="reviewDelta" data-v="${e(entry.id)}" class="ax-btn kw-route">이전 수신 내역 ${arrow}</button></div>`;return
 }
 const originals=[
  [['차주 관점','검토','공시 비율은 기본 한도보다 <b>0.02배</b> 낮습니다. 가산액이 상한을 초과한 정황은 확인되지 않았습니다.'],['약정 검토','반론','<b>인수 후 상향이 가능한 시점입니까?</b> 완화기간과 종료 직후 두 회계분기에는 상향을 선택할 수 없습니다.'],['차주 관점','반영','<b>완화기간 종료일 증빙</b>을 요청합니다. 제한이 끝났을 때만 인수 완료일과 상향 여부를 확인합니다.']],
  [['약정 검토','검토','기본 한도는 <b>60%</b>입니다. 분기 말 보고값은 23.7%입니다.'],['차주 관점','반론','회사가 공시한 비율과 약정이 정의한 비율이 같은 방식으로 계산됐나요?'],['자료 요청','반영','<b>두 비율의 대사표와 임원이 서명한 준수확인서</b>를 요청합니다.']],
  [['약정 검토','검토','개장 전 비용은 <b>200만 달러</b>입니다. 약정상 비용 정의에 맞는지 확인해야 합니다.'],['차주 관점','반론','자본 프로젝트에 쓴 비용이라면 가산할 수 있습니다. 전액을 제외할 근거가 있나요?'],['자료 요청','반영','<b>프로젝트별 분류 근거와 실제 가산액</b>을 요청합니다.']]
 ];
 const v=entry.receipt,isRecord=entry.kind==='archive',isLive=entry.kind==='live';
 const short=(v,n=72)=>{if(v.length<=n)return v;const one=v.match(/^.*?[가-힣][.?!](?=\s|$)/u);return one&&one[0].length<=n?one[0]:v};
 const recorded=r.direct?[
  ['수치 검토',r.comparisonVerified?'대조':'보류',e(short(r.direct.basis))],
  ['약정 검토','질문',e(r.direct.question)],
  ['자료 요청','반영','<b>'+e(r.direct.request)+'</b>']
 ]:isRecord?originals[i]:isLive?[
  ['약정 검토','검토',e(short(v.steps[0].answer.challenge,60))],
  ['차주 관점','대조',e(short(v.steps.at(-1).answer.challenge,60))],
  ['자료 요청',r.changes.length?'반영':'보류',e(short(r.changes.length?r.changes.map(x=>x.after).join(' · '):r.firstIssue,60))]
 ]:[
  ['근거 탐색','대조',e(r.factsLine)+' · '+e(r.termsReady?'적용 근거 확인':'약정 원문 보완 필요')],
  ['수치 검산',r.sim?'가정':'보류',e(short(r.flags[0]||(r.sim?'약정 EBITDA '+r.plan.cut+'% 감소 가정에서 '+r.heading+'입니다.':r.reason)))],
  ['자료 요청','반영',e(short(r.items.map(x=>x.what).join(' · '),63))]
 ];
 const iconrow=(j,who,kind,label)=>`<div class="ax-turn"><button class="ax-btn ax-said" data-w="open-step" data-v="${j}">${orbit(j)}<strong>${who}</strong><span>${kind}</span><div>${label}</div></button><button class="ax-btn ax-end" data-w="open-step" data-v="${j}">${[v?'독립 검토':'근거 확인',v?'상호 검증':r.direct?'분석 근거':'검산 결과','요청서 보기'][j]}${arrow}</button></div>`;
 const running=!study&&state.jobs.find(j=>j.c===i&&j.state==='running');
 if(running){box.innerHTML=liveProgress(running);return}
 box.innerHTML=`<div class="ax-discHead"><h2>${v?'AI 심의관 논의':r.direct?'원문 검토와 추가 요청':'새 검토 결과'}</h2>
 <span>${isRecord?'저장 기록':isLive?'AI 실행':r.direct?'이 탭에서 검토':'이 탭에서 실행'}<time>${isRecord?'2026. 12. 16':date(entry.when)}</time></span>
 <button class="ax-btn ax-all" data-w="open-step" data-v="3">전체 과정 보기${arrow}</button></div>
 <div class="ax-turns">${recorded.map((row,j)=>iconrow(j,...row)).join('')}</div>`;
}
function latestHero(i,entry){
 const r=letterReport(entry),d=desk;
 const anchors=[['H1','H5','H8'],['N2','N1','N3'],['B4','B1','B3']][i];
 const visible=anchors.filter(k=>r.ids.includes(k));
 const showNew=r.omit.length||r.flags.length||r.sim||r.added.length;
 if(!showNew)return;
 const h=one('.ax-hero',d),wrap=one('.ax-verdict',h),m=one('.ax-metric',h);
 m.classList.add('ax-custom');m.textContent=r.heading;
 one('.ax-values',h).textContent=r.factsLine;
 const other=[...h.children].find(x=>x!==wrap);
 if(!other)return;
 const parts=[['공시 비율','약정 한도','가산 상한'],['공시 비율','약정 한도','서명 조항'],['비용 공시','약정 한도','비용 정의']][i];
 const extra=r.sim?'<div class="w-hrange">공시 '+e(r.a)+'배　→　EBITDA '+e(r.plan.cut)+'% 감소 가정</div>':r.omit.length?'<div class="w-hrange">제외한 문단　'+e(r.omit.join(', '))+'</div>':'<div class="w-hrange">추가 자료 '+r.added.length+'행 · 원문과 대조</div>';
 other.outerHTML=`<div class="w-network">${extra}<div class="w-pins">${anchors.map((k,j)=>'<button class="ax-btn w-pin '+(visible.includes(k)?'':'absent')+'" data-w="hero-pin" data-v="'+k+'"><small>'+k+'</small><strong>'+parts[j]+'</strong><span>'+(visible.includes(k)?'원문 ↗':'보완 필요')+'</span></button>').join('')}</div><p>${e(r.sim?'가정에 따른 한도 비교 · 실제 위반 미확인':r.flags.length?'서로 다른 자료를 합쳐 판단하지 않습니다.':'서명과 실제 산출 근거는 별도 확인이 필요합니다.')}</p></div>`
}
// 임시 안건은 검토 이력과 분리된 키를 가진다. 이름이 같은 공개 사례와 합치지 않는다.
const currentGroup=row=>row.group||row.id;
const personal=inbox=>inbox.input.i===3&&!inbox.cycle;
const scaleByRun=new Map();
// 파일의 현재본과 과거의 업무 기록을 서로 구별한다.
const kindName=k=>k==='mcp'?'MCP 수신함':k==='drive'?'Google Drive 동기화 폴더':'로컬 폴더';
const alertTitle={new:'새 안건',update:'보완 검토',duplicate:'중복 제외',hold:'확인 필요',removed:'근거 변경'};
const watchNow=()=>new Date().toISOString();
function arrive(g,meta){
 const existing=Follow.reuse(g,meta);if(existing)return existing;
 const prev=meta.prior?entryBy(meta.prior):null;
 const extra=g.files.flatMap(t=>t.rows);
 const input={i:3,rawSource61:g.files[0]?.rawSource61,name:g.meta.name,period:g.meta.period,unit:g.unit,query:'받은 자료로 보고 비율과 약정 한도를 검토해 주세요.',extra,
  notes:unique(g.files.flatMap(t=>t.notes||[])),omit:[],rules:inputs(3).rules,useDevice:Device.ready&&(!hosted||folderAI)};
 const watch={...meta,epoch:folderEpoch,contract:g.meta.contract,metric:g.meta.metric,at:watchNow(),files:g.files.map(f=>({name:f.file,hash:f.hash}))};
 const row=runNow(input,'file',{parent:prev?.id,silent:true,background:true,watch,keepBook:Follow.keep});
 if(!row)throw Error('수신 안건을 만들 수 없습니다.');
 if(prev&&prev.input.unit!==row.input.unit){
  row.parent=prev.id;row.group=currentGroup(prev);watch.unitChanged=true
 }
 if(prev){prev.watch.replacedBy=row.id;prev.watch.replacedAt=watch.at;if(prev.book)Follow.remember(prev);newVersionNotice(prev,row)}
 const comparison=watchDelta(row);
 if(!study&&!dialog.open&&caseIndex()!==3)say('문서함에 '+g.meta.name+' 자료가 도착했습니다.');
 return {entry:row.id,summary:comparison.decision}
}
function newVersionNotice(old,next){
 if(!dialog.open||old.id!==active?.id)return;
 if(view==='watch-detail')return watchDetail(old);
 const body=one('.w-body',dialog);
 if(!body)return;
 one('.kw-old',dialog)?.remove();
 body.insertAdjacentHTML('afterbegin','<div class="kw-old">'+tip(next?'보완 자료가 도착했습니다. 이 화면에 쓰던 내용은 유지했습니다. '+ctrl('reviewDelta','수신 내역','link',next.id):'근거 파일에 변경이 있어 검토를 보류했습니다.','amber')+'</div>');
 say(next?'보완 자료가 도착했습니다. 작성 중인 문안은 이전 기록에 남겨 주세요.':'근거를 다시 확인할 때까지 검토를 보류합니다.')
}
function withdraw(key,why){
 const item=entryBy(key);
 if(!item||!item.watch||item.report.withdrawn===why)return;
 item.report.withdrawn=why;
 item.watch.withdrawnAt=watchNow();if(item.book)Follow.remember(item);
 newVersionNotice(item,null);
 if(!study)sync()
}
function watchDelta(row){
 const {watch:w,report:r}=row,previous=entryBy(w.prior)?.report;
 const base=rep=>rep.items.map(q=>q.what===rep.device?.applied?.after?rep.device.applied.before:q.what);
 const before=previous?base(previous):[],now=base(r),resolved=before.filter(t=>!now.includes(t)),added=now.filter(t=>!before.includes(t));
 const num=z=>z?.withdrawn||z?.device?.disputed?'근거 재확인':z?.comparisonVerified?R.num(z.a,z.unit)+' / '+R.num(z.l,z.unit):z?.heading;
 const decision=r.withdrawn?'이전 근거 확인 필요':r.device?.disputed?'근거 불일치 · 재확인':w.unitChanged?'비율 단위 변경 · 지표 확인':previous&&num(previous)!==num(r)?num(previous)+' → '+num(r):previous?'기존 수치 유지 · 자료 변경':r.heading;
 return {decision,removed:resolved,added,other:now.filter(x=>before.includes(x))}
}
function toWatchItem(key){
 const row=entryBy(key);
 if(!row?.watch)return warning('이전 수신 기록을 찾지 못했습니다.');
 if(dialog.open)shut();
 AstraDesk.closeMenu();
 switchOrigin(3,row);sync();window.scrollTo(0,0)
}
function watchBadge(){
 const state=Watch.state;
 const button=one('.kw-connect',desk);
 if(button){
  const active=state.phase==='active',issues=state.unassigned;
  button.dataset.active=active?'yes':'no';
  button.querySelector('span').textContent=active?issues?'문서함 · 확인 '+issues+'건':'문서함 · 연결 중':state.phase==='broken'?'문서함 다시 연결':state.phase==='preview'?'연결할 폴더 확인':'문서함 연결'
 }
}
function pendingCases(){
 const ids=new Set(),arr=[];
 for(const row of state.history.filter(personal)){
  const key=currentGroup(row);if(ids.has(key))continue;ids.add(key);
  if(row.watch&&!row.watch.readAt)arr.push(row)
 }
 return arr.sort((a,b)=>Number(!!b.report.main?.above)-Number(!!a.report.main?.above))
}
// Only an explicit click seals a direct review. The key is held by the local login session.
async function sessionCipher(){
 const response=await Session.api('checkpoint');
 if(!/^[0-9a-f]{64}$/.test(response.key))throw Error();
 return crypto.subtle.importKey('raw',Uint8Array.from(response.key.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['encrypt','decrypt'])
}
function checkpointControl(row){
 if(!checkpointEnabled||row.watch||row.input.i!==3||row.report.withdrawn)return '';
 const busy=Device.busy(row.report.device);
 return ctrl('seal',busy?'AI 검토 중':'이어서 검토하기','soft',row.id,busy?'disabled':'')
}
function checkpointDialog(row){
 if(!checkpointEnabled||!row||row.watch||row.input.i!==3||row.report.withdrawn||Device.busy(row.report.device))return;
 active=row;
 show('checkpoint','새로고침 후 이어서 검토',row.report.meta.name+' · '+row.report.meta.period,
  '<div class="w-body"><h3>안건 한 건을 이 탭에 보관합니다.</h3><p>현재 원문, 검토 결과, 작성 중인 요청서와 회신을 암호화해 이 탭에 보관합니다. 이후 수정한 내용은 다시 보관해야 합니다.</p>'+
  '<p>접속을 종료하거나 접속 시간이 만료되면 다시 열 수 없습니다. 장기 보관할 때는 검토서를 저장하세요.</p>'+
  (canResume?tip('이전에 보관한 안건 한 건을 이 내용으로 교체합니다.','amber'):'')+
  '<div class="w-actions sp">'+ctrl('sealConfirm',canResume?'현재 안건으로 교체':'이 탭에 보관','primary',row.id)+ctrl('tab','검토로 돌아가기','','review')+'</div></div>','','thin')
}
async function seal(row){
 if(!checkpointEnabled||saving||!row||row.watch||row.input.i!==3||view!=='checkpoint'||Device.busy(row.report.device))return;
 saving=true;
 try{
  const time=new Date().toISOString();
  const snapshot={id:row.id,input:row.input,report:row.report,when:row.when,time,edited:editOf(row),mirror:state.mirror[row.id],writing:pendingText(row),notes:replyNotes.get(row.id),query:asked.get(row.id)};
  const data=new TextEncoder().encode(JSON.stringify(snapshot));
  if(data.length>1800000)throw Error();
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await sessionCipher(),data));
  if(view!=='checkpoint'||active!==row||closedSession)return;
  let bin=String.fromCharCode(...iv);
  for(let i=0;i<cipher.length;i+=8192)bin+=String.fromCharCode(...cipher.subarray(i,i+8192));
  sessionStorage.setItem(checkpointKey,btoa(bin));canResume=true;savedAt=date(time);
  shut();say('이 탭에서 새로고침한 뒤 보관한 안건을 다시 열 수 있습니다.')
 }catch{warning('이 탭에 보관하지 못했습니다. 검토 메모에서 검토서를 저장하세요.')}
 finally{saving=false}
}
let closedSession=false,hideNotice=false;
window.addEventListener('kic-stop',()=>{closedSession=true});
async function resume(){
 if(!canResume||saving||study)return;
 saving=true;
 try{
  const bytes=Uint8Array.from(atob(sessionStorage.getItem(checkpointKey)),c=>c.charCodeAt(0));
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},await sessionCipher(),bytes.slice(12));
  if(closedSession)return;
  const a=JSON.parse(new TextDecoder().decode(clear));
  const existing=entryBy(a.id);
  if(existing){switchOrigin(3,existing);sync();say('이 탭에 이미 열려 있어 작업 중인 내용을 유지했습니다.');return}
  const row={id:a.id,input:a.input,when:a.when,kind:'file',restored:a.time};
  Object.defineProperty(row,'report',{value:a.report,configurable:true});
  if(a.edited?.changes)state.edits[row.id]=a.edited;
  if(a.mirror)state.mirror[row.id]=a.mirror;
  if(a.writing)writing.set(row.id,a.writing);
  if(a.notes)replyNotes.set(row.id,a.notes);
  if(a.query)asked.set(row.id,a.query);
  savedAt=date(a.time);lostLocal=false;state.history.unshift(row);switchOrigin(3,row);persist();sync();
  say('보관 시각 '+savedAt+'의 자료입니다. 이후 변경 사항은 새로 검토하세요.')
 }catch{say('보관한 안건을 열 수 없습니다. 원문을 다시 넣어 주세요.')}
 finally{saving=false}
}
function watchStrip(row){
 if(study)return;
 const place=el('astraStage');
 one('.kw-change',place)?.remove();
 one('.ka-resume',place)?.remove();
 if((lostLocal||canResume)&&!hideNotice&&row.input.i!==3){
  const note=document.createElement('div');note.className='ka-resume';
  note.innerHTML='<div><b>현재 화면은 공개 예시입니다.</b><span>'+(canResume?'직접 넣은 안건은 마지막으로 보관한 시점부터 이어집니다.':'직접 넣은 자료는 새로고침으로 비워졌습니다. 원문을 다시 넣어 주세요.')+'</span></div>'+
    (canResume?ctrl('resume','보관한 안건 열기','primary'):ctrl('new','새 검토 맡기기','primary'))+ctrl('hideResume','닫기','quiet');
  one('.ax-top',place)?.after(note)
 }
 const next=pendingCases(),focus=next.find(item=>item.id!==row.id);
 if(!row.watch&&!focus&&!Watch.state.unassigned)return;
 const node=document.createElement('div');node.className='kw-change';
 const launch=(k,name,title)=>`<button type="button" class="ax-btn kw-route" data-w="${k}" data-v="${e(name)}">${e(title)}${arrow}</button>`;
 if(row.watch){
  const w=row.watch,d=watchDelta(row),r=row.report;
  const kind=r.withdrawn?'근거 확인 필요':w.readAt?'수신 확인':w.prior?'보완본 도착':'문서 수신';
  const message=r.withdrawn||r.device?.disputed&&r.device.message||(!w.prior?w.title:
   [d.decision,d.removed.length?'요청에서 제외　'+d.removed[0]:'',d.added.length?'추가 확인 '+d.added.length+'건':'',d.other.length?'남은 요청 '+d.other.length+'건':''].filter(Boolean).join(' · '));
  node.innerHTML=`<div class="kw-delta"><b>${kind}</b><span>${e(message)}</span></div>${launch('reviewDelta',row.id,'무엇이 바뀌었나요?')}`;
  if(r.withdrawn||r.device?.disputed||w.unitChanged)node.classList.add('kw-warn')
 }else if(focus){
  node.innerHTML=`<div class="kw-delta"><b>새로 확인할 안건 ${next.length}건</b><span>${e(focus.report.meta.name)} · ${e(focus.report.heading)}</span></div>${launch('openWatch',focus.id,'받은 안건 보기')}`
 }else{
  node.classList.add('kw-warn');
  node.innerHTML=`<div class="kw-delta"><b>원문 확인 필요</b><span>${Watch.state.unassigned}개 파일을 안건에 연결하지 못했습니다.</span></div>${launch('folder','','수신함 확인')}`
 }
 one('.ax-top',place)?.after(node)
}
function watchDetail(item){
 if(!item?.watch)return warning('수신 기록을 찾지 못했습니다.');
 active=item;
 const w=item.watch,r=item.report,d=watchDelta(item);
 const list=(title,items,style='')=>items.length?`<section class="kw-section ${style}"><b>${e(title)}</b>${items.map(a=>'<p>'+e(a)+'</p>').join('')}</section>`:'';
 const alert=r.withdrawn?tip(e(r.withdrawn),'amber'):w.replacedBy?tip('더 최근에 받은 자료가 있습니다. 이 화면은 당시 기록입니다. '+ctrl('openWatch','최신 안건 열기','link',w.replacedBy),'amber'):'';
 const prior=w.prior&&entryBy(w.prior);
 const manual=tracked(item).filter(q=>q.manual).map(q=>q.what);
 const next=r.withdrawn||r.device?.disputed||w.unitChanged?'근거와 계약을 다시 확인하세요.':!r.comparisonVerified?'비교에 필요한 원문과 적용 기준을 확인하세요.':r.main?.above?'기본 한도를 초과했습니다. 예외 적용 근거와 산출표를 먼저 확인하세요.':'한도와 비교했습니다. 서명된 확인서와 산출 근거를 대조하세요.';
 show('watch-detail','수신 자료와 검토 변화',r.meta.name+'　'+r.meta.period,
 `<div class="w-body">${alert}<div class="w-row"><h3>${e(d.decision)}</h3>${dot(w.readAt?'수신 확인함':'담당자 확인 전',w.readAt?'ok':'warn')}</div>
 <p class="w-over">${e(kindName(w.kind))}　${e(date(w.at))}${w.contract?'　계약 '+e(w.contract):''}${w.metric?'　'+e(w.metric):''}</p>
 ${!w.replacedBy?tip('<b>다음에 할 일</b>　'+e(next)+' '+(r.withdrawn||r.device?.disputed||w.unitChanged?ctrl('folder','문서함 확인','link'):ctrl('tab','요청서 검토 →','link','draft'))):''}
 ${list('이전 문안에서 이어받은 운용역 요청',manual)}
 ${w.files.length>1&&!w.contract?tip('회사명과 기준일로 묶었습니다. 같은 대출인지 확인하세요. 대출이 여러 건이면 각 문서에 계약 번호를 넣으세요.'):''}
 ${w.unitChanged?tip('비율 단위가 바뀌어 수치 추이를 계산하지 않았습니다. 지표와 계약을 확인하세요.','amber'):''}
 ${prior&&editOf(prior).text?tip('이전 검토에 담당자가 수정한 문안이 있습니다. 별도 기록으로 남겼으니 새 문안과 대조하세요.','amber'):''}
 ${r.withdrawn||r.device?.disputed?'':list('이번 자료로 요청에서 뺀 항목',d.removed,'kw-applied')}
 ${list(w.prior?'새로 요청할 자료':'요청할 자료',d.added)}
 ${list('계속 확인할 항목',d.other)}
 ${r.device?.applied?list(r.device.applied.newAfter?'상호 검증에서 처음 나온 요청':'처음 요청한 자료를 구체화했어요',[r.device.applied.detail],'kw-applied'):''}
 <section class="kw-section"><b>이번 검토에 쓴 원문</b>${w.files.map(f=>`<div class="kw-src">${e(f.name)}${refs(r.rows.filter(v=>v.file===f.name).map(v=>v.id).slice(0,4))}<details><summary>문서 지문</summary><code>${e(f.hash)}</code></details></div>`).join('')}</section>
 ${w.removed.length?list('목록에서 빠진 파일',w.removed):''}
 <p class="w-over">담당자가 수신 내역을 읽었다는 표시만 남깁니다. 약정 준수 확인이나 발송은 이루어지지 않습니다.</p>
 <div class="w-actions">${!w.replacedBy&&!w.readAt&&!r.withdrawn?ctrl('ackWatch','수신 확인','primary',item.id):''}${ctrl('past','검토 결과','soft',item.id)}${w.prior?ctrl('past','직전 검토 열기','',w.prior):''}${ctrl('folder','문서함')}</div></div>`,'','thin')
}
function pulseInfo(s){
 const v=s.pulse;
 return v?'서버가 '+v.interval+'초마다 목록 확인　·　실행 후 변경 '+v.changed+'건　·　'+new Date(v.checked).toLocaleTimeString('ko-KR'):''
}
function folderPage(){
 if(Session.info.recordedOnly)return prepare(3);
 const s=Watch.state,canPick=Session.info.folder||typeof showDirectoryPicker==='function';
 const drive=`<svg viewBox="0 0 32 30" width="29" height="28" aria-hidden="true"><path d="M10 2h11l10 18H20z" fill="#ffc243"/><path d="M10 2 0 20l5 9 11-18z" fill="#17a57b"/><path d="M11 20h20l-5 9H5z" fill="#4680ee"/></svg>`;
 const local=`<svg viewBox="0 0 32 30" width="29" height="28" aria-hidden="true"><path d="M2 4h11l3 4h14v17H2z" stroke="#2759de" fill="#deeaff" stroke-width="2" stroke-linejoin="round"/><path d="M3 12h26" stroke="#2759de" stroke-width="2"/></svg>`;
 const option=(icon,title,sub,kind)=>ctrl('connect',icon+'<div><b>'+title+'</b><small>'+sub+'</small></div>'+arrow,'kw-card',kind,canPick||kind==='mcp'?'':'disabled');
 const log=s.events.map(x=>`<div class="kw-event"><div>${dot(alertTitle[x.type],x.type==='hold'||x.type==='removed'?'warn':x.type==='duplicate'?'':'ok')} <small>${e(date(x.at))}</small><b>${e(x.file)}</b><p>${e(x.detail)}</p></div>${x.id?ctrl('reviewDelta','내역 보기','link',x.id):''}</div>`).join('');
 const list=s.files.map(f=>'<div class="kw-file"><span>'+e(f.name)+'</span><small>'+e(f.error||((f.size/1024).toFixed(1)+' KB'))+'</small></div>').join('');
 const devicePolicy=hosted?'<div class="kw-invite"><b>Claude 검토는 폴더를 고른 뒤 선택합니다.</b><p>공개 시연 자료만 담은 폴더를 선택하세요. 직접 허용한 경우에만 원문 행을 시연 서버를 거쳐 Anthropic에 보냅니다.</p></div>':`<div class="kw-invite"><b>${Device.ready?(Device.native?'기기 언어 모델로 자동 검토':'브라우저 분류기로 자동 검토'):'기기 AI 사용 불가'}</b><p>${Device.ready?'약정 담당과 수치 담당이 원문을 따로 읽고 서로의 근거를 확인합니다.':'이 환경에서는 원문과 수치를 대조합니다. 독립 검토와 상호 검증은 실행하지 않습니다.'}</p></div>`;
 const pending=pendingCases(),recent=pending[0]||state.history.find(row=>row.watch);
 let box='';
 if(!['active','broken','preview'].includes(s.phase)){
  box=`<h3>검토에 쓸 폴더를 골라 주세요</h3><p class="w-over">약정서와 보고서가 도착하면 같은 회사와 기준일의 자료를 모아 검토합니다. 보완본이 오면 달라진 요청을 따로 보여 줍니다.</p>
  ${Session.info.inbox?ctrl('connect','<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="28" height="28" rx="9"/><path d="M9 22h16M17 8v10m-5-5 5 5 5-5"/></g></svg><div><b>MCP 수신함</b><small>'+e(Session.info.inbox)+' · '+(Session.info.inbox==='Google Drive API'?'30':'5')+'초마다 변경 확인</small></div><span>파일 목록 보기　→</span>','kw-card mcp57','mcp'):''}
  <div class="kw-choices">${option(local,'로컬 폴더','이 컴퓨터의 전용 폴더','local')}${option(drive,'Google Drive','Finder나 탐색기에 동기화된 폴더','drive')}</div>
  ${s.phase==='picking'?'<p>폴더를 선택하고 있습니다.</p>':''}
  ${!canPick?tip('이 브라우저에서는 폴더를 계속 확인할 수 없습니다. Edge나 Chrome에서 폴더 접근을 허용하세요.','amber'):''}
  ${Session.info.folder&&typeof showDirectoryPicker==='function'?ctrl('nativeFolder','컴퓨터의 폴더 선택 창으로 열기','link','local'):''}
  <div class="kw-rules"><b>폴더를 고른 뒤 ‘수신 시작’을 누르면 읽습니다.</b><p>폴더 안의 파일을 고치거나 지우지 않습니다. 하위 폴더는 열지 않습니다.</p>
  <p>${Session.info.inbox?'MCP는 서버가 켜져 있으면 파일 목록만 확인해요. 이 탭에서 수신을 시작해야 본문을 읽어요.':'이 탭이 열려 있을 때 약 5초마다 확인해요. 기기가 잠들면 확인이 늦어질 수 있어요.'}</p></div>${devicePolicy}`
 }else{
  box=`<div class="kw-live"><div class="w-row"><b>${e(kindName(s.kind))}</b>${dot(s.phase==='preview'?'내용을 읽기 전':s.phase==='broken'?'연결 중단':s.checking?'확인 중':'수신 중',s.phase==='active'?'ok':'warn')}</div>
   <h3>${e(s.folder)}</h3><p class="w-over">지원 파일 ${s.files.length}개 · 읽기 전용<span class="kw-checked">${s.checked?' · 마지막 확인 '+e(date(s.checked)):''}</span></p>
   ${s.kind==='mcp'?'<p class="kw-pulse">'+e(pulseInfo(s))+'</p><p>탭을 닫으면 새 파일 검토가 멈춰요. 다시 연결하면 폴더에 남은 파일을 다시 읽어요.</p>':''}
   ${s.phase==='preview'?'<div class="kw-inventory57">'+(list||'<p>지금은 비어 있어요. 수신을 시작해 두면 새 파일이 들어올 때 읽어요.</p>')+'</div><p>수신을 시작하면 여기에 있는 지원 파일과 앞으로 도착하는 파일을 읽습니다. 공개 자료만 사용하세요.</p>':''}
   ${hosted&&s.phase==='preview'?'<label class="kd-toggle"><input type="checkbox" id="judge-folder"><span><b>이 폴더의 공개 자료를 Claude에 맡기기</b><small>수신을 시작하면 현재 파일과 이후 도착하는 파일의 원문 행과 기준일, 업무 유형과 검토 지시문을 Anthropic에 보냅니다. 선택하지 않으면 이 탭에서만 대조합니다.</small></span></label>':hosted&&s.phase==='active'?'<p>'+(folderAI?'Claude 검토 중 · 연결을 해제하면 새 파일 전송이 멈춥니다.':'이 탭에서만 대조 중')+'</p>':''}
   ${s.phase==='preview'&&hosted?Follow.consent('keep-folder58'):''}
   <div class="w-actions">${s.phase==='preview'?ctrl('startFolder','수신 시작','primary'):s.phase==='active'?ctrl('scanFolder','지금 확인','soft','',s.checking?'disabled':''):''}${ctrl('stopFolder',s.phase==='preview'?'다시 선택':'연결 해제','')}</div></div>
   ${s.phase==='preview'?'':`<div class="kw-counters">${[['새 안건',s.received],['보완',s.updated],['중복 제외',s.duplicates],['확인 필요',s.unassigned]].map(([name,n])=>'<div><span>'+name+'</span><b>'+n+'</b></div>').join('')}</div>`}
   ${recent&&s.phase==='active'&&recent.input.useDevice&&recent.report.device&&!recent.report.withdrawn?'<div class="kw-review57"><b>'+e(recent.report.meta.name)+'</b><span>'+e(stateOf(recent.report.device))+'</span>'+ctrl('watchReview',Device.busy(recent.report.device)?'심의관 진행 상황 보기':'심의관 결과 보기','soft',recent.id)+'</div>':''}
   ${recent&&s.phase==='active'?ctrl('openWatch','검토함에서 '+e(recent.report.meta.name)+' 보기　→','wide primary',recent.id):''}`
 }
 const contents=`<div class="w-body"><div class="w-split formgrid"><div class="w-left">${s.failure?tip(e(s.failure),'amber'):''}${s.note?tip(e(s.note)):''}
  ${box}${s.phase==='active'?Follow.filesPanel():''}${log?'<h3 class="w-section">수신 기록</h3>'+log:''}
  </div><aside class="w-aside"><section><h3>안건을 찾는 단서</h3>
  <pre class="kw-format">${e(sampleText)}</pre><p>Hain 공개 자료를 정리한 예시입니다. 보고 비율과 한도는 다른 파일에 있어도 됩니다.</p>
  <p>각 문서에 회사명과 기준일을 적어 주세요. 대출이 여러 건이면 계약 번호와 지표를 같은 표기로 각각 넣으세요.</p>
  <div class="kw-examples">${ctrl('saveSample','1　보고 비율 예시 받기 ↓','link','actual')}${ctrl('saveSample','2　한도 예시 받기 ↓','link','limit')}</div></section>
  <section><h3>지원 범위</h3><p>TXT, MD, CSV, HTML, EML, 기관 JSON, PDF, PNG, JPG를 읽습니다. 한 폴더에 최대 60개, 파일당 16MB까지입니다.</p>
  <p>Google 문서와 스프레드시트는 PDF나 CSV로 내보내세요. ${Session.info.inbox==='Google Drive API'?'MCP는 서버에서 지정한 Drive 폴더에 있는 파일만 읽어요.':'Google Drive 버튼은 이 컴퓨터에 동기화된 폴더를 열어요.'}</p></section>
  ${['preview','active','broken'].includes(s.phase)?devicePolicy:''}
 </aside></div></div>`;
 const y=one('.w-body',dialog)?.scrollTop||0,scroll=dialog.scrollTop;
 show('folder','문서함 연결','읽기 전용 · 현재 탭에서만 수신',contents,ctrl('setup','기관 수신 시험','soft'),'form');
 if(scroll)dialog.scrollTop=scroll;
 if(y)one('.w-body',dialog).scrollTop=y
}
const Watch=window.KicWatch=window.KicFolder.watcher({prior:source=>Follow.prior(source),isSupplement:doc=>hosted&&KicDocket.isSupplement(doc),supplements:(...args)=>Follow.supplements(...args),pick:(mode,native)=>window.KicFolder.picker(mode,Session,native),arrive,withdraw,tick:s=>{
 if(study||!dialog.open||view!=='folder')return;
 const pulse=one('.kw-pulse',dialog);if(pulse)pulse.textContent=pulseInfo(s);
 const stamp=one('.kw-checked',dialog);
 if(stamp)stamp.textContent=' · 마지막 확인 '+date(s.checked)
},changed:s=>{
 if(study)return;
 watchBadge();
 if(view==='folder'&&dialog.open){
  const before=document.activeElement,action=before?.dataset?.w,key=before?.dataset?.v;
  folderPage();
  if(action)all('[data-w]',dialog).find(c=>c.dataset.w===action&&c.dataset.v===key)?.focus({preventScroll:true})
 }
 if(!desk.hidden)watchStrip(currentRun())
}});
window.addEventListener('kic-stop',()=>{receiver?.close();flow?.controller?.abort();Watch.stop(true)});
{
 const add=one('.ax-side .ax-new',desk);
 if(add&&Session.metered?.()){
  add.insertAdjacentHTML('afterend','<aside class="allow70" id="limit70" aria-live="polite"></aside>');
  capacity70();
  window.addEventListener('focus',()=>{if(document.visibilityState==='visible')Session.capacity()})
 }
 if(add&&Session.info.recordedOnly){
  add.lastChild.textContent='실시간 검토 안내';
  one('.ax-mobile [data-action=new]',desk)?.setAttribute('aria-label','실시간 검토 안내')
 }
 if(add&&!Session.info.recordedOnly)add.insertAdjacentHTML('beforebegin',`<button class="ax-btn kw-connect" type="button" data-w="folder"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7"><path d="M2 5h7l3 3h10v12H2Z"/><path d="M12 11v6m-3-3h6"/></svg><span>문서함 연결</span><i></i></button>`)
}

function localRows(){
 if(study)return [];
 const tracked=new Set(),rows=[];
 for(const run of state.history.filter(personal)){
  const key=currentGroup(run);if(tracked.has(key))continue;tracked.add(key);
  const r=letterReport(materialize(run)),p=KicCompare.check(r),ed=editOf(run),progress=replyState(run);
  const attention=KicDocket.priority(run),approved=run.practice61?.main?.confirmed&&KicWork.status(run,null);
  const status=r.withdrawn?'근거 확인':Device.busy(r.device)?'AI 검토 중':r.device?.disputed?'근거 불일치':!p.ready?'원문 확인':p.relation==='above'?'한도 초과':p.relation==='at'?'한도 도달':'판단 보류';
  const next=ed.reason?'보완 요청 사유와 자료 다시 확인':ed.text?'수정한 요청서 검토':progress.any?'회신 '+progress.done+' / '+progress.total+' 대조':p.ready?
   (p.relation==='at'?'보고 비율이 한도와 같음':p.delta+(p.relation==='above'?' 초과':r.caseId===1?' 차이':' 여유'))+' · 증빙 확인':r.heading;
  const scope66=KicHistory66.scope(run);
  rows.push({i:3,id:key,name:r.meta.name,date:r.meta.period.replaceAll('-','. '),next:approved?.official?'조치와 내부 통지 확인':attention?.id&&run.book?.loans?.length>1&&KicDocket.focused(run)?.id!==attention.id?'우선 확인 · '+attention.next:attention?.next||(r.withdrawn?'파일 다시 확인':r.rows[0]?.full&&Device.busy(r.device)?(r.device.stage==='cross'?'서로의 인용과 조건 대조 중':'공시 본문과 표 검토 중'):next),rank:attention?.rank||(Device.busy(r.device)?50:0),status:approved?.official?approved.label:attention?.label||status,alias:[r.meta.period,scope66?.contract,scope66?.metric].join(' '),tag:run.watch?(run.watch.readAt?'수신 확인':'자동 수신'):scope66?scope66.contract.slice(0,9)+' · '+r.meta.period.slice(2,7).replace('-','.'):'직접 입력'})
 }
 return rows.sort((a,b)=>b.rank-a.rank)
}
function compareMarkup(row){return KicCompare.chart(row.report,scaleByRun.get(row.id))}
function openReview(row,tab){
 if(tab==='sources'&&row?.report.direct){
  const p=KicCompare.check(row.report);
  if(p.ready)return showNumber(row,'actual',p.a.id);
  return result(row,tab,row.report.form?.open[0]?.id||row.report.direct.refs[0]||'');
 }
 return result(row,tab)
}
function showNumber(row,field,id){
 const report=row.report,p=KicCompare.check(report);
 if(!p?.ready||p[field==='actual'?'a':'l'].id!==id)return;
 result(row,'sources',id);
 const text=one('.w-quote',dialog),line=report.rows.find(o=>o.id===id);
 if(!line||!text)return;
 const match=report.claims.find(t=>t.id===id&&t.key===(field==='actual'?'actual':'limit'));
 const focus=match?.quote||line.text;
 const index=line.text.indexOf(focus);
 if(index>=0)text.innerHTML=e(line.text.slice(0,index))+'<mark>'+e(focus)+'</mark>'+e(line.text.slice(index+focus.length));
 const note=document.createElement('small');
 note.className='kc-proof';note.textContent=(field==='actual'?'보고 비율을':'약정 한도를')+(typed67(line)?' 입력한 위치입니다.':' 확인한 위치입니다.');
 text.after(note);
 if(innerWidth<=840)text.scrollIntoView({block:'center'})
}
function costPanel(r){
 if(r.caseId!==2||r.withdrawn||r.flags.length||r.device?.disputed||r.a!=null)return '';
 const text=r.rows.find(t=>t.id==='B4')?.text||'';
 const pair=text.match(/March 31, (20\d\d).*?\$(\d+\.\d+) million in preopening costs.*?March 31, (20\d\d).*?offset by \$(\d+\.\d+) million related to preopening costs/);
 if(!pair||pair[1]!==r.meta.period.slice(0,4)||Number(pair[1])!==Number(pair[3])+1)return '';
 const values=[pair[2],pair[4]].map(n=>Math.round(Number(n)*100));
 const high=Math.max(...values);
 if(!high)return '';
 return '<section class="kc-pending" aria-label="개장 전 비용 비교"><h3>분기보고서에 기재된 개장 전 비용</h3>'+
 values.map((n,i)=>'<button type="button" class="ax-btn kc-cost" data-w="costProof"><span>'+pair[i?3:1]+'년 1분기</span><i><u style="width:'+n/high*100+'%"></u></i><b>'+n+'만 달러</b></button>').join('')+
 '<p>실제 가산액은 확인되지 않았습니다.<br>프로젝트별 원장과 중복 여부를 확인하세요.</p><button type="button" class="ax-btn kc-evidence" data-w="costProof">B4 분기보고서 원문 '+arrow+'</button></section>'
}
function drawCurrent(row){
 const r=letterReport(row),p=KicCompare.check(r),ed=editOf(row);
 const running=r.rows[0]?.full&&Device.busy(r.device);
 const focus70=!running&&r.filing?.coverage&&!r.withdrawn&&!r.device?.disputed&&!r.filing.paymentRisk&&!row.watch?.replacedBy&&KicDocket.focused(row);
 const active70=focus70?.op&&!KicDocket.status(row,focus70).unsafe?focus70:null;
 const value=active70?e(KicCoverage.gap(active70)):running?'공시 전문 검토 중':r.withdrawn?'근거 다시 확인':r.device?.disputed?'근거 불일치':r.caseId===1&&p.ready?'기재값 차이 <b>'+p.delta+'</b>':p.ready?(p.relation==='above'?'기본 한도 <b>'+p.delta+'</b> 초과':p.relation==='at'?'기본 한도 도달':r.caseId===0?'한도까지 <b>'+p.delta.replace(/배$/,'')+'</b>배':'기본 한도까지 <b>'+p.delta+'</b>'):e(r.heading);
 const approved=row.practice61?.main?.confirmed&&KicWork.status(row,null);
 const status=approved?.official?'운용역 확인 · '+approved.label:running?'AI 심의관':active70?active70.reason?'수치 대조 보류':'최종 판단 보류':p.ready?'최종 판단 보류':'원문 확인 필요';
 const draft=row.book?.loans.length?(row.book.loans.some(v=>v.edited)?'수정한 요청서 검토':'자료 요청서 검토'):ed.text?'수정한 요청서 검토':ed.reason?'보완 요청 사유 확인':r.device?.applied?'요청서 변경 1건':'자료 요청서 검토';
 const issue=approved?.official?'원장과 서명 권한, 약정의 효력을 대조했어요. 보고사항을 확인하세요.':running?r.device.message:r.filing?.paymentRisk?r.filing.paymentRisk.text:active70?KicCoverage.action(active70):r.caseId!=null&&!r.withdrawn&&!r.device?.disputed&&!r.flags.length?r.reason:p.ready?r.firstIssue:p.reason;
 const action=(which,label)=>`<button type="button" class="ax-btn ax-primary" data-action="${which}">${label}${arrow}</button>`;
 const issueRow=!running&&!r.withdrawn&&!r.device?.disputed&&r.form?.open?.[0];
 const pendingTitle=issueRow?e(issueRow.tag):r.filing?.facilities&&!r.withdrawn?e(r.general):running?'약정과 보고 수치를 확인하고 있어요':r.withdrawn?'문서함에서 원문 확인':p.a&&!p.l?'약정서가 필요합니다':p.l&&!p.a?'비율 보고서가 필요합니다':'한도 비교를 보류했습니다';
 const pendingBody=issueRow?e(issueRow.next||r.form.reason):running?'두 심의관의 의견을 원문과 대조한 뒤 비교 결과가 여기에 표시돼요.':r.filing?e(r.filing.change):r.caseId===2&&!r.flags.length&&!r.withdrawn&&!r.device?.disputed?r.factsLine+'. 실제 가산액과 프로젝트별 원장이 필요합니다.':r.withdrawn?'연결한 폴더의 원문이 그대로 있는지 확인한 뒤 다시 수신하세요.':row.watch&&Watch.state.phase==='active'&&!!p.a!==!!p.l?'같은 회사와 기준일의 보완 자료를 폴더에 넣으면 자동으로 다시 검토합니다.':'같은 기준일의 보고 비율과 약정 한도를 확인하세요. 수치나 단위가 다르면 비교를 보류합니다.';
 const hain=!active70&&p.ready&&r.caseId===0&&r.meta.period==='2025-03-31'&&R.quarterMargins(r.rows)&&r.a===4.23&&r.l===4.25&&!r.device?.disputed;
 const right=Follow.graph(row)||(hain?AstraDesk.intervalChart():p.ready?compareMarkup(row):costPanel(r)||`<section class="kc-pending"><h3>${pendingTitle}</h3><p>${pendingBody}</p><button type="button" class="ax-btn kc-evidence" data-w="open-step" data-v="0">${r.withdrawn?'이전 원문 보기':row.watch?'수신한 원문 보기':'입력한 원문 보기'} ${arrow}</button></section>`);
 const lead=issueRow||r.form?.closed&&!approved?.official&&!r.items.length?'<button type="button" class="ax-btn ax-primary" data-pr="review">'+(r.items.length?'요청 근거 확인':'보류 근거 대조')+'　→</button>':approved?.official?'<button type="button" class="ax-btn ax-primary" data-pr="direct-report">조치와 보고　→</button>':r.filing?.facilities&&!r.withdrawn&&!row.watch?.replacedBy?'<button type="button" class="ax-btn ax-primary" data-w="deviceView">계약별 결과 보기　→</button>':running?'<button type="button" class="ax-btn ax-primary" data-w="deviceView">진행 상황 보기</button>':(p.ready||r.caseId===2&&!r.withdrawn&&!r.flags.length)?action('draft',draft):row.watch?`<button type="button" class="ax-btn ax-primary" data-w="folder">문서함 확인 ${arrow}</button>`:action('revise','입력 자료 확인');
 const header=`<section class="ax-hero ${hain?'is-hain':'ax-personal'}" aria-label="${row.watch?'문서함에서 받은 안건':'직접 입력한 안건'}">
 <div class="ax-verdict"><div class="ax-status">${status}</div>
 <div class="ax-metric ${!p.ready||value.length>30?'ax-custom':''}">${value}</div>
 <div class="ax-values">${active70?e(KicDocket.display(active70,row.book)):running?r.rows.length+"행 · 본문과 표":p.ready?(r.caseId===1?'공시와 약정의 산식 확인 필요':r.caseId===0?'공시 비율과 기본 한도 기준':r.filing?'분기보고서 기재값 기준':row.watch?'문서함에서 받은 수치 기준':'직접 입력한 수치 기준'):'근거 보완 후 다시 검토'}</div>
 <p>${hain?'<span>회사 보고</span><strong>약정 준수</strong>'+(r.device?.applied&&!ed.text?'<span>추가 요청</span><strong>'+e(r.device.applied.detail)+'</strong>':'<span>검산에 필요</span><strong>서명된 확인서와 산출표</strong>'):e(issue)}</p>${lead}</div>${right}</section>`;
 AstraDesk.drawPersonal({name:r.meta.name,date:r.meta.period.replaceAll('-','. '),topic:(row.watch?'자동 수신':row.restored?'직접 입력 · '+date(row.restored)+' 보관본':'직접 입력')+(hosted&&row.input.useDevice!==false?' · Claude 검토':' · 이 탭에만 보관'),form:r.form},header);
 const bars=one('.loan-bars58',desk),picked=bars?.querySelector('[aria-pressed=true]');
 if(picked){
  const reveal=()=>{
   if(!picked.isConnected||!bars.clientHeight)return;
   const item=picked.getBoundingClientRect(),list=bars.getBoundingClientRect(),scale=bars.offsetHeight/list.height;
   if(item.bottom>list.bottom)bars.scrollTop+=Math.ceil((item.bottom-list.bottom)*scale)+3;
   else if(item.top<list.top)bars.scrollTop-=Math.ceil((list.top-item.top)*scale)+3
  };
  requestAnimationFrame(reveal);document.fonts?.ready.then(reveal)
 }
 const trail=KicHistory66.note(row,null,true)+KicHistory66.trend(row,state.history);
 if(trail){
  one('.ax-hero',desk)?.insertAdjacentHTML('afterend',trail);
  const strip=one('.strip66',desk);if(strip)strip.scrollLeft=strip.scrollWidth
 }
 if(row.book?.interrupted&&r.device.stage==='stopped'&&!r.withdrawn&&!row.watch?.replacedBy){
  one('.ax-hero',desk)?.insertAdjacentHTML('afterend','<div class="case58"><div><b>전송 상태 확인 필요</b><span>새로 맡기기 전에 기존 검토가 남아 있는지 확인하세요.</span></div>'+ctrl('resumeRoot','전송 상태만 확인','primary',row.id)+'</div>')
 }
 if(row.book?.loans.length){
  const hero=one('.ax-hero',desk);
  if(hero)hero.insertAdjacentHTML('afterend',Follow.hero(row))
 }
 if(checkpointControl(row)&&!row.book)one('.ax-shortcuts',desk).insertAdjacentHTML('afterbegin',checkpointControl(row));
}
function localTask(){
 const row=currentRun(3);
 if(row.report.withdrawn)return watchDetail(row);
 const query=prompt.value.trim()||'보고 비율과 약정 한도를 비교하고 필요한 증빙을 정리해 주세요.';
 const input={...row.input,query,rules:inputs(3).rules};
 if(hosted)return prepare(3,{...input,parent:row.id});
 const out=runNow(input,'file',{parent:row.id,startTab:primaryView(input)});
 if(out){prompt.value='';prompt.dispatchEvent(new Event('input',{bubbles:true}))}
}
function attachToCase(i,files){
 if(hosted&&i!==3)return prepare(3,{query:prompt.value.trim(),files});
 if(i===3&&currentRun(3).report.withdrawn)return watchDetail(currentRun(3));
 const base=currentRun(i);
 if(i===3){
  if(base.input.standard&&files?.length)return say('표준 양식의 원문은 보완 자료 등록에서 고칠 수 있습니다.');
  prepare(3,{...base.input,query:prompt.value.trim(),parent:base.id,files});
 }else prepare(i,{...inputs(i),requireExtra:true,parent:base.id,files})
}
function sync(touring=false){
 if(!desk||desk.hidden||(study&&touring!==true))return;
 const i=caseIndex();
 const why=['회사는 약정을 지켰다고 보고했습니다. 검산하려면 서명된 확인서와 산출표가 필요합니다.','회사는 약정을 지켰다고 보고했습니다. 서명된 준수확인서는 따로 확인해야 합니다.','공시한 개장 전 비용 중 약정 EBITDA에 실제로 더한 금액은 확인되지 않았습니다.'];
 for(let j=0;j<3;j++){
  const latest=dataFor(j),thisRun=materialize(latest||recorded(nextKey(j))),r=thisRun.report;
  const saved=editOf(thisRun),legacy=records[j],issue=status(j);
  const pending=!study&&state.jobs.some(x=>x.state==='running'&&x.c===j);
  let statusText=['판단 보류','자료 보완','조항 검토'][j];
  let msg=why[j],next=['완화기간과 가산액 증빙 요청','서명된 준수확인서 요청','비용 분류와 약정 정의 대조'][j],label='자료 요청서 검토';
  if(latest){
   statusText=r.flags.length?'원문 확인':r.stage==='missing'?'근거 부족':'판단 보류';
   next=r.items[0]?.what||r.form?.open?.[0]?.next||'원문 확인';msg=r.firstIssue;
  }
  const rs=replyState(thisRun);if(rs.any){next='수기 대조 '+rs.done+' / '+rs.total+' · '+(r.a==null?'비율 확인 필요':'근거 재검토');msg='요청 '+rs.total+'개 중 '+rs.done+'개 직접 대조. '+r.firstIssue}
  if(saved.text||saved.reason){next=saved.reason?'보완 요청 사유와 자료 재검토':'수정한 요청서 검토';label=next}
  if(pending){statusText='새 검토 중';if(j===i)msg='이전 검토 결과입니다. 새 답변이 도착하면 검산 후 갱신합니다.'}
  AstraDesk.update({caseIndex:j,next,status:statusText,reason:msg,draftLabel:label})
 }
 AstraDesk.updatePersonal(localRows());
 const row=currentRun(i);
 if(i===3)drawCurrent(row);
 refreshDiscussion(i,row);if(i!==3)latestHero(i,row);
 watchBadge();watchStrip(row);
 layOutSentences(desk,'.ax-verdict p,.ax-said>div,.w-network p,.kc-pending p');
 const card=one('.ax-hero',desk),copy=card?.querySelector('.ax-verdict p');
 const basic=i===0&&copy?.textContent.includes('회사는 약정을 지켰다고 보고했습니다.')&&copy.textContent.includes('산출표가 필요합니다.');
 if(i!==3)card?.classList.toggle('is-hain',!!basic);
 if(basic)copy.innerHTML='<span>회사 보고</span><strong>약정 준수</strong><span>검산에 필요</span><strong>서명된 확인서와 산출표</strong>';
 if(i===0)all('.ax-values .ax-value',desk).forEach((a,n)=>a.dataset.passage=n?'H5':'H1');
 one('.sheet53.saved',desk)?.remove();
 if(hosted&&basic&&row.kind==='archive'&&i===0&&!row.report.flags.length&&!row.report.omit.length&&!state.jobs.some(x=>x.state==='running'&&x.c===i)){
  const sheet=document.createElement('div');
  Collab.mount(sheet,row,{archive:true,edited:!!(editOf(row).text||pendingText(row)),open:(key,id)=>{
   if(key==='classic'){
    sheet.remove();
    one('.ax-hToggle',desk)?.focus({preventScroll:true});
    const back=document.createElement('button');back.className='ax-btn ax-outline return53';back.textContent='원문 대조로 돌아가기';
    back.onclick=()=>{back.remove();sync()};one('.ax-shortcuts',desk).prepend(back);return
   }
   result(row,key,id)
  }});
  one('.return53',desk)?.remove();card.before(sheet)
 }
 const bar=one('.ax-bar',desk);
 if(bar&&!one('.ax-more',bar)){
  const extra=document.createElement('button');extra.type='button';extra.className='ax-btn ax-attach ax-more';extra.dataset.w='live-home';bar.insertBefore(extra,one('.ax-send',bar));
 }
 const live=one('.ax-more',desk);
 if(live){
  live.hidden=i===3;
  bar.classList.toggle('has-live',(hosted||service.live)&&i!==3);
  const local=one('.ax-send',bar);
  local.title=hosted&&i===3&&row.input.useDevice!==false?'같은 원문 행으로 Claude에 다시 맡기기':'이 탭에서 문단 분류와 검산 실행 · 외부 전송 없음';
  local.firstChild.textContent=i===3?(row.report.withdrawn?'수신 내역 확인':hosted&&row.input.useDevice!==false?'Claude 재검토':'이 안건 다시 검토'):hosted?'원문 대조':service.live?'빠른 검토':'이 탭에서 검토';
  if((hosted||service.live)&&bar.lastElementChild!==live)bar.appendChild(live);
  live.textContent=hosted?(i===0?'공시 전문 검토':'Claude 실시간 검토'):service.live?'두 AI에 맡기기':'두 AI 검토 기록';
  live.title=hosted?(i===0?'Hain 10-Q 본문과 표 전체를 두 심의관에게 맡기기':'새 검토에서 공시 원문과 질문을 확인하고 서버의 두 심의관에게 맡기기'):service.live?'공개 문단과 모델 확인 후 새로 실행':'저장된 독립 검토와 상호 검증 원문 보기';
  if(Session.info.recordedOnly){
   live.textContent='저장된 의견 보기';live.title='이 안건의 독립 의견과 상호 검증 기록을 확인합니다.'
  }
  if(service.live||hosted)live.insertAdjacentHTML('beforeend',arrow)
 }
 if(hosted&&Session.info.hiring&&!study)KicPractice.mount(row);
 if(study&&i===0&&hosted&&(Session.info.reviewAccess==='archive'||Session.metered?.()&&!Session.stale&&Session.info.remaining===0)){
  const actions=one('.ax-shortcuts',desk);
  if(actions&&!one('[data-pr=example]',actions))actions.insertAdjacentHTML('afterbegin','<button class="pr-short" type="button" data-pr="example">회신 검토 체험</button>')
 }
 const rec=one('[data-action=records]',desk);
 if(rec){
  one('.w-count',rec)?.remove();
  if(state.history.length)rec.insertAdjacentHTML('beforeend','<small class="w-count">'+state.history.length+'</small>')
 }
}
function rerun(base,attached){
 if(base.report.withdrawn)return watchDetail(base);
 const inx=base.input;
 prepare(inx.i,{...inx,parent:base.id,query:inx.query||(attached?'회신으로 요청서를 다시 검토해 주세요.':''),useDevice:hosted&&attached?false:inx.useDevice,reason:editOf(base).reason||'',omit:base.report.omit.filter(v=>!base.report.timeLocked.includes(v)),cutoff:base.report.cutoff,requireExtra:attached});
}
function serverSource(i){
 const row=currentRun(i),r=row.report,meta=D.cases[i];
 if(i===0)return {sourceCase:0,full68:true,unit:'배',cutoff:r.cutoff,query:asked.get(row.id)||'계약별 재무약정 전체를 검토해 주세요. 담보부와 전체 레버리지 상한, 이자보상비율 하한을 각각 대조하고 이후 개정의 적용 시점을 알려 주세요.',useDevice:true};
 const question=['적격 인수 예외가 적용되면 이번 분기 한도는 몇 배인가요?','서명한 준수확인서와 제출 요건을 검토해 주세요.','개장 전 비용 중 실제 가산액과 프로젝트별 근거를 검토해 주세요.'][i];
 return {sourceCase:i,name:meta.name,period:meta.period,unit:r.unit,cutoff:r.cutoff,query:asked.get(row.id)||(!row.receipt&&row.input.query)||question,extra:R.asRows(R.publicText(i,r.omit)),useDevice:true};
}
function openServerReview(i){
 const opts=serverSource(i);
 prepare(3,{...opts,query:prompt.value.trim()||opts.query});
}
function homeTask(i,forLive=false){
 const q=inputs(i),recent=currentRun(i);
 if(!q.query&&forLive)return recent;
 if(!q.query)q.query='분기 공시와 약정 한도를 다시 검토해 주세요.';
 if(recent.kind!=='archive'&&!/원문 전체|모두 복원|초기 자료/.test(q.query)){
  q.omit=recent.report.omit.filter(v=>!recent.report.timeLocked.includes(v));q.cutoff=recent.report.cutoff;q.extra=recent.input.extra||[];q.notes=recent.input.notes||[];
 }
 if(forLive){
  try{R.analyze(q)}catch(t){prepare(i,{...q,error:t.message});return}
 }
 const out=runNow(q,q.extra?.length?'file':'local',{parent:recent.id});
 if(out){prompt.value='';prompt.dispatchEvent(new Event('input',{bubbles:true}))}
 return out
}
function officeAction(t,b){
 const i=caseIndex();
 switch(t){
 case 'new':prepare(3);break;
 case 'attach':if(i===3&&currentRun(i)?.book?.loans?.length)return Follow.open(currentRun(i));attachToCase(i);break;
 case 'run':{
  const row=currentRun(i);
  if(row.report.withdrawn)return watchDetail(row);
  if(hosted&&i===3){localTask();break}
  if(answerHere(row,prompt.value))break;
  if(needsChoice(prompt.value.trim(),i)){clarify(row,prompt.value.trim());break}
  if(i===3)localTask();else if(hosted&&!prompt.value.trim())result(row,'sources');else homeTask(i);break
 }
 case 'revise':rerun(currentRun(i),false);break;
 case 'sources':library();break;
 case 'evidence':if(b.dataset.passage)result(currentRun(i),'sources',b.dataset.passage);else library(i,+b.dataset.doc);break;
 case 'records':recordPage();break;
 case 'team':teamPage(i);break;
 case 'setup':setupPage();break;
 case 'detail':if((!i||currentRun(i)?.report.caseId===0)&&b.dataset.mode==='stress')calcSide(currentRun(i));else result(currentRun(i));break;
 case 'raw':raw(+b.dataset.role);break;
 case 'draft':result(currentRun(i),'draft');break;
 case 'memo':result(currentRun(i),'memo');break;
 case 'history':historyView();break;
 case 'reply':if(i===3&&currentRun(i)?.book?.loans?.length)return Follow.open(currentRun(i));if(i===3&&currentRun(i).input.standard)rerun(currentRun(i),false);else responseForm(currentRun(i));break;
 }
}
function exportReport(){
 if(sharedLetter(active)){
  const conflict=KicDue.issue(editOf(active).text||letterReport(active).draft,letterReport(active).draft);
  if(conflict)return warning(conflict.message);
 }
 const r=active.report,p=active.parent&&entryBy(active.parent);
 const bundle=Follow.snapshot(active);
 const html=KicReport.render({entry:{...active,report:bundle?.report||letterReport(active)},contracts:bundle?.contracts,edits:bundle?{}:editOf(active),reply:replyState(active),previous:p?materialize(p):null,kind:titleOf(active),savedBy:Session.employee});
 const name=(r.meta.prefix||'신규')+'_'+r.meta.period+'_약정검토서.html';
 download(name,html,'text/html;charset=utf-8');
 say('검토서에 선택한 원문과 회신 기록을 함께 담았습니다.')
}
function receiptExport(){
 const bundle=Follow.snapshot(active),r=bundle?.report||letterReport(active);
 const file={kind:active.kind,savedBy:Session.employee,watch:active.watch,recipient:r.recipient,hold:r.withdrawn||r.device?.disputed&&r.device.message||'',device:r.device,recorded:active.when,query:r.plan.query,period:r.meta.period,company:r.meta.name,asOf:r.cutoff,afterCutoff:r.timeLocked,selected:r.ids,missing:r.omit,restore:r.restore,decision:r.decision,flags:r.flags,firstIssue:r.firstIssue,items:tracked(active),math:r.main,stress:r.sim,form:r.form,notes:active.input.notes||[],inputs:r.rows,cross:r.cross,permission:r.permission,changes:r.changes,route:r.route,independent:[r.basis,r.counter],receipt:active.receipt,operator:editOf(active),replies:replyState(active).values,draft:editOf(active).text||r.draft,originalDraft:r.draft,memo:r.memo};
 if(bundle){
  file.contracts=bundle.contracts;file.draft=r.draft;
  file.originalDraft=bundle.contracts.map(x=>x.auto).join('\n\n');
  file.replies=bundle.contracts.map(x=>({contract:x.id,closed:x.closed,sources:x.sources}));
  file.operator=bundle.contracts.map(x=>({contract:x.id,edited:x.edited,note:x.note,due:x.due,hold:x.hold}))
 }
 download('AI_심의관_'+r.meta.period+'_검토.json',JSON.stringify(file,null,2),'application/json')
}
function commitLetter(entry,text,reject=false,reason=''){
 const prev=editOf(entry),before=prev.text||currentReport(entry).draft;
 if(reject&&!reason)throw Error('보완 요청 사유를 적어 주세요.');
 if(!reject&&(!text||(text===before&&!prev.reason)))throw Error('수정한 내용이 없습니다. 문안을 고친 뒤 보관하세요.');
 let parsed;
 if(!reject){
  const conflict=KicDue.issue(text,currentReport(entry).draft);
  if(conflict)throw Error(conflict.message);
  parsed=trackText(entry,text)
  if(parsed.requests.length>50)throw Error('한 번에 50개까지 대조할 수 있습니다. 요청서를 나눠 주세요.');
  const old=replyState(entry),notes=replyNotes.get(entry.id),mirror={_log:old.saved._log||[]};
  for(const q of parsed.requests){
   const n=old.requested.findIndex(x=>x.what===q.what);
   if(n>=0)mirror['item:'+q.what]=old.values[n]
  }
  if(notes)replyNotes.set(entry.id,parsed.requests.map(x=>notes[old.requested.findIndex(y=>y.what===x.what)]||{file:'',proof:'',checked:false}));
  if(old.any||mirror._log.length)state.mirror[entry.id]=mirror;
  writing.delete(entry.id)
 }else if(text===before)writing.delete(entry.id);
 const base61=sharedLetter(entry)?currentReport(entry).draft:undefined;
 const record={base61,text:reject?(prev.text||''):text,reason:reject?reason:'',time:new Date().toISOString()};
 state.edits[entry.id]={...prev,...record,...(parsed?{requests:parsed.requests,outside:parsed.outside}:{}),changes:[record,...(prev.changes||[])]};
 if(sharedLetter(entry)){
  const saved=state.edits[entry.id];
  if(!reject)KicWork.stamp(entry,null).edits={draft:text===base61?'':text,base:base61,requests:saved.requests};
 }
 changeLog(entry,reject?'요청서 보완 요청':'요청서 수정본 보관');
}
function keeper(reject){
 try{
  const raw=el('w-draft').value.trim(),before=currentReport(active).draft;
  commitLetter(active,raw,reject,el('w-return').value.trim());
  if(!reject)KicHistory66.save('w-draft',active,null,before,raw)
 }catch(err){return warning(err.message)}
 result(active,'draft');say(reject?'보완 요청 사유를 남겼습니다.':'수정한 요청서를 이 탭에 보관했습니다.')
}
async function act(a,v,b){
 if(Session.info.recordedOnly&&['folder','connect','nativeFolder','startFolder','scanFolder'].includes(a))return prepare(3);
 if(a.startsWith('follow-'))return Follow.act(a.slice(7),v);
 if(a==='logout')return Session.lock();
 if(a==='seal')return checkpointDialog(entryBy(v));
 if(a==='sealConfirm')return seal(active);
 if(a==='resume'){if(dialog.open)shut();return resume()}
 if(a==='hideResume'){hideNotice=true;lostLocal=false;try{sessionStorage.removeItem(temporaryKey)}catch{}return sync()}
 if(active&&replyNotes.has(active.id)&&['receipt','exportReport'].includes(a)&&!pendingText(active))return responseForm(active),warning('작성 중인 대조 기록을 먼저 보관하세요.');
 if(active&&!active.book?.loans.length&&pendingText(active)&&['receipt','exportReport'].includes(a))return result(active,'draft'),warning('작성 중인 요청서를 먼저 보관하세요.');
 if(active?.report?.withdrawn&&['copy','docSave','replyCurrent','saveResponse','checkResponse','replyFile','attachMore'].includes(a))return warning('근거가 바뀌어 사용을 보류했습니다. 문서함을 확인하세요.');
 const i=caseIndex();
 switch(a){
 case 'folder':{
  AstraDesk.closeMenu();
  folderPage();break
 }
 case 'connect':await Watch.choose(v,false);break;
 case 'nativeFolder':await Watch.choose(v,true);break;
 case 'startFolder':folderEpoch++;folderAI=!!el('judge-folder')?.checked;Follow.folderStart(!!el('keep-folder58')?.checked);await Watch.start();break;
 case 'stopFolder':folderEpoch++;folderAI=false;Follow.folderStop();Device.cancelFolder();await Watch.stop();break;
 case 'resumeRoot':recoverRoot(entryBy(v));break;
 case 'scanFolder':await Watch.scan(true);break;
 case 'watchReview':viewReviewCard(entryBy(v));break;
 case 'openWatch':toWatchItem(v);break;
 case 'reviewDelta':watchDetail(entryBy(v));break;
 case 'ackWatch':{
  const item=entryBy(v);if(!item?.watch||item.watch.replacedBy||item.report.withdrawn)return;
  item.watch.readAt=watchNow();changeLog(item,'담당자 수신 확인 · 판단 보류');watchDetail(item);break
 }
 case 'saveSample':{
  const lines=sampleText.split('\n'),k=v==='actual'?1:2;
  download('Hain_'+(k===1?'보고비율':'약정한도')+'.txt',[lines[0],lines[k]].join('\n')+'\n','text/plain;charset=utf-8');break
 }
 case 'deviceView':viewReviewCard(currentRun(i));break;
 case 'cardBack':viewReviewCard(active);break;
 case 'cardSource':result(currentRun(i),'sources',v);break;
 case 'cardNotes':result(currentRun(i),'agents');break;
 case 'cardReport':result(currentRun(i),'review');break;
 case 'deviceDraft':result(currentRun(i),'draft');break;
 case 'close':shut();break;
 case 'records':recordPage();break;
 case 'setup':setupPage();break;
 case 'team':teamPage(active?.input.i<3?active.input.i:i);break;
 case 'teamCase':teamPage(+v);break;
 case 'teamKey':teamPage(S.data[v].case,v);break;
 case 'saveBench':download('배정시험.json',JSON.stringify(S.summary,null,2),'application/json');break;
 case 'new':prepare(3);break;
 case 'attach':if(i===3&&currentRun(i)?.book?.loans?.length)return Follow.open(currentRun(i));attachToCase(i);break;
 case 'scale':{
  const chart=b.closest('.kc-chart'),row=dialog.contains(b)?active:currentRun();
  if(!chart||!row||!KicCompare.check(row.report)?.ready)return;
  scaleByRun.set(row.id,chart.dataset.view==='all'?'focus':'all');
  const host=chart.parentElement;
  chart.outerHTML=compareMarkup(row);one('.kc-zoom',host)?.focus({preventScroll:true});break
 }
 case 'trend66':{
  const t=entryBy(v),p=t&&KicCompare.check(t.report);
  if(p?.ready&&KicHistory66.scope(t))showNumber(t,b.dataset.field,b.dataset.field==='actual'?p.a.id:p.l.id);
  break
 }
 case 'point':showNumber(dialog.contains(b)?active:currentRun(),b.dataset.field,v);break;
 case 'open-step':{
  const row=currentRun(i);agentStage=+v===0?'independent':+v===1?'cross':'compare';
  openReview(row,+v===2?'draft':+v===3?'review':row.receipt?'agents':+v===0?'sources':row.report.direct?'agents':'review');break
 }
 case 'hero-pin':{
  const row=currentRun(i);if(row.report.ids.includes(v))result(row,'sources',v);else rerun(row,false);break
 }
 case 'live-home':{
  if(i===3)return;
  if(Session.info.recordedOnly){showArchived(nextKey(i));break}
  if(hosted){openServerReview(i);break}
  if(!service.live){showArchived(nextKey(i));break}
  const row=homeTask(i,true);if(row){active=row;chooseLive()}break
 }
 case 'oldHistory':shut();historyView();break;
 case 'archiveTrend':shut();go(1);break;
 case 'confirmTask':{
  if(!Object.hasOwn(routes,v))break;
  if(v==='sources'||v==='memo')result(active,v);
  else answerHere(active,routes[v]);
  break
 }
 case 'askCase':answerHere(active,v);break;
 case 'replyCurrent':if(active?.book?.loans.length)return Follow.open(active);responseForm(active);break;
 case 'replyFile':case 'checkResponse':case 'saveResponse':saveResponse(a);break;
 case 'inbox':shut();go(0);break;
 case 'log':shut();logBook();break;
 case 'oldMemo':{const j=active.input.i;shut();memo(j);break}
 case 'tab':if(v==='agents')agentStage='compare';result(active,v);break;
 case 'costProof':{
  const row=currentRun(3);
  if(row&&costPanel(row.report))result(row,'sources','B4');
  break
 }
 case 'home-source69':{
  const run=currentRun(i),[index,key]=v.split('|');
  const mark=run?.report?.filing?.facilities?.[+index]?.marks?.[key];
  if(!mark||!run.book?.loans?.[+index])break;
  KicDocket.select(run,run.book.loans[+index].id);run.target69=key;
  result(run,'sources',mark.row);break
 }
 case 'clause-source69':{
  const m=window.KicCoverage.linkedClause(active.report.filing,v);
  if(!m?.ref)break;
  active.clause69=m;
  try{result(active,'sources',m.ref)}finally{delete active.clause69}
  const hit=one('.w-quote mark',dialog);
  if(hit)requestAnimationFrame(()=>{if(hit.isConnected)hit.scrollIntoView({block:'center',behavior:'instant'})});
  break
 }
 case 'term-source69':{
  const t=active.report.filing?.coverage?.other?.[+v];
  if(!t?.ref)break;
  active.termFocus69=+v;
  try{result(active,'sources',t.ref)}finally{delete active.termFocus69}
  const hit=one('.w-quote mark',dialog);
  if(hit)requestAnimationFrame(()=>{if(hit.isConnected)hit.scrollIntoView({block:'center',behavior:'instant'})});
  break
 }
 case 'metric-source69':{
  const [index,key]=v.split('|'),loan=active.report.filing?.facilities?.[+index],mark=loan?.marks?.[key];
  if(!mark)break;
  KicDocket.select(active,active.book?.loans?.[+index]?.id);active.target69=key;
  result(active,'sources',mark.row);
  break
 }
 case 'hain68':{
  const id=hain68(active)?.[v];
  if(id&&active.report.rows.some(x=>x.id===id)){
   result(active,'sources',id,{index68:true});
   const hit=one('.w-quote mark',dialog);
   if(hit)requestAnimationFrame(()=>{
    if(!hit.isConnected)return;
    const box=hit.getBoundingClientRect(),body=one('.w-body',dialog).getBoundingClientRect();
    if(box.bottom>Math.min(innerHeight,body.bottom)-30||box.top<body.top)hit.scrollIntoView({block:'center',behavior:'instant'})
   })
  }
  break
 }
 case 'source':{
  if(!active?.report?.rows.some(r=>r.id===v))return warning('현재 검토에서 제외한 문단입니다.');
  const metricIndex=b?.closest('[data-metric69]')?.dataset.metric69??null;
  const q=el('in-source')?.value;result(active,'sources',v,{metricIndex});
  if(q){el('in-source').value=q;filterSources()}break
 }
 case 'past':result(entryBy(v));break;
 case 'calcRate':el('calc-cut').value=v;calcLocal();break;
 case 'calcSave':runNow({...inputs(0),query:'약정 EBITDA '+el('calc-cut').value+'% 감소 가정'},'local',{parent:active.id});break;
 case 'edited':result(entryBy(v),'draft');break;
 case 'stage':agentStage=v;result(active,'agents');break;
 case 'exportReport':exportReport();break;
 case 'receipt':receiptExport();break;
 case 'saveDraft':keeper(false);break;
 case 'reject':keeper(true);break;
 case 'copy':if(v==='w-draft'&&!KicDue.check(el(v)))break;try{await navigator.clipboard.writeText(el(v).value);say('복사했습니다.')}catch{el(v).select();warning('문안을 선택했습니다. 복사 단축키를 눌러 주세요.')}break;
 case 'docSave':if(v==='w-draft'&&!KicDue.check(el(v)))break;download((v==='w-memo'?'검토메모_':'요청초안_')+active.report.meta.period+'.txt',el(v).value);break;
 case 'amend':rerun(active,false);break;
 case 'attachMore':rerun(active,true);break;
 case 'when':el('w-cutoff').value=v;previewDate();break;
 case 'all-on':all('[data-pass]',dialog).forEach(x=>x.checked=true);el('w-query').value='';break;
 case 'detach-pre':stashForm();if(flow.query===flow.pre61?.question)flow.query='';flow.pre61=null;renderForm();break;
 case 'separate66':return pair66();
 case 'unpair66':{
  if(!flow?.unpaired66)return;
  stashForm();
  if(flow.files.length||flow.text.trim())return warning('추가한 자료를 먼저 확인하세요.');
  Object.assign(flow,flow.unpaired66,{standard:null,unpaired66:null});return renderForm()
 }
 case 'trial66':return window.KicTrial();
 case 'rec66':{
  const s=el('sec-pick');if(!s||s.disabled||flow.loading||useStandard()||!['18','31'].includes(v))return;
  if(!el('w-query').value.trim())el('w-query').value=v==='18'?'계약별 한도와 발효 조건을 구분하고 추가 증빙을 정리해 주세요.':'총부채와 담보부 부채의 지표별 검사 시점과 한도를 비교해 주세요.';
  s.value='full'+v;return s.oninput()
 }
 case 'sample':return useSample();
 case 'example':{
  const box=el('w-query');box.value=flow.i===3&&box.value.trim()===v?'':v;
  box.dispatchEvent(new Event('input',{bubbles:true}));if(flow.i!==3||window.innerWidth>840)box.focus({preventScroll:true});
  break
 }
 case 'unpick':stashForm();if(flow.files[+v]?.rows[0]?.full){flow.name='';flow.period='';flow.locked.clear();flow.auto={}}flow.files.splice(+v,1);renderForm();break;
 case 'submit':checkAndSubmit70();break;
 case 'capacity70':Session.capacity().then(capacity70);break;
 case 'archive70':KicPractice.open('review','sample');break;
 case 'archive':agentStage='compare';showArchived(v);break;
 case 'correction':{
  const j=v!==''?+v:view==='result'?active.input.i:i;
  const src=view==='result'&&active.input.i===j?active.id:'';
  trainPage(j,null,src);break
 }
 case 'rule':trainPage(ruleTest.i,v,ruleTest.sourceId);break;
 case 'adopt':adopt();break;
 case 'undo':{
  const r=state.rules.find(x=>x.id===v&&x.enabled);if(!r)return;
  r.enabled=false;r.ended=new Date().toISOString();journal('교정 해제 · '+R.policies[r.kind].title);
  if(view==='records')recordPage();else trainPage(r.i,r.kind);
  say('다음 검토부터 적용을 해제했습니다. 과거 요청서는 유지됩니다.');break
 }
 case 'startListening':startListening();break;
 case 'stopListening':receiver?.close();receiver=null;state.listening=false;journal('시험 수신 대기 종료');setupPage();break;
 case 'arrive':await receive(+v);break;
 case 'sampleSave':download(demoFixtures[+v].file,demoFixtures[+v].text,+v?'application/json':'message/rfc822');break;
 case 'prelive':chooseLive(null,v||'adaptive');break;
 case 'sendPublic':await sendPublic();break;
 case 'job':{const j=state.jobs.find(x=>x.id===v);if(j)jobPage(j);break}
 }
}
function filterSources(){
 const q=el('in-source').value.toLowerCase().trim();let visible=0;
 for(const b of all('button[data-idx]',dialog)){
  const p=active.report.rows[+b.dataset.idx];
  b.hidden=![p.text,p.id,p.label,p.file,p.where].join(' ').toLowerCase().includes(q);
  if(!b.hidden)visible++
 }
 el('no-search').hidden=!!visible
}
desk.addEventListener('astra:select',()=>{
 const chosen=caseIndex();
 if(chosen!==3)current=chosen;
 try{history.replaceState(null,'',chosen===3?'#local':'#home'+chosen)}catch{}
 sync()
});
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button[data-w]');
 if(b){act(b.dataset.w,b.dataset.v||'',b).catch(err=>warning(err.message));return}
 const x=ev.target.closest('#astra button[data-action]');
 if(x)try{officeAction(x.dataset.action,x)}catch(err){say('작업을 열지 못했습니다. '+err.message)}
});
function watchIntake(field){
 if(view!=='prepare'||!flow||flow.i!==3)return;
 if(field.id==='w-query')markTask();
 if(el('w-status').textContent)el('w-status').textContent='';
 for(const node of all('[aria-invalid]',dialog)){node.removeAttribute('aria-invalid');node.removeAttribute('aria-errormessage')}
 if(field.id.startsWith('reg-')&&el('confirm66'))el('confirm66').checked=false;
 if(['w-name','w-period','w-unit'].includes(field.id)){
  if(el('confirm66'))el('confirm66').checked=false;
  const k=field.id.slice(2);
  if(field.value)flow.locked.add(k);else flow.locked.delete(k)
 }
 intakeHint(field.id==='w-text')
}
dialog.addEventListener('input',ev=>{if(['w-draft','w-return'].includes(ev.target.id)){rememberWriting();if(ev.target.id==='w-draft')one('.rv-added',dialog)?.remove()}watchIntake(ev.target);if(ev.target.id==='in-source')filterSources();if(ev.target.id==='calc-cut')calcLocal();if(view==='response')responseProgress(ev.target)});
dialog.addEventListener('change',ev=>{
 if(ev.target.id==='w-device')capacity70();
 if(ev.target.id==='w-recipient')changeRecipient(ev.target);
 if(ev.target.id==='w-company')switchForm(+ev.target.value);
 if(ev.target.id==='w-cutoff'){previewDate();layOutSentences(dialog,'#w-when-rule')}
 if(ev.target.id==='w-file')readFiles(ev.target.files);
 if(['w-name','w-period','w-unit'].includes(ev.target.id))watchIntake(ev.target)
});
for(const node of [desk,dialog]){
 node.addEventListener('dragover',ev=>{if(ev.dataTransfer.types.includes('Files'))ev.preventDefault()});
 node.addEventListener('drop',ev=>{
  if(!ev.dataTransfer.files?.length)return;
  ev.preventDefault();
  if(view==='prepare')readFiles(ev.dataTransfer.files);
  else if(!dialog.open)attachToCase(caseIndex(),ev.dataTransfer.files)
 })
}
// 안내는 공개한 실행 기록으로 격리한다. 기존 입력·작업·수정본이나 회신 여부를 보관하지 않는다.
const guideDesk={
 startNew(){AstraDesk.closeMenu();prepare(3)},
 empty(){return !lostLocal&&!canResume&&!state.history.length&&!state.jobs.length&&!state.listening&&!Object.keys(state.edits).length&&!Object.keys(state.mirror).length&&!prompt.value&&!desk.hidden&&caseIndex()===0&&!dialog.open},
 enter(){
  if(study||dialog.open||desk.hidden||busy)return false;
  const search=el('astraSearch');
  study={index:caseIndex(),local:desk.dataset.local,x:scrollX,y:scrollY,search:search.value,menu:search.hidden,
   rail:one('.ax-side',desk).scrollTop,stress:!!one('.ax-chart[data-view="stress"]',desk),agentStage,focusId,currentTab,active};
  search.value='';search.hidden=true;one('[data-action=search]',desk).setAttribute('aria-expanded','false');
  desk.setAttribute('data-studying','');
  guideDesk.select(0);return true
 },
 select(i){
  if(!study||![0,1].includes(i))return;
  guideDesk.close();AstraDesk.select(i);sync(true);
 },
 close(){
  if(!study)return;
  if(dialog.open){studyClose++;dialog.close()}
  dialog.removeAttribute('data-coach-preview');view='';active=null
 },
 open(btn){
  if(!study||!desk.contains(btn)||dialog.open)return false;
  if(btn.dataset.s==='draft'||btn.dataset.s==='sources'&&btn.dataset.id==='H1'){
    const isSource=btn.dataset.s==='sources';
    dialog.setAttribute('data-coach-preview',isSource?'evidence':'draft');
    result(currentRun(0),isSource?'sources':'draft',isSource?'H1':'');return dialog.open
  }
  const which=btn.dataset.action;
  if(!(['evidence','draft','reply'].includes(which))||which==='evidence'&&btn.dataset.passage!=='H1')return false;
  dialog.setAttribute('data-coach-preview',which);
  officeAction(which,btn);
  return dialog.open
 },
 leave(nextCase=false){
  if(!study)return;
  const prior=study;guideDesk.close();study=null;
  const index=nextCase?1:prior.index;
  const search=el('astraSearch');search.value=prior.search;search.hidden=prior.menu;
  one('[data-action=search]',desk).setAttribute('aria-expanded',String(!prior.menu));
  desk.removeAttribute('data-studying');
  agentStage=prior.agentStage;currentTab=prior.currentTab;focusId=prior.focusId;active=prior.active;
  if(!desk.hidden){
   if(index<3)current=index;AstraDesk.select(index,prior.local);sync();
   if(nextCase)try{history.replaceState(null,'','#home1')}catch{}
   else if(prior.stress)AstraDesk.setRange(true);
   one('.ax-side',desk).scrollTop=prior.rail;
   window.scrollTo(nextCase?0:prior.x,nextCase?0:prior.y)
  }
 }
};
window.addEventListener('kic-loan-focus',event=>{
 const row=event.detail;
 if(!row?.book)return;
 if(row.book.remember)Follow.remember(row);
 sync()
});
Follow=KicFollow.setup({
 e,ctrl,notify:say,lookup:entryBy,download,card:viewReviewCard,source:(r,id)=>result(r,'sources',id),
 mirror:row=>state.mirror[row.id],edit:editOf,pending:pendingText,epoch:()=>folderEpoch,
 rows:()=>state.history.filter(personal),
 refresh:row=>{if(study)return;sync();if(dialog.open&&view==='folder')Watch.refresh()},
 isOpen:()=>dialog.open&&view==='follow',
 live:n=>Watch.state.phase==='active'&&Watch.state.connection===n,
 permitted:n=>folderAI&&Watch.state.phase==='active'&&Watch.state.connection===n,
 select:row=>{active=row;switchOrigin(3,row);sync()},
 modal:(row,t,sub,body,nav)=>{active=row;show('follow',t,sub,body,nav,'folio58')},
 rebuild:s=>{
  const {id,input,kind,when,group,parent,book,watch,bookRevision}=s;
  const report=P.review(input,null,S.data);
  report.inbound=!!watch;report.withdrawn=s.withdrawn||'';report.device=s.device;
  if(s.device?.stage==='done')KicFull.finish(report,s.device,s.device.result,true);
  const row={id,input,kind,when,group,parent,book,watch,bookRevision,restored:when};
  if(book?.selected70)KicDocket.select(row,book.selected70,false);
  Object.defineProperty(row,'report',{value:report,configurable:true});
  return row
 },
 add:(row,s)=>{state.history.push(row);if(s.edit)state.edits[row.id]=s.edit;if(s.mirror)state.mirror[row.id]=s.mirror},
 restored:list=>{
  lostLocal=false;hideNotice=true;
  if(!study&&!dialog.open&&state.history.filter(personal).length===list.length){
   const best=list.find(row=>currentGroup(row)===localRows()[0]?.id)||list[0];
   switchOrigin(3,best);
  }
  sync();say('이 브라우저에 보관한 공시 '+list.length+'건을 열었어요. 문서함 수신은 다시 선택하세요.')
 },
 recover:row=>Device.recover(row,deviceNotice)
});
if(hosted&&Session.info.hiring)KicPractice.init({
 current:()=>dialog.open&&active?.report?active:currentRun(),
 runs:()=>state.history,select:()=>currentRun(),result,prepare,sync,follow:()=>Follow,edit:editOf,
 letter:sharedLetter,
 saveLetter:(entry,draft)=>{
  if(pendingText(entry))throw Error('자료 요청서에 쓰던 수정본을 먼저 보관하세요.');
  const prev=editOf(entry);
  if(draft!==(prev.text||letterReport(entry).draft)||prev.reason)commitLetter(entry,draft)
 },
 letterRefresh:entry=>{
  if(entry&&dialog.open&&view==='follow')return Follow.resumeReview(entry);
  if(entry&&dialog.open&&active?.id===entry.id&&['draft','memo'].includes(currentTab)&&!pendingText(entry)&&view==='result')result(active,currentTab)
 },
 demo:()=>teamPage(0,nextKey(0),true),build:(input)=>P.review(input,null,S.data),notify:say,
 carry:(row)=>{if(row.book)Follow.remember(row);sync()},
 showContract:(row,v)=>Follow.open(row,v?.id),save:()=>persist()
});
window.Office={sync,guideDesk};
sync();
Follow.restore().catch(()=>say('기기 보관 기록을 확인할 수 없어요. 자동 전송하지 않아요.'));
if(state.listening)openChannel();
discover().then(()=>{
 sync();
 for(const job of state.jobs)if(job.state==='running')watchJob(job);
});
})();

// GPT-6 Codex · 원문에서 계약·회신을 구분하고 같은 차주와 적용일만 연결한다.
(function(G){
'use strict';
const norm=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9가-힣]+/g,' ').trim();
const clean=v=>v.replace(/\s+/g,' ').replace(/^[| ]+|[| ]+$/g,'');
const keyOf=v=>norm(v).replace(/^the /,'').replace(/(?: (?:inc|corp|corporation|llc|ltd|limited|lp|company|plc))+$/,'');
const corporate=x=>norm(x).match(/\b(?:llc|inc|corporation|corp|ltd|limited|lp|plc)$/)?.[0]||'';
const sameName=(a,b)=>keyOf(a)===keyOf(b)&&(!corporate(a)||!corporate(b)||corporate(a)===corporate(b));
const legal=x=>x&&!/^(?:na|company|parent|borrower|issuer|inc|group|credit agreement|credit facility|revolving credit facility)$/.test(x);
const match=(text,key)=>legal(key)&&(' '+text+' ').includes(' '+key+' ');
const grades={TOTAL:'총부채',NET:'순부채',SECURED:'담보부',SECURED_NET:'담보부 순부채',FIRST_LIEN:'선순위 담보',FIRST_LIEN_NET:'선순위 담보 순부채',OTHER:'지표 확인'};
if(G.KicCoverage)Object.assign(grades,G.KicCoverage.labels);
const types={agreement:'약정·개정서',certificate:'준수확인서',schedule:'산출표',waiver:'면제·면책 서한',reply:'회신',other:'추가 자료'};
const conditions={ordinary:'당기 적용',conditional:'조건부',not_tested:'공시상 검사 불요',waived:'공시상 당기 면제',unresolved:'적용 확인',default_waiver:'위반 후 면책'};
const names={forecast:'향후 약정 준수 전망과 대응 계획',payment:'이자 납부와 유예 기간 확인',effective:'발효 조건과 후속 개정 내역',adjustment:'기본 한도와 예외 조정 적용 내역',agreement:'한도 조항과 적용 기간 원문',schedule:'약정 산출표와 원장 대사',certificate:'서명된 준수확인서',waiver:'면제·면책의 범위와 효력일',reply:'이행 계획과 다음 검사일'};
const isFull=row=>!!row?.input?.extra?.[0]?.full;
const belongs=(id,f)=>!f.single||f.single.refs?.includes(id)||!f.scan?.separate?.some(other=>other.refs.includes(id));
const tasksFor=(v,f)=>{
 if(v.op&&G.KicCoverage.scopePending(v))return ['agreement'];
 const verify=G.KicCoverage.conflict(v,'waiver','testing','trigger')||v.condition==='waived'||v.condition==='not_tested'||v.condition==='conditional';
 const risky=G.KicCoverage.conflict(v,'breach')||f.chronology?.facility===v.facility||v.condition==='default_waiver'||v.cap&&v.actual&&(v.op?G.KicCoverage.delta(v)<=0:+v.actual>=+v.cap);
 const forecast=!f.facilities&&!verify&&!risky&&f.risks?.some(x=>
  /향후|앞으로|차기|다음 분기|하향|준수.*불확실/.test(x.text)&&/약정|레버리지|상한|한도/.test(x.text)&&
  belongs(x.id,f));
 return ['agreement',...(!verify?['effective']:[]),...(v.quoted?['adjustment']:[]),...(verify||risky?['waiver','reply']:[]),...(!verify?['schedule','certificate']:[]),...(forecast?['forecast']:[])];
};
function splitHtml(text){
 const frag=document.createElement('template');
 frag.innerHTML=text;
 const root=frag.content,removed=[];
 for(const n of root.querySelectorAll('head,style,title,script,iframe,form,object,template,svg,link,meta,noscript,[hidden],img,video,audio'))n.remove();
 for(const n of root.querySelectorAll('*')){
  const s=n.getAttribute('style')||'';
  if(/^(?:ix:header|ix:hidden|ix:resources)$/.test(n.localName)||/display\s*:\s*none|visibility\s*:\s*hidden/i.test(s)){n.remove();continue}
  if(['del','strike','s'].includes(n.localName)||/text-decoration(?:-line)?\s*:[^;]*line-through/i.test(s)){
   const t=clean(n.textContent);if(t)removed.push(t);n.replaceWith(' ');continue
  }
 }
 for(const n of root.querySelectorAll('br,div,p,li,tr,h1,h2,h3,h4,td,th')){
  if(n.matches('td,th'))n.after(' | ');
  else if(!n.closest('td,th')){n.before('\n');n.after('\n')}
 }
 return {lines:root.textContent.split(/[\n\r]+/).map(clean).filter(Boolean),removed}
}
function typeOf(t){
 if(/^(?:8-K|Form 8-K)\b/i.test(t.trim())||/\bForm 8-K\b/i.test(t.slice(0,800)))return 'reply';
 if(/(?:amendment.{0,65}(?:credit agreement|loan agreement)|(?:restated |revolving )credit agreement|loan and security agreement|대출약정서|변경\s*약정서)/i.test(t.slice(0,2400)))return 'agreement';
 if(/waiver (?:and|of|letter)|면제서|면책서/i.test(t))return 'waiver';
 if(/compliance certificate|준수\s*확인서/i.test(t))return 'certificate';
 if(/covenant calculation|산출표|계산서/i.test(t))return 'schedule';
 return 'reply'
}
function html(file,text){
 const {lines,removed}=splitHtml(text);
 const header=lines.slice(0,24).join(' ').slice(0,2200);
 if(/\b10-Q\b|quarterly report/i.test(header)&&!/^(?:EX-10|Exhibit 10|8-K)/i.test(header))return null;
 if(!/^(?:EX-10|Exhibit 10|8-K)|\bFORM +8-K\b/i.test(header)&&typeOf(header)==='reply')return null;
 if(!lines.length||lines.length>4800||lines.some(t=>t.length>14000))throw Error('약정서의 행 수와 길이를 확인하세요. 일부만 읽을 수는 없어요.');
 return {channel:'추가 증빙',id:'',file,companion:true,removed,rows:lines.map((text,i)=>({text,file,where:'추가 증빙 '+(i+1)+'행'})),notes:removed.length?['취소선 '+removed.length+'곳은 이력으로 분리']:[]}
}
function isSupplement(doc){
 if(doc.tracking)return true;
 if(doc.rows[0]?.full)return false;
 if(doc.companion)return true;
 const head=doc.rows.slice(0,24).map(r=>r.text).join(' ').slice(0,2400);
 if(/(?:^|\s)(?:후속\s*자료|회신\s*대상|보완\s*대상|계약별\s*회신|follow.up|reply to)\s*[:：]/i.test(head))return true;
 if(doc.channel==='기관 자료'&&doc.tracking)return true;
 if(/(?:company|차주|회사명)\s*[:：]|[|｜]\s*20\d\d[-.]/i.test(head)&&/(?:보고\s*비율|약정\s*한도)/.test(head))return false;
 return typeOf(head)!=='reply'||/^(?:EX-10|Exhibit 10|8-K)\b/i.test(head)||/\b(?:credit agreement|form 8-k)\b/i.test(head)&&doc.rows.length>24
}
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
const order=x=>Array.isArray(x)?x.map(order):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,order(x[k])])):x;
const digest=x=>G.KicInput.digest(JSON.stringify(order(x)));
const stamp=()=>new Date().toISOString();
function record(row,title,loan='',detail=''){
 const book=row.book;
 if(!book)return;
 book.events.unshift({at:stamp(),title,loan,detail});
 if(book.events.length>120)book.events.length=120
}
function init(row,remember=false){
 if(!isFull(row))return;
 if(!row.book){
  row.book={remember,loans:[],docs:[],events:[],notified:false,rootHash:'',resumeKey:token()};
  record(row,row.watch?'문서함에서 공시 수신':row.input.extra[0].inventory?'검토 자료 등록':'분기보고서 등록','',row.input.extra[0].file);
 }
 return row.book
}
// The extra restriction is specific to the indexed March 2025 10-Q and secured ratio.
// Re-evaluate on restore. Unrelated borrowers and other Hain metrics never inherit it.
function annotate71(row,v){
 const qualifies=!!G.KicReview?.secured71?.(row,v);
 Object.defineProperty(v,'relief71',{value:qualifies,enumerable:false,configurable:true});
}
function prepare(row){
 if(!isFull(row))return;
 const book=init(row);
 const r=row.report,f=r.filing;
 if(!f)return;
 if(book.loans.length){
  for(const v of book.loans){
   annotate71(row,v);
   v.refs=v.refs.filter(id=>belongs(id,f));
   if(tasksFor(v,f).includes('forecast')){
    if(!v.tasks.includes('forecast'))v.tasks.push('forecast')
   }else v.tasks=v.tasks.filter(k=>k!=='forecast')
  }
  return
 }
 const a=r.device.result.steps[2].answer;
 const single=f.single||{facility:a.metric==='NA'?'공시 약정':a.metric,borrower:a.entity==='NA'?r.meta.name:a.entity,basis:a.family?.toUpperCase(),period:r.meta.period,
  actual:f.actual,cap:f.cap,condition:f.condition,reason:f.reasons[0]||'',refs:r.direct.refs};
 const list=f.facilities||(f.coverage?[]:[single]);
 book.loans=list.map((v,i)=>{
  const main=!f.facilities;
  const object={...v,refs:[...new Set([...(v.refs||[]),...(main?(r.direct.refs||[]):[])])].filter(id=>belongs(id,f)&&r.rows.some(x=>x.id===id)),id:'C'+(i+1)};
  if(!object.definition&&/ LLC$| Corp\.?$| Limited$| Inc\.?$/i.test(object.borrower)){
   const defs=r.rows.filter(line=>/references to|the term/i.test(line.text)&&norm(line.text).includes('refer to '+norm(object.borrower)+' '));
   if(defs.length===1)object.identityRef=defs[0].id
  }
  if(object.quoted)object.basis='OTHER';
  if(main){object.actual=f.actual;object.cap=f.cap;object.reason=f.quotedOnly?'':f.reasons[0]||'';object.condition=f.condition}
  object.tasks=tasksFor(object,f);if(f.paymentRisk&&i===0)object.tasks.unshift('payment');object.manual={};object.due='';object.draft='';object.note='';
  return object
 });
 for(const v of book.loans)annotate71(row,v);
 record(row,'심의관 상호 검증 완료','',book.loans.length+(f.coverage?'개 약정 지표 · ':'개 계약 후보 · ')+f.change)
}
function display(v,book){
 if(v.op){
  const sameFacility=book.loans.filter(t=>t.facility===v.facility);
  const borrower=sameFacility.some(t=>t.borrower!==v.borrower);
  const both=sameFacility.some(t=>t.basis===v.basis&&t.borrower===v.borrower&&t.op!==v.op);
  return G.KicCoverage.facilityName(v)+(borrower?' · '+G.KicCoverage.owner(v):'')+' · '+G.KicCoverage.title(v)+(both?' · '+G.KicCoverage.dir(v):'')
 }
 const repeated=book.loans.filter(l=>l.facility===v.facility).length>1;
 const borrower=book.loans.some(l=>l.facility===v.facility&&l.borrower!==v.borrower);
 return v.facility+(borrower?' · '+v.borrower:'')+(repeated?' · '+(grades[v.basis]||v.basis):'')
}
function dateTerms(period){
 const [year,m,d]=period.split('-').map(Number);
 const month='january february march april may june july august september october november december'.split(' ')[m-1];
 return [norm(period),month+' '+d+' '+year,month.slice(0,3)+' '+d+' '+year,year+'년 '+m+'월 '+d+'일',m+' '+d+' '+year]
}
async function documentInfo(doc){
 const rows=doc.rows.map((r,i)=>({id:'E'+(i+1),text:r.text.trim()}));
 if(!rows.length||rows.length>4800||rows.some(r=>!r.text||r.text.length>14000)||new TextEncoder().encode(JSON.stringify(rows)).length>680000)throw Error('보완 문서가 너무 길거나 비어 있어요. 4,800행과 680,000바이트 범위를 확인하세요.');
 const text=rows.map(x=>x.text).join('\n');
 const labels={};
 for(const [k,exp] of Object.entries({facility:/^(?:계약명|계약|계약 번호|contract|facility)[ \t]*[:：][ \t]*([^\n|]{1,165})/im,borrower:/^(?:차주|borrower)[ \t]*[:：][ \t]*([^\n|]{1,165})/im,period:/^(?:기준일|period|as of)\s*[:：]\s*(20\d\d-\d\d-\d\d)/im,issuer:/^(?:회사명|issuer|company)[ \t]*[:：][ \t]*([^\n|]{1,124})/im})){
   const list=[...new Set([...text.matchAll(new RegExp(exp.source,'gim'))].map(m=>m[1].trim()))];
   if(list.length>1)labels.ambiguous=true;
   if(list[0])labels[k]=list[0]
 }
 if(doc.tracking)for(const [k,v] of Object.entries(doc.tracking)){if(labels[k]&&norm(labels[k])!==norm(v))labels.ambiguous=true;else labels[k]=v}
 const hash=await digest({active:rows,removed:doc.removed||[]});
 return {file:doc.file.slice(0,180),kind:doc.channel==='편지 파일'||doc.channel==='기관 자료'?'reply':typeOf(text),
  rows,removed:doc.removed||[],hash,labels,at:stamp(),status:'waiting',source:doc.channel||'직접 첨부',fixture:!!doc.fixture}
}
function definedName(row,v){
 if(v.definition&&row.report.rows.some(x=>x.id===v.definition&&norm(x.text).includes(norm(v.borrower))))return {name:v.borrower,id:v.definition};
 const matches=[];
 for(const r of row.report.rows){
  for(const m of r.text.matchAll(/(?:references\s+to|the term)\s+["“']([^"”']{1,70})["”']\s+(?:refers? to|means)\s+([^,;]{2,100}?\b(?:LLC|Corp\.?|Corporation|Inc\.?|Limited|L\.P\.|Ltd\.?))(?=,|;|\s+and|\s*\.)/gi)){
   if(norm(m[1])===norm(v.borrower))matches.push({name:m[2],id:r.id})
  }
 }
 return new Set(matches.map(x=>norm(x.name))).size===1?matches[0]:{name:v.borrower}
}
function candidates(doc,possible){
 const text=norm(doc.rows.map(r=>r.text).join(' ')),header=norm(doc.rows.slice(0,28).map(r=>r.text).join(' ').slice(0,4000));
 const out=[];
 for(const row of possible){
  if(!row?.book||row.report.withdrawn||row.watch?.replacedBy)continue;
  for(const loan of row.book.loans){
   const a=doc.labels,period=row.input.period,issuer=keyOf(row.input.name);
   const facility=keyOf(loan.facility),fullName=definedName(row,loan).name,borrower=keyOf(fullName);
   const hit=!!a.facility&&keyOf(a.facility)===facility;
   const person=match(header,corporate(fullName)?norm(fullName):borrower)||!!a.borrower&&sameName(a.borrower,fullName)&&legal(borrower);
   const named=match(text,facility)||hit;
   const dated=dateTerms(period).some(x=>(' '+text+' ').includes(' '+x+' '))||a.period===period;
   const sameIssuer=match(text,issuer)||!!a.issuer&&keyOf(a.issuer)===issuer;
   const peers=row.book.loans.filter(v=>keyOf(definedName(row,v).name)===borrower);
   const conflict=!!(a.ambiguous||a.period&&a.period!==period||a.facility&&keyOf(a.facility)!==facility||a.borrower&&!sameName(a.borrower,fullName)||a.issuer&&!sameName(a.issuer,row.input.name));
   // 차주 하나에 대출이 여럿이면 이름까지 요구한다. 단순 차주 일치로 다른 채권을 처리하지 않는다.
   const exact=!conflict&&dated&&(person&&(named||peers.length===1&&doc.kind==='agreement'&&/credit agreement|대출 약정/.test(header))||named&&sameIssuer);
   out.push({row,loan,exact,conflict,person,named,dated,score:conflict?-1:+person*5+ +named*3+ +sameIssuer*2+ +dated})
  }
 }
 return out.sort((a,b)=>b.score-a.score)
}
function payload(row,loan,doc){
 const r=row.report,owner=definedName(row,loan),ids=owner.id?[owner.id]:[];
 for(const id of loan.refs){if(/^U\d+$/.test(id))ids.push(id)}
 for(const id of loan.refs.filter(k=>k!==owner.id))for(const d of [-1,1,-2,2])ids.push('U'+(Number(id.slice(1))+d));
 const anchors=[];
 for(const id of new Set(ids)){
   const x=r.rows.find(t=>t.id===id);if(!x)continue;
   const item={id,text:x.text};
   if(new TextEncoder().encode(JSON.stringify([...anchors,item])).length<41000&&anchors.length<36)anchors.push(item)
 }
 if(!anchors.length)throw Error('공시에서 이 계약의 근거 행을 먼저 확인해 주세요.');
 return {format:'evidence',focus:'terms',company:r.meta.name,period:r.meta.period,borrower:owner.name||'NA',facility:loan.facility||'NA',basis:loan.basis||'OTHER',
 actual:loan.actual||'NA',cap:loan.cap||'NA',anchors,rows:doc.rows}
}
async function validate(result,body){
 const {rows,...context}=body,src=Object.fromEntries(rows.map(x=>[x.id,x.text]));
 const steps=result?.steps,seen=new Set();
 if(!result?.checks?.independent||!result.checks.crossed||result.decision!=='unconfirmed'||steps?.length!==4||
  await digest(src)!==result.sourceHash||await digest(context)!==result.caseHash||
  !result.outcome?.refs?.every(k=>Object.hasOwn(src,k))||!['hold','conflict','matched','review'].includes(result.outcome.state))
    throw Error('이번 계약과 새 근거의 인용을 확인하지 못했어요.');
 for(const [i,s] of steps.entries()){
  const reads=i<2?[]:[steps[i%2].outputHash,steps[1-i%2].outputHash];
  if(!s.receipt?.response||seen.has(s.receipt.response)||s.role!==(i%2?'counter':'basis')||s.phase!==(i<2?'independent':'cross')||
   !s.model?.startsWith('claude-')||s.model!==result.models[s.role]||s.outputHash!==await digest(s.answer)||JSON.stringify(reads)!==JSON.stringify(s.reads))
   throw Error('새 자료의 독립 실행과 상호 검증 기록을 확인하세요.');
  seen.add(s.receipt.response)
 }
 if(G.KicSession?.info?.hiring)await G.KicGate.check(result,body);
 return result.outcome
}
function status(row,v){
 const docs=row.book.docs.filter(d=>d.loan===v.id&&!d.retired);
 const valid=d=>!G.KicSession?.info?.hiring||G.KicGate.active(row.report.device?.result)&&G.KicGate.active(d.result);
 const observed=d=>valid(d)&&(d.result?.outcome?.observed&&d.result?.outcome?.table||d.result?.printed?.purpose==='receipt-only'&&d.result.printed.period===row.input.period&&Number(d.result.printed.cap)===Number(v.cap));
 const matching=docs.filter(d=>valid(d)&&d.status==='matched'&&d.result?.outcome?.kind==='agreement'&&!d.partial);
 const blocked=docs.some(d=>['conflict','hold','interrupted','stopped','withdrawn','running','queued'].includes(d.status));
 const partial=docs.some(d=>d.status==='hold'&&d.verifiedLink&&!d.fixture&&!v.reason&&observed(d)&&d.result.outcome.kind==='agreement');
 const unsafe=!!row.lostPermit||!!(G.KicSession?.info?.hiring&&row.report.device?.result&&!G.KicGate.active(row.report.device.result))||docs.some(d=>d.result&&!valid(d)||['conflict','interrupted','stopped','withdrawn','running','queued'].includes(d.status)||d.status==='hold'&&!observed(d));
 const resolved=v.tasks.filter(k=>!row.report.withdrawn&&(
   k==='agreement'&&!unsafe&&!G.KicCoverage.scopePending(v)&&(partial||matching.length>0)||
   !unsafe&&v.manual[k]?.confirmed&&docs.some(d=>d.hash===v.manual[k].hash&&['matched','review','received'].includes(d.status))
 ));
 const open=v.tasks.filter(k=>!resolved.includes(k));
 const late=!!v.due&&v.due<today()&&!!open.length;
 const urgent=(!v.reason&&v.actual&&v.cap&&(v.op?G.KicCoverage.delta(v)<=0:Number(v.actual)>=Number(v.cap)))||docs.some(d=>d.status==='conflict')||row.report.filing?.chronology?.facility===v.facility;
 return {docs,resolved,open,late,blocked,urgent,partial,unsafe}
}
function today(){
 const now=new Date();return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
}
// 검토함은 전체 위험 순위로 정렬하고, 상세 화면은 사용자가 고른 계약과 지표를 유지한다.
function focused(row){
 const loans=row?.book?.loans;
 if(!loans?.length)return;
 const id=row.selectedLoan||row.book.selected70;
 const saved=loans.find(v=>v.id===id);
 if(saved)return saved;
 const next=priority(row)?.id;
 return loans.find(v=>v.id===next)||loans[closest68(loans)]||loans[0]
}
function select(row,id,notify=true){
 const index=row?.book?.loans?.findIndex(v=>v.id===id)??-1;
 if(index<0)return;
 const changed=row.book.selected70!==id;
 if(row.selectedLoan!==id)row.target69='actual';
 row.selectedLoan=id;row.lastMetric69=index;
 if(notify&&changed){
  row.book.selected70=id;
  G.dispatchEvent(new CustomEvent('kic-loan-focus',{detail:row}))
 }
 return row.book.loans[index]
}
function priority(row,focus){
 if(!row.book)return;
 const b=row.book;
 const issue=!!row.report.withdrawn||!!row.watch?.replacedBy;
 if(issue)return {rank:120,label:'원문 재확인',next:'철회된 자료를 다시 확인하세요.'};
 const checks=b.loans.filter(l=>!focus||l===focus).map(l=>({l,...status(row,l)}));
 const unresolved=b.docs.some(d=>!d.loan&&!d.retired);
 const running=b.docs.find(d=>['running','queued'].includes(d.status));
 const inbox=!b.notified&&b.docs.find(x=>!x.retired&&x.loan);
 const picked=focus?checks[0]:checks[closest68(b.loans)];
 const change=checks.find(x=>x.urgent)||checks.find(x=>x.blocked)||checks.find(x=>x.late)||checks.find(x=>x.l.id===inbox?.loan)||checks.find(x=>x.open.length&&x.resolved.length)||(picked?.open.length&&picked.l.op?picked:null)||checks.find(x=>x.open.length)||checks[0];
 if(!change)return;
 const {l,open}=change;
 const name=display(l,b);
 if(row.report.filing?.paymentRisk)return {rank:110,label:'이자 미납 확인',next:row.report.filing.paymentRisk.text,id:checks[0].l.id};
 if(change.urgent)return {rank:100,label:'위험 확인',next:name+' · '+(l.op?G.KicCoverage.dir(l):'한도')+'과 예외 확인',id:l.id};
 if(running&&(!focus||running.loan===focus.id))return {rank:90,label:'추가 검토 중',next:running.file+' · 근거 대조',id:running.loan};
 if(change.partial&&!change.unsafe)return {rank:89,label:'발효 확인 필요',next:name+' · 한도표 수신, 발효 근거 확인',id:l.id};
 if(change.blocked)return {rank:85,label:'근거 재확인',next:name+' · 보완 자료 확인',id:l.id};
 if(change.late)return {rank:80,label:'기한 경과',next:name+' · '+l.due+' 회신 확인',id:l.id};
 if(unresolved)return {rank:75,label:'계약 확인',next:'도착한 자료의 차주와 기준일 선택',id:l.id};
 if(!b.notified&&b.docs.some(x=>!x.retired&&(!focus||x.loan===focus.id)))return {rank:70,label:'보완 도착',next:name+' · 변경 사항 확인',id:l.id};
 return {rank:open.length?45:20,label:open.length?'증빙 대기':'운용역 확인',next:name+' · '+(open.length?(G.KicCoverage.request(l,open[0])||names[open[0]]):'최종 검토'),id:l.id}
}
// 수치 대조가 가능한 항목 중 한도 초과, 도달, 최소 여유 순으로 먼저 연다.
function closest68(loans){
 if(!loans?.length)return 0;
 if(loans.some(x=>x.op)){
  const rank=v=>v.reason?4:G.KicCoverage.breached(v)?0:v.state==='edge'?1:2;
  return loans.reduce((best,v,i)=>{
    const last=loans[best],d=rank(v)-rank(last);
    return d<0||d===0&&G.KicCoverage.delta(v)/Number(v.cap)<G.KicCoverage.delta(last)/Number(last.cap)?i:best
  },0)
 }
 const delta=v=>v.reason||v.quoted||v.cap==null||v.actual==null||!Number.isFinite(Number(v.actual))||!(Number(v.cap)>0)?Infinity:Number(v.cap)-Number(v.actual);
 return loans.reduce((best,v,i)=>delta(v)<delta(loans[best])?i:best,0)
}
G.KicDocket={focused,select,closest68,html,plain:t=>splitHtml(t).lines.join('\n'),norm,stamp,token,digest,grades,conditions,names,types,init,prepare,record,isFull,display,documentInfo,isSupplement,candidates,payload,validate,status,priority,today};
})(window);

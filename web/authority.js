// GPT-6 Codex · 역할 검토 결과가 요청서에 미치는 범위
(function(G){
'use strict';
if(typeof window==='object'&&window.initFailed)return;
const R=G.KicReview||require('./review.js');
const mappings=[
 {i:0,key:'election',scope:['H5'],where:'인수 예외',mentions:/인수|상향|acquisition/i,condition:/완료일|인수일|완료 시점|완료 날짜|인수 종결|closing date/i,output:'인수 완료일',apply:item=>{item.what='인수 완료일과 한도 상향 선택 여부, 적용 분기';item.en='the closing date of any qualifying acquisition, any election to increase the limit, and the applicable quarters'}},
 {i:0,key:'ledger',scope:['H6'],where:'담보부 순부채',mentions:/순부채|순차입금|담보부채|net debt/i,condition:/원장|대사표|대사 내역|ledger/i,output:'순부채 원장 대사',apply:item=>{item.what='담보부 순부채 원장 대사와 최근 네 분기 약정 EBITDA';item.en='a tie-out of secured net debt to the ledger and a reconciliation of trailing four-quarter Consolidated EBITDA'}},
 {i:1,key:'delivery',scope:['N3'],where:'제출일',mentions:/접수|수신|수령|제출/i,condition:/10-Q|분기보고서|두 문서|각 문서|두 서류/i,output:'두 문서 각각의 수령 기록',apply:item=>{item.what='분기보고서와 서명본 각각의 제출일과 수령 기록';item.en='the delivery dates and separate acknowledgments of receipt for both Form 10-Q and the executed certificate'}},
 {i:2,key:'projects',scope:['B3','B4'],where:'자본 프로젝트',mentions:/프로젝트|가산/i,condition:/원장|회계 분류|ledger/i,output:'프로젝트별 원장',apply:item=>{item.what='자본 프로젝트별 원장과 개장 전 비용 분류';item.en='the project-level ledger and accounting classification supporting preopening expenses for capital projects'}}
];
const unique=a=>[...new Set(a)];
const passNames=['기본 한도와 약정 예외','공시와 약정 지표','개장 전 비용'];
const prefix=['H','N','B'];
const factsOf=(s,ids)=>s.answer.observations.every(o=>ids.includes(o.id)&&typeof o.quote==='string'&&o.quote.length>=8&&R.db.passages.find(p=>p.id===o.id)?.text.includes(o.quote));
function passport(i,model,role,archive){
 const keys=[prefix[i]+'_adaptive',prefix[i]+'_blind_adaptive',prefix[i]+'_fixed',prefix[i]+'_blind_fixed'];
 let trials=[];
 for(const key of keys){
  const v=archive?.[key];
  if(!v||!v.checks.independent||!v.checks.crossed)continue;
  const pair=v.steps.filter(s=>s.model===model&&s.role===role);
  if(pair.length!==2)continue;
  trials.push({key,input:v.omit.length?'withheld':'complete',ok:pair.every(s=>s.audit.allowed&&factsOf(s,v.inputs))});
 }
 return {trials,qualified:trials.length>=2&&trials.every(t=>t.ok)&&new Set(trials.map(t=>t.input)).size===2}
}
const concepts=[
 ['H1',/당기|공시 비율|분기 비율|보고 비율/],['H8',/가산|상한/],['N3',/서명|준수확인/],['B4',/개장|비용|가산/],['H5',/인수|상향|한도/]
];
function bound(row,v){
 if(!row||!v)return false;
 const committed=row.reads?.slice().sort().join('.');
 const roots=v.steps.slice(0,2).map(s=>s.outputHash).sort().join('.');
 return row.phase==='cross'&&committed===roots&&v.steps.slice(0,2).some(s=>s.role===row.role&&s.model===row.model)
}
function resolve(i,receipt,archive){
 if(!receipt||i>2)return null;
 const v=receipt;
 const all=R.idset(i).filter(p=>!v.omit.includes(p.id)).map(p=>p.id);
 const identical=all.join(',')===v.inputs.join(',');
 const paired=identical&&v.case===i&&v.steps.length===4&&v.checks.crossed&&v.checks.independent&&
   new Set(v.steps.slice(0,2).map(s=>s.role)).size===2&&new Set(v.steps.slice(2).map(s=>s.role)).size===2&&
   v.steps.slice(2).every(s=>bound(s,v));
 const admissions=v.steps.filter(s=>s.phase==='cross').map(s=>({...passport(i,s.model,s.role,archive),model:s.model,role:s.role}));
 const attest=paired&&v.checks.sourceAndValue&&v.steps.slice(2).every(s=>s.audit.allowed&&factsOf(s,all))&&admissions.every(x=>x.qualified);
 const recommendations=[];
 if(paired){
  for(const k of mappings.filter(t=>t.i===i)){
   const matches=s=>k.mentions.test(s.answer.request)&&k.condition.test(s.answer.request);
   const before=v.steps.slice(0,2).filter(matches).map(s=>s.role);
   const after=v.steps.slice(2).filter(matches).map(s=>s.role);
   if(!after.length)continue;
   const reason=!attest?'실행·수치·권한 검증 필요':!k.scope.every(id=>all.includes(id))?'근거 문단 없음':'';
   recommendations.push({key:k.key,before,after,newRoles:after.filter(role=>!before.includes(role)),accepted:!reason,reason,scope:k.scope,output:k.output});
  }
 }
 return {paired,attest,admissions,recommendations,scope:passNames[i]}
}
function review(input,receipt,archive){
 const r=R.analyze(input);
 const permission=resolve(r.i,receipt,archive);
 const changes=[];
 const proposed=permission?.recommendations||[];
 const informed=[];
 if(receipt)for(const p of proposed){
  if(!p.accepted)continue;
  const m=mappings.find(t=>t.key===p.key),item=r.items.find(t=>t.what.includes(m.where));
  if(!item||!r.termsReady||r.flags.length||m.scope.some(id=>!r.ids.includes(id)))continue;
  const before={...item};
  m.apply(item);
  item.agent=p.key;changes.push({before:before.what,after:item.what,key:p.key,from:p.after});
 }
 if(r.i<3&&!r.termsReady){
  const id=['H2','N2',null][r.i],p=r.rows.find(x=>x.id===id);
  const raw=p?.text.match(r.i===0?/and ([\d.]+):1\.00 thereafter/i:/maximum debt-to-capitalization ratio of ([\d.]+)%/i);
  if(raw)r.secondary={value:raw[1]+r.unit,id,why:'공시에 적힌 한도입니다. 해당일의 약정 원문이 부족해 검산에 쓰지 않았습니다.'};
 }
 const proof=new Set(r.ids);
 const plan=[],add=(name,result,ids,state='done')=>plan.push({name,result,ids:unique(ids).filter(id=>proof.has(id)),state});
 if(r.i===3)add('입력한 자료 확인',r.rows.length+'행 · '+r.meta.period+' 기준',r.rows.slice(0,1).map(row=>row.id));
 else if(r.added.length)add('새 자료 분리',r.added.length+'행 중 기존 공개 원문과 일치한 근거 '+r.restore.length+'개 복구',r.restore);
 if(receipt){
  add('원문 독립 검토',receipt.mode==='single'?'비교용 단독 답변':permission.paired?'심의관별 입력 자료와 검토 시각 확인':'실행 기록 확인 필요',receipt.steps.slice(0,2).flatMap(s=>s.answer.observations.map(o=>o.id)).slice(0,4),permission.paired?'done':'hold');
  if(receipt.mode!=='single')add('상대 의견 대조',permission.paired?'상대 의견을 원문과 대조한 뒤 재검토':'상호 검증 기록 미완료',receipt.steps.slice(2).flatMap(s=>s.answer.observations.map(o=>o.id)).slice(0,4),permission.paired?'done':'hold')
 }else{
  add('약정과 증빙 문단 찾기',r.basis.leads.length+'개 후보 · 다항 나이브 베이즈',r.basis.leads.map(x=>x.id));
  add('공시와 산식 독립 탐색',r.counter.leads.length+'개 후보 · TF-IDF 최근접 이웃',r.counter.leads.map(x=>x.id));
 }
 if(r.i===3){
  const keys=r.form?r.rows.filter(s=>['actual','limit'].includes(s.kind)):r.claims.filter(c=>['actual','limit'].includes(c.key));
  const where=unique(keys.map(t=>t.id));
  const confident=r.comparisonVerified,calc=r.calc?.matches;
  const reason=r.flags[0]||'';
  let question,request=r.base[0]||r.more[0];
  if(!confident){
   if(r.form?.open.length)question=r.form.open[0].next||r.form.reason;
   else if(/예상치|확정된/.test(reason))question='예상치 대신 확정된 수치가 적힌 원문이 있나요?';
   else if(/계약 번호|지표/.test(reason))question='보고 비율과 한도가 같은 계약과 지표에 속하나요?';
   else if(/회사/.test(reason))question='모든 문서가 같은 회사의 자료인가요?';
   else if(/산출표|금액|분자|분모|반올림/.test(reason))question='산출표와 보고 비율에 같은 금액과 산식을 썼나요?';
   else if(/단위/.test(reason))question='보고 비율과 약정 한도의 단위가 같은가요?';
   else if(/예외|효력/.test(reason))question='기준일에는 어떤 조항과 한도가 적용됐나요?';
   else if(/문자 인식|표 배열/.test(reason))question='읽어 낸 숫자와 단위가 원본에도 그대로 적혀 있나요?';
   else if(reason)question='원문에서 같은 기준일에 적용할 수치를 확인할 수 있나요?';
   else if(r.l==null&&r.a==null)question='기준일의 보고 비율과 한도는 어디에 적혀 있나요?';
   else question=r.l==null?'기준일에 유효한 약정 한도는 얼마인가요?':'회사가 보고한 당기 비율은 얼마인가요?';
   if(!r.form&&reason&&!/계약 번호|지표|효력이/.test(reason))request=r.more.find(q=>q.what.includes('정정 이력'))||request;
  }else if(r.main.above){
   question='기본 한도를 넘었습니다. 예외나 면제 조항이 적용되나요?';request=r.more[0];
  }else if(r.main.relation==='도달'){
   question='반올림 전에도 한도와 정확히 같은가요?';request=r.more[0];
  }else question=calc?'계산에 쓴 금액이 원장과도 일치하나요?':r.form?.formula?'계산에 쓴 원장과 서명 권한까지 확인했나요?':'보고 비율을 다시 계산할 분자와 분모가 있나요?';
  if(r.caseId!=null){
   question=r.reason;
   request=r.items.find(t=>t.what.includes(['인수','임원','자본 프로젝트'][r.caseId]))||request;
  }
  if(r.replyCount)add('회신 인용 분리',r.replyHold||'회신은 검토 참고용입니다. 기존 수치와 증빙 상태를 유지했습니다.',r.rows.filter(x=>x.manual).map(t=>t.id),'hold');
  const internal=!request;
  if(internal)request={what:'외부 요청 전 원문 대조',refs:r.form?.open.flatMap(t=>[t.id,t.related]).filter(Boolean)||[]};
  const basis=confident?r.factsLine:r.firstIssue;
  const evidence=unique([...request.refs,...(r.calc?[r.calc.n?.id,r.calc.d?.id]:[])]).filter(Boolean);
  r.direct={basis,question,request:request.what,refs:where.slice(0,6),evidence:evidence.slice(0,6)};
  add('보고 비율과 한도 대조',basis,where,confident?'done':'hold');
  add('검산에 필요한 자료 확인',question,where,'hold');
  add(internal?'운용역 확인':'요청서에 반영',request.what,request.refs,internal?'hold':'done');
 }else add('같은 기간의 근거 확인',r.termsReady?'기준일과 약정 범위 대조':r.secondary?'공시에는 '+r.secondary.value+' · 약정 원문 부족':'약정 원문 추가 요청',r.termsReady?r.cross[0].verified.map(x=>x.id):[r.secondary?.id],r.termsReady?'done':'hold');
 if(r.sim)add('하방 가정 검산','담보부 순부채 고정 · '+r.sim.ratio.toFixed(9)+'배',['H1','H5','H6']);
 if(r.plan.goal==='stress'&&!r.sim)add('가정 검산 중단','수치나 산식 근거가 부족합니다.',[],'hold');
 if(r.form)add('등록값과 각 행 대조',r.form.reason,r.form.open.slice(0,6).map(q=>q.id),r.form.closed?'done':'hold');
 if(r.flags.length&&!r.comparisonVerified)add('원문 불일치 확인',r.flags[0],r.added.slice(0,3).map(q=>q.id),'hold');
 if(changes.length)add('검증된 요청 문구 반영',changes.map(c=>c.after).join(' · '),proposed.filter(c=>c.accepted).flatMap(c=>c.scope));
 add('담당자에게 인계',r.items.length+'건 요청 초안 · 발송 및 최종 판단 보류',[],'human');
 for(const rule of input.rules||[])if(rule.enabled&&R.policies[rule.kind]){
  const ok=r.applied.includes(rule.kind);
  add('교정 '+(ok?'반영':'보류'),R.policies[rule.kind].title+(ok?' · 근거 일치':' · 회사, 기준일 또는 필요한 원문과 수치가 다릅니다.'),[],ok?'done':'hold')
 }
 r.permission=permission;r.changes=changes;r.route=plan;
 if(receipt?.checks.sourceAndValue===false)r.firstIssue=r.secondary?'두 의견에 같은 값이 있어도 약정 원문과 대조할 수 없습니다.':'AI 인용이나 수치를 대조하지 못했습니다. 자동 반영을 멈췄습니다.';
 if(changes.length||r.secondary||!receipt?.checks.sourceAndValue)R.refreshText(r);
 return r
}
const api={passport,resolve,review};
if(typeof module==='object'&&module.exports)module.exports=api;
else G.KicAuthority=api
})(globalThis);

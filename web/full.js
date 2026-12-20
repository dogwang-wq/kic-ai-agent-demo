// GPT-6 Codex · 공시 본문과 표. template의 비활성 문서에서 문자만 가져온다.
(()=>{
'use strict';
function parse(file,html){
 if(!/10-Q/i.test(html)||!/(?:QUARTERLY REPORT|10-Q)/i.test(html))return null;
 const t=document.createElement('template');
 t.innerHTML=html;
 const doc=t.content;
 const field=k=>doc.querySelector('[name="dei:'+k+'" i]')?.textContent.trim().replace(/\s+/g,' ')||'';
 const company=field('EntityRegistrantName'),stamp=field('DocumentPeriodEndDate');
 const day=stamp&&Number.isFinite(Date.parse(stamp+' UTC'))?new Date(stamp+' UTC').toISOString().slice(0,10):'';
 for(const el of doc.querySelectorAll('style,script,noscript,template,svg,iframe,object,[hidden],link,meta'))el.remove();
 for(const el of doc.querySelectorAll('*')){
  if(['ix:header','ix:hidden','ix:resources'].includes(el.localName)||/display\s*:\s*none|visibility\s*:\s*hidden/i.test(el.getAttribute('style')||''))el.remove()
 }
 if(!/^\s*<DOCUMENT>/i.test(html))doc.querySelectorAll('title').forEach(x=>x.remove());
 const before=doc.textContent.replace(/[\s|]/g,'');
 if(!/10-Q/i.test(before.slice(0,6000)))return null;
 if(!/<\/html\s*>/i.test(html)||!(/SIGNATURE/i.test(before.slice(-28000))))throw Error('표지부터 서명란까지 들어 있는 10-Q HTML 원본을 첨부하세요.');
 for(const el of doc.querySelectorAll('br,div,li,h1,h2,h3,h4,p,tr,table,td,th')){
  if(el.matches('td,th'))el.after(' | ');
  else if(!el.closest('td,th')){el.before('\n');el.after('\n')}
 }
 const lines=doc.textContent.split(/\r?\n/).map(s=>s.replace(/\s+/g,' ').replace(/^[| ]+|[| ]+$/g,'')).filter(Boolean);
 if(lines.join('').replace(/[\s|]/g,'')!==before||lines.length<100)throw Error('표와 본문을 끝까지 읽지 못했어요. SEC 원본 HTML을 확인하세요.');
 const rows=lines.map((text,i)=>({text,file,where:'10-Q · '+(i+1)+'행',full:true}));
 if(rows.length>9000||lines.some(x=>x.length>14000)||new TextEncoder().encode(JSON.stringify(lines.map((text,i)=>({id:'U'+(i+1),text})))).length>820000)throw Error('전문이 한 번에 처리할 수 있는 범위를 넘었어요. 일부만 보내지 않고 멈췄어요.');
 return {channel:'SEC 10-Q',id:'',file,rows,company,day,fixture:false}
}
function intake(rows,meta,unit){
 if(rows.some(x=>KicReview.suspicious.test(x.text)))throw Error('문서 안에 심의관에게 지시하는 문구가 있어 전송을 중단했어요.');
 if(rows.every(r=>r.full&&r.inventory)){
  if(rows.length>9000||rows.some(x=>x.text.length>14000)||new TextEncoder().encode(JSON.stringify(rows.map(({text},i)=>({id:'U'+(i+1),text})))).length>820000)throw Error('한 번에 읽을 수 있는 분량을 넘었습니다. 일부만 전송하지 않고 중단했습니다.');
  return {added:rows.map((r,i)=>({...r,id:'U'+(i+1)})),flags:['지표별로 보고값과 약정 기준을 확인해야 합니다.'],claims:[],eligible:false,restore:[],originals:[],uniqDates:[meta.period]}
 }
 if(!rows.every(r=>r.full&&r.file===rows[0].file)||unit!=='배')throw Error('분기보고서 HTML은 한 건씩, 비율 단위는 배로 검토하세요.');
 return {added:rows.map((r,i)=>({...r,id:'U'+(i+1)})),flags:['공시 전문의 약정과 당기 수치를 대조해야 해요.'],claims:[],eligible:false,restore:[],originals:[],uniqDates:[meta.period]}
}
function finish(r,d,result,canEdit){
 const f=JSON.parse(JSON.stringify(result.filing)),steps=result.steps.slice(2),a=steps[0].answer;
 if(f.coverage)KicCoverage.collect(f,r.rows);
 const separate=id=>f.single&&f.scan?.separate?.some(v=>v.refs.includes(id))&&!f.single.refs?.includes(id);
 const valid=id=>id!=='NA'&&!separate(id)&&r.rows.some(x=>x.id===id);
 const refs=[...new Set(steps.flatMap(({answer:x})=>[x.conditionRow,x.reported,x.limit,x.riskRow,x.numeratorRow,x.denominatorRow]).filter(valid))];
 const types={ordinary:'당기 적용',waived:'검사 면제',not_tested:'검사 불요',conditional:'조건부',unresolved:'적용 미확인'};
 const b=steps[1].answer;
 const diff=a.condition!==b.condition;
 const signals=f.signals||[];
 const signal=signals.find(v=>!separate(v.id));
 if(signal&&!refs.includes(signal.id))refs.push(signal.id);
 if(diff&&f.reasons[0]?.includes('다르게'))f.reasons[0]='약정 심의관은 ‘'+types[a.condition]+'’, 수치 심의관은 ‘'+types[b.condition]+'’로 봤어요.';
 const change=[];
 for(const [i,{answer:x}] of steps.entries()){
  const prev=result.steps[i].answer;
  const who=i?'수치':'약정';
  if(prev.condition!==x.condition)change.push(who+' 검토 · '+types[prev.condition]+' → '+types[x.condition]);
  else if(['actual','cap'].some(k=>Number(prev[k])!==Number(x[k])&&prev[k]!==x[k]))change.push(who+' 검토에서 기재값을 정정했어요.');
  else if(prev.reported!==x.reported||prev.limit!==x.limit)change.push(who+' 검토에서 인용 행을 바꿨어요.');
 }
 f.change=diff?'적용 조건이 달라 비교를 보류했어요.':change[0]||'두 심의관 모두 첫 검토의 수치와 적용 조건을 유지했어요.';
 const verify=f.chronology||f.scopeReview||f.recheck?.answer;
 if(f.chronology)f.change='기준일 이후 면책 · 당기 위반과 분리';
 if(f.unitCheck){
  const c=f.unitCheck;refs.unshift(...c.rows);
  f.change='단위 환산 검산 · '+c.ratio+'배';
 }
 const defaultNeed={not_tested:'검사 재개일과 그 분기에 적용할 약정 원문을 확인하세요.',waived:'면제 서한의 대상 분기와 종료일을 확인하세요.',default_waiver:'면책 서한의 효력일과 미이행 조건을 확인하세요.',conditional:'한도 변경 여부를 확인할 통지서와 적용 기간이 필요해요.',ordinary:'기준일과 차주가 일치하는 약정 산출표를 확인하세요.',unresolved:'계약별 적용 조항과 개정 서한을 확인하세요.'};
 if(verify)f.nextEvidence=/20\d{2}[-.년/]|통과|승인|송금/.test(verify.next)?defaultNeed[verify.condition]:verify.next;
 const current=verify?.events.find(x=>x.when==='current');
 if(current){
  refs.unshift(...(current.links||[current.id]));
  f.change=(f.scopeReview?'원문 대조 · ':f.chronology?'날짜 대조 · ':'재검토 의견 · ')+verify.label+'　'+current.id;
 }
 if(f.paymentRisk){
  const pay=f.paymentRisk;
  if(!refs.includes(pay.id))refs.unshift(pay.id);
  f.nextEvidence=pay.cross?'유예 기간에 이자를 내지 않으면 대출에도 채무불이행 사유가 돼요. 실제 납부 내역을 확인하세요.':pay.text
 }
 const issue=f.reasons[0],ok=!issue&&!!f.actual&&!!f.cap;
 const calc=f.calc,summary=f.unitCheck?'주석과 표를 천 단위로 환산한 검산 후보 · '+f.unitCheck.ratio+'배':calc?'산출표 '+calc.n+' ÷ '+calc.d+' = '+calc.ratio+'배 · '+(calc.exact?'일치':calc.rounded?'반올림 기준 일치':'불일치'):'약정상 분자·분모를 함께 확인하지 못했어요.';
 const risk=f.risks.find(x=>!f.scan?.separate?.some(t=>t.refs.includes(x.id)&&!f.single?.refs?.includes(x.id)));
 if(signal&&diff&&!verify)f.change=signal.note;
 if(!ok&&(current||signal))f.focus=current||signal;
 r.filing=f;r.flags=f.reasons.slice();r.eligible=r.termsReady=r.comparisonVerified=ok;
 r.a=ok?Number(f.actual):null;r.l=ok?Number(f.cap):null;
 r.main=KicReview.arithmetic(r.a,r.l);
 r.claims=ok?['actual','limit'].map((key,i)=>({key,id:i?a.limit:a.reported,unit:'배',file:r.rows[0].file,quote:i?f.cap:f.actual,val:i?f.cap:f.actual})):[];
 const above=r.main?.above;
 const gap=r.main&&KicReview.digits(Math.abs(r.main.gap));
 for(const s of result.steps){
  s.concern=KicDevice.concern(r,s.answer.note);
  s.linked=['reported','limit'].every(k=>{const v=s.answer[k==='reported'?'actual':'cap'];return v==='NA'?s.answer[k]==='NA':(r.rows.find(t=>t.id===s.answer[k])?.text.match(/\d+(?:\.\d+)?/g)||[]).some(n=>Number(n)===Number(v))});
 }
 r.heading=ok?(above?'한도 초과 '+gap+'배':!r.main.gap?'약정 한도 도달':'한도까지 '+gap+'배'):'비교 보류';
 if(!ok)r.heading=diff?'적용 조건 대조 필요':types[f.condition]+' · 비교 보류';
 r.stage=ok?'manual':'source_review';
 r.factsLine=ok?'공시 비율 '+f.actual+'배 · 약정 한도 '+f.cap+'배':issue;
 r.reason=signal?.note||risk?.text||issue||summary;
 r.firstIssue=issue||r.reason;r.general=summary;
 const ask=(verify&&!ok?f.nextEvidence:'')||issue|| (above?'초과 사유와 면제 여부를 확인하세요.':risk?'다음 분기 이행 계획을 확인하세요.':calc?'검산에 쓴 금액과 원장을 대조하세요.':'서명된 확인서와 약정 산출표를 요청하세요.');
 if(verify&&!ok){
  r.reason=f.nextEvidence;r.heading='비교 보류 · '+verify.label;
 }
 if(f.unitCheck&&!ok){r.heading='비교 보류 · 산식 확인 필요';r.reason=summary}
 r.direct={basis:r.factsLine,question:ask,request:r.items[0].what,refs,evidence:refs};
 if(f.facilities){
  const contracts=f.facilities,trace=[...new Set(contracts.flatMap(v=>v.refs))];
  const added=contracts.filter(v=>!v.votes[0]||!v.votes[1]).length;
  const held=contracts.filter(v=>v.reason).length;
  r.heading='계약별 검토 · '+contracts.length+'건';
  f.change=added?'첫 검토에서 한쪽이 놓친 계약 후보 '+added+'건을 다시 대조했어요.':'두 심의관의 계약별 차주와 적용 조건을 대조했어요.';
  r.general='공시에서 찾은 계약 후보 '+contracts.length+'건 중 '+held+'건은 비교를 보류했어요.';
  r.reason=r.firstIssue='각 계약의 차주와 기준일을 확인한 뒤 해당 산출표를 요청하세요.';
  r.factsLine=r.general;
  r.direct={basis:r.general,question:r.reason,request:'계약별 준수확인서와 산출표',refs:trace,evidence:trace};
 }
 d.matched=ok;d.result=result;d.disputed=false;d.hold=issue||'';
 d.message=issue||summary;
 if(ok&&canEdit){
  const req=(what,en)=>({what,en,refs});
  r.base=[calc?req('서명된 확인서와 원장 대사표','the signed compliance certificate and a reconciliation to the ledger'):req('서명된 확인서와 약정 산출표','the signed compliance certificate and calculation schedule, including the unrounded numerator and denominator as defined in the applicable covenant')];
  r.more=[req('측정일에 유효한 약정과 개정 근거','the agreement and amendments effective at the measurement date')];
  if(above||!r.main.gap)r.more.unshift(req('초과·도달 사유와 면제 근거','support for any exception or waiver and the rounding convention'));
  if(risk)r.more.push(req('공시 위험에 대한 대응과 향후 준수 계획','an updated covenant forecast and plans to address the disclosed risks'));
  r.items=r.base.concat(r.more);r.direct.request=r.items[0].what
 }
 r.route=[{name:'공시 전문',result:r.rows.length+'행 · '+r.meta.period,ids:refs,state:'done'},{name:'당기 적용 조건',result:r.factsLine,ids:refs,state:ok?'done':'hold'},{name:'산출표 검산',result:summary,ids:[a.numeratorRow,a.denominatorRow].filter(valid),state:calc?.exact?'done':'hold'},...(verify?[{name:'재검토 의견 · '+verify.label,result:f.nextEvidence,ids:verify.events.map(x=>x.id),state:'hold'}]:[]),...signals.map(x=>({name:'원문 조건',result:x.note,ids:[x.id],state:'hold'})),...f.risks.map(x=>({name:'위험 신호',result:x.text,ids:[x.id],state:'hold'})),{name:'운용역 확인',result:ask,ids:refs,state:'human'}];
 if(f.coverage){
  KicCoverage.brief(r,f,d,canEdit);
  KicReview.refreshText(r);r.memo+=KicCoverage.memo(f);return
 }
 KicReview.refreshText(r);r.memo+=(verify?'\n재검토 의견  '+verify.label+' · '+f.nextEvidence:'')+'\n'+summary+(risk?'\n위험 신호  '+risk.text:'');
}
window.KicFull={parse,intake,finish};
})();

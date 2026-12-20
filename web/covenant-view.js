// GPT-6 Codex · 지표별 대조, 검토 중단·원문·요청 내역을 같은 기준으로 표시한다.
(function(G){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={TOTAL:'전체 레버리지',NET:'순레버리지',SECURED:'담보부 레버리지',SECURED_NET:'담보부 순레버리지',FIRST_LIEN:'선순위 담보 레버리지',FIRST_LIEN_NET:'선순위 담보 순레버리지',INTEREST_COVERAGE:'이자보상비율',FIXED_CHARGE:'고정비보상비율',FIXED_PRE:'보상 전 고정비보상비율',FIXED_POST:'보상 후 고정비보상비율',DEBT_SERVICE:'원리금상환비율',CURRENT:'유동비율',QUICK:'당좌비율',LIQUIDITY:'유동성',CASH:'현금 보유액',NET_WORTH:'순자산',DEBT_CAPITAL:'총자본 대비 부채비율',LTV:'담보인정비율',ASSET_COVERAGE:'자산보상비율',ASSET_DEBT:'자산 대비 부채비율',EBITDA:'EBITDA',CAPEX:'자본적 지출',EQUITY:'자기자본',BORROWING_BASE:'차입 한도 잔여액',OTHER:'기타 재무약정'};
const instructions={
 INTEREST_COVERAGE:'약정에서 정한 이익과 이자비용을 같은 기간의 산출표와 대조하세요.',
 FIXED_CHARGE:'고정비에 포함한 이자와 임차료 내역을 확인하세요.',
 FIXED_PRE:'보상 전 고정비 산출 내역과 조정 근거를 확인하세요.',
 FIXED_POST:'보상 후 고정비 산출 내역과 조정 근거를 확인하세요.',
 CURRENT:'유동자산과 유동부채에서 제외한 항목을 확인하세요.',
 LIQUIDITY:'현금 잔액과 사용 가능한 대출 한도를 측정일별로 확인하세요.',
 SECURED:'담보부 채무 범위와 반올림 전 비율을 확인하세요.',
 TOTAL:'약정상 총부채와 이익 조정 내역을 확인하세요.',
 NET:'현금 차감 범위와 이익 조정 내역을 확인하세요.',
 DEBT_SERVICE:'원금과 이자의 상환 일정, 약정상 현금흐름을 대조하세요.'};
const kind={repayment:'상환·재매입',adjustment:'약정 조건·금액 조정',future:'후속 변경',expired:'변경 전 조건·종료 여부',collateral:'담보·보증',pricing:'금리 조정',incurrence:'추가 차입 등 행위 조건',default:'위반·치유',exception:'예외',reporting:'보고 의무',restriction:'행위 제한',other:'기타 의무'};
const due69={
 reporting:'보고 주기와 제출 기한, 실제 접수 내역을 확인하세요.',
 repayment:'상환 의무가 발생하는 조건과 금액, 지급일을 확인하세요.',
 default:'위반 사유와 치유 기간, 다른 채무에 미치는 영향을 확인하세요.',
 restriction:'제한 대상과 허용 한도, 사전 동의 여부를 확인하세요.',
 collateral:'담보 범위와 보증 주체, 설정 및 해지 조건을 확인하세요.',
 pricing:'금리 조정 조건과 다음 적용일을 확인하세요.',
 adjustment:'조정 대상과 적용일, 조정 전후의 금액과 한도를 확인하세요.',
 incurrence:'해당 거래가 있었는지 확인한 뒤 실행 시점의 요건을 대조하세요.',
 exception:'예외를 적용할 수 있는 기간과 승인 근거를 확인하세요.',
 expired:'변경일과 종료일을 기준일에 대조하고 남아 있는 의무를 확인하세요.',
 future:'변경된 약정이 처음 적용되는 기간을 확인하세요.',
 other:'계약상 의무와 적용 기간을 원문에서 확인하세요.'
};
const suffix={x:'배','%':'%',USD:'달러',USD_thousand:'천 달러',USD_million:'백만 달러',USD_billion:'십억 달러',EUR:'유로',EUR_million:'백만 유로',KRW:'원',KRW_million:'백만 원',KRW_100m:'억 원'};
const bounds={LE:'이하',LT:'미만',GE:'이상',GT:'초과'};
const lower=v=>v.op==='GE'||v.op==='GT';
const dir=v=>lower(v)?'하한':v.op==='LE'||v.op==='LT'?'상한':'기준';
const missing=v=>!v||/^(?:NA|N\/A|unknown|차주 확인 필요|계약 확인 필요)$/i.test(v.trim());
const owner=v=>missing(v.borrower)?'차주 확인 필요':v.borrower;
const facilityName=v=>missing(v.facility)?'계약 확인 필요':v.facility;
const conflict=(v,...tags)=>v?.scopeChecks?.some(x=>tags.includes(x.kind));
const scopePending=v=>!!(v?.op&&v.reason&&(v.scanOnly||v.alternatives||conflict(v,'entity','limit')||missing(v.borrower)||missing(v.facility)||v.op==='NA'||v.votes?.slice(2).some(n=>n!==1)));
const title=v=>v.scopeTitle||(v.basis==='OTHER'&&v.metric&&v.metric!=='NA'?v.metric:labels[v.basis]||'지표 확인');
const unit=v=>suffix[v.unit]||'';
const number=(n,u)=>{
 if(n==null||n==='NA'||!/^[-]?\d{1,16}(?:\.\d{1,8})?$/.test(String(n)))return '미확인';
 const [i,d='']=String(n).split('.'),t=i.replace(/\B(?=(\d{3})+(?!\d))/g,',');
 return t+(u==='x'||u==='%'||d?'.'+d.padEnd(u==='x'||u==='%'?2:d.length,'0'):'')
};
const fmt=(v,k='actual')=>v[k]==null||v[k]==='NA'?'미확인':number(v[k],v.unit)+unit(v);
const bound=v=>v.quotedThreshold?dir(v)+' 적용 미확인':!v.cap||v.cap==='NA'?dir(v)+' 미확인':fmt(v,'cap')+' '+(bounds[v.op]||'');
const metric=v=>v.metric&&!['NA',''].includes(v.metric)?v.metric:'financial covenant';
const delta=v=>v.reason||v.quoted||v.cap==null||v.actual==null||!Number.isFinite(Number(v.actual))||!(Number(v.cap)>0)?Infinity:v.margin!=null?Number(v.margin):(lower(v)?-1:1)*(Number(v.cap)-Number(v.actual));
const breached=v=>!v.reason&&['shortfall','excess','strict'].includes(v.state);
const gap=v=>{
 if(v.reason||v.margin==null)return ({waived:'면제 범위 검토',not_tested:'검사 여부 검토',conditional:'조건 확인'}[v.condition]||'비교 보류');
 if(v.state==='edge')return dir(v)+' 도달';
 if(v.state==='strict')return '경계값 미충족';
 const n=number(String(v.margin).replace(/^-/,'').replace(/(\.\d\d)0+$/,'$1'),v.unit)+(v.unit==='%'?'%p':unit(v));
 return n+(v.state==='shortfall'?' 미달':v.state==='excess'?' 초과':' 여유')
};
const missingSchedule=v=>v.reason==='당기 실적을 확인할 산출표가 필요합니다.'&&!v.scopeChecks?.length&&!v.alternatives&&!v.scanOnly&&v.condition==='ordinary'&&v.actual==null;
const needsBoth=v=>missingSchedule(v)&&v.cap==null&&v.reasons?.includes('기준일에 유효한 약정 조항이 필요합니다.');
// A figure reported for one facility is not evidence of another facility's result.
// Use the source name only for a unique, verified peer with the same reported row.
function compareSource(v,all){
 if(!v.reason||v.state!=='hold'||v.alternatives||v.scanOnly||missing(v.borrower)||missing(v.facility)||!v.quotedThreshold&&!conflict(v,'formula'))return null;
 if(v.scopeChecks?.some(t=>t.kind!=='formula')||v.condition!=='ordinary')return null;
 const generic=conflict(v,'formula')?{note:'다른 계약의 보고값을 이 계약에도 적용할 수 있는지 산식과 조정 내역을 대조하세요.'}:null;
 const refs=v.readings.slice(2).filter(t=>t&&t.reported!=='NA'&&t.actual!=='NA');
 if(!refs.length||v.unit!=='x'||refs.some(t=>t.basis!==v.basis||t.borrower!==v.borrower||t.facility!==v.facility||t.unit!==v.unit||t.op!==v.op))return generic;
 const plain=n=>String(n).replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'');
 const match=all.filter(t=>t!==v&&!t.reason&&!t.scanOnly&&t.actual!=null&&t.marks.actual&&t.borrower===v.borrower&&!missing(t.facility)&&t.facility!==v.facility&&['period','unit','basis','op'].every(k=>t[k]===v[k])&&refs.every(a=>a.reported===t.marks.actual.row&&plain(a.actual)===plain(t.actual)));
 if(match.length!==1||match[0].facility.length>54)return generic;
 const x=match[0];
 return {peer:x,note:x.facility+'에 보고된 '+fmt(x)+'를 이 계약에도 적용할 수 있는지 산식과 조정 내역을 대조하세요.'}
}
const scopeContext=(v,m)=>m?.kind==='formula'&&v.comparisonNote?{...m,reason:v.comparisonNote}:m;
const action=v=>v.comparisonNote||v.scopeChecks?.[0]?.reason||(needsBoth(v)?'기준일에 유효한 약정 조항과 당기 실적 산출표를 요청하세요.':v.reason)||(breached(v)?'약정 기준을 벗어난 사유와 면제·유예 문서를 확인하세요.':v.state==='edge'?'기준과 같습니다. 반올림 전 산출표를 확인하세요.':instructions[v.basis]||'서명된 준수확인서와 해당 지표의 산출표를 대조하세요.');
const summary=c=>[c.partial?'목록 일부 확인':null,'재무약정 '+c.total+'건','수치 대조 '+c.compared+'건',c.held?'비교 보류 '+c.held+'건':null].filter(Boolean).join(' · ');
const identity=v=>[v.facility,v.borrower,v.period,v.basis,v.op,v.unit,v.basis==='OTHER'?v.metric:''].join('\u001f');
const required={
 INTEREST_COVERAGE:['약정상 이익과 이자비용 산출표 및 원장 대사 내역','earnings and interest expense, including the adjustments defined in the agreement'],
 FIXED_CHARGE:['고정비와 조정 이익 산출표 및 원장 대사 내역','adjusted earnings and fixed charges, including any applicable lease payments'],
 FIXED_PRE:['보상 전 고정비보상비율 산출표 및 원장 대사 내역','pre-compensation earnings and fixed charges'],
 FIXED_POST:['보상 후 고정비보상비율 산출표 및 원장 대사 내역','post-compensation earnings and fixed charges'],
 CURRENT:['유동자산과 유동부채 산출표 및 제외 항목','current assets and current liabilities, including any contractual exclusions'],
 LIQUIDITY:['측정일별 가용 현금과 미사용 약정 한도 내역','cash and eligible unused commitments for the applicable measurement dates'],
 CASH:['측정일별 현금 잔액과 사용 제한 내역','cash balances and restrictions on use'],
 NET_WORTH:['약정상 순자산과 차감 항목 내역','net worth and any contractual deductions'],
 DEBT_SERVICE:['상환 재원과 원리금 지급 내역','cash flow available for debt service and amounts payable for principal and interest'],
 EBITDA:['약정상 EBITDA 조정표와 원장 대사 내역','EBITDA and all permitted adjustments'],
 CAPEX:['자본적 지출 내역과 약정상 차감 항목','capital expenditures and any permitted deductions'],
 ASSET_DEBT:['해당 채무와 기준 자산의 범위 및 산출 내역','covered indebtedness and applicable assets'],
 DEBT_CAPITAL:['부채와 자기자본의 범위 및 산출 내역','indebtedness and the applicable capital base'],
 SECURED:['담보부 채무 명세 및 조정 이익 산출표','secured indebtedness and adjusted earnings'],
 TOTAL:['차입금 범위와 약정상 이익 산출표','total indebtedness and the earnings measure defined in the agreement'],
 SECURED_NET:['담보부 채무, 차감 현금 및 조정 이익 산출표','secured debt, eligible cash deductions and adjusted earnings'],
 FIRST_LIEN:['선순위 담보부 채무와 조정 이익 산출표','first-lien debt and adjusted earnings'],
 FIRST_LIEN_NET:['선순위 담보부 채무, 차감 현금 및 조정 이익 산출표','first-lien debt, eligible cash deductions and adjusted earnings'],
 QUICK:['당좌자산과 유동부채 산출표','quick assets and current liabilities'],
 LTV:['대출 잔액과 담보가치 평가 기준 및 평가일','loan balance, collateral valuation basis and valuation date'],
 ASSET_COVERAGE:['적격 자산과 채무의 인정 범위 및 평가 내역','eligible assets, their valuation and covered indebtedness'],
 EQUITY:['약정상 자기자본과 조정 항목 산출표','equity and adjustments defined in the agreement'],
 BORROWING_BASE:['인정 담보와 가용 한도 산출 내역','borrowing base, eligible collateral and remaining availability'],
 OTHER:['해당 지표의 산식과 계산 근거','the applicable covenant metric and its contractual definition'],
 NET:['현금 차감 내역과 순부채 및 조정 이익 산출표','net debt, eligible cash deductions and adjusted earnings']
};
// Display-only grouping of two complementary holds. The signed server result and each first reading are preserved.
function collect(f,rows){
 if(!f.coverage||f.coverage.contextVersion===1)return;
 if(!f.facilities?.length||f.coverage.displayGroups){G.KicCitationContext.extend(f,rows);return}
 const list=f.facilities,text=k=>rows.find(r=>r.id===k)?.text||'';
 const single=v=>!!v.reason&&v.state==='hold'&&!v.scanOnly&&!Object.keys(v.marks).length&&v.votes[2]+v.votes[3]===1;
 const last=v=>v.readings[2]||v.readings[3];
 const metricName=s=>s.toLowerCase().replace(/\bas (?:a )?percent(?:age)? of\b/g,'to').replace(/\s+/g,' ').trim();
 function sameIssue(a,b){
  if(a===b||!single(a)||!single(b)||a.votes[2]===b.votes[2]||a.period!==b.period||a.facility!==b.facility||missing(a.facility))return false;
  const l=last(a),r=last(b);
  if(!l||!r||!['op','unit','condition','actual','cap','reported','limit'].every(k=>l[k]===r[k]))return false;
  if(metricName(l.metric)!==metricName(r.metric)||l.metric==='NA')return false;
  if(l.basis!==r.basis&&![l.basis,r.basis].includes('OTHER'))return false;
  if(a.borrower!==b.borrower&&!missing(a.borrower)&&!missing(b.borrower))return false;
  const explicit=x=>text(x.conditionRow).toLowerCase().includes('do not apply to the '+a.facility.toLowerCase());
  const sameClause=l.conditionRow===r.conditionRow&&!!text(l.conditionRow);
  return sameClause&&!!text(l.limit)||l.condition==='not_tested'&&explicit(l)&&explicit(r)
 }
 const grouped=[],seen=new Set();
 for(const v of list){
  if(seen.has(v))continue;
  const candidates=list.filter(b=>sameIssue(v,b)),w=candidates[0];
  if(candidates.length!==1||seen.has(w)||list.filter(a=>sameIssue(a,w)).length!==1){grouped.push(v);continue}
  seen.add(w);
  const agree=v.borrower===w.borrower&&!missing(v.borrower);
  const why=!agree?'같은 계약의 차주가 확정되지 않았습니다. 차주명과 적용 조항을 확인하세요.':v.basis!==w.basis?'같은 조항에 대한 지표 분류가 다릅니다. 지표의 정의와 산정 범위를 확인하세요.':'검사 대상에서 제외되는 계약과 적용 기간을 확인하세요.';
  const merged={...v,alternatives:[v,w],reason:why,reasons:[why],borrower:agree?v.borrower:'NA',refs:[...new Set([...v.refs,...w.refs])],
    votes:v.votes.map((n,i)=>n+w.votes[i]),readings:v.readings.map((x,i)=>x||w.readings[i]),actual:null,cap:null,marks:{},margin:null,state:'hold',condition:'unresolved'};
  if(v.basis==='OTHER'&&w.basis!=='OTHER')merged.scopeTitle=title(w);
  if(v.op==='NA'&&v.condition==='not_tested')merged.scopeTitle='검사 대상 제외 여부';
  grouped.push(merged)
 }
 f.facilities=grouped;
 const c=f.coverage;c.displayGroups=list.length-grouped.length;c.total=grouped.length;c.held=c.total-c.compared;
 for(const x of grouped){
  if(x.reason&&x.basis==='FIXED_PRE'&&/incur/i.test(x.metric)&&!/pre[- ]compensation/i.test(x.metric))x.scopeTitle='추가 차입 조건 확인';
  if((x.basis==='OTHER'||x.scanOnly)&&!x.scopeTitle&&x.op==='NA'){
   x.scopeTitle=/modified|amendment/i.test(x.metric)?'재무약정 변경 내역':/testing status/i.test(x.metric)?'검사 적용 범위':/pricing|margin reduction/i.test(x.metric)?'금리 인하 조건':labels[x.basis]||'추가 지표';
  }
 }
 G.KicCitationContext.extend(f,rows);
 for(const x of grouped){const note=compareSource(x,grouped)?.note;if(note)x.comparisonNote=note}
}
function request(v,k,lang='ko'){
 if(!v?.op)return '';
 if(v.relief71&&v.basis==='SECURED'&&k===(v.tasks?.includes('effective')?'effective':'waiver')){
  const detail=G.KicReview.relief71;
  return lang==='ko'?'약정 변경 내역과 '+detail.ko:'all amendments and '+detail.en;
 }
 if(k==='agreement'&&conflict(v,'breach'))return lang==='ko'?'위반 여부를 확인할 조항과 위반 통지, 치유 기한 및 이행 내역':'the covenant clause, any non-compliance notices, applicable cure periods and evidence of remediation';
 if(k==='agreement'&&conflict(v,'trigger'))return lang==='ko'?'검사 의무가 발생하는 조건과 기준일 현재 해당 조건의 충족 여부를 확인할 자료':'the testing trigger and evidence of whether it was met on the measurement date, including utilization or balances where applicable';
 if(k==='agreement'&&conflict(v,'dispute'))return lang==='ko'?'확인서 철회나 이의 제기 내역, 유효한 준수확인서와 재산정 근거':'the current signed compliance certificate, details of any withdrawal or dispute and the reconciled calculation';
 if(k==='agreement'&&conflict(v,'revision','conflicting_actual'))return lang==='ko'?'정정·조정 전후의 값과 기준일별 적용 근거, 확정된 보고서':'the final report reconciling the original and adjusted or corrected values, including the applicable measurement dates';
 if(k==='agreement'&&conflict(v,'formula'))return lang==='ko'?'계약별 지표 산식과 산정 범위, 양쪽 산출표의 차이 내역':'the definitions for each agreement and a reconciliation of the reported figures and adjustments across the agreements';
 if(k==='agreement'&&conflict(v,'limit'))return lang==='ko'?'개정 전후 약정 기준과 변경 발효일을 확인할 원문':'the prior and revised covenant thresholds, amendment and evidence of its effective date';
 if(k==='agreement'&&conflict(v,'entity'))return lang==='ko'?'차주와 보증인, 산정 범위를 구분한 원문':'the clause identifying the obligor, guarantor and calculation group';
 if(k==='agreement'&&scopePending(v))return lang==='ko'?'적용 차주와 검사 의무를 명시한 계약 조항':'the clause identifying the borrower and whether this covenant applies for the period';
 if(k==='agreement'&&v.partyRefs?.length)return lang==='ko'?'차주·공동차주별 적용 의무와 산정 범위를 정한 계약 조항':'the covenant requirements for the measurement period, identifying any co-borrowers and the entities included in the calculation';
 if(k==='agreement'&&v.op==='NA')return lang==='ko'?'지표 정의와 적용 요건을 명시한 약정 원문':'the agreement identifying the relevant metric and the conditions for its application';
 if(k==='agreement'&&['GE','GT','LE','LT'].includes(v.op))return lang==='ko'?dir(v)+' 조항과 적용 기간 원문':'the operative '+(lower(v)?'minimum':'maximum')+' requirement and its measurement period';
 if(k!=='schedule')return '';
 const parts=required[v.basis];
 if(!parts)return '';
 return lang==='ko'?parts[0]:'the calculation schedule for '+parts[1]+', reconciled to the ledger'
}
function grade(v){
 if(v.reason)return 'hold';
 return breached(v)?'danger':v.state==='edge'?'edge':'room'
}
function compareRow(v,i,idx,one){
 return `<button type="button" data-s="loan" data-id="${i}" aria-pressed="${i===idx}" data-level="${grade(v)}"><span>${esc(title(v))}${one?'':'<span class="facility69">'+esc(facilityName(v))+'</span>'}</span><b>${esc(fmt(v))}</b><span class="limit69${v.cap!=null?' has-limit69':''}">${esc(bound(v))}</span><em>${esc(gap(v))}</em></button>`
}
function list(shown,idx,f){
 const one=new Set(shown.map(x=>x.facility+'|'+x.borrower)).size===1;
 return `<div class="loans57 tests69"><header><strong>재무약정 ${shown.length}건${shown.length>2?'<span class="more69">아래로 스크롤 ↓</span>':''}</strong><span>보고값</span><span>약정 기준</span><span>대조 결과</span></header>${shown.map((v,i)=>compareRow(v,i,idx,one)).join('')}</div>`;
}
function details(v,rows){
 const ids=[...new Set([v.marks.actual?.row,v.marks.cap?.row,v.quotedThreshold?.ref,...v.refs].filter(Boolean))];
 return ids.slice(0,Math.max(1,new Set(Object.values(v.marks).map(m=>m.row)).size)).map(id=>esc(rows.find(t=>t.id===id)?.text||'')).join('<br><br>')
}
function ruler(v){
 const a=Number(v.actual),b=Number(v.cap),d=Math.abs(Number(v.margin));
 if(v.reason||v.margin==null||!(b>0)||a<0||!Number.isFinite(a+b+d)||!unit(v))return '';
 const tight=d/b<.06;
 const scale=10**Math.floor(Math.log10(Math.max(d*.55,b*.003)));
 const step=[1,2,2.5,5,10].map(n=>n*scale).find(t=>t>=Math.max(d*.55,b*.003))||scale*10;
 const lo=Math.max(0,Math.floor(Math.min(a,b)/step-0.4)*step),hi=Math.ceil(Math.max(a,b)/step+0.4)*step;
 const pos=x=>Math.max(0,Math.min(100,100*(x-lo)/(hi-lo))).toFixed(4)+'%';
 const sig=x=>Number(x.toPrecision(9)).toLocaleString('ko-KR',{maximumFractionDigits:9});
 const spread=Number((d/b*100).toFixed(2));
 const explanation=v.state==='strict'?'경계값 미충족':!d?'기준과 같음':(spread?sig(spread)+'%':'0.01% 미만')+(breached(v)?v.state==='excess'?' 초과':' 미달':' 여유');
 return `<div class="ruler69 ${breached(v)?'miss69':''}" role="img" aria-label="${esc(title(v)+' 보고값 '+fmt(v)+', '+bound(v)+', '+gap(v))}" style="--actual69:${pos(a)};--bound69:${pos(b)}">
 <div><span>보고값 <b>${esc(fmt(v))}</b></span><span>${dir(v)} <b>${esc(fmt(v,'cap'))}</b></span></div>
 <div class="axis69"><span class="safe69" style="${lower(v)?'left:var(--bound69)':'right:calc(100% - var(--bound69))'}"></span><span class="span69"></span><span class="rule69"></span><span class="dot69"></span></div>
 <div><span>${sig(lo)}</span><span>${tight?'경계 구간 확대 · ':''}기준 대비 ${explanation}</span><span>${sig(hi)}</span></div></div>`
}
function changed(v,i){
 const a=v.readings[i],b=v.readings[i+2];
 if(!b)return '상호 검증 목록에서 지표를 특정하지 못했습니다.';
 if(!a)return '상호 검증에서 추가했습니다.';
 if(a.op!==b.op||a.unit!==b.unit||a.condition!==b.condition)return '상호 검증에서 적용 기준을 수정했습니다.';
 if(a.actual!==b.actual&&Number(a.actual)!==Number(b.actual)||a.cap!==b.cap&&Number(a.cap)!==Number(b.cap))return '상호 검증에서 수치를 수정했습니다.';
 return ''
}
function draw({q,shown,index,v,entry,ko,step,tag,btn,src}){
 const r=entry.report,f=r.filing,c=f.coverage;
 q('.numbers').innerHTML=list(shown,index,f);
 const listNode=q('.tests69'),sel=listNode.querySelector('[aria-pressed=true]');
 if(sel){
  const header=listNode.querySelector('header'),hint=listNode.querySelector('.more69');
  let touched=false;
  const show=()=>{
   if(!hint)return;
   const up=listNode.scrollTop>4,down=listNode.scrollHeight-listNode.clientHeight-listNode.scrollTop>4;
   hint.textContent=up&&down?'위아래로 스크롤 ↕':up?'위로 스크롤 ↑':down?'아래로 스크롤 ↓':''
  };
  const align=()=>{
   if(touched||!sel.isConnected||!listNode.clientHeight)return;
   // 카드의 확대 애니메이션 배율과 관계없이 표 내부의 좌표를 쓴다.
   const rows=[...listNode.querySelectorAll('button')],slot=rows.indexOf(sel);
   const head=rows[0].offsetTop,max=parseFloat(getComputedStyle(listNode).maxHeight)||288;
   const end=i=>rows[i].offsetTop+rows[i].offsetHeight;
   let a=slot,b=slot;
   while(a>0&&end(b)-rows[a-1].offsetTop+head<=max)a--;
   while(b+1<rows.length&&end(b+1)-rows[a].offsetTop+head<=max)b++;
   const fit=Math.min(max,end(b)-rows[a].offsetTop+head);
   listNode.style.height=fit+'px';
   listNode.scrollTop=rows[a].offsetTop-head;
   show()
  };
  for(const t of ['wheel','touchstart','pointerdown','keydown'])listNode.addEventListener(t,()=>{touched=true},{once:true,passive:true});
  listNode.addEventListener('scroll',show,{passive:true});
  requestAnimationFrame(()=>{align();requestAnimationFrame(align)});
  document.fonts?.ready.then(align)
 }
 const label=title(v);
 q('.dialogue .eyebrow').innerHTML=tag('switch')+'지표별 상호 검증<span class="spacer"></span>'+(c.other.length?btn('terms69','기타 조건'):'')+btn('agents','검토 기록'+tag('chev'));
 let focus=q('.focus70');
 if(!focus){
  focus=document.createElement('div');focus.className='focus70';
  focus.setAttribute('aria-live','polite');focus.setAttribute('aria-atomic','true');
  q('.pair53').before(focus)
 }
 const chosen=entry.book?.loans?.[index];
 focus.textContent=chosen?G.KicDocket.display(chosen,entry.book):facilityName(v)+' · '+label;
 const pair=q('.pair53').querySelectorAll('.voice53 p');
 pair[0].textContent=v.scanOnly?'두 심의관의 최종 목록에 없습니다.':!v.readings[3]?changed(v,1):v.actual!=null?'보고값은 '+fmt(v)+'입니다. 적용 기준을 다시 확인해야 합니다.':'보고값을 확인하지 못했습니다. 산출표가 필요합니다.';
 if(v.actual!=null&&!v.reason)pair[0].textContent=breached(v)?('보고값 '+fmt(v)+'는 '+bound(v)+' 기준을 충족하지 못합니다.'):v.state==='edge'?'보고값이 '+dir(v)+'과 같습니다. 반올림 전 수치를 확인하세요.':'보고값 '+fmt(v)+'로 '+dir(v)+'보다 '+gap(v).replace(' 여유','')+(lower(v)?' 높습니다.':' 낮습니다.');
 if(scopePending(v)&&!v.scanOnly)pair[0].textContent=missing(v.borrower)?'적용 차주가 확인되기 전까지 수치 비교를 보류합니다.':'해당 계약의 검사 대상인지 먼저 확인해야 합니다.';
 pair[1].textContent=v.scopeChecks?.length?action(v):!v.readings[2]?'검사 대상인지 약정서에서 확인해야 합니다.':v.reason?v.reason:'약정 기준은 '+bound(v)+'입니다. '+(v.intervals?.length?'기준일이 속한 구간을 대조했습니다.':v.basis==='INTEREST_COVERAGE'?'약정상 이자비용의 범위를 확인해야 합니다.':'산출표에서 약정상 조정 내역을 확인해야 합니다.');
 if(missingSchedule(v)&&!scopePending(v)&&v.readings[2]&&v.readings[3]){
  if(needsBoth(v))pair[1].textContent='당기에 적용할 '+dir(v)+'도 확인되지 않았습니다. 기준일에 유효한 약정 조항이 필요합니다.';
  else if(v.marks.cap&&v.cap!=null)pair[1].textContent='약정 기준은 '+bound(v)+'입니다. '+(v.basis==='INTEREST_COVERAGE'?'약정상 이익과 이자비용의 범위를 확인하세요.':'보고값의 산출 근거를 확인한 뒤 대조할 수 있습니다.')
 }
 if(v.quotedThreshold){
  pair[0].textContent='이 계약의 보고값을 따로 확인해야 합니다.';
  pair[1].textContent=dir(v)+' 문구는 '+v.quotedThreshold.ref+'에 있습니다. 적용 범위를 확인할 때까지 비교를 보류합니다.'
 }
 for(const el of pair)el.textContent=el.textContent.replace(/([.?!]) (?=[가-힣])/g,'$1\n');
 if(v.unitChecks?.length)pair[0].textContent='금액은 주석의 표시 단위로 읽어야 합니다. '+v.unitChecks[0].reason;
 const verify=q('.verify-note');
 const prior=v.readings.slice(0,2).find(x=>x&&x.cap!=='NA'&&v.cap!=null&&x.unit===v.unit&&Number(x.cap)!==Number(v.cap));
 if(verify)verify.textContent=(!v.reason&&prior?'상호 검증에서 '+dir(v)+'을 '+fmt(prior,'cap')+'에서 '+fmt(v,'cap')+'로 정정했습니다.':'')||[changed(v,0),changed(v,1)].find(Boolean)|| (v.reason?'비교 보류 · 대조가 필요한 항목은 요청서에 남깁니다.':'기재값 대조 · 산출 근거는 추가 확인이 필요합니다.');
 q('.sub53 h2').textContent=label+' · '+facilityName(v);
 const ids=[...new Set([v.marks.actual?.row,v.marks.cap?.row,v.quotedThreshold?.ref,...v.refs].filter(Boolean))];
 const link=q('[data-rc=sources]');if(link)link.dataset.id=ids[0]||'';
 const left=q('.left53 .excerpt53');
 left.lang=ko?'ko':'en';
 const cites=['actual','cap'].filter(k=>v.marks[k]).map(k=>btn('cite69',(k==='actual'?'보고값 ':dir(v)+' ')+esc(v.marks[k].row)+tag('up'),k));
 q('.left53 .caption53').innerHTML=tag('book')+'검토 근거　'+(cites.length?cites.join(''):ids.slice(0,3).map(id=>src(id)).join(''));
 if(ko&&ruler(v))left.innerHTML=ruler(v);
 else if(ko&&v.quotedThreshold)left.textContent='원문 '+dir(v)+' 문구　'+v.quotedThreshold.text+'\n적용 여부와 당기 보고값을 확인해야 합니다.';
 else if(ko)left.textContent=owner(v)+'　·　'+v.period+'\n보고값 '+fmt(v)+'　/　'+bound(v);
 else left.innerHTML=details(v,r.rows)||'확인한 원문이 없습니다.';
 q('.left53 .annotation53').textContent=(ko&&ruler(v)?v.borrower:v.scanOnly?'원문에서 추가로 찾은 후보':v.reason?'적용 근거 재확인':gap(v))+'　·　'+(c.scope==='10-Q'?'공시 본문과 표':'제공 자료')+' '+c.rows.toLocaleString('ko-KR')+'행';
 q('.right53 .caption53').innerHTML=tag('file')+'다음 확인 사항';
 q('.right53 .excerpt53').textContent=action(v);
 const t=v.intervals?.[0];
 q('.right53 .annotation53').textContent=f.paymentRisk?.text|| (t&&v.reason?'검토 기록에서 '+t.after+' 이후 구간과 두 의견을 대조하세요.':v.reason?'다른 지표의 확인 결과는 유지합니다.':'자료 요청서에서 해당 지표의 증빙을 확인하세요.');
 if(c.parties?.length){
  const tip=q('.right53 .annotation53');
  if(!f.paymentRisk?.text)tip.textContent=v.possibleParties?.length?'공동차주 후보와 개정 근거를 대조하세요.':v.partyRefs?.length?'차주별 적용 범위를 대조하세요.':'공시에서 공동차주 관련 문구를 찾았습니다.';
  tip.insertAdjacentHTML('beforeend','　'+btn('terms69','차주 확인'+tag('chev'),'parties'));
 }
 if(step<3){
  // 서버 기록은 약정·수치 순이고 협업 카드의 첫 심의관은 수치 담당이다.
  const current=v.readings.slice(step===0?0:2,step===0?2:4).reverse();
  q('.sub53 h2').textContent=label+' · '+['독립 검토','상호 검증','자료 요청 항목'][step];
  for(const [i,x] of current.entries()){
   const quote=reading(v,x);
   pair[i].textContent=quote;
  }
  if(step===1&&verify)verify.textContent=[changed(v,0),changed(v,1)].find(Boolean)||'각 심의관이 상대 의견을 원문과 대조했습니다.';
  if(step===2&&verify)verify.textContent=action(v);
 }
 const later=scope70(r),part=later.partial?'약정 목록 일부 확인':'수치 '+c.compared+'건 대조'+(c.held?' · '+c.held+'건 보류':'');
 const foot=q('#foot53 .lock53 + div span');
 foot.textContent=part;
 if(later.groups.length){
  foot.insertAdjacentHTML('beforeend','　'+btn('pending70','기타 조건 '+later.groups.length+'건 추가 확인 ↗'))
 }else if(later.pending||later.partial){
  foot.insertAdjacentHTML('beforeend','　'+btn('pending70',later.pending?'원문 '+later.pending+'행 확인 ↗':'검토 범위 확인 ↗'))
 }else foot.textContent+='　'+(c.other.length?'추가 조건은 검토 기록에서 확인하세요.':'서명된 확인서와 산출표가 필요합니다.');
}


function obligations({q,entry,ko,step,tag,btn,src}){
 const r=entry.report,c=r.filing.coverage;
 const groups=[...new Set(c.other.map(x=>x.readAs||x.kind))];
 const main=c.other.find(x=>x.ref&&x.state==='reference')||c.other.find(x=>x.ref);
 const note=main?summaryTerm(main):'';
 const focus=main?.ref||c.pending[0];
 const text=focus?r.rows.find(t=>t.id===focus)?.text:'';
 q('.numbers').innerHTML='<div class="empty69"><strong>재무약정 수치 비교 보류</strong><h3>'+(groups.length?'확인할 계약 조건':'약정서 확인 필요')+'</h3><div>'+groups.map(k=>btn('terms69',esc(kind[k])+tag('chev'),k)).join('')+'</div><p>'+(groups.length?'항목을 선택하면 검토 의견과 원문 위치를 확인할 수 있습니다.':'계약명과 적용 기간, 수치 기준을 확인할 약정서가 필요합니다.')+'</p></div>';
 const pair=q('.pair53').querySelectorAll('.voice53 p');
 if(step===3){
  pair[0].textContent='당기 실적과 약정 기준을 함께 확인한 지표가 없습니다.';
  pair[1].textContent=note||'현재 유효한 조항과 적용 대상을 확인해야 합니다.';
  q('.sub53 h2').textContent=main?kind[main.readAs||main.kind]+' · 적용 조건 확인':'약정 원문 확인';
  q('.left53 .caption53').innerHTML=tag('book')+'검토 근거 '+(focus?src(focus):'');
  q('.left53 .excerpt53').textContent=ko?(note||'적용 조건은 원문을 대조하세요.'):(text||'인용할 계약 조항이 없습니다.');
  q('.left53 .annotation53').textContent=(c.scope==='10-Q'?'공시 본문과 표':'직접 제출 자료')+' '+c.rows.toLocaleString('ko-KR')+'행';
  q('.right53 .caption53').innerHTML=tag('file')+'다음 확인 사항';
  q('.right53 .excerpt53').textContent=due69[main?.readAs||main?.kind]||'적용되는 약정서와 변경 내역, 이행 증빙을 확인하세요.';
  q('.right53 .annotation53').textContent='수치 근거가 있는 재무약정만 별도로 비교합니다.';
  const focusLink=q('[data-rc=sources]');if(focusLink&&focus)focusLink.dataset.id=focus
 }
}
function timeline(v,chip){
 const list=v.intervals||[];
 if(!list.length)return '';
 if(list.length>1){
  const sets=[...new Map(list.map(s=>[JSON.stringify(s.bands),s])).keys()];
  if(sets.length>1)return sets.map(id=>timeline({...v,intervals:list.filter(s=>JSON.stringify(s.bands)===id)},chip)).join('')
 }
 const t=list[0];
 return '<section class="calendar69"><b>계약 조항의 기간별 '+dir(v)+'</b>　'+list.map(s=>chip(s.row)).join(' ')+
  '<div>'+t.bands.map((b,j)=>'<div class="'+(t.index===j?'now69':'')+'"><span>'+esc(b.until?b.until+'까지':t.bands[j-1].until+' 이후')+'</span><b>'+esc(fmt({actual:b.value,unit:'x'}))+'</b>'+(j===t.index?'<em>기준일 구간</em>':'')+'</div>').join('')+'</div><p>이 조항에 적힌 기간입니다. 후속 개정과 예외의 적용 여부를 확인하세요.</p></section>'
}
function reading(v,x){
 if(!x)return '이 단계에서는 지표를 특정하지 못했습니다.';
 if(v.unitChecks?.length)return '검토 기록의 금액 단위 대조에서 원문 금액과 환산 근거를 확인하세요.';
 if(/^(USD|EUR|KRW)/.test(x.unit))return '보고값 '+fmt(x)+' · '+bound(x)+' / 원문의 금액과 표시 단위를 확인하세요.';
 if(['FIXED_PRE','FIXED_POST'].includes(x.basis)&&v.basis==='FIXED_CHARGE')return '원문에서 보상 전후 구분을 확인할 수 없어 고정비보상비율로 검토합니다.';
 return x.finding&&x.finding!=='NA'?x.finding:'검사 대상과 약정 적용 여부를 확인하세요.'
}
function termNotes(t){
 return [t.timeNote,...t.notices||[]].filter(Boolean)
}
function usableOpinion(t,x){
 // Free-form monetary paraphrases can lose the table scale. Keep the signed opinion in the evidence log.
 return !missing(x)&&!termNotes(t).length&&!(t.kind==='incurrence'&&t.details?.some(m=>/incurrence.based/i.test(m.text))&&/\d/.test(x))&&!/(?:[\d,.]\s*(?:억|만|천|백만)?\s*(?:달러|유로|원)|[0-9](?:억|만|천)\s*(?:달러|유로|원)|잔여\s*\d+분기)/.test(x)
}
function summaryTerm(t){
 const notes=termNotes(t),topic=[...new Set((t.details||[]).map(x=>(x.supplement?'문단 검색 · ':'')+x.reason))];
 const opinions=t.reviewers.slice(2).flat().filter(x=>usableOpinion(t,x));
 return [...new Set([...notes,...opinions,...topic])].join(' / ')||(t.scanOnly?'원문 검색 · ':'적용 여부 확인 필요 · ')+due69[t.readAs||t.kind]
}
// Where no validated span came back, let the reader navigate to the quoted row.
 // These phrases are navigation aids only and never feed the comparison or either model.
const findInTerm={
 restriction:/\b(?:may not cause.{0,150}(?:ratio|debt|indebtedness)|prohibited from.{0,70}(?:granting|selling|transferring)|covenants,? including those restricting|sale and lease[- ]?back|restrict(?:s|ions on|ing)? .{0,75}(?:acqui|incur|dividend|sale|debt)|limit(?:s|ations? on)? .{0,75}(?:incur|dividend|investment|repurchase)|negative covenants?)\b|제한.{0,18}(?:행위|조건)|(?:투자|배당|자사주).{0,18}(?:금지|제한)/i,
 incurrence:/\b(?:debt to equity ratio.{0,95}(?:exceed|limit)|unless .{0,65}prior (?:written )?(?:approval|consent)|without .{0,60}prior written consent|incurrence[- ]based|(?:incur|assume).{0,50}(?:debt|indebtedness)|borrowing capacity|amount available for borrowing)\b|신규 차입|사전\s*(?:승인|동의)/i,
 collateral:/\b(?:prohibited from granting or selling any security interest|without .{0,50}prior written consent|collateral pool|security interest|pledge|guaranteed by|guarantor|collateral)\b|공동\s*담보|서면\s*동의|지급보증|담보/i,
 future:/\b(?:(?:maximum|minimum).{0,65}(?:ratio|liquidity|covenant)|(?:principal )?payments are deferred|(?:effective|entered into) .{0,38}(?:amendment|extension)|quarter[s]? ending .{0,32}\d{4}|shall apply from|on or after|as of .{0,28}\d{4}|will not be tested|not required until)\b|변경\s*계약|시행일|적용일|다음 분기/i,
 expired:/\b(?:until the date of|replaced|matured|repaid|paid off|paid in full|terminated|expired|prior to|prepaid in full|had been repaid)\b|종료|기한 만료|상환 완료/i,
 pricing:/\b(?:commitment fees?|interest rate|base rate|credit spread|applicable (?:rate|margin)|tier level|SOFR|EURIBOR|spread adjustment|LIBOR|rate of interest|basis points)\b|가산\s*금리|금리|수수료/i,
 adjustment:/\b(?:credit limit|revolving (?:credit |loan )?facility|increas\w* .{0,70}capacity|commitments?|undrawn balance|available borrowings|unused capacity)\b|변경 한도|증액|감액/i,
 repayment:/\b(?:principal payments?|repay(?:ment)?|amorti[zs]ation|maturity|principal amount|mandatory|redeem|redemption|repurchase)\b|상환|환매/i,
 default:/\b(?:failure to|event of default|default|accelerat\w+|grace period)\b|기한의 이익|채무불이행/i,
 exception:/\b(?:not required to|does not apply|exception|exclu\w+|subject to|provided that|waiv\w+|unless|other than|not (?:be )?tested)\b|예외|검사 제외|면제/i,
 reporting:/\b(?:deliver|submit|reporting|furnish|financial statements|compliance certificate)\b|제출|정보제공|보고 의무/i
};
function locate(t,text){
 if(!text)return null;
 if(t.trigger)return t.trigger;
 const permission=['incurrence','restriction','collateral'].includes(t.kind)?/(?:unless\b|without\b|requires?) [^.;\n]{1,66}\bprior (?:written )?(?:consent|approval)\b(?: of [\w& -]{2,48})?|사전\s*(?:서면\s*)?(?:동의|승인)/i.exec(text):null;
 const hit=permission||findInTerm[t.readAs||t.kind]?.exec(text);
 if(!hit)return {start:0,end:Array.from(text).length,text,paragraph:true};
 const start=Array.from(text.slice(0,hit.index)).length;
 return {start,end:start+Array.from(hit[0]).length,text:hit[0],navigation:true}
}
function linkedClause(f,key){
 const [type,i,j]=String(key).split('|'),v=f.facilities?.[+i];
 if(type==='b')return v?.quotedThreshold;
 if(type==='p')return f.coverage.parties?.[+i];
 if(type==='g')return scopeContext(v,v?.scopeChecks?.[+j]);
 if(type==='u')return v?.unitChecks?.[+j];
 if(type==='d')return f.coverage.other[+i]?.details?.[+j];
}
// Only the original span is a citation. Nearby amounts and durations are reading aids.
function surrounding69(letters,m,l=0,h=letters.length){
 const lo=m.begin??m.start,hi=m.finish??m.end;
 const chunk=(a,b)=>esc(letters.slice(a,b).join(''));
 const numbers=(a,b)=>{
  const s=letters.slice(a,b).join('');
  let out='',cursor=0;
  const rx=/[$€₩]\s*\d[\d,]*(?:\.\d+)?(?:\s+(?:million|billion|thousand))?|\b\d[\d,]*(?:\.\d+)?\s*(?:%|(?:business |trading |calendar )?(?:days?|months?|quarters?|years?)(?![a-z])|(?:억|백만|천|만)?(?:원|달러|유로)|일(?:간)?|개월|영업일)/gi;
  for(const p of s.matchAll(rx)){
   out+=esc(s.slice(cursor,p.index))+'<strong class="context-number69">'+esc(p[0])+'</strong>';
   cursor=p.index+p[0].length
  }
  return out+esc(s.slice(cursor))
 };
 const from=Math.max(l,lo),until=Math.min(h,hi);
 const word=/[a-z]$/i.test(m.text)&&/^[a-z]/i.test(letters[m.end]||'')?(/^[a-z]{1,20}/i.exec(letters.slice(m.end,until).join(''))?.[0]||''):'';
 return chunk(l,from)+numbers(from,m.start)+'<mark>'+esc(m.text)+'</mark>'+(word?'<span class="term-end69">'+esc(word)+'</span>':'')+numbers(m.end+word.length,until)+chunk(until,h)
}
function reviewGroups70(c,sourceMap){
 const other=[];
 // Merge verbatim repeats only within the same named contract or with an unnamed search hit.
 for(const [i,raw] of c.other.entries()){
  const text=sourceMap.get(raw.ref),t={...raw,kind:raw.readAs||raw.kind};
  const same=text&&text.length>=48&&other.find(x=>x.t.kind===t.kind&&x.text===text&&
    (x.t.scanOnly||t.scanOnly||!missing(t.facility)&&x.t.facility===t.facility));
  if(same){
   same.ids.push(i);
   if(same.t.scanOnly&&!t.scanOnly)same.t=t
  }else other.push({t,text,ids:[i]});
 }
 for(const item of other){
  const {ids,t}=item;
  const dual=[2,3].every(i=>ids.some(j=>c.other[j].reviewers[i].some(z=>!missing(z))));
  item.origin=t.scanOnly?'search':dual?'both':'review'
 }
 return other
}
function scope70(r){
 const c=r.filing.coverage,source=new Map(r.rows.map(t=>[t.id,t.text]));
 const groups=reviewGroups70(c,source).filter(v=>v.origin!=='both');
 const search=groups.filter(x=>x.origin==='search').length;
 return {groups,search,review:groups.length-search,pending:c.pending.length,partial:c.partial}
}
// 숫자 안쪽에서 줄바꿈하지 않는다. 원문과 위치 정보는 그대로 보존한다.
const fixedNumbers70=t=>esc(t).replace(/[+−-]?\d+(?:,\d{3})*(?:\.\d+)(?:%p?|배|×|x)?/gi,'<span class="decimal70">$&</span>');
function record(r,chip){
 const f=r.filing,c=f.coverage;
 const sourceMap=new Map(r.rows.map(t=>[t.id,t.text])),other=reviewGroups70(c,sourceMap);
 const line=(v,label,x)=>'<li><b>'+label+'</b>'+(!x?'목록에서 특정하지 못함':(v.unitChecks?.length?'금액 표시 단위 대조':esc(fmt(x))+' / '+esc(bound(x)))+'　'+[...new Set([x.reported,x.limit,x.conditionRow].filter(id=>sourceMap.has(id)))].map(k=>chip(k)).join(' ')+'<br>'+esc(reading(v,x)))+'</li>';
 const go=(key,m)=>'<button type="button" class="wb source" data-w="clause-source69" data-v="'+esc(key)+'" aria-label="'+esc(m.reason)+' 원문 '+esc(m.ref)+'">'+esc(m.ref)+' ↗</button>';
 const context=(m,key,more=[])=>{
  const a=Array.from(sourceMap.get(m.ref)||''),l=m.begin??Math.max(0,m.start-35),h=m.finish??Math.min(a.length,m.end+45);
  const origin=m.supplement?'<small class="context69">문단 검색</small>':'';
  return '<div class="topic69">'+[go(key,m),...more.map(x=>go(x.key,x.m))].join(' ')+'　<b>'+esc(m.reason)+'</b>'+origin+'</div><blockquote class="fragment69" lang="'+(/[가-힣]/.test(m.text)?'ko':'en')+'">'+(l&&m.begin==null?'…':'')+surrounding69(a,m,l,h)+(h<a.length&&m.finish==null?'…':'')+'</blockquote>'
 };
 const grounds=(v,i)=>{
  const units=v.unitChecks||[],scopes=v.scopeChecks||[],parties=(c.parties||[]).map((p,index)=>({p,index})).filter(t=>v.partyRefs?.includes(t.p.ref));
  const possible=(v.possibleParties||[]).map(({ref,amendment})=>{
   const j=c.parties.findIndex(t=>t.ref===ref);
   return j<0?'':'<p>공동차주 후보　'+go('p|'+j+'|maybe|'+i,c.parties[j])+'　개정 근거　'+chip(amendment)+'<br>차주명과 개정 연월이 일치합니다. 이 계약에 참여한 공동차주인지 확인하세요.</p>'
  }).join('');
  return (v.quotedThreshold?'<div class="guard69">'+context(v.quotedThreshold,'b|'+i)+'<p>두 심의관이 같은 기준 문구를 인용했습니다. 이 계약에 적용할 수 있는지와 당기 보고값을 확인할 때까지 비교를 보류합니다.</p></div>':'')+possible+
   (units.length?'<div class="guard69"><h4>금액 단위 대조</h4><p>주석의 표시 단위를 적용했습니다. 금액과 면제 기간은 각각 확인하세요.</p>'+units.map((m,j)=>'<p>'+chip(m.heading)+' '+esc(sourceMap.get(m.heading))+'</p>'+context(m,'u|'+i+'|'+j)).join('')+'</div>':'')+
   (scopes.length?'<div class="guard69"><h4>수치 비교 전에 확인할 조항</h4>'+scopes.map((m,j)=>context(scopeContext(v,m),'g|'+i+'|'+j)).join('')+'</div>':'')+
   (parties.length?'<p>공동차주 관련 문구　'+parties.map(({p,index})=>go('p|'+index+'|'+i,p)).join(' ')+'　지표별 적용 범위는 약정서에서 확인하세요.</p>':'')
 };
 const group=({t,ids,origin})=>{
  const text=sourceMap.get(t.ref)||'',m=locate(t,text);
  const a=Array.from(text),lo=0,hi=a.length;
  const slice=(l,h)=>esc(a.slice(l,h).join(''));
  const snippet=m&&!m.paragraph?slice(lo,m.start)+'<mark>'+slice(m.start,m.end)+'</mark>'+slice(m.end,hi):slice(0,hi);
  const source=ids.map(id=>{
   const t=c.other[id],m=locate(t,sourceMap.get(t.ref));
   return m&&!t.contextOnly?'<button type="button" class="wb source" data-w="term-source69" data-v="'+id+'" aria-label="'+esc(kind[t.readAs||t.kind])+' 원문 '+esc(t.ref)+'">'+esc(t.ref)+' ↗</button>':t.ref?chip(t.ref):'위치 미확인';
  }).join(' ');
  const notes=[...new Set(ids.flatMap(j=>termNotes(c.other[j])))];
  const related=[...new Set(ids.flatMap(j=>c.other[j].relatedRefs||[]))].map(ref=>{
   const i=c.other.findIndex(x=>x.ref===ref&&x.kind===t.kind&&x.details?.length);
   return i<0?chip(ref):go('d|'+i+'|0|from|'+ids[0],c.other[i].details[0])
  }).join(' ');
  // Identical paragraphs can occur in both the notes and MD&A. Quote each
  // operative sentence once, retaining a direct citation for every source row.
  const sites=new Map();
  for(const id of ids)for(const [j,m] of (c.other[id].details||[]).entries()){
   const name=JSON.stringify([m.reason,m.text,m.begin,m.finish,m.start,m.end]);
   if(!sites.has(name))sites.set(name,new Map());
   const group=sites.get(name);
   if(!group.has(m.ref))group.set(m.ref,{key:'d|'+id+'|'+j,m});
  }
  const checks=[...sites.values()].map(s=>[...s.values()]);
  const clauses=checks.map(([v,...more])=>context(v.m,v.key,more)).join('');
  const subjects=[0,1,2,3].map(i=>[...new Set(ids.flatMap(j=>c.other[j].reviewers[i].filter(x=>usableOpinion(c.other[j],x))))]);
  const opinion=[2,3].map(i=>{
   if(!subjects[i].length&&!subjects[i-2].length)return '';
   return '<p><b>'+['약정','수치'][i-2]+' 심의관</b>　'+(subjects[i].length?'':'첫 검토에만 표시　')+(subjects[i].length?subjects[i]:subjects[i-2]).map(fixedNumbers70).join('<br>')+'</p>'
  }).join('');
  const state=origin==='search'?'원문 검색 · 적용 확인 필요':origin==='both'?'두 심의관 인용':'추가 확인 필요';
  const locations=new Set(ids.map(j=>c.other[j].ref)).size;
  const scope=t.scanOnly||missing(t.facility)?'':esc(t.facility)+'　';
  return '<div class="other69" data-origin69="'+origin+'" data-indices69="'+ids.join(',')+'"><div>'+source+(locations>1?'　동일 문단 '+locations+'곳':'')+'　'+scope+'<span class="state69">'+state+'</span></div>'+notes.map(n=>'<p class="check69">'+esc(n)+'</p>').join('')+related+opinion+clauses+
    (snippet&&!checks.length?'<blockquote class="fragment69" lang="'+(/[가-힣]/.test(text)?'ko':'en')+'">'+snippet+'</blockquote>':'')+'</div>';
 };
 const review=other.filter(x=>x.origin==='review').length,search=other.filter(x=>x.origin==='search').length;
 const remaining=review+search;
 const grouped=['future','expired','incurrence','restriction','reporting','default','collateral','pricing','repayment','adjustment','exception','other'].map(k=>other.filter(x=>x.t.kind===k)).filter(v=>v.length);
 return `<section class="w-note full69"><h3>${summary(c)}</h3>
 ${c.partial?'<p class="missing69">심의관이 약정 목록을 일부만 확인했습니다. 누락 여부를 판단하려면 원문과 별첨 약정서를 대조하세요.</p>':''}
 ${remaining?'<section class="priority70"><div><strong>상호 검증이 남은 기타 조건 '+remaining+'건</strong><p>'+[review?'한쪽 의견 또는 첫 검토에만 표시 '+review+'건':'',search?'원문 검색으로만 확인 '+search+'건':''].filter(Boolean).join(' · ')+'</p><p>적용 계약과 기간을 원문에서 확인하세요. 확인 전에는 요청서에 자동으로 넣지 않습니다.</p></div><button type="button" class="wb soft" data-pending70>해당 조건만 보기 →</button></section>':''}
 <p>${c.scope==='10-Q'?'분기보고서 본문과 표':'제공 자료'} ${c.rows.toLocaleString('ko-KR')}행을 검토했습니다. 공시 기재값과 약정 기준을 비교했으며 실제 준수 여부는 운용역이 판단합니다.</p>
 ${(f.facilities||[]).map((v,idx)=>`<details class="item69" data-metric69="${idx}" data-level="${grade(v)}"><summary><b>${esc(title(v))}</b>　${esc(fmt(v))} / ${esc(bound(v))}　<strong>${esc(gap(v))}</strong><small>${esc(facilityName(v))} · ${esc(owner(v))}</small></summary>
 <p>${esc(action(v))}　${v.refs.map(k=>chip(k)).join(' ')}</p>
 ${v.reasons?.length>1?'<ul class="why69">'+v.reasons.filter(t=>t!==action(v)&&!v.scopeChecks?.some(m=>m.reason===t)).map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':''}
 <p class="ref69">${['actual','cap'].filter(k=>v.marks[k]).map(k=>`<button type="button" data-w="metric-source69" data-v="${f.facilities.indexOf(v)}|${k}">${k==='actual'?'보고값':dir(v)}　${esc(v.marks[k].text)} ↗</button>`).join('')}</p>
 ${v.alternatives?'<p class="missing69">같은 조건을 인용한 두 의견을 함께 표시합니다. 수치 비교와 증빙 확인은 보류합니다.</p>'+v.alternatives.map(x=>'<p>'+esc(x.readings[2]?'약정 심의관':'수치 심의관')+'　'+esc(owner(x))+' · '+esc(x.metric)+'　'+x.refs.map(k=>chip(k)).join(' ')+'</p>').join(''):''}
 ${grounds(v,idx)}
 ${timeline(v,chip)}
 ${v.comparisonNote?'<p class="check69">아래 의견에 인용된 보고값은 이 계약에 적용할 수 있는지 확인이 필요합니다.</p>':''}
 ${v.repairs?.length?'<p class="repairs69">'+v.repairs.map(t=>esc(t)).join('<br>')+'</p>':''}
 <ol>${['약정 · 독립 검토','수치 · 독립 검토','약정 · 상호 검증','수치 · 상호 검증'].map((t,i)=>line(v,t,v.readings[i])).join('')}</ol></details>`).join('')}
 ${c.parties?.length?'<details class="item69" data-term69="parties"><summary>공동차주와 적용 대상 확인 · '+c.parties.length+'곳</summary><p class="check69">공동차주가 있더라도 일부 차주에게만 재무약정이 적용될 수 있습니다. 계약별 차주와 지표 산정 범위를 대조하세요.</p>'+c.parties.map((m,i)=>context(m,'p|'+i)).join('')+'</details>':''}
 ${c.other.length?`<h4>그 밖의 계약 조건</h4><p>‘문단 검색’은 원문에서 추가로 찾은 구절입니다. 두 심의관이 같은 문단을 인용했더라도 세부 조건의 적용 여부는 확인이 필요합니다.</p>
 <div class="tools69" role="search" aria-label="기타 계약 조건 검색">
  <input type="search" aria-label="계약 조건 찾기" placeholder="계약명, 원문 번호, 검색어" autocomplete="off" maxlength="120">
  <select aria-label="검토 근거로 좁히기"><option value="">모든 조건</option><option value="need70">상호 검증 필요</option><option value="both">두 심의관이 인용</option><option value="review">첫 검토 또는 한쪽 인용</option><option value="search">원문 검색으로만 확인</option></select>
  <output aria-live="polite">${other.length}건</output><button type="button">초기화</button>
 </div>${grouped.map(g=>'<details class="item69" data-term69="'+esc(g[0].t.kind)+'"><summary>'+esc(kind[g[0].t.kind])+' · '+g.length+'건</summary><p class="check69">'+esc(due69[g[0].t.kind])+'</p>'+g.map(group).join('')+'</details>').join('')}`:''}
 ${f.scan.separate.length?'<details class="item69"><summary>첫 검토에만 나온 항목 · '+f.scan.separate.length+'건</summary>'+f.scan.separate.map(x=>'<p>'+esc(x.facility)+' '+x.refs.map(k=>chip(k)).join(' ')+'<br>'+esc(x.why)+'</p>').join('')+'</details>':''}
 ${c.pending.length?'<details class="item69"><summary>원문에서 추가로 확인할 곳 · '+c.pending.length+'행</summary><p>같은 지표가 다른 계약에 적용되는지, 이전 분기나 후속 개정에 관한 내용인지 확인하세요.</p>'+[...c.pending].sort((a,b)=>Number(!!c.recheck?.[b])-Number(!!c.recheck?.[a])).map(k=>{const text=r.rows.find(t=>t.id===k)?.text||'';return '<p>'+chip(k)+' '+(c.recheck?.[k]?'<b>'+esc(c.recheck[k].map(t=>labels[t]).join(' · '))+'</b>　':'')+esc(text.slice(0,195))+(text.length>195?'…':'')+'</p>'}).join('')+'</details>':''}</section>`
}
// Query state stays in the current tab, never in the saved review, request or signed result.
const termSelections=new WeakMap();
function filters(entry,box){
 const area=box.querySelector('.full69'),tools=area?.querySelector('.tools69');
 if(!tools)return;
 const input=tools.querySelector('input'),choices=tools.querySelector('select'),output=tools.querySelector('output');
 const c=entry.report.filing.coverage,rows=new Map(entry.report.rows.map(x=>[x.id,x.text]));
 const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
 const groups=Array.from(area.querySelectorAll('details[data-term69]:not([data-term69="parties"])')).map(group=>{
  const heading=group.querySelector('summary'),label=kind[group.dataset.term69];
  const items=Array.from(group.querySelectorAll('.other69')).map(node=>{
   const refs=node.dataset.indices69.split(',').map(i=>c.other[Number(i)].ref).filter(Boolean);
   return {node,refs,haystack:norm([label,node.textContent,...refs.map(k=>rows.get(k))].join(' '))}
  });
  return {group,heading,items,label}
 });
 const all=groups.reduce((n,g)=>n+g.items.length,0);
 const update=()=>{
  const values=norm(input.value).split(' ').filter(Boolean),type=choices.value;
  const looking=!!(values.length||type);
  let count=0;
  for(const g of groups){
   let n=0;
   for(const item of g.items){
    const ok=(!type||item.node.dataset.origin69===type||type==='need70'&&item.node.dataset.origin69!=='both')&&values.every(s=>/^u\d+$/i.test(s)?item.refs.includes(s.toUpperCase()):item.haystack.includes(s));
    item.node.hidden=!ok;if(ok)n++
   }
   g.heading.textContent=g.label+' · '+n+'건';g.group.hidden=!n;count+=n;
   if(looking)g.group.open=false
  }
  if(looking&&count<=5)for(const g of groups)g.group.open=!g.group.hidden;
  if(looking)termSelections.set(entry,[input.value,type]);else termSelections.delete(entry);
  output.textContent=looking?(count?count+' / '+all+'건':'검색 결과 없음'):all+'건'
 };
 input.oninput=choices.onchange=update;
 tools.querySelector('button').onclick=()=>{input.value=choices.value='';update();input.focus()};
 const pending=area.querySelector('[data-pending70]');
 if(pending)pending.onclick=()=>{
  input.value='';choices.value='need70';update();
  const target=groups.find(g=>!g.group.hidden)?.group;
  if(target)target.open=true;
  tools.scrollIntoView({block:'start'});choices.focus({preventScroll:true})
 };
 const last=termSelections.get(entry);
 if(last){[input.value,choices.value]=last;update()}
}
function mark(entry,id,quote,metricIndex){
 const clause=entry.clause69;
 if(clause?.ref===id){
  const a=Array.from(quote),m=clause;
  if(a.slice(m.start,m.end).join('')===m.text)return {html:surrounding69(a,m),caption:m.reason}
 }
 const t=entry.termFocus69!=null&&entry.report.filing.coverage.other[entry.termFocus69];
 if(t?.ref===id&&quote){
  const m=locate(t,quote),letters=Array.from(quote);
  const detail=m.paragraph?'인용 문단 전체 · 적용 구절 확인 필요':m.navigation?'문단에서 찾은 관련 표현':t.scanOnly?'원문 검색으로 찾은 구절':'계약 조건이 기재된 구절';
  if(letters.slice(m.start,m.end).join('')===m.text)return {html:esc(letters.slice(0,m.start).join(''))+'<mark'+(m.paragraph?' class="paragraph69"':'')+'>'+esc(m.text)+'</mark>'+esc(letters.slice(m.end).join('')),caption:kind[t.readAs||t.kind]+' · '+detail};
 }
 const items=entry.report.filing?.facilities||[];
 // A record can be opened for a different agreement than the current card.
 const v=metricIndex!==undefined?items[metricIndex]:entry.book?.loans?.find(x=>x.id===entry.selectedLoan)||items[entry.lastMetric69??G.KicDocket.closest68(items)];
 const linked=v?.marks&&[v.marks.actual,v.marks.cap].filter(m=>m?.row===id);
 if(!linked?.length){
  const m=v?.quotedThreshold;
  if(m?.ref===id&&Array.from(quote).slice(m.start,m.end).join('')===m.text)return {html:surrounding69(Array.from(quote),m),caption:m.reason,supplement:true};
  // A held comparison can refer to an exact value reported under another agreement.
  // Label its origin without adding a mark or a computed value to the held metric.
  const match=v?.comparisonNote&&compareSource(v,items),peer=match?.peer,x=peer?.marks?.actual;
  if(x?.row===id&&match.note===v.comparisonNote&&x.text&&Array.from(quote).slice(x.start,x.end).join('')===x.text){
   const letters=Array.from(quote);
   return {html:esc(letters.slice(0,x.start).join(''))+'<mark>'+esc(x.text)+'</mark>'+esc(letters.slice(x.end).join('')),
    caption:title(peer)+' · '+peer.facility+' 보고값 · '+v.facility+' 적용 여부 미확인'}
  }
  return null
 }
 const m=(metricIndex===undefined&&linked.find(x=>x===v.marks[entry.target69]))||linked[0];
 const start=Array.from(quote).slice(0,m.start).join('').length;
 if(quote.slice(start,start+m.text.length)!==m.text)return null;
 return {html:esc(quote.slice(0,start))+'<mark>'+esc(m.text)+'</mark>'+esc(quote.slice(start+m.text.length)),basis:v.basis,caption:title(v)+' · '+(m===v.marks.actual?'보고값':dir(v))};
}
function brief(r,f,d,canEdit){
 const c=f.coverage,items=f.facilities||[],v=items[G.KicDocket.closest68(items)];
 const refs=[...new Set([...items.flatMap(x=>x.refs),...c.other.map(t=>t.ref).filter(Boolean),...(c.parties||[]).map(t=>t.ref),...c.pending])];
 f.change=!items.length?'비교할 재무지표가 확인되지 않았습니다. 계약 조건의 근거를 확인하세요.':!c.compared?'기재값을 비교할 근거가 부족합니다.':c.added?'상호 검증에서 누락됐던 지표 '+c.added+'건을 추가했습니다.':items.some(y=>changed(y,0)||changed(y,1))?'첫 검토에서 달라진 수치와 근거를 확인하세요.':'각 지표의 보고값과 상한·하한을 원문에 대조했습니다.';
 r.general=summary(c);r.factsLine=r.general;r.heading=c.total?'재무약정 '+c.total+'건 검토':'약정서 확인 필요';
 r.reason=r.firstIssue=f.paymentRisk?.text|| (v?title(v)+' · '+action(v):f.reasons[0]);
 r.direct={basis:r.general,question:r.firstIssue,request:'지표별 산출표와 준수확인서',refs,evidence:refs};
 d.matched=c.compared>0&&!c.held&&!c.partial&&!c.pending.length&&!c.otherCheck&&!items.some(breached);d.hold=d.matched?'':f.reasons[0];d.message=f.change;
 r.comparisonVerified=false;r.termsReady=false;r.eligible=false;r.main=null;r.a=null;r.l=null;r.claims=[];
 r.route=[{name:c.scope==='10-Q'?'분기보고서 본문·표':'제공 자료',result:c.rows.toLocaleString('ko-KR')+'행',ids:refs,state:'done'},
 ...items.map(t=>({name:title(t),result:t.facility+' · '+fmt(t)+' / '+bound(t)+' · '+gap(t),ids:t.refs,state:t.reason||breached(t)?'hold':'done'})),
 {name:'추가 조건과 미확인 근거',result:'검토 기록에서 발동 조건과 적용 기간을 확인하세요.',ids:c.pending,state:'hold'},
 {name:'운용역 확인',result:r.firstIssue,ids:v?.refs||refs,state:'human'}];
 if(canEdit&&items.length){
  r.base=[{what:'서명된 준수확인서와 측정일에 유효한 약정서',en:'the signed compliance certificate and agreements including amendments in effect on the measurement date',refs}];
  r.more=items.map(t=>({what:facilityName(t)+' · '+title(t)+' '+(scopePending(t)?request(t,'agreement'):t.condition==='ordinary'?'산출표와 조정 내역':'검사 적용 근거와 적용 기간'),en:scopePending(t)?request(t,'agreement','en')+' for '+metric(t)+(missing(t.facility)?'':' under '+t.facility):(t.condition==='ordinary'?'the calculation schedule with unrounded amounts and adjustments for ':'the supporting documents for the testing period and exemption or applicability of ')+metric(t)+' under '+t.facility,refs:t.refs}));
  r.items=r.base.concat(r.more)
 }
 r.flags=[...f.reasons];r.stage='source_review';
}
function memo(f){
 if(!f?.coverage)return '';
 return (f.coverage.partial?'\n\n검토 범위 · 약정 목록 일부 확인. 별첨과 원문 대조가 필요합니다.':'')+'\n\n지표별 대조\n'+(f.facilities||[]).map(v=>[owner(v),facilityName(v),title(v),fmt(v),bound(v),gap(v),action(v),...(v.quotedThreshold?[v.quotedThreshold.reason+' '+v.quotedThreshold.text+' '+v.quotedThreshold.ref]:[]),...(v.possibleParties||[]).map(q=>'공동차주 후보 '+q.ref+' · 개정 근거 '+q.amendment+' · 적용 여부 확인 필요'),...(v.unitChecks||[]).map(m=>m.heading+' · '+m.reason),v.refs.join(' ')].join(' · ')).join('\n')+
 (f.coverage.parties?.length?'\n\n공동차주 및 적용 대상 확인\n'+f.coverage.parties.map(z=>z.reason+' · '+z.ref+' · '+z.text).join('\n'):'')+
 (f.coverage.other.length?'\n\n그 밖의 조건과 근거\n'+f.coverage.other.map(v=>[kind[v.readAs||v.kind],missing(v.facility)?'':v.facility,v.ref||'원문 미확인',v.scanOnly?'원문 검색만 · 적용 확인 필요':![2,3].every(i=>v.reviewers[i].some(z=>!missing(z)))?'상호 검증 필요':'두 심의관 인용',summaryTerm(v),due69[v.readAs||v.kind]].filter(Boolean).join(' · ')).join('\n'):'')+
 (f.coverage.pending.length?'\n추가 확인이 필요한 원문　'+f.coverage.pending.join(', '):'')+'\n준수 여부는 운용역이 판단합니다.'
}
function audit(job,src){
 const f=job.filing,c=f?.coverage;
 if(!c){
  if(job.steps.some(x=>x.answer.inventoryState))throw Error('약정 목록을 받지 못했습니다. 검토 기록을 확인하세요.');
  return
 }
 const arr=f.facilities||[];
 if(c.source!==job.sourceHash||c.rows!==Object.keys(src).length||c.total!==arr.length||c.held!==arr.filter(x=>x.reason).length||c.compared+c.held!==arr.length||!c.pending.every(id=>Object.hasOwn(src,id)))throw Error('원문과 검토 범위가 다릅니다.');
 if(!c.other.every(t=>!t.ref||Object.hasOwn(src,t.ref))||Object.keys(c.recheck||{}).some(k=>!c.pending.includes(k)))throw Error('추가 확인 항목의 인용 위치가 원문과 다릅니다.');
 const check=m=>{
  const source=Object.hasOwn(src,m.ref)&&Array.from(src[m.ref]);
  if(!source||!m.text||!Number.isInteger(m.start)||!Number.isInteger(m.end)||m.start<0||m.end>source.length||source.slice(m.start,m.end).join('')!==m.text||
    m.begin!=null&&(!Number.isInteger(m.begin)||!Number.isInteger(m.finish)||m.begin<0||m.begin>m.start||m.finish<m.end||m.finish>source.length))throw Error('추가 확인 조항이 원문과 다릅니다.')
 };
 for(const m of c.parties||[])check(m);
 for(const t of c.other){
  if(t.relatedRefs?.some(ref=>!Object.hasOwn(src,ref)||!c.other.some(y=>y.ref===ref&&y.kind===t.kind&&y.details?.length)))throw Error('연결된 약정 근거가 원문에 없습니다.');
  for(const hit of t.details||[]){check(hit);if(hit.ref!==t.ref)throw Error('확인할 조항과 원문의 위치가 다릅니다.')}
  const m=t.trigger;
  if(m&&(!t.ref||!m.text||!Number.isInteger(m.start)||!Number.isInteger(m.end)||m.start<0||m.end>Array.from(src[t.ref]).length||Array.from(src[t.ref]).slice(m.start,m.end).join('')!==m.text))throw Error('계약 조건의 인용 구절이 원문과 다릅니다.');
 }
 for(const v of arr){
  if(!v.refs.every(id=>Object.hasOwn(src,id)))throw Error('약정 지표의 원문 행이 다릅니다.');
  for(const m of [...v.scopeChecks||[],...v.unitChecks||[]]){
   check(m);
   if(!v.refs.includes(m.ref)||m.heading&&!v.refs.includes(m.heading))throw Error('표시 단위나 적용 근거를 확인할 수 없습니다.')
  }
  if(v.scopeChecks?.length&&!v.reason||v.partyRefs?.some(ref=>!c.parties?.some(t=>t.ref===ref)))throw Error('약정 적용 근거가 일치하지 않습니다.');
  for(const t of v.intervals||[]){
   if(!v.refs.includes(t.row)||t.basis!==v.basis||t.op!==v.op||t.index<1||t.index>=t.bands.length||!(t.after<v.period&&(!t.until||v.period<=t.until))||t.value!==t.bands[t.index].value||!t.bands.every(b=>src[t.row].includes(b.text)))throw Error('기간별 약정 기준이 원문과 다릅니다.');
  }
  for(const m of Object.values(v.marks)){
   if(!Object.hasOwn(src,m.row)||!m.text||Array.from(src[m.row]).slice(m.start,m.end).join('').trim()!==m.text)throw Error('수치의 인용 구절이 원문과 다릅니다.')
  }
  if(!v.reason&&(!v.marks.actual||!v.marks.cap||!bounds[v.op]||!unit(v)||!v.votes.slice(2).every(n=>n===1)))throw Error('상호 검증이 끝나지 않은 수치입니다.')
 }
}
// Keep registered single-statement and historical workflows intact.
function multi(rows){
 if(!rows?.length||rows.some(x=>x.full||x.quarantined||x.match))return false;
 const text=rows.map(x=>x.text).join('\n');
 if(/(?:이자\s*(?:비용\s*)?(?:상환|보상)|재무\s*제한|이행\s*의무|순자산\s*(?:유지|하한)|(?:재무제표|확인서)\s*(?:교부|제출)|기한\s*(?:의\s*)?이익|교차\s*채무불이행|조기\s*상환|담보\s*제공|원리금\s*상환|지급\s*보증|약정\s*(?:조건|조항|준수|요건)|\b(?:cross[- ]default|financial tests?|financial ratios?|borrowing base|restrict(?:ed|ive) payments?|mandatory (?:re)?payments?|events? of default|negative covenants?|minimum availability|cash flow coverage|debt[- ]to[- ](?:assets?|equity)|(?:EBITDA|operating income).{0,20}to (?:consolidated |cash |net )*interest)\b)/i.test(text))return true;
 if(/(?:재무\s*약정|재무\s*유지|자본적\s*지출|최소\s*(?:현금|자기자본|순자산)|담보인정비율|현금\s*보유액|추가\s*차입\s*제한|부채\s*비율|순자산\s*(?:약정|한도)|보고\s*의무|약정\s*(?:위반|면제)|배당\s*제한|\bfinancial covenants?\b|\bcovenant[s]?\b.{1,80}\b(?:waiver|interest|reporting|liquidity)\b|(?:minimum|maximum|maintain).{0,55}(?:net worth|cash|EBITDA|liquidity|capital expenditures|availability|equity)|loan[- ]to[- ]value|asset coverage|negative pledge|mandatory prepayment|quick ratio|interest (?:charges?|expense|cost|payment) coverage)/i.test(text))return true;
 if(/(?:이자\s*(?:비용\s*)?보상|고정비(?:용)?\s*보상|유동\s*비율|최소\s*유동성|원리금\s*상환비율|부채비율|당좌비율|약정\s*하한|interest(?: expense)?[- ]cover|fixed[- ]charge|debt[- ]service[- ]cover|current ratio|minimum liquidity|debt[- ]to[- ]capital|\b(?:DSCR|ICR|FCCR|LTV)\b)/i.test(text))return true;
 return (text.match(/레버리지|leverage ratio|보고\s*비율|약정\s*한도/gi)||[]).length>=3||rows.length>24&&/(?:maintenance|financial) covenants?/i.test(text)
}
G.KicCoverage={scope70,filters,locate,linkedClause,conflict,request,multi,obligations,collect,scopePending,owner,facilityName,title,labels,unit,lower,dir,delta,fmt,gap,bound,summary,breached,metric,action,draw,record,mark,brief,memo,audit,identity}
})(window);

// GPT-6 Codex · 운용역 검토용 결정 규칙. 화면 문구와 다운로드는 같은 판정 근거표에서 만든다.
(function(g){
'use strict';
const D=()=>g.KicDocket,T=()=>g.KicGate.today(),sg=v=>String(v??'').normalize('NFKC').replace(/\s+/g,' ').trim();
const labels=['자료 보완 필요','담당자 추가 검토','약정 준수','기준 미충족'];
const ids=(r,v)=>[...new Set((v?v.refs:r.form?r.rows.map(x=>x.id):[...(r.claims||[]).map(x=>x.id),...(r.plan?.ids||[]),...(r.device?.result?.citedIds||[])]).filter(x=>r.rows.some(s=>s.id===x)))];
const low=x=>sg(x).toLowerCase();
function unit(x){return Number.isFinite(+x)&&x!==null&&x!==''?String(+x):'미확인'}
function dateAdd(s,n){return new Date(Date.parse(s)+n*86400000).toISOString().slice(0,10)}
function nextQuarter(p){const d=new Date(p+'T12:00:00Z');return new Date(Date.UTC(d.getUTCFullYear(),(Math.floor(d.getUTCMonth()/3)+2)*3,0)).toISOString().slice(0,10)}
function stamp(row,loan){
 const target=loan||{};
 const base=row.book||row;base.practice61||={};
 const k=target.id||'main';
 const plan=base.practice61[k]||=( {log:[],reads:[],notices:[],include:true,edits:{},initial:row.when,due:target.due||dateAdd(T(),7),next:nextQuarter(row.report.meta.period),owner:'운용역',recipient:!loan&&row.report.direct&&row.report.recipient!=='manager'?'차주':'해외 운용사',note:'',terms:'',counter:0} );
 return g.KicDue.sync(plan,loan)
}
function record(row,v,title,detail=''){
 const info=stamp(row,v);
 info.log.unshift({at:new Date().toISOString(),title,detail,by:g.KicSession.employee});
 if(info.log.length>100)info.log.pop();
 if(row.book)D().record(row,title,v?.id||'',detail)
}
function calc(row){
 const f=row.report.form;
 if(!f?.closed||!f.formula)return null;
 const topLine=f.rows.find(x=>x.kind==='calculation');
 let top,bottom,currency;
 if(f.calculation){
  const c=f.calculation;top=BigInt(c.top);bottom=BigInt(c.bottom);currency=c.currency
 }else{
  const numbers=Array.from((topLine?.text||'').matchAll(/(\d+(?:,\d{3})*(?:\.\d+)?)\s*(억원|백만원|천원|원)/g));
  if(numbers.length!==2)return null;
  const money=n=>{const [v,k='']=n[1].replaceAll(',','').split('.');return BigInt(v+k.padEnd(6,'0'))*({원:1n,천원:1000n,백만원:1000000n,억원:100000000n})[n[2]]};
  [top,bottom]=numbers.map(money);currency='KRW'
 }
 if(top<=0n||bottom<=0n||!topLine||!['secured','net'].includes(row.input.standard?.metric))return null;
 const fix=v=>{const [a,b='']=String(v).split('.');if(!/^\d+$/.test(a)||!/^\d{0,6}$/.test(b))throw Error('소수점 이하 여섯 자리까지 대조해요.');return BigInt(a+b.padEnd(6,'0'))};
 const scaled=f.raw||f.a;
 if(top*1000000n!==bottom*fix(scaled)||f.within!==(top*1000000n<=bottom*fix(f.l)))return null;
 return {a:f.a,l:f.l,raw:scaled,top:String(top),bottom:String(bottom),currency,ref:topLine.id,within:f.within}
}
function missing(row,v){
 const r=row.report,info=stamp(row,v);
 const pending=v?D().status(row,v).open.map(k=>({k,what:g.KicCoverage.request(v,k)||D().names[k],ids:ids(r,v)})):r.items.map((x,i)=>({...x,k:'a'+i}));
 if(!v&&r.form&&!r.form.closed)return g.KicOpenItems.todo(r.form,pending);
 return pending.filter(x=>!(info.confirmed&&proofReady(row,v)&&/원장 대사와 서명|측정일 당시 적용된 산식과 예외 근거/.test(x.what)))
}
function proofReady(row,v){
 const f=row.report.form,o=stamp(row,v),x=row.input.standard;
 return !v&&!!(x?.received&&x?.title&&f?.closed&&calc(row)&&x.received<=g.KicGate.dateFor(row.input)&&f.rows.some(x=>x.kind==='definition')&&['sign','title','signed','asof','limit','actual','calculation'].every(k=>f.rows.some(s=>s.kind===k&&o.reads.includes(s.id)))&&o.reads.includes(f.rows.find(x=>x.kind==='definition')?.id)&&!row.report.withdrawn&&!row.watch?.replacedBy&&(row.report.flags||[]).every(message=>f.within===false&&message==='기재된 비율이 기본 한도를 넘습니다. 예외와 효력을 확인하세요.'))
}
// A single immutable input for the editor, response checklist and exports.
// Preserve evidence gaps separately even when the operator shortens the letter.
function letter(row,open){
 const r=row.report,b=stamp(row,null);
 const items=(open||missing(row,null)).map(item=>{
  const refs=item.refs||item.ids||[];
  const narrow=item.what==='당기 비율 산출표'&&g.KicPractice?.applied64?.(row,null,'schedule');
  const en=sg(item.en||'Confirmation of the supporting source document and relevant contract section').replace(/[.]+$/,'');
  return {...item,refs,ids:item.ids||refs,en:(narrow&&g.KicPractice.signed64(row)?'The signed-off calculation schedule with numerator, denominator and units for the current period':en.slice(0,1).toUpperCase()+en.slice(1))+(narrow?', with references to the underlying ledger entries':'')}
 });
 const company=sg(r.meta.name),who=b.recipient==='차주',id=sg(row.input.standard?.id);
 const auto=items.length?['Subject: Covenant review | '+company+' | '+r.meta.period,'','Dear '+(who?'Borrower':'Investment Manager')+',','',
  (who?'Please provide':'Please coordinate with the borrower and provide')+' the following for '+company+' as of '+r.meta.period+(id?' under '+id:'')+'.',
  ...items.map((x,i)=>(i+1)+'. '+x.en+'.'),'','Please respond by '+b.due+(r.form?'.':' and identify any applicable amendments or waivers.'),'Thank you.'].join('\n'):'';
 const edit=b.edits||{},valid=!!edit.draft&&edit.base===auto;
 return {items,auto,valid,requested:valid&&edit.requests?edit.requests:items}
}
function status(row,v){
 const r=row.report,f=r.form,b=stamp(row,v),doc=v&&D().status(row,v),reasons=[],requested=missing(row,v),c=calc(row);
 const contacts=!v&&row.input?.i===3&&!row.book?letter(row,requested).requested:requested;
 const source=ids(r,v),a=v?v.actual:r.a,l=v?v.cap:r.l;
 const pair=a!=null&&l!=null&&(v?!v.reason:!!r.comparisonVerified||f?.closed);
 const blocked=r.withdrawn||row.watch?.replacedBy||b.invalid||row.lostPermit||r.device?.disputed||r.device?.stage==='stopped'||r.device?.result&&!g.KicGate.active(r.device.result);
 if(blocked)reasons.push(row.lostPermit||r.device?.result&&!g.KicGate.active(r.device.result)?'검토 자격을 확인할 수 없습니다. 배정표를 확인하고 다시 검토하세요.':r.device?.disputed?'심의관 의견과 원문이 일치하지 않습니다. 인용 문장과 산식을 대조하세요.':r.device?.stage==='stopped'?'실시간 검토가 중단됐습니다. 접속과 실행 기록을 확인하세요.':'원문이 변경됐습니다. 현재 유효한 판본을 확인하세요.');
 if(b.notices.length>=2&&!b.answered)reasons.push('두 차례 요청 후 미수신으로 기록됐어요.');
 if(b.inspection?.alert&&!b.inspection?.checked)reasons.push(b.inspection.invalid?'승인 조건의 기록을 확인할 수 없어요.':b.inspection.why);
 if(b.trigger&&!b.trigger.checked)reasons.push('새 원문에서 점검 문구를 찾았어요. 적용 범위를 확인하세요.');
 if(b.escalate)reasons.push(b.escalate);
 if(v?.op&&(g.KicCoverage.breached(v)||v.state==='edge'))reasons.push(g.KicCoverage.action(v));
 if(doc?.unsafe||v?.reason)reasons.push(v.reason||'회신에 상충하거나 검증하지 못한 근거가 있어요.');
 if(f&&!f.closed&&f.open.some(x=>x.group?x.group!=='missing':x.code!=='missing'))reasons.push(f.reason);
 if(!v&&f?.closed&&!b.confirmed&&r.main?.above)reasons.push('기재 비율이 한도를 초과합니다. 예외·면제 적용 여부와 치유 기한을 원문에서 확인하세요.');
 if(!v&&!f&&r.flags.length)reasons.push(r.flags[0]);
 const signed=proofReady(row,v)&&b.confirmed&&b.attestation?.ref&&b.attestation?.signature&&b.attestation?.amendments;
 if(!f&&!v&&!r.withdrawn&&r.rows.some(x=>/\b(?:in compliance with|complied with|was compliant)\b|약정.{0,8}준수/i.test(x.text))&&!c)reasons.push('회사 진술만으로는 약정을 지켰는지 확인할 수 없어요.');
 let code=reasons.length?1:signed?(c.within?2:3):0;
 if(!reasons.length)reasons.push(f&&!f.closed?f.reason:code>=2?'운용역이 계산과 원장 근거, 서명 권한 및 개정 이력을 대조했어요.':requested[0]?.what||'운용역이 서명 권한과 원장, 효력을 확인해야 해요.');
 const official=code>1;
 return {code,label:!code&&f?.closed&&!contacts.length?'운용역 대조 필요':labels[code],reasons:[...new Set(reasons)],needed:requested,requested:contacts,source,official,a:pair?unit(a):'',l:pair?unit(l):'',unit:v?.op?g.KicCoverage.unit(v):r.unit||'배',c}
}
function terms(row,v,meta){
 const b=stamp(row,v),r=row.report,doc=v&&D().status(row,v),d=doc?.docs.find(t=>t.verifiedLink&&!t.fixture&&!t.retired&&g.KicGate.active(t.result)&&!!t.result?.outcome?.refs&&t.result.outcome.kind==='agreement'&&(t.result.printed||t.result.outcome.observed||t.status==='matched'));
 const file=meta?.documents?.find(x=>x.id==='RBL-8K'),K44=file?.hits.find(h=>h.line===44)?.text||'';
 if(!v||!d||!file||!K44||!b.include||doc.unsafe||!doc.resolved.includes('agreement')||r.withdrawn)return null;
 const pick=(items,ids)=>Object.fromEntries(items.filter(y=>ids.includes(y.id)).map(s=>[s.id,s.text]));
 const values={borrower:v.borrower,facility:v.facility,quarter:r.meta.period,...pick(r.rows,['U545','U546','U547','U549','U551']),...pick(d.rows,['E8','E31','E110','E116','E96']),K44,Ktail:file.tail};
 const m=g.KicRepayment.match(values);
 return m.found?{...m,x:values,file,document:d}:null
}
function scope(row,v){
 const st=row.input.standard;
 return [low(row.report.meta.name),low(v?.borrower||row.input.name||row.report.meta.name),low(v?.facility||st?.id||row.watch?.contract||''),low(v?.op?[v.basis,v.op,v.unit,v.basis==='OTHER'?v.metric:''].join('·'):v?.basis||st?.metric||row.watch?.metric||'')].map(s=>s.replaceAll('%','%25').replaceAll('|','%7C')).join('|')
}
function compareAddback(rule,item){
 if(!rule?.approved||!item?.source||!rule.key||rule.key!==item.key||!rule.label||low(rule.label)!==low(item.label)||!rule.key.split('|').every(Boolean)||!item.permitted||!rule.period||!item.period||rule.period>=item.period)return null;
 const fields=['debt','income','cost','limit'];
 if(fields.some(k=>!/^\d{1,11}(?:\.\d{1,6})?$/.test(item[k])))return null;
 const fix=v=>{const [a,b='']=String(v).split('.');return BigInt(a+b.padEnd(6,'0'))},[d,b,c,l]=fields.map(k=>fix(item[k]));
 if(d<=0n||c<=0n||c>=b||l<=0n)return null;
 const ratio=t=>Number((d*1000000n+t/2n)/t)/1e6;
 return {contract:ratio(b),without:ratio(b-c),base:Number(l)/1e6-ratio(b),gap:Number(l)/1e6-ratio(b-c),above:d*1000000n>l*(b-c),source:item.source}
}
function trial(rule,original){
 const variants=[['다음 분기 · 같은 계약',{},true],['현재 분기',{period:rule.period},false],['다른 계약',{key:rule.key+'2'},false],['다른 항목',{label:original.label+'2'},false],['조항이 없음',{permitted:false},false],['원장 미수신',{source:''},false],['비용이 분모 이상',{cost:original.income},false],['비용이 음수',{cost:'-1'},false]];
 return variants.map(([name,patch,expected])=>{const val=compareAddback({...rule,approved:true},{...original,...patch});return {name,ok:expected?!!val&&Math.abs(val.contract-Number(original.debt)/Number(original.income))<0.000001:val===null}})
}
function policy(row,v,key=''){
 const r=row.report;return low([key,scope(row,v),r.meta.period,v?.cap||r.l||'',r.device?.result?.placement?.version||'local'].join('|'))
}
g.KicWork={missing,sg,scope,labels,ids,stamp,record,calc,status,letter,dateAdd,nextQuarter,terms,policy,compareAddback,trial,proofReady};
})(window);

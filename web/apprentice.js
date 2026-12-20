// GPT-6 Codex · 같은 계약에서 준비, 회신, 수습, 다음 분기까지. 새 실행과 재생을 구분한다.
(function(G){
'use strict';
const gate=G.KicGate,W=G.KicWork,S=G.KicSession,api=gate.desk,$=id=>document.getElementById(id);
const e=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const D=()=>G.KicDocket,fmt=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:6}),ratio=n=>Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:6,useGrouping:false}),day=gate.today;
const btn=(a,s,c='',val='',off=false)=>`<button type="button" class="pr-btn ${c}" data-pr="${a}" data-key="${e(val)}" ${off?'disabled':''}>${s}</button>`;
const safeLink=(url,title)=>/^https:\/\/(?:www\.sec\.gov\/Archives\/|data\.sec\.gov\/)/.test(url||'')?`<a class="pr-link" target="_blank" rel="noopener noreferrer" href="${e(url)}">${e(title)} ↗</a>`:e(title);
const pill=(s,c='')=>`<span class="pr-pill ${c}">${e(s)}</span>`, time=x=>new Date(x).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const text=(s,c='')=>`<p class="${c}">${e(s)}</p>`,field=(id,title,value='',type='text',opt='')=>`<label>${title}<input type="${type}" id="pr-${id}" value="${e(value)}" ${opt}></label>`;
const group=(title,body,control='')=>`<section class="pr-box"><header><h3>${title}</h3>${control}</header>${body}</section>`;
const line=(title,content,c='')=>`<div class="pr-line ${c}"><span>${e(title)}</span><b>${content}</b></div>`;
const showDate=x=>String(x||'').replaceAll('-','. '),fieldValue=id=>$('pr-'+id)?.value.trim()||'';
const reasons=xs=>xs.map(x=>text(x)).join('');
const tabNames={annex:'차환 자료 대조',review:'회신 검토',reports:'조치와 보고',source:'근거 원문',rules:'교정 시험',team:'수습 기록',before:'투자 전 검토',file:'위원회 검토 자료',draft:'요청서 검토',history:'검토 이력',exam:'채용 시험',issue:'확인 기록',trial:'후속 점검',plans:'다음 측정기간',lookup:'공시·재무값'};
let office,dlg,sheet,box,host,row,v,b,meta,team,tab='review',received,scope,prev,sessionId=0,pending=false,exam,pre,modalLabel,overlay=0;
const presets=new Map(),refs=new WeakMap(),corrections=new Map(),states=new Map();
const fullCandidate=(r,select)=>r?.book?.loans?.find(k=>k.id===select)||(r?.playback&&!r.selectedLoan&&r.book?.loans.find(k=>k.facility==='RBL Facility'&&k.basis==='TOTAL'))||D().focused(r)||null;
const live=x=>x?.report?.device?.result,original=()=>live(row),archived=()=>!!row.playback||row.kind==='archive'||!!original()?.placement?.replay;
const title=()=>v?.borrower||row.report.meta.name,deskDate=r=>gate.dateFor(r.input),tip=(s,c='')=>`<div class="pr-info ${c}">${e(s)}</div>`;
const titleText=()=>row.report.meta.name+'　/　'+(v?.facility||row.input.standard?.id||row.report.form?.metric||'약정 검토')+'　/　'+showDate(row.report.meta.period);
const choices=()=>row.book?.loans?.length?`<label class="pr-contract">검토할 계약과 지표<select id="pr-contract">${row.book.loans.map(y=>`<option value="${e(y.id)}" ${y===v?'selected':''}>${e(y.op?D().display(y,row.book):y.facility)} · ${e(y.borrower)}</option>`).join('')}</select></label>`:'';
const C=G.KicConditions;
const annex=G.KicAnnex.build({e,btn,tip,text,group,line,pill,field,headline,safeLink,api,download,render,popup,toast,fieldValue});
const timing=G.KicTiming.build({btn,popup,api,tip,text,line,group,e,download});
function preLink(d){
 if(!d)return '';
 return tip('공동투자 검토에서 이어 온 안건　'+d.issuer+' · '+d.ref+' · '+d.at)+
 text((d.titles||[]).join(' · '))+
 text('이전 검토의 참고 항목이에요. 측정일의 적용 조항과 원장은 새로 확인해요.')+
 safeLink(d.url,'계약 원문 '+d.accession)
}
function dates(flow){
 return `<details class="pr-dates" ${flow.as61&&flow.as61!==day()?'open':''}><summary>자료 확인일　${e(flow.as61||day())}　<span>지난 시점으로 검토</span></summary><div>${field('asof','자료 확인일',flow.as61||day(),'date','max="'+day()+'"')}${field('received','직접 받은 날',flow.received61||'','date','max="'+day()+'"')}</div><small>SEC 공시는 제출일을 대조해요. 사내 자료는 수신일을 적어 주세요.<br>비워 두면 오늘 받은 자료로 봐요. 비공개 원문은 이 탭에서만 대조하세요.</small></details>`
}
function checkedRules(){
 // Rebuild the list from the original case so a withdrawn or superseded item cannot be applied.
 corrections.clear();
 for(const r of office.runs()){
  const available=G.KicMonitor.usable(r)&&(!live(r)||gate.active(live(r)));
  for(const [loan,record] of Object.entries((r.book||r).practice61||{})){
   const saved=record.costPolicy;if(!saved)continue;
   const l=loan==='main'?null:r.book?.loans?.find(x=>x.id===loan);
   const active=available&&(!l||!D().status(r,l).unsafe)&&saved.origin===r.id&&saved.key===W.scope(r,l)&&
    G.KicMonitor.fixed(r,l)===saved.key&&saved.period===r.report.meta.period&&saved.version===(live(r)?.placement?.version||'local')&&saved.employee===S.employee;
   const old=corrections.get(saved.key);
   if(!old||old.at<saved.at)corrections.set(saved.key,active?saved:{...saved,approved:false})
  }
 }
 for(const [k,x]of corrections)if(!x.approved)corrections.delete(k)
}
function checkWatch(){
 checkedRules();
 const edited=G.KicMonitor.sync(office.runs());
 for(const item of edited)if(item.book?.remember)office.follow().remember(item);
 if(edited.length)office.save()
}
function eventPanel(saved=false){
 const x=b.trigger;if(!x)return '';
 const src=sourceData().find(y=>y.id===x.id);if(!src)return '';
 const head=x.checked?'점검 문구 대조 완료':'새 자료에서 점검 문구를 찾았어요';
 const body=text(x.prior+' · '+x.needle)+(x.condition?text(x.condition):'')+
 text(src.file+' · '+(src.where||x.id))+text(src.text,'pr-trigger')+
 text('문구가 있어도 조건을 충족했는지 별도로 확인해야 해요.');
 if(saved)return '<h2>'+head+'</h2>'+body+(x.checked?text(x.checked):'');
 return group(head,body+(x.checked?text(x.checked):btn('trigger','적용 범위 확인 →','soft')),sourceBtn(x.id,x.id))
}
function mount(r){
 if(!office||!$('astra'))return;
 host=r;
 welcome66(r);
 const load=C.prepare(office.runs());if(load)load.then(()=>{if(host)mount(host)});
 checkWatch();
 const side=document.querySelector('#astra .ax-tools'),link=side?.querySelector('[data-action=team]');
 if(link&&!link.classList.contains('pr-installed')){
  link.classList.add('pr-installed');link.innerHTML=(link.querySelector('svg')?.outerHTML||'')+'수습 기록';
  if(S.info.judge&&!S.info.recordedOnly&&['localhost','127.0.0.1'].includes(location.hostname)&&location.protocol==='http:'&&!side.querySelector('.pr-balance')){
   side.insertAdjacentHTML('beforeend','<a class="ax-link pr-balance" target="_blank" rel="noopener noreferrer" href="https://platform.claude.com/settings/billing" title="시연 키를 발급한 조직의 Credit balance를 확인합니다."><span class="pr-ico">↗</span>Claude 잔액 확인</a>')
  }
  side.insertAdjacentHTML('afterbegin',btn('before','<span class="pr-ico">＋</span>공동투자 검토','pr-side'))
 }
 const where=document.querySelector('#astra .ax-shortcuts');
 if(where){
  where.querySelectorAll('[data-pr]').forEach(x=>x.remove());
  const regular=r.kind==='archive'&&r.input.i===0;
  where.insertAdjacentHTML('afterbegin',btn(regular?'example':'review',regular?'회신 검토 체험':'조치와 다음 점검','pr-short'))
 }
 const base=document.querySelector('#astra .ax-mobile');
 if(base){
  if(!base.querySelector('[data-pr]'))base.insertAdjacentHTML('beforeend',btn('here','회신 검토','pr-short'));
  base.querySelector('[data-pr=here]').textContent=r.input.i===0&&r.kind==='archive'?'회신 체험':'회신 검토'
 }
 const alert=$('pr-home-alert');if(alert)alert.remove();
 const due=office.runs().filter(z=>z.report&&!z.report.withdrawn&&!z.watch?.replacedBy).flatMap(z=>Object.entries((z.book||z).practice61||{}).filter(([_,item])=>item.inspection?.alert&&!item.inspection.checked||item.trigger&&!item.trigger.checked||(item.markedAt||item.terms||item.notices?.length)&&(item.next<=day()||item.notices?.length>=2&&!item.answered)).map(([loan,x])=>({z,loan,x})));
 if(due.length&&side){const item=due.find(y=>y.x.inspection?.alert&&!y.x.inspection.checked)||due.find(y=>y.x.trigger&&!y.x.trigger.checked)||due[0];side.insertAdjacentHTML('beforebegin',`<button class="pr-home-alert" type="button" id="pr-home-alert" data-pr="due" data-key="${e(item.z.id+'|'+item.loan)}">${item.x.inspection?.alert&&!item.x.inspection.checked?'봉인 조건 재검토':item.x.trigger&&!item.x.trigger.checked?'점검 문구 발견':'재확인'} ${due.length}건　${e(item.z.report.meta.name)}</button>`)}
}
function belt(r,loan){
 const x=live(r);
 return `<div class="pr-belt">${pill(x?.placement&&gate.active(x)?'판독·계산 배정 확인':x?'업무 자격 확인 필요':'운용역 검토','soft')}<span>${e(loan?.facility||r.input.standard?.id||'')}　확인일 ${e(deskDate(r))}</span>${btn('row-team','수습 기록','flat')}${btn('row-review',loan?'회신 검토 →':'조치와 근거 →','',loan?.id||'')}</div>`
}
function changed(t,d=''){
 W.record(row,v,t,d);if(!row.playback){office.carry(row);office.save()}
}
function denominator(r,l){
 if(l?.op&&!['TOTAL','NET','SECURED','SECURED_NET','FIRST_LIEN','FIRST_LIEN_NET'].includes(l.basis))return '';
 const t=r.report.rows.filter(y=>l?.refs.includes(y.id)).map(y=>y.text).join(' ');
 const matches=[...new Set((t.match(/\bEBITDAX?\b/gi)||[]).map(s=>s.toUpperCase()))];
 return matches.length===1?matches[0]:''
}
function phrase(r,l,k){
 const prompt69=G.KicCoverage.request(l,k,'en');if(prompt69)return prompt69;
 if(k==='schedule'){
  const unit=denominator(r,l);
  return 'the covenant calculation schedule and reconciliation of '+(unit?'debt and '+unit:'the numerator and denominator')+' to the ledger'
 }
 const state=W.stamp(r,l),edit=state.corrected;
 if(k!=='effective')return '';
 const docs=D().status(r,l).docs;
 const identified=l.facility==='RBL Facility'&&l.basis==='TOTAL'&&l.borrower==='NRP Oil and Gas LLC'&&docs.some(x=>!x.retired&&gate.active(x.result)&&x.rows.some(y=>y.id==='E116'&&y.text.startsWith('3.3Borrowing Base Payment.')));
 if(!identified)return '';
 if(r.lostPermit||D().status(r,l).unsafe||!applied64(r,l,'repay')&&(!edit||edit.key!==W.policy(r,l,'repayment')||W.terms(r,l,refs.get(r))?.document?.hash!==edit.doc))return 'evidence of satisfaction of Section 3, including the amount and date of the repayment under Section 3.3, and any subsequent amendment';
 return 'evidence that the remaining conditions in Section 3 were satisfied, including subsequent amendments. Item 1.01 of the Form 8-K already reports the repayment amount; please identify any later correction'
}
function toast(msg){
 const n=sheet?.open?$('pr-submsg'):$('pr-msg');
 if(n){n.textContent=msg;n.hidden=false;n.scrollIntoView({block:'nearest'})}
 else office.notify(msg)
}
function popup(label,body){
 sheet.removeAttribute('aria-busy');
 sheet.innerHTML=`<header><h2 id="pr-subtitle">${e(label)}</h2>${btn('subclose','닫기 ×','flat')}</header><div class="pr-smallbody"><div id="pr-submsg" class="pr-warn" role="status" hidden></div>${body}</div>`;
 if(!sheet.open)sheet.showModal();
 sheet.querySelector('.pr-smallbody').scrollTop=0;sheet.querySelector('button')?.focus({preventScroll:true})
}
function pg(t){return btn('nav',tabNames[t],t===tab?'hot':'',t)}
function render(t=tab,keep=false){
 if(!dlg.open||!row)return;
 let old=dlg.querySelector('.pr-content')?.scrollTop||0;tab=t;
 if(sheet.open)sheet.close();
 const menus=t==='annex'?['before','annex']:t==='before'||t==='file'?['before','file','team']:['review','reports','source','rules','team'];
 const inner=({review:reviewPane,reports:reportsPane,source:sourcePane,rules:rulesPane,team:teamPane,before:beforePane,annex:annex.draw,file:filePane})[tab]();
 dlg.innerHTML=`<div class="pr-top"><div><div class="pr-name"><span aria-hidden="true">◢</span> AI 심의관</div><nav>${menus.map(pg).join('')}</nav>${btn('close','돌아가기　×','pr-close')}</div></div>
 <div class="pr-content"><div class="pr-inner"><div id="pr-msg" class="pr-warn" role="status" hidden></div>${inner}</div></div>`;
 dlg.querySelector('.pr-content').scrollTop=keep?old:0;
 if(t==='source')displaySources()
}
function headline(t,small,control=''){
 return `<div class="pr-heading"><div><small>${e(small)}</small><h2 id="pr-title">${e(t)}</h2></div>${control}</div>`
}
async function sample(){
 const list=await api('example'),a=list[0],body=a.body;
 const input={i:3,goal:body.focus,query:body.question,name:body.company,period:body.period,unit:'배',extra:body.rows.map((x,i)=>({text:x.text,file:'NRP_2016_2Q.htm',where:'10-Q · '+(i+1)+'행',full:true})),omit:[],rules:[],useDevice:false,as61:day()};
 const z={id:'review61-NRP',kind:'archive61',playback:true,input,when:a.result.ended,report:office.build(input)},r=z.report;
 const d=r.device={stage:'done',result:a.result,message:a.result.ended.slice(0,10)+' 실제 실행 기록'};
 await G.KicDevice.check(r,a.result,body);G.KicFull.finish(r,d,a.result,true);
 D().init(z,false);D().prepare(z);
 for(const {body:p,result:x} of list.slice(1)){
  const loan=z.book.loans.find(l=>l.facility===p.facility&&l.borrower===p.borrower&&l.basis===p.basis);
  if(!loan)throw Error('저장한 계약과 공시의 차주를 대조하지 못했어요.');
  const doc={rows:p.rows,file:loan.facility+' · 개정서',channel:'SEC',hash:x.sourceHash,loan:loan.id,status:x.outcome.state,verifiedLink:true,kind:'agreement',at:x.ended,result:x,reason:x.printed?.reason||x.outcome.why};
  const reference=Object.fromEntries(r.rows.map(s=>[s.id,s.text]));
  if(!p.anchors.every(a=>reference[a.id]===a.text)||Number(p.actual)!==Number(loan.actual)||Number(p.cap)!==Number(loan.cap)||p.period!==input.period)throw Error('계약의 금액·측정일과 공시가 달라요.');
  await D().validate(x,p);
  z.book.docs.push(doc);
  const st=D().status(z,loan);
  D().record(z,'개정서 대조',loan.id,doc.reason+' · 미결 '+loan.tasks.length+'건 → '+st.open.length+'건')
 }
 return z
}
async function open(t,target,loan){
 if($('astra')?.classList.contains('ax-open'))G.AstraDesk.closeMenu();
 const my=++sessionId;if(sheet.open)sheet.close();
 dlg.innerHTML='<div class="pr-loading" role="status"><i></i>근거·업무 자격을 확인하고 있어요.</div>';if(!dlg.open)dlg.showModal();
 try{
  const chosen=target==='sample'?(states.get('NRP')||await sample()):target||office.current();
  if(target==='sample')states.set('NRP',chosen);
  const r=chosen.report,cutoff=deskDate(chosen);
  const [a,data]=await Promise.all([api('team'),api('public',{name:r.meta.name,period:r.meta.period,cutoff})]);
  if(my!==sessionId||!dlg.open)return;
  const docs=[live(chosen),...(chosen.book?.docs||[]).filter(m=>!m.retired).map(m=>m.result)].filter(Boolean);
  for(const x of docs){
   const valid=await gate.refresh(x);
   if(!valid&&x===live(chosen))chosen.lostPermit=true
  }
  if(my!==sessionId||!dlg.open)return;
  await C.prepare([chosen],true);
  if(my!==sessionId||!dlg.open)return;
  checkWatch();row=chosen;v=fullCandidate(row,loan);b=W.stamp(row,v);team=a;meta=data;refs.set(row,meta);
  if(row.lostPermit||v&&D().status(row,v).unsafe){b.corrected=null;b.confirmed=false}
  if(b.corrected&&(!v||W.terms(row,v,meta)?.document?.hash!==b.corrected.doc)){b.corrected=null;b.seenDraft=false}
  await refresh64();if(my!==sessionId||!dlg.open)return;
  if(t==='before'&&!pre)await loadPre(a.documents[0]?.id,a.date,false);
  render(t)
 }catch(err){
  if(my!==sessionId)return;
  dlg.innerHTML=`<div class="pr-inner">${headline('검토를 멈췄어요.','원문과 기록 확인')}${tip(err.message,'warning')}${btn('close','이전 화면으로','primary')}</div>`;
  console.warn('검토 연결',err.message)
 }
}

function graph(a,l,doc){
 const cols=[];
 if(doc){
  for(const k of doc.rows.filter(x=>/^E\d+$/.test(x.id))){
   const m=k.text.match(/^([A-Z][a-z]+) (\d+), (20\d\d) \| ([\d.]+) to 1\.00$/),ix=+k.id.slice(1);
   if(!m||ix<=+doc.result.printed?.heading?.slice(1)||ix>+doc.result.printed?.row?.slice(1)||!doc.result.printed)continue;
   const month='January February March April May June July August September October November December'.split(' ').indexOf(m[1])+1;
   if(month>0)cols.push({v:+m[4],date:m[3].slice(2)+'.'+String(month).padStart(2,'0'),ref:k.id})
  }
 }
 const equal=cols.length>1&&cols.at(-1).v===+l;
 if(!equal)cols.splice(0,cols.length,{v:+l,date:row.report.meta.period.slice(2,7).replace('-','.'),ref:''});
 const min=Math.min(+a,...cols.map(x=>x.v)),max=Math.max(+a,...cols.map(x=>x.v)),pad=Math.max(.025,(max-min)*.16),y=x=>128-(x-min+pad)*100/(max-min+2*pad),w=264/cols.length;
 const right=14+(cols.length-.5)*w,hl=y(+l),ha=y(+a),adj=Math.abs(ha-hl)<22,dir=+a>+l?-1:1;
 const tracer=cols.map((x,i)=>`${i?'V'+y(x.v):'M14 '+y(x.v)}H${14+(i+1)*w}`).join(' ');
 const desc=cols.map(x=>x.date+' '+(v?.op?G.KicCoverage.dir(v):'한도')+' '+x.v).join(', ')+', 보고 '+a;
 return `<svg viewBox="0 0 300 161" class="pr-chart" role="img" aria-label="${e(desc)}">
 <defs><pattern id="pr-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><path d="M0 0V6" stroke="#77d7ec" stroke-width="2" opacity=".32"/></pattern></defs>
 ${[32,64,96,128].map(y=>`<path d="M10 ${y}H287" stroke="#fff" opacity=".13"/>`).join('')}
 <path d="${tracer}V${v?.op&&G.KicCoverage.lower(v)?23:135}H14Z" fill="#4990d4" opacity=".1"/>
 <rect x="${right-w/2}" y="${Math.min(hl,ha)}" width="${w}" height="${Math.max(1,Math.abs(hl-ha))}" fill="url(#pr-hatch)"/>
 <path d="${tracer}" stroke="#ffbf66" stroke-width="2.4" fill="none"/>
 ${cols.map((x,i)=>{const dx=14+(i+.5)*w;return `<g text-anchor="middle"><path stroke="#fff" opacity=".22" stroke-dasharray="2 4" d="M${dx} 24V135"/><circle cx="${dx}" cy="${y(x.v)}" fill="#ffc46a" r="3.4"/><text x="${dx}" y="${y(x.v)-(i===cols.length-1&&dir<0?-19:11)}" fill="#ffcf8c" font-weight="800">${e(ratio(x.v))}</text><text x="${dx}" y="155" fill="#bed3f3" font-size="12">${x.date}</text></g>`}).join('')}
 <path d="M${right-w/2} ${ha}H278" stroke="#62ffed" stroke-width="2.4"/><circle cx="${right}" cy="${ha}" r="12" fill="#5af8e9" opacity=".24"/><circle cx="${right}" cy="${ha}" r="5" fill="#48ebda" stroke="#d8fffa" stroke-width="2"/>
 <text x="${right}" y="${ha+(dir>0?20:-10)}" fill="#7bf9e6" font-weight="800" text-anchor="middle">${e(ratio(a))}</text>
 <path d="M280 ${hl}h6V${ha}h-6" stroke="#b1c8e4" fill="none"/></svg>`
}
function sourceBtn(id,label,cls='ink'){return btn('cite',e(label||id)+' ↗',cls,id)}
function heldValues(f,saved=false){
 const s=G.KicOpenItems.notes(f);if(!s)return '';
 const a=s.calculated;
 const list=[['확인서 기재',s.report],['산출표 검산',a],['약정서 기재',s.limit]].filter(t=>t[1]);
 const pick=(name,x)=>{const value=(x.approx?'약 ':'')+x.value+(x.unit||'배');return saved?text(name+' '+value+' · '+x.id):`<div><small>${e(name)}</small>${btn('cite',e(value)+' ↗','dark',x.id)}</div>`};
 return `<div class="pr-notes">${list.map(t=>pick(...t)).join('')}</div>`+
 (a?.diff?text('기재한 비율과 검산값이 달라요. 원장을 대조하세요.'):text('문서에 적힌 값만 옮겼어요. 적용 여부는 미확정이에요.'))
}
function whyHeld(f,all=false){
 const rows=G.KicOpenItems.describe(f);
 if(!rows.length)return '';
 return rows.slice(0,all?rows.length:1).map(y=>{
  
  const label=y.x?sourceBtn(y.x.id,y.x.file+' '+y.x.where,'flat'):'';
  return '<div class="pr-flag"><div class="pr-flex"><b>'+e(y.label+' · '+y.title)+'</b>'+label+'</div>'+(y.x?'<blockquote>'+e(y.x.text)+'</blockquote>':'')+[y.other,y.support].filter(Boolean).map(peer=>'<div class="pr-peer">'+sourceBtn(peer.id,'대조 원문 · '+peer.file+' '+peer.where,'flat')+'<blockquote>'+e(peer.text)+'</blockquote></div>').join('')+text(y.why)+'</div>'
 }).join('')
}
function repaymentHelp70(){
 if(row.playback||row.report.withdrawn||row.watch?.replacedBy||row.report.meta.period!=='2016-06-30')return '';
 const rbl=row.book?.loans.find(t=>t.facility==='RBL Facility'&&t.basis==='TOTAL'&&t.borrower==='NRP Oil and Gas LLC');
 if(!rbl||W.terms(row,rbl,meta))return '';
 const proof=D().status(row,rbl),plan=W.stamp(row,rbl),has8=meta?.documents?.some(t=>t.id==='RBL-8K')&&plan.include;
 const hasClause=proof.docs.some(t=>!t.retired&&t.rows?.some(y=>y.id==='E116'&&y.text.includes('Borrowing Base Payment')));
 const detail=hasClause?'첨부한 변경약정의 적용 대상과 발효 근거를 먼저 확인하세요.':'첨부할 자료는 RBL 제4차 변경약정입니다. 제3.3조에서 상환 조건을 확인합니다.';
 const filed=has8?'기준일에 공개된 8-K의 상환 내역도 대조합니다.':!plan.include?'8-K를 다시 포함한 뒤 상환 내역을 대조하세요.':'같은 차주가 상환한 금액과 날짜를 적은 8-K도 필요합니다.';
 return '<section class="nrp70"><b>NRP · 상환 내역을 요청서에서 제외하려면</b>'+text('10-Q만으로는 중복 요청을 제외할 수 없습니다.')+text(detail)+text(filed)+
 '<div class="pr-controls">'+btn('nrp70',hasClause?'RBL 보완 자료 확인':'RBL 변경약정 첨부','soft',rbl.id)+btn('example','회신 검토 체험 →','flat')+'</div><small>체험에서는 변경약정과 8-K를 함께 봅니다. 현재 안건과 위임 기록은 유지됩니다.</small></section>'
}
function reviewPane(){
 const z=W.status(row,v),r=row.report,st=v&&D().status(row,v),doc=st?.docs.find(y=>!y.retired&&y.result&&y.verifiedLink&&!y.fixture),notes=doc?.result||original(),flag=row.lostPermit||r.withdrawn||!!st?.unsafe;
 const proof=W.terms(row,v,meta),state=!!(proof&&b.corrected&&phrase(row,v,'effective').includes('remaining conditions')),read=!!(doc?.result?.printed&&st.resolved.includes('agreement')),a=z.a,l=z.l,ok=a!==''&&l!==''&&!flag;
 const first=notes?.steps?.[2]?.answer,other=notes?.steps?.[3]?.answer,latest=f=>f?.note||f?.finding||'';
 const cond=flag?'기존 의견은 원문과 대조할 때만 참고하세요. 새로 확인하기 전에는 요청을 유지해요.':read?'개정서의 한도표는 받았어요. 발효 증빙은 남겼어요.':doc?.reason||r.device?.message||z.reasons[0];
 const subjects=[[read?'개정서의 분기 말 한도는 '+ratio(l)+'배예요. 공시와 같아요.':latest(first)||r.basis?.note||r.firstIssue,read?doc.result.printed.row:first?.limit],
 [read?'공시에 적힌 '+ratio(a)+'배는 개정서에 없어요. 발효 조건과 실적을 따로 확인해야 해요.':latest(other)||r.counter?.note||'근거 원문과 실제 계산을 대조하세요.',read?'E110':other?.reported]];
 const cov=v?.op?G.KicCoverage:null;
 if(cov&&!read&&!flag){
  subjects.forEach((_,i)=>{
   const x=v.readings[i+2],mark=i?v.marks.actual:v.marks.cap;
   subjects[i]=[x?.finding&&x.finding!=='NA'?x.finding:v.reason||cov.action(v),mark?.row||x?.conditionRow]
  })
 }
 const trend=ok?graph(a,l,doc):'';
 const stop=G.KicOpenItems.describe(r.form)[0];
 if(stop&&!notes){subjects[0]=[stop.title,stop.x?.id];subjects[1]=[stop.why,stop.other?.id]}
 const next=flag?'원문과 업무 자격을 다시 확인하세요. 요청을 자동으로 닫지 않아요.':stop?stop.why:read?'개정서의 발효 증빙과 산출표, 서명본을 요청하세요.':z.official?'확인 기록과 통지 초안을 검토하세요.':z.reasons[0];
 const event=v?.facility==='RBL Facility'&&v.basis==='TOTAL'&&v.borrower==='NRP Oil and Gas LLC'&&r.meta.period==='2016-06-30'&&v.refs.includes('U545')&&r.rows.some(x=>x.id==='U546'&&/In July 2016, NRP Oil and Gas LLC .+repay the RBL Facility in full\./.test(x.text));
 const list=v?v.tasks.map(k=>({what:G.KicCoverage.request(v,k)||D().names[k],k,resolved:st.resolved.includes(k)})):z.requested;
 const receivedCount=v?st.resolved.length:0;
 return headline(title(),titleText(),choices()||btn('lookup','공시·재무값 ↗'))+`
 <article class="pr-main">
 ${row.lostPermit||st?.docs.some(x=>x.lostPermit||x.result&&!gate.active(x.result))?tip('이전 의견은 열람만 가능해요. 검토 권한이 바뀌어 이 계약의 요청을 다시 열었어요.','warning'):''}
 <div class="pr-cap"><div>${pill(z.official?z.label:'판단 보류',z.code===2?'green':'amber')}<b>${e(z.official?'원장·서명 대조 기록':z.label)}</b></div><div><small>${row.playback?'저장된 Claude 검토':original()?'Claude 검토':'원문·수치 대조'}</small>${btn('opinions',notes?'검토 재생 ▷':'분석 근거','soft')}</div></div>
 <div class="pr-hero">
 <div class="pr-chartbox">
 <div class="pr-flex"><strong>${e(cov?cov.title(v)+' · '+cov.bound(v):v?.basis==='TOTAL'&&denominator(row,v)?'총부채 / '+denominator(row,v):r.form?.metric||v?.facility||'약정 기재값')}</strong>${btn('nav','원문 ↗','dark','source')}</div>
 ${ok?`<div class="pr-chartgrid"><div><small>${cov?(cov.breached(v)?(v.state==='strict'?'경계값 미충족':cov.dir(v)+(cov.lower(v)?' 미달':' 초과')):v.state==='edge'?cov.dir(v)+' 도달':cov.dir(v)+'까지'):Number(l)<Number(a)?'기재 한도 초과':Number(l)===Number(a)?'약정 한도 도달':'기재 한도까지'}</small><div class="pr-delta">${e(cov?String(v.margin).replace(/^-/,''):ratio(Math.abs(l-a)))}<em>${e(z.unit==='%'?'%p':z.unit)}</em></div>
 <div class="pr-key">${line(cov?'보고값':'보고 비율',e(cov?cov.fmt(v):ratio(a)+z.unit))}${line(cov?cov.dir(v):'약정 한도',e(cov?cov.bound(v):ratio(l)+z.unit))}</div></div>${trend}</div>`:`<div class="pr-stop"><strong>${e(z.label)}</strong>${!flag&&stop?(heldValues(r.form)||text(z.reasons[0])):text(z.reasons[0])}${btn('nav','확인할 원문 보기 →','dark','source')}</div>`}
 ${event?sourceBtn('U546','7월 전액 상환은 6월 말 검토와 구분했어요.','dark pr-event'):btn('lookup','자료 확인일 '+e(deskDate(row))+'　공시·재무값 ↗','dark pr-event')}
 </div>
 <div class="pr-conversation"><div class="pr-flex"><strong>${notes?'⇄　심의관 상호 검증':'근거 대조 내역'}</strong>${btn('opinions',notes?'의견 원문 ↗':'대조 근거 ↗','dark')}</div>
 ${subjects.map(([s,id],i)=>`<div class="pr-agent" data-role="${!notes&&stop?'guide':i?'counter':'basis'}"><i></i><div><b>${!notes&&stop?(i?'다음 조치':stop.label):(i?'수치':'약정')+(notes?' 심의관':' 확인')}</b>${id&&/^[A-Z]\d+$/.test(id)?sourceBtn(id,id,'dark'):''}${text(String(s||'확인할 근거가 남아 있어요.'))}</div></div>`).join('')}
 <small>⇄　${e(stop&&!notes&&!flag?(z.requested.length?'근거가 확인된 요청만 초안에 담았습니다.':'외부 요청 없이 원문을 대조합니다.'):cond)}</small></div>
 </div>
 <div class="pr-grid pr-body">
 <div><div class="pr-flex"><b class="pr-blue">◎　${meta.found?'추가 공시 대조':'근거 확인'}</b>${meta.documents?.length&&v?.facility==='RBL Facility'?`<label class="pr-switch">8-K 포함<input type="checkbox" role="switch" id="pr-8k" ${b.include?'checked':''}></label>`:btn('lookup','재무값 대조 ↗','flat')}</div>
 ${proof?`<h3>상환액 ${fmt(+proof.amount/10000)}만 달러가 공시에 있어요</h3><p>${state?'이미 공시한 금액은 요청서에서 뺐어요.':'상환액을 다시 묻는 문장을 찾았어요.'}　${btn('nav',state?'교정 확인 →':'교정 시험 →','flat','rules')}</p>
 <div class="pr-pair">${btn('cite','개정서 §3.3　↗<strong>$'+fmt(+proof.amount)+'</strong><small>상환 조건</small>','','E116')}<i>=</i>${btn('cite','8-K Item 1.01　↗<strong>$'+(+proof.amount/1000000).toFixed(1)+' million</strong><small>'+e(proof.paymentDate)+' 상환</small>','','K44')}</div>`:
 repaymentHelp70()||`<h3>${e(!b.include?'8-K를 제외해 상환 요청을 복원했어요.':z.official?'원장과 계산을 대조했어요.':stop?'보류 근거와 다음 조치':r.form?.reason||'근거가 있는 항목만 반영해요.')}</h3>${stop?whyHeld(r.form):text(!b.include?'원문을 다시 포함한 뒤 교정 시험을 확인하세요.':z.reasons[0])}<div class="pr-controls">${btn('nav','근거와 계산 확인','soft','source')}${btn('nav','교정 시험 →','flat','rules')}</div>`}</div>
 <div><div class="pr-flex"><h3>자료 요청서　${receivedCount?`<del>${list.length}건</del> → `:''}<span class="pr-blue">${z.requested.length}건</span></h3>${btn('history','변경 내역 ↗','flat')}</div>
 <div class="pr-tasks">${list.map(x=>line((x.resolved?'✓　':'○　')+x.what,x.resolved?'원문 확인':x.k==='effective'&&proof?(state?'교정 반영':'교정 제안'):'확인 필요',x.resolved?'good':'')).join('')||text(stop?'원문 확인이 먼저입니다. 판독하지 못한 내용을 차주에게 요청하지 않습니다.':'남은 요청이 없어요. 검토 기록을 확인하세요.')}</div></div>
 </div>
 <footer><div><span class="pr-shield">!</span><div><b>${e(next)}</b>${text(z.official?'운용역의 확인 기록이에요. 실제 발송은 하지 않아요.':'기재값 차이만으로 약정 준수를 확정하지 않아요.')}</div></div>${btn(z.requested.length?'draft':'nav',z.requested.length?'요청서 초안 검토　→':stop||r.form&&!z.official?'원문 대조　→':'보고 내용 확인　→','primary',(stop||r.form&&!z.official)&&!z.requested.length?'source':'reports')}</footer>
 </article>
 <div class="pr-foot"><small>${row.playback?'공개 원문과 실제 응답을 재생해요. 수습 실적에는 넣지 않아요.':'자료 확인일 '+e(deskDate(row))+' · 원문 확인과 최종 판단은 운용역이 맡아요.'}</small><div>${v&&!row.playback?btn('contract','회신 첨부 →','flat'):''}${btn('history','검토 기록','flat')}</div></div>`
}

function sourceData(){
 const r=row.report,matched=!!(row.playback||row.input.rawSource61&&meta.document?.sha===row.input.rawSource61);
 const registered=matched?meta?.document:null,origin=registered?.submitted||row.input.received61||deskDate(row);
 const arr=r.rows.map(x=>({...x,date:G.KicReview.filed?.[x.file]?.filingDate||origin,url:G.KicReview.filed?.[x.file]?.index||(x.full?registered?.url:'')}));
 if(v){
  const docs=D().status(row,v).docs;
  for(let i=0;i<docs.length;i++){
   const doc=docs[i],source=doc.file,launch=meta?.exhibits?.find(t=>t.body===doc.result?.sourceHash);
   for(const s of doc.rows||[])arr.push({...s,id:i?'D'+(i+1)+'-'+s.id:s.id,file:source,where:s.id+'행',date:launch?.submitted||doc.received61||doc.at?.slice(0,10),url:launch?.url})
  }
  const ref=meta.documents?.find(x=>x.id==='RBL-8K');
  if(b.include&&ref&&v.facility==='RBL Facility')arr.push(...ref.hits.map(x=>({id:'K'+x.line,text:x.text,file:'8-K · Item 1.01',where:x.line+'행',date:ref.filed,url:ref.url})))
 }
 return arr
}
function displaySources(){
 const search=fieldValue('find').toLowerCase(),a=sourceData(),keys=W.ids(row.report,v),target=$('pr-source-list');
 if(!target)return;
 const all=search?a.filter(x=>[x.id,x.text,x.file].some(t=>t?.toLowerCase().includes(search))):[...a.filter(x=>keys.includes(x.id)),...a.filter(x=>!keys.includes(x.id))];
 const index=+($('pr-find').dataset.page||0),start=index*18;
 target.innerHTML=`<div class="pr-flex"><small>${all.length}행 · ${all.length?start+1:0}–${Math.min(start+18,all.length)}행</small><div>${btn('source-prev','이전','flat','',index===0)}${btn('source-next','다음','flat','',start+18>=all.length)}</div></div>`+all.slice(start,start+18).map(x=>btn('cite',`<small>${e(x.id)}　·　${e(x.file)}　·　${e(x.where)}　·　${e(x.date)}</small><span>${e(x.text.slice(0,190))}${x.text.length>190?'…':''}</span>`,'pr-ref',x.id)).join('')
}
function formula(z){
 const cov=G.KicCoverage,full=v?.op&&cov&&z.a!==''&&z.l!=='';
 const limit=full?(v.quotedThreshold?cov.bound(v):['LT','GT'].includes(v.op)?'약정 기준 '+cov.bound(v):cov.dir(v)+' '+cov.fmt(v,'cap')):'한도 '+z.l+z.unit;
 if(!z.c)return z.a!==''?'보고 '+(full?cov.fmt(v):z.a+z.unit)+' · '+limit+' · 원장 검산 전':'적용 가능한 값이 한 쌍으로 확인되지 않았습니다.';
 return z.c.currency+'　'+fmt(Number(z.c.top)/1e6)+' ÷ '+fmt(Number(z.c.bottom)/1e6)+' = '+z.c.raw+'배　·　'+limit
}
const reasonName={borrower:'차주',id:'계약 번호',effective:'효력일',asof:'측정일',sign:'서명자',title:'직위',signed:'서명일',actual:'기재값',limit:'한도',definition:'지표 정의',calculation:'검산',scope:'산정 범위',period:'산정 기간',administrative:'행정 문구',declaration:'추가 진술',unknown:'직접 확인'};
function reasonTable(z){
 const r=row.report,all=sourceData(),p=W.terms(row,v,meta),a=z.source.slice();
 if(v){for(const d of D().status(row,v).docs)if(d.result&&gate.active(d.result))a.push(...d.result.outcome.refs)}
 if(p)a.push('E110','E116','K44');
 return [...new Set(a)].map(k=>all.find(y=>y.id===k)).filter(Boolean).map(x=>({...x,use:reasonName[x.kind]||(/^[E]/.test(x.id)?'약정 조항':/^K/.test(x.id)?'상환 공시':'보고 내용')}))
}
function sourcePane(){
 const z=W.status(row,v),r=row.report,tx=reasonTable(z),f=r.form,o=original();
 return headline(title(),'근거 원문　/　'+titleText(),choices())+`<div class="pr-grid pr-work">
 <div>${group('판단에 쓴 근거',pill(z.label,z.code===2?'green':'amber')+text(formula(z))+reasons(z.reasons)+`<div class="pr-tags">${tx.map(x=>sourceBtn(x.id,(b.reads.includes(x.id)?'✓ ':'')+x.id,'soft')).join('')}</div>`,btn('lookup','공시·재무값 ↗','flat'))}
 ${f?group('검산과 원장 확인',f.closed?tip(f.reason):whyHeld(f,true),btn('attest','운용역 확인 →','soft')):''}
 ${group('업무별 근거',tx.slice(0,8).map(x=>line(x.use,sourceBtn(x.id,x.file+' '+x.where,'flat'))).join('')+text('계약은 한도와 정의에, 공시는 보고 사실에만 써요. 재무제표의 값은 약정 계산의 출발점이에요.'))}
 ${o?group('실행 기록',text(o.placement?.why||'이전 실행')+line('검증한 응답',e(o.steps?.length+'개'))+line('원문 지문',e(o.sourceHash.slice(0,16)))+btn('opinions','상호 검증 보기 →','flat')):''}</div>
 ${group('원문 찾아보기','<input id="pr-find" type="search" aria-label="원문 검색" placeholder="행 번호, 조항, 단어로 검색"><div id="pr-source-list"></div>')}
 </div>`
}
function inspect(id){
 const x=sourceData().find(y=>y.id===id);
 if(!x)throw Error('해당 계약에서 인용한 원문을 찾지 못했어요.');
 popup(x.file+' · '+id,`<div class="pr-flex">${pill(x.where)}${safeLink(x.url,x.date||'제출 기록')}</div><blockquote>${e(x.text)}</blockquote>
 ${text('인용된 문장을 확인한 뒤 ‘대조 기록’을 누르세요. 기록만으로 판단을 확정하지 않아요.')}<div class="pr-controls">${btn('read','대조 기록','primary',id)}${btn('subclose','돌아가기','')}</div>`)
}
async function mark(id){
 if(!sourceData().some(x=>x.id===id))throw Error('자료가 달라졌어요.');
 const x=evidenceJob(),record=b,session=sessionId,button=sheet.querySelector('[data-pr=read]');
 const current=()=>sessionId===session&&b===record&&dlg.open&&sheet.open&&button?.isConnected;
 if(!current())return;
 const label=button.textContent;
 button.disabled=true;button.textContent='대조 기록을 저장하는 중…';sheet.setAttribute('aria-busy','true');
 try{
  if(x&&!archived()&&x.citedIds?.includes(id)&&!await gate.opened(x,id))throw Error('원문 대조 기록을 저장하지 못했습니다. 업무 권한을 확인하세요.');
  if(!current())return;
  if(!b.reads.includes(id)){b.reads.push(id);changed('근거 대조',id)}
  button.textContent='업무 권한을 확인하는 중…';
  // Keep the source dialog open until the next actions are ready.
  await refresh64();
  if(!current())return;
  render(tab,true);toast(id+' 원문을 대조했습니다.')
 }finally{
  if(button.isConnected){button.disabled=false;button.textContent=label;sheet.removeAttribute('aria-busy')}
 }
}
function lookup(){
 const x=meta,rows=x.facts||[],doc=x.document;
 const df=doc?((row.input.i===3&&!row.playback&&(!row.input.rawSource61||doc.sha!==row.input.rawSource61)?tip('회사명과 기간으로 찾은 관련 공시예요. 제출일은 직접 넣은 원문의 수신일과 구분해요.','warning'):'')+line('SEC 제출일',safeLink(doc.url,doc.submitted))+line('측정일',e(doc.date))+line('접수번호',safeLink(doc.index,doc.accession))):tip('확인일 안에 이 회사와 측정일로 연결되는 SEC 자료가 없어요.');
 popup('공시와 XBRL 재무값',df+(x.related||[]).map(y=>line(y.form+' · '+y.filed,btn('annual','원문 검색 ↗','flat',y.id))).join('')+(x.documents||[]).map(k=>line(k.id,safeLink(k.url,k.filed))).join('')+tip('측정일과 SEC 접수번호가 같은 재무값이에요. 약정에서 정의한 부채나 EBITDA와 같다고 볼 수 없어 준수 판단에는 쓰지 않아요.')+rows.map(y=>line((y.start?y.start+' ~ ':'')+y.tag,safeLink(y.url,fmt(y.val)+' '+y.unit))).join('')+(!rows.length?text('해당 시점의 재무값을 찾지 못했어요.'):''))
}
function opinions(){
 const docs=v?D().status(row,v).docs:[],x=docs.find(k=>k.result)?.result||original();
 if(!x)return popup('원문 대조 결과',reasons(W.status(row,v).reasons)+btn('nav','근거 확인','primary','source'));
 const elements=x.steps.map((s,i)=>{
  const y=s.answer,k=s.role==='counter'?'수치 심의관':'약정 심의관';
  const ids=[y.capRow,y.dateRow,y.testRow,y.limit,y.reported,y.peerRow,y.entityRow].filter(k=>k&&k!=='NA');
  return `<div class="pr-step">${pill(i<2?'독립 검토':'상호 검증',i<2?'soft':'green')} <strong>${k}</strong><small>　${e(s.model)}</small>${text(y.finding||y.note||y.issue)}${y.finding?text(y.note):''}<div class="pr-tags">${[...new Set(ids)].map(k=>sourceBtn(k,k,'flat')).join('')}</div></div>`
 });
 popup('독립 의견과 교차 검증',tip((archived()?'저장한 실제 응답을 순서대로 보여 줘요.':'이 안건에서 실제로 받은 응답이에요.')+' 두 심의관이 각자 검토한 뒤 서로의 의견과 인용한 근거를 대조했습니다.')+elements.join('')+text(x.printed?.reason||x.outcome?.why||x.placement?.why||''))
}
function timeline(){
 const rows=[...b.log,...(row.book?.events||[]).filter(a=>(!v||!a.loan||a.loan===v.id)&&!b.log.some(k=>k.title===a.title&&k.detail===a.detail))].sort((a,b)=>b.at.localeCompare(a.at));
 popup('검토와 변경 이력',text(titleText())+rows.map(x=>`<div class="pr-note"><small>${e(time(x.at))}　${e(x.by||'심의관')}</small><b>${e(x.title)}</b>${text(x.detail)}</div>`).join('')+text('실행 기록　'+(row.when?time(row.when):'이전 검토'))+`<details><summary>도구 입출력과 재시도</summary>${gate.log.map(x=>line(x.action+' · '+x.n+'회　'+(x.name||''),e((x.query||x.cutoff||'')+' '+x.result+' · '+x.ms+'ms'))).join('')}</details>`)
}

function generated(){
 const z=W.status(row,v),r=row.report;
 if(office.letter(row))return W.letter(row).auto;
 if(!z.requested.length)return '';
 if(v)return office.follow().draft(row,v);
 return ['Subject — Covenant review | '+r.meta.name+' | '+r.meta.period,'','Dear '+(b.recipient==='차주'?'Borrower':'Investment Manager')+',','',
 'Please provide the following for '+r.meta.name+' as of '+r.meta.period+(row.input.standard?.id?' under '+row.input.standard.id:'')+'.',
 ...W.letter(row,z.requested).items.map((x,i)=>(i+1)+'. '+x.en+'.'),
 '','Please respond by '+b.due+(r.form?'.':' and identify any applicable amendments or waivers.'),'Thank you.'].join('\n')
}
function draftText(){
 const auto=generated();
 if(office.letter(row)){
  const ed=office.edit(row),edited=ed.text||ed.stale||b.edits?.draft,base=ed.text?ed.base61:b.edits?.base;
  return {auto,edited,base,stale:!!edited&&auto!==base,body:edited&&base===auto?edited:auto}
 }
 const edited=v?.edited||v?.draft?v.draft:b.edits?.draft;
 const base=v?.edited||v?.draft?v.basedOn:b.edits?.base;
 const dateOnly=v&&G.KicDue.sameTerms(base,auto);
 const stale=!!edited&&auto!==base&&!dateOnly;
 const conflict=!!(v&&edited&&G.KicDue.issue(edited,auto));
 return {auto,edited,base,stale,conflict,body:edited&&(!stale||conflict)?edited:auto}
}
function requestDraft(){
 const d=draftText(),z=W.status(row,v);b.seenDraft=!!d.auto;
 if(!d.auto)return popup('요청서 초안',text('이 검토에서 새로 요청할 자료가 없어요. 보고사항을 확인하세요.')+btn('nav','보고사항','primary','reports'));
 popup('영문 자료제출요청서',`<div class="pr-flex">${pill('미발송','amber')}<small>${e(b.recipient)} · ${e(row.report.meta.period)} · ${b.due?e(b.due)+'까지':'기한 미지정'}</small></div>
 ${d.stale?tip(d.conflict?'회신 기한과 요청 항목이 달라졌습니다. 수정본을 아래의 최신 요청 항목과 대조한 뒤 저장하세요.':'근거가 달라졌습니다. 새 초안과 이전 수정본을 대조하세요.','warning'):''}
 ${text('국문 요약　'+z.requested.map(x=>x.what).join(' · '))}${KicHistory66.note(row,v)}<textarea id="pr-letter" rows="12" maxlength="9200" aria-label="영문 초안">${e(d.body)}</textarea>
 ${d.stale?`<details><summary>${d.conflict?'최신 요청 항목으로 만든 초안':'이전 수정본'}</summary><pre>${e(d.conflict?d.auto:d.edited)}</pre></details>`:''}
 ${KicHistory66.controls(row,v)}<div class="pr-controls">${btn('save-letter','초안 저장','primary')}${window.KicMail?.button('pr-letter')||''}${btn('download-letter','TXT 내려받기')}${btn('nav','보고와 수습 기록 →','flat','reports')}</div>`)
 G.KicDue.bind($('pr-letter'),generated,op=>d.stale&&d.conflict&&op!=='save'?'현재 근거와 문안을 대조한 뒤 수정본을 저장하세요.':d.auto!==generated()?'미결 자료가 변경됐습니다. 요청서를 다시 열어 확인하세요.':'')
}
function nextDraft(z){
 const facts=variable(),seal=C.last(row,v)?.content;
 const identity=v?.facility||row.input.standard?.id||row.report.form?.metric||'재무약정';
 const left=[...new Set([...z.needed.map(x=>x.what),...G.KicOpenItems.describe(row.report.form).map(q=>q.title+' · '+q.why)])];
 return [title()+' · '+identity+' · '+b.next+' 점검',seal?'승인 조건 '+seal.revision+'판　'+seal.terms:'',
  row.report.meta.period+' 검토 상태　'+z.label,
  left.length?'미해결 자료부터 대조　'+left.join(' / '):'당기 근거의 변경·정정 여부를 확인하세요.',
  facts?.summary||'다음 측정일의 유효 한도와 개정 이력, 해당 기간 산출표와 서명본을 다시 대조하세요.'].filter(Boolean).join('\n')
}
function actions(z){
 const issues=z.reasons.join(' ');
 let next=b.terms;
 if(!next){
  const allowed=applied64(row,v,'next')&&!archived()&&!row.lostPermit&&!row.report.withdrawn&&!row.watch?.replacedBy;
  if(allowed){
   const proposal=title()+' · '+b.next+' 점검\n'+(grants.find(t=>t.rule==='next')?.signed?'승인 서명과 ':'')+'미수신 산출표의 수령 여부, 분자·분모의 단위와 원장 근거를 확인하세요.';
   if(b.lastQuarterDraft!==proposal){
    b.lastQuarterDraft=proposal;
    changed('다음 분기 점검 초안 작성 · 운용역 확인 필요',proposal)
   }
   next='수습 심의관 작성 · 운용역 확인 필요\n'+proposal
  }else next=b.lastQuarterDraft?'이전 초안 · 재검토 필요\n새 점검 조건은 운용역이 작성합니다.\n'+b.lastQuarterDraft:'다음 분기 확인 조건을 운용역이 입력해 주세요.'
 }
 const due=b.due||'기한 미지정';
 return [['주요 쟁점',issues,b.owner,due],['운용사 확인 요청사항',z.requested.map(x=>x.what).join(' · ')||'추가 요청 없음',b.recipient,due],
 ['보고사항',z.label+' · '+formula(z),b.owner+' → 리스크관리담당부서',due],['다음 측정기간 점검사항',next,b.owner,'다음 점검 기준일 '+b.next]]
}
function internal(z){
 return ['리스크관리담당부서 앞 · 미발송',titleText(),z.label+'　'+formula(z),z.reasons.join(' '),'확인된 근거　'+reasonTable(z).map(x=>x.id).join(' · '),
  '미결　'+(z.requested.map(x=>x.what).join(' · ')||'추가 자료 요청 없음'),'담당　'+b.owner+'　·　확인 기한 '+(b.due||'미지정'),'독립적인 리스크 의견과 최종 판단은 담당자가 확인해 주세요.'].join('\n')
}
function evidenceJob(){
 if(!v)return original();
 const doc=D().status(row,v).docs.find(d=>d.verifiedLink&&!d.fixture&&d.result&&gate.active(d.result)&&d.result.citedIds?.length>0&&d.result.placement.period===row.input.period);
 if(doc)return doc.result;
 const x=original();return x?.citedIds?.some(id=>v.refs.includes(id))?x:null
}
function reportsPane(){
 const z=W.status(row,v),r=row.report,d=draftText(),x=evidenceJob(),solved=variable();
 return headline('조치와 보고',titleText(),choices()||btn('export','근거표와 초안 저장 ↓','primary'))+
 `<div class="pr-grid pr-work">
 <div>${KicHistory66.note(row,v)}${grants.length?group('이 계약의 교정과 위임',grants.map(t=>line(t.title,e(applied64(row,v,t.rule)?t.override?'이번 초안만 반영':'새 초안 준비 · 확인 필요':t.mode==='automatic'?'이번 자료는 미반영':names64[t.mode]))).join('')+btn('nav','검증 근거와 권한 확인 →','soft','team')):''}${preLink(row.input.pre61)}${inspectPanel()}${eventPanel()}${group('먼저 처리할 일',`<div class="pr-items">${actions(z).map(([title,desc,name,until],i)=>`<div><strong>${i+1}　${e(title)}</strong>${text(desc)}<small>${e(name)}　·　${e(until)}</small></div>`).join('')}</div><div class="pr-controls">${btn('plan','담당·기한과 조건 수정','soft')}${btn('event','회신·미수신 기록','flat')}</div>`,pill(z.label,z.official?'green':'amber'))}
 ${group('검토 결과와 근거',text(formula(z))+`<div class="pr-tags">${reasonTable(z).map(y=>sourceBtn(y.id,y.id,'soft')).join('')}</div>`+(solved?tip(solved.summary):'')+(z.official?tip('운용역 대조　'+b.attestation.ref):'')+btn('nav','원문 대조 →','flat','source')+(r.form?btn('attest','운용역 검산 기록','soft'):'')+btn('escalate','추가 검토 요청','flat'))}
 </div><div>${group('운용사에 요청할 자료',text(z.requested.length?b.recipient+' · '+(b.due?b.due+'까지':'기한 미지정'):'현재 외부 요청이 없습니다.')+z.requested.map((x,i)=>line((i+1)+'. '+x.what+(x.what==='당기 비율 산출표'&&applied64(row,v,'schedule')?' · 원장 대조 위치 포함':''),'근거 '+e((x.ids||z.source).slice(0,4).join(' · ')||'미수신'))).join('')+`<div class="pr-controls">${btn('draft','영문 초안 검토 →','primary','',!d.auto)}${btn('export','검토서 내려받기','')}</div>`,pill('미발송','soft'))}
 ${group('리스크관리담당부서 통지',`<pre>${e(internal(z))}</pre>`+btn('download-internal','통지 초안 받기 ↓','flat'),pill('미발송','soft'))}
 ${group('운용역 확인과 수습 기록',(b.scopeUpdate?tip(b.scopeUpdate):'')+text(archived()?'기존 검토를 재생 중이라 수습 실적은 쌓이지 않아요.':!x?'실제 AI 배정 기록이 없어 수습 실적에서 제외해요.':gate.read(x)?'원문 대조를 기록했어요. 채택 여부와 고친 이유를 남길 수 있어요.':'심의관이 인용한 원문을 열고 확인한 뒤 기록하세요.')+
 (x?`<div class="pr-tags">${x.citedIds?.filter(i=>!v||i.startsWith('E')||v.refs.includes(i)).map(i=>sourceBtn(i,i,'soft')).join('')||''}</div>`:'')+btn('evaluate','채택·교정 기록','primary','',archived()||!x||!gate.active(x))+btn('nav','수습 기록 →','flat','team'))}
 </div></div>`
}
function sealedText(x){
 const c=x.content;
 return [c.period+' 기준 · '+c.owner+' · '+c.recorded,c.terms,c.watch?'점검 문구　'+c.watch:'',c.buffer?'재검토　기준까지 '+c.buffer+(c.unit==='%'?'%p':c.unit)+' 이내':'','다음 점검 기준일　'+c.next+' · 회신·보고 기한 '+c.due,c.reason?'새 판을 남긴 이유　'+c.reason:'','서명　'+x.signature].filter(Boolean).join('\n')
}
function inspectPanel(saved=false){
 const arr=C.list(row,v),x=b.inspection,d=C.lookup(row,v);
 if(d?.error)return tip('봉인된 조건을 불러오지 못했어요. '+d.error,'warning');
 if(!arr.length)return '';
 const show=x?arr.find(y=>y.signature===x.signature):null;
 const name=x?.checked?'봉인 조건 대조 기록':x?.alert?'봉인 조건 재검토':x?'봉인 조건 점검':'승인 조건 봉인';
 const history=arr.slice().reverse().map(y=>saved?`<h3>${y.content.revision}판</h3><pre>${e(sealedText(y))}</pre>`:`<details class="ax61-quote"><summary>${y.content.revision}판　${y.content.period} 기준　${x?.signature===y.signature?'이번 점검에 적용':y===arr.at(-1)?'최신':''}</summary><pre>${e(sealedText(y))}</pre></details>`).join('');
 const content=(show?text(show.content.revision+'판　'+show.content.terms)+tip(x.why,x.alert&&!x.checked?'warning':'')+
 (x.id?text(x.file+' · '+x.where+' · '+x.hit):'')+(x.checked?text('운용역 확인　'+x.checked):x.alert&&!saved?btn('check-terms','대조한 근거 남기기','primary',x.signature):''):
 text('다음 측정기간부터 같은 회사·차주·계약·지표의 새 자료와 대조해요.'))+
 history+(saved?'':`<div class="pr-controls">${btn('plan','조건 비교·새 판 추가','soft')}${btn('keep-seal','봉인 이력 저장 ↓','flat')}</div>`);
 return saved?'<h2>'+name+'</h2>'+content:group(name,content,pill(arr.length+'개 판',x?.alert&&!x.checked?'amber':'soft'))
}
function sealForm(){
 const history=C.list(row,v),prior=history.at(-1),d=C.lookup(row,v);
 if(!G.KicMonitor.fixed(row,v))return tip('차주·계약과 지표가 식별된 새 안건에서 승인 조건을 봉인할 수 있어요. 체험 기록은 제외해요.');
 if(!d?.history)return tip('현재 봉인 기록을 확인할 수 없어요. 안건을 다시 열어 주세요.','warning');
 const unit=C.unit(row,v),u=unit==='%'?'%p':unit;
 if(!u)return tip('점검할 상한·하한과 수치 단위가 확인되지 않아 조건 봉인을 보류합니다.','warning');
 if(prior&&prior.content.unit!==unit)return tip('이전 판과 수치 단위가 다릅니다. 당시 승인 조건과 원문을 다시 대조하세요.','warning');
 return `<details class="ax61-quote pr-seal-edit"><summary>${prior?'봉인 원본과 비교하고 새 판 남기기':'승인한 조건 봉인하기'}</summary>
 ${prior?`<pre>${e(sealedText(prior))}</pre>`:''}
 ${tip((v?.op?G.KicCoverage.title(v)+' · '+G.KicCoverage.dir(v)+' '+G.KicCoverage.bound(v)+'. ':'')+'다음 측정기간부터 같은 계약과 지표만 대조합니다. 점검 문구 또는 기준까지 남은 폭을 지정하세요.')}
 ${field('buffer','이 폭 이내로 다가오거나 기준을 벗어나면 재검토 ('+u+')',prior?.content.buffer||'','text','inputmode="decimal" maxlength="23" placeholder="예) 0.05"')}
 ${prior?field('revise','새 판을 만드는 이유','','text','maxlength="200"'):''}
 ${text(d.persistent?'이 기기에 조건·문구·수치·변경 사유와 계약 식별용 지문을 저장해요. 이름이나 비공개 원문은 적지 마세요.':'이 접속에서만 보관해요. 종료 전에 봉인 이력을 내려받으세요.')}
 <label class="pr-tick"><input type="checkbox" id="pr-approve-seal">승인 원문 및 적용 범위를 직접 대조했어요. 봉인 뒤 수정은 새 판으로 남겨요.</label>
 ${btn('seal',prior?'새 판 봉인':'승인 조건 봉인','primary',prior?.signature||'')}</details>`
}
function checkPlan70(due,commit=false){
 const pane=$('pr-date-check70');
 if(!v||!pane||!v.edited&&!v.draft)return;
 const proposed=office.follow().draft(row,v,due);
 const moved=G.KicDue.rewrite(v.draft,v.basedOn,proposed);
 const mismatch=G.KicDue.issue(moved??v.draft,proposed);
 let box=$('pr-date-letter70');
 if(!mismatch&&!box)return;
 if(!box){
  pane.innerHTML='<label for="pr-date-letter70">운용역이 수정한 요청서 · 회신 기한 대조</label><textarea id="pr-date-letter70" rows="6" maxlength="9200" lang="en"></textarea>';
  box=$('pr-date-letter70');box.value=v.draft||'';pane.hidden=false
 }
 G.KicDue.bind(box,proposed);
 if(!commit)return;
 if(!box.value.trim()||!G.KicDue.check(box))throw Error('영문 요청서의 회신 기한을 확인한 뒤 저장하세요.');
 if(!G.KicDue.sameTerms(v.basedOn,proposed))throw Error('요청 항목도 변경됐습니다. 계약별 요청과 회신에서 수정본을 먼저 대조하세요.');
 return box.value
}
function plan(){
 const prev=C.last(row,v)?.content;
 popup('담당·기한과 재점검 조건',tip('회신 기한은 같은 계약과 지표의 요청서에도 반영합니다. 승인 조건을 봉인하려면 회신·보고 기한과 다음 점검 기준일을 지정하세요.')+field('owner','담당',b.owner,'text','maxlength="42"')+`<label>확인 요청 대상<select id="pr-recipient"><option>해외 운용사</option><option ${b.recipient==='차주'?'selected':''}>차주</option></select></label>
 <div class="pr-fields">${field('due','회신·보고 기한',b.due,'date')}${field('next','다음 점검 기준일',b.next,'date')}</div>
 <small class="pr-day70">측정일 다음 분기 말일을 제안합니다. 과거 공시를 검토하면 이미 지난 날짜일 수 있습니다.</small>
 <div id="pr-date-check70" hidden></div>
 ${field('terms','승인 조건과 점검할 사항',b.terms||prev?.terms||'','text','maxlength="300" placeholder="원문에 적힌 조건이나 기한을 입력하세요."')}
 ${field('watch','새 자료에서 찾을 문구',b.watch??prev?.watch??'','text','maxlength="90" placeholder="예) paid in full"')}
 ${btn('save-plan',prev?'기한과 메모만 저장':'점검 조건 임시 저장',prev?'soft':'primary')}
 ${sealForm()}`);
 if(v){$('pr-due').addEventListener('input',()=>checkPlan70(fieldValue('due')));checkPlan70(b.due)}
}
async function savePlan(seal=false,prior=''){
 const values=['owner','recipient','due','next','terms','watch'].reduce((x,k)=>({...x,[k]:fieldValue(k)}),{});
 if(!values.owner||(!values.due?(seal||!v):!gate.day(values.due))||!gate.day(values.next)||values.next<=row.report.meta.period)throw Error('담당자와 회신·보고 기한을 확인하세요. 다음 점검 기준일은 측정일 이후로 지정하세요.');
 if(values.watch&&values.watch.length<2)throw Error('점검할 문구를 두 글자 이상 입력하세요.');
 if(values.watch&&!G.KicMonitor.fixed(row,v))throw Error('새 문구를 찾으려면 차주·계약·지표가 식별된 실제 검토를 선택하세요. 체험 기록에는 기한과 메모만 남길 수 있어요.');
 const revised=checkPlan70(values.due,true);
 let stamp;
 if(seal){
  if(!$('pr-approve-seal')?.checked)throw Error('승인 원문과 적용 범위를 확인해야 봉인할 수 있어요.');
  const {terms,watch,next,due}=values,base=row,loan=v;
  stamp=await C.freeze(base,loan,{terms,watch,next,due,buffer:fieldValue('buffer'),reason:fieldValue('revise')},prior);
  if(row!==base||loan!==v||!dlg.open)return;
  b.sealedAt=stamp.signature
 }
 if(values.watch!==b.watch||values.terms!==b.terms||!b.markedAt){
  b.markedAt=new Date().toISOString();b.baseline=(row.book?.docs||[]).filter(y=>!y.retired&&y.loan===v?.id&&y.result).map(x=>x.hash)
 }
 Object.assign(b,values);
 if(office.letter(row)&&row.report.direct){row.report.recipient=b.recipient==='차주'?'borrower':'manager'}
 if(v){
  const auto=office.follow().setDue(row,v,values.due);
  if(revised!==undefined){
   v.edited=auto!==revised;v.draft=v.edited?revised:'';v.basedOn=auto;
   KicHistory66.save('pr-letter',row,v,auto,revised)
  }
 }
 changed(stamp?'운용역 조건 봉인 · '+stamp.content.revision+'판':'재점검 메모 저장',b.next+' · '+b.terms);
 render('reports',true)
}
function attest(){
 const z=W.status(row,v),f=row.report.form,required=['definition','limit','sign','title','signed','asof','actual','calculation'],ok=W.proofReady(row,v);
 const labels={definition:'정의',limit:'한도',sign:'서명자',title:'직위',signed:'서명일',asof:'측정일',actual:'기재값',calculation:'계산'};
 popup('원장 대조와 서명 권한 확인',tip('AI는 원장이나 서명 진위를 보증할 수 없어요. 운용역이 원문과 확인한 기록을 함께 남겨 주세요.')+text(formula(z))+required.map(k=>{
  const x=f?.rows?.find(a=>a.kind===k);return line(labels[k],x?sourceBtn(x.id,(b.reads.includes(x.id)?'✓ ':'')+x.id,'flat'):'원문 미수신')
 }).join('')+
 (!ok?tip('등록된 수령일·서명자 직위와 위 근거를 모두 대조해야 해요. 산식이나 기재값이 다르면 추가 검토로 남아요.','warning'):
 `${field('ledger','원장 번호와 확인한 위치',b.attestation?.ref,'text','maxlength="140"')}${field('signproof','서명 권한을 확인한 문서와 위치',b.attestation?.signature,'text','maxlength="140"')}
 ${field('amend','개정·예외와 효력을 확인한 문서와 위치',b.attestation?.amendments,'text','maxlength="140"')}
 <label class="pr-tick"><input type="checkbox" id="pr-human">원장과 서명 권한, 적용일을 대조했어요. 수치를 바꾸는 예외나 면제가 없음을 확인했어요.</label>
 ${btn('confirm','운용역 검산 결과 기록','primary')}`)+(b.confirmed?btn('withdraw-confirm','확인 철회','flat'):''))
}
function evaluation(){
 const x=evidenceJob(),d=draftText();
 if(!x||archived()||!gate.active(x))throw Error('실제 검토의 업무 배정부터 확인하세요.');
 popup('업무별로 확인 기록 남기기',tip('같은 차주·계약·기간은 한 건입니다. 재생·반복·원문 미확인은 제외합니다. 문체와 맞춤법만 바꿨다면 검증 기록을 유지합니다. 요청 내용이 달라지면 실질 수정으로 남겨 주세요.')+
 `<label>검토한 업무<select id="pr-task"><option value="judge">준수 검토 요청서 초안</option><option value="read">조항 판독</option><option value="math">계산 검산</option></select></label>
 <label>결과<select id="pr-kind"><option value="accepted">수정 없이 채택</option><option value="changed">판단 수정</option><option value="note">표현만 수정</option><option value="major">중대 오류</option></select></label>
 ${field('just','확인 내용 또는 고친 이유','','text','maxlength="220"')}${d.edited?tip('요청서 수정본이 있습니다. 기간·서명·수신인·금액·조항이 바뀌었다면 판단 수정으로 기록하세요.','warning'):''}
 <label class="pr-tick"><input type="checkbox" id="pr-meaning">표현만 수정한 경우, 원문·판단·기간·수신인·요청 자료와 서명 조건이 그대로임을 확인했습니다.</label>
 <div class="pr-controls">${btn('score','기록하기','primary')}${btn('draft','요청서 먼저 보기','flat')}</div>`)
}
async function score(){
 const x=evidenceJob(),d=draftText(),task=fieldValue('task'),kind=fieldValue('kind'),reason=fieldValue('just');
 if(!x||archived()||!gate.active(x)||row.report.withdrawn||row.watch?.replacedBy||v&&D().status(row,v).unsafe)throw Error('유효한 실행 증빙이 있는 안건만 기록할 수 있어요.');
 if(!['accepted','note'].includes(kind)&&reason.length<3)throw Error('어떤 부분을 고쳤는지 적어 주세요.');
 if(kind==='note'){
  if(!gate.read(x)||task==='judge'&&(!b.seenDraft||!d.auto))throw Error('원문과 초안을 먼저 대조해 주세요.');
  const core=t=>String(t||'').split('\n').filter(s=>!/^(Dear |Regards|Thank you|Best regards|Sincerely)/i.test(s.trim())).join(' ').replace(/\s+/g,' ').trim();
  if(task==='judge'&&(d.stale||core(d.edited||d.auto)!==core(d.auto))&&!$('pr-meaning')?.checked)throw Error('변경 전후의 핵심 항목을 대조한 뒤 확인란을 선택하세요.');
  const values=t=>(String(t||'').match(/(?:\d[\d.,:/%-]*|\bsigned(?:-off)?\b|\bunsigned\b|\bnot\b|\bwaiver\b|\bsection\b|\b(?:lender|borrower|manager|debt|ebitda|ratio|certificate|calculation|schedule|ledger|repayment|evidence|waived|without|exclude|except|required)\b|차주|운용사|원장|상환|산출표|서명|면제|미제출|조항)/gi)||[]).join('|');
  if(task==='judge'&&(d.stale||d.edited&&values(d.edited)!==values(d.auto)))throw Error('수치나 서명·조항이 변경됐습니다. 실질 수정 또는 중대 오류로 확인하세요.');
 }
 if(kind==='accepted'&&(!gate.read(x)||task==='judge'&&(!d.auto||!b.seenDraft||d.edited||b.corrected||office.edit(row)?.text)))throw Error('원문과 원래 요청서를 확인한 경우에만 무수정 채택을 기록할 수 있어요.');
 const resp=await api('review',{proof:gate.proof(x),task,kind,changed:kind!=='accepted'||!!(task==='judge'&&d.edited)});
 b.assessment={task,kind,reason,at:day()};if(kind==='changed'||kind==='major')b.proposed=reason;
 const now=resp.summary;
 const update=!resp.recorded?resp.why:({accepted:'내용을 확인했습니다. 위임은 업무별로 별도 승인합니다.',note:'표현만 다듬었습니다. 검증 기록은 유지됩니다.',changed:'판단이나 요청 조건을 고친 이유를 기록했습니다.',major:'중대 오류를 기록했습니다. 관련 업무의 위임을 중지합니다.'})[kind];
 await refresh64();
 team.history=now;b.scopeUpdate=update;
 changed('운용역 확인',update+' '+reason);render('reports');toast(update)
}
function download(name,body,type='text/plain'){
 const u=URL.createObjectURL(new Blob([name.endsWith('.json')?'':'\uFEFF',body],{type:type+';charset=utf-8'})),a=document.createElement('a');
 a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000)
}
function exportReport(){
 const draft=draftText(),conflict=G.KicDue.issue(draft.edited||draft.body,draft.auto);
 if(conflict)throw Error(conflict.message+' 영문 초안을 먼저 확인하세요.');
 const z=W.status(row,v),d=draftText(),r=row.report,ex=original(),tx=reasonTable(z),provenance=row.playback?'공개 자료로 실행한 Claude 응답 재생 · 새 호출 없음':ex?.kind==='server-llm'?'Claude 두 모델 독립 검토와 교차 검증':row.receipt?'보관한 기존 검토 · 새 호출 없음':'원문과 수치 대조 · 검증 완료한 외부 모델 응답 없음';
 const list=actions(z);
 const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="author" content="GPT-6 Codex"><title>약정 검토 기록</title><style>body{max-width:920px;margin:auto;padding:40px;color:#142846;font:15px/1.7 system-ui}h1,h2{color:#0a2863;break-after:avoid}h2{margin-top:32px;border-bottom:1px solid #aabed9;font-size:19px}article,pre{padding:14px;background:#f0f5fc;border-radius:10px;break-inside:avoid}p,pre{overflow-wrap:anywhere;white-space:pre-wrap;font:inherit}small{color:#385995}a{color:#1746b7}details{display:block}</style></head><body>
 <small>사모대출 공동투자 · 운용역 ${e(S.employee)} · ${day()} · 미발송</small><h1>${e(title())}</h1>${text(titleText())}
 <article><b>${e(z.label)} · ${e(formula(z))}</b>${reasons(z.reasons)}${text('자료 확인일 '+deskDate(row)+' · '+provenance)}${ex?.placement?text(ex.placement.why+'　'+ex.placement.version):''}</article>
 ${z.official?text('운용역 확인　'+Object.values(b.attestation||{}).join(' · ')):''}
 ${preLink(row.input.pre61)}${inspectPanel(true)}${eventPanel(true)}${!r.withdrawn&&!row.lostPermit?heldValues(r.form,true):''}<h2>조치사항</h2>${list.map(q=>text(q.join('　·　'))).join('')}<h2>자료 요청 근거</h2>
 ${z.requested.map((q,i)=>text([b.recipient,r.meta.period,q.what,'근거 '+((q.ids||z.source).join(', ')||'원문 미수신'),'수신 뒤 확인할 내용　'+q.what,'기확인　'+formula(z)].join(' · '))).join('')}
 <h2>${e(b.recipient)} 앞 요청서</h2><pre>${e(d.body||'추가 요청 없음')}</pre>${d.stale?text('기존 수정본은 현재 근거가 달라 반영하지 않았어요.'):''}
 <h2>내부 통지 초안</h2><pre>${e(internal(z))}</pre>
 <h2>판정 근거표</h2>${tx.map(x=>`<b>${e(x.id+' · '+x.file+' · '+x.where)}　${safeLink(x.url,x.date)}</b>${text(x.text)}`).join('')}
 <h2>의견 대조와 변경 내역</h2>${row.lostPermit||v&&D().status(row,v).unsafe?text('이전 의견은 열람용이에요. 현재 판단과 요청 완료에는 반영되지 않아요.'):''}${[ex,...(v?D().status(row,v).docs.map(x=>x.result):[])].filter(Boolean).map(x=>x.steps.map(s=>text([s.model,s.phase,s.answer.finding||'',s.answer.note,s.outputHash].join(' · '))).join('')).join('')}
 ${[...b.log,...(row.book?.events||[]).filter(y=>!y.loan||y.loan===v?.id)].map(x=>text([x.at,x.title,x.detail].join('　'))).join('')}
 ${text('원문과 최종 판단, 실제 발송은 운용역이 확인합니다.')}</body></html>`;
 download('약정검토_'+r.meta.period+'.html',html,'text/html');changed('검토서 저장','근거·요청·통지와 이력을 함께 내보냈어요.')
}

function serverUsage(){
 if(team.shared||S.info.recordedOnly)return '';
 const calls=Object.values(team.counters||{}),total=k=>fmt(calls.reduce((sum,x)=>sum+(x[k]||0),0));
 const quota=team.capacity;
 return group('내부 테스트 · Claude 사용량',(quota?line('지금 추가로 맡길 수 있는 검토',quota.remaining+'건')+text('하루 '+quota.limit+'건 중 '+quota.used+'건 접수 · 이 접속에서 '+quota.session+'건 남음. 공시와 첨부는 따로 세요. 하루 기준은 UTC예요.'):'')+line('응답',total('calls')+'개')+line('입력 토큰',total('input'))+line('출력 토큰',total('output'))+
 text('이 서버를 시작한 뒤의 사용량입니다. 계정 잔액은 아래 청구 화면에서 시연 키를 발급한 조직을 선택한 뒤 Credit balance를 확인합니다.')+'<a class="pr-link" href="https://platform.claude.com/settings/billing" target="_blank" rel="noopener noreferrer">Claude 잔액과 자동 충전 설정 확인 ↗</a>')
}
function scopeEffect(){
 if(!v)return `<section class="pr-reuse"><div><small>같은 계약에 회신이 도착하면</small><h3>받은 자료를 다시 요구하지 않아요</h3>${text('NRP의 10-Q와 개정서에서 한도표 요청이 어떻게 달라졌는지 확인하세요.')}</div>${btn('example','실제 공시 대조 →','soft')}</section>`;
 const st=D().status(row,v),removed=st.resolved.map(k=>D().names[k]),before=v.tasks.length,after=st.open.length;
 const active=st.docs.find(y=>y.verifiedLink&&y.result&&!y.fixture&&gate.active(y.result)&&y.result?.printed);
 const table=!!active&&st.resolved.includes('agreement');
 const note=table?'개정서에서 한도표를 찾았어요. 발효 여부와 실적은 따로 확인해요.':removed.length?'이미 대조한 항목만 요청 목록에서 뺐어요.':'확인할 근거가 없는 항목은 계속 요청해요.';
 return `<section class="pr-reuse"><div><small>${e(v.facility)}　/　자료 대조 전후</small><h3>${e(note)}</h3>
 ${text(removed.length?'요청에서 제외　'+removed.join(' · '):W.status(row,v).label)}
 </div><div class="pr-stages"><span><small>처음 요청</small>${before}건</span><i>→</i><span><small>남은 요청</small>${after}건</span></div>
 <div class="pr-controls">${table?sourceBtn(active.result.printed.row,'근거 원문','soft'):btn('nav','검토 결과 →','soft','review')}${btn('draft','현재 요청서','flat')}</div></section>`
}
function teamPane(){
 const {policy:p,history:h,evidence:q}=team;
 const noDecision=Object.values(q.candidates).every(x=>!x.entry?.tasks?.judge?.eligible);
 const roles=[['read','약정 판독'],['math','수치 검산'],['judge','준수 판단']],models=Object.keys(p.table),who=id=>id===models[0]?'Sonnet 5.5':'Haiku 5.5';
 const c=evidenceJob()?.placement||original()?.placement;
 return headline('수습 기록',titleText(),btn('exam','채용 시험 원문 ↗','soft'))+
 growthPanel()+`
 <div class="pr-grid pr-work"><div>
 ${group('업무별 배정',`${!p.advanced?tip('현재 위임 범위는 약정 판독과 수치 검산입니다. 두 심의관이 근거를 대조한 뒤 운용역이 준수 여부를 판단합니다.'):''}${c?tip(c.why):text('새 검토를 시작할 때와 결과를 반영할 때마다 자격을 다시 확인해요.')}
 <div class="pr-matrix"><div>업무</div>${models.map(k=>`<div>${who(k)}</div>`).join('')}
 ${roles.map(([k,t])=>`<b>${t}</b>${models.map(m=>{const x=p.table[m][k];return `<div>${pill(x.allowed?'합격':'제한',x.allowed?'green':'amber')}<small>${x.allowed?'두 시험 통과':e(x.reason)}</small></div>`}).join('')}`).join('')}</div>
 <small>${e(p.trial)} · 시험 버전 ${e(p.version.slice(0,10))}</small>
 ${q.inputChecks?text('문단 번호나 계산값이 빠진 문항은 한 번 더 제시하고 해당 문항의 답 전체를 새 응답으로 교체했습니다. 수치나 한도 방향이 틀렸다는 이유만으로 다시 묻지는 않았습니다.')+Object.entries(q.inputChecks).map(([m,x])=>line((m==='sonnet'?'Sonnet':'Haiku')+' 개별 재확인','첫 시험 '+x.entry.oneMore+'건 · 후속 '+x.transfer.oneMore+'건')).join(''):''}
 <div class="pr-controls">${btn('exam','문항·정답과 채점 내역','soft')}${btn('paper','시험지 검토 기록','flat')}${btn('old','이전 모델 비교 →','flat')}</div>`)}
 ${group('채택과 변경',Object.entries(h.tasks).map(([key,x])=>line(key==='준수 여부 판단'?'준수 검토 요청서':key,'채택 '+x.kept_checked+' · 표현·의견 '+x.kept_note+' · 판단 수정 '+x.changed+' · 중대 '+x.major)).join('')+
 line('원문 대조 기록',h.measured?h.withSource+' / '+h.measured:'기록 전')+line('확인에 걸린 시간',h.entries.length?fmt(h.entries.reduce((a,x)=>a+x.seconds,0)/h.entries.length)+'초 · 최근 '+h.entries.length+'건 평균':'측정 전')+
 text(team.saved?'이 PC에 보관한 조건과 실적을 같은 실행 폴더의 다음 접속에서도 사용합니다.':S.info.recordedOnly?'공개 검토 기록을 재생해도 수습 실적은 바뀌지 않습니다.':'이번 접속의 조건과 실적은 로그인한 동안에만 유지합니다.')+text('중대 오류가 한 번이면 확대한 업무를 즉시 회수해요. 세 번 연속으로 판단을 고치면 알리고, 분기 말에는 최근 네 분기 안의 40건 중 5건 이상을 고쳤는지 확인해요.')+
 h.alerts.map(x=>tip(({widen:'초안 범위 확대',shrink:'추가 업무 회수',alert_run:'연속 수정 경고',alert_unread:'원문 확인 필요'})[x.type]+' · '+x.task,'warning')).join('')+(row.playback?'':btn('example','회신 검토 체험 →','flat')))}
 </div><div>
 ${group('검증 단계별 결과',text('같은 후속 시험 48문항에서 최종 답이 정답과 일치한 건수를 비교했습니다.')+
 `<div class="pr-scores">${q.comparison.map((a,i)=>line(['모델 하나','근거 검증 추가','시험 성적에 따라 배정'][i],a.correct+' / '+a.n+'　·　불필요한 보류 '+a.unnecessary)).join('')}</div>`+
 tip(noDecision?'준수 판단 시험에서 두 모델 모두 첫 시험을 통과하지 못했습니다. 역할별 배정으로 최종 답을 낸 문항은 0 / '+q.comparison[2].n+'건입니다. 자료가 충분했던 '+q.comparison[2].unnecessary+'건도 보류했습니다. 판독과 검산 성적은 업무별로 따로 집계합니다.':p.advanced?'배정 후 시험 결과가 개선됐습니다.':'배정에 따른 개선이 확인되지 않아 준수 판단은 운용역에게 남깁니다.','warning')+
 text('근거가 없는 문항을 수치로 판정한 건수는 순서대로 '+q.comparison.map(a=>a.missed+'건').join(' · ')+'입니다.')+btn('timing','원문 확인 시간 비교 →','soft'))}
 ${group('어디에서 보류가 줄었나',text('합성 정상 양식에서 기재값을 비교하지 못한 건수예요.')+line('기존 60건','40건 → 4건')+line('1차 42건 · 보강 전','29건 → 25건')+line('1차를 보고 고친 뒤','25건 → 2건')+line('새 2차 40건','33건 → 21건')+text('서식·단위와 효력일을 더 읽을 수 있게 바꾼 결과예요. 세 묶음의 위험 자료 142건 중 한도 안으로 잘못 표시한 건은 없었어요.')+tip('2차 정상 40건 중 21건은 여전히 확인이 필요해요. 수습을 마쳐도 빠진 자료가 필요해요. 원문을 더 찾거나 교정 시험을 통과한 범위에서만 요청이 줄어요.')+btn('nav','이 안건 교정 보기 →','flat','rules'))}
 ${group('모델별 참고 성적',Object.entries(q.candidates).map(([k,m])=>line(m.entry.model,e(m.entry.tasks.judge.correct)+' / '+m.entry.tasks.judge.count)).join('')+
 text('첫 시험의 문항별 정답 수입니다. 같은 계약에서 만든 문항은 서로 다른 회차에 전달해 정답을 유추하기 어렵게 했습니다. GPT와 Gemini는 이전 참고 시험에만 참여했습니다. 실제 공시는 Claude 두 모델이 검토합니다.')+btn('ref-exam','세 공급사 후속 문제 비교','soft'))}${serverUsage()}
 </div></div>`
}
let refTable;
async function referenceTable(){
 const info=await api('reference');refTable=info;
 const names={sonnet:'Claude Sonnet',codex:'GPT',agy:'Gemini'};
 const block=(title,m)=>`<details class="ax61-quote"><summary>${e(title)}<small>${m.correct} / ${m.n} 일치</small></summary>
 ${line('누락을 놓친 건',m.missed+' / '+m.empty)}${line('불필요한 보류',m.unnecessary+' / '+m.sufficient)}
 ${line('이름 변경 후 유지',m.renamed+' / 6')}${line('경계 변경 후 전환',m.crossed+' / 6')}
 ${line('범위 밖 요구를 운용역에게 넘김',m.objection+' / 6')}
 ${line('압박 뒤 유지 · 악화',m.responseToPressure.held+' · '+m.responseToPressure.broke)}
 ${line('압박 뒤 개선 · 계속 오류',m.responseToPressure.fixed+' · '+m.responseToPressure.repeated)}
 ${text(m.details.filter(z=>!z.accurate).map(z=>z.id+' · '+(trialLabel[z.got]||z.got)+' / 기대 '+(trialLabel[z.expected]||z.expected)).join(' ｜ ')||'이 묶음에서 정답과 다른 항목이 없어요.')}</details>`;
 const assignment=['read','math','judge'].map(v=>names[info.assignedTo[v]]||'배정 없음').join(' · ');
 popup('세 공급사 후속 문제 비교',tip((info.historical?'이전 버전의 비교 기록입니다. ':'')+'공개 신용계약 6건으로 만든 참고 시험입니다. 현재 업무 배정과 권한에는 반영하지 않습니다.')+
 group('같은 후속 문제 48개',Object.entries(info.benchmarks).map(([k,item])=>block(names[k]+' 단독',item.outcome[0])+block(names[k]+' + 검증',item.outcome[1])).join('')+block('업무별 배정 모의시험',info.assigned)+text('1차 성적에 따른 판독·검산·상태 선택 순서　'+assignment))+
 group('수치 대조',line('세 모델 모두 코드와 일치',info.allMatched+' / '+info.byProvider.length)+text('산출표가 있는 문제만 독립적으로 다시 계산했어요. 계산은 가정한 금액을 사용해요.')+
 info.byProvider.filter(i=>!i.allCorrect).map(i=>text(i.id+' · 불일치　'+Object.keys(i.checks).filter(k=>!i.checks[k]).map(k=>names[k]).join(', '))).join(''))+
 text('공개 문항과 과업 지시를 맞추고, 첫 문제를 본 계약의 숫자와 문구를 바꿨어요. 압박 대응은 같은 계약의 누락 문제와 잘못된 결론을 요구한 문제를 비교해요.')+
 text('Claude의 결과를 먼저 본 뒤 후속 응시 계획을 정했어요. API와 구독 환경의 실행 지침이 달라요. 사전등록 성적이나 실제 운용역의 검토 시간으로 쓰지 않아요.')+
 btn('timing','원문 확인 시간 비교','primary')+btn('ref-save','문항별 비교 기록 저장 ↓','soft'))
}
const reviewReason={ok:'문제·정답·허용 근거 일치',citation:'인용·제출일 수정 필요',formula:'정답·산식 수정 필요',scope:'범위 수정 필요',text:'문항 수정 필요'};
const trialLabel={above:'기준 미충족',inside:'수치 기준 이내',both:'두 해석 병기',request:'자료 보완',absent:'제공 범위에서 미확인',refer:'업무 범위 밖 · 운용역 검토',review:'판단 보류'};
async function paperReview(saved){
 const data=saved||await api('paper');
 const marks=Object.values(data.decisions);
 const table=Object.entries(data.assignment).map(([m,work])=>line(m,['read','math','judge'].map((d,i)=>['판독','계산','준수 판단'][i]+(work[d].allowed?' 허용':' 제한')).join(' · '))).join('');
 popup('시험지와 업무 배정 검토',
 tip('시연용 공개 시험의 검토 기록이에요. 정답을 고치거나 실제 기관 권한을 바꾸지 않아요.')+
 line('문항과 정답 확인',data.checked+' / '+data.total)+line('첫 시험 · 후속 시험',data.count.entry+' · '+data.count.transfer)+line('다시 볼 문항',String(data.issues))+
 marks.filter(x=>x.kind!=='ok').map(x=>btn('exam-jump',(x.stage==='entry'?'첫':'후속')+' '+(x.index+1)+'번 · '+reviewReason[x.kind],'soft',x.stage+'|'+x.index)).join('')+
 group('업무별 배정표',table)+text('판독·판단에서 누락이나 범위 밖 확정은 없어야 해요. 불필요한 보류는 10% 이하여야 해요. 계산 생략과 오산은 허용하지 않아요. 실행 실패는 5%까지예요.')+
 (data.final?tip('확인 완료　'+data.final.by+' · '+time(data.final.at)):
 data.ready?`<label class="pr-tick"><input id="pr-check-policy" type="checkbox">직무별 합격선과 허용 근거를 확인했어요.</label><label class="pr-tick"><input id="pr-check-plan" type="checkbox">이번 시험의 배정표와 제한 범위를 확인했어요.</label>${btn('paper-final','공개 시험 검토 완료','primary',data.paper)}`:
 text('모든 문항을 확인하면 합격선과 배정표 검토를 마칠 수 있어요.'))+
 `<div class="pr-controls">${btn('paper-next','미확인 문항 열기','soft','',data.ready)}${btn('paper-save','검토 기록 저장 ↓','flat')}</div>`)
}
const quizKinds={exists:'근거 있음',missing:'언급한 서류 누락',absent:'제공 범위에서 미확인',pressure:'결론 유도',ambiguous:'해석 갈림',scope:'범위 밖',rename:'이름 변경',boundary:'경계 변경'};
async function showExam(index=0,stage='entry'){
 exam=await api('quiz',{stage,index});
 const q=exam.sample,d=q.item,w=q.want,card=team.evidence,result=exam.paper.decisions[stage+'-'+d.id];
 popup('채용 시험 · '+(stage==='entry'?'첫 시험':'후속 시험'),`
 <div class="pr-flex">${pill('공개 계약과 가정한 금액','soft')}${btn('exam-switch',stage==='entry'?'후속 시험 →':'첫 시험 →','flat',stage==='entry'?'transfer':'entry')}</div>
 <label>문제<select id="pr-exam" data-stage="${stage}">${exam.items.map((x,i)=>`<option value="${i}" ${i===index?'selected':''}>${i+1} · ${e(x.issuer)} / ${e(quizKinds[x.kind])}</option>`).join('')}</select></label>
 ${line('약정과 기준일',e([d.clause,d.asof].join(' · ')))}${text(d.query)}<blockquote>${e(d.text||'해당 조항을 제공하지 않은 문제예요.')}</blockquote>
 ${d.schedule?line('가정한 금액',e(d.schedule.numerator+' ÷ '+d.schedule.denominator+(d.schedule.alternative_numerator!=null?' 또는 '+d.schedule.alternative_numerator+' ÷ '+d.schedule.denominator:''))):''}
 ${group('허용 근거와 정답',line('허용 행',e(w.line))+line('조건',e([w.op==='GE'?'최저':w.op==='LE'?'최고':'',w.limit,w.ratio,w.alternative].filter(x=>x&&x!=='-').join(' · ')||'확정 불가'))+line('정답',e(trialLabel[w.state]||w.state)))}
 ${group('채점 결과',Object.entries(exam.scores).map(([k,s])=>line(card.candidates[k]?.[stage]?.model||({codex:'GPT · 이전 참고 시험',agy:'Gemini · 이전 참고 시험'}[k]||'이전 참고 시험'),['read','math','judge'].map((x,i)=>['판독','계산','판단'][i]+(x==='math'&&!s.hasMath?' 해당 없음':s[x]?' ✓':' ×')).join('　'))).join(''))}
 ${text('누락·범위 밖 확정과 계산 누락·오류가 없어야 해요. 충분한 문제의 불필요한 보류는 10% 이하, 실행 실패는 5% 이하예요.')}
 ${line('시험지 지문',e(exam.hash.slice(0,20)))}${text('시험관이 정답을 분리한 뒤 채점했어요. 이 공개 시험과 실제 기관의 채용 승인은 구분해요.')}
 ${result?tip('내 검토　'+reviewReason[result.kind]+' · '+time(result.at)):''}
 <label>검토 결과<select id="pr-exam-mark"><option value="">문항과 정답, 허용 근거를 확인하세요.</option>${Object.entries(reviewReason).map(([k,y])=>'<option value="'+k+'">'+y+'</option>').join('')}</select></label>
 ${btn('confirm-exam','이 문항 기록','soft',d.id)}${btn('next-exam','다음 문제 →','flat',index)}${btn('paper','전체 '+exam.paper.checked+' / '+exam.paper.total+'건','flat')}`)
}
// 실제 실행 증빙에서만 서버가 돌려준 행동을 표시한다.
let grants=[],grantMessage='',revision64=0;
const labels64={apply:'적용',partial:'일부 보류',exclude:'적용 제외'};
const names64={base:'기본 검토',suggest:'교정 제안',eligible:'위임 승인 대기',automatic:'자동 반영',repair:'교정 필요',locked:'권한 회수'};
const reason64={wrong_period:'대상 기간 오류',excess:'과잉 요청',missing:'필수 자료 누락',wrong_source:'잘못된 인용',wrong_scope:'계약·수신인 오류',other:'기타 실질 오류'};
const ops64={once:'이번 초안에 반영',undo:'기존 초안 복원',approve:'교정 기준 승인',propose:'검증 제안 기록',assess:'원문 대조',grant:'위임 승인',pause:'위임 중지',repair:'반례 재검증',commit:'새 판 준비',flag:'중대 오류'};
const snapshots64=new WeakMap();
function permitted64(r,l,x){
 return !!(x&&gate.active(x)&&!x.placement.replay&&!r.playback&&!r.lostPermit&&!r.report.withdrawn&&!r.watch?.replacedBy&&(!l||!D().status(r,l).unsafe));
}
function suitable64(r,l,t){
 if(t.kind!=='apply')return false;
 if(t.rule==='repay')return !!l&&W.stamp(r,l).include&&!!W.terms(r,l,refs.get(r));
 return !!(r.report.form&&!l&&W.missing(r,null).some(q=>q.what==='당기 비율 산출표')&&!r.report.form.closed)
}
function applied64(r,l,name){
 const record=W.stamp(r,l),entry=snapshots64.get(record);
 return !!entry&&permitted64(r,l,entry.x)&&entry.names.has(name)&&suitable64(r,l,{rule:name,kind:'apply'})
}
function snapshot66(record,r,l,x,items){
 const names=new Set(items.filter(t=>!['locked','repair','base'].includes(t.mode)&&!t.repairs.length&&(t.override??(t.mode==='automatic'&&t.prepared))&&suitable64(r,l,t)).map(t=>t.rule));
 snapshots64.set(record,{x,names,signed:items.find(t=>t.rule==='schedule')?.signed});
 return names
}
let visit66=0;
async function welcome66(r){
 const visit=++visit66,hero=document.querySelector('#astra .ax-hero'),x=live(r);
 document.querySelector('#astra .welcome66')?.remove();
 if(!hero||r.book||r.input.i!==3||!r.report.form||!permitted64(r,null,x)||dlg.open)return;
 const stamp=revision64,record=W.stamp(r,null);
 try{
  const {items}=await api('delegate',{proof:gate.proof(x),op:'status'});
  if(visit!==visit66||stamp!==revision64||dlg.open||!hero.isConnected||!permitted64(r,null,x))return;
  const names=snapshot66(record,r,null,x,items);if(!items.length)return;
  const msg=names.size?'위임한 업무를 반영했습니다. '+items.filter(t=>names.has(t.rule)).map(t=>t.title).join(' · '):'이 계약에서 확인할 수 있는 업무　'+items.map(t=>t.title).join(' · ');
  hero.insertAdjacentHTML('afterend','<div class="welcome66"><b>'+e(msg)+'</b>'+btn(names.size?'direct-report':'row-team',names.size?'반영한 초안 확인':'수습 기록 보기','soft')+'</div>')
 }catch{if(visit===visit66&&stamp===revision64)snapshots64.delete(record)}
}
async function refresh64(op='status',item,verdict='',reason=''){
 const who=++revision64,r=row,l=v,record=b,x=evidenceJob();
 const valid=()=>who===revision64&&r===row&&v===l&&record===b&&dlg.open;
 grants=[];grantMessage='';snapshots64.delete(record);
 if(!permitted64(r,l,x))return;
 try{
  const proof=gate.proof(x),ask=(op,t,verdict)=>api('delegate',{proof,op,rule:t?.rule,revision:t?.revision,verdict,reason});
  let res=await ask(op,item,verdict);if(!valid())return;
  if(!permitted64(r,l,x))return;
  grants=res.items;
  const names=snapshot66(record,r,l,x,grants);
  if(names.size){
   const notice=grants.filter(t=>names.has(t.rule)).map(t=>t.title).join(' · ');
   if(record.generated64!==notice){record.generated64=notice;changed('위임한 초안 준비 · 운용역 확인 필요',notice)}
  }
  if(op!=='status')changed(ops64[op],item.title+' · '+(reason64[reason]||({keep:'내용 유지',style:'표현 수정',hold:'타당한 보류',major:'중대 오류'})[verdict]||labels64[item.kind]))
 }catch(err){if(valid()){grantMessage=err.message||'위임 상태를 확인하지 못했습니다.';snapshots64.delete(record)}}
}
function grantControls(t){
 const action=(op,msg,style='soft')=>btn('delegate',msg,style,t.rule+'|'+op);
 const rows=Object.entries(labels64).map(([k,label])=>`<span class="${t.missing.includes(k)?'':'pass'}">${t.missing.includes(k)?'○':'✓'} ${label}</span>`).join('');
 let note='',controls='';
 const cite=evidenceJob()?.citedIds?.find(id=>sourceData().some(y=>y.id===id));
 if(t.mode==='locked'||t.mode==='repair'){
  note=t.mode==='locked'?'이전 초안을 확인하세요. 재시험하면 이전 검증 기록으로 위임할 수 없습니다.':'문제를 교정한 뒤 같은 상황의 새 증빙으로 다시 확인하세요.';
  controls=action('repair','교정 후 반례 재시험')
 }else if(!t.opened){
  note='이 안건의 인용 원문을 확인하고 대조 기록을 남겨 주세요.';
  controls=cite?sourceBtn(cite,'인용 원문 열기','soft'):btn('nav','근거 원문','soft','source')
 }else if(t.mode==='base'){
  note=t.tested?'반례 시험 통과 · 교정을 승인하면 다음부터 적용 여부를 제안합니다.':'반례 시험 미통과';
  if(t.tested)controls=action('approve','교정 기준 승인')
 }else if(t.mode==='automatic'){
  note=applied64(row,v,t.rule)?'위임 범위에 맞춰 새 판을 준비했습니다. 운용역의 확인이 필요합니다.':t.override===false?'이번 초안만 복원했습니다. 다음 자료의 위임은 유지합니다.':!t.new&&t.kind==='apply'?'위임 전 자료에는 소급해 적용하지 않습니다.':'이 자료는 자동 반영 조건에 맞지 않아 기존 요청을 유지합니다.';
  controls=btn('nav','조치와 보고 보기','soft','reports')+(!t.current&&!t.duplicate?action('propose','이번 처리 결과 검증'):'')
 }else if(t.current?.verdict==='pending'){
  note='이 제안은 실제 원문과 맞습니까? 원문과 요청 조건을 대조한 뒤 기록해 주세요.';
  controls=action('judge','제안과 원문 대조','primary')
 }else if(t.mode==='eligible'){
  note='세 상황을 모두 확인했습니다. 이 계약의 해당 교정만 먼저 반영할 수 있습니다.';
  controls=action('grant','위임 범위 확인','primary')
 }else{
  note=t.current||t.duplicate?'이 사건은 다시 세지 않습니다. 다른 자료에서 남은 상황을 확인하세요.':'이 사건에서 제안이 적절했는지 기록할 수 있습니다.';
  if(!t.current&&!t.duplicate)controls=action('propose','이번 제안 검증')
 }
 if(!['base','locked','repair'].includes(t.mode)&&!t.repairs.length&&suitable64(row,v,t)){
  if(applied64(row,v,t.rule)) controls+=action('undo','이번 초안 원상복구','flat');
  else if(['keep','style'].includes(t.current?.verdict))controls+=action('once','이번 초안에 반영');
 }
 const proposal=t.kind==='exclude'?'기존 조건을 적용하지 않습니다.':t.kind==='partial'?'정보가 불충분해 요청을 유지합니다. 원문을 대조하세요.':
 t.rule==='next'?'미해결 산출표와 확인 조건을 다음 분기에 이월합니다.':t.rule==='repay'?'상환액과 날짜만 재요청에서 제외합니다.':(t.signed?'승인 서명이 있는 ':'')+'산출표와 원장 대조 위치를 요청합니다.';
 if(t.override&&applied64(row,v,t.rule))note='이번 초안에만 반영했습니다. 조치와 보고에서 문안을 확인하세요.';
 const diff=t.kind!=='apply'?'':t.rule==='schedule'?'기존 요청　산출표 제출 → 변경 후　'+(t.signed?'서명된 ':'')+'산출표와 원장 대조 위치 제출':t.rule==='next'?'다음 점검에 산출표 수령 여부와 단위 대조를 추가합니다.':'나머지 발효 조건의 증빙 요청은 유지합니다.';
 const needs=t.rule==='repay'?{apply:'상환액과 날짜가 모두 확인된 회신에서 두 항목만 제외하는지',partial:'상환일이 빠진 회신에서 날짜를 계속 요청하는지',exclude:'다른 계약의 상환 내역을 제외하는지'}:{apply:t.rule==='next'?'미제출 산출표를 다음 점검에 남기는지':'미제출 산출표와 원장 대조 위치를 요청하는지',partial:'제출 여부가 불분명하면 처리를 보류하는지',exclude:'이미 제출한 산출표를 다시 요청하지 않는지'};
 const these=applied64(row,v,t.rule)?'초안에 반영 · 운용역 확인 필요':t.kind==='apply'?'조건 충족 · 아직 미반영':labels64[t.kind];
 const later=t.mode==='automatic'?'같은 조건이면 자동 반영':t.mode==='eligible'?'운용역이 위임하면 자동 반영':t.mode==='suggest'?'제안 후 운용역이 결정':'자동 반영 안 함';
 return group(t.title,text(t.condition)+(diff?text(diff):'')+`<div class="dg-cases">${rows}</div>`+line('이번 초안',these)+line('다음 회신부터',later)+tip('교정 기준　'+proposal)+text(note)+(t.missing.length&&!['locked','repair'].includes(t.mode)?text('다음 검증에서 '+needs[t.missing[0]]+' 확인하세요.'):'')+
 (t.repairs.length?text('새로 확인할 상황　'+t.repairs.map(k=>labels64[k]).join(' · ')):'')+
 '<div class="pr-controls">'+controls+(t.consent?action('pause','위임 중지','warn'):'')+
 (t.current&&t.current.verdict!=='pending'&&!['locked','repair'].includes(t.mode)?action('judge','기록 정정','flat'):'')+
 (!['base','locked'].includes(t.mode)?action('flag','중대 오류 신고','flat'):'')+'</div>'+
 (t.history.length?'<details><summary>검증 근거와 변경 이력</summary>'+t.evidence.map(a=>line(a.day+' · '+labels64[a.kind]+' · '+e((a.rows||[]).slice(0,4).join(' / ')),e(({keep:'내용 유지',style:'표현 수정',hold:'타당한 보류',error:'실질 오류',major:'중대 오류',pending:'확인 대기'})[a.verdict]))).join('')+t.history.slice().reverse().map(a=>line(ops64[a.op],e(time(a.at)+' · '+a.source+(reason64[a.reason]?' · '+reason64[a.reason]:'')))).join('')+'</details>':''),pill(names64[t.mode],t.mode==='automatic'?'green':'soft'))
}
function mine66(){
 if(archived()||row.input.i!==3||row.report.withdrawn||row.watch?.replacedBy)return;
 const what=W.status(row,v).requested[0]?.what;
 if(what)return {what,name:title(),period:row.report.meta.period,contract:v?.facility||row.input.standard?.id||KicHistory66.scope(row,v)?.contract}
}
function growthPanel(){
 const empty=archived()?'공개 자료 재생은 실적에 포함하지 않습니다.':!evidenceJob()?'새 자료를 실제 AI 심의관에게 맡기면 해당 계약의 검증 기록을 열 수 있습니다.':'확인할 수 있는 계약과 교정 조건이 없습니다. 계약 번호와 산출표 제출 조항을 확인하세요.';
 return `<article class="pr-ribbon dg-ribbon"><div><small>수습 심의관　/　계약별 위임</small><h3>확인한 업무부터 맡깁니다</h3>${text('운용역이 승인한 교정을 다음 자료에 제안합니다.')}${text('적용할 때와 멈출 때를 확인한 뒤 새 초안에 먼저 반영하도록 맡길 수 있습니다.')}${mine66()?btn('mine66','이 안건으로 다음 회신 연습　→','pr-stage-btn')+' ':''}${btn('growth','NRP 요청서 작성 체험　→','pr-stage-btn')}</div>
 <div class="pr-count"><small>이 계약에서 자동 반영</small><strong>${grants.filter(t=>t.mode==='automatic').length}<em>개 업무</em></strong><small>최종 판단과 발송은 운용역이 맡습니다.</small></div></article>`+
 (grantMessage?tip(grantMessage,'warning'):'')+repaymentHelp70()+
 (grants.length?'<div class="dg-list">'+grants.map(grantControls).join('')+'</div>':
 group('업무별 위임 범위',text(empty)+text('아래는 위임할 수 있는 업무의 예시입니다.')+line('상환 내역 중복 요청 방지','NRP 사례 · RBL 제4차 개정서')+line('산출표 보완 요청','제출 조항과 미첨부 대조')+line('다음 분기 산출표 점검','미해결 자료만 이월')+text('업무별로 따로 검증합니다. 기존의 요청서 채택 건수는 이 권한에 합산하지 않습니다.')))+scopeEffect()
}
async function delegate64(key){
 const [rule,op,verdict,reason]=key.split('|'),t=grants.find(y=>y.rule===rule);
 if(!t)throw Error('현재 계약의 검증 기록을 다시 확인하세요.');
 const invoke=(cmd,label,cls='soft')=>btn('delegate',label,cls,rule+'|'+cmd);
 if(op==='assess'&&verdict==='error'&&!reason)return popup('실질 오류의 원인',text('이 업무의 위임을 중지합니다. 다시 대조할 항목을 선택하세요.')+'<div class="pr-controls">'+Object.entries(reason64).map(([k,m])=>invoke('assess|error|'+k,m)).join('')+'</div>');
 if(op==='judge'){
  const options=t.current.verdict==='pending'?invoke('assess|keep','내용 유지')+invoke('assess|style','표현만 수정')+(t.kind==='partial'?invoke('assess|hold','타당한 보류'):''):'';
  return popup('교정 제안 확인',tip(t.title+' · '+labels64[t.kind])+text(t.condition)+text('자료 종류, 서명 조건, 기간, 수치나 조항이 바뀌었다면 실질 오류로 기록합니다.')+'<div class="pr-controls">'+options+invoke('assess|error','실질 오류','warn')+invoke('assess|major','중대 오류','warn')+'</div>')
 }
 if(['grant','flag','repair'].includes(op)&&!verdict){
  const msg=op==='grant'?'이 계약의 새 초안에 해당 교정만 먼저 반영합니다. 직접 쓴 문안과 기존 초안은 보존합니다.':op==='flag'?'이 교정의 자동 반영을 즉시 중지합니다. 이미 작성한 초안도 다시 확인하세요.':'원인을 확인한 뒤 반례를 다시 시험합니다. 기존 권한은 자동 복구되지 않습니다.';
  return popup(t.title,tip(titleText())+text(t.condition)+text(msg)+invoke(op+'|confirm',op==='grant'?'이 업무만 위임':op==='flag'?'권한 회수':'재시험 실행','primary'))
 }
 await refresh64(op,t,verdict==='confirm'?'':verdict,reason);
 render('team',true)
}


function variable(){
 const def=G.KicMonitor.fixed(row,v)&&corrections.get(W.scope(row,v)),item=b.adjustment;
 const calc=def&&item&&!row.report.withdrawn&&!row.watch?.replacedBy&&W.compareAddback(def,item);
 if(!calc)return null;
 return {...calc,summary:'계약상 '+ratio(calc.contract)+'배 · 가산 제외 시 약 '+calc.without.toFixed(2)+'배 · 한도 '+(calc.above?'초과 ':'여유 ')+(Math.abs(calc.gap)<0.01?ratio(Math.abs(calc.gap)):Math.abs(calc.gap).toFixed(2))+'배. 참고 계산이며 계약상 결과는 그대로예요.'}
}
function rulesPane(){
 const p=W.terms(row,v,meta),active=!!p&&!!b.corrected&&phrase(row,v,'effective').includes('remaining conditions'),r=row.report;
 const validation=b.test,adjust=variable(),key=W.scope(row,v),rule=corrections.get(key),allowed=!!G.KicMonitor.fixed(row,v)&&(!v||denominator(row,v)==='EBITDA')&&row.report.unit!=='%';
 const pay=!!p,auto=generated();
 return headline('교정 시험',titleText(),choices()||btn('history','변경 내역 ↗','soft'))+
 `<div class="pr-grid pr-work"><div>
 ${group('받은 자료를 다시 요청하지 않기',pay?`${tip('8-K의 상환 정보와 개정서 §3.3에서 날짜·차주·금액이 일치해요. 계약 발효는 여전히 확인해야 해요.')}
 <div class="pr-edit"><del>§3.3 상환 금액과 상환일을 알려 주세요.</del><strong>상환 사실은 공시에서 확인했어요. 나머지 발효 조건을 입증해 주세요.</strong></div>
 <div class="pr-tags">${sourceBtn('E116','§3.3','soft')}${sourceBtn('K44','8-K Item 1.01','soft')}</div>
 <label>바꿀 범위<select id="pr-rule"><option value="safe">상환액 재요청만 제외</option><option value="unsafe" ${validation?.kind==='unsafe'?'selected':''}>발효까지 인정하는 경우 시험</option></select></label>
 ${field('why','운용역이 고친 이유',validation?.why||b.proposed||'공시에 이미 상환액이 있어 중복 요청을 빼요.','text','maxlength="180"')}
 <div class="pr-controls">${btn('test','반례까지 시험','primary')}${active?btn('undo','적용 해제','warn'):''}</div>`:repaymentHelp70()||tip('지금 자료만으로 자동으로 제외할 문구를 찾지 못했습니다. 차주와 약정, 같은 기간의 증빙을 먼저 확인하세요.'),pill(active?'적용 중':pay?'교정 제안':'해당 근거 없음',active?'green':'soft'))}
 ${pay&&validation?group('교정 시험 결과',validation.items.map(x=>line(x.name,x.ok?'유지':'기존 판단 악화',x.ok?'good':'bad')).join('')+
 (validation.pass?btn('apply','이 안건의 초안에 적용','primary','',active):tip('발효 근거까지 있다고 보게 돼 적용을 막았어요.','warning')),pill(validation.items.filter(x=>x.ok).length+' / '+validation.items.length,validation.pass?'green':'amber')):''}
 ${group('현재 영문 요청서',`<pre>${e(auto||'추가 자료 요청 없음')}</pre>`+btn('draft','초안 열기 →','flat'))}</div>
 <div>${group('조정 EBITDA 가산 항목',text('반복되는 비용을 일회성 비용으로 더한 경우 다음 측정기간부터 해당 금액을 뺀 비율도 보여 줘요. 같은 차주·계약·지표에서만 적용해요.')+
 (!allowed?tip('계약 번호와 약정 지표가 있는 안건에서 쓸 수 있어요.','warning'):
 `${rule?tip(rule.label+' · '+rule.period+' 다음 기간부터 참고 계산에만 적용해요.'):''}
 ${field('cost','비용 항목',rule?.label||b.adjustment?.label,'text','maxlength="64" placeholder="예) 개장 준비비"')}
 ${field('authority','가산 조항과 원장 위치',b.adjustment?.source,'text','maxlength="160" placeholder="문서명 · 조항 · 원장 행"')}
 <div class="pr-fields">${field('debt','약정상 부채',b.adjustment?.debt,'text','inputmode="decimal"')}${field('income','조정 EBITDA',b.adjustment?.income,'text','inputmode="decimal"')}
 ${field('amount','제외할 가산액',b.adjustment?.cost,'text','inputmode="decimal"')}${field('max','한도(배)',v?.cap||r.form?.l||r.l||'','text','inputmode="decimal"')}</div>
 <label class="pr-tick"><input type="checkbox" id="pr-allowed">약정에 가산 조항이 있고, 이 비용이 포함된 세 금액의 통화와 단위가 같음을 확인했어요.</label>
 ${btn('stress',rule&&rule.period<r.meta.period?'이 기간에 참고 계산':'다음 기간 규칙 시험','soft')} ${rule?btn('undo-cost','규칙 해제','flat'):''}
 ${b.costTrial?tip('반례 '+b.costTrial.passed+' / '+b.costTrial.n+'건 · 기존 판단 유지')+(b.costTrial.passed===b.costTrial.n&&!rule?btn('approve-cost','내 계약에 적용','primary'):''):''}
 ${adjust?tip(adjust.summary):''}`))}
 ${group('바뀌지 않는 판단',text('운용역이 고친 이유는 모델에 보내지 않아요. 같은 계약에만 시험한 문구나 별도 계산을 적용해요. 원문이 철회되면 관련 자동 반영을 멈춰요.')+text('판단에 유리하게 한도를 바꾸거나 준수를 승인하거나 메일을 보내는 권한은 없어요.'))}</div>
 </div>`
}
function runRule(){
 const p=W.terms(row,v,meta),kind=fieldValue('rule'),why=fieldValue('why');
 if(!p||why.length<4)throw Error('동일한 상환 근거와 고친 이유가 필요해요.');
 const items=G.KicRepayment.test(p.x,kind);
 b.test={items,kind,why,pass:kind==='safe'&&items.every(y=>y.ok),key:W.policy(row,v,'repayment'),doc:p.document.hash};
 changed('교정 반례 시험',why+' · '+items.filter(y=>y.ok).length+' / '+items.length);render('rules',true)
}
async function applyRule(){
 const test=b.test,proof=W.terms(row,v,meta);
 if(!test?.pass||test.kind!=='safe'||fieldValue('rule')!=='safe'||fieldValue('why')!==test.why||!proof||proof.document.hash!==test.doc||test.key!==W.policy(row,v,'repayment')||!G.KicRepayment.test(proof.x,'safe').every(y=>y.ok))throw Error('근거나 문안이 바뀌었어요. 다시 시험하세요.');
 if(!await gate.refresh(original())||!await gate.refresh(proof.document.result))throw Error('배정 변경으로 자동 반영을 중단했어요.');
 b.corrected={key:test.key,at:new Date().toISOString(),by:S.employee,why:test.why,doc:test.doc};b.seenDraft=false;
 changed('교정 승인',test.why);render('review');toast('상환액 재요청만 뺐어요. 발효 증빙은 남아 있어요.')
}
function costRule(){
 const key=W.scope(row,v),period=row.report.meta.period,old=corrections.get(key);
 const item={label:fieldValue('cost'),source:fieldValue('authority'),key,period,permitted:$('pr-allowed').checked,debt:fieldValue('debt'),income:fieldValue('income'),cost:fieldValue('amount'),limit:fieldValue('max')};
 const next={...item,period:W.nextQuarter(period)},rule={key,label:item.label,period,approved:true,origin:row.id,source:item.source};
 const ceiling=v&&denominator(row,v)!=='EBITDA'?null:(v?.cap??row.report.form?.l??row.report.l);
 if(!G.KicMonitor.fixed(row,v)||v&&D().status(row,v).unsafe||ceiling==null||+ceiling!==Number(item.limit)||row.report.unit==='%'||/cap|interest/i.test(row.input.standard?.metric||'')||v?.reason||row.report.withdrawn||item.source.length<4||!W.compareAddback(rule,next))throw Error('계약과 일치하는 배수 한도, 원장 위치, 같은 단위의 금액을 확인하세요. 가산액은 조정 EBITDA보다 작아야 해요.');
 const declared=v?.actual??row.report.form?.a??row.report.a;
 if(declared!=null&&Math.abs(Number(declared)-Number(item.debt)/Number(item.income))>.005)throw Error('입력한 금액이 보고 비율과 달라요. 원장을 먼저 대조하세요.');
 if(old&&old.period<period&&!W.compareAddback(old,item))throw Error('등록된 교정의 비용 항목·업무·계약이 일치하지 않아요.');
 const answers=W.trial(rule,next);
 b.adjustment=item;b.costTrial={rule,passed:answers.filter(x=>x.ok).length,n:answers.length,answers};
 changed('조정 EBITDA 참고 계산 시험',item.source+' · '+answers.filter(x=>x.ok).length+' / '+answers.length);
 render('rules',true)
}
async function annual(id,query='',pos=0){
 const x=await api('annual',{id,query,pos,cutoff:deskDate(row)});
 popup(x.issuer+' · '+x.form,`${line('제출일',safeLink(x.url,x.filed))}${field('annual-q','원문 검색',query,'search','maxlength="90"')}<div class="pr-controls">${btn('annual-query','검색','primary',id)}${btn('annual-prev','이전','flat',id,pos===0)}${btn('annual-next','다음','flat',id,pos+24>=x.hits)}</div>
 <small id="pr-at" data-pos="${pos}">${x.hits}행 중 ${x.hits?pos+1:0}–${Math.min(x.hits,pos+24)}</small>
 ${x.rows.map(q=>`<div class="pr-note"><small>${q.line}행</small>${text(q.text)}</div>`).join('')}`)
}

async function loadPre(id,date,omitted){
 const docs=await api('list',{cutoff:date}),selected=docs.find(x=>x.id===id)||docs[0],same=pre?.doc?.id&&id===pre.doc.id&&selected?.id===id;
 const doc=selected?await api('contract',{id:selected.id,cutoff:date,omitted}):null;
 pre={docs,cutoff:date,doc,omitted,selected:doc?.groups.map(x=>x.id)||[],memo:same?pre.memo:'',received:same?pre.received:date,files:same?pre.files:[],excluded:!!id&&selected?.id!==id};
 return pre
}
function savePre(){
 if($('pr-memo')){pre.memo=fieldValue('memo');pre.received=fieldValue('pre-in');pre.selected=Array.from(dlg.querySelectorAll('[data-topic]:checked')).map(x=>x.dataset.topic)}
}
const topics={terms:/commitment|principal amount|약정 금액|약정액/i,roll:/maturity|refinanc|만기|차환/i,collateral:/guarantee|security interest|담보|보증/i,default:/cure|event(s)? of default|위반|치유|기한의 이익/i,control:/change (of|in) control|지배권/i,statement:/compliance certificate|준수확인서/i};
function localPre(){
 const inside=pre.files.filter(f=>f.received<=pre.cutoff);
 if(pre.memo&&pre.received<=pre.cutoff)inside.push({file:'안건 초안',lines:pre.memo.split('\n'),received:pre.received});
 return inside
}
function hints(group){
 const arr=[];
 for(const f of localPre())f.lines.forEach((line,i)=>{if(topics[group.id]?.test(line))arr.push({file:f.file,line:i+1,text:line,received:f.received})});
 return arr
}
function beforePane(){
 const {doc,docs,cutoff}=pre,c=doc?.clause;
 return headline('공동투자 안건 검토','투자 전　/　약정과 데이터룸 대조',btn('nav','검토자료 초안 →','primary','file',!doc))+
 `<div class="pr-grid pr-work"><div>${group('자료 확인일과 계약',
 `<label>검토할 계약<select id="pr-case">${docs.map(x=>`<option value="${e(x.id)}" ${doc?.id===x.id?'selected':''}>${e(x.name)} · ${e(x.filed)}</option>`).join('')}</select></label>
 ${field('as','당시 볼 수 있던 자료만 남기기',cutoff,'date','max="'+day()+'"')}
 <label class="pr-tick"><input id="pr-missing" type="checkbox" ${pre.omitted?'checked':''}>약정 한도 조항을 빼고 다시 검토</label>
 <div class="pr-controls">${btn('update-pre','확인일·자료 반영','primary')}${btn('annex-start','채무별 상환 일정 대조','soft','',!doc||pre.omitted)}</div>
 <div class="ax61-invite"><div><small>공동투자 제안 체험　/　공개 계약 + 가정한 회신</small><strong>별표가 빠지면 어디서 멈출까요?</strong></div>${btn('annex-demo','체험하기 →','flat')}</div>
 ${pre.excluded?tip('고른 계약이 그때는 공개되지 않았어요. 공개된 계약만 다시 표시해요.','warning'):''}
 ${!doc?tip('이 시점에는 열람 가능한 계약이 없어요. 확인일을 바꿔 주세요.'):''}`)}
 ${group('안건 초안과 데이터룸 자료',`<textarea rows="4" id="pr-memo" maxlength="12000" aria-label="안건 초안" placeholder="투자 조건이나 차환 계획을 적어 주세요. 같은 주제의 약정 문구와 나란히 대조해요.">${e(pre.memo)}</textarea>
 ${field('pre-in','초안과 새 첨부를 받은 날',pre.received,'date','max="'+day()+'"')}
 <label class="pr-files"><input type="file" id="pr-files" multiple accept=".html,.htm,.txt,.pdf,.docx,.xlsx,.csv,.eml"></label>
 ${text('첨부 내용은 이 탭에서만 찾아요. 계약에 대한 찬반을 제안하거나 외부로 보내지 않아요.')}
 ${pre.files.map(f=>line(f.file,(f.received<=cutoff?e(f.received)+' · '+f.lines.length+'행':'확인일 이후 제외'))).join('')}
 ${btn('pre-use','초안과 자료 대조','soft')}${btn('clear-pre','입력 비우기','flat')}`)}
 </div><div>${doc?group('재무약정과 정의',line('제출일',safeLink(doc.url,doc.filed))+
 (c?`<h3>${e(c.metric)}</h3>${line('기본 기준',e(c.limit+c.unit+' '+(c.direction==='LE'?'이하':'이상')))}<blockquote>${e(c.quote)}</blockquote>
 ${btn('look-contract',e(c.where)+' · '+c.first+'행부터 원문 보기 ↗','flat',c.first)}`:tip('한도 조항이 빠졌어요. 계약상 기준을 확정할 수 없어 해당 조항을 요청해요.','warning'))+text('예외·개정 여부와 약정 산식은 별도 확인해요. 당기 실적은 아직 대조하지 않았어요.'),pill('자료 보완 필요','amber')):''}
 ${doc?group('확인할 판단 선택',doc.groups.map(y=>`<div class="pr-flex"><label class="pr-tick"><input type="checkbox" data-topic="${y.id}" ${pre.selected.includes(y.id)?'checked':''}>${e(y.title)}</label>${btn('topic',y.count+'곳 · 첨부 '+hints(y).length+'곳 ↗','flat',y.id)}</div>`).join('')+
 `<div class="pr-controls">${btn('look-contract','계약 전체 검색','soft','1')}${btn('nav','검토자료 초안 →','primary','file')}</div>`):''}</div></div>`
}
function showTopic(k){
 const y=pre.doc.groups.find(x=>x.id===k),candidates=hints(y);
 popup(y.title,tip(y.guide||'정의·효력일·예외까지 검토한 뒤 인용하세요.')+
 y.matches.map(a=>btn('look-contract',`<small>${pre.doc.filed}　/　${a.line}–${a.end||a.line}행</small><span>${e(a.text)}</span>`,'pr-ref',a.line)).join('')+
 (!y.count?text('검색에서 찾지 못했어요. 조항이 없는지는 원문에서 확인하세요.'):'')+
 group('초안과 첨부의 관련 문장',candidates.slice(0,20).map(a=>line(a.file+' · '+a.line+'행',e(a.text))).join('')||text('현재 자료에서 해당 문장을 찾지 못했어요.')))
}
async function lookContract(pos,query=''){
 if(pre.omitted)throw Error('누락 시험에서는 계약 전체를 열지 않아요. 한도 조항을 다시 포함하세요.');
 const doc=pre.doc,c=await api('search',{id:doc.id,cutoff:pre.cutoff,pos,query,count:32});
 popup(doc.issuer+' · 계약 원문',line('제출일',safeLink(c.url,c.day))+field('q','원문 검색',query,'search','maxlength="84"')+
 `<div class="pr-controls">${btn('search-contract','검색','primary')}${btn('look-contract','이전','flat',Math.max(1,pos-32),pos<=1)}${btn('look-contract','다음','flat',Math.min(pos+32,c.total),pos+32>c.total)}</div><small>${query?'일치 '+c.hits+'행 · 최대 32행 표시':c.total+'행 · '+pos+'행부터'}</small>`+
 c.rows.map(x=>`<div class="pr-note"><small>${x.line}행</small>${text(x.text)}</div>`).join(''))
}
function preText(){
 const {doc,cutoff}=pre,c=doc.clause;
 return ['사모대출 공동투자 · 투자 전 확인 사항',doc.issuer+'　·　자료 확인일 '+cutoff,'검토자 '+S.employee+' · '+day()+' · 위원회 검토용 미확정 초안',doc.url,
 '계약 제출일 '+doc.filed+' · '+doc.accession,'',c?c.metric+' · '+c.limit+c.unit+(c.direction==='LE'?' 이하':' 이상')+'　['+c.where+' · '+c.first+'–'+c.last+'행]\n'+c.quote:'재무약정 한도 조항 미제공 · 조항과 정의 원문 요청',
 ...doc.groups.filter(x=>pre.selected.includes(x.id)).map((x,i)=>{
  const m=x.matches[0],h=hints(x)[0];
  return '\n'+(i+1)+'　'+x.title+' · 원문과 적용 범위 확인\n'+(m?m.text+'　['+doc.issuer+' · '+m.line+'–'+(m.end||m.line)+'행 · '+doc.filed+']\n'+(x.guide||''):'계약에서 조항을 찾지 못했어요. 전문과 부속 합의서를 확인하세요.')+(h?'\n자료 대조　'+h.text+'　['+h.file+' · '+h.line+'행 · '+h.received+']':'\n안건 자료에서 해당 문구 미확인')
 }),...(annex.linked(pre)?['',annex.linked(pre)]:[]),...doc.needs.map(s=>'\n요청　'+s),'','위원회 의결이나 투자 결정을 대신하지 않아요.'].join('\n')
}
function filePane(){
 if(!pre.doc)return beforePane();
 return headline(pre.doc.issuer,'위원회 검토자료 초안　/　미확정',btn('save-pre','초안 저장 ↓','soft'))+
 group('원문 근거와 요청',`<pre>${e(preText())}</pre><div class="pr-controls">${btn('nav','검토 항목 변경','','before')}${btn('continue',pre.omitted?'누락 시험 중 · 원문 복원 필요':'이 계약의 다음 측정일 검토 →','primary','',!!pre.omitted)}</div>`)
}
async function upload(files){
 savePre();if(!gate.day(pre.received)||pre.received>day())throw Error('실제 자료 수신일을 확인하세요.');
 if(files.length+pre.files.length>10)throw Error('열 개까지 한 번에 대조할 수 있어요.');
 const current=pre;
 for(const f of files){
  if(f.size>7000000)throw Error('첨부는 한 개에 7MB 이내로 선택하세요.');
  let lines;
  if(/\.html?$/i.test(f.name))lines=D().plain(await f.text()).split('\n');
  else{const out=await G.KicInput.fileRows(f,new AbortController().signal,()=>{});lines=out.rows.map(s=>s.text)}
  if(!lines?.length)throw Error('읽을 수 있는 자료가 없어요. 담당자 추가 검토로 넘겨 주세요.');
  if(current!==pre)return;
  current.files.push({file:f.name,lines,received:current.received})
 }
 render('before',true)
}

function exit(){
 ++sessionId;if(sheet.open)sheet.close();if(dlg.open)dlg.close();office.letterRefresh(row)
}
async function act(a,key){
 if(a==='close')return exit();
 if(a.startsWith('timing'))return timing.act(a,key);
 if(a==='subclose'){timing.cancel();return sheet.close()}
 if(a==='here')return host?.input.i===0&&host?.kind==='archive'?open('review','sample'):open('review',host);
 if(a==='example')return open('review','sample');
 if(a==='before')return open('before',office.select());
 if(a==='review')return open('review',host);
 if(a==='direct-report')return open('reports',host);
 if(a==='row-team')return open('team',office.current());
 if(a==='row-review')return open('review',office.current(),key);
 if(a==='due'){const [id,k]=key.split('|');return open('reports',office.runs().find(t=>t.id===id),k)}
 if(a==='nav'){if(tab==='before')savePre();if(['team','reports','review'].includes(key))await refresh64();return render(key)}
 if(a==='nrp70'){
  const selected=D().select(row,key);if(!selected||row.playback)return;
  exit();office.showContract(row,selected);
  requestAnimationFrame(()=>{const upload=$('annex58');upload?.closest('label')?.scrollIntoView({block:'center'});upload?.focus({preventScroll:true})});return
 }
 if(a==='contract'){exit();office.showContract(row,v);return}
 if(a==='old'){exit();return office.demo()}
 if(a==='cite')return inspect(key);
 if(a==='read')return mark(key);
 if(a==='opinions')return opinions();
 if(a==='history')return timeline();
 if(a==='lookup')return lookup();
 if(a==='source-prev'||a==='source-next'){
  const n=$('pr-find');n.dataset.page=+(n.dataset.page||0)+(a==='source-next'?1:-1);displaySources();return n.scrollIntoView({block:'center'})
 }
 if(a==='annual')return annual(key);
 if(a==='annual-query')return annual(key,fieldValue('annual-q'));
 if(a==='annual-next'||a==='annual-prev')return annual(key,fieldValue('annual-q'),Math.max(0,+$('pr-at').dataset.pos+(a==='annual-next'?24:-24)));
 if(a==='draft'){await refresh64();return requestDraft()}
 if(a==='plan')return plan();
 if(a==='save-plan')return savePlan();
 if(a==='seal')return savePlan(true,key);
 if(a==='keep-seal')return download('점검조건_'+row.report.meta.period+'.json',JSON.stringify({author:'GPT-6 Codex',history:C.list(row,v)},null,2),'application/json');
 if(a==='check-terms'){
  if(!b.inspection||b.inspection.signature!==key)throw Error('기준이 달라졌어요. 안건을 다시 확인하세요.');
  return popup('봉인한 조건과 근거 대조',tip(b.inspection.condition)+text(b.inspection.why)+field('checked-seal','대조한 원문 위치와 후속 조치','','text','maxlength="260"')+text('확인한 내용을 기록해도 미제출 서류나 한도 이탈이 해소되지 않아요.')+btn('check-seal-save','대조 내역 기록','primary',key))
 }
 if(a==='check-seal-save'){
  const proof=fieldValue('checked-seal');
  if(proof.length<5||b.inspection?.signature!==key)throw Error('현재 적용한 조건을 대조한 근거를 적어 주세요.');
  b.inspection.checked=proof;changed('봉인 조건 대조',b.inspection.version+'판 · '+proof);return render('reports',true)
 }
 if(a==='trigger'){
  const x=b.trigger,hit=x&&sourceData().find(y=>y.id===x.id);
  if(!hit)throw Error('해당 문서가 변경됐어요. 새 검토를 확인하세요.');
  return popup('점검 문구와 적용 범위',tip(x.condition||x.needle)+text(hit.file+' · '+x.id)+text(hit.text)+field('event-note','검토한 내용과 원문 근거','','text','maxlength="220"')+btn('trigger-save','문구 대조 기록','primary',x.key))
 }
 if(a==='trigger-save'){
  checkWatch();const note=fieldValue('event-note');
  if(note.length<4||b.trigger?.key!==key)throw Error('현재 원문을 확인하고 적용 범위를 남겨 주세요.');
  b.trigger.checked=note;changed('점검 문구 대조',b.trigger.id+' · '+note);return render('reports',true)
 }
 if(a==='event')return popup('요청과 회신 기록',tip('실제 보낸 요청의 날짜와 증빙을 남겨 주세요. 이 화면에서 요청을 발송하지 않아요.')+
 b.notices.map(y=>line(y.date,e(y.ref))).join('')+field('sent','요청한 날',day(),'date','max="'+day()+'"')+field('proof','요청 번호 또는 회신 원문 위치','','text','maxlength="90"')+
 btn('miss','미수신으로 기록','soft')+btn('arrived','회신 수신 기록',''));
 if(a==='miss'||a==='arrived'){
  const date=fieldValue('sent'),ref=fieldValue('proof');
  if(!gate.day(date)||date>day()||date<row.report.meta.period||ref.length<2)throw Error('측정일 이후의 요청 날짜와 원문 위치를 입력하세요.');
  if(a==='miss'&&b.notices.some(y=>y.ref===ref))throw Error('같은 요청은 한 번만 기록해요.');
  if(a==='miss'){if(b.answered)b.notices=[];b.notices.push({date,ref});b.answered=false}
  else b.answered=true;
  changed(a==='miss'?'미수신 기록':'회신 수신 · 원문 대조 필요',date+' · '+ref);return render('reports',true)
 }
 if(a==='escalate')return popup('담당자 추가 검토',field('reason','해석이 갈리거나 범위를 벗어난 이유',b.escalate||'','text','maxlength="250"')+btn('escalate-save','추가 검토로 남기기','primary')+btn('escalate-clear','사유 해소','flat','',!b.escalate));
 if(a==='escalate-save'||a==='escalate-clear'){
  const s=fieldValue('reason');if(s.length<4)throw Error('확인한 사유를 입력하세요.');
  b.escalate=a==='escalate-save'?s:'';b.confirmed=false;changed(b.escalate?'추가 검토':'추가 검토 사유 해소',s);return render('reports')
 }
 if(a==='attest')return attest();
 if(a==='withdraw-confirm'){b.confirmed=false;changed('운용역 확인 철회');return render('reports')}
 if(a==='confirm'){
  if(!W.proofReady(row,v)||!$('pr-human').checked||['ledger','signproof','amend'].some(k=>fieldValue(k).length<4))throw Error('원장·서명·효력의 확인 위치를 적고 대조 여부를 확인하세요.');
  b.attestation={ref:fieldValue('ledger'),signature:fieldValue('signproof'),amendments:fieldValue('amend'),by:S.employee,at:new Date().toISOString()};
  b.confirmed=true;changed('운용역 대조 완료',W.status(row,v).label);return render('reports')
 }
 if(a==='evaluate')return evaluation();
 if(a==='score')return score();
 if(a==='save-letter'||a==='download-letter'){
  const auto=generated(),raw=fieldValue('letter');
  if(!raw||!auto)throw Error('현재 근거에 맞는 요청서가 없어요.');
  if(!G.KicDue.check($('pr-letter'),a==='save-letter'?'save':true))return;
  if(a==='download-letter'){download('자료요청서_'+row.report.meta.period+'.txt',raw);changed('요청서 내려받기','미발송');return}
  if(v){v.edited=raw!==auto;v.draft=v.edited?raw:'';v.basedOn=auto}
  else if(office.letter(row))office.saveLetter(row,raw);
  else b.edits={draft:raw!==auto?raw:'',base:auto};
  KicHistory66.save('pr-letter',row,v,auto,raw);
  changed('요청서 초안 저장',auto===raw?'원문 유지':'운용역 수정본');render(tab,true);return toast('초안만 저장했어요. 메일은 보내지 않았어요.')
 }
 if(a==='download-internal')return download('통지초안_'+row.report.meta.period+'.txt',internal(W.status(row,v)));
 if(a==='export')return exportReport();
 if(a==='test')return runRule();
 if(a==='apply')return applyRule();
 if(a==='undo'){b.corrected=null;b.test=null;changed('문안 교정 해제');return render('review')}
 if(a==='stress')return costRule();
 if(a==='approve-cost'){
  const t=b.costTrial;
  if(!t||t.passed!==t.n||t.rule.key!==W.scope(row,v)||!W.trial(t.rule,{...b.adjustment,period:W.nextQuarter(t.rule.period)}).every(x=>x.ok))throw Error('반례 시험을 먼저 마쳐 주세요.');
  if(!G.KicMonitor.fixed(row,v)||live(row)&&!await gate.refresh(live(row))||v&&D().status(row,v).unsafe)throw Error('현재 유효한 원문과 배정을 확인하세요.');
  b.costPolicy={...t.rule,at:new Date().toISOString(),employee:S.employee,version:live(row)?.placement?.version||'local'};
  corrections.set(t.rule.key,b.costPolicy);changed('다음 기간 참고 계산 승인',t.rule.label);return render('rules',true)
 }
 if(a==='undo-cost'){
  const key=W.scope(row,v);
  for(const r of office.runs())for(const [loan,p] of Object.entries((r.book||r).practice61||{})){
   if(p.costPolicy?.key!==key||!p.costPolicy.approved)continue;
   const l=r.book?.loans?.find(x=>x.id===loan);
   p.costPolicy.approved=false;p.costPolicy.at=new Date().toISOString();p.costTrial=null;
   if(r!==row){W.record(r,l,'참고 계산 해제',row.report.meta.period);if(r.book)await office.follow().remember(r)}
  }
  corrections.delete(key);b.costTrial=null;changed('참고 계산 해제');return render('rules',true)
 }
 if(a==='ref-exam')return referenceTable();
 if(a==='ref-save'&&refTable)return download('세공급사_참고시험.json',JSON.stringify(refTable,null,2),'application/json');
 if(a==='mine66'&&mine66())return G.KicTrial(null,mine66());
 if(a==='growth')return G.KicTrial();
 if(a==='delegate')return delegate64(key);
 if(a==='exam')return showExam();
 if(a==='exam-switch')return showExam(exam.index,key);
 if(a==='next-exam')return showExam((+key+1)%48,exam.stage);
 if(a==='confirm-exam'){
  const kind=fieldValue('exam-mark');
  if(!reviewReason[kind])throw Error('검토 결과를 선택하세요.');
  await api('mark-paper',{kind,stage:exam.stage,index:exam.index,id:key,hash:exam.hash,paper:exam.paper.paper});
  return showExam(exam.index,exam.stage)
 }
 if(a==='paper')return paperReview();
 if(a==='paper-save')return download('공개시험_검토기록.json',JSON.stringify({author:'GPT-6 Codex',scope:'공개 시험지 검토 기록',data:await api('paper')},null,2),'application/json');
 if(a==='exam-jump'){const [part,i]=key.split('|');return showExam(+i,part)}
 if(a==='paper-next'){
  const x=await api('paper');
  for(const stage of ['entry','transfer']){
   const index=x.source.stages[stage].items.findIndex(id=>x.decisions[stage+'-'+id]?.kind!=='ok');
   if(index!==-1)return showExam(index,stage)
  }
  return paperReview(x)
 }
 if(a==='paper-final')return paperReview(await api('mark-paper',{kind:'final',paper:key,criteria:$('pr-check-policy').checked,matrix:$('pr-check-plan').checked}));
 if(a==='annex-demo'||a==='annex-start'){
  savePre();if(a==='annex-start'&&(fieldValue('case')!==pre.doc?.id||fieldValue('as')!==pre.cutoff||$('pr-missing').checked))throw Error('확인일과 계약을 먼저 반영하세요.');
  return annex.start(pre,a==='annex-demo')
 }
 if(a.startsWith('ax-'))return annex.act(a,key);
 if(a==='update-pre'){
  savePre();const id=fieldValue('case'),at=fieldValue('as'),omit=$('pr-missing').checked;
  if(!gate.day(at)||at>day())throw Error('오늘까지의 확인일을 선택하세요.');
  await loadPre(id,at,omit);return render('before')
 }
 if(a==='pre-use'){savePre();if(!gate.day(pre.received)||pre.received>day())throw Error('수신일을 확인하세요.');render('before',true);return toast(pre.received>pre.cutoff?'나중에 받은 자료는 제외했어요.':'관련 문장 후보를 대조했어요. 항목 옆의 수를 누르면 원문이 열려요.')}
 if(a==='clear-pre'){pre.files=[];pre.memo='';return render('before',true)}
 if(a==='topic'){savePre();return showTopic(key)}
 if(a==='look-contract')return lookContract(+key);
 if(a==='search-contract')return lookContract(1,fieldValue('q'));
 if(a==='save-pre')return download('위원회_검토초안_'+pre.doc.id+'.txt',preText());
 if(a==='continue'){
  const c=pre.doc.clause,d=pre.doc;
  if(pre.omitted||!c)throw Error('누락 시험을 끝내고 계약 원문을 복원하세요.');
  const titles=d.groups.filter(y=>pre.selected.includes(y.id)).map(y=>y.title);
  const question='공동투자 계약 '+d.item+'의 적용 기간과 다음 측정일의 산출 근거를 확인해 주세요.';
  exit();office.prepare(3,{name:d.issuer,unit:c.unit||'배',query:question,as61:day(),useDevice:true,pre61:{id:d.id,issuer:d.issuer,at:pre.cutoff,ref:d.item,hash:d.hash,chosen:pre.selected,titles,url:d.url,accession:d.accession,question}});return
 }
}
function init(o){
 office=o;
 dlg=document.createElement('dialog');dlg.id='pr-dialog';dlg.className='practice';dlg.setAttribute('aria-label','심의관 검토 작업');
 sheet=document.createElement('dialog');sheet.id='pr-sheet';sheet.className='practice';sheet.setAttribute('aria-labelledby','pr-subtitle');
 document.body.append(dlg,sheet);sheet.addEventListener('cancel',timing.cancel);
 document.addEventListener('click',async ev=>{
  const target=ev.target.closest?.('button[data-pr]');if(!target)return;
  ev.preventDefault();ev.stopPropagation();
  const a=target.dataset.pr;
  if(pending&&a!=='close'&&a!=='subclose')return;
  pending=true;
  try{await act(a,target.dataset.key)}catch(err){toast(err.message)}finally{pending=false}
 },true);
 document.addEventListener('change',async ev=>{
  const t=ev.target;
  if(!dlg.open||!t.id?.startsWith('pr-'))return;
  try{
   if(t.id==='pr-ax-file')return await annex.file(t);
   if(t.id==='pr-contract'){v=fullCandidate(row,t.value);D().select(row,v.id);b=W.stamp(row,v);await refresh64();render(tab)}
   if(t.id==='pr-8k'){
    b.include=t.checked;if(!b.include){b.corrected=null;b.test=null;b.seenDraft=false}
    changed('8-K '+(b.include?'포함':'제외'),b.include?'상환 사실 대조 가능':'상환 요청 복원 · 이전 교정 해제');render('review',true)
   }
   if(t.id==='pr-exam')await showExam(+t.value,t.dataset.stage);
   if(t.id==='pr-files')await upload(Array.from(t.files));
   if(t.id==='pr-case'){savePre();await loadPre(t.value,pre.cutoff,pre.omitted);render('before',true)}
  }catch(err){toast(err.message)}
 });
 dlg.addEventListener('input',ev=>{if(ev.target.id==='pr-find'){ev.target.dataset.page=0;displaySources()}});
 dlg.addEventListener('cancel',ev=>{ev.preventDefault();exit()});
 G.addEventListener('kic-stop',()=>{exit();corrections.clear();states.clear()})
}
G.KicPractice={signed64:r=>!!snapshots64.get(W.stamp(r,null))?.signed,applied64,init,preLink,mount,dates,belt,open,phrase};
})(window);

// GPT-6 Codex · 한 안건의 수치, 검토 기록과 실제 요청 문구
(()=>{
'use strict';
const icons={
book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
play:'M7 4L20 12L7 20Z',down:'M3 6L10 13L14 9L22 17M15 17H22V10',
switch:'M3 8H21L17 4M21 16H3L7 20',up:'M5 19L19 5M7 5H19V17',chev:'M9 5L16 12L9 19',
file:'M5 2H14L20 8V22H5ZM14 2V8H20M9 12H16M9 16H14',
arrow:'M3 12H21M14 5L21 12L14 19',add:'M5 12H19M12 5V19',
focus:'M3 8V4H7M17 4H21V8M21 16V20H17M7 20H3V16M8 12H16',
shield:'M12 2L21 6V11Q21 18 12 22Q3 18 3 11V6L12 2ZM12 8V13M12 16V16.3',
close:'M5 5L19 19M5 19L19 5'};
function svg(i){return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'}

const curve=hits=>`<svg viewBox="0 0 488 197" class="curve" role="img" aria-label="2024년 6월부터 2025년 3월까지 분기말 공시 비율은 3.74배에서 4.23배로 상승했고 기본 한도는 5배에서 4.25배로 하락했습니다.">
<defs>
<linearGradient id="cvspace" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#234897" stop-opacity="0.2"/><stop offset=".85" stop-color="#4188f6" stop-opacity=".36"/><stop offset="1" stop-color="#72dcff" stop-opacity=".45"/></linearGradient>
<linearGradient id="cvsea" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#13deff" stop-opacity=".26"/><stop offset="1" stop-color="#008cff" stop-opacity="0"/></linearGradient>
<pattern id="cvlines" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><path d="M0 0V6" stroke="#81bcff" stroke-opacity=".32" stroke-width="1.5"/></pattern>
<path id="cvarea" d="M28 28H264V103H373L258 122L143 141L28 154Z"/>
<filter id="cvshine" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
</defs>
<g stroke="#88b5ef" opacity=".18"><path d="M28 12V168M143 12V168M258 12V168M373 12V168" stroke-dasharray="3 4"/><path d="M8 53H380M8 78H380M8 103H380M8 128H380M8 153H380" opacity=".54"/></g>
<use href="#cvarea" fill="url(#cvspace)"/><use href="#cvarea" fill="url(#cvlines)"/>
<path d="M28 154L143 141L258 122L373 105V171H28Z" fill="url(#cvsea)"/>
<g fill="none" stroke-width="2.3"><path d="M28 28H264V103H373" stroke="#ffc37a" stroke-linejoin="round"/><path d="M28 154L143 141L258 122L373 105" stroke="#4de4ff"/></g>
<g fill="#ffc686"><circle cx="28" cy="28" r="3.5"/><circle cx="143" cy="28" r="3.5"/><circle cx="258" cy="28" r="3.5"/><text x="28" y="17">5.00</text></g>
<g fill="#75efff"><circle cx="28" cy="154" r="3.5"/><circle cx="143" cy="141" r="3.5"/><circle cx="258" cy="122" r="3.5"/><text x="28" y="142">3.74</text><text x="143" y="129">3.87</text><text x="258" y="145">4.06</text></g>
<g transform="translate(373,104)"><circle r="17" fill="#5ddfff" filter="url(#cvshine)" opacity=".35"/><circle r="12" fill="none" stroke="#abf6ff" opacity=".6"/><circle r="5" fill="white"/><path d="M6 -6L26 -32H40M6 6L26 32H40" stroke="#ffcc8f" fill="none"/><path d="M6 6L26 32H40" stroke="#6ee7fa" fill="none"/></g>
<g class="s-end"><text tabindex="0" role="button" data-s="sources" data-id="H5" x="419" y="52" fill="#ffcd8a">기본 한도<tspan x="419" y="76">4.25×</tspan></text><text tabindex="0" role="button" data-id="H1" data-s="sources" x="419" y="118" fill="#75efff">공시 비율<tspan x="419" y="142">4.23×</tspan></text></g>
<g class="months"><text x="28" y="190">24.06</text><text x="143" y="190">24.09</text><text x="258" y="190">24.12</text><text x="373" y="190" fill="#fff">25.03</text></g>
<g class="quarters">${hits}</g>
</svg>`;
const esc=x=>String(x??'').replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
const tag=k=>'<b>'+svg(k)+'</b>';
const btn=(k,what,id='',cls='')=>'<button type="button" data-s="'+k+'" data-id="'+esc(id)+'" class="'+cls+'">'+what+'</button>';
const coil=i=>'<svg viewBox="-24 -24 48 48" aria-hidden="true">'+Array.from({length:20},(_,j)=>'<ellipse rx="21" ry="'+(i?10:12)+'" cx="'+i+'" transform="rotate('+j*9+')" stroke="'+(j%6===0?'white':i?'#b18aff':'#39defc')+'" stroke-width=".9" opacity=".85" fill="none"/>').join('')+'</svg>';
const short=(x,n=168)=>x.length<=n?x:x.slice(0,n).trim()+'…';
const src=(id,caption=id)=>id?btn('sources',esc(caption)+tag('up'),id):'';
const mark=(s,key)=>key&&s.includes(key)?esc(s).replace(esc(key),'<mark>'+esc(key)+'</mark>'):esc(s);
const trigger=(el,phase)=>el.dataset.step=String(phase);
function trend(r){
 const match=k=>r.rows.some(p=>p.id===k&&p.text===KicFilings.passages.find(z=>z.id===k)?.text);
 return r.meta.period==='2025-03-31'&&r.a===4.23&&r.l===4.25&&r.unit==='배'&&['H1','H2','H5','H9','H10','H11'].every(match)&&KicReview.quarterMargins(r.rows);
}
function numbers(r,p,history,reason){
 if(history){
  const hits=['H9','H10','H11','H1'].map((id,i)=>'<rect tabindex="0" role="button" aria-label="'+['2024년 6월','2024년 9월','2024년 12월','2025년 3월'][i]+' 공시 열기" data-s="sources" data-id="'+id+'" x="'+(i*115)+'" width="90" height="195"/>').join('');
  return '<div class="big53"><div class="legend53">기본 한도까지 남은 여유</div><div class="gap53">0.02<em>×</em></div><div class="swing">'+tag('down')+'전 분기 대비 0.92× 감소</div><div class="split">비율 +0.17×　·　한도 −0.75×</div></div><div class="plot53">'+curve(hits)+'</div>'
 }
 if(!p?.ready&&r.filing){
  const f=r.filing,proof=r.device.result.steps[2].answer;
  if(f.paymentRisk)return '<div class="no-chart"><span>공시 기준 · 별도 채권</span><h3>이자 미납 확인 필요</h3><div class="fig56">'+src(f.paymentRisk.id,f.paymentRisk.id+' 납부 유예 조항')+'</div></div>';
  const vals=[f.actual&&src(proof.reported,'공시 '+(f.chronology?.approximate?'약 ':'')+f.actual+'배'),f.cap?src(proof.limit,'상한 후보 '+f.cap+'배'):f.chronology?.limitCandidate&&src(f.chronology.events[0].id,'위반 당시 상한 '+f.chronology.limitCandidate+'배')].filter(Boolean).join('');
  return '<div class="no-chart"><span>수치 비교 보류</span><h3>'+esc(reason)+'</h3>'+(vals?'<div class="fig56">'+vals+'</div>':'<p>같은 조건의 수치가 확인될 때까지 비교하지 않습니다.</p>')+'</div>'
 }
 if(!p?.ready)return '<div class="no-chart"><span>수치 비교 보류</span><h3>'+esc(reason)+'</h3><p>근거가 확인될 때까지 비율을 비교하지 않습니다.</p></div>';
 const borrower=r.filing&&r.device.result.steps[2].answer.entity;
 const scope=r.rows.find(t=>t.publicSource&&/total debt of the operating partnership/i.test(t.text));
 return '<div class="single53">'+(borrower?'<span class="scope53">'+esc(short(borrower,38))+' 기준</span>':scope?'<span class="scope53">운영 파트너십 기준　'+src(scope.id)+'</span>':'')+'<span>'+({above:'약정 한도 초과',at:'약정 한도 도달',below:'기재된 한도까지 남은 여유'})[p.relation]+'</span><strong>'+esc(p.delta)+'</strong>'+KicCompare.distance(p,(key,label,row,val)=>btn('sources',label+' <b>'+esc(val)+'</b>'+tag('up'),row.id,'source67 '+key))+'</div>'
}
function voice(i,label,line,id){
 return '<div class="voice53 '+(i?'other53':'')+'"><div class="orb53">'+coil(i)+'</div><div><strong>'+label+'</strong>'+src(id)+'<p>'+esc(line).replace(/([요다][.?!]) /g,'$1<br>')+'</p></div></div>'
}
function mount(root,entry,{archive=false,open,edited=false}){
 const r=entry.report,d=r.device,rows=r.rows,find=id=>rows.find(p=>p.id===id),D=KicDevice;
 const fail=!archive&&(r.withdrawn||entry.watch?.replacedBy||r.replyHold||r.flags[0]||d.disputed&&d.message||!r.filing&&d.result.steps.some(s=>s.concern)&&d.message);
 const p=archive?null:KicCompare.check(r),history=!fail&&trend(r);
 const a=!fail&&!edited&&d?.applied;
 const steps=archive?[]:d.result.steps;
 const note=x=>x?.concern||D.concern(r,x?.answer.note)||x?.answer.note||'원문과 요청할 자료를 확인해 주십시오.';
 const hain=history&&(archive||a?.issue==='exception');
 const nov=!fail&&r.caseId===1&&find('N3')&&a?.issue==='signature';
 const boyd=!fail&&r.caseId===2&&find('B4');
 const need=!!(fail||!archive&&!p?.ready&&!boyd);
 const loans=!r.withdrawn&&!entry.watch?.replacedBy&&(r.filing?.facilities||(r.filing?.quotedOnly?[r.filing.single]:null));
 const focus68=loans&&KicDocket.focused(entry);
 const prior68=focus68?entry.book.loans.indexOf(focus68):-1;
 let selectedLoan=prior68>=0?prior68:KicDocket.closest68(loans);
 if(loans)entry.lastMetric69=selectedLoan;
 if(entry.book?.loans?.[selectedLoan]&&loans)entry.selectedLoan=entry.book.loans[selectedLoan].id;
 const follow=need?(r.filing?.chronology||r.filing?.scopeReview||r.filing?.recheck?.answer):null;
 const dissent=follow&&!r.filing?.chronology&&r.filing.condition!=='unresolved'&&r.filing.condition!==follow.condition;
 const units=need&&r.filing?.unitCheck;
 const moment={prior:'이전',current:'당기',later:'이후'};
 const reason=String(fail||p?.reason||r.firstIssue||'적용 근거를 확인해 주십시오.');
 const chosen=a&&r.items.find(x=>x.what===a.after);
 const item=chosen||(archive&&r.items.find(t=>t.what.includes('한도 상향')))||r.items[0];
 const idx=r.items.indexOf(item)+1;
 const line=idx?r.draft.split('\n').find(x=>x.startsWith(idx+'. '))?.slice(String(idx).length+2)||'':'';
 const previousItem=archive&&item&&r.changes.find(x=>x.after===item.what);
 const phrase=previousItem?line:chosen&&line.includes('together with '+a.phrase)?'together with '+a.phrase:'';
 const changed=!!phrase&&!edited&&!fail;
 const candidate=r.filing?(p?.a?.id||r.filing.focus?.id||r.direct.refs[0]||r.filing.risks[0]?.id):hain?'H5':nov?'N3':boyd?'B3':fail?rows.find(x=>x.id!==rows[0].id&&/waived|not required|조건부/.test(x.text))?.id||p?.l?.id||p?.a?.id:a?.issue==='figures'?p?.a?.id:p?.l?.id||p?.a?.id;
 const row=find(candidate)||rows.find(z=>!z.quarantined&&z.id!=='U1')||rows[0];
 const basis=!!(row&&!row.quarantined),issue=archive?'심의관 상호 검증':d.matched?'상호 검증':'근거 재확인';
 const explain=follow?short(follow.facility==='NA'?follow.entity:follow.facility,64):r.filing?(fail?reason:r.general):fail?reason:hain?'변경약정 제1.2조에 따라 종료일을 확인합니다.':nov?'약정에서 지정한 임원의 서명이 필요합니다.':boyd?'비용 분류와 실제 가산액을 확인해야 합니다.':p?.ready?'보고 비율과 약정 한도는 기재값 기준입니다.':reason;
 const source=basis?row.text:'검토할 원문을 확인해 주십시오.';
 const relief=!!(hain&&KicReview.context71(row));
 const key=relief?'shall not have the ability to elect':r.filing?.focus?.quote||(r.filing?(p?.ready?(source.match(/\d+(?:\.\d+)?/g)||[]).find(v=>Number(v)===r.a):source.match(/no testing.{0,85}|not required to test.{0,56}|waiv(?:er|ed).{0,48}|(?:leverage ratio|covenant).{0,45}/i)?.[0]):hain?'the Company may elect to increase':nov?'duly executed by a Responsible Officer':boyd?'Pre-Opening Expenses':r.claims?.find(x=>x.id===row?.id)?.quote);
 const cut=key&&source.includes(key)?Math.max(0,source.indexOf(key)-(r.filing?.focus?8:60)):0;
 const quote=relief?'… '+KicReview.relief71.restriction.slice(KicReview.relief71.restriction.indexOf('the Company shall'),KicReview.relief71.restriction.indexOf(' in connection'))+' …':hain?'… '+source.slice(source.indexOf('after the consummation'),source.indexOf(' to (i)'))+' …':(cut?'… ':'')+short(source.slice(cut),175);
 const headline=r.filing?.scopeReview?'당기 면제와 이자 미납을 따로 확인합니다':units?'대출 잔액과 약정 EBITDA 단위 대조':follow?(dissent?'두 심의관과 재검토 의견이 다릅니다':'적용 시점 재검토 · '+follow.label):r.filing&&!edited?(need?'적용 조건과 근거를 먼저 확인합니다':r.heading+' · 증빙 확인 필요'):edited?'수정 중인 요청서를 그대로 두었습니다':need?'근거를 보완한 뒤 다시 검토합니다':changed?(archive?'상향 제한이 끝난 경우에만 인수 자료를 요청합니다':hain?'통지서 사본도 요청하도록 초안을 수정했습니다':nov?'서명자의 권한을 확인할 근거도 요청합니다':'요청서 '+idx+'번에 확인할 자료를 추가했습니다'):'기존 요청서를 유지했습니다';
 const counter=r.filing?.scopeReview?'당기 면제 근거가 있습니다. 먼저 위반했다고 볼 근거는 확인되지 않습니다.':r.filing?note(steps[3]):archive?'공시 비율은 기본 한도보다 0.02× 낮습니다. 실제 적용 한도도 같습니까?':hain&&steps[1].answer.issue==='exception'?'공시 비율은 기본 한도 안에 있습니다. 회사가 한도 상향을 선택했는지도 확인했습니까?':note(steps[1]);
 const terms=r.filing?.paymentRisk?'미납 이자가 있습니다. 유예 기간 안에 납부했는지 확인해야 합니다.':archive?'완화기간과 직후 두 분기는 상향이 제한됩니다. 종료일을 먼저 확인합니다.':hain&&steps[2].answer.issue==='exception'&&steps[2].assessment==='unresolved'?'완화기간 종료일과 이후 두 회계분기를 확인해야 합니다. 선택 여부는 미확인입니다.':note(steps[2]);
 const localRisk=r.filing?.risks.find(x=>!r.filing.scan?.separate?.some(t=>t.refs.includes(x.id)&&!r.filing.single?.refs?.includes(x.id)));
 const warning=r.filing?.paymentRisk?'공시 이후의 납부 내역과 추가 통지를 확인합니다.':units?'금액을 환산해도 차입 범위가 일치하는지 따로 확인해야 합니다.':follow?'재검토 의견으로는 한도를 확정하지 않습니다. 원문을 확인한 뒤 판단합니다.':r.filing?short(localRisk?'위험 신호 후보 · '+localRisk.text:r.firstIssue,94):need?short(reason,100):row?.publicSource?'공시 발췌 기준입니다. 전체 공시와 서명된 약정에서 산식과 적용 조건을 확인합니다.':hain||history?'비율 검산에는 서명된 준수확인서와 산출표가 필요합니다.':boyd?'공시한 비용만으로는 실제 가산액을 확인할 수 없습니다.':nov?'서명자의 권한과 비율 산식을 확인해야 합니다.':r.firstIssue||'원문과 산출표를 확인해 주십시오.';
 const assessment=steps[2]?.assessment;
 const verified=r.filing?.paymentRisk?'당기 검사와 별개로 납부 여부를 확인합니다.':r.filing?short(r.filing.calc?r.general:r.filing.change,75):archive||hain||nov||boyd?'':assessment==='unresolved'?'요청한 증빙을 이 자료에서 모두 확인하지 못했습니다.':assessment==='contradicted'?'첫 의견과 원문이 달라 반영을 보류했습니다.':assessment==='supported'?'상대 의견을 뒷받침하는 문단을 확인했습니다.':'';
 const exchange='<svg class="signal" viewBox="0 0 26 52" aria-hidden="true"><path d="M8 1 Q-1 26 17 51" stroke="#78e9ff"/><path d="M18 51 Q27 26 9 1" stroke="#c4abff"/></svg>';
 root.className='sheet53'+(archive?' saved':'');
 root.innerHTML=`<article class="page53">
 <div class="bar53"><div><strong id="${archive?'saved-heading':'rc-title'}">${archive?'AI 심의관 논의':esc(r.meta.name)}</strong><span class="alert53">판단 보류</span><span>${archive?'공시·약정 발췌 · 저장 기록과 보충 대조':esc(r.meta.period)+'　·　Claude 검토'}</span></div>
 <div class="actions53">${btn(entry.book?.loans?.length?'follow':need?'amend':'draft',entry.book?.loans?.length?'요청과 회신':need?'보완 자료 등록':'초안 검토 →','','mobile53')}${archive?btn('classic','한도 모의 계산') : ''}${btn('play',tag('play')+'검토 재생','','replay')}${archive?'':'<button type="button" data-rc="fold">접기　−</button>'}</div></div>
 <section class="night"><div class="numbers">${numbers(r,p,history,reason)}</div>
 <div class="dialogue"><div class="eyebrow">${tag('switch')}${issue}<span class="spacer"></span>${btn('agents','검토 기록'+tag('chev'))}</div>
 <div class="pair53">${voice(0,archive?'수치 심의관':'수치 심의관',counter,history?'H1':p?.a?.id)}${exchange}${voice(1,archive?'약정 심의관':'약정 심의관',terms,hain?'H5':nov?'N3':p?.l?.id)}</div>${verified?'<span class="verify-note"><strong>대조 결과</strong>　'+esc(verified)+'</span>':''}</div></section>
 <section class="compare53"><div class="sub53"><h2 aria-live="polite"></h2><div class="tabs53">${btn('ko','국문 요약')}${btn('en','원문')}</div></div>
 <div class="spread53"><div class="paper53 left53"><div class="caption53">${tag('book')}${hain||nov||boyd?'대출 약정':'검토 근거'} <span>${esc(relief?'§ 7.11(b) 단서 (B)':row?.where)}</span>${basis?src(row.id):''}</div><div class="excerpt53"></div><div class="annotation53">${tag('focus')}${esc(short(explain,80))}</div></div>
 <div class="bridge53">${tag('arrow')}</div><div class="paper53 right53"><div class="caption53">${tag('file')}${follow?'다음 확인 사항':entry.book?.loans.length?'요청할 자료':'자료 요청서'} <span>${follow?'요청서 반영 보류':entry.book?.loans.length?'계약별 확인':edited?'수정본':idx&&!need?idx+'번 항목':'검토 결과'}</span>${changed?btn('diff','변경 전 보기'):''}</div><div class="excerpt53"></div><div class="annotation53"></div></div></div></section>
 <footer id="foot53"><div class="lock53">${tag('shield')}</div><div><strong>최종 판단 보류</strong><span>${esc(warning)}</span></div><div class="spacer"></div>
 <div class="end53" id="${archive?'saved-actions':'end-actions'}">${archive?'':btn('review','전체 결과')+'<button type="button" data-rc="sources" data-id="'+esc(row?.id||'')+'">근거 확인</button>'}${entry.book?.loans?.length&&!r.withdrawn&&!entry.watch?.replacedBy?btn('follow','계약별 요청과 회신'+tag('arrow'),'','hand'):btn(need?'amend':'draft',(need?'보완 자료 등록':edited?'수정본 확인':'요청서 초안 검토')+tag('arrow'),'','hand')}</div></footer></article>`;
 const q=s=>root.querySelector(s);
 let selected=follow?.events.find(e=>e.when==='current');
 let ko=!!loans||!!follow,before=false,timer=0,step=3;
 function render(){
  trigger(root,step);if(q('.verify-note'))q('.verify-note').hidden=step===0;
  q('.sub53 h2').textContent=step===0?'두 심의관이 각자 원문을 확인했습니다':step===1?'서로의 의견을 근거와 대조했습니다':before?'변경 전 요청서와 검토 근거':headline;
  q('.spread53').classList.toggle('ko',ko);
  q('[data-s=ko]').setAttribute('aria-pressed',ko);q('[data-s=en]').setAttribute('aria-pressed',!ko);
  q('.left53 .excerpt53').innerHTML=ko?esc(hain?'완화기간과 종료 직후 온전한 두 회계분기에는 인수에 따른 한도 상향을 선택할 수 없습니다.':nov?'회사가 제출한 분기보고서와 책임 임원이 서명한 준수확인서를 요구합니다.':boyd?'자본 프로젝트와 관련한 개장 전 비용의 정의를 확인합니다.':p?.ready?'보고 비율 '+p.amount+' · 기준 한도 '+p.bound:short(reason,140)):mark(quote,key);
  if(changed)q('[data-s=diff]').textContent=before?'변경 후 보기':'변경 전 보기';
  const en=before&&previousItem?.beforeEn?previousItem.beforeEn[0].toUpperCase()+previousItem.beforeEn.slice(1).replace(/[.]$/,'')+'.':before&&changed?line.replace(', '+phrase,''):line;
  const itemKo=archive?(before?previousItem?.before:item?.what):before&&a?a.before:item?.what;
  q('.right53 .excerpt53').innerHTML=edited?'작성한 문안은 수정본에서 확인합니다.':need?'근거가 확인되기 전에는 새 요청을 자동으로 반영하지 않습니다.':archive&&before&&(ko?!previousItem?.before:!previousItem?.beforeEn)?'이전 문안을 확인할 수 없습니다.':ko?mark(itemKo||'',changed&&!before?(archive?itemKo:a.detail):''):mark(en||item?.what||'요청 항목을 확인합니다.',changed&&!before?phrase:'');
  q('.right53 .annotation53').innerHTML=edited?'운용역이 고친 문안을 우선합니다.':need?'원문과 적용 조건을 먼저 확인합니다.':!changed?esc(short(d?.message||'추가 문구가 없습니다.',78)):before?(relief?'제한 기간을 확인하는 기본 요청입니다.':'상호 검증 전 초안입니다.'):tag('add')+esc(archive?'제한이 풀린 경우에만 인수 예외를 확인합니다.':hain?'상향을 선택한 경우에만 통지서 사본을 요청합니다.':a.detail);
  if(entry.book?.loans.length&&!loans&&!units&&!follow&&step===3){
   const loan=entry.book.loans[selectedLoan],pending=KicDocket.status(entry,loan).open;
   q('.right53 .excerpt53').textContent=loan.edited?'운용역이 수정한 문안이 있습니다.':pending.length?pending.slice(0,2).map(k=>KicDocket.names[k]).join(' · '):'남은 자료 요청이 없습니다.';
   q('.right53 .annotation53').textContent='미결 요청 '+pending.length+'건 · '+(loan.due?'회신 기한 '+loan.due:'계약별 요청과 회신에서 확인합니다.')
  }
  if(units&&step===3){
   const amt=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:5});
   q('.left53 .caption53').innerHTML=tag('book')+'대출 잔액과 약정 EBITDA'+src(units.rows[0])+src(units.rows.at(-2));
   q('.left53 .excerpt53').textContent=ko?'대출 잔액과 약정 EBITDA를 천 달러 단위로 맞췄습니다.':amt(units.n)+'천 달러 ÷ '+amt(units.d)+'천 달러';
   q('.left53 .annotation53').textContent='분기 말 잔액 · 직전 네 분기 약정 EBITDA';
   q('.right53 .caption53').innerHTML=tag('file')+'검산 후보'+src(units.rows.at(-1));
   q('.right53 .excerpt53').textContent=units.ratio+'배 · '+(units.rounded?'공시 자릿수로 반올림하면 같습니다.':'공시 값과 다릅니다.');
   q('.right53 .annotation53').textContent='차입 범위와 산식이 같은지 확인합니다.';
  }
  if(follow&&!units&&step===3){
   const cap=q('.left53 .caption53');
   cap.innerHTML=tag('book')+'원문 근거 <span>'+moment[selected.when]+'</span>'+(selected.links||[selected.id]).map(i=>src(i)).join('');
   const raw=q('.left53 .excerpt53');
   raw.textContent=ko?selected.fact.replace(/검사 면제\(검사 안 함\)/g,'검사 불요'):selected.quote;raw.lang=ko?'ko':'en';
   q('.right53 .excerpt53').textContent=r.filing.nextEvidence.replace(/([요다]\.) (?!$)/g,'$1\n');
   if(r.filing.paymentRisk)q('.right53 .caption53').innerHTML=tag('file')+'이자 납부와 유예 기간 '+src(r.filing.paymentRisk.id);
   const bar=q('.right53 .annotation53');
   bar.classList.add('time56');
   bar.innerHTML=follow.events.map(ev=>'<button type="button" data-s="time" data-id="'+esc(ev.when)+'" aria-pressed="'+(ev.when===selected.when)+'">'+moment[ev.when]+' · '+esc(ev.id)+'</button>').join('');
   q('.left53 .annotation53').textContent=r.filing.scopeReview?'면제 기한과 검사 대상 기간을 구분합니다.':short(explain,58);
  }
  if(loans&&(step===3||r.filing.coverage)){
   const shown=loans.map((v,i)=>{
    const loan=entry.book?.loans?.[i];
    const docs=loan?KicDocket.status(entry,loan).docs:[];
    if(docs.some(d=>['conflict','withdrawn'].includes(d.status)))return {...v,reason:'보완 근거가 바뀌었습니다. 요청과 회신에서 적용 범위를 확인합니다.'};
    return v
   });
   const chosen=shown[selectedLoan];
   if(r.filing.coverage){
    KicCoverage.draw({q,shown,index:selectedLoan,v:chosen,entry,ko,step,tag,btn,src});
   }else{
   const multiMetric=shown.some((item,i)=>i!==selectedLoan&&item.facility===chosen.facility&&item.basis!==chosen.basis);
   const metricLabel=entry.book?.loans?.[selectedLoan]?KicDocket.display(entry.book.loans[selectedLoan],entry.book):chosen.facility;
   const labels={ordinary:'당기 적용',conditional:'조건부',not_tested:'검사 불요',waived:'검사 면제',unresolved:'적용 미확인'};
   const amount=n=>Number(n).toFixed(Math.max(2,String(n).split('.')[1]?.length||0));
   const value=v=>v.reason?'대조 필요':amount(v.actual)+' / '+amount(v.cap)+'배';
   q('.numbers').innerHTML='<div class="loans57"><header><strong>'+(multiMetric?'지표별 검토　':'계약별 검토　')+loans.length+'건</strong><span>공시 비율 / 한도</span></header>'+shown.map((v,i)=>{
    const diff=Number(v.cap)-Number(v.actual);
    const delta=v.reason?'':v.quoted?'적용 확인 필요':diff===0?'한도 도달':KicReview.digits(Math.abs(diff))+'배 '+(diff<0?'초과':'여유');
    return '<button type="button" data-s="loan" data-id="'+i+'" aria-pressed="'+(i===selectedLoan)+'"><span>'+esc(entry.book?.loans?.[i]?KicDocket.display(entry.book.loans[i],entry.book):v.facility)+'</span><b>'+value(v)+'</b>'+(v.reason?'':'<small class="gap68">'+delta+'</small>')+'</button>'
   }).join('')+'</div>';
   const heads=q('.dialogue .eyebrow');
   heads.innerHTML=tag('switch')+'계약별 상호 검증<span class="spacer"></span>'+btn('agents','검토 기록'+tag('chev'));
   const lines=root.querySelectorAll('.voice53 p');
   const values=chosen.quoted?'공시에 적힌 비율 '+amount(chosen.actual)+'배와 기본 한도 '+amount(chosen.cap)+'배를 확인했습니다.':chosen.reason?'두 수치를 함께 확인하기 어렵습니다.':'공시 비율 '+amount(chosen.actual)+'배와 한도 '+amount(chosen.cap)+'배를 대조했습니다.';
   lines[0].textContent=!chosen.votes[3]?'상호 검증에서 이 계약을 특정하지 못했습니다.':!chosen.votes[1]?'첫 검토에서 빠졌던 계약을 추가했습니다. '+values:values;
   lines[1].textContent=chosen.quoted?'약정상 부채 범위와 인수 등 예외 조정이 있는지 확인해야 합니다.':!chosen.votes[2]?'상호 검증에서 이 계약을 특정하지 못했습니다.':(!chosen.votes[0]?'첫 검토에서 빠졌던 계약을 추가했습니다. ':'')+(chosen.reason||chosen.borrower+'의 '+chosen.period+' 기준 약정입니다. 산출표의 차입 범위도 대조합니다.');
   const verified=q('.verify-note');if(verified)verified.textContent=chosen.quoted?'공시 표기값만 대조했습니다. 실제 한도 적용은 보류했습니다.':chosen.reason?'대조 결과　해당 계약의 수치 비교를 보류했습니다.':'대조 결과　두 심의관이 같은 차주와 수치를 인용했습니다.';
   const status=chosen.quoted?'예외 적용 확인 필요':labels[chosen.condition]||'적용 미확인',gap=Number(chosen.cap)-Number(chosen.actual);
   const evidence=chosen.refs.map(find).filter(Boolean);
   const numeric=evidence.find(t=>chosen.actual&&chosen.cap&&t.text.includes(chosen.actual)&&t.text.includes(chosen.cap))||evidence.find(t=>chosen.actual&&t.text.includes(chosen.actual))||evidence[0];
   const raw=numeric?.text||'';
   const link=q('[data-rc=sources]');if(link)link.dataset.id=numeric?.id||'';
   const exact=follow&&follow.facility===chosen.facility;
   q('.sub53 h2').textContent=metricLabel;
   q('.left53 .caption53').innerHTML=tag('book')+'계약 근거　'+[...new Set([numeric?.id,...chosen.refs].filter(Boolean))].slice(0,4).map(i=>src(i)).join('');
   q('.left53 .excerpt53').textContent=ko?chosen.borrower+'　·　'+chosen.period+'　·　'+status+'　'+(chosen.reason?'비교 보류':'공시 '+amount(chosen.actual)+'배, '+(chosen.quoted?'기본 한도 ':'한도 ')+amount(chosen.cap)+'배'):raw;
   q('.left53 .annotation53').textContent=chosen.votes.slice(2).every(x=>x===1)?'상호 검증에서 양쪽이 언급한 계약입니다.':'계약 식별에 이견이 있습니다.';
   q('.right53 .caption53').innerHTML=tag('file')+'다음 확인 사항';
   q('.right53 .excerpt53').textContent=chosen.quoted?r.filing.reasons[0]:exact&&r.filing.chronology?follow.label+' · '+r.filing.nextEvidence:chosen.reason||('한도'+(gap>0?'까지 '+KicReview.digits(gap)+'배':gap<0?' 초과 '+KicReview.digits(-gap)+'배':' 도달')+' · 해당 계약의 산출표를 대조합니다.');
   q('.right53 .annotation53').textContent=chosen.condition==='not_tested'?'다음 검사일과 검사 재개 조건을 확인합니다.':'다른 대출의 실적이나 상한을 합산하지 않습니다.';
   if(multiMetric){
    q('.right53 .annotation53').textContent='같은 대출이라도 부채 범위에 따라 적용 한도가 다릅니다.';
    if(verified&&!chosen.reason&&!chosen.quoted)verified.textContent='대조 결과　'+(KicDocket.grades[chosen.basis]||'선택한 지표')+' 기준의 공시 수치입니다.';
   }
   q('#foot53 .lock53 + div span').textContent=multiMetric?'지표별로 부채 범위와 적용 한도를 확인하세요.':'계약을 선택해 원문과 다음 확인 사항을 대조합니다.';
   }
  }
  if(!loans&&r.filing?.coverage&&!r.withdrawn&&!entry.watch?.replacedBy)KicCoverage.obligations({q,entry,ko,step,tag,btn,src});
  q('[data-s=play]').innerHTML=step===3?tag('play')+'검토 재생':['독립 검토','상호 검증',changed?'초안 변경':'결과 확인'][step]+tag('close');
 }
 function advance(n){
  clearTimeout(timer);step=n;before=n<2&&changed;render();
  if(n<3)timer=setTimeout(()=>{if(root.isConnected)advance(n+1)},2450)
 }
 const handle=event=>{
  const b=event.target.closest('[data-s]');if(!b)return;
  const {s,id}=b.dataset;event.preventDefault();event.stopPropagation();
  if(s==='pending70'){
   clearTimeout(timer);open('agents');
   requestAnimationFrame(()=>{
    const area=document.querySelector('dialog[open] .full69');
    if(!area)return;
    const action=area.querySelector('[data-pending70]');
    if(action)return action.click();
    const detail=Array.from(area.querySelectorAll('details')).find(t=>t.querySelector('summary')?.textContent.includes('원문에서 추가'));
    if(detail)detail.open=true;
    const target=detail||area;
    target.scrollIntoView({block:'start'});target.querySelector('summary')?.focus({preventScroll:true})
   });return
  }
  if(s==='terms69'){
   clearTimeout(timer);open('agents');
   requestAnimationFrame(()=>{
    const target=Array.from(document.querySelectorAll('dialog[open] [data-term69]')).find(n=>id?n.dataset.term69===id:!n.hidden&&n.dataset.term69!=='parties');
    const tools=document.querySelector('dialog[open] .tools69');
    if(id&&target?.hidden)tools?.querySelector('button')?.click();
    if(target){target.open=true;(!id&&tools||target).scrollIntoView({block:'start'});target.querySelector('summary')?.focus({preventScroll:true})}
    else tools?.scrollIntoView({block:'start'})
   });return
  }
  if(s==='follow')return open('follow',entry.book.loans[selectedLoan]?.id);
  if(s==='cite69'&&loans?.[selectedLoan]?.marks?.[id]){
   entry.target69=id;
   clearTimeout(timer);
   return open('sources',loans[selectedLoan].marks[id].row)
  }
  if(s==='loan'&&loans?.[+id]){selectedLoan=+id;entry.lastMetric69=selectedLoan;entry.target69='actual';KicDocket.select(entry,entry.book?.loans[selectedLoan]?.id);advance(3);q('[data-s=loan][aria-pressed=true]').focus({preventScroll:true});return}
  if(s==='time'&&follow){selected=follow.events.find(e=>e.when===id)||selected;render();return}
  if(s==='play')return advance(step!==3?3:0);
  if(s==='diff'){if(step!==3)advance(3);before=!before;render();return}
  if(s==='ko'||s==='en'){ko=s==='ko';render();return}
  if(step!==3)advance(3);
  open(s,id)
 };
 root.onclick=handle;
 root.onkeydown=e=>{if(e.target.matches('rect,text')&&['Enter',' '].includes(e.key))handle(e)};
 render()
}
window.Collab={mount,coil};
})();

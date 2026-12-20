// GPT-6 Codex · 제출한 안건과 같은 원문 및 Claude 응답으로만 카드를 그린다.
(()=>{
'use strict';
const D=window.KicDevice, q=s=>document.querySelector(s),reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button=(key,name,id='',cls='')=>'<button class="'+cls+'" type="button" data-rc="'+key+'" data-id="'+esc(id)+'">'+esc(name)+'</button>';
const coil=color=>'<svg aria-hidden="true" viewBox="-52 -52 104 104" class="coil" stroke="'+color+'" fill="none" stroke-width="2.2">'+Array.from({length:14},(_,i)=>'<ellipse rx="46" ry="24" transform="rotate('+i*180/14+')"/>').join('')+'</svg>';
const marks=[coil('#2756e7'),coil('#7042d6'),'<i class="exchange">⇄</i>','<i class="add">＋</i>'];
const names=['수치 심의관','약정 심의관','상호 검증','자료 요청'];
const row=(i,copy,links='',label=names[i],working=false)=>'<div class="flow-row f'+i+(working?' current':'')+'"><div class="flow-symbol">'+marks[i]+'</div><b>'+esc(label)+'</b><div class="flow-fact">'+copy+'</div><div class="flow-refs">'+links+'</div></div>';
const phase=d=>d.stage==='stopped'?4:d.stage==='done'?3:['cross','cross_done','recheck','independent_done'].includes(d.stage)?2:d.partial?.length?1:0;
function concise(f){
 const note=f?.note||'';
 if(!note)return '';
 
 return note.replaceAll('Specified Acceptable Acquisition','적격 인수').replaceAll('Responsible Officer','서명 권한자').replace('적격 인수가 적격 인수','인수가 적격 인수')
}
let current;
function describe(entry,compact=false){
 const r=entry.report,d=r.device,p=window.KicCompare.check(r),n=phase(d),a=d.applied,caseNo=r.caseId,
  has=k=>r.rows.some(x=>x.id===k),ids=(...keys)=>[...new Set(keys.filter(k=>k&&has(k)))].map(k=>button('sources',k+' ↗',k,'tag')).join(''),
  blocked=d.disputed||r.withdrawn||r.flags.length||r.replyHold||entry.watch?.replacedBy,
  ok=p?.ready&&!blocked, hain=caseNo===0&&ok&&has('H5'), boyd=caseNo===2&&has('B4')&&!blocked,nov=caseNo===1&&has('N3')&&!blocked;
 if(compact&&n===3&&entry.book?.loans?.length&&!r.withdrawn&&!entry.watch?.replacedBy){
  const book=entry.book,loan=KicDocket.focused(entry);
  const task=KicDocket.status(entry,loan),change=task.docs.find(x=>x.result&&!x.retired&&x.status!=='withdrawn');
  const result=change?.result,answer=result?.steps||d.result.steps;
  const name=KicDocket.display(loan,book);
  if(loan.op&&!result&&r.filing.coverage){
   const V=window.KicCoverage,idx=book.loans.indexOf(loan),metric=V.title(loan);
   const citation=k=>loan.marks[k]?button('metric69',loan.marks[k].row+' ↗',idx+'|'+k,'tag'):'';
   const numeric=loan.marks.actual?metric+' 보고값은 '+V.fmt(loan)+'입니다.':metric+' 보고값의 산출 근거가 필요합니다.';
   const terms=loan.marks.cap?name+' 기준은 '+V.bound(loan)+'입니다.':loan.reason||'기준일의 유효한 조항을 확인하세요.';
   const summary=r.filing.paymentRisk?.text||loan.reason||metric+' · '+V.gap(loan)+'　'+V.action(loan);
   const current=task.open.map(k=>V.request(loan,k)||KicDocket.names[k]);
   const out=row(0,esc(numeric),citation('actual'))+row(1,esc(terms),citation('cap'))+
     row(2,esc(summary),r.filing.paymentRisk?ids(r.filing.paymentRisk.id):button('agents','의견 보기'))+
     row(3,esc(current.length?metric+' · 미결 '+current.length+'항목　'+current.join(', '):'운용역이 최종 판단을 기록해 주세요.'),button('follow','요청과 회신',entry.id),'검토 결과');
   return {n,label:'운용역 확인',title:r.heading,spot:'',out,actions:''}
  }
  const format=(v)=>Number(v).toFixed(Math.max(2,String(v).split('.')[1]?.length||0))+'배';
  const scope=r.filing.scopeReview?.events.find(t=>t.when==='current');
  const numeric=scope?'회사는 당기 약정의 면제를 받았다고 보고했어요.':result?answer[3].answer.finding:loan.actual&&!loan.reason?loan.borrower+'의 보고 비율은 '+format(loan.actual)+'예요.':loan.reason||answer[3].answer.note;
  const terms=scope?'면제 전에 위반이 있었는지 확인되지 않아요. 다음 분기의 조건도 따로 살펴야 해요.':result?answer[2].answer.note:loan.quoted?'기본 한도 '+format(loan.cap)+'예요. 부채 범위와 예외 조정 여부를 먼저 확인하세요.':loan.cap&&!loan.reason?name+'의 당기 한도는 '+format(loan.cap)+'예요. 차입 범위를 확인하세요.':KicDocket.conditions[loan.condition]+' · '+(loan.condition==='not_tested'?'다음 검사 개시일을 확인하세요.':answer[2].answer.note);
  const summary=r.filing.paymentRisk?.text||change?.reason||r.filing.change;
  const current=task.open.map(k=>KicDocket.names[k]);
  const out=row(0,esc(numeric),scope?ids(scope.id):result?'':ids(loan.refs[1]||loan.refs[0]))+row(1,esc(terms),scope?ids(...(scope.links||[scope.id])):result?'':ids(loan.refs[2]||loan.refs[0]))+
   row(2,esc(summary),r.filing.paymentRisk?ids(r.filing.paymentRisk.id):button('agents','의견 보기'))+
   row(3,esc(current.length?'남은 요청 '+current.length+'건 · '+current.join(', '):'남은 요청이 없어요. 운용역이 최종 판단을 기록해 주세요.'),button('follow','요청과 회신',entry.id),'검토 결과');
  return {n,label:'운용역 확인',title:r.heading,spot:'',out,actions:''}
 }
 const first=d.first||d.partial||d.result?.steps?.slice(0,2).map(s=>({role:s.role,...s.answer}))||[];
 const b=first.find(t=>t.role==='basis'),c=first.find(t=>t.role==='counter');
 const full=r.rows[0]?.full;
 const safeNote=f=>esc(f&&(full&&!r.filing?f.note:(D.concern(r,f.note)||concise(f)||D.questions[f.issue])));
 let label=({queued:'접수 대기',independent:'독립 검토',independent_done:'독립 검토 완료',cross:'상호 검증',cross_done:'인용 확인',recheck:'적용 기간 재검토',done:'최종 판단 보류',stopped:'검토 중단'})[d.stage]||'검토 준비';
 if(d.stage==='queued')label='접수 대기';
 let title=d.stage==='queued'?'Claude 검토 순서를 기다리고 있어요':n===0?'두 심의관이 원문을 따로 읽고 있어요':n===1?(b?'약정':'수치')+' 심의관의 첫 의견이 도착했어요':n===2?'서로의 의견을 원문과 대조하고 있어요':r.heading;
 let spot='',out='',actions='';
 if(n===4||r.withdrawn||entry.watch?.replacedBy){
  return {n:4,spot,label:'검토 중단',title:r.withdrawn||entry.watch?.replacedBy?'새 원문을 확인해 주세요':'Claude 검토를 완료하지 못했어요',out:row(2,esc(r.withdrawn||d.message),'','중단 사유'),actions:button('review','검토 내역')+(entry.book?.interrupted&&!r.withdrawn&&!entry.watch?.replacedBy?button('resume','전송 상태만 확인','','go'):button('amend','자료와 설정 확인 →','','go'))};
 }
 const exception=!![b,c].some(t=>t?.issue==='exception');
 const numeric=full&&n<3?'본문과 표 '+r.rows.length+'행에서 보고 비율과 산출표를 찾고 있어요.':ok?'보고 비율은 <strong>'+esc(p.amount)+'</strong>예요.':boyd?'공시 비용과 실제 가산액을 구분해요.':p?.a?'보고값의 기준과 단위를 확인해요.':'보고 비율을 확인할 근거가 부족해요.';
 const clause=full&&n<3?'기준일에 적용되는 약정과 면제 조건을 확인하고 있어요.':ok?(hain?'기본 한도 <strong>'+esc(p.bound)+'</strong>는 적격 인수 후 높일 수 있어요.':'약정 한도는 <strong>'+esc(p.bound)+'</strong>예요.'):boyd?'가산 조건과 비용 분류를 대조해요.':p?.l?'약정의 적용 기간과 조건을 확인해요.':'적용 한도를 확인할 근거가 부족해요.';
 const pending=d.stage==='queued';
 const cross=n===2;
 const line=(i,f,summary,refs)=>{
  let copy=pending?'검토를 기다리고 있어요.':((n===1||cross)&&f)?safeNote(f):summary;
  if(!compact&&ok&&!pending&&n<3&&f&&!D.concern(r,f.note)){
   if(hain&&f.issue==='exception'){
    if(i&&/요건|적격 인수로|해당하고|해당하는/.test(f.note))copy='인수가 약정의 요건을 충족했다는 증빙이 있나요?';
    else if(!i&&/완료|기간/.test(f.note))copy='인수 완료일이나 적용 기간을 확인할 수 있나요?';
    else if(/선택|상향|통지/.test(f.note))copy='회사에서 한도 상향을 선택한 기록이 있나요?';
    if(i&&b&&c&&b.issue===c.issue&&copy==='회사에서 한도 상향을 선택한 기록이 있나요?'&&!/완료|기간/.test(c.note))copy=safeNote(f)
   }
   if(nov&&f.issue==='signature'&&/서명/.test(f.note)){
    if(i&&/권한|지정|Responsible Officer/.test(f.note))copy='약정에 정한 서명 권한을 갖췄나요?';
    if(!i&&/확인서|원본/.test(f.note))copy='서명된 준수확인서가 있나요?';
   }
  }
  if(!compact&&ok&&n!==4&&!pending){
   const value=i?p.bound:p.amount,metric=i?(hain?'기본 한도':'약정 한도'):(caseNo!=null?'공시 비율':'보고 비율');
   copy='<span class="rc-measure">'+esc(metric)+' <strong>'+esc(value)+'</strong></span>'+((n===1||cross)&&f?'<span class="rc-question">'+copy+'</span>':'')
  }
  return row(i,copy,refs,names[i],!pending&&n<3&&(!f||cross))
 };
 out+=line(0,c,numeric,ids(p?.a?.id,boyd?'B4':''));
 out+=line(1,b,clause,ids(p?.l?.id,hain?'H2':nov?'N3':boyd?'B3':''));
 if(ok)spot=n===0&&!pending?'actual':n===1?b?'terms':'actual':n===2?'both':'';
 if(n===2){
  if(d.stage==='recheck')title='어느 분기에 적용되는지 다시 확인하고 있어요';
  if(hain&&exception)title='회사가 한도 상향을 선택했을까요?';
  out+=row(2,d.stage==='recheck'?'Sonnet이 두 의견을 보지 않고 관련 원문만 다시 읽고 있어요.':'첫 의견에 필요한 증빙이 원문에 있는지 확인하고 있어요.',button('agents','검토 과정'));
 }
 if(n===3){
  const last=d.result.steps.slice(2), missing=last.some(t=>t.assessment==='unresolved'||t.answer.stance==='hold');
  const holds=!!(last.some(t=>t.concern)||!d.matched);
  const rejected=last.find(t=>!t.linked)?.answer;
  const mismatch=boyd&&rejected?.reported==='B4'?'B4에는 비용만 있고 당기 비율이 없어요. 비율 보고서가 필요해요.':caseNo===0&&rejected?.limit==='H3'?'H3는 이번 기준일 이후부터 적용돼요. 이번 분기 약정 원문을 다시 확인하세요.':'';
  let reason=holds?d.message:missing?'상대가 요청한 증빙을 원문에서 모두 확인하지 못했어요.':'상대 의견과 원문을 대조했어요. 최종 판단은 운용역이 맡아요.';
  if(blocked||holds){
   title='원문을 다시 확인해 주세요';label='판단 보류';reason=r.flags[0]||r.replyHold||mismatch||d.message;
  }else if(ok&&p.relation==='above'){
   title='보고 비율이 한도보다 '+p.delta+' 높아요';reason='초과 사유와 예외 적용 근거를 확인해야 해요.';
  }else if(ok&&p.relation==='at'){
   title='기재된 비율이 한도에 도달했어요';reason='반올림 전 금액과 기준을 확인해야 해요.';
  }else if(hain&&exception&&missing){
   title='한도 상향을 선택한 기록이 필요해요';reason='약정은 한도 상향을 허용해요. 인수 완료일과 선택 기록은 확인되지 않았어요.';
  }else if(nov){
   title='서명된 준수확인서가 필요해요';reason='공시만으로는 약정에서 정한 서명자의 권한을 확인할 수 없어요.';
  }else if(boyd){
   title='실제 가산액과 프로젝트별 근거가 필요해요';reason='공시된 비용만으로는 실제로 얼마를 더했는지 알 수 없어요.';
  }else if(!ok){title='근거가 부족해 수치 비교를 보류했어요';reason=p?.reason||r.firstIssue||d.message}
  else title=a?'자료 요청서에 증빙을 추가했어요':'검토한 근거와 남은 요청을 확인하세요';
  out+=row(2,esc(reason).replaceAll('요. ','요.<br>'),ids(nov?'N3':boyd?'B4':last.map(t=>t.reference).find(k=>has(k)&&![p?.l?.id,p?.a?.id].includes(k)))+button('agents','의견 보기'));
  const idx=a?r.items.findIndex(t=>t.what===a.after):-1;
  const change=a?'<strong>'+esc(a.detail)+'</strong> <span class="rc-new">추가</span>':esc(blocked||holds?'요청서를 자동으로 고치지 않았어요.':boyd?'프로젝트별 근거와 실제 가산액을 묻는 초안을 유지했어요.':d.message);
  const actionRow=row(3,change,button(a?'draft':'review',a?'변경 보기':'결과 보기'),idx>=0?'요청서 '+(idx+1)+'번':'검토 결과');
  out+=a?actionRow:actionRow.replace(' f3',' f3 unchanged').replace(marks[3],'<i class="still">−</i>');
  if(a)spot='draft';
  const src=mismatch&&boyd?'B4':mismatch?'H3':hain?'H5':nov?'N3':boyd?'B4':p?.l?.id||p?.a?.id||r.rows[0]?.id;
  const needs=blocked||holds||!ok&&!boyd;
  actions=button('review','전체 결과')+button('sources','근거 확인',src||'')+button(needs?'amend':'draft',needs?'자료 보완 →':a?'변경된 요청서 보기 →':'자료 요청서 검토 →','','go');
 }
 if(n<2&&!pending)out+=row(2,n===1?'다른 심의관의 의견이 도착하면 두 의견을 대조해요.':'두 심의관은 아직 상대 의견을 볼 수 없어요.','','다음 단계');
 return {n,label,title,spot,out,actions}
}
function home(entry){
 const d=entry.report.device,{n,out}=describe(entry,true);
 const tag=D.busy(d)?D.stages[d.stage]:n===4?'Claude 검토 중단':entry.report.filing?.coverage?.partial?'Claude · 검토 범위 재확인':'Claude · 상호 검증 완료';
 const body=out.replace(/data-rc="(\w+)" data-id="([^"]*)"/g,(_,k,id)=>'data-w="'+({sources:'cardSource',metric69:'home-source69',agents:'cardNotes',draft:'deviceDraft',review:'cardReport',follow:'follow-open'})[k]+'" data-v="'+id+'"');
 return '<div class="ax-discHead"><h2>AI 심의관 논의</h2><span>'+esc(tag)+'</span><button type="button" class="ax-btn ax-all" data-w="deviceView">'+(D.busy(d)?'진행 상황 보기':'결과 펼치기')+' ↗</button></div><div class="docked">'+body+'</div>'
}
function change(r,doc){
 const a=r.device?.applied;if(!a?.phrase)return '';
 const phrase=', together with '+a.phrase,hit=doc.indexOf(phrase);
 if(hit<0)return '';
 const line=doc.slice(doc.lastIndexOf('\n',hit)+1,hit);
 return '<div class="rv-added"><b>상호 검증 후 추가한 문구</b><div lang="en">'+esc(line)+'<mark>'+esc(phrase)+'</mark></div></div>'
}
function position(){
 if(!current)return;
 const box=current.box,hero=q('#astra .ax-hero')?.getBoundingClientRect();
 if(!hero)return;
 const width=box.offsetWidth,height=box.offsetHeight;
 if(box.classList.contains('expanded')){
  box.style.left=(innerWidth-width)/2+'px';box.style.top=Math.max(6,(innerHeight-height)/2)+'px';return
 }
 const x=Math.min(innerWidth-width-8,Math.max(8,hero.left+(hero.width-width)/2));
 const y=Math.min(innerHeight-height-12,Math.max(12,hero.bottom+9));
 box.style.left=x+'px';box.style.top=Math.max(8,y)+'px'
}
function move(from,reverse){
 if(!from||!from.width||reduced()||!current)return;
 const box=current.box,r=box.getBoundingClientRect();
 const x=from.left+from.width/2-r.left-r.width/2,y=from.top+from.height/2-r.top-r.height/2;
 const path=[{transform:'translate('+x+'px,'+y+'px) scale(.25,.17)',opacity:.08},{transform:'none',opacity:1}];
 return box.animate(reverse?path.reverse():path,{duration:reverse?240:420,easing:'cubic-bezier(.2,.78,.22,1)'}).finished.catch(()=>{})
}
function end(){
 if(!current)return;
 const {box,desk,observer}=current;
 current=null;observer.disconnect();box.close();box.remove();
 desk.classList.remove('lift');delete desk.dataset.spot;delete desk.dataset.cardStep;
}
async function fold(){
 if(!current||current.closing)return;
 const ref=current;ref.closing=true;
 const action=q('#astra .ax-discHead .ax-all');
 await move(q('#astra .ax-discHead h2')?.getBoundingClientRect(),true);
 if(current===ref){end();action?.focus({preventScroll:true})}
}
function update(entry){
 if(!current||current.entry!==entry||current.closing)return;
 const {box,desk}=current,info=describe(entry),last=box.offsetHeight;
 const active=document.activeElement?.dataset.rc;
 box.dataset.n=info.n;box.dataset.phase=entry.report.device.stage;
 if(current.box.classList.contains('expanded')&&info.n!==3){const ref=current;start(entry,null,ref.open,ref.edited);return}
 if(info.n===3){
  const ref=current,old=box.getBoundingClientRect();
  const sheet=document.createElement('div');
  Collab.mount(sheet,entry,{edited:ref.edited,open:(tab,id)=>{
   if(tab==='fold')return fold();
   end();ref.open(tab,id);
  }});
  box.classList.add('expanded');box.replaceChildren(sheet);
  desk.dataset.spot=info.spot;desk.dataset.cardStep=info.n;position();
  if(old.width&&!reduced())box.animate([{transform:'translateY('+Math.round(old.top+old.height/2-innerHeight/2)+'px) scale('+Math.min(1,old.width/box.offsetWidth)+')',opacity:.72},{transform:'none',opacity:1}],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'});
  if(box.open)box.querySelector('[data-s=fold]')?.focus({preventScroll:true});
  return
 }
 const d=entry.report.device,relay=box.querySelector('.relay53');
 const actor=(i,role)=>{const ready=info.n===1&&d.partial?.some(t=>t.role===role);
 return '<div class="actor53" data-ready="'+!!ready+'">'+Collab.coil(i)+names[i]+(ready?' ✓':'')+'</div>'};
 relay.hidden=info.n===4;
 if(!relay.hidden)relay.innerHTML=actor(0,'counter')+'<div class="wires"><svg viewBox="0 0 220 45" aria-hidden="true"><path stroke="#76e4ff" d="M4 12H58C111 12 114 33 162 33H216"/><path stroke="#cfacff" class="back" d="M4 33H58C111 33 114 12 162 12H216"/><circle class="parcel" r="3.8" fill="#85eaff"/><circle class="parcel return" r="3.8" fill="#d1b0ff"/></svg>'+(info.n===2?'서로의 근거 확인':d.stage==='queued'?'접수 중':info.n===1?'다른 의견 대기':'각자 원문 확인')+'</div>'+actor(1,'basis');
 box.querySelector('.step').innerHTML='<i></i>'+esc(info.label)+'<span>·</span>'+esc(entry.report.meta.name)+'<span>·</span>Claude';
 box.querySelector('h2').textContent=info.title;
 const body=box.querySelector('#observations');
 const old=body.children.length;
 body.innerHTML=info.out;
 const foot=box.querySelector('#end-actions');foot.hidden=!info.actions;foot.innerHTML=info.actions;
 desk.dataset.spot=info.spot;desk.dataset.cardStep=info.n;
 if(active&&active!=='fold')box.querySelector('[data-rc="'+active+'"]')?.focus({preventScroll:true});
 position();
 if(last&&box.offsetHeight>last&&body.children.length>old&&!reduced()){
  box.animate([{clipPath:'inset(0 0 '+(box.offsetHeight-last)+'px 0 round 20px)'},{clipPath:'inset(0 0 0 0 round 20px)'}],{duration:370,easing:'ease-out'})
 }
}
function start(entry,from,open,edited=false){
 end();
 const desk=q('#astra'),box=document.createElement('dialog');
 box.id='evidence-card';box.setAttribute('aria-labelledby','rc-title');
 box.innerHTML='<div class="summary"><div class="headline"><div class="step"></div><h2 id="rc-title" aria-live="polite"></h2></div><div class="tools">'+button('fold','접기　−')+'</div></div><div class="relay53" aria-hidden="true"></div><div id="observations"></div><div id="end-actions"></div>';
 const observer=new ResizeObserver(position);
 current={box,desk,entry,observer,edited,open};
 box.oncancel=ev=>{ev.preventDefault();fold()};
 box.onclick=ev=>{
  const action=ev.target.closest('button[data-rc]');if(!action)return;
  ev.preventDefault();ev.stopPropagation();
  const {rc,id}=action.dataset;
  if(rc==='fold')return fold();
  end();open(rc,id)
 };
 desk.append(box);
 const hero=q('#astra .ax-hero');
 const offset=innerWidth<760?Math.max(0,hero.getBoundingClientRect().top+scrollY-50):0;
 if(scrollY!==offset)window.scrollTo({top:offset,behavior:'instant'});
 desk.classList.add('lift');update(entry);box.showModal();
 observer.observe(box);observer.observe(hero);position();move(from)
}
window.addEventListener('resize',position);
window.addEventListener('kic-stop',end);

const strip=(copy,label,key,val='')=>`<section class="rv-next"><div><small>다음 할 일</small><b>${copy}</b></div><button type="button" class="wb primary" data-w="${key}" data-v="${val}">${label}　→</button></section>`;
function next(r){
 const d=r.device;
 if(D.busy(d))return '';
 if(r.withdrawn)return strip('연결한 원문이 바뀌었어요. 새 자료를 확인하세요.','수신 내역','amend');
 if(d.stage==='off')return strip('이 탭에서만 대조했어요. 공개 자료라면 Claude 검토를 선택할 수 있어요.','검토 설정','amend');
 if(d.stage==='stopped')return strip('Claude 검토가 중단됐어요. 위 사유를 확인하고 다시 맡겨 주세요.','자료와 설정 확인','amend');
 if(d.disputed||r.flags?.length)return strip('검토에 사용한 원문과 적용 기준을 다시 확인하세요.','근거 비교','tab','sources');
 if(r.main?.above&&r.comparisonVerified)return strip('보고 비율이 한도를 넘었어요. 예외 적용 근거부터 확인하세요.','근거 비교','tab','sources');
 const item=[['H5','인수 예외를 적용하려면 무엇이 필요한지 약정에서 확인하세요.'],['N3','준수확인서의 서명 요건을 확인하세요.'],['B4','공시한 비용과 약정상 가산액을 구분해 확인하세요.']][r.caseId];
 if(item&&r.rows.some(x=>x.id===item[0]))return strip(item[1],item[0]+' 원문 보기','source',item[0]);
 if(!r.comparisonVerified)return strip('기준일과 비율, 한도가 적힌 원문을 보완하세요.','자료 보완','amend');
 return strip('검산에 필요한 자료가 요청서에 들어 있는지 확인하세요.','요청서 검토','tab','draft')
}
function afterSource(r){
 if(r.filing?.facilities&&!r.withdrawn)return strip('같은 차주의 실적과 한도인지 확인한 뒤 다른 계약도 대조하세요.','계약별 검토','cardBack');
 return r.device.disputed||r.flags.length?strip('원문과 기준을 바로잡은 뒤 다시 검토하세요.','자료 수정','amend'):strip('확인되지 않은 항목을 자료 요청서에서 검토하세요.','요청서 검토','tab','draft')
}
window.ReviewStage={home,start,update,next,afterSource,change,isOpen:entry=>current?.entry===entry}
})();

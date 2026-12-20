// GPT-6 Codex · 실제 안건과 분리한 두 구간의 첫 방문 안내
(function(){
'use strict';
const api=window.Office?.guideDesk;
if(!api||window.initFailed)return;
const q=(s,p=document)=>p.querySelector(s),all=(s,p=document)=>Array.from(p.querySelectorAll(s));
const home=q('#astra'),modal=q('#workshop'),root=document.documentElement;
const key='kic.review46.guide.',query=new URLSearchParams(location.search);
const saved=k=>{try{return localStorage.getItem(key+k)==='1'}catch{return false}};
const flag=(k,b)=>{try{localStorage.setItem(key+k,b?'1':'0');return true}catch{return false}};
let done=saved('seen'),muted=saved('disabled'),followed=saved('nov');
let phase=-1,step=-1,host=null,focus=null,target=null,card=null,ring=null,inner=null,layoutId=0;
let touched=false,autoTimer,firstFocus,oldAria=null,autoBranch=false;
const isActive=()=>phase>=0;
const paths={
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.25 9a2.8 2.8 0 0 1 5.52.6c0 2.22-2.77 2.18-2.77 4.2M12 17h.01"/>',
 tune:'<path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>',
 next:'<path d="M4 12h15M13 5l7 7-7 7"/>',
 action:'<path d="M8 11V4a1.65 1.65 0 0 1 3.3 0v7-2a1.55 1.55 0 0 1 3.1 0v2-1a1.5 1.5 0 0 1 3 0v2-1a1.5 1.5 0 0 1 3 .4L20 16l-2.4 5H9l-5-7a1.5 1.5 0 0 1 2.3-2L8 13.8Z"/>'
};
const icon=k=>'<svg aria-hidden="true" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">'+paths[k]+'</svg>';
if(window.KicSession?.info?.reviewAccess==='archive'){
 const stamp=document.createElement('div');
 stamp.className='kg-readonly';stamp.textContent=window.KicSession.info.recordedOnly?'저장된 검토 전용 · 새 자료를 Claude에 전송하지 않습니다.':'저장된 검토 기록 · 실시간 AI 검토는 심사용 링크에서 가능합니다.';
 q('.ax-main',home).prepend(stamp)
}
const launch='<button type="button" class="ax-btn kg-launch" data-guide-start>'+icon('help')+'<span>안내 다시 보기</span></button>';
q('.ax-operator',home).insertAdjacentHTML('beforebegin','<div class="kg-controls">'+launch+'<button class="ax-btn kg-set" type="button" aria-label="안내 설정" aria-expanded="false" aria-controls="kg-prefs" data-guide-config>'+icon('tune')+'</button><div id="kg-prefs" hidden><strong>화면 안내</strong><small id="kg-detail"></small><div><button type="button" data-guide-toggle></button><button type="button" data-guide-nov>NOV 안내</button></div></div></div>');
q('.ax-mobile .ax-brand',home).insertAdjacentHTML('afterend',launch);
const setting=q('[data-guide-config]'),menu=q('#kg-prefs');
function preferences(open){
 setting.setAttribute('aria-expanded',String(open));menu.hidden=!open;
 if(!open)return;
 q('[data-guide-toggle]').textContent=muted?'안내 켜기':'안내 끄기';
 q('#kg-detail').textContent=muted?'자동 시작을 껐습니다. 언제든 다시 볼 수 있습니다.':done?'첫 안내를 보셨습니다. 언제든 다시 볼 수 있습니다.':'처음 접속하면 검토 방법을 안내합니다.';
}
const viewOnly70=()=>window.KicSession?.info?.reviewAccess==='archive'||(window.KicSession?.metered?.()&&!window.KicSession.stale&&window.KicSession.info.remaining===0);
const launchTarget70=()=>{
 const trial=viewOnly70()?q(innerWidth>900?'.ax-shortcuts [data-pr=example]':'.ax-mobile [data-pr=here]',home):null;
 return trial?.getClientRects().length?trial:q(innerWidth>900?'.ax-side .ax-new':'.ax-mobile [data-action=new]',home)
};
const history=[
 [
  {n:1,anchor:'.ax-discussion',title:'두 심의관이 서로의 근거를 확인합니다',body:'수치 심의관이 실제 적용 한도를 묻습니다. 약정 심의관의 검토와 제한 조항을 대조해 먼저 확인할 증빙을 정합니다.'},
  {n:2,anchor:'.ax-chart',title:'기본 한도까지 0.02× 남았습니다',body:'공시 비율은 4.23×로 올랐고 기본 한도는 4.25×로 낮아졌습니다. 그래프에서 분기별 차이를 확인합니다.'},
  {n:3,anchor:'.ax-hReported[data-passage="H1"]',title:'공시 비율의 출처를 확인합니다',body:'4.23×를 선택하면 분기보고서에서 해당 수치가 나온 문장을 표시합니다.',action:'공시 비율 4.23× 확인'},
  {n:3,preview:'evidence',title:'회사의 보고와 검산 결과를 구분합니다',body:'Hain은 약정을 준수했다고 보고했습니다. 검산에 필요한 서명된 확인서와 산출표가 없어 판단을 보류합니다.'},
  {n:4,anchor:'.ax-verdict [data-action="draft"]',title:'교차 검증 결과를 요청서에 반영합니다',body:'완화기간과 종료 직후 온전한 두 회계분기에는 인수에 따른 한도 상향을 선택할 수 없습니다.',action:'요청서 초안 검토'},
  {n:4,preview:'draft',title:'세 번째 요청 항목을 확인합니다',body:'완화기간 종료일을 먼저 확인합니다. 제한이 끝났을 때만 인수 완료일과 상향 선택 여부를 묻습니다. 운용역이 발송을 결정합니다.'},
  {n:5,trial:true,anchor:'.ax-verdict [data-action="draft"]',title:'심의관에게 한 가지 업무를 맡겨 봅니다',body:'NRP의 8-K와 변경약정에서 확인한 상환 내역을 요청서에서 제외합니다. 다음 회신부터 어느 항목을 심의관에게 맡길지 선택해 보세요.'},
  {n:6,anchor:'[data-action="new"]',launch:true,title:'새 검토를 시작합니다',body:'‘Hain 공시 전문 넣기’로 검토를 시작하세요.\n결과에서 이자보상비율을 선택하면 보고값과 하한을 원문에서 대조할 수 있습니다.\n다른 공시나 직접 입력한 자료도 같은 방식으로 확인합니다.',next:'NOV 안내',stay:'여기서 마치기'}
 ],
 [
  {n:1,anchor:'.ax-discussion',title:'NOV의 공시 비율을 검토합니다',body:'공시 비율 23.7%와 약정상 비율의 산식이 같은지 확인하기 위해 산출 근거를 요청합니다.'},
  {n:2,anchor:'.ax-shortcuts [data-action="reply"]',title:'서명된 확인서를 별도로 요청합니다',body:'분기보고서만으로는 임원이 서명한 확인서의 제출 여부를 알 수 없습니다.',action:'회신 대조'},
  {n:2,preview:'reply',title:'회신이 도착한 항목을 대조합니다',body:'문서명과 위치, 근거 문장을 기록합니다. 수신 표시만으로 판단을 바꾸지 않습니다.'},
  {n:3,anchor:'.ax-compose',title:'보완 자료로 다시 검토합니다',body:'‘자료 첨부’로 보완 자료를 추가하고 확인할 내용을 입력합니다. 원문 대조 또는 AI 검토를 선택합니다.',next:'안내 마치기'}
 ]
];
if(window.KicDevice.hosted){
 const path=history[0];
 path[0].anchor='.sheet53 .dialogue';path[1].anchor='.sheet53 .numbers';
 path[2].anchor='.sheet53 .s-end [data-id="H1"]';path[4].anchor='.sheet53 .hand';path[6].anchor=path[4].anchor;
}
function apiLive(){return q('.ax-bar',home).classList.contains('has-live')}
function cancelStart(){touched=true;clearTimeout(autoTimer)}
const current=()=>history[phase]?.[step];
function start(next=0,manual=true){
 cancelStart();preferences(false);
 if(isActive()||home.hidden||modal.open||(!manual&&(muted||(next?followed:done))))return;
 firstFocus=document.activeElement;
 if(!api.enter())return;
 autoBranch=false;
 root.setAttribute('data-guiding','');
 host=document.createElement('div');host.id='kg-tour';
 host.innerHTML='<div id="kg-ring" aria-hidden="true"></div><section id="kg-card" role="dialog" aria-labelledby="kg-title" aria-describedby="kg-desc" tabindex="-1"></section>';
 ring=q('#kg-ring',host);card=q('#kg-card',host);
 try{move(next,0)}catch(err){finish(false,false);console.error(err)}
}
function clearTarget(){
 if(focus){focus.removeAttribute('data-guide-hit');if(oldAria==null)focus.removeAttribute('aria-describedby');else focus.setAttribute('aria-describedby',oldAria)}
 focus=null;oldAria=null
}
function finish(go=false,remember=true){
 if(!host)return;
 const was=phase;
 if(remember){flag('seen',done=true);if(was===1)flag('nov',followed=true)}
 clearTarget();cancelAnimationFrame(layoutId);host.remove();host=card=target=ring=inner=null;
 phase=step=-1;
 root.removeAttribute('data-guiding');root.removeAttribute('data-guide-panel');root.style.removeProperty('--kg-reserve');
 api.leave(go);
 let back=firstFocus;
 if(!back?.isConnected||back===document.body||!back.getClientRects().length||!back.matches('[data-guide-start]'))back=all('[data-guide-start]').find(x=>x.offsetWidth>0);
 if(back)back.focus({preventScroll:true});
 firstFocus=null
}
function advance(){
 if(!isActive())return;
 const info=current();
 if(info.action)return;
 if(step<history[phase].length-1){move(phase,step+1);return}
 if(phase===0){
  flag('seen',done=true);
  autoBranch=true;
  move(1,0)
 }else finish(false)
}
function previous(){
 if(!isActive())return;
 if(step===0){if(phase===1&&autoBranch){autoBranch=false;move(0,history[0].length-1)}return}
 const jump=history[phase][step-1].preview==='evidence'?2:1;
 move(phase,step-jump)
}
function activate(){
 const item=current();
 if(item?.launch){finish();if(viewOnly70())return window.KicPractice.open('review','sample');api.startNew();
  requestAnimationFrame(()=>{
   const node=q('#w-sample');if(!node||node.disabled)return;
   node.classList.add('kg-highlight');node.scrollIntoView({block:'center'});node.focus({preventScroll:true});
   node.addEventListener('click',()=>node.classList.remove('kg-highlight'),{once:true})
  });return}
 if(!item?.action||!focus)return;
 move(phase,step+1,focus)
}
function preview(kind){
 modal.querySelectorAll('input,textarea').forEach(x=>{x.readOnly=true;x.tabIndex=-1});
 modal.querySelectorAll('button,a,select,input[type="checkbox"]').forEach(x=>{x.tabIndex=-1;if(x.tagName!=='A')x.disabled=true});
 if(kind==='draft'){
  const field=q('#w-draft',modal),letter=document.createElement('div');
  letter.id='kg-letter';letter.lang='en';
  const text=field.value;
  text.split('\n').forEach((line,i)=>{
   if(i)letter.append(document.createTextNode('\n'));
   if(/^3\. /.test(line)){const mark=document.createElement('mark');mark.textContent=line;letter.append(mark)}
   else letter.append(document.createTextNode(line));
  });
  field.insertAdjacentElement('afterend',letter);
  inner=letter
 }else if(kind==='evidence')inner=q('.w-quote',modal);
 else inner=q('.w-response',modal);
}
function move(which,n,clicked=null){
 const stepItem=history[which][n];
 const item=stepItem?.launch&&viewOnly70()?{...stepItem,offline70:true,title:'저장된 검토로 회신을 확인합니다',body:'NRP의 약정 한도표를 추가하면 요청서에서 어떤 항목이 빠지는지 확인합니다.\n공개된 자료로 진행하며 Claude를 새로 호출하지 않습니다.'}:
  which===1&&stepItem?.n===3&&viewOnly70()?{...stepItem,title:'NOV의 근거를 다시 확인합니다',body:window.KicSession.info.recordedOnly?'‘저장된 의견 보기’에서 두 심의관이 확인한 근거를 대조합니다.\n새 자료를 첨부하려면 실시간 실행판을 여세요.':'‘원문 대조’에서 확인서의 제출 조건을 검토합니다.\n오늘 사용할 수 있는 일반 시연 건수를 모두 사용했습니다.'}:stepItem;
 if(!host||!item)return;
 clearTarget();host.remove();inner=null;
 if(current()?.preview)api.close();
 if(which!==phase)api.select(which);
 phase=which;step=n;
 if(item.preview){
  const button=clicked||q(history[phase][step-1].anchor,home);
  if(!api.open(button))return finish(false,false);
  preview(item.preview);target=modal;
 }else target=item.launch?launchTarget70():q(item.anchor,home);
 if(!target||!target.getClientRects().length)return finish(false,false);
 if(item.action||item.launch){
  focus=target;focus.dataset.guideHit='';
  oldAria=focus.getAttribute('aria-describedby');
  focus.setAttribute('aria-describedby','kg-title kg-desc kg-instruction');
 }
 (item.preview?modal:document.body).append(host);
 const total=phase?3:6,part=phase?'NOV':'Hain',first=!n&&!autoBranch;
 host.dataset.info=part;host.dataset.step=String(item.n);host.dataset.mode=item.preview||'home';
 const body=(typeof item.body==='function'?item.body():item.body).replace(/([가-힣][.?!]) +(?=\S)/gu,'$1<br>');
 const next=item.trial?'<button type="button" data-move="trial">요청서 작성 체험</button><button type="button" data-move="next">다음</button>':item.launch?'<button type="button" data-move="next" class="kg-alt">NOV 안내</button><button type="button" data-move="activate" id="kg-instruction" class="kg-launch">'+(item.offline70?'회신 검토 체험':'새 검토 맡기기')+'</button>':item.action?'<button type="button" data-move="activate" id="kg-instruction">'+icon('action')+item.action+'</button>':'<button type="button" data-move="next">'+(item.next||'다음')+(item.next==='안내 마치기'?'':icon('next'))+'</button>';
 card.innerHTML='<div class="kg-bar"><span class="kg-tag"><img src="mark.svg" width="18" height="18" alt="">'+part+' 검토</span><span class="kg-count" aria-label="'+total+'단계 중 '+item.n+'단계">'+item.n+' <span>/ '+total+'</span></span><button type="button" data-move="skip">'+(item.stay||'건너뛰기')+'</button></div>'+
  '<div class="kg-meter" aria-hidden="true">'+Array.from({length:total},(_,i)=>'<i class="'+(i<item.n?'is-set':'')+'"></i>').join('')+'</div>'+
  '<div aria-live="polite" aria-atomic="true"><h2 id="kg-title">'+item.title+'</h2><p id="kg-desc">'+body+'</p></div>'+
  '<div class="kg-controls-row"><button type="button" data-move="prev"'+(first?' disabled':'')+'>이전</button>'+next+'</div>';
 host.toggleAttribute('data-action-step',!!focus);
 host.style.visibility='hidden';ring.style.cssText='';card.style.cssText='';
 layout(true);
 host.style.visibility='';
 if(focus)focus.focus({preventScroll:true});else card.focus({preventScroll:true});
 card.getAnimations?.().forEach(a=>a.cancel());
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&card.animate)card.animate([{opacity:.65,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:165,easing:'ease-out'});
}

const cap=(n,a,b)=>Math.max(a,Math.min(n,b));
const px=x=>Math.round(x)+'px';
function layout(reveal=false){
 if(!host||!target)return;
 if(!target.isConnected||home.hidden){finish(false,false);return}
 const item=current(),W=root.clientWidth||innerWidth,H=innerHeight,land=H<510&&W>565;
 root.toggleAttribute('data-guide-panel',land&&target.matches('.ax-discussion'));
 const edge=W<=420?12:18,gap=land?12:17;
 const pad=item.preview?3:focus?7:6;
 let a=target.getBoundingClientRect();
 const normalWidth=Math.min(W-2*edge,land?314:362);
 const inRail=!item.preview&&!focus&&!land&&a.left>258&&a.width>W*.5&&W>900&&a.left<450;
 const sideChart=land&&target.matches('.ax-chart')&&a.left>=267;
 const width=inRail||sideChart?Math.min(normalWidth,a.left-gap-edge-pad):normalWidth;
 card.style.width=px(width);
 card.style.maxHeight=px(H-edge*2);
 card.toggleAttribute('data-compact',width<288);
 let height=card.offsetHeight;
 if(item.preview){
  const right=W>720||land;
  root.style.setProperty('--kg-reserve',px((right?width:height)+edge+gap+pad));
  modal.toggleAttribute('data-kg-row',right);
  if(right)modal.style.setProperty('--kg-max',px(Math.max(244,W-width-2*edge-gap-8)));
  else modal.style.removeProperty('--kg-max');
  a=target.getBoundingClientRect();
  if(inner&&(reveal||item.preview==='draft')){
    modal.scrollTop=0;
    const spot=q('mark',inner)||inner,box=spot.getBoundingClientRect();
    if(inner.id!=='kg-letter'&&(box.bottom>a.bottom-16||box.top<a.top))modal.scrollTop+=Math.round((box.top+box.bottom-a.top-a.bottom)/2);
    if(inner.id==='kg-letter'&&q('mark',inner)){
     const m=q('mark',inner);
     const top=m.getBoundingClientRect().top-inner.getBoundingClientRect().top+inner.scrollTop;
     inner.scrollTop=Math.max(0,top-(inner.clientHeight-m.getBoundingClientRect().height)/2)
    }
  }
 }else{
  root.style.removeProperty('--kg-reserve');
  const room=height+gap+pad+edge;
  const canLeft=a.left>=width+gap+edge+pad,canRight=W-a.right>=width+gap+edge+pad;
  let top=Math.round((H-a.height)/2);
  if(!canLeft&&!canRight){
   const enough=H-a.height>=room+2*edge;
   if(!enough||a.top<edge+pad||a.bottom>H-edge-pad||(a.top<room&&H-a.bottom<room)){
    top=enough?Math.max(edge+pad,Math.round((H-room-a.height)/2)):edge+pad;
   }else top=a.top
  }else if(a.top>=pad+edge&&a.bottom<=H-pad-edge)top=a.top;
  if(Math.abs(a.top-top)>2)window.scrollTo({top:Math.max(0,scrollY+a.top-top),behavior:'instant'});
  a=target.getBoundingClientRect()
 }
 let left=cap(a.left-pad,4,W-4),right=cap(a.right+pad,left,W-4),top=cap(a.top-pad,4,H-4),bottom=cap(a.bottom+pad,top,H-4);
 if(target.matches('.ax-discussion')){
   const head=q('.ax-discHead',target).getBoundingClientRect(),turns=q('.ax-turns',target).getBoundingClientRect();
   top=cap(head.top-10,top,bottom-4);
   bottom=cap(turns.bottom+8,top+4,bottom)
 }
 const midX=(left+right)/2,midY=(top+bottom)/2;
 let x=cap(midX-width/2,edge,W-width-edge),y=cap(midY-height/2,edge,H-edge-height),side='';
 if(left>=width+gap+edge-1&&!item.preview){side='left';x=left-width-gap}
 else if(W-right>=width+gap+edge-1){side='right';x=right+gap}
 else if(H-bottom>=height+gap+edge-1){side='under';y=bottom+gap}
 else if(top>=height+edge+gap-1){side='over';y=top-height-gap}
 else{
  const under=H-bottom>=top;
  side=under?'under':'over';y=under?H-edge-height:edge;
  if(!focus&&!item.preview){
   if(under)bottom=Math.max(top+20,y-gap);
   else top=Math.min(bottom-20,y+height+gap)
  }
  if(focus&&top<y+height&&bottom>y){
   const h=Math.max(92,Math.max(H-bottom,top)-edge-gap);
   card.style.maxHeight=px(h);height=card.offsetHeight;
   y=under?H-edge-height:edge
  }
 }
 x=cap(x,edge,W-width-edge);y=cap(y,edge,H-height-edge);
 card.dataset.place=side;card.style.left=px(x);card.style.top=px(y);
 card.style.setProperty('--kg-notch',px(side==='under'||side==='over'?cap(midX-x,29,width-29):cap(midY-y,29,height-29)));
 Object.assign(ring.style,{left:px(left),top:px(top),width:px(right-left),height:px(bottom-top)});
}
function resize(){
 if(!isActive())return;
 if(current()?.launch&&target!==launchTarget70()){move(phase,step);return}
 cancelAnimationFrame(layoutId);layoutId=requestAnimationFrame(()=>layout())
}
const stop=e=>{e.preventDefault();e.stopImmediatePropagation()};
function permitted(node){return node?.closest?.('#kic-trial')||(card&&card.contains(node))||(focus&&focus.contains(node))}
function action(e){
 if(e.target.closest?.('#kic-trial'))return;
 const node=e.target;
 if(!isActive()){
  if(!node.closest?.('.kg-controls'))preferences(false);
  if(node.closest?.('[data-guide-start]')){stop(e);start()}
  else if(node.closest?.('[data-guide-nov]')){stop(e);start(1)}
  else if(node.closest?.('[data-guide-config]')){stop(e);preferences(menu.hidden)}
  else if(node.closest?.('[data-guide-toggle]')){
   stop(e);muted=!muted;
   const ok=flag('disabled',muted);
   if(!muted){flag('seen',done=false);flag('nov',followed=false)}
   preferences(true);
   q('#kg-detail').textContent=ok?(muted?'자동 안내를 껐습니다. 언제든 다시 볼 수 있습니다.':'다음 접속부터 안내를 시작합니다.'):'이 브라우저에 설정을 저장하지 못했습니다.';
  }
  return
 }
 stop(e);
 if(focus&&focus.contains(node)){activate();return}
 const id=node.closest?.('[data-move]')?.dataset.move;
 if(!id||!card.contains(node))return;
 if(id==='trial'){window.KicTrial(forward=>{if(!current()?.trial)return;if(forward)advance();else card.focus({preventScroll:true})});return}
 if(id==='skip')finish();
 else if(id==='activate')activate();
 else if(id==='next')advance();
 else if(id==='prev')previous()
}
function hotkey(e){
 if(document.querySelector('#kic-trial[open]'))return;
 if(!isActive()){
  cancelStart();
  if(e.key==='Escape'&&!menu.hidden){preferences(false);setting.focus({preventScroll:true})}
  return
 }
 if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
 const key=e.key;
 if(key==='Tab'){
  stop(e);
  const list=[...focus?[focus]:[],...all('button:not([disabled])',card)];
  const at=list.indexOf(document.activeElement);
  const dst=at===-1?(e.shiftKey?list.length-1:0):(at+(e.shiftKey?-1:1)+list.length)%list.length;
  list[dst].focus({preventScroll:true})
 }else if(key==='Escape'){stop(e);finish()}
 else if(key==='ArrowRight'||key==='ArrowLeft'){
  stop(e);if(!e.repeat)(key==='ArrowLeft'?previous:advance)()
 }else if((key==='Enter'||key===' ')&&document.activeElement===card){
  stop(e);if(!e.repeat)advance()
 }else if(key==='Enter'||key===' '){
  if(e.repeat||!permitted(document.activeElement))stop(e)
 }else if(['PageDown','PageUp','End','Home'].includes(key)&&!current().preview)stop(e)
}
window.addEventListener('click',action,true);
window.addEventListener('keydown',hotkey,true);
for(const name of ['mousedown','pointerdown','touchstart','dragover','dragenter','drop','contextmenu','auxclick','dblclick','wheel','touchmove']){
 window.addEventListener(name,e=>{
  if(!isActive()){if(!['dragover','dragenter','touchmove'].includes(name))cancelStart();return}
  if(permitted(e.target))return;
  if(current().preview&&['wheel','touchmove','touchstart','pointerdown','mousedown'].includes(name)&&modal.contains(e.target))return;
  stop(e)
 },{capture:true,passive:false})
}
document.addEventListener('focusin',e=>{
 if(isActive()&&card?.isConnected&&!permitted(e.target)){(focus||card).focus({preventScroll:true})}
},true);
modal.addEventListener('cancel',evt=>{if(isActive()){stop(evt);finish()}});
window.addEventListener('popstate',()=>{if(isActive())finish(false,false)},true);
window.addEventListener('resize',resize);
window.addEventListener('orientationchange',resize);
window.visualViewport?.addEventListener('resize',resize);
window.addEventListener('pagehide',()=>{if(isActive())finish(false,false)});
function startIfReady(){
 if(touched||isActive()||query.get('guide')==='off'||muted||window.initFailed||document.hidden||!document.body.dataset.ready)return;
 const atHome=location.hash===''||location.hash==='#home0';
 if(!atHome||done||!api.empty()||scrollY>3||document.querySelector('dialog[open]'))return;
 start(0,false)
}
window.addEventListener('kic-open',async()=>{
 try{await document.fonts.ready}catch{}
 if(!touched)autoTimer=setTimeout(startIfReady,1450)
},{once:true});
document.addEventListener('visibilitychange',()=>{
 if(!touched&&!document.hidden&&!isActive()){
  clearTimeout(autoTimer);autoTimer=setTimeout(startIfReady,1450)
 }
});
})();

// GPT-6 Codex · 접속을 확인한 뒤에만 업무실을 열고 중지하면 페이지의 문서와 권한을 함께 놓는다.
(function(){
'use strict';
const byId=id=>document.getElementById(id),access=byId('access'),loading=byId('start');
const judge=!!document.querySelector('meta[name="kic-judge"][content="live"]');
// 링크 비밀은 로그인 요청에서만 쓰고 주소 표시줄과 기록에서 제거한다.
let pass='';
if(judge&&location.protocol==='https:'&&location.hash.startsWith('#jury=')){
 pass=location.hash.slice(6);
 history.replaceState(null,'',location.pathname+location.search);
 if(!/^[A-Za-z0-9_-]{43}$/.test(pass))pass='invalid'
}
const key='kic46.active' ,workKey='kic46.public',localOrigin=['localhost','127.0.0.1'].includes(location.hostname)&&location.protocol==='http:';
const load=()=>{try{return JSON.parse(sessionStorage.getItem(key)||'null')}catch{return null}};
function forget(){
 for(const k of [key,workKey,'kic46.library','kic46.resume','kic46.transient'])try{sessionStorage.removeItem(k)}catch{}
}
let leaving=false;
window.addEventListener('pagehide',()=>{leaving=true});
let remote=false,mode='demo',token='',closing=false,expires=0,lastTouch=0,idle=900000;
const urls=['filings.js','filing-dates.js','form-text.js','evidence.js','standard.js','scope.js','samples.js','library.js','citation-context.js','covenant-view.js','full.js','secdesk.js','open-items.js','review.js','comparison.js','astra.js','cases.js','runs.js','authority.js','stress.js','demo.js','fixtures.js','inbound.js','report.js','browser-review.js','principles.js','repayment.js','deadlines.js','workcase.js','monitor.js','conditions.js','mail.js','annex.js','timing.js','trial.js','apprentice.js','device.js','watch.js','docket.js','workbook.js','follow.js','collab.js','review-stage.js','history66.js','intake66.js','office.js','guide.js'];
function broken(text='검토 기능을 모두 불러오지 못했습니다. 연결을 확인하고 다시 열어 주세요.'){
 window.initFailed=true;delete document.body.dataset.ready;access.hidden=true;loading.hidden=false;
 byId('boot-progress').hidden=true;byId('boot-percent').textContent='';byId('start-text').textContent=text;loading.querySelector('a').hidden=false;
}
function save(employee){
 if(mode!=='demo')return;
 try{sessionStorage.setItem(key,JSON.stringify({handle:token,employee,expires,remote}))}catch{}
}
function request(path,body=null,opts={}){
 const method=body===null?'GET':'POST';
 return fetch('/api/'+path,{method,cache:'no-store',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Review-Token':token,...(path==='login'&&pass?{'X-KIC-Jury':pass}:{})},...(body===null?{}:{body:JSON.stringify(body)}),...opts});
}
// 일반 접속의 남은 건수는 서버가 계산한다. 심사 접속이나 로컬 실행에는 이 표시를 적용하지 않는다.
let meterEpoch=0,stale=false;
const metered=()=>Number.isInteger(window.KicSession?.info.publicLimit)&&!window.KicSession.info.reviewAccess;
function publishCapacity(value){
 if(!metered())return;
 ++meterEpoch;
 stale=!Number.isInteger(value)||value<0;
 if(!stale)window.KicSession.info.remaining=value;
 window.dispatchEvent(new Event('kic-capacity'))
}
async function capacity(){
 if(!metered())return;
 const at=++meterEpoch;
 try{
  const snapshot=await api('info',null,{signal:AbortSignal.timeout(6000)});
  if(at===meterEpoch)publishCapacity(snapshot.remaining)
 }catch{if(at===meterEpoch)publishCapacity(undefined)}
}
function requireReview70(){
 if(window.KicSession?.info?.reviewAccess==='archive')throw Error('저장된 검토 전용입니다. 새 공시를 분석하려면 실시간 실행판을 여세요.')
}
async function available(){
 requireReview70();
 if(!metered())return;
 await capacity();
 if(stale)throw Error('검토 가능 건수를 확인하지 못해 전송을 멈췄습니다. 다시 확인하세요.');
 if(window.KicSession.info.remaining<1)throw Error('오늘 일반 시연 한도를 모두 사용했습니다. 저장된 검토는 계속 열 수 있습니다.')
}
async function api(path,body=null,opt={}){
 if(!remote||closing)throw Error('이 기능은 이 컴퓨터의 실행판에서 쓸 수 있습니다.');
 if(body&&['filing','device','evidence','jobs'].includes(path))requireReview70();
 const r=await request(path,body,{signal:AbortSignal.timeout(path==='folder/open'?135000:24000),...opt});
 if(r.status===401){lock();throw Error('직원 코드를 다시 입력하세요.')}
 if(r.ok&&['folder/read','inbox/read'].includes(path))return r.arrayBuffer();
 const data=await r.json();
 if(body&&['filing','device','evidence','jobs'].includes(path)&&metered()){
  if(r.ok&&Number.isInteger(data.remaining))publishCapacity(data.remaining);
  else await capacity()
 }
 if(!r.ok){const error=Error(data.error||'실행판의 응답을 확인하세요.');error.status=r.status;throw error}
 return data
}
function lock(){
 if(closing)return;
 closing=true;
 document.body.inert=true;
 document.body.style.visibility='hidden';
 window.dispatchEvent(new Event('kic-stop'));
 if(remote&&token)request('logout',{},{keepalive:true}).catch(()=>{});
 forget();token='';location.replace(location.pathname+location.search)
}
function touch(){
 if(closing)return;
 const now=Date.now();
 if(expires<=now)return lock();
 if(now-lastTouch<20000)return;
 lastTouch=now;
 const update=()=>{if(closing)return;expires=now+idle;save(window.KicSession.employee)};
 if(remote)api('touch',{}).then(update).catch(()=>{});else update()
}
function script(path){
 return new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src=path;s.onload=resolve;s.onerror=reject;document.body.appendChild(s)
 })
}
async function enter(info){
 if(judge&&(!info.judge||info.provider!=='Anthropic'||!info.localModel||!info.models?.basis||!info.models?.counter))return broken('심의관 서버가 응답하지 않습니다. 연결을 확인하고 다시 여세요.');
 if(leaving)return;
 if(window.initFailed)return broken();
 token=info.token||token;
 idle=(info.ttl||900)*1000;expires=Date.now()+1000*(info.idleLeft??900);lastTouch=Date.now();
 const employee=info.employee;
 if(!/^PM-\d{2}$/.test(employee))return login();
 save(employee);
 window.KicSession=Object.freeze({mode,employee,remote,api,lock,workKey,metered,capacity,available,get stale(){return stale},info:{...info,token:undefined}});
 access.hidden=true;access.replaceChildren();loading.hidden=false;
 if(info.reviewAccess==='archive')document.body.dataset.archiveOnly='true';
 document.body.appendChild(byId('inbox-contents').content.cloneNode(true));
 try{
  const phases={'filings.js':'공시 원문과 제출일','review.js':'재무약정 검토 기준','inbound.js':'문서함과 검토서 서식','workcase.js':'승인 조건과 수습 기록','device.js':'심의관 업무 배정과 회신 대조','office.js':'검토함과 사용 안내'};
  const meter=byId('boot-progress'),pct=byId('boot-percent'),caption=byId('start-text');
  const progress=n=>{meter.value=n;pct.textContent=n+'%'};
  progress(0);
  for(const [idx,moduleName] of urls.entries()){
   if(window.initFailed)throw Error();
   if(phases[moduleName])caption.textContent=phases[moduleName]+' 불러오는 중';
   await script(moduleName);
   progress(Math.floor((idx+1)*100/(urls.length+1)))
  }
  if(window.initFailed||!window.Office)throw Error();
  caption.textContent='검토함 준비 완료';progress(100);
  await new Promise(resolve=>setTimeout(resolve,130));
  document.body.dataset.ready='true';
  window.dispatchEvent(new Event('kic-open'));
  for(const type of ['pointerdown','wheel','keydown','touchstart'])document.addEventListener(type,ev=>{if(ev.isTrusted)touch()},{capture:true,passive:true});
  setInterval(()=>{if(!closing&&expires<=Date.now())lock()},3000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()>=expires)lock()});
  window.addEventListener('pageshow',ev=>{if(ev.persisted)lock()});
  window.addEventListener('pagehide',()=>{
   document.body.style.visibility='hidden';
   if(!closing&&mode==='private'){request('logout',{},{keepalive:true}).catch(()=>{});forget()}
  })
 }catch{broken()}
}
function login(){
 if(leaving)return;
 forget();token='';
 if(!window.KicEntry||window.initFailed)return broken();
 loading.hidden=true;access.hidden=false;window.KicEntry(mode);
 const form=byId('ae-login'),pin=byId('ae-key'),submit=byId('ae-submit'),reveal=byId('ae-reveal'),msg=byId('ae-error');
 let errors=[];
 reveal.onclick=()=>{const visible=pin.type==='password';pin.type=visible?'text':'password';reveal.setAttribute('aria-pressed',String(visible));reveal.setAttribute('aria-label',visible?'코드 가리기':'코드 보기');pin.focus()};
 pin.oninput=()=>{msg.textContent='';pin.removeAttribute('aria-invalid')};
 form.onsubmit=async event=>{
  event.preventDefault();if(submit.disabled)return;
  const code=pin.value.replace(/[\s-]/g,'');
  if(!new RegExp('^\\d{'+(mode==='private'?10:6)+'}$').test(code)){
   pin.setAttribute('aria-invalid','true');msg.textContent=mode==='private'?'발급받은 열 자리 코드를 확인하세요.':'숫자 여섯 자리를 입력하세요.';pin.focus();return
  }
  submit.disabled=true;msg.textContent='';
  try{
   let info;
   if(remote){
    const r=await request('login',{code},{signal:AbortSignal.timeout(8000)});
    info=await r.json();if(!r.ok||!info.token)throw Error(info.error||'접속할 수 없습니다.');
   }else{
    errors=errors.filter(t=>Date.now()-t<60000);
    if(errors.length>=5)throw Error('입력 횟수를 초과했습니다. 1분 뒤 다시 시도하세요.');
    if(code!=='381624'){errors.push(Date.now());throw Error('직원 코드가 맞지 않습니다. 다시 입력하세요.')}
    info={employee:'PM-01'}
   }
   pass='';pin.value='';await enter(info);
  }catch(e){pin.value='';pin.setAttribute('aria-invalid','true');msg.textContent=/[가-힣]/.test(e.message)?e.message:'실행판에 연결할 수 없습니다. 다시 열어 주세요.';pin.focus()}
  finally{submit.disabled=false}
 }
 if(innerWidth>840)pin.focus({preventScroll:true})
}
async function boot(){
 let prior=load();
 if(localOrigin||judge){
  try{
   const r=await request('access',null,{signal:AbortSignal.timeout(5000)});
   if(r.ok){const v=await r.json();if(v.app!=='kic-desk-46')throw Error();remote=true;mode=v.mode;if(v.recordedOnly)document.body.dataset.recordedOnly='true'}
   else if(judge||r.status!==404)throw Error()
  }catch{return broken('실행판의 접속 상태를 확인하지 못했습니다. 서버를 확인해 주세요.')}
 }
 if(!pass&&mode==='demo'&&prior?.remote===remote&&prior.expires>Date.now()){
  if(remote&&prior.handle){
   token=prior.handle;
   try{
    const r=await request('info',null,{signal:AbortSignal.timeout(5000)});
    if(r.ok){const info=await r.json();if(info.employee===prior.employee)return enter(info)}
    else if(r.status!==401)throw Error()
   }catch{return broken('접속 상태를 확인하지 못했습니다. 같은 탭에서 다시 열어 주세요.')}
  }else if(!remote&&prior.employee==='PM-01')return enter({employee:prior.employee,idleLeft:Math.min((prior.expires-Date.now())/1000,900)})
 }
 login()
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();

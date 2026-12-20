// GPT-6 Codex · 운용역이 확인한 초안만 작성창으로 넘긴다.
(()=>{
'use strict';
const providers={gmail:'Gmail',outlook:'Outlook'};
const button=id=>'<button type="button" class="km-launch" data-mail="'+id+'">'+(window.KicSession?.info?.recordedOnly?'메일 초안 미리보기':'메일 초안 만들기')+'</button>';
window.KicMail=Object.freeze({button});
let active;
function openDraft(text,deadline){
 if(active)return;
 const header=text.match(/^(?:\uFEFF)?(\[Simulation\]\s*)?Subject\s*[:—-]\s*([^\r\n]*)/i);
 const panel=document.createElement('dialog');active=panel;
 panel.className='km-panel';panel.setAttribute('aria-labelledby','km-title');
 panel.innerHTML=`<form>
 <header><h2 id="km-title">자료 요청 메일</h2><button type="button" aria-label="닫기">×</button></header>
 <label>받는 사람 <input name="to" type="email" maxlength="254" placeholder="선택 사항 · 작성창에서도 입력할 수 있습니다."></label>
 <label>제목<input name="subject" required maxlength="250"></label>
 <label>본문<textarea name="body" required rows="7" maxlength="10000"></textarea></label>
 <label>메일 계정과 작업<select name="provider">
 <option value="gmail">Gmail 작성창 열기</option>
 <option value="outlook">Outlook 365 작성창 열기</option>
 <option value="local">이 PC의 기본 메일 앱 열기</option>
 </select></label>
 <p class="km-note"></p><p role="status"></p>
 <footer><button type="button" class="km-copy">본문 복사</button><button type="submit"></button></footer>
 </form>`;
 const form=panel.querySelector('form'),{subject,body,to,provider}=form.elements,go=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');
 subject.value=header?((header[1]||'')+header[2]).trim():'Covenant review | Request for supporting documents';
 body.value=text.slice(header?.[0].length||0).trim();
 subject.id='mail-subject70';window.KicDue.bind(subject,deadline,null,true);
 body.id='mail-body70';window.KicDue.bind(body,deadline);
 const offline=!!window.KicSession?.info?.recordedOnly;
 if(offline){
  to.disabled=true;to.closest('label').style.display='none';
  provider.replaceChildren(new Option('계정 연결 없음 · 미리보기','preview'))
 }
 const connected=window.KicSession?.info?.draftProviders||[];
 for(const p of connected)if(providers[p])provider.add(new Option(providers[p]+' 연결 계정에 임시저장','save-'+p),0);
 if(connected.length)provider.selectedIndex=0;
 function refresh(){
  if(offline){
   form.querySelector('.km-note').textContent='저장된 검토 전용입니다. 메일의 제목과 본문을 확인하고 복사할 수 있습니다.';
   go.disabled=provider.disabled=true;go.textContent='미리보기 전용';return
  }
  const save=provider.value.startsWith('save-');
  form.querySelector('.km-note').textContent=(save?'실행판에 연결한 개인 계정의 임시보관함에 저장합니다.':provider.value==='local'?'설정된 메일 앱에 제목과 본문을 전달합니다.':'브라우저에서 로그인한 계정을 확인하세요. 작성 링크에 내용이 포함되므로 공개 자료만 사용하세요.')+' 자동 발송하지 않습니다.';
  status.textContent='';go.disabled=false;
  go.textContent=save?'임시저장':'작성창 열기'
 }
 refresh();form.oninput=refresh;provider.onchange=refresh;
 form.querySelector('header button').onclick=()=>panel.close();
 form.querySelector('.km-copy').onclick=async()=>{
  if(!window.KicDue.check(subject)||!window.KicDue.check(body))return;
  try{await navigator.clipboard.writeText(body.value);status.textContent='본문을 복사했습니다.'}
  catch{body.select();status.textContent='선택된 본문을 복사하세요.'}
 };
 panel.onclose=()=>{panel.remove();active=null};
 form.onsubmit=async ev=>{
  ev.preventDefault();if(offline)return;
  if(!window.KicDue.check(subject)||!window.KicDue.check(body))return;
  const chosen=provider.value,mail={to:to.value.trim(),subject:subject.value.trim(),body:body.value.trim()};
  if(!mail.subject||!mail.body||mail.subject.length>250||mail.body.length>10000){status.textContent='제목은 250자, 본문은 10,000자 이내로 입력하세요.';return}
  if(chosen.startsWith('save-')){
   const fields=[...form.querySelectorAll('input,textarea,select,button')];
   fields.forEach(x=>x.disabled=true);panel.oncancel=e=>e.preventDefault();
   status.textContent='임시보관함에 저장 중입니다.';
   let saved=false;
   try{
    const result=await window.KicSession.api('desk',{...mail,action:'mail-draft',provider:chosen.slice(5),confirm:true});
    if(!result.saved)throw Error();
    saved=true;status.textContent='임시보관함에 저장했습니다. 발송 전에 수신자와 내용을 확인하세요.'
   }catch(err){status.textContent=err.status?err.message:'저장 여부를 확인할 수 없습니다. 임시보관함을 먼저 확인하세요.'}
   finally{fields.forEach(x=>x.disabled=false);go.disabled=saved;panel.oncancel=null}
   return
  }
  const enc=encodeURIComponent;
  let url=chosen==='gmail'?'https://mail.google.com/mail/?view=cm&fs=1&to='+enc(mail.to)+'&su=':chosen==='outlook'?'https://outlook.office.com/mail/deeplink/compose?to='+enc(mail.to)+'&subject=':'mailto:'+enc(mail.to)+'?subject=';
  url+=enc(mail.subject);
  const content='&body='+enc(mail.body.replace(/\r?\n/g,'\r\n'));
  if(url.length+content.length>1900){
   status.textContent='긴 본문은 복사한 뒤 작성창에 붙여넣으세요. 제목과 수신자만 전달합니다.';
   if(go.textContent!=='제목만 전달해 열기'){go.textContent='제목만 전달해 열기';return}
  }else{url+=content;status.textContent='작성창에서 계정과 제목, 본문을 확인하세요.'}
  if(chosen==='local')location.href=url;else window.open(url,'_blank','noopener,noreferrer')
 };
 document.body.appendChild(panel);panel.showModal()
}
document.addEventListener('click',e=>{
 const btn=e.target.closest?.('[data-mail]');
 if(!btn||document.querySelector('[data-guiding]'))return;
 const field=document.getElementById(btn.dataset.mail);
 if(field&&!field.disabled&&window.KicDue.check(field,true))openDraft(field.value.trim(),window.KicDue.reference(field))
},true);
window.addEventListener('kic-stop',()=>active?.close());
})();

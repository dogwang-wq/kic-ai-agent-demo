// GPT-6 Codex · 자료를 읽기 전 직원 코드 화면
(function(){
'use strict';
function flow(){
 const card=(name,role,type)=>`<div class="ae-agent ${type}"><svg viewBox="-22 -22 44 44" aria-hidden="true">${Array.from({length:10},(_,i)=>`<ellipse rx="19" ry="10" stroke="currentColor" fill="none" transform="rotate(${18*i})"/>`).join('')}<circle r="3" fill="currentColor"/></svg><span><small>수습 심의관</small><b>${name}</b><em>${role}</em></span></div>`;
 const path=(reverse=false)=>`<svg class="ae-routes" viewBox="0 0 70 220" preserveAspectRatio="none" aria-hidden="true">${[0,1].map(i=>{const y=i?172:48,d=reverse?`M0 ${y} C42 ${y} 25 110 70 110`:`M0 110 C42 110 25 ${y} 70 ${y}`;return `<path d="${d}" stroke="${i?'#4ddec4':'#8ab6ff'}"/><path d="${d}" class="ae-trail" stroke="${i?'#80ffec':'#c1e5ff'}" pathLength="100"/>`}).join('')}</svg>`;
 return `<div class="ae-pipeline" aria-label="검토 절차">
 <div class="ae-origin"><svg viewBox="0 0 76 74" aria-hidden="true"><path d="M5 15h24l7 8h34v41H5Z" fill="#3565cc" stroke="#83aaff"/><rect x="14" y="7" width="46" height="52" rx="4" fill="#d5e8ff" transform="rotate(-8 37 32)"/><rect x="21" y="13" width="39" height="44" rx="3" fill="white"/><path d="M27 19h15m-15 6h26m-26 6h23" stroke="#6792ec" stroke-width="2"/><path d="M5 64l6-27h62l-6 27Z" fill="#4a81ff" stroke="#9ed0ff"/></svg><b>검토 자료</b><small>공시 · 약정서</small></div>
 ${path()}<div class="ae-pair">${card('약정 판독','적용 조항 · 예외','law')}<div class="ae-verify">↓　교차 검증　↑</div>${card('수치 검산','산출 근거 · 한도','math')}</div>${path(true)}
 <div class="ae-deliver"><small>운용역 확인</small><b>검토 결과</b><span>근거표</span><span>판단 보류 사유</span><span>자료 요청서 초안</span></div></div>
 <div class="ae-return"><span>↳</span> 보완 자료 수신 시 <b>보류 항목만 재검토</b></div>`
}
const demo=`<div class="ae-note"><div class="ae-note-head"><b>시연용 직원 코드</b><small>공개 자료만 사용하세요</small></div>
 <div class="ae-code"><b>투자운용역 <span>PM-01</span></b><code>381 624</code></div></div>`;
window.KicEntry=function(mode){
 const real=mode==='private',gate=document.getElementById('access');
 gate.innerHTML=`<div class="ae-wrap">
  <section class="ae-splash">
   <header><svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true"><path fill="#fff" d="m0 31 15-26h6L6 31Zm11 0L23 10l3 6-9 15Zm12 0 6-11 6 11Z"/></svg>AI 심의관</header>
   <div class="ae-outline"><div class="ae-eyebrow"><i></i>대체투자 · 재무약정 검토</div><h1>약정 검토부터 <br>누락 자료 요청까지</h1>
    ${flow()}</div>
   <footer>${document.body.dataset.recordedOnly?'저장된 검토 전용':real?'로컬 실행판':document.querySelector('meta[name="kic-judge"]')?'AI 실시간 검토':'시연 환경' } <i></i> 최종 판단과 발송은 운용역이 맡습니다.</footer>
  </section>
  <section class="ae-body">
   <div class="ae-form">
    <svg viewBox="0 0 40 40" width="42" height="42" fill="none" aria-hidden="true" stroke="#214ee2" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="15" width="28" height="21" rx="5" fill="#edf3ff"/><path d="M12 15v-4a8 8 0 0 1 16 0v4m-8 9v5"/><circle cx="20" cy="24" r="2" fill="#214ee2"/></svg>
    <h2>직원 코드 확인</h2><p>${document.body.dataset.recordedOnly?'저장된 검토 전용 · 아래 시연 코드를 입력하세요.':real?'이 컴퓨터에서 발급한 직원 코드를 입력하세요.':'아래 시연용 코드를 입력하세요.'}</p>
    <form id="ae-login" autocomplete="off" novalidate>
     <label for="ae-key">직원 코드</label>
     <div class="ae-field"><input id="ae-key" autocomplete="off" autocapitalize="off" type="password" inputmode="numeric" maxlength="16" spellcheck="false" required placeholder="${real?'발급받은 코드':'숫자 6자리'}" aria-describedby="ae-error"><button type="button" id="ae-reveal" aria-pressed="false" aria-label="코드 보기"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 12c4-9 16-9 20 0-4 9-16 9-20 0Z"/><circle cx="12" cy="12" r="3"/></svg></button></div>
     <div id="ae-error" role="alert" aria-live="polite"></div>
     <button id="ae-submit" type="submit">검토함 열기 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h17m-7-7 7 7-7 7"/></svg></button>
    </form>
    ${real?'<p class="ae-private">코드는 실행한 터미널에만 표시됩니다.</p>':demo}
    <div class="ae-privacy">${real?'15분 동안 조작이 없으면 접속이 종료됩니다.':'15분 동안 조작이 없으면 접속이 종료됩니다.'}<span class="ae-mobile-note">최종 판단과 발송은 운용역이 맡습니다.</span></div>
   </div>
  </section>
 </div>`;
 return gate
};
})();

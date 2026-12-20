// GPT-6 Codex · 실제 제출 및 실적과 분리된 요청서 위임 연습
(function(G){
'use strict';
let loading=false;
const escape=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
G.KicTrial=async function(done,example){
 if(loading||document.getElementById('kic-trial'))return;
 loading=true;
 let data;
 try{
  data=example?null:await G.KicGate.desk('rehearse');
  if(!example&&data.modes.map(x=>x.mode).join()!=='suggest,suggest,eligible,automatic,locked')throw Error();
 }catch{const x=document.getElementById('kg-desc');if(x)x.textContent='원문과 위임 기준을 불러오지 못했습니다. 다시 시도해 주세요.';else G.alert('위임 조건을 확인하지 못했습니다.');return}
 finally{loading=false}
 if(done&&!document.querySelector('#kg-card [data-move=trial]'))return;
 const dialog=document.createElement('dialog');dialog.id='kic-trial';dialog.setAttribute('aria-label','교정과 위임 체험');
 const root=document.createElement('div'),shadow=root.attachShadow({mode:'open'});
 dialog.append(root);document.body.append(dialog);
 dialog.addEventListener('close',()=>{dialog.remove();done?.(dialog.returnValue==='next')},{once:true});
 shadow.innerHTML="<style>*{box-sizing:border-box}main{font:500 16px/1.55 astraPre,system-ui;word-break:keep-all;overflow-wrap:anywhere;color:#102447;letter-spacing:-.023em;background:white;width:min(1104px,94vw);margin:26px auto;border-radius:22px;overflow:hidden;box-shadow:0 25px 68px #11295729,0 3px 7px #1629410a}\nheader,.line,footer,.tag,.sender,nav{display:flex;align-items:center;justify-content:space-between;gap:12px}\nheader{padding:19px 29px;border-bottom:1px solid #dce5f5;font-weight:760}\nheader b{display:flex;align-items:center;gap:10px}header b:before{content:'';display:inline-block;transform:skew(-22deg);background:#204cf8;width:8px;box-shadow:10px 0 #009bdc;height:19px;margin-right:10px}\nheader span{color:#546883;font-size:14px;font-weight:550}\nsection{display:grid;grid-template-columns:36% 64%}\naside{color:white;background:radial-gradient(ellipse at 100% -15%,#204d83,transparent 63%),#0a1d39;padding:36px 30px}\nsmall{display:block;font-size:13px;font-weight:630;color:#5a7091}\naside small{color:#a8cfff}h3{font-size:24px;margin:5px 0 0;letter-spacing:-.04em}\n.fact{margin:23px 0;color:#aae0ff;padding:17px 18px;border-radius:12px;border:1px solid #4882b380;background:#38659328}\n.fact strong{font-size:26px;color:#65f3d8;display:block;letter-spacing:-.035em;line-height:1.45}.fact .line{font-size:14px;align-items:end;color:white;margin:4px 0 10px}.fact span{color:#c6deff;font-size:14px}\n.sender{justify-content:start;font-size:15px;font-weight:740;color:#6ff1df;gap:9px}.sender i{height:21px;width:21px;border-radius:100%;background:repeating-radial-gradient(ellipse at 28% 38%,currentColor 0 1px,transparent 1px 3px);box-shadow:0 0 12px #61fbeb3a}.second{color:#b9bdff}\naside p{font-size:15px;margin:7px 0 21px 30px;color:#f2f6ff;line-height:1.65}\ndetails{border-top:1px solid #afc9f338;padding-top:16px;color:#d7e9ff;font-size:14px}summary{cursor:pointer;font-weight:650}blockquote{margin:12px 0;padding:10px;background:#051630;border-radius:7px;word-break:normal}\narticle{padding:32px 38px;display:flex;flex-direction:column;min-width:0}\nbutton{cursor:pointer;border:0;font:inherit;font-weight:650;color:#3f577a;letter-spacing:-.02em;background:transparent;padding:9px;border-radius:8px}button:hover{background:#ecf3ff}button:focus-visible,summary:focus-visible{outline:3px solid #009edf;outline-offset:3px}\nnav{align-items:stretch;gap:7px}nav button{padding:8px 0;text-align:left;font-size:14px;flex:1;border-top:3px solid #dfe7f5;border-radius:0;color:#647794}nav .on{color:#144be5;border-color:#144be5;font-weight:780}nav .past{color:#007a70;border-color:#06bdab}\nh1{margin:15px 0 7px;font-size:28px;line-height:1.35;letter-spacing:-.048em}\n.lead{color:#475f80;margin:0 0 20px}\n.paper{border:1px solid #cddbf0;border-radius:14px;overflow:hidden}\n.tag{background:#f3f7ff;border-bottom:1px solid #e1e9f5;padding:12px 19px;font-size:15px;font-weight:720}\n.tag span{font-size:13px;color:#194aba}.doc{padding:18px 20px 19px}.doc p{margin:6px 0 1px;font-weight:590;line-height:1.7}.doc small{font-size:13px}\nmark,del{background:#fff0d6;color:#8b5200;padding:2px 1px}del{color:#80503c;background:#fff1e6;text-decoration-thickness:1.5px}\nhr{height:1px;border:0;background:#e4ebf7;margin:16px 0}\n.new{color:#00766a}.doc .new+p{color:#006e61}.change{border-radius:10px;background:#e8f7f4;color:#126754;padding:13px 16px;margin:16px 0 23px;font-size:15px}.flow{display:grid;grid-template-columns:1fr auto 1.4fr;align-items:center;gap:16px;font-size:13px}.flow div:first-child{color:#47617b}.flow strong{display:block;font-size:16px;margin-top:2px}.flow span{font-size:22px}.doc p{text-wrap:pretty}@media(max-width:510px){.flow{display:flex;flex-direction:column;gap:6px;align-items:stretch}.flow span{display:none}.flow strong{font-size:14px;margin:0}.flow div{display:grid;grid-template-columns:54px auto;align-items:baseline}}\nfooter{margin-top:auto;border-top:1px solid #e0e9f7;padding-top:17px}footer button{font-size:15px}.primary{padding:12px 19px;color:white;background:#1248d7;box-shadow:0 4px 12px #2452d221}.primary:hover{background:#123bae}\n.row{display:grid;grid-template-columns:1fr 1fr;gap:14px;font-size:15px;padding:12px 0;border-bottom:1px solid #e7eff8}.row:last-child{border:0}.row strong{color:#036b62;font-weight:680}\n.scope{font-size:14px;color:#516887;margin:15px 0 21px}\n@media(prefers-reduced-motion:no-preference){.doc,.change{animation:fade .32s ease both}@keyframes fade{from{opacity:.1;transform:translateY(5px)}}}\n@media(max-width:800px){section{display:flex;flex-direction:column}article{order:-1}main{margin:0;width:100%;border-radius:0}header,article,aside{padding:17px}header{align-items:start;flex-wrap:wrap;gap:4px}header span{font-size:12px}nav button{font-size:13px}h1{font-size:23px}.lead,.doc p,.row,.change{font-size:15px}.doc,.tag{padding:13px}.tag span{font-size:12px}.primary{padding:10px 14px}footer{flex-wrap:wrap;gap:5px}footer button{font-size:14px}footer .primary{margin-left:auto}}\n@media(max-width:410px){header{padding:10px 15px}article{padding:10px 15px 14px}h1{margin:10px 0 6px;font-size:21px}.lead{font-size:14px;margin:0 0 12px}.change,.scope{font-size:14px;margin:10px 0 14px;padding:10px 12px}.tag,.doc{padding:10px 12px}footer{padding-top:11px}footer button{padding:8px 4px}hr{margin:9px 0}.row{padding:8px 0}.doc p{font-size:14px;line-height:1.55}}\nnav button:disabled{cursor:default;color:#72839b;background:transparent}\n.change,.lead,aside p{text-wrap:pretty}.change br,.lead br,aside p br{display:block;content:\"\";margin-top:.22em}\n\nmain{margin:0;box-shadow:none}header>span{margin-left:auto}\nheader button{padding:5px 8px;font-size:18px;line-height:1.25}\nbutton:focus-visible{outline:3px solid #1caaaa}h1:focus{outline:none}\n@media(max-width:800px){main{width:min(100vw,98vw)}header{display:grid;grid-template-columns:1fr auto;gap:3px}header span{grid-row:2;margin:0}header button{grid-row:1/3;grid-column:2}header b{font-size:15px}nav button{font-size:12px}aside{padding-top:18px}}\n@media(max-width:560px){main{width:100vw}}\n</style><main>\n<header><b>수습 심의관　 /　 자료 요청서 작성</b><span>NRP 8-K와 제4차 변경약정  ·  가상 회신  ·  미발송</span><button data-close aria-label=\"체험 닫기\">×</button></header>\n<section><aside>\n<small>NRP Oil and Gas LLC</small><h3>RBL 대출약정 변경</h3>\n<div class=\"fact\"><small>공시로 확인한 상환 내역</small><div class=\"line\"><strong>1,000만 달러</strong>2016. 3. 21.</div><span>제4차 변경약정 제3.3조와 금액 일치</span></div>\n<div class=\"sender\"><i></i>수치 심의관</div><p>상환액과 상환일은 공시에서 확인했습니다.<br>두 항목을 다시 요청할 필요가 있을까요?</p>\n<div class=\"sender second\"><i></i>약정 심의관</div><p>두 항목은 제외해도 됩니다.<br>수수료 지급 여부는 아직 확인되지 않았으니 증빙을 요청하겠습니다.</p>\n<details><summary>변경약정과 공시 원문 대조</summary><blockquote id=\"fees\"><b>제3.2조 · 수수료 지급</b><br>3.2Fees. The Administrative Agent shall have received the fees separately agreed upon in that certain Fee Letter dated as of the date hereof, among Borrower, the Administrative Agent and the Arranger, including an amendment fee for the benefit of each Lender that has executed and delivered its signature page to this Amendment on or prior to the Fourth Amendment Effective Date in an amount for each such Lender equal to 25.0 basis points (0.250%) of the amount of such Lender’s Applicable Percentage of the aggregate Commitments outstanding as of the Fourth Amendment Effective Date after giving effect to the redetermination of the Borrowing Base pursuant to Section 2 of this Amendment, and all other fees and expenses due to the Administrative Agent, the Arranger and the Lenders required to be paid on the Fourth Amendment Effective Date (including, to the extent invoiced prior to the Fourth Amendment Effective Date, the fees and expenses of counsel to the Administrative Agent) shall have been paid.</blockquote><blockquote id=\"contract\"><b>제3.3조 · 상환</b><br>3.3Borrowing Base Payment. The Borrower shall have prepaid the Borrowings in an amount equal to $10,000,000 concurrently with the redetermination of the Borrowing Base contained in Section 2 of this Amendment.</blockquote><blockquote id=\"filing\">8-K · On March 21, 2016, NRP Oil and Gas LLC, a wholly owned subsidiary of Natural Resource Partners L.P. (“NRP Oil and Gas”), entered into an amendment to its reserve-based revolving credit facility (the “Fourth Amendment”) and repaid $10.0 million thereunder, which reduced the outstanding balance thereunder to $75.0 million.</blockquote></details>\n</aside>\n<article><nav aria-label=\"연습 단계\"></nav><div id=\"content\" aria-live=\"polite\"></div><footer></footer></article></section></main>\n";
 dialog.showModal();

const frame=document.createElement('style');
frame.textContent=`
main{display:flex;flex-direction:column;max-height:95dvh}
header,footer{flex:none}
section{min-height:0;grid-template-rows:minmax(0,1fr)}
article{min-height:0;overflow:hidden;padding:22px 32px 0}
aside{overflow:auto;overscroll-behavior:contain;padding-bottom:20px;scrollbar-gutter:stable}
article nav{flex:none}
#content{min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding-right:5px}
footer{padding:14px 32px;gap:12px;justify-content:flex-end;background:#fff}
footer:before{content:'연습용 문안  ·  실제 권한과 요청서는 유지됩니다';font-size:13px;color:#49607f;margin-right:auto}
footer button{flex:none}
h1{font-size:clamp(22px,2.1vw,28px);margin:16px 0 8px}
.change{margin:14px 0;padding:11px 15px}
aside summary{cursor:pointer}
@media(max-width:800px){
 main{max-height:95dvh}
 section{overflow:auto;overscroll-behavior:contain}
 article,aside{overflow:visible;flex:none;max-width:100%;padding:15px 18px}
 article{padding-bottom:0}
 #content{overflow:visible;padding-right:0}
 footer{padding:10px 16px 12px;gap:5px;box-shadow:0 -6px 14px #1024470b;justify-content:space-between}
 footer:before{display:none}
 footer button{flex:0 1 auto}
}
@media(max-width:560px){main{max-height:100dvh}header{padding-block:12px}h1{font-size:21px}.change{padding:9px 12px;margin-block:11px}}
@media(max-width:365px){footer{padding-inline:10px}footer button{font-size:13px;padding-inline:4px}footer .primary{padding:9px 10px}}
@media(max-height:520px){header,footer{padding-block:6px}article{padding-top:6px}nav button{padding:4px 0}}
`;
shadow.append(frame);
shadow.querySelector('main').append(shadow.querySelector('footer'));
const $=s=>shadow.querySelector(s),steps=['첫 요청서','적용 범위 확인','다음 회신'];
const btn=(n,label,css='')=>`<button data-i="${n}" class="${css}">${label}</button>`;
const line=(a,b)=>`<div class="row"><span>${a}</span><strong>${b}</strong></div>`;
const draft=(title,label,s)=>`<div class="paper"><div class="tag">${title}<span>${label}</span></div><div class="doc">${s}</div></div>`;
let old='상환액과 상환일을 알려 주시고,',rest='수수료 지급 등 나머지 발효 조건을 입증할 자료를 보내 주십시오.';
let compare=`<small>기존 문안</small><p><del>${old}</del> ${rest}</p><hr><small class="new">수정 문안</small><p>${rest}</p>`;
const pages=[
['이미 확인한 내용을 다시 요청하고 있습니다','공시에서 상환액과 상환일을 확인했습니다.<br>요청서에서 두 항목만 제외해 보세요.',draft('자료 요청서 초안','운용역 검토 중',`<small>변경약정 발효 조건</small><p><mark>${old}</mark> ${rest}</p>`), '상환 사실만으로는 변경약정이 발효됐다고 판단할 수 없습니다.',btn(4,'상환액과 상환일 제외','primary')],
['다음 요청서에도 같은 기준을 적용할까요?','서로 다른 자료에서 확인한 세 가지 처리 결과입니다.<br>표현을 다듬어도 기록은 유지됩니다. 같은 사건은 한 번만 인정합니다.',draft('NRP Oil and Gas LLC · RBL 약정','검증 사례',line('금액과 날짜 모두 확인','두 항목 모두 제외')+line('금액만 확인','상환일은 계속 요청')+line('같은 그룹의 다른 차주','기존 요청 유지')), '자동 반영 범위는 이 약정의 상환 내역으로 한정합니다.<br>최종 판단과 발송은 운용역이 담당합니다.',btn(3,'매번 직접 확인')+btn(2,'이 약정에만 자동 반영','primary')],
['심의관이 중복 요청을 제외했습니다','다음 회신이 도착했다고 가정합니다.<br>상환액과 상환일이 일치해 두 항목을 다시 요청하지 않습니다.',draft('자료 요청서 초안','자동 반영 완료',compare),'<div class="flow"><div>위임 전<strong>운용역이 직접 수정</strong></div><span>→</span><div>위임 후<strong>심의관이 수정 · 운용역이 검토</strong></div></div>',btn(3,'직접 확인할 때와 비교')+btn(5,'발송 전 문안 확인','primary')],
['심의관이 수정안을 제안했습니다','같은 약정의 다음 회신에서 상환액과 상환일을 확인했습니다.<br>운용역이 승인하면 초안에 반영합니다.',draft('자료 요청서 초안','승인 대기',compare),'운용역이 반영을 선택할 때까지 기존 문안을 유지합니다.',btn(2,'자동 반영할 때와 비교')+btn(5,'이번 초안에 반영','primary')],
['중복 요청을 제외했습니다','상환 금액과 날짜만 제외하고 나머지 발효 조건은 남겼습니다.',draft('자료 요청서 초안','운용역이 수정',compare),'처음에는 운용역이 수정합니다.<br>이후에는 심의관에게 같은 약정의 <span style="white-space:nowrap">중복 요청을</span> 미리 제외하도록 맡길 수 있습니다.',btn(0,'수정 전으로')+btn(1,'적용 범위 확인','primary')],
['요청서 검토를 마쳤습니다','이 연습에서 바뀐 것은 자료 요청서 문구입니다.<br>변경약정 발효 여부는 증빙을 받은 뒤 운용역이 판단합니다.',draft('발송 전 문안','미발송',`<p>${rest}</p>`),'위임한 업무는 수습 기록에서 확인하거나 중지할 수 있습니다.',btn(1,'위임 범위 다시 보기')+btn(6,'체험 마치기','primary')]
];
if(example){
 const who=escape(example.name),what=escape(example.what),when=escape(example.period),contract=escape(example.contract||'계약 확인 필요');
 const suggestion='확인된 자료는 다시 요청하지 않고, 미확인 항목은 요청서에 남깁니다.';
 $('header span').textContent='이 안건으로 연습 · 가상 회신 · 미발송';
 $('aside').innerHTML=`<small>${when}　·　${contract}</small><h3>${who}</h3><div class="fact"><small>현재 요청 항목</small><strong>${what}</strong></div>
 <div class="sender"><i></i>수치 심의관</div><p>이 자료를 받았다고 가정합니다.<br>계약과 기준일도 일치합니까?</p>
 <div class="sender second"><i></i>약정 심의관</div><p>제출 요건까지 충족한 항목만 제외합니다.<br>다른 계약의 자료라면 요청을 유지합니다.</p><details><summary>연습에 사용하는 정보</summary><p>현재 안건의 요청 항목을 사용합니다. 회신과 검증 이력은 가정이며 실제 문안과 권한은 바뀌지 않습니다.</p></details>`;
 const result=`<small>자료 수신 전</small><p><del>${what} 제출 요청</del></p><hr><small class="new">증빙 대조 후</small><p>이 항목은 재요청하지 않습니다.</p>`;
 const fix=btn(4,'확인한 항목 제외','primary');
 pages[0]=['회신이 도착했다고 가정해 보세요','심의관이 계약과 기준일, 제출 요건을 모두 대조했습니다.<br>이미 확인한 항목을 요청서에서 제외하세요.',draft('자료 요청서 · 연습용','직접 수정',`<p><mark>${what} 제출 요청</mark></p>`),suggestion,fix];
 pages[4]=['중복 요청을 제외했습니다','이번에는 운용역이 직접 수정했습니다.',draft('수정 내역','운용역이 수정',result),'다음 회신부터 심의관에게 맡기는 과정을 연습합니다.',pages[4][4]];
 pages[1][2]=draft('같은 업무의 검증 예시','가상 이력',line('필수 증빙 확인','재요청 제외')+line('일부만 제출','미제출 부분 요청')+line('다른 계약의 자료','기존 요청 유지'));
 pages[1][3]='이 연습은 업무 위임 절차만 보여 줍니다.<br>실제 권한은 수습 기록에서 따로 승인해야 합니다.';
 pages[2][1]='두 번째 회신도 필요 조건을 충족했다고 가정합니다.';pages[3][1]='두 번째 회신에도 같은 기준을 적용합니다.<br>운용역이 선택하면 초안에 반영합니다.';
 for(const i of [2,3])pages[i][2]=draft('다음 회신 · 연습용',i===2?'자동 반영 완료':'승인 대기',result);
 pages[5][1]='연습을 마치면 기존 안건으로 돌아갑니다.';pages[5][2]=draft('자료 요청서 · 연습용','미발송','<p>확인된 항목의 중복 요청을 제외했습니다.</p>');
 pages[5][3]='실제 안건의 증빙과 요청 항목은 변경하지 않았습니다.';
}
let choice=null,edited=false;
function show(n,fromScope=false){
if(n===6)return dialog.close('next');if(n===0){choice=null;edited=false}
if(n===4){edited=true;choice=null}
if(fromScope)choice=n;
if(n===1)choice=null;
if(n===5&&choice===null)return;

let [h,d,body,help,actions]=pages[n],k=[0,1,2,2,0,2][n];
if(!example&&n===5&&choice===3)help='운용역이 승인한 이번 요청서에만 반영했습니다.<br>다음 요청서도 운용역의 승인 후 수정합니다.';
if(k===2&&n!==5&&n!==choice){
h='비교 예시 · '+(n===3?'매번 직접 확인하는 경우':'자동 반영을 선택한 경우');
actions=btn(choice,'선택한 방식으로 돌아가기','primary');
}
$('nav').innerHTML=steps.map((l,i)=>{
const lock=i===1&&!edited||i===2&&choice===null;
const item=btn(i===2?choice:i,(i<k?'✓ ':('0'+(i+1)+'　'))+l,i===k?'on':i<k?'past':'');
return lock?item.replace('<button ','<button disabled '):item}).join('');
$('#content').innerHTML=`<h1>${h}</h1><p class="lead">${d}</p>${body}<div class="change">${help}</div>`;
$('footer').innerHTML=actions;
$('#content').scrollTop=0;$('section').scrollTop=0;
dialog.scrollTop=0;
 if(dialog.open){$('h1').tabIndex=-1;$('h1').focus({preventScroll:true});dialog.scrollTop=0}
}
shadow.addEventListener('click',e=>{if(e.target.closest('[data-close]'))return dialog.close();const b=e.target.closest('[data-i]');if(b&&!b.disabled)show(+b.dataset.i,!!b.closest('footer')&&!!shadow.querySelector('nav button:nth-child(2).on'))});
show(0);

}
})(window);

// GPT-6 Codex · 검토서. 스크립트·원격 글꼴·원격 이미지 없이 한 파일로 저장
(function(G){
'use strict';
if(typeof window==='object'&&window.initFailed)return;
const R=G.KicReview||require('./review.js');
const e=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const clock=t=>new Date(t).toLocaleString('sv-SE',{timeZone:'Asia/Seoul',hour12:false}).slice(0,16)+' KST';
const role={basis:'약정 검토',counter:'차주 관점',single:'단독 검토'};
const keyname={actual:'당기 공시 비율',limit:'기본 한도',cost:'개장 전 비용'};
const fmt=n=>Number(n.toFixed(9));
const sheet=`
*{box-sizing:border-box}html{font:15px/1.65 Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;color:#1b2d4a;background:#e9edf5;font-variant-numeric:tabular-nums;word-break:keep-all;overflow-wrap:anywhere}
body{max-width:850px;margin:25px auto}main{display:block}
section{background:white;padding:43px 52px;margin:18px auto;box-shadow:0 5px 18px #2537740c}
header,footer,.meta{display:flex;gap:12px;align-items:baseline;justify-content:space-between;flex-wrap:wrap}
header{padding-bottom:12px;border-bottom:2px solid #163bbe;font-weight:700;color:#1f43c6}
h1,h2,h3,p,ul{margin:0}h1{font-size:2.05rem;letter-spacing:-.045em;margin:18px 0 3px;line-height:1.27;color:#0e2043}
h2{font-size:1.16rem;letter-spacing:-.03em;margin:22px 0 7px}h3{font-size:1rem}
strong,b{font-weight:700}small,.minor,footer{font-size:.84rem;color:#4f617b}a{color:#1944bd;text-decoration:none;border-bottom:1px solid #c5d5ff}p+p{margin-top:6px}
.lead{border-left:4px solid #2546d4;background:#f0f5ff;padding:16px 19px;margin:17px 0}.lead strong{font-size:1.42rem;display:block;color:#0e307a;letter-spacing:-.04em}
.lead p{margin:4px 0 0}.flag{color:#92410c;display:inline-block;margin-left:10px}
table{width:100%;border-collapse:collapse;text-align:left;font-size:.9rem}
th{background:#edf2fa;color:#46577b}td,th{padding:8px 9px;vertical-align:top;border-bottom:1px solid #dde3ef}
td:first-child{font-weight:650;min-width:4rem}td .tags{display:block}
li{margin:3px 0}ul{padding-left:18px}.tag{font-size:.78rem;font-weight:bold;display:inline-block;margin-right:4px}
.value{font-weight:700;color:#143dba}article{padding:10px 0;border-bottom:1px solid #dae0eb}
article p{font-size:.91rem}article small{display:block}article:target{background:#f8f1df}
footer{border-top:1px solid #cfd8e7;margin-top:22px;padding-top:10px}
[lang=en]{word-break:normal;line-height:1.57}.draft{padding:16px 0;white-space:pre-wrap;color:#0e2043;font-size:1rem}
#source p{font-size:.86rem;margin-top:6px}.aside{background:#fff7e7;color:#71380d;padding:11px 14px; margin:14px 0;font-size:.94rem}
.quarters{border-block:1px solid #c5d5ed;margin:12px 0;padding:10px 0}
.qrow{display:grid;grid-template-columns:5.5em 1fr 5em;align-items:center;margin:4px 0;gap:.7em;font-size:.92rem}
.qrow span:last-child{text-align:right;font-weight:700}.track{position:relative;display:block;border-bottom:1px solid #bcc7db}
.track i{position:absolute;display:block;height:.6em;top:-.3em;background:#2451c8;border-left:1px solid #143675;border-right:1px solid #143675}
.qrow+.qrow i{background:#b46501;border-color:#804400}.quarters p{font-size:.87rem}
@media screen and (max-width:680px){body{margin:0 auto}section{margin:8px auto;padding:20px 15px}html{font-size:14px}th,td{padding:7px 4px}h1{font-size:1.65rem}}
@page{size:A4 portrait;margin:15mm 17mm 16mm}
@media print{html{font-size:10.3pt;line-height:1.55;background:white;-webkit-print-color-adjust:exact;print-color-adjust:exact}body,section{margin:0;padding:0;max-width:none;box-shadow:none}section+section{break-before:page}thead{display:table-header-group}tr,article,.lead,footer{break-inside:avoid}h1,h2,h3,header,summary{break-after:avoid}article,th,td{padding-top:5pt;padding-bottom:5pt}h2{margin-top:12pt}.draft{font-size:11pt}a{color:#163bbe}p{orphans:3;widows:3}}
`;
function render({entry,contracts,edits={},reply={},previous,kind,savedBy='',at=new Date().toISOString()}){
 const r=entry.report,t=entry.receipt,i=r.i,caseName=e(r.meta.name),term=e(r.meta.period),time=e(clock(entry.when));
 const w=entry.watch,device=r.device,model=device?.result;
 const blocked=r.withdrawn||device?.disputed&&device.message||'';
 const recipient=r.recipient==='manager'?'외부 운용사':'차주 재무 담당자';
 const metric=e(r.form?.metric||w?.metric||R.metric(i)),available=r.ids;
 const tag=ids=>[...new Set((ids||[]).filter(k=>available.includes(k)))].map(k=>'<a class="tag" href="#src-'+e(k)+'">'+e(k)+'</a>').join(' ');
 const ul=x=>'<ul>'+x.map(v=>'<li>'+e(v)+'</li>').join('')+'</ul>';
 const header=(n,title)=>'<header><span>AI 심의관　 /　'+n+'　'+title+'</span><small>'+caseName+'　'+term+'</small></header>';
 const foot='<footer><span>운용역 검토용　·　준수 여부 미확정　·　외부 발송 안 함</span><span>'+(savedBy?e(savedBy)+'　':'')+time+'</span></footer>';
 const envelope=i<3||r.caseId!=null?'검토 기준일　'+term+'　 ·　 공개 자료 확인일　'+e(r.cutoff):'검토 기준일　'+term+'　 ·　 '+(w?'수신함에서 받은 자료':'직접 입력한 자료');
 const facts=r.cross[0].verified,amount=x=>x.key==='cost'?e(x.val*100)+'만 달러':e(x.val)+e(r.unit);
 const arithmetic=!blocked&&r.main&&r.termsReady&&(i!==3||r.comparisonVerified)?'<p><b>기재값 차이</b>　'+e(r.l)+e(r.unit)+' − '+e(r.a)+e(r.unit)+' = '+e(fmt(r.main.gap))+e(r.main.unit)+((r.caseId??i)===1?'　각 문서의 지표 정의와 산식을 따로 확인해야 합니다.':'')+'</p>':'';
 const quarters=(r.caseId??i)===0&&r.termsReady&&!r.flags.length&&R.quarterMargins(r.rows);
 const amount100=n=>(n/100).toFixed(2)+'배';
 const plot=quarters?'<div class="quarters"><div class="meta"><b>두 분기 말의 한도 여유</b><small>공통 눈금　4.00배부터 5.00배까지</small></div>'+
 quarters.map((x,j)=>'<div class="qrow"><span>'+x.stamp+'</span><span class="track"><i style="left:'+(x.ratio-400)+'%;width:'+(x.limit-x.ratio)+'%"></i></span><span>'+((x.limit-x.ratio)/100).toFixed(2)+'배</span></div>').join('')+
 '<p>'+quarters.map((x,j)=>(j?'3월':'12월')+'　공시 '+amount100(x.ratio)+' · 한도 '+amount100(x.limit)+'　'+tag(x.refs)).join('　　 ')+'</p><p>공시 비율은 '+amount100(quarters[1].ratio-quarters[0].ratio)+' 올랐고 기본 한도는 '+amount100(quarters[0].limit-quarters[1].limit)+' 내려갔습니다. 남은 여유가 '+amount100(quarters[1].ratio-quarters[0].ratio+quarters[0].limit-quarters[1].limit)+' 줄었습니다.</p></div>':'';
 const stress=r.sim?'<p><b>가정</b>　담보부 순부채 고정 · 약정 EBITDA '+e(r.plan.cut)+'% 감소</p><p>'+e(r.a)+' ÷ (1 − '+e(r.plan.cut)+' ÷ 100) ≈ '+e(r.sim.ratio.toFixed(9))+'배　·　기본 한도 '+e(r.sim.relation)+'　'+tag(['H1','H5','H6'])+'</p><small>기재된 비율로 계산한 가정입니다. 실제 약정 위반 여부는 확인되지 않았습니다.</small>':r.plan.goal==='stress'?'<p>계산에 필요한 수치나 산식이 없어 가정 검산을 중단했습니다.</p>':'';
 const rows=facts.map(q=>'<tr><td>'+e(keyname[q.key])+'</td><td class="value">'+amount(q)+'</td><td>'+tag([q.id])+e(r.rows.find(s=>s.id===q.id)?.where)+'</td></tr>');
 if(r.secondary)rows.push('<tr><td>공시상 한도</td><td>'+e(r.secondary.value)+'</td><td>'+tag([r.secondary.id])+e(r.secondary.why)+'</td></tr>');
 if(i===3&&r.caseId==null){
  for(const [k,value,label] of [['actual',r.a,'입력 비율'],['limit',r.l,'입력 한도']])if(value!=null)rows.push('<tr><td>'+label+'</td><td class="value">'+e(value)+e(r.unit)+'</td><td>'+tag(r.form?r.rows.filter(v=>v.kind===k).map(x=>x.id):r.claims.filter(x=>x.key===k).map(x=>x.id))+' 원본 확인 필요</td></tr>')
 }
 const list=reply.requested||r.items;
 const requests=list.map((q,n)=>{
  const pair=reply.values?.[n]||{},status=pair.checked&&pair.file?.trim()&&pair.proof?.trim()?'수기 대조':pair.proof||pair.file?'미완료':'확인 필요';
  return '<tr><td>'+String(q.number||n+1).padStart(2,'0')+'</td><td>'+e(q.what)+'</td><td>'+(tag(q.refs)||'추가 증빙')+'</td><td>'+status+'</td></tr>'
 }).join('');
 const changes=r.changes.map(c=>'<tr><td>'+e(c.from.map(x=>role[x]).join(' · '))+'</td><td>'+e(c.before)+'</td><td class="value">'+e(c.after)+'</td></tr>').join('');
 const reasoning=t?t.steps.map(s=>'<article><h3>'+e(role[s.role])+'　<small style="display:inline">'+(s.phase==='independent'?'독립 검토':'상호 검증')+' · '+e(s.model)+'</small></h3><p>'+e(s.answer.challenge)+'　'+tag(s.answer.observations.map(o=>o.id))+'</p></article>').join(''):
 (model?.kind==='server-llm'?'<p>'+e(model.placement?.replay?'저장된 Claude 검토를 재생했어요. 새로 전송하지 않았어요.':'Claude 두 모델이 독립 검토와 상호 검증을 수행했어요.')+' 근거 행과 계산을 별도로 대조했어요.</p>':'<p>이 검토는 브라우저에서 원문과 수치를 대조했어요. 검증을 마친 외부 모델 결과는 없어요.</p>')+[r.basis,r.counter].map(p=>'<article><b>'+e(p.model)+'</b>　'+(tag(p.leads.map(x=>x.id))||'찾은 후보 없음')+'</article>').join('');
 const receiptInfo=w?'<h2>수신 기록</h2><p>'+e(w.kind==='drive'?'Drive 동기화 폴더':'로컬 폴더')+'　'+e(clock(w.at))+'　'+e(w.readAt?'담당자 수신 확인 '+clock(w.readAt):'담당자 확인 전')+'</p>'+
 (w.contract?'<p>계약 번호　'+e(w.contract)+'</p>':'')+
 (w.replacedBy?'<div class="aside">더 최근에 받은 자료가 있습니다. 이 문서는 이전 검토 기록입니다.</div>':'')+
 w.files.map(f=>'<article><b>'+e(f.name)+'</b>　'+tag(r.rows.filter(x=>x.file===f.name).slice(0,8).map(x=>x.id))+'<small>본문 지문　'+e(f.hash)+'</small></article>').join('')+
 (w.removed?.length?'<p>목록에서 빠진 파일　'+e(w.removed.join(', '))+'</p>':''):'';
 const deviceInfo=device?'<h2>AI 검토</h2><p>'+e(device.hold||G.KicDevice?.stages[device.stage]||device.stage)+'　'+e(device.message)+'</p>'+
 (model?'<p class="minor">'+e(model.engine)+'　'+e(model.assignment||'')+'　·　'+(model.kind==='server-llm'?'서로 다른 두 언어 모델이 따로 검토한 뒤 상대 의견을 원문에 대조했습니다.':model.kind==='classifiers'?'두 분류기와 규칙으로 대조했습니다.':'한 모델이 역할별로 따로 읽었습니다.')+' 아래 의견은 담당자가 다시 확인해야 합니다.</p>'+
 model.steps.map(s=>'<article><h3>'+e(s.role==='basis'?'약정 검토':'수치 검산')+'　'+e(s.phase==='independent'?'독립 검토':'상호 검증')+'　'+e(s.seconds)+'초</h3><p>'+e(model.kind==='server-llm'?(s.concern||((r.caseId===1&&/제출된|제출한/.test(s.answer.note))?'확인 필요 · 제출 여부와 서명 권한이 확인되지 않았습니다.':s.answer.note)):G.KicDevice?.questions[s.answer.issue]||s.answer.issue)+'</p><p>인용한 행　'+(tag([s.answer.reported,s.answer.limit,...(s.reference&&s.reference!=='NA'?[s.reference]:[])])||'미확인')+'　·　'+e(s.linked?'행 대조 일치':'근거 재확인')+'</p><small>'+(s.concern?'자동 반영에서 제외한 의견　':'검토 의견　')+e(s.answer.note)+(s.repeat?' · '+e(s.repeat):'')+'</small><small>의견 지문　'+e(s.outputHash)+'</small>'+
 (s.reads?.length?'<small>대조한 의견 지문　'+s.reads.map(x=>e(x)).join(' · ')+'</small>':'')+'</article>').join(''):''):'';
 const sources=r.rows.map(x=>{
  const plus=R.context71(x);
  const supplement=plus?'<aside class="aside"><h3>추가 대조　제2차 변경약정 제1.2조와 제1.6조</h3><p>'+e(plus.rule)+' '+e(plus.limit)+'</p><p>'+e(plus.dates)+'</p><p lang="en">'+e(plus.restriction)+'</p><p lang="en">'+e(plus.definition)+'</p><small>기존 AI가 인용한 H5 다음의 제한 조항과 완화기간 정의를 별도로 대조한 자료입니다.</small></aside>':'';
  const remote=x.id[0]!=='U'&&R.db.sources[x.file],origin=remote?.source;
  const href=origin&&/^https:\/\/www\.sec\.gov\/Archives\//.test(origin)?'<a rel="noreferrer" href="'+e(origin)+'">SEC 원문 ↗</a>　공시 '+e(R.filed[x.file]?.filingDate):'탭에 넣은 자료';
  return '<article id="src-'+e(x.id)+'"><h3>'+e(x.id)+'　'+e(x.label||x.file)+'</h3><small>'+href+'　·　'+e(x.where)+(x.match?'　·　'+e(x.match)+'와 문구 일치':'')+(x.quarantined?'　·　판단 근거에서 제외':'')+'</small><p'+(remote?' lang="en"':'')+'>'+e(x.text)+'</p>'+supplement+'</article>'
 }).join('');
 const corrections=(edits.changes||[]).map(v=>'<p>'+e(clock(v.time))+'　'+(v.reason?'보완 요청　'+e(v.reason):'수정본 보관')+'</p>').join('');
 const extra=previous?.report;
 const trail=extra?'<h2>직전 검토와 비교</h2><p>'+e(extra.heading)+'　→　'+e(r.heading)+'</p><p class="minor">이번에 확인한 원문　'+(tag(r.ids.filter(id=>!extra.ids.includes(id)&&!id.startsWith('U')))||'추가 없음')+'</p>':'';
 const follow=contracts?contracts.map(c=>'<h2>'+e(c.label)+' · '+e(c.metric)+'</h2><p>'+e(c.borrower)+' · 미결 '+c.requests.length+'건 · '+(c.due?'회신 기한 '+e(c.due):'회신 기한 미지정')+'</p>'+
  (c.note?'<p>운용역 메모　'+e(c.note)+'</p>':'')+
  c.closed.map(x=>'<p>확인　'+e(x.what)+' · '+e(x.note)+'</p>').join('')+
  c.sources.map(x=>'<p>수신　'+e(x.file)+' · '+e(x.trial?'시험용 회신':x.reason||x.status)+' '+e(x.refs.join(' · '))+'</p>').join('')
 ).join(''):reply.any?'<h2>회신 수기 대조　'+Number(reply.done||0)+' / '+list.length+'</h2>'+reply.values.map((p,n)=>p.file||p.proof?'<article><b>'+e(list[n].what)+'</b><p>'+e(p.file)+'</p><p>'+e(p.proof)+'</p></article>':'').join(''):'';
 return `<!doctype html><!-- GPT-6 Codex --><html lang="ko"><head><meta charset="utf-8">
 <meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; object-src 'none'">
 <title>${caseName} · ${term} 약정 검토서</title><style>${sheet}</style></head><body><main>
 <section>${header('01','약정 검토서')}
 <h1>${caseName}　${metric}</h1><p class="minor">${envelope}</p>
 <div class="lead"><strong>${e(blocked?'검토 보류':r.heading)}</strong><p>${e(blocked||r.factsLine)}</p><p>${e(blocked?'아래 수치와 문안은 당시 검토 기록입니다. 다시 확인할 때까지 사용을 보류하세요.':r.firstIssue)}</p></div>
 <h2>근거표</h2>
 ${rows.length?'<table><thead><tr><th>대조 항목</th><th>기재값</th><th>근거</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>':'<p>대조할 기재값을 확보하지 못했습니다.</p>'}
 ${arithmetic}${plot}${stress}
 ${r.form?.open?.length?'<h2>다시 읽을 항목</h2>'+r.form.open.map(q=>'<article><b>'+e(q.tag)+'</b> '+tag([q.id,q.related].filter(Boolean))+(q.next?'<p>'+e(q.next)+'</p>':'')+(q.id?'<p>'+e(r.rows.find(l=>l.id===q.id)?.text)+'</p>':'')+'</article>').join(''):''}
 ${!blocked&&r.calc?.ratio!=null?'<h2>입력 산출표 검산</h2><p>'+e(r.calc.n.val)+' ÷ '+e(r.calc.d.val)+(r.calc.unit==='%'?' × 100':'')+' ≈ '+e(r.calc.ratio.toFixed(9))+e(r.calc.unit)+' '+tag([r.calc.n.id,r.calc.d.id])+'</p><p>'+e(r.calc.money)+' 기준　'+(r.calc.above?'반올림 전 기본 한도 초과':r.l!=null?'반올림 전 기본 한도 이내':'한도 미확인')+'</p>':''}
 <h2>운용역이 확인할 항목　${list.length}건</h2>
 <table><thead><tr><th>순서</th><th>자료 요청 항목</th><th>근거</th><th>회신</th></tr></thead><tbody>${requests}</tbody></table>
 <p class="minor">검토 담당　투자운용역　 ·　 요청 대상　${recipient}　 ·　 수신인과 회신 기한은 담당자가 정합니다.</p>
 ${edits.reason?'<div class="aside">요청서 보완 요청　'+e(edits.reason)+'</div>':''}${foot}</section>
 <section>${header('02','판단을 멈춘 기록')}
 <h1>${e(r.firstIssue)}</h1>${entry.input?.query?'<p>맡긴 일　'+e(entry.input.query)+'</p>':''}<p>${e(r.direct?.question||r.reason)}</p>
 ${r.direct?'<p><b>'+(r.items.length?'요청서에 반영한 항목':'운용역 확인')+'</b>　'+e(r.direct.request)+' '+tag(r.direct.evidence)+'</p>':''}
 <p class="minor">${e(kind)}　·　${time}　·　${e(w?'문서함 수신 자료 대조':r.direct?'직접 입력한 자료 대조':R.emphasis[r.plan.goal])}</p>
 ${r.omit.length?'<p>제외한 문단　'+e(r.omit.join(' · '))+'</p>':''}
 ${r.timeLocked.length?'<p>확인일 이후 공개　'+e(r.timeLocked.join(' · '))+'</p>':''}
 ${r.flags.length?'<div class="aside">'+ul(r.flags)+'</div>':''}
 ${r.secondary?'<p>'+e(r.secondary.why)+'</p>':''}
 ${receiptInfo}${trail}<h2>${t?'검토 의견과 반론':'두 방식으로 찾은 문단'}</h2>
 ${t&&!t.checks.sourceAndValue?'<div class="aside">검증되지 않은 AI 답변이 있어 문구 반영을 멈췄습니다. 아래는 검토 이력입니다.</div>':''}
 ${reasoning}${deviceInfo}
 ${changes?'<h2>상호 검증 후 바뀐 요청</h2>'+(r.changes.some(x=>x.key==='election')?'<p>기존 H5 인용과 별도로 제한 기간을 대조해 요청 문안을 구성했습니다.</p>':'')+'<table><thead><tr><th>제안한 역할</th><th>처음 문안</th><th>반영한 문안</th></tr></thead><tbody>'+changes+'</tbody></table>':''}
 ${r.applied.length?'<p>담당자가 시험 후 적용한 문구　'+e(r.applied.map(k=>R.policies[k].title).join(' · '))+'</p>':''}
 ${follow}${foot}</section>
 <section>${header('03','자료 요청서')}<h1>${contracts?'계약별 문안':edits.reason?'보완 요청 문안':edits.text?'수정한 문안':'영문 초안'} <span class="flag">미발송</span></h1>
 ${blocked?'<div class="aside">사용 보류　'+e(blocked)+'</div>':''}<p>${recipient}에게　·　${e(clock(at))} 저장</p>
 <p class="minor">수신 주소와 서명은 비워 두었습니다. 실제 수신인과 공개 범위는 운용역이 확인하세요.</p>
 ${edits.reason?'<div class="aside">보완 요청 사유　'+e(edits.reason)+'</div>':''}
 ${contracts?contracts.map(c=>'<article><h2>'+e(c.label)+' · '+e(c.metric)+(c.edited?' · 수정본':'')+'</h2>'+(c.hold?'<div class="aside">문안 사용 보류 · '+e(c.hold)+'</div>':c.draft?'<div class="draft" lang="en">'+e(c.draft)+'</div>':'<p>작성된 요청이 없어요.</p>')+'</article>').join(''):'<div class="draft" lang="en">'+e(edits.text||r.draft)+'</div>'}
 ${corrections?'<h2>수정과 보완 요청 기록</h2>'+corrections:''}${foot}</section>
 <section id="source">${header('04','검토 원문')}<h1>선택한 근거　${r.rows.length}개</h1><p class="minor">${i<3?'공시 자료는 SEC 원문에 연결됩니다. ':''}첨부 행은 진위가 확인되지 않은 자료입니다.</p>${sources||'<p>선택한 시점까지 공개된 원문이 없습니다.</p>'}${foot}</section>
 </main></body></html>`
}
if(typeof module==='object'&&module.exports)module.exports={render};else G.KicReport={render};
})(globalThis);


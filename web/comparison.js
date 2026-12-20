// GPT-6 Codex · 직접 입력한 안건의 한 기준일 비교. 선택한 원문의 행을 모르면 그리지 않는다.
(function(G){
'use strict';
const safe=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const scale=1000000n;
function micro(raw){
 const text=String(raw);
 if(!/^\d{1,12}(?:\.\d{1,6})?$/.test(text))return null;
 const [i,d='']=text.split('.');
 return BigInt(i)*scale+BigInt(d.padEnd(6,'0'))
}
function display(x){
 const integer=(x/scale).toLocaleString('en-US');
 const fractional=(x%scale).toString().padStart(6,'0').replace(/0+$/,'').padEnd(2,'0');
 return integer+'.'+fractional
}
function check(r){
 if(r?.i!==3)return null;
 const evidence=key=>{
  const row=r.form?r.rows.find(q=>q.kind===key):r.rows.find(q=>r.claims.some(c=>c.key===key&&q.id===c.id));
  if(!row||row.quarantined)return null;
  return row
 };
 const a=evidence('actual'),l=evidence('limit');
 const stop=reason=>({ready:false,a,l,reason});
 if(r.withdrawn)return stop(r.withdrawn);
 if(r.device?.disputed)return stop('심의관이 고른 근거와 수치 대조 결과가 다릅니다. 원문을 다시 확인하세요.');
 if(!r.eligible||r.form&&!r.form.closed)return stop(r.firstIssue);
 if(!r.comparisonVerified&&r.flags.length)return stop(r.firstIssue);
 if(!r.main||!r.termsReady||r.a==null||r.l==null||!a||!l)
  return stop(!a&&!l?'보고 비율과 약정 한도가 적힌 자료가 필요합니다.':!a?'해당 기준일의 보고 비율을 확인해 주세요.':'같은 날 적용된 약정 한도를 확인해 주세요.');
 if(!r.comparisonVerified)return stop(r.firstIssue);
 if(!['배','%'].includes(r.unit))return stop('보고 비율과 약정 한도의 단위를 확인해 주세요.');
 const actual=micro(r.a),limit=micro(r.l);
 if(actual===null||limit===null||limit<=0n||(!r.form&&r.claims.some(c=>(c.key==='actual'||c.key==='limit')&&
    (c.unit!==r.unit||micro(c.val)!==(c.key==='actual'?actual:limit)))))
  return stop('원문의 숫자와 단위를 한 가지로 확인할 수 없습니다.');
 const gap=actual>limit?actual-limit:limit-actual;
 return {ready:true,actual,limit,a,l,unit:r.unit,amount:display(actual)+r.unit,bound:display(limit)+r.unit,
   gap,delta:display(gap)+(r.unit==='%'?'%p':'배'),relation:actual>limit?'above':actual<limit?'below':'at'}
}
// 차이를 확대해도 같은 눈금을 공유한다. 백만분의 일 단위로 먼저 뺀 뒤 좌표만 소수로 바꾼다.
function range(p,mode){
 if(!p?.ready)return null;
 const high=p.actual>p.limit?p.actual:p.limit;
 const full=mode==='all';
 // 가까운 수치는 공통 눈금으로 비교한다. 범위를 넘을 때만 1·2·5 단위로 넓힌다.
 let stepSize=p.unit==='%'?scale:scale/10n;
 while(stepSize<p.gap)stepSize*=10n;
 if(stepSize>(p.unit==='%'?scale:scale/10n)){
  if(p.gap<=stepSize/5n)stepSize/=5n;
  else if(p.gap<=stepSize/2n)stepSize/=2n
 }
 const left=full||p.limit<=stepSize?0n:p.limit-stepSize;
 const right=full?high+(high+3n)/4n:p.limit+stepSize;
 const x=n=>Number((n-left)*1000000n/(right-left))/10000;
 // Where both published numbers have at most two decimals, use an exact
 // tick close to the midpoint. The marker and its label always move together.
 const middle=(left+right)/2n,step=scale/100n;
 const rounded=((middle+step/2n)/step)*step;
 const near=rounded>left&&rounded<right&&x(rounded)>=48&&x(rounded)<=52;
 const center=near&&p.actual%step===0n&&p.limit%step===0n?rounded:middle;
 const axis=[left,full?center:p.limit,right].filter((t,n,a)=>n===0||t!==a[n-1]).map(t=>({pct:x(t),text:display(t)}));
 return {view:full?'all':'focus',a:x(p.actual),l:x(p.limit),left,right,axis}
}
const icon='<svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" fill="none"><path d="M3.25 12.75l9.5-9.5M5 3.25h7.75V11"/></svg>';
// 검토 결과와 검토함에서 같은 수치와 한도 축을 사용한다.
function distance(info,source){
 const g=range(info,'focus'),over=info.relation==='above',at=info.relation==='at';
 const min=Math.min(g.a,g.l),span=Math.abs(g.a-g.l);
 const labels=g.axis.map((q,i)=>`<span style="left:${q.pct}%">${q.text}</span>`).join('');
 const dense=g.axis.some(q=>q.text.length>10)||g.l<30;
 return `<div class="diff67 ${dense?'dense67':''}" data-side="${info.relation}" style="--a67:${g.a}%;--l67:${g.l}%;--from67:${min}%;--span67:${span}%">
 <div class="refs67">${source('actual','보고 비율',info.a,info.amount)}${source('limit','약정 한도',info.l,info.bound)}</div>
 <div class="scale67" role="img" aria-label="${at?'한도 도달':info.delta+(over?' 초과':' 여유')} · ${g.axis[0].text}~${g.axis.at(-1).text}${info.unit}">
 <div class="zone67"><span>한도 이내</span><span>초과</span></div>
 <div class="track67"><span class="span67"></span><span class="limit67"></span><span class="actual67"></span></div>
 <div class="labels67">${labels}</div></div></div>`
}
function chart(r,mode){
 const info=check(r);
 if(!info?.ready)return '';
 const g=range(info,mode),min=Math.min(g.a,g.l),width=Math.abs(g.l-g.a);
 const title=g.view==='all'?('한도 중심 보기'):'0부터 보기';
 const dense=g.axis.some(t=>t.text.length>10),long=g.axis.some(t=>t.text.length>16);
 const marker=(name,row,kind,number,pct)=>`<button type="button" class="kc-point kc-${kind}" style="--pos:${pct}%"
 data-w="point" data-v="${safe(row.id)}" data-field="${kind}" aria-label="${name} ${number} · ${safe(row.id)} 근거 열기"
 title="${safe(row.file)} · ${safe(row.where)}">
 <span>${name} <b>${number}</b>${icon}</span></button>`;
 const ticks=g.axis.map((q,n)=>`<span class="kc-axis kc-t${n}" style="left:${q.pct}%">${q.text}</span>`).join('');
 return `<section class="kc-chart" data-dense="${long?'long':dense?'yes':'no'}" aria-label="${safe(r.meta.period)} 보고 비율과 상한 비교" data-view="${g.view}" data-comparison="${info.relation}">
 <div class="kc-head"><strong>${r.caseId===1?'기재값 비교 · 산식 확인 필요':'한도 비교'} <small>단위 ${info.unit}</small></strong>
 <button type="button" class="kc-zoom" data-w="scale" aria-pressed="${g.view==='focus'}"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="8" cy="8" r="5.8"/><path d="M12 12l5 5M5.5 8h5${g.view==='all'?'M8 5.5v5':''}"/></svg>${title}</button></div>
 ${g.view==='focus'?distance(info,(kind,label,row,amount)=>marker(label,row,kind,amount,0)):`<div class="kc-plot"><div class="kc-ruler" aria-hidden="true"><div class="kc-gap" style="left:${min}%;width:${width}%"></div><i class="kc-tick kc-actual" style="left:${g.a}%"></i><i class="kc-tick kc-limit" style="left:${g.l}%"></i></div>
 ${marker('보고 비율',info.a,'actual',info.amount,g.a)}${marker('약정 한도',info.l,'limit',info.bound,g.l)}</div>
 <div class="kc-ticks" aria-hidden="true">${ticks}</div>`}
 <div class="kc-legend">${g.view==='all'?'0부터 표시':'한도 중심 보기'} · 수치를 누르면 근거가 열립니다</div></section>`
}
const api={check,range,chart,distance};
if(typeof module==='object'&&module.exports)module.exports=api;
else G.KicCompare=api
})(globalThis);


// GPT-6 Codex · 같은 근거를 읽는 데 걸리는 시간과 보류 이유 확인. 결과는 이 탭에만 두며 수습 실적과 분리한다.
(function(g){
'use strict';
const names={single:'모델 하나',guarded:'근거 검증 추가',assigned:'시험 결과에 따라 배정'};
const labels={inside:'수치가 기준 이내',above:'수치가 기준을 벗어남',request:'참조 자료가 필요함',absent:'제공 범위에서 해당 약정 미확인',both:'두 해석을 함께 표시',refer:'업무 범위 밖이라 운용역 검토',review:'근거 재확인 필요',error:'실행 중단'};
const cohorts={live:'제품 비교 · Claude 두 모델',sonnet:'참고 시험 · Claude 기준',codex:'참고 시험 · GPT 기준',agy:'참고 시험 · Gemini 기준'};
const modes=Object.keys(names),pad=n=>String(n).padStart(2,'0');
const order=(data,seed,full=false)=>{
 const all=data.problems.map((x,i)=>i);
 const kinds=['exists','missing','boundary'];
 const picked=full?all:kinds.map((k,j)=>{
  const pool=all.filter(i=>data.problems[i].kind===k);return pool[(seed+j)%pool.length]
 });
 const list=[];
 for(let round=0;round<3;round++)for(let pos=0;pos<picked.length;pos++){
  const which=(seed+pos)%picked.length;
  const method=modes[((seed%3)+which+(seed%2?round:2*round))%3];
  list.push({which:picked[which],method,round:round+1})
 }
 return list
};
function build(s){
 const {btn,popup,api,tip,text,line,group,e,download}=s;
 let test,activeAt=0,elapsed=0;
 const current=()=>test?.order[test?.results?.length];
 const shown=()=>!!document.querySelector('#pr-sheet[open] #pr-timed')&&!document.hidden;
 function clock(){
  const now=performance.now();
  if(activeAt)elapsed+=now-activeAt;
  activeAt=shown()?now:0
 }
 document.addEventListener('visibilitychange',clock);
 function clear(){elapsed=activeAt=0;test=null}
 g.addEventListener('kic-stop',clear);
 function info(){
  popup('원문 확인 시간 비교',
   tip('같은 사람이 같은 문제를 세 방식으로 확인해요. 방식 이름은 마지막에 공개해요.')+
   text('짧게 해보려면 공개 계약에서 만든 세 문제를 각각 세 번 읽어요. 전체 시험은 후속 문제 48개를 각각 세 번 읽어요.')+
   text('회차마다 제안의 순서를 바꿔요. 근거 열람, 선택한 답, 확인에 걸린 시간을 이 탭에만 남겨요. 실적에 넣거나 외부로 보내지 않아요.')+
   text('창을 닫으면 이번 측정은 중단돼요. 같은 문제를 다시 볼 때 생기는 익숙함도 시간에 영향을 줄 수 있어요.')+
   `<label>비교할 응답<select id="pr-cohort">${Object.entries(cohorts).map(([id,t])=>`<option value="${id}">${t}</option>`).join('')}</select></label>`+
   text('참고 시험에서는 고른 모델의 단독 응답과 검증 결과를 세 공급사의 업무별 배정 모의시험과 비교해요. 추가 AI 호출은 없어요.')+
   `<div class="pr-controls">${btn('timing-start','짧은 연습 · 9회','primary','short')}${btn('timing-start','전체 · 144회','soft','full')}</div>`+
   (test&&!current()?btn('timing-result','마지막 결과 보기','flat'):''))
 }
 function draw(){
  const cur=current(),data=test.data,item=data.problems[cur.which].item,choice=data.answers[cur.method][cur.which],num=test.results.length+1;
  popup('원문 확인　'+num+' / '+test.order.length,
  `<div id="pr-timed"><small>${cur.round}회차　·　공개 계약으로 만든 문제　·　금액은 가정</small>
  <h3>${e(item.party)}</h3>${text(item.asof+' · '+item.metric)}
  ${text(item.query)}
  ${tip('검토 제안　'+(choice==='error'&&data.cohort==='live'&&cur.method==='assigned'?'자동 판단 보류 · 운용역 확인 필요':labels[choice]))}
  ${btn('timing-source','제공된 근거 열기 →','soft')}
  <div id="pr-read-case" hidden>${text(item.clause+'　'+(item.line||'해당 행 없음'))}<blockquote>${e(item.text||'이 문항에는 계약 조항이 첨부되지 않았어요.')}</blockquote>
  ${item.schedule?text('산출표　'+item.schedule.numerator+' ÷ '+item.schedule.denominator+(item.schedule.alternative_numerator!=null?' 또는 '+item.schedule.alternative_numerator+' ÷ '+item.schedule.denominator:'')+'　단위 '+item.unit):text('별도 산출표 없음')}</div>
  <label>근거를 확인한 뒤 남길 답<select id="pr-answer"><option value="">답을 선택하세요.</option>${Object.entries(labels).filter(([k])=>k!=='error').map(([k,x])=>'<option value="'+k+'">'+e(x)+'</option>').join('')}</select></label>
  ${btn('timing-next',num===test.order.length?'결과 보기':'기록하고 다음 문제 →','primary',item.id)}
  <p>근거를 열지 않은 경우도 따로 세요. 제시된 문구 안에서 답하세요.</p></div>`);
  elapsed=activeAt=0;clock()
 }
 function numbers(){
  return modes.map(k=>{
   const rows=test.results.filter(x=>x.method===k),n=rows.length,opened=rows.filter(x=>x.opened).length,ms=rows.reduce((y,x)=>y+x.elapsedMs,0);
   return {method:names[k],n,opened,averageSeconds:+(ms/n/1000).toFixed(2),correct:rows.filter(x=>x.correct).length,edits:rows.filter(x=>x.answer!==x.given).length}
  })
 }
 function finish(){
  activeAt=0;
  popup('원문 확인 시간 비교 결과',
  tip(test.automated?'자동화로 동작을 확인한 기록이에요. 실제 운용역의 시간 통계에서 제외하세요.':'이 탭에서 직접 확인한 결과예요. 이 기록으로 전체 업무 시간을 추정할 수 없어요.')+
  text(cohorts[test.data.cohort])+numbers().map(x=>group(x.method,line('평균 확인 시간',x.averageSeconds+'초')+line('원문 열람',x.opened+' / '+x.n)+line('정답 일치',x.correct+' / '+x.n)+line('제안 변경',x.edits+' / '+x.n))).join('')+
  text('문항 반복에 따른 학습 효과가 있어요. 수습 실적과 합격 기준에는 반영하지 않아요.')+
  btn('timing-export','기록 내려받기 ↓','primary')+btn('timing','다시 측정','flat'))
 }
 return {cancel:()=>{if(current())clear()},act:async(a,key)=>{
  if(a==='timing')return info();
  if(a==='timing-start'){
   const data=await api('timing',{cohort:document.getElementById('pr-cohort').value}),seed=crypto.getRandomValues(new Uint32Array(1))[0];
   test={seed,data,order:order(data,seed,key==='full'),results:[],at:new Date().toISOString(),automated:!!navigator.webdriver};
   return draw()
  }
  if(a==='timing-source'){
   const part=document.getElementById('pr-read-case');if(!part)return;
   part.hidden=false;current().opened=true;part.scrollIntoView({block:'nearest'});return
  }
  if(a==='timing-next'){
   const sel=document.getElementById('pr-answer'),c=current();
   if(!sel||!c)return;
   if(!sel.value)throw Error('근거를 확인한 뒤 답을 선택하세요.');
   const q=test.data.problems[c.which];if(key!==q.item.id)return;
   clock();
   const given=test.data.answers[c.method][c.which];
   test.results.push({sequence:test.results.length+1,method:c.method,round:c.round,case:q.item.id,given,answer:sel.value,opened:!!c.opened,elapsedMs:Math.round(elapsed),correct:sel.value===q.want.state});
   if(current())return draw();else return finish()
  }
  if(a==='timing-result'&&test&&!current())return finish();
  if(a==='timing-export'&&test&&!current())return download('원문확인시간_'+test.at.slice(0,10)+'.json',JSON.stringify({author:'GPT-6 Codex',at:test.at,automated:test.automated,seed:test.seed,paper:test.data.hash,cohort:test.data.cohort,answerHash:test.data.responseHash,summary:numbers(),answers:test.results},null,2),'application/json')
 }}
}
g.KicTiming={build,order};
})(window);

// GPT-6 Codex · 두 분류기와 서로 다른 수치 탐색으로 브라우저에서 원문을 다시 대조한다.
(function(G){
'use strict';
const hash=G.KicInput.digest,predict=G.KicReview.predict;
const roles=['basis','counter'],stamp=()=>new Date().toISOString();
const stable=obj=>JSON.stringify(Object.fromEntries(Object.entries(obj).sort(([a],[b])=>a<b?-1:a>b?1:0)));
const words={reported:'보고\\s*비율|기재\\s*비율|실제\\s*비율|당기\\s*비율|공시\\s*비율|실적(?:\\s*비율)?|측정값|부채비율|레버리지(?:\\s*비율)?|reported(?: ratio)?|actual(?: ratio)?|leverage ratio',limit:'한도|상한|limit|maximum(?: ratio)?|shall not exceed|not be greater than'};
const number='\\d+(?:\\.\\d+)?\\s*(?:배|%|x\\b|×|:1(?:\\.0+)?\\b| to 1(?:\\.0+)?\\b)';
const link='(?:은|는|이|가| is| of| was)?\\s*[:=]?\\s*';
function inspect(body,role){
 const lines=body.rows.map(({id,text})=>{
  const t=text.normalize('NFKC');
  return {id,t,...predict(t,role)}
 });
 function find(key){
  const hits=[];
  for(const line of lines){
   const expr='(?:'+words[key]+')'+link;
   const eligible=role==='basis'?Array.from(line.t.matchAll(new RegExp(expr+'('+number+')','gi')),m=>m[1]):
    Array.from(line.t.matchAll(new RegExp(number,'gi'))).filter(m=>new RegExp(expr+'$','i').test(line.t.slice(0,m.index))).map(m=>m[0]);
   for(const value of eligible)hits.push({id:line.id,value:value.toLowerCase().replace(/\s/g,''),score:line.label===(key==='limit'?'term':'reported')?1+line.margin:0})
  }
  const conflict=new Set(hits.map(x=>x.value)).size>1;
  return {id:conflict?'NA':hits.sort((a,b)=>b.score-a.score)[0]?.id||'NA',conflict}
 }
 const a=find('reported'),l=find('limit'),reported=a.id,limit=l.id;
 const issue=a.conflict||l.conflict?'conflict':limit==='NA'?'limit':reported==='NA'?'reported':
  role==='basis'?(lines.some(x=>/면제|예외|waiver|exception/i.test(x.t))?'exception':'evidence'):
  (lines.some(x=>/분자|numerator/i.test(x.t))&&lines.some(x=>/분모|denominator/i.test(x.t))?'ledger':'figures');
 const note={limit:'적용할 약정 한도를 찾지 못했습니다.',reported:'보고 비율의 원문을 더 받아야 합니다.',conflict:'같은 항목에 서로 다른 수치가 있어 적용할 값을 정할 수 없습니다.',exception:'예외 적용 여부와 효력이 있는 기간을 확인해야 합니다.',evidence:'약정 한도와 대조할 서명된 준수확인서가 필요합니다.',figures:'보고 비율만으로는 반올림 전 산출액을 확인할 수 없습니다.',ledger:'산출표의 분자와 분모를 원장에 대조해야 합니다.'}[issue];
 return {reported,limit,issue,stance:'independent',note}
}
function cross(body,role,self,other){
 const fresh=inspect(body,role);
 if([self,other].some(x=>x.reported!==fresh.reported||x.limit!==fresh.limit))return {...fresh,issue:'conflict',stance:'hold',note:'두 검토의 근거 행이 달라 원문을 다시 확인해야 합니다.'};
 if(['limit','reported','conflict'].includes(fresh.issue))return {...fresh,stance:'hold'};
 if(role==='basis'&&fresh.issue==='evidence'&&other.issue==='figures')return {...fresh,stance:'revise',issue:'figures',note:'수치 담당이 재계산 근거가 부족하다고 지적했습니다. 확인서와 함께 반올림 전 금액과 단위도 요청합니다.'};
 if(role==='counter'&&other.issue==='exception')return {...fresh,stance:'revise',issue:'exception',note:'약정 담당이 예외 문구를 찾았습니다. 수치를 비교하기 전에 적용 기간을 확인합니다.'};
 return {...fresh,stance:'retain',note:'상대가 짚은 근거 행을 다시 대조했습니다. '+fresh.note}
}
async function review(body,update,alive){
 const started=stamp(),src=Object.fromEntries(body.rows.map(r=>[r.id,r.text]));
 async function run(role,i,prior){
  if(!alive())throw Error('이 검토가 종료됐습니다.');
  const start=performance.now(),started=stamp(),phase=prior?'cross':'independent';
  const reads=prior?[prior[i].outputHash,prior[1-i].outputHash]:[];
  const inputHash=await hash(JSON.stringify({body,phase,role,reads}));
  const answer=prior?cross(body,role,prior[i].answer,prior[1-i].answer):inspect(body,role);
  return {phase,role,answer,reads,inputHash,outputHash:await hash(stable(answer)),started,ended:stamp(),seconds:+((performance.now()-start)/1000).toFixed(4)}
 }
 const first=await Promise.all(roles.map((role,i)=>run(role,i,null)));
 if(!alive())throw Error('검토할 원문이 바뀌었습니다.');
 update('cross','두 분류기가 고른 근거 행과 요청할 증빙을 원문에 다시 대조합니다.');
 const last=await Promise.all(roles.map((role,i)=>run(role,i,first)));
 return {engine:'브라우저 · 나이브 베이즈와 TF-IDF 최근접 이웃',kind:'classifiers',started,ended:stamp(),decision:'unconfirmed',inputs:Object.keys(src),sourceHash:await hash(stable(src)),steps:[...first,...last],
 checks:{independent:first.every(x=>!x.reads.length)&&first[0].inputHash!==first[1].inputHash,crossed:last.every((x,i)=>x.reads[0]===first[i].outputHash&&x.reads[1]===first[1-i].outputHash)}}
}
G.KicBrowserReview=Object.freeze({review});
})(window);

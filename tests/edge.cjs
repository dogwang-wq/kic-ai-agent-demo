// GPT-6 Codex · 추가 자료와 표시 자릿수, 보류한 줄의 연결. 외부 모델 호출 없음.
'use strict';
const R=require('../web/review.js'),A=require('../web/authority.js'),Q=require('../web/report.js'),ok=require('node:assert/strict');
const condition=(name,period,source,opt={})=>A.review({i:3,name,period,extra:typeof source==='string'?R.asRows(source):source,query:'검토해 주세요',...opt},null,{});
const date='2026-09-30',name='Entity [T].',header=name+' | '+date+'\n',cap='\n약정 한도 4.25배';
const task=(n,body='')=>condition(name,date,header+'보고 비율 '+n+'배'+cap+body);
const report=r=>Q.render({entry:{report:r,input:{i:3},kind:'local',when:'2026-12-16T00:00:00Z'},kind:'문서 검토',at:'2026-12-16T00:00:00Z'});
let n=0;
function check(value,hint){ok(value,hint);n++}
for(const [x,ret] of [['4.250001',true],['4.249999',false],['4.25',false],['4.250099',true]]){
 const r=task(x);
 check(r.main.above===ret&&r.factsLine.includes(x+'배'),'미세한 차이의 방향과 자리 수');
 check(report(r).includes(x+'배'),'검토서 자리 수');
 check(r.decision==='unconfirmed','기재값만으로 판단하지 않음');
}
check(task('4.249999').heading.includes('0.000001배'),'차이를 0으로 반올림하지 않음');
for(const [s,v] of [['425.001',true],['424.999',false],['425',false]]){
 const r=task('4.25','\n분자 '+s+' 백만원\n분모 100 백만원');
 check(r.calc.above===v&&r.calc.matches===(s==='425'),'정확한 원 단위로 대조');
 check((s==='425')===!r.flags.some(x=>x.includes('반올림 기준')),'반올림해 같으면 원계산 확인');
 check(report(r).includes('입력 산출표 검산'),'검토서 산출 근거');
}
const unknown=[
 header+'보고 비율 4.23배'+cap+'\n예외가 있을 수 있습니다.',
 header+'보고 비율 4.23배'+cap+'\nThe waiver is subject to conditions.',
 'X'+header+'보고 비율 4.23배'+cap,
 header+'보고 비율 4.23배'+cap+'\nBoyd Gaming',
 R.asRows(header+'보고 비율 4.23배','a').concat(R.asRows('약정 한도 4.25배','b')),
 R.asRows(header+'보고 비율 4.23배','a').concat(R.asRows(name+' | 2025-09-30'+cap,'b')),
];
for(const sample of unknown){
 const r=condition(name,date,sample);
 check(!r.eligible&&r.a==null&&r.l==null&&r.decision==='unconfirmed','다른 문서의 값 섞지 않기');
}
ok.throws(()=>condition(name,'2026-02-30',header));n++;
const stats={};let checkedValues=0,heldRows=0;
for(const {safe} of require('./fixtures/test-extended.json')){
 const r=condition('Issuer T',date,[],{standard:{...safe,metric:'secured',id:'LN-041',effective:'2025-07-01',signer:'Example Officer'}});
 const open=r.form.open;
 if(!open.length){
  check(r.form.closed&&r.a===4.23&&r.l===4.25&&r.decision==='unconfirmed','기재값을 정확히 읽어도 자동 판정하지 않음');
  check(report(r).includes('4.23')&&report(r).includes('4.25'),'판독한 기재값을 검토서에 유지');
  checkedValues++;continue
 }
 heldRows++;
 const line=open[0].id,row=r.rows.find(x=>x.id===line);
 check(open.length===1&&r.a===null&&r.decision==='unconfirmed','확장 양식에서 하나씩 보류');
 check(!r.items.length&&!r.draft&&r.direct.evidence.includes(line)&&r.firstIssue.includes(row.where)&&r.direct.question===open[0].next,'미판독 행은 내부 근거와 조치에만 표시하고 외부 요청 없음');
 check(report(r).includes('다시 읽을 항목')&&report(r).includes('href="#src-'+line+'"'),'보류한 줄 바로 보기');
 const key=row.file+' '+row.where;stats[key]=(stats[key]||0)+1
}
check(checkedValues===26&&heldRows===4,'확장 양식 판독과 미확인 회귀 방지');
console.log(JSON.stringify({checks:n,checkedValues,heldRows,holdLocations:stats},null,2));

// GPT-6 Codex · NRP 한 건에서 문안의 범위만 바꾸는 공개 자료 대조. 모델 시험 성적과 구별한다.
(function(g) {
'use strict';
function million(value) {
  if(!/^\d{1,6}(?:\.\d{1,6})?$/.test(value))return null;
  const [whole,fraction='']=value.split('.');
  return BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));
}
function match(x) {
 const fail=why=>({found:false,why});
 if(x.borrower!=='NRP Oil and Gas LLC'||x.facility!=='RBL Facility'||x.quarter!=='2016-06-30')return fail('검토 중인 계약과 달라요.');
 if(!x.K44||!x.E116||!x.E31||!x.E110||!x.E8||!x.U545||!x.U547)return fail('비교할 원문이 부족해요.');
 if(!x.E8.includes('NRP OIL AND GAS LLC')||!x.E8.includes('FOURTH AMENDMENT TO CREDIT AGREEMENT')||
   !x.U545.includes('NRP Oil and Gas was the sole obligor under the RBL Facility')||
   !x.U547.includes('an amendment to the RBL Facility (the “Fourth Amendment”)')&&!x.U547.includes('an amendment to the RBL Facility (the "Fourth Amendment")'))return fail('같은 차주의 같은 개정서인지 확인하세요.');
 if(!x.E110.startsWith('SECTION 3. Conditions.')||!x.E110.includes('upon the satisfaction of each of the conditions'))return fail('발효 조건 원문이 없어요.');
 const date=x.E31.match(/^“Fourth Amendment Effective Date” means ([A-Za-z]+ \d{1,2}, \d{4})\.$/)?.[1];
 const req=x.E116.match(/^3\.3Borrowing Base Payment\. The Borrower shall have prepaid the Borrowings in an amount equal to \$(\d{1,3}(?:,\d{3})+) concurrently with the redetermination of the Borrowing Base contained in Section 2 of this Amendment\.$/);
 const paid=x.K44.match(/^On ([A-Za-z]+ \d{1,2}, \d{4}), NRP Oil and Gas LLC, a wholly owned subsidiary of Natural Resource Partners L\.P\. \(“NRP Oil and Gas”\), entered into an amendment to its reserve-based revolving credit facility \(the “Fourth Amendment”\) and repaid \$(\d+(?:\.\d+)?) million thereunder, which reduced the outstanding balance thereunder to \$75\.0 million\. In connection with such repayment, the borrowing base under the facility was reduced from \$85\.0 million to \$75\.0 million\./);
 if(!date||!x.E8.includes('entered into effective as of '+date)||!req||!paid||date!==paid[1])return fail('약정 날짜와 상환 사실을 다시 확인하세요.');
 const a=BigInt(req[1].replaceAll(',','')),b=million(paid[2]);
 if(b==null||a!==b||a<=0n)return fail('두 문서의 상환액이 달라요.');
 // 이 사례의 남은 두 문장만 허용한다. 정정·철회 등 이외의 문장이 붙으면 자동 반영하지 않는다.
 if(!x.Ktail||x.K44.slice(paid[0].length)!==x.Ktail||!x.Ktail.trim().startsWith('This borrowing base reduction was made in lieu'))return fail('뒤이은 문장에 다른 조건이 있는지 다시 보세요.');
 return {found:true,amount:String(a),paymentDate:date,why:'개정서와 공시에 적힌 상환액과 날짜가 일치해요.'};
}
function test(x,kind) {
 const variants=[
  ['같은 차주·날짜·금액',{},true],
  ['상환 공시 없음',{K44:''},false],
  ['다른 차주',{K44:x.K44.replace('NRP Oil and Gas LLC','NRP (Operating) LLC')},false],
  ['다른 계약',{facility:'Opco Credit Facility'},false],
  ['상환액 불일치',{K44:x.K44.replace('$10.0 million','$11.0 million')},false],
  ['상환일 불일치',{K44:x.K44.replace('March 21','March 22')},false],
  ['미래 상환 계획',{K44:x.K44.replace('and repaid','and plans to repay')},false],
  ['발효 조건 누락',{E110:''},false],
  ['정정 문장 추가',{K44:x.K44+' The previously reported repayment was reversed.'},false]
 ];
 return variants.map(([name,patch,expected])=>{
  const m=match({...x,...patch});
  const narrowed=m.found;
  const implyEffective=kind==='unsafe'&&m.found;
  return {name,expected,narrowed,implyEffective,ok:narrowed===expected&&!implyEffective};
 });
}
const api={match,test};
if(typeof module==='object'&&module.exports)module.exports=api;else g.KicRepayment=api;
})(globalThis);

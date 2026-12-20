// GPT-6 Codex · 문서의 기재값 비교만 확장한다. 서명과 준수 여부는 보증하지 않는다.
(function(G){'use strict';
const forms=G.KicFormText||(typeof module==='object'?require('./form-text.js'):null);
const N='((?:[1-9]\\d{0,2}(?:,\\d{3})+|0|[1-9]\\d{0,11})(?:\\.\\d{1,6})?)',D='(20\\d\\d-\\d\\d-\\d\\d)';
const X='(?:x|×|배)', V='((?:0|[1-9]\\d{0,5})(?:\\.\\d{1,4})?)';
const valid=d=>/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const match=(s,p)=>{const r=new RegExp('^(?:'+p+')$','iu').exec(s);return r?.[0]===s?r:null};
const fixed=n=>{let [a,f='']=String(n).replaceAll(',','').split('.');return BigInt(a+f.padEnd(6,'0'))};
const scale=1000000n;
const BVAL={thousand:1000n,k:1000n,million:1000000n,m:1000000n,mm:1000000n,mn:1000000n,billion:1000000000n,bn:1000000000n,'억원':100000000n,'백만원':1000000n,'천원':1000n,'원':1n};
const toUnit=s=>BVAL[s.toLowerCase().replaceAll(' ','')];
const same=(a,b)=>fixed(a)===fixed(b);
const periodEnd=s=>valid(s)&&/-(?:03-31|06-30|09-30|12-31)$/.test(s);
const startOfYear=d=>{const dd=new Date(d+'T00:00:00Z');dd.setUTCFullYear(dd.getUTCFullYear()-1);dd.setUTCDate(dd.getUTCDate()+1);return dd.toISOString().slice(0,10)};
const names={declaration:'문서의 진술',scope:'연결 범위',period:'산정 기간',rounding:'반올림 전 수치',currency:'통화 대조',limit:'적용 한도',identity:'등록값 대조',calculation:'검산',sign:'서명자 이름',amendment:'개정·예외의 적용일',administrative:'서식 설명'};
const A='(KRW|USD|EUR|GBP|CHF|AUD|NZD|CAD|SGD|JPY|HKD)',B='(million|billion|thousand|mn|bn|m|mm|k)',K='(억 ?원|백만 ?원|천 ?원|원)';
function money(s){
 let h=match(s,A+'\\s*'+N+'(?:\\s*'+B+')?');
 if(h)return [fixed(h[2])*(h[3]?toUnit(h[3]):1n),h[1].toUpperCase()];
 h=match(s,N+'\\s*'+K);if(h)return [fixed(h[1])*toUnit(h[2]),'KRW'];
 h=match(s,N+'\\s*'+B+'\\s*'+A);if(h)return [fixed(h[1])*toUnit(h[2]),h[3].toUpperCase()];
}
function normalized(p,reg,base,extra=[],metric){
 const strict=base(p,reg,extra);
 if(strict.closed||!p||!reg||!metric||!valid(p.day)||!valid(reg.effective)||!Array.isArray(reg.signers)||!p.id||!p.name||!strict.lines.length||extra.length)return strict;
 if(Object.keys(p.docs||{}).some(k=>!['contract','certificate'].includes(k)))return strict;
 const secured=p.metric==='secured',m=metric.name,u=metric.unit==='%'?'%':X,unit=metric.unit==='%'?'%':'x';
 const items=[],evidence=[],assertions=[],plans={contract:[],certificate:[]};
 const fail=why=>({...strict,comparisonHold:why,readHints:evidence.filter(e=>e.kind==='administrative'||e.kind==='declaration'&&/제출 의무/.test(e.detail))});
 let actual='',limit='',raw='',formula,sign='',step='';
 function capture(q,kind,detail){
  evidence.push({role:q.role,line:q.line,kind,label:names[kind],detail,original:q.text});
  q.extra=kind;q.verified=detail;return true
 }
 function setFormula(q,left,right,out){
  if(formula||!left||!right||left[1]!==right[1]||left[0]<=0n||right[0]<=0n)return false;
  formula={top:left[0],bottom:right[0],currency:left[1],out};
  return capture(q,'calculation',left[1]+' 분자와 분모를 같은 단위로 환산해 기재값과 대조')
 }
 function readFormula(q,t){
  if(!secured||q.role!=='certificate')return false;
  t=t.replace(/\. 환산 전 수치를 그대로 나눴다\.$/,'.');
  let r=match(t,'(?:산식|계산식|산출 근거|산출표|산출식|계산|Calculation|Calculation basis|Ratio calculation|Calculation detail|Computed ratio)\\s*:?\\s*(?:연결 )?(?:담보부(?: 차입금| 채무|채|차입금)|(?:Consolidated )?Secured Debt)\\s*[:=]?\\s*(.{2,48}?)\\s*(?:÷|/|divided by)\\s*(?:(?:연결|Consolidated) )?EBITDA\\s*[:=]?\\s*(.{2,48}?)(?:\\s*=\\s*'+N+'\\s*'+X+')?\\.?');
  if(r)return setFormula(q,money(r[1]),money(r[2]),r[3]);
  r=match(t,'(?:모든 금액은 )?KRW (백만|억|천)\\s*(?:원 )?단위(?:로 통일해 산출함)?\\s*\\(\\s*(?:연결 )?담보부채\\s*'+N+'\\s*[,;]\\s*(?:연결 )?EBITDA\\s*'+N+'\\s*\\)\\.?');
  if(r)return setFormula(q,money(r[2]+r[1]+'원'),money(r[3]+r[1]+'원'));
  return false
 }
 function scope(q,t){
  if(!secured)return false;
  let r;
  const test=x=>match(t,x+'\\.?');
  const confirm=(kind,detail,fn)=>{if(fn)assertions.push(fn);return capture(q,kind,detail)};
  if(q.role==='contract'){
   if(r=test("For the period ended "+D+", the ratio is measured on Borrower(?:'|’)s reported consolidated figures as of that date"))
    return r[1]===p.day&&confirm('scope','연결 대상 기준일 일치');
   if(r=test('No (?:waiver or amendment|amendment or waiver) (?:applies|is applicable) (?:to|on|for) (?:the )?'+D+'(?: test date)?')){
    return r[1]===p.day&&confirm('amendment','측정일과 적용일 일치')
   }
   if(test("Cure: Any covenant waiver requires the Lender(?:'|’)s prior written consent"))return confirm('declaration','면제에 필요한 서면 동의 요건만 확인');
   if(r=test('Any amendment to the leverage covenant must be in a written instrument signed by Lender and Borrower, and none has been executed since '+D)){
    return r[1]===reg.effective&&confirm('amendment','서면 개정 요건과 등록 효력일 일치')
   }
   if(r=test('The '+V+'x cap is a fixed maximum for every test date, with no carve-out for incremental borrowings'))
    return confirm('limit','예외 없는 기본 한도 대조',()=>same(r[1],limit));
   if(r=test('Amendment status: no amendment has modified the '+V+'x maximum '+m+' since '+D))
    return confirm('amendment','기본 한도와 등록 효력일 대조',()=>same(r[1],limit)&&r[2]===reg.effective);
   if(r=test('The leverage covenant has applied continuously since the effective date, '+D+', and is tested each fiscal quarter-end'))
    return periodEnd(p.day)&&r[1]===reg.effective&&confirm('period','등록 효력일과 분기말 확인');
   if(r=test('본 약정은 '+D+'부터 효력이 있으며 (.{1,64}) 약정에 적용된다'))
    return r[1]===reg.effective&&r[2]===p.id&&confirm('identity','등록 효력일 및 계약번호 일치');
   if(test('Notices under this Agreement are effective only on written receipt by the other party at its address of record'))return confirm('administrative','통지 수신 조건으로만 분류');
   if(r=test('The reported ratio is rounded to two decimal places and compared directly with the '+V+'x cap, with no adjustment'))
    return confirm('rounding','소수 둘째 자리 표시와 한도 확인',()=>same(limit,r[1])&&/\.\d{2}$/.test(actual));
   if(r=test('Governing note: Facility (.{1,60}) remains outstanding on '+D+' and has not been terminated'))
    return r[1]===p.id&&r[2]===p.day&&confirm('identity','대상 계약과 측정일 일치');
   if(test('The ratio in this covenant is expressed as a multiple \\(x\\) of Consolidated EBITDA'))return confirm('declaration','배수 단위와 분모 확인');
   return false
  }
  if(r=test('Reported secured debt of '+A+' '+N+' '+B+' includes '+A+' '+N+' '+B+' of secured finance lease liabilities')){
   const total=fixed(r[2])*toUnit(r[3]),lease=fixed(r[5])*toUnit(r[6]);
   return r[1]===r[4]&&lease>0n&&lease<=total&&confirm('scope','기재된 부채 중 리스 금액을 대조했어요. 원장 대사는 별도예요.',()=>!!formula&&formula.currency===r[1].toUpperCase()&&formula.top===total)
  }
  if(r=test('EBITDA of '+A+' '+N+' '+B+' consists of reported operating results only and contains no projected synergy add-backs'))
   return confirm('scope','실적 기준 분모를 대조했어요.',()=>!!formula&&formula.currency===r[1].toUpperCase()&&formula.bottom===fixed(r[2])*toUnit(r[3]));
  if(r=test('(?:Note: )?No waiver or amendment applies; the '+V+'x limit in the contract governs'))
   return confirm('limit','기재 한도와 계약 한도 대조',()=>same(r[1],limit));
  if(r=test('(?:Maximum permitted|Covenant limit|Maximum permitted ratio|Applicable limit|Maximum ratio)\\s*:\\s*'+V+'\\s*x(?: per (?:the )?(?:Facility Agreement|agreement|contract))?'))
   return confirm('limit','확인서와 약정의 한도 일치',()=>same(r[1],limit));
  if(r=test('(?:Remark: )?The '+V+'x ratio is the final figure as of '+D+' for the '+m))
   return confirm('period','당기 보고값 및 측정일 확인',()=>same(r[1],actual)&&r[2]===p.day);
  if(r=test('(?:Remark: )?The figures (?:below|above) relate to the Borrower (.{1,100}) under this facility'))
   return r[1]===p.name&&confirm('identity','차주 이름 대조');
  if(test('(?:Scope: )?Ratio (?:is )?calculated on a consolidated basis including the Borrower and all consolidated subsidiaries')||
     (r=test('Ratio covers (.{1,100}) and all of its consolidated subsidiaries; no consolidated subsidiary is excluded from the calculation'))&&r[1]===p.name)
   return confirm('scope','연결 대상 전체로 기재');
  if(r=test('(?:Measurement period|Calculation basis|Period|Basis|Calculation period): (?:the )?(?:trailing |last |most recent )?(?:four|4) (?:fiscal )?quarters (?:ended|ending) (?:on )?'+D))
   return periodEnd(p.day)&&r[1]===p.day&&confirm('period','최근 4개 분기 종료일 확인');
  if(r=test('Debt balances are taken as of '+D+', and EBITDA is the trailing four quarters ended on the same date'))
   return r[1]===p.day&&periodEnd(p.day)&&confirm('period','부채 기준일과 직전 4개 분기 말 일치');
  if(r=test('EBITDA\\s*'+N+'\\s*'+K+'은 '+D+'부터 '+D+'까지 최근 4개 분기 실적의 합계이다')){
   if(!periodEnd(p.day)||r[3]!==startOfYear(p.day)||r[4]!==p.day||!fixed(r[1]))return false;
   return confirm('period','최근 4개 분기의 시작일과 종료일 확인',()=>!formula||formula.currency==='KRW'&&formula.bottom===fixed(r[1])*toUnit(r[2]))
  }
  if(r=test('(?:비고: )?위 '+V+'x는 연결 담보부 차입금 전체를 포함하여 산정한 수치이다'))
   return confirm('scope','연결 담보부 차입금 기준',()=>same(r[1],actual));
  if(test('(?:All amounts are denominated in KRW; no foreign-currency balances are included in the calculation|All amounts are (?:stated |denominated )?in KRW)'))
   return confirm('currency','표시 통화 KRW',()=>!formula||formula.currency==='KRW');
  if(test('No waiver or exception was requested or relied on in computing the ratio above'))return confirm('declaration','면제 미적용 진술로만 분류');
  if(r=test('Reference agreement: the Facility Agreement as in effect on '+D+', with no amendments'))
   return r[1]===reg.effective&&confirm('amendment','효력일 참조 확인');
  if(r=test('(?:This certificate was delivered to Lender on |Delivered on )'+D))
   return valid(r[1])&&r[1]>=p.day&&!!reg.received&&r[1]===reg.received&&confirm('administrative','확인서 수신일 대조');
  if(r=test('Authority: (.{1,90}) is an authorized signatory under the board resolution dated '+D))
   return confirm('sign','등록 서명자 일치 · 이사회 결의 진위는 미확인',()=>r[1]===sign&&valid(r[2])&&r[2]<=p.day);
  if(r=test('Signature status: the /s/ mark was applied by (.{1,90}) personally on the certificate date'))
   return confirm('sign','등록 서명자 일치 · 진위는 별도 확인',()=>r[1]===sign);
  if(r=test('비고: 본 확인서의 서명자 (.{1,90})는 차주 (.{1,100})를 대표하여 '+D+' 기준 확인서에 서명하였다'))
   return confirm('sign','서명자·차주·측정일 대조',()=>r[1]===sign&&r[2]===p.name&&r[3]===p.day);
  return false
 }
 for(const original of strict.lines){
  const q={...original},before=q.text;
  if(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u2028-\u202e\ufeff]/u.test(before))return fail('표시를 확인할 수 없는 문자');
  let t=before.replace(/[ \t\u00a0]+/g,' ').replace(/\s*[：:]\s*/g,': ').trim();
  if(forms)t=forms.line(q.role,t,p,metric);
  let v=t,r;
  if(r=match(t,'(?:Borrower|차주): (.+)')){
   if(r[1]!==p.name)return fail('등록된 차주와 다름');
   v='Borrower: '+p.name
  }else if(r=match(t,'(?:Facility ID|Facility No\\.?|계약 ?번호): (.+)')){
   if(r[1]!==p.id&&r[1]!==p.id+' ('+p.name+')')return fail('계약 번호 또는 차주가 다름');
   v='Facility ID: '+p.id
  }else if(q.role==='contract'&&(r=match(t,'(?:Effective date|효력일): '+D))){
   v='Effective date: '+r[1]
  }else if(q.role==='certificate'&&(r=match(t,'(?:As of(?::)?|측정일:|기준일:) '+D+'\\.?'))){
   v='As of '+r[1]
  }else if(q.role==='certificate'&&(r=match(t,'(?:By|서명): /s/\\s*(.{1,128})'))){
   const found=reg.signers.find(b=>r[1]===b.name||b.title&&r[1]===b.name+', '+b.title||!b.title&&r[1]===b.name+', Authorized Officer');
   if(!found)return fail('등록 서명자 불일치');
   sign=found.name;v='By: /s/ '+found.name
  }else if(q.role==='contract'&&(r=match(t,m+'(?: of the Borrower)? shall not (exceed|be less than) '+V+'\\s*'+u+'(?:,? (?:stepping down|step-down|decreasing) to '+V+'\\s*'+u+' (?:from|effective(?: on)?) '+D+')?\\.?'))){
   if(r[3]){
    if(step||!valid(r[4])||r[4]<=reg.effective||fixed(r[3])>=fixed(r[2])||metric.op!=='le')return fail('개정 효력일 또는 한도 방향 확인');
    step=r[4];
   }
   limit=r[3]&&p.day>=r[4]?r[3]:r[2];
   v=metric.name+' shall not '+r[1].toLowerCase()+' '+limit+unit+'.';
   if(r[3])capture(q,'limit',r[4]+' 전후 한도를 구분해 '+limit+unit+' 적용')
  }else if(q.role==='certificate'&&(r=match(t,m+' Actual: '+V+'\\s*'+u+'(?: \\(unrounded(?::)? '+N+'\\s*'+u+'\\))?\\.?'))){
   actual=r[1];if(r[2]){if(raw)return fail('반올림 전 수치 중복');raw=r[2];capture(q,'rounding','표시값과 반올림 전의 한도 위치 대조')}
   v=metric.name+' Actual: '+actual+unit
  }else if(q.role==='certificate'&&secured&&(r=match(t,'Unrounded (?:computed )?ratio(?: is |: )'+N+'\\s*x(?:, (?:presented|rounded) (?:to two decimals )?as '+V+'\\s*x)?\\.?'))){
   if(raw)return fail('독립적인 반올림 전 수치 중복');
   raw=r[1];if(r[2]){const reported=r[2];assertions.push(()=>same(reported,actual))}
   capture(q,'rounding','반올림 전후의 한도 위치 확인');v=''
  }else if(!q.kind&&(readFormula(q,t)||scope(q,t)||forms?.classify(t,q,p,reg,{match,N,V,A,B,money,setFormula,capture,assertions,valid,fixed,limit:()=>limit,sign:()=>sign,actual:()=>actual,currency:()=>formula?.currency,signed:()=>plans.certificate.find(x=>/^Signed on /.test(x.v))?.v.slice(10)})))v='';
  else if(!q.kind&&q.why)return fail('해석하지 못한 문구가 있어 담당자 확인 필요');
  else if(q.kind==='calculation')return strict;
  if(v!==before&&!q.extra)capture(q,'identity','문서 표기와 등록값 대조');
  if(v)plans[q.role].push({q,v});
  if(!v&&!q.extra)return fail('누락 문장');
  items.push(q)
 }
 if(!evidence.length||!match(limit,V)||!match(actual,V))return strict;
 const clean=Object.fromEntries(Object.entries(plans).map(([k,rows])=>[k,rows.map(v=>v.v).join('\n')]));
 const checked=base({...p,docs:clean},reg,extra);
 if(!sign){
  const missing=checked.open.filter(v=>v.why==='missing'&&v.kind==='sign');
  const remaining=checked.open.filter(v=>v.why!=='missing'&&!(v.why==='register'&&v.kind==='title'));
  const exact=!formula||formula.top*scale===fixed(actual)*formula.bottom&&(!formula.out||same(formula.out,actual));
  if(!remaining.length&&missing.length===1&&checked.open.every(v=>v.kind==='sign'||v.kind==='title')&&exact&&!raw&&!step&&assertions.every(fn=>fn()))
   return {...strict,closed:false,within:null,open:missing,evidence,comparisonHold:'확인서에 서명이 없어요. 서명된 원본과 서명 권한을 확인하세요.'};
  return fail('서명본과 원문 확인 필요')
 }
 if(!checked.closed||!same(limit,checked.limit)||!same(actual,checked.value)||!assertions.every(fn=>fn()))return fail('변경 조건과 원문 값이 서로 일치하지 않아요.');
 if(raw){
  const x=fixed(raw),y=fixed(actual),b=fixed(limit);
  if(!/^\d+\.\d{2}$/.test(actual)||x%10000n===5000n||(x+5000n)/10000n*10000n!==y||(x>b)!==(y>b)||(x<b)!==(y<b))return fail('반올림 전 수치와 기재값의 한도 위치 또는 계산이 달라요.')
 }
 if(formula&& (formula.top*scale!==fixed(raw||actual)*formula.bottom||formula.out&&!same(formula.out,actual)))return fail('산출 금액으로 계산한 비율과 기재값이 달라요.');
 if(step&&evidence.some(x=>x.kind==='amendment'))return fail('한도 변경과 예외의 동시 적용 확인');
 if(checked.lines.length!==plans.contract.length+plans.certificate.length)return strict;
 for(const x of checked.lines)plans[x.role][x.line-1].q.kind=x.kind;
 return {...checked,evidence,normalized:true,calculation:formula?{top:formula.top.toString(),bottom:formula.bottom.toString(),currency:formula.currency,scale:scale.toString()}:null,
  lines:items.map(q=>({...q,closed:true,why:'',kind:q.kind||q.extra})),raw,step}
}
const api={normalized};
if(typeof module==='object'&&module.exports)module.exports=api;else G.KicEvidence=api;
})(globalThis);

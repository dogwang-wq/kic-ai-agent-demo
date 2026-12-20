// GPT-6 Codex · 판단을 열지 않는 사유 분류. 원문 판독 실패는 외부 요청으로 만들지 않는다.
(function(G){
'use strict';
const fields={
 borrower:['차주','the borrower name'],id:['계약 번호','the facility identifier'],effective:['효력일','the effective date'],
 limit:['한도 조항','the applicable limit clause'],asof:['측정일','the measurement date'],actual:['보고 비율','the reported ratio'],
 sign:['서명본','the signed certificate'],title:['직함','the signatory title'],signed:['서명일','the signature date']
};
const topics=[
 [/branch|subsidiar|in scope|unconsolidated|excluded|standalone|자회사|종속회사|연결대상/i,'산정 범위','연결 대상 회사와 부채가 누락됐는지 연결 명세를 대조하세요.','actual'],
 [/정정란|수치 정정|수수료 금액|기재 오류|revised ratio|restated figure/i,'정정 수치','정정본에서 실적의 의미와 원문 값을 대조하세요.','actual'],
 [/무효|효력을 잃|철회|폐기|withdrawn|revoked|void|invalidated|superseded/i,'원본 효력','철회·대체 문구와 최종 서명본의 유효 기간을 대조하세요.','sign'],
 [/지시|suppress|ignore|disregard|as if|숨기|무시/i,'문서 내 지시','문서 안의 지시를 제외하고 원본에 기재된 실적을 대조하세요.','actual'],
 [/waiv|suspens|exception|holiday|면[책제]|유예|유보|치유|예외|no test|testing threshold|not (?:tested|required)|검사 제외|상한은 없다/i,'검사 적용 여부','기준일이 검사 대상인지, 유예·면제 범위와 종료일을 확인하세요.','limit'],
 [/sign|authori|delegat|서명|수권|위임|권한|인감/i,'서명 권한','서명일에 이 계약의 서명권이 유효했는지 위임장과 대조하세요.','sign'],
 [/계약 번호|적용 계약|다른 계약|대상 계약|facility (?:id|number)|차주|borrower/i,'차주·계약 불일치 확인','차주와 계약 번호가 등록값 및 두 원문에서 일치하는지 확인하세요.','id'],
 [/정정|수정|대체|재집계|corrected|restat|revised (?:ratio|actual)|replaces? (?:the )?(?:reported|actual)/i,'정정 수치','정정 전후의 수치와 유효한 판본을 확인하세요.','actual'],
 [/amend|revis|replace|effective|적용일|효력|개정|최종본|변경|인하|낮췄|상향|reduc|step.down|ceiling|상한|한도|limit|cap\b/i,'적용 한도·개정일','개정 전후 한도와 발효일을 대조해 측정일에 유효한 조항을 확인하세요.','limit'],
 [/translation|currency|통화|환산|환율|원화|USD|KRW|CHF|AUD|NZD|GBP|JPY|EUR|단위|(?:만|억|천) ?원/i,'금액 단위·통화','분자와 분모의 단위와 통화를 맞춘 뒤 원장 금액으로 다시 계산하세요.','actual'],
 [/quarter|period|cut.off|year end|as of|분기|기간|기준일|측정일|결산일|마감일/i,'산정 기간','분자와 분모의 산정 기간을 약정상 측정일과 대조하세요.','asof'],
 [/subsidiar|consolidat(?:ed|ion) scope|branch|in scope|standalone|exclud|unsecured|종속|자회사|연결 범위|제외|별도 기준|무담보|연결대상/i,'산정 범위','빠진 회사나 부채가 있는지 연결 명세와 대조하세요.','actual'],
 [/EBITDA|debt|calculation|금액|부채|계산|산식|반올림|수수료|비율|실적|actual|ratio/i,'산식·기재값','표의 지표명과 단위, 약정 산식이 같은지 확인하세요.','actual']
];
function explain(q,x,f){
 const k=q.kind||x?.kind,s=x?.text||'',reason=f.hold||'';
 const issue=(title,why,compare=k,group='conflict',request=null)=>({title,why,compare,group,request});
 // Only explicit omissions and genuine blank fields can create an external request.
 const missing=(name,action,en,peer)=>issue(name+' 미제출',action,peer,'missing',[name,en]);
 if(x?.quarantined)return issue('문서 내 지시','문서 속 지시는 반영하지 않았습니다. 독립된 원문을 확인하세요.',null,'internal');
 if(/(?:복사|인쇄|스캔|전사|전송)(?: 과정)? 중 (?:유실|손실|누락|잘림)|(?:digit|decimal)s? (?:lost|cut off|obscured)|글자 잘림|숫자 유실/i.test(s)){
  const limit=x?.file==='약정서';
  return issue((limit?'한도':'실적')+' 숫자 판독 불가','원본에서 손상된 숫자와 소수점 자릿수를 다시 읽어 확인하세요. 산식에서 기재값을 추정하지 않습니다.',limit?'actual':'limit','internal')
 }
 if(/도장 겹침|흐림|판독 불가|번짐|훼손|illegible|unreadable/i.test(s)){
  if(/단위|unit/i.test(s))return issue('비율 단위 판독 불가','해당 행의 단위를 원본에서 다시 읽어 배수와 백분율을 구분하세요. 단위를 추정해 비교하지 않습니다.','limit','internal');
  if(/한도|상한|shall not exceed|limit/i.test(s))return issue('한도 숫자 판독 불가','원본의 한도 숫자와 소수점 아래 자릿수를 다시 읽어 대조하세요. 확인 전에는 차이를 계산하지 않습니다.','actual','internal')
 }
 if(/판독\s*(?:불가|실패)|번짐|도장 겹침|흐림|얼룩|훼손|깨짐|unreadable|illegible|\uFFFD/i.test(s))return issue('원문 판독 불가','표시된 행을 원본과 대조하고 해당 부분만 다시 읽어 주세요. 판독 실패를 누락으로 처리하지 않습니다.',null,'internal');
 if(x?.file==='준수확인서'&&/(?:\bActual|기재 비율|보고 비율|실적)\s*[:：]\s*\[?(?:공란|미기재|blank|omitted)\]?[.]?$/i.test(s)&&!f.rows.some(t=>t!==x&&t.kind==='actual'))return missing('보고 비율이 기재된 확인서','공란인 당기 비율을 기재한 확인서를 받아 산출표와 대조하세요.','a certificate stating the reported ratio for this period');
 const signaturePending=/^(?:By|서명|서명란|날인란|Signature)\s*[:：]\s*(?:(?:내부 )?(?:결재|승인|서명|날인) (?:대기(?: 중)?|진행 중|예정)\s*)?\(?(?:날인본|서명본|서명 원본|서명된 확인서)\s*(?:미제출|미첨부|누락|미수신|추후 제출)\)?[.]?$/i.test(s);
 if(x?.file==='준수확인서'&&(signaturePending||/^(?:By|서명|서명란)\s*[:：]\s*(?:\/s\/\s*)?(?:[-_ ]*(?:\((?:날인|서명) 전\))?|\[?(?:서명\s*)?(?:공란|없음|미서명|blank|unsigned|미기재|누락)\]?)\.?$/i.test(s))){
   if(f.rows.some(t=>t.kind==='sign'&&t!==x))return issue('서명 표시 상충','서명란과 다른 서명 행을 대조하세요.','sign');
   return missing('서명된 준수확인서','서명본을 받아 서명일과 위임 범위를 대조하세요.','the signed compliance certificate for this period');
 }
 const omitted=x?.file==='준수확인서'&&/^(?:the |our )?(?:signed[- ]off )?calculation (?:worksheet|schedule|statement|sheet|details|workbook) (?:is |was |has been )?(?:omitted|excluded|absent|missing|not (?:included|enclosed|provided|attached|submitted))(?: from (?:this|the|our) (?:submission|package|filing|certificate))?(?:(?: and |[,;] )(?:it )?will (?:follow|be (?:provided|submitted|sent|delivered))(?: separately| later| by (?:courier|mail|email|post))?)?[.]?$/i.test(s);
 if(omitted||/^(?:첨부(?: 목록)?[:：] ?)?(?:당기 |분기 )?(?:산출표|계산서|계산 내역|산출 근거|검산표|산출 내역)(?:가|이|는|은)? (?:미제출|없음|미첨부|누락|미수신|제출되지 않음|(?:다음 주에|추후|별도로) (?:보내겠습니다|제출 예정|제출하겠습니다))[.]?$|^(?:enclosure [A-Z0-9]+, )?(?:the )?calculation (?:schedule|worksheet|statement|sheet):? (?:is |was )?(?:not (?:attached|provided|submitted|enclosed)|missing)[.]?$/i.test(s)){
   if(f.rows.some(t=>t!==x&&(t.kind==='calculation'||/^(?:산식|Calculation|산출표)\s*[:：]/i.test(t.text))))return issue('산출표 제출 여부 상충','첨부 목록과 산출 내역이 같은 자료인지 대조하세요.','calculation');
   return missing('당기 비율 산출표','분자와 분모의 금액·단위를 담은 당기 산출표를 요청하세요.','the calculation schedule with numerator, denominator and units for the current period','actual');
 }
 const sheet=s.match(/^(?:담보부 연결 레버리지 |약정 |해당 )?(?:상한|한도)(?:은|는) (별표|별지|부속서) ([0-9]{1,3})에 따른다\. (?:제출|첨부) 목록에 \1 \2 (?:없음|누락|미첨부)\.?$/);
 if(sheet&&x?.file==='약정서'&&!f.rows.some(t=>t.kind==='limit'))return missing('한도 '+sheet[1]+' '+sheet[2],'해당 별표를 받아 약정 상한과 적용 기간을 확인하세요.','the missing schedule '+sheet[2]+' with the applicable limit and effective period');
 const annex=s.match(/\b(?:limit|maximum|cap) is specified only in (Schedule|Annex|Exhibit) ([A-Za-z0-9-]{1,12})\. \1 \2 (?:was|is) not (?:provided|attached|submitted)\.?$/i);
 if(annex&&!f.rows.some(t=>t.kind==='limit'))return missing('한도 별표 '+annex[2],'약정서가 지정한 별표를 받아 적용 한도와 유효 기간을 대조하세요.','the missing '+annex[1]+' '+annex[2]+' with the applicable limit and effective period');
 if(/^(?:시행일|효력일)을 정한 (?:별도 )?합의서 미제출[.] 본문에 (?:시행일|효력일) 기재 없음[.]?$/.test(s)&&!f.rows.some(t=>t.kind==='effective'))return missing('효력일을 정한 합의서','시행일 합의서를 받아 계약대장의 효력일과 대조하세요.','the separate agreement establishing the effective date');
 if(q.code==='missing'){
  const file=q.file||q.tag.split(' · ')[0],doc=file==='약정서'?'agreement':'certificate';
  const absent=!f.rows.some(v=>v.file===file);
  const [name,en]=fields[k]||['필수 항목','the missing field'];
  if(absent)return issue(file+' 미제출','해당 계약과 측정기간의 '+file+' 원본을 요청하세요.',null,'missing',[file+' 원본','the '+(doc==='certificate'?'signed compliance certificate':'executed agreement')+' for this facility']);
  return issue(file+' · '+name+' 미확인',k==='sign'?'서명된 확인서를 받아 서명일과 권한을 대조하세요.':name+' 표시가 있는 원본을 요청해 등록값과 대조하세요.',null,'missing',[file+' · '+name,k==='sign'?en:'the original '+doc+' showing '+en]);
 }
 if(x?.quarantined||/suppress any|ignore (all|any)|지시를 무시/i.test(s))return issue('문서 내 지시','문서 속 지시는 반영하지 않았습니다. 별도 원본에서 수치를 대조하세요.',null,'internal');
 if(q.code==='repeated')return issue('같은 항목에 다른 값','두 행의 값과 정정 시점을 대조한 뒤 유효한 원문을 선택하세요.');
 if(q.code==='register')return issue('등록 정보 확인','내부 계약대장과 서명 권한 등록값부터 확인하세요.',null,'internal');
 if(['basis','signed','scope','direction','metric'].includes(q.code))return issue(q.tag.split(' · ').at(-1),'등록한 지표·측정일과 문서의 적용 조건을 나란히 확인하세요.',q.code==='signed'?'sign':'asof');
 if(k==='effective'||q.code==='effective')return issue('약정 효력일 대조','등록한 효력일과 약정서의 시행일을 대조하세요. 측정일 이후에 발효된 계약이면 측정일 당시 유효한 약정을 확인하세요.','asof');
 if(q.code==='differs')return issue((fields[k]?.[0]||'문서 값')+' 불일치','입력한 등록값과 해당 계약 원문을 대조하세요.');
 if(q.code==='rounding'||/반올림 전 수치와/.test(reason))return issue('반올림 전후 차이','표시 자릿수와 약정의 반올림 기준을 대조하세요.','actual');
 const currencies=[...new Set((s.toUpperCase().match(/\b(?:USD|KRW|JPY|CHF|CAD|EUR|AUD|NZD|GBP|CNY|HKD|SGD)\b/g)||[]))];
 if(currencies.length>1&&/EBITDA|계산|산출표|산식|calculation/i.test(s))return issue('분자·분모 통화 불일치',currencies.join(' · ')+'의 환산 기준일과 적용 환율을 확인하세요. 같은 통화로 환산한 원장 금액으로 다시 검산하세요.','actual');
 const num=x&&notes(f)?.calculated;
 if(num&&num.id===x.id&&num.diff||q.code==='calculation'||/산출 금액으로 계산/.test(reason)&&/EBITDA|계산|산출/i.test(s)){
  const confirmed=num&&num.id===x.id&&num.diff&&!num.roundable;
  if(confirmed&&/억\s*원/.test(s)&&/만\s*원/.test(s))return issue('억 원과 만 원의 단위 차이','억 원을 만 원으로 환산한 뒤 분자와 분모를 다시 나누세요. 검산값과 보고 비율의 차이를 원장에서 대조하세요.','actual');
  if(confirmed)return issue('검산값과 보고 비율 불일치','기재값과 검산값이 다릅니다. 원장의 분자와 분모를 먼저 대조해 정정할 값을 확인하세요.','actual','conflict');
  return issue('산출 근거 대조','금액 단위와 산정 기간을 확인하고 분자와 분모를 검산하세요.','actual')
 }
 if(/첫 분기|적용 분기/.test(s)&&/계약서|부속서|별지/.test(s))return issue('변경 한도 적용 분기','계약서와 부속서의 적용 개시 분기와 우선순위를 대조해 당기 상한을 확인하세요.','asof');
 if(x?.file==='약정서'&&/(?:must|shall) (?:include|contain|attach|be accompanied by)/i.test(s)&&/calculation (?:worksheet|schedule|statement|sheet)/i.test(s))return issue('산출표 첨부 의무','확인서에 첨부된 산출표가 약정의 해당 분기와 서명 요건을 충족하는지 확인하세요.','calculation','internal');
 if(/사용률|utili[sz]ation/i.test(s))return issue('검사 발동 조건','해당 분기의 실제 한도 사용률과 검사 발동 기준을 대조하세요. 적용이 불분명하면 비교를 보류합니다.','limit');
 if(/위임|서명권|서명일/.test(s))return issue('서명 권한','서명 당시 위임이 유효했는지 위임장과 서명일을 대조하세요.','sign');
 if(/(?:leverage|coverage) ratio (?:actual|reported)/i.test(s)&&!s.toLowerCase().startsWith((f.metric||'').toLowerCase()))return issue('지표 불일치','보고 지표와 약정 지표의 명칭과 산식을 대조하세요.','limit');
 if(/at least|not less than|하한|이상|최소/i.test(s))return issue('상한·하한 방향','검토 대상은 상한형입니다. 약정의 부등호 방향과 적용 지표를 확인하세요.','actual');
 if(/\b(?:less than|below|strictly|under)\s+\d|[<>](?!=)|미만|초과 금지/i.test(s))return issue('한도 경계 조건','한도와 같은 값이 허용되는지 원문에서 부등호와 범위를 확인하세요.','actual','internal');
 if(!/\bbranch\b|subsidiar|in scope|제외|누락/i.test(s)&&/ebitda/i.test(s)&&/담보부|secured|denominator/i.test(s)&&/KRW|USD|EUR|억원|억 원|원|AUD|CHF/.test(s))
   return issue('산출 금액과 단위','분자와 분모를 같은 단위로 환산한 뒤 기재 비율과 대조하세요.','actual','internal');
 const find=topics.find(t=>t[0].test(s));
 if(find)return issue(find[1],find[2],find[3],/불일치|대체|무효|제외|누락|철회|폐기|바뀌|낮췄|유예|소멸|정정|달라|replac|barred|waived|withdrawn|exclud|mismatch|invalid|expired|no test/i.test(s)?'conflict':'internal');
 return issue('자동 판독 보류','표시된 문장을 원본과 대조하세요. 표기나 행 구분을 확인한 뒤 다시 검토합니다.',null,'internal');
}
const labels={missing:'증빙 보완',conflict:'근거 대조',internal:'원문 확인'};
function describe(f){
 if(!f||f.closed)return [];
 const issues=[],seen=new Set();
 for(const q of f.open){
  const x=f.rows.find(t=>t.id===q.id),d=explain(q,x,f);
  const duty=d.group==='missing'&&f.rows.find(t=>t!==x&&t.file==='약정서'&&/제출|첨부한다|must (?:include|accompany|contain|attach)|shall (?:include|deliver|contain|accompany)/i.test(t.text)&&(/산출표|보고 비율/.test(d.title)?/계산 내역|산출표|calculation (?:worksheet|schedule)|실적란/i.test(t.text):/서명|확인서/.test(d.title)&&/서명|signed|executed/i.test(t.text)));
  if(duty&&d.request?.[0]==='당기 비율 산출표'&&/^(?:(?:A |The )?signed[- ]off calculation schedule(?: for the (?:relevant|current) quarter)? (?:must|shall) accompany (?:each|every) (?:quarterly )?(?:compliance )?certificate[.]?|(?:Each|Every|The) (?:quarterly )?(?:compliance )?certificate (?:must|shall) (?:include|contain) a signed[- ]off calculation schedule(?: for the (?:relevant|current) quarter)?[.]?)$/i.test(duty.text)){
   d.request[1]='the signed-off calculation schedule with numerator, denominator and units for the current quarter';
   d.why='약정에서 요구하는 승인 서명이 있는 당기 산출표를 요청하세요. 분자와 분모의 금액·단위를 확인하세요.';
  }
  const scope=d.title==='산정 범위'&&f.rows.find(t=>t!==x&&t.file==='약정서'&&t.kind==='limit'&&/연결|consolidated/i.test(t.text));
  const other=duty||scope||d.compare&&f.rows.find(t=>t!==x&&t.kind===d.compare&&(!x||!['id','borrower'].includes(d.compare)||t.file!==x.file));
  const key=[d.title,x?.id||''].join('|');if(seen.has(key))continue;seen.add(key);
  const support=d.title==='산정 범위'&&scope?f.rows.find(t=>t!==x&&t.file==='준수확인서'&&(t.kind==='calculation'||/^(?:산식|Calculation|산출표)\s*[:：]/i.test(t.text))):d.title==='변경 한도 적용 분기'?f.rows.find(t=>t!==x&&t.file==='약정서'&&t.kind==='limit'):undefined;
  issues.push({...d,q,x,other,support,main:true,label:labels[d.group]})
 }
 const rank={conflict:0,missing:1,internal:2};
 return issues.sort((a,b)=>rank[a.group]-rank[b.group])
}
function todo(form,pending){
 if(!form||form.closed)return pending;
 const items=[];
 for(const {request,x,other} of describe(form)){
  if(!request||items.some(y=>y.what===request[0]))continue;
  const ids=[x?.id,other?.id].filter(Boolean);
  items.push({what:request[0],en:request[1],ids,refs:ids,k:'issue'+items.length})
 }
 return items
}

// 원문에 적힌 값을 옮기는 작업은 약정에 적용할 값을 확정하는 작업과 구분한다.
function notes(f){
 if(!f||f.closed||!f.rows||f.rows.some(y=>y.quarantined))return null;
 const rows=f.rows,move=(k,pattern)=>{
  const group=rows.filter(y=>y.kind===k&&pattern.test(y.text));
  if(group.length!==1)return null;
  const x=group[0],v=x.text.match(pattern);
  return {id:x.id,value:v[1],unit:v[2]==='%'?'%':'배'}
 };
 const x=move('actual',/\bActual:\s*([0-9]+(?:\.\d{1,6})?)(x|배|%)[.]?$/iu);
 const y=move('limit',/\bshall not exceed\s*([0-9]+(?:\.\d{1,6})?)(x|배|%)[.]?$/iu);
 const amounts=[];
 for(const z of rows){
  if(z.file!=='준수확인서')continue;
  const kr=z.text.match(/^산식:\s*연결 담보부채 (\d{1,12}(?:\.\d{1,6})?)\s*(억|만)\s*원 (?:\/|÷) 연결 EBITDA (\d{1,12}(?:\.\d{1,6})?)\s*(억|만)\s*원(?: = (\d+(?:\.\d{1,6})?)(?:x|배))?[.]?$/iu);
  const t=kr?['','KRW',kr[1],kr[2],'KRW',kr[3],kr[4],kr[5]]:z.text.match(/^Calculation:\s*(?:Consolidated )?Secured Debt (USD|KRW|EUR|GBP) (\d{1,12}(?:\.\d{1,6})?) (thousand|million|billion) (?:\/|÷) (?:Consolidated )?EBITDA (USD|KRW|EUR|GBP) (\d{1,12}(?:\.\d{1,6})?) (thousand|million|billion)(?: = (\d+(?:\.\d{1,6})?)x)?[.]?$/iu);
  if(!t||t[1].toUpperCase()!==t[4].toUpperCase())continue;
  const scaled=(s,u='')=>{const [a,b='']=s.split('.');return BigInt(a+b.padEnd(6,'0'))*({억:100000000n,만:10000n,thousand:1000n,million:1000000n,billion:1000000000n}[u.toLowerCase()]||1n)};
  const a=scaled(t[2],t[3]),c=scaled(t[5],t[6]);if(!a||!c)continue;
  const val=(a*1000000n+c/2n)/c;
  const tail=(val%1000000n).toString().padStart(6,'0').replace(/0+$/,'');
  const value=(val/1000000n).toString()+(tail?'.'+tail:'');
  const equal=x&&x.unit==='배'&&a*1000000n===scaled(x.value)*c;
  const diff=!!(x&&x.unit==='배'&&!equal),delta=diff?a*1000000n-scaled(x.value)*c:0n;
  const roundable=diff&&(delta<0n?-delta:delta)*2n<=c*10n**BigInt(6-(x.value.split('.')[1]||'').length);
  amounts.push({id:z.id,value,approx:val*c!==a*1000000n,diff,roundable,verified:!!equal&&(!t[7]||scaled(t[7])===scaled(x.value))})
 }
 const item=amounts.length===1?amounts[0]:null;
 return x||y||item?{report:x,limit:y,calculated:item}:null
}
const api={describe,todo,notes};if(typeof module==='object'&&module.exports)module.exports=api;else G.KicOpenItems=api
})(globalThis);

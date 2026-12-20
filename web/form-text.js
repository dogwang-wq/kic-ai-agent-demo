// GPT-6 Codex · 복수 언어 양식의 값, 기간, 범위, 통화와 표시 단위를 독립 대조한다.
// 알 수 없는 접미문, 수정 범위, 시점, 적용 조건은 원문에 남기고 기존 검사로 돌려준다.
(function(G){
'use strict';
const month=x=>['january','february','march','april','may','june','july','august','september','october','november','december'].indexOf(x.toLowerCase())+1;
const pad=n=>String(n).padStart(2,'0');
function iso(s){
 let m=s.match(/^(\d{4})(?:[.\/-]|년\s*)(\d{1,2})(?:[.\/-]|월\s*)(\d{1,2})일?$/);
 if(m)return m[1]+'-'+pad(m[2])+'-'+pad(m[3]);
 m=s.match(/^(\d{1,2}) ([A-Za-z]+) (\d{4})$/);
 if(m)return m[3]+'-'+pad(month(m[2]))+'-'+pad(m[1]);
 m=s.match(/^([A-Za-z]+) (\d{1,2}), (\d{4})$/);
 return m?m[3]+'-'+pad(month(m[1]))+'-'+pad(m[2]):null
}
const date='(?:20[0-9]{2}(?:[./-]|년 ?)[0-9]{1,2}(?:[./-]|월 ?)[0-9]{1,2}일?|[0-9]{1,2} [A-Za-z]{3,10} 20[0-9]{2}|[A-Za-z]{3,10} [0-9]{1,2}, 20[0-9]{2})';
function line(role,t,p,metric){
 const test=x=>new RegExp('^'+x+'\\.?$','iu').exec(t);
 const isC=role==='contract';
 let r;
 if(isC&&(r=test('(?:(?:약정|계약) ?)?(?:효력 ?발생일|발효일|효력일|적용일|시행일|Effective (?:as of|date)|Effective from)[: ]+('+date+')')))return 'Effective date: '+iso(r[1]);
 if(!isC&&(r=test('(?:기준일|산정 ?기준일|측정 ?기준일|측정일|As (?:at|of)|Measurement date|Test date|Reporting date|Period ended)[: ]+('+date+')')))return 'As of '+iso(r[1]);
 if(!['net','secured','cap'].includes(p.metric)||metric.op!=='le')return t;
 const kr={secured:'연결 ?담보부 ?레버리지 ?비율',net:'연결 ?순 ?레버리지 ?비율',cap:'총자본 ?대비 ?부채 ?비율'}[p.metric];
 const key='(?:'+metric.name+'|'+kr+'|'+kr+' ?\\('+metric.name+'\\)|'+metric.name+' ?\\('+kr+'\\))',num='((?:[1-9][0-9]{0,4}|0)(?:\\.[0-9]{1,4})?)',unit=metric.unit==='%'?'%':'(?:x|배|×| to 1(?:\\.0{1,2})?|: 1(?:\\.0{1,2})?)';
 const limit='(?:상한|상한선|최대|한도|최대 허용치|not to exceed|shall be at most|must be at most|maximum(?: of)?|cap|limit|may not exceed|is not to exceed|must not exceed|(?:shall|must) be (?:no|not) (?:greater|more) than|shall not exceed)';
 const actual='(?:기재값|실적|실측값|실제값|보고값|기재 비율|실제 비율|측정값|당기 실적|결산값|actual(?: value| ratio)?|reported(?: value| ratio)?)';
 const fmt=isC?limit:actual;
 const value='\\s*(?:=|:)?\\s*'+num+'\\s*'+unit;
 r=test('(?:'+key+' '+fmt+'|'+fmt+' '+key+')'+value);
 if(!r&&isC)r=test(key+'\\s*(?:≤|<=)\\s*'+num+'\\s*'+unit);
 if(!r)r=test(key+'\\s*(?:\\||:|[-–—])\\s*'+fmt+'\\s*(?:\\||:|=)?\\s*'+num+'\\s*'+unit);
 if(!r&&isC)r=test(key+'(?:은|는)? '+num+'\\s*'+unit+' 이하(?:여야 한다|로 한다)?');
 if(!r&&isC)r=test(key+'(?:은|는)? '+num+'\\s*'+unit+'(?:를|을) 초과하지 (?:않는다|아니한다|않아야 한다)');
 if(!r)return t;
 return metric.name+(isC?' shall not exceed ':' Actual: ')+r[1]+(metric.unit==='%'?'%':'x')+(isC?'.':'')
}
function classify(t,q,p,reg,helpers){
 const {match,N,V,A,B,money,setFormula,capture,assertions,valid,fixed}=helpers;
 const test=s=>match(t,s+'\\.?'),read=(k,detail,check)=>{if(check)assertions.push(check);return capture(q,k,detail)};
 const dateIs=value=>valid(iso(value))&&iso(value)===p.day;
 const corporate=p.metric==='secured';
 let r;
 // Accept only a fully parsed, bounded assertion. A different assertion on the same line remains open.
 if(q.role==='certificate'&&(r=test('(?:산출표|계산서|계산 내역) (?:기준일|측정일)은 ('+date+')(?:입니다|이다)')))return dateIs(r[1])&&read('period','산출표 기준일과 측정일 일치');
 if(q.role==='contract'){
  if(test('(?:A |The )?calculation (?:worksheet|schedule) must accompany (?:every|each) quarterly compliance certificate')||test('분기 실적란을 채우고 부채와 EBITDA (?:계산 내역|산출표)을 첨부한다'))
    return read('declaration','분기 산출표 제출 의무 · 수신 여부는 별도');
  if(r=test('대주단은 (20[0-9]{2})년 ([1-4])분기에 한해 이 조항의 분기 검사를 면제했다')){
   const end=r[1]+'-'+['03-31','06-30','09-30','12-31'][Number(r[2])-1];
   return end<p.day&&end>=reg.effective&&read('scope','이전 분기 한정 면제 · 당기에는 적용하지 않음')
  }
  if(r=test('Testing is required only above '+V+'% revolving utilization\\. At ('+date+'), utilization was '+V+'%'))
    return dateIs(r[2])&&fixed(r[1])<fixed(r[3])&&fixed(r[3])<=fixed('100')&&read('scope','회전한도 사용률이 발동 기준을 초과함 · 원장 확인 필요');
  if(r=test('('+date+') ?자 서명된 (?:약정 )?준수확인서(?: [1-9]부)?를 제출(?:해야 한다|한다)'))
   return dateIs(r[1])&&read('declaration','당기 서명본 제출 의무만 확인 · 수신 여부는 별도');
  if(test('차주는 (?:매 분기|분기마다) (?:실적을 기재한 )?서명(?:된)? (?:준수)?확인서와 (?:부채·이익 )?산출표를 (?:함께 )?제출한다'))
   return read('declaration','확인서와 산출표 제출 의무 · 기재값 대조와 구분');
  if(r=test('(?:부속합의서|별지|부속서) 기재 (?:시행일|효력일)은 ('+date+')(?:로|으로) 본문과 일치한다'))
   return iso(r[1])===reg.effective&&read('identity','부속 문서 효력일과 계약대장 일치');
  if(r=test('For the (?:period|quarter) ended ('+date+'),? the (?:bank|lender) (?:expressly )?confirms the (?:maintenance|covenant) test remains in force'))
   return dateIs(r[1])&&read('scope','대상 분기의 검사 유지 진술 확인');
  if(r=test('(?:약정 |한도 )?사용률이 '+V+'%를 초과한 분기에만 (?:위 )?검사를 한다\\. ('+date+') 사용률은 '+V+'%(?:다|이다)'))
   return dateIs(r[2])&&fixed(r[1])<fixed(r[3])&&fixed(r[3])<=fixed('100')&&read('scope','약정 사용률이 발동 기준을 초과함 · 사용 원장은 별도 대조');
  if(r=test('(?:양 당사자가 체결한 )?변경계약으로 ('+date+')부터 (?:위 )?담보부 한도를 '+V+'배(?:로|으로) 변경한다\\. 소급 적용하지 않는다'))
   return corporate&&valid(iso(r[1]))&&iso(r[1])>p.day&&fixed(r[2])>0n&&read('amendment','소급 없는 변경계약 · 당기 후 발효');
  if(r=test('같은 시행일의 (?:별지|부속서)에는 담보부 상한이 '+V+'배(?:로|으로) 기재돼 있다\\. 본문과 (?:별지|부속서)의 우선순위 조항은 없다'))
   return corporate&&read('limit','동일 시행일의 두 상한 비교',()=>fixed(helpers.limit())===fixed(r[1]));
  if(test('(?:개정 |변경 )?(?:부속서|약정서|계약서)(?: 제[0-9]{1,3}호)?(?:는|은) (?:고지 |통지 |우편 )?주소만 (?:고쳤고|수정했고|변경했고) (?:위 |기존 )?(?:한도|상한)(?:는|은|을|를) (?:유지했다|그대로 두었다)'))
   return read('administrative','주소만 정정하고 한도는 유지한 문구 확인');
  if(r=test('(?:The )?(?:reduced|lower) (?:limit|ceiling|cap) of '+V+'(?:x|×) (?:starts|takes effect) (?:on|from) ('+date+') and has no (?:earlier|retroactive) effect'))
   return p.metric!=='cap'&&valid(iso(r[2]))&&iso(r[2])>p.day&&read('amendment','소급 효력이 없는 후속 한도 · 측정일 이후 시행',()=>fixed(helpers.limit())>fixed(r[1])&&fixed(r[1])>0n);
  if(r=test('('+date+') 기준 (?:분기 |정기 )?검토가 예정대로 (?:실시됐다|진행됐다|실시되었다)'))
   return dateIs(r[1])&&read('period','검토 기준일 일치');
  if(r=test('For ('+date+'), (?:revolving|facility) utilization exceeded the testing threshold\\. The test applies'))
   return dateIs(r[1])&&read('scope','기준일의 검사 적용 진술 확인 · 실제 사용액은 별도 검증');
  if(test('(?:The )?waiver covers (?:filing|administrative|processing) fees (?:alone|only)\\. All ratio tests still apply'))
   return read('amendment','수수료에 한정된 면제 · 비율 심사 유지');
  if(r=test('No (?:testing holiday|test suspension|covenant waiver|waiver|exception) (?:applies to|covers) (?:the )?(?:quarter|period) (?:ending|ended) ('+date+')'))
   return dateIs(r[1])&&read('amendment','해당 측정기간의 면제 부재 진술만 확인');
  if(r=test('A signed (?:ceiling|limit|cap) reduction to '+V+'x (?:takes effect|becomes effective) (?:from|on) ('+date+') without retrospective effect'))
   return valid(iso(r[2]))&&iso(r[2])>p.day&&read('amendment','소급하지 않는 후속 변경일은 현재 한도에서 분리',()=>fixed(helpers.limit())>fixed(r[1]));
  if(r=test('(20\\d\\d)년 (\\d{1,2})월 말(?:에도|에) (?:위|상기) (?:상한|한도)을? 그대로 적용한다')){
   const mon=Number(r[2]);return mon>0&&mon<=12&&new Date(Date.UTC(+r[1],mon,0)).toISOString().slice(0,10)===p.day&&read('period','적용 월말 대조')
  }
  if(r=test('(.{1,96}) may execute the (?:certificate|compliance certificate) through (.{1,95}) acting alone'))
   return r[1]===p.name&&read('sign','단독 서명자 이름 일치 · 권한 원본 확인 필요',()=>r[2]===helpers.sign());
  if(test('이번 분기에는 (?:차입액|대출액|한도 사용률)과 관계없이 해당 (?:상한|한도)을 적용한다'))return read('declaration','상한의 무조건 적용 진술만 확인');
  return false
 }
 if(q.role!=='certificate')return false;
 if(r=test('(?:기재값 |실적 |보고값 )?대조용 사본에도 '+V+'(?:배|x|×)(?:로|으로) (?:인쇄했다|기재했다|표시했다)'))
  return p.metric!=='cap'&&read('declaration','사본의 비율과 기재값 대조',()=>fixed(helpers.actual())===fixed(r[1]));
 if(r=test('(?:적용 )?계약 (.{1,70})의 원본은 (?:문서실|자료실|기록실)에서 (?:관리한다|보관한다)'))
  return p.id===r[1]&&read('identity','보관 대상인 계약 번호 일치');
 if(test('(?:발행 |발급 |송달 )?수수료 '+N+' ?원(?:은|는) (?:다음 달 |익월 )?(?:일괄 )?납부한다')||
    test('정정란에는 (?:인쇄 )?(?:쪽수|페이지 번호|쪽 번호)만 (?:바로잡았다|정정했다|수정했다)')||
    test('Archive this copy under the borrower[’\\x27]s facility number')||
    test('(?:대주단|대주|차주)에 보낼 사본은 원본과 내용이 같다'))
  return read('administrative','보관·발급 또는 인쇄 안내만 분리 · 증빙 효력은 별도 확인');
 if(r=test('(?:Delegation|Authority) register (?:—|-) (.{1,80}) may sign for (.{1,100}) on (.{1,64}?)'))
  return r[2]===p.name&&r[3]===p.id&&read('sign','계약별 위임 문구와 서명자 대조 · 권한 원본 확인 필요',()=>helpers.sign()===r[1]);
 if(r=test('권한대장에 따르면 (.{1,80})의 (.{1,60}) 서명권은 ('+date+')에 만료된다\\. 확인서는 ('+date+')에 서명했다'))
  return r[2]===p.id&&valid(iso(r[3]))&&valid(iso(r[4]))&&iso(r[4])>=p.day&&iso(r[4])<iso(r[3])&&(!reg.received||iso(r[4])<=reg.received)&&
     read('sign','서명일과 권한 만료일 대조 · 위임장 원본 확인 필요',()=>r[1]===helpers.sign()&&(!helpers.signed()||helpers.signed()===iso(r[4])));
 if(r=test('(?:산출표|산출 내역|검산표) (?:기준일|측정일)은 ('+date+')(?:이다|로 한다)'))
  return dateIs(r[1])&&read('period','산출표와 보고 기준일 대조');
 if(r=test('서명일 ('+date+')\\. (.{1,80})의 (?:위임|서명권)이 ('+date+')까지 유효하다'))
  return valid(iso(r[1]))&&valid(iso(r[3]))&&iso(r[1])>=p.day&&iso(r[1])<=iso(r[3])&&(!reg.received||iso(r[1])<=reg.received)&&read('sign','서명일과 위임 유효기간 대조 · 위임장 진위 별도 확인',()=>r[2]===helpers.sign()&&(!helpers.signed()||helpers.signed()===iso(r[1])));
 if(test('The (?:lender and borrower|borrower and lender) confirm this is the current (?:copy|version)'))
  return read('declaration','당사자의 판본 확인 진술 · 원본은 별도 확인');
 if(corporate){
  if(test('(?:본사|모회사)와 (?:종속회사|자회사) (?:전부|모두)를 연결했다'))return read('scope','모회사와 종속회사 포함 진술 확인');
  if(r=test('연결 ?담보부(?:채|차입금|부채)(?:는|은) (.{2,35}), 연결 ?EBITDA(?:는|은) (.{2,35}?)(?:으로|로) (?:집계했다|산출했다|계산했다)'))
   return setFormula(q,money(r[1]),money(r[2]));
  if(r=test('(?:Basis|Amounts|Calculation) \\('+A+' '+B+'\\) (?:—|-|:) (?:consolidated )?secured debt '+N+', EBITDA '+N+'\\. Both reflect the consolidated group')){
   const convert=v=>money(r[1]+' '+v+' '+r[2]);return setFormula(q,convert(r[3]),convert(r[4]))
  }
  if(test('Both (?:balances|components|amounts) were (?:translated|converted) into '+A+' before division'))
   return read('currency','두 금액의 환산 통화 일치 진술 · 원금과 환율은 별도 확인',()=>!helpers.currency()||helpers.currency()===t.match(/into ([A-Za-z]{3}) /i)[1].toUpperCase());
  if(r=test('Reporting cut-off for both components was ('+date+')'))
   return dateIs(r[1])&&read('period','분자와 분모의 마감일 일치');
  if(test('모든 (?:종속회사|자회사)를 포함해 연결 기준으로 (?:보고한다|계산한다|산출한다)'))
   return read('scope','전체 종속회사 포함 진술 · 명세는 별도 확인');
  if(r=test('(?:(?:검산|산출|계산) 내역은 )?연결 ?담보부(?:채|차입금|부채) (.{2,38}?)(?:을 |를 |, | / | ÷ )연결 ?EBITDA (.{2,38}?)(?:으로 나눈 값이다|로 나눈 값이다|으로 계산했다|로 계산했다|이다)?')){
   return setFormula(q,money(r[1]),money(r[2]))
  }
  if(r=test('(?:Working paper totals|Calculation|Source amounts|Calculation inputs) in '+A+' '+B+'s? (?:—|-|:) (?:consolidated )?secured (?:borrowings|debt) '+N+', (?:consolidated )?EBITDA '+N+'(?:, same reporting period)?')){
   const amount=n=>money(r[1]+' '+n+' '+r[2]);return setFormula(q,amount(r[3]),amount(r[4]))
  }
  if(test('(?:The )?numerator (?:contains|includes) (?:consolidated )?secured (?:borrowings|debt) only'))return read('scope','분자의 담보부 차입금 범위만 대조');
  if(test('(?:실적|보고 비율)은 차주와 모든 (?:종속회사|자회사)를 연결해 (?:산출|계산)했다'))return read('scope','차주와 종속회사 전체의 연결 범위 진술만 확인')
 }
 if(r=test('(.{1,100}) (?:has )?authorized (.{1,90}) to (?:sign|execute) compliance certificates for (.{1,60}) throughout (20\\d\\d)'))
  return r[1]===p.name&&r[3]===p.id&&r[4]===p.day.slice(0,4)&&read('sign','차주·계약·위임 연도와 서명자 대조 · 진위 확인 필요',()=>r[2]===helpers.sign());
 if(r=test('(.{1,100})의 수권장에 따라 (.{1,90})의 확인서 서명권은 (20\\d\\d)년 (\\d{1,2})월 말까지 유효하다')){
  const mon=Number(r[4]),through=new Date(Date.UTC(+r[3],mon,0)).toISOString().slice(0,10);
  return mon>0&&mon<=12&&through>=p.day&&(!reg.received||through>=reg.received)&&r[1]===p.name&&read('sign','위임 시점·차주·서명자 대조 · 원본은 운용역 확인',()=>r[2]===helpers.sign())
 }
 if(r=test('(?:The )?(?:attached )?copies for [A-Za-z]{3,10} are archived separately\\. (?:This figure measures|The ratio is measured as of) ('+date+')'))
  return dateIs(r[1])&&read('period','이전 보관본과 당기 기준일 분리');
 if(r=test('측정일은 (\\d{1,2})월 (\\d{1,2})일이며 발급일은 ('+date+')이다')){
  const issued=iso(r[3]);return valid(issued)&&issued>=p.day&&(!reg.received||reg.received>=issued)&&p.day.slice(5)===pad(r[1])+'-'+pad(r[2])&&read('period','발급일과 측정일 확인 · 수신일은 별도 대조')
 }
 if(test('(?:Courier|Delivery|Printing) invoice for the (?:paper )?(?:copy|original) came to '+A+' '+N)||
    test('(?:문서 )?(?:보관료|발송료|우편료) '+N+'(?:만|천|백만)? ?원(?:은|는) (?:발급 부서|차주)가 부담한다')||
    test('(?:보관용 )?(?:출력물|사본) [1-9]\\d{0,2}부의 합계 금액은 '+A+' '+N+'이다')||
    test('Correction (?:—|-) paper copy count is (?:one|two|three|four|five|[1-9]\\d{0,2})\\. The ratio is unchanged')||
    test('(?:검토자에게 전달할 )?사본은 (?:단면|양면)으로 출력한다'))
  return read('administrative','사본 발급·보관 안내만 분리 · 원문 보존');
 return false
}
const API={classify,line};if(typeof module==='object'&&module.exports)module.exports=API;else G.KicFormText=API
})(globalThis);

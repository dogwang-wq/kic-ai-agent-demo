// GPT-6 Codex · 검토용 원문 이동 색인. 서명된 응답의 복사본에만 근거를 연결한다.
// 발췌 또는 같은 계약명의 후보만으로 실적·기준·적용일·판정·권한을 채우지 않는다.
(function(G){
'use strict';
const normalize=s=>' '+String(s||'').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
const hasName=(s,n)=>!!n&&normalize(n).trim().length>=3&&normalize(s).includes(normalize(n));
const anchored=(s,m)=>Array.from(s.slice(0,m.index)).length;
const count=s=>Array.from(s).length;
const signal=/collateral|guarantors?|future assets|after.acquired|letters? of credit|redemptions?|redeem|maturity date|maturit(?:y|ies) (?:shall|will)|financial advis[eo]r|cash hoarding|springing maturity|담보|보증|신용장|상환|기한|만기|재무\s*자문|보유\s*현금|현금\s*보유/i;
// The label describes only the sentence containing the hit.
function label(m,line){
 const text=Array.from(line).slice(m.begin??m.start,m.finish??m.end).join('');
 if(m.reason==='중요 자산 담보·매각 후 재임대·합병 제한'){
  const secured=/\b(?:indebtedness|debt) secured by|담보부 차입/i.test(text);
  const words=[
   [/\b(?:secured debt|secured indebtedness|encumbrances?|liens?)\b|담보권/i,'담보권 설정'],
   [/\b(?:debt|indebtedness|borrowings?)\b|차입/i,secured?'담보부 차입':'차입'],
   [/\binvestments?\b|투자/i,'투자'],
   [/sale[ -]and[ -]lease[ -]?back|매각\s*후\s*재임대/i,'매각 후 재임대'],
   [/asset sales?|sales? of .{0,52}assets?|자산\s*매각/i,'자산 매각'],
   [/merg(?:e|ers?|ing)|합병/i,'합병'],
   [/transactions? with affiliates|특수관계인\s*거래/i,'특수관계인 거래']
  ].filter(([rx])=>rx.test(text)).map(([,name])=>name);
  return words.length?words.join('·')+' 제한':'계약상 행위 제한과 예외'
 }
 if(m.reason==='재투자 한도·자금 용도'){
  if(/restricted payments|지급\s*제한/i.test(m.text))return '지급 제한';
  if(/restricted distributions|분배\s*제한/i.test(m.text))return '분배 제한';
  if(/use of borrowings/i.test(m.text))return '차입금 사용 목적'
 }
 if(m.reason==='회전대출 한도·차입액·신용장 구분'&&/no outstanding borrowings/i.test(m.text))return '회전대출 차입 잔액';
 return m.reason
}
function* sentences(text){
 let start=0;
 const rx=/[.!?。](?=\s+["“'‘(]?[A-Z가-힣]|\s*$)|\n+/gu;
 for(const p of text.matchAll(rx)){
  const end=p.index+p[0].length;
  if(/(?:\b[A-Z]\.|\b(?:Inc|Ltd|Corp|No|Co|Art|Sec|Mr|Ms)\.)$/.test(text.slice(Math.max(start,end-10),end)))continue;
  yield [text.slice(start,end),start];start=end;
  while(start<text.length&&/\s/.test(text[start]))start++
 }
 if(start<text.length)yield [text.slice(start),start]
}
const rules=[
 ['collateral','추가 담보 제공',/\b(?:add|pledge|include)\s+(?:(?:all|any|its|the|such) ){0,2}(?:future|subsequently acquired|after[- ]acquired|newly acquired) (?:assets?|propert(?:y|ies))\s+(?:(?:to|as|in) (?:the )?collateral|as (?:additional )?security)|(?:future|after[- ]acquired) (?:assets?|property).{0,45}?(?:shall|must|are required to) be (?:pledged|included in the collateral)|(?:장래|향후|신규|추후).{0,22}(?:취득|편입).{0,36}담보.{0,22}(?:제공|추가|편입|의무)/i],
 ['collateral','자회사 보증인 편입',/\b(?:add|include|cause|require)\s+(?:(?:all|any|its|the|such) ){0,2}(?:future|newly (?:acquired|formed)|after[- ]acquired) subsidiar(?:y|ies)\s+(?:as (?:additional )?guarantors?|to (?:become (?:a )?guarantors?|guarantee the (?:notes|obligations)))|(?:future|after[- ]acquired) subsidiaries.{0,45}?(?:shall|must|are required to) (?:become guarantors|guarantee)|(?:장래|향후|신규|추후).{0,26}자회사.{0,30}보증.{0,24}(?:제공|추가|편입|의무)/i],
 ['adjustment','신용장 미결제 잔액',/(?:[$€₩]\s*[\d,.]+\s*(?:million|billion|thousand)?\s+(?:in |of )?(?:(?:stand[- ]?by|commercial) )?letters? of credit outstanding|(?:outstanding (?:(?:stand[- ]?by|commercial) )?letters? of credit|letters? of credit outstanding)(?:\s+under (?:the )?(?:[\w-]+ ){1,9}?)?\s*(?:was|were|totaled|totalled|total of|amounted to|of|equal to)\s*[$€₩]\s*[\d,]+(?:\.\d+)?(?:\s*(?:million|billion|thousand))?(?![.,]\d|\d)|신용장.{0,28}(?:미결제|잔액).{0,30}?[\d,.]+\s*(?:만|억|천)?\s*(?:원|달러|유로))/i],
 ['pricing','신용장 관련 수수료',/(?:issuance of (?:a |the )?letters? of credit|letters? of credit issued).{0,210}?(?:fronting fees?|issuance (?:and administration )?fees?)|신용장.{0,30}(?:발행|발급|개설|관리)\s*수수료/i],
 ['repayment','일부 상환 후 남겨야 할 원금',/(?:at least|not less than|a minimum of)\s*[$€₩]\s*[\d,.]+\s*(?:million|billion|thousand)?.{0,155}?(?:must|shall|will) (?:remain |be )?outstanding(?: and not subject to redemption)?|(?:remain|be) outstanding.{0,55}(?:at least|not less than)\s*[$€₩][\d,.]+(?:\s*(?:million|billion))?|(?:일부|부분)\s*(?:조기\s*)?상환.{0,83}?(?:잔액|잔여\s*원금|미상환).{0,45}?(?:이상|유지|남겨)/i,/(?:redeem|redemption|부분\s*상환|일부\s*상환|일부\s*조기\s*상환)/i],
 ['repayment','조기 상환의 주가·거래일 조건',/(?:last reported sale price|closing price|trading price).{0,115}(?:at least|greater than|exceeds) [\d.,]+%.{0,105}\d+ trading days|(?:주가|종가).{0,42}\d+\s*%.{0,55}거래일/i,/redeem|redemption|상환/i],
 ['repayment','차환·연장에 따른 만기 변경 조건',/(?:maturity date|maturity of).{0,128}?\d+ days (?:prior to|before) .{0,150}?(?:refinanced|extended)(?:.{0,380}?(?:minimum liquidity condition is not satisfied|liquidity requirement is not met))?|springing maturity.{0,160}?(?:prior to|refinanc|extend)|(?:차환|연장).{0,40}?(?:미충족|하지 않|않을).{0,62}?(?:만기|상환일)/i],
 ['other','재무자문사 선임 조건',/(?:must|shall|required? (?:that |to )?|requires (?:that |to )?).{0,58}?(?:appoint|hire|retain|engage) (?:an? )?(?:independent )?financial advis[eo]r|재무\s*자문사.{0,18}(?:선임|지정).{0,20}(?:의무|요건|해야)/i],
 ['incurrence','차입 시 현금 보유 제한',/(?:anti[- ]cash hoarding|cash hoarding restriction).{0,70}?(?:borrowings?|draws?|loans?)|(?:차입|인출)\s*(?:시|직후).{0,36}(?:보유\s*현금|현금\s*보유).{0,24}(?:한도|제한)/i]
];
function find(line,ref){
 if(!line||!signal.test(line))return [];
 const out=[];
 for(const [s,i] of sentences(line)){
  if(!signal.test(s))continue;
  const begin=count(line.slice(0,i)),finish=begin+count(s);
  for(const [kind,reason,rx,condition] of rules){
   const m=rx.exec(s);if(!m||condition&&!condition.test(s))continue;
   if(/(?:not required to|no obligation to|not obligated to|no longer required to|may not|must not|shall not|need not|does not|did not|not to)\s*$/i.test(s.slice(0,m.index)))continue;
   if(kind==='adjustment'&&(/(?:\bno\b|\bwithout\b|미사용|없[는음]).{0,45}$/i.test(s.slice(0,m.index))&& !/^\s*[$€₩]/.test(m[0])||/미사용|가용\s*한도/i.test(m[0])))continue;
   if(kind==='collateral'&&/(?:의무.{0,7}(?:없|면제)|면제(?:했|합|함|된)|제공하지 않|편입하지 않)/.test(s))continue;
   const start=begin+anchored(s,m);
   out.push({kind,reason,ref,begin,finish,start,end:start+count(m[0]),text:m[0],supplement:true})
  }
 }
 return out
}

// When both reviews cite the same explicit clause, quote it as text. Never use a
// different facility's reported value, and never promote the excerpt to a limit.
function quotedThreshold(v,rows){
 if(v.state!=='hold'||!v.reason||v.cap!=null||v.actual!=null||v.margin!=null||v.condition!=='ordinary'||v.unit!=='x'||v.scanOnly||v.alternatives)return;
 if(!v.borrower||!v.facility||[v.borrower,v.facility].some(t=>/^(?:NA|unknown|N\/A)$/i.test(t))||v.scopeChecks?.some(q=>q.kind!=='formula'))return;
 const [a,b]=(v.readings||[]).slice(2);
 if(!a||!b||v.votes?.slice(2).some(n=>n!==1)||a.limit!==b.limit||!v.refs.includes(a.limit)||!rows.has(a.limit)||![a,b].every(x=>x.unit==='x'&&x.op===v.op&&x.basis===v.basis&&x.facility===v.facility&&x.borrower===v.borrower&&x.condition==='ordinary'&&['supported','unresolved'].includes(x.verdict)))return;
 const simple=x=>String(x).replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'');
 if(![a,b].every(x=>/^\d{1,6}(?:\.\d{1,8})?$/.test(x.cap))||simple(a.cap)!==simple(b.cap))return;
 const line=rows.get(a.limit);
 if(!line||/\b(?:19|20)\d\d\b|\b(?:earlier|later|before|after|between|until|ending|ended|lesser|greater of|during|months? ended)\b|변경일|발효일|조건에 따라/i.test(line))return;
 if(/(?:\b(?:except|waiv\w*|historical|former|previous(?:ly)?|prior to|following|conditional|unless|not applicable|terminated|expired|amendment|if|through|thereafter|from|as of|quarter ending)\b|(?:전기|종전|면제|조건부|적용 제외|변경|이전|부터|까지|종료|유예))/i.test(line))return;
 const hits=[...line.matchAll(/(not less than|at least|no less than|not (?:more|greater) than|not (?:to )?exceed|at most)\s+(\d+(?:\.\d+)?)\s*(?::\s*1(?:\.0+)?|to\s+1(?:\.0+)?|[x×])(?!\.\d|[\w%]|\s*%)|(\d+(?:\.\d+)?)\s*배\s*(이상|이하)/gi)];
 if(hits.length!==1||/(?:\b(?:not|never)\s+(?:at least|no less|no more|at most|not)|이상(?:이|은|을)?\s*아니|이하(?:가|는|를)?\s*아니)/i.test(line))return;
 const ratio=/\d+(?:\.\d+)?\s*(?::\s*1(?:\.0+)?|to\s+1(?:\.0+)?|[x×]|배)(?!\.\d|[\w%])/gi;
 if([...line.matchAll(ratio)].length!==1)return;
 const metricText={FIXED_CHARGE:/fixed charges?|고정비/i,INTEREST_COVERAGE:/interest coverage|이자\s*보상/i,TOTAL:/leverage|레버리지/i,NET:/net leverage|순레버리지/i,DEBT_SERVICE:/debt service|원리금/i,CURRENT:/current ratio|유동비율/i};
 if(!metricText[v.basis]?.test(line)||/(?:fixed charges?.{0,140}interest coverage|interest coverage.{0,140}fixed charges?|leverage.{0,140}(?:fixed charges?|interest coverage)|(?:fixed charges?|interest coverage).{0,140}leverage)/i.test(line))return;
 const m=hits[0],op=/^(?:not less|at least|no less|이상)/i.test(m[1]||m[4])?'GE':'LE';
 if(op!==v.op||simple(m[2]||m[3])!==simple(a.cap))return;
 const start=anchored(line,m);
 return {kind:'threshold',reason:'원문에 적힌 '+(op==='GE'?'하한':'상한')+' · 적용 여부 미확인',ref:a.limit,start,end:start+count(m[0]),text:m[0],supplement:true}
}
// The same company may have more than one credit line. Link a possible co-borrower
// only if the named facility and the amendment's month are also present.
function nearbyParty(v,refs,rows){
 if(!v.borrower||!v.facility||[v.borrower,v.facility].some(x=>/^(?:NA|N\/A|unknown)$/i.test(x))||v.alternatives)return [];
 const result=[];
 for(const p of refs||[]){
  if(v.partyRefs?.includes(p.ref)||!hasName(p.text,v.borrower)||!/as (?:the )?borrowers\b|공동\s*차주/i.test(p.text))continue;
  const names=normalize(p.text).split(/ as (?:the )?borrowers | 공동 차주 /)[0];
  if(!hasName(names,v.borrower)||/ as (?:an? |the )?(?:agent|guarantor|lender|trustee|arranger|issuer) | 보증인 | 대주로? /.test(' '+names+' '))continue;
  const stamp=p.text.match(/\b([A-Z][a-z]{2,8})\s+\d\d?,?\s+(20\d\d)\b|((?:20)\d\d)년\s*(\d\d?)월/);
  if(!stamp)continue;
  const month=stamp[1]?stamp[1]+' '+stamp[2]:stamp[3]+'년 '+stamp[4]+'월';
  if(stamp[1]&&!/^(?:January|February|March|April|May|June|July|August|September|October|November|December)$/.test(stamp[1]))continue;
  for(const row of v.refs){
   const n=/^U(\d+)$/.exec(row);if(!n)continue;
   const found=[Number(n[1])-1,Number(n[1]),Number(n[1])+1].map(i=>'U'+i).find(k=>{
    const s=rows.get(k)||'';
    return Array.from(sentences(s)).some(([text])=>{
     if(!hasName(text,v.facility)||!/\bamend(?:ed|ment)\b|개정/i.test(text)||/\b(?:not amended|did not amend|unrelated|superseded)\b|개정하지 않|무관/i.test(text))return false;
     const stamp2=text.match(/\b([A-Z][a-z]{2,8})\s+(\d\d?),?\s+(20\d\d)\b/);
     if(stamp[1]&&stamp2&&normalize(stamp[0])!==normalize(stamp2[0]))return false;
     return normalize(text).includes(normalize(month))||normalize(text).includes(normalize(stamp[0]))
    })
   });
   if(found){result.push({ref:p.ref,amendment:found});break}
  }
 }
 return result.length===1?result:[]
}
function extend(f,rows){
 const c=f.coverage;if(!c||c.contextVersion===1)return;
 const index=new Map(rows.map(row=>[row.id,row.text]));
 const byRef=new Map();
 for(const t of c.other){
  if(!t.ref||!index.has(t.ref))continue;
  const text=index.get(t.ref);
  if(t.details)t.details=t.details.map(m=>{
   const reason=label(m,text);return m.reason===reason?m:{...m,reason,originalReason:m.reason}
  });
  if(!byRef.has(t.ref))byRef.set(t.ref,[]);
  byRef.get(t.ref).push(t)
 }
 for(const [ref,line]of index){
  const hits=find(line,ref);
  if(!hits.length)continue;
  const group=byRef.get(ref)||[];
  for(const x of hits){
   if(group.some(t=>t.details?.some(m=>m.start===x.start&&m.end===x.end)))continue;
   let target=group.find(t=>(t.readAs||t.kind)===x.kind);
   if(!target){
    target={ref,kind:x.kind,facility:'NA',scanOnly:true,contextOnly:true,reviewers:[[],[],[],[]],details:[]};
    group.push(target);c.other.push(target)
   }
   (target.details||=[]).push(x)
  }
 }
 for(const v of f.facilities||[]){
  const bound=quotedThreshold(v,index);
  if(bound)v.quotedThreshold=bound;
  const parties=nearbyParty(v,c.parties,index).filter(p=>!(f.facilities||[]).some(x=>x!==v&&x.facility!==v.facility&&nearbyParty(x,c.parties,index).some(q=>q.ref===p.ref)));
  if(parties.length)v.possibleParties=parties
 }
 c.contextVersion=1
}
G.KicCitationContext={extend,find,label,quotedThreshold,nearbyParty}
})(window);

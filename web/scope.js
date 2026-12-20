// GPT-6 Codex · 직접 입력과 문서함에서 공통으로 쓰는 대조 범위
(function(G){
'use strict';
const clean=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ');
const key=(line,pattern)=>clean(line).match(pattern)?.[1].trim();
const fields={
 contract:/^(?:계약\s*(?:번호|ID)|약정\s*(?:번호|ID)|facility\s*(?:ID|number|no\.?)|loan\s*(?:ID|number|no\.?)|contract\s*(?:ID|number|no\.?))(?:\s*[:=#]\s*|\s+)(.+)$/iu,
 metric:/^(?:재무\s*지표|지표(?:명)?|metric)(?:\s*[:=]\s*|\s+)(.+)$/iu
};
function identity(lines){
 const out={};
 for(const [field,rx] of Object.entries(fields)){
  const parts=lines.flatMap(t=>clean(t).split(/[|;,]/));
  const values=[...new Set(parts.map(t=>key(t,rx)).filter(Boolean))];
  const tag=field==='contract'?/(?:계약|약정)\s*(?:번호|ID)|(?:facility|loan|contract)\s*(?:id|number|no\.?)\b/iu:/(?:^|\s)(?:재무\s*지표|지표명?|metric)\s*[:=]/iu;
  if(parts.some(t=>tag.test(t)&&(!key(t,rx)||tag.test(key(t,rx)))))throw Error('계약 번호 또는 지표를 한 줄씩 구분해 주세요.');
  const label=field==='contract'?'계약 번호':'지표';
  if(values.length>1||values.some(v=>v.length>72||/[|<>;,]/.test(v)))throw Error(label+'가 여러 개이거나 구분되지 않습니다. 계약과 지표별로 나눠 주세요.');
  out[field]=values[0]||''
 }
 return out
}
function conflict(files){
 const ids=[];
 try{for(const rows of files.values())ids.push(identity(rows))}
 catch(e){return e.message}
 if(new Set(ids.map(x=>x.contract)).size>1)return '자료의 계약 번호가 다르거나 빠졌습니다. 같은 계약의 보고 비율과 한도만 연결하세요.';
 if(new Set(ids.map(x=>x.metric)).size>1)return '자료의 지표가 다르거나 빠졌습니다. 같은 지표의 보고 비율과 한도만 연결하세요.';
 return ''
}
const uncertain=/(?:만료|실효|기한\s*(?:경과|종료)|유효\s*기간\s*(?:경과|종료)|적용\s*(?:종료|중단|취소)|효력\s*미확인|발효되지|효력[이가]?\s*있지\s*않|사실이\s*아|맞지\s*않|확인할\s*수\s*없|효력\s*(?:이\s*)?(?:없|상실|종료|정지|미발생|전|발생\s*전)|유효하지|미적용|적용\s*(?:대상\s*)?(?:안|제외|전|되지|불가)|철회|취소|폐기|폐지|해지|무효|정지됨|확인\s*(?:불가|안\s*됨)|미발효|아닙|아니(?:다|라|며|었|에요)|아님|잘못된|전기(?:말)?(?:\s|$|[),])|차기|직전\s*분기|전년|다음\s*(?:달|분기|연도|해)|향후|이전\s*분기|종전|과거|예정|가정치|추정치|전망치|적용\s*예상|\b(?:expired|never effective|inactive|invalidated|not in use|not applicable|not the (?:limit|ceiling)|does not apply|not (?:the )?current|not binding|expires?|expiry|rescinded|withdrawn|revoked|repealed|invalid|obsolete|superseded|terminated|cancelled|canceled|void|no longer|not (?:yet )?(?:valid|in (?:force|effect)|effective|applicable|current)|next (?:quarter|year|month)|prior (?:period|quarter|year)|previous (?:quarter|year|period)|proposed|tentative|future|forecast|estimate[ds]?|draft)\b)/iu;
function stale(lines){
 const t=clean(lines.join('\n'));
 if(!/(한도|상한|비율|약정|limit|ratio|ceiling|maximum|covenant)/i.test(t))return false;
 return uncertain.test(t)||/(?:\d{1,2}월\s*(?:말)?부터|\d{1,2}월\s*이후|분기부터|분기\s*이후|effective (?:from|after|as of)|valid (?:until|through)|applicable (?:after|from))/iu.test(t)
}
const api={identity,conflict,stale};
if(typeof module==='object'&&module.exports)module.exports=api;else G.KicScope=api
})(globalThis);

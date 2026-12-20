// GPT-6 Codex · 같은 지표의 회신 기한과 영문 요청서를 대조한다. 승인 이력이나 근거는 바꾸지 않는다.
(function(g){
'use strict';
// A statement date, a signature date and a response date can appear in one letter.
const calendar=/\b(?:\d{4}[-./]\s*\d{1,2}[-./]\s*\d{1,2}|\d{1,2}[-./]\d{1,2}[-./](?:\d{4}|\d{2})|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?(?:\s+\d{4})?)\b|(?:\d{4}년\s*)?\d{1,2}월\s*\d{1,2}일/ig;
const iso=/^\d{4}-\d\d-\d\d$/;
const normalize=s=>s.normalize('NFKC').replace(/[\u200B-\u200F\uFEFF]/g,'').replace(/\s+/g,' ').trim();
const datesIn=s=>normalize(s).match(calendar)||[];
// Only unambiguous year-first forms are equivalent to the selected calendar day.
function isoDay70(value){
 if(!value)return '';
 const parts=value.match(/^(\d{4})(?:년\s*|[-./]\s*)(\d{1,2})(?:월\s*|[-./]\s*)(\d{1,2})일?$/);
 return parts?[parts[1],parts[2].padStart(2,'0'),parts[3].padStart(2,'0')].join('-'):value
}
const replyTag70=/\b(?:(?:reply|respond|response|return|submit|submission|send|deliver|delivery|answer|revert)\s+(?:(?:requested|due|needed|required)\s+)?(?:by|before|on|due|deadline|no later than|on or before|not later than)|(?:reply|response|submission|answer)\s+(?:requested|needed|required)(?=\s*(?::|[-–—]|\d{4}))|deadline|due date|due(?=\s*:))\b|(?:회신|답신|제출|답변|응답|송부)\s*(?:기한|희망일|마감|시한|요청일|(?:요청|요망)?(?=\s*[:：]?\s*(?:\d{4}[-./년]|\d{1,2}월).{1,26}(?:까지|이내)))|(?:까지|이내).{0,14}(?:회신|답신|제출|답변|응답|송부)/gi;

const generated=/^Please (?:respond by \d{4}-\d\d-\d\d(?: and identify any applicable amendments or waivers)?|confirm when (?:these materials|the supporting documents) will be available)\.$/;
function dueLine(line){
 const s=normalize(line);
 if(generated.test(s))return true;
 const marked=s.replace(calendar,'@');
 const request=/\b(?:reply|response|respond|send|submit|submission|deliver|return|forward|receive|provide|reach us|requested|we expect|remit)\b/i.test(s);
 // 문서의 기준일·상환일을 요청에 대한 답변일로 간주하지 않는다.
 if(!request&&(/\b(?:was|were|had been|settled|repaid|already received|paid)\b.*@/i.test(marked)||
  /\b(?:loans?|principal|interest|debt|bonds?|repayment|instalments?|installments?|lease|facility|payment|notes?)\b.{0,52}\b(?:due|matures?|maturity)\b/i.test(s)))return false;
 if(!/\b(?:reply|response|respond|submit|send|return|deliver|due by|deadline for (?:your|the response))\b/i.test(s)&&
  /\b(?:granted|prepared|issued|signed|dated|executed|entered into|reported|filed|occurred|in effect)\s+(?:before|on or before|by|until)\s+@/i.test(marked))return false;
 if(s.match(replyTag70))return true;
 if(/(?:회신|답신|응답|제출|송부|답변|발송|보내|부탁|전달)/.test(s)){
  if(/@.{0,22}(?:까지|이전|이내|주세요|부탁)|(?:회신|응답|답변|제출|송부|발송)(?:일|은|는|을|를|해|기한|시한)?\s*(?:늦어도|희망일)?\s*@|(?:오늘|내일|모레|이번 주|다음 주|요일|말일).{0,20}까지/.test(marked))return true
 }
 if(request&&/\b(?:on|by|before|until|due|no later than)\s+(?:@|the \d{1,2}(?:st|nd|rd|th)? of|the end of|the close of business|next |this )|\b(?:within|in)\s+(?:a|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|thirty|\d+)\s+(?:calendar |business |working )?(?:hours?|days?|weeks?)\b|\b(?:tomorrow|today|tonight)\b/i.test(marked))return true;
 if(/^(?:subject|re|fw)\s*[:—]/i.test(s)&&!/\b(?:reply by|respond by|deadline|due)\b|기한|마감/i.test(s))return false;
 if(/\b(?:deadline|due\s+(?:date|by|on)|reply by|respond by|response by|no later than|on or before|at the latest|confirm when\b.{0,100}\bavailable)\b/i.test(s))return true;
 if(/(?:회신|응답|제출|송부|답변|전달|발송)\s*(?:일자|기한|시한|마감)|마감(?:일|기한)|(?:까지|이전|이내).{0,55}(?:회신|응답|제출|송부|답변|전달|발송)/.test(s))return true;
 const action=/\b(?:respond|reply|revert|deliver|provide|send|return|submit|share|supply|receive|forward|expect|request|response|answer|submission|materials?|documents?|certificate|delivery|confirmation)\b|회신|제출|전달|답변|응답|송부|요청/i.test(s);
 const stamped=marked;
 if(/@.{0,28}(?:까지|마감|이내)|\b(?:by|until|before|due)\s+(?:(?:the )?(?:close of business|COB|EOD|end of day|end of business|[0-9: ]+(?:am|pm)?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)[ ,]*(?:on |of )?){0,2}@/i.test(stamped))return true;
 if(!action)return false;
 return /\b(?:within|by|before|until)\s+(?:(?:the|next|this|end of|close of|noon|EOD|COB)\s+)*(?:\d+|today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month)\b|\b(?:requested|due|expected|respond|submit|deliver|reply)\s+(?:on|for|at|as of)\s+@|(?:까지|기한|이내)|@.{0,16}(?:회신|송부|제출|답변)/i.test(stamped);
}
const valid=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const rows=t=>String(t||'').split(/\r\n?|\n|\u2028|\u2029/);
const expected=t=>rows(t).map(v=>v.trim()).find(v=>generated.test(v))||'';
const entry=(row,v)=>row?.book?.practice61?.[v?.id];
function get(row,v){
 return v.noDue58?'':v.due||entry(row,v)?.due||''
}
function sync(target,v){
 if(v&&(v.due||v.noDue58))target.due=v.noDue58?'':v.due;
 return target
}
// A date change must never turn a stale request into an approved one.
function sameTerms(base,next){
 const before=expected(base),after=expected(next);
 return !!(before&&after&&base.replace(before,after)===next)
}
function rewrite(text,base,next){
 const before=expected(base),after=expected(next);
 if(!before||!after||before===after||base.replace(before,after)!==next)return null;
 const lines=rows(text),hits=lines.filter(t=>t.trim()===before);
 if(hits.length!==1||issue(text,before))return null;
 return lines.map(t=>t.trim()===before?t.replace(before,after):t).join('\n')
}
function write(row,v,date,make){
 if(date&&!valid(date))throw Error('회신 기한을 확인하세요.');
 v.due=date;v.noDue58=!date;
 const plan=entry(row,v);
 if(plan)sync(plan,v);
 const auto=make(row,v);
 if(v.edited||v.draft){
  const moved=rewrite(v.draft,v.basedOn,auto);
  if(moved!==null)v.draft=moved;
  if(sameTerms(v.basedOn,auto))v.basedOn=auto
 }
 return auto
}
// Subject may also contain the measurement date. Only explicit reply/deadline labels count here.
function subjectIssue(text,auto){
 const goal=expected(auto),headline=normalize(text||'');
 if(!goal||!headline)return null;
 const when=datesIn(goal)[0]||'';
 for(const hit of headline.matchAll(replyTag70)){
  const left=headline.slice(0,hit.index),right=headline.slice(hit.index+hit[0].length);
  const preceding=datesIn(left).at(-1);
  const prior=preceding&&left.trimEnd().endsWith(preceding)?preceding:'';
  const near=/(?:까지|이내)/.test(hit[0])?preceding:datesIn(right)[0]||prior;
  if(!when||!near||isoDay70(near)!==when)return {message:'메일 제목의 회신 기한과 문안이 다릅니다. 제목에서 기한을 지우거나 '+(when?when+'로 맞추세요.':'기한을 먼저 지정하세요.'),goal}
 }
 return null
}
function issue(text,auto){
 const goal=expected(auto);
 if(!goal)return null;
 const date=datesIn(goal)[0]||'';
 const lines=rows(text);
 const header=/^\s*(?:\[Simulation\]\s*)?Subject\s*[:—-]/i.test(lines[0]);
 if(header){
  const mismatch=subjectIssue(lines[0],goal);
  if(mismatch)return mismatch;
 }
 const found=lines.map((s,i)=>({s:s.trim(),i})).filter(x=>(!header||x.i!==0)&&dueLine(x.s));
 // 문장 중간에 줄을 바꿔도 새로운 기한 문구가 사라지지 않게 한다.
 for(let i=0;i+1<lines.length;i++){
  if(!/(?:\b(?:by|before|within|on|until|than|deadline|reply|respond|following day)|회신|제출|송부|기한|마감|까지)[:：]?\s*$/i.test(lines[i]))continue;
  const pair=lines[i].trim()+' '+lines[i+1].trim();
  if(!dueLine(lines[i])&&!dueLine(lines[i+1])&&dueLine(pair))found.push({s:pair,i,wrapped:true})
 }
 const field=date||'미지정';
 const exact=found.filter(x=>x.s===goal);
 const candidates=found;
 if(exact.length===1&&found.length===1)return null;
 const row=candidates[0],dates=candidates.flatMap(x=>datesIn(x.s));
 if(candidates.length===1&&dates.length===1&&isoDay70(dates[0])===date&&valid(date))return null;
 const typed=dates.filter(d=>d!==date).join(', ')||(dates.length?dates.join(', '):'날짜 확인 필요');
 const explain=!found.length?'문안에서 회신 기한 문장을 찾지 못했습니다.':candidates.length>1?'기한 문장이 여러 개입니다. 사용할 문장 하나만 남겨 주세요.':'문안의 기한을 확인하세요.';
 const message='회신 기한 '+field+' · 문안 '+typed+'. '+explain;
 let replacement='',label='';
 if(candidates.length===1&&!row.wrapped&&generated.test(row.s)){
  replacement=lines.map((s,i)=>i===row.i?s.replace(row.s,goal):s).join('\n');label='기한 문장 맞추기'
 }else if(candidates.length===1&&dates.length===1&&date&&!row.wrapped&&iso.test(dates[0])&&row.s.includes(dates[0])){
  replacement=lines.map((s,i)=>i===row.i?s.replace(dates[0],date):s).join('\n');label='문안 날짜를 '+date+'로 변경'
 }else if(!candidates.length&&!(text||'').includes(goal)){
  replacement=String(text||'').trimEnd()+'\n'+goal;label='기한 문장 넣기'
 }
 return {message,goal,replacement,label}
}
const handlers=new WeakMap();
function bind(field,source,extra,subject=false){
 if(!field)return;
 handlers.set(field,{source,extra,subject});show(field)
}
const spec=field=>handlers.get(field)||{source:field?.dataset?.dueLine||''};
const reference=field=>{const {source}=spec(field);return expected(typeof source==='function'?source():source)};
function show(field,focus=false,transfer=false){
 if(!field)return false;
 const {extra,subject}=spec(field);
 const mismatch=(subject?subjectIssue:issue)(field.value,reference(field));
 const other=!mismatch&&transfer&&extra?.(transfer);
 let alert=field.parentElement?.querySelector('[data-due-warning="'+field.id+'"]');
 if(!other&&!mismatch){
  if(alert){alert.hidden=true;alert.replaceChildren()}
  field.removeAttribute('aria-invalid');return true
 }
 if(!alert){
  alert=document.createElement('div');alert.dataset.dueWarning=field.id;alert.className='due70-warning';alert.setAttribute('role','status');
  field.after(alert)
 }
 const msg=document.createElement('span');
 msg.textContent=other||mismatch.message;
 alert.replaceChildren(msg);alert.hidden=false;field.setAttribute('aria-invalid','true');
 if(!other&&mismatch.replacement&&field.value.trim()&&mismatch.replacement.length<=(field.maxLength>0?field.maxLength:Infinity)){
  const action=document.createElement('button');
  action.type='button';action.textContent=mismatch.label;
  action.onclick=()=>{
   const current=issue(field.value,reference(field));
   if(!current||current.replacement!==mismatch.replacement)return show(field,true);
   field.value=current.replacement;field.dispatchEvent(new Event('input',{bubbles:true}));field.focus();show(field)
  };
  alert.append(action)
 }else if(!other){
  if(!subject){const hint=document.createElement('small');hint.textContent='기한 문장 예시　'+mismatch.goal;alert.append(hint)}
 }
 if(focus)alert.scrollIntoView({block:'nearest'});
 return false
}
if(typeof document!=='undefined')document.addEventListener('input',event=>{
 const field=event.target;if(handlers.has(field)||field.dataset?.dueLine)show(field)
});
const api={expected,subjectIssue,sameTerms,get,sync,write,rewrite,issue,reference,bind,check:(field,transfer=false)=>show(field,true,transfer)};
g.KicDue=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api
})(globalThis);

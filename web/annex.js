// GPT-6 Codex · 채무별 회신 검증. 실제 계약과 운용역이 설정하는 요청 범위를 분리한다.
(function(g){
'use strict';
const valid=s=>g.KicGate.day(s),today=()=>g.KicGate.today();
const rowfmt='회사 | 접수번호 | 기준일 | 채무번호 | 통화 | 잔액 | 만기일 | 최종 상환일';
const amt=s=>/^[1-9]\d{0,14}$/.test(s),code=s=>/^[a-z0-9_-]{1,30}$/i.test(s);
function split(raw){
 if(!raw||raw.length>26000)throw Error('자료는 1자부터 26,000자까지 넣을 수 있어요.');
 const rows=raw.trim().replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());
 if(!rows.length||rows.length>80)throw Error('채무 내역을 1건에서 80건까지 넣어 주세요.');
 return rows.map(s=>s.split(s.includes('|')?'|':s.includes('\t')?'\t':',').map(t=>t.trim()))
}
function inventory(s){
 const out=new Map();
 for(const t of split(s)){
  const [id,cur,value]=t;
  if(t.length!==3||!code(id)||!/^[A-Z]{3}$/.test(cur)||!amt(value)||out.has(id.toUpperCase()))throw Error('채무번호를 중복 없이 적고 영문 통화 코드와 자연수 잔액을 넣어 주세요.');
  out.set(id.toUpperCase(),{id,cur,value})
 }
 return out
}
function assess(z,raw,received){
 const fail=why=>({ok:false,why,rows:[]}),found=new Map(),expect=inventory(z.base);
 if(!valid(received)||received<z.at||received>z.cutoff||received>today())return fail('회신 수신일이 기준일에서 자료 확인일 사이에 있지 않아요.');
 let lines;
 try{lines=split(raw)}catch(err){return fail(err.message)}
 for(const [i,t] of lines.entries()){
  const [co,ref,period,id,cur,value,due,paid]=t,at=(i+1)+'행 · ';
  if(t.length!==8)return fail(at+'여덟 칸을 모두 채워 주세요.');
  if(co!==z.doc.issuer||ref!==z.doc.accession||period!==z.at)return fail(at+'회사, 계약 또는 기준일이 이번 요청과 달라요.');
  const k=id.toUpperCase(),row=expect.get(k);
  if(!row||id!==row.id||found.has(k))return fail(at+'채무번호가 맞지 않거나 중복됐어요.');
  if(cur!==row.cur||value!==row.value)return fail(at+'원장과 통화 또는 잔액이 달라요.');
  if(!valid(due)||!valid(paid)||due<=period||paid<=period||paid>due)return fail(at+'만기와 상환일을 다시 대조하세요. 기준일 이후, 만기 이내의 상환 일정만 비교해요.');
  found.set(k,{...row,due,paid,line:i+1})
 }
 const missing=[...expect.keys()].filter(k=>!found.has(k));
 if(missing.length)return fail('일정이 빠졌어요. 채무번호 '+missing.join(', '));
 const rows=[...found.values()].sort((a,b)=>a.paid.localeCompare(b.paid));
 return {ok:true,why:rows.length+'건의 잔액·통화·일정을 대조했어요. 가장 이른 상환은 '+rows[0].id+' · '+rows[0].paid+'예요.',rows}
}
function build({e,btn,tip,text,group,line,pill,field,headline,safeLink,api,download,render,popup,toast,fieldValue:F}){
 let z;const cache=new Map();
 const read=id=>document.getElementById('pr-'+id);
 const cap=()=>z.demo?'[가정] 공동투자 제안 · 채무원장 · 회신':'운용역이 지정한 대조 범위';
 const label=()=>z.result?.ok?'일정 대조 · 원문 확인 필요':'차환 일정 보류';
 const value=()=>z.result?.why||'상환 일정표가 없어 채무별 만기와 상환일을 비교할 수 없어요.';
 const marked=()=>z.demo?'[가정] ':'';
 const log=(title,why)=>z.events.unshift({title,why,when:new Date().toISOString()});
 const brief=()=>[cap(),z.doc.issuer+' · '+z.doc.accession+' · '+z.at,z.source,z.quote,label(),value(),'차환 실행과 준수 여부는 미확정이에요. 최근 서명된 준수확인서와 산출표가 필요해요.'].join('\n');
 function original(){
  const a=z.doc.groups.filter(x=>['terms','roll'].includes(x.id));
  const c=z.doc.clause;
  const rows=a.map(x=>({title:x.title+(z.doc.id==='CW'?(x.id==='terms'?' · 3억 3,500만 달러':' · 계약 종결일로부터 364일'):''),raw:x.matches[0]?.text,where:x.matches[0]?.line,end:x.matches[0]?.end}));
  rows.push({title:'재무약정 기준 · '+c.limit+c.unit+' '+(c.direction==='LE'?'이하':'이상'),raw:c.quote,where:c.first,end:c.last});
  if(z.ref)rows.push({title:'채무 목록의 범위',...z.ref});
  return rows
 }
 async function start(pre,demo){
  if(!demo&&(!pre.doc||!pre.doc.clause||pre.omitted))throw Error('먼저 검토할 계약과 한도 조항을 복원해 주세요.');
  const doc=demo?await api('contract',{id:'CW',cutoff:'2022-02-28',omitted:false}):pre.doc;
  const cutoff=demo?'2022-02-28':pre.cutoff;
  const key=[demo?'sample':'entry',doc.hash,cutoff].join('|');
  if(cache.has(key)){z=cache.get(key);return render('annex')}
  const x={key,doc,cutoff,demo,events:[],due:demo?'2022-03-07':g.KicWork.dateAdd(cutoff,7),at:demo?'2021-12-31':'',recipient:'Investment Manager',sender:'Portfolio Manager',raw:'',received:cutoff,base:demo?'A-01 | USD | 18000000\nB-02 | USD | 36000000':'',source:demo?'공동투자 제안서 C-1 제2조':'',quote:demo?'채무별 만기·잔액·상환 일정은 별표 A를 따른다.':'',ready:demo};
  if(doc.id==='CW'){
   const d=await api('search',{id:doc.id,cutoff,pos:1025,count:2});
   const raw=d.rows.map(x=>x.text).join(' ');
   if(!raw.includes('Schedule 7.02(a)')||d.hash!==doc.hash)throw Error('원문 위치를 다시 확인하세요.');
   x.ref={raw,where:1025,end:1026}
  }
  if(!demo){
   const files=pre.files.filter(a=>a.received<=cutoff);
   if(pre.memo&&pre.received<=cutoff)files.push({file:'안건 초안',lines:pre.memo.split('\n'),received:pre.received});
   for(const f of files){
    const i=f.lines.findIndex(t=>/별표|schedule|annex/i.test(t)&&/상환|만기|repay|maturit/i.test(t));
    if(i!==-1){x.quote=f.lines[i].slice(0,500);x.source=f.file+' '+(i+1)+'행 · '+f.received;break}
   }
  }
  z=x;cache.set(key,x);
  if(demo)log('차환 일정 판단 보류',value());
  render('annex')
 }
 function configure(){
  return group('대조할 채무 지정',tip('안건이나 부속 약정에서 상환 일정을 가리키는 문장을 선택하세요. 첨부에서 찾은 문구는 직접 확인해 주세요.')+
  field('ax-source','확인한 문서와 조항 또는 행 번호',z.source,'text','maxlength="180"')+
  `<label>채무별 상환 일정표를 요구하는 원문<textarea id="pr-ax-quote" rows="3" maxlength="500">${e(z.quote)}</textarea></label>`+
  field('ax-date','채무 기준일',z.at,'date','max="'+z.cutoff+'"')+
  `<label>원장과 대조할 채무 · 번호 | 통화 | 잔액(단위 금액)<textarea id="pr-ax-base" rows="4" maxlength="12000" placeholder="한 줄에 채무 한 건씩 넣어 주세요.">${e(z.base)}</textarea></label>`+
  btn('ax-create','누락 항목과 요청서 확인','primary'))
 }
 function facts(){
  const rows=original();
  return group('계약에서 확인한 범위',text(z.doc.issuer+' · '+z.doc.filed+' 제출')+
   rows.map((x,i)=>`<details class="ax61-quote"><summary>${e(x.title)} <small>${x.where}–${x.end}행</small></summary>${text(x.raw)}${btn('ax-look','앞뒤 문장 보기 ↗','flat',x.where)}</details>`).join('')+
   (z.ref?text('만기가 영업일이 아니면 직전 영업일로 당겨요. 7.02(a)는 기존 프로젝트 채무 목록을 가리켜요. 채무별 상환 일정은 공동투자 자료로 따로 요청해요.'):'')+
   safeLink(z.doc.url,'공시 원문 · '+z.doc.accession),pill('SEC 공개 계약'))
 }
 function autoLetter(){
  const o=original();
  return [(z.demo?'[Simulation] ':'')+'Subject: '+z.doc.issuer+' | Co-investment diligence | '+z.at,'','Dear '+z.recipient+',','',
  'We reviewed the facility amount (lines '+o[0].where+'–'+o[0].end+'), the maturity provision (lines '+o[1].where+'–'+o[1].end+') and the financial covenant ('+z.doc.item+') in the agreement filed on '+z.doc.filed+' (SEC '+z.doc.accession+').',
  ...(z.result?.ok?['The submitted schedule now reconciles to the listed debt balances. Refinancing remains unconfirmed.']:['Please send the debt-by-debt repayment schedule referenced in '+(z.demo?'the co-investment proposal C-1, Section 2, Annex A':z.source)+', including outstanding principal, currency, maturity and the final repayment date as of '+z.at+'. We need it to assess refinancing dates.']),
  'Please also send the latest signed quarterly compliance certificate and supporting calculations for the period ended '+z.at+' to verify the covenant.','',
  'Please respond by '+z.due+'.','Regards,',z.sender,'Prepared on '+z.cutoff].join('\n')
 }
 function paper(){
  const base=autoLetter();
  return z.edit?.base===base?z.edit.text:base
 }
 function report(){
  return ['GPT-6 Codex · 공동투자 검토 기록 · 미발송',brief(),'',z.doc.url,'확인일 '+z.cutoff+' · 제출일 '+z.doc.filed+' · SHA-256 '+z.doc.hash,
   ...original().map(x=>x.title+' '+x.where+'–'+x.end+'행\n'+x.raw),'',marked()+'대조 기준\n'+z.base,
   ...(z.result?.ok?[marked()+'수신 자료 · '+z.received,...z.result.rows.map(x=>[x.line+'행',x.id,x.cur,x.value,x.due,x.paid].join(' | '))]:[]),
   '','변경 이력',...z.events.map(x=>x.when+' · '+x.title+' · '+x.why),'','자료 요구서 초안 · 미발송',paper(),
   ...(z.edit&&z.edit.base!==autoLetter()?['이전 수정본 · 현재 요청에 사용하지 않음',z.edit.text]:[])].join('\n')
 }


 function draw(){
  const ok=z.result?.ok;
  const hero=headline(z.demo?'발전회사 공동투자 제안':'채무별 상환 일정 대조',cap()+'　/　자료 확인일 '+z.cutoff,btn('nav','검토하던 안건으로','soft','before'));
  const intro=z.demo?tip('[가정] 미국 발전회사 지분 인수에 함께 투자하자는 사모펀드의 제안이에요. 계약 본문은 실제 공시예요. 제안서와 채무 잔액, 회신은 체험용으로 만들었어요.'):'';
  if(!z.ready)return hero+`<div class="pr-grid pr-work"><div>${configure()}</div><div>${facts()}</div></div>`;
  const n=inventory(z.base).size;
  return hero+intro+`<div class="ax61-progress" aria-label="검토 경과">
  <div><small>계약 원문　/　그대로 유지</small><strong>약정액 · 만기 · 기준 확인</strong></div>
  <div class="${ok?'ok':'wait'}"><small>채무 ${n}건　/　${ok?'잔액과 상환일 일치':'일정표 필요'}</small><strong>${e(label())}</strong></div>
  <div class="wait"><small>준수 여부　/　계속 보류</small><strong>서명된 확인서 필요</strong></div></div>
  <div class="pr-grid pr-work"><div>
  ${group(z.result?'회신으로 달라진 판단':'먼저 필요한 자료',text(value())+(ok?
  `<div class="ax61-rows">${z.result.rows.map(r=>`<div><b>${e(r.id)}　${r.cur} ${Number(r.value).toLocaleString('en-US')}</b><small>${r.line}행　/　만기 ${r.due}　/　상환 ${r.paid}</small></div>`).join('')}</div>`:'')+
  text('상환일이 확인돼도 실제 차환 약정과 준수 여부는 따로 확인해야 해요.')+
  `<div class="pr-controls">${btn('ax-request',ok?'남은 자료 요청서':'영문 요청서 다듬기',ok?'soft':'primary')}${btn('ax-reply',ok?'추가 회신 대조':'상환 일정 대조',ok?'primary':'soft')}${ok?btn('ax-reset','회신 제외','flat'):''}</div>`,pill(ok?'일정표 대조':'자료 보완 필요',ok?'':'amber'))}
  ${group('일정표가 필요한 이유',text(z.source)+`<blockquote>${e(z.quote)}</blockquote><details class="ax61-quote"><summary>${e(marked())}대조할 채무 ${n}건</summary><pre>${e(z.base)}</pre></details>`+(!z.demo?btn('ax-new','대조 기준 다시 입력','flat'):''))}
  ${group('보류와 재검토 기록',z.events.map(x=>`<div class="pr-note"><small>${e(x.when.replace('T',' ').slice(0,19))} UTC · ${e(x.title)}</small>${text(x.why)}</div>`).join(''))}
  </div><div>${facts()}
  ${group('운용역이 확인할 자료',text('근거표와 보류 이력, 최신 요청서 초안을 한 파일에 담아요. 이 탭을 닫기 전에 저장해 주세요.')+
  btn('ax-report','근거표와 초안 저장 ↓','primary')+text('자동 발송하지 않아요. 이 대조는 수습 실적에 들어가지 않아요.'))}</div></div>`
 }
 function letter(){
  popup('자료 요구서 · 미발송',tip(cap()+' · '+label())+text(z.result?.ok?'이미 대조한 일정은 다시 요구하지 않아요.':'채무별 상환 일정과 최근 분기 준수확인서·산출표를 함께 요청해요.')+
   `<div class="pr-fields">${field('ax-to','받는 사람',z.recipient,'text','maxlength="80"')}${field('ax-from','보내는 운용역',z.sender,'text','maxlength="80"')}</div>`+
   field('ax-due','회신 기한',z.due,'date')+
   btn('ax-plan','수신인·기한 반영','soft')+
   `<label>영문 초안<textarea id="pr-ax-letter" lang="en" maxlength="10000" rows="12">${e(paper())}</textarea></label>`+
   (z.edit&&z.edit.base!==autoLetter()?`<details><summary>요청 범위 변경 전 문안</summary><pre>${e(z.edit.text)}</pre></details>`:'')+
   `<div class="pr-controls">${btn('ax-edit','문안 보관','primary')}${window.KicMail?.button('pr-ax-letter')||''}${btn('ax-txt','TXT 저장 ↓','soft')}</div>`)
  g.KicDue.bind(document.getElementById('pr-ax-letter'),autoLetter,()=>F('ax-due')!==z.due||F('ax-to')!==z.recipient||F('ax-from')!==z.sender?'수신인과 회신 기한을 먼저 반영하세요.':'')
 }
 function reply(){
  popup('채무별 상환 일정 대조',tip('차환 일정만 다시 봐요. 계약에서 읽은 약정액·만기·기준과 준수확인서 보류는 유지해요.')+
   text(z.doc.issuer+' | '+z.doc.accession+' | '+z.at)+
   `<small>${rowfmt}</small>`+text('제목 행은 빼고, 각 채무의 마지막 상환일을 한 줄씩 넣어 주세요. 구분 기호는 | 또는 탭, 쉼표예요. 잔액은 통화 단위의 정수로 적어 주세요.')+
   field('ax-received','받은 날',z.received,'date','max="'+z.cutoff+'"')+
   `<label class="pr-files">UTF-8 파일 불러오기<input id="pr-ax-file" type="file" accept=".txt,.csv,.tsv"></label><label>상환 일정표<textarea rows="7" id="pr-ax-raw" maxlength="26000">${e(z.raw)}</textarea></label><div class="pr-controls">${z.demo?btn('ax-sample','가정한 회신 넣기','soft'):''}${btn('ax-compare','보류한 일정 재검토','primary')}</div>`+text('이 탭에서 원장과 대조해요. 파일을 AI나 외부로 보내지 않아요.'))
 }
 async function file(input){
  const f=input.files[0];if(!f)return;
  if(f.size>100000||!/\.(txt|csv|tsv)$/i.test(f.name))throw Error('100KB 이하의 텍스트 파일을 선택하세요.');
  const t=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
  if(t.length>26000||t.includes('\u0000'))throw Error('텍스트 길이 또는 파일 형식을 확인하세요.');
  if(input.isConnected)read('ax-raw').value=t
 }
 async function act(a,key){
  if(a==='ax-create'){
   const quote=F('ax-quote'),source=F('ax-source'),at=F('ax-date'),base=F('ax-base');
   if(!source||!/(별표|schedule|annex|부속)/i.test(quote)||!/(상환|만기|repay|maturit)/i.test(quote))throw Error('일정표를 가리키는 문장과 원문 위치를 확인하세요.');
   if(!valid(at)||at>z.cutoff)throw Error('기준일과 자료 확인일을 대조하세요.');
   inventory(base);Object.assign(z,{at,base,source,quote,ready:true,result:null,raw:''});
   log('차환 일정 판단 보류',value());return render('annex')
  }
  if(a==='ax-new'){z.ready=false;z.result=null;z.edit=null;log('대조 기준 변경','이전 회신은 새 기준에서 사용하지 않아요.');return render('annex')}
  if(a==='ax-look'){
   const x=await api('search',{id:z.doc.id,cutoff:z.cutoff,pos:Math.max(1,+key-2),query:'',count:12});
   if(x.hash!==z.doc.hash)throw Error('원문이 달라졌어요. 다시 확인해 주세요.');
   return popup(z.doc.issuer+' · '+z.doc.filed,x.rows.map(r=>line(r.line+'행',e(r.text))).join(''))
  }
  if(a==='ax-request')return letter();
  if(a==='ax-plan'){
   const due=F('ax-due'),recipient=F('ax-to'),sender=F('ax-from');
   if(!recipient||!sender||!valid(due)||due<z.cutoff)throw Error('수신인, 발신인과 자료 확인일 이후의 기한을 확인하세요.');
   if(F('ax-letter')!==paper())throw Error('바꾼 문안을 먼저 보관하세요. 수신인과 기한을 바꾸면 새 초안과 비교할 수 있어요.');
   const current=paper(),base=autoLetter();
   Object.assign(z,{due,recipient,sender});
   const next=autoLetter(),moved=g.KicDue.rewrite(current,base,next);
   if(moved!==null&&z.edit&&z.edit.base===base)z.edit={text:moved,base:next};
   return letter()
  }
  if(['ax-edit','ax-txt'].includes(a)){
   const body=F('ax-letter');
   if(!body)throw Error('초안을 입력하세요.');
   if(F('ax-due')!==z.due||F('ax-to')!==z.recipient||F('ax-from')!==z.sender)throw Error('수신인과 기한을 먼저 반영하세요.');
   if(!g.KicDue.check(document.getElementById('pr-ax-letter'),true))return;
   z.edit={text:body,base:autoLetter()};log('요구서 문안 보관',z.recipient+' · '+z.due+'까지 · 미발송');
   if(a==='ax-txt')download('자료요구서_'+z.doc.id+'_'+z.at+'.txt',body);
   return render('annex',true)
  }
  if(a==='ax-report')return download((z.demo?'가정_':'')+'공동투자_'+z.doc.id+'_'+z.at+'.txt',report());
  if(a==='ax-reply')return reply();
  if(a==='ax-sample'&&z.demo){
   read('ax-raw').value=['A-01 | USD | 18000000 | 2022-07-31 | 2022-07-29','B-02 | USD | 36000000 | 2023-04-30 | 2023-04-28'].map(x=>[z.doc.issuer,z.doc.accession,z.at,x].join(' | ')).join('\n');return
  }
  if(a==='ax-compare'){
   const old=label();z.received=F('ax-received');z.raw=F('ax-raw');z.result=assess(z,z.raw,z.received);
   log(old+' → '+label(),value()+' 수신일 '+z.received);return render('annex')
  }
  if(a==='ax-reset'){z.result=null;z.raw='';log('일정표 제외 · 다시 보류',value());return render('annex')}
 }
 function linked(pre){
  const x=cache.get(['entry',pre.doc.hash,pre.cutoff].join('|'));
  if(!x?.ready||pre.omitted)return '';
  const prior=z;try{z=x;return report()}finally{z=prior}
 }
 return {draw,act,start,linked,file}
}
g.KicAnnex={build,assess};
})(window);


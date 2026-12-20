// GPT-6 Codex · 문서 판독은 브라우저에서 하고, 기기 모델은 같은 컴퓨터에서만 검토한다.
(function(G){
'use strict';
if(typeof window==='object'&&window.initFailed)return;
const core=G.KicReview||require('./review.js');
const codec=(array,charset='utf-8')=>new TextDecoder(charset,{fatal:true}).decode(array);
function cleanHTML(x){
 if(x.length>2400000)throw Error('HTML은 240만 자 이하의 발췌본을 사용하세요.');
 // Plain text parsing only. Never insert markup from a file into the DOM.
 return x.replace(/<!--[\s\S]*?-->/g,' ').replace(/<(script|style|noscript|template|svg|head|iframe|object|form)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,' ')
 .replace(/<\/?(?:br|p|div|tr|title|article|h[1-6]|li|section|address)\b[^>]*>/gi,'\n').replace(/<[!/?a-zA-Z][^>]{0,2048}>/g,' ')
 .replace(/&#(x[\da-f]+|\d+);/gi,(_,a)=>{let n=parseInt(a[0].toLowerCase()==='x'?a.slice(1):a,a[0].toLowerCase()==='x'?16:10);return n<1114112?String.fromCodePoint(n):' '})
 .replace(/&(amp|nbsp|quot|apos|lt|gt|rsquo|lsquo|ldquo|rdquo|ndash|mdash);/gi,(_,k)=>({amp:'&',nbsp:' ',quot:'"',apos:"'",lt:'<',gt:'>',rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”',ndash:'–',mdash:'—'})[k.toLowerCase()]).replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n').trim()
}
const decodeBytes=(body,enc,charset)=>{
 if(!/^(?:utf-?8|us-ascii|euc-kr|cp949|windows-949)$/i.test(charset))throw Error('UTF-8 텍스트 편지 파일을 사용하세요.');
 charset=/kr|949/i.test(charset)?'euc-kr':'utf-8';
 if(enc==='base64')return codec(Uint8Array.from(atob(body.replace(/\s/g,'')),x=>x.charCodeAt(0)),charset);
 if(enc==='quoted-printable')return codec(Uint8Array.from(body.replace(/=\r?\n/g,'').replace(/=([a-f0-9]{2})/ig,(_,x)=>String.fromCharCode(parseInt(x,16))),x=>x.charCodeAt(0)),charset);
 if(!['','7bit','8bit','binary'].includes(enc))throw Error('편지의 인코딩을 읽을 수 없습니다.');
 return body;
};
function eml(text){
 let parts=[],id='',count=0;
 function visit(raw,depth){
  if(depth>4||++count>24)throw Error('편지의 첨부 구조가 너무 복잡합니다.');
  const s=raw.trimStart().replaceAll('\r\n','\n'),n=s.indexOf('\n\n');
  if(n<0||n>48000)throw Error('편지의 머리글과 본문을 구분할 수 없습니다.');
  const headers=s.slice(0,n).replace(/\n[ \t]+/g,' ').split('\n');
  const header=k=>(headers.find(x=>x.toLowerCase().startsWith(k+':'))||'').slice(k.length+1).trim();
  const ct=header('content-type')||'text/plain',main=ct.split(';')[0].toLowerCase().trim();
  const part=(v,key)=>v.match(new RegExp(key+'\\s*=\\s*(?:"([^"]+)"|([^;\\s]+))','i'))?.slice(1).find(Boolean)||'';
  if(!depth)id=header('message-id').slice(0,160);
  let content=s.slice(n+2);
  if(main.startsWith('multipart/')){
   const b=part(ct,'boundary');if(!b||b.length>120)throw Error('편지의 첨부 경계를 읽을 수 없습니다.');
   let chunks=('\n'+content).split('\n--'+b).slice(1);
   if(!chunks.length||!chunks.at(-1).startsWith('--'))throw Error('편지가 끝까지 저장되지 않았습니다.');
   for(const chunk of chunks.slice(0,-1))visit(chunk,depth+1);
   return;
  }
  if(!['text/plain','text/html','text/csv'].includes(main))throw Error('문자 첨부만 함께 읽을 수 있습니다. 다른 형식은 별도 자료로 넣어 주세요.');
  content=decodeBytes(content.trim(),header('content-transfer-encoding').toLowerCase(),part(ct,'charset')||'utf-8');
  if(main==='text/html')content=G.KicDocket?.plain(content)??cleanHTML(content);
  const filename=part(header('content-disposition'),'filename').slice(0,100);
  if(content)parts.push({name:filename||'본문',content,html:main==='text/html'})
 }
 visit(text,0);
 if(!parts.length)throw Error('편지에 읽을 수 있는 본문이 없습니다.');
 return {channel:'편지 파일',id,parts,fixture:/@example\.invalid/i.test(id)};
}
function agency(text){
 let obj;try{obj=JSON.parse(text)}catch{throw Error('기관 자료가 올바른 JSON인지 확인하세요.')}
 const reply=obj?.type==='public-reply.v1';
 const allowed=['type','company','period','id','text','fixture',...(reply?['facility','borrower']:[])];
 if(reply&&['facility','borrower','company'].some(k=>typeof obj[k]!=='string'||!obj[k].trim()||obj[k].length>160||/[|\r\n]/.test(obj[k])))throw Error('회신에 회사, 차주와 계약명을 함께 적어 주세요.');
 if(obj&&'fixture' in Object(obj)&&typeof obj.fixture!=='boolean')throw Error('시험용 표시를 확인하세요.');
 if(!obj||!reply&&obj.type!=='public-extract.v1'||Object.keys(obj).some(k=>!allowed.includes(k))||['company','period','id','text'].some(k=>typeof obj[k]!=='string'||!obj[k].trim())||!/^[a-z0-9_.-]{1,100}$/i.test(obj.id)||obj.company.length>100||!/^\d{4}-\d\d-\d\d$/.test(obj.period)||!Number.isFinite(new Date(obj.period).getTime())||new Date(obj.period).toISOString().slice(0,10)!==obj.period)throw Error('기관 자료의 형식, 회사명, 기준일, 문서 번호와 본문을 확인하세요.');
 if(reply){
  const tracking={issuer:obj.company,period:obj.period,facility:obj.facility,borrower:obj.borrower};
  const header=['회신 문서 '+obj.id,'회사명: '+obj.company,'차주: '+obj.borrower,'계약명: '+obj.facility,'기준일: '+obj.period].join('\n');
  return {channel:'기관 자료',id:obj.id,tracking,parts:[{name:'회신 표지',content:header},{name:'회신 본문',content:obj.text}],fixture:obj.fixture===true}
 }
 return {channel:'기관 자료',id:obj.id,parts:[{name:'표지',content:obj.company+' | '+obj.period},{name:'본문',content:obj.text}],fixture:obj.fixture===true}
}
function parse(file,text){
 const ext=file.toLowerCase().split('.').at(-1);
 if(['htm','html'].includes(ext)&&G.KicFull&&!text.includes('\0')){
  const evidence=G.KicDocket?.html(file,text);if(evidence)return evidence;
  const report=G.KicFull.parse(file,text);if(report)return report
 }
 if(text.includes('\0')||text.length>2600000)throw Error('일반 텍스트로 읽을 수 없습니다. 범위를 줄이거나 인코딩을 확인하세요.');
 let out=ext==='eml'?eml(text):ext==='json'?agency(text):{channel:'직접 첨부',id:'',parts:[{name:'',content:['htm','html'].includes(ext)?(G.KicDocket?.plain(text)??cleanHTML(text)):text}],fixture:false};
 let rows=out.parts.flatMap(p=>core.asRows(p.content,file,G.KicCoverage?.multi([{text:p.content}])||false).map(x=>({...x,where:(p.name?p.name+' · ':'')+x.where})));
 if(rows.length>4400||rows.reduce((n,x)=>n+x.text.length,0)>600000)throw Error('전체 첨부가 너무 큽니다. 원문의 해당 조항을 선택해 주세요.');
 return {...out,rows,file}
}
async function fileRows(file,signal,onStatus=()=>{}){
 if(!file||file.size===0)throw Error('빈 파일입니다. 원본을 확인하세요.');
 if(file.size>16*1024*1024)throw Error('16MB 이하의 공개 파일을 선택하세요.');
 const ext=file.name.toLowerCase().split('.').pop();
 if(!['eml','json','txt','md','csv','html','htm','png','jpeg','jpg','pdf'].includes(ext))throw Error('이 파일은 지원하지 않습니다. 텍스트나 PDF로 내보내 주세요.');
 const buf=await file.arrayBuffer();
 if(signal.aborted)throw Error('작업을 취소했습니다.');
 if(/^(?:png|jpe?g|pdf)$/.test(ext)){
  if(typeof location!=='undefined'&&location.protocol==='file:')throw Error('PDF와 이미지 읽기는 로컬 서버에서 열어 주세요. 이 화면에서는 본문을 붙여넣을 수 있습니다.');
  const {read}=await import('./media/media.mjs');
  const d=await read(buf,ext,onStatus,signal);
  if(d.rows.length>4400||d.rows.reduce((n,x)=>n+x[1].length,0)>600000)throw Error('검토할 쪽만 골라 주세요. 한 번에 최대 4,400행, 60만 자를 읽습니다.');
  return {channel:'직접 첨부',id:'',file:file.name,rows:d.rows.map(([where,text])=>({file:file.name.slice(0,100),where,text})),notes:d.notes};
 }
 let text;
 try{text=codec(buf)}catch{try{text=codec(buf,'euc-kr')}catch{throw Error('파일을 UTF-8 형식으로 저장해 주세요.')}}const doc=parse(file.name,text);
 if(doc.rows[0]?.full&&G.KicLibrary&&G.crypto?.subtle){
  const sha=[...new Uint8Array(await G.crypto.subtle.digest('SHA-256',buf))].map(x=>x.toString(16).padStart(2,'0')).join('');
  doc.rawSource61=sha;const known=G.KicLibrary.find(x=>x.sha===sha);
  if(known){doc.company=known.name;doc.day=known.date}
 }
 return doc
}
const canonical=rows=>rows.map(x=>x.text.normalize('NFKC').replace(/\s+/g,' ').trim()).filter(Boolean).join('\n');
async function digest(value){
 if(!G.crypto?.subtle)throw Error('이 주소에서는 문서 지문을 만들 수 없습니다. localhost 또는 HTTPS에서 다시 열어 주세요.');
 const buf=await G.crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return [...new Uint8Array(buf)].map(x=>x.toString(16).padStart(2,'0')).join('')
}
async function identify(doc,history,scope='0'){
 const fingerprint=await digest(canonical(doc.rows));
 const envelope=await digest(doc.channel+'/'+doc.id);
 const same=history.filter(r=>r.scope===scope);
 const prior=same.find(r=>r.fingerprint===fingerprint);
 const replaced=doc.id&&same.find(r=>r.envelope===envelope&&r.fingerprint!==fingerprint);
 const category=prior?'duplicate':replaced?'replace':'arrival';
 return {scope,fingerprint,envelope,category,prior:(prior||replaced)?.time||null,channel:doc.channel,file:doc.file,fixture:doc.fixture||false,time:new Date().toISOString()}
}
const api={parse,eml,agency,fileRows,digest,canonical,identify,cleanHTML};
if(typeof module==='object'&&module.exports)module.exports=api;
else G.KicInput=api;
})(globalThis);

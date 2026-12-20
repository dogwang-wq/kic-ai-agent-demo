// GPT-6 Codex · 공개 자료의 선택 보관과 재접속. 쿠키·AI 키·폴더 권한은 저장하지 않는다.
(function(G){
'use strict';
const S=G.KicSession, D=G.KicDocket;
// Registered login history and optional, encrypted browser retention are separate.
// The WebKit storage process can block while cloning a non-extractable key, even from
// a worker. Keep those reviews in the tab. Never replace protected storage with text.
const webkit70=/AppleWebKit/i.test(G.navigator?.userAgent||'')&&!/(?:Chrome|Chromium|Edg|OPR)\//.test(G.navigator?.userAgent||'');
const offered=!!(S.info.judge&&S.mode==='demo'&&!S.info.recordedOnly);
let available70=false;
try{available70=!!(offered&&!webkit70&&G.indexedDB&&G.crypto?.subtle)}catch{}
const allowed=available70;
const notice70=()=>!offered||allowed?'':'<div class="keep58 tab-only70"><span><b>검토 기록은 이 탭에서만 유지됩니다</b><small>이 브라우저에서는 기기 보관을 지원하지 않습니다. 다음 접속에서도 이어서 보려면 PC의 Edge 또는 Chrome에서 안건 보관을 선택하세요.</small></span></div>';
const dbName='kic-review-v58-'+S.employee,box='cases',locks=new Map();
let ready,closed=false;
G.addEventListener('kic-stop',()=>{closed=true});
const load=()=>{
 if(!allowed)throw Error('이 브라우저에서는 안건을 보관할 수 없어요.');
 return ready||=new Promise((resolve,reject)=>{
  const r=indexedDB.open(dbName,1);
  r.onupgradeneeded=()=>{r.result.createObjectStore(box);r.result.createObjectStore('keys')};
  r.onerror=()=>reject(Error('기기 보관함을 열 수 없습니다.'));
  r.onblocked=()=>reject(Error('다른 탭에서 보관함을 사용 중입니다.'));
  r.onsuccess=()=>resolve(r.result)
 })
};
function read(db,name,id){
 return new Promise((resolve,reject)=>{
  const r=db.transaction(name).objectStore(name);
  const req=id==null?r.getAll():r.get(id);
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
 })
}
async function key(db){
 const known=await read(db,'keys','v1');if(known)return known;
 const next=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('keys','readwrite'),store=tx.objectStore('keys');
  let result;
  const q=store.get('v1');
  q.onsuccess=()=>{
   try{result=q.result||next;if(!q.result)store.add(next,'v1')}
   catch{tx.abort()}
  };
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(tx.error)
 })
}
async function prepare(){
 if(!allowed)throw Error('이 브라우저에서는 기기 보관을 지원하지 않습니다.');
 let timer;
 const guard=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('보관함이 응답하지 않습니다.')),4500)});
 try{await Promise.race([load().then(db=>key(db)),guard])}
 catch{throw Error('기기 보관을 확인할 수 없어 전송하지 않았습니다. 브라우저 저장 권한을 확인하거나 보관 선택을 해제한 뒤 다시 시작하세요.')}
 finally{clearTimeout(timer)}
}
const associated=(id,n)=>new TextEncoder().encode([dbName,id,n].join('|'));
const enqueue=(row,task)=>{
 const chain=(locks.get(row.id)||Promise.resolve()).catch(()=>{}).then(task);
 locks.set(row.id,chain);
 return chain
};
function save(row,edit,mirror){
 if(!row?.book?.remember||closed)return Promise.resolve();
 return enqueue(row,async()=>{
  if(!row.book.remember||closed)return;
  const db=await load(),secret=await key(db);
  const {id,input,kind,when,book,group,parent}=row;
  const watch=row.watch?{...row.watch,epoch:-1,connection:null}:null;
  const data={version:1,employee:S.employee,id,input,kind,when,group,parent,book,watch,edit,mirror,withdrawn:row.report.withdrawn||'',device:row.report.device};
  const packed=new TextEncoder().encode(JSON.stringify(data)),iv=crypto.getRandomValues(new Uint8Array(12));
  const n=(row.bookRevision||0)+1;
  const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:associated(id,n)},secret,packed);
  if(closed||!row.book.remember)return;
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(box,'readwrite'),store=tx.objectStore(box),q=store.get(id);
   let collision=false;
   q.onsuccess=()=>{
    if((q.result?.n||0)!==n-1){collision=true;tx.abort();return}
    store.put({id,n,iv,sealed},id)
   };
   tx.oncomplete=()=>{row.bookRevision=n;row.savedTime=D.stamp();resolve()};
   tx.onabort=()=>reject(Error(collision?'다른 탭에서 바뀐 기록이 있어요. 덮어쓰지 않았어요.':'기기 저장 공간과 권한을 확인하세요.'))
  })
 })
}
async function restore(){
 if(!allowed)return [];
 const db=await load(),list=await read(db,box,null);
 if(!list.length)return [];
 const secret=await key(db),out=[];
 for(const item of list){
  const {id,n,iv,sealed}=item;
  try{
   const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:associated(id,n)},secret,sealed);
   const data=JSON.parse(new TextDecoder().decode(bytes));
   if(data.id!==id||data.employee!==S.employee||data.version!==1||!data.book?.remember||!D.isFull(data))throw Error();
   out.push({...data,bookRevision:n})
  }catch{out.push({error:'복호화하지 못한 안건이 있어요. 이 기기의 보관 기록을 확인하세요.'})}
 }
 return out.sort((a,b)=>(b.when||'').localeCompare(a.when||''))
}
async function forget(row){
 return enqueue(row,async()=>{
  const db=await load();
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(box,'readwrite'),store=tx.objectStore(box),q=store.get(row.id);
   q.onsuccess=()=>{if(q.result&&q.result.n!==row.bookRevision){tx.abort();return}store.delete(row.id)};
   tx.oncomplete=()=>resolve();tx.onabort=()=>reject(Error('다른 탭의 변경을 확인해 주세요.'))
  });
  row.book.remember=false;row.bookRevision=0
 })
}
function consent(id,checked=false){
 return !allowed?notice70():'<label class="keep58"><input type="checkbox" id="'+id+'" '+(checked?'checked':'')+'><span><b>다음 접속에서도 이 공시 검토 이어가기</b><small>공개 10-Q와 첨부 자료, 문안, 검토 기록을 이 브라우저에 암호화해 보관합니다.<br>같은 기기의 같은 브라우저에서 시연 코드로 열 수 있습니다. 공용 PC에서는 선택하지 마세요.</small></span></label>'
}
G.KicWorkbook=Object.freeze({allowed,save,restore,forget,consent,prepare,notice70});
})(window);

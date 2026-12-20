// GPT-6 Codex · 공개 공시 발췌문, SEC 문서 원문이 일치할 때만 표와 문장 구조를 읽는다.
(()=>{
const list=window.KicSamples, text=x=>[x.name+' | '+x.day+' | SEC 10-Q',...x.lines].join('\n');
function intake(rows,meta,unit){
 if(rows.some(t=>t.full))return window.KicFull.intake(rows,meta,unit);
 if(!rows.some(r=>r.text.includes('| SEC 10-Q')))return null;
 const x=list.find(x=>text(x)===rows.map(r=>r.text).join('\n'));
 if(!x||meta.name!==x.name||meta.period!==x.day||unit!=='배'||rows.some(t=>t.file!==rows[0].file))throw Error('선택한 공시와 원문, 회사명, 기준일, 단위가 일치하지 않아요. 공시를 다시 선택하거나 새 안건으로 입력하세요.');
 const added=rows.map((r,i)=>({...r,id:'U'+(i+1),file:'SEC 10-Q · '+x.name,where:x.day+' · '+r.where,publicSource:x.url}));
 const claims=[],flags=[];
 const add=(p,key,m)=>{if(m)claims.push({key,id:p.id,unit:'배',file:p.file,quote:m[0],val:m[1]})};
 for(const p of added.slice(1)){
  const s=p.text;
  if(/not required to test/i.test(s))flags.push('이번 분기는 검사 대상이 아니에요. 다음 분기 한도는 적용하지 않았어요.');
  if(/lenders waived/i.test(s))flags.push('이 분기는 레버리지와 고정비 보상 비율 요건을 면제받았어요. 면제 범위와 효력일을 확인하세요.');
  if(/조건부 약정/.test(s))flags.push('회전대출 한도에 영향을 주는 조건이에요. 약정 위반 여부는 따로 확인해야 해요.');
  add(p,'actual',!/(maximum|less than|not in excess)/i.test(s)?s.match(/leverage ratio (?:was|of) (\d+\.\d+)/i):null);
  let m=s.match(/(?:maximum leverage ratio is|covenant limit of|no greater than|not in excess of|less than|permitted total net leverage ratio under the Credit Agreement is|not to exceed) (\d+\.\d+)/i);
  if(/temporary higher maximum/i.test(s)){
   const q=['first','second','third','fourth'][Math.floor((Number(x.day.slice(5,7))-1)/3)];
   m=Array.from(s.matchAll(/(\d+\.\d+)x in the (\w+) quarter of (\d{4})/ig)).find(a=>a[2]===q&&a[3]===x.day.slice(0,4));
  }
  if(/after amendments/i.test(x.lines.join(' '))&&s.includes('|')&&Date.parse(s.split('|')[0].trim()+' UTC')===Date.parse(meta.period))m=s.match(/\|\s*(\d+\.\d+)\s*\|$/);
  add(p,'limit',m);
 }
 if(claims.filter(c=>c.key==='actual').length!==1)flags.push('당기 비율을 한 가지로 확인할 수 없어요.');
 if(!claims.some(c=>c.key==='limit')&&!flags.length)flags.push('발췌문에 당기 한도가 없어요. 같은 분기의 약정 원문을 확인하세요.');
 return {added,flags,claims,eligible:!flags.length,restore:[],originals:[],uniqDates:[meta.period]}
}
const library=window.KicLibrary||[];
const menu=()=>'<div class="sec-menu"><select id="sec-pick" aria-label="실제 공시 선택"><option value="">공시 전문 '+library.length+'건에서 선택</option><optgroup label="SEC 분기보고서 전문 · 본문과 표">'+library.map(x=>'<option value="full'+x.id+'">'+x.name+' · '+x.date+'</option>').join('')+'</optgroup><optgroup label="공시 발췌 · 짧은 검토">'+list.map((x,i)=>'<option value="'+i+'">'+x.name+' · '+x.day+'</option>').join('')+'</optgroup></select><a target="_blank" rel="noreferrer" hidden>SEC 원문 ↗</a></div>';
async function original(x){
 const res=await fetch('library/'+x.id+'.gz');
 if(!res.ok)throw Error();
 const raw=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(n=>n.toString(16).padStart(2,'0')).join('');
 if(sha!==x.sha)throw Error();
 return new File([raw],x.url.split('/').at(-1),{type:'text/html'})
}
function bind(notify,attach){
 const select=document.getElementById('sec-pick');if(!select)return;
 const fields=['text','name','period','unit'].map(k=>document.getElementById('w-'+k));
 const link=select.nextElementSibling;
 const sync=()=>{
 const idx=list.findIndex(x=>text(x)===fields[0].value&&x.name===fields[1].value&&x.day===fields[2].value&&fields[3].value==='배');
 select.value=idx<0?'':String(idx);
 select.disabled=!!document.querySelector('#attached .w-file')||idx<0&&fields.slice(0,3).some(t=>!!t.value.trim());
 link.hidden=idx<0;if(idx>=0)link.href=list[idx].url;
 const original=library.find(x=>document.querySelector('#attached .w-file')?.textContent.startsWith(x.url.split('/').at(-1)+'10-Q'));
 if(original){link.hidden=false;link.href=original.url}
 select.options[0].textContent=idx>=0?'공시 선택 해제':original?'SEC 전문 · '+original.name:'공시 전문 '+library.length+'건에서 선택'
 };
 select.oninput=async()=>{
 if(select.value.startsWith('full')){
  const x=library.find(t=>'full'+t.id===select.value);
  select.disabled=true;
  try{
   const file=await original(x);
   if(!select.isConnected||fields.slice(0,3).some(t=>t.value.trim()))return;
   fields[1].value=x.name;fields[2].value=x.date;fields[3].value='배';
   await attach([file]);
  }catch{if(select.isConnected)document.getElementById('w-status').textContent='저장된 원본을 확인할 수 없어요. SEC HTML을 직접 첨부하세요.'}
  finally{if(select.isConnected)sync()}
  return
 }
 const x=select.value!==''&&list[+select.value];
 [x?text(x):'',x?x.name:'',x?x.day:'','배'].forEach((v,i)=>fields[i].value=v);
 sync();notify()
 };
 fields.forEach(f=>f.addEventListener('input',sync));select.syncSelection=sync;sync()
}
window.SecDesk={intake,menu,bind,original};
})();

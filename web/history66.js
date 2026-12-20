// GPT-6 Codex · 현재 탭에서 계약과 지표가 일치하는 검토만 연결합니다.
(function(G){
'use strict';
let serial=0;const notes=new Map(), esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function usable(row){
 return row?.input?.i===3&&!row.watch?.replacedBy&&!row.lostPermit&&!row.report.withdrawn&&!row.report.device?.disputed
}
function identify(row,loan){
 const r=row.report,s=row.input.standard;
 try{
  const {contract,metric}=loan?{contract:loan.facility,metric:loan.basis}:s?{contract:s.id,metric:s.metric}:KicScope.identity(r.rows.map(x=>x.text||''));
  const name=r.meta.name,day=r.meta.period,unit=r.unit||row.input.unit;
  if(!name||!contract||!metric||!unit||!/^20\d\d-\d\d-\d\d$/.test(day)||[contract,metric].some(x=>/^(?:NA|OTHER|미확인|unknown)$/i.test(x)))return;
  return {key:JSON.stringify([name,contract,metric,unit,s?.effective||'',loan?.borrower||'',loan?'loan':s?'form':'direct']),contract,metric,day}
 }catch{return}
}
const scope=(row,v)=>usable(row)&&identify(row,v);
function remember(row,v,before,after){
 const tag=scope(row,v);if(!tag)return;
 const old=before.trim().split('\n'),next=after.trim().split('\n');
 if(old.join('\n')===next.join('\n'))return;
 let i=0;while(old[i]===next[i])i++;
 let a=old.length,z=next.length;while(a>i&&z>i&&old[a-1]===next[z-1]){a--;z--}
 notes.set(tag.key,{token:String(++serial),row,day:tag.day,target:row.report.recipient||'borrower',from:old.slice(i,a).join('\n'),to:next.slice(i,z).join('\n')})
}
function note(row,v,short=false){
 const tag=scope(row,v),n=tag&&notes.get(tag.key);
 if(!n||!usable(n.row)||n.day>tag.day||n.target!==(row.report.recipient||'borrower')||short&&n.row===row)return '';
 const label=n.row===row?'다음 요청서에 제안할 문구':'지난 요청서의 수정 제안';
 return `<details class="memo66" data-memo="${n.token}" ${short?'':'open'}><summary>${label}　·　${esc(tag.contract)}　${n.day}</summary><div>${n.from?'<del>'+esc(n.from)+'</del>':''}<strong>${esc(n.to||'해당 문장 삭제')}</strong></div>
 <span>현재 탭에서만 보여 줍니다. 이번 근거와 맞는지 확인한 뒤 직접 수정하세요.</span>
 <button type="button" data-end66>제안 중지</button></details>`
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button[data-end66]');if(!b)return;
 const d=b.closest('.memo66');
 for(const [key,n] of notes)if(n.token===d.dataset.memo){notes.delete(key);for(const x of document.querySelectorAll('.memo66'))if(x.dataset.memo===n.token)x.remove();break}
});
function controls(row,v){
 if(row?.input?.i!==3)return '';
 return scope(row,v)?`<label class="suggest66"><input type="checkbox" data-suggest66> 같은 약정의 다음 요청서에도 수정 문구 제안</label><small class="scope66">선택하지 않으면 이번 초안만 수정합니다. 자동 반영은 수습 기록에서 별도로 승인합니다.</small>`:
 '<small class="scope66">이번 초안만 수정합니다. 같은 약정에 다시 제안하려면 회사명, 계약 번호, 지표와 단위가 확인돼야 합니다.</small>'
}
function save(field,row,v,before,after){
 if(document.getElementById(field)?.parentElement.closest('dialog')?.querySelector('[data-suggest66]:checked'))remember(row,v,before,after)
}
function trend(row,history){
 const tag=scope(row);if(!tag||!KicCompare.check(row.report)?.ready)return '';
 const dates=new Map();
 for(const x of history){
  if(x.input.i!==3)continue;
  const s=identify(x);if(s?.key!==tag.key||s.day>tag.day||dates.has(s.day))continue;
  dates.set(s.day,{x,p:usable(x)&&KicCompare.check(x.report),day:s.day})
 }
 if(dates.get(tag.day)?.x!==row)return '';
 const data=[...dates.values()].sort((a,b)=>a.day.localeCompare(b.day)).slice(-6);
 if(data.length<2)return '';
 const ok=data.filter(t=>t.p?.ready);
 if(ok.length<2)return '<p class="memo66">이전 기준일의 수치나 근거가 불충분해 이번 자료만 표시합니다.</p>';
 const vals=ok.flatMap(t=>[Number(t.p.actual),Number(t.p.limit)]),lo=Math.min(...vals),hi=Math.max(...vals);
 const y=a=>hi===lo?35:62-(Number(a)-lo)/(hi-lo)*53;
 const pt=(i,k)=>[(i+.5)*100,y(data[i].p[k])];
 const path=k=>data.map((t,i)=>t.p?.ready?((data[i-1]?.p?.ready?'L':'M')+pt(i,k)):'').join(' ');
 const marks=k=>data.map((t,i)=>t.p?.ready?`<path d="M${pt(i,k)}h.001" style="stroke-linecap:round;stroke-width:${k==='actual'?10:8};stroke-dasharray:none"/>`:'').join('');
 const diff=p=>p.relation==='at'?'한도 도달':p.delta+(p.relation==='above'?' 초과':' 여유');
 const cell=({x,p,day})=>`<div><time>${day}</time>${p?.ready?['actual','limit'].map(k=>`<button type="button" data-w="trend66" data-v="${esc(x.id)}" data-field="${k}" title="${day} ${k==='actual'?'보고 비율':'약정 한도'} 원문">${k==='actual'?p.amount:p.bound}</button>`).join('')+`<b class="${p.relation}">${diff(p)}</b>`:'<span>비교 보류</span>'}</div>`;
 const metric=({secured:'담보부 레버리지',net:'순레버리지',cap:'총자본 대비 부채'})[tag.metric]||tag.metric;
 return `<section class="trend66"><header><b>${esc(tag.contract)}　·　${esc(metric)}</b><span>● 보고 비율　<i>┄ 약정 한도</i></span></header>
 <div class="strip66"><div style="min-width:${data.length*115}px"><svg aria-hidden="true" viewBox="0 0 ${data.length*100} 72" preserveAspectRatio="none">${['limit','actual'].map(k=>`<g class="${k}"><path d="${path(k)}"/>${marks(k)}</g>`).join('')}</svg>
 <div class="ticks66">${data.map(cell).join('')}</div></div></div>
 <small>최근 기준일별 비교 · 수치를 누르면 해당 원문을 확인할 수 있습니다.</small></section>`
}
G.KicHistory66={trend,save,controls,note,scope}
})(window);

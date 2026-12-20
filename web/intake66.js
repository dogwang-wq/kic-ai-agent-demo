// GPT-6 Codex · 문서 종류와 날짜를 분리하고 사용자가 원문과 대조한 뒤 기존 검토 경로로 전달한다.
(function(G){
'use strict';
const $=id=>document.getElementById(id),escape=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const field=(s,pat)=>{
 const values=[...new Set(s.split(/\r?\n/).map(x=>x.trim().match(pat)?.[1]?.trim()).filter(Boolean))];
 return values.length===1?values[0]:''
};
const vendor=/^(?:Borrower|차주)\s*[:：]\s*(.+)$/i,facility=/^(?:Facility (?:ID|No\.?)|계약 ?번호)\s*[:：]\s*(.+)$/i;
const effect=/^(?:Effective date|효력일|약정 효력일|발효일)\s*[:：]?\s*(\d{4}-\d\d-\d\d)$/i,day=/^(?:As of|측정일|기준일|비율 기준일)\s*[:：]?\s*(\d{4}-\d\d-\d\d)$/i;
const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function split(parts){
 if(parts.length===1){
  const lines=parts[0].split(/\r?\n/),m=lines.reduce((a,x,i)=>x.trim().match(vendor)?[...a,i]:a,[]);
  if(m.length!==2)return;
  parts=[lines.slice(0,m[1]).join('\n'),lines.slice(m[1]).join('\n')];
 }
 if(parts.length!==2||parts.some(x=>x.length>24000))return;
 const loan=parts.filter(x=>field(x,effect)&&/shall not exceed|상한|이하/i.test(x));
 const cert=parts.filter(x=>field(x,day)&&/actual\s*[:：]|실적|기재 비율|보고 비율/i.test(x));
 if(loan.length!==1||cert.length!==1||loan[0]===cert[0])return;
 const contract=loan[0],certificate=cert[0],effective=field(contract,effect),period=field(certificate,day),id=field(contract,facility),name=field(contract,vendor);
 const issues=[];
 if(!name||name!==field(certificate,vendor))issues.push('두 문서의 차주 표기를 확인하세요.');
 if(!id||id!==field(certificate,facility))issues.push('두 문서의 계약 번호가 일치하는지 확인하세요.');
 if(!valid(period)||!valid(effective)||effective>period)issues.push('측정일에 유효한 약정인지 확인하세요.');
 const metrics=Object.entries({secured:/consolidated secured leverage ratio|담보부 레버리지/i,net:/consolidated net leverage ratio|순레버리지/i,cap:/total capitalization ratio|총자본 대비 부채/i}).filter(([k,r])=>r.test(contract)&&r.test(certificate));
 if(metrics.length!==1)issues.push('같은 지표 한 가지의 한도와 실적이 필요합니다.');
 const signer=field(certificate,/^(?:By:\s*\/s\/|서명\s*[:：]\s*(?:\/s\/)?)\s*(.+)$/i);
 return {name,id,effective,period,signer,title:field(certificate,/^(?:title|직위|직함)\s*[:：]\s*(.+)$/i),metric:metrics[0]?.[0],contract,certificate,issues}
}
function inspect(flow){
 if(flow.i!==3||!$('case66')||flow.loading||flow.standard||flow.files.some(x=>x.rows.some(r=>r.full||r.quarantined)))return;
 const parts=flow.files.map(x=>x.rows.map(t=>t.text).join('\n')).concat($('w-text').value).filter(x=>x.trim());
 const pair=split(parts);
 if(!pair)return;
 for(const k of ['name','period']){
  const input=$('w-'+k);
  if(!flow.locked.has(k)&&pair[k]&&!pair.issues.length){input.value=flow.auto[k]=pair[k]}
  if(input.value&&input.value!==pair[k])pair.issues.push(k==='name'?'입력한 회사명과 차주가 다릅니다.':'입력한 기준일과 확인서 측정일이 다릅니다.')
 }
 return pair
}
function hint(flow,manual){
 const root=$('case66');if(!root)return;
 const item=manual?null:inspect(flow);
 root.hidden=!item;
 if(!item){root.innerHTML='';return}
 const {name,id,period,effective,issues,signer}=item;
 root.innerHTML=`<div><b>약정서와 준수확인서를 찾았습니다</b><span>${escape(name)} · ${escape(id)}</span></div>
 <div class="fields66"><span>약정 효력일 <strong>${escape(effective)}</strong></span><span>비율 기준일 <strong>${escape(period)}</strong></span></div>
 ${issues.length?'<p>'+issues.map(escape).join('<br>')+'</p>':`<p>문서에 적힌 서명자　${escape(signer||'미확인')}<br>등록 원장과 대조한 뒤 검토하세요.</p><button type="button" data-w="separate66">두 문서 대조하기 →</button>`}`;
 if(!issues.length)$('w-input-tip').textContent='두 문서의 날짜와 역할이 다릅니다. 위에서 분리한 내용을 확인하세요.';
 return item
}
function transfer(flow){
 const data=inspect(flow);if(!data||data.issues.length)return false;
 const {name,period,issues,...standard}=data;
 flow.unpaired66={files:flow.files,text:flow.text,unit:flow.unit};
 flow.files=[];flow.text='';flow.name=name;flow.period=period;flow.unit=standard.metric==='cap'?'%':'배';flow.standard=standard;
 return true
}
function recommendations(){
 return `<div class="kb66" aria-label="추천 검토 사례"><span>추천 사례</span>
 <button type="button" data-w="rec66" data-v="18"><b>NRP</b> 약정별 요청</button>
 <button type="button" data-w="rec66" data-v="31"><b>FMC</b> 지표 비교</button>
 <button type="button" data-w="trial66">수습 심의관 연습 ↗</button></div>`
}
G.KicIntake66={hint,inspect,transfer,recommendations,split};
})(window);

// GPT-6 Codex · 자료실과 안건별 검토 기록

const $=id=>document.getElementById(id),[answers,quotes,times]=[["**2025년 3월 31일 분기 말 Hain Celestial의 연결 담보 레버리지 비율 상한은 4.25:1.00이었다.** 2023년 8월 22일 제2차 개정 §1.6이 재작성한 신용약정 §7.11(b)는 이를 기본 상한으로 정했다. 완화 한도를 적용할 마지막 분기 말은 완화기간 종료일 직전 분기 말과 2024년 12월 31일 중 이른 날이다. (`second-amendment.txt`, §1.6·§7.11(b) 단서 (A).)\n\n`may-change.txt`의 10-Q 제2차 개정 문단에 기재된 **한도 일정 원문**은 다음과 같다.\n\n> Pursuant to the Second Amendment, the Company’s maximum consolidated secured leverage ratio was amended to be 5.00:1.00 until September 30, 2023, 5.25:1.00 until December 31, 2023, 5.00:1.00 until December 31, 2024, and 4.25:1.00 thereafter.\n\n**인수 예외.** 회사는 “Specified Acceptable Acquisition”을 완료한 뒤 상향을 선택할 수 있다. 선택하면 인수 후 첫 4개 회계분기에는 5.00:1.00, 이어지는 2개 분기에는 4.50:1.00이다. 완화기간과 그 종료일 직후의 온전한 2개 회계분기에는 상향을 선택할 수 없다. 제공 자료에는 3월 말에 적용되는 상향 선택의 근거가 없다. (`second-amendment.txt`, §7.11(b) 첫 단서 및 후속 단서 (B).)\n\n**6월 분기.** 2025년 5월 5일 제3차 개정에 따른 4.75:1.00 상한은 2025년 6월 30일 종료 분기부터 2026년 3월 31일 종료 분기까지 적용된다. (`may-change.txt`, 10-Q 제3차 개정 문단.)", "**재계산 못 함.** Hain Celestial은 2025-03-31 현재 연결 담보레버리지 **4.23:1.00**, 연결 레버리지 **4.23:1.00**, 연결 이자보상비율 **3.22:1.00**을 보고했다. 세 비율은 신용약정 기준이다. (filing-metrics.txt, Credit Agreement 재무약정 문단)\n\n| 담보레버리지 구성요소 | 약정 정의와 공시 수치 대조 |\n|---|---|\n| 분자 | 측정일의 “Consolidated Total Net Debt” 중 회사·자회사 자산에 담보권이 설정된 금액이다. 같은 날 공시된 총부채 709.0백만 달러와 현금및현금성자산 44.4백만 달러만으로는 담보 대상 채무와 약정상 차감 가능한 현금을 각각 확정할 수 없다. (ratio-definition.txt, “Consolidated Secured Leverage Ratio” (a), “Consolidated Total Funded Debt”; filing-metrics.txt, 총부채·현금 잔액 문단) |\n| 분모 | 최근 4개 회계분기의 “Consolidated EBITDA”다. 연결손익계산서의 영업손실은 3개월·9개월 실적이고, 영업활동현금흐름 24.8백만 달러는 9개월 현금흐름이다. 어느 수치로도 4분기 약정 EBITDA를 확인할 수 없다. (ratio-definition.txt, 같은 정의 (b); filing-metrics.txt, 연결손익계산서 및 영업활동현금흐름 문단) |\n\n연결 레버리지와 이자보상비율은 제공된 약정 발췌문에 산식이 없어 분자·분모 모두 확인할 수 없다. 손익계산서의 “Interest and other financing expense, net”도 3개월·9개월 수치다. (ratio-definition.txt, 정의 발췌문; filing-metrics.txt, 연결손익계산서)\n\n**필요 원자료**는 적용 약정 정의 전문, 분기말 채무별 담보·현금 차감 조정표, 최근 4개 분기 EBITDA 조정명세, 약정상 이자비용 산출명세다. 약정 준수 확인서는 확보되지 않았다.", "### Hain Celestial | 2025-03-31 분기\n\n연결 담보부 레버리지 비율은 **4.23배**, 해당 분기 한도는 **4.25배**로, 표시값 기준 여유는 **0.02배**였다. 회사는 약정 준수를 보고했다. (`downside-input.txt`, SEC `hain-20250331.htm`, “Second Amendment” 및 “As of March 31, 2025” 문단)\n\n담보부 순부채를 고정하고 가산액 인정 축소로 약정 EBITDA가 감소한다고 가정하면, 조정 비율은 `4.23 / (1 − EBITDA 감소율)`이다.\n\n- **한도 도달선**은 표시값 기준 EBITDA **약 0.4706% 감소**다. EBITDA가 **1% 감소**하면 비율은 **4.2727배**로 한도를 넘는다. (`python3 sensitivity.py` 실행 출력 `\"cut_at_limit_pct\": \"0.4706\"`, `\"ratio_after_one_pct_cut\": \"4.2727\"`)\n- **반올림을 고려하면** 실제 시작 비율은 **[4.225, 4.235)배**다. 시작 비율이 높을수록 한도까지 필요한 감소폭은 작으므로, 한도 도달 감소율은 **(0.3529%, 0.5882%]**다. 경계값은 소수 넷째 자리까지 표시했으며, 반올림 전 하한은 제외하고 상한은 포함한다. (같은 실행 출력 `\"cut_pct_lower_exclusive\": \"0.3529\"`, `\"cut_pct_upper_inclusive\": \"0.5882\"`)\n\n준수확인서는 확보되지 않았고 SEC 발췌문에도 실제 가산액이 명시되지 않아, 인정 축소액이 한도 도달선에 이르는지는 확인할 수 없다. (`downside-input.txt`, “The aforementioned financial covenants” 문단)", "**Hain Celestial | 2025-03-31 분기.** `downside.md`의 4.2727배는 담보부 순부채를 고정하고 약정 EBITDA를 1% 줄인 가정값이다. 표시 비율 4.23배가 한도 4.25배에 이르는 감소폭은 약 0.4706%지만, 실제 가산액 중 그만큼을 제외해야 한다는 근거는 제시되지 않았다. (`downside.md`, 「한도 도달선」 및 마지막 문단)\n\n손익계산서의 “Productivity and transformation costs” 7,289천 달러는 당분기 인식 비용이다. Hain Reimagined 프로그램의 분기 비용 합계는 7,668천 달러다. 두 공시액만으로 실제 약정 가산액을 특정할 수 없다. (`cost-item.txt`, 연결손익계산서 해당 행 및 Hain Reimagined 부문별 표)\n\n약정은 “any restructuring charges”와 “other business optimization expenses”를 가산 대상으로 열거한다. 따라서 개별 지출이 구조조정이나 비용절감 사업에 해당하면 가산 근거가 있다. 해당 조항의 **기간 합산 상한**은 “20% of Consolidated EBITDA for such period (calculated prior to giving effect to this clause (a)(xiii) in any such period)”이다. (`first-amendment.txt`, (a)(xiii) 및 단서)\n\n준수확인서는 확보되지 않았다. 검증하려면 프로젝트별 원장·송장·퇴직금 명세를 약정 유형과 대조하고, 해당 기간 EBITDA 조정표에서 실제 가산액과 중복 여부를 확인해야 한다. 이어 (a)(xiii) 적용 전 EBITDA로 상한을 산출해 같은 조항의 가산 합계와 비교해야 한다.", "For Hain Celestial’s quarter ended March 31, 2025, please provide the signed compliance certificate and supporting schedules that reconcile the reported 4.23:1.00 Consolidated Secured Leverage Ratio to its quarter-end secured net debt numerator, showing secured debt and eligible cash deductions, and its trailing-four-quarter “Consolidated EBITDA” denominator, itemize the actual clause (a)(xiii) add-backs by project and covenant category with supporting records and a check for double counting, and compare their total with 20% of “Consolidated EBITDA” for the same period calculated before those add-backs (`filing-metrics.txt`, Credit Agreement financial covenants paragraph; `ratio-definition.txt`, “Consolidated Secured Leverage Ratio” (a)–(b); `first-amendment.txt`, clause (a)(xiii) and its proviso)."], ["As of March 31, 2025, the Company’s consolidated secured leverage ratio, consolidated leverage ratio and consolidated interest coverage ratio were 4.23:1.00, 4.23:1.00 and 3.22:1.00, respectively, and the Company was in compliance with all associated covenants.", "provided that the aggregate amount of add-backs made pursuant to this clause (a)(xiii) for any period shall not in the aggregate exceed an amount equal to 20% of Consolidated EBITDA for such period (calculated prior to giving effect to this clause (a)(xiii) in any such period)", "Permit the Consolidated Secured Leverage Ratio as of the end of any fiscal quarter of the Company ending on or after the Closing Date to be greater than 4.25:1.00;", "the Company shall not, nor shall it permit any Subsidiary to, directly or indirectly:", "(xiii) any restructuring charges, integration and offices and facilities opening costs, project start-up costs,", "As of June 30, 2024, the Company’s consolidated secured leverage ratio, consolidated leverage ratio and consolidated interest coverage ratio were 3.74:1.00, 3.74:1.00 and 3.43:1.00, respectively,", "As of September 30, 2024, the Company’s consolidated secured leverage ratio, consolidated leverage ratio and consolidated interest coverage ratio were 3.87:1.00, 3.87:1.00 and 3.26:1.00, respectively,", "As of December 31, 2024, the Company’s consolidated secured leverage ratio, consolidated leverage ratio and consolidated interest coverage ratio were 4.06:1.00, 4.06:1.00 and 3.25:1.00, respectively,", "Following the Second Amendment Period, the maximum consolidated secured leverage ratio will be 4.25:1.00, subject to possible temporary increase following certain corporate acquisitions."], ["20:33:50", "20:34:22", "20:34:45", "20:35:18", "20:35:44"]]
const paths={chat:'M4 4H20Q22 4 22 6V15Q22 17 20 17H10L5 21V17H4Q2 17 2 15V6Q2 4 4 4 M7 9H17M7 13H14',files:'M3 6H9L11 8H21V20H3Z M4 3H11L13 5H20',draft:'M14 3H4V21H19V12M8 14L9 10L18 1L22 5L13 14Z M8 17H15',time:'M3 4V10H9M3 10A9 9 0 1 1 5 18M12 7V12L15 14',help:'M12 2A10 10 0 1 0 12.01 2M9 9A3 3 0 1 1 13 12Q12 12 12 14M12 17H12.1',user:'M12 3A4 4 0 1 0 12.01 3M4 21V19A8 6 0 0 1 20 19V21',next:'M9 6L15 12L9 18',menu:'M3 6H21M3 12H21M3 18H21',swap:'M3 8H20L16 4M21 16H4L8 20',trend:'M3 17L9 11L13 15L21 6M15 6H21V12',arrow:'M5 19L18 6M7 6H18V17',reply:'M10 5L4 11L10 17M4 11H13Q20 11 20 20',book:'M3 3H10L12 5L14 3H21V19H14L12 21L10 19H3ZM12 5V21',right:'M4 12H20M14 6L20 12L14 18',panel:'M2 4H22V20H2ZM14 4V20',close:'M5 5L19 19M19 5L5 19',expand:'M9 4H4V9M15 4H20V9M4 15V20H9M20 15V20H15',play:'M6 4L19 12L6 20Z',stop:'M5 5H19V19H5Z'}
function ic(name,c=''){return '<svg aria-hidden="true" class="'+c+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>'}
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=ic(el.dataset.i,el.className))
const names=['약정 검토','수치 대조','하방 분석','차주 관점 검토','자료 요청'],tasks=['적용 한도','재계산','하방 위험','차주 반론','요청 초안'],colors=['#81dcc7','#e4c17f','#ff956b','#b49aff','#a2cdf8']
const urls=['910406/000095017025065632/hain-20250331.htm','910406/000119312522309599/d423508dex101.htm','910406/000091040623000114/exh101-secondamendmentto4t.htm'].map(x=>'https://www.sec.gov/Archives/edgar/data/'+x)
let quarter=3;let selected=0,edited='',timer=null
function panel(n){$('app').className='shell '+n}
function closeSide(){panel('')}
function pop(t,html){if(storyTimer)story(storyStep,false);if(timer)endReplay();$('heading').textContent=t;$('detail').innerHTML=html;if(!$('dialog').open)$('dialog').showModal();$('dialog').scrollTop=0}
function btn(t,fn){return '<button class="link" onclick="'+fn+'">'+t+ic('next')+'</button>'}
function esc(s){return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
function raw(i){pop(names[i]+' · 실행 원문','<p class="dim">2026. 12. 10 · '+times[i]+' 시작 · 저장된 답변</p><div style="white-space:pre-wrap">'+esc(answers[i]).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replaceAll(String.fromCharCode(96),'')+'</div>'+btn('전체 실행 순서','historyView()'))}
function info(){pop('이 자료에 대해','Hain Celestial의 공시와 신용약정서를 읽은 AI 심의관 다섯의 검토 기록입니다. 화면의 의견은 요약했고, 역할별로 당시 답변을 열어볼 수 있습니다. 차주 관점의 반론도 AI가 작성했습니다. 새 AI 호출이나 자료 요청 발송은 하지 않습니다.'+btn('저장된 실행 기록','historyView()'))}
function historyView(){pop('심의관 다섯의 검토 순서','<p>2026. 12. 10 · 실행 시작 시각 기준<br>같은 모델에 다섯 역할을 맡겼습니다. 앞선 심의관의 검토를 다음 심의관에게 전달했습니다.</p>'+times.map((t,i)=>btn('<span class="mono" style="color:'+colors[i]+'">'+t+'</span>'+names[i]+' · '+tasks[i],'raw('+i+')')).join('')+'<small>Hain Celestial · 2025년 3월 말 기준 · 저장 기록</small>')}
function questions(){pop('어느 답변을 볼까요?',['3월 말 한도는 왜 4.25배인가요?','공시만으로 다시 계산할 수 있나요?','EBITDA가 얼마나 줄면 한도에 닿나요?','구조조정비를 얼마나 더할 수 있나요?','회사에 어떤 자료를 요청해야 할까요?'].map((v,i)=>btn(v,'raw('+i+')')).join(''))}
function compare(){pop('두 심의관이 짚은 차이','<p class="g">하방 분석 · 어떤 조건에서 한도를 넘나</p><p>표시값 기준으로 약정 EBITDA가 약 0.47% 줄면 한도에 닿습니다. 실제 가산액이 얼마나 인정될지는 알 수 없습니다.</p><p class="m">차주 관점 검토 · 실제로 그만큼 줄여야 하나</p><p>분기 중 비용으로 잡은 금액과 약정상 다시 더한 금액은 다를 수 있습니다. 각 항목의 근거와 중복 여부를 확인해야 합니다.</p><p>두 심의관 모두 실제 위반 여부를 확정하지 않았습니다.</p>'+btn('계산 근거','raw(2)')+btn('차주 입장의 반론','raw(3)')+btn('요청 초안 검토','draft()'))}
let returned=false,changed=false,instruction=''
function rights(){pop('운용역 권한','<p>AI 심의관은 근거를 찾고 자료 요청 초안까지 작성합니다. 검토를 맡은 운용역은 문안을 직접 고치거나, 이유를 적어 보완을 요청할 수 있습니다.</p><p>이 화면에서는 수정과 보완 요청 기록이 현재 탭에만 남습니다. 재실행, 발송, 최종 승인은 지원하지 않습니다.</p>'+btn('요청 초안 열기','draft()'))}
function syncState(){revision();$('stage').textContent=returned?'보완 요청 · 미발송':changed?'수정본 · 미발송':'AI 초안 · 미발송';
 $('kicker').textContent=returned?'초안 보완 요청':changed?'운용역 수정본':'자료 보완 필요'
 $('ask').textContent=returned?'수정할 내용을 기록했습니다.':changed?'운용역이 요청 문안을 수정했습니다.':'서명된 준수확인서에 가산 내역과 상한 계산을 함께 요청합니다.'
 $('actlabel').innerHTML=ic('draft')+(returned?'재검토 대기 · 미발송':changed?'수정본 · 미발송':'자료 요청 · AI 초안')
}
function draft(){surface(false);
 pop('자료 요청 초안 · 미발송','<small>AI 심의관은 초안까지만 작성합니다. 운용역이 직접 고치거나 보완을 요청할 수 있습니다.</small><p style="margin-top:16px"><b>기본 요청</b>　서명된 준수확인서와 산출표<br><b class="g">반론 검토 후 추가</b>　프로젝트별 가산 내역, 중복 점검, 가산 전 EBITDA의 20% 한도 계산</p>'+(returned?'<p class="g">보완 요청 사유 · '+esc(instruction)+'</p>':'')+'<label>영문 요청 문안<textarea id="edit" lang="en" spellcheck="false"></textarea></label><div class="pair"><button class="tool" onclick="giveBack()">수정 요청</button><button class="primary" onclick="saveDraft()">수정본 남기기</button></div><p class="dim" id="msg" role="status">현재 탭에서만 보관됩니다.</p>'+btn('AI가 작성한 원문 보기','raw(4)'))
 $('edit').value=edited||answers[4].split(' (`filing-metrics.txt`')[0]+'.'
}
function saveDraft(){let text=$('edit').value.trim();if(!text||text===(edited||answers[4].split(' (`filing-metrics.txt`')[0]+'.')){$('msg').textContent='문안을 고친 다음 수정본을 남겨 주세요.';return}edited=text;changed=true;returned=false;syncState();saveOffice();$('dialog').close();work()}
function giveBack(){pop('자료 요청 초안 보완 요청','<label>어떤 근거를 더 확인해야 할까요?<textarea id="reason" placeholder="수정이 필요한 이유를 적어 주세요."></textarea></label><p id="msg" role="status">이 탭에 사유를 남깁니다. 업무실에서 사유와 함께 다시 검토할 수 있습니다.</p><div class="pair"><button class="tool" onclick="draft()">취소</button><button class="primary" onclick="recordReturn()">보완 요청 기록 남기기</button></div>')}
function recordReturn(){if(!$('reason').value.trim()){$('msg').textContent='보완 요청 사유를 적어 주세요.';return}instruction=$('reason').value.trim();returned=true;syncState();saveOffice();$('dialog').close();work()}
// GPT-6 Codex · 분기 말 4개 측정점. 중간선은 간격을 연결하며 각 분기 값만 선택한다.
const ratios=[3.74,3.87,4.06,4.23],limits=[5,5,5,4.25],dates=['24. 06','24. 09','24. 12','25. 03'],acc=['000095017024100992/hain-20240630','000095017024123246/hain-20240930','000095017025017025/hain-20241231']
const reports=acc.map(a=>'https://www.sec.gov/Archives/edgar/data/910406/'+a+'.htm').concat(urls[0])
function sources(){library(0)}
function guide(){pop('공시값과 약정 한도','<p>금빛 선은 당시 약정 한도, 푸른 선은 회사가 보고한 담보부 레버리지 비율입니다. 두 선 사이의 폭은 한도까지 남은 차이입니다.</p><p>각 분기 말의 공시값을 연결했습니다. 중간 날짜의 측정값은 없습니다. 분기를 누르면 해당 공시 원문이 열립니다.</p><p>2024년 12월 말부터 2025년 3월 말까지 공시값은 0.17배 올랐고 한도는 0.75배 낮아졌습니다. 두 변화로 한도까지의 차이가 0.92배 줄었습니다.</p><p>하방 검산은 2025년 3월 말 수치로 가정한 계산입니다. 검토 의견도 같은 시점의 문서에 근거합니다.</p>'+btn('공시와 약정서 열기','sources()'))}
function mode(m){
 $('chart').hidden=!m;$('historic').hidden=!!m
 $('trend').setAttribute('aria-pressed',String(!m));$('scenario').setAttribute('aria-pressed',String(!!m))
 if(m){choose(3,false);evidence(0);scale()}else{renderHistory()}
}
function choose(i,show=true){
 quarter=i
 let gap=limits[i]-ratios[i],prior=i?limits[i-1]-ratios[i-1]-gap:0
 $('margin').innerHTML=gap.toFixed(2)+'<small>배</small>'
 $('when').textContent='20'+dates[i].slice(0,2)+'년 '+Number(dates[i].slice(-2))+'월 말 한도까지'
 $('change').textContent=i?'직전 분기보다 '+prior.toFixed(2)+'배 감소':'비교 시작 분기'
 $('ref0').innerHTML='공시 비율 <b>'+ratios[i].toFixed(2)+'배</b>'
 $('ref2').innerHTML='약정 한도 <b>'+limits[i].toFixed(2)+'배</b>'
 $('driver').innerHTML=i===3?'<b>0.94배에서 0.02배로</b><span>공시 비율은 0.17배 올랐고, 약정 한도는 0.75배 낮아졌습니다.</span>':i?'<b>직전 분기 대비</b><span>한도는 5.00배로 같고 공시 비율이 '+prior.toFixed(2)+'배 올랐습니다.</span>':'<b>2024년 6월 말</b><span>연차보고서에 기재된 비율 3.74배를 기준으로 비교를 시작합니다.</span>'
 if(!show){renderHistory();return}
 renderHistory()
 if(i===3)evidence(0,true,$('ref0'));else oldDoc(i,false,$('ref0'))
}
function oldDoc(i,limit,from){surface(true);
 let val=ratios[i].toFixed(2)+':1.00',quote=limit?'… 5.00:1.00 until December 31, 2024 … '+quotes[8]:quotes[5+i]+' …'
 $('location').textContent='20'+dates[i]+' · '+(limit?'한도 일정':([32,34,40][i]+'쪽'))
 $('paper').innerHTML='<div class="paper"><div class="mono">FORM 10-'+(i?'Q':'K')+'　 /　 20'+dates[i]+'</div><h3>The Hain Celestial Group</h3><p>'+quote.replace(limit?'5.00:1.00':val,'<mark>'+(limit?'5.00:1.00':val)+'</mark>')+'</p><div class="credit"><span>SEC 원문 발췌</span><a href="'+reports[i]+'" target="_blank" rel="noreferrer">전문 열기 '+ic('arrow')+'</a></div></div>'
 $('note').innerHTML=ic('book')+'<div>이전 분기 자료입니다. 심의관 논의와 요청 초안은 2025년 3월 말 기준으로 유지됩니다.</div>'
 ;[0,1,2].forEach(j=>$('tab'+j).classList.remove('on'))
 if(innerWidth<=830)panel('doc');$('rightPanel').scrollTop=0;link(from)
}
function openPoint(limit,el){if(quarter===3)evidence(limit?2:0,true,el);else oldDoc(quarter,limit,el)}
function renderHistory(){
 let svg=$('historyChart'),w=svg.clientWidth,h=svg.clientHeight;if(!w||!h)return
 let small=w<470,pad=small?28:39,dy=small?29:32,xx=i=>pad+i*(w-2*pad)/3,yy=v=>dy+(5-v)*(h-2*dy-21)/1.26
 const hx=i=>xx(i).toFixed(2),ty=i=>yy(limits[i]),by=i=>yy(ratios[i])
 let make=t=>'M'+[0,1,2,3].map(i=>hx(i)+' '+(ty(i)*(1-t)+by(i)*t)).join('L')
 let s=''
 for(let i=0;i<4;i++)s+='<path d="M'+xx(i)+' '+(ty(i)-4)+'V'+(h-24)+'" stroke="#b7d1ff" opacity="'+(i===quarter?.55:.2)+'" stroke-dasharray="2 4"/>'
 for(const t of [0,1]){
 let stroke=t?'#94cdff':'#ffce86'
 s+='<path d="'+make(t)+'" fill="none" stroke="'+stroke+'" stroke-width="5" opacity=".12"/><path d="'+make(t)+'" stroke="'+stroke+'" fill="none" stroke-width="1.85"/>'
 for(let i=0;i<4;i++){
 let x=xx(i),y=t?by(i):ty(i),last=i===3
 if(i===quarter)s+='<circle cx="'+x+'" cy="'+y+'" r="11" fill="'+stroke+'" opacity=".17"/>'
 s+='<circle cx="'+x+'" cy="'+y+'" r="'+(i===quarter?4.2:3.4)+'" fill="'+stroke+'" stroke="#111937" stroke-width="1.5"/>'
 s+='<text x="'+x+'" y="'+(y+(t?20:-12))+'" text-anchor="middle" font-size="'+(small?12:14)+'" font-weight="610" fill="'+stroke+'">'+(t?ratios[i]:limits[i]).toFixed(2)+'</text>'
 }}
 svg.innerHTML=s
 $('points').innerHTML=dates.map((label,i)=>'<button style="left:'+xx(i)+'px;width:'+Math.min(xx(1)-xx(0),2*pad)+'px" onclick="choose('+i+')" aria-label="20'+label+' 공시 열기" aria-pressed="'+(quarter===i)+'"><span>'+label+'</span></button>').join('')
}
// GPT-6 Codex · 좌표와 기준값은 공시 표시값으로 계산
let glow,dim=[]
const threshold=(1-4.23/4.25)*100
let n=1,r=4.23/.99
function formula(){pop('담보부 레버리지 비율','<p>담보부 순부채를 고정하고 약정 EBITDA만 줄이는 가정입니다. 공시 비율이 반올림된 값이라면 실제 한도 도달 지점도 달라집니다.</p><p class="g">4.23 ÷ (1 − '+(n/100).toFixed(7)+') ≈ '+r.toFixed(n===.47?5:4)+'배</p><p>표시값으로 계산하면 약정 EBITDA가 약 0.4706% 줄 때 4.25배에 닿습니다. </p><p>이 계산만으로 실제 위반 여부를 판단할 수 없습니다.</p>'+btn('하방 분석 기록','raw(2)'))}
function setCut(value){
 if(typeof glow!=='undefined'&&glow){glow.cancel();dim.forEach(a=>a.cancel())}
 n=Number(value);$('cut').value=n
 r=n===threshold?4.25:4.23/(1-n/100)
 let over=r>4.25,at=r===4.25,t=over?'#ff9678':at?'#f5f0df':'#ffcd83'
 $('ratio').innerHTML=(at||!n?r.toFixed(2):r.toFixed(n===.47?5:4))+'<span>배</span>'
 $('delta').textContent=at?'한도 도달':n?n+'% 감소 가정':'감소 없음'
 $('verdict').textContent=at?'이 가정에서는 약정 한도에 닿습니다.':!n?'공시값은 한도보다 0.02배 낮습니다.':'이 가정에서는 한도보다 '+Math.abs(r-4.25).toFixed(n===.47?5:4)+'배 '+(over?'높습니다.':'낮습니다.')
 $('result').style.color=t;$('pct').textContent=n===threshold?'≈0.47%':n+'%'
 $('cut').style.setProperty('--pct',n*100/1.15+'%')
 ;['base','edge','one'].forEach((id,j)=>$(id).setAttribute('aria-pressed',String(n===[0,threshold,1][j])))
 scale()
}
function scale(){
 let w=$('axis').getBoundingClientRect().width;if(!w)return
 let a=w/6,b=w/2,d=w*(r-4.22)/.06,over=r>4.25,limitColor=over?'#ff8e6e':'#ffcd85'
 let s='<defs><linearGradient id="metal"><stop stop-color="#ffcf8e" stop-opacity="0"/><stop offset="1" stop-color="#ffbd6c"/></linearGradient><linearGradient id="haze" x2="0" y2="1"><stop stop-color="#ffb152" stop-opacity="0"/><stop offset="1" stop-color="#ffb152" stop-opacity=".21"/></linearGradient><pattern id="stripes" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="1.6" height="6" fill="#ff8f6b" /></pattern></defs>'
 s+='<rect x="'+a+'" y="4" width="'+(b-a)+'" height="29" fill="url(#haze)"/><path d="M'+a+' 13V7H'+b+'V13" fill="none" stroke="#efba71" stroke-width="1.3"/><rect x="0" y="30" width="'+w+'" height="7" rx="2" fill="#393835"/><rect x="0" y="30" height="7" width="'+a+'" fill="url(#metal)" opacity=".7"/><rect x="'+a+'" y="30" width="'+(b-a)+'" height="7" fill="#ffcc82"/>'
 if(over)s+='<rect x="'+b+'" y="27" height="13" width="'+(d-b)+'" fill="#ff7d562e"/><rect x="'+b+'" y="27" height="13" width="'+(d-b)+'" fill="url(#stripes)"/>'
 for(let i=0;i<=60;i++){let x=w*i/60;s+='<path d="M'+x+' 40v'+(i%10?i%5?4:7:10)+'" stroke="'+(i%10?'#56524a':'#928d85')+'"/>';if(i%10===0)s+='<text x="'+x+'" y="64" font-size="11" text-anchor="'+(!i?'start':i===60?'end':'middle')+'" fill="#a9a7a2">'+(4.22+i*.001).toFixed(2)+'</text>'}
 s+='<path d="M'+b+' 1V49" stroke="#fff9e9" stroke-width="2"/><circle cx="'+a+'" cy="33.5" r="9" fill="#fcb76033"/><circle cx="'+a+'" cy="33.5" r="5" fill="#ffd291" stroke="#302616" stroke-width="2"/>'
 let from=w*5/6
 if(d>a+1){
  for(let j=0;j<13;j++){
   let dy=j*1.98
   let stop=Math.min(b,d)
   s+='<path d="M'+a+' 30 L'+stop+' '+(30-dy*.84)+'" stroke="#ffcf86" stroke-opacity=".46" stroke-width=".68"/>'
   if(over)s+='<path d="M'+b+' '+(30-dy*.84)+' L'+d+' '+(31-dy*1.15)+'" stroke="#ff8b68" stroke-opacity=".5" stroke-width=".74"/>'
  }
 }
 s+='<path d="M'+from+' 2C'+from+' 24 '+d+' 14 '+d+' 33" fill="none" stroke="'+limitColor+'" stroke-dasharray="2 2"/><path transform="translate('+d+' 33.5)" d="M0 -7L7 0L0 7L-7 0Z" stroke="'+limitColor+'" stroke-width="2" fill="#161619"/>'
 $('axis').innerHTML=s
}
$('cut').oninput=e=>setCut(+e.target.value)
setCut(1);new ResizeObserver(scale).observe($('axis'))

function link(from){
 dim.forEach(a=>a.cancel());dim=[];glow?.cancel()
 const to=$('paper').querySelector('mark:not(.prefix)')
 if(innerWidth<=830||!to||!from||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),x=a.right+5,y=a.top+a.height/2,z=$('paper').getBoundingClientRect().left-3,h=b.top+b.height/2
 if(z<x||y<0||h<0||h>innerHeight)return
 const dx=(z-x)*.5
 const targets=[]
 for(const t of targets)if(!t.contains(from)&&!from.contains(t)){
 dim.push(t.animate([{opacity:1},{opacity:.17,offset:.14},{opacity:.17,offset:.75},{opacity:1}],{duration:1450}))
 }
 const wire=$('wire')
 wire.setAttribute('d','M'+x+' '+y+' C'+(x+dx)+' '+y+' '+(z-dx)+' '+h+' '+z+' '+h)
 let length=wire.getTotalLength()
 glow?.cancel()
 glow=wire.animate([{opacity:0,strokeDashoffset:length},{opacity:1,offset:.08},{opacity:1,strokeDashoffset:0,offset:.48},{opacity:1,strokeDashoffset:0,offset:.67},{opacity:0,strokeDashoffset:0}],{duration:1450})
 wire.style.strokeDasharray=length
}
function evidence(i,reveal=false,from=null,playing=false){
 if(quarter!==3)choose(3,false);
 selected=i
 if(reveal||(playing&&innerWidth>830))surface(true);
 ;[0,1,2].forEach(j=>$('tab'+j).classList.toggle('on',j===i))
 ;[0,2].forEach(j=>$('ref'+j).classList.toggle('on',j===i))
 $('counter').classList.toggle('on',i===1)
 let term=['4.23:1.00','20% of Consolidated EBITDA for such period','4.25:1.00'][i]
 let q=quotes[i].replace(term,'<mark>'+term+'</mark>')
 if(i===2)q='<span class="edition">제7조 본문 · 1차 개정</span><br>… '+quotes[3].replace('shall not','<mark class="prefix">shall not</mark>')+'<br><span class="edition">2차 개정 § 7.11(b)</span><br>'+q
 if(i===1)q=quotes[4].replace('any restructuring charges','<mark class="prefix">any restructuring charges</mark>')+' …<br>… '+q
 $('location').textContent=['분기보고서 · 40쪽','1차 개정 약정 · (a)(xiii)','신용약정 제7조 · 2차 개정 § 7.11(b)'][i]
 $('paper').innerHTML='<div class="paper"><div class="mono">'+['FORM 10-Q   /   MAR 31, 2025','EX 10.1   /   FIRST AMENDMENT','ARTICLE VII   /   § 7.11(b)'][i]+'</div><h3>'+['The Hain Celestial Group','Consolidated EBITDA','Consolidated Secured Leverage Ratio'][i]+'</h3><p>'+(i===1?'… ':'')+q+(i?' …':'')+'</p><div class="credit">'+(i===2?'<a target="_blank" rel="noreferrer" href="'+urls[1]+'">제7조 본문 열기</a>':'<span>SEC 원문 발췌</span>')+'<a target="_blank" rel="noreferrer" href="'+urls[i]+'">전문 열기 '+ic('arrow')+'</a></div></div>'
 $('note').innerHTML=ic('book','g')+'<div>'+['회사는 3월 말 약정을 지켰다고 보고했습니다. 첫 번째 4.23배가 담보부 레버리지 비율입니다.','이 조항에 따라 더할 수 있는 합계는 가산 전 약정 EBITDA의 20%까지입니다. 실제 가산액은 별도 자료가 필요합니다.','3월 말 기본 한도는 4.25배입니다. 인수 예외를 적용한 근거는 확보하지 못했습니다. 3차 개정의 4.75배는 6월 말 분기부터 적용됩니다.'][i]+'</div>'
 if(reveal||playing){
 if(innerWidth<=830&&reveal)panel('doc')
 $('rightPanel').scrollTop=0
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('paper').querySelector('mark').animate([{backgroundColor:'#fff4c6'},{backgroundColor:'#ffc162'},{backgroundColor:'#f7cf7e'}],{duration:1120})
 if(from)link(from)
 }
}
function expandDoc(){pop('근거 원문 · 발췌',$('paper').innerHTML+'<br>'+$('note').textContent)}
function resetView(){surface(false);mode(0);choose(3,false);closeSide();endReplay();setCut(1);evidence(0);$('main').scrollTop=$('rightPanel').scrollTop=0}
let flash=0,signal=-1,phase=-1
function endReplay(){clearInterval(timer);timer=null;phase=-1;$('play').innerHTML=ic('play')+'논의 재생';syncState();['down','counter','action'].forEach(id=>$(id).style.opacity=1)}
function replay(){if(timer){endReplay();return}phase=0;$('play').innerHTML=ic('stop')+'재생 중지';setCut(1);$('main').scrollTop=0
function tick(){if(phase===3){endReplay();return}
let p=phase++;$('kicker').textContent='논의 재생 · '+['하방 위험 계산','차주 입장 검토','자료 요청 정리'][p]
if(p===2)surface(false);if(p===0)mode(1);if(p<2)evidence(p,false,null,true);
;['down','counter','action'].forEach((id,i)=>{let el=$(id);el.style.opacity=i>p?.16:1;if(i===p){el.animate([{opacity:.2,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:480});el.scrollIntoView({block:'nearest',behavior:'smooth'})}})
}
tick();timer=setInterval(tick,3300)}
evidence(0);endReplay()
$('dialog').onclick=e=>{if(e.target===$('dialog'))$('dialog').close()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('dialog').open)closeSide()})
new ResizeObserver(renderHistory).observe($("graphwrap"));choose(3,false);mode(0);// GPT-6 Codex
function surface(doc){
 $('rightPanel').classList.toggle('readingDoc',doc)
 $('rightPanel').scrollTop=0
 if(innerWidth<=830)panel('doc')
}
function work(){surface(false)}
async function copyMemo(){try{await navigator.clipboard.writeText($('memo').value);$('copied').textContent='복사했습니다.'}catch{$('memo').select();$('copied').textContent='선택한 메모를 직접 복사해 주세요.'}}
function trace(i){
 let a=['서명된 준수확인서와 산출표','프로젝트별 가산액과 중복 여부','가산 전 EBITDA의 20% 상한 계산']
 let b=['공시값만으로는 담보부 순부채와 약정 EBITDA를 다시 계산할 수 없습니다. 서명본의 기준일과 산출표의 분자·분모를 공시값에 맞춰 봅니다.','구조조정비를 실제로 얼마나 더했는지 확인해야 합니다. 프로젝트별 금액을 대조해 같은 비용이 두 번 들어갔는지 봅니다.','해당 조항에 따른 가산액 합계를 가산 전 약정 EBITDA와 비교합니다. 계산에 사용한 기준액과 상한을 함께 확인합니다.']
 pop(a[i],'<p>'+b[i]+'</p>'+btn(i?'가산 조항 보기':'분기보고서 보기','showProof('+Number(i>0)+')')+btn('AI 검토 원문','raw('+(i?3:1)+')')+btn('영문 요청 초안 검토','draft()'))
}
function showProof(i){if(atPage!==1)go(1);$('dialog').close();evidence(i,true)}
function revision(){
 const box=document.querySelector('.revision')
 box.closest('.sheet').classList.toggle('changed',changed||returned)
 box.hidden=!(changed||returned)
 box.textContent=returned?'보완 요청 사유\n'+instruction:edited
 document.querySelector('.effect').hidden=changed||returned
}
const archives=[[{"n": 1, "role": "약정 기준", "doc": "Credit Agreement", "where": "제6.8조", "file": "data/dev_filings/nov/d861898dex101.htm", "block": 1210, "quote": "Section 6.8 Maximum Total Capitalization Ratio. The Borrower will not permit its Total Capitalization Ratio to be greater than 0.60 to 1.00 at the end of each fiscal quarter.", "quote_ok": true, "url": "https://www.sec.gov/Archives/edgar/data/1021860/000119312524217980/d861898dex101.htm", "origin": "run", "src": "nov.B.opus.4"}, {"n": 2, "role": "차주 보고값", "doc": "Form 10-Q (2026-09-30 종료 분기)", "where": "유동성 문단", "file": "data/dev_filings/nov/nov-20260930.htm", "block": 2285, "quote": "The credit facility contains a financial covenant establishing a maximum debt-to-capitalization ratio of 60%. As of September 30, 2026, the Company was in compliance with a debt-to-capitalization ratio of 23.7% and had no outstanding borrowings or letters of credit issued under the facility, resulting in $1.5 billion of available funds.", "quote_ok": true, "url": "https://www.sec.gov/Archives/edgar/data/1021860/000119312526435747/nov-20260930.htm", "origin": "run", "src": "nov.B.opus.4"}, {"n": 3, "role": "계약이 정한 증빙", "doc": "Credit Agreement", "where": "제5.6조 (a)", "file": "data/dev_filings/nov/d861898dex101.htm", "block": 1158, "quote": "(ii) the Form 10-Q filed with the SEC for such fiscal quarter end, and (iii) a Compliance Certificate duly executed by a Responsible Officer;", "quote_ok": true, "url": "https://www.sec.gov/Archives/edgar/data/1021860/000119312524217980/d861898dex101.htm", "origin": "run", "src": "nov.B.opus.4"}], [{"file": "data/dev_filings/boyd/d95524dex101.htm", "block": 2137, "quote": "(a) Maximum Consolidated Total Net Leverage Ratio. Commencing with the fiscal quarter ending December 31, 2025, Borrower shall not permit the Consolidated Total Net Leverage Ratio as of the last day of any fiscal quarter of Borrower to exceed 4.50 to 1.00.", "quote_ok": true, "url": "https://www.sec.gov/Archives/edgar/data/906553/000119312526017988/d95524dex101.htm", "where": "약정 제10.08조 (a)"}, {"file": "data/dev_filings/boyd/d95524dex101.htm", "block": 795, "quote": "(v) any Pre-Opening Expenses", "quote_ok": true, "url": "https://www.sec.gov/Archives/edgar/data/906553/000119312526017988/d95524dex101.htm", "where": "EBITDA 가산 항목 (v)"}, {"file": "data/dev_filings/boyd/d95524dex101.htm", "block": 1195, "quote": "“Pre-Opening Expenses” shall mean, with respect to any fiscal period, the amount of expenses (including Consolidated Interest Expense) incurred with respect to capital projects which are appropriately classified as “pre-opening expenses”", "quote_ok": true, "url": "https://www.sec.gov/Archives/edgar/data/906553/000119312526017988/d95524dex101.htm", "where": "개장 전 비용 정의"}, {"file": "data/dev_filings/boyd/bgc20260331_10q.htm", "block": 2960, "quote": "During the three months ended March 31, 2026 , project development, preopening and writedowns included $18.2 million of costs incurred related to demolition and asset writedowns and $2.0 million in preopening costs. During the three months ended March 31, 2025 , project development, preopening and writedowns were favorably impacted from $2.5 million in insurance proceeds related to an asset disposition and offset by $0.9 million related to preopening costs.", "quote_ok": true, "url": "https://www.sec.gov/Archives/edgar/data/906553/000143774926014192/bgc20260331_10q.htm", "where": "분기보고서 · 개장 전 비용"}]];
// GPT-6 Codex · 로컬 시안
const cases=[
 {name:'Hain Celestial',ko:'하인',date:'2025. 03. 31',why:'담보부 레버리지 한도까지 0.02배',next:'가산액 증빙 요청서 검토',kind:'pending',checks:['서명된 준수확인서와 기준일','담보부 순부채 및 약정 EBITDA 산출표','프로젝트별 가산액과 중복 여부','가산 전 EBITDA의 20% 상한 계산']},
 {name:'NOV Inc.',ko:'엔오브이',date:'2026. 09. 30',why:'공시 비율 23.7% · 서명본 확인 필요',next:'준수확인서 사본 요청',kind:'pending',checks:['해당 분기 준수확인서 사본','권한 있는 임원의 서명과 기준일'],request:'Please provide a copy of the Compliance Certificate for the quarter ended September 30, 2026, duly executed by a Responsible Officer pursuant to Section 5.6(a)(iii).',explain:'회사는 23.7%로 약정을 준수했다고 보고했습니다. 약정 제5.6조는 분기보고서와 서명된 준수확인서를 각각 요구합니다. 현재 검토 자료에는 서명본이 없어 실제 제출 여부를 알 수 없습니다.'},
 {name:'Boyd Gaming',ko:'보이드',date:'2026. 03. 31',why:'개장 전 비용 200만 달러의 가산 근거',next:'비용 분류와 약정 정의 대조',kind:'read',checks:['프로젝트별 개장 전 비용 분류 근거','실제 EBITDA 가산 내역과 중복 여부'],request:'Please provide a project-level breakdown of the $2.0 million in preopening costs reported for the quarter ended March 31, 2026. Identify amounts, if any, added back in covenant EBITDA and the relevant provision for each amount, and explain how duplicate adjustments were excluded.',explain:'회사가 공시한 개장 전 비용은 200만 달러입니다. 약정상 가산 항목에 개장 전 비용이 있어도 공시 금액 전체를 실제로 더했는지는 확인되지 않았습니다.'}
]
let storyTimer=null,storyStep=0;let current=0,atPage=0,book={records:[{},{},{}],events:[]},stored=true
try{let prior=window.KicSession?.mode==='demo'&&JSON.parse(sessionStorage.getItem('kic46.library'));if(prior?.records?.length===3&&Array.isArray(prior.events))book=prior}catch{stored=false}
const records=book.records
changed=!!records[0].changed;returned=!!records[0].returned;edited=records[0].edited||'';instruction=records[0].instruction||'';syncState()
function remember(i,what){
 book.events.unshift({i,what,t:new Date().toLocaleTimeString('ko-KR',{hour12:false})})
 try{if(window.KicSession?.mode==='demo')sessionStorage.setItem('kic46.library',JSON.stringify(book))}catch{stored=false}
 renderDesk();window.Office?.sync()
}
function saveOffice(){Object.assign(records[0],{changed,returned,edited,instruction});remember(0,returned?'요청 초안 보완 요청':'초안 수정본 보관')}
function status(i){
 let r=records[i],c=cases[i]
 if(r.review){let n=c.checks.length-c.checks.filter((_,j)=>r.review[j]?.proof?.trim()&&r.review[j]?.done===true).length;if(r.math?.[2])return ['reply','수치 재검토','산출표와 공시값 차이 확인'];return ['reply',n?'회신 검토 중':'담당자 판단 필요',n?'증빙 '+n+'항목 더 확인':'대조 메모 재검토']}
 if(r.returned)return ['changed','초안 보완 요청','보완 요청 사유 확인']
 if(r.changed)return ['changed','수정본 보관','수정한 요청서 확인']
 return [c.kind,c.kind==='read'?'조항 검토':'자료 보완',c.next]
}
function renderDesk(){
 stopStory()
 const term=$('findCase').value.trim().toLowerCase(),kind=$('kind').value
 let ids=cases.map((c,i)=>i).filter(i=>{let c=cases[i],a=status(i);return (kind==='all'||a[0]===kind||(kind==='changed'&&(records[i].changed||records[i].returned)))&&[c.name,c.date,c.ko,c.why,c.next,...c.checks,...a].join(' ').toLowerCase().includes(term)})
 if(ids.length&&!ids.includes(current))current=ids[0]
 $('qty').textContent=ids.length
 $('rows').innerHTML=ids.map(i=>{
 let c=cases[i],a=status(i)
 return '<div class="caseRow '+(current===i?'chosen':'')+'"><button class="pick" aria-pressed="'+(current===i)+'" onclick="pick('+i+')"><span class="firm"><i class="symbol sym'+i+'">'+['H','N','B'][i]+'</i><span><b>'+c.name+'</b><small>'+c.date+'</small></span></span><span class="why">'+c.why+'</span><span class="nextTask" data-status="'+a[1]+'">'+a[2]+'</span><span class="badge '+a[0]+'">'+a[1]+'</span></button><button class="openCase" onclick="go('+(i+1)+')" aria-label="'+c.name+' 상세 열기">'+ic('next')+'</button></div>'
 }).join('')||'<div class="empty">조건에 맞는 안건이 없습니다. <button onclick="clearFilters()">전체 보기</button></div>'
 $('focusCase').hidden=!ids.length
 $('quick').hidden=!ids.length; $('inbox').classList.toggle('noHits',!ids.length)
 if(ids.length){preview(current);quickLinks(current)}
}
function clearFilters(){$('findCase').value='';$('kind').value='all';renderDesk()}
function pick(i){current=i;renderDesk();document.querySelector('.chosen .pick').focus({preventScroll:true});if(innerWidth<740)$('focusCase').scrollIntoView({block:'nearest'})}
$('findCase').oninput=renderDesk;$('kind').onchange=renderDesk
function preview(i){
 let c=cases[i],r=records[i]
 let fig=i===0?'<div class="figure"><div class="figtitle"><div class="figureLabel">한도 여유 <b>0.94 → 0.02배</b></div><div class="keys"><span>약정 한도</span><span>공시 비율</span></div></div><div id="plotWrap"><svg id="silk" role="img" aria-label="약정 한도와 공시 비율의 분기별 변화"></svg><div id="dateLinks"></div></div><div class="gapLegend">분기별 차이 · 배</div></div>':
 '<div class="figure altFig"><div class="figureLabel">'+(i===1?'총자본 대비 부채 비율':'개장 전 비용 · 전년 동기 비교')+'</div>'+ (i===1?bar('공시 비율','23.7%',39.5)+bar('약정 한도','60%',100):bar('2025년 1분기','90만 달러',45)+bar('2026년 1분기','200만 달러',100))+'</div>'
 let prose=i===0?
 '<div class="duo"><button onclick="raw(2)"><b>'+ic('trend')+'하방 분석</b><span>담보부 순부채가 같고 EBITDA가 1% 줄면 <strong>4.27배</strong>로 한도를 넘습니다.</span></button><button onclick="raw(3)"><b>'+ic('reply')+'차주 관점 검토</b><span>1%를 뺄 근거가 있나요? 약정상 다시 더할 수 있는 비용부터 확인해야 합니다.</span></button></div><button class="outcome" onclick="trace(1)">'+ic('draft')+'<span><b>요청서에 추가</b> 프로젝트별 가산액 · 중복 여부 · 20% 상한 계산</span>'+ic('next')+'</button>':
 '<div class="context">'+c.explain+'</div><button class="outcome" onclick="proof('+i+','+(2)+')">'+ic('book')+'<span>근거 확인　'+(i===1?'제5.6조 (a)(iii)':'개장 전 비용의 약정상 정의')+'</span>'+ic('next')+'</button>'
 $('focusCase').innerHTML='<div class="briefHead"><h2>'+c.name+'</h2>'+(i===0?'<button class="saved" id="startStory" onclick="story(0,true)">'+ic('play')+' AI 심의관 논의 재생 · 저장 기록</button>':'<span class="saved">공시와 약정 발췌</span>')+'<button class="enter" onclick="go('+(i+1)+')">안건 열기 '+ic('next')+'</button></div><div class="briefBody">'+fig+'<div class="opinions"><div id="defaultTalk">'+prose+'</div><div id="replayPanel" hidden></div></div></div><div class="briefFoot"><span>'+(r.review?(r.returned?'초안 보완 요청 · ':r.changed?'수정본 보관 · ':'')+'회신 검토 · '+status(i)[2]:r.returned?'보완 요청 사유 · '+esc(r.instruction):r.changed?'수정본 보관 · 미발송':i===0?'회사 보고 기준 준수 · 산출표가 없어 재계산 보류':'공개 자료만으로 실제 이행 여부를 확정할 수 없습니다.')+'</span><button onclick="reply('+i+')">'+ic('swap')+' 회신 대조</button><button onclick="editCase('+i+')">'+ic('draft')+(r.returned?' 보완 요청 사유 확인':r.changed?' 수정본 검토':' 요청 초안 검토')+'</button></div>'
 if(!i)drawSilk()
}
function bar(a,b,n){return '<div class="barLine">'+a+'<b>'+b+'</b><div><i style="width:'+n+'%"></i></div></div>'}
// GPT-6 Codex
function drawSilk(){
 const svg=$('silk');if(!svg||!svg.clientWidth)return
 const w=svg.clientWidth,h=svg.clientHeight,pad=w<370?29:38,f=i=>pad+(w-pad*2)*i/3,y=v=>24+(5-v)*(h-52)/1.26
 let s=''
 for(let i=0;i<4;i++)s+='<path d="M'+f(i)+' 23V'+(h-8)+'" stroke="#c0dbff" opacity=".24" stroke-dasharray="2 4"/>'
 for(const [k,series] of [limits,ratios].entries()){
  const color=k?'#91d7ff':'#ffcc77'
  const d='M'+series.map((v,i)=>f(i)+','+y(v)).join('L')
  s+='<path d="'+d+'" stroke="'+color+'" stroke-linejoin="round" stroke-width="2.4" fill="none"/>'
  series.forEach((v,i)=>{
   if(i===3)s+='<circle cx="'+f(i)+'" cy="'+y(v)+'" r="10" fill="'+color+'" opacity=".16"/>'
   s+='<circle cx="'+f(i)+'" cy="'+y(v)+'" r="4.1" fill="'+color+'" stroke="#162451"/><text x="'+f(i)+'" y="'+(y(v)+(k?20:-10))+'" text-anchor="middle" fill="'+color+'" font-size="13" font-weight="650">'+v.toFixed(2)+'</text>'
  })
 }
 svg.innerHTML=s
 const links=$('dateLinks')
 links.innerHTML=dates.map((d,i)=>'<button title="20'+d+' 공시 발췌 보기" aria-label="20'+d+' 공시 열기, 한도까지 '+(limits[i]-ratios[i]).toFixed(2)+'배" style="left:'+f(i)+'px;width:'+pad*2+'px" onclick="library(0,'+(3-i)+')"><span>'+d+'</span><b>'+(limits[i]-ratios[i]).toFixed(2)+'배</b></button>').join('')
}
new ResizeObserver(drawSilk).observe($('focusCase'))
function home(i=current,push=true){
 if($('dialog').open)$('dialog').close()
 if($('vault').open)$('vault').close()
 if($('workshop').open)$('workshop').close()
 if(timer)endReplay()
 stopStory()
 current=i;atPage=-1
 $('desk').hidden=true;$('app').hidden=true;$('astra').hidden=false
 window.AstraDesk?.select(i);window.Office?.sync()
 if(push&&location.hash!=='#home'+i)history.pushState(null,'','#home'+i)
 window.scrollTo(0,0)
}
function go(page){
 $('astra').hidden=true
 if($('workshop').open)$('workshop').close()

 stopStory()
 if($('dialog').open)$('dialog').close()
 if(timer)endReplay()
 if(page){current=page-1;if(!document.querySelectorAll('.chosen .openCase')[0]?.getAttribute('aria-label').startsWith(cases[current].name)){clearFilters()}}
 atPage=page
 $('desk').hidden=page===1;$('app').hidden=page!==1;$('inbox').hidden=!!page;$('other').hidden=page<2
 if(page===1)resetView()
 else if(page>1)detailCase(current)
 else{closeSide();renderDesk();if(!$('rows').querySelector('.chosen'))clearFilters()}
 if(location.hash!=='#'+page)history.pushState(null,'','#'+page)
 window.scrollTo(0,0)
}
window.onpopstate=()=>{if(/^#[0123]$/.test(location.hash))go(+location.hash.slice(1));else home(/^#home[012]$/.test(location.hash)?+location.hash.slice(-1):0,false)}
function detailCase(i){
 let c=cases[i]
 $('other').innerHTML='<button class="returnDesk" onclick="home()">‹ 업무실로</button><div class="headingRow"><h1>'+c.name+'</h1><span class="muted">'+c.date+'</span><button class="enter" onclick="reply('+i+')">회신 대조</button></div><div class="detailLayout"><section><h2>'+c.why+'</h2><p>'+c.explain+'</p><h3>근거 문서</h3>'+archives[i-1].map((q,j)=>'<button class="sourceLine" onclick="proof('+i+','+j+')"><b>'+q.where+'</b><span>'+esc(q.quote)+'</span>원문 보기 ↗</button>').join('')+'</section><section><h2>'+status(i)[2]+'</h2><p>'+c.checks.join('<br>')+'</p><button class="enter" onclick="editCase('+i+')">요청 초안 검토 '+ic('next')+'</button><p class="muted">발송하지 않습니다.</p><button class="memo" onclick="reply('+i+')">회신 근거 대조</button><button class="memo" onclick="logBook()">작업 기록 열기</button></section></div>'
}
function proof(i,j){
 let d=archives[i-1][j]
 pop(cases[i].name+' · '+d.where,'<p class="quoteText" lang="en">'+esc(d.quote)+'</p><a class="link" href="'+d.url+'" target="_blank" rel="noreferrer">SEC 원문 열기 ↗</a>'+btn('안건 검토','go('+(i+1)+')'))
}
function scopeNote(){pop('운용역의 검토함','<p>기준일이 서로 다른 공개 자료 세 건을 모았습니다. Hain은 다섯 역할로 진행한 AI 검토 기록을, NOV와 Boyd는 기존 작업에서 공시와 약정을 발췌한 내용을 보여줍니다.</p><p>운용역은 요청서를 고치거나 보완 요청하고 회신과 근거를 대조할 수 있습니다. AI는 서명 진위나 약정 준수를 확정할 수 없습니다.</p><p>이 화면은 발송하거나 서버에 저장하지 않습니다. 공개 자료로만 테스트해 주세요. '+(stored?'수정본과 대조 기록은 현재 탭에 남습니다.':'브라우저 저장소가 차단되어 새로고침하면 기록이 사라집니다.')+'</p>')}
function logBook(){
 pop('작업 기록','<p class="dim">'+(stored?'현재 탭에서 남긴 기록':'이 화면을 닫으면 기록이 사라집니다.')+'</p>'+(book.events.map(e=>btn(esc(e.t+'　'+cases[e.i].name+' · '+e.what),'go('+(e.i+1)+')')).join('')||'<p>아직 수정하거나 대조한 항목이 없습니다.</p>')+btn('Hain · AI 심의관 다섯의 저장 기록','historyView()'))
}
function editCase(i){
 if(!i){draft();return}
 let r=records[i]
 pop(cases[i].name+' · 요청 초안', (r.returned?'<p>보완 요청 사유　'+esc(r.instruction)+'</p>':'')+'<label>영문 요청 문안<textarea id="customEdit" lang="en"></textarea></label><label>보완 요청 사유<input id="returnReason" placeholder="보완 요청하는 경우에만 입력"></label><p id="warn">현재 탭에만 보관하며 발송하지 않습니다.</p><div class="pair"><button onclick="keepCase('+i+',true)">보완 요청</button><button class="primary" onclick="keepCase('+i+',false)">수정본 남기기</button></div>')
 $('customEdit').value=r.edited||cases[i].request
}
function keepCase(i,reject){
 let text=$('customEdit').value.trim(),reason=$('returnReason').value.trim(),r=records[i]
 if(reject?!reason:!text||text===(r.edited||cases[i].request)){$('warn').textContent=reject?'보완 요청 사유가 필요합니다.':'문안을 먼저 수정해 주세요.';return}
 if(reject)r.instruction=reason;else{r.edited=text;r.changed=true}
 r.returned=reject;remember(i,reject?'초안 보완 요청':'초안 수정본 보관');$('dialog').close();if(atPage>1)detailCase(i)
}
function reply(i){
 const c=cases[i],r=records[i]
 pop(c.name+' · 회신 대조','<p>회신에서 확인한 문장과 출처를 해당 항목에 적어 주세요. 근거를 남긴 항목만 직접 확인 표시할 수 있습니다.</p><small>공개 자료로만 테스트해 주세요. 약정 준수 여부는 별도 판단이 필요합니다.</small>'+c.checks.map((a,j)=>'<div class="checkLine"><label for="quote'+j+'">'+a+'</label><input id="quote'+j+'" placeholder="문서명, 위치와 근거 문장" oninput="invalidate('+j+')"><label><input type="checkbox" id="done'+j+'" onchange="progress('+i+')"> 운용역이 근거 대조</label></div>').join('')+'<p id="remain" role="status"></p><div class="pair"><button onclick="dialog.close()">취소</button><button class="primary" id="saveReply" onclick="keepReply('+i+')">검토함에 기록</button></div>')
 c.checks.forEach((a,j)=>{let prev=r.review?.[j];$('quote'+j).value=prev?.proof||'';$('done'+j).checked=!!prev?.done;$('done'+j).disabled=!prev?.proof;$('quote'+j).oninput=()=>{invalidate(j);progress(i)}})
 if(!i){
  $('remain').insertAdjacentHTML('beforebegin','<details id="mathBox"><summary>산출표로 공시 비율 다시 계산</summary><p>분기 말 담보부 순부채와 최근 네 분기의 약정 EBITDA를 같은 통화와 단위로 입력하세요. 산출표 근거를 대조한 뒤 계산합니다.</p><label>담보부 순부채<input id="numer" inputmode="decimal"></label><label>약정 EBITDA<input id="denom" inputmode="decimal"></label><div id="mathResult" role="status"></div></details>')
  if(r.math){$('numer').value=r.math[0];$('denom').value=r.math[1];$('mathBox').open=true}
  $('numer').oninput=$('denom').oninput=calcReply
 }
 progress(i)
}
function invalidate(j){if(j===1&&$('numer')){$('numer').value=$('denom').value=''}$('done'+j).checked=false;$('done'+j).disabled=!$('quote'+j).value.trim()}
function progress(i){
 if(!i)calcReply()
 let open=cases[i].checks.filter((a,j)=>!$('quote'+j).value.trim()||!$('done'+j).checked)
 $('remain').textContent=open.length?'추가 확인 '+open.length+'건 · '+open.join(' / '):'항목별 대조 기록이 준비됐습니다. 담당자 판단이 필요합니다.'
}
function keepReply(i){
 let r=records[i],v=cases[i].checks.map((a,j)=>({proof:$('quote'+j).value.trim(),done:!!$('quote'+j).value.trim()&&$('done'+j).checked}))
 if(!v.some(x=>x.proof)){$('remain').textContent='회신 근거를 한 곳 이상 적어 주세요.';return}
 if(r.review&&r.review.some((x,j)=>x.proof&&!v[j].proof)){$('remain').textContent='기존 근거를 지우려면 정정 사유와 새 근거를 함께 적어 주세요.';return}
 if(!i){
  let math=calcReply()
  if(!math&&($('numer').value||$('denom').value)){$('mathBox').open=true;$('mathResult').scrollIntoView({block:'nearest'});return}
  r.math=math
 }
 r.review=v;remember(i,'회신 대조 · '+status(i)[2]);$('dialog').close();$('kind').value='all';$('findCase').value='';if(atPage===-1)home(i);else{current=i;go(0)}
}
// GPT-6 Codex · 보관된 발췌를 문서 단위로 정리
const docs=[]
function addDoc(owner,type,title,where,key,note,url,parts){
 docs.push({owner,type,title,where,key,note,url,parts})
}
for(let i=3;i>=0;i--){
 const value=ratios[i].toFixed(2)
 addDoc(0,'공시','20'+dates[i]+' '+(i?'분기보고서':'연차보고서'),(i?'10-Q':'10-K')+' · '+[32,34,40,40][i]+'쪽',value+'배','회사가 보고한 담보부 레버리지 비율은 '+value+'배입니다.'+(i===3?' 같은 수치가 두 번 나옵니다. 첫 번째가 담보부 비율입니다.':''),reports[i],[['담보부 레버리지 비율',quotes[i===3?0:5+i],value+':1.00']])
}
addDoc(0,'약정','2차 개정 약정','제7.11조 (b)','4.25배','2025년 3월 말 기본 한도입니다. 금지 문구는 1차 개정 약정의 제7조 본문에서 함께 확인하세요.',urls[2],[['담보부 레버리지 한도',quotes[2],'4.25:1.00']])
addDoc(0,'약정','1차 개정 약정','EBITDA · (a)(xiii)','20%','구조조정비 등 해당 항목의 합계는 가산 전 약정 EBITDA의 20%까지입니다. 실제 가산 금액은 별도 내역이 필요합니다.',urls[1],[['가산 대상',quotes[4],'any restructuring charges'],['가산 상한',quotes[1],'20% of Consolidated EBITDA'],['제7조 본문',quotes[3],'shall not']])
const [novDocs,boy]=archives
addDoc(1,'공시','2026. 09 분기보고서','10-Q · 유동성','23.7%','NOV는 총자본 대비 부채 비율을 23.7%로 보고했습니다.',novDocs[1].url,[['회사가 보고한 비율',novDocs[1].quote,'23.7%']])
addDoc(1,'약정','신용약정','제6.8조 · 제5.6조 (a)','60%','약정은 비율 한도와 서명된 준수확인서 제출 의무를 각각 정합니다. 실제 제출 여부는 이 조항만으로 알 수 없습니다.',novDocs[0].url,[[novDocs[0].where,novDocs[0].quote,'0.60 to 1.00'],[novDocs[2].where,novDocs[2].quote,'Compliance Certificate duly executed by a Responsible Officer']])
addDoc(2,'공시','2026. 03 분기보고서','10-Q · 개장 전 비용','200만 달러','회사가 공시한 개장 전 비용은 전년 동기 90만 달러에서 200만 달러로 늘었습니다. 실제 가산액은 확인되지 않았습니다.',boy[3].url,[['개장 전 비용',boy[3].quote,'$2.0 million in preopening costs']])
addDoc(2,'약정','개정 신용약정','EBITDA · (v) 및 제10.08조','가산 조건','비용이 약정상 개장 전 비용에 해당하는지 프로젝트별로 확인해야 합니다. 총순레버리지 비율 한도는 별도 조항입니다.',boy[1].url,[[boy[1].where,boy[1].quote,'Pre-Opening Expenses'],[boy[2].where,boy[2].quote,'capital projects'],[boy[0].where,boy[0].quote,'4.50 to 1.00']])
cases.forEach((c,i)=>$('company').add(new Option(c.name,i)))
function fileIcon(d){
 return '<span class="docIcon '+(d.type==='약정'?'contract':'')+'">'+ic(d.type==='공시'?'files':'book')+'</span>'
}
// GPT-6 Codex · 검토함과 상세 화면에서 같은 메모를 읽는다.
const noteData=[
 ['한도 인하의 영향이 더 컸습니다','직전 분기보다 한도가 0.75배 낮아지고 공시 비율은 0.17배 올라 여유가 0.92배 줄었습니다.','공시만으로는 재계산이 어렵습니다. 서명된 확인서와 산출표에서 실제 가산액을 확인하세요.',[0,4,5]],
 ['분기보고서만으로는 제출 여부를 알 수 없습니다','약정은 분기보고서와 별도로 권한 있는 임원이 서명한 확인서를 요구합니다.','준수확인서 사본을 받아 임원의 서명 권한과 기준일을 확인하세요.',[6,7]],
 ['개장 전 비용과 실제 가산액을 구분해야 합니다','공시한 200만 달러 중 약정 EBITDA에 실제로 더한 금액은 확인되지 않았습니다.','프로젝트별로 약정 정의에 맞는 비용인지, 같은 금액을 두 번 더했는지 확인하세요.',[8,9]]
]
function summaryFor(i){
 const [question,fact,next,refs]=noteData[i],c=cases[i],r=records[i]
 const missing=c.checks.map((_,j)=>j).filter(j=>!(r.review?.[j]?.proof?.trim()&&r.review[j].done===true))
 let title=question,body=fact,todo=next,action=i===2?'약정 정의 확인':'요청 초안 검토',fn=i===2?'library(2,9)':'editCase('+i+')'
 if(r.changed||r.returned){
  title=r.returned?'요청 초안을 돌려보냈습니다':'수정한 요청서가 있습니다'
  body=r.returned?'보완 요청 사유 · '+r.instruction:'운용역이 수정한 초안입니다. 아직 발송하지 않았습니다.'
  todo='필요한 증빙이 요청 문안에 모두 들어갔는지 확인하세요.'
  action=r.returned?'보완 요청 사유와 초안 보기':'수정본 검토';fn='editCase('+i+')'
 }
 if(r.review){
  let n=c.checks.length-missing.length
  title=missing.length?'증빙 '+missing.length+'건을 더 확인해야 합니다':'대조한 근거를 검토할 차례입니다'
  body='운용역이 '+c.checks.length+'개 항목 중 '+n+'개를 대조했습니다.'
  todo=missing.length?'남은 항목 · '+missing.map(j=>c.checks[j]).join(', '):'증빙 대조를 마쳤습니다. 약정 준수 여부는 담당자가 판단합니다.'
  fn='resumeCheck('+i+','+(missing[0]??0)+')';action=missing.length?'남은 항목 확인':'대조 내역 보기'
  if(r.math?.[2]){title='산출표와 공시 비율이 다릅니다';body='입력한 금액으로 계산한 비율이 공시값 4.23배와 다릅니다. 단위와 산출 근거를 확인하세요.';fn='resumeCheck(0,-1)';action='검산값 비교'}
 }
 return {title,body,todo,action,fn,refs,missing}
}
function resumeCheck(i,j){
 reply(i)
 const el=j<0?$('numer'):$('quote'+j)
 el.focus({preventScroll:true});el.scrollIntoView({block:'center'})
}
function quickLinks(i){
 const m=summaryFor(i),c=cases[i]
 $('quick').innerHTML='<div class="quickHead"><h2>검토 메모</h2><span>'+c.name+'</span><button class="fullNote" onclick="memo('+i+')">'+ic('draft')+' 내부 보고용</button></div><article class="noteCard"><div class="noteBody"><h3>'+esc(m.title)+'</h3><p>'+esc(m.body)+'</p><p class="toDo">'+esc(m.todo)+'</p></div><div class="noteTools"><div class="refSet">'+m.refs.map(j=>'<button title="'+docs[j].title+'" onclick="library('+i+','+j+')">'+(docs[j].type==='공시'?'공시':i?'약정':j===4?'한도':'가산')+'</button>').join('')+'</div><button class="doNow" onclick="'+m.fn+'">'+m.action+ic('next')+'</button></div></article>'
}
function memo(i=0){
 const m=summaryFor(i),r=records[i],c=cases[i]
 let lines=[c.name+'　|　'+c.date,'약정 준수 여부 미확정','',c.why,noteData[i][1]]
 if(i===0)lines.push('회사는 약정 준수를 보고했습니다. 공시만으로는 담보부 레버리지 비율을 다시 계산할 수 없습니다.')
 if(r.review){
  lines.push('','회신 대조 내역')
  c.checks.forEach((v,j)=>lines.push((m.missing.includes(j)?'미확인':'대조함')+' · '+v+(r.review[j]?.proof?' — '+r.review[j].proof:'')))
  if(r.math)lines.push('운용역 입력값 기준 · '+r.math[0]+' ÷ '+r.math[1]+' · '+(r.math[2]?'표시 비율과 차이 있음':'소수 둘째 자리까지 공시값과 일치'))
 }
 lines.push('','후속 조치',m.todo)
 if(r.math?.[2])lines.push(m.body)
 if(r.returned)lines.push('초안 보완 요청 · '+r.instruction)
 else if(r.changed)lines.push('수정본 보관 · 미발송')
 lines.push('','근거 문서',...(i===0?[1,...m.refs]:m.refs).map(j=>docs[j].title+' · '+docs[j].where+'\n'+docs[j].url))
 pop(c.name+' · 내부 검토 메모','<p class="dim">현재 검토 기록을 반영했습니다. 복사 전 기재 내용과 출처를 확인하세요.</p><textarea id="memo" readonly></textarea><div class="pair"><span id="copied" role="status"></span><button class="primary" onclick="copyMemo()">메모 복사</button></div>')
 $('memo').value=lines.join('\n')
}
let docID=0
function library(owner=-1,id=-1){
 stopStory()
 if(timer)endReplay()
 if($('dialog').open)$('dialog').close()
 $('company').value=String(owner);$('query').value='';$('category').value=''
 docID=id>=0?id:docs.findIndex(d=>d.owner===(owner<0?current:owner))
 $('vault').classList.toggle('showDoc',id>=0)
 $('vault').showModal()
 listDocs()
 document.querySelector('#documents [aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 if(id<0&&innerWidth>740)$('query').focus()
}
function closeVault(){$('vault').close()}
function clearDocs(){$('company').value='-1';$('query').value='';$('category').value='';listDocs()}
function listDocs(){
 const tokens=$('query').value.trim().toLowerCase().split(/\s+/),k=$('category').value,o=+$('company').value
 let ids=docs.map((d,id)=>id).filter(id=>{
  const d=docs[id],hay=[cases[d.owner].name,cases[d.owner].ko,d.title,d.where,d.type,d.note,d.key,d.parts.flat().join(' ')].join(' ').toLowerCase()
  return (o<0||d.owner===o)&&(!k||d.type===k)&&tokens.every(t=>hay.includes(t))
 })
 $('hits').textContent='문서 '+ids.length+'건'
 if(!ids.includes(docID))docID=ids[0]
 $('documents').innerHTML=ids.map(id=>{
  const d=docs[id]
  return '<button data-doc="'+id+'" onclick="showDoc('+id+',true)">'+fileIcon(d)+'<span><small>'+cases[d.owner].name+' · '+d.type+'</small><b>'+d.title+'</b><small>'+d.where+'</small></span>'+ic('next')+'</button>'
 }).join('')||'<div class="empty">일치하는 문서가 없습니다.<br><button onclick="clearDocs()">전체 문서 보기</button></div>'
 $('documents').scrollTop=0;showDoc(docID,false)
}
function showDoc(id,open){
 docID=id
 if(open)$('vault').classList.add('showDoc')
 document.querySelectorAll('#documents button[data-doc]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.doc===id)))
 const d=docs[id],box=$('excerpt')
 box.scrollTop=0
 if(!d){box.innerHTML='';return}
 box.innerHTML='<button class="toList" onclick="backDocs()">‹ 문서 목록</button><div class="docTop"><span>'+cases[d.owner].name+'　/　'+d.type+'</span><a target="_blank" rel="noreferrer" href="'+d.url+'">SEC 원문 열기 ↗</a></div><h2>'+d.title+'</h2><div class="where">'+d.where+'</div><div class="docNote">'+d.note+'</div><article class="sourcePage"><small>SEC 원문 발췌</small>'+d.parts.map(([title,q,term])=>'<h3>'+title+'</h3><p lang="en">'+esc(q).replace(esc(term),'<mark>'+esc(term)+'</mark>')+'</p>').join('')+'</article><div class="docBottom">'+([4,5].includes(id)?'<button onclick="showDoc('+(9-id)+',true)">관련 조항 · '+docs[9-id].title+'</button>':'')+'<button class="enter" onclick="visitDoc('+d.owner+')">안건에서 확인 '+ic('next')+'</button></div>'
 if(open&&innerWidth>740)document.querySelector('#documents [aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 if(open&&innerWidth<=740)box.querySelector('.toList').focus()
 if(open&&!document.querySelector('#documents [aria-pressed=true]')){$('query').value='';$('category').value='';listDocs()}
}
function backDocs(){$('vault').classList.remove('showDoc');document.querySelector('#documents [aria-pressed=true]')?.focus()}
function visitDoc(i){
 const id=docID;closeVault();go(i+1)
 if(i===0){if(id<4)choose(3-id);else evidence(id===4?2:1,true)}
 else document.querySelectorAll('#other .sourceLine')[id===6?1:id===7?0:id===8?3:1]?.scrollIntoView({block:'center'})
}
$('query').oninput=listDocs;$('category').onchange=listDocs;$('company').onchange=listDocs
$('vault').addEventListener('click',e=>{if(e.target===$('vault'))closeVault()})

try{history.replaceState(null,'',location.hash||'#home0')}catch{};window.onpopstate()
function stopStory(){
 clearInterval(storyTimer);storyTimer=null
 if($('startStory')){$('startStory').innerHTML=ic('play')+' AI 심의관 논의 재생 · 저장 기록';$('replayPanel').hidden=true;$('defaultTalk').hidden=false}
}
function story(j,playing){
 clearInterval(storyTimer);storyTimer=null;storyStep=j
 let texts=[
 '2차 개정 약정에서 3월 말 기본 한도 4.25배를 확인했습니다. 작년 말의 5.00배를 이번 분기에 적용할 수 없습니다.',
 '회사가 보고한 값은 4.23배입니다. 담보부 순부채와 약정 EBITDA를 확인할 산출표가 없어 독립적으로 계산하지 못했습니다.',
 '표시값 기준으로 한도까지 0.02배 남았습니다. 순부채가 같고 약정 EBITDA가 1% 줄면 약 4.27배가 됩니다.',
 '1%는 가정입니다. 회사가 비용으로 처리한 금액 중 얼마를 약정상 다시 더했는지 확인해야 합니다.',
 '서명된 확인서와 산출표에 더해 프로젝트별 가산 내역과 중복 점검 결과, 20% 상한 계산을 요청하는 초안을 작성했습니다.'
 ]
 $('defaultTalk').hidden=true;$('replayPanel').hidden=false
 $('startStory').innerHTML=ic('stop')+' 논의 요약으로'
 $('startStory').onclick=()=>{stopStory();$('startStory').onclick=()=>story(0,true)}
 $('replayPanel').innerHTML='<div class="steps">'+names.map((n,k)=>'<button class="'+(j===k?'now':k<j?'earlier':'')+'" onclick="story('+k+',false)">'+n+'</button>').join('')+'</div><div class="stepTime">2026. 12. 10　'+times[j]+' 시작 · 저장된 답변 요약</div><p>'+texts[j]+'</p><div class="pair"><button onclick="raw('+j+')">실행 원문 ↗</button><button onclick="story('+(j===4?0:j)+','+(!playing)+')">'+(playing?'Ⅱ 일시 정지':j===4?'처음부터 재생':'▶ 이어서 재생')+'</button><button onclick="'+(j===4?'draft()':'story('+(j+1)+',false)')+'">'+(j===4?'요청 초안 검토':'다음 의견')+' ›</button></div>'
 if(playing&&j<4)storyTimer=setTimeout(()=>story(j+1,j<3),4200)
}
function calcReply(){
 const a=$('numer').value.trim(),b=$('denom').value.trim(),msg=$('mathResult')
 if(!$('done1').checked||!$('quote1').value.trim()){msg.textContent='산출표 근거와 대조 표시가 필요합니다.';return null}
 const valid=x=>/^[0-9]{1,15}(\.[0-9]{1,6})?$/.test(x)
 const scaled=x=>BigInt(x.split('.')[0]+(x.split('.')[1]||'').padEnd(6,'0'))
 if(!valid(a)||!valid(b)||scaled(b)===0n){msg.textContent='분자는 0 이상, 분모는 0보다 큰 수를 입력하세요. 쉼표 없이 정수 15자리, 소수 6자리까지 계산합니다.';return null}
 let x=scaled(a),y=scaled(b),rounded=(x*200n+y)/(2n*y),delta=x*100n-y*425n
 let val=(rounded/100n)+'.'+String(rounded%100n).padStart(2,'0')
 msg.textContent='입력값 기준 약 '+val+'배 · '+(rounded===423n?'소수 둘째 자리까지 공시값과 일치':'공시값 4.23배와 차이')+' · 반올림 전 기본 한도 4.25배'+(delta>0n?' 초과':delta===0n?' 도달':' 미만')+'. 실제 약정 준수 여부는 별도로 판단합니다.'
 return [a,b,rounded!==423n]
}

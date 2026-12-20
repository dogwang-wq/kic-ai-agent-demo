// GPT-6 Codex · GPT-6.3 Astra · 약정 검토 UI. 수치와 요약은 filings.json, cases.js, runs.js와 연결
;(() => {
  'use strict'
  const root=document.getElementById('astra')
  if(!root)return
  const find=s=>root.querySelector(s)
  const glyph={
    plus:'M12 5v14M5 12h14', arrow:'M4 12h16m-6-6 6 6-6 6', right:'m9 5 7 7-7 7',
    launch:'M5 19 19 5M7 5h12v12', close:'m5 5 14 14M5 19 19 5',
    loupe:'M16 9.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM15 15l6 6',
    menu:'M3 5h18M3 12h18M3 19h18', folder:'M3 5h7l2 2h9v12H3ZM3 10h18',
    memo:'M11 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M8 16l1-4L19 2l3 3-10 10Z',
    reply:'M3 7h17L16 3M21 17H4l4 4', team:'M7 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM1.5 19a5.5 5.5 0 0 1 11 0M15 4a3.5 3.5 0 1 1 0 7m1 2.5q5.5 0 6 5.5',
    history:'M3 4v5h5M3 9a9 9 0 1 1 .6 7M12 6v6l4 2',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    file:'M5 2.5h9l5 5v14H5ZM14 3v5h5M8 12h8M8 16h6',
    pause:'M9.5 8.75v6.5m5-6.5v6.5M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z',
    clip:'M16 7 8 15a2.1 2.1 0 0 0 3 3l9-9a4 4 0 1 0-6-6L4 13a6 6 0 1 0 8.5 8.5l8.5-8.5',
    lines:'M3 5h18M3 12h18M3 19h12', role:'M3 20a9 9 0 0 1 18 0M16 7a4 4 0 1 0-8 0 4 4 0 0 0 8 0Z'
  }
  const icon=k=>'<svg viewBox="0 0 24 24" class="ax-ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyph[k]+'"/></svg>'
  const brand='<div class="ax-brand"><svg class="ax-logo" aria-hidden="true" viewBox="0 0 36 36"><path fill="#193ed9" d="m0 31 15-26h6L6 31Z"/><path fill="#447aff" d="M10 31 23 8.5l3 5.2L16 31Z"/><path d="m19.5 31 8.3-14.3L36 31Z" fill="#11285f"/><path d="m19.5 31 8.3-14.3V31Z" fill="#2353fc"/></svg>AI 심의관</div>'
  const btn=(action,label,cls='',attrs='')=>'<button type="button" data-action="'+action+'" class="ax-btn '+cls+'" '+attrs+'>'+label+'</button>'
  const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const doc=(n,txt,cls='')=>btn('evidence',txt,cls,'data-doc="'+n+'"')
  const cases=[
    {name:'Hain Celestial',date:'2025. 03. 31',topic:'담보부 레버리지',next:'가산액 증빙 요청서 검토',status:'판단 보류',reason:'회사는 약정 준수를 보고했습니다. 서명된 확인서와 산출표가 없어 비율을 다시 계산할 수 없습니다.',draftLabel:'자료 요청서 검토',alias:'하인'},
    {name:'NOV Inc.',date:'2026. 09. 30',topic:'총자본 대비 부채 비율',next:'서명된 준수확인서 요청',status:'자료 보완',reason:'회사는 약정 준수를 보고했습니다. 분기보고서만으로는 준수확인서를 제출했는지 알 수 없습니다.',draftLabel:'자료 요청서 검토',alias:'엔오브이'},
    {name:'Boyd Gaming',date:'2026. 03. 31',topic:'개장 전 비용',next:'비용 분류와 약정 정의 대조',status:'조항 검토',reason:'공시한 개장 전 비용 중 약정 EBITDA에 실제로 더한 금액은 확인되지 않았습니다.',draftLabel:'자료 요청서 검토',alias:'보이드'}
  ]
  const prompts=cases.map(()=>'')
  const defaults=['가산액 증빙이 충분한지 다시 검토하고 자료 요청서를 고쳐 주세요.','준수확인서 서명 요건과 실제 제출 근거를 대조해 주세요.','개장 전 비용의 실제 가산 근거가 있는지 확인해 주세요.']
  const menu=[['team','team','AI 심의관 팀'],['sources','folder','근거 자료실'],['records','history','작업 기록'],['setup','grid','기관 연동']]
  root.innerHTML=`
    <div class="ax-mobile">${btn('menu',icon('menu'),'ax-menu','aria-label="검토함 열기" aria-expanded="false"')}${brand}${btn('new',icon('plus'),'ax-menu','aria-label="새 검토 맡기기"')}</div>
    ${btn('close-menu','','ax-backdrop','tabindex="-1" aria-label="메뉴 닫기"')}
    <aside class="ax-side" aria-label="약정 검토함">
      <div class="ax-sidehead">${brand}${btn('close-menu',icon('close'),'ax-menu','aria-label="메뉴 닫기"')}</div>
      ${btn('new',icon('plus')+'새 검토 맡기기','ax-new')}
      <div class="ax-cases">
        <div class="ax-inbox">검토함 <b id="astraCount">${cases.length}</b>${btn('search',icon('loupe'),'ax-search','aria-label="안건 검색" aria-expanded="false"')}</div>
        <input type="search" aria-label="회사명 또는 쟁점 검색" placeholder="회사명 또는 쟁점" id="astraSearch" hidden>
        <div id="astraList"></div>
      </div>
      <div class="ax-tools">${menu.map(([a,g,c])=>btn(a,icon(g)+c,'ax-link')).join('')}</div>
      <div class="ax-operator">${icon('role')}<div>투자운용역<small>${window.KicSession.employee}</small></div><button type="button" class="ax-btn ax-lock" data-w="logout" title="접속을 종료하고 이 탭의 검토 자료를 지웁니다"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>종료</button></div>
    </aside>
    <div class="ax-main" role="main">
      <div id="astraStage"></div>
      <div class="ax-compose">
        <textarea id="astraPrompt" aria-label="AI 심의관에게 맡길 일" rows="1" spellcheck="false"></textarea>
        <div class="ax-bar">
          ${btn('attach',icon('clip')+'자료 첨부','ax-attach')}
          ${btn('suggest',icon('lines')+'지시 예시','ax-suggest')}
          ${btn('run','이 탭에서 검토'+icon('arrow'),'ax-send')}
        </div>
      </div>
    </div>`
  const prompt=find('#astraPrompt'), search=find('#astraSearch')
  let personal=[]
  const currentKey=()=>+root.dataset.case===3?'entry-'+root.dataset.local:+root.dataset.case
  function renderList(){
    const term=search.value.trim().toLowerCase()
    const allCases=personal.concat(cases.map((c,i)=>({...c,i})))
    const rows=allCases.map(c=>{
      const i=c.i,custom=i===3,active=custom?root.dataset.local===c.id:i===+root.dataset.case
      if(![c.name,c.alias,c.next,c.date,c.status,custom?c.tag||'직접 입력':'공개 자료'].join(' ').toLowerCase().includes(term))return ''
      const label=`<span class="ax-firm"><b>${safe(c.name)}</b>${custom?'<small class="ax-personal-tag">'+safe(c.tag||'직접 입력')+'</small>':personal.length?'<small class="ax-personal-tag ax-example">공개 예시</small>':icon('right')}</span><span class="ax-todo">${safe(c.next)}</span><span class="ax-small"><time>${safe(c.date)}</time><span>${safe(c.status)}</span></span>`
      return btn('case',label,'ax-case','data-case="'+i+'" aria-pressed="'+active+'"'+(custom?' data-ref="'+c.id+'"':''))
    }).filter(Boolean)
    find('#astraCount').textContent=rows.length
    find('#astraList').innerHTML=rows.join('')||'<div class="ax-empty">일치하는 안건이 없습니다.</div>'
  }
  function updatePersonal(rows){
    personal=rows
    root.toggleAttribute('data-extended',!!rows.length)
    renderList()
  }
  function drawPersonal(c,hero){
    find('#astraStage').innerHTML=`<div class="ax-top">
      <div class="ax-heading"><h1>${safe(c.name)}</h1><div><time>${safe(c.date)}</time>${safe(c.topic)}</div></div>
      <div class="ax-shortcuts">
       ${btn('memo',icon('memo')+'검토 메모','ax-outline')}
       ${btn('reply',icon(c.form?'file':'reply')+(c.form?'보완 자료 등록':'회신 대조'),'ax-outline')}
       ${btn('detail',icon('launch')+'안건 상세','ax-outline')}
      </div></div>
      ${hero}
      <div class="ax-discussion"></div>`
    prompt.placeholder='이 안건에서 더 확인할 조건이나 필요한 자료를 적어 주세요.'
  }
  // 표시 단위 0.01배. 원문 번호는 cases.js의 docs[0,1,4]와 filings.js의 H1·H2·H5·H11.
  // 분기 중 가상의 측정값을 만들지 않고, 각 행에서 공시값과 적용 한도 사이의 거리만 그린다.
  const periods=window.KicReview?.quarterMargins(window.KicFilings.passages)
  if(!periods){window.initFailed=true;return}
  const old=periods[0], recent=periods[1]
  const margin=q=>q.limit-q.ratio
  const times=(hundredths,n=2)=>(hundredths/100).toFixed(n)
  const signed=v=>(v<0?'−':'+')+times(Math.abs(v))
  const modeAttr='data-mode="stress"'
  // data-doc은 기존 자료실, data-passage는 제품의 행별 근거다.
  const anchor=(n,text,cls,key,title)=>btn('evidence',text,cls,'data-doc="'+n+'" data-passage="'+key+'" title="'+title+'" aria-label="'+title+'"')
  function intervalChart(stress=false){
    const shocked={...recent,ratio:recent.ratio*100/99,assumed:true}
    const qs=stress?[recent,shocked]:periods
    const lo=stress?420:400, hi=stress?430:500
    const axis=stress?[420,425,430]:[400,425,450,475,500]
    const x=v=>100*(v-lo)/(hi-lo)
    const title=stress?'3월 말 확대 <strong>담보부 순부채 고정</strong>':'한도 여유 <strong>'+times(margin(old)-margin(recent))+'배 감소</strong>'
    const action=stress?'분기 비교로 복귀':'EBITDA 1% 감소 가정'
    const tip=stress?'3월 말 약정 EBITDA가 1% 감소한다고 가정합니다. 공시된 담보부 레버리지 비율로 단순 계산한 값입니다.':'2024년 12월 말과 2025년 3월 말 담보부 레버리지 비율 비교'
    const deltas=stress?'':'<div class="ax-hDelta ax-hDeltaRate">공시 비율 <strong>'+times(old.ratio)+' → '+times(recent.ratio)+'배</strong></div><div class="ax-hDelta ax-hDeltaBound">약정 한도 <strong>'+times(old.limit)+' → '+times(recent.limit)+'배</strong></div>'
    const header='<div class="ax-hTitle"><div class="ax-hMain">'+title+'</div>'+deltas+btn('chart-toggle',icon(stress?'history':'loupe')+action,'ax-hToggle','aria-pressed="'+stress+'" aria-controls="ax-plot"')+'</div>'
    const guides=axis.map(v=>'<span style="left:'+x(v)+'%"><i>'+times(v)+'</i></span>').join('')
    // 이전 여유 중 각 원인이 차지한 폭을 동일한 x축으로 투영한다.
    // 시점 사이의 값을 만들지 않는다. 양끝의 감소 구간과 공통 구간은 같은 높이다.
    const fields=()=>{
      if(stress)return ''
      const [x1,x2,x3,x4]=[old.ratio,recent.ratio,recent.limit,old.limit].map(x)
      const ticks=(from,to)=>Array.from({length:Math.round(to-from)-1},(_,j)=>{
        const n=from+j+1
        return '<line x1="'+n+'" x2="'+n+'" y1="0" y2="100" stroke="currentColor" stroke-width="'+(n%5===0?1:.7)+'" opacity="'+(n%5===0?.46:.22)+'" vector-effect="non-scaling-stroke"/>'
      }).join('')
      const field=(a,b,c)=>'<g class="ax-hField ax-hField-'+c+'" '+(c===1?'':'mask="url(#ax-soft-projection)"')+'><rect x="'+a+'" y="0" width="'+(b-a)+'" height="100" fill="url(#ax-zone-'+c+')"/>'+ticks(a,b)+'</g>'
      const link=(a,b,kind,attrs,txt)=>btn(kind,'<span aria-hidden="true"></span>','ax-hCatch','style="left:'+a+'%;width:'+(b-a)+'%" '+attrs+' aria-label="'+txt+'" title="'+txt+'" tabindex="-1"')
      return '<div class="ax-hMap"><div class="ax-hFields"><svg class="ax-hRuler" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+
        '<defs><linearGradient id="ax-fade-down" x1="0" x2="0" y1="0" y2="1"><stop stop-color="white"/><stop offset=".25" stop-color="white" stop-opacity=".65"/><stop offset=".54" stop-color="white" stop-opacity="0"/></linearGradient><mask id="ax-soft-projection" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect x="0" y="0" width="100" height="100" fill="url(#ax-fade-down)"/></mask>'+['#64dfff','#ffc66d','#ffc06e'].map((h,k)=>'<linearGradient id="ax-zone-'+k+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+h+'" stop-opacity="'+(k===1?.12:.42)+'"/><stop offset=".95" stop-color="'+h+'" stop-opacity="'+(k===1?.82:.075)+'"/></linearGradient>').join('')+'</defs>'+
        field(x1,x2,0)+field(x2,x3,1)+field(x3,x4,2)+'</svg>'+
        link(x1,x2,'evidence','data-doc="0" data-passage="H1"','공시 비율 상승 4.06 → 4.23배')+
        link(x2,x3,'detail',modeAttr,'3월 말 기준 한도 여유 검산')+
        link(x3,x4,'evidence','data-doc="4" data-passage="H2"','한도 인하 5.00 → 4.25배')+
        '</div></div>'
    }
    const dates=q=>'<span class="ax-hFull">'+q.stamp+'</span><span class="ax-hShort">'+q.short+'</span>'
    const row=(q,j)=>{
      const cap=x(q.limit), mark=x(q.ratio), gap=margin(q), over=gap<0
      const a=Math.min(cap,mark), b=Math.max(cap,mark)
      const label=stress?j?'<span>EBITDA</span><span>−1% 가정</span>':'3월 공시':dates(q)
      const unit=over?'초과':'여유'
      const marginLabel='<small>'+unit+'</small><b>'+times(Math.abs(gap),over?4:2)+'</b><em>배</em>'
      const opening=(q===old)?anchor(1,marginLabel,'ax-hNumber ax-origin','H11','12월 공시 4.06배 확인'):btn('detail',marginLabel+icon('right'),'ax-hNumber ax-remain',modeAttr+' title="한도 검산 열기"')
      const end=(c,percent,content)=>'<div class="ax-hPoint '+c+'" style="left:'+percent+'%">'+content+'</div>'
      const ri=q.assumed?btn('detail',times(q.ratio,4),'ax-hTag ax-hAssumed',modeAttr+' title="가정 검산"'):anchor(q.source,times(q.ratio),'ax-hTag ax-hReported',q.source?'H11':'H1',q.source?'12월 공시 비율 확인':'3월 공시 비율 확인')
      const ca=anchor(4,times(q.limit),'ax-hTag ax-hLimit',q.source?'H2':'H5',q.source?'약정 한도 적용 기간 확인':'기본 한도와 인수 예외 확인')
      const ratioPoint=end('ax-hRate',mark,ri)
      const capPoint=end('ax-hBound',cap,ca)
      const certainty=q.assumed?'약정 EBITDA 1% 감소 가정':'공시 비율'
      const aria=(stress?'2025년 3월 말':q.stamp+' 말')+' '+certainty+' '+times(q.ratio,q.assumed?6:2)+'배, 약정 한도 '+times(q.limit)+'배, '+unit+' '+times(Math.abs(gap),over?6:2)+'배'
      return '<div class="ax-hRow '+(over?'ax-excess':j||stress?'ax-tight':'ax-wide')+'" role="group" aria-label="'+aria+'">'+
        '<div class="ax-hDate">'+label+'</div>'+
        '<div class="ax-hTrack">'+
        '<svg class="ax-hScale" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">'+
          '<line x1="0" x2="100" y1="12" y2="12" stroke="#9dbdfe42" stroke-width="1"/>'+
          '<rect class="ax-hLength" x="'+a+'" y="'+(stress?8:9)+'" width="'+(b-a)+'" height="'+(stress?8:6)+'" fill="currentColor"/>'+
          '<line x1="'+mark+'" x2="'+mark+'" y1="2" y2="22" class="ax-hMark" stroke-width="1.5" vector-effect="non-scaling-stroke"/>'+
          '<line x1="'+cap+'" x2="'+cap+'" y1="2" y2="22" class="ax-hCap" stroke-width="1.5" vector-effect="non-scaling-stroke"/>'+
        '</svg>'+(over?capPoint+ratioPoint:ratioPoint+capPoint)+'</div>'+opening+'</div>'
    }
    const plus=signed(recent.ratio-old.ratio),minus=signed(recent.limit-old.limit)
    const footer=stress?
      '<div class="ax-hMath">가정　'+times(recent.ratio)+' ÷ 0.99 ≈ <b>'+times(shocked.ratio,6)+'배</b><span>한도보다 <b>'+times(-margin(shocked),6)+'배</b> 높음</span></div>':
      '<div class="ax-hReasons">'+anchor(0,'공시 비율 <b>'+plus+'배</b>'+icon('launch'),'ax-rise','H1','3월 공시 비율 확인')+anchor(4,'약정 한도 <b>'+minus+'배</b>'+icon('launch'),'ax-cut','H2','한도 변경 일정 확인')+'</div>'
    return '<div class="ax-chart" data-view="'+(stress?'stress':'quarters')+'" role="group" aria-label="'+tip+'">'+header+
      '<div id="ax-plot" aria-live="polite"><div class="ax-hGuides" aria-hidden="true">'+guides+'</div>'+fields()+qs.map(row).join('')+'</div>'+footer+'</div>'
  }
  function resetInterval(useStress){
    const block=find('.ax-chart')
    if(!block)return
    block.outerHTML=intervalChart(useStress)
    find('.ax-hToggle').focus({preventScroll:true})
  }
  function barChart(i){
    const bars=i===1?[[7,'약정 한도','60%',1],[6,'공시 비율','23.7%',23.7/60]]:[[8,'2026년 1분기','200만 달러',1],[8,'2025년 1분기','90만 달러',.45]]
    return '<div class="ax-bars">'+bars.map(([id,name,value,f])=>doc(id,'<span>'+name+'<b>'+value+'</b></span><i style="width:'+f*100+'%"></i>','ax-column')).join('')+'</div>'
  }
  function orbit(i){
    const color=['#205bf5','#8150db','#008578'][i]
    return '<svg viewBox="-21 -21 42 42" aria-hidden="true" class="ax-orbit" style="color:'+color+'"><g stroke="currentColor" stroke-width="1.1" fill="none">'+Array.from({length:[9,13,14][i]},(_,j)=>'<ellipse rx="'+[17.5,9,5.2][i]+'" ry="'+[7.5,17,12][i]+'" cy="'+[0,0,6][i]+'" transform="rotate('+(j*[20,13.85,25.72][i])+')"/>').join('')+'</g></svg>'
  }
  function exchange(){
    const rows=[
      [2,'하방 분석','가정','담보부 순부채가 같고 약정 EBITDA가 1% 줄면 <b>4.27배</b>로 한도를 넘습니다.',btn('detail','가정 검산'+icon('right'),'ax-end','data-mode="stress"')],
      [3,'차주 관점','반론','실제로 1%를 뺄 근거가 있나요? 약정상 다시 더할 수 있는 비용부터 확인해야 합니다.',doc(5,'가산 조항'+icon('right'),'ax-end')],
      [4,'자료 요청','반영','<b>프로젝트별 가산액과 중복 여부</b>, <b>가산 전 EBITDA의 20% 상한 계산</b>을 요청서에 넣었습니다.',btn('draft','요청서 보기'+icon('right'),'ax-end')]
    ]
    return `<div class="ax-discussion">
      <div class="ax-discHead"><h2>AI 심의관 논의</h2><span>저장 기록<time>2026. 12. 10</time></span>${btn('history','전체 과정 보기'+icon('right'),'ax-all')}</div>
      <div class="ax-turns">${rows.map(([role,who,kind,text,link],i)=>`<div class="ax-turn">
        ${btn('raw',orbit(i)+'<strong>'+who+'</strong><span>'+kind+'</span><div>'+text+'</div>','ax-said','data-role="'+role+'" title="저장 답변 열기"')}
        ${link}</div>`).join('')}</div></div>`
  }
  function excerpts(i){
    const rows=i===1?[[6,'분기보고서','회사는 총자본 대비 부채 비율이 23.7%라고 보고했습니다.'],[7,'신용약정','제5.6조는 분기보고서와 별도로 권한 있는 임원이 서명한 확인서를 요구합니다.']]:[[8,'분기보고서','개장 전 비용은 전년 동기 90만 달러에서 200만 달러로 늘었습니다.'],[9,'신용약정','프로젝트별로 약정상 개장 전 비용에 해당하는지, 같은 비용을 두 번 더했는지 확인해야 합니다.']]
    return '<div class="ax-discussion"><div class="ax-discHead"><h2>공시와 약정 대조</h2><span>저장한 발췌문</span></div><div class="ax-turns">'+rows.map(([id,who,txt],j)=>'<div class="ax-turn">'+doc(id,orbit(j)+'<strong>'+who+'</strong><div>'+txt+'</div>','ax-said')+doc(id,'근거 원문'+icon('right'),'ax-end')+'</div>').join('')+'</div></div>'
  }
  function renderCase(){
    const i=+root.dataset.case,c=cases[i]
    const metric=['한도까지 <b>'+times(margin(recent))+'</b>배','부채 비율 <b>23.7</b>%','개장 전 비용 <b>200</b>만 달러'][i]
    const vals=[[[0,'공시 비율',times(recent.ratio)+'배'],[4,'약정 한도',times(recent.limit)+'배']],[[6,'공시 비율','23.7%'],[7,'약정 한도','60%']],[[8,'전년 동기','90만 달러'],[9,'약정 정의','EBITDA']]][i]
    find('#astraStage').innerHTML=`
      <div class="ax-top">
        <div class="ax-heading"><h1>${safe(c.name)}</h1><div><time>${c.date}</time>${safe(c.topic)}</div></div>
        <div class="ax-shortcuts">
          ${btn('memo',icon('memo')+'검토 메모','ax-outline')}
          ${btn('reply',icon('reply')+'회신 대조','ax-outline')}
          ${btn('detail','안건 상세'+icon('launch'),'ax-outline')}
        </div>
      </div>
      <section class="ax-hero" aria-label="약정 검토 요약">
        <div class="ax-verdict">
          <div class="ax-status">${icon(i?'file':'pause')}${safe(c.status)}</div>
          <div class="ax-metric">${metric}</div>
          <div class="ax-values">${vals.map(([id,label,value])=>doc(id,label+' <b>'+value+'</b>'+icon('launch'),'ax-value')).join('')}</div>
          <p>${safe(c.reason)}</p>
          ${btn('draft',safe(c.draftLabel)+icon('arrow'),'ax-primary')}
        </div>
        ${i?barChart(i):intervalChart()}
      </section>
      ${i?excerpts(i):exchange()}`
    prompt.placeholder='AI 심의관 팀에 검토할 내용을 알려 주세요.'
    renderList()
  }
  function drawer(open){
    root.classList.toggle('ax-open',open)
    const trigger=find('[data-action="menu"]')
    trigger.setAttribute('aria-expanded',String(open))
    find('.ax-main').inert=open
    find('.ax-mobile').inert=open
    if(open)find('.ax-side .ax-menu').focus()
    else if(find('.ax-side').contains(document.activeElement))trigger.focus({preventScroll:true})
  }
  function select(i,key=''){
    if(![0,1,2,3].includes(+i)||(+i===3&&!/^[0-9-]+$/.test(key)))return
    prompts[currentKey()]=prompt.value
    root.dataset.case=+i
    if(+i===3)root.dataset.local=key
    else delete root.dataset.local
    prompt.value=prompts[currentKey()]||''
    drawer(false)
    if(+i!==3)renderCase()
    if(innerWidth<901)window.scrollTo({top:0})
  }
  function update(data){
    const i=+(data.caseIndex??root.dataset.case)
    if(!cases[i])return
    for(const k of ['status','reason','next','draftLabel'])if(typeof data[k]==='string')cases[i][k]=data[k]
    if(i===+root.dataset.case)renderCase()
    else renderList()
  }
  root.addEventListener('click',ev=>{
    const b=ev.target.closest('button[data-action]')
    if(!b||!root.contains(b))return
    switch(b.dataset.action){
      case 'chart-toggle':resetInterval(b.getAttribute('aria-pressed')!=='true');break
      case 'menu':drawer(true);break
      case 'close-menu':drawer(false);break
      case 'case':
        select(b.dataset.case,b.dataset.ref)
        // 목록을 다시 그리면 누른 버튼이 DOM에서 사라진다. 업무실이 새 안건의 검토 결과를 먼저 적용한다.
        root.dispatchEvent(new Event('astra:select'))
        if(innerWidth>900)find('.ax-case[aria-pressed="true"]')?.focus({preventScroll:true})
        break
      case 'search':
        search.hidden=!search.hidden
        b.setAttribute('aria-expanded',String(!search.hidden))
        if(search.hidden){search.value='';renderList();b.focus()}else search.focus()
        break
      case 'suggest':
        if(!prompt.value.trim())prompt.value=defaults[+root.dataset.case]||'보고 비율과 약정 한도를 다시 비교하고 부족한 증빙을 요청해 줘.'
        prompt.focus();prompt.select()
        prompt.dispatchEvent(new Event('input',{bubbles:true}))
        break
      default:drawer(false)
    }
  })
  search.oninput=renderList
  root.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'){
      if(ev.target.closest('.ax-chart[data-view="stress"]'))resetInterval(false)
      if(root.classList.contains('ax-open'))drawer(false)
    }
    if(ev.target===prompt&&ev.key==='Enter'&&(ev.ctrlKey||ev.metaKey)&&!ev.isComposing){
      ev.preventDefault()
      const main=find('.ax-more')
      if(window.KicDevice?.hosted&&main&&!main.hidden)main.click()
      else find('[data-action="run"]').click()
    }
  })
  const closeMenu=()=>drawer(false)
  window.matchMedia('(min-width:901px)').addEventListener('change',ev=>{if(ev.matches)closeMenu()})
  window.AstraDesk={intervalChart,select,update,updatePersonal,drawPersonal,setRange:resetInterval,closeMenu}
  renderCase()
})()


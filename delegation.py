# GPT-6 Codex · 안건 원문과 실행 서명에 묶인 교정·위임. 자동 확정과 발송 권한은 없다.
import copy, json, re
from panel import Stop, sha, now, dump
from pathlib import Path

RULES={
 'repay':('상환 내역 중복 요청 방지','차주·약정·상환일·금액이 맞을 때만 재요청을 제외합니다. 발효 증빙은 남깁니다.'),
 'schedule':('산출표 보완 요청','산출표 제출 의무와 미첨부가 확인되면 필요한 서명 요건을 요청 문안에 포함합니다.'),
 'next':('다음 분기 산출표 점검','미확인 산출표의 수령 여부와 적용 기준을 다음 점검에 남깁니다. 완료된 자료는 이월하지 않습니다.')}
KINDS={'apply':'적용','partial':'일부 확인·보류','exclude':'적용 제외'}
VERSION=sha(Path(__file__).read_text(encoding='utf8'))
def gate(rule,case):
    if not case.get('subject') or case.get('retired') or case.get('other'):return 'exclude'
    if case.get('ambiguous'):return 'partial'
    if rule=='repay':
        return 'apply' if case.get('paid') and case.get('same') else 'partial'
    if case.get('present'):return 'exclude'
    return 'apply' if case.get('absent') and case.get('required') else 'partial'

def trials(rule):
    good=dict(subject=True,paid=True,same=True,required=True,absent=True)
    tests=[({},'apply'),({'other':True},'exclude'),({'retired':True},'exclude'),({'ambiguous':True},'partial'),({'subject':False},'exclude')]
    tests+=([({'paid':False},'partial'),({'same':False},'partial')] if rule=='repay' else
            [({'required':False},'partial'),({'absent':False},'partial'),({'present':True,'absent':False},'exclude')])
    return all(gate(rule,{**good,**patch})==want for patch,want in tests)

def extract(body,result,labels):
    # Persist a receipt only. Never store source text, customer names or drafted letters here.
    p=result['placement']
    contract=body.get('facility') or labels.get('contract','')
    party=body.get('borrower') or p.get('company')
    if not contract or not party or p.get('replay'):return
    rows=[str(x['text']).strip() for x in body['rows']]
    text='\n'.join(rows)
    if not body.get('facility'):
        ids=re.findall(r'^(?:Facility ID|Facility No\.?|계약 ?번호)\s*[:：]\s*(.+)$',text,re.M|re.I)
        names=re.findall(r'^(?:Borrower|차주)\s*[:：]\s*(.+)$',text,re.M|re.I)
        if not ids or not names or any(t.strip()!=contract for t in ids) or any(t.strip()!=party for t in names):return
    from case_desk import checked,index
    nrp=body.get('facility')=='RBL Facility' and party=='NRP Oil and Gas LLC'
    if nrp:
        original=json.loads(checked('records.json'))[1]['body']
        valid=all(body.get(k)==original.get(k) for k in ('company','borrower','facility','basis','period','rows','anchors'))
        if not valid:return
        paid=p.get('cutoff','')>=index()['RBL-8K']['submitted'] and 'and repaid $10.0 million' in checked('RBL-8K.txt').splitlines()[43]
        facts=dict(subject=True,paid=paid,same=valid)
        scope='RBL §3.3'
        rules=['repay']
    else:
        duty=[s for s in rows if re.fullmatch(r'(?:A |The )?(?:signed[- ]off )?calculation (?:worksheet|schedule)(?: for the (?:relevant|current) quarter)? (?:must|shall) accompany (?:each|every) (?:quarterly )?(?:compliance )?certificate\.?|(?:Each|Every|The) (?:quarterly )?(?:compliance )?certificate (?:must|shall) (?:include|contain) a (?:signed[- ]off )?calculation schedule(?: for the (?:relevant|current) quarter)?\.?|A calculation worksheet must accompany every quarterly compliance certificate\.?|분기 실적란을 채우고 부채와 EBITDA 계산 내역을 첨부한다\.?|차주는 분기마다 실적을 기재한 서명 확인서와 부채·이익 산출표를 함께 제출한다\.?',s,re.I)]
        if len(duty)!=1:return
        metric=[s for s in rows if re.search(r'shall not exceed|상한|이하',s,re.I)]
        if len(metric)!=1:return
        # Do not carry a permission to a restated facility or to an unconfirmed reporting period.
        dates=[s for s in rows if re.search(r'^(?:Effective (?:date|as of)|효력일|약정 효력일|발효일|시행일|적용일|약정일)',s,re.I)]
        if len(set(dates))!=1:return
        periods=[s for s in rows if re.match(r'^(?:As of|측정일|기준일|비율 기준일)\s*[:： ]',s,re.I)]
        if not periods or not all(p['period'] in t for t in periods):return
        definitions=[s for s in rows if re.search(r'\bmeans\b|이라 함은|산정 기준|의 정의',s,re.I)]
        signed=bool(re.search(r'\bsigned[- ]off\b',duty[0],re.I))
        duty_type=('signed-schedule' if signed else 'schedule') if re.search(r'calculation schedule',duty[0],re.I) else duty
        scope=sha([duty_type,metric,dates,definitions,body.get('format','direct')])
        omitted=bool(re.search(r'^(?:The )?calculation (?:schedule|worksheet) (?:was |is )?(?:omitted from this submission(?: and will follow by courier)?|not (?:attached|provided|enclosed)|missing)\.?$|^(?:첨부 목록: )?(?:당기 )?(?:산출표|계산 내역)(?:은|는)? (?:미제출|누락|미첨부|없음)\.?$|^Enclosure [A-Z], calculation worksheet: not enclosed\.$',text,re.I|re.M))
        calc=any(re.match(r'^(?:Calculation|산식):\s*.+(?:/|÷).+\s*=\s*[0-9.]+(?:x|배)\.?$',x,re.I) for x in rows)
        formula=any(re.match(r'^(?:Calculation|Ratio calculation|Computed ratio|산식|계산식|산출표|계산 내역)\s*[:：]',x,re.I) for x in rows)
        unsure=bool(re.search(r'waiver|withdrawn|supersed|amendment|illegible|unreadable|철회|개정|번짐|면제|정정|판독 불가',text,re.I))
        facts=dict(subject=True,required=True,absent=omitted,present=calc,ambiguous=unsure or omitted and (calc or formula),signed=signed)
        rules=['schedule','next']
    key=sha([p['employee'],party,contract,scope,body.get('basis'),p['models'],p['release'],p['version'],VERSION])
    return dict(key=key,event=p['identity'],source=result['sourceHash'],period=p['period'],rules=rules,facts=facts,issued=p['issued'],engine=VERSION)

def remember(desk,row,result,body,labels):
    facts=extract(body,result,labels)
    if not facts:return
    seal=result['permit']
    memory=row.setdefault('_ruleFacts',{})
    if len(memory)>=240:memory.pop(next(iter(memory)))
    facts['rows']=desk.cited(row,seal)
    memory[seal]=facts
    if desk.journal:save(desk.journal,'proof:'+seal,facts)
    # Materialise only a controlled change on receipt. A saved operator draft is never written here.
    from admission import signed_content
    proof=dict(content=signed_content(result),seal=seal)
    reply=call(desk,row,dict(proof=proof))
    for t in reply['items']:
        if t['mode']=='automatic' and t['kind']=='apply' and t['new'] and not t['prepared']:
            call(desk,row,dict(proof=proof,op='commit',rule=t['rule'],revision=t['revision']),internal=True)

def save(journal,key,value):
    with journal.connect() as db:
        db.execute('INSERT INTO delegation VALUES(?,?,?)',(journal.release,key,dump(value)))
def load(journal,key):
    with journal.connect() as db:
        found=db.execute('SELECT body FROM delegation WHERE release=? AND token=? ORDER BY rowid DESC LIMIT 1',(journal.release,key)).fetchone()
        return json.loads(found[0]) if found else None

def fresh():
    return dict(rev=0,approved=False,consent=False,cases={},incidents={},history=[],blocked=False,repairs=[],cutoff='',epoch=0)
def inspect(s):
    good={v['kind'] for v in s['cases'].values() if v['verdict'] in ('keep','style','hold') and v.get('read')}
    missing=[a for a in KINDS if a not in good]
    pending=any(v['verdict']=='pending' for v in s['cases'].values())
    ready=bool(s['approved'] and not missing and not pending and not s['blocked'] and not s['incidents'] and not s['repairs'])
    mode='locked' if s['blocked'] else 'repair' if s['incidents'] else 'base' if not s['approved'] else 'automatic' if ready and s['consent'] else 'eligible' if ready else 'suggest'
    return dict(mode=mode,missing=missing,ready=ready,pending=pending)
def change(s,op,rule,ev,verdict='',read=False,reason=''):
    # Called under the desk lock. Scope, event identity, eligibility and evidence are computed by the server.
    uid=ev['event'];kind=gate(rule,ev['facts'])
    old=s['cases'].get(uid)
    if op=='approve':
        if s['blocked'] or s['approved'] or not trials(rule):raise Stop('교정 기준과 반례 시험을 확인하세요.')
        s['approved']=True
    elif op=='propose':
        if not s['approved'] or s['blocked'] or old or uid in s.get('retired',[]) or s['incidents']:raise Stop('이미 기록했거나 현재 검증할 수 없는 사건입니다.')
        if ev['issued']<s['cutoff'] or any(v['source']==ev['source'] for v in s['cases'].values()):raise Stop('이전 자료와 같은 사건은 다시 세지 않습니다.')
        s['cases'][uid]=dict(kind=kind,source=ev['source'],day=ev['period'],verdict='pending',read=False,rows=ev.get('rows',[]),proposed=now())
    elif op=='assess':
        if not old or old['source']!=ev['source'] or not read:raise Stop('먼저 제안을 열고 해당 원문과 대조하세요.')
        if verdict not in ('keep','hold','style','error','major'):raise ValueError
        if verdict=='hold' and kind!='partial':raise Stop('일부 확인이 필요한 사건만 보류로 기록할 수 있습니다.')
        if old['verdict']!='pending' and verdict not in ('error','major'):raise Stop('확인한 사건은 다시 세지 않습니다.')
        if old['verdict']=='major' or s['blocked']:raise Stop('이미 중지된 권한입니다.')
        if verdict in ('error','major'):
            s['consent']=False;s['incidents'][uid]=kind;s['prepared']={}
            if verdict=='major':s['blocked']=True
        elif kind in s['repairs']:s['repairs'].remove(kind)
        old.update(verdict=verdict,read=True,verified=now(),reason=reason)
    elif op=='repair':
        if not (s['incidents'] or s['blocked']) or not trials(rule):raise Stop('재시험할 기준을 확인하세요.')
        if s['blocked']:
            s.setdefault('retired',[]).extend(s['cases']);s.update(approved=False,blocked=False,repairs=[],cases={},cutoff=now(),prepared={})
        else:s['repairs']=list(set(s['incidents'].values())|set(s['repairs']))
        s['consent']=False;s['incidents']={}
    elif op=='grant':
        if not trials(rule) or not inspect(s)['ready'] or s['consent']:raise Stop('서로 다른 사건에서 적용·일부 확인·적용 제외를 검증하세요.')
        s.update(consent=True,granted=now(),prepared={},prior=list(s.get('received',{})))
    elif op=='pause':
        s.update(consent=False,prepared={})
    elif op in ('once','undo'):
        if not s['approved'] or s['blocked'] or s['incidents'] or s['repairs'] or kind!='apply':raise Stop('이 자료에는 적용하지 않습니다.')
        if op=='once' and (not old or old['verdict'] not in ('keep','style') or old['source']!=ev['source']):raise Stop('확인한 제안만 반영합니다.')
        s.setdefault('overrides',{})[ev['source']]=op=='once'
    else:raise ValueError
    s['rev']+=1
    s['history'].append(dict(op=op,rule=rule,kind=kind,at=now(),verdict=verdict,reason=reason,source=ev['source'][:12],event=uid[:12]))
    return s

def practice():
    from case_desk import checked
    data=json.loads(checked('records.json'))[1]['body']
    row=next(r['text'] for r in data['rows'] if r['id']=='E116')
    evidence=checked('RBL-8K.txt').splitlines()[43]
    if '$10,000,000' not in row or 'repaid $10.0 million' not in evidence:raise Stop('공시와 개정서를 다시 확인하세요.')
    s=fresh();modes=[]
    def example(n,**patch):
        return dict(event=str(n),source=str(n),period=data['period'],issued=now(),facts=dict(subject=True,paid=True,same=True,**patch))
    main=example(0)
    change(s,'approve','repay',main)
    for i,extra in enumerate([{},dict(other=True),dict(ambiguous=True)]):
        ev=example(i,**extra)
        change(s,'propose','repay',ev)
        change(s,'assess','repay',ev,'hold' if i==2 else 'keep',True)
        modes.append(inspect(s))
    change(s,'grant','repay',main);modes.append(inspect(s))
    change(s,'assess','repay',main,'major',True);modes.append(inspect(s))
    return dict(modes=modes,contract=row,filing=evidence,period=data['period'])


def call(desk,row,req,internal=False):
    from case_desk import authenticated, today, st
    proof=req.get('proof')
    if not authenticated(proof,row,desk.registry) or proof['content']['placement'].get('replay'):
        raise Stop('유효한 실제 심의관 검토에서만 위임을 변경할 수 있습니다.')
    seal=proof['seal'];ev=row.get('_ruleFacts',{}).get(seal)
    if not ev and desk.journal:ev=load(desk.journal,'proof:'+seal)
    if not ev or ev['engine']!=VERSION:return dict(items=[])
    if proof['content']['source']!=ev['source']:raise Stop('검토 원문이 바뀌었습니다.')
    book=desk.book(row);book.roll(today())
    op=req.get('op','status');rule=req.get('rule')
    if op!='status' and rule not in ev['rules']:raise Stop('이 증빙으로 확인할 수 없는 업무입니다.')
    opened=any(x[0]==seal for x in book.opened)
    out=[]
    for name in ev['rules']:
        key=sha([name,ev['key']])
        s=copy.deepcopy(book.grants.get(key) or (load(desk.journal,key) if desk.journal else None) or fresh())
        auto=gate(name,ev['facts'])
        # The safety stop also applies when discovered after an earlier assessment.
        task=st.CATEGORIES['judge']
        incidents=[x for x in book.entries if x['task']==task and x['kind']=='major' and x['case'] in [u[:12] for u in s['cases']]+[ev['event'][:12]]]
        blocked=max([e['when'] for e in incidents]+[''])
        rate=book.stopAt.get(task,'')
        touched=False
        if (blocked>s.get('flag','') or rate>s.get('rate','')) and s['approved']:
            s.update(flag=blocked,rate=rate,blocked=True,consent=False,prepared={},overrides={},rev=s['rev']+1)
            s['history'].append(dict(op='flag',at=now(),source=ev['source'][:12]))
            touched=True
        if s['approved'] and ev['event'] not in s.setdefault('received',{}):
            s['received'][ev['event']]=ev['source'];touched=True
        new=bool(s['consent'] and ev['issued']>s.get('granted','') and ev['event'] not in s.get('prior',[]) and ev['event'] not in s['cases'] and s.get('received',{}).get(ev['event'])==ev['source'])
        code=ev['source']
        reason=req.get('reason','')
        if not isinstance(reason,str) or reason not in ('','wrong_period','excess','missing','wrong_source','wrong_scope','other','corrected'):raise ValueError
        if name==rule and op!='status':
            if req.get('revision')!=s['rev']:raise Stop('다른 화면에서 기준이 바뀌었습니다. 안건을 다시 열어 주세요.')
            if not opened and op not in ('pause','flag','commit'):raise Stop('인용된 원문을 열고 대조 기록을 남겨 주세요.')
            if op=='commit':
                if not internal or not new or inspect(s)['mode']!='automatic' or auto!='apply' or not trials(name):raise Stop('적용 범위가 달라 초안 작성을 중단했습니다.')
                if code not in s.setdefault('prepared',{}):
                    s['prepared'][code]=dict(event=ev['event'],day=ev['period'],signed=ev['facts'].get('signed',False),rule=name)
                    s['rev']+=1
                    s['history'].append(dict(op=op,at=now(),source=ev['source'][:12]))
            elif op=='flag':
                s.update(blocked=True,consent=False,prepared={},overrides={},rev=s['rev']+1)
                s['history'].append(dict(op=op,at=now(),source=ev['source'][:12]))
            else:
                if op=='assess' and req.get('verdict')=='error' and reason not in ('wrong_period','excess','missing','wrong_source','wrong_scope','other'):raise Stop('교정할 이유를 선택하세요.')
                change(s,op,name,ev,req.get('verdict',''),opened,reason)
                if op=='approve':
                    s.update(flag=blocked,rate=rate,received={ev['event']:code},overrides={})
                if s['blocked'] or s['incidents']:s['overrides']={}
            touched=True
        if touched:
            if not authenticated(proof,row,desk.registry):raise Stop('검토 자격이 만료됐습니다.')
            if desk.journal:save(desk.journal,key,s)
            book.grants[key]=s
        current=s['cases'].get(ev['event'])
        out.append(dict(rule=name,title=RULES[name][0],condition=RULES[name][1],opened=opened,
            kind=auto,consent=s['consent'],new=new,prepared=code in s.get('prepared',{}),override=s.get('overrides',{}).get(code),signed=ev['facts'].get('signed',False),revision=s['rev'],tested=trials(name),
            current=current if current and current['source']==ev['source'] else None,
            duplicate=bool((current and current['source']!=ev['source']) or ev['event'] in s.get('retired',[])),repairs=s['repairs'],
            evidence=list(s['cases'].values())[-20:],history=s['history'][-8:],**inspect(s)))
    return dict(items=out)


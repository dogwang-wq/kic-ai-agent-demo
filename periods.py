# GPT-6 Codex · 시점과 단위가 명시된 경우에만 인용 행을 연결한다.
from decimal import Decimal,ROUND_HALF_UP
from datetime import date,datetime
import re
from filing import evidence,normal
DATE=r'\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2},?\s+20\d{2}\b'
def dates(t):
    for m in re.finditer(DATE,t,re.I):
        raw=m.group().replace('.','').replace(',','')
        for fmt in ('%B %d %Y','%b %d %Y'):
            try:yield m,datetime.strptime(raw,fmt).date();break
            except ValueError:pass

def unit_check(rows,day,answers):
    """공시가 약정 분자를 명시적으로 분기말 대출 잔액으로 정의한 경우에만 계산 후보로 쓴다."""
    a,b=answers
    if any(a[k]!=b[k] or a[k]=='NA' for k in ['denominator','unit','denominatorRow','actual','entity']):return
    if a['unit']!='thousands' or a['numerator']!='NA' or b['numerator']!='NA':return
    if not evidence(rows,a,'denominator','denominatorRow') or not evidence(rows,a,'actual','reported'):return
    dr=a['denominatorRow'];idx=int(dr[1:])
    header=' '.join(rows.get('U'+str(j),'') for j in range(idx-12,idx))
    if not re.search(r'in thousands',header,re.I) or not re.search('EBITDA',header,re.I):return
    clause=rows.get(a['conditionRow'],'')
    m=re.search(r'outstanding balance of (?:the )?([A-Z][A-Za-z -]{2,56}?(?:Facility|Revolver)) (?:on|at) the (?:last day|end)',clause)
    if not m or m[1] not in header:return
    facility=m[1];possible={}
    for k,v in rows.items():
        if day not in [d for _,d in dates(v)]:continue
        next_id='U'+str(int(k[1:])+1)
        source=v+' '+rows.get(next_id,'')
        match=re.search(r'\$([\d,]+(?:\.\d+)?) million outstanding(?:[^.;]|\.(?=\d)){0,95}?under (?:the )?'+re.escape(facility)+r'\b',source)
        if not match or not any(d==day and 0<=match.start()-hit.end()<=65 for hit,d in dates(v)):continue
        n=Decimal(match[1].replace(',',''))*1000
        possible[n]=[k,next_id] if match.end()>len(v) else [k]
    if len(possible)!=1:return
    n,ids=next(iter(possible.items()));d=Decimal(a['denominator'])
    if d<=0:return
    val=n/d;target=Decimal(normal(a['actual']))
    return dict(n=str(n),d=str(d),unit='thousands',ratio=str(round(val,6)),rounded=val.quantize(Decimal(1).scaleb(target.as_tuple().exponent),rounding=ROUND_HALF_UP)==target,rows=ids+[a['conditionRow'],dr,a['reported']])

def chronology(rows,day,answers):
    """같은 대출 조항에 당기 위반과 후속 면책이 이어져 있을 때 두 사건을 분리한다."""
    checks={x[k] for x in answers for k in ('reported','conditionRow','riskRow') if x[k] in rows}
    for key in sorted(checks):
        t=rows[key];k2='U'+str(int(key[1:])+1);nxt=rows.get(k2,'')
        if not re.search('leverage ratio',t,re.I) or not re.search('waiver of (?:such|this|the) (?:noncompliance|breach|default)',nxt,re.I):continue
        names=re.findall(r'([A-Z][A-Za-z-]+ (?:Credit Agreement|Loan Agreement|Credit Facility))',t)
        common=next((s for s in names if s in nxt and s.split()[0] not in ['The','Under','Its','Existing','Amended']),None)
        if not common:continue
        when=next((m for m,d in dates(t) if d==day and re.match(r'.{0,55}?(?:not in compliance|in breach|in default)',t[m.end():],re.I)),None)
        later=next(((m,d) for m,d in dates(nxt[:105]) if d>day),None)
        if not when or not later:continue
        start=when.start();finish=re.search('not in compliance|in breach|in default',t[start:],re.I)
        stamp=later[1].isoformat()
        return dict(facility=common,condition='default_waiver',label='당기 위반 · 이후 면책',next='면책 서한의 효력일과 이후 검사 재개 조건을 확인하세요.',events=[
            dict(id=key,when='current',quote=t[start:start+finish.end()],fact=day.isoformat()+' 기준 약정 위반을 공시했어요.'),
            dict(id=k2,when='later',quote=nxt[:re.search(r'waiver of (?:such|this|the) (?:noncompliance|breach|default)',nxt,re.I).end()].strip(),fact=stamp+'에 위반 관련 면책을 받았어요.')])

def attach(body,steps,base):
    rows={r['id']:r['text'] for r in body['rows']};day=date.fromisoformat(body['period'])
    answers=[s['answer'] for s in steps[2:]]
    chronology_result=chronology(rows,day,answers) or breach_notice(rows,day)
    if chronology_result:
        base['chronology']=chronology_result
        base['reasons'].insert(0,'기준일 위반과 이후 면책을 구분해야 해요.' if chronology_result['condition']=='default_waiver' else '공시에 당기 약정 위반과 면제 미확보가 기재됐어요.')
        if chronology_result['condition']=='default_waiver':
            ev=chronology_result['events'][0];line=rows[ev['id']]
            hits=re.findall(r'leverage ratio\s*(?:\([^()]{1,220}\)\s*)?not to exceed (\d+(?:\.\d+)?):1\b',line,re.I)
            if len(hits)==1 and base['actual'] and any(re.search(r'leverage ratio of (?:approximately )?'+re.escape(x['actual'])+r':1\b',line,re.I) for x in answers):
                chronology_result['limitCandidate']=hits[0]
                chronology_result['approximate']=bool(re.search(r'ratio of approximately',line,re.I))
    amounts=unit_check(rows,day,answers)
    if amounts:
        base['unitCheck']=amounts
        if not amounts['rounded']:base['reasons'].insert(0,'표와 주석의 단위를 맞춘 검산값이 달라요.')

def breach_notice(rows,day):
    # 표의 숫자가 없어도 당기 위반 진술과 같은 날의 면제 미확보를 쌍으로 보여준다.
    for k,t in rows.items():
        if not re.search(r'not in compliance with (?:the )?covenants?',t,re.I):continue
        near=[f'U{i}' for i in range(int(k[1:]),int(k[1:])+4)]
        span=' '.join(rows.get(i,'') for i in near)
        pair=re.search(r'not in compliance with (?:the )?covenants?[^.]{0,110}leverage ratio as of ([^.]{5,25})\.\s*(?:the )?lender has not granted a waiver for (?:the )?covenant violations as of ([^.]{5,25})\.',span,re.I)
        if not pair or not all(any(d==day for _,d in dates(v)) for v in pair.groups()):continue
        covered=[]
        for i in near:
            covered.append(i)
            if len(' '.join(rows.get(j,'') for j in covered))>=pair.end():break
        return dict(condition='ordinary',label='당기 위반 · 면제 미확보',facility='당기 레버리지 약정',next='채무불이행 통지와 이후 면제 서한의 수령 여부를 확인하세요.',events=[dict(id=k,when='current',links=covered,quote=pair[0],fact=day.isoformat()+' 기준 약정 위반과 면제 미확보가 함께 기재됐어요.')])

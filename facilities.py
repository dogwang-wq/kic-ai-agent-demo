# GPT-6 Codex · 별도 대출별 원문 대조
import json, re
from decimal import Decimal

KEYS='facility borrower period basis actual reported cap limit condition conditionRow nameRow'.split()
SCHEMA=dict(type='array',items=dict(type='object',properties={k:dict(type='string') for k in KEYS},required=KEYS,additionalProperties=False))
PROMPT="""
facilities에는 본문 전체에서 모든 별개 차주의 당기 레버리지 유지 약정을 회전대출, 담보대출 등 차주, 계약, 지표 조합별로 한 번씩 정리하세요. 같은 계약에 담보부와 총부채 등 검사 지표가 둘이면 둘 다 별개로 남기고, 한 지표의 검사 불요를 다른 지표에 전파하지 마세요. 주 검토 대상도 포함. 검사 불요 또는 면제도 각각 남기세요. 이자 가산 기준, 배당·추가 차입 기준, 이자보상만 있는 계약 제외. 최대 12개. 없으면 []. 교차 단계에서는 상대가 누락한 계약까지 원문에서 재확인하세요.
facility는 공시의 정의된 고유 계약 약칭 그대로, nameRow는 그 약칭이 포함된 행. reported와 limit는 수치가 아니라 그 수치의 U행 번호 문자열입니다. reported=실적의 U행, limit=한도의 U행, 수치가 없으면 NA. 비율이 금리 적용 구간에만 나오는 경우나 약정에서 명시적으로 제외된 자금은 포함하지 말고 note에 적으세요. borrower는 공시 약칭. period는 당기 YYYY-MM-DD. basis는 TOTAL/NET/SECURED/SECURED_NET/FIRST_LIEN/FIRST_LIEN_NET/OTHER 중 하나. 나머지는 위와 같은 규칙. 실적과 상한의 행에는 되도록 그 계약명이 같이 있는 행을 쓰세요. 각 행을 다른 차주·시설에서 가져오지 마세요. 불명이면 NA. 약칭 borrower는 공시에서 수치를 보고한 주체의 이름으로 적고 단순 Company나 Borrower는 표지나 정의문의 실명으로 바꾸세요. 적용 시점은 분기 말 기준으로 읽고, 이후에 당기 의무만 면제한 서한과 위반 채무 면책을 구분하세요. 상위 필드와 facilities의 동일 약정 실적과 한도를 대조하세요. 행에 배 표시가 생략돼도 그 문장에 실제 레버리지 비율과 상한임이 명시된 경우 사용하세요. 같은 대출에서 총부채 검사를 중단해도 담보부 검사가 계속되는지, 면제 전 한도가 과거 값인지, 매출채권 담보대출의 별도 재무 약정이 있는지 확인하세요. 차주·계약별 명칭은 편의상 번역하거나 요약하지 마세요.
"""
def encode(items):
    if not isinstance(items,list) or len(items)>12 or any(type(x)!=dict or set(x)!=set(KEYS) or any(type(v)!=str or len(v)>175 for v in x.values()) for x in items):raise ValueError()
    return json.dumps(items,ensure_ascii=False,separators=(',',':'),sort_keys=True)

def norm(v):return ' '.join(re.findall('[a-z0-9]+',v.lower()))

def stated_ratio(line,val,basis,field):
    """배수 표기나 같은 문장의 지표와 역할에 근거가 있어야 한다."""
    for m in re.finditer(r'(?<![\d.\-])(\d{1,5}(?:\.\d+)?)(?!\d|\.\d|\s*%)',line,re.I):
        if Decimal(m[1])!=val:continue
        tail=line[m.end():]
        before=re.split(r'(?<!\d)[.;!?]\s+|(?<=\d)\.\s+',line[:m.start()].lower())[-1][-240:]
        last=re.sub(r'(?<=\d),\s*(?=20\d{2}\b)',' ',before).rsplit(',',1)[-1]
        if re.search(r'(interest coverage|fixed charge coverage|coverage ratio|interest rate)',last) and not re.search('leverage',last.rsplit('coverage',1)[-1]):continue
        if re.match(r'\s*(?:[x×]\b|(?:to\s*|:\s*)1(?:\.0+)?\b(?!\.\d)|times\b)',tail,re.I):return True
        if '.' not in m[1] or not re.search(r'(?:leverage(?: ratio)?|debt to (?:adjusted )?ebitda)\b',last):continue
        if re.search(r'previously|prior quarters?|scheduled|future|formerly|million|thousand|[$€]',last):continue
        if bool(re.search(r'\bsecured\b',last))!=('SECURED' in basis) or bool(re.search(r'\bnet\b',last))!=('NET' in basis):continue
        if ('FIRST_LIEN' in basis)!=bool(re.search(r'first[- ]lien',last)):continue
        if field=='actual' and re.search(r'(?:actual|reported|our) .*(?:was|is|of)\s*$',last):return True
        if field=='cap' and re.search(r'(?:maximum|limit|not more than|not exceed).*(?:of|is|than|exceed|was)\s*$',last):return True
    return False

def by_clause(rows,name,v,role):
    """금융 약정 제목 아래 숫자 문장과 목록. 단락을 넘거나 다른 대출이 끼면 중단."""
    k=v[role]
    if k not in rows or not re.fullmatch('U[0-9]+',k):return False
    n=int(k[1:])
    if name in norm(rows[k]):return True
    if not re.search(r'leverage|debt.{0,8}ebitda',rows[k],re.I):return False
    for j in range(n-1,max(n-4,0),-1):
        text=rows.get('U'+str(j),'')
        if name in norm(text) and re.search('covenant|debt|ratio|leverage|amendment',text,re.I):return True
        if re.search(r'(?:facility|agreement|revolver|notes|loans?|margin|interest rate)\b',text,re.I):return False
    return False

def tie(rows,top,x,name,body):
    """목록의 잘못된 행 표기는 같은 심의관의 주 근거와 대조한다. 수치와 다른 계약은 손대지 않는다."""
    item=x.copy()
    if top['test']!='same' or top['period']!=body['period'] or top['issuer']!='match' or norm(top['entity'])!=norm(x['borrower']) or top['family'].upper()!=x['basis']:return item
    if not all(x[k]!='NA' and x[k]==top[k] for k in ('actual','cap')):return item
    for key,column in [('actual','reported'),('cap','limit')]:
        if item[column] not in rows and item[column]==item[key] and top[column] in rows and by_clause(rows,name,top,column):
            item[column]=top[column]
    return item

def quoted(rows,pair,tops,body,name):
    # 이름·시점·공시 표현과 한 줄의 상한/실적이 일치할 때만 표기값을 나란히 보여 준다.
    if len(pair)!=2 or len({x['reported'] for x in pair}|{x['limit'] for x in pair})!=1:return False
    rid=pair[0]['reported']
    if rid not in rows or name not in norm(rows[rid]):return False
    for item,a in zip(pair,tops):
        if item['basis'] not in ['TOTAL','NA','OTHER'] or a['family'] not in ['total','unknown','other']:return False
        if item['condition']!='ordinary' or a['test']!='same' or a['period']!=body['period'] or a['stance']=='hold':return False
        if norm(item['borrower'])!=norm(a['entity']) or a['reported']!=rid or a['limit']!=rid:return False
        if any(a[k]!=item[k] or item[k]=='NA' for k in ['actual','cap']):return False
        if norm(a['metric'])!='consolidated leverage ratio':return False
    line=rows[rid].lower()
    if re.search(r'\b(?:net|secured|first lien) leverage|not tested|breach|waived|default|suspended|previously',line):return False
    import amendments
    if not amendments.has_date(line,body['period']):return False
    metrics=re.findall(r'\bconsolidated leverage ratio (was|of less than or equal to|shall not exceed|of no more than|is) ([\d.]+) (?:to|:) 1(?:\.0+)?\b',line)
    if len(metrics)!=2:return False
    observed=[q for t,q in metrics if t in ('was','is')]
    ceiling=[q for t,q in metrics if t not in ('was','is')]
    if len(observed)!=1 or len(ceiling)!=1:return False
    return all(re.fullmatch(r'[0-9]+(?:\.[0-9]+)?',item[k]) and Decimal(n)==Decimal(item[k]) for item in pair for k,n in (('cap',ceiling[0]),('actual',observed[0])))

def aliases(rows):
    names={}
    pat=r"""(?:references to|the term)\s+["“']([^"”']{1,72})["”']\s+(?:refers? to|means)\s+([^,;]{2,100}?\b(?:LLC|Corp\.?|Corporation|Inc\.?|Limited|L\.P\.|Ltd\.?))(?=,|;|\s+and|\s*\.)"""
    for k,text in rows.items():
        for m in re.finditer(pat,text,re.I):
            old,new=norm(m[1]),norm(m[2])
            if old in ('the company','company','borrower','issuer','parent','the partnership','we','na') or not old or not new:continue
            names.setdefault(old,{})[new]=(m[2],k)
    return {key:next(iter(found.values())) for key,found in names.items() if len(found)==1}

def attach(body,steps,base):
    import filing
    rows={r['id']:r['text'] for r in body['rows']}
    for key,row in rows.items():
        if re.search(r'\b(?:has not made (?:such |the )?interest payment|failed to (?:make|pay) (?:the )?interest (?:payment|due))\b',row,re.I) and re.search('grace period|event of default',row,re.I):
            cross=bool(re.search(r'past the grace period.{0,130}event of default under.{0,45}credit agreement',row,re.I))
            base['paymentRisk']={'id':key,'cross':cross,'text':'이자 미납 공시가 있어요. 유예 기간과 이후 납부 내역을 확인하세요.'}
            break
    supplemental=base.get('recheck',{}).get('answer')
    if supplemental and not base.get('chronology') and base.get('condition')=='waived' and supplemental.get('condition')=='default_waiver':
        # '면제'라는 말과 발급일만으로 과거 위반을 추론하지 않는다. 서명 여부·행위 사실을 별도로 확인한다.
        import amendments
        ev=next((x for x in supplemental['events'] if x['when']=='current'),None)
        if ev and ev['id'] in rows:
            line=rows[ev['id']]
            n=int(ev['id'][1:])
            after=[k for k in ('U'+str(j) for j in range(n,n+5)) if k in rows and re.search(r'waiver is limited|does not modify.{0,70}future periods',rows[k],re.I)]
            timely=bool(re.search('within the period of time under',line,re.I) and amendments.has_date(line,body['period']) and re.search('was in compliance',line,re.I))
            severe=bool(re.search('event of default|not in compliance|breach|failed to comply',line,re.I))
            if not severe:
                detail='회사는 약정 기한 안에 당기 면제를 받았고 약정을 준수했다고 보고했어요.' if timely else '당기 면제 조항이에요. 면제 전에 위반이 있었는지는 확인되지 않았어요.'
                events=[]
                for x in supplemental['events']:
                    if x['when']=='current':
                        events.append(dict(x,links=list(dict.fromkeys([ev['id'],*after])),fact=detail))
                    elif x['id'] in after:
                        events.append(dict(x,fact='향후 분기에는 이번 면제가 이어지지 않아요.'))
                    else:events.append(dict(x,fact=x['fact'].replace('면책','면제')))
                base['scopeReview']=dict(supplemental,label='당기 면제 · 위반 여부 미확인',condition='waived',events=events,next='면제 대상과 효력일을 확인하세요. 당기 면제로 이전 위반을 단정할 수 없어요.')
    if any('inventoryState' in s['answer'] for s in steps):
        from covenants import build
        if not all('inventoryState' in s['answer'] for s in steps):raise ValueError()
        return build(body,steps,base)
    definitions=aliases(rows)
    def owner(name):return norm(definitions.get(norm(name),(name,''))[0])
    groups={}
    for i,s in enumerate(steps):
        for x in json.loads(s['answer'].get('facilities','[]')):
            key=norm(x['facility']).removeprefix('the ')
            if not key or key=='na':key='unknown '+str(i)
            groups.setdefault(key,[[],[],[],[]])[i].append(x)
    # 약칭을 독립된 대출로 중복 기재하지 않도록 원문에서 정의한 줄과 양쪽의 지표·시점을 모두 대조한다.
    for alias,g in list(groups.items()):
        items=[x for q in g[2:] for x in q]
        if len(items)!=1 or alias not in ('amendment','the amendment','amended agreement'):continue
        x=items[0]
        if x['nameRow'] not in rows or x['conditionRow'] not in rows:continue
        line=norm(rows[x['nameRow']])
        owners=[]
        for target,h in groups.items():
            if target==alias or not re.search(r'\b(?:amendment to|amending) (?:the )?'+re.escape(target)+r' (?:the )?'+re.escape(alias)+r'\b',line):continue
            pair=[y for q in h[2:] for y in q]
            if len(pair)==1 and all(x[k]==pair[0][k] for k in ('borrower','period','actual','reported','cap','limit','nameRow','conditionRow','condition')) and not any(c and d for c,d in zip(g,h)):owners.append(target)
        if len(owners)==1:
            dest=groups[owners[0]]
            for i,q in enumerate(g):
                for v in q:dest[i].append(dict(v,facility=next(a['facility'] for z in dest for a in z)))
            groups.pop(alias)
    known=set()
    for g in groups.values():
        for q in g:
            for v in q:known.update(v[k] for k in ('reported','limit','conditionRow','nameRow'))
    for s in steps:
        known.update(s['answer'].get(k) for k in ('reported','limit','conditionRow'))
    candidates=[]
    tops=[s['answer'] for s in steps[2:]]
    outside=[]
    for k,row in rows.items():
        if not re.search(r'leverage ratio|debt.{0,12}(?:EBITDA|EBITDAX)|consolidated (?:net )?indebtedness to',row,re.I):continue
        if not re.search(r'(?:maximum|exceed|maintain|require|financial covenant|not (?:permitted|greater)|must be|compliance|waiv(?:e|er))',row,re.I):continue
        if k not in known:candidates.append(k)
    base['scan']=dict(uncited=candidates[:24],extra=max(0,len(candidates)-24),count=len(groups))
    # 같은 원문 명칭으로 두 지표가 함께 등장할 때 구분한다. 단순한 두 답의 불일치는 한 쟁점으로 남긴다.
    separated=[]
    for name,g in groups.items():
        pieces=[g]
        for field in ('borrower','basis'):
            more=[]
            for part in pieces:
                key=lambda x:owner(x[field]) if field=='borrower' else norm(x[field])
                kinds=list(dict.fromkeys(key(x) for q in part for x in q))
                if any(len({key(x) for x in q})>1 for q in part):
                    for kind in kinds:more.append([[x for x in q if key(x)==kind] for q in part])
                else:more.append(part)
            pieces=more
        separated.extend((name,part) for part in pieces)
    base['scan']['count']=len(separated)
    active=[]
    for name,g in separated:
        cross=[v for q in g[2:] for v in q]
        all_items=[v for q in g for v in q]
        refs=list(dict.fromkeys(v[k] for v in all_items for k in ('nameRow','conditionRow','limit','reported') if v[k] in rows))
        reason=''
        if not cross:reason='두 심의관이 재검토 목록에서 제외한 후보예요. 원문을 확인하세요.'
        elif len(cross)==2 and all(v['condition']=='not_tested' and v['actual']==v['cap']=='NA' and
               re.search(r'(?:do|does) not apply to (?:the )?'+re.escape(name)+r'\b',norm(rows.get(v['conditionRow'],''))) for v in cross):
            reason='공시에서 이 약정의 적용 대상에서 제외했어요.'
        elif len(cross)==1 and cross[0]['actual']==cross[0]['cap']=='NA' and re.search(r'interest rate.{1,170}(?:decreas|increas|adjust).{0,120}leverage',rows.get(cross[0]['conditionRow'],''),re.I):
            reason='금리 조정 조항이에요. 당기 유지 약정 여부는 별도 확인하세요.'
        if reason:
            outside.append(dict(facility=all_items[0]['facility'],refs=refs,why=reason))
        else:active.append((name,g))
    separated=active
    base['scan'].update(count=len(separated),separate=outside)
    if not separated:
        if any('facilities' in s['answer'] for s in steps):
            base['reasons'].insert(0,'두 심의관이 계약 목록에서 당기 검사 대상을 찾지 못했어요.')
        return
    result=[]
    for name,g in separated:
        x=(g[2] or g[3] or g[0] or g[1])[0]
        a,b=[[tie(rows,top,v,name,body) for v in part] for part,top in zip(g[2:],tops)]
        why=[]
        if len(a)!=1 or len(b)!=1:why.append('두 심의관이 같은 계약을 한 건씩 특정하지 못했어요.')
        paired=[*a,*b] or [x]
        if any(s['answer']['issuer']!='match' or s['answer']['period']!=body['period'] for s in steps[2:]) or any(v['period']!=body['period'] for v in paired):
            why.append('공시 표지의 회사와 기준일을 확인하세요.')
        same_words=len(separated)==1 and quoted(rows,paired,tops,body,name)
        if any(norm(v['borrower']) in ('','na','company','the company') or owner(v['borrower'])!=owner(x['borrower']) or (not same_words and (v['basis']!=x['basis'] or v['basis'] not in 'TOTAL NET SECURED SECURED_NET FIRST_LIEN FIRST_LIEN_NET'.split())) for v in paired):
            why.append('차주 또는 지표의 범위를 대조하세요.')
        if any(name not in norm(rows.get(v['nameRow'],'')) or v['conditionRow'] not in rows for v in paired):why.append('계약명과 적용 조항의 원문을 확인하세요.')
        if any(v['borrower'].lower().strip() in ('borrower','issuer','parent') for v in paired):why.append('차주의 실명을 확인하세요.')
        if any(s['answer'].get('stance')=='hold' and s['answer'].get('issue')=='conflict' for s in steps[2:]):why.append('두 심의관의 반론을 원문과 대조하세요.')
        cond=x['condition'] if all(v['condition']==x['condition'] for v in paired) else 'unresolved'
        if cond=='unresolved' and {v['condition'] for v in paired}=={'waived','not_tested'}:
            # 서로 다른 분류는 숨기지 않는다. 원문에 실제로 검사하지 않았다고 쓰였는지 먼저 표시한다.
            if any(re.search(r'leverage ratio was not tested',rows.get(v['conditionRow'],''),re.I) for v in paired):
                cond='not_tested'
                why.append('검사를 하지 않았다고 공시했어요. 면제 효력에 대한 두 의견이 달라 적용 근거를 확인하세요.')
        if cond!='ordinary':why.append({'waived':'면제 범위와 효력일을 확인하세요.','not_tested':'검사 불요 조항과 다음 검사일을 확인하세요.','conditional':'당기 발동 조건을 확인하세요.'}.get(cond,'당기 검사 의무를 확인하세요.'))
        identifiers_ok=not why
        def confirmed(k,r):
            if why or any(v[k]=='NA' or not filing.evidence(rows,v,k,r) for v in paired):return
            vals=[Decimal(filing.normal(v[k])) for v in paired]
            if len(set(vals))!=1 or (k=='cap' and vals[0]<=0):return
            # 보수적으로 배수 단위와 계약명이 수치 행에 모두 인쇄된 경우에만 노출한다.
            for v,val in zip(paired,vals):
                line=rows[v[r]]
                if not by_clause(rows,name,v,r):
                    # 단일 시설의 공시 수치 행에 계약 약칭이 생략된 경우, 같은 단락의 동일 지표까지 대조한다.
                    title=rows.get(v['conditionRow'],'')
                    if not (name in norm(title) and abs(int(v[r][1:])-int(v['conditionRow'][1:]))<=1 and re.search('leverage',line,re.I) or name in norm(rows.get(v['nameRow'],'')) and 0<=int(v[r][1:])-int(v['nameRow'][1:])<=2 and re.search('leverage',line,re.I) and len(groups)==1):return
                if not stated_ratio(line,val,v['basis'],k):return
            return str(vals[0])
        actual,cap=confirmed('actual','reported'),confirmed('cap','limit')
        if not why and (not actual or not cap):why.append('계약명이 적힌 행에서 두 수치의 근거를 확인하세요.')
        refs=list(dict.fromkeys(v[r] for v in paired for r in ('nameRow','reported','limit','conditionRow') if v[r] in rows))
        defined=[definitions[norm(v['borrower'])] for v in paired if norm(v['borrower']) in definitions]
        if defined and defined[0][1] not in refs:refs.append(defined[0][1])
        result.append(dict(facility=x['facility'],borrower=defined[0][0] if defined else x['borrower'],definition=defined[0][1] if defined else '',period=x['period'],basis=x['basis'],condition=cond,
            quoted=same_words,actual=actual,cap=cap,refs=refs,reason=why[0] if why else '',votes=[len(q) for q in g]))
    if len(result)==1:
        item=result[0]
        base['single']=item
        if item['quoted'] and not item['reason'] and base['reasons']==['차주와 약정 지표의 범위를 대조하세요.'] and base.get('actual') and base.get('cap') and all(Decimal(item[k])==Decimal(base[k]) for k in ('actual','cap')):
            base['quotedOnly']=True
            base['reasons'][0]='공시 표기값만 대조했어요. 부채 범위와 예외에 따른 조정은 약정서에서 확인하세요.'
            item['basis']='OTHER'
        if item['quoted'] and not base.get('quotedOnly'):item['quoted']=False
        if not base['reasons']:
            pair=paired if len(a)==len(b)==1 else []
            def agreement(v):
                return (v['period']==body['period'] and v['condition']=='ordinary' and
                    all(v[k]!='NA' and filing.evidence(rows,v,k,r) and base[k] and Decimal(filing.normal(v[k]))==Decimal(base[k]) and stated_ratio(rows[v[r]],Decimal(base[k]),v['basis'],k) for k,r in [('actual','reported'),('cap','limit')]))
            if not identifiers_ok or not pair or not all(agreement(v) for v in pair) or not all(owner(t['entity'])==owner(item['borrower']) and t['family'].upper()==item['basis'] for t in tops) or len({owner(v['borrower']) for v in pair})!=1 or len({v['basis'] for v in pair})!=1:
                base['reasons'].insert(0,'계약 목록과 본문 판독이 일치하지 않아 비교를 멈췄어요.')
            else:
                item.update(actual=base['actual'],cap=base['cap'],reason='')
        return
    base['facilities']=result
    base['reasons'].insert(0,'계약별 근거를 나눴어요. 차주와 적용일을 각각 확인하세요.')
    base.update(actual=None,cap=None,calc=None,condition='unresolved')

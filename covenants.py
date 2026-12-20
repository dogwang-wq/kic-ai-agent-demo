# GPT-6 Codex · 지표별 독립 의견과 누락 후보를 원문에서 검증한다.
import json,re
from panel import sha
from contract_terms import (LABELS,LEVERAGE,SIDE,TEST,OBLIGATION,audit_obligations,trigger,assess,canon,clean,distinct,family,
                            lower,precise,printed,related,audit_scan,spans)
def _alias(text):
    return re.sub(r'\b(?:incorporated|inc|corporation|corp|limited|ltd|llc|plc|company)$','',canon(text)).strip()
def _company(source,entity):
    import amendments
    return amendments.company_match(source,entity) or (canon(entity)==canon(source) and canon(source) not in ('','na','issuer','company','parent','borrower','unknown'))
def _grounded(key,line):
    return bool(key and key not in ('na','company','issuer','borrower','parent') and (' '+key+' ') in (' '+canon(line)+' '))
def event_only(text):
    """Pure pricing, dividend, or additional-borrowing triggers stay in the other-obligations list."""
    if re.search(r'(?:\bmaintain\b|maintenance (?:covenant|test)|financial covenants?|(?:minimum|maximum) .{1,60}shall|유지하여야|유지해야|준수해야)',text,re.I):return ''
    if re.search(r'additional interest in the amount|borrowings .{0,80}bear floating interest|pricing grid|가산금리\s*(?:변경|인상)',text,re.I):return 'pricing'
    if re.search(r'restrictions? on dividend increases|배당\s*(?:제한|금지)',text,re.I):return 'restriction'
    if re.search(r'incur additional (?:debt|indebtedness) unless|(?:enters into may not cause|subject to the) .{0,22}debt to equity ratio|추가\s*차입\s*(?:을\s*)?(?:제한|금지)',text,re.I):return 'incurrence'
    return ''
def _named_subfacility(rows,x):
    """Connect a quoted revolving sub-facility, its own covenant header and its named report.
    A shortened model label alone is insufficient. Do not infer an owner or a condition.
    """
    if x['condition']!='ordinary' or not all(re.fullmatch(r'U[1-9][0-9]*',x[f]) and x[f] in rows for f in ('nameRow','limit','reported','conditionRow')):return
    origin,limit,report=(int(x[f][1:]) for f in ('nameRow','limit','reported'))
    if not origin<limit<report or report-limit>6:return
    at=lambda n:'U'+str(n)
    line=lambda n:rows.get(at(n),'')
    given=canon(x['facility'])
    # The closest heading must introduce the exact named revolver. No intervening loan heading.
    for j in range(limit-1,max(0,limit-7),-1):
        header=re.match(r'^(?:The )?([\w.\- ]{0,62}Revolving Credit Facility) carries financial covenants\b',line(j),re.I)
        if not header:continue
        child=header[1].strip();key=canon(child)
        if origin>j or report-j>7 or x['conditionRow'] not in (x['limit'],at(j)):return
        if any(_IDENTIFIER.search(line(q)) or re.search('(?:has|carries) financial covenants',line(q),re.I) for q in range(j+1,report)):return
        named=re.findall(r'\bin compliance.{0,70}under the ([\w.\- ]+? (?:Facility|Agreement))\b',line(report),re.I)
        if len(named)!=1:return
        candidates=[]
        for n in range(j-1,max(0,j-13),-1):
            if 'revolving credit facility' not in line(n).lower():continue
            parts=re.split(r'\bprovid(?:es|ed) for\b',line(n),flags=re.I)
            if len(parts)!=2:continue
            quoted=lambda t:[canon(m[1]) for m in re.finditer(r'\((?:the )?[“"]([^“”"]{3,90}(?:Facility|Agreement))[”"]\)',t,re.I)]
            parents=quoted(parts[0]);sub=quoted(parts[1])
            if len(parents)!=1 or sub!=[key] or parents[0]==key or len(parents[0].split())<3:continue
            parent=parents[0]
            if not canon(parts[0]).endswith(parent) or canon(named[0]) not in (key,parent):continue
            if given not in (key,parent,parent+' revolver'):continue
            if not n-1<=origin<=j or not (canon(line(origin)) in (key,parent) or origin in (n,j)):continue
            # If the reported ratio is attributed to another agreement, even in the same sentence, hold it.
            targets={canon(m[1]) for m in re.finditer(r'\b(?:under|pursuant to|for) (?:the )?([\w.\- ]{1,72}? (?:Facility|Agreement))\b',line(report),re.I)}
            if not targets or targets-{parent,key}:continue
            if not printed(rows,x,False) or not printed(rows,x,True):continue
            candidates.append((child,at(j),at(n)))
        if len(candidates)==1:return candidates[0]
        return

def _child(rows,x):
    """Use the named sub-facility only if defined under this parent and explicitly bound in this subsection."""
    line=rows.get(x['nameRow'],'');parent=canon(x['facility'])
    if not _grounded(parent,line):return
    definition=x['nameRow']
    if canon(line)==parent and re.fullmatch('U[1-9][0-9]*',definition):
        adjacent='U'+str(int(definition[1:])+1)
        if _grounded(parent,rows.get(adjacent,'')):
            line=rows[adjacent];definition=adjacent
    if not re.search(r'provid(?:es|ed) for',line,re.I):return
    names=[m[1] for m in re.finditer(r'\((?:the )?[“"]([^“”"]{3,90}(?:Facility|Agreement))[”"]\)',line)]
    if parent not in {canon(v) for v in names} or len(names)<2:return
    ids=[int(k[1:]) for k in related(x)[:2] if k in rows and re.fullmatch('U[0-9]+',k)]
    if not ids:return
    for child in names:
        key=canon(child)
        if key==parent or key=='credit facility' or line.find(child)<line.find(x['facility']) and x['facility'] in line:continue
        for j in range(min(ids)-1,max(0,min(ids)-7),-1):
            t=rows.get('U'+str(j),'')
            if not re.search(r'carries financial covenants|financial covenants applicable',t,re.I):continue
            if not canon(t).startswith(key+' '):return
            if max(ids)-j>7:return
            recorded=rows.get(x['reported'],'')
            if recorded and not (_grounded(key,recorded) or _grounded(parent,recorded)):return
            return child,'U'+str(j),definition
def link(rows,data,lists):
    """Never fill an answer from another agent. Only reconnect a label or a unique original citation."""
    import facilities
    names=facilities.aliases(rows)
    for i,arr in enumerate(data):
        for x in arr[:]:
            ref=x['conditionRow']
            line=rows.get(ref,'')
            kind=event_only(line)
            if (not kind and x['actual']==x['cap']=='NA' and x['condition'] in ('not_tested','unresolved','conditional')
                    and re.search(r'\bincurrence\b|추가 차입',x['metric'],re.I)
                    and re.search(r'incurrence[- ]based.{0,100}not maintenance covenants|추가 차입.{0,70}유지 의무.{0,10}없',line,re.I)):
                kind='incurrence'
            if (not kind and x['basis']=='OTHER' and x['actual']=='NA' and x['condition']=='unresolved' and
                re.search(r'(?:pricing|rate |margin|interest rate|금리|이율)',x['metric'],re.I) and
                re.search(r'(?:interest rate|margin|금리).{0,160}(?:decreas|increas|adjust|인하|인상)',line,re.I)):
                kind='pricing'
            if kind and (x['basis']=='OTHER' or x['actual']=='NA' and x['reported'] in ('NA',ref) and x['limit'] in ('NA',ref)):
                lists[i].append(dict(facility=x['facility'],ref=ref,kind=kind,subject=x['finding']))
                arr.remove(x)
        for x in arr:
            raw=x.copy()
            def repair(k,v,why):
                x['raw']=raw
                x[k]=v
                x.setdefault('repairs',[]).append(why)
            if x['basis'] in ('FIXED_PRE','FIXED_POST'):
                raw_lines=' '.join(rows[k] for k in related(x) if k in rows)
                if not re.search(r'\b(?:pre|post)[- ]compensation\b|보상\s*(?:전|후)',raw_lines,re.I) and any(p[2]=='FIXED_CHARGE' for p in spans(raw_lines)):
                    repair('basis','FIXED_CHARGE','원문에 보상 전후 구분이 없어 일반 고정비보상비율로 함께 표시했습니다.')
                    x['categoryPending']=True
            named=_named_subfacility(rows,x)
            child=named or _child(rows,x)
            if named and x['conditionRow']!=named[1]:
                repair('conditionRow',named[1],'수치 바로 앞의 검사 조항에서 적용 대출을 확인했습니다.')
            if child:
                repair('facility',child[0],'계약의 정의 조항과 검사 의무가 지정한 세부 대출을 연결했습니다.')
                x['subheading']=child[1]
                if x['nameRow']!=child[2]:repair('nameRow',child[2],'제목에 이어지는 계약의 정의 조항을 확인했습니다.')
            scoped=distinct(k for k in related(x) if k in rows)
            anchors=[int(k[1:]) for k in scoped if re.fullmatch(r'U\d+',k)]
            near=distinct('U'+str(j) for p in anchors for j in range(max(1,p-10),p+11) if 'U'+str(j) in rows)
            who=canon(x['borrower'])
            name=canon(x['facility'])
            if not _grounded(name,rows.get(x['nameRow'],'')):
                # A borrower prefix is removable only when the same row actually names the shorter facility.
                line=rows.get(x['nameRow'],'')
                possible=[k for k,v in names.items() if canon(v[0])==who]+[_alias(x['borrower'])]
                for b in possible:
                    short=name.removeprefix(b+' ')
                    if b and short!=name and len(short.split())>=2 and _grounded(b,line) and _grounded(short,line):
                        phrase=re.search(r'\b'+r'\W+'.join(map(re.escape,short.split()))+r'\b',line,re.I)
                        if phrase:
                            repair('facility',phrase[0],'원문에 정의된 계약 약칭으로 연결했습니다.')
                            name=short;break
            if x['nameRow'] in rows and not _grounded(name,rows.get(x['nameRow'],'')) and _grounded(name,rows.get(x['conditionRow'],'')):
                local=[k for k in near if _grounded(name,rows[k]) and _grounded(who,rows[k])]
                repair('nameRow',local[0] if len(local)==1 else x['conditionRow'],'계약명이 기재된 적용 조항으로 연결했습니다.')
            if x['basis']=='OTHER' and x['condition']=='ordinary' and x['cap']!='NA':
                kinds=set(p[2] for p in spans(x['metric']))
                if len(kinds)==1 and not SIDE.search(x['metric']) and not re.search('trigger|dividend|restriction|buyback',x['metric'],re.I):
                    kind=next(iter(kinds))
                    if printed(rows,dict(x,basis=kind),False) and any(v['basis']==kind and v['limit']==x['limit'] and v['cap']==x['cap'] and canon(v['facility'])==name and canon(v['borrower'])==who for arr2 in data[2:] if arr2 is not arr for v in arr2):
                        repair('basis',kind,'원문 지표명과 기준값을 대조해 세부 지표로 분류했습니다.')
            for short,(full,ref) in names.items():
                if canon(full)==who and any(_grounded(short,rows[k]) for k in scoped):
                    x['aliasVerified']=ref;break
            for field,metric in [('reported','actual'),('limit','cap')]:
                if x[field] in rows:
                    # Correct a heading/continuation reference only within a single expressly named amendment.
                    if field=='limit' and x['conditionRow'] in rows and not printed(rows,x,False):
                        cited=rows[x[field]]
                        ids=[int(k[1:]) for k in (x['nameRow'],x[field],x['conditionRow']) if re.fullmatch('U[0-9]+',k)]
                        if len(ids)==3 and max(ids)-min(ids)<=6 and re.search('The Amendment amended',cited,re.I) and re.search('the amendment requires',rows[x['conditionRow']],re.I) and not spans(cited) and printed(rows,dict(x,limit=x['conditionRow']),False):
                            repair(field,x['conditionRow'],'개정 안내와 같은 절에서 수치를 명시한 약정 행을 확인했습니다.')
                    continue
                if precise(x[metric]) is None or precise(x[field])!=precise(x[metric]):continue
                matches=[k for k in near if x[metric].split('.')[0] in rows[k] and printed(rows,dict(x,**{field:k}),metric=='actual')]
                if len(matches)==1:repair(field,matches[0],('보고값' if metric=='actual' else '약정 기준')+'의 인용 위치를 원문에서 확인했습니다.')
            # A filing can repeat a disclosure in MD&A and spell out a collective scope there.
            if x['reported'] in rows and x['basis'] in LEVERAGE and not _grounded(name,rows[x['reported']]) and printed(rows,x,True):
                combined=[k for k,t in rows.items() if re.search('collectively (?:referred to as|the)',t,re.I) and _grounded(name,t) and
                          (any(_grounded(alias,t) for alias,(legal,_) in names.items() if canon(legal)==who) or _grounded(who,t)) and
                          re.search(r'under the .{0,55}agreements?.{0,50}(?:not to exceed|must not exceed)',t,re.I) and
                          any(phrase[0] in t and _grounded(canon(phrase[1]),t) and ((names.get(phrase[1].lower()) or ('',''))[0]==x['borrower'] or canon(phrase[1])==who) for phrase in re.finditer(r"\b([\w-]+)['’]s (?:total )?leverage ratio was [\d.]+x\b",rows[x['reported']],re.I)) and
                          printed(rows,dict(x,reported=k),True) and printed(rows,dict(x,limit=k),False)]
                if len(combined)==1:
                    repair('reported',combined[0],'당기 실적이 반복 공시된 문단에서 공동 적용 계약명과 같은 상한을 확인했습니다.')
    return data,lists

def _names(rows,items):
    import facilities
    alias=facilities.aliases(rows)
    def who(v):return alias.get(facilities.norm(v['borrower']),(v['borrower'],''))[0]
    return who,alias
def _bucket(items,body,rows):
    """Group exact keys first. Ambiguity and repeats are retained for human review."""
    who,_=_names(rows,items)
    out={}
    for i,arr in enumerate(items):
        for x in arr:
            # Do not drop a candidate reported by just one reader.
            basis=x['basis']
            detail=(x['conditionRow'] if x['conditionRow'] in rows and x['actual']==x['cap']=='NA' else canon(x['metric'])) if basis=='OTHER' else ''
            name=canon(x['facility'])
            borrower=canon(who(x))
            key=(name,borrower,basis,detail)
            owners=[k for k in out if k[0]==name and k[2:]==key[2:] and _company(k[1],borrower)]
            if key not in out and len(owners)==1:key=owners[0]
            out.setdefault(key,[[],[],[],[]])[i].append(x)
    # When only the owner is missing, keep the disagreement as one explicit hold, never a match.
    # Both raw opinions must point to the exact same named provision and direction.
    def ref(v):
        return tuple(v[k] for k in ('facility','period','basis','metric','op','unit','condition','reported','limit','conditionRow','nameRow','actual','cap'))
    for key in list(out):
        if key[1] not in ('na','') or key[0] in ('na','') or key[2]=='OTHER':continue
        pairs=out[key]
        if sum(map(len,pairs[2:]))!=1:continue
        x=(pairs[2]+pairs[3])[0]
        if not all(x[k] in rows for k in ('limit','conditionRow','nameRow')) or not _grounded(key[0],rows[x['nameRow']]):continue
        known=[k for k in out if k!=key and k[0]==key[0] and k[2:]==key[2:] and k[1] not in ('na','')]
        if len(known)!=1:continue
        valid=out[known[0]]
        if not all(len(a)+len(b)<=1 for a,b in zip(valid,pairs)) or sum(map(len,valid[2:]))!=1:continue
        y=(valid[2]+valid[3])[0]
        if ref(x)!=ref(y):continue
        x['unknownOwner']=y['unknownOwner']=True
        out[known[0]]=[a+b for a,b in zip(valid,pairs)]
        del out[key]
    for key,pairs in out.items():
        if any(len({'low' if lower(v) else 'high' for v in side})>1 for side in pairs):
            for flag in [False,True]:yield key,[[v for v in side if lower(v)==flag] for side in pairs]
        else:yield key,pairs

_IDENTIFIER=re.compile(r"\b(?:[A-Z0-9][\w.’’&-]* ){1,6}(?:Facility|Credit Agreement|Loan Agreement|Notes|Revolver)\b|(?:[A-Z가-힣0-9]{1,18} ){1,3}(?:대출약정|대출계약|여신약정)")
def _crossed_name(name,line,mark):
    # A source row can contain several loans. Its first name is not an anchor for every later figure.
    if not mark:return False
    found=[]
    for m in _IDENTIFIER.finditer(line):
        ident=canon(m[0])
        if ident=='the '+name or ident.endswith(' '+name) or name.endswith(' '+ident):ident=name
        if re.search(r'(?:do(?:es)? not apply to|not applicable to|excluding)\s*(?:the\s*)?$',line[:m.start()],re.I):
            if ident==name:return True
            continue
        if ident in ('credit agreement','loan agreement','facility','notes','revolver','대출약정','여신약정','대출계약'):continue
        found.append((m.start(),m.end(),ident))
    if len(set(i[2] for i in found)|{name})<=1:return False
    prev=[v for v in found if v[1]<=mark['start']]
    if prev and prev[-1][2]!=name:return True
    after=line[mark['end']:]
    nxt=next((v for v in found if v[0]>=mark['end']),None)
    if nxt and nxt[2]!=name and re.fullmatch(r'\s*(?:under|pursuant to|for|in respect of)\s*(?:the\s*)?',after[:nxt[0]-mark['end']],re.I):return True
    return False
def _refrows(body,rows,who,x):
    name=canon(x['facility']);borrower=canon(who(x))
    if not _grounded(name,rows.get(x['nameRow'],'')):return False
    if not borrower or borrower in ('na','company','borrower','issuer','parent','당사'):return False
    if not (x.get('aliasVerified') or _company(who(x),body['company']) or _grounded(borrower,' '.join(rows.get(k,'') for k in related(x))) or
            _grounded(borrower,' '.join(list(rows.values())[:100]))):return False
    if x['conditionRow'] not in rows:return False
    for k in ('reported','limit'):
        rid=x[k]
        if rid=='NA':continue
        if rid not in rows:return False
        if _grounded(name,rows[rid]):
            if _crossed_name(name,rows[rid],printed(rows,x,k=='reported')):return False
            continue
        if not re.fullmatch('U[1-9][0-9]*',rid):return False
        if k=='limit' and re.fullmatch(r'U\d+',x['nameRow']) and re.fullmatch(r'U\d+',x['conditionRow']):
            origin=rows[x['nameRow']];clause=rows[x['conditionRow']]
            if (0<int(rid[1:])-int(x['nameRow'][1:])<=2 and 0<int(x['conditionRow'][1:])-int(rid[1:])<=4 and
                re.search(r'(?:\(|, )the [“"]Prior Credit Agreement[”"]\)',origin) and rows[rid].startswith('The Amendment amended the Prior Credit Agreement') and
                'the amendment requires' in clause.lower() and printed(rows,x,False) and printed(rows,dict(x,limit=x['conditionRow']),False)):continue
        pos=int(rid[1:])
        near=[rows['U'+str(j)] for j in range(max(1,pos-5),pos) if 'U'+str(j) in rows]
        cond=rows.get(x['conditionRow'],'')
        # Carry only a limit over a clause that explicitly incorporates the source covenant into this facility.
        if k=='limit' and _grounded(name,cond) and re.search(r'was incorporated into|is incorporated into',cond,re.I):
            lead,_,dest=re.split('(was incorporated into|is incorporated into)',cond,maxsplit=1,flags=re.I)
            if canon(dest)==name and x['basis'] in {p[2] for p in spans(lead)}:
                src=re.search(r'for the ([\w.\- ]{2,90}(?:Facility|Agreement))[, ]',lead,re.I)
                if src and any(_grounded(canon(src[1]),t) and x['basis'] in {p[2] for p in spans(t)} for t in near[-2:]):continue
        # The closest named agreement controls. Never jump a more recent agreement heading.
        for t in reversed(near):
            if _grounded(name,t):break
            if t.startswith('The Amendment amended the Prior Credit Agreement') and 'Prior Credit Agreement' in rows[x['nameRow']] and 'the amendment requires' in rows[rid].lower():continue
            if re.search(r'\b(?:[A-Z][\w.\-]+ ){1,6}(?:Credit Agreement|Facility|Loan Agreement|Notes)\b|(?:대출|차입|여신)\s*약정\s*$',t):return False
        if not any(_grounded(name,t) for t in near):
            if not (_grounded(name,rows.get(x['conditionRow'],'')) and re.search(r'incorporated into|same as|also appl',rows.get(x['conditionRow'],''),re.I)):return False
        if _grounded(name,rows.get(x['conditionRow'],'')) and re.search(r'\bcarries financial covenants\b',rows[x['conditionRow']],re.I) and 'under the' in rows[rid] and 'in compliance' in rows[rid] and _grounded(name,rows.get(x['nameRow'],'')) and any(_grounded(canon(parent),rows[x['nameRow']]) for parent in re.findall(r'in compliance.{0,70}under the ([\w ]+? (?:Facility|Agreement))\b',rows[rid],re.I)):continue
        if any(re.search(r'(?:facilit(?:y|ies)|loan agreement|credit agreement|notes due|대출약정)\b',t,re.I) and not _grounded(name,t) for t in [rows[rid]]):return False
    return True

def _compare(rows,body,g,steps,who,alias,guards,contracts):
    import scope_checks
    import facilities
    selected=[v for side in g[2:] for v in side]
    votes=[len(side) for side in g]
    x=next(iter(selected or (g[0]+g[1])))
    all_items=selected or g[0]+g[1]
    refs=distinct(k for a in all_items for k in related(a)+related(a.get('raw',a)) if k in rows)
    def_id=alias.get(facilities.norm(x['borrower']),('', ''))[1]
    if def_id and def_id not in refs:refs.append(def_id)
    refs=distinct(refs+[a[extra] for a in all_items for extra in ('aliasVerified','subheading') if a.get(extra)])
    why=[]
    uncertain=any(a.get('unknownOwner') for a in selected)
    if any(a.get('categoryPending') for a in all_items):why.append('보상 전후 구분이 원문과 다릅니다. 고정비의 산정 범위를 확인하세요.')
    if uncertain:why.append('같은 계약의 차주가 확정되지 않았습니다. 차주명과 적용 조항을 확인하세요.')
    cond=x['condition'] if all(a['condition']==x['condition'] for a in all_items) else 'unresolved'
    if not selected:why.append('첫 검토에만 나온 지표입니다. 적용 여부를 확인하세요.')
    elif votes[2:]!=[1,1]:why.append('두 심의관의 검토 목록이 다릅니다. 약정명과 적용 지표를 확인하세요.')
    if any(t['answer'].get('issuer')!='match' or t['answer'].get('period')!=body['period'] for t in steps[2:]) or any(a['period']!=body['period'] for a in all_items):why.append('회사명과 기준일을 다시 확인하세요.')
    if any(a['basis']=='OTHER' or a['op']=='NA' or a['unit'] in ('NA','other') for a in all_items):why.append('원문의 지표 정의와 단위, 상한·하한을 확인하세요.')
    if not all(a['op']==x['op'] and a['unit']==x['unit'] and a['basis']==x['basis'] and _company(who(x),who(a)) for a in all_items):why.append('지표 또는 기준 방향·단위가 다릅니다.')
    if not all(_refrows(body,rows,who,a) for a in all_items):why.append('차주와 계약명, 수치가 적힌 조항을 함께 확인하세요.')
    opposed=any(a['verdict']=='contradicted' for a in all_items)
    # A correction is verifiable only if the challenged reader actually changed its value,
    # both final citations are grounded below, and the two final measurements agree.
    def corrected(i):
        if len(g[i])!=1 or len(g[2+i])!=1 or len(g[3-i])!=1:return False
        start,last,peer=g[i][0],g[i+2][0],g[3-i][0]
        return (peer['verdict']=='contradicted' and last['verdict']=='supported' and
                all(start[k]==last[k]==peer[k] for k in ('basis','period','condition','op','unit')) and
                any(precise(start[k]) is not None and precise(start[k])!=precise(last[k])==precise(peer[k]) for k in ('cap','actual')))
    resolved=opposed and any(corrected(i) for i in (0,1))
    if opposed and not resolved:why.append('반론이 남아 있습니다. 해당 지표의 원문을 대조하세요.')
    # The aggregate review cannot validate itself. Search the full document for disqualifying
    # evidence, including clauses neither reviewer cited. Never replace a report or a vote.
    extra,parties=scope_checks.inspect(rows,x,all_items,contracts,alias,who,_company,guards)
    refs=distinct(refs+[z['ref']for z in extra]+parties)
    if extra:
        reasons=[z['reason'] for z in extra]
        if cond=='ordinary' or cond=='unresolved':why=reasons+why
        else:why.extend(reasons)
    identity_ok=not why
    if {a['condition'] for a in all_items}=={'waived','not_tested'} and all(re.search(r'was not tested|testing was suspended|shall not be tested|검사 불요',rows.get(a['conditionRow'],''),re.I) for a in all_items):cond='not_tested'
    if cond!='ordinary':
        why.append(dict(waived='검사 면제의 범위와 종료일을 확인하세요.',not_tested='검사 불요 근거와 재개일을 확인하세요.',conditional='검사 조건의 충족 여부를 확인하세요.',unresolved='당기 적용 여부나 면제 범위를 확인하세요.').get(cond,'당기 검사 의무를 확인하세요.'))
    foundation=not why
    evidence={}
    def number(field):
        if not (foundation or field=='actual' and identity_ok and cond in ('waived','not_tested','conditional')):return
        values=[precise(y[field]) for y in selected]
        if all(y[field]=='NA' for y in selected):
            why.append('당기 실적을 확인할 산출표가 필요합니다.' if field=='actual' else '기준일에 유효한 약정 조항이 필요합니다.');return
        if None in values or len(set(values))!=1:
            why.append('두 심의관의 '+('보고값' if field=='actual' else '약정 기준')+'이 다릅니다.');return
        marks=[printed(rows,y,field=='actual') for y in selected]
        if not all(marks):
            why.append(('보고값' if field=='actual' else '약정 기준')+'의 지표와 단위, 적용 기간을 원문에서 확인하세요.');return
        evidence[field]=marks[0]
        return max((y[field] for y in selected),key=len)
    actual=number('actual');cap=number('cap')
    if not resolved and any(a['verdict']!='supported' for a in all_items) and not why:why.append('상호 검증에서 근거가 충분한지 확인하지 못했습니다.')
    if not why and evidence['actual']==evidence['cap']:why.append('실적과 약정 기준의 출처가 같습니다. 각각의 수치를 확인하세요.')
    if not why and x['unit']=='x' and (precise(cap)<=0 or precise(actual)<0):why.append('0 이하 기준 또는 음수의 산정 방식을 확인하세요.')
    if not why:
        # A source cannot be used as a maintenance test solely because a ratio appeared in a pricing grid.
        evidence_text=' '.join(rows.get(x[k],'') for k in ('conditionRow','reported','limit'))
        checks=[s for s in re.split(r'\.\s+',evidence_text) if x['basis'] in {p[2] for p in spans(s)}]
        source=rows.get(x['limit'],'')
        if re.search(r'incur (?:any )?additional (?:indebtedness|debt)|additional interest|pricing grid|restrictions? on dividend|추가\s*차입|가산\s*금리|배당\s*제한',source,re.I) and not re.search(r'(?:required to maintain|\bmust maintain|shall maintain|shall not permit|유지해야|유지하여야)',source,re.I):
            why.append('행위 조건이나 금리 조정 기준인지 확인하세요.')
        if SIDE.search(evidence_text) and not re.search(r'(?:\bmaintain|\bcovenant|\bcompliance|\bfinancial test|유지|준수)',evidence_text,re.I):why.append('가산금리·추가 차입 조건과 유지 의무를 구분하세요.')
        if re.search(r'(?:not (?:be )?tested|testing .{0,18}suspended|검사\s*(?:면제|유예)|테스트\s*면제)',' '.join(checks),re.I) and not any(t['condition']=='ordinary' and t['conditionRow']!=x['conditionRow'] for t in selected):
            why.append('검사 유예가 이 지표에 적용되는지 확인하세요.')
    repairs=distinct(text for a in selected for text in a.get('repairs',[]))
    result=dict(repairs=repairs,facility=clean(x['facility']),borrower='NA' if uncertain else clean(who(x)),definition='' if uncertain else def_id,period=body['period'],basis=x['basis'],metric=clean(x['metric']),
       corrected=bool(resolved and not why),op=x['op'],unit=x['unit'],condition=cond,actual=actual,cap=cap,refs=refs,quoted=False,reason=why[0] if why else '',reasons=distinct(why),
       votes=votes,marks=evidence,readings=[({k:clean(v.get('raw',v)[k]) for k in ('facility','borrower','basis','metric','actual','cap','op','unit','condition','reported','limit','verdict','finding','conditionRow','nameRow')} if len(side)==1 else None) for side in g for v in [side[0] if side else {}]])
    if extra:result['scopeChecks']=extra
    if parties:result['partyRefs']=parties
    if uncertain:result.update(ownerPending=True,condition='unresolved')
    if not why:result.update(assess(x,rows))
    else:result.update(margin=None,state='hold')
    return result

def _gap(item,text,ref,kind,day):
    return dict(facility='계약 확인 필요',borrower='차주 확인 필요',definition='',period=day,basis=kind,metric=LABELS.get(kind,'지표 확인'),
        op='NA',unit='NA',condition='unresolved',actual=None,cap=None,refs=[ref],quoted=False,reason=item,reasons=[item],votes=[0,0,0,0],marks={},readings=[None]*4,margin=None,state='hold',scanOnly=True)
def _key_terms(arrays,rows):
    terms={}
    for i,arr in enumerate(arrays):
        for t in arr:
            ref=t['ref']
            key=(ref,canon(t['facility']),t['kind'])
            entry=terms.setdefault(key,dict(facility=clean(t['facility']),kind=t['kind'],ref=ref if ref in rows else None,reviewers=[[],[],[],[]]))
            entry['reviewers'][i].append(clean(t['subject']))
    for v in terms.values():
        v['state']='reference' if v['ref'] and all(v['reviewers'][2:]) else 'verify'
    return list(terms.values())

def build(body,steps,base):
    rows={x['id']:x['text'] for x in body['rows']}
    data=[json.loads(t['answer']['facilities']) for t in steps]
    lists=[json.loads(t['answer']['otherTerms']) for t in steps]
    data,lists=link(rows,data,lists)
    who,alias=_names(rows,data)
    import scope_checks
    guards=scope_checks.index(rows,body['period'])
    contracts={canon(x['facility']) for arr in data for x in arr if canon(x['facility']) not in ('','na')}
    findings=[];removed=[]
    for key,g in _bucket(data,body,rows):
        review=_compare(rows,body,g,steps,who,alias,guards,contracts)
        if sum(review['votes'][2:])==0:
            removed.append(dict(facility=review['facility']+' · '+LABELS[review['basis']],refs=review['refs'],why=review['reason']))
        else:findings.append(review)
    terms=_key_terms(lists,rows)
    raw=audit_scan(rows)
    # Coverage is assessed per metric, not by marking an entire paragraph as reviewed.
    assigned={rid for x in findings for rid in x['refs']}|{x['ref'] for x in terms if x['ref']}
    missing=[];possible=[];review_tags={}
    for rid,kinds in raw.items():
        text=rows[rid]
        for group in audit_obligations(text):
            if not any(t['ref']==rid and t['kind']==group for t in terms):
                terms.append(dict(facility='추가 확인',kind=group,ref=rid,reviewers=[[],[],[],[]],state='verify',scanOnly=True))
                assigned.add(rid)
        if not kinds and not OBLIGATION.search(text) and not re.search(r'covenant|default under|waiv|약정|의무|미준수|cross[- ]default|breach of|not in compliance',text,re.I):
            if rid not in assigned:possible.append(rid)
            continue
        nonfinancial=event_only(text)
        if nonfinancial and len(kinds)<=1 and (not kinds or kinds[0] in ('LEVERAGE','DEBT_CAPITAL','FIXED_CHARGE')):
            if not any(x['ref']==rid and x['kind']==nonfinancial for x in terms):
                terms.append(dict(facility='적용 범위 확인',kind=nonfinancial,ref=rid,reviewers=[[],[],[],[]],state='verify',scanOnly=True))
            continue
        if rid not in assigned:possible.append(rid)
        if re.fullmatch(r'.{0,48} Limit Right',text,re.I):continue
        if not TEST.search(text):continue
        for kind in kinds:
            tests=distinct(x[2] for x in spans(text) if family(x[2])==kind)
            for tag in tests:
                linked=[x for x in findings if x['basis']==tag and rid in x['refs']]
                if linked:
                    # Expose distinct facility names even when two tests share one row, metric and value.
                    names=[canon(x['facility']) for x in linked]
                    if any(not any(n==k or n.endswith(' '+k) or k.endswith(' '+n) for k in names) for n in (canon(m[0])for m in _IDENTIFIER.finditer(text)) if n not in ('facility','notes','credit agreement','revolver','loan agreement')):
                        review_tags.setdefault(rid,[]).append(tag);possible.append(rid)
                    continue
                # A repeated disclosure needs a link as well. Avoid making another numerical test from it.
                existing=any(x['basis']==tag for x in findings)
                if existing or (kind=='LEVERAGE' and any(x['basis'] in LEVERAGE for x in findings) and not re.search(r'\b(?:total|net|secured|first.lien|consolidated) leverage|consolidated debt to consolidated EBITD',text,re.I)):
                    if rid not in possible:possible.append(rid)
                    review_tags.setdefault(rid,[]).append(tag)
                    continue
                if any(t['ref']==rid and t['kind'] in ('incurrence','pricing','future','expired','exception') and t['state']=='reference' for t in terms) and (SIDE.search(text) or re.search('amended|effective|commencing|후속|개정',text,re.I)):
                    if rid not in possible:possible.append(rid)
                    continue
                missing.append((tag,rid))
    for tag in distinct(t[0] for t in missing):
        refs=distinct(k for t,k in missing if t==tag)
        hold=_gap('두 심의관의 최종 목록에 없는 지표입니다. 원문에서 적용 여부를 확인하세요.',rows[refs[0]],refs[0],tag,body['period'])
        hold['refs']=refs;findings.append(hold)
    partial=any(s['answer'].get('inventoryState')!='listed' for s in steps[2:]) or any(v['votes'][2:]!=[1,1] for v in findings) or bool(removed)
    partial=partial or any(v.get('ownerPending') for v in findings)
    for v in terms:
        # Preserve the two reviewers’ text. This quote is a location, not a third finding.
        if v['ref'] in rows and (m:=trigger(rows[v['ref']],v['kind'])):v['trigger']=m
        if any(not any(t and t!='NA' for t in side) for side in v['reviewers'][2:]):v['state']='verify'
    scope_checks.expand(rows,raw,terms,body['period'],findings)
    occupied={t['ref']for t in terms if t['ref']}
    possible=[r for r in possible if r not in occupied or r in review_tags or raw.get(r)]
    extra=[v for v in terms if v['state']=='verify']
    issues=[]
    if partial:issues.append('심의관이 목록 확인을 끝내지 못했습니다.')
    if extra:issues.append('계약 조건 중 양쪽의 인용이 일치하지 않는 항목이 있습니다.')
    if not findings:issues.append('당기 재무약정을 특정하지 못했습니다. 약정서와 변경 내역을 요청하세요.')
    if missing:issues.append('두 심의관이 함께 놓쳤을 수 있는 지표가 있습니다.')
    if removed:issues.append('첫 검토에서만 나온 지표의 제외 사유를 확인하세요.')
    # No overall pass or automatic clearance. Only the matched numerical comparisons are rendered.
    checked=sum(v['state']!='hold' for v in findings)
    if len(findings)>checked:issues.append('근거가 부족한 항목의 비교를 보류했습니다.')
    if review_tags:issues.append('같은 종류의 지표가 다른 계약이나 시점에도 적용되는지 확인하세요.')
    if possible:issues.append('약정 관련 문단 중 추가로 확인할 근거가 있습니다.')
    if any(v['state'] in ('excess','shortfall','strict') for v in findings):issues.insert(0,'약정 기준을 벗어난 보고값이 있습니다. 면제와 조정 근거를 확인하세요.')
    if any(v['state']=='edge' for v in findings):issues.append('약정 기준과 같습니다. 반올림 전 산출표를 확인하세요.')
    # Dates are shown as a separate reading aid, never a third vote or a replacement for a missing source.
    intervals=guards['calendar']
    for v in findings:
        matches=[d for d in intervals if d['row'] in v['refs'] and d['basis']==v['basis'] and d['op']==v['op']]
        if matches:v['intervals']=matches
    base['coverage']=dict(version=1,parties=guards['parties'],declared=[t['answer']['inventoryState'] for t in steps],rows=len(rows),scanned=len(raw),partial=partial,
        compared=checked,total=len(findings),held=len(findings)-checked,other=terms,otherCheck=len(extra),pending=distinct(possible),recheck=review_tags,issues=issues,
        added=sum(1 for v in findings if 0 in v['votes'][:2] and v['votes'][2:]==[1,1]),source=sha(rows),scope=body['format'])
    base['scan']=dict(uncited=distinct(possible),extra=0,count=len(findings),separate=removed)
    base['reasons']=distinct(issues+['최종 준수 여부는 서명된 확인서와 약정 산출표를 대조한 뒤 운용역이 판단합니다.'])
    base['principal']=dict(actual=base.get('actual'),cap=base.get('cap'),calc=base.get('calc'),condition=base.get('condition'))
    base.update(actual=None,cap=None,calc=None,condition='unresolved')
    if findings:base['facilities']=findings


# GPT-6 Codex · 업무 범위를 키우지 않고 수신한 표 한 행을 독립 검산한다.
import re,datetime
from decimal import Decimal
import amendments as A
from panel import sha
def observed(body,steps):
    """Return receipt of a printed row. Neither amendment effectiveness nor actual ratio is inferred."""
    if body.get('format')!='evidence' or body.get('basis')!='TOTAL' or body.get('cap','NA')=='NA':return None
    try:
        rows={x['id']:x['text'] for x in body['rows']}
        x,y=(s['answer'] for s in steps[2:])
        location=x['capRow'];n=int(location[1:])
        if not re.fullmatch('E[1-9][0-9]*',location) or location!=y['capRow']:return None
        printed=rows[location]
        for a in (x,y):
            if (a['kind']!='agreement' or a['match']!='same' or a['effect']!='ceiling' or a['applies']=='no'
                or a['dateRow']!=location or a['start']!=body['period'] or a['actual']!='NA' or
                a['peerRow'] not in rows or a['testRow'] not in ('E'+str(n-j) for j in range(1,12))
                or not A.company_match(a['entity'],body['borrower'])
                or A.compact(a['entity']) not in A.compact(rows[a['entityRow']])
                or A.compact(a['test']) not in ('consolidated leverage ratio','maximum consolidated leverage ratio') or A.compact(a['test']) not in A.compact(rows[a['testRow']])
                or not A.printed(a['cap'],printed) or Decimal(a['cap'])!=Decimal(body['cap'])):return None
        if not re.fullmatch(r'[A-Z][a-z]+ \d{1,2}, 20\d\d \| [0-9]{1,3}\.[0-9]{1,5} (?:to|:) 1(?:\.0+)?',printed):return None
        if not A.has_date(printed,body['period']) or Decimal(x['cap'])<=0:return None
        header=next((j for j in range(n-1,max(0,n-12),-1) if re.fullmatch('Fiscal Quarter ending as of [|] Maximum Consolidated Leverage Ratio',rows['E'+str(j)],re.I)),None)
        if not header or not re.search('will not permit the Consolidated Leverage Ratio.+greater than',rows['E'+str(header-1)],re.I):return None
        # Only the printed header and the clause introducing this exact table can establish the title.
        for a in (x,y):
            if a['testRow'] not in ('E'+str(header),'E'+str(header-1)):return None
            if A.compact(a['test']).startswith('maximum ') and a['testRow']!='E'+str(header):return None
        if sum('Maximum Consolidated Leverage Ratio' in t and '|' in t for t in rows.values())!=1:return None
        table=[]
        for j in range(header+1,len(rows)+1):
            if '|' not in rows['E'+str(j)]:break
            table.append(rows['E'+str(j)])
        if printed not in table or sum(A.has_date(t,body['period']) for t in table)!=1:return None
        # Never carry the printed-row receipt over to a different facility.
        linked=[t['text'] for t in body['anchors'] if body['facility'].lower() in t['text'].lower()]
        if not linked or not any(A.compact(body['borrower']).rsplit(' ',1)[0] in A.compact(t) for t in linked):return None
        days=[r for r in body['rows'] if re.search('supersed|no longer in effect|rescinded|revers(?:ed|al)|incorrectly stated|withdrawn|voided',r['text'],re.I)]
        if days:return None
        return dict(purpose='receipt-only',cap=body['cap'],period=body['period'],row=location,heading='E'+str(header),reason='분기 말일과 약정 한도가 같은 표에 있어요. 발효 조건과 실적은 확인하지 않았어요.')
    except (IndexError,KeyError,TypeError,ValueError,ArithmeticError):
        return None
def case_id(b,labels):
    from case_desk import norm
    # Repeat submissions of the same measurement retain the same identity, including edited text.
    entity=norm(b.get('company') or labels.get('name') or '')
    contract=norm(b.get('facility') or labels.get('contract') or '')
    if entity:return sha([entity,contract,b['period']])
    return sha([norm(' '.join(x['text'] for x in b['rows'])),b['period']])

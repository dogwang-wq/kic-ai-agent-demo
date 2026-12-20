# GPT-6 Codex · 운용역이 직접 남긴 점검 조건. 새 판을 덧붙이고 이전 판을 그대로 보존한다.
import re,hmac,copy
from decimal import Decimal
from panel import Stop,now
from standards import dt
MEASURES=('배','%','달러','천 달러','백만 달러','십억 달러','유로','백만 유로','원','백만 원','억 원')
FIELDS={'period','cutoff','due','next','terms','watch','buffer','unit','reason','previous'}
HEX=re.compile('[0-9a-f]{64}')
def limited(s,n):
    return isinstance(s,str) and s==s.strip() and len(s)<=n and not re.search(r'[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069\ud800-\udfff]',s)
def signed(version,identity,sign,previous):
    if not isinstance(version,dict):return False
    d=version.get('content');key=version.get('signature')
    return (isinstance(d,dict)and d.get('kind')=='review-condition-v1'and d.get('owner')==identity[0]and d.get('scope')==identity[1]
            and d.get('previous')==previous and isinstance(key,str) and HEX.fullmatch(key) and hmac.compare_digest(sign(d),key))
def verified(history,key,sign):
    prev=''
    for i,x in enumerate(history):
        if not signed(x,key,sign,prev) or x['content']['revision']!=i+1:
            raise Stop('봉인한 조건의 서명이나 순서가 맞지 않아요. 원본을 다시 확인해야 해요.')
        prev=x['signature']
    return prev
def apply(desk,row,b,today):
    scope=b.get('scope')
    if not isinstance(scope,str)or not HEX.fullmatch(scope):raise Stop('차주·계약·지표의 지문이 필요해요.')
    local=desk.journal;key=(row['employee'],scope)
    # Public sessions use disjoint memory even when the entry code is the same.
    with desk.lock:
        memory=desk.book(row).conditions
        history=local.conditions(*key) if local else memory.get(key,[])
        sign=local.condition_sign if local else desk.registry.sign
        prev=verified(history,key,sign)
        if b['action']=='freeze':
            q=b.get('condition')
            if not isinstance(q,dict)or set(q)!=FIELDS or b.get('approved') is not True:raise Stop('운용역이 승인한 조건을 확인해 주세요.')
            if q['previous']!=prev:raise Stop('더 최근에 봉인한 판이 있어요. 원본을 다시 열어 대조하세요.')
            try:
                p,c,d,n=(dt(q[k])for k in ('period','cutoff','due','next'))
                if p>c or c>dt(today) or d<p or n<=p:raise ValueError
                if history and (q['period']<history[-1]['content']['period'] or q['cutoff']<history[-1]['content']['cutoff']):raise ValueError
            except (TypeError,ValueError):raise Stop('측정일과 확인일, 회신·보고 기한과 다음 점검 기준일을 확인하세요. 이전 판보다 앞선 기간은 봉인할 수 없어요.')
            if not limited(q['terms'],300)or len(q['terms'])<3 or not limited(q['watch'],90)or len(q['watch'])==1 or not limited(q['reason'],200):
                raise Stop('승인 조건과 점검 문구, 변경 사유를 다시 확인해 주세요.')
            if q['unit'] not in MEASURES:
                raise Stop('수치의 단위와 표시 배율을 확인하세요.')
            whole=2 if q['unit'] in ('배','%') else 15
            if not limited(q['buffer'],23) or (q['buffer'] and not re.fullmatch(r'(0|[1-9]\d{0,'+str(whole)+r'})(?:\.\d{1,6})?',q['buffer'])):
                raise Stop('기준까지 남은 폭은 0 이상, 소수 여섯 자리 이하의 값으로 적어 주세요.')
            if not(q['watch'] or q['buffer']):raise Stop('다음에 점검할 문구나 수치 기준을 정하세요.')
            if history:
                old=history[-1]['content']
                if q['unit']!=old['unit'] or len(q['reason'])<3:raise Stop('단위가 바뀌었거나 새 판의 변경 사유가 없어요.')
                def same(k):
                    if k=='buffer'and old[k]and q[k]:return Decimal(old[k])==Decimal(q[k])
                    return old[k]==q[k]
                if all(same(k)for k in FIELDS-{'previous','reason'}):raise Stop('이전 판과 같은 조건이에요. 중복 기록하지 않았어요.')
            if len(history)>=200:raise Stop('이 계약의 판 이력을 확인하고 관리 담당자에게 문의하세요.')
            if not local and sum(map(len,memory.values()))>=500:raise Stop('이 접속에서 기록할 수 있는 점검 조건 수를 넘었어요.')
            content=dict(q,owner=key[0],scope=scope,kind='review-condition-v1',revision=len(history)+1,recorded=now())
            record=dict(content=content,signature=sign(content))
            if local:local.add_condition(*key,record)
            else:memory.setdefault(key,history)
            history.append(record)
        return dict(history=copy.deepcopy(history),persistent=bool(local),scope=scope)


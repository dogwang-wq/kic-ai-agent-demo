# GPT-6 Codex · 시험 결과를 실제 호출 전과 제출 전 두 번 대조한다. 시험과 다른 버전은 이전 성적을 쓰지 않는다.
from __future__ import annotations
import copy, hashlib, hmac, json, re, secrets, time
from panel import Stop, now, sha, dump
import standards as st,receipt
from claude_review import SONNET, HAIKU
from release_integrity import PUBLIC_EVALUATION_HASH
CANDIDATES={'sonnet':SONNET,'haiku':HAIKU}
def read_card():
    p=st.SOURCES/'public.json'
    data=p.read_bytes()
    if hashlib.sha256(data).hexdigest()!=PUBLIC_EVALUATION_HASH:raise Stop('시험 성적표를 확인할 수 없어요. 업무 배정을 멈췄어요.')
    return json.loads(data)

def policy(card,expected):
    main=card['comparison']
    baseline,shield,hire=main
    comparable=bool(shield['n']==hire['n'] and hire['n']>0)
    # The filed fallback. Lacking an improvement, keep evidence controls and no model judgment authority.
    improve=(comparable and hire['correct']>shield['correct'] and all(hire[k]<=shield[k] for k in ('missed','unnecessary','unsafe')))
    state={}
    for key,model in CANDIDATES.items():
        score=card['candidates'].get(key,{})
        eligibility={}
        for duty in st.CATEGORIES:
            enter=score.get('entry',{});extra=score.get('transfer',{})
            a=enter.get('tasks',{}).get(duty,{})
            t=extra.get('tasks',{}).get(duty,{})
            if card['version']!=expected:reason='지시문·검산 도구 버전 변경'
            elif enter.get('model')!=model or extra.get('model')!=model:reason='해당 모델의 시험 기록 없음'
            elif not a.get('eligible'):reason='직무 시험 미통과'
            elif not t.get('eligible'):reason='후속 점검에서 오류 발견'
            elif duty=='judge' and not improve:reason='배정 효과 미입증 · 운용역 판단'
            else:reason=''
            eligibility[duty]={'allowed':not reason,'reason':reason,'entry':a,'transfer':t}
        state[model]=eligibility
    return dict(version=expected,table=state,release=PUBLIC_EVALUATION_HASH,advanced=improve,trial='공개 계약 직무 시험 · 정식 사전등록 평가와 별도')

def choose(table,body):
    complex_case=body.get('focus')=='stress' or any(re.search('원장|분자|분모|산출 금액|계산서',x['text']) for x in body['rows'])
    allowed=lambda model,k:table['table'].get(model,{}).get(k,{}).get('allowed') is True
    preferences=[(HAIKU,SONNET),(SONNET,HAIKU)] if complex_case else [(SONNET,HAIKU),(HAIKU,SONNET)]
    chosen=next(((b,c) for b,c in preferences if allowed(b,'read') and allowed(c,'math')),None)
    if not chosen:
        missing=[]
        for k in ('read','math'):
            if not any(allowed(m,k) for m in CANDIDATES.values()):missing.append(st.CATEGORIES[k])
        raise Stop((' · '.join(missing) if missing else '독립 검증')+'에 필요한 두 모델을 배정할 수 없어요. 근거와 로컬 검산은 남기고 자동 반영을 멈췄어요.')
    b,c=chosen
    judge=next((m for m in [b,c] if table['advanced'] and allowed(m,'judge')),None)
    why='조항은 '+b.split('-')[1].title()+', 계산은 '+c.split('-')[1].title()+' 모델에 배정했어요. '
    if complex_case and chosen!=preferences[0]:why+='수치 중심 안건이지만 조항 재시험 결과에 따라 역할을 유지했어요. '
    if not judge:why+='준수 판단은 운용역이 확인해요.'
    return dict(models=dict(basis=b,counter=c),judgeModel=judge,why=why,permissions=dict(read=True,math=True,judge=bool(judge)),
                complexity='계산·조정' if complex_case else '약정·기간',version=table['version'],release=table['release'])

def signed_content(result):
    """Immutable subset shared with JavaScript. Exclude local UI additions and timestamps."""
    return dict(source=result['sourceHash'],context=result.get('caseHash',result.get('questionHash','')),
                models=result['models'],outputs=[s['outputHash']for s in result['steps']],receipts=[s['receipt']['response']for s in result['steps']],
                roles=[s['role']for s in result['steps']],phases=[s['phase']for s in result['steps']],
                outcome=result.get('outcome'),placement=result['placement'],filing=result.get('filing'),printed=result.get('printed'),
                flags=[dict(reference=s.get('reference'),assessment=s.get('assessment')) for s in result['steps']])
class Registry:
    def __init__(self):
        self.secret=secrets.token_bytes(32)
        self.disabled=set()
    def status(self):
        card=read_card()
        v=policy(card,st.version())
        for model,task in self.disabled:v['table'][model][task].update(allowed=False,reason='재시험 전 업무 회수')
        return v
    def plan(self,body):
        return choose(self.status(),body)
    def stamp(self,result,assignment,body,employee,scope=None):
        if self.plan(body)!=assignment:raise Stop('검토 중 자격이 바뀌었어요. 바뀐 역할을 확인한 후 다시 검토하세요.')
        required=['basis','counter','basis','counter']
        steps=result['steps']
        if result['models']!=assignment['models'] or [x['role']for x in steps]!=required or not all(x['model']==assignment['models'][x['role']] for x in steps):
            raise Stop('배정과 실제 응답이 다릅니다. 이 검토를 반영하지 않았어요.')
        if not all(s.get('receipt',{}).get('response') for s in steps) or len(set(s['receipt']['response'] for s in steps))!=4:
            raise Stop('실제 모델 응답을 따로 확인하지 못했어요.')
        meta=scope or {}
        result['printed']=receipt.observed(body,steps)
        result['placement']=dict(assignment,issued=now(),employee=employee,period=body['period'],focus=body['focus'],company=body.get('company') or meta.get('name',''),
                                  type=body.get('format','direct'),identity=receipt.case_id(body,meta),cutoff=meta.get('cutoff',''),received=meta.get('received',''),replay=bool(meta.get('replay')))
        result['permit']=self.sign(signed_content(result))
        return result
    def sign(self,obj):
        return hmac.new(self.secret,dump(obj).encode(),'sha256').hexdigest()
    def authentic(self,obj,seal,employee,historical=None):
        if not isinstance(obj,dict) or not isinstance(seal,str) or not re.fullmatch('[a-f0-9]{64}',seal):return False
        p=obj.get('placement')
        if not isinstance(p,dict) or p.get('employee')!=employee:return False
        if hmac.compare_digest(self.sign(obj),seal):return True
        if not historical:return False
        secret=historical(p.get('version'),p.get('release'))
        return bool(secret and hmac.compare_digest(hmac.new(secret,dump(obj).encode(),'sha256').hexdigest(),seal))
    def check(self,obj,seal,employee):
        if not self.authentic(obj,seal,employee):return False
        p=obj['placement']
        t=self.status()
        if p['employee']!=employee or p['version']!=t['version'] or p['release']!=t['release']:return False
        b,c=(p['models'][k]for k in ('basis','counter'))
        return all(t['table'].get(m,{}).get(k,{}).get('allowed') for m,k in [(b,'read'),(c,'math')]) and (not p.get('judgeModel') or t['table'][p['judgeModel']]['judge']['allowed'])

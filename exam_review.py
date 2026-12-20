# GPT-6 Codex · 공개 시험지에 남기는 담당자 검토 기록. 시험 성적이나 모델 권한은 이 경로에서 변경할 수 없다.
from panel import now,sha,Stop
import admission, standards as st
from functools import lru_cache

@lru_cache(maxsize=4)
def identity(version,release):
    data={};total=0
    for stage in ('entry','transfer'):
        cases=st.cases(stage);sig=sha(cases)
        data[stage]=dict(hash=sig,items=[x['item']['id'] for x in cases])
        total+=len(cases)
    return dict(stages=data,total=total,version=version,score=release)

def view(history,plan,detail=False):
    master=identity(plan['version'],plan['release'])
    current=sha([master,plan['table']])
    decisions={};final=None
    for x in history:
        if x['paper']!=current:continue
        if x['kind']=='final':final=x
        else:
            decisions[x['stage']+'-'+x['id']]=x
            final=None
    done=sum(v['kind']=='ok' for v in decisions.values())
    count={k:sum(x['kind']=='ok' and x['stage']==k for x in decisions.values()) for k in master['stages']}
    out=dict(paper=current,count=count,checked=done,issues=len(decisions)-done,total=master['total'],
             final=final,decisions=decisions,ready=done==master['total'] and admission.read_card()['version']==master['version'])
    if detail:out.update(history=[x for x in history if x['paper']==current],assignment=plan['table'],source=master)
    return out
def apply(row,b,owner,plan,journal):
    history=owner.paper
    previous=view(history,plan,True)
    if b.get('action')=='paper':return previous
    if b.get('paper')!=previous['paper']:raise Stop('검토 중인 시험지나 배정표가 바뀌었어요. 새로 열어 주세요.')
    kind=b.get('kind')
    event=dict(at=now(),by=row['employee'],paper=previous['paper'],kind=kind)
    if kind=='final':
        if not previous['ready'] or b.get('criteria') is not True or b.get('matrix') is not True:raise Stop('모든 문항과 정답, 허용 근거, 합격선과 배정표를 먼저 확인하세요.')
        if previous['final']:return previous
        event.update(criteria=True,matrix=True)
    elif kind in ('ok','citation','formula','scope','text'):
        stage=b.get('stage');index=b.get('index');c=previous['source']['stages'].get(stage)
        if not c or b.get('hash')!=c['hash'] or type(index)!=int or not 0<=index<len(c['items']) or b.get('id')!=c['items'][index]:
            raise Stop('표시한 시험지와 문항이 일치하지 않아요.')
        item=stage+'-'+c['items'][index]
        if previous['decisions'].get(item,{}).get('kind')==kind:return previous
        event.update(stage=stage,id=c['items'][index],index=index,hash=c['hash'])
    else:raise ValueError()
    if len(history)>=1500:raise Stop('이 검토 기록을 먼저 내보내세요. 한 회차에 남길 수 있는 검토 기록 수에 도달했어요.')
    if journal:journal.paper_add(event)
    history.append(event)
    return view(history,plan,True)


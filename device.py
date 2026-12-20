# GPT-6 Codex · 이 컴퓨터에서 원문 행을 검토한다. 결과에는 파일 경로나 원본을 보관하지 않는다.
import concurrent.futures, datetime, hashlib, json, os, platform, re, shutil, subprocess, tempfile, time
from pathlib import Path
from panel import DB, Stop, sha, now, dump
ROLES=('basis','counter')
LABELS={'stress':'하방 가정과 민감도 검산','review':'보고 비율과 약정 한도 대조','request':'추가로 요청할 증빙','terms':'적용되는 약정의 근거','memo':'판단을 보류한 근거','sources':'근거 행 찾기'}
TOPICS={'limit','exception','signature','rounding','evidence','figures','date','original','conflict','ledger','reported'}
def prepare():
    if platform.system()!='Darwin' or not shutil.which('swiftc'):return None
    folder=tempfile.TemporaryDirectory(prefix='review-device-')
    exe=Path(folder.name)/'Check'
    try:
        build=subprocess.run(['swiftc','-parse-as-library',str(Path(__file__).with_name('Reviewer.swift')),'-o',str(exe)],cwd=folder.name,timeout=65,capture_output=True)
        if build.returncode or subprocess.run([str(exe),'--probe'],timeout=7,capture_output=True).stdout.strip()!=b'available':return None
    except (OSError,subprocess.SubprocessError):return None
    def call(obj):
        run=subprocess.run([str(exe)],cwd=folder.name,input=dump(obj).encode('utf-8'),timeout=46,capture_output=True)
        if run.returncode:raise Stop('이 Mac의 모델이 검토를 마치지 못했습니다. 원문과 기기에서 모델을 쓸 수 있는지 확인하세요.')
        return json.loads(run.stdout)
    # The optional router has no tools. Its output can only select a suggested action.
    route=Path(folder.name)/'Intent'
    try:
        compiled=subprocess.run(['swiftc','-parse-as-library',str(Path(__file__).with_name('Intent.swift')),'-o',str(route)],cwd=folder.name,timeout=35,capture_output=True)
        if compiled.returncode==0:
            def classify(query):
                try:
                    proc=subprocess.run([str(route)],cwd=folder.name,input=query.encode('utf-8'),timeout=12,capture_output=True)
                    label=proc.stdout.decode('utf-8').strip()
                    if proc.returncode==0 and label in ('bridge','exception','priority','open','hold','gap','sources','memo'):
                        return label
                except (OSError,subprocess.SubprocessError,UnicodeError):
                    pass
                return 'unknown'
            call.classify=classify
    except (OSError,subprocess.SubprocessError):
        pass
    return call
def validate(body):
    if type(body)!=dict:raise ValueError
    if body.get('format')=='evidence':
        import amendments
        return amendments.validate(body)
    full=body.get('format') in ('10-Q','covenants')
    keys={'period','focus','rows'}|({'format','company'} if full else set())
    if set(body)-{'question'}!=keys:raise ValueError
    if full and (type(body['company'])!=str or not 1<=len(body['company'].strip())<=120 or not body['company'].isprintable()):raise ValueError
    q=body.get('question','')
    if not isinstance(q,str) or len(q)>640 or '\x00' in q:raise ValueError
    day,g,rows=(body[k] for k in ('period','focus','rows'))
    if not isinstance(day,str) or not re.fullmatch(r'20\d\d-\d\d-\d\d',day) or type(g)!=str or g not in LABELS:raise ValueError
    datetime.date.fromisoformat(day)
    if type(rows)!=list or not (((100 if body['format']=='10-Q' else 1)<=len(rows)<=9000) if full else (1<=len(rows)<=24)):raise ValueError
    seen=set()
    for r in rows:
        if type(r)!=dict or set(r)!={'id','text'} or any(type(t)!=str for t in r.values()):raise ValueError
        if full and r['id']!='U'+str(len(seen)+1):raise ValueError
        if r['id'] in seen:raise ValueError
        if not re.fullmatch(r'U[1-9][0-9]{0,3}',r['id']):
            if not any(p['id']==r['id'] and p['text']==r['text'] for p in DB['passages']):raise ValueError
            if not any(p['period']==day and p['prefix']==r['id'][0] for p in DB['cases']):raise ValueError
        if not r['text'].strip() or len(r['text'])>(14000 if full else 1900) or '\x00' in r['text']:raise ValueError
        seen.add(r['id'])
    if full:
        if len(dump(rows).encode())>820000:raise Stop('공시 본문이 처리 범위를 넘어 검토를 시작하지 않았어요.')
        if body['format']=='covenants':return body
        if not any('/s/' in x['text'].lower() or 'duly authorized' in x['text'].lower() for x in rows[-120:]) or '10-Q' not in ' '.join(x['text'] for x in rows[:100]).upper() or not any('SIGNATURE' in x['text'].upper() for x in rows[max(len(rows)//2,len(rows)-120):]):raise Stop('공시 표지와 서명란을 모두 포함한 10-Q 파일을 선택하세요.')
    elif len(dump(rows).encode('utf-8'))>9000:raise ValueError
    return body

def review(body,invoke,emit,alive=lambda:True):
    validate(body)
    if body.get('format')=='evidence':
        import amendments
        return amendments.review(body,invoke,emit,alive)
    full=body.get('format') in ('10-Q','covenants')
    rows={r['id']:r['text'] for r in body['rows']}
    output={'engine':getattr(invoke,'engine','Apple Foundation Models · 이 Mac'),'started':now(),'sourceHash':sha(rows),'inputs':list(rows),'steps':[],'decision':'unconfirmed'}
    if hasattr(invoke,'names'):
        names,why=invoke.assign(body) if hasattr(invoke,'assign') else (invoke.names,'기본 배정')
        output.update(kind='server-llm',models=names,assignment=why,questionHash=sha(body.get('question','')),engine='약정 '+names['basis']+' · 수치 '+names['counter'])
    def one(role,stage,peer):
        if not alive():raise Stop('접속이 종료됐습니다.')
        tick=time.monotonic()
        message='기준일 '+body['period']+' / 업무 '+LABELS[body['focus']]+'\n운용역 질문 '+dump(body.get('question',''))+'\n검토할 원문 행\n'+ '\n'.join(k+' | '+v.replace('\n',' ') for k,v in rows.items())
        if full:message=('표지와 대조할 회사 ' if body['format']=='10-Q' else '직접 입력 자료입니다. 회사명과 기준일은 입력 자료 자체에서 확인하세요. 대상 회사 ')+dump(body['company'])+' / '+message
        if peer:message+='\n앞에서 기록한 두 의견입니다. 원문이 아닙니다.\n'+dump(peer)
        req={'full':full,'role':role,'stage':stage,'content':message,'rows':list(rows)}
        if hasattr(invoke,'names'):
            req.update(model=names[role],sourceRows=rows,peer=peer,period=body['period'])
        started=now()
        value=invoke(req)
        receipt=req.pop('_receipt',None)
        reference=req.pop('_reference',None)
        if receipt and req.get('_resolved'):receipt['originalReferences']=req.pop('_resolved')
        assessment=None
        if peer and hasattr(invoke,'names'):
            if type(value)!=dict:raise Stop('상호 검증 결과를 확인하지 못했습니다.')
            assessment=value.pop('assessment',None)
            if assessment not in ('supported','unresolved','contradicted'):raise Stop('상대 의견을 원문과 대조한 결과가 없습니다.')
        if full:
            import filing
            required=(set(filing.FIELDS)|({'facilities'} if 'facilities' in value else set())|({'otherTerms','inventoryState'} if 'inventoryState' in value else set()))-{'reference','assessment'}
        else:required={'reported','limit','issue','stance','note'}
        if type(value)!=dict or set(value)!=required or not all(type(v)==str for v in value.values()):raise Stop('모델 응답의 필드를 확인할 수 없습니다.')
        if any(value[k]!='NA' and value[k] not in rows for k in ('limit','reported')) or value['issue'] not in TOPICS:raise Stop('모델이 선택한 근거를 원문에서 찾지 못했습니다.')
        if value['stance'] not in (['independent'] if not peer else ['retain','revise','hold']) or not 1<=len(value['note'].strip())<=420:raise Stop('의견과 검증 단계를 확인할 수 없습니다.')
        return {'receipt':receipt,'reference':reference,'phase':stage,'role':role,'model':req.get('model',output['engine']),'assessment':assessment,'answer':value,'started':started,'ended':now(),'inputHash':sha(req),'outputHash':sha(value),
                'reads':[sha(v) for v in peer.values()] if peer else [],'seconds':round(time.monotonic()-tick,3)}
    def both(stage,first=None):
        if not alive():raise Stop('접속이 종료됐습니다.')
        emit(stage,[])
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            futures={who:pool.submit(one,who,stage,{'본인':first[i]['answer'],'상대':first[1-i]['answer']} if first else None) for i,who in enumerate(ROLES)}
            if hasattr(invoke,'names') and stage=='independent':
                for future in concurrent.futures.as_completed(futures.values()):
                    emit('first_ready',[future.result()])
            answers=[futures[who].result() for who in ROLES]
        if not alive():raise Stop('접속이 종료됐습니다.')
        output['steps'].extend(answers)
        emit(stage+'_done',answers)
        return answers
    first=both('independent')
    final=both('cross',first)
    independent=len(set(s['inputHash'] for s in first))==2 and not any(s['reads'] for s in first)
    crossed=all(s['reads']==[first[i]['outputHash'],first[1-i]['outputHash']] for i,s in enumerate(final))
    if not (independent and crossed):raise Stop('독립 검토와 상호 검증을 연결하지 못했습니다.')
    output.update(ended=now(),checks={'independent':True,'crossed':True})
    if full:
        import filing
        base=output["filing"]=filing.decide(body,output["steps"])
        import periods
        periods.attach(body,output['steps'],base)
        if hasattr(invoke,'recheck') and (base['reasons'] or base['signals']):
            if not alive():raise Stop('검토가 종료됐어요.')
            emit('recheck',[])
            import reconcile
            ticket=invoke.recheck(body,output['steps'],base)
            reconcile.apply(base,ticket)
            output['ended']=now()
        import facilities
        facilities.attach(body,output['steps'],base)
        output['ended']=now()
    return output

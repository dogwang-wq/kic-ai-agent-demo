# GPT-6 Codex · 시점별 근거, 업무별 자격, 검토 사건별 수습 이력. 계정 API 키와 원문은 이력에 기록하지 않는다.
from __future__ import annotations
from decimal import Decimal, InvalidOperation
from functools import lru_cache
from pathlib import Path
import json,re,datetime,time,secrets,collections,hashlib,hmac,threading
import standards as st,probation,admission,delegation
from panel import Stop,now,dump,sha
from access import Rejected
from claude_review import counters
from datetime import date
from unicodedata import normalize

def today():
    return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date().isoformat()
def norm(s):return re.sub(r'[\W_]+','',normalize('NFKC',s).lower())
def valid_day(s):
    st.dt(s)
    if s>today():raise Stop('오늘까지 확보한 근거만 대조할 수 있어요.')
    return s
@lru_cache(maxsize=1)
def index():return json.loads(checked('registry.json'))
@lru_cache(maxsize=1)
def facts():return json.loads(checked('facts.json'))
def public_dates():
    return [{k:v[k] for k in ('id','date','name','sha','submitted','url')} for v in index().values() if v['date']]
def source_for(name,period):
    return next(((k,v) for k,v in index().items() if v['date']==period and norm(v['name'])==norm(name)),(None,None))
def filing_window(payload,limit,labels=None):
    limit=valid_day(limit)
    if 'period' in payload and st.dt(payload['period'])>st.dt(limit):raise Stop('측정일이 자료 확인일보다 늦어요.')
    if payload.get('format') or (labels or {}).get('name'):
        k,v=source_for(payload.get('company') or (labels or {}).get('name',''),payload['period'])
        if v and (not v.get('submitted') or v['submitted']>limit):raise Stop('자료 확인일에 공개되지 않은 본문이에요. 이후 공시는 반영하지 않았어요.')
    return limit

def list_sources(cutoff):
    valid_day(cutoff)
    return [dict(id=k,name=v['name'],filed=v['day'],title=st.MAP[k][1],count=len(v['rows']),url=v['url']) for k,v in st.sources().items() if v['day']<=cutoff]
def fetch_rows(id_,cutoff,q='',pos=1,count=36):
    if id_ not in st.MAP or not isinstance(q,str) or len(q)>84 or type(pos)!=int or type(count)!=int or not 0<count<=120:raise ValueError
    x=st.sources()[id_];items=x['rows']
    if x['day']>valid_day(cutoff):raise Stop('이 계약은 확인일 이후 제출됐어요.')
    if pos<1 or pos>len(items):raise ValueError
    word=' '.join(q.strip().lower().split())
    hits=[n for n,item in enumerate(items,1) if (word and word in item.lower())] if word else []
    chosen=(hits if word else list(range(pos,min(len(items)+1,pos+count))))
    rows=[dict(line=i,text=items[i-1]) for i in chosen[:count]]
    return dict(id=id_,day=x['day'],url=x['url'],total=len(items),hits=len(hits),rows=rows,hash=x['textHash'])
TOPICS=[
 ('terms','약정 금액',r'aggregate (?:amount of .*? )?commitments?|total (?:revolving )?commitments?|aggregate principal amount|committed amount'),
 ('roll','만기·차환',r'maturity date|termination date|refinanc(?:e|ing)'),
 ('collateral','담보·보증',r'guaranty|guarantee|secured obligations|grant of security|pledged collateral|security interest'),
 ('default','위반 효과·치유',r'event[s]? of default|acceleration|remed(?:y|ies)|cure period'),
 ('control','지배권 변경',r'change (?:of|in) control|change of management'),
 ('statement','준수확인서',r'compliance certificate|certificate of (?:a|the) (?:financial|responsible) officer')]
def contract_review(doc,cutoff,void):
    if type(void)!=bool or doc not in st.MAP:raise ValueError
    x=st.sources()[doc]
    if x['day']>valid_day(cutoff):raise Stop('제출일 전이라 해당 문단을 읽을 수 없어요.')
    exact=st.leaf(doc);removed=set(range(exact['first'],exact['last']+1)) if void else set()
    import contract_index
    groups=contract_index.groups(doc,x,TOPICS,removed)
    # Contract definition and scope are separate. A text search is not evidence of absence.
    return dict(id=doc,issuer=x['name'],filed=x['day'],url=x['url'],accession=x['accession'],count=len(x['rows']),groups=groups,
        clause=None if void else exact,needs=['제외한 한도 조항과 정의 원문','해당 분기의 산출표와 서명된 준수확인서'] if void else ['해당 분기의 산출표와 서명된 준수확인서'],
        item=exact['where'],trial=void,at=now(),hash=x['textHash'],verdict='자료 보완 필요')
def financial(k,period,cutoff):
    valid_day(cutoff);st.dt(period)
    src=index().get(k)
    if not src or not src['date'] or src['date']!=period:raise ValueError
    if src['submitted']>cutoff or period>cutoff:return []
    rows=[]
    for f in facts()['data']:
        if (f['issuer']!=k or f['filed']>cutoff or f['end']!=period or f['accn']!=src['accession'] or f['filed']!=src['submitted']):continue
        rows.append({**f,'url':facts()['source'][f['cik']]['index'],'index':src['index']})
    return rows
def public_match(name,period,cutoff):
    k,v=source_for(name,period)
    valid_day(cutoff)
    if not v or v['submitted']>cutoff:return dict(found=False,facts=[],documents=[])
    out=[]
    if k=='18':
        for doc in ('RBL-8K','Opco-8K'):
            item=index()[doc]
            if item['submitted']>cutoff:continue
            rows=checked(doc+'.txt').splitlines()
            # Only released sentences are returned. The UI requires matching contract evidence to narrow a request.
            hit=[{'line':i,'text':t}for i,t in enumerate(rows,1)if re.search('and repaid|entered into|amended|replaced',t,re.I) and len(t)>60]
            verified=hashlib.sha256((st.SOURCES/(doc+'.txt')).read_bytes()).hexdigest()=='c78b8a34962bc9e78c3647a7c4ba76c6672474166fcf40267737c0467c66af26'
            tail=' This borrowing base reduction'+rows[43].split(' This borrowing base reduction',1)[1] if verified else ''
            out.append(dict(id=doc,filed=item['submitted'],url=item['url'],hits=hit[:5],accession=item['accession'],tail=tail))
    exhibits=[]
    if k=='18':
        items=json.loads(checked('records.json'))
        for pos,code in enumerate(['RBL','Opco'],1):
            src=index()[code]
            if src['submitted']<=cutoff:exhibits.append({**src,'body':items[pos]['result']['sourceHash']})
    return dict(found=True,document=v,issuer=k,facts=financial(k,period,cutoff),documents=out,related=disclosures(cutoff,v['cik']),exhibits=exhibits)

def authenticated(proof,row,registry):
    if type(proof)!=dict or set(proof)!={'seal','content'}:return False
    return registry.check(proof['content'],proof['seal'],row['employee'])
def issuer_hash(payload):
    return sha([norm(payload.get('company') or ''),payload.get('period'),payload.get('sourceHash')])
class History:
    """담당자·적용 버전별 이력. 공개 시연은 로그인마다 분리. 저장하는 것은 실적과 지문뿐이다."""
    def __init__(self):
        self.grants={};self.stopAt={};self.conditions={};self.entries=[];self.handled=set();self.paper=[];self.opened=set();self.started={};self.history=probation.Book(probation.DEFAULTS)
        self.stats=dict(kept=0,changed=0,retired=0)
    def roll(self,today):
        d=st.dt(today);quarter=d.year*4+(d.month-1)//3+1
        if self.history.quarter and self.history.quarter<quarter:
            for q in range(self.history.quarter,quarter):self.history.quarter_end(q)
            for x in self.history.log:
                if x['type']=='shrink' and x['why']=='rate':
                    self.stopAt[x['task']]=str(x['quarter'])
        return quarter
    def view(self,day=None):
        self.roll(day or today())
        t=self.history.view()
        return dict(tasks=t,entries=self.entries[-20:][::-1],count=len(self.handled),alerts=[x for x in self.history.log if x['type'] in ('widen','shrink','alert_run','alert_unread')][-12:],expanded=False,measured=len(self.entries),withSource=sum(x['read'] for x in self.entries))
    def begin(self,identity):
        if len(self.started)>=1500:self.started.pop(next(iter(self.started)))
        self.started.setdefault(identity,time.monotonic())
    def add(self,identity,task,kind,opened,*,date_=None,proof=''):
        if task not in st.CATEGORIES or kind not in ('accepted','changed','major','note'):raise ValueError
        d=date_ or today();q=self.roll(d)
        label=st.CATEGORIES[task];unique=(identity,label)
        if unique in self.handled and kind!='major':return dict(recorded=False,why='같은 안건·업무는 한 번만 세요.',summary=self.view(d))
        status=probation.classify(opened,kind=='changed',kind=='note',kind=='major')
        if status=='kept_unchecked':raise Stop('원문부터 열고 실제로 확인한 항목만 기록하세요.')
        repeated=unique in self.handled
        if repeated and any(x['case']==identity[:12] and x['task']==label and x['kind']=='major' for x in self.entries):return dict(recorded=False,why='이미 중대 오류로 기록했습니다.',summary=self.view(d))
        self.history.add(dict(task=label,kind=status,case=identity,quarter=q))
        self.handled.add(unique)
        self.entries.append(dict(when=now(),task=label,kind=status,read=opened,duplicate=repeated,case=identity[:12],proof=proof[:12],seconds=round(max(0,time.monotonic()-self.started.get(identity,time.monotonic())),1)))
        return dict(recorded=True,why='안건 확인 기록을 남겼어요. 실제 발송은 하지 않았어요.',summary=self.view(d))
class Desk:
    def __init__(self,registry,public=False):
        self.registry=registry;self.public=public;self.personal=History();self.lock=threading.RLock()
        self.journal=None
    def keep(self,path):
        if self.public:raise ValueError('공개 접속에서 실적을 합칠 수 없어요.')
        import ledger
        self.journal=ledger.Journal(path)
        self.registry.secret=self.journal.secret
        self.journal.recover(self.personal)
    def cited(self,row,seal):
        return row.get('_cites',{}).get(seal) or (self.journal.cited(seal) if self.journal else [])
    def book(self,row):
        # Only an operator who explicitly selected a local journal shares history across logins.
        if self.journal is not None:return self.personal
        if '_book' not in row:row['_book']=History()
        return row['_book']
    def call(self,row,b):
        if not isinstance(b,dict) or not isinstance(b.get('action'),str):raise ValueError
        a=b['action'];cutoff=b.get('cutoff',today())
        if a in ('conditions','freeze'):
            import conditions
            return conditions.apply(self,row,b,today())
        if a=='annual':return disclosure_query(b)
        if a=='reference':
            trial=json.loads(checked('reference.json'))
            # A sealed past comparison is available only as learning material. It cannot award placement or credit.
            trial['historical']=trial['method']['version']!=st.version()
            for split in ('entry','transfer'):
                if trial['method']['tasks'][split]['prompt']!=sha(st.prompt(split)):raise Stop('비교 시험과 현재 문항이 달라 열 수 없습니다.')
            for k,v in trial['benchmarks'].items():
                if v['promptHash']!=sha(('' if k=='sonnet' else st.CONTROL+'\n')+st.prompt('transfer')):raise Stop('비교 시험 기록의 문항 지문이 다릅니다.')
            return trial
        if a in ('mark-paper','paper','quiz'):
            import exam_review
            with self.lock:
                book=self.book(row);plan=self.registry.status()
                if a=='quiz':
                    res=quiz(b['stage'],b['index'])
                    res['paper']=exam_review.view(book.paper,plan)
                    return res
                return exam_review.apply(row,b,book,plan,self.journal)
        if a=='timing':
            exercise=st.cases('transfer');base=json.loads(checked('study.json'))
            cohort=b.get('cohort','live')
            if cohort!='live':
                if cohort not in ('codex','agy','sonnet'):raise ValueError
                table=self.call(row,{'action':'reference'})
                by=table['benchmarks'][cohort]['outcome']+[table['assigned']]
                if any([m['id']for m in g['details']]!=[r['item']['id'] for r in exercise] for g in by):raise Stop('참고 답안의 순서가 달라요.')
                base={g['mode']:[x['got'] for x in g['details']]for g in by}
            return dict(hash=sha(exercise),answers=base,problems=exercise,cohort=cohort,responseHash=sha(base))
        if a=='rehearse':return delegation.practice()
        if a=='delegate':
            with self.lock:return delegation.call(self,row,b)
        if a=='example':
            import record_release
            packed=(st.SOURCES/'records.json').read_bytes()
            if hashlib.sha256(packed).hexdigest()!=record_release.DIGEST:raise Stop('저장된 검토와 원문 지문이 맞지 않아요.')
            jobs=json.loads(packed)
            for packet in jobs:
                body=packet['body'];result=packet['result'];previous=result['placement']
                if previous['version']!=st.version() or previous['release']!=admission.PUBLIC_EVALUATION_HASH:raise Stop('기존 시험과 실행 버전이 달라 배정을 중단했어요.')
                if previous['models']!=self.registry.plan(body)['models']:raise Stop('기존 배정의 자격을 확인할 수 없어요.')
                limit=filing_window(body,cutoff)
                assignment=self.registry.plan(body)
                self.registry.stamp(result,assignment,body,row['employee'],dict(cutoff=limit,replay=True))
            return jobs
        if a=='verify':
            proof=b.get('proof')
            current=authenticated(proof,row,self.registry)
            prior=not current and isinstance(proof,dict) and set(proof)=={'content','seal'} and self.registry.authentic(
                proof['content'],proof['seal'],row['employee'],self.journal.previous if self.journal else None)
            return dict(active=current,archived=bool(prior))
        if a=='team':
            return dict(saved=bool(self.journal),shared=self.public,policy=self.registry.status(),evidence=admission.read_card(),history=self.book(row).view(),documents=list_sources(cutoff),date=today(),counters={} if self.public else counters())
        if a=='public':
            if not isinstance(b.get('name'),str)or len(b['name'])>200:raise ValueError
            return public_match(b['name'],b['period'],cutoff)
        if a=='list':return list_sources(cutoff)
        if a=='search':return fetch_rows(b['id'],cutoff,b.get('query',''),b.get('pos',1),b.get('count',40))
        if a=='contract':return contract_review(b['id'],cutoff,b.get('omitted',False))
        if a in ('start','opened','review'):
            if not authenticated(b.get('proof'),row,self.registry):raise Stop('현재 배정표와 일치하는 실제 실행만 실적에 포함해요.')
            p=b['proof']['content'];proof=b['proof']['seal']
            k=p['placement']
            # Same authenticated source/period cannot earn additional credit via aliases or retries.
            if k.get('replay'):raise Stop('저장 응답은 수습 실적에서 제외해요.')
            identity=k['identity']
            with self.lock:
                book=self.book(row);book.begin(identity)
                if a=='start':return dict(id=identity[:12],summary=book.view())
                if a=='opened':
                    i=b.get('sourceId','')
                    if not isinstance(i,str) or i not in self.cited(row,proof):raise Stop('해당 판단에 인용된 원문을 열어 주세요.')
                    book.opened.add((proof,i))
                    return dict(opened=True)
                if not self.cited(row,proof):raise Stop('원문 인용을 대조할 수 없는 기록이에요.')
                if b.get('kind')=='accepted' and b.get('changed') is not False:raise Stop('수정본은 그대로 채택한 건수에 넣을 수 없어요.')
                opened=any(x[0]==proof for x in book.opened)
                if b['kind'] not in ('accepted','changed','note','major') or b['task'] not in st.CATEGORIES:raise ValueError
                if b['kind']=='note' and not opened:raise Stop('인용 원문을 먼저 확인하세요.')
                if b['kind']=='accepted' and b['task']=='math' and not p.get('outputs'):raise Stop('검산 근거가 필요한 기록이에요.')
                if self.journal:
                    import copy
                    backup=copy.deepcopy(book)
                result=book.add(identity,b['task'],b['kind'],opened,proof=proof)
                if self.journal and result['recorded']:
                    latest=book.entries[-1]
                    try:self.journal.add(dict(id=identity,task=b['task'],kind=b['kind'],opened=opened,day=today(),at=latest['when'],seconds=latest['seconds'],seal=proof[:12]))
                    except Exception:
                        self.personal=backup
                        raise
                return result
        raise ValueError
    def issued(self,row,result,body,labels=None):
        # Remember the *identifiers* the model actually cited, not the underlying raw text.
        ids=set(r['id'] for r in body['rows']);cited=set()
        for step in result['steps']:
            if step['answer'].get('inventoryState'):
                for x in json.loads(step['answer']['facilities']):
                    cited.update(x[k] for k in ('reported','limit','conditionRow','nameRow') if x[k] in ids)
                cited.update(x['ref'] for x in json.loads(step['answer']['otherTerms']) if x['ref'] in ids)
            for key,val in step['answer'].items():
                if isinstance(val,str) and val in ids and (key in ('reported','limit') or key.endswith('Row')):cited.add(val)
        with self.lock:
            table=row.setdefault('_cites',{})
            if len(table)>96:table.pop(next(iter(table)))
            table[result['permit']]=sorted(cited)
            if self.journal and not result['placement']['replay']:self.journal.approve(result['permit'],sorted(cited))
            if not result['placement']['replay']:
                self.book(row).begin(result['placement']['identity'])
                if cited:delegation.remember(self,row,result,body,labels or {})
        result['citedIds']=sorted(cited)

def checked(name):
    from resources_release import HASHES
    if name not in HASHES:raise ValueError
    data=(st.SOURCES/name).read_bytes()
    if hashlib.sha256(data).hexdigest()!=HASHES[name]:raise Stop('원문 지문이 달라 자동 반영을 멈췄어요.')
    return data.decode('utf8')
def disclosures(cutoff,cik=None):
    items=json.loads(checked('annual.json'))
    return [x for x in items.values() if x['filed']<=valid_day(cutoff) and (not cik or x['cik']==cik)]
def disclosure_query(b):
    selected=next((x for x in disclosures(b['cutoff']) if x['id']==b['id']),None)
    if not selected:raise Stop('자료 확인일에 열람할 수 있는 공시를 선택하세요.')
    query=b.get('query','').lower().strip();offset=b.get('pos',0)
    if len(query)>92 or type(offset)!=int or not 0<=offset<100000:raise ValueError
    lines=checked(selected['id']+'.txt').splitlines()
    hits=[i for i,r in enumerate(lines) if not query or query in r.lower()]
    return {**selected,'hits':len(hits),'pos':offset,'rows':[dict(line=i+1,text=lines[i])for i in hits[offset:offset+24]]}
def quiz(stage,i):
    if stage not in ('entry','transfer')or type(i)!=int or not 0<=i<48:raise ValueError
    cases=st.cases(stage);c=cases[i];scores=json.loads(checked('scores.json'))[stage]
    data={k:x[c['item']['id']]for k,x in scores.items()}
    return dict(stage=stage,index=i,sample=c,items=[dict(issuer=t['item']['party'],kind=t['kind']) for t in cases],scores=data,hash=sha(cases))

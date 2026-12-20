# GPT-6 Codex · 심사용 웹 서버. 운영체제와 무관하게 브라우저가 같은 출처의 API를 사용한다.
import concurrent.futures, argparse, re, threading, time, datetime, webbrowser
from urllib.parse import urlsplit
import serve, panel
from access import Rejected
from inbox_bridge import Bridge

from claude_review import Pair
import admission,case_desk,mail_draft

class Judging(serve.Demo):
    def __init__(self,pair,origin='',daily=5):
        super().__init__(local_model=pair)
        self.device_slot=threading.BoundedSemaphore(4)
        self.review_queue=concurrent.futures.ThreadPoolExecutor(max_workers=1)
        self.choose=None
        self.inbox=None
        self.origin=origin
        self.daily=daily
        self.receipts={}
        self.bucket=None
        self.count=0
        self.registry=admission.Registry()
        self.desk=case_desk.Desk(self.registry,bool(self.origin))
    def jury_session(self,row):
        return False
    def capacity(self,row):
        with self.lock:
            today=datetime.datetime.now(datetime.timezone.utc).date()
            used=self.count if self.bucket==today else 0
            left=max(0,self.daily-used);session=max(0,15-row.get('reviews',0))
            return dict(day=today.isoformat(),limit=self.daily,used=used,remaining=min(left,session),session=session)
    def info(self,row):
        status = self.capacity(row)
        public = {'publicLimit': status['limit']} if self.origin and not self.jury_session(row) else {}
        return dict(super().info(row),**public,remaining=status['remaining'],hiring=True,draftProviders=[] if self.origin or getattr(self,'recorded_only',False) else mail_draft.available(),secdates=case_desk.public_dates(),serviceDay=case_desk.today(),inbox=self.inbox.name if self.inbox else None,judge=True,provider='Anthropic',models=self.local_model.names)
    def submit(self,row,body,local=False):
        if not local:raise Rejected(403,'이 데모에서는 심의관 서버의 두 모델만 사용합니다.')
        if type(body)!=dict or body.get('scope')!='public-claude':raise Rejected(400,'시연 자료의 전송 범위를 확인하세요.')
        body={k:v for k,v in body.items() if k!='scope'}
        marker=body.pop('resumeKey',None)
        asof=body.pop('asof',case_desk.today())
        labels=body.pop('labels',{})
        if type(labels)!=dict or set(labels)-{'name','contract','received'} or any(type(v)!=str or len(v)>180 for v in labels.values()):raise ValueError()
        labels['cutoff']=case_desk.filing_window(body,asof,labels)
        if labels.get('received') and case_desk.valid_day(labels['received'])>asof:raise case_desk.Stop('자료 확인일까지 받은 원문만 검토할 수 있어요.')
        if marker is not None and (not isinstance(marker,str) or not re.fullmatch('[a-f0-9]{64}',marker)):raise ValueError()
        with self.lock:
            if marker and marker in self.receipts:raise Rejected(409,'이미 접수한 요청이에요. 전송 기록을 확인하세요.')
            day=datetime.datetime.now(datetime.timezone.utc).date()
            if day!=self.bucket:self.bucket=day;self.count=0
            if not self.jury_session(row) and self.count>=self.daily:raise Rejected(503,'오늘의 시연 한도에 도달했습니다. AI 검토를 실행하지 않았습니다.')
            if not self.jury_session(row) and row.get('reviews',0)>=15:raise Rejected(409,'이 접속에서 검토할 수 있는 횟수를 모두 사용했습니다.')
            result=super().submit(row,body,True,labels)
            row['reviews']=row.get('reviews',0)+1
            if not self.jury_session(row):
                self.count+=1
                if self.origin:result=dict(result,remaining=min(max(0,self.daily-self.count),max(0,15-row['reviews'])))
            if marker:self.receipts[marker]=(row,result['id'],time.monotonic())
            return result
    def progress(self,row,marker):
        import copy
        if type(marker)!=str or not re.fullmatch('[a-f0-9]{64}',marker):raise ValueError()
        with self.lock:
            record=self.receipts.get(marker)
            if record:
                source,key,_=record
                if source['employee']==row['employee'] and self.sessions.alive(source) and key in source['jobs']:
                    return copy.deepcopy(source['jobs'][key])
            raise Rejected(404,'서버에 이전 실행 결과가 없어요. 중복 전송을 막기 위해 멈췄어요.')
    def garbage(self):
        super().garbage()
        with self.lock:
            for marker,(row,k,at) in list(self.receipts.items()):
                if k not in row['jobs'] and (row['closed'] or time.monotonic()-at>900):self.receipts.pop(marker,None)

class Web(serve.Handle):
    server_version='Review'
    def allowed(self):
        origin=self.data.origin
        if not origin:return super().allowed()
        if self.headers.get_all('Host')!=[urlsplit(origin).netloc]:return False
        return self.headers.get_all('Origin')==[origin] if self.command=='POST' or 'Origin' in self.headers else True
    def output(self,status,content,ctype='application/json',cookie=None):
        if ctype=='text/html' and isinstance(content,bytes) and b'kic-judge' not in content:
            content=content.replace(b'<head>',b'<head><meta name="kic-judge" content="live">',1)
        if cookie and self.data.origin:cookie+='; Secure'
        return super().output(status,content,ctype,cookie)
    def route(self):
        if self.path=='/api/desk':
            if not self.allowed() or self.command!='POST':return self.error(403,'승인된 현재 접속에서만 확인하세요.')
            row=self.data.sessions.check(self.headers,self.server.server_port)
            b=self.body(480000)
            if isinstance(b,dict) and b.get('action')=='mail-draft':
                return self.output(200,mail_draft.create(b,bool(self.data.origin or getattr(self.data,'recorded_only',False))))
            try:data=self.data.desk.call(row,b)
            except (KeyError,IndexError,AttributeError):raise ValueError() from None
            if b.get('action')=='team'and not self.data.origin and not getattr(self.data,'recorded_only',False):data['capacity']=self.data.capacity(row)
            return self.output(200,data)
        if self.path.startswith(('/api/folder','/api/intent')) or self.path=='/api/jobs':
            return self.error(404,'이 데모에서는 사용할 수 없습니다.')
        if self.path in ('/api/evidence','/api/progress'):
            if not self.allowed() or self.command!='POST':return self.error(403,'현재 검토 탭에서만 요청할 수 있어요.')
            row=self.data.sessions.check(self.headers,self.server.server_port)
            if self.path=='/api/progress':
                body=self.body()
                if type(body)!=dict or set(body)!={'resumeKey'}:raise ValueError()
                return self.output(200,self.data.progress(row,body['resumeKey']))
            b=self.body(760000)
            if type(b)!=dict or b.get('format')!='evidence':raise ValueError()
            return self.output(202,self.data.submit(row,b,True))
        if self.path.startswith('/api/inbox/'):
            inbox=self.data.inbox
            if not inbox or self.data.origin or not self.allowed() or self.command!='POST':
                return self.error(403,'전용 수신함이 연결된 로컬 실행판에서만 엽니다.')
            self.data.sessions.check(self.headers,self.server.server_port)
            body=self.body()
            try:
                if self.path=='/api/inbox/list' and body=={}:return self.output(200,inbox.listing())
                if self.path=='/api/inbox/read' and type(body)==dict and set(body)=={'version'} and re.fullmatch('[a-f0-9]{64}',body['version']):
                    return self.output(200,inbox.read(body['version']),'application/octet-stream')
            except OSError:return self.error(409,('Google Drive 폴더와 읽기 권한을 확인하세요. 인증이 만료됐다면 서버에서 갱신한 뒤 다시 연결하세요.' if inbox.name=='Google Drive API' else '문서함의 변경 상태와 읽기 권한을 확인하세요.')+' 같은 이름의 파일을 빼고 60개까지만 연결해 주세요.')
            raise ValueError()
        return super().route()

def build(pair,port=0,origin='',daily=5):
    if origin and not re.fullmatch(r'https://[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+(?::[0-9]{1,5})?',origin):
        raise ValueError('HTTPS 원본 주소를 지정하세요. 경로와 마지막 슬래시는 생략합니다.')
    http=serve.ReviewServer(('127.0.0.1',port),Web)
    http.app=Judging(pair,origin,daily)
    return http
if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--open',action='store_true')
    cli.add_argument('--records',help='검토 실적을 보관할 로컬 자료 폴더')
    cli.add_argument('--prompt-key',action='store_true')
    cli.add_argument('--port',type=int,default=8961)
    cli.add_argument('--origin',default='')
    cli.add_argument('--daily',type=int,default=5)
    source=cli.add_mutually_exclusive_group()
    source.add_argument('--inbox')
    source.add_argument('--drive-folder-id')
    args=cli.parse_args()
    if args.origin and (args.inbox or args.drive_folder_id or args.records):cli.error('공개 실행판에는 서버 문서함을 연결할 수 없어요.')
    try:
        try:pair=Pair()
        except panel.Stop:
            import getpass, sys, warnings
            if not args.prompt_key or not sys.stdin.isatty():raise
            with warnings.catch_warnings():
                warnings.simplefilter('error', getpass.GetPassWarning)
                try:pair=Pair(getpass.getpass('Server admin only - Claude demo key (hidden, not saved): '))
                except (EOFError,getpass.GetPassWarning):raise panel.Stop('관리자용 콘솔에서 다시 시작해 주세요.') from None
        server=build(pair,args.port,args.origin,args.daily)
        if args.records:server.app.desk.keep(args.records)
        if args.inbox or args.drive_folder_id:server.app.inbox=Bridge(args.inbox,args.drive_folder_id)
    except OSError:cli.error('서버 주소와 로컬 문서함을 확인하세요. 이미 실행 중이면 기존 창을 이용하세요.')
    except (ValueError,panel.Stop) as exc:cli.error(str(exc))
    with server:
        print('심의관 서버',args.origin or 'http://127.0.0.1:'+str(server.server_port),pair.engine,flush=True)
        if args.open and not args.origin:webbrowser.open('http://127.0.0.1:'+str(server.server_port)+'/')
        try:server.serve_forever()
        except KeyboardInterrupt:pass

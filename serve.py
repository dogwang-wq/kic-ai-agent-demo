# GPT-6 Codex · AI 심의관. 이 컴퓨터의 승인된 탭에서만 실행
import json, mimetypes, argparse, threading, secrets, sys, time, webbrowser, re, copy
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit,unquote
import panel, device, folder
from access import Sessions, Rejected, TTL

BASE=Path(__file__).resolve().parent
WEB=BASE/'web'
MIME={'.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.js':'application/javascript','.mjs':'application/javascript','.gz':'application/octet-stream','.woff2':'font/woff2'}
class Demo:
    def __init__(self,live=False,limit=8,run=None,private=False,ttl=TTL,local_model=None,choose=None,operators=1):
        self.live,self.limit,self.run=live,limit,run or panel.run
        self.sessions=Sessions(private,ttl,operators=operators)
        self.local_model=local_model
        self.choose=choose or (folder.choose if sys.platform=='darwin' else None)
        self.calls=0
        self.public_busy=False
        self.device_slot=threading.BoundedSemaphore(1)
        self.lock=self.sessions.lock
    def info(self,row):
        return dict(app='kic-desk-46',live=self.live,remaining=max(0,self.limit-self.calls),employee=row['employee'],
            localModel=bool(self.local_model),intent=callable(getattr(self.local_model,'classify',None)),folder=self.choose is not None,ttl=self.sessions.ttl,
            idleLeft=max(0,self.sessions.ttl-(self.sessions.clock()-row['last'])))
    def submit(self,row,body,local=False,scope=None):
        if not local:
            if not self.live:raise panel.Stop('추가 AI 실행은 로컬 실행판에서 켤 수 있습니다.')
            if type(body)!=dict or set(body)!={'case','mode','goal','omit'}:raise ValueError
            c,g,m,o=(body[k] for k in ['case','goal','mode','omit'])
            if type(c)!=int or c not in range(3) or type(g)!=str or g not in panel.FOCUS or m not in ('adaptive','fixed'):raise ValueError
            if type(o)!=list or any(type(x)!=str or x not in panel.sources(c) for x in o) or len(set(o))!=len(o) or not panel.sources(c,o):raise ValueError
        else:
            if not self.local_model:raise panel.Stop('이 기기의 언어 모델을 사용할 수 없습니다.')
            device.validate(body)
            assignment=None
            if hasattr(self,'registry') and hasattr(self.local_model,'for_case'):
                assignment=self.registry.plan(body)
        with self.lock:
            if not self.sessions.alive(row):raise Rejected(401,'다시 접속하세요.')
            if local:
                if not self.device_slot.acquire(blocking=False):raise Rejected(429,'이 컴퓨터가 다른 검토를 진행하고 있습니다.')
            else:
                if self.public_busy:raise panel.Stop('이 실행판에서 먼저 맡긴 검토가 진행 중입니다.')
                if self.calls>=self.limit:raise panel.Stop('이 실행판의 실행 횟수를 모두 사용했습니다.')
                self.calls+=1;self.public_busy=True
            key=secrets.token_hex(16)
            job={'state':'running','events':[],'time':panel.now(),'local':local}
            row['jobs'][key]=job
        def alive():return self.sessions.alive(row) and key in row['jobs']
        def event(item):
            with self.lock:
                if alive():job['events'].append(dict(item,time=panel.now()))
        def work():
            try:
                if local:
                    def progress(phase,steps):
                        info=dict(event=phase)
                        if phase in ('first_ready','independent_done') and hasattr(self.local_model,'names'):
                            info['first']=[dict(role=s['role'],model=s['model'],issue=s['answer']['issue'],note=s['answer']['note'],reported=s['answer']['reported'],limit=s['answer']['limit']) for s in steps]
                        event(info)
                    worker=self.local_model
                    if assignment:
                        if not alive() or self.registry.plan(body)!=assignment:raise panel.Stop('검토 직전에 시험 자격이 달라졌어요.')
                        worker=worker.for_case(body,assignment)
                        event(dict(event='assigned',placement=assignment))
                    result=device.review(body,worker,progress,alive)
                    if assignment:
                        self.registry.stamp(result,assignment,body,row['employee'],scope)
                        if alive():self.desk.issued(row,result,body,scope or {})
                    elif hasattr(self,'registry'):result['untrusted']=True
                else:result=self.run(c,goal=g,mode=m,omit=o,on_event=event)
                with self.lock:
                    if alive():job.update(state='done',result=result)
            except Exception as exc:
                why=str(exc) if isinstance(exc,panel.Stop) else '모델 실행이나 검증을 마치지 못했습니다. 이전 기록으로 대체하지 않습니다.'
                with self.lock:
                    if alive():job.update(state='stopped',reason=why)
            finally:
                with self.lock:
                    if local:self.device_slot.release()
                    else:self.public_busy=False
                    if local:job['forgetAt']=time.monotonic()+300
        if local and hasattr(self,'review_queue'):
            event({'event':'queued'})
            self.review_queue.submit(work)
        else:threading.Thread(target=work,daemon=True).start()
        return {'id':key}
    def garbage(self):
        with self.lock:
            self.sessions.expire()
            for row in self.sessions.rows.values():
                for key,item in list(row['jobs'].items()):
                    if time.monotonic()>=item.get('forgetAt',float('inf')):row['jobs'].pop(key,None)

class ReviewServer(ThreadingHTTPServer):
    request_queue_size=128
    daemon_threads=True
    def service_actions(self):self.app.garbage()
    def handle_error(self,request,client_address):
        if not isinstance(sys.exc_info()[1],(ConnectionResetError,BrokenPipeError,TimeoutError)):
            super().handle_error(request,client_address)
class Handle(BaseHTTPRequestHandler):
    server_version='ReviewOffice'
    protocol_version='HTTP/1.1'
    def setup(self):
        super().setup();self.connection.settimeout(25)
    def log_message(self,*args):pass
    @property
    def data(self):return self.server.app
    def output(self,status,content,ctype='application/json',cookie=None):
        body=(json.dumps(content,ensure_ascii=False).encode() if not isinstance(content,bytes) else content)
        self.send_response(status)
        self.send_header('Content-Type',ctype+('; charset=utf-8' if ctype.startswith('text/') or 'json' in ctype else ''))
        self.send_header('Content-Length',str(len(body)))
        if cookie:self.send_header('Set-Cookie',cookie)
        for h,k in [('Cache-Control','no-store'),('X-Content-Type-Options','nosniff'),('Referrer-Policy','no-referrer'),('X-Frame-Options','DENY'),('Cross-Origin-Resource-Policy','same-origin'),('Permissions-Policy','camera=(),microphone=(),geolocation=()')]:self.send_header(h,k)
        if ctype=='application/octet-stream':self.send_header('Content-Disposition','attachment')
        self.end_headers()
        if self.command!='HEAD':
            try:self.wfile.write(body)
            except (BrokenPipeError,ConnectionResetError):pass
    def error(self,status,message):return self.output(status,{'error':message})
    def allowed(self):
        host=self.headers.get('Host','')
        if host not in [h+':'+str(self.server.server_port) for h in ['localhost','127.0.0.1']]:return False
        if self.headers.get('Origin','http://'+host)!='http://'+host:return False
        return self.command!='POST' or self.headers.get('Origin')=='http://'+host
    def body(self,cap=512):
        n=int(self.headers.get('Content-Length','0'))
        if n<2 or n>cap or 'Transfer-Encoding' in self.headers or self.headers.get_content_type()!='application/json':raise ValueError
        raw=self.rfile.read(n)
        return json.loads(raw.decode('utf-8'))
    def route(self):
        if not self.allowed():return self.error(403,'이 실행판에서 다시 요청하세요.')
        post=self.command=='POST'
        path=self.path
        app=self.data;port=self.server.server_port
        if not post and path=='/api/access':
            return self.output(200,dict(app='kic-desk-46',mode='private' if app.sessions.private else 'demo',**({'recordedOnly':True} if getattr(app,'recorded_only',False) else {})))
        if post and path=='/api/login':
            body=self.body(96)
            if type(body)!=dict or set(body)!={'code'}:raise ValueError
            row=app.sessions.start(body['code'])
            cookie=app.sessions.cookie(port,row['key'])+'='+row['proof']+'; Path=/api/; HttpOnly; SameSite=Strict'
            return self.output(200,dict(app.info(row),token=row['key']),cookie=cookie)
        row=app.sessions.check(self.headers,port)
        if post and path in ('/api/logout','/api/touch'):
            if self.body()!={}:raise ValueError
            if path=='/api/logout':
                app.sessions.drop(row['key'])
                return self.output(200,{},cookie=app.sessions.cookie(port,row['key'])+'=; Path=/api/; Max-Age=0; HttpOnly; SameSite=Strict')
            row['last']=app.sessions.clock();return self.output(200,{'ttl':app.sessions.ttl})
        if not post and path=='/api/info':return self.output(200,app.info(row))
        # Ephemeral local demo key. No case contents enter this endpoint.
        if not post and path=='/api/checkpoint' and not app.sessions.private:
            with app.lock:
                if not app.sessions.alive(row):raise Rejected(401,'다시 접속하세요.')
                if 'checkpoint' not in row:row['checkpoint']=secrets.token_hex(32)
                secret=row['checkpoint']
            return self.output(200,{'key':secret})
        if post and path=='/api/intent':
            obj=self.body(4096)
            if type(obj)!=dict or set(obj)!={'query'} or type(obj['query'])!=str or not 1<=len(obj['query'])<=640:raise ValueError
            classify=getattr(app.local_model,'classify',None)
            if not classify or not app.device_slot.acquire(blocking=False):raise Rejected(409,'기기에서 지시를 분류할 수 없습니다.')
            try:
                label=classify(obj['query'])
                if not app.sessions.alive(row):raise Rejected(401,'다시 접속하세요.')
                return self.output(200,{'task':label})
            finally:app.device_slot.release()
        if post and path=='/api/filing' and hasattr(app,'review_queue'):
            content=self.body(840000)
            if type(content)!=dict or content.get('format') not in ('10-Q','covenants'):raise ValueError
            return self.output(202,app.submit(row,content,True))
        if post and path in ('/api/device','/api/jobs'):
            local=path=='/api/device'
            content=self.body(14500 if local else 512)
            if type(content)!=dict or 'format' in content:raise ValueError
            return self.output(202,app.submit(row,content,local))
        if re.fullmatch(r'/api/jobs/[0-9a-f]{32}',path):
            key=path.split('/')[-1]
            with app.lock:
                item=row['jobs'].get(key)
                if not item:return self.error(404,'실행 기록을 찾지 못했습니다.')
                if post:
                    if self.body()!={} or not item.get('local'):raise ValueError
                    row['jobs'].pop(key,None)
                    return self.output(200,{})
                result=copy.deepcopy(item)
                if hasattr(app,'registry') and result.get('result',{}).get('permit'):
                    import admission
                    x=result['result']
                    if not app.registry.check(admission.signed_content(x),x['permit'],row['employee']):
                        result=dict(state='stopped',events=[],reason='배정된 모델의 자격이 바뀌어 이전 의견을 반영하지 않았어요.')
            return self.output(200,result)
        if post and path=='/api/folder/open':
            if self.body()!={}:raise ValueError
            if not app.choose:raise Rejected(409,'이 브라우저에서 폴더 선택 기능을 확인하세요.')
            with app.lock:
                if row['selecting']:raise Rejected(409,'폴더를 선택하고 있습니다.')
                row['selecting']=True
            try:
                chosen=folder.Folder(app.choose())
                listing=chosen.scan()
                with app.lock:
                    if not app.sessions.alive(row):raise Rejected(401,'접속이 종료됐습니다.')
                    row['folder']=chosen
                return self.output(200,listing)
            finally:row['selecting']=False
        if post and path in ('/api/folder/close','/api/folder/list','/api/folder/read'):
            obj=self.body()
            src=row.get('folder')
            if type(obj)!=dict or not src or obj.get('handle')!=src.key:raise Rejected(409,'폴더를 다시 연결하세요.')
            if path.endswith('/read'):
                if set(obj)!={'handle','version'} or type(obj['version'])!=str:raise ValueError
                blob=src.read(obj['version'])
                if not app.sessions.alive(row) or row['folder']!=src:raise Rejected(401,'접속이 종료됐습니다.')
                return self.output(200,blob,'application/octet-stream')
            if set(obj)!={'handle'}:raise ValueError
            if path.endswith('/list'):return self.output(200,src.scan())
            row['folder']=None;return self.output(200,{})
        return self.error(404,'등록되지 않은 기능입니다.')
    def dispatch(self):
        try:self.route()
        except Rejected as e:self.error(e.status,e.detail)
        except panel.Stop as e:self.error(409,str(e))
        except (ValueError,TypeError,RecursionError):self.error(400,'입력 항목이나 자료 범위를 확인하세요.')
        except OSError:self.error(409,'선택한 폴더나 파일을 읽을 수 없습니다. 연결과 권한을 확인하세요.')
    def do_POST(self):
        self.close_connection=True;self.dispatch()
    def do_HEAD(self):self.do_GET()
    def do_GET(self):
        if not self.allowed():return self.error(403,'이 컴퓨터에서만 실행합니다.')
        if self.path.startswith('/api/'):return self.dispatch()
        path=unquote(urlsplit(self.path).path)
        if any(c in path for c in ('\\',':','\x00')):return self.error(404,'문서를 찾지 못했습니다.')
        try:
            dest=(WEB/(path.lstrip('/') or 'index.html')).resolve()
            if not dest.is_relative_to(WEB) or not dest.is_file() or any(s.startswith('.') for s in dest.relative_to(WEB).parts):raise OSError
            content=dest.read_bytes()
        except (OSError,ValueError):return self.error(404,'문서를 찾지 못했습니다.')
        self.output(200,content,MIME.get(dest.suffix) or mimetypes.guess_type(dest.name)[0] or 'application/octet-stream')
def build(port=0,**kwargs):
    server=ReviewServer(('127.0.0.1',port),Handle)
    server.app=Demo(**kwargs)
    return server
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--port',type=int,default=8946)
    ap.add_argument('--live',action='store_true',help='별도 확인을 거쳐 등록한 공개 자료만 Codex CLI로 분석')
    ap.add_argument('--private',action='store_true',help='실행할 때 한 번 발급하고 터미널에만 표시하는 접속 코드')
    ap.add_argument('--operators',type=int,default=1,help='비공개 실행에서 개별 접속 코드를 발급할 운용역 수')
    group=ap.add_mutually_exclusive_group()
    group.add_argument('--ollama',metavar='MODEL:TAG',help='이 컴퓨터에 설치한 Ollama 모델로 검토')
    group.add_argument('--no-device',action='store_true',help='기기 언어 모델 사용 안 함')
    ap.add_argument('--open',action='store_true')
    args=ap.parse_args()
    if not 1<=args.operators<=30 or (not args.private and args.operators!=1):
        ap.error('운용역 수는 1명부터 30명까지 --private 실행에서 바꿀 수 있습니다.')
    ready=False
    if args.live:
        try:panel.check_limits();ready=True
        except Exception as e:print('추가 AI 실행은 꺼집니다.',str(e)[:140])
    if args.ollama:
        import local_llm
        try:model=local_llm.prepare(args.ollama)
        except panel.Stop as exc:ap.error(str(exc))
    else:model=None if args.no_device else device.prepare()
    with build(args.port,live=ready,private=args.private,local_model=model,operators=args.operators) as server:
        url='http://127.0.0.1:'+str(server.server_port)+'/'
        print('AI 심의관',url,'공개 문단 추가 AI 실행',('사용 가능' if ready else '꺼짐'),'기기 모델',('사용 가능' if model else '꺼짐'),flush=True)
        if args.private:
            for uid,v in server.app.sessions.issue():print(uid,'투자운용역',v,flush=True)
            del uid,v
        if args.open:webbrowser.open(url)
        try:server.serve_forever()
        except KeyboardInterrupt:print('실행을 마칩니다.')

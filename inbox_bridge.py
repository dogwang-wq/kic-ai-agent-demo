# GPT-6 Codex · single local MCP client with metadata-only monitoring
import atexit, base64, json, os, subprocess, sys, threading, time
from pathlib import Path
from mcp_inbox import VERSIONS, MAX, Folder, Drive, version

class Bridge:
    def __init__(self,path=None,drive=None):
        if bool(path)==bool(drive):raise ValueError('문서함 한 곳을 지정하세요.')
        self.name='Google Drive API' if drive else '전용 수신함'
        if drive:
            Drive(drive)
            self.source=version("drive",drive)
            self.args=['--drive-folder-id',drive]
        else:
            local=Folder(path)
            root=local.root
            self.source=version("local",str(root),*local.identity)
            self.args=['--inbox',str(root)]
        self.lock=threading.RLock()
        self.p=None
        self.seq=0
        self.stop=threading.Event()
        self.last=None
        self.changed=0
        self.every=30 if drive else 5
        self.snapshot=None
        atexit.register(self.close)
        threading.Thread(target=self.monitor,daemon=True).start()
    def close(self):
        self.stop.set()
        if self.p and self.p.poll() is None:
            self.p.terminate()
            self.p.wait(timeout=3)
    def connect(self):
        env={k:v for k,v in os.environ.items() if k.upper() in {'SYSTEMROOT','WINDIR','TEMP','TMP','LANG','LC_ALL','PATH'}}
        if self.args[0]=='--drive-folder-id':
            for key in ('ACCESS_TOKEN','CLIENT_ID','CLIENT_SECRET','REFRESH_TOKEN'):
                k='KIC_DRIVE_'+key
                if os.getenv(k):env[k]=os.environ[k]
        self.p=subprocess.Popen([sys.executable,'-I','-B','-u',str(Path(__file__).with_name('mcp_inbox.py')),*self.args],
            stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env=env)
        result=self.rpc('initialize',dict(protocolVersion=VERSIONS[0],capabilities={},clientInfo=dict(name='kic-desk',version='1.0')))
        if result['protocolVersion'] not in VERSIONS or 'tools' not in result['capabilities']:raise OSError()
        self.rpc('notifications/initialized',{},True)
        if {t['name'] for t in self.rpc('tools/list',{})['tools']}!={'list_documents','read_document'}:raise OSError()
    def rpc(self,method,params,notice=False):
        self.seq+=1
        msg=dict(jsonrpc='2.0',method=method,params=params)
        if not notice:msg['id']=self.seq
        p=self.p
        timer=threading.Timer(18,p.kill)
        timer.daemon=True
        timer.start()
        try:
            p.stdin.write(json.dumps(msg).encode()+b'\n')
            p.stdin.flush()
            if notice:return
            r=json.loads(p.stdout.readline(1024*1024))
            if r.get('id')!=self.seq or r.get('jsonrpc')!='2.0' or 'error' in r:raise OSError()
            return r['result']
        except Exception:
            if p.poll() is None:p.kill()
            raise OSError() from None
        finally:timer.cancel()
    def tool(self,name,**args):
        if not self.p or self.p.poll() is not None:self.connect()
        r=self.rpc('tools/call',dict(name=name,arguments=args))
        if r.get('isError'):raise OSError()
        return json.loads(r['content'][0]['text'])
    def scan(self):
        with self.lock:
            data=self.tool('list_documents')
            latest={f['name']:f['version'] for f in data['files']}
            if self.last is not None:self.changed+=sum(self.last.get(k)!=latest.get(k) for k in set(self.last)|set(latest))
            self.last=latest
            self.snapshot=dict(data,source=self.source,changed=self.changed,checked=int(time.time()*1000),interval=self.every)
            return self.snapshot
    def monitor(self):
        while not self.stop.is_set():
            try:self.scan()
            except Exception:self.snapshot=None
            self.stop.wait(self.every)
    def listing(self):
        with self.lock:
            if not self.snapshot or time.time()*1000-self.snapshot['checked']>=self.every*1000:return self.scan()
            return self.snapshot
    def read(self,key):
        with self.lock:
            if key not in (self.last or {}).values():raise OSError()
            data=bytearray()
            while True:
                piece=self.tool('read_document',version=key,offset=len(data))
                block=base64.b64decode(piece['data'],validate=True)
                if piece['version']!=key or not block or len(data)+len(block)>MAX:raise OSError()
                data.extend(block)
                if piece['nextOffset'] is None:return bytes(data)
                if piece['nextOffset']!=len(data):raise OSError()

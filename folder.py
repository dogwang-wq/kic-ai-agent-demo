# GPT-6 Codex · 선택한 한 폴더의 일반 파일만 읽는다. 브라우저 요청은 경로를 받지 않는다.
from pathlib import Path
import os, secrets, stat, subprocess, sys, threading, re
from access import Rejected
TYPES=frozenset({'.txt','.md','.html','.htm','.eml','.json','.csv','.pdf','.png','.jpeg','.jpg'})
MAX_BYTES=16*1024*1024
MAX_FILES=60
def choose():
    if sys.platform!='darwin':raise Rejected(409,'이 브라우저에서는 폴더 선택 기능을 지원하지 않습니다.')
    cmd='POSIX path of (choose folder with prompt "AI 심의관에서 읽을 전용 폴더를 고르세요. 바로 아래의 문서만 읽습니다.")'
    try:
        p=subprocess.run(['/usr/bin/osascript','-e',cmd],text=True,capture_output=True,timeout=120)
    except (OSError,subprocess.SubprocessError):raise Rejected(409,'폴더 선택을 마치지 못했습니다.')
    if p.returncode or not p.stdout.strip():raise Rejected(409,'폴더를 선택하지 않았습니다.')
    return Path(p.stdout.rstrip('\n'))

def version(s):return s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns,s.st_ctime_ns
class Folder:
    def __init__(self,folder):
        self.root=Path(folder).resolve(strict=True)
        if not self.root.is_dir() or self.root.parent==self.root or self.root==Path.home() or self.root.name.startswith('.'):
            raise Rejected(400,'검토 자료만 모아 둔 하위 폴더를 골라 주세요.')
        self.identity=version(self.root.stat())[:2]
        self.lock=threading.RLock()
        self.refs={}
        self.key=secrets.token_hex(16)
    def fd(self):
        d=os.open(str(self.root),os.O_RDONLY|os.O_NOFOLLOW|os.O_DIRECTORY)
        if version(os.fstat(d))[:2]!=self.identity:
            os.close(d)
            raise Rejected(409,'폴더가 바뀌었습니다. 다시 연결하세요.')
        return d
    def scan(self):
        with self.lock:
            d=self.fd()
            try:
                mapping={}
                rows=[]
                for name in os.listdir(d):
                    if name.startswith(('.','~')) or Path(name).suffix.lower() not in TYPES or re.search(r'[\x00-\x1f\\/\u202a-\u202e\u2066-\u2069]',name):continue
                    try:s=os.stat(name,dir_fd=d,follow_symlinks=False)
                    except FileNotFoundError:continue
                    if not stat.S_ISREG(s.st_mode) or s.st_nlink!=1:continue
                    if len(rows)>=MAX_FILES:raise Rejected(409,'문서가 60개를 넘습니다. 안건별 하위 폴더를 선택하세요.')
                    pair=(name,version(s))
                    key=next((k for k,v in self.refs.items() if v==pair),None) or secrets.token_hex(16)
                    mapping[key]=pair
                    rows.append(dict(name=name,size=s.st_size,version=key,modified=s.st_mtime_ns//1000000))
                self.refs=mapping
                return {'folder':self.root.name,'handle':self.key,'files':sorted(rows,key=lambda r:(r['modified'],r['name']))}
            finally:os.close(d)
    def read(self,key):
        with self.lock:
            if key not in self.refs:raise Rejected(404,'목록이 바뀌었습니다. 새로 확인하세요.')
            name,expected=self.refs[key]
            if not 0<expected[2]<=MAX_BYTES:raise Rejected(413,'비어 있거나 16MB를 넘는 파일입니다.')
            d=self.fd()
            try:
                f=os.open(name,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK,dir_fd=d)
                with os.fdopen(f,'rb') as raw:
                    s=os.fstat(f)
                    if not stat.S_ISREG(s.st_mode) or s.st_nlink!=1 or version(s)!=expected:raise Rejected(409,'파일이 바뀌었습니다. 다시 확인합니다.')
                    body=raw.read(MAX_BYTES+1)
                    if len(body)!=expected[2] or version(os.fstat(f))!=expected:raise Rejected(409,'저장 중인 파일입니다. 다시 확인합니다.')
                    return body
            finally:os.close(d)

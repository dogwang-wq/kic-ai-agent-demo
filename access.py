# GPT-6 Codex · 공개 체험 코드와 이 컴퓨터에서만 발급하는 별도 실행 코드
import secrets,threading,time,hmac,hashlib
from http.cookies import SimpleCookie,CookieError

DEMO='381624'
TTL=15*60
class Rejected(Exception):
    def __init__(self,status,detail):
        self.status,self.detail=status,detail

class Sessions:
    def __init__(self,private=False,ttl=TTL,clock=time.monotonic,operators=1):
        self.private,self.ttl,self.clock=private,ttl,clock
        self.lock=threading.RLock()
        self.rows={}
        if not private and operators!=1:raise ValueError('개별 발급은 비공개 실행에서만 가능합니다.')
        self.issued=[]
        self.staff={}
        self.salt=secrets.token_bytes(32)
        if not 1<=operators<=30:raise ValueError('운용역 수는 1명에서 30명까지입니다.')
        for number in range(1,operators+1):
            pin=DEMO
            if private:
                pin=str(secrets.randbelow(9*10**9)+10**9)
                while self.digest(pin) in self.staff:pin=str(secrets.randbelow(9*10**9)+10**9)
            uid=f'PM-{number:02d}'
            self.staff[self.digest(pin)]=uid
            if private:self.issued.append((uid,pin))
        self.failed=[]
    def digest(self,code):
        return hmac.digest(self.salt,code.encode(),hashlib.sha256)
    def issue(self):
        with self.lock:
            batch,self.issued=self.issued,[]
            return batch
    def expire(self):
        with self.lock:
            for key,row in list(self.rows.items()):
                if self.clock()-row['last']>=self.ttl:self.drop(key)
    def drop(self,key):
        with self.lock:
            row=self.rows.pop(key,None)
            if row:
                row['closed']=True
                row['folder']=None
                row.pop('checkpoint',None)
                row['jobs'].clear()
    def start(self,code):
        if type(code)!=str:raise Rejected(400,'직원 코드를 확인하세요.')
        with self.lock:
            self.expire()
            now=self.clock()
            self.failed=[s for s in self.failed if now-s<60]
            if len(self.failed)>=5:raise Rejected(429,'입력 횟수를 초과했습니다. 1분 뒤 다시 시도하세요.')
            uid=self.staff.get(self.digest(code))
            if uid is None:
                self.failed.append(now)
                raise Rejected(401,'직원 코드가 맞지 않습니다. 다시 입력하세요.')
            if len(self.rows)>=96:raise Rejected(429,'현재 접속자가 많습니다. 잠시 후 다시 시도하세요.')
            key=secrets.token_hex(16)
            row=dict(key=key,employee=uid,proof=secrets.token_hex(32),last=now,jobs={},folder=None,closed=False,selecting=False)
            self.rows[key]=row
            return row
    def cookie(self,port,key):return 'kic'+str(port)+'_'+key
    def check(self,headers,port):
        key=headers.get('X-Review-Token','')
        with self.lock:
            self.expire();row=self.rows.get(key)
            cookies=SimpleCookie()
            try:cookies.load(headers.get('Cookie',''))
            except CookieError:pass
            proof=cookies.get(self.cookie(port,key))
            if not row or not proof or not hmac.compare_digest(proof.value.encode(),row['proof'].encode()):
                raise Rejected(401,'직원 코드를 다시 확인하세요.')
            return row
    def alive(self,row):
        with self.lock:
            self.expire()
            return not row['closed'] and self.rows.get(row['key']) is row

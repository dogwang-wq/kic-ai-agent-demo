# GPT-6 Codex · 로컬 단일 운용역용 검토 이력. 사용자가 지정한 저장소에만 기록한다.
from pathlib import Path
import contextlib,sqlite3,json,secrets,os,threading,hmac
from panel import dump,Stop
import standards,admission
class Journal:
    """Store only hashed identifiers, events and a local receipt signing secret. Explicitly sealed short conditions are local. No API keys, source text, or edited drafts."""
    def __init__(self,folder):
        path=Path(folder).expanduser()
        path.mkdir(mode=0o700,parents=True,exist_ok=True)
        self.file=path/'verification.sqlite3'
        if path.is_symlink() or self.file.is_symlink():raise ValueError('일반 자료 폴더에만 검토 이력을 보관할 수 있어요.')
        self.lock=threading.RLock()
        self.release=standards.version()+'-'+admission.PUBLIC_EVALUATION_HASH
        with self.connect() as db:
            db.executescript('''
             CREATE TABLE IF NOT EXISTS delegation(release TEXT, token TEXT, body TEXT);
             CREATE INDEX IF NOT EXISTS delegation_key ON delegation(release, token);
             CREATE TABLE IF NOT EXISTS seals(release TEXT PRIMARY KEY, key BLOB NOT NULL);
             CREATE TABLE IF NOT EXISTS turns(release TEXT, seq INTEGER PRIMARY KEY AUTOINCREMENT, body TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS paper(release TEXT, seq INTEGER PRIMARY KEY AUTOINCREMENT, body TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS conditions(owner TEXT, scope TEXT, revision INTEGER, body TEXT NOT NULL, PRIMARY KEY(owner,scope,revision));
             CREATE TABLE IF NOT EXISTS seen(release TEXT, seal TEXT PRIMARY KEY, citations TEXT NOT NULL);
            ''')
            db.execute("INSERT OR IGNORE INTO seals VALUES(?,?)",(self.release,secrets.token_bytes(32)))
            db.execute("INSERT OR IGNORE INTO seals VALUES(?,?)",("operator-conditions-v1",secrets.token_bytes(32)))
            self.condition_key=db.execute('SELECT key FROM seals WHERE release=?',("operator-conditions-v1",)).fetchone()[0]
            self.secret=db.execute('SELECT key FROM seals WHERE release=?',(self.release,)).fetchone()[0]
        if os.name=='posix':self.file.chmod(0o600)
    @contextlib.contextmanager
    def connect(self):
        with self.lock:
            db=sqlite3.connect(str(self.file),timeout=3)
            try:
                with db:yield db
            except sqlite3.Error as error:raise Stop('이력 보관에 실패해 해당 업무를 추가하지 않았어요.') from error
            finally:db.close()
    def previous(self,version,score):
        if not all(isinstance(k,str) and len(k)==64 for k in (version,score)):return None
        with self.connect() as db:
            row=db.execute('SELECT key FROM seals WHERE release=?',(version+'-'+score,)).fetchone()
            return row[0] if row else None
    def paper_add(self,record):
        with self.connect() as db:db.execute('INSERT INTO paper(release,body) VALUES(?,?)',(self.release,dump(record)))
    def recover(self,history):
        with self.connect() as db:
            history.paper=[json.loads(x[0])for x in db.execute('SELECT body FROM paper WHERE release=? ORDER BY seq',(self.release,))]
            for body, in db.execute('SELECT body FROM turns WHERE release=? ORDER BY seq',(self.release,)):
                x=json.loads(body);history.add(x['id'],x['task'],x['kind'],x['opened'],date_=x['day'],proof=x['seal'])
                history.entries[-1].update(when=x['at'],seconds=x['seconds'])
    def add(self,x):
        with self.connect() as db:db.execute('INSERT INTO turns(release,body) VALUES(?,?)',(self.release,dump(x)))
    def approve(self,seal,ids):
        with self.connect() as db:db.execute('INSERT OR IGNORE INTO seen VALUES(?,?,?)',(self.release,seal,dump(ids)))
    def cited(self,seal):
        with self.connect() as db:
            pair=db.execute('SELECT citations FROM seen WHERE release=? AND seal=?',(self.release,seal)).fetchone()
            return json.loads(pair[0]) if pair else []


    def condition_sign(self,x):
        return hmac.new(self.condition_key,dump(x).encode(),'sha256').hexdigest()
    def conditions(self,owner,scope):
        with self.connect() as db:
            try:return [json.loads(row[0]) for row in db.execute('SELECT body FROM conditions WHERE owner=? AND scope=? ORDER BY revision',(owner,scope))]
            except (TypeError,ValueError):raise Stop('봉인한 기록을 확인할 수 없어요.')
    def add_condition(self,owner,scope,record):
        with self.connect() as db:
            db.execute('INSERT INTO conditions VALUES(?,?,?,?)',(owner,scope,record['content']['revision'],dump(record)))

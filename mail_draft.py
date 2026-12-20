# GPT-6 Codex · 단일 사용자 실행판의 메일 임시저장 전용
import base64, http.client, json, os, re
from email.message import EmailMessage
from email.policy import SMTP
from access import Rejected

_ACCOUNTS={'gmail':'KIC_GMAIL_DRAFT_TOKEN','outlook':'KIC_OUTLOOK_DRAFT_TOKEN'}

def available():
    return [k for k,v in _ACCOUNTS.items() if os.environ.get(v,'').strip()]

def create(data, public):
    if public or data.get('confirm') is not True:
        raise Rejected(403,'개인 실행판에서 계정을 확인한 뒤 저장하세요.')
    name=data.get('provider')
    if name not in available():
        raise Rejected(403,'메일 계정 연결을 확인하세요.')
    subject,body,to=(data.get(k,'') for k in ('subject','body','to'))
    if (any(type(s)!=str for s in (subject,body,to)) or len(subject)>250 or len(body)>10000
        or not subject.strip() or not body.strip() or re.search(r'[\x00-\x1f\x7f]',subject)
        or (to and (len(to)>254 or not re.fullmatch(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}',to)))):
        raise Rejected(400,'받는 사람과 제목, 본문을 확인하세요.')
    if name=='gmail':
        msg=EmailMessage(policy=SMTP)
        if to:msg['To']=to
        msg['Subject']=subject
        msg.set_content(body)
        payload={'message':{'raw':base64.urlsafe_b64encode(msg.as_bytes()).decode('ascii')}}
        host,path='gmail.googleapis.com','/gmail/v1/users/me/drafts'
    else:
        payload={'subject':subject,'body':{'contentType':'Text','content':body}}
        if to:payload['toRecipients']=[{'emailAddress':{'address':to}}]
        host,path='graph.microsoft.com','/v1.0/me/messages'
    conn=http.client.HTTPSConnection(host,timeout=12)
    try:
        conn.request('POST',path,json.dumps(payload).encode(),{
            'Content-Type':'application/json','Authorization':'Bearer '+os.environ[_ACCOUNTS[name]].strip()})
        r=conn.getresponse()
        if r.status in (401,403):
            raise Rejected(403,'계정 권한 또는 인증 만료 여부를 확인하세요.')
        if r.status in (200,201) and json.loads(r.read(262144)).get('id'):
            return {'saved':True}
    except (OSError,ValueError,http.client.HTTPException,AttributeError):
        pass
    finally:
        conn.close()
    raise Rejected(502,'저장 여부를 확인할 수 없습니다. 다시 시도하기 전에 임시보관함을 확인하세요.')

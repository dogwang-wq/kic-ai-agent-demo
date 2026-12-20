# GPT-6 Codex · 공개 신용계약에서 확인한 원문 행. 검색 결과 첫 행을 심의 자료에 인용하지 않는다.
# Direct citations. Ranges refer to the frozen row order in sources/contracts.json.
from panel import Stop
import re
INDEX={
 'CE':[(9,14),(783,784),(593,598),(1614,1621),(465,469),(1450,1453)],
 'PPL':[(328,328),(527,527),(328,328),(744,744),(394,394),(712,712)],
 'CMS':[(454,454),(723,723),(531,531),(1096,1096),(536,540),(1007,1007)],
 'CW':[(529,532),(1284,1286),(533,536),(3994,3997),(747,765),(2970,2973)],
 'PE':[(565,567),(1464,1466),(570,571),(3605,3613),(778,790),(816,817)],
 'WBI':[(493,493),(931,931),(597,597),(1620,1621),(590,590),(1357,1357)]
}
CONDITIONS=['[$][0-9]','(?:termination|maturity) date','guarant|unsecured|mortgage bond|security interest',
            'due and payable|declare|immediately due|terminate the commitments','change (?:of|in) control','certificate']
GUIDE=['약정 금액과 실행 잔액을 구분하세요.','종료일과 조기 종료·연장 조건을 확인하세요. 차환 실행 여부는 별도 증빙이 필요해요.',
 '보장 범위와 예외를 확인하세요. 정의만으로 담보 설정을 확정할 수 없어요.',
 '기한이익 상실이나 약정 종료의 요건을 확인하세요. 위반 유형별 치유 기한은 해당 조항에서 다시 대조하세요.',
 '지배권 변경의 당사자와 예외를 확인하세요.','제출 기한과 서명권자는 해당 기간의 유효한 계약으로 확인하세요.']
def groups(doc,src,topics,removed):
    out=[]
    for j,(ident,title,_) in enumerate(topics):
        lo,hi=INDEX[doc][j]
        text=' '.join(src['rows'][lo-1:hi])
        if not re.search(CONDITIONS[j],text,re.I) or j==5 and re.search('tax compliance|W-8BEN',text,re.I):
            raise Stop('계약의 조항과 공시 사본이 달라요. 검토 자료 생성을 중단했어요.')
        missing=bool(removed.intersection(range(lo,hi+1)))
        mark=dict(line=lo,end=hi,text=text)
        out.append(dict(id=ident,title=title,count=int(not missing),guide=GUIDE[j],matches=[] if missing else [mark]))
    return out

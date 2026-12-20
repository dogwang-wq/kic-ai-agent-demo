# GPT-6 Codex · 공시 재무약정 판독 기준. 숫자는 인용 문장의 단위와 적용일을 확인한 뒤 비교한다.
import json,re,unicodedata
from decimal import Decimal
from panel import Stop,dump
LABELS={
 'TOTAL':'레버리지','NET':'순레버리지','SECURED':'담보부 레버리지','SECURED_NET':'담보부 순레버리지',
 'FIRST_LIEN':'선순위 담보 레버리지','FIRST_LIEN_NET':'선순위 담보 순레버리지',
 'INTEREST_COVERAGE':'이자보상비율','FIXED_PRE':'보상 전 고정비보상비율','FIXED_POST':'보상 후 고정비보상비율','FIXED_CHARGE':'고정비보상비율','DEBT_SERVICE':'원리금상환비율',
 'CURRENT':'유동비율','QUICK':'당좌비율','LIQUIDITY':'최소 유동성','CASH':'현금 보유액',
 'NET_WORTH':'순자산','DEBT_CAPITAL':'총자본 대비 부채비율','LTV':'담보인정비율',
 'ASSET_COVERAGE':'자산보상비율','ASSET_DEBT':'자산 대비 부채비율','EBITDA':'EBITDA',
 'CAPEX':'자본적 지출','EQUITY':'자기자본','BORROWING_BASE':'차입 한도 잔여액','OTHER':'기타 재무약정'}
LEVERAGE=set(list(LABELS)[:6])
OPS=('LE','GE','LT','GT','NA')
CONDITIONS=('ordinary','conditional','waived','not_tested','unresolved')
UNITS=('x','%','USD','USD_thousand','USD_million','USD_billion','EUR','EUR_million','KRW','KRW_million','KRW_100m','other','NA')
KINDS=('restriction','reporting','incurrence','pricing','exception','expired','future','default','collateral','repayment','adjustment','other')
def array(keys,enums):
    props={k:dict(type='string',**({'enum':list(enums[k])} if k in enums else {})) for k in keys}
    return dict(type='array',items=dict(type='object',properties=props,required=list(keys),additionalProperties=False))
KEYS='facility borrower period basis metric op unit actual cap condition nameRow conditionRow reportedRow limitRow verdict finding'.split()
OTHER='facility kind ref subject'.split()
SCHEMA=array(KEYS,dict(basis=LABELS,op=OPS,unit=UNITS,condition=CONDITIONS,verdict=['independent','supported','contradicted','unresolved']))
TERMS=array(OTHER,dict(kind=KINDS))
PROMPT="""
facilities가 최종 검토의 중심입니다. 첫 쟁점 하나만 쓰면 안 됩니다. 주석, 표·각주, 경영진 설명, 면제 서한과 후속사건 전체에서 재무 유지 약정을 차주×계약×세부 지표×상한/하한별로 각각 한 번씩 남기세요. 같은 실적을 갖는 두 지표도 합치지 마세요. 수치가 없거나 검사 면제·유예·미발동·조건부여도 지표 자체는 남깁니다. 양방향 구간은 하한과 상한으로 분리. 사용자가 하나만 물어도 다른 약정을 누락하지 마세요.
facility=공시의 고유 계약 약칭 그대로(정의된 짧은 명칭 우선, the와 인용부호 제외, 같은 계약은 같은 명칭). nameRow=계약명 행. borrower=실명, 자회사와 모회사 혼동 금지, 회사 본체는 표지의 회사명 그대로. period=당기 말일 YYYY-MM-DD. metric=원문 지표명 그대로. basis: TOTAL/NET/SECURED/SECURED_NET/FIRST_LIEN/FIRST_LIEN_NET은 총/순/담보부/담보부순/선순위담보/선순위순 레버리지. INTEREST_COVERAGE 이자보상(interest expense coverage 포함), FIXED_CHARGE 고정비(보상 전후 쌍은 FIXED_PRE와 FIXED_POST로 각각), DEBT_SERVICE 원리금, CURRENT 유동비율, QUICK 당좌, LIQUIDITY 유동성, CASH 현금, NET_WORTH 순자산, DEBT_CAPITAL 자본 대비 부채, ASSET_DEBT 자산 대비 부채, LTV, ASSET_COVERAGE, EBITDA, CAPEX, EQUITY, BORROWING_BASE 최소 미사용 가능액, OTHER 나머지. 고정비 보상과 이자보상 구별.
op는 충족 조건 LE 이하(최대), GE 이상(최소), LT 미만, GT 초과, NA 불명. actual=당기 보고값, cap=당기 유효한 최저선 또는 상한. 단위 제외 원문 십진수만, 쉼표 제외. reportedRow=actual이 적힌 원문 행 번호, limitRow=cap이 적힌 원문 행 번호. 행 번호는 U로 시작합니다. 예시 actual 4.21, cap 5.00, reportedRow U104, limitRow U98. 행 번호 칸에 수치를 반복하지 마세요. 0은 실적일 수 있습니다. 둘 중 하나가 없으면 다른 하나는 보존하세요. 주석에서 한도, MD&A에서 실적을 따로 찾으세요. respectively 목록은 지표와 실적을 순서대로 연결하세요. 수치의 배수 기호가 없어도 문장에서 해당 지표임이 명시되면 배수로 기재하세요. 금리·기한·기간·배당 한도가 아닙니다. unit은 배수 x, 퍼센트 %(65%는 65), 금액은 원문 통화·규모(백만 달러는 USD_million). 실적 또는 기준이 없어도 지표 단위는 기재합니다. 수치가 없으면 값과 해당 행은 NA. 같은 표에서 보상 전(pre)과 후(post), 이자비용과 고정비마다 별도로 한도를 찾아야 합니다. 각 회사별로 최소 현금, 최소 유동성, EBITDA, 설비투자 한도, 담보 및 자회사 부채 비중, 비율 요건도 모두 조사하세요. 계약에 나온 재무 유지 약정이 단 하나도 없을 때만 빈 목록을 허용합니다. 다른 분기나 산식의 값을 옮기지 마세요. 상한표의 당기 열, 열 머리글, 단위를 확인합니다.
conditionRow=효력·조건의 핵심 행. condition은 지표별로 결정. ordinary=검사 적용(확정된 완화와 개정 포함), waived=당기 검사 면제, not_tested=검사 불요 명시, conditional=발동 조건 미확인, unresolved=당기 적용 불명. 실적만 빠지면 ordinary를 유지합니다. 면제·검사 불요의 cap은 NA. 검사하지 않아도 실제로 보고한 실적이 있다면 actual만 남기세요. 조건이 서로 다른 대출의 산식이 같아 보여도 실적을 가져오지 마세요. 기준일 이후 변경은 당기로 가져오지 마세요. 공시 자체가 당기에 소급 적용된다고 명시하면 적용 근거를 인용합니다. 향후 상환만으로 당기 검사를 제외하지 마세요. 위반 후 면책과 사전 면제 구별. 사용 한도, 추가 차입 요건, 금리 조정과 조건부 예외를 유지 약정으로 오인하지 마세요.
독립 검토는 verdict=independent. 상호 검증은 두 목록을 합치고 원문에서 누락까지 바로잡으세요. 지표별 verdict는 보고값과 약정 기준·방향이 원문 기재와 맞으면 supported(검산 증빙 유무와 별개), 충돌이 남으면 contradicted, 불명이면 unresolved. 상대가 빠뜨렸어도 원문에서 확인한 것은 supported. 첫 의견의 오류를 수정했으면 최종 수정값을 기준으로 supported로 표시하고 바뀐 이유를 finding에 적습니다. 전체 기재값의 대조와 계산표에 의한 검산은 다릅니다. finding=실제 확인한 사실 또는 추가 증빙 한 가지를 한국어 64자 이내로 쓰세요. 승인, 발송, 예측 금지.
수치 기준이 없는 배당 제한, 이자율 가산, 특정 행위를 할 때만 적용되는 조건은 facilities에 중복해서 넣지 않습니다. 같은 항목에서 차주·계약·산식 범위가 명확히 같지 않으면 보고값을 전용하지 마세요. 문서에서 leverage ratio로만 쓰면 TOTAL입니다. 순부채 차감 명시가 없으면 NET이 아닙니다. 고정비보상비율의 보상 전후를 구별한 공시에만 FIXED_PRE와 FIXED_POST를 씁니다. 중복 문단은 근거를 생략하지 말고 관련 문단을 하나씩 연결하세요.\n다른 대출 관련 의무와 적용 범위는 otherTerms에 분리합니다. 여러 제한이 같은 문단에 나열되면 빠짐없이 한 줄에 묶으세요. 차입·배당·투자·매각 제한 restriction, 자료 제출 reporting, 추가 차입 등 행위별 테스트 incurrence, 금리 조정 pricing, 예외 선택 exception, 이전 계약과 종료·상환된 검사는 지표별로 expired, 향후 발효 의무와 이후 기간 변경은 지표와 기준을 적어 future, 위반·치유·면책 default, 담보·보증 collateral, 의무 상환·변경 시 상환 청구·재매입 청구 repayment, 차입 한도나 담보 인정액 변경 adjustment, 기타 other로 구분합니다. facility=관련 계약, ref=원문 행, subject=적용 조건과 의무 또는 예외를 담은 짧은 한국어(64자 이내, 금액이나 기한이 명시되어 있으면 함께 표시). 서로 다른 의무를 빠뜨리지 말고 중복은 한 번만 적으세요. 실행 전제나 금리 결정 요소를 유지 약정에서 제외한 이유가 드러나게 하세요. 일반적 위험이나 문서 외 조항 추정 금지.
inventoryState=listed는 제공 문서의 모든 후보를 대조했을 때, 누락이 있거나 끝까지 확인하지 못했으면 partial. 보고값 일부가 없어도 전 항목을 나열했다면 listed입니다. 실제 준수 확정은 금지합니다. 항목이 없으면 빈 배열입니다."""
def encode(data,schema):
    if not isinstance(data,list):raise Stop('약정 목록이 빠져 검토를 보류했습니다.')
    props=schema['items']['properties']
    normalized=[]
    for item in data:
        if type(item)!=dict or set(item)!=set(props):raise Stop('일부 약정의 검토 항목이 빠졌습니다. 원문과 대조해 주세요.')
        item=item.copy();normalized.append(item)
        for k,v in item.items():
            if type(v)!=str or len(v)>300 or 'enum' in props[k] and v not in props[k]['enum']:raise Stop('약정 수치나 적용 범위를 확인하지 못했습니다.')
            item[k]=v.strip() or 'NA'
    if set(props)==set(KEYS):
        for item in normalized:
            item['reported']=item.pop('reportedRow')
            item['limit']=item.pop('limitRow')
    return dump(normalized)
_PATTERNS={
 'INTEREST_COVERAGE':r'\b(?:cash |net )?interest(?: expense| payment| charges?| cost| service)?[- ](?:coverage|cover)\b|(?:EBITDA\w*|operating income).{0,38}\bto (?:consolidated |cash |net )*interest (?:expense|charges?)\b|이자\s*(?:비용\s*)?(?:보상|상환)\s*(?:비율|배율|률)?|\bICR\b',
 'FIXED_CHARGE':r'\bfixed[- ]charges?[- ](?:coverage|cover)\b|(?:EBIT\w*|income).{0,90}\bto (?:consolidated )?fixed charges|\bFCCR\b|고정비(?:용)?\s*보상',
 'DEBT_SERVICE':r'debt[- ]service[- ](?:ratio|coverage|cover)|\bDSCR\b|원리금\s*상환(?:비율|배율|보상)',
 'CURRENT':r'\bcurrent ratio\b|current assets (?:to|over) (?:consolidated )?current liabilities|유동\s*비율',
 'QUICK':r'\bquick ratio\b|당좌\s*비율',
 'DEBT_CAPITAL':r'(?:debt|indebtedness)[- ](?:to[- ]|as a percentage of )(?:consolidated |total |net )*(?:capital(?:ization)?|equity)\b|부채비율|총자본\s*대비\s*부채',
 'ASSET_DEBT':r'debt secured by .{0,100}% of consolidated net tangible assets|(?:debt|indebtedness)[- ]to[- ](?:consolidated |total |gross |net )*assets?\b|자산\s*대비\s*부채',
 'LTV':r'\bLTV\b|loan[- ]to[- ]value|담보인정비율',
 'ASSET_COVERAGE':r'\b(?:asset|collateral)[- ]coverage\b|자산보상비율',
 'LIQUIDITY':r'\bminimum (?:available |consolidated |unrestricted |daily |average )*liquidity\b|\bliquidity (?:test|covenant|ratio|requirement)|최소\s*유동성',
 'CASH':r'\bminimum (?:unrestricted |consolidated )*cash\b(?! payments? (?:received|for))|최소\s*현금',
 'NET_WORTH':r'\b(?:minimum |maintain (?:a )?|consolidated )(?:consolidated |tangible |adjusted )*net worth|\bnet worth (?:covenant|test|requirement)|최소\s*순자산',
 'CAPEX':r'(?:maximum |limit (?:on )?|limitation on )(?:annual |consolidated )?(?:capital expenditure|capex)|(?:capex|capital expenditures?) (?:covenant|limit|test)|(?:자본적\s*지출|설비투자)\s*한도',
 'EQUITY':r'\bminimum (?:consolidated |stockholders.? |shareholders.? )*equity|최소\s*자기자본',
 'EBITDA':r'\bminimum (?:consolidated |adjusted )*EBITDA\w*\b|최소\s*EBITDA',
 'BORROWING_BASE':r'(?:minimum |maintain (?:a )?)(?:borrowing base |excess |revolver |undrawn )*availability|(?:borrowing base|excess availability) (?:covenant|test|requirement)',
 'LEVERAGE':r'\bleverage (?:ratio|covenant|test|multiple)|\bleverage(?= (?:was|is|of) \d)|(?:debt|indebtedness)[- /]+(?:to[- ]+)?(?:consolidated |adjusted |annualized |net |trailing )*EBITD\w*\b|레버리지|(?:순)?차입금\s*[/대비]+\s*EBITDA'}
PATTERNS={k:re.compile(p,re.I) for k,p in _PATTERNS.items()}
EVENTS={
 'default':r'(?:event(?:s)? of default|cross[- ]default|accelerat(?:ion|ed) .{0,60}debt|grace period|cure period|기한\s*(?:이익|의 이익)|치유\s*기간)',
 'reporting':r'(?:deliver|furnish|provide|submit|file).{0,80}(?:compliance certificate|financial statements|audited accounts|covenant report)|(?:보고서|재무제표|확인서)\s*(?:제출|교부)',
 'collateral':r'(?:secured by .{0,48}(?:lien|pledge)|subsidiaries.{0,32}(?:guarant(?:y|ee)|pledge)|담보\s*제공|지급\s*보증)',
 'restriction':r'(?:negative covenant|restrictions? on .{0,80}(?:investments?|dividend|payment|asset|liens?)|covenants? (?:restricting|limiting)|restric(?:ts?|ting).{0,36}ability to|negative pledge|매각\s*(?:제한|금지)|(?:배당|차입|지급|투자)\s*(?:제한|금지))',
 'repayment':r'(?:mandatory prepayment|obligation .{0,36}repurchase|must be outstanding and not subject to redemption|(?:fundamental change|change (?:in|of) control).{0,360}(?:redeem|repurchas|prepay|offer to purchas)|의무\s*상환|조기\s*상환\s*청구|중대한\s*변경)',
 'pricing':r'(?:applicable (?:interest|margin|spread).{0,150}(?:ratio|leverage)|interest.{0,160}(?:pricing grid|based on .{0,30}ratio)|amendment.{0,68}loans.{0,55}bear interest|가산\s*금리)',
 'adjustment':r'(?:reduced the size of the (?:revolver|revolving|credit)|(?:increase|decrease|reduc)\w*.{0,24}(?:commitments? (?:from|by)|borrowing base)|한도\s*(?:변경|축소|증액|감액))'}
EVENT_RX={k:re.compile(v,re.I) for k,v in EVENTS.items()}
# After the two readings, search for residual legal and reporting language. These
# pointers are independent of model output, and must never be counted as an opinion.
FOLLOWUP_RX={k:re.compile(v,re.I) for k,v in {
 'reporting':r'(?:weekly|monthly|quarterly|annual|periodic|liquidity|financial)\s+(?:liquidity\s+)?reporting (?:covenants?|obligations?|requirements?)|report(?:s|ing) to (?:the )?(?:agent|lenders|trustee)|보고\s*의무|(?:매주|매월|분기별).{0,20}(?:보고|제출)',
 'default':r'breach(?:es)? (?:of|under).{0,70}(?:covenant|loan|credit agreement)|(?:debt|obligations?) (?:is|are|may be|could be) accelerated|cross[- ]acceleration|채무\s*불이행|교차\s*(?:부도|채무불이행)|기한\s*이익\s*(?:의\s*)?상실',
 'exception':r'(?:waived|suspended|deferred) (?:the |all |certain )?(?:financial |quarterly )?(?:maintenance )?(?:covenant|test)|(?:exemption|exception) (?:from|to) (?:the |a )?(?:mandatory|financial|prepayment)|(?:검사|의무|준수|약정)\s*(?:의\s*)?(?:면제|유예)',
 'incurrence':r'(?:no|not|unless|prohibit\w*)\b.{0,45}\bincur (?:any |new |additional )*(?:debt|indebtedness)|(?:신규|추가)\s*(?:차입|차입금|부채).{0,20}(?:요건|조건|한도)',
 'restriction':r'use of (?:borrowings|proceeds).{0,95}(?:shall|limited to|restricted)|(?:shall|may|must) not (?:pay|declare|make|dispose of|transfer|sell|grant|create|make any) (?:any |a )?(?:dividends?|distributions?|lien|assets|investments?|security interest)|(?:담보권|근질권)\s*설정\s*(?:제한|금지)|자금\s*용도\s*제한',
 'collateral':r'(?:grant|create|maintain|perfect) (?:a |an |the )?(?:valid |first[- ]priority |perfected )*(?:security interest|lien)|(?:대출|대여|차입|채무).{0,25}(?:연대보증|근저당권|질권)',
 'repayment':r'(?:required to|shall|must) (?:prepay|redeem|repurchase|offer to (?:redeem|repurchase))|(?:조기\s*상환|중도\s*상환|재매입|상환\s*청구)\s*(?:권|의무|사유)',
 'expired':r'(?:credit agreement|credit facility|loan agreement|indenture).{0,90}(?:paid off|terminated|repaid in full|discharged)|(?:계약|대출|약정)\s*(?:종료|전액\s*상환)'
}.items()}
def audit_obligations(t):
    return distinct(obligations(t)+[k for k,v in FOLLOWUP_RX.items() if v.search(t)])
def audit_scan(rows):
    from scope_checks import PATTERNS as detail_rules
    rows_hit=scan(rows)
    return {k:rows_hit.get(k,[]) for k,t in rows.items() if k in rows_hit or any(v.search(t) for v in FOLLOWUP_RX.values()) or any(v.search(t)for _,_,v in detail_rules)}
def trigger(text,kind):
    for rules in (FOLLOWUP_RX,EVENT_RX):
        if kind in rules and (m:=rules[kind].search(text)):
            return dict(start=m.start(),end=m.end(),text=m[0])
def obligations(t):
    return [k for k,v in EVENT_RX.items() if v.search(t)]
OBLIGATION=re.compile(r'\b(?:mandatory (?:repayment|prepayment)s?|restrict(?:ion|s|ed)? (?:on |the |our |its |[A-Z][\w.’’]+\s+)?(?:ability|payments?|dividends?|distributions?)|negative pledge|cross[- ]acceleration|restrictions? (?:including |on )?(?:share|debt|asset|making|repurchases?)|(?:deliver|submit|provide) .{0,42}(?:statement|certificate)|termination of commitments|permitted lien|limited .{0,28}incur|change (?:in|of) control (?:provisions|event)|maintain .{0,28}(?:insurance|status as)|collateral requirements?|prohibit(?:s|ed)? .{0,50}(?:lien|dividend|debt)|event of default)\b|의무\s*상환|추가\s*담보|담보\s*제공|(?:배당|차입|자산\s*매각|투자|지분\s*양도)\s*(?:제한|금지)|(?:보고서|재무제표|확인서)\s*제출|기한\s*이익\s*상실|변제\s*의무',re.I)
CLAUSE=re.compile(r'\b(?:covenants?|maintenance tests?|financial (?:ratios|tests|restrictions)|credit agreement|default under|waiver|breach of|not in compliance|compliance certificate|cross[- ]default)\b|약정|준수확인서|기한이익|채무불이행|준수\s*의무',re.I)
TEST=re.compile(r'\b(?:maximum|minimum|maintain|require[sd]?|covenants?|compliance|tested|shall|must|may not|limit|prohibit|not (?:more|greater|less|permit)|exceed|waiver|waived|suspended|at least)\b|약정|상한|하한|최소|최대|이상|이하|미만|초과|유지|면제|한도',re.I)
SIDE=re.compile(r'interest (?:rate|spread|margin)|applicable (?:rate|margin)|pricing grid|permitted (?:acquisition|investment)|incremental (?:loan|debt)|incur (?:any )?additional (?:indebtedness|debt)|가산금리|추가 차입|배당 제한',re.I)
def hits(text):return {k for k,p in PATTERNS.items() if p.search(text)}
def scan(rows):
    return {k:sorted(found) for k,t in rows.items() if (found:=hits(t)) or CLAUSE.search(t) or OBLIGATION.search(t) or obligations(t)}
def index(rows):
    return ', '.join(k+(' '+'+'.join(v) if v else '') for k,v in scan(rows).items())
def canon(v):
    return ' '.join(re.findall('[a-z0-9가-힣]+',unicodedata.normalize('NFKC',v).lower())).removeprefix('the ')
def family(basis):return 'LEVERAGE' if basis in LEVERAGE else 'FIXED_CHARGE' if basis in ('FIXED_PRE','FIXED_POST') else basis
def lower(item):return item.get('op') in ('GE','GT')
def precise(value):
    return Decimal(value) if isinstance(value,str) and re.fullmatch(r'-?\d{1,16}(?:\.\d{1,8})?',value) else None
def distinct(arr):return list(dict.fromkeys(arr))
def related(item):return [item[k] for k in ('reported','limit','conditionRow','nameRow') if item.get(k) not in (None,'NA','')]
def clean(s):return re.sub(r'[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]',' ',s).strip()


RATIO=re.compile(r'(?<![\d.,+\-−/])(-?\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:[x×]\b|배|times\b|(?:to\s*|:\s*|대\s*)1(?:\.0+)?(?!\d|\.\d))',re.I)
PERCENT=re.compile(r'(?<![\d.,+\-−])(-?\d+(?:\.\d+)?)\s*(?:%|percent\b)',re.I)
BOUND=re.compile(r'\b(?:max(?:imum)?|min(?:imum)?|not (?:be |permitted to be )?(?:more|greater|higher|less|lower) than|not (?:to )?exceed|not (?:fall |be )?below|not (?:rise |be )?above|at (?:least|most)|no (?:less|more|greater) than|shall not exceed|less than or equal to|greater than or equal to|greater than|less than|above|below|exceed|floor|ceiling)\b|[<>]=?|[≤≥]|최소|최대|최저|최고|상한|하한|이상|이하|미만|초과',re.I)
def direction(s):
    s=s.lower()
    if s=='less than or equal to':return 'LE'
    if s in ('greater than or equal to','not fall below','not below','not be below','최저'):return 'GE'
    if s in ('>','greater than','above','초과','exceed'):return 'GT'
    if s in ('<','less than','below','미만'):return 'LT'
    return 'GE' if re.search(r'least|less|lower|min|floor|[>≥]|이상|하한|최소',s) else 'LE'
def pattern(unit):
    if unit=='x':return RATIO
    if unit=='%':return PERCENT
    if unit not in UNITS or unit in ('other','NA'):return None
    code,_,scale=unit.partition('_')
    prefix={'USD':r'(?:US\s*\$|\$|USD\s*)','EUR':r'(?:€|EUR\s*)','KRW':r'(?:₩|KRW\s*)'}[code]
    suffix={'':r'(?!\s*(?:million|thousand|billion|mm?\b|bn\b|k\b|[배%x]))','million':r'(?:million\b|mm\b|백만\s*원)','thousand':r'(?:thousand\b|천\s*원)','billion':r'(?:billion\b)','100m':r'억\s*원'}[scale]
    prefix='(?:'+prefix+')?' if code=='KRW' and scale else prefix
    return re.compile(prefix+r'\s*(-?\d+(?:,\d{3})*(?:\.\d+)?)(?![\d]|\.\d)'+(r'\s*' if scale else '')+suffix,re.I)

def spans(text):
    found=[]
    for key,rx in PATTERNS.items():
        for m in rx.finditer(text):
            kind=key
            if key=='FIXED_CHARGE':
                pre=text[max(0,m.start()-42):m.start()].lower()
                if re.search(r'pre[- ]compensation\s*$',pre):kind='FIXED_PRE'
                if re.search(r'post[- ]compensation\s*$',pre):kind='FIXED_POST'
            if key=='LEVERAGE':
                pre=text[max(0,m.start()-56):m.start()].lower()
                pre=re.split(r'[,;]|\band\b|\b(?:or|ratio|the|is|of)\b',pre)[-1]
                kind=('FIRST_LIEN' if re.search('first[- ]lien|선순위',pre) else 'SECURED' if re.search(r'\bsecured\b|담보부',pre) else 'TOTAL')
                if re.search(r'\bnet\b|순\s*$',pre) or m[0].startswith('순'):kind=(kind+'_' if kind!='TOTAL' else '')+'NET'
            found.append((m.start(),m.end(),kind))
    return sorted(found)
def sentences(text):return re.split(r'(?<!\bU\.S)(?<!\bInc)(?<!\bLtd)(?<!\bCo)(?<!(?i:\bJan|\bFeb|\bMar|\bApr|\bMay|\bJun|\bJul|\bAug|\bSep|\bOct|\bNov|\bDec))(?<!(?i:\bSept))\.(?:\s+|$)|[;\n]',text)
def contemporaneous(line,match,day,actual,pattern_):
    import datetime,periods
    try:cut=datetime.date.fromisoformat(day)
    except ValueError:return False
    dates=list(periods.dates(line))
    for m in re.finditer(r'(?<!\d)(20\d{2})\s*(?:년\s*|[-/.])(\d\d?)\s*(?:월\s*|[-/.])(\d\d?)(?:일)?(?!\d)',line):
        try:dates.append((m,datetime.date(*map(int,m.groups()))))
        except ValueError:return False
    if actual:
        # Reject calendar or fiscal labels that qualify the figure even when the date
        # is after the number. A date in a facility name is not a reporting period.
        ambiguous=r'\b(?:for|in|during|as of|of|through|ended|ending)\s+(?:the\s+)?(?:fiscal\s+|calendar\s+)?(?:year\s+|FY\s*)?(20\d{2})\b(?!\s+(?:credit|facility|loan|notes?|agreement|indenture|amendment|term|revolver))|\b(?:fiscal\s+(?:year\s+)?|FY\s*)(20\d{2})\b|(?<!\d)(20\d{2})\s*(?:년(?:도)?|회계연도)'
        for m in re.finditer(ambiguous,line,re.I):
            if any(a.start()<=m.start() and a.end()>=m.end() for a,d in dates):continue
            if int(next(g for g in m.groups() if g))!=cut.year:return False
        if not dates and re.search(r'\b(?:prior|previous|preceding|last)\s+(?:(?:fiscal|calendar)\s+)?(?:quarter|year)\b|전년\s*동기|직전\s*분기|전\s*회계연도',line,re.I):return False
        # Months without a day must still belong to the period being tested.
        for m in re.finditer(r'\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s*,?\s+(20\d{2})\b',line,re.I):
            if (int(m[2]),datetime.datetime.strptime(m[1][:3],'%b').month)!=(cut.year,cut.month):return False
        for m in re.finditer(r'(?<!\d)(20\d{2})\s*(?:년\s*|[-/.])(\d\d?)\s*(?:월|(?!\d))',line):
            if not any(a.start()<=m.start() and a.end()>=m.end() for a,d in dates) and (int(m[1]),int(m[2]))!=(cut.year,cut.month):return False
        for m in re.finditer(r'\bQ([1-4])\s*[- /]?\s*(20\d{2})\b|(20\d{2})\s*(?:년\s*)?(?:Q|제)?([1-4])\s*(?:분기|\b)',line,re.I):
            if not any(a.start()<=m.start() and a.end()>=m.end() for a,d in dates):
                q,y=int(m[1] or m[4]),int(m[2] or m[3])
                if (y,q)!=(cut.year,(cut.month-1)//3+1):return False
        if not dates and any(int(y)!=cut.year for y in re.findall(r'(?:\bas of\b|\bfor\b|\bFY|기준)\s*(20\d{2})\b',line,re.I)):return False
    if not actual:
        # A numbered list can mention loan maturity in a different clause before the operative covenant.
        dates=[(m,d) for m,d in dates if not (m.end()<match.start() and re.search(r'matures? (?:on|in)\s*$',line[:m.start()],re.I)
                    and re.search(r'\([ivx]+\).{0,55}(?:maximum|minimum)',line[m.end():match.start()],re.I))]
    dates.sort(key=lambda x:x[0].start())
    if not dates:return True
    approx=bool(re.search('on or (?:about|around)',line,re.I))
    close=lambda d:d==cut or approx and abs((cut-d).days)<=6
    vals=list(pattern_.finditer(line))
    nxt=next((v.start() for v in vals if v.start()>=match.end()),len(line))
    after=line[match.end():nxt]
    between=[d for m,d in dates if match.end()<=m.start()<nxt]
    previous=[d for m,d in dates if m.end()<=match.start()]
    if actual:
        if not any(close(d) for _,d in dates):return False
        if len(dates)==len(vals)>1 and re.search('respectively',line,re.I) and len(set(d for _,d in dates))>1:
            return close(dates[next(i for i,a in enumerate(vals) if a.start()==match.start())][1])
        if previous and not close(previous[-1]) and not any(close(d) for d in between):return False
        return True
    if re.search('thereafter',after,re.I) and previous and not between:return previous[-1]<cut and not re.search(r'would have|would revert',line,re.I)
    if between:
        if re.search(r'^\s*(?:until|through)\b',after,re.I):return cut<=between[0] and (not previous or cut>previous[-1])
        if len(between)>=2 and re.search(r'\b(?:through|until|to|ending on)\b',after,re.I):return between[0]<=cut<=between[-1] or any(close(d) for d in between)
        if re.search(r'\b(?:beginning|starting|commencing|thereafter|and each fiscal quarter thereafter)\b',after,re.I):return cut>=between[0] or close(between[0])
        if re.search(r'\b(?:at|for|as of|ending|on|effective)\b',after,re.I):return any(close(d) for d in between)
    if previous and not between:
        if re.search(r'(?:until|through)\s+[^,]{0,25}\d',line[:match.start()],re.I):return cut<=previous[-1]
        if previous[-1]>cut and not close(previous[-1]):return False
        if re.search(r'(?:as of|quarter (?:ended|ending))\b',line[:match.start()],re.I) and not close(previous[-1]):return False
    return True

BARE=re.compile(r'(?<![\d.,+\-−/$])(-?\d{1,4}\.\d{1,6})(?!\d|[x×]|\s*(?:%|:|to 1|million|billion|dollars|bp|basis points))',re.I)
def printed(rows,item,actual):
    val=precise(item['actual' if actual else 'cap']);rid=item['reported' if actual else 'limit']
    rx=pattern(item['unit'])
    if rid not in rows or val is None or not rx:return None
    kind=item['basis'];text=rows[rid]
    for s in sentences(text):
        metrics=spans(s)
        if not metrics and actual and kind=='LIQUIDITY' and {z[2] for z in spans(text)}=={kind}:
            hits=re.finditer(r'\b(?:available |unrestricted |consolidated )?liquidity (?:was|is|totaled|amounted to)\b|(?:보고|기준일|가용)\s*유동성',s,re.I)
            metrics=[(hit.start(),hit.end(),kind) for hit in hits]
        rx=pattern(item['unit'])
        if rx==RATIO and not RATIO.search(s) and metrics and not re.search(r'[$€%]|million|thousand|billion|percent|interest rate',s,re.I):
            rx=BARE
        values=list(rx.finditer(s))
        for i,m in enumerate(values):
            if precise(m[1].replace(',',''))!=val or not contemporaneous(s,m,item['period'],actual,rx):continue
            prefix=s[:m.start()];tail=s[m.end():]
            before=[v for v in metrics if v[0]<m.start()]
            seq=bool(re.search('respectively|각각',s,re.I)) and len(metrics)==len(values)>1
            pos=metrics[i] if seq else before[-1] if before else metrics[0] if metrics else None
            if pos is not None and pos[2]!=kind:
                if not (actual and kind=='FIXED_PRE' and pos[2]=='FIXED_POST' and re.search(r'both (?:the )?pre-compensation and post-compensation',s,re.I)):continue
            if not pos:
                if not re.fullmatch('[UE][1-9][0-9]*',rid):continue
                head=' '.join(rows.get(rid[0]+str(j),'') for j in range(max(1,int(rid[1:])-2),int(rid[1:])))
                if not (set(v[2] for v in spans(head))=={kind} and ('|' in s or (not actual and re.search(r'for the fiscal quarter|ending|through',s,re.I))) and len(values)==1 and
                        (re.search(r'\b(actual|reported)\b|실적|보고',s,re.I) if actual else BOUND.search(s+' '+head))):continue
                prefix=head+' '+prefix
            if not seq and pos and pos[0]>m.end() and not BOUND.search(prefix) and actual:continue
            section=prefix
            if pos is not None and not seq:
                prev=[v for v in metrics if v[1]<=pos[0] and v[2]!=pos[2]]
                section=prefix[prev[-1][1] if prev else 0:]
                if prev:
                    part=re.split(r'\band\b|\bor\b|[,|]',section,flags=re.I)[-1]
                    if BOUND.search(part):section=part
            sign=[m for m in BOUND.finditer(section) if not (m[0].lower() in ('below','above') and re.search(r'(?:as set forth|discussed|shown|table|described|listed)\s*$',section[:m.start()],re.I))]
            postfix=re.match(r'\s*(이상|이하|초과|미만|[<>]=?|[≤≥])',tail)
            op=direction(postfix[1]) if postfix else direction(sign[-1][0]) if sign else ''
            if re.match(r'\s*(?:을|를)?\s*초과(?:하여서는|해서는|하지|할 수 없|금지|불가)',tail):op='LE';postfix=True
            if re.match(r'\s*(?:을|를)?\s*(?:하회(?:하여서는|해서는|하지|할 수 없|금지|불가)|미만(?:이어서는|일 수 없))',tail):op='GE';postfix=True
            if re.search(r'(?:not permit|not allow).{1,120}(?:to be greater than|to exceed)\s*$',section,re.I):op='LE'
            if re.search(r'(?:not permit|not allow).{1,120}(?:to be less than|to fall below)\s*$',section,re.I):op='GE'
            if actual:
                if postfix or re.search(r'\b(?:prior|previously|forecast|illustrativ\w*|target|hypothetical|pro forma|would be|projected|proposed|possible|expected to|could|may elect|may increase)\b|예시|가정|전기|직전|전년|계획|전망|예상',section,re.I):continue
                cue=re.search(r'\b(?:actual|reported|calculated|was|were|stood at|amounted to|resulted in|is|are)\b|실적|실제|공시|보고|산출|기재|당기|현재',section,re.I)
                if op and not re.search(r'(?:actual|reported|실적|보고|공시)',section[sign[-1].end():] if sign else '',re.I) and not re.search(r'(?:actual|reported) (?:maximum|minimum) .{0,120}(?:was|is|were|are)\s*$',section,re.I):continue
                if not cue:continue
            else:
                if re.search(r'would have|may elect|may increase|prior to|previously|proposed|prior quarter|선택 시|직전|전년|후속 개정',prefix,re.I):continue
                if re.search(r'(?:increas|decreas|rais|reduc)\w* from\s*$',prefix,re.I):continue
                if re.search(r'not permit .{0,140}to exceed\s*$',section,re.I):op='LE'
                if re.search(r'(?:actual|reported) (?:maximum|minimum) .{0,120}(?:was|is|were|are)\s*$',section,re.I):continue
                if op!=item['op']:continue
                if re.search(r'(?:\bactual\b|reported (?:value|ratio)|실적|공시\s*비율|보고\s*비율)',section[sign[-1].end():] if sign else section,re.I) and not postfix:continue
            return dict(row=rid,text=m[0].strip(),start=text.find(s)+m.start(),end=text.find(s)+m.end())
    return None

def assess(item,rows):
    """Compute only for same-unit pairs. Strict bounds fail at equality."""
    values=[precise(item[k]) for k in ('actual','cap')]
    if None in values or item['op'] not in OPS[:-1]:return None
    actual,bound=values
    gap=actual-bound if lower(item) else bound-actual
    state='shortfall' if gap<0 and lower(item) else 'excess' if gap<0 else ('strict' if item['op'] in ('LT','GT') else 'edge') if gap==0 else 'room'
    return dict(margin=format(gap,'f'),state=state)

def phase_schema(cross):
    """Only a first reading may carry the 'independent' vote."""
    return array(KEYS,dict(basis=LABELS,op=OPS,unit=UNITS,condition=CONDITIONS,
        verdict=('supported','unresolved','contradicted') if cross else ('independent',)))

def calendars(rows,day):
    """Index only explicitly dated, ordered, consecutive bands in a single source sentence.
    Dates describe this clause, not whether it applies to the borrower or overrides an amendment.
    """
    import datetime,periods
    try:cut=datetime.date.fromisoformat(day)
    except (TypeError,ValueError):return []
    output=[]
    for ref,text in rows.items():
        if not re.search(r'\bthereafter\b',text,re.I):continue
        for sentence in sentences(text):
            if not re.search(r'\bthereafter\b',sentence,re.I):continue
            if re.search(r'could|may elect|(?:if|unless|would|option|waived|proposed|illustration|subject to|at the election)\b',sentence,re.I):continue
            types=spans(sentence);values=list(RATIO.finditer(sentence));ds=list(periods.dates(sentence))
            if len(types)!=1 or len(values)<2 or len(ds)!=len(values)-1 or types[0][0]>=values[0].start():continue
            if any(d[1]>=e[1] for d,e in zip(ds,ds[1:])):continue
            if not re.fullmatch(r'\s*thereafter\s*',sentence[values[-1].end():],re.I):continue
            flags=list(BOUND.finditer(sentence[:values[0].start()]))
            if len(flags)!=1:continue
            op=direction(flags[0][0])
            if op not in ('GE','LE'):continue
            dates=[];bands=[];valid=True
            for i,(m,v) in enumerate(zip(values,values[1:])):
                point,d=ds[i]
                if not (m.end()<point.start()<point.end()<v.start() and
                        re.fullmatch(r'\s*(?:until|through)\s*',sentence[m.end():point.start()],re.I) and
                        re.fullmatch(r'[\s,]*(?:and\s*)?',sentence[point.end():v.start()],re.I)):
                    valid=False;break
                dates.append(d);bands.append(dict(value=m[1],until=d.isoformat(),text=m[0].strip()))
            if not valid or cut<=dates[0]:continue # No explicit lower boundary for the first band.
            bands.append(dict(value=values[-1][1],until=None,text=values[-1][0].strip()))
            i=sum(int(d<cut) for d in dates)
            output.append(dict(row=ref,basis=types[0][2],op=op,bands=bands,index=i,after=bands[i-1]['until'],until=bands[i]['until'],value=bands[i]['value'],text=bands[i]['text']))
    return output

def cross_index(rows,day,peer):
    """Factual checks for the second pass only. No reviewer answer is replaced."""
    lines=[];items={}
    for s in calendars(rows,day):
        desc=LABELS[s['basis']]+' '+('하한' if s['op']=='GE' else '상한')
        lines.append(f"{s['row']} {desc} · {s['after']} 다음 날부터 "+(s['until']+'까지' if s['until'] else '이후(thereafter)')+
                     f" · 이 조항의 {day} 해당 구간 {s['text']}. 후속 개정의 첫 적용 분기와 대조할 것.")
    for role,a in peer.items():
        for x in json.loads(a['facilities']):
            ref=x['limit']
            key=(canon(x['facility']),canon(x['borrower']),x['basis'],x['op'])
            items.setdefault(key,[]).extend(k for k in related(x) if k in rows)
            if ref not in rows or x['unit']!='x' or x['condition']!='ordinary' or precise(x['cap']) is None:continue
            if not printed(rows,x,False):
                lines.append(f"{role} {ref} {LABELS[x['basis']]} · 먼저 답한 수치의 적용일·방향 또는 인용 행이 일치하지 않음. 수치가 적힌 원문에서 다시 확인할 것.")
    # A missing value, a waived test or a disputed continuation is still an item in the inventory.
    if items:
        lines.append('첫 검토의 합집합입니다. 각 계약과 지표를 원문에서 빠짐없이 대조하세요. 당기 지속 여부가 불확실하면 항목을 지우지 말고 unresolved로 남기세요. 명시적으로 종료되었거나 행위·금리 조건에만 해당하면 otherTerms에 사유를 남기세요. 두 사람이 함께 놓친 조건도 원문에서 찾으세요.')
        for (facility,borrower,kind,op),refs in items.items():
            lines.append(dump([facility,borrower,kind,op,distinct(refs)]))
    if not lines:return ''
    return '\n기간·인용 재대조용 색인입니다. 원문과 차주, 발효 여부를 직접 확인하고 틀리면 수정하세요. 다른 기간 수치, 발효 전 개정, 예외 선택값은 당기 기본값에서 제외하세요.\n'+'\n'.join(distinct(lines))[:5000]


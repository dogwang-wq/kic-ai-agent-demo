# GPT-6 Codex · 같은 오독이 두 의견에 함께 남을 때, 문서 전체와 충돌하는 비교를 중단한다.
import re,datetime
from contract_terms import canon,distinct,precise,pattern,printed,sentences,spans,calendars,related,clean
from decimal import Decimal,InvalidOperation
JOINT=re.compile(r'\bco[- ]?borrowers?\b|\bas (?:the )?borrowers\b|collectively,? (?:the )?[“"]borrowers?[”"]|공동\s*차주',re.I)
NO_TEST=re.compile(r'do(?:es)? not require (?:\w+ ){0,4}(?:to )?(?:test|comply|maintain)|(?:has |have |had )?no (?:financial |maintenance )?(?:test|covenant)(?: requirements?)? (?:for|on|in effect|applicable)|no (?:testing|test|compliance) (?:requirement |is |was )?(?:applied|required|applicable)|not (?:be |being )?(?:tested|required to (?:test|comply|maintain|satisfy))|not (?:subject to|in effect for).{0,48}(?:test|quarter|period)|(?:test|compliance|testing).{0,95}(?:not required|not applicable|suspended)|shall not (?:be required to )?test|(?:검사|준수|산정)\s*(?:할\s*)?(?:의무가?\s*)?(?:불요|불필요|제외|없)|검사.{0,45}유예',re.I)
WAIVER=re.compile(r'\b(?:waive[ds]?|waivers?|waiving|suspension of|suspended)\b|(?:준수|약정|의무|적용|검사|테스트|측정).{0,48}(?:면제|유예|중단)|면제서',re.I)
CHANGE=re.compile(r'\b(?:amend(?:ed|ment|ments)?|modifi(?:ed|cation)|supersed\w*|chang(?:ed|es)|increas(?:e[ds]?|ing)|decreas(?:e[ds]?|ing)|raised|reduc(?:ed|tion)|reset|adjusted|revised|lowered|replaced|now requires?)\b|개정|변경|상향|하향|조정(?:됐다|되었|한|된)|정정',re.I)
TERM=re.compile(r'\b(?:maintain|shall|must|minimum|maximum|not less|not greater|requires?)\b|최저|최소|최대|이상|이하|초과|미만|하한|상한',re.I)
NAMED=re.compile(r'\b(?:(?:[A-Z0-9][\w.‘’&/-]*) ){1,7}(?:Facility|Credit Agreement|Loan Agreement|Revolver|Indenture|Notes)\b|[\w가-힣]{1,24}\s*(?:대출약정|여신계약|대출계약)')
ENTITY=r"[\w.\-’&]+(?:\s+[\w.\-’&]+){0,7}?\s+(?:LLC|L\.?P\.?|Corp(?:oration)?\.?|Inc(?:orporated)?\.?|Limited|Ltd\.?|plc|GmbH|N\.V\.?|AG|Co\. Ltd\.?)"
PRINCIPAL=re.compile(r'(?:^|[;:.]\s+)(?:the\s+)?('+ENTITY+r')\s+(?:is|was|shall be|remains|became)\s+(?:the |a )?(?:sole |only )?borrower\b',re.I)
QUALIFIED=re.compile(r'\b(?:ratio|coverage|leverage|liquidity|net worth|EBITDA)\s+(?:for|of|reported by)\s+(?:the )?('+ENTITY+r')(?=\s|$|[.,;])',re.I)
POSSESSIVE=re.compile(r"(?:^|,\s+|\bfor\s+)("+ENTITY+r")[’']s\s+(?:actual |reported |consolidated )?(?:total |net |secured |first[- ]lien |interest |fixed[- ]charge |debt )*(?:leverage|coverage|liquidity|current ratio)",re.I)
SCOPE=re.compile(r'\b(?:covenants?|compliance|financial tests?|ratio|requirement|agreement|loan|borrower|guarantor|waiv\w*)\b|약정|대출|차주|검사|이자보상|유동성|면제',re.I)
def reference(kind,ref,reason,text,start,end):
    return dict(kind=kind,ref=ref,reason=reason,start=start,end=end,text=text[start:end])
def whole(needle,source):
    if not needle or needle=='na':return False
    material=' '+canon(source)+' '
    if (' '+needle+' ') in material:return True
    # A Korean particle may directly follow an English loan name or alias.
    return bool(re.search('[가-힣]',material) and re.search(' '+re.escape(needle)+r'(?:의|이|가|은|는|을|를|과|와|에서|에|에만|에선|에서는|만|으로|로|도|부터|까지) ',material))
# Compare each proposed number with adverse and corrective statements elsewhere in the document.
# A later notification date is not the period to which relief or a restatement applies.
REVISED=re.compile(r'\b(?:correct(?:ed|ion|s|ing)|restat(?:ed|ement|es|ing)|misstat(?:ed|ement)|erroneous(?:ly)?|should (?:have )?be(?:en)?|should read|errat(?:a|um)|as (?:restated|corrected|revised)|in error|instead of|rather than|supersedes?|replac(?:es|ing|ed)|actual .{0,80}revised)\b|정정|오류\s*수정|재작성|기재\s*오류|잘못\s*(?:기재|계산)|수정\s*(?:보고|공시|실적)|종전.{0,40}(?:대체|변경)',re.I)
ADVERSE=re.compile(r"\b(?:in (?:technical |material )?(?:breach|violation|default)(?: of| under)?|breach(?:ed|es)? (?:of )?(?:our |the |its |any |this )?(?:minimum|maximum|.{0,60}covenant)|non[- ]?complian(?:t|ce)|not (?:in )?(?:full |material )?complian(?:t|ce)|fail(?:ed|ure)? to (?:maintain|satisfy|comply|meet|observe|pay)|(?:did|does|do|could|was|were|has|have) not (?:maintain|satisfy|comply|meet|met|observe|pay|satisfied|complying|in compliance)|(?:has |have )?violated|violations? of|default(?:ed)? (?:on|under)|(?:below|exceeded) (?:the |its )?(?:required|permitted|applicable|allowed) (?:minimum|maximum|ratio|threshold|level|limit)|(?:notice|event) of default|(?:failed|missed) (?:the |its |our )?(?:minimum |maximum )?(?:(?:interest |fixed.charge |debt.service )?coverage |leverage |ratio |financial |covenant )*(?:test|requirement|covenant))\b|(?:약정|기준|의무).{0,35}(?:위반|미달|밑돌|하회|초과했|초과하였|초과했다|미충족|미준수|불충족|불이행|준수하지 못|충족하지 못)|기한\s*이익\s*상실|기한의\s*이익을?\s*상실|위반\s*통지|채무불이행이 발생",re.I)
CONTINGENT=re.compile(r'''\b(?:springing (?:financial |maintenance )?covenant|(?:only (?:appl(?:y|ies)|tested|effective|required|in effect)|(?:appl(?:y|ies)|triggered|effective|in effect|required|tested|measured|applicable|calculated|enforced)(?: (?:at (?:the )?quarter[- ]end|quarterly|annually|at such time))? only) (?:if|when|to the extent|in the event|during|upon|on|after|for)|(?:tested|effective|applies|applicable|triggered|required to maintain).{0,36}\b(?:if|when|upon|provided that|so long as|unless)\b.{0,120}\b(?:drawn|usage|utili[sz]ation|amount|outstanding|availability|threshold|exceed\w*|loans)|(?:test(?:ing)?|compliance|applicability) .{0,70}(?:is|was) (?:conditional|contingent|dependent|subject to)|if (?:more|less) than [\d.]+\s*%.{0,68}(?:drawn|outstanding|utili[sz]ed)|(?:only if|only when|if|after|when|so long as|unless|upon).{0,90}\b(?:amounts? (?:drawn|outstanding)|loan balances?|usage|drawdowns?|availability|utili[sz]ation|borrowings?|revolving loans?|letters of credit)\b.{0,65}(?:exceed\w*|less than|greater than|below|above|at least|more than|reaches?)|(?:only if|only when) (?:there (?:is|are)|any|the) .{0,60}outstanding)\b|(?:경우|때|기간)에?만\s*.{0,28}(?:적용|산정|계산|검사|준수|유지)|(?:인출|사용|가용|잔액).{0,33}(?:이상|초과|미만|이하).{0,24}(?:경우|때|시)\s*(?:적용|검사|준수)|발동\s*조건|(?:검사|적용)\s*조건부''',re.I)
DISPUTED=re.compile(r'\b(?:disputes?|disputed|disputing|contests?|contested|rejects?|rejected|challeng(?:e[ds]?|ing)|disagrees? with|object(?:ed|s)? to|withdrawn|withdrew|revoked|rescinded|unreliable|cannot (?:be |rely)|no longer (?:be )?relied (?:on|upon)|(?:reported|calculated|stated) in error|misstat(?:ed|ement)|erroneous(?:ly)?|(?:report|calculation|amount|ratio|figure|value) (?:is|was|remains) (?:incorrect|inaccurate|under review))\b|(?:이의\s*제기|이의를?\s*제기|산출\s*오류|철회|취소|정확하지 않|오류가 있|신뢰할 수 없|기재\s*오류)',re.I)
def dispute_hit(s):
    for m in DISPUTED.finditer(s):
        if re.search(r'(?:no |not |never |without |could |may |might |if (?:it |the lender )?)$',s[:m.start()],re.I):continue
        if not re.search(r'(?:covenants?|ratios?|compliance certificates?|reported (?:amount|value)|leverage|interest coverage|liquidity|adjusted EBITDA|약정|비율|확인서|약정서|산출표|검사)',s,re.I):continue
        if re.search(r'\b(?:litigation|tax (?:dispute|appeal)|legal proceedings|trademark|product liability)\b',s,re.I):continue
        return m
REPORTED=re.compile(r'\b(?:as of|at (?:the end of )?(?:the |year|quarter)|our (?:consolidated |total |net |secured )*(?:ratio|leverage)|actual|reported|achieved|calculated|was (?:equal to )?[\d$]|stood at|amounted to|at quarter[- ]end)\b|보고\s*(?:값|비율|수치)|실적|측정값|공시\s*(?:비율|수치)|기준일\s*현재',re.I)
ACTOR=re.compile(r"(?:^|[,;:]\s+|\b(?:while|whereas|and|for|by)\s+)(?:the\s+)?("+ENTITY+r")\s+(?:(?:also|has|had|did|actually|previously|separately|itself) )*(?:report(?:ed|s)|record(?:ed|s)|disclos(?:ed|es)|achiev(?:ed|es)|calculat(?:ed|es)|post(?:ed|s)|maintain(?:ed|s)|show(?:ed|s)|had|has)\b",re.I)
BY_PARTY=re.compile(r'\b(?:was |as )?(?:reported|achieved|recorded|calculated|disclosed|posted|maintained) by (?:the )?('+ENTITY+r')(?=\s|$|[,;.])',re.I)
KOREAN_ACTOR=re.compile(r'(?:^|[,;:]\s*|\s)((?:주식회사|유한회사|㈜)\s*[가-힣\w&]+|[\w-]{2,16}(?:주식회사|유한회사|법인|홀딩스|㈜))(?:의|은|는|이|가)\s*(?:공시한 |보고한 |당기 |실제 )?(?:이자|총부채|레버리지|영업|유동성|약정|보고)')
# Short negative or hypothetical clauses do not establish a current breach.
CONDITIONAL_RISK=re.compile(r"\b(?:if (?:we |it |the company |a |any |there )?|unless |would |may |might |could (?:cause|occur|result|lead|happen|trigger|constitute|be)|risk of |possibility of |potential |possible |to avoid |prevent |without (?:a |an )?|not (?:currently )?(?:in )?(?:a |an )?|no (?:such |event of |current |existing |outstanding |actual |material )*|not aware of (?:any )?)$",re.I)
NO_BREACH=re.compile(r"(?:no|not|never|without|hasn't|have not|did not|not aware of any|no (?:current|existing)) (?:been |in |any |a |an |event of |outstanding |continuing |material |covenant |financial |such |technical |default or )*(?:breach|default|event of default|violation|non[- ]?compliance|violated|failed|failure)|(?:약정|의무).{0,30}위반(?:하지 않|한 사실이 없|은 없|이 없|이 발생하지 않)|위반.{0,16}(?:경우|가능성)|준수하지 못할 (?:수|경우)",re.I)
QUARTER=re.compile(r'\b(first|second|third|fourth|1st|2nd|3rd|4th) (?:fiscal )?quarter (?:of |ended in )?(?:fiscal (?:year )?|FY\s*)?(20\d\d)\b|\bQ([1-4])(?:\s+of)?[ -]*(20\d\d)\b|(?<!\d)(20\d\d)(?:년\s*제?\s*|\s*[-/]?\s*Q)([1-4])(?:분기|\b)',re.I)
def applicable_quarter(s,cut):
    periods=[]
    for m in QUARTER.finditer(s):
        q=m[1] or m[3] or m[6]
        num=('first','second','third','fourth').index(q.lower())+1 if q.lower() in ('first','second','third','fourth') else int(q[0])
        periods.append((int(m[2] or m[4] or m[5]),num))
    if not periods:return None
    return (cut.year,(cut.month-1)//3+1)in periods
def breach_hit(s):
    for hit in ADVERSE.finditer(s):
        head=s[:hit.start()]
        tail=s[hit.end():hit.end()+150]
        # An acquisition restriction, an accounting criterion, or an example of a future
        # default does not state that a maintenance test has been failed on this date.
        if re.match(r' (?:the )?(?:criteria for (?:recognition|presentation|classification|reporting)|accounting criteria|definition of)',tail,re.I):continue
        if re.search(r'\b(?:where|unless|if|whenever|in the event(?: that)?|should) [\w ’.-]{0,47}$',head,re.I):continue
        if re.search(r'\b(?:project(?:ed|s)?|forecasts?|forecasting|forecasted|expect(?:s|ed|ing)?|anticipate[ds]?|avoid(?:ing)?|potential for|risk of|possibility of|shall be (?:considered|deemed)|could (?:constitute|result in|trigger)|would (?:constitute|cause|trigger|result in)) (?:an? |the |its |any |such |future |possible |continued |potential |material |financial )*$',head,re.I):continue
        if re.search(r'^(?:failure to|event of default|non[- ]?compliance|breach of)',hit[0],re.I) and re.search(r'^[^,;.]{0,100} (?:could|would|may|might|shall) (?:result|affect|be\b|adversely|constitute|lead|cause|occur|give|have|trigger|require|entitle|accelerate|permit|impact)',tail,re.I) and not re.search(r'\b(?:actual|occurred|was|were|received|reported|following|due to|as a result of)\b',head,re.I):continue
        if re.search(r'\b(?:in the event(?: that)?|if|should)\b.{0,480}\b(?:to|may|could) cure $',head,re.I):continue
        if re.search(r'^[, ]+(?:should (?:it|such|any)|if (?:any|it)|which may|if (?:uncured|not cured))\b',tail,re.I) and not re.search(r'\b(?:was|is|had|has|triggered|received|a notice of|is currently) (?:an? )?$',head,re.I):continue
        if re.search(r'\bany $',head,re.I) and re.match(r'failure to',hit[0],re.I) and re.search(r'\b(?:could|would|might|may) result in',tail,re.I):continue
        if CONDITIONAL_RISK.search(head[-80:]) or NO_BREACH.search(s[max(0,hit.start()-65):min(len(s),hit.end()+28)]):continue
        if re.search(r'(?:would|could|may|might|should|risk of|uncertainty regarding|anticipated|expected|expect to|possible|potentially|if we were to).{0,55}$',head,re.I) and not re.search(r'(?:was|is|has been|had been|we are|they were)\s*$',head,re.I):continue
        return hit
def trigger_for(s):
    hit=CONTINGENT.search(s)
    if hit and (SCOPE.search(s) or re.search(r'ratio|exceeds?|only if|tested|인출|금액',s,re.I)) and not re.search(r'\b(?:margin|interest rate|pricing|compensation|bonus)\b',s,re.I):return hit
def altered(s):
    hit=REVISED.search(s)
    if not hit:return
    # Capitalized "Amended and Restated Credit Agreement" is the name of a contract.
    if re.search(r'(?:\bamended and restated\b|\brestated (?:credit|loan|revolving|security|supplemental|term|agreement))',s,re.I):
        return REVISED.search(re.sub(r'\brestated\b(?= (?:credit|loan|revolving|security|supplemental|term|agreement))','        ',s,flags=re.I))
    return hit

def other_measurement(x,ref,s,cut,corrected):
    '''Reject a conflicting observation. Never use a new value as either reviewer's answer.'''
    if not REPORTED.search(s) and not corrected:return None
    actual=precise(x.get('actual'));unit=x['unit'];rx=pattern(unit)
    if not rx or actual is None:return None
    values=list(rx.finditer(s))
    if not values and unit=='x' and not re.search(r'[$€%]|million|thousand|billion|percent|interest rate',s,re.I):
        from contract_terms import BARE
        values=list(BARE.finditer(s))
    metrics=spans(s)
    for i,m in enumerate(values):
        amount=precise(m[1].replace(',',''))
        if amount is None or amount==actual:continue
        prev=[z for z in metrics if z[0]<m.start()]
        if prev and prev[-1][2]!=x['basis'] and not re.search(r'\brespectively\b|각각',s,re.I):continue
        if corrected and len({z[2]for z in metrics})<=1:
            if re.search(r'\b(?:cap|limit|minimum|maximum|threshold) (?:of |is |was )?$|약정\s*(?:상한|하한|한도)\s*$',s[:m.start()],re.I):continue
            return m
        # Require evidence of period, metric, and reported figure as strong as for a positive comparison.
        a=printed({ref:s},dict(x,reported=ref,actual=str(amount)),True)
        if a and a['start']==m.start():return m
    return None
def time_conflict(s,cut,notice):
    quarter=applicable_quarter(s,cut) if notice else None
    if quarter is not None:return not quarter
    if not conflicting_date(s,cut):return False
    if not notice:return True
    if re.search(r'\b(?:for the quarter just ended|quarter under review|current (?:fiscal )?quarter|as reported above|previously reported|for this period|retroactive(?:ly)?)\b|당기|해당\s*분기|이번\s*분기|소급',s,re.I):
        return False
    return True

def conflicting_date(s,cut):
    """Skip an explicitly different period, never infer that a waiver has been granted."""
    import periods
    dates=[d for _,d in periods.dates(s)]
    for m in re.finditer(r'(?<!\d)(20\d{2})\s*(?:년\s*|[-/.])(\d\d?)\s*(?:월\s*|[-/.])(\d\d?)(?:일)?(?!\d)',s):
        try:dates.append(datetime.date(*map(int,m.groups())))
        except ValueError:return False
    if cut in dates:return False
    if dates and min(dates)>cut:
        # A later quarter-by-quarter schedule cannot amend this quarter. A lone "through" might cover it.
        endpoint=re.search(r'\b(?:through|until|prior to|extended to|up to)\b|까지|이전',s,re.I)
        if not endpoint or len(set(dates))>1 and re.search(r'\b(?:from|for the (?:fiscal )?quarters? ending|starting|beginning|effective (?:on|as of))\b|부터',s[:endpoint.start()],re.I):return True
    if dates and max(dates)<cut and re.search(r'\b(?:through|ending|ended|until|for the period|expired|prior to)\b|까지|분기(?:말)?에만|종료된',s,re.I) and not re.search('thereafter|onwards?|이후',s,re.I):return True
    if not dates:
        years=re.findall(r'(?:\bfor\s+(?:fiscal\s+)?|\bin\s+|\bFY\s*)(20\d{2})\b|(?<!\d)(20\d{2})년',s,re.I)
        if years and all(int(a or b)!=cut.year for a,b in years) and not re.search('from|since|thereafter|부터|이후',s,re.I):return True
    return False
def parties(rows):
    for rid,line in rows.items():
        m=JOINT.search(line)
        if not m:continue
        negated=re.search(r'\bno (?:current |other )?co[- ]?borrowers?\b|공동\s*차주.{0,10}(?:없|아니|해당하지)',line,re.I)
        if negated:m=negated;label='공동차주 부재 문구'
        elif re.search('(?:may|can|permit\\w*).{0,90}(?:designate|add)|지정할 수',line,re.I):label='공동차주 지정 가능 조항'
        elif re.search(r'\badded\b|공동\s*차주.{0,5}추가',line,re.I):label='공동차주 추가 문구'
        elif 'collectively' in m[0].lower():label='계약상 차주 정의'
        else:label='공동차주 표기'
        start=max(0,m.start()-185)
        # Restrict the excerpt to the original text; it adds no asserted obligor or ratio.
        yield reference('parties',rid,label,line,start,m.end())


def index(rows,day):
    cut=datetime.date.fromisoformat(day);checks=[];alerts=[]
    for ref,line in rows.items():
        if not (SCOPE.search(line) or WAIVER.search(line) or NO_TEST.search(line) or CHANGE.search(line) or REVISED.search(line) or DISPUTED.search(line) or ADVERSE.search(line) or CONTINGENT.search(line)):continue
        parts=sentences(line);offset=0;prior=set()
        for s in parts:
            begin=line.find(s,offset);offset=begin+len(s)
            if not s:continue
            no=NO_TEST.search(s);waive=WAIVER.search(s)
            diff=CHANGE.search(s);test=TERM.search(s)
            actors=list(PRINCIPAL.finditer(s))
            primary=bool(actors) or bool(re.search('guarantor|보증인|단독 차주|유일한 차주',s,re.I))
            spans_here=spans(s);basis=set(p[2]for p in spans_here)
            dispute=dispute_hit(s);fix=altered(s);breach=breach_hit(s);condition=trigger_for(s)
            if not basis and (no or waive or fix or breach or condition or dispute) and re.search(r'\b(?:this|such|that|the foregoing|the above) (?:a |financial )?(?:covenant|test|ratio|figure|number|value|amount)|(?:위|해당|이) (?:약정|비율|수치)',s,re.I):basis=prior
            prior=basis
            notice=bool(no or waive or fix or breach or dispute)
            if not (primary or notice or condition or (diff or test or REPORTED.search(s)) and basis):continue
            if time_conflict(s,cut,notice):continue
            if dispute or fix or breach or condition or basis and REPORTED.search(s):
                alerts.append((ref,s,begin,basis,fix,breach,condition,dispute))
            if primary or no or waive or (diff or test) and basis:
                checks.append((ref,s,begin,basis,no,waive,diff,test,actors,primary))
    return dict(checks=checks,alerts=alerts,cut=cut,parties=list(parties(rows)),calendar=calendars(rows,day))
def matches(x,rows,ref,s,scope,facilities):
    """A separate sentence may refer back to a loan, but never jump a different named loan."""
    name=canon(x['facility'])
    if not name or name=='na':return False
    explicit={f for f in facilities if whole(f,s)}
    if explicit and name not in explicit:return False
    if any(f!=name and f.endswith(' '+name) for f in explicit) and s.lower().count(name)==1:return False
    targets=re.findall(r'\b(?:under|pursuant to|as defined in|as provided in) (?:the )?([A-Z0-9][\w.\- &]{1,72}?(?:[aA]greements?|[fF]acilit(?:y|ies)|[nN]otes|[iI]ndentures?))\b',s)
    if targets and all(not whole(name,t) and not name.endswith(' '+canon(t)) and canon(t) not in ('credit agreement','credit facility','loan agreement','facility','agreement') for t in targets):return False
    if name in explicit:return True
    for m in NAMED.finditer(s):
        other=canon(m[0])
        if other in ('facility','credit agreement','loan agreement','indenture','notes','revolver'):continue
        if name.endswith(' '+other) or whole(name,m[0]):continue
        return False
    if ref in scope:return True
    if whole(name,rows[ref]):return True
    # A loan named in this paragraph takes precedence over a different one from
    # the previous page, including when the figure is in its second sentence.
    if any(f!=name and whole(f,rows[ref]) for f in facilities):return False
    if not re.fullmatch('U[0-9]+',ref):return False
    num=int(ref[1:])
    # A short continuation needs a preceding, uniquely named agreement.
    for n in range(num-1,max(0,num-7),-1):
        prev=rows.get('U'+str(n),'')
        cited={f for f in facilities if whole(f,prev)}
        if cited:return name in cited and len(cited)==1
        if NAMED.search(prev):return False
    return False
def disagree(x,ref,s,diff,checks):
    rx=pattern(x['unit']);limit=precise(x['cap'])
    if not rx or limit is None or ref==x['reported'] and ref!=x['limit'] and not diff:return False
    vals=[m for m in rx.finditer(s)]
    if not vals:return False
    if re.search(r'\b(?:pricing grid|commitment fee|applicable spread|interest rate|borrowing capacity|additional debt|base rate|rate margin|credit spread|additional indebtedness)\b|가산\s*금리|추가\s*차입',s,re.I) and not re.search('(?:shall|must|required to) maintain|유지해야',s,re.I):return False
    if re.search(r'\b(?:prior|previously applicable|before the impact|originally|pre[- ]amendment)\b|변경 전|종전',s,re.I) and not re.search(r'\b(?:to|now) [\d.]+(?:x| to 1)\b|에서.+(?:로|으로)\s*변경',s,re.I):return False
    if ref==x['reported'] and not diff and re.search(r'보고값|실적|보고\s*비율|\b(?:actual|reported|our|as of)\b',s,re.I):
        if not re.search(r'\b(?:shall|must|maintain|require[ds]?|at least|not greater|not less|may not)\b|이상|이하|초과|미만|약정\s*(?:상한|하한|한도)',s,re.I):return False
    hits=spans(s);different=set()
    for i,m in enumerate(vals):
        try:v=Decimal(m[1].replace(',',''))
        except InvalidOperation:continue
        if v==limit:continue
        before=[p for p in hits if p[0]<m.start()]
        if before and before[-1][2]!=x['basis']:continue
        if re.search('from\\s*$',s[:m.start()],re.I) and i+1<len(vals) and re.match(r'\s*(?:to|up to|down to)\s*$',s[m.end():vals[i+1].start()],re.I):continue
        different.add(str(v))
    if not different:return False
    if ref==x['limit'] and any(precise(v[1].replace(',',''))==limit for v in vals):
        # A dated schedule can contain superseded values, even within a single sentence.
        from periods import dates
        if len(list(dates(s)))>=2 and printed({ref:s},x,False) and not any(printed({ref:s},dict(x,cap=n,limit=ref),False) for n in different):return False
    bands=[z for z in checks['calendar'] if z['row']==ref and z['basis']==x['basis'] and z['op']==x['op']]
    if bands and all(precise(z['value'])==limit for z in bands):return False
    if any(printed({ref:s},dict(x,cap=n,limit=ref),False) for n in different):return True
    if ref==x['limit'] and any(precise(v[1].replace(',',''))==limit for v in vals) and printed({ref:s},x,False) and not re.search(r'\b(?:from|changed|replaced)\b|에서.+변경',s,re.I):return False
    if diff and len({k[2] for k in hits})==1:
        if re.search(r'\b(?:propos\w*|anticipate\w*|might|would|intend\w*|previously)\b|예정|예상',s,re.I):return False
        return bool(re.search(r'\b(?:changed|increased|decreased|effective|raised|reduced|amended|revised|reset|replaced|supersed\w*)\b|개정|변경|상향|하향|효력',s,re.I))
    return False

def inspect(rows,x,peers,names,entities,who,company_match,checks):
    scope={k for a in [x]+peers for k in related(a) if k in rows}
    name=canon(x['facility']);owner=who(x);owners={canon(owner),canon(x['borrower'])}
    owners.update(short for short,(full,_)in entities.items() if company_match(full,owner))
    valid=lambda v:canon(v) in owners or company_match(v,owner)
    issues=[];party_refs=[]
    for p in checks['parties']:
        rid=p['ref'];s=rows[rid]
        if whole(name,s) or rid in scope:party_refs.append(rid)
        elif re.fullmatch('U[0-9]+',rid) and 'collectively' in s.lower():
            nearby='U'+str(int(rid[1:])+1)
            if nearby in scope and re.search(r'\bthe borrower\b',rows[nearby],re.I):party_refs.append(rid)
    def note(kind,ref,reason,begin,s,m):
        left=max(0,m.start()-65) if m else 0
        right=min(len(s),m.end()+100)if m else min(len(s),220)
        if not any(q['kind']==kind and q['ref']==ref for q in issues):
            issues.append(reference(kind,ref,reason,rows[ref],begin+left,begin+right))
    for peer in peers:
        rid=peer.get('reported')
        if rid not in rows:continue
        mark=printed(rows,peer,True)
        if not mark:continue
        start=0
        for s in sentences(rows[rid]):
            begin=rows[rid].find(s,start);start=begin+len(s)
            if not begin<=mark['start']<start:continue
            for rx in (QUALIFIED,POSSESSIVE,ACTOR,BY_PARTY,KOREAN_ACTOR):
                for m in rx.finditer(s):
                    if not valid(m[1]):note('entity',rid,'실적에 적힌 회사가 검토 차주와 다릅니다. 적용 대상을 확인하세요.',begin,s,m)
    for ref,s,offset,kinds,fix,breach,condition,dispute in checks['alerts']:
        if kinds and x['basis'] not in kinds:continue
        if not kinds and breach and not re.search(r'\b(?:covenants?|financial tests?|credit agreement|event of default|ratio|defaulted|indebtedness|borrowings?|facility|bank debt)\b|약정|기한의?\s*이익|부도|채무불이행|차입|대출|상환',s,re.I):breach=None
        if not kinds and not re.search(r'\b(?:all |this |that |the |such |financial |maintenance )*(?:covenants?|financial tests?|ratio|obligations?|credit agreement|requirements?|compliance|compliance certificates?)\b|의무|검사|약정|비율|한도|정정|확인서',s,re.I):continue
        if not matches(x,rows,ref,s,scope,names):continue
        if dispute:
            note('dispute',ref,'보고값이나 준수 근거의 신뢰성에 이의가 있습니다. 유효한 확인서와 재산정 내역을 확인하세요.',offset,s,dispute)
        if breach:
            note('breach',ref,'약정 위반이나 미준수 문구가 있습니다. 위반 사유와 치유·면제 근거를 우선 확인하세요.',offset,s,breach)
        if condition:
            note('trigger',ref,'조건이 충족될 때만 검사하는 약정입니다. 적용 기준과 당기 충족 여부를 먼저 확인하세요.',offset,s,condition)
        if not kinds and not fix:continue
        if not kinds and len(names)>1 and ref not in scope:continue
        if fix and re.search(r'\b(?:prior period|would have|forecast|target|expected|estimated)\b|예상|추정',s,re.I):continue
        if REPORTED.search(s) or fix:
            for a in peers:
                other=other_measurement(a,ref,s,checks['cut'],fix)
                if other:
                    note('revision' if fix else 'conflicting_actual',ref,
                         '보고값 정정 문구와 기존 수치가 다릅니다. 정정본과 당기 산출표를 확인하세요.' if fix else '같은 기간의 보고값이 서로 다릅니다. 약정상 조정 내역과 산출표를 확인하세요.',offset,s,other)
                    break
    for ref,s,offset,kinds,no,waive,diff,term,actors,primary in checks['checks']:
        if not primary and kinds and x['basis'] not in kinds:continue
        explicit_reference=ref in scope and (no or waive) and re.search(r'this (?:financial )?(?:covenant|test)|해당 약정',s,re.I)
        if not explicit_reference and not matches(x,rows,ref,s,scope,names):continue
        if primary:
            others=[v for v in actors if not valid(v[1])]
            if others:
                note('entity',ref,'약정에 명시된 차주와 검토 대상이 다릅니다. 차주와 보증인을 구분하세요.',offset,s,others[0])
            for n in owners:
                if n in ('','na','unknown'):continue
                m=re.search(r'(?<!\w)'+r'\W+'.join(map(re.escape,n.split()))+r'\W+(?:is |was |acts? as |serves? as )?(?:only |solely |merely )?(?:an? |the )?(?:guarantor (?:only|and not)|guarantor\b|보증인(?:일 뿐|으로만))',s,re.I)
                if m and re.search(r'(?:only|solely|merely|not (?:the |a )?borrower|일 뿐|으로만)',s,re.I):note('entity',ref,'보증인을 차주로 볼 수 없습니다. 차주와 적용 계약을 확인하세요.',offset,s,m)
        if kinds and x['basis'] not in kinds:continue
        if not kinds and not re.search(r'\b(?:all|any|the|these|those|financial|maintenance|this) (?:financial |applicable )?(?:covenants?|tests?|testing|financial compliance)\b|약정|검사|의무',s,re.I):continue
        if no or waive:
            if not no and re.search(r'if not (?:cured|waived)|unless (?:cured|waived)|could (?:be|result)|ability to (?:obtain|negotiate)|seeking (?:a )?waiver|may seek|might seek|면제.*추진|면제.*계획|면제.*예정',s,re.I) and not re.search(r'has been waived|(?:granted|approved|obtained|received|issued) .{0,80}waivers?',s,re.I):continue
            if no:note('testing',ref,'검사 불요 또는 유예 문구가 있습니다. 해당 기간과 검사 재개 조건을 확인하세요.',offset,s,no)
            else:note('waiver',ref,'면제 또는 유예 관련 문구가 있습니다. 적용 지표와 기간, 승인 근거를 확인하세요.',offset,s,waive)
        if (diff or term) and x['basis'] in kinds and any(disagree(a,ref,s,diff,checks)for a in peers):
            note('limit',ref,'서로 다른 약정 기준이 있습니다. 개정 전후의 수치와 적용일을 대조하세요.',offset,s,diff or term)
    return issues,distinct(party_refs)


# These anchors are discovery aids. Do not treat an amount or a date as proof of compliance.
DETAILS=[
 ('restriction','한시적으로 축소한 투자·차입 허용 한도',r'(?:negative covenants? (?:have been |were |are )?(?:temporarily )?(?:reduced|tightened)|(?:investments?|indebtedness|financing) baskets?.{0,88}(?:reduced|decreased|suspended)|(?:투자|차입) 허용 한도.{0,28}(?:축소|감액))'),
 ('restriction','배당 증액·자사주 매입 제한과 예외',r'(?:restrictions? on (?:dividend increases?|share repurchases?|repurchases? of shares)|(?:dividends?|share repurchases?).{0,48}(?:capped at|are limited to|except to offset)|(?:배당|자사주).{0,20}(?:축소|제한|금지|예외))'),
 ('restriction','중요 자산 담보·매각 후 재임대·합병 제한',r'(?:covenants?,? (?:including those )?restricting .{0,80}(?:ability|subsidiaries)|(?:enter into|prohibit|restrict).{0,60}sale[ -]and[ -]lease[ -]?back|매각\s*후\s*재임대.{0,20}(?:제한|금지))'),
 ('restriction','부채비율 한도와 예외 승인',r'(?:debt[ -]to[ -]equity ratio (?:to exceed|limit|may not exceed|shall not exceed)|부채비율.{0,20}(?:한도|사전 승인))'),
 ('collateral','서로 다른 자산을 함께 담보로 제공할 때의 동의 요건',r'(?:mixing .{0,35}assets.{0,65}collateral pool|(?:collateral pool|cross[- ]collaterali[sz]ation).{0,90}prior written consent|(?:혼합|공동)\s*담보.{0,26}동의)'),
 ('restriction','연결부채와 EBITDA에 적용하는 한도',r'(?:not permit .{0,48}debt to .{0,40}EBITDA.{0,42}exceed .{0,22}leverage thresholds?|(?:총|연결)부채.{0,18}EBITDA.{0,30}(?:한도|초과 금지))'),
 ('default','보고 의무 위반에 따른 특별이자와 적용 기간',r'(?:reporting covenants?.{0,180}(?:special|additional) interest|(?:special|additional) interest.{0,140}(?:reporting covenant|reporting obligation|failure to file)|보고.{0,30}위반.{0,32}(?:특별|추가)이자)'),
 ('default','사채권자의 기한이익 상실 선언과 의결 비율',r'(?:noteholders?|holders) of (?:at least |not less than )?[\d.]+%.{0,185}\b(?:declare|accelerate)\b|사채권자.{0,38}기한\s*이익\s*상실'),
 ('adjustment','한도 감액 연기 기간과 대주 동의 비율',r'(?:delay|extend|defer|postpone) (?:any of )?(?:the |these |scheduled )*commitment reductions?.{0,135}(?:consent|agreement|approval|lenders)|한도\s*감액.{0,28}(?:연기|동의)'),
 ('restriction','감액 연기 시 배당·분배 제한',r'commitment reduction.{0,45}extended.{0,160}distributions?|감액.{0,24}연기.{0,32}분배\s*제한'),
 ('repayment','분할상환율과 적용 기간',r'(?:\b(?:term )?loans? amorti[sz]e\b.{0,300}(?:installments?|quarterly|%|per annum)|(?:quarterly|annual) installments? of [\d.]+\s*%|분할\s*상환.{0,24}(?:비율|주기))'),
 ('repayment','선상환에 따른 잔여 정기상환 의무 소멸',r'(?:prepayment.{0,100})?(?:no (?:further |remaining )?scheduled (?:amorti[sz]ation|principal payments?)(?: remaining)?|no (?:future |remaining )?amorti[sz]ation (?:remains|is due)|잔여.{0,18}분할상환.{0,18}(?:소멸|없음|없습))'),
 ('exception','약정 검사를 시작하는 조건',r'(?:\b(?:financial |maintenance |ratio )?covenant.{0,55}(?:only if|only when|only upon|only during|only after)|\b(?:tested|measured|calculated)(?: quarterly| annually)? only (?:if|when|upon|after)|springing (?:financial |maintenance )?covenant|(?:때|경우)에?만\s*(?:적용|검사)하는\s*약정)'),
 ('other','준수 근거의 유효성 및 이의 제기',r'(?:compliance certificate.{0,110}(?:revoked|withdrawn|disputed|no longer be relied)|(?:lenders?|administrative agent).{0,65}(?:disputes?|rejects?|objected to).{0,110}(?:ratio|covenant|compliance certificate)|준수확인서.{0,20}(?:이의|철회|취소))'),
 ('other','정정·수정 공시와 종전 수치의 관계',r'(?:covenant|(?:coverage|leverage|debt|current) ratio).{0,110}(?:was corrected|was misstated|should have been|was incorrectly reported|is hereby revised)|(?:corrected|erroneously reported|restated) (?:actual |financial |minimum |maximum )*(?:interest coverage|fixed[- ]charge|leverage|debt service) ratio|(?:정정|오류 수정).{0,36}(?:약정|비율)|(?:약정|비율).{0,36}정정'),
 ('incurrence','채무를 추가할 때 적용하는 조건',r'(?:incurrence[- ]based.{0,100}not maintenance covenants|추가 차입.{0,70}유지 의무.{0,10}없)'),
 ('restriction','매각 한도 및 매각대금의 의무 상환',r'\b(?:asset sales? covenant|(?:net cash )?proceeds of .{0,68}(?:must|shall) be (?:used|applied)|(?:restrictions?|limitations?) (?:on|against) (?:asset sales?|transfers? of (?:material )?assets?))\b|자산\s*매각.{0,28}(?:제한|한도|의무상환)'),
 ('adjustment','약정 한도 감액·연기와 대주 동의',r'(?:reduce (?:the )?commitments? under|right to delay .{0,80}commitment reductions?|commitment reductions?.{0,36}(?:extend|delay)|total commitment .{0,68}reduced from|한도\s*감액.{0,20}(?:동의|유예))'),
 ('incurrence','더 엄격한 약정의 편입 및 사채권자 권리',r'(?:additional or more restrictive covenants?|more (?:favo[u]?rable|restrictive) (?:terms|covenants?) .{0,90}(?:deemed|incorporated|receive)|most[- ]favo[u]?red (?:lender|nation)|최혜\s*(?:대우|조건))'),
 ('exception','검사 의무의 유예·제외 및 적용 시점',r'(?:compliance is not required until|carries no financial covenants|no (?:specific )?financial maintenance covenants|not required to test|tested (?:quarterly )?only if|(?:검사|준수)\s*의무.{0,25}(?:면제|유예|제외))'),
 ('restriction','담보권·투자·자산이전 등 행위 제한',r'(?:negative covenants? (?:on|that|applicable to|\(each)|limitations? (?:regarding|on) .{0,90}(?:liens|indebtedness|investments|fundamental changes)|(?:추가 차입|담보권 설정|자산 이전).{0,16}(?:제한|금지))'),
 ('restriction','리츠 자격 유지',r'(?:maintain|retain).{0,34}(?:status|qualification) as (?:an? )?(?:REIT|real estate investment trust)|리츠\s*자격'),
 ('default','운용사 교체 기한과 대주 승인',r'\breplacement (?:manager|operator|advisor).{0,190}(?:appointed|acceptable|approved|within)|운용사\s*교체'),
 ('default','사채 지급·통지 의무와 채무불이행',r'\b(?:payment default,|failure to (?:give|provide) (?:required )?notices?|exchange default|holders of .{0,70}% .{0,95}(?:declare|accelerate))'),
 ('pricing','가산금리 및 수수료의 적용 구간',r'(?:credit spreads? for .{0,140}(?:based on|range)|undrawn fee .{0,75}(?:ranging|ratio|based on)|(?:ESG|[Ss]ustainability) (?:metrics?|targets?)|additional interest .{0,135}(?:succeeding|subsequent) quarters?)'),
 ('repayment','정기 원금상환 및 분담 비율',r'(?:quarterly amortization of principal|each responsible for .{0,40}(?:installments?|payments)|amortization (?:payments?|of (?:the )?term loans?).{0,70}(?:reduc|quarter|annual)|원금\s*분할상환)'),
 ('adjustment','차입 한도 재산정 및 담보가치 검토 시기',r'(?:borrowing base.{0,110}(?:monthly|quarterly|semi-annual|redetermin)|(?:monthly|quarterly|semi-annual).{0,60}borrowing base)'),
 ('restriction','인출 후 보유 현금 제한',r'(?:after giving effect to (?:any |such )?(?:borrowing|draw).{0,200}(?:cash|equivalents)|cash .{0,55}cash equivalents .{0,65}(?:exceed|borrowings? under)|인출\s*후.{0,15}현금)'),
 ('collateral','지급보증 및 담보 설정 대상',r'(?:designated.{0,80}as guarantors|granted security interests|pledged certain equity interests|same collateral package|fully guaranteed by|secured by a deed of trust)'),
 ('incurrence','증액 한도와 추가 차입 조건',r'\b(?:accordion feature|incremental (?:debt|loans?|capacity)|increase.{0,22}borrowing capacity|additional (?:debt|indebtedness).{0,65}(?:unless|ratio))\b|증액\s*(?:한도|조건)'),
 ('adjustment','회전대출 한도·차입액·신용장 구분',r'(?:\$\s*[\d,.]+\s*(?:million|billion) (?:[\w-]+ ){0,5}revolving (?:credit|loan)|no outstanding borrowings.{0,50}revolving|unused (?:borrowing )?(?:capacity|availability)|outstanding (?:standby )?letters of credit|\bborrowing base (?:amount|reduction|availability|redetermination))'),
 ('repayment','추가 상환과 상환 주기',r'(?:\b(?:excess cash|cash sweep|monthly prepayments?|mandatory prepayments?|quarterly installments?|monthly installments?|equal installments?|quarterly principal payments?)\b|추가\s*상환)'),
 ('restriction','재투자 한도·자금 용도',r'capped the reinvestment|reinvest(?:ment)?.{0,68}(?:proceeds|extraordinary receipts)|use of borrowings|restricted (?:payments|distributions)|재투자\s*(?:제한|한도)'),
 ('restriction','이사회 참여·의결권',r'\b(?:non[- ]voting.{0,65}observer|(?:board|lenders?).{0,35}(?:observer rights?|observer status|appoint an observer))\b|이사회\s*참관'),
 ('reporting','장부·보험·법규 준수',r'(?:maintain|maintenance of|inspection of|keeping of|proper).{0,45}(?:books and records|insurance coverage|books of account)|장부\s*(?:열람|보관)'),
 ('default','교차부도·치유와 상환 기한',r'\b(?:cross[- ](?:default|acceleration)|debt is accelerated|accelerat(?:ion|ed).{0,50}(?:notes?|indebtedness)|grace period|failure.{0,35}to cure|cure period)\b|연쇄\s*채무불이행'),
 ('exception','검사 면제·유예와 적용 분기',r'not (?:be )?(?:tested|required to test)|waiver(?:s)? (?:of|through|from)|\bwaived (?:the |all |its )?(?:existing |financial |minimum )?(?:covenants?|tests?|liquidity)|검사\s*(?:불요|면제|유예)'),
 ('exception','순부채에서 차감하는 현금의 범위와 한도',r'cash netting|현금.{0,20}(?:차감|상계).{0,22}(?:한도|상한)'),
 ('adjustment','EBITDA 가산 항목과 한도',r'added back to .{0,80}EBITDA(?:.{0,40}(?:up to|limited to|not to exceed)\s*[$€]?\s*[\d,.]+)?|EBITDA.{0,90}(?:add.?backs?|netting)|EBITDA.{0,25}가산.{0,25}(?:한도|상한)'),
 ('adjustment','종전 개정 약정의 금액',r'(?:an update|a (?:change|modification)) to the [$€][\d,.]+.{0,85}provided in .{0,50}amendment|(?:종전|변경 전).{0,18}(?:한도|약정 금액)'),
 ('future','기간별 기준과 최초 적용 분기',r'(?:ratio|liquidity).{0,220}(?:fiscal quarters? (?:ending|ended)|through the period ending|incrementally step|last business day of each week)|\buntil [A-Z][a-z]+ \d+,? 20\d\d,? maintaining|분기별.{0,22}(?:한도|기준)'),
 ('pricing','약정 이행과 별개인 금리·수수료 조건',r'(?:commitment fee|applicable margin|additional interest|interest rate|interest margin).{0,210}(?:ratio|exceeds|decreas|increas|grid)|(?:금리|수수료).{0,30}(?:인상|인하|변동)'),
 ('repayment','환매·매입 청구 조건',r'\b(?:fundamental change|change of control).{0,280}(?:repurchase|redeem|purchase price)|\brequire .{0,36}to repurchase|매입\s*청구권'),
 ('default','계속기업·상환 위험과 대응',r'\b(?:substantial doubt|fail(?:ure)? to comply with.{0,60}(?:credit agreement|covenants)|inability to comply with|ability to continue as a going concern)\b|계속기업.{0,16}불확실'),
 ('collateral','담보·보증의 범위와 해지',r'(?:guaranteed by.{0,80}(?:subsidiar|company)|secured by .{0,90}(?:asset[s]?|pledge)|release.{0,42}collateral|담보\s*(?:설정|해지))')
]
PATTERNS=[(kind,title,re.compile(rx,re.I))for kind,title,rx in DETAILS]
UNITS=re.compile(r'^\s*[\[(]?\s*(?:(?:all )?(?:amounts?|dollars?) )?in (?:thousands|millions|billions)\b[^.]{0,125}$|^\s*[(（]?\s*단위\s*[:：]\s*(?:천|백만|억)\s*원',re.I)
def expand(rows,raw,terms,day,findings):
    import periods
    date=datetime.date.fromisoformat(day)
    allrefs=set(raw)|{v['ref']for v in terms if v['ref']}
    existing={(v['ref'],v['kind']):v for v in terms}
    # An identical number for two facilities can have a different definition in each.
    # Retain the disagreement and identify the documents needed to reconcile it.
    for v in findings:
        if not v['reason'] or v.get('scopeChecks') or v['borrower']=='NA' or v['condition']!='ordinary':continue
        peers=v['readings'][2:]
        if not all(p and p['actual']!='NA' and p['cap']!='NA' for p in peers):continue
        if len({precise(p['actual']) for p in peers})!=1 or len({precise(p['cap']) for p in peers})!=1:continue
        others=[w for w in findings if not w['reason'] and canon(w['facility'])!=canon(v['facility']) and canon(w['borrower'])==canon(v['borrower'])
                and all(w[k]==v[k]for k in ('op','basis','unit','period')) and precise(w['actual'])==precise(peers[0]['actual'])]
        if not others:continue
        rx=pattern(v['unit'])
        if not rx:continue
        reason='다른 계약에도 같은 보고값이 있습니다. 계약별 산식과 조정 내역이 일치하는지 확인하세요.'
        refs=distinct([p['limit']for p in peers]+[p['reported']for p in peers])
        for ref in refs:
            if ref not in rows or ref not in v['refs']:continue
            value=peers[0]['cap' if any(p['limit']==ref for p in peers)else 'actual']
            m=next((m for m in rx.finditer(rows[ref]) if precise(m[1].replace(',',''))==precise(value)),None)
            if not m:continue
            v.setdefault('scopeChecks',[]).append(reference('formula',ref,reason,rows[ref],*m.span()))
        if v.get('scopeChecks'):
            v.update(reason=reason,reasons=distinct([reason]+v['reasons']))
    monetary=[x for x in findings if x.get('unit','').split('_')[0] in ('USD','EUR','KRW')]
    scales=[(i,r) for i,(r,t) in enumerate(rows.items()) if UNITS.search(t)] if monetary else []
    positions={r:i for i,r in enumerate(rows)}
    for x in monetary:
        # A table caption cannot override an explicit "$150 million" or be used to invent a missing amount.
        for vote in x.get('readings',[]):
            if not vote:continue
            for key,ptr in (('cap','limit'),('actual','reported')):
                value=precise(vote[key]);ref=vote[ptr]
                if value is None or ref not in positions:continue
                code=vote['unit'].partition('_')[0]
                if code not in ('USD','EUR','KRW'):continue
                raw_amount=next((m for m in pattern(code).finditer(rows[ref]) if precise(m[1].replace(',',''))==value and not re.search(r'^\s*(?:m{1,2}|bn|k|천|억|백만)\b',rows[ref][m.end():],re.I)),None)
                if not raw_amount:continue
                anchor=positions[ref]
                unit=next((r for i,r in reversed(scales) if i<anchor and anchor-i<=300),None)
                if not unit:continue
                scale=next((word for word in ('thousand','million','billion','백만','억','천') if word in rows[unit].lower()),None)
                if not scale or (code=='KRW')!=bool(scale in ('백만','억','천')):continue
                multiplier={'thousand':1000,'million':1000000,'billion':1000000000,'백만':1000000,'억':100000000,'천':1000}[scale]
                title={'USD':'달러','EUR':'유로','KRW':'원'}[code]
                scaled=value*multiplier
                short=f'{int(scaled/10000):,}만 ' if scaled>=10000 and scaled%10000==0 else ''
                phrase=f'{raw_amount[0]} × {multiplier:,} = {scaled:,f} {title}'+(f' ({short}{title})' if short else '')
                point=reference('unit',ref,phrase,rows[ref],*raw_amount.span())
                point['heading']=unit
                if point not in x.setdefault('unitChecks',[]):x['unitChecks'].append(point)
                x.setdefault('unitRef',unit)
                if unit not in x['refs']:x['refs'].append(unit)
                if x.get(key) is not None and x['unit']!=code+'_'+{'백만':'million','억':'100m','천':'thousand'}.get(scale,scale):
                    reason='금액 표시 단위가 원문 머리글과 다릅니다. 단위를 확인할 때까지 비교를 보류합니다.'
                    x.update(state='hold',margin=None,corrected=False,reason=reason,reasons=distinct([reason]+x['reasons']))
                    x[key]=None;x['marks'].pop(key,None)
    for ref in rows:
        if ref not in allrefs:continue
        line=rows[ref]
        boundaries=[0]+[v.end()for v in re.finditer(r'(?<!\bU\.S)(?<!\bInc)(?<!\bLtd)(?<!\bCo)(?<!(?i:\bJan|\bFeb|\bMar|\bApr|\bMay|\bJun|\bJul|\bAug|\bSep|\bOct|\bNov|\bDec))(?<!(?i:\bSept))\.(?:\s+|$)|\n',line)]
        if boundaries[-1]<len(line):boundaries.append(len(line))
        for kind,title,rule in PATTERNS:
            # A second sentence often states an exception to the first. Give each
            # matching sentence its own independently verifiable source offset.
            matches=[m for a,b in zip(boundaries,boundaries[1:]) if (m:=rule.search(line,a,b))]
            if not matches:continue
            # One source paragraph can impose several different duties.
            dest=existing.get((ref,kind))
            if not dest:
                dest=dict(facility='추가 확인',kind=kind,ref=ref,reviewers=[[],[],[],[]],state='verify',scanOnly=True)
                terms.append(dest);existing[ref,kind]=dest
            points=dest.setdefault('details',[])
            for m in matches:
                mark=reference(kind,ref,title,line,m.start(),m.end())
                mark['begin']=max(j for j in boundaries if j<=m.start())
                mark['finish']=next((j for j in boundaries if j>=m.end()),len(line))
                item=next((t for t in points if t['begin']==mark['begin'] and t['finish']==mark['finish'] and (t['reason']==title or t['start']<mark['end'] and mark['start']<t['end'])),None)
                if not item:points.append(mark)
        # Keep operative dates as inspection evidence even if an opinion classified them as past.
        expiry=re.search(r'\buntil\s+([A-Z][a-z]+\.?\s+\d{1,2},?\s+20\d{2})',line,re.I)
        if expiry:
            limit=next((d for _,d in periods.dates(expiry[1])),None)
            if limit and limit>=date:
                for term in terms:
                    if term['ref']==ref and term['kind']=='expired':
                        term.update(readAs='future',state='verify',timeNote='기준일 뒤에 끝나는 기간입니다. 기한과 적용 조건을 확인하세요.')
        for term in [t for t in terms if t['ref']==ref]:
            hints=term.setdefault('notices',[])
            if term['kind'] in ('future','exception','expired','other'):
                for m in re.finditer(r'not be tested in the first (one|two|three|four) quarters? of (20\d\d)',line,re.I):
                    count=['one','two','three','four'].index(m[1].lower())+1
                    hints.append(f"{m[2]}년 1분기"+(f'부터 {count}분기까지' if count>1 else '')+' 검사 제외 문구입니다. 적용 지표를 확인하세요.')
            if term['kind']=='incurrence':
                m=re.search(r'by an additional (\$[\d.,]+\s+(?:million|billion)) plus an unlimited amount when .{0,50}leverage ratio.{0,160}?(?:is|be) less than ([\d.]+) to 1(?:\.0+)?',line,re.I)
                if m:hints.append(f'기본 증액분 {m[1]}에 추가로, 레버리지 {m[2]}배 미만일 때 한도 없이 증액을 요청할 수 있는 조항입니다. 실행 조건과 대주의 동의를 확인하세요.')
            if not hints:term.pop('notices')
    # Tie a quoted repayment schedule to a nearby statement terminating it. The
    # cross-link is a warning to verify scope, never an inferred discharge.
    schedules=[t for t in terms if t['kind']=='repayment' and t.get('ref')in rows]
    stops=[t for t in schedules if any(d['reason'].startswith('선상환에 따른')for d in t.get('details',[]))]
    for item in schedules:
        rid=item['ref']
        if not re.search(r'(?:quarterly (?:principal )?(?:installments|payments)|loans? amorti[sz]e|분기별.{0,12}분할상환)',rows[rid],re.I):continue
        for other in stops:
            ref=other['ref']
            if not 0<=positions[ref]-positions[rid]<=4:continue
            if not any(re.search(word,rows[rid],re.I) and re.search(word,rows[ref],re.I)for word in (r'\bterm loans?\b',r'\brevolving loans?\b',r'기간대출',r'회전대출')):continue
            item.setdefault('notices',[]).append(f'{ref}에 잔여 정기상환이 없다는 내용이 있습니다. 선상환이 이 일정에 미친 영향을 확인하세요.')
            item.setdefault('relatedRefs',[]).append(ref)
    for v in terms:
        if v.get('details') and 'trigger'not in v:
            hit=v['details'][0]
            v['trigger']={k:hit[k]for k in ('start','end','text')}


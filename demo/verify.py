# GPT-6 Codex · 실제 SEC 원문에 대한 기존 응답을 현재 대조 코드에 넣는다. 외부 전송과 새 서명은 없다.
"""Run with python -X utf8 -B demo/verify.py from a clean source archive."""
import gzip
import hashlib
import json
from collections import Counter
from decimal import Decimal
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
BASE = HERE.parent
sys.path.insert(0, str(BASE))

import admission
import contract_terms
import facilities
import filing
import panel
import periods
import standards


def require(condition, context):
    if not condition:
        raise ValueError('대조 실패 · ' + context)


def assess(case, sheet, totals):
    key = case['id']
    data, records = case['request'], case['steps']
    raw = gzip.decompress((BASE / 'web' / 'library' / (key + '.gz')).read_bytes())
    require(case['original'] == sheet['url'] and hashlib.sha256(raw).hexdigest() == case['sha256'], key + ' 공시 원본')
    rows = {x['id']: x['text'] for x in data['rows']}
    require(len(rows) == len(data['rows']) and panel.sha(rows) == case['source'], key + ' 원문 행')
    require([(s['role'], s['phase']) for s in records] ==
            [(r, p) for p in ('independent', 'cross') for r in ('basis', 'counter')], key + ' 검토 순서')
    require(len({s['model'] for s in records[:2]}) == 2, key + ' 독립 배정')
    for i, s in enumerate(records):
        require(panel.sha(s['answer']) == s['outputHash'], key + ' 응답')
        prior = [] if i < 2 else [records[i-2]['outputHash'], records[3-i]['outputHash']]
        require(s['reads'] == prior, key + ' 두 독립 의견을 참조한 기록')
    result = filing.decide(data, records)
    periods.attach(data, records, result)
    facilities.attach(data, records, result)
    scope = result['coverage']
    found = result.get('facilities', [])
    require(scope['source'] == case['source'] and scope['rows'] == len(rows), key + ' 처리 범위')
    require(len(found) == scope['total'] == scope['compared'] + scope['held'], key + ' 총계')
    totals.update(rows=len(rows), cases=1, replies=len(records), partial=int(scope['partial']))
    for v in found:
        if v['reason']:
            require(v['margin'] is None and v['state'] == 'hold', key + ' 보류 처리')
        else:
            require(v['votes'][2:] == [1, 1] and len(v['marks']) == 2, key + ' 상호 대조')
        for m in v['marks'].values():
            require(m['row'] in v['refs'] and rows[m['row']][m['start']:m['end']].strip() == m['text'], key + ' 인용 위치')
    used = set()
    for item in sheet['tests']:
        if item['history']:
            totals['historical'] += 1
            continue
        overlap = [(i, v) for i, v in enumerate(found)
                   if i not in used and item['basis'] == v['basis']
                   and contract_terms.canon(v['facility']) in contract_terms.canon(item['facility'])
                   and set(v['refs']).intersection(item['refs'])]
        require(len(overlap) == 1, key + ' ' + item['metric'])
        i, v = overlap[0]
        used.add(i)
        direction = {'max': 'LE', 'min': 'GE'}.get(item['direction'])
        if direction and v['op'] != 'NA':
            require((v['op'] in ('GE', 'GT')) == (direction == 'GE'), key + ' 상한·하한')
        interest = item['basis'] == 'INTEREST_COVERAGE'
        pair = item['actual'] is not None and item['limit'] is not None
        totals.update(listed=1, eligible=int(pair), interest=int(interest))
        if v['state'] != 'hold':
            require(pair and v['op'] == direction and v['unit'] == item['unit']
                    and Decimal(v['actual']) == Decimal(item['actual'])
                    and Decimal(v['cap']) == Decimal(item['limit']), key + ' 수치·단위')
            totals.update(matched=1, interest_compared=int(interest))
        elif pair:
            totals['pair_pending'] += 1
        else:
            totals['no_pair'] += 1
    require(all(v['state'] == 'hold' for i, v in enumerate(found) if i not in used), key + ' 검수표 외 비교 결과')
    for item in sheet['other']:
        cited = any(not v.get('scanOnly') and v['ref'] in item['refs'] for v in scope['other'])
        located = any(v['ref'] in item['refs'] for v in scope['other']) or set(scope['pending']).intersection(item['refs'])
        require(located, key + ' 추가 의무 위치')
        totals.update(obligations=1, search_only=int(not cited))
    print(f"{sheet['name']} | {data['period']} | {len(rows):,}행 | 수치 대조 {scope['compared']}건 | "
          + ('약정 목록 일부 확인' if scope['partial'] else '추가 증빙 별도 확인'))


def main():
    sheet = json.loads((HERE / 'checklist.json').read_text(encoding='utf8'))
    packet = (HERE / 'public_cases.json.gz').read_bytes()
    require(hashlib.sha256(packet).hexdigest() == sheet['public_cases_sha256'], '동봉 검토 기록')
    require(admission.read_card()['version'] == sheet['version'] == standards.version(), '시험과 대조 코드 버전')
    data = json.loads(gzip.decompress(packet))
    cases = {x['id']: x for x in data['cases']}
    require(len(cases) == len(sheet['cases']) == len(set(x['id'] for x in sheet['cases'])), '공시 목록')
    print('저장된 응답 재검사 · ' + data['reviewed'] + ' · 외부 호출 없음')
    totals = Counter()
    for row in sheet['cases']:
        assess(cases[row['id']], row, totals)
    expected = dict(cases=12, rows=21454, replies=48, listed=38, eligible=15, matched=14,
                    no_pair=23, pair_pending=1, historical=3, interest=7, interest_compared=3,
                    partial=8, obligations=47, search_only=5)
    require(dict(totals) == expected, '저장된 공시별 판정 결과 ' + str(dict(totals)))
    print(json.dumps(dict(totals), sort_keys=True))
    print('기존 검수표 대조 완료. 공시 밖의 별첨과 이미지, 신규 모델의 정확도, 약정 준수 여부는 별도 확인이 필요합니다.')


if __name__ == '__main__':
    main()


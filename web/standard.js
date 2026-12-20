// GPT-6 Codex · v39 gate 모듈 및 서명된 확인서 대조. 아래 원작자 주석 보존
(function(G){'use strict';
// Claude Opus 5.5 · v39: 모든 줄이 등록된 표준 양식과 처음부터 끝까지 맞고, 줄끼리도 맞아야 닫힌다.
// 기본값은 열림. 모르는 글자가 하나라도 있으면 그 줄을 사람에게 넘긴다. 낱말 목록으로 위험을 찾지 않는다.
// known: 안건에 등록된 값 {effective, received, signers:[{name,title}]}. 없으면 이름·효력일·서명 줄은 닫히지 않는다.
const METRIC = {
  secured: {name: 'Consolidated Secured Leverage Ratio', unit: 'x', op: 'le', top: '담보부 차입금', bottom: 'EBITDA', means: 'consolidated secured debt divided by EBITDA'},
  net: {name: 'Consolidated Net Leverage Ratio', unit: 'x', op: 'le', top: '순차입금', bottom: 'EBITDA', means: 'consolidated net debt divided by EBITDA'},
  interest: {name: 'Consolidated Interest Coverage Ratio', unit: 'x', op: 'ge', top: 'EBITDA', bottom: '이자비용', means: 'EBITDA divided by consolidated interest expense'},
  dscr: {name: 'Debt Service Coverage Ratio', unit: 'x', op: 'ge'},
  cap: {name: 'Total Capitalization Ratio', unit: '%', op: 'le'},
}
const WHY = {
  unread: '자동 대조하지 못한 문장',
  register: '대조할 안건 등록값 없음',
  differs: '안건 등록값과 불일치',
  effective: '약정 효력일이 측정일보다 늦음',
  scope: '한도 적용 기간에 측정일 미포함',
  metric: '검토 지표와 불일치',
  direction: '상한·하한 방향 또는 한도값 확인 필요',
  calculation: '산출 근거와 기재값 불일치',
  rounding: '산출값과 기재값이 반올림 범위에서 차이',
  basis: '약정과 산출 근거의 산정 기간 불일치',
  signed: '서명일이 측정일보다 빠르거나 수령일보다 늦음',
  repeated: '같은 항목에 서로 다른 값 기재',
  missing: '필수 항목 미기재',
  outside: '대조하지 않은 자료',
}
const DATE = '(\\d{4}-\\d\\d-\\d\\d)', NUM = '((?:0|[1-9]\\d{0,5})(?:\\.\\d{1,4})?)'
const MONEY = NUM + '(백만 원|억 원)', WON = {'백만 원': 1n, '억 원': 100n}
const real = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d
const big = x => {const [a, b = ''] = x.split('.'); return BigInt(a + b.padEnd(4, '0'))}
const esc = s => s.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&')
const full = (t, body) => t.match(new RegExp('^(?:' + body + ')$', 'u'))

// 한 줄 → 하나의 항목. 값은 여기서 읽고, 맞는지는 아래에서 본다.
function read(role, t, m) {
  let r
  if (r = full(t, 'Borrower: (.+)')) return {kind: 'borrower', value: r[1]}
  if (r = full(t, 'Facility ID: (.+)')) return {kind: 'id', value: r[1]}
  if (role === 'contract') {
    if (r = full(t, 'Effective date: ' + DATE)) return {kind: 'effective', value: r[1]}
    const unit = m.unit === '%' ? '%' : 'x'
    if (r = full(t, esc(m.name) + '(?: of the Borrower)? shall not (exceed|be less than) ' + NUM + unit +
      '(?:(?: as of the last day of each fiscal quarter)|(?: for fiscal quarters ending on or (prior to|after) ' + DATE + '))?\\.'))
      return {kind: 'limit', value: r[2], op: r[1] === 'exceed' ? 'le' : 'ge', side: r[3], date: r[4]}
    if (m.means && (r = full(t, esc(m.name) + ' means ' + esc(m.means) + '( for the four most recent fiscal quarters)?\\.')))
      return {kind: 'definition', period: r[1] ? '12m' : ''}
  }
  if (role === 'certificate') {
    if (r = full(t, 'As of ' + DATE)) return {kind: 'asof', value: r[1]}
    if (r = full(t, esc(m.name) + ' Actual: ' + NUM + (m.unit === '%' ? '%' : 'x'))) return {kind: 'actual', value: r[1]}
    if (r = full(t, 'By: /s/ (.+)')) return {kind: 'sign', value: r[1]}
    if (r = full(t, 'Title: (.+)')) return {kind: 'title', value: r[1]}
    if (r = full(t, 'Signed on ' + DATE)) return {kind: 'signed', value: r[1]}
    const part = n => (n === 'EBITDA' ? '(최근 12개월 )?' : '()') + esc(n) + ' ' + MONEY
    if (m.top && (r = full(t, '산출 근거: ' + part(m.top) + ' ÷ ' + part(m.bottom))))
      return {kind: 'calculation', top: [r[2], r[3]], bottom: [r[5], r[6]], period: r[1] || r[4] ? '12m' : ''}
  }
  return null
}
const NEED = {contract: ['borrower', 'id', 'effective', 'limit'], certificate: ['borrower', 'id', 'asof', 'actual', 'sign']}

function gate(p, known = null, unread = []) {
  const lines = [], first = {}, open = []
  const put = (line, why) => {if (line.why) return; line.why = why; line.closed = false}
  const m = p && Object.hasOwn(METRIC, p.metric) ? METRIC[p.metric] : null
  const docs = p?.docs && typeof p.docs === 'object' ? p.docs : {}
  const usable = m && real(p.day) && typeof p.name === 'string' && p.name && typeof p.id === 'string' && p.id
  const reg = known && typeof known === 'object' ? known : {}
  for (const role of Object.keys(docs)) {
    if (!Object.hasOwn(NEED, role) || typeof docs[role] !== 'string') {open.push({role, line: 0, text: '', why: 'outside'}); continue}
    const at = first[role] = {}
    // 줄바꿈이 문서 전체에서 한 가지일 때만 줄바꿈으로 읽는다. 섞였으면 남은 \r이 모르는 글자로 열린다.
    const crlf = !/(^|[^\r])\n/.test(docs[role])
    docs[role].split(crlf ? '\r\n' : '\n').forEach((raw, i) => {
      const text = raw.replace(/^[ \t]+|[ \t]+$/g, '')
      if (!text) return
      const item = usable ? read(role, text, m) : null
      const line = {role, line: i + 1, text, kind: item?.kind || '', closed: true, why: ''}
      lines.push(line)
      if (!item) return put(line, 'unread')
      const prior = at[item.kind]
      if (prior) {
        // 글자까지 같은 줄은 새로 말하는 것이 없다. 하나라도 다르면 앞뒤 둘 다 연다.
        if (prior.line.text !== text) {put(line, 'repeated'); put(prior.line, 'repeated')} else line.same = prior.line.line
        return
      }
      at[item.kind] = {...item, line}
    })
  }
  const c = first.contract || {}, k = first.certificate || {}
  for (const x of [c, k]) {
    if (x.borrower && x.borrower.value !== p.name) put(x.borrower.line, 'differs')
    if (x.id && x.id.value !== p.id) put(x.id.line, 'differs')
    if (!known || !Object.keys(reg).length) for (const n of ['borrower', 'id']) if (x[n]) put(x[n].line, 'register')
  }
  if (c.effective) {
    if (!real(c.effective.value) || !real(reg.effective)) put(c.effective.line, real(c.effective.value) ? 'register' : 'unread')
    else if (c.effective.value !== reg.effective) put(c.effective.line, 'differs')
    else if (c.effective.value > p.day) put(c.effective.line, 'effective')
  }
  if (c.limit) {
    if (c.limit.op !== m.op || big(c.limit.value) === 0n) put(c.limit.line, 'direction')
    if (c.limit.side && (!real(c.limit.date) || (c.limit.side === 'after' ? p.day < c.limit.date : p.day > c.limit.date))) put(c.limit.line, 'scope')
  }
  if (k.asof && k.asof.value !== p.day) put(k.asof.line, 'differs')
  if (k.actual && big(k.actual.value) === 0n) put(k.actual.line, 'unread')
  const signers = Array.isArray(reg.signers) ? reg.signers : []
  const signer = k.sign && signers.find(s => s.name === k.sign.value)
  if (k.sign && !signer) put(k.sign.line, signers.length ? 'differs' : 'register')
  if (k.title && (!signer?.title || signer.title !== k.title.value)) put(k.title.line, signer?.title ? 'differs' : 'register')
  if (k.signed) {
    if (!real(k.signed.value)) put(k.signed.line, 'unread')
    else if (!real(reg.received)) put(k.signed.line, 'register')
    else if (k.signed.value < p.day || k.signed.value > reg.received) put(k.signed.line, 'signed')
  }
  if (k.calculation) {
    const q = k.calculation, top = big(q.top[0]) * WON[q.top[1]], bottom = big(q.bottom[0]) * WON[q.bottom[1]]
    // 반올림 규칙이 약정에 없으므로 나눈 값과 기재값이 정확히 같을 때만 닫는다.
    const gap = bottom && k.actual ? top * 10000n - big(k.actual.value) * bottom : null
    if (gap === null) put(q.line, 'calculation')
    // 반올림으로 설명되는 차이도 닫지는 않는다. 까닭만 나눠 적는다.
    else if (gap) put(q.line, 2n * (gap < 0n ? -gap : gap) <= 10n ** BigInt(4 - (k.actual.value.split('.')[1] || '').length) * bottom ? 'rounding' : 'calculation')
    if (q.period !== (c.definition?.period || '')) put(q.line, 'basis')
  }
  for (const role of Object.keys(NEED)) for (const kind of NEED[role]) if (!first[role]?.[kind]) open.push({role, line: 0, text: '', kind, why: 'missing'})
  for (const x of unread) open.push({role: x.role, line: 0, text: '', range: x.range, why: 'outside'})
  open.unshift(...lines.filter(x => !x.closed).map(({role, line, text, why, kind}) => ({role, line, text, why, kind})))
  const closed = !!usable && !open.length
  // 다 닫힌 뒤에만 한도와 견준다. 열린 줄이 있으면 값도 내지 않는다.
  let within = null
  if (closed) {const a = big(k.actual.value), b = big(c.limit.value); within = m.op === 'le' ? a <= b : a >= b}
  return {closed, within, value: closed ? k.actual.value : '', limit: closed ? c.limit.value : '', op: closed ? c.limit.op : '', open, lines}
}


const evidence=G.KicEvidence||(typeof module==='object'?require('./evidence.js'):null);
const api={gate:(p,reg,unread)=>evidence?evidence.normalized(p,reg,gate,unread,METRIC[p?.metric]):gate(p,reg,unread),strict:gate,WHY,METRIC};
if(typeof module==='object'&&module.exports)module.exports=api;
else G.KicForm=api;
})(globalThis);

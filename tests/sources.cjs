// GPT-6 Codex · 출처, 문단 묶음과 공급 파일의 관계를 오프라인으로 확인
'use strict';
const fs=require('node:fs'),ok=require('node:assert/strict'),path=require('node:path');
const db=require('../web/filings.json'),dates=require('../web/filing-dates.js'),sec=require('../docs/sec_check.json'),R=require('../web/review.js');
const doc=fs.readFileSync(path.join(__dirname,'../docs/데이터와외부도구.md'),'utf8');
ok.deepEqual(db,R.db);
const baked=fs.readFileSync(path.join(__dirname,'../web/filings.js'),'utf8').split('window.KicFilings=')[1].trim().replace(/;$/,'');
ok.deepEqual(JSON.parse(baked),db);
ok.equal(Object.keys(db.sources).length,10);
ok.equal(db.passages.length,18);ok.equal(new Set(db.passages.map(x=>x.id)).size,18);
ok.equal(sec.results.length,18);
for(const [f,ref] of Object.entries(db.sources)){
 const date=dates[f],url=new URL(ref.source),index=new URL(date.index);
 ok.equal(url.origin,'https://www.sec.gov');
 ok.equal(url.origin,index.origin);
 ok(url.pathname.endsWith('/'+f)&&index.pathname.endsWith('-index.htm'));
 ok(url.pathname.includes('/'+date.accession.replaceAll('-','')+'/'));
 ok.match(ref.sha256,/^[0-9a-f]{64}$/);
 ok(doc.includes(ref.source)&&doc.includes(date.index)&&doc.includes(date.filingDate));
 const texts=db.passages.filter(p=>p.file===f);ok(texts.length);
 for(const t of texts){
  ok.equal(t.end-t.start,t.text.length);
  const check=sec.results.find(p=>p.id===t.id);
  ok(check&&check.url===ref.source&&check.date===sec.date&&check.locator===t.where)
 }
}
console.log('10개 출처, 제출일과 원문 주소, 18개 발췌 위치, 공개 대조 목록 일치');

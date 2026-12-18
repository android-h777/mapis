// EU REACH — 계산 · 검사 모듈 (화면 없음, EU REACH 가이드 Part 2, 2026-12-18)
//   Compliance Item 하나에 조성 두 종류(Kind): P = REACH Composition Precursor, E = EU REACH Composition.
//   고른 CBOM 한 개에서 두 Kind 를 따로 계산한다 — 포함 원료 = CBOM 줄의 Type 이 Blend · Reagent · Separates.
//   기여량 = CBOM % × 원료 성분 % / 100, Substance ID 별로 합침. 100 으로 맞추는 Normalize 없음.
//   P 원본 = 원료의 Current P, 없으면 원료의 Current E(Fallback). E 원본 = 원료의 Current E(Fallback 없음).
//   원본이 없으면 그 Kind 만 BLOCK. 0.0001 % = 1 tick 정수로 계산. CBOM % 는 BOM Workspace 처럼 자리수 제한 없음(1e-7 % 단위로 받음).
//   반올림(판단 1): 성분별 4자리 내림 + 버린 나머지가 큰 성분부터 1 tick — 성분 합 = 정확한 합의 반올림 (Standard Normalization 과 같은 방식)
//   cmpReachCalc(lines, kind, ing) → {ok, code, rows, trace, issues, total, exact}
//     lines: [{cid, name, type, pct}] — 고른 CBOM 의 줄 그대로(제외 원료 포함)
//     ing  : {cid: {P:{ver, st, rows:[{sid, conc, ct}]}|null, E:{...}|null}} — 원료별 Current (st = ACTIVE 만 적격, 판단 2)
//   cmpReachCheck(rows, kind, o) → {ok, issues:[{code, msg, sid?}], total} — Update 검사
var CMP_RC_TK = 10000;                                  // 1 % = 10,000 tick
var CMP_RC_TYPES = ['Blend', 'Reagent', 'Separates'];   // 포함 원료 Type (CBOM 줄 기준)
var CMP_RC_CT = ['Active', 'Biocide'];                  // P 전용 REACH Component Type (가이드)

function cmpRcTk(v){ return Math.round(Number(v) * CMP_RC_TK); }
function cmpRcFmt(tk){ return tk == null ? '—' : (tk / CMP_RC_TK).toFixed(4); }
// 4자리까지의 0 이상 숫자 글자인가 — 빈 값 · 음수 · 5자리 이상 · 글자는 아님
function cmpRcNumOk(s){ return /^\d+(\.\d{1,4})?$/.test(String(s == null ? '' : s).trim()); }
// 원료 원본이 계산에 쓸 수 있는가 (판단 2: Current Active · 성분이 있고 값이 바름)
// CBOM % — 0 이상 100 이하 숫자면 자리수 상관없이 (BOM Workspace 가 받는 값 그대로), 1e-7 % 단위 정수로
var CMP_RC_PK = 10000000;
function cmpRcPct(v){ if(v == null || v === '') return null; var n = Number(v); return isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * CMP_RC_PK) : null; }
function cmpRcSrcOk(v){ return !!v && v.st === 'ACTIVE' && v.rows && v.rows.length > 0; }

function cmpReachCalc(lines, kind, ing){
  if(!lines) return {ok:false, code:'CBOM_REQUIRED', rows:[], trace:[], issues:['Select one source CBOM.']};
  var inc = lines.filter(function(l){ return CMP_RC_TYPES.indexOf(l.type) > -1; });
  if(!inc.length) return {ok:false, code:'NO_INCLUDED_INGREDIENT', rows:[], trace:[], issues:['No Blend, Reagent or Separates ingredient.']};
  var trace = [], issues = [], sums = {};
  lines.forEach(function(l){
    var t = {cid:l.cid, name:l.name, type:l.type, pct:l.pct, st:'', src:'', why:'', terms:[]};
    trace.push(t);
    if(CMP_RC_TYPES.indexOf(l.type) < 0){ t.st = 'Excluded'; return; }
    var pTk = cmpRcPct(l.pct);
    if(pTk == null){ t.st = 'Invalid'; issues.push(l.name+': invalid CBOM %'); return; }
    var g = ing[l.cid] || {}, pOk = cmpRcSrcOk(g.P), eOk = cmpRcSrcOk(g.E), v = null;
    if(kind === 'P'){
      if(pOk){ v = g.P; t.st = 'Direct'; }
      else if(eOk){ v = g.E; t.st = 'Fallback'; t.why = g.P ? 'Precursor '+g.P.ver+' is '+g.P.st.toLowerCase()+', not Current' : 'No Precursor created'; }
    } else if(eOk){ v = g.E; t.st = 'Direct'; }
    if(!v){
      t.st = 'Missing';
      t.why = kind === 'P' ? 'No eligible Precursor or EU REACH' : (g.E ? 'EU REACH '+g.E.ver+' is '+g.E.st.toLowerCase()+', not Current' : 'No EU REACH created');
      issues.push(l.name+': '+t.why); return;
    }
    t.src = (v === g.P ? 'Precursor ' : 'EU REACH ') + v.ver;
    var seen = {};
    v.rows.forEach(function(r){
      if(!r.sid || seen[r.sid] || !cmpRcNumOk(r.conc)){ issues.push(l.name+' '+t.src+': invalid or duplicate component '+(r.sid || '')); return; }
      seen[r.sid] = 1;
      var x = pTk * cmpRcTk(r.conc);   // 1e-11 %·% 단위 — 나중에 한 번만 나눔(중간 반올림 없음). 기여 % = x / 1e13
      t.terms.push({sid:r.sid, conc:Number(r.conc), x:x, ct:t.st === 'Fallback' ? '' : (r.ct || '')});
      var s = sums[r.sid] || (sums[r.sid] = {sid:r.sid, x:0, cts:{}, open:false});
      s.x += x;
      if(kind === 'P'){ if(t.st === 'Direct' && CMP_RC_CT.indexOf(r.ct) > -1) s.cts[r.ct] = 1; else s.open = true; }
    });
  });
  if(issues.length) return {ok:false, code:'SOURCE_INVALID_OR_MISSING', rows:[], trace:trace, issues:issues};
  // 반올림 — x / 1e9 = tick. 내림 + 큰 나머지 순 배분 (동률은 Substance ID 오름차순)
  var D = 1000000000, list = Object.keys(sums).sort().map(function(k){ return sums[k]; }), exact = 0, fl = 0;
  list.forEach(function(s){ s.tk = Math.floor(s.x / D); s.rest = s.x % D; exact += s.x; fl += s.tk; });
  var total = Math.floor((exact + D / 2) / D), left = total - fl;
  list.slice().sort(function(a, b){ return b.rest - a.rest || (a.sid < b.sid ? -1 : 1); }).slice(0, Math.max(left, 0)).forEach(function(s){ s.tk++; });
  var rows = list.map(function(s){
    var ks = Object.keys(s.cts), ct = kind !== 'P' ? '' : (ks.length === 1 && !s.open ? ks[0] : '');
    return {sid:s.sid, tk:s.tk, ct:ct, ctNote:kind !== 'P' ? '' : (ks.length > 1 ? 'Conflict' : (s.open ? 'Review' : ''))};
  });
  return {ok:true, code:'SIMULATED', rows:rows, trace:trace, issues:[], total:total, exact:exact / D};
}

// Update 검사 — rows: [{sid, conc(글자 그대로), ct}] · o: {known(sid)→bool, reasonNeed, reason, same}
function cmpReachCheck(rows, kind, o){
  o = o || {};
  var is = [], seen = {}, tot = 0;
  function add(code, msg, sid){ is.push({code:code, msg:msg, sid:sid || ''}); }
  if(!rows.length) add('EMPTY_UPDATE', 'Add at least one substance. An explicit 0% is allowed, an empty record is not.');
  rows.forEach(function(r){
    if(!r.sid || seen[r.sid] || (o.known && !o.known(r.sid))) add('INVALID_SUBSTANCE', 'Missing, unknown or duplicate Substance ID '+(r.sid || ''), r.sid);
    seen[r.sid] = 1;
    if(!cmpRcNumOk(r.conc)) add('INVALID_CONC', (r.sid || 'Row')+': enter a non-negative concentration (max 4 decimals)', r.sid);
    else tot += cmpRcTk(r.conc);
    if(kind === 'P' && CMP_RC_CT.indexOf(r.ct) < 0) add('REACH_TYPE_REQUIRED', (r.sid || 'Row')+': select a REACH Component Type', r.sid);
  });
  if(kind === 'P' && rows.length && tot < 100 * CMP_RC_TK) add('PRECURSOR_TOTAL_LT_100', 'Precursor total '+cmpRcFmt(tot)+'% is below 100%. Review the source and correct it with evidence, no automatic normalization.');
  if(o.reasonNeed && !String(o.reason || '').trim()) add('EVIDENCE_REQUIRED', 'Enter a reason or source evidence for the manual values.');
  if(o.same) add('NO_CHANGE', 'Same as the Current version, nothing to approve.');
  return {ok:!is.length, issues:is, total:tot};
}

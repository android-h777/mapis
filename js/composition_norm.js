// Composition — Standard Normalization 계산 모듈 (hoo 2026-12-17)
//   Upper 합이 100 을 넘을 때 Conc 만 100 으로 줄인다 — Upper · Lower 는 바꾸지 않음.
//   성분마다 보호 최소값 M = MAX(A 위험 고정, B 최대 감소, C Lower, D Threshold) 를 지키며
//   남은 성분을 비례로 줄이고, 한도를 넘는 성분은 M 에 고정한 뒤 다시 비례 → 4자리 내림 + 큰 나머지 순 1 tick 배분.
//   화면 없음 — Master(Governed Final) · Item 에서 같은 함수를 쓴다. 단위 % w/w, 계산은 0.0001 % = 1 tick 정수로.
//
//   cmpNormRun(rows, rule?) → {code, ok, rows, sumU, sumM, iters, round, msg, bad}
//     rows: [{id, name?, u, l?, h}]   u = Upper, l = Lower(없으면 null), h = 'Y' | 'N' | 그 밖(Unknown)
//     code: 막음 EMPTY · DUPLICATE · INVALID_RANGE · UNDER_100 · HAZ_UNKNOWN · MIN_GT_100 · RULE_INVALID · FINAL_FAIL
//           통과 PASS_EQUAL(ΣU = 100 → N = U) · PASS_MIN(ΣM = 100 → N = M) · SUCCESS(반복 계산 끝)

// Normalization Rule Master — 버전 목록(오래된 순, 마지막 = Active). Active 는 직접 고치지 않고 새 버전으로만 (화면 = composition_pop_norm.js nrOpen)
//   새로 활성화한 버전은 이 브라우저(localStorage cmpNormRule)에 남음 — 데모라 Draft → Review 없이 바로 활성화
var CMP_NORM_VERS = [{id:'NORM-STD', ver:'v1', n:1, eff:'2026-12-17', maxRed:25, hazCut:10, allHazEx:true, thr:[10, 5, 3, 2.5, 1, 0.3, 0.25, 0.1, 0.025], dp:4, reason:'Initial version'}];
try { var cmpNormSaved = JSON.parse(localStorage.getItem('cmpNormRule') || '[]'); if(cmpNormSaved.length) CMP_NORM_VERS = CMP_NORM_VERS.concat(cmpNormSaved); } catch(e){}
var CMP_NORM_RULE = CMP_NORM_VERS[CMP_NORM_VERS.length - 1];
function cmpNormLbl(){ return CMP_NORM_RULE.id + ' ' + CMP_NORM_RULE.ver; }
function cmpNormActivate(v){
  CMP_NORM_VERS.push(v); CMP_NORM_RULE = v;
  try { localStorage.setItem('cmpNormRule', JSON.stringify(CMP_NORM_VERS.slice(1))); } catch(e){}
}

var CMP_NORM_MSG = {
  EMPTY:'No substances to normalize.',
  DUPLICATE:'Duplicate or missing Substance ID.',
  INVALID_RANGE:'Invalid concentration range or precision.',
  UNDER_100:'Upper Limit total is below 100%.',
  HAZ_UNKNOWN:'Hazard classification unavailable.',
  MIN_GT_100:'Automatic normalization is not feasible.',
  RULE_INVALID:'Normalization rule is invalid.',
  FINAL_FAIL:'Normalization calculation failed. The result does not meet the calculation constraints.',
  PASS_EQUAL:'Upper Limit total is exactly 100% — Conc = Upper.',
  PASS_MIN:'Protected minimum total is exactly 100% — Conc = Minimum.',
  SUCCESS:'Normalized concentrations total 100.0000%.'
};

var CMP_NORM_TK = 10000;            // 1 % = 10,000 tick (0.0001 %)
var CMP_NORM_FULL = 100 * CMP_NORM_TK;

function cmpNormTk(v){ return Math.round(v * CMP_NORM_TK); }
function cmpNormPct(t){ return t / CMP_NORM_TK; }
function cmpNormIsTk(v){ return Math.abs(v * CMP_NORM_TK - Math.round(v * CMP_NORM_TK)) < 1e-6; }   // 4자리 넘는 값은 범위 오류
function cmpNormNum(v){ return v != null && v !== '' && isFinite(+v); }

// Threshold — Upper 이하에서 가장 큰 값 (없으면 0)
function cmpNormThr(uTk, rule){
  var best = 0;
  rule.thr.forEach(function(t){ var tk = cmpNormTk(t); if(tk <= uTk && tk > best) best = tk; });
  return best;
}

function cmpNormRuleOk(rule){
  return rule && rule.maxRed >= 0 && rule.maxRed <= 100 && rule.hazCut >= 0 && rule.hazCut <= 100 && Array.isArray(rule.thr)
    && rule.thr.every(function(t){ return t > 0 && t <= 100; })
    && rule.thr.filter(function(t, i){ return rule.thr.indexOf(t) === i; }).length === rule.thr.length;
}

function cmpNormRun(input, rule){
  rule = rule || CMP_NORM_RULE;
  var out = {code:'', ok:false, rule:rule.id + ' ' + rule.ver, rows:[], sumU:0, sumM:null, iters:[], round:null, bad:[]};
  function end(code, bad){ out.code = code; out.ok = /^(PASS_EQUAL|PASS_MIN|SUCCESS)$/.test(code); out.msg = CMP_NORM_MSG[code]; out.bad = bad || []; return out; }

  if(!cmpNormRuleOk(rule)) return end('RULE_INVALID');
  if(!input || !input.length) return end('EMPTY');

  // 1) 식별 · 범위 · 정밀도
  var seen = {}, dup = [];
  input.forEach(function(r){ var id = r.id == null ? '' : String(r.id); if(!id || seen[id]) dup.push(id || '(blank)'); seen[id] = 1; });
  if(dup.length) return end('DUPLICATE', dup);
  var badR = input.filter(function(r){
    if(!cmpNormNum(r.u) || +r.u < 0 || +r.u > 100 || !cmpNormIsTk(+r.u)) return true;
    if(r.l != null && r.l !== '' && (!cmpNormNum(r.l) || +r.l < 0 || +r.l > +r.u || !cmpNormIsTk(+r.l))) return true;
    return false;
  }).map(function(r){ return r.id; });
  if(badR.length) return end('INVALID_RANGE', badR);

  var rows = out.rows = input.map(function(r){
    var hasL = r.l != null && r.l !== '';
    return {id:String(r.id), name:r.name || String(r.id), u:+r.u, l:hasL ? +r.l : null, h:r.h === 'Y' || r.h === 'N' ? r.h : 'U',
            uTk:cmpNormTk(+r.u), lTk:hasL ? cmpNormTk(+r.l) : null};
  });
  var sumUTk = rows.reduce(function(t, r){ return t + r.uTk; }, 0);
  out.sumU = cmpNormPct(sumUTk);

  // 2) Upper 합
  if(sumUTk < CMP_NORM_FULL) return end('UNDER_100');
  if(sumUTk === CMP_NORM_FULL){ rows.forEach(function(r){ r.nTk = r.uTk; r.n = r.u; r.by = 'EQUAL'; }); return end('PASS_EQUAL'); }

  // 3) Hazardous — 100 을 넘으면 모르는 값이 있으면 막음
  var unk = rows.filter(function(r){ return r.h === 'U'; }).map(function(r){ return r.id; });
  if(unk.length) return end('HAZ_UNKNOWN', unk);
  var cutTk = cmpNormTk(rule.hazCut);
  out.allHaz = rule.allHazEx && rows.every(function(r){ return r.h === 'Y' && r.uTk < cutTk; });   // 전부 위험 · 전부 cutoff 미만이면 위험 고정 해제

  // 4) 보호 최소값 M = MAX(A, B, C, D) — 4자리 올림
  rows.forEach(function(r){
    r.a = !out.allHaz && r.h === 'Y' && r.uTk <= cutTk ? r.uTk : 0;
    r.b = Math.ceil(r.uTk * (100 - rule.maxRed) / 100);
    r.c = r.lTk == null ? 0 : r.lTk;
    r.d = cmpNormThr(r.uTk, rule);
    r.mTk = Math.max(r.a, r.b, r.c, r.d);
    r.lim = r.mTk === r.a && r.a ? 'A' : r.mTk === r.c && r.c ? 'C' : r.mTk === r.d && r.d ? 'D' : 'B';   // 무엇이 M 을 정했나(같으면 A > C > D > B 순으로 표기)
    r.m = cmpNormPct(r.mTk);
  });
  var sumMTk = rows.reduce(function(t, r){ return t + r.mTk; }, 0);
  out.sumM = cmpNormPct(sumMTk);
  if(sumMTk > CMP_NORM_FULL) return end('MIN_GT_100', rows.filter(function(r){ return r.mTk; }).map(function(r){ return r.id; }));
  if(sumMTk === CMP_NORM_FULL){ rows.forEach(function(r){ r.nTk = r.mTk; r.n = r.m; r.by = 'MIN'; }); return end('PASS_MIN'); }

  // 5) 반복 — 고정(처음엔 U = M 인 성분) 빼고 비례로 줄임, 감소 한도를 넘는 성분은 M 에 고정하고 다시
  rows.forEach(function(r){ if(r.uTk === r.mTk){ r.fixed = true; r.nTk = r.mTk; r.by = 'FIXED'; } });
  for(var guard = 0; guard <= rows.length; guard++){
    var rem = rows.filter(function(r){ return !r.fixed; });
    var T = CMP_NORM_FULL - rows.filter(function(r){ return r.fixed; }).reduce(function(t, r){ return t + r.nTk; }, 0);
    var R = rem.reduce(function(t, r){ return t + r.uTk; }, 0), S = rem.reduce(function(t, r){ return t + r.mTk; }, 0);
    var it = {n:out.iters.length + 1, fixed:rows.filter(function(r){ return r.fixed; }).map(function(r){ return r.id; }), T:cmpNormPct(T), R:cmpNormPct(R), S:cmpNormPct(S),
              need:cmpNormPct(R - T), cap:cmpNormPct(R - S), pass:S <= T && T <= R, newly:[]};
    out.iters.push(it);
    if(!it.pass) return end('FINAL_FAIL', ['iteration ' + it.n]);
    if(!rem.length){ if(T !== 0) return end('FINAL_FAIL', ['remaining target']); break; }
    if(R === 0){ if(T !== 0) return end('FINAL_FAIL', ['remaining target']); rem.forEach(function(r){ r.nTk = 0; }); break; }
    it.r = (R - T) / R;
    // 요구 감소량 U × r > 최대 감소량 U − M ⇔ U × (R − T) > (U − M) × R — 정수로 비교
    rem.forEach(function(r){ if(r.uTk * (R - T) > (r.uTk - r.mTk) * R){ r.fixed = true; r.nTk = r.mTk; r.by = 'LIMIT'; it.newly.push(r.id); } });
    if(it.newly.length) continue;
    // 6) 확정 — N = U × T / R 을 tick 으로 내림, 버린 나머지가 큰 성분부터 1 tick 씩(동률은 ID 오름차순)
    rem.forEach(function(r){ r.nTk = Math.floor(r.uTk * T / R); r.rest = (r.uTk * T) % R; r.by = 'PROP'; });
    var left = T - rem.reduce(function(t, r){ return t + r.nTk; }, 0);
    var elig = rem.filter(function(r){ return r.nTk + 1 <= r.uTk; }).sort(function(x, y){ return y.rest - x.rest || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0); });
    out.round = {residual:left, eligible:elig.length, alloc:[]};
    if(left < 0 || left > elig.length) return end('FINAL_FAIL', ['rounding']);
    elig.slice(0, left).forEach(function(r){ r.nTk++; out.round.alloc.push(r.id); });
    break;
  }
  // 7) 최종 검사 — M ≤ N ≤ U, Σ N = 100.0000
  var sumN = rows.reduce(function(t, r){ return t + r.nTk; }, 0);
  var off = rows.filter(function(r){ return r.nTk < r.mTk || r.nTk > r.uTk; }).map(function(r){ return r.id; });
  if(sumN !== CMP_NORM_FULL || off.length) return end('FINAL_FAIL', off.length ? off : ['total']);
  rows.forEach(function(r){ r.n = cmpNormPct(r.nTk); r.red = cmpNormPct(r.uTk - r.nTk); });
  return end('SUCCESS');
}

// Composition 상세 팝업 — Item Composition 카드 (참조 v265 Item Composition Wide Table · 수정 요청 16A~16J · 33~37장)
//   Item 하나 = 맥락 하나(Plant + Active CBOM + Applicability) — Active CBOM 마다 Plant Item 하나(IT.cur[맥락 key]). 작업 맥락은 Input 카드와 같이 씀(IN.wk)
//   상태: Current(확정 스냅샷) · Simulated(그 맥락 Input + Reaction Products 에서 바로 계산) · Update(Start Update 를 눌렀을 때만 생기는 초안 — 결재 대상)
//   Simulated = Input 그대로(Remains) + 반응 후 남은 반응물 + 남는 Reaction Products − 제거분 → 같은 성분 합침 → 남은 질량 기준 wt% (가이드 22장)
//   Master = 적용 중인 모든 Active Plant Item 의 성분별 가장 큰 Upper(Worst-case) → Conc = 100 × Upper / Σ Upper (수정 요청 16C)
//     Master 는 버전이 있는 확정 스냅샷(IT.m.cur) — 다시 계산한 결과가 실제로 달라질 때만 새 버전, 같으면 버전 유지 (16D)
//   CT(Component Type) · TS(Trade Secret) 는 모든 Plant Item · Master 공통 속성 — Update 가 열려 있을 때만 바꿈
//   Direct Item(새 조성 3rd Party · Waste) = 플랜트 · Master 없이 Item 하나만(key 'DIRECT')
//   결재는 통합 Approval 카드(itApItems)

var IT_SRC = ['Ingredient', 'Reagent', 'Process Aid', 'Clean-up', 'Filter Aid', 'Rxn Product', 'By-product', 'Side-product', 'Co-product'];
var IT_CT  = ['Active', 'Biocide', 'Bound', 'Impurity'];
var IT_TS  = ['Yes', 'Potential', 'No'];

var IT = {
  ready: false, direct: false,
  show: {},                                        // [맥락 key] = 같이 비교
  master: true,
  states: {cur:true, sim:true, upd:true},
  cur: {},                                         // [맥락 key] = {성분 key: {src:[], conc, upper}} — 확정 스냅샷(승인 때만 바뀜)
  upd: {},                                         // [맥락 key] = 같은 모양 — 열린 Update 초안
  ver: {},                                         // [맥락 key] = 확정된 Item 버전 번호
  basis: {},                                       // [맥락 key] = Update 초안을 무엇에서 시작했나 (Creation Basis)
  simAt: {},                                       // [맥락 key] = 그 Item 을 확정할 때의 Simulated — 이후 달라지면 Update Recommended
  ta: {},                                          // [맥락 key] = {cur, upd} — Technical Assessment (그 Item 맥락에 붙음)
  meta: {},                                        // [성분 key] = {name, cas, svhc}
  attrCur: {                                       // 공통 속성 확정값 (CAS 기준)
    '63148-62-9': {ct:'Active',   ts:'No'},
    '556-67-2':   {ct:'Impurity', ts:'Potential'},
    '541-02-6':   {ct:'Impurity', ts:'Potential'},
    '70131-67-8': {ct:'Active',   ts:'No'},
    '9006-65-9':  {ct:'Active',   ts:'No'},
    '9016-00-6':  {ct:'Active',   ts:'No'}
  },
  attrUpd: {},                                     // 공통 속성 바꾼 값 — 승인 때 확정
  m: {cur:null, ver:0, hist:[]},                   // Master — 확정 스냅샷 · 버전 · 이력
  mdView: 'cur'
};
// Direct Item 의 시작값 예시 — Supplier / Vendor · Technology 분석 조성에서 가져온 값
var IT_DIRECT_SEED = [
  {name:'Polydimethylsiloxane', cas:'63148-62-9', src:'Ingredient', conc:97.50, upper:99.00},
  {name:'Silicon dioxide (fumed silica)', cas:'112945-52-5', src:'Ingredient', conc:2.30, upper:3.00},
  {name:'Decamethylcyclopentasiloxane (D5)', cas:'541-02-6', src:'Ingredient', conc:0.12, upper:0.20},
  {name:'Octamethylcyclotetrasiloxane (D4)', cas:'556-67-2', src:'Ingredient', conc:0.08, upper:0.10}
];

function itKey(cas, name){ return cas && cas !== '—' ? cas : 'N:' + name; }
function itNum(x){ return x == null || x === '' ? '—' : (+x).toFixed(+x > 0 && +x < 0.1 ? 4 : 2); }
function itR(x){ return +(+x).toFixed(4); }
function itCopy(o){ return JSON.parse(JSON.stringify(o || {})); }
function itEsc(t){ return $('<div>').text(String(t == null ? '' : t)).html().replace(/"/g, '&quot;'); }
function itLocked(){ return apLocked() || itBlocked(itWk()); }
function itPl(n, w){ return n+' '+w+(n === 1 ? '' : 's'); }

// ── 맥락 — Input 카드와 같은 목록 · 같은 작업 맥락 ──
function itCi(){ return (typeof CMP_ACTIVE !== 'undefined' && CMP_ACTIVE && CMP_ACTIVE.ci) || 'E14P60K'; }
function itC(k){ return k === 'DIRECT' ? {key:'DIRECT', plant:'', direct:true, noActive:true} : bwCtx(k); }
// 작업 맥락 — 수정 모드 = Input 과 같은 요청 대상 CBOM · 보기 모드 = 이 카드에서 체크한 맥락 중 맨 위 (체크는 최소 하나)
function itWk(){
  if(IT.direct) return 'DIRECT';
  if(IN.editMode) return IN.wk;
  var l = itCtxList(), f = l.find(function(c){ return IT.show[c.key]; });
  if(!f){ f = l.find(function(c){ return c.key === IN.wk; }) || l[0]; if(f) IT.show[f.key] = true; }
  return f ? f.key : IN.wk;
}
function itCtxList(){ return IT.direct ? [] : inCtxList(); }
function itKeys(){ return IT.direct ? ['DIRECT'] : itCtxList().map(function(c){ return c.key; }); }
// Item ID — CBOM 코드의 플랜트 · 순번을 그대로 (CB-E14P60K-LV01-001 → ITEM-LV01-001)
function itId(k){
  if(k === 'DIRECT') return 'ITEM-'+itCi()+'-001';
  var c = bwCtx(k), code = (c.noActive && BW_DRAFT[k] && BW_DRAFT[k].code) || c.cbom;
  return 'ITEM-'+code.split('-').slice(-2).join('-');
}
function itMasterId(){ return 'MASTER-ITEM-'+itCi(); }
function itTgt(k){ return (IT.direct ? 'Direct Item' : itC(k).plant)+' · '+itId(k); }
function itBlocked(k){ return !!cmpReqBlk(k); }   // 요청 대상 CBOM(Direct Item 은 DIRECT)이 아니면 보기 모드
function itAnyDraft(){ return Object.keys(IT.upd).length > 0; }
// 새 CBOM(아직 Active 없음)인데 Item 초안이 없음 — Item v1 이 있어야 승인할 수 있음 (1 Active CBOM → 1 Plant Item)
function itNeed(k){ return !IT.direct && !IT.ver[k] && !IT.upd[k] && !!BW_DRAFT[k]; }

// Source 자동 결정 (참조 itcDeriveSource)
function itSrcOf(beh, itype){
  if(beh === 'Reacts') return 'Reagent';
  if(beh === 'Excluded') return ({'Process Aid':'Process Aid', 'Clean-up':'Clean-up', 'Filter Aid':'Filter Aid'})[itype] || 'Process Aid';
  return 'Ingredient';
}
function itRpSrc(origin){ return ({'Rxn Product':'Rxn Product', 'By-product':'By-product', 'Co-product':'Co-product', 'Side product':'Side-product'})[origin] || 'Rxn Product'; }
// 성분 이름 — Input 쪽 이름 중 가장 짧은 것(같은 CAS 를 합칠 때), 반응 생성물 이름은 Input 에 없을 때만
function itMeta(key, name, cas, svhc, fromInput){
  var m = IT.meta[key];
  if(!m) IT.meta[key] = {name:name, cas:cas || '—', svhc:!!svhc, fromInput:!!fromInput};
  else {
    if(fromInput && (!m.fromInput || name.length < m.name.length)){ m.name = name; m.fromInput = true; }
    if(svhc) m.svhc = true;
  }
}

// ── Simulated — 그 맥락의 Input 행 + Reaction Products → 같은 성분 합침 → 남은 질량 기준 wt% ──
function itSimFrom(rows, rps){
  var acc = {}, order = [];
  function add(key, src, fin, finU){
    if(!(fin > 0)) return;
    var a = acc[key]; if(!a){ a = acc[key] = {src:[], conc:0, upper:0}; order.push(key); }
    a.conc += fin; a.upper += finU; if(a.src.indexOf(src) < 0) a.src.push(src);
  }
  rows.forEach(function(r){
    if(r.beh === 'Excluded') return;
    var res = r.res == null || r.res === '' ? 100 : +r.res;   // 여기 오는 행은 판단이 끝난 것만(itSimInfo) — Remains 는 100
    var key = itKey(r.cas, r.sub); itMeta(key, r.sub, r.cas, r.svhc, true);
    add(key, itSrcOf(r.beh, r.itype), r.conc * res / 100, (r.upper != null ? r.upper : r.conc) * res / 100);
  });
  (rps || []).forEach(function(p){
    var fin = (+p.conc || 0) * (p.resid == null ? 100 : +p.resid) / 100;
    var key = itKey(p.cas, p.sub); itMeta(key, p.sub, p.cas, false, false);
    add(key, itRpSrc(p.origin), fin, fin);
  });
  var tot = order.reduce(function(s, k){ return s + acc[k].conc; }, 0), f = tot > 0 ? 100 / tot : 1, out = {};
  order.forEach(function(k){ out[k] = {src:acc[k].src, conc:itR(acc[k].conc * f), upper:itR(acc[k].upper * f)}; });
  return out;
}
function itEngineRps(rows){
  var eng = inRpEngine(rows);
  return IN_AR.products.map(function(x){ return {sub:x.sub, cas:x.cas, conc:eng[x.sub], resid:100, origin:x.role === 'BYPRODUCT' ? 'By-product' : 'Rxn Product'}; });
}
// 반응 생성물 — Reaction Products 표를 고친 맥락은 그 표(Technology 확정값), 다른 맥락은 Applied Reaction 엔진 제안
function itRps(k, rows){
  if(k === IN_RP.ctx && IN_RP.upd) return IN.draft[k] ? IN_RP.upd : IN_RP.cur;
  return itEngineRps(rows);
}
// 그 맥락의 Input = Update 초안(있으면) 또는 Current. Behavior · Residual 판단이 빈 성분은 계산에서 빼고 개수만 알림(값을 추정하지 않음)
function itSimInfo(k){
  var rows = inRows(k, IN.draft[k] ? 'upd' : 'cur');
  function open(r){ return r.beh !== 'Excluded' && (!r.beh || ((r.beh === 'Reacts' || r.beh === 'Removed') && (r.res == null || r.res === ''))); }
  var miss = rows.filter(open).length, nr = IN.draft[k] ? inIssues(k).length : 0;
  return {map:itSimFrom(rows.filter(function(r){ return !open(r); }), itRps(k, rows)), miss:miss, nr:nr};
}
function itSim(k){ return itSimInfo(k).map; }
function itMapDiff(a, b){
  a = a || {}; b = b || {}; var n = 0, seen = {};
  function sig(v){ return v ? [(v.src || []).join('+'), itNum(v.conc), itNum(v.upper)].join('|') : ''; }
  Object.keys(b).forEach(function(k){ seen[k] = 1; var c = +b[k].conc || 0; if(c > 0 && sig(a[k]) !== sig(b[k])) n++; if(!(c > 0) && a[k]) n++; });
  Object.keys(a).forEach(function(k){ if(!seen[k]) n++; });
  return n;
}
// 이 Item 을 확정한 뒤로 Simulated 가 달라짐(위 카드 CBOM · Input · Reaction Products 가 바뀐 영향) — Update 를 권함(막지는 않음).
//   Current 와 견주지 않고 확정 때의 Simulated(IT.simAt)와 견줌 — Technology 가 일부러 다르게 확정한 값은 권고 대상이 아님
function itRec(k){ return !IT.direct && !IT.upd[k] && !!IT.ver[k] && itMapDiff(IT.simAt[k], itSim(k)) > 0; }

// 공통 속성
function itAttrCur(key){ return IT.attrCur[key] || {ct:'', ts:''}; }
function itAttrEff(key){ var u = IT.attrUpd[key] || {}, c = itAttrCur(key); return {ct:u.ct != null ? u.ct : c.ct, ts:u.ts != null ? u.ts : c.ts}; }
function itAttrDiff(){ return Object.keys(IT.attrUpd).filter(function(k){ var e = itAttrEff(k), c = itAttrCur(k); return e.ct !== c.ct || e.ts !== c.ts; }); }
function itAttrChanged(){ return itAttrDiff().length > 0; }

// ── Master — Worst-case Upper → 100% 로 맞춘 Conc (수정 요청 16C) ──
// 그 CBOM 이 어느 제조 맥락에든 적용되고 있나 — upd = Item 초안이 있는 새 CBOM 도 넣고 봄(승인되면 그렇게 됨)
function itResolve(p, v, upd){
  var cs = BW_CTX.filter(function(c){ return c.plant === p.key && (!c.noActive || (upd && BW_DRAFT[c.key] && IT.upd[c.key])); });
  return cs.find(function(c){ return c.scope === 'BOM_VARIANT_OVERRIDE' && c.skey === v.vid; })
      || cs.find(function(c){ return c.scope === 'MATERIAL_OVERRIDE' && c.skey === p.mat; })
      || cs.find(function(c){ return c.scope === 'PLANT_DEFAULT'; }) || null;
}
function itUsed(c, upd){ var p = bwPlant(c.plant); return p.vars.some(function(v){ return itResolve(p, v, upd) === c; }); }
// Master 로 모이는 맥락 = 적용 중인 Active Plant Item (Override 에 전부 가려진 CBOM 의 Item 은 빠짐)
function itMasterKeys(upd){
  return BW_CTX.filter(function(c){ return (upd ? (IT.upd[c.key] || IT.cur[c.key]) : IT.cur[c.key]) && (upd || !c.noActive) && itUsed(c, upd); }).map(function(c){ return c.key; });
}
function itMasterFrom(keys, valOf){
  var mx = {}, per = {}, order = [];
  keys.forEach(function(k){
    var m = valOf(k) || {};
    Object.keys(m).forEach(function(s){
      var v = m[s], c0 = +v.conc || 0; if(!(c0 > 0)) return;
      var u = v.upper == null || v.upper === '' ? c0 : +v.upper;
      (per[s] = per[s] || {})[k] = u;
      if(!mx[s]){ mx[s] = {upper:u, from:k}; order.push(s); } else if(u > mx[s].upper + 1e-9) mx[s] = {upper:u, from:k};
    });
  });
  var sum = order.reduce(function(a, s){ return a + mx[s].upper; }, 0), rows = {};
  order.forEach(function(s){ rows[s] = {upper:itR(mx[s].upper), conc:itR(sum > 0 ? 100 * mx[s].upper / sum : 0), from:mx[s].from}; });
  return {rows:rows, upperTotal:itR(sum), total:sum > 0 ? 100 : 0, keys:keys, per:per};
}
function itMasterCalc(upd){ return itMasterFrom(itMasterKeys(upd), upd ? function(k){ return IT.upd[k] || IT.cur[k]; } : function(k){ return IT.cur[k]; }); }
function itMasterCur(){ return IT.m.cur || {rows:{}, upperTotal:0, total:0, keys:[], per:{}}; }   // 확정된 Master 버전(스냅샷)
function itMasterUpd(){ return itMasterCalc(true); }                                              // Update 를 먼저 반영해 다시 계산한 후보
// 버전을 올릴 만한 차이 — 성분 집합 · Worst-case Upper · Conc · Worst-case 를 준 맥락 · Master 로 모이는 Plant Item 구성(버전 번호만 오른 것은 제외)
function itMasterSig(m){ return m.keys.slice().sort().join('+')+'|'+Object.keys(m.rows).sort().map(function(k){ var r = m.rows[k]; return k+':'+itNum(r.upper)+'/'+itNum(r.conc)+'@'+r.from; }).join(','); }
// 값은 같고 모이는 Plant Item 구성만 달라졌나
function itMasterSetOnly(){ var a = itMasterCur(), b = itMasterUpd(); return itMasterChanged() && itMasterSig({keys:[], rows:a.rows}) === itMasterSig({keys:[], rows:b.rows}); }
function itMdN(){ var a = itMasterCur().rows, b = itMasterUpd().rows, n = 0, all = {}; Object.keys(a).concat(Object.keys(b)).forEach(function(s){ all[s] = 1; });
  Object.keys(all).forEach(function(s){ if(!a[s] || !b[s] || itNum(a[s].upper) !== itNum(b[s].upper) || itNum(a[s].conc) !== itNum(b[s].conc) || a[s].from !== b[s].from) n++; }); return n; }
function itMasterChanged(){ return itMasterSig(itMasterCur()) !== itMasterSig(itMasterUpd()); }
// 후보가 서게 될 Plant Item 버전들 (초안이 있는 맥락은 다음 버전)
function itVerSet(keys, upd){ var o = {}; keys.forEach(function(k){ o[k] = (IT.ver[k] || 0) + (upd && IT.upd[k] ? 1 : 0); }); return o; }
function itVerTxt(o){ return Object.keys(o).map(function(k){ return itId(k).replace('ITEM-', '')+' v'+o[k]; }).join(' · ') || '—'; }

// ── Update 시작 · 버리기 (수정 요청 16E · 16F) ──
function itStart(basis, from){
  var k = itWk(); if(IT.upd[k] || itLocked() || itBlocked(k)) return;
  var si = basis === 'sim' ? itSimInfo(k) : null;
  var src = basis === 'cur' ? IT.cur[k] : basis === 'sim' ? si.map : basis === 'ex' ? IT.cur[from] : {};
  IT.upd[k] = itCopy(src);
  IT.basis[k] = {cur:'Copy Current', sim:'Copy Simulated', ex:'Copy Existing · '+(from ? itId(from).replace('ITEM-', '')+' v'+IT.ver[from] : ''), manual:'Manual'}[basis];
  if(!IT.direct) BW_TARGET = itC(k).plant;
  IT.states.upd = true;
  tlToast({html:itId(k)+' v'+((IT.ver[k] || 0) + 1)+' Draft started — '+IT.basis[k]+(si && si.miss ? ' · '+itPl(si.miss, 'Input substance')+' without a decision left out' : ''), type:'ok'});
  apDirty(); bwRender();
}
function itDiscard(){
  var k = itWk(); if(!IT.upd[k]) return;
  delete IT.upd[k]; delete IT.basis[k];
  if(!itAnyDraft()) IT.attrUpd = {};
  tlToast({html:itId(k)+' Update discarded'+(IT.ver[k] ? ' — v'+IT.ver[k]+' stays Current' : ''), type:'info'});
  bwRender();
}

// ── Add Substance — 성분 마스터 검색으로만(자유 입력 없음), 없으면 Request New Substance (수정 요청 16G) ──
//   모달은 Monomer 카드와 같이 씀 — cmpSubPickOpen(머리 꼬리말, 고른 뒤 할 일). 할 일이 false 를 돌려주면 모달을 닫지 않음
var IT_ADD = {sel:null, done:null};
function cmpSubPickOpen(lbl, done){
  IT_ADD.sel = null; IT_ADD.done = done; $('#itAddQ').val(''); itAddList();
  $('#itAddPlant').text(lbl);
  $('#itAddModal').modal('open'); setTimeout(function(){ $('#itAddQ').focus(); }, 250);
}
function itAddOpen(){ cmpSubPickOpen('· '+itTgt(itWk()), itAddApply); }
function itAddList(){
  var s = IT_ADD.sel;
  $('#itAddPicked').toggle(!!s).html(s ? '<span class="fontM">'+s.name+'</span><span class="font13 grey-text ml10">'+s.cas+' · '+s.ec+'</span><span class="roundBox bdGray ml10" data-tip="Canonical Substance ID">'+s.id+'</span>'
                                        + '<a href="javascript:;" class="jsItAddClear ml10" data-tip="Choose another substance"><i class="material-symbols-outlined tiny">close</i></a>' : '');
  $('#itAddFind').toggle(!s);
  if(s){ $('#itAddRes').hide(); return; }
  var q = $.trim($('#itAddQ').val()), hits = cmpSubFind(q).slice(0, 6);
  var pend = q ? CMP_SUBREQ.filter(function(r){ return (r.name+' '+r.cas+' '+r.ec).toLowerCase().indexOf(q.toLowerCase()) > -1; }) : [];
  $('#itAddRes').toggle(!!q);
  $('#itAddTbody').html(hits.map(function(x){
      return '<tr class="cPointer jsItAddPick" data-id="'+x.id+'"><td class="al fontM">'+x.name+'</td><td class="al nowrap">'+x.cas+'</td><td class="al nowrap">'+x.ec+'</td><td class="al nowrap">'+x.id+'</td></tr>'; }).join('')
    + pend.map(function(r){
      return '<tr><td class="al grey-text">'+itEsc(r.name)+'</td><td class="al nowrap grey-text">'+itEsc(r.cas || '—')+'</td><td class="al nowrap grey-text">'+itEsc(r.ec || '—')+'</td><td class="al nowrap"><span class="roundBox bdOrange" data-tip="'+r.id+' — pending Compliance / HazCom review. It can be added after the Substance Master is updated">Requested</span></td></tr>'; }).join('')
    + (hits.length || pend.length ? '' : '<tr><td colspan="4" class="ac grey-text">No match in the Substance Master</td></tr>'));
  $('#itAddNew').toggle(!!q && !hits.length && !pend.length);
}
function itAddSave(){
  var s = IT_ADD.sel;
  if(!s){ tlToast({html:'Select a substance from the Substance Master', type:'warn'}); return; }
  if(IT_ADD.done(s) !== false) $('#itAddModal').modal('close');
}
function itAddApply(s){
  var k = itWk(), key = itKey(s.cas, s.name);
  if(IT.upd[k][key]){ tlToast({html:s.name+' is already in this Update', type:'warn'}); return false; }
  itMeta(key, s.name, s.cas, false, true);
  IT.upd[k][key] = {src:[], conc:null, upper:null, sid:s.id};
  tlToast({html:s.name+' added to the Update — set Source / Conc / Upper / CT / TS', type:'ok'});
  apDirty(); bwRender();
}

// ── 검사 · 승인 ──
function itCheck(k){
  var d = IT.upd[k], issues = [], n = 0; if(!d) return issues;
  Object.keys(d).forEach(function(s){
    var v = d[s], c = v.conc === '' || v.conc == null ? 0 : +v.conc; if(!(c > 0)) return;
    n++;
    var a = itAttrEff(s), nm = (IT.meta[s] || {}).name || s;
    if(!(v.src && v.src.length)) issues.push('Source required ('+nm+')');
    if(v.upper == null || v.upper === '') issues.push('Upper required ('+nm+')');
    else if(+v.upper < c) issues.push('Upper < Conc ('+nm+')');
    if(!a.ct) issues.push('Component Type required ('+nm+')');
    if(!a.ts) issues.push('Trade Secret required ('+nm+')');
  });
  if(!n) issues.push('At least one substance with a concentration is required');
  else if(IT.ver[k] && !itDiff(k) && !itAttrChanged()) issues.push('No change vs '+itId(k)+' v'+IT.ver[k]+' — no new version needed');
  return issues;
}
function itDiff(k){ return itMapDiff(IT.cur[k], IT.upd[k]); }
function itOpen(){ return itAnyDraft() || itAttrChanged() || Object.keys(IT.ta).some(itTaChanged); }
// 승인 — Update 를 Current 로 (Conc 비었거나 0 인 줄은 뺌), Item 버전 +1
function itCommitCtx(k){
  var d = IT.upd[k]; if(!d) return;
  var nc = {}; Object.keys(d).forEach(function(s){ var v = d[s], c = +v.conc || 0; if(c > 0) nc[s] = {src:(v.src || []).slice(), conc:itR(c), upper:itR(v.upper == null || v.upper === '' ? c : +v.upper)}; });
  IT.cur[k] = nc; IT.ver[k] = (IT.ver[k] || 0) + 1;
  if(!IT.direct) IT.simAt[k] = itSim(k);
  delete IT.upd[k]; delete IT.basis[k];
}
function itCommitAttr(){ Object.keys(IT.attrUpd).forEach(function(s){ IT.attrCur[s] = itAttrEff(s); }); IT.attrUpd = {}; }
// Master — Plant Item 이 확정된 뒤 다시 계산해서, 달라졌을 때만 새 버전(이전 버전은 Superseded). 그때의 Plant Item 버전들을 같이 남김
function itCommitMaster(){
  var now = itMasterCalc(false);
  if(itMasterSig(now) === itMasterSig(itMasterCur())) return;
  IT.m.hist.forEach(function(h){ if(h.st === 'CURRENT') h.st = 'SUPERSEDED'; });
  IT.m.hist.push({ver:IT.m.ver + 1, st:'CURRENT', at:bwNow().slice(0, 10), from:itVerSet(now.keys, false), prev:IT.m.ver, ur:apReqShort()});
  IT.m.ver++; IT.m.cur = now;
}
// 통합 결재에 내놓는 변경 — Plant Item 초안마다 한 줄 → 공통 속성 → Master(달라질 때만) → Technical Assessment
function itApItems(){
  if(!IT.ready) return [];
  var out = [], card = 'pjContCard_4', lbl = 'Item Composition';
  itKeys().forEach(function(k){
    if(IT.upd[k]){
      var v = IT.ver[k] || 0, n = itDiff(k), cnt = Object.keys(IT.upd[k]).filter(function(s){ return +IT.upd[k][s].conc > 0; }).length;
      out.push({key:k, card:card, cardLbl:lbl, target:itTgt(k), change:v ? 'v'+v+' → v'+(v + 1)+' · '+(n ? itPl(n, 'substance')+' changed' : 'no changes yet') : 'New v1 · '+itPl(cnt, 'substance'),
                issues:itCheck(k), commit:function(){ itCommitCtx(k); }, done:itId(k)+' v'+(v + 1)+' committed'});
    } else if(itNeed(k)){
      out.push({key:k, card:card, cardLbl:lbl, target:itTgt(k), change:'Item Composition v1 required',
                issues:['The new CBOM '+bwDraftId(k)+' needs '+itId(k)+' v1 — Start Update'], commit:function(){}, done:itId(k)});
    }
  });
  if(itAttrChanged()) out.push({card:card, cardLbl:lbl, chip:'CT / TS', target:'Shared attributes · CT / TS', change:itPl(itAttrDiff().length, 'substance')+' changed', issues:[], commit:itCommitAttr, done:'CT / TS committed'});
  if(!IT.direct && itAnyDraft() && itMasterChanged()){
    var mv = IT.m.ver;
    out.push({card:card, cardLbl:lbl, chip:'Master', target:'Master · '+itMasterId(), change:(mv ? 'v'+mv+' → v'+(mv + 1) : 'New v1')+' · '+(itMasterSetOnly() ? 'contributing plant items changed' : itPl(itMdN(), 'substance')+(mv ? ' changed' : '')),
              issues:[], commit:itCommitMaster, done:'Master v'+(mv + 1)+' committed'});
  }
  itKeys().forEach(function(k){
    var chg = itTaChanged(k), is = IT.upd[k] || chg ? itTaCheck(k) : [];
    if(!chg && !is.length) return;
    out.push({key:k, card:card, cardLbl:lbl, chip:'SiH / PCAA', target:(IT.direct ? 'Direct Item' : itC(k).plant)+' · Technical Assessment · '+itId(k), change:chg ? itTaDiff(k).join(' · ') : 'assessment required',
              issues:is, commit:function(){ itTaCommit(k); }, done:'SiH / PCAA committed'});
  });
  return out;
}

// ── Technical Composition Assessment — SiH · PCAA (참조 TECH_ASSESS · 수정 요청 33~37장) ──
//   Item 다음 · Monomer 전, Technology 확인값. Legal/REACH 판단 아님. 어느 Item 맥락에서 평가했는지 같이 남김(Master 로 자동 합치지 않음)
var IT_SIH_BANDS = ['0–250 ppm', '>250 – <500 ppm', '>500 – <2500 ppm', '>2500 ppm'];
var IT_PCAA_YES = ['Partition coeff analogy - PDMS', 'Partition coeff analogy - Amino silicone', 'Partition coeff analogy - Hydrophilic silicone', 'Partition coeff analogy - Filled system (D4:silicone < 3%)', 'Partition coeff analogy - Filled system (D4:silicone > 4%)', 'Partition coeff analogy - Filled system emulsion', 'Partition coeff analogy - Emulsion with D4:silicone > 3%', 'Partition coeff analogy - PDMS emulsion', 'Partition coeff analogy - Aminosilicone emulsion', 'Partition coeff analogy - Hydrophobic silicone emulsion'];
var IT_PCAA_NO = ['No Part. coeff analogy - High amino content', 'No Part. coeff analogy - High amino content emulsion', 'No Part. coeff analogy - Hydrophilic silicone', 'No Part. coeff analogy - other silicone', 'No Part. coeff analogy - other silicone emulsion'];
var IT_TA_BLANK = {sih:'', band:'', ppm:'', follow:'', cat:''};
var IT_TA_LBL = {sih:'SiH', band:'SiH band', ppm:'SiH ppm', follow:'PCAA', cat:'Analogy category'};
function itTaOf(k){ return IT.ta[k] || (IT.ta[k] = {cur:null, upd:null}); }
function itTa(k){ var t = itTaOf(k); return t.upd || t.cur || IT_TA_BLANK; }
function itTaSet(f, v){
  var k = itWk(), t = itTaOf(k), base = t.cur || IT_TA_BLANK;
  if(!IT.direct && !bwOpen()) BW_TARGET = itC(k).plant;
  var u = t.upd = t.upd || itCopy(base); u[f] = v;
  if(f === 'sih' && v !== 'Yes'){ u.band = ''; u.ppm = ''; }
  if(f === 'follow'){ u.cat = ''; }
  if(JSON.stringify(u) === JSON.stringify(base)) t.upd = null;
  apDirty(); bwRender();
}
function itTaDiff(k){ var t = itTaOf(k), u = t.upd, c = t.cur || IT_TA_BLANK; return u ? Object.keys(IT_TA_LBL).filter(function(f){ return u[f] !== c[f]; }).map(function(f){ return IT_TA_LBL[f]; }) : []; }
function itTaChanged(k){ return itTaDiff(k).length > 0; }
// SiH 자동 감지 — 그 Item 의 성분 이름에 SiH 구조(수소 실록산 · Si-H)가 있는지. 프로토타입 규칙(참조도 이름 매칭) — 실제는 Substance Master 의 contains_sih
function itItemEff(k){ return IT.upd[k] || IT.cur[k] || {}; }
function itSihDetect(k){ return Object.keys(itItemEff(k)).some(function(s){ return /hydrogen ?siloxane|methylhydrogen|si-?h\b|\bsih\b|hydrido/i.test((IT.meta[s] || {}).name || ''); }); }
// PCAA — 그 Item 의 D4 농도가 250 ppm(0.025%) ~ 3% 이면 평가 필요
function itD4(k){ var r = itItemEff(k)['556-67-2']; return r ? +r.conc || 0 : 0; }
function itPcaaReq(k){ var d = itD4(k); return d >= 0.025 && d <= 3; }
function itSihBandOf(ppm){ return ppm <= 250 ? 0 : ppm < 500 ? 1 : ppm < 2500 ? 2 : 3; }
function itSihConflict(t){ var p = parseFloat(t.ppm); return t.sih === 'Yes' && t.band && !isNaN(p) && itSihBandOf(p) !== IT_SIH_BANDS.indexOf(t.band); }
function itTaCheck(k){
  var t = itTa(k), is = [], req = itPcaaReq(k);
  if(!t.sih) is.push('Contains SiH? required');
  if(t.sih === 'Yes' && !t.band) is.push('SiH band required');
  if(itSihConflict(t)) is.push('SiH '+t.ppm+' ppm conflicts with band '+t.band);
  if(req && !t.follow) is.push('PCAA — analogy followed? required');
  if(req && t.follow && !t.cat) is.push('PCAA — analogy category required');
  return is;
}
function itTaCommit(k){ var t = itTaOf(k); t.cur = itCopy(itTa(k)); t.upd = null; }
function itRenderTa(){
  var k = itWk(), T = itTaOf(k), t = itTa(k), c = T.cur || IT_TA_BLANK, det = itSihDetect(k), req = itPcaaReq(k), d4 = itD4(k);
  var has = !!(IT.upd[k] || IT.ver[k]);                       // 평가할 Item 이 있어야
  var lock = itLocked() || itBlocked(k) || !has;
  function bl(f){ return T.upd && t[f] !== c[f] ? ' blue-text' : ''; }
  function sel(f, opts, cls){
    if(lock) return '<span class="'+bl(f)+(bl(f) ? ' fontM' : '')+'">'+(t[f] || '—')+'</span>';
    return '<select class="browser-default ht25 jsItTa '+(cls || '')+(t[f] ? '' : ' inNeed')+bl(f)+'" data-f="'+f+'"><option value=""'+(t[f] ? '' : ' selected')+'>— Select —</option>'
         + opts.map(function(o){ return '<option'+(o === t[f] ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>';
  }
  function row(a, b){ return '<div class="row">'+a+(b || '<div class="col s6"></div>')+'</div>'; }
  function f(lbl, val){ return '<div class="col s2 ar pl0">'+lbl+'</div><div class="col s4 val">'+val+'</div>'; }
  // 어느 Item 에서 평가했나 — Item ID · 버전 · 상태 + 근거 Reaction Template (수정 요청 36장 lineage)
  var stChip = IT.upd[k] ? '<span class="roundBox bdBlue ml10">v'+((IT.ver[k] || 0) + 1)+' Update</span>' : (IT.ver[k] ? '<span class="roundBox bdGreen ml10">v'+IT.ver[k]+' Current</span>' : '<span class="roundBox bdGray ml10">No Item yet</span>');
  var rxn = IT.direct || (typeof CMP_ACTIVE !== 'undefined' && CMP_ACTIVE && cnSv('rxn') === 'na') ? '—' : '<span data-tip="Source Reaction Template of this context’s Applied Reaction — supplies the assessment rules, the result is confirmed here">'+inArTplLbl(inAr(k))+'</span>';
  var h = row(f('Item Composition', '<div class="fLine vCenter"><span>'+itTgt(k)+'</span>'+stChip+'</div>'), f('Reaction Template', rxn));
  if(!has){ $('#itTa').html(h); return; }
  h += row(f('Contains SiH?', '<div class="fLine vCenter">'+sel('sih', ['Yes', 'No'], 'itTaYn')
            + '<span class="roundBox ml10 '+(det ? 'bdOrange' : 'bdGray')+'" data-tip="Prototype name match — production uses the Substance Master contains_sih flag">'+(det ? 'SiH structure detected' : 'No SiH structure detected')+'</span></div>'),
            t.sih === 'Yes' ? f('SiH Band', sel('band', IT_SIH_BANDS, 'itTaBand')) : '');
  if(t.sih === 'Yes'){
    var ppm = lock ? '<span class="'+bl('ppm')+'">'+(t.ppm || '—')+'</span>'
            : '<div class="aniInput itTaPpm"><input type="text" class="browser-default ar jsItTaPpm'+bl('ppm')+'" value="'+itEsc(t.ppm)+'" placeholder="ppm"><span class="focus-border"></span></div>';
    h += row(f('Max SiH (ppm) <i class="material-icons helpTooltip" data-tip="Maximum expected / test value, if available · 1 cc H₂/g = 44.6 ppm H₂">help</i>',
               '<div class="fLine vCenter">'+ppm+(itSihConflict(t) ? '<span class="orange-text ml10">Conflicts with the selected band</span>' : '')+'</div>'));
  }
  h += row(f('D4 Concentration', '<div class="fLine vCenter"><span>'+(d4 > 0 ? d4.toFixed(3)+' %' : 'not present')+'</span>'
            + '<span class="roundBox ml10 '+(req ? 'bdOrange' : 'bdGray')+'" data-tip="Calculated from this Item Composition — PCAA applies when D4 is between 250 ppm and 3%">'+(req ? 'PCAA Required' : 'PCAA Not Applicable')+'</span></div>'),
           req ? f('Analogy Followed?', sel('follow', ['Yes', 'No'], 'itTaYn')) : '');
  if(req && t.follow) h += row('<div class="col s2 ar pl0">Analogy Category</div><div class="col s10 val">'+sel('cat', t.follow === 'Yes' ? IT_PCAA_YES : IT_PCAA_NO, 'itTaCat')+'</div>', ' ');
  $('#itTa').html(h);
}

// ── Item Composition Contexts — 맥락 고르기(행 = 작업 맥락 · Input 카드와 같이 움직임, 체크 = 같이 비교) (수정 요청 16H) ──
function itChips(a){ return a.map(function(x, i){ return i ? x.replace('class="roundBox', 'class="roundBox ml5') : x; }).join(''); }
function itRenderCtx(){
  $('#itCtxSec').toggle(!IT.direct);
  if(IT.direct) return;
  var wk = itWk(), mk = itMasterKeys(false);
  $('#itCtxBody').html(itCtxList().map(function(c){
    var k = c.key, on = !!IN.editMode && k === wk, bd = BW_DRAFT[k], d = IT.upd[k], p = bwPlant(c.plant);
    var sel = on ? '<span class="roundBox bdOrange inTgt" data-tip="Update Request target — edited here; check other rows to compare"><i class="material-symbols-outlined">check</i></span>'
                 : '<label class="chkCenter" data-tip="Compare side by side"><input type="checkbox" class="filled-in jsItShow" data-k="'+k+'"'+(IT.show[k] ? ' checked' : '')+'/><span></span></label>';
    var cbom = c.noActive ? (bd.code || c.cbom)+'<span class="roundBox bdGray ml10">'+bd.ver+' DRAFT</span>'
                          : c.cbom+' '+c.ver+(bd ? '<span class="roundBox bdGray ml10" data-tip="Working revision exists">'+bd.ver+' DRAFT</span>' : '');
    var appl = bwScopeChip(c) + (!c.noActive && mk.indexOf(k) < 0 ? '<span class="roundBox bdGray ml5" data-tip="Active, but not applied to Mat '+p.mat+' — a more specific Override covers every MFG BOM Variant. Its Item is not rolled up into the Master">Not applied</span>' : '');
    var item = itId(k)+(IT.ver[k] ? ' v'+IT.ver[k] : '')+(d ? '<span class="roundBox bdBlue ml10">v'+((IT.ver[k] || 0) + 1)+' DRAFT</span>' : '');
    var st = [];
    if(IT.ver[k]) st.push('<span class="roundBox bdGreen">CURRENT</span>');
    if(d) st.push('<span class="roundBox bdBlue">'+(apLocked() ? 'IN APPROVAL' : 'UPDATE')+'</span>');
    if(itRec(k)) st.push('<span class="roundBox bdOrange" data-tip="Simulated differs from Current — an upstream change (CBOM · Input · Reaction Products) affects this Item">Update Recommended</span>');
    if(itNeed(k)) st.push('<span class="roundBox bdRed" data-tip="A new CBOM needs its Item Composition v1 before the request can be submitted">v1 required</span>');
    return '<tr class="jsItCtx'+(on ? ' inCtxOn' : ' cPointer')+'" data-k="'+k+'"><td class="ac">'+sel+'</td><td class="al fontM">'+c.plant+'</td><td class="al nowrap">'+cbom+'</td>'
         + '<td class="al nowrap">'+appl+'</td><td class="al nowrap">'+item+'</td><td class="al nowrap">'+itChips(st)+'</td></tr>';
  }).join(''));
}

// ── 작업 맥락 머리 — 어떤 Item 인지 + Update 를 시작하는 버튼 ──
function itBtn(cls, icon, lbl, tip, id){
  return '<a href="javascript:;" class="ml5 waves-effect waves-light hBtn hSmall '+cls+'"'+(id ? ' id="'+id+'"' : '')+(tip ? ' data-tip="'+tip+'"' : '')+'><i class="material-symbols-outlined left">'+icon+'</i><span class="label">'+lbl+'</span></a>';
}
function itRenderHead(){
  var k = itWk(), c = itC(k), d = IT.upd[k], v = IT.ver[k], lock = apLocked();
  var h = '<span class="inHdTxt">'+(IT.direct ? itId(k) : c.plant+' · '+itId(k))+'</span>'
        + (IT.direct ? '<span class="roundBox bdGray ml10" data-tip="Single item — no plant, CBOM or Master roll-up">Direct Item</span>' : bwScopeChip(c, 'ml10'))
        + (v && !d ? '<span class="roundBox bdGreen ml5">Current v'+v+'</span>' : '')
        + (d ? '<span class="roundBox bdBlue ml5">v'+((v || 0) + 1)+' DRAFT</span><span class="roundBox bdGray ml5" data-tip="Creation Basis — what this Update Draft was started from">Basis · '+itEsc(IT.basis[k] || '—')+'</span>' : '')
        + (itRec(k) ? '<span class="roundBox bdOrange ml5" data-tip="Simulated differs from Current — Start Update to bring the change into a governed draft">Update Recommended</span>' : '')
        + (itNeed(k) ? '<span class="roundBox bdRed ml5" data-tip="A new CBOM needs its Item Composition v1 — Start Update">v1 required</span>' : '');
  $('#itHd').html(h);
  var bar = '';
  if(!lock){
    if(d && !itBlocked(k)){
      if(!(IT.direct && !v)) bar += itBtn('hViva', 'close', 'Discard Update', '', 'itDiscardBtn');
      bar += itBtn('hBlue', 'send', 'Validate &amp; Submit Request', 'Checks every open change of this Update Request and submits it for approval', 'itSubmitBtn');
    } else if(itBlocked(k)){
      bar = '';   // 보기 모드 · 요청 대상 아님 — 편집 버튼 없음
    } else {
      var opts = (v ? [['cur', '', 'Copy Current']] : []).concat(IT.direct ? [] : [['sim', '', 'Copy Simulated']])
        .concat(itKeys().filter(function(x){ return x !== k && IT.ver[x]; }).map(function(x){ return ['ex', x, 'Copy Existing · '+itId(x).replace('ITEM-', '')]; }))
        .concat([['manual', '', 'Manual']]);
      bar = '<a href="javascript:;" class="ml5 waves-effect waves-light hBtn hSmall hGreen dropdown-trigger" id="itStartBtn" data-target="itStartMenu"><i class="material-symbols-outlined left">add</i><span class="label">Start Update</span></a>'
          + '<ul id="itStartMenu" class="dropdown-content">'+opts.map(function(o){ return '<li><a href="javascript:;" class="jsItStart" data-b="'+o[0]+'" data-f="'+o[1]+'">'+o[2]+'</a></li>'; }).join('')+'</ul>';
    }
  }
  $('#itBar').html(bar);
  var t = document.getElementById('itStartBtn');
  if(t && window.M && M.Dropdown){ try { M.Dropdown.init(t, {constrainWidth:false, coverTrigger:false, alignment:'right'}); } catch(e){} }
}

// ── 상태 보이기(있는 상태만) · Master + 오른쪽 도구 ──
function itRenderSel(){
  var k = itWk();
  function cb(cls, key, on, lbl){ return '<label class="mr20"><input type="checkbox" class="filled-in '+cls+'" data-k="'+key+'"'+(on ? ' checked' : '')+'/><span>'+lbl+'</span></label>'; }
  var has = [[itKeys().some(function(x){ return IT.ver[x] && (x === k || IT.show[x]); }), 'cur', 'Current'], [!IT.direct, 'sim', 'Simulated'], [!!IT.upd[k], 'upd', 'Update']].filter(function(x){ return x[0]; });
  var h = has.length > 1 ? has.map(function(x){ return cb('jsItState', x[1], IT.states[x[1]], x[2]); }).join('') : '';   // 상태가 하나뿐이면 고를 게 없음
  if(has.length === 1) IT.states[has[0][1]] = true;
  if(!IT.direct && (IT.m.ver || itAnyDraft())) h += (h ? '<span class="inSelDiv"></span>' : '')+cb('jsItMaster', 'M', IT.master, 'Master');
  $('#itSel').html(h);
  var tool = '';
  if(IT.upd[k] && !itLocked()) tool += itBtn('', 'add', 'Add Substance', 'Search the Substance Master', 'itAddBtn');
  if(!IT.direct && (IT.m.ver || itAnyDraft())){
    tool += itBtn('jsItMd', 'account_tree', 'Master Derivation', 'Worst-case Upper per substance → normalized Master Conc · version history');
    if(itAnyDraft()) tool += itBtn('jsItMd jsItMdImp', 'compare_arrows', 'Update Impact', 'Master recalculated with the open Update — is a new Master version needed?');
  }
  $('#itTool').html(tool);
}

// ── 넓은 표 — 맥락(작업 맥락 + 비교) × 상태 + Master ──
function itRenderMx(){
  var wk = itWk(), st = IT.states, lock = itLocked(), $t = $('#itMx');
  var groups = [];
  (IT.direct ? ['DIRECT'] : [wk].concat(itKeys().filter(function(k){ return k !== wk && IT.show[k]; }))).forEach(function(k){
    var parts = [];
    if(st.cur && IT.ver[k]) parts.push({mode:'cur', map:IT.cur[k]});
    if(st.sim && !IT.direct){ var si = itSimInfo(k); parts.push({mode:'sim', map:si.map, info:si}); }
    if(k === wk && st.upd && IT.upd[k]) parts.push({mode:'upd', map:IT.upd[k]});
    if(parts.length) groups.push({k:k, parts:parts});
  });
  var mParts = [], mc = itMasterCur(), mu = itMasterUpd(), mChg = itMasterChanged();
  if(IT.master && !IT.direct){
    if(st.cur && IT.m.ver) mParts.push({mode:'cur', m:mc});
    if(st.upd && itAnyDraft()) mParts.push({mode:'upd', m:mu});
  }
  if(!groups.length && !mParts.length){ $t.find('thead').html(''); $t.find('tbody').html('<tr><td class="ac grey-text">'+(IT.direct ? 'No Item Composition yet' : 'No state selected')+'</td></tr>'); return; }

  // 행 = 보이는 상태들의 성분 합집합, 큰 농도 순
  var keys = {};
  groups.forEach(function(g){ g.parts.forEach(function(p){ Object.keys(p.map || {}).forEach(function(x){ keys[x] = 1; }); }); });
  mParts.forEach(function(p){ Object.keys(p.m.rows).forEach(function(x){ keys[x] = 1; }); });
  var w0 = groups[0] && groups[0].k === wk ? groups[0].parts : [];
  function big(x){ for(var i = w0.length - 1; i >= 0; i--){ var v = w0[i].map[x]; if(v && +v.conc > 0) return +v.conc; } return +(mc.rows[x] || mu.rows[x] || {}).conc || 0; }
  var order = Object.keys(keys).sort(function(a, b){ return big(b) - big(a); });

  var stCls = {cur:'', sim:' itSimHead', upd:' itEditHead'}, tdCls = {cur:' itCur', sim:' itSimCell', upd:' itEditCell'};
  var attrTip = 'Shared attribute — one value for every plant item and the Master. Changed only through an Update';
  var h1 = '<tr><th class="al nowrap" rowspan="3">Substance / CAS</th><th class="al nowrap" rowspan="3"><span data-tip="Component Type · '+attrTip+'">CT</span></th><th class="al nowrap" rowspan="3"><span data-tip="Trade Secret · '+attrTip+'">TS</span></th>'
    + groups.map(function(g){ var c = itC(g.k);
        return '<th class="ac nowrap itGs" colspan="'+(g.parts.length * 3)+'"><div class="fLine vCenter hCenter">'+(IT.direct ? itId(g.k) : c.plant+' · '+itId(g.k)+bwScopeChip(c, 'ml10'))+'</div></th>'; }).join('')
    + (mParts.length ? '<th class="ac nowrap itGs" colspan="'+(mParts.length * 2)+'"><span data-tip="Worst-case Upper across the applied Active plant items · Conc = 100 × Upper / Σ Upper · '+itMasterId()+'">Master</span></th>' : '') + '</tr>';
  var h2 = '<tr>' + groups.map(function(g){ return g.parts.map(function(p){
      var t = p.mode === 'cur' ? 'Current<span class="roundBox bdGreen ml10">v'+IT.ver[g.k]+'</span>'
            : p.mode === 'sim' ? 'Simulated'+(p.info.miss || p.info.nr ? '<span class="roundBox bdOrange ml10" data-tip="'+(p.info.miss ? itPl(p.info.miss, 'Input substance')+' without a Behavior / Residual decision left out' : '')+(p.info.miss && p.info.nr ? ' · ' : '')+(p.info.nr ? itPl(p.info.nr, 'ingredient')+' not exploded (Source Not Ready)' : '')+'">PROVISIONAL</span>' : '')
            : 'Update<span class="roundBox bdGray ml10">v'+((IT.ver[g.k] || 0) + 1)+' DRAFT</span>'+cmpEditChip(lock);
      return '<th class="ac nowrap itGs'+stCls[p.mode]+'" colspan="3"><div class="fLine vCenter hCenter">'+t+'</div></th>'; }).join(''); }).join('')
    + mParts.map(function(p){
      var t = p.mode === 'cur' ? 'Current<span class="roundBox bdGreen ml10">v'+IT.m.ver+'</span>'
            : 'Update'+(mChg ? '<span class="roundBox bdBlue ml10" data-tip="The recalculated Master differs — a new version is committed with this request">v'+(IT.m.ver + 1)+' CANDIDATE</span>'
                             : '<span class="roundBox bdGray ml10" data-tip="The recalculated Master is identical — v'+IT.m.ver+' stays Current">No change</span>');
      return '<th class="ac nowrap itGs" colspan="2"><div class="fLine vCenter hCenter">'+t+'</div></th>'; }).join('') + '</tr>';
  var h3 = '<tr>' + groups.map(function(g){ return g.parts.map(function(p){ var c = stCls[p.mode];
      return '<th class="al nowrap itGs'+c+'"'+(p.mode === 'sim' ? ' data-tip="Calculated live from this context’s Input &amp; Reaction Products"' : '')+'>Src</th><th class="ar nowrap'+c+'">Conc</th><th class="ar nowrap'+c+'">Upper</th>'; }).join(''); }).join('')
    + mParts.map(function(){ return '<th class="ar nowrap itGs" data-tip="Worst-case Upper">Upper</th><th class="ar nowrap" data-tip="Normalized Master Conc">Conc</th>'; }).join('') + '</tr>';
  $t.find('thead').html(h1 + h2 + h3);

  var editing = !!IT.upd[wk] && !lock && st.upd;
  function srcTxt(v){ return v && v.src && v.src.length ? v.src.join(' + ') : '—'; }
  function n(v){ return v == null || v === '' ? '' : itNum(v); }
  function sel(cls, key, opts, val, blue){
    var all = val && opts.indexOf(val) < 0 ? [val].concat(opts) : opts;
    return '<select class="browser-default ht25 '+cls+(val ? '' : ' inNeed')+(blue ? ' blue-text' : '')+'" data-k="'+itEsc(key)+'">'+(val ? '' : '<option value="" selected>— Select —</option>')
         + all.map(function(o){ return '<option'+(o === val ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>';
  }
  var tot = {};
  function sum(id, v){ if(v && +v.conc > 0){ tot[id] = tot[id] || {c:0, u:0}; tot[id].c += +v.conc; tot[id].u += (v.upper == null || v.upper === '' ? 0 : +v.upper); } }
  var body = order.map(function(key){
    var m = IT.meta[key] || {name:key, cas:'—'}, ac = itAttrCur(key), ae = itAttrEff(key);
    var tr = '<tr data-k="'+itEsc(key)+'"><td class="al itName"><span class="fontM">'+m.name+'</span>'+(m.svhc ? '<span class="roundBox bdRed ml5">SVHC</span>' : '')+'<div class="font13 grey-text">'+m.cas+'</div></td>';
    if(editing){ tr += '<td class="al">'+sel('jsItAttr', key, IT_CT, ae.ct, ae.ct !== ac.ct).replace('class="browser-default', 'data-f="ct" class="browser-default')+'</td>'
                    + '<td class="al">'+sel('jsItAttr', key, IT_TS, ae.ts, ae.ts !== ac.ts).replace('class="browser-default', 'data-f="ts" class="browser-default')+'</td>'; }
    else tr += '<td class="al nowrap'+(ae.ct !== ac.ct ? ' blue-text fontM' : '')+'">'+(ae.ct || '—')+'</td><td class="al nowrap'+(ae.ts !== ac.ts ? ' blue-text fontM' : '')+'">'+(ae.ts || '—')+'</td>';
    groups.forEach(function(g){
      var c = IT.ver[g.k] ? IT.cur[g.k][key] : null;
      g.parts.forEach(function(p){
        var v = p.map[key], id = g.k+p.mode;
        if(p.mode === 'cur'){ sum(id, v); tr += '<td class="al font13 itSrc itCur itGs">'+(v ? srcTxt(v) : '—')+'</td><td class="ar itCur">'+itNum(v && v.conc)+'</td><td class="ar itCur">'+itNum(v && v.upper)+'</td>'; return; }
        // Current 와 다르면 파랑 — 위 카드(BOM · Input)에서 바뀐 영향 / Update 에서 고친 값
        function bl(f){ return v && (!c || (f === 'src' ? srcTxt(c) !== srcTxt(v) : n(c[f]) !== n(v[f]))); }
        if(p.mode === 'sim'){ sum(id, v);
          tr += '<td class="al font13 itSrc itSimCell itGs'+(bl('src') ? ' blue-text' : '')+'">'+(v ? srcTxt(v) : '—')+'</td><td class="ar itSimCell'+(bl('conc') ? ' blue-text' : '')+'">'+itNum(v && v.conc)+'</td><td class="ar itSimCell'+(bl('upper') ? ' blue-text' : '')+'">'+itNum(v && v.upper)+'</td>'; return; }
        if(!v){ tr += '<td class="al itEditCell grey-text itGs" colspan="3">—</td>'; return; }
        sum(id, v);
        if(!editing){ tr += '<td class="al font13 itSrc itEditCell itGs'+(bl('src') ? ' blue-text fontM' : '')+'">'+srcTxt(v)+'</td><td class="ar itEditCell'+(bl('conc') ? ' blue-text fontM' : '')+'">'+itNum(v.conc)+'</td><td class="ar itEditCell'+(bl('upper') ? ' blue-text fontM' : '')+'">'+itNum(v.upper)+'</td>'; return; }
        var sv = v.src && v.src.length ? v.src.join(' + ') : '';
        tr += '<td class="al itEditCell itGs">'+sel('jsItSrc', key, IT_SRC, sv, bl('src'))+'</td>'
            + '<td class="ar itEditCell"><div class="aniInput inNumIn"><input type="text" class="browser-default ar jsItNum'+(bl('conc') ? ' blue-text' : '')+'" data-f="conc" value="'+(v.conc == null || v.conc === '' ? '' : itNum(v.conc))+'" placeholder="—"><span class="focus-border"></span></div></td>'
            + '<td class="ar nowrap itEditCell"><div class="fLine vCenter hFlexEnd"><div class="aniInput inNumIn"><input type="text" class="browser-default ar jsItNum'+(bl('upper') ? ' blue-text' : '')+((+v.conc > 0) && (v.upper == null || v.upper === '' || +v.upper < +v.conc) ? ' inNeed' : '')+'" data-f="upper" value="'+(v.upper == null || v.upper === '' ? '' : itNum(v.upper))+'" placeholder="—"><span class="focus-border"></span></div>'
            + '<a href="javascript:;" class="jsItDel ml5" data-tip="Remove from Update"><i class="material-symbols-outlined tiny">close</i></a></div></td>';
      });
    });
    var r1 = mc.rows[key];
    mParts.forEach(function(p){
      var r = p.m.rows[key];
      if(p.mode === 'cur'){ tr += '<td class="ar itGs itCur">'+itNum(r && r.upper)+'</td><td class="ar itCur">'+itNum(r && r.conc)+'</td>'; return; }
      function mb(f){ return r && (!r1 || n(r1[f]) !== n(r[f])) ? ' blue-text fontM' : ''; }
      tr += '<td class="ar itGs'+mb('upper')+'"'+(r ? ' data-tip="Worst-case from '+itId(r.from)+'"' : '')+'>'+itNum(r && r.upper)+'</td><td class="ar'+mb('conc')+'">'+itNum(r && r.conc)+'</td>';
    });
    return tr + '</tr>';
  }).join('');
  // TOTAL
  body += '<tr class="fontB itTot"><td class="al fontB" colspan="3">TOTAL</td>' + groups.map(function(g){ return g.parts.map(function(p){
    var x = tot[g.k+p.mode], cls = p.mode === 'cur' ? '' : tdCls[p.mode];
    return '<td class="itGs'+cls+'"></td><td class="ar fontB'+cls+'">'+(x ? x.c.toFixed(2) : '—')+'</td><td class="ar fontB'+cls+'">'+(x ? x.u.toFixed(2) : '—')+'</td>';
  }).join(''); }).join('') + mParts.map(function(p){
    return '<td class="ar fontB itGs">'+(p.m.upperTotal ? p.m.upperTotal.toFixed(2) : '—')+'</td><td class="ar fontB">'+(p.m.upperTotal ? p.m.total.toFixed(2) : '—')+'</td>';
  }).join('') + '</tr>';
  $t.find('tbody').html(body);
  itStick();
}
// 앞 세 열 고정 + 머리 세 줄 (BOM · Input 과 같은 방식)
function itStick(){
  var $t = $('#itMx'), heads = $t.find('thead tr:first th').slice(0, 3), lefts = [0];
  if(heads.length < 3) return;
  var top = 0;
  $t.find('thead tr').each(function(i){ if(i) $(this).children('th').css('top', top + 'px'); top += this.getBoundingClientRect().height; });
  heads.each(function(i){ if(i < 2) lefts.push(lefts[i] + this.getBoundingClientRect().width); });
  function stick($c){ $c.each(function(i){ $(this).addClass('itStick' + (i === 2 ? ' itStickEnd' : '')).css('left', lefts[i] + 'px'); }); }
  stick(heads);
  $t.find('tbody tr').each(function(){
    var $f = $(this).children('td').first();
    if($f.attr('colspan') === '3') $f.addClass('itStick itStickEnd').css('left', '0px');
    else stick($(this).children('td').slice(0, 3));
  });
}

// ── Master Derivation · Update Impact · 버전 이력 (수정 요청 16C · 16D · 16I) ──
function itMdOpen(impact){
  var chg = itAnyDraft();
  IT.mdView = chg && (impact || !IT.m.ver) ? 'upd' : 'cur';
  itRenderMd();
  $('#itMdModal').modal('open');
  if(impact) setTimeout(function(){ var el = document.getElementById('itMdImpWrap'), sc = $('#itMdModal .modal-content')[0]; if(el && sc) sc.scrollTop = el.offsetTop - 10; }, 300);
}
function itRenderMd(){
  var any = itAnyDraft(), chg = any && itMasterChanged(), mc = itMasterCur(), mu = itMasterUpd(), mv = IT.m.ver;
  $('#itMdTit').text(itMasterId());
  // 버전 이력 — 확정 버전 + (달라질 때만) 후보
  var rows = IT.m.hist.slice();
  if(chg) rows.push({ver:mv + 1, st:'UPDATE / CANDIDATE', at:'Not effective', from:itVerSet(mu.keys, true), prev:mv, ur:apReqShort()+' (open)'});
  var stCls = {'CURRENT':'bdGreen', 'SUPERSEDED':'bdGray', 'UPDATE / CANDIDATE':'bdBlue'};
  $('#itMdVer').html(rows.length ? rows.slice().reverse().map(function(h){
    return '<tr'+(h.st === 'SUPERSEDED' ? ' class="refOld"' : '')+'><td class="al fontM">v'+h.ver+'</td><td class="ac"><span class="roundBox '+stCls[h.st]+'">'+h.st+'</span></td><td class="ac nowrap">'+h.at+'</td>'
         + '<td class="al">'+itVerTxt(h.from)+'</td><td class="ac">'+(h.prev ? 'v'+h.prev : '—')+'</td><td class="al nowrap">'+h.ur+'</td></tr>'; }).join('')
    : '<tr><td colspan="6" class="ac grey-text">No Master version yet</td></tr>');
  // 어느 쪽을 볼지 — 후보가 있을 때만 고름
  if(!any || !mv) IT.mdView = any ? 'upd' : 'cur';
  var upd = IT.mdView === 'upd', m = upd ? mu : mc;
  function rd(v, lbl){ return '<label class="mr20"><input type="radio" class="with-gap jsItMdView" name="itMdView" value="'+v+'"'+(IT.mdView === v ? ' checked' : '')+'/><span>'+lbl+'</span></label>'; }
  $('#itMdView').html(any && mv ? rd('cur', 'Current v'+mv) + rd('upd', chg ? 'Update v'+(mv + 1)+' candidate' : 'Update (recalculated)')
                                 : '<span class="roundBox '+(upd ? 'bdBlue' : 'bdGreen')+'">'+(upd ? 'v'+(mv + 1)+' CANDIDATE' : 'v'+mv+' CURRENT')+'</span>');
  // Worst-case 도출 — 맥락별 Upper 비교 → Worst-case Upper → 100% 로 맞춘 Conc → 최종값
  var ks = m.keys, subs = Object.keys(m.rows).sort(function(a, b){ return m.rows[b].upper - m.rows[a].upper; });
  $('#itMdTrace thead').html('<tr><th class="al" rowspan="2">Substance / CAS</th><th class="ac itGs" colspan="'+Math.max(ks.length, 1)+'">Plant Item Upper Comparison</th><th class="ac itGs" colspan="3">System Derivation</th><th class="ac itGs" colspan="5">Governed Final</th></tr>'
    + '<tr>'+(ks.length ? ks.map(function(k, i){ var c = itC(k); return '<th class="ar nowrap'+(i ? '' : ' itGs')+'" data-tip="'+itEsc(c.plant+' · '+itId(k)+' · '+bwScopeTxt(c))+'">'+itId(k).replace('ITEM-', '')+'<div class="font13 grey-text">v'+((IT.ver[k] || 0) + (upd && IT.upd[k] ? 1 : 0))+(upd && IT.upd[k] ? ' Update' : '')+'</div></th>'; }).join('') : '<th class="itGs"></th>')
    + '<th class="ar nowrap itGs">Worst-case Upper</th><th class="al nowrap">From</th><th class="ar nowrap" data-tip="100 × Worst-case Upper / Σ Worst-case Upper">Normalized Conc</th>'
    + '<th class="al nowrap itGs">Basis</th><th class="al nowrap">Basis Reference</th><th class="ar nowrap">Final Upper</th><th class="ar nowrap">Final Conc</th><th class="ac nowrap">Status</th></tr>');
  $('#itMdTrace tbody').html(subs.length ? subs.map(function(s){
    var r = m.rows[s], mt = IT.meta[s] || {name:s, cas:'—'};
    return '<tr><td class="al nowrap"><span class="fontM">'+mt.name+'</span><div class="font13 grey-text">'+mt.cas+'</div></td>'
      + ks.map(function(k, i){ var u = (m.per[s] || {})[k]; return '<td class="ar'+(i ? '' : ' itGs')+(k === r.from ? ' itMdMax' : '')+'">'+(u == null ? '—' : itNum(u))+'</td>'; }).join('')
      + '<td class="ar itGs fontM">'+itNum(r.upper)+'</td><td class="al nowrap">'+itId(r.from).replace('ITEM-', '')+'</td><td class="ar fontM">'+itNum(r.conc)+'</td>'
      + '<td class="al nowrap itGs">WORST-CASE</td><td class="al nowrap">'+itId(r.from)+'</td><td class="ar">'+itNum(r.upper)+'</td><td class="ar">'+itNum(r.conc)+'</td><td class="ac"><span class="roundBox bdGray" data-tip="Default path — Final Upper = Worst-case Upper, Final Conc = Normalized Conc">DEFAULT</span></td></tr>';
  }).join('') + '<tr class="fontB"><td class="al fontB" colspan="'+(ks.length + 1)+'">TOTAL</td><td class="ar fontB itGs">'+m.upperTotal.toFixed(2)+'</td><td></td><td class="ar fontB">'+m.total.toFixed(2)+'</td><td class="itGs" colspan="2"></td><td class="ar fontB">'+m.upperTotal.toFixed(2)+'</td><td class="ar fontB">'+m.total.toFixed(2)+'</td><td></td></tr>'
    : '<tr><td colspan="'+(ks.length + 9)+'" class="ac grey-text">No plant item to roll up</td></tr>');
  // Update Impact — 열린 Update 를 반영해 다시 계산한 Master 와 지금 버전의 차이 → 버전을 올릴지
  $('#itMdImpWrap').toggle(any);
  if(!any) return;
  var all = {}; Object.keys(mc.rows).concat(Object.keys(mu.rows)).forEach(function(s){ all[s] = 1; });
  var act = chg ? (mv ? 'Create Master v'+(mv + 1) : 'Create Master v1') : 'Keep Master v'+mv+' Current';
  $('#itMdImpSt').html(chg ? '<span class="roundBox bdBlue"'+(itMasterSetOnly() ? ' data-tip="The values are identical, but the set of plant items rolled up into the Master changes — '+itEsc(itVerTxt(itVerSet(mu.keys, true)))+'"' : '')+'>CHANGED · v'+(mv + 1)+' candidate</span>' : '<span class="roundBox bdGray">NO CHANGE · v'+mv+' stays Current</span>');
  $('#itMdImp').html(Object.keys(all).sort(function(x, y){ return ((mu.rows[y] || mc.rows[y]).upper) - ((mu.rows[x] || mc.rows[x]).upper); }).map(function(s){
    var a = mc.rows[s], b = mu.rows[s], mt = IT.meta[s] || {name:s, cas:'—'};
    var yes = !a || !b || itNum(a.upper) !== itNum(b.upper) || itNum(a.conc) !== itNum(b.conc) || a.from !== b.from;
    return '<tr><td class="al nowrap"><span class="fontM">'+mt.name+'</span><div class="font13 grey-text">'+mt.cas+'</div></td><td class="ar">'+itNum(a && a.upper)+'</td><td class="ar'+(yes ? ' blue-text fontM' : '')+'">'+itNum(b && b.upper)+'</td>'
         + '<td class="ar">'+itNum(a && a.conc)+'</td><td class="ar'+(yes ? ' blue-text fontM' : '')+'">'+itNum(b && b.conc)+'</td><td class="al nowrap">'+(b ? itId(b.from).replace('ITEM-', '') : '—')+'</td>'
         + '<td class="ac"><span class="roundBox '+(yes ? 'bdOrange' : 'bdGray')+'">'+(yes ? 'YES' : 'NO')+'</span></td><td class="al nowrap">'+act+'</td></tr>';
  }).join(''));
}

// 없어진 맥락(새 CBOM 취소 등)의 초안 · 비교 체크 정리
function itSync(){
  if(IT.direct) return;
  var ks = itKeys();
  ['upd', 'basis', 'show'].forEach(function(f){ Object.keys(IT[f]).forEach(function(k){ if(ks.indexOf(k) < 0) delete IT[f][k]; }); });
  Object.keys(IT.ta).forEach(function(k){ if(ks.indexOf(k) < 0 && !IT.ver[k]) delete IT.ta[k]; });
  if(!itAnyDraft() && Object.keys(IT.attrUpd).length) IT.attrUpd = {};
}
function itRender(){
  if(!IT.ready) return;
  itSync(); itRenderCtx(); itRenderHead(); itRenderSel(); itRenderMx(); itRenderTa();
  if($('#itMdModal').hasClass('open')) itRenderMd();
}

$(function(){
  if(IT.direct){
    // Direct Item — CBOM · Input 없이 Item 초안 하나로 바로 시작 (Creation Basis = 마법사에서 고른 것)
    var basis = (typeof CMP_ACTIVE !== 'undefined' && CMP_ACTIVE && CMP_ACTIVE.basis) || 'Manual';
    IT.upd.DIRECT = {}; IT.basis.DIRECT = basis.replace(/ — .*/, '');
    if(!/^Manual/.test(basis)) IT_DIRECT_SEED.forEach(function(s){ var key = itKey(s.cas, s.name); itMeta(key, s.name, s.cas, /^(556-67-2|541-02-6)$/.test(s.cas), true); IT.upd.DIRECT[key] = {src:[s.src], conc:s.conc, upper:s.upper}; });
  } else {
    // 시작 시 Active CBOM 마다 Current 스냅샷 — 그 맥락 Input 확정값 기준 계산(이후 Update Request 승인 때만 바뀜)
    BW_CTX.forEach(function(c){
      if(c.noActive) return;
      var rows = inRows(c.key, 'cur');
      IT.cur[c.key] = itSimFrom(rows, itEngineRps(rows)); IT.ver[c.key] = c.key === 'LV01' ? 2 : 1; IT.simAt[c.key] = itCopy(IT.cur[c.key]);
      IT.ta[c.key] = {cur:{sih:'No', band:'', ppm:'', follow:'Yes', cat:'Partition coeff analogy - PDMS'}, upd:null};
    });
    // Master — 지금 확정된 버전(스냅샷) + 이력. Composition Rev 이력과 같은 결재(Rev.01 처음 · Rev.04 LV01 Item 변경)
    var mk = itMasterKeys(false);
    if(mk.length){
      var v1 = {}, v2 = itVerSet(mk, false); mk.forEach(function(k){ v1[k] = 1; });
      IT.m = {cur:itMasterCalc(false), ver:2, hist:[
        {ver:1, st:'SUPERSEDED', at:'2025-11-10', from:v1, prev:0, ur:'LV01-001 Rev.01'},
        {ver:2, st:'CURRENT',    at:'2026-04-28', from:v2, prev:1, ur:'LV01-001 Rev.04'}]};
    }
  }
  IT.ready = true;
  bwRender();
  $(window).on('resize', itStick);
  $('#itMx').parent().on('scroll', function(){ $(this).toggleClass('itScrolled', this.scrollLeft > 0); });
  // 맥락 표 — 행 = 작업 맥락(Input 카드와 같이 바뀜), 체크 = 같이 비교
  //   Select 칸 전체 = 체크 칸 · 작업 맥락이 된 행은 비교 체크를 지움 (Input 맥락 표와 같은 규칙)
  $('#itCtxBody').on('click', '.jsItCtx', function(e){
    if($(e.target).closest('label, a').length) return;
    $(this).find('.jsItShow').trigger('click');
  });
  $('#itCtxBody').on('change', '.jsItShow', function(){
    var k = $(this).data('k');
    if(!this.checked && !IN.editMode && !itCtxList().some(function(c){ return c.key !== k && IT.show[c.key]; })){ this.checked = true; return; }
    IT.show[k] = this.checked; cmpAnimTable('#itMx', itRender);
  });
  $('#itSel').on('change', '.jsItMaster', function(){ IT.master = this.checked; cmpAnimTable('#itMx', itRender); });
  $('#itSel').on('change', '.jsItState', function(){ IT.states[$(this).data('k')] = this.checked; cmpAnimTable('#itMx', itRender); });
  $('#itBar').on('click', '.jsItStart', function(){ itStart($(this).data('b'), String($(this).data('f') || '')); });
  $('#itBar').on('click', '#itDiscardBtn', itDiscard);
  $('#itBar').on('click', '#itSubmitBtn', function(){ apAct('submit'); });
  $('#itTool').on('click', '#itAddBtn', itAddOpen);
  $('#itTool').on('click', '.jsItMd', function(){ itMdOpen($(this).hasClass('jsItMdImp')); });
  $('#itMdView').on('change', '.jsItMdView', function(){ IT.mdView = $(this).val(); itRenderMd(); });
  // Add Substance — 성분 마스터 검색
  $('#itAddQ').on('input', itAddList);
  $('#itAddTbody').on('click', '.jsItAddPick', function(){ var id = $(this).data('id'); IT_ADD.sel = CMP_SUBM.find(function(s){ return s.id === id; }); itAddList(); });
  $('#itAddPicked').on('click', '.jsItAddClear', function(){ IT_ADD.sel = null; itAddList(); $('#itAddQ').focus(); });
  $('#itAddNew').on('click', '.jsItAddNew', function(){ nsOpen($.trim($('#itAddQ').val())); });
  $('#itAddOk').on('click', itAddSave);
  function cell(el){ return IT.upd[itWk()][String($(el).closest('tr').data('k'))]; }
  $('#itMx').on('change', '.jsItSrc', function(){ var u = cell(this), v = $(this).val(); u.src = v ? v.split(' + ') : []; apDirty(); bwRender(); });
  $('#itMx').on('change', '.jsItNum', function(){ var u = cell(this), raw = $(this).val().replace(/[^0-9.]/g, ''); u[$(this).data('f')] = raw === '' ? null : itR(parseFloat(raw)); apDirty(); bwRender(); });
  $('#itMx').on('click', '.jsItDel', function(){ delete IT.upd[itWk()][String($(this).closest('tr').data('k'))]; apDirty(); bwRender(); });
  $('#itMx').on('change', '.jsItAttr', function(){ var k = String($(this).data('k')), f = $(this).data('f'); (IT.attrUpd[k] = IT.attrUpd[k] || {})[f] = $(this).val(); apDirty(); bwRender(); });
  $('#itTa').on('change', '.jsItTa', function(){ itTaSet($(this).data('f'), $(this).val()); });
  $('#itTa').on('change', '.jsItTaPpm', function(){ itTaSet('ppm', $.trim($(this).val()).replace(/[^0-9.]/g, '')); });
});

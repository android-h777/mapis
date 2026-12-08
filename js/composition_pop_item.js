// Composition 상세 팝업 — Item Composition 카드 (참조 v265 Item Composition Wide Table, 가이드 22장 · 그림 15)
//   한 표: 플랜트별 Current(확정 스냅샷) / Simulated(이 플랜트 Input & Transformation 에서 바로 계산) / Update(편집) + Master(Current / Update).
//   Update 는 요청 대상 플랜트 하나만(bwTarget — 요청 하나 = 플랜트 하나). 결재는 통합 Approval 카드(itApItems).
//   Simulated = Input 그대로(Remains) + 반응 후 남은 반응물 + 남는 Reaction Products − 제거분 → 같은 성분 합침 → 남은 질량 기준 wt% (가이드 22장)
//   Master = 플랜트 중 가장 큰 Upper → 합계 100% 로 맞춘 Conc (참조 itcConstraintNormalize — 가이드는 Master 계산식을 TBD 로 둠, 프로토타입 규칙)
//   CT(Component Type) · TS(Trade Secret) 는 모든 플랜트 · Master 공통 속성(참조 ITC_ATTR) — Update 가 열려 있을 때만 바꿈

var IT_SRC = ['Ingredient', 'Reagent', 'Process Aid', 'Clean-up', 'Filter Aid', 'Rxn Product', 'By-product', 'Side-product', 'Co-product'];
var IT_CT  = ['Active', 'Biocide', 'Bound', 'Impurity'];
var IT_TS  = ['Yes', 'Potential', 'No'];
var IT_SDS_TH = [10, 5, 3, 2.5, 1, 0.3, 0.25, 0.1, 0.025];   // SDS 기준 농도(참조 ITC_SDS_TH) — Master 정규화 하한

var IT = {
  ready: false,
  show: {WTFD:false, TG01:false},                  // Display Selection — 비교 플랜트
  master: true,
  states: {cur:true, sim:true, upd:true},
  cur: {},                                         // [plant] = {key: {src:[], conc, upper}} — 확정 스냅샷(Update Request 승인 때만 바뀜)
  upd: {},                                         // [plant] = 같은 모양 — 열린 Update (대상 플랜트만)
  meta: {},                                        // [key] = {name, cas, svhc}
  attrCur: {                                       // 공통 속성 확정값 (CAS 기준)
    '63148-62-9': {ct:'Active',   ts:'No'},
    '556-67-2':   {ct:'Impurity', ts:'Potential'},
    '541-02-6':   {ct:'Impurity', ts:'Potential'},
    '70131-67-8': {ct:'Active',   ts:'No'},
    '9006-65-9':  {ct:'Active',   ts:'No'},
    '9016-00-6':  {ct:'Active',   ts:'No'}
  },
  attrUpd: {}                                      // 공통 속성 바꾼 값 — 승인 때 확정
};
function itKey(cas, name){ return cas && cas !== '—' ? cas : 'N:' + name; }
function itNum(x){ return x == null || x === '' ? '—' : (+x).toFixed(+x > 0 && +x < 0.1 ? 4 : 2); }
function itR(x){ return +(+x).toFixed(4); }
function itCopy(o){ return JSON.parse(JSON.stringify(o || {})); }
function itEsc(t){ return $('<div>').text(String(t == null ? '' : t)).html().replace(/"/g, '&quot;'); }
function itTarget(){ return bwTarget(); }
function itLocked(){ return apLocked(); }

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

// Simulated — 이 플랜트 Input 행 + Reaction Products → 같은 성분 합침 → 남은 질량 기준 wt%
function itSimFrom(rows, rps){
  var acc = {}, order = [];
  function add(key, src, fin, finU){
    if(!(fin > 0)) return;
    var a = acc[key]; if(!a){ a = acc[key] = {src:[], conc:0, upper:0}; order.push(key); }
    a.conc += fin; a.upper += finU; if(a.src.indexOf(src) < 0) a.src.push(src);
  }
  rows.forEach(function(r){
    if(r.beh === 'Excluded') return;
    var res = r.res == null || r.res === '' ? (r.beh === 'Reacts' ? 100 - IN_CONV : (r.beh === 'Removed' ? 0 : 100)) : +r.res;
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
// 반응 생성물 — 대상 플랜트는 Input 카드의 Reaction Products(Technology 확정값), 다른 플랜트는 Applied Reaction 엔진 제안
function itRps(p, rows){
  if(p === itTarget() && IN_RP.upd) return IN_RP.upd;
  var eng = inRpEngine(rows);
  return IN_AR.products.map(function(x){ return {sub:x.sub, cas:x.cas, conc:eng[x.sub], resid:100, origin:x.role === 'BYPRODUCT' ? 'By-product' : 'Rxn Product'}; });
}
function itSim(p){
  var rows = p === itTarget() ? inRows(p, 'upd') : inRows(p, 'cur');
  return itSimFrom(rows, itRps(p, rows));
}

// 공통 속성
function itAttrCur(key){ return IT.attrCur[key] || {ct:'', ts:''}; }
function itAttrEff(key){ var u = IT.attrUpd[key] || {}, c = itAttrCur(key); return {ct:u.ct != null ? u.ct : c.ct, ts:u.ts != null ? u.ts : c.ts}; }
function itAttrChanged(){ return Object.keys(IT.attrUpd).some(function(k){ var e = itAttrEff(k), c = itAttrCur(k); return e.ct !== c.ct || e.ts !== c.ts; }); }

// Master — 플랜트 중 가장 큰 Upper → 합계 100% 로 맞춘 Conc (참조 itcMasterFrom · itcConstraintNormalize)
function itFloor(v){ for(var i = 0; i < IT_SDS_TH.length; i++){ if(v >= IT_SDS_TH[i] - 1e-12) return IT_SDS_TH[i]; } return 0; }
function itNormalize(rows){
  var w = rows.map(function(r){ var mn = Math.min(r.upper, Math.max(r.upper * 0.75, itFloor(r.upper))); return {key:r.key, upper:r.upper, val:r.upper, min:mn, haz:r.haz, frozen:false}; });
  var allHaz = w.length > 0 && w.every(function(x){ return x.haz && x.upper < 10; });
  w.forEach(function(x){ if(x.haz && x.upper < 10 && !allHaz) x.frozen = true; });
  function total(){ return w.reduce(function(s, x){ return s + x.val; }, 0); }
  var uTot = total(), guard = 0;
  while(total() > 100 + 1e-6 && guard++ < 500){
    var excess = total() - 100, el = w.filter(function(x){ return !x.frozen && x.val > x.min + 1e-9; });
    if(!el.length) break;
    var es = el.reduce(function(s, x){ return s + x.val; }, 0), fac = Math.max(0, (es - excess) / es), hit = false;
    el.forEach(function(x){ var c = x.val * fac; if(c < x.min - 1e-9){ c = x.min; x.frozen = true; hit = true; } x.val = c; });
    if(!hit) break;
  }
  var out = {}; w.forEach(function(x){ out[x.key] = {upper:itR(x.upper), conc:itR(x.val)}; });
  return {rows:out, total:itR(total()), upperTotal:itR(uTot)};
}
function itMaster(stateOf){
  var mx = {};
  BW_CTX.forEach(function(c){
    var m = stateOf(c.key) || {};
    Object.keys(m).forEach(function(k){ var v = m[k], c0 = +v.conc || 0, u = v.upper == null || v.upper === '' ? c0 : +v.upper; if(c0 > 0 && (mx[k] == null || u > mx[k])) mx[k] = u; });
  });
  return itNormalize(Object.keys(mx).map(function(k){ return {key:k, upper:mx[k], haz:!!(IT.meta[k] || {}).svhc}; }));
}
function itMasterCur(){ return itMaster(function(p){ return IT.cur[p]; }); }
function itMasterUpd(){ return itMaster(function(p){ return IT.upd[p] || IT.cur[p]; }); }

// Update 시작 · 버리기 · 성분 추가 (참조 itcStartUpdate / itcDiscardUpdate / itcAddSubstance)
function itStart(basis, from){
  var p = itTarget(), src = basis === 'cur' ? IT.cur[p] : basis === 'sim' ? itSim(p) : basis === 'ex' ? IT.cur[from] : {};
  IT.upd[p] = itCopy(src);
  var lbl = {cur:'Current', sim:'Simulated', ex:from + ' Current', manual:'Manual (empty)'}[basis];
  tlToast({html:p+' Item Update started from '+lbl+' — Master Update is recalculated', type:'ok'});
  apDirty(); bwRender();
}
function itDiscard(){
  var p = itTarget(); delete IT.upd[p]; IT.attrUpd = {};
  tlToast({html:p+' Item Update discarded — Current stays unchanged', type:'info'});
  bwRender();
}
function itAddOpen(){ $('#itAddSub, #itAddCas').val(''); $('#itAddPlant').text('· '+itTarget()); $('#itAddModal').modal('open'); setTimeout(function(){ $('#itAddSub').focus(); }, 250); }
function itAddSave(){
  var name = $.trim($('#itAddSub').val()), cas = $.trim($('#itAddCas').val()) || '—', p = itTarget(), key = itKey(cas, name);
  if(!name){ tlToast({html:'Enter the substance name', type:'warn'}); return; }
  if(IT.upd[p][key]){ tlToast({html:name+' is already in the '+p+' Update', type:'warn'}); return; }
  itMeta(key, name, cas, false, true);
  IT.upd[p][key] = {src:[], conc:null, upper:null};
  $('#itAddModal').modal('close');
  tlToast({html:name+' added to the '+p+' Update — set Source / Conc / Upper / CT / TS', type:'ok'});
  apDirty(); bwRender();
}

// 검사 (참조 itcValidateUpdate + Master Upper 합계 < 100)
function itCheck(p){
  var d = IT.upd[p], issues = []; if(!d) return issues;
  Object.keys(d).forEach(function(k){
    var v = d[k], c = v.conc === '' || v.conc == null ? 0 : +v.conc; if(!(c > 0)) return;
    var a = itAttrEff(k), nm = (IT.meta[k] || {}).name || k;
    if(!(v.src && v.src.length)) issues.push('Source required ('+nm+')');
    if(v.upper == null || v.upper === '') issues.push('Upper required ('+nm+')');
    else if(+v.upper < c) issues.push('Upper < Conc ('+nm+')');
    if(!a.ct) issues.push('Component Type required ('+nm+')');
    if(!a.ts) issues.push('Trade Secret required ('+nm+')');
  });
  var mu = itMasterUpd(); if(mu.upperTotal < 100 - 0.01) issues.push('Master Upper total '+mu.upperTotal.toFixed(2)+'% < 100% — cannot normalize up');
  return issues;
}
function itDiff(p){
  var a = IT.cur[p] || {}, b = IT.upd[p] || {}, n = 0, seen = {};
  function sig(v){ return v ? [(v.src || []).join('+'), itNum(v.conc), itNum(v.upper)].join('|') : ''; }
  Object.keys(b).forEach(function(k){ seen[k] = 1; var c = +b[k].conc || 0; if(c > 0 && sig(a[k]) !== sig(b[k])) n++; if(!(c > 0) && a[k]) n++; });
  Object.keys(a).forEach(function(k){ if(!seen[k]) n++; });
  return n;
}
function itMasterChanged(){ var a = itMasterCur().rows, b = itMasterUpd().rows; function s(m){ return Object.keys(m).sort().map(function(k){ return k+':'+itNum(m[k].upper)+'/'+itNum(m[k].conc); }).join(','); } return s(a) !== s(b); }
function itItemOpen(){ return !!IT.upd[itTarget()] || itAttrChanged(); }
function itOpen(){ return itItemOpen() || itTaChanged(); }
// 승인 — Update 를 Current 로 (Conc 비었거나 0 인 줄은 뺌), 공통 속성 확정
function itCommit(p){
  var d = IT.upd[p];
  if(d){ var nc = {}; Object.keys(d).forEach(function(k){ var v = d[k], c = +v.conc || 0; if(c > 0) nc[k] = {src:(v.src || []).slice(), conc:itR(c), upper:itR(v.upper == null || v.upper === '' ? c : +v.upper)}; }); IT.cur[p] = nc; }
  Object.keys(IT.attrUpd).forEach(function(k){ IT.attrCur[k] = itAttrEff(k); });
  delete IT.upd[p]; IT.attrUpd = {};
}
// 통합 결재에 내놓는 변경
function itApItems(){
  if(!IT.ready) return [];
  var out = itItemOpen() ? itApItem() : [];
  if(itTaChanged()) out.push({card:'pjContCard_4', cardLbl:'Item Composition', target:'Technical Assessment', change:itTaDiff().join(' · '),
                              issues:itTaCheck(), commit:itTaCommit, done:'SiH / PCAA committed'});
  return out;
}
function itApItem(){
  var p = itTarget(), n = IT.upd[p] ? itDiff(p) : 0, parts = [];
  parts.push(n ? n+' substance'+(n > 1 ? 's' : '')+' changed' : (IT.upd[p] ? 'no changes yet' : 'CT / TS only'));
  if(itAttrChanged()) parts.push('CT / TS');
  if(itMasterChanged()) parts.push('Master');
  return [{card:'pjContCard_4', cardLbl:'Item Composition', target:p+' · Item + Master', change:parts.join(' · '),
           issues:itCheck(p), commit:function(){ itCommit(p); }, done:'Item '+p+' + Master committed'}];
}

// ── Technical Composition Assessment — SiH · PCAA (참조 TECH_ASSESS · 가이드 24장) ──
//   Item 다음 · Monomer 전, Technology 확인값. Legal/REACH 판단 아님. 확정값(cur) → 고치면 upd → 승인 때 확정
var IT_SIH_BANDS = ['0–250 ppm', '>250 – <500 ppm', '>500 – <2500 ppm', '>2500 ppm'];
var IT_PCAA_YES = ['Partition coeff analogy - PDMS', 'Partition coeff analogy - Amino silicone', 'Partition coeff analogy - Hydrophilic silicone', 'Partition coeff analogy - Filled system (D4:silicone < 3%)', 'Partition coeff analogy - Filled system (D4:silicone > 4%)', 'Partition coeff analogy - Filled system emulsion', 'Partition coeff analogy - Emulsion with D4:silicone > 3%', 'Partition coeff analogy - PDMS emulsion', 'Partition coeff analogy - Aminosilicone emulsion', 'Partition coeff analogy - Hydrophobic silicone emulsion'];
var IT_PCAA_NO = ['No Part. coeff analogy - High amino content', 'No Part. coeff analogy - High amino content emulsion', 'No Part. coeff analogy - Hydrophilic silicone', 'No Part. coeff analogy - other silicone', 'No Part. coeff analogy - other silicone emulsion'];
var IT_TA = {cur:{sih:'No', band:'', ppm:'', follow:'Yes', cat:'Partition coeff analogy - PDMS'}, upd:null};
var IT_TA_LBL = {sih:'SiH', band:'SiH band', ppm:'SiH ppm', follow:'PCAA', cat:'Analogy category'};
function itTa(){ return IT_TA.upd || IT_TA.cur; }
function itTaSet(f, v){
  var u = IT_TA.upd = IT_TA.upd || itCopy(IT_TA.cur); u[f] = v;
  if(f === 'sih' && v !== 'Yes'){ u.band = ''; u.ppm = ''; }
  if(f === 'follow'){ u.cat = ''; }
  if(JSON.stringify(u) === JSON.stringify(IT_TA.cur)) IT_TA.upd = null;
  apDirty(); bwRender();
}
function itTaDiff(){ var u = IT_TA.upd, c = IT_TA.cur; return u ? Object.keys(IT_TA_LBL).filter(function(k){ return u[k] !== c[k]; }).map(function(k){ return IT_TA_LBL[k]; }) : []; }
function itTaChanged(){ return itTaDiff().length > 0; }
// SiH 자동 감지 — 이름에 SiH 구조(수소 실록산 · Si-H)가 있는지. 프로토타입 규칙(참조도 이름 매칭) — 실제는 Substance Master 의 contains_sih
function itSihDetect(){ return Object.keys(IT.meta).some(function(k){ return /hydrogen ?siloxane|methylhydrogen|si-?h\b|\bsih\b|hydrido/i.test(IT.meta[k].name || ''); }); }
// PCAA — Master 의 D4 농도가 250 ppm(0.025%) ~ 3% 이면 평가 필요
function itD4(){ var r = itMasterUpd().rows['556-67-2']; return r ? +r.conc : 0; }
function itPcaaReq(){ var d = itD4(); return d >= 0.025 && d <= 3; }
function itSihBandOf(ppm){ return ppm <= 250 ? 0 : ppm < 500 ? 1 : ppm < 2500 ? 2 : 3; }
function itSihConflict(t){ var p = parseFloat(t.ppm); return t.sih === 'Yes' && t.band && !isNaN(p) && itSihBandOf(p) !== IT_SIH_BANDS.indexOf(t.band); }
function itTaCheck(){
  var t = itTa(), is = [];
  if(!t.sih) is.push('Contains SiH? required');
  if(t.sih === 'Yes' && !t.band) is.push('SiH band required');
  if(itSihConflict(t)) is.push('SiH '+t.ppm+' ppm conflicts with band '+t.band);
  if(itPcaaReq() && !t.follow) is.push('PCAA — analogy followed? required');
  if(itPcaaReq() && t.follow && !t.cat) is.push('PCAA — analogy category required');
  return is;
}
function itTaCommit(){ IT_TA.cur = itCopy(itTa()); IT_TA.upd = null; }
function itRenderTa(){
  var t = itTa(), c = IT_TA.cur, lock = itLocked(), det = itSihDetect(), req = itPcaaReq(), d4 = itD4();
  function bl(f){ return IT_TA.upd && t[f] !== c[f] ? ' blue-text' : ''; }
  function sel(f, opts, cls){
    if(lock) return '<span class="'+bl(f)+(bl(f) ? ' fontM' : '')+'">'+(t[f] || '—')+'</span>';
    return '<select class="browser-default ht25 jsItTa '+(cls || '')+(t[f] ? '' : ' inNeed')+bl(f)+'" data-f="'+f+'"><option value=""'+(t[f] ? '' : ' selected')+'>— Select —</option>'
         + opts.map(function(o){ return '<option'+(o === t[f] ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>';
  }
  function row(a, b){ return '<div class="row">'+a+(b || '<div class="col s6"></div>')+'</div>'; }
  function f(lbl, val){ return '<div class="col s2 ar pl0">'+lbl+'</div><div class="col s4 val">'+val+'</div>'; }
  var h = row(f('Contains SiH?', '<div class="fLine vCenter">'+sel('sih', ['Yes', 'No'], 'itTaYn')
            + '<span class="roundBox ml10 '+(det ? 'bdOrange' : 'bdGray')+'" data-tip="Prototype name match — production uses the Substance Master contains_sih flag">'+(det ? 'SiH structure detected' : 'No SiH structure detected')+'</span></div>'),
            t.sih === 'Yes' ? f('SiH Band', sel('band', IT_SIH_BANDS, 'itTaBand')) : '');
  if(t.sih === 'Yes'){
    var ppm = lock ? '<span class="'+bl('ppm')+'">'+(t.ppm || '—')+'</span>'
            : '<div class="aniInput itTaPpm"><input type="text" class="browser-default ar jsItTaPpm'+bl('ppm')+'" value="'+itEsc(t.ppm)+'" placeholder="ppm"><span class="focus-border"></span></div>';
    h += row(f('Max SiH (ppm) <i class="material-icons helpTooltip" data-tip="Maximum expected / test value, if available · 1 cc H₂/g = 44.6 ppm H₂">help</i>',
               '<div class="fLine vCenter">'+ppm+(itSihConflict(t) ? '<span class="orange-text ml10">Conflicts with the selected band</span>' : '')+'</div>'));
  }
  h += row(f('D4 Concentration', '<div class="fLine vCenter"><span>'+(d4 > 0 ? d4.toFixed(3)+' %' : 'not present')+'</span>'
            + '<span class="roundBox ml10 '+(req ? 'bdOrange' : 'bdGray')+'" data-tip="PCAA assessment applies when D4 (Master Item) is between 250 ppm and 3%">'+(req ? 'PCAA Required' : 'PCAA Not Applicable')+'</span></div>'),
           req ? f('Analogy Followed?', sel('follow', ['Yes', 'No'], 'itTaYn')) : '');
  if(req && t.follow) h += row('<div class="col s2 ar pl0">Analogy Category</div><div class="col s10 val">'+sel('cat', t.follow === 'Yes' ? IT_PCAA_YES : IT_PCAA_NO, 'itTaCat')+'</div>', ' ');
  $('#itTa').html(h);
}

// ── Display Selection 줄 + 오른쪽 버튼 ──
function itRenderSel(){
  var p = itTarget();
  function cb(cls, key, on, lbl){ return '<label class="mr20"><input type="checkbox" class="filled-in '+cls+'" data-k="'+key+'"'+(on ? ' checked' : '')+'/><span>'+lbl+'</span></label>'; }
  // Direct Item(새 조성 3rd Party · Waste — 참조 renderITC _dit): 편집 플랜트 없음, 플랜트는 보기만 · 기본 Master 만
  var plants = (IT.direct ? '' : '<span class="roundBox bdOrange inTgt mr20" data-tip="Editing plant — the plant of this Update Request"><i class="material-symbols-outlined">check</i>'+p+'</span>')
    + BW_CTX.filter(function(c){ return IT.direct || c.key !== p; }).map(function(c){ return cb('jsItPlant', c.key, IT.show[c.key], c.key); }).join('')
    + cb('jsItMaster', 'M', IT.master, 'Master');
  var states = cb('jsItState', 'cur', IT.states.cur, 'Current') + cb('jsItState', 'sim', IT.states.sim, 'Simulated') + cb('jsItState', 'upd', IT.states.upd, 'Update');
  $('#itSel').html(plants+'<span class="inSelDiv"></span>'+states);
  // 오른쪽 — Update 가 없으면 Start Update ▾, 있으면 Add Substance · Discard Update (결재 중엔 없음)
  var bar = '';
  if(IT.direct) bar = '<span class="roundBox bdGreen itDirect">Direct Item · single item (plant / Master comparison N/A)</span>';
  else if(!itLocked()){
    if(!IT.upd[p]){
      var opts = [['cur', '', 'Copy Current'], ['sim', '', 'Copy Simulated']]
        .concat(BW_CTX.filter(function(c){ return c.key !== p; }).map(function(c){ return ['ex', c.key, 'Copy Existing · '+c.key]; }))
        .concat([['manual', '', 'Manual']]);
      bar = '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall hGreen dropdown-trigger" id="itStartBtn" data-target="itStartMenu"><i class="material-symbols-outlined left">add</i><span class="label">Start Update</span></a>'
          + '<ul id="itStartMenu" class="dropdown-content">'+opts.map(function(o){ return '<li><a href="javascript:;" class="jsItStart" data-b="'+o[0]+'" data-f="'+o[1]+'">'+o[2]+'</a></li>'; }).join('')+'</ul>';
    } else {
      bar = '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall" id="itAddBtn"><i class="material-symbols-outlined left">add</i><span class="label">Add Substance</span></a>'
          + '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall hViva ml5" id="itDiscardBtn"><i class="material-symbols-outlined left">close</i><span class="label">Discard Update</span></a>';
    }
  }
  $('#itBar').html(bar);
  var t = document.getElementById('itStartBtn');
  if(t && window.M && M.Dropdown){ try { M.Dropdown.init(t, {constrainWidth:false, coverTrigger:false, alignment:'right'}); } catch(e){} }
}

// ── 넓은 표 ──
function itRenderMx(){
  var p = itTarget(), st = IT.states, upd = IT.upd[p], lock = itLocked();
  var plants = IT.direct ? BW_CTX.map(function(c){ return c.key; }).filter(function(k){ return IT.show[k]; })
             : [p].concat(BW_CTX.map(function(c){ return c.key; }).filter(function(k){ return k !== p && IT.show[k]; }));
  function nOf(k){ return (st.cur ? 3 : 0) + (st.sim ? 3 : 0) + (st.upd && k === p ? 3 : 0); }
  plants = plants.filter(function(k){ return nOf(k) > 0; });
  var mN = IT.master ? (st.cur ? 2 : 0) + (st.upd ? 2 : 0) : 0;
  var $t = $('#itMx');
  if(!plants.length && !mN){ $t.find('thead').html(''); $t.find('tbody').html('<tr><td class="ac grey-text">Select a State in Display Selection</td></tr>'); return; }

  var sims = {}; plants.forEach(function(k){ if(st.sim) sims[k] = itSim(k); });
  var mc = itMasterCur(), mu = itMasterUpd();
  // 행 = 보이는 상태들의 성분 합집합, 큰 농도 순
  var keys = {};
  plants.forEach(function(k){ [IT.cur[k], sims[k], k === p ? upd : null].forEach(function(m){ if(m) Object.keys(m).forEach(function(x){ keys[x] = 1; }); }); });
  if(mN){ Object.keys(mc.rows).forEach(function(x){ keys[x] = 1; }); if(st.upd) Object.keys(mu.rows).forEach(function(x){ keys[x] = 1; }); }
  function big(x){ var v = (upd && upd[x]) || (sims[p] && sims[p][x]) || (IT.cur[p] && IT.cur[p][x]) || mc.rows[x] || {}; return +v.conc || 0; }
  var order = Object.keys(keys).sort(function(a, b){ return big(b) - big(a); });

  var h1 = '<tr><th class="al nowrap" rowspan="2">Substance / CAS</th><th class="al nowrap" rowspan="2">CT</th><th class="al nowrap" rowspan="2">TS</th>'
    + plants.map(function(k){ return '<th class="ac nowrap itGs" colspan="'+nOf(k)+'"><div class="fLine vCenter hCenter">'+k+(k === p && upd ? cmpEditChip(lock) : '')+'</div></th>'; }).join('')
    + (mN ? '<th class="ac nowrap itGs" colspan="'+mN+'"><span data-tip="Worst-case Upper across plants → Conc normalized to 100% (prototype rule — Master derivation is TBD with the client)">Master</span></th>' : '') + '</tr>';
  var h2 = '<tr>' + plants.map(function(k){
    var h = '', first = ' itGs';
    if(st.cur){ h += '<th class="al nowrap'+first+'">Cur Src</th><th class="ar nowrap">Conc</th><th class="ar nowrap">Upper</th>'; first = ''; }
    if(st.sim){ h += '<th class="al nowrap'+first+'" data-tip="Calculated live from this plant’s Input &amp; Transformation">Sim Src</th><th class="ar nowrap">Conc</th><th class="ar nowrap">Upper</th>'; first = ''; }
    if(st.upd && k === p){ var e = upd ? ' itEditHead' : ''; h += '<th class="al nowrap'+first+e+'">Upd Src</th><th class="ar nowrap'+e+'">Conc</th><th class="ar nowrap'+e+'">Upper</th>'; }
    return h;
  }).join('') + (mN ? (st.cur ? '<th class="ar nowrap itGs">Cur Upper</th><th class="ar nowrap">Conc</th>' : '') + (st.upd ? '<th class="ar nowrap'+(st.cur ? '' : ' itGs')+'">Upd Upper</th><th class="ar nowrap">Conc</th>' : '') : '') + '</tr>';
  $t.find('thead').html(h1 + h2);

  var editing = upd && !lock;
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
    plants.forEach(function(k){
      var c = IT.cur[k] && IT.cur[k][key], s = sims[k] && sims[k][key], first = ' itGs';
      if(st.cur){ sum(k+'c', c); tr += '<td class="al font13 itSrc itCur'+first+'">'+(c ? srcTxt(c) : '—')+'</td><td class="ar itCur">'+itNum(c && c.conc)+'</td><td class="ar itCur">'+itNum(c && c.upper)+'</td>'; first = ''; }
      if(st.sim){
        sum(k+'s', s);
        // Simulated 가 Current 와 다르면 파랑 — 위 카드(BOM · Input)에서 바뀐 영향
        var sb = function(f){ return s && (!c || n(c[f]) !== n(s[f])) ? ' blue-text' : ''; };
        tr += '<td class="al font13 itSrc'+first+(s && (!c || srcTxt(c) !== srcTxt(s)) ? ' blue-text' : '')+'">'+(s ? srcTxt(s) : '—')+'</td><td class="ar'+sb('conc')+'">'+itNum(s && s.conc)+'</td><td class="ar'+sb('upper')+'">'+itNum(s && s.upper)+'</td>'; first = '';
      }
      if(!(st.upd && k === p)) return;
      if(!upd){ tr += '<td class="al grey-text'+first+'" colspan="3">—</td>'; return; }
      var u = upd[key];
      if(!u){ tr += '<td class="al itEditCell grey-text'+first+'" colspan="3">—</td>'; return; }
      sum(k+'u', u);
      var bl = function(f){ return !c || (f === 'src' ? srcTxt(c) !== srcTxt(u) : n(c[f]) !== n(u[f])); };
      if(!editing){ tr += '<td class="al font13 itSrc itEditCell'+first+(bl('src') ? ' blue-text fontM' : '')+'">'+srcTxt(u)+'</td><td class="ar itEditCell'+(bl('conc') ? ' blue-text fontM' : '')+'">'+itNum(u.conc)+'</td><td class="ar itEditCell'+(bl('upper') ? ' blue-text fontM' : '')+'">'+itNum(u.upper)+'</td>'; return; }
      var sv = u.src && u.src.length ? u.src.join(' + ') : '';
      tr += '<td class="al itEditCell'+first+'">'+sel('jsItSrc', key, IT_SRC, sv, bl('src'))+'</td>'
          + '<td class="ar itEditCell"><div class="aniInput inNumIn"><input type="text" class="browser-default ar jsItNum'+(bl('conc') ? ' blue-text' : '')+'" data-f="conc" value="'+(u.conc == null || u.conc === '' ? '' : itNum(u.conc))+'" placeholder="—"><span class="focus-border"></span></div></td>'
          + '<td class="ar nowrap itEditCell"><div class="fLine vCenter hFlexEnd"><div class="aniInput inNumIn"><input type="text" class="browser-default ar jsItNum'+(bl('upper') ? ' blue-text' : '')+((+u.conc > 0) && (u.upper == null || u.upper === '' || +u.upper < +u.conc) ? ' inNeed' : '')+'" data-f="upper" value="'+(u.upper == null || u.upper === '' ? '' : itNum(u.upper))+'" placeholder="—"><span class="focus-border"></span></div>'
          + '<a href="javascript:;" class="jsItDel ml5" data-tip="Remove from Update"><i class="material-symbols-outlined tiny">close</i></a></div></td>';
    });
    if(mN){
      var r1 = mc.rows[key], r2 = mu.rows[key];
      if(st.cur){ sum('mc', r1); tr += '<td class="ar itGs itCur">'+itNum(r1 && r1.upper)+'</td><td class="ar itCur">'+itNum(r1 && r1.conc)+'</td>'; }
      if(st.upd){
        sum('mu', r2);
        if(!upd && !itAttrChanged()) tr += '<td class="ar grey-text'+(st.cur ? '' : ' itGs')+'">—</td><td class="ar grey-text">—</td>';
        else { var mb = function(f){ return !r1 || !r2 || n(r1[f]) !== n(r2[f]) ? ' blue-text fontM' : ''; }; tr += '<td class="ar'+(st.cur ? '' : ' itGs')+(r2 ? mb('upper') : '')+'">'+itNum(r2 && r2.upper)+'</td><td class="ar fontM'+(r2 ? mb('conc') : '')+'">'+itNum(r2 && r2.conc)+'</td>'; }
      }
    }
    return tr + '</tr>';
  }).join('');
  // TOTAL
  function tc(id, cls){ var x = tot[id]; return '<td class="ar fontB'+(cls || '')+'">'+(x ? x.c.toFixed(2) : '—')+'</td><td class="ar fontB'+(cls || '')+'">'+(x ? x.u.toFixed(2) : '—')+'</td>'; }
  body += '<tr class="fontB itTot"><td class="al fontB" colspan="3">TOTAL</td>' + plants.map(function(k){
    var h = '', first = ' itGs';
    if(st.cur){ h += '<td class="'+first+'"></td>'+tc(k+'c'); first = ''; }
    if(st.sim){ h += '<td class="'+first+'"></td>'+tc(k+'s'); first = ''; }
    if(st.upd && k === p) h += upd ? '<td class="itEditCell'+first+'"></td>'+tc(k+'u', ' itEditCell') : '<td class="'+first+'" colspan="3"></td>';
    return h;
  }).join('') + (mN ? (st.cur ? '<td class="ar fontB itGs">'+(tot.mc ? tot.mc.u.toFixed(2) : '—')+'</td><td class="ar fontB">'+(tot.mc ? tot.mc.c.toFixed(2) : '—')+'</td>' : '')
                    + (st.upd ? (!upd && !itAttrChanged() ? '<td class="'+(st.cur ? '' : 'itGs')+'"></td><td></td>' : '<td class="ar fontB'+(st.cur ? '' : ' itGs')+(mu.upperTotal < 100 - 0.01 ? ' red-text' : '')+'">'+mu.upperTotal.toFixed(2)+'</td><td class="ar fontB">'+mu.total.toFixed(2)+'</td>') : '') : '') + '</tr>';
  $t.find('tbody').html(body);
  itStick();
}
// 앞 세 열 고정 + 두 번째 머리 줄 (BOM · Input 과 같은 방식)
function itStick(){
  var $t = $('#itMx'), heads = $t.find('thead tr:first th').slice(0, 3), lefts = [0];
  if(heads.length < 3) return;
  var r1 = $t.find('thead tr:first')[0]; $t.find('thead tr:eq(1) th').css('top', r1 ? r1.getBoundingClientRect().height + 'px' : 0);
  heads.each(function(i){ if(i < 2) lefts.push(lefts[i] + this.getBoundingClientRect().width); });
  function stick($c){ $c.each(function(i){ $(this).addClass('itStick' + (i === 2 ? ' itStickEnd' : '')).css('left', lefts[i] + 'px'); }); }
  stick(heads);
  $t.find('tbody tr').each(function(){
    var $f = $(this).children('td').first();
    if($f.attr('colspan') === '3') $f.addClass('itStick itStickEnd').css('left', '0px');
    else stick($(this).children('td').slice(0, 3));
  });
}

function itRender(){ if(!IT.ready) return; itRenderSel(); itRenderMx(); itRenderTa(); }

$(function(){
  // 시작 시 플랜트별 Current 스냅샷 — Input 확정값 기준 계산(이후 Update Request 승인 때만 바뀜). Input 카드 준비 뒤에
  BW_CTX.forEach(function(c){ var rows = inRows(c.key, 'cur'), eng = inRpEngine(rows);
    IT.cur[c.key] = itSimFrom(rows, IN_AR.products.map(function(x){ return {sub:x.sub, cas:x.cas, conc:eng[x.sub], resid:100, origin:x.role === 'BYPRODUCT' ? 'By-product' : 'Rxn Product'}; }));
  });
  IT.ready = true;
  bwRender();
  $(window).on('resize', itStick);
  $('#itMx').parent().on('scroll', function(){ $(this).toggleClass('itScrolled', this.scrollLeft > 0); });
  $('#itSel').on('change', '.jsItPlant', function(){ IT.show[$(this).data('k')] = this.checked; cmpAnimTable('#itMx', itRender); });
  $('#itSel').on('change', '.jsItMaster', function(){ IT.master = this.checked; cmpAnimTable('#itMx', itRender); });
  $('#itSel').on('change', '.jsItState', function(){ IT.states[$(this).data('k')] = this.checked; cmpAnimTable('#itMx', itRender); });
  $('#itBar').on('click', '.jsItStart', function(){ itStart($(this).data('b'), String($(this).data('f'))); });
  $('#itBar').on('click', '#itAddBtn', itAddOpen);
  $('#itBar').on('click', '#itDiscardBtn', itDiscard);
  $('#itAddOk').on('click', itAddSave);
  function cell(el){ return IT.upd[itTarget()][String($(el).closest('tr').data('k'))]; }
  $('#itMx').on('change', '.jsItSrc', function(){ var u = cell(this), v = $(this).val(); u.src = v ? v.split(' + ') : []; apDirty(); bwRender(); });
  $('#itMx').on('change', '.jsItNum', function(){ var u = cell(this), raw = $(this).val().replace(/[^0-9.]/g, ''); u[$(this).data('f')] = raw === '' ? null : itR(parseFloat(raw)); apDirty(); bwRender(); });
  $('#itMx').on('click', '.jsItDel', function(){ delete IT.upd[itTarget()][String($(this).closest('tr').data('k'))]; apDirty(); bwRender(); });
  $('#itTa').on('change', '.jsItTa', function(){ itTaSet($(this).data('f'), $(this).val()); });
  $('#itTa').on('change', '.jsItTaPpm', function(){ itTaSet('ppm', $.trim($(this).val()).replace(/[^0-9.]/g, '')); });
  $('#itMx').on('change', '.jsItAttr', function(){ var k = String($(this).data('k')), f = $(this).data('f'); (IT.attrUpd[k] = IT.attrUpd[k] || {})[f] = $(this).val(); apDirty(); bwRender(); });
});

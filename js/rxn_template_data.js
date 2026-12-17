/* Reaction Template Master — 데이터 · 공용 함수 (수정 요청 19~39장)
 *  쓰는 곳: apis_rxntpl_list.html(목록) · apis_rxntpl_pop.html(상세 · 작성) · apis_composition_pop.html(Applied Reaction 의 Change Template · Save to Reaction Template)
 *  Template = 반복되는 반응의 기본 Chemistry · Default Condition · Expected Product · Applicability 를 재사용하는 Master.
 *    계산의 Source of Truth 가 아님 — Yield 는 Reaction Product Conc% 로 복사되지 않고, Behavior / Residual 은 Input Composition 이 정함
 *  Version = Draft → Active → Superseded → Obsolete. Active 는 그 자리에서 고치지 않고 New Version(Draft) 으로만.
 *    새 Version 을 Active 로 올리면 앞 Active 는 Superseded. Applied Reaction 은 자기가 참조한 Template Version 을 그대로 유지(자동으로 안 바뀜)
 *  창 사이 공유: 팝업은 연 창(opener)의 RXT 를 그대로 씀 — 목록 ↔ 상세, Composition 팝업 ↔ 상세가 같은 데이터를 봄. 새로고침하면 처음 값으로
 */
var RXT_TYPES  = ['Ring-opening polymerization', 'Hydrosilylation', 'Condensation', 'Addition'];
var RXT_PREFIX = {'Ring-opening polymerization':'ROP', 'Hydrosilylation':'HYD', 'Condensation':'COND', 'Addition':'ADD'};
var RXT_ROLES  = ['REACTANT', 'CATALYST'];                 // 생성물은 Expected Products 에서 따로
var RXT_BEH    = ['Reacts', 'Remains', 'Removed'];
var RXT_MATCH  = ['Required', 'Expected', 'Optional'];
var RXT_PROLE  = ['PRODUCT', 'BYPRODUCT'];
var RXT_ORIGIN = ['Rxn Product', 'By-product', 'Co-product', 'Side product'];
var RXT_CTYPE  = ['Active', 'Bound', 'Biocide', 'Impurity'];
var RXT_ATM    = ['Nitrogen', 'Air', 'Vacuum'];
var RXT_VARIANT = ['Plant Default', 'Material Override', 'BOM Variant Override'];
var RXT_SCOPE_VARIANT = {PLANT_DEFAULT:'Plant Default', MATERIAL_OVERRIDE:'Material Override', BOM_VARIANT_OVERRIDE:'BOM Variant Override'};
var RXT_SIH = ['Yes', 'No', 'Conditional'];
var RXT_SIH_CHEM = ['Conditional / evaluate composition', 'Expected Yes', 'Expected No'];
var RXT_SIH_EV = ['Confirm from Composition / Substance Master', 'Test data preferred', 'Technology confirmation'];
var RXT_ANA = ['Case-by-case', 'Typically Yes', 'Typically No'];
var RXT_ANA_CAT = ['None / user selects', 'Partition coeff analogy – PDMS', 'Partition coeff analogy – Amino silicone', 'Partition coeff analogy – Hydrophilic silicone'];
var RXT_ST = {DRAFT:['bdBlue', 'Draft'], ACTIVE:['bdGreen', 'Active'], SUPERSEDED:['bdGray', 'Superseded'], OBSOLETE:['bdRed', 'Obsolete']};
var RXT_USER = 'R. Wijnands';

// Compliance Item Master — Composition 목록(apis_composition_list.html COMPOSITIONS)과 같은 CI · Material · Plant
//   Template 예시의 Applicability 는 반응이 있는 조성(목록의 WITH_REACTION)만 가리킴 — Blend 조성엔 Applied Reaction 이 없음
var RXT_CI = [
  {id:'E14P60K',  name:'ELEMENT14 PDMS 60K (Polydimethylsiloxane 60,000 cSt)', mats:['087962'], plants:['LV01', 'WTFD', 'TG01']},
  {id:'E14P125K', name:'ELEMENT14 PDMS 12.5K',     mats:['087953'], plants:['LV01']},
  {id:'AF1270',   name:'Silicone Antifoam S-1270', mats:['053371'], plants:['BZ01']},
  {id:'RTV133',   name:'RTV133 Cartridge',         mats:['009353', '10000311'], plants:['WTFD']},
  {id:'E14P5A',   name:'ELEMENT14 PDMS 5-A',       mats:['086702'], plants:['LV01']},
  {id:'E14P30KP', name:'ELEMENT14 PDMS 30K-P',     mats:['092232'], plants:['LV01']},
  {id:'SILAXLC',  name:'SILSOFT AX LC Fluid',      mats:['164488'], plants:['CH01']},
  {id:'E14P10K',  name:'ELEMENT14 PDMS 10K',       mats:['092244'], plants:['WTFD']},
  {id:'E14P10A',  name:'ELEMENT14 PDMS 10A',       mats:['086704'], plants:['LV01']},
  {id:'SIL034',   name:'SILSOFT 034 Fluid',        mats:['050467'], plants:['BZ01']}
];
function rxtCi(id){ return RXT_CI.find(function(c){ return c.id === id; }); }
function rxtCiFind(q){
  q = $.trim(q || '').toLowerCase(); if(!q) return [];
  return RXT_CI.filter(function(c){ return (c.id+' '+c.name+' '+c.mats.join(' ')).toLowerCase().indexOf(q) > -1; });
}

// ── 데이터 ──
var RXT = (function(){
  try { if(window.opener && window.opener !== window && window.opener.RXT) return window.opener.RXT; } catch(e){}
  function S(id){ var s = CMP_SUBM.find(function(x){ return x.id === id; }); return {id:s.id, name:s.name, cas:s.cas}; }
  function rules(o){ return $.extend({sih:'Conditional', sihChem:RXT_SIH_CHEM[0], sihEv:RXT_SIH_EV[0], pcaaLo:0.025, pcaaHi:3, ana:'Case-by-case', anaCat:RXT_ANA_CAT[0], anaNote:''}, o || {}); }
  function sc(ci, plant, mat, variant, from, note){ return {ci:ci, plant:plant || 'ALL', mat:mat || 'ALL', variant:variant || 'ALL', from:from || '', to:'', note:note || ''}; }
  var ropFormula = '[(CH₃)₂SiO]₄ (D4) + (CH₃)₃SiO–Si(CH₃)₃ (end-blocker) → –[Si(CH₃)₂O]ₙ– (PDMS 60K) + residual cyclics (D4/D5)';
  function ropLines(){ return [
    {sub:S('SU-005786'), role:'REACTANT', fg:'[(CH₃)₂SiO]₄', beh:'Reacts',  res:'3', match:'Required', note:''},
    {sub:S('SU-00D5'),   role:'REACTANT', fg:'[(CH₃)₂SiO]₅', beh:'Reacts',  res:'3', match:'Expected', note:''},
    {sub:S('SU-001310'), role:'CATALYST', fg:'KOH',          beh:'Removed', res:'0', match:'Expected', note:'Neutralized · filtered'}]; }
  function ropProds(y){ return [
    {sub:S('SU-063148'), role:'PRODUCT',   yield:y,       origin:'Rxn Product', ctype:'Active',   note:''},
    {sub:S('SU-00D5'),   role:'BYPRODUCT', yield:100 - y, origin:'By-product',  ctype:'Impurity', note:'Residual cyclics (D4 / D5)'}]; }
  function rop(v, st, o){ return $.extend({v:v, st:st, name:'Standard Anionic Ring-Opening Polymerization', type:'Ring-opening polymerization',
    desc:'Reusable default chemistry for applicable silicone compositions.', formula:ropFormula,
    conv:97, tFrom:140, tTo:160, hFrom:4, hTo:6, cat:S('SU-001310'), pressure:'', atm:'Nitrogen', other:'', notes:'',
    lines:ropLines(), prods:ropProds(97),
    scopes:[sc('E14P60K', '', '', '', '2025-03-01'), sc('E14P125K', '', '', '', '2025-03-01'), sc('E14P10K', '', '', '', '2025-09-15'), sc('E14P200K', '', '', '', '2026-12-16', 'New CI — no manufacturing context yet')], rules:rules()}, o); }
  return [
    {id:'ROP-001', vers:[
      rop(1, 'SUPERSEDED', {conv:95, tFrom:140, tTo:165, hFrom:4, hTo:8, prods:ropProds(95), scopes:[sc('E14P60K', '', '', '', '2025-03-01')], at:'2025-03-01', by:'A. Mueller', sum:'Initial release'}),
      rop(2, 'SUPERSEDED', {conv:96, hFrom:4, hTo:6, prods:ropProds(96), scopes:[sc('E14P60K', '', '', '', '2025-03-01'), sc('E14P125K', '', '', '', '2025-03-01')], at:'2025-09-15', by:'A. Mueller', sum:'Reaction time narrowed · E14P125K added'}),
      rop(3, 'ACTIVE',     {at:'2026-02-10', by:'L. Schmidt', sum:'Default conversion 96 → 97% · E14P10K added'})]},
    {id:'ROP-002', vers:[
      rop(1, 'DRAFT', {name:'Partial Ring-Opening Polymerization', desc:'Ring-opening stopped at partial conversion — higher residual cyclics.',
        conv:85, tFrom:120, tTo:140, hFrom:2, hTo:3, prods:ropProds(85), scopes:[sc('E14P30KP', '', '', '', '')], at:'2026-06-09', by:'L. Schmidt', sum:''})]},
    {id:'ROP-003', vers:[
      rop(1, 'SUPERSEDED', {name:'LV01 Material-specific ROP', desc:'LV01 reactor line — tighter temperature window for material 087962.',
        conv:96, tFrom:145, tTo:160, hFrom:5, hTo:6, prods:ropProds(96), scopes:[sc('E14P60K', 'LV01', '087962', '', '2025-11-10')], at:'2025-11-10', by:'A. Mueller', sum:'Initial release'}),
      rop(2, 'ACTIVE',     {name:'LV01 Material-specific ROP', desc:'LV01 reactor line — tighter temperature window for material 087962.',
        conv:96, tFrom:145, tTo:155, hFrom:5, hTo:6, prods:ropProds(96), scopes:[sc('E14P60K', 'LV01', '087962', '', '2025-11-10')], at:'2026-04-28', by:'A. Mueller', sum:'Temperature window 145–160 → 145–155 °C'})]},
    {id:'COND-001', vers:[
      {v:1, st:'SUPERSEDED', name:'Standard Condensation', type:'Condensation', desc:'Silanol condensation cure — water released as by-product.', formula:'≡Si–OH + HO–Si≡ → ≡Si–O–Si≡ + H₂O',
       conv:98, tFrom:20, tTo:40, hFrom:12, hTo:24, cat:null, pressure:'', atm:'Air', other:'', notes:'',
       lines:[{sub:S('SU-070131'), role:'REACTANT', fg:'≡Si–OH', beh:'Reacts', res:'2', match:'Required', note:''}],
       prods:[{sub:S('SU-063148'), role:'PRODUCT', yield:98, origin:'Rxn Product', ctype:'Active', note:''}, {sub:S('SU-007732'), role:'BYPRODUCT', yield:2, origin:'By-product', ctype:'Impurity', note:''}],
       scopes:[sc('RTV133', '', '', '', '2025-05-20')], rules:rules({sih:'No', sihChem:'Expected No'}), at:'2025-05-20', by:'M. Diaz', sum:'Initial release'},
      {v:2, st:'ACTIVE', name:'Standard Condensation', type:'Condensation', desc:'Silanol condensation cure — water released as by-product.', formula:'≡Si–OH + HO–Si≡ → ≡Si–O–Si≡ + H₂O',
       conv:98, tFrom:20, tTo:40, hFrom:12, hTo:24, cat:null, pressure:'', atm:'Air', other:'', notes:'',
       lines:[{sub:S('SU-070131'), role:'REACTANT', fg:'≡Si–OH', beh:'Reacts', res:'2', match:'Required', note:''}, {sub:S('SU-009006'), role:'REACTANT', fg:'≡Si–OH', beh:'Reacts', res:'2', match:'Optional', note:''}],
       prods:[{sub:S('SU-063148'), role:'PRODUCT', yield:98, origin:'Rxn Product', ctype:'Active', note:''}, {sub:S('SU-007732'), role:'BYPRODUCT', yield:2, origin:'By-product', ctype:'Impurity', note:''}],
       scopes:[sc('RTV133', '', '', '', '2025-05-20'), sc('E14P10A', '', '', '', '2026-01-12'), sc('E14P30KP', 'LV01', '', '', '2026-01-12'), sc('NPI1024', '', '', '', '2026-12-16', 'New CI — no manufacturing context yet')],
       rules:rules({sih:'No', sihChem:'Expected No'}), at:'2026-01-12', by:'M. Diaz', sum:'Silanol co-reactant line added · E14P10A · E14P30KP (LV01) added'}]}
  ];
})();

// ── 조회 ──
function rxtFind(id){ return RXT.find(function(t){ return t.id === id; }); }
function rxtVer(t, v){ return t.vers.find(function(x){ return x.v === +v; }); }
function rxtActive(t){ return t.vers.find(function(x){ return x.st === 'ACTIVE'; }); }
function rxtDraft(t){ return t.vers.find(function(x){ return x.st === 'DRAFT'; }); }
function rxtLatest(t){ return t.vers[t.vers.length - 1]; }
function rxtHead(t){ return rxtActive(t) || rxtLatest(t); }                      // 목록 · 상세가 먼저 보여 주는 Version
function rxtLbl(t, v){ return t.id+' · v'+v.v; }
function rxtChip(st, cls){ var m = RXT_ST[st]; return '<span class="roundBox '+m[0]+(cls ? ' '+cls : '')+'">'+m[1]+'</span>'; }
function rxtRng(a, b, unit){ var x = a === '' || a == null ? '' : String(a), y = b === '' || b == null ? '' : String(b); return !x && !y ? '—' : (x && y && x !== y ? x+'–'+y : (x || y))+' '+unit; }
function rxtTemp(v){ return rxtRng(v.tFrom, v.tTo, '°C'); }
function rxtTime(v){ return rxtRng(v.hFrom, v.hTo, 'h'); }
function rxtConv(v){ return v.conv === '' || v.conv == null ? '—' : v.conv+'%'; }
function rxtScopeN(v){ return v.scopes.length+' scope'+(v.scopes.length === 1 ? '' : 's'); }
// Applicability 한 줄 — "CI + ALL" · "CI + LV01 + MAT 087962 + Material Override"
function rxtScopeTxt(s){
  var p = [s.ci]; if(s.plant !== 'ALL') p.push(s.plant); if(s.mat !== 'ALL') p.push('MAT '+s.mat); if(s.variant !== 'ALL') p.push(s.variant);
  return p.length === 1 ? s.ci+' · ALL' : p.join(' · ');
}
function rxtToday(){ return new Date().toISOString().slice(0, 10); }
// 지금 맥락에서 고를 수 있는 Template (29장) — Active 만 · CI 는 반드시 일치 · Plant → Material → Variant 는 정해져 있으면 모두 만족 · 유효 기간 안
//   결과 = "고를 수 있는 목록" — 자동으로 적용하지 않음
function rxtScopeHit(s, ctx){
  var d = rxtToday();
  return s.ci === ctx.ci && (s.plant === 'ALL' || s.plant === ctx.plant) && (s.mat === 'ALL' || s.mat === ctx.mat) && (s.variant === 'ALL' || s.variant === ctx.variant)
      && (!s.from || s.from <= d) && (!s.to || s.to >= d);
}
function rxtApplicable(ctx){
  var out = [];
  RXT.forEach(function(t){ var v = rxtActive(t); if(!v) return;
    var hit = v.scopes.filter(function(s){ return rxtScopeHit(s, ctx); });
    // 가장 좁게 맞는 Scope 를 보여 줌 (CI + ALL 보다 CI + Plant + Material)
    hit.sort(function(a, b){ return rxtScopeTxt(b).length - rxtScopeTxt(a).length; });
    if(hit.length) out.push({t:t, v:v, scope:hit[0]}); });
  return out;
}

// ── Version 수명 주기 ──
function rxtClone(o){ return JSON.parse(JSON.stringify(o)); }
function rxtBlank(){
  return {v:1, st:'DRAFT', name:'', type:'', desc:'', formula:'', conv:'', tFrom:'', tTo:'', hFrom:'', hTo:'', cat:null, pressure:'', atm:'', other:'', notes:'',
          lines:[], prods:[], scopes:[], rules:{sih:'Conditional', sihChem:RXT_SIH_CHEM[0], sihEv:RXT_SIH_EV[0], pcaaLo:0.025, pcaaHi:3, ana:'Case-by-case', anaCat:RXT_ANA_CAT[0], anaNote:''},
          at:rxtToday(), by:RXT_USER, sum:''};
}
// Template ID — 첫 저장 때 시스템이 붙임 (Reaction Type 머리글자 + 일련번호). Version 이 올라가도 같은 ID
function rxtNewId(type){
  var pre = RXT_PREFIX[type] || 'RXT', n = 0;
  RXT.forEach(function(t){ var m = t.id.match(/^([A-Z]+)-(\d+)$/); if(m && m[1] === pre) n = Math.max(n, +m[2]); });
  return pre+'-'+('00'+(n + 1)).slice(-3);
}
// New Version — Active(없으면 마지막) Version 을 복사한 Draft. 이미 Draft 가 있으면 그걸 돌려줌(한 Template 에 Draft 하나)
function rxtNewVersion(t){
  var d = rxtDraft(t); if(d) return d;
  var src = rxtHead(t), n = rxtClone(src);
  n.v = rxtLatest(t).v + 1; n.st = 'DRAFT'; n.at = rxtToday(); n.by = RXT_USER; n.sum = ''; n.from = src.v;
  t.vers.push(n); return n;
}
function rxtActivate(t, v, sum){
  var prev = rxtActive(t); if(prev && prev !== v) prev.st = 'SUPERSEDED';
  v.st = 'ACTIVE'; v.at = rxtToday(); v.by = RXT_USER; v.sum = sum || v.sum || (prev ? '' : 'Initial release'); delete v.from;
}
function rxtDiscard(t, v){
  t.vers.splice(t.vers.indexOf(v), 1);
  if(!t.vers.length) RXT.splice(RXT.indexOf(t), 1);
}
// 두 Version 의 차이 — Compare · Save to Reaction Template 미리보기가 같이 씀
function rxtProdTxt(v){ return v.prods.map(function(p){ return p.sub.name+' ('+p.role+' '+p.yield+'%)'; }).join(' / ') || '—'; }
function rxtLineTxt(v){ return v.lines.map(function(l){ return l.sub.name+' ('+l.role+(l.beh ? ' · '+l.beh : '')+')'; }).join(' / ') || '—'; }
function rxtFields(v){
  return [['Template Name', v.name || '—'], ['Reaction Type', v.type || '—'], ['Description', v.desc || '—'],
          ['Default Conversion', rxtConv(v)], ['Temperature', rxtTemp(v)], ['Reaction Time', rxtTime(v)], ['Catalyst / Initiator', v.cat ? v.cat.name : '—'],
          ['Pressure / Atmosphere', [v.pressure, v.atm].filter(Boolean).join(' · ') || '—'], ['pH / Solvent / Other', v.other || '—'], ['Condition Notes', v.notes || '—'],
          ['Reaction Lines', rxtLineTxt(v)], ['Expected Products', rxtProdTxt(v)],
          ['Applicability', v.scopes.map(rxtScopeTxt).join(' / ') || '—'],
          ['SiH Assessment', [v.rules.sih, v.rules.sihChem, v.rules.sihEv].join(' · ')], ['PCAA Trigger', 'D4 '+v.rules.pcaaLo+'% – '+v.rules.pcaaHi+'%'],
          ['Analogy Guidance', [v.rules.ana, v.rules.anaCat].join(' · ')+(v.rules.anaNote ? ' · '+v.rules.anaNote : '')]];
}
function rxtDiff(a, b){
  var fa = rxtFields(a), fb = rxtFields(b);
  return fa.map(function(x, i){ return {f:x[0], a:x[1], b:fb[i][1]}; }).filter(function(r){ return r.a !== r.b; });
}
function rxtEsc(t){ return $('<div>').text(t == null ? '' : String(t)).html(); }

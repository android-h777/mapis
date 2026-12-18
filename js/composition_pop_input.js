// ── Input & Transformation · ① Input Composition (참조 v265 pane-INA — secaBuild / renderSecA) ──
//   Input 성분 = BOM Workspace 의 CBOM 원료 줄 × 원료별 성분 구성(SUBSTANCE_BY_LEAF).
//   기본 Behavior 는 CBOM Ingredient Type 으로 정해짐(resolveInputBehavior). Reagent / Separates 는 Technology 확인 필요.
//   수정 요청(2026-12-14 "Composition Management Tool 수정 요청사항" 6~16장):
//     · Input 하나 = 맥락 하나(Plant + CBOM + Applicability) — Active CBOM 마다 Active Input 하나(IN.committed[맥락 key])
//     · 상태 셋을 따로: Current(승인된 값) · Simulation(What-if, 최신 원본으로 다시 계산 · 읽기 전용 · 결재 대상 아님) · Update(고치는 초안 · 결재 대상)
//     · 초안은 누를 때만 생김: Create Simulation / Create Revision(원본 CBOM 이 개정 중일 때 그 버전을 따라감) / Create Update(같은 원본에서 판단 값만 고침)
//       새 CBOM 을 만들면 Input v1 초안이 같이 생김(따로 누르지 않음)
//     · Basis / Lineage(읽기 전용) · 반응 구역 맨 위 맥락 표시
//     · 성분으로 풀 수 없는 원료(CI 없음 · Master Item Composition 없음) = 그 원료 줄에 Source Not Ready, 결재 요청 막음
//     · Add Substance Exception = 성분 마스터 검색으로만(자유 입력 없음) · 없으면 Request New Substance

// 원료(CBOM 줄)별 성분 구성 — 참조 SUBSTANCE_BY_LEAF. rr = 반응 역할(REACTANT / CATALYST), frac = 비율, uf = 상한 비율
var IN_SUBS = {
  '005786':  [{name:'Octamethylcyclotetrasiloxane (D4)', cas:'556-67-2', ec:'209-136-7', rr:'REACTANT', frac:0.94, uf:0.97, svhc:true},
              {name:'Decamethylcyclopentasiloxane (D5, cyclic impurity)', cas:'541-02-6', ec:'208-764-9', rr:'', frac:0.05, uf:0.08, svhc:true},
              {name:'Hydroxyl-terminated polydimethylsiloxane', cas:'70131-67-8', ec:'274-408-4', rr:'', frac:0.01, uf:0.02, svhc:false}],
  '079840':  [{name:'Potassium hydroxide (catalyst)', cas:'1310-58-3', ec:'215-181-3', rr:'CATALYST', frac:1.0, svhc:false}],
  'SUB-D5':  [{name:'Decamethylcyclopentasiloxane (D5)', cas:'541-02-6', ec:'208-764-9', rr:'REACTANT', frac:1.0, svhc:true}],
  '091650':  [{name:'Polydimethylsiloxane, silanol (Y-10980 additive)', cas:'9006-65-9', ec:'232-910-4', rr:'', frac:1.0, svhc:false}],
  'ADD-SA2': [{name:'Polydimethylsiloxane (siloxane additive SA-2)', cas:'9016-00-6', ec:'618-331-6', rr:'', frac:1.0, svhc:false}],
  '006532':  [{name:'Silopren S-10 (process fluid)', cas:'—', ec:'—', rr:'', frac:1.0, svhc:false}],
  '005816':  [{name:'MGT 1928 process aid (siloxane)', cas:'—', ec:'—', rr:'', frac:1.0, svhc:false}],
  '079974':  [{name:'Viscasil 60M (polydimethylsiloxane)', cas:'63148-62-9', ec:'613-156-5', rr:'', frac:1.0, svhc:false}],
  '126624':  [{name:'Silicon dioxide (fumed silica)', cas:'112945-52-5', ec:'231-545-4', rr:'', frac:1.0, svhc:false}]
};
// 성분 마스터(CMP_SUBM · cmpSubFind · CMP_SUBREQ) = js/composition_master.js — Reaction Template Master 와 같이 씀

// Applied Reaction (참조 APPLIED_REACTION · REACT_LINES) — 템플릿은 참고 지식, 이 조성의 반응 정의는 Applied Reaction
//   맥락(CBOM)마다 한 벌(IN_ARS[key]) — 코드는 IN_AR · IN_CONV 로 "지금 작업 맥락의 것"을 그대로 읽고 씀(아래 defineProperty)
//   Source Template ID + Version 을 고정 기록(tplId · tplVer) — Template 에 새 Version 이 나와도 자동으로 안 바뀜 (수정 요청 31장 ⑱)
//   cv = 이 Applied Reaction 에 적용한 전환율(Edit Conditions 로 바꾼 값), conv = 가져올 때의 Template 기본값
var IN_AR0 = {
  tplId:'ROP-001', tplVer:3, tpl:'ROP-001 · v3 · Standard Anionic Ring-Opening Polymerization', type:'Ring-opening polymerization', conv:97, cv:97,
  formula:'[(CH₃)₂SiO]₄ (D4) + (CH₃)₃SiO–Si(CH₃)₃ (end-blocker) → –[Si(CH₃)₂O]ₙ– (PDMS 60K) + residual cyclics (D4/D5)',
  catalyst:'KOH', catalystDesc:'KOH · potassium silanolate (Type D — neutralized)', temp:'140 – 160 °C', time:'4 – 6 h',
  lines:[{cas:'556-67-2', sub:'Octamethylcyclotetrasiloxane (D4)', role:'REACTANT'},
         {cas:'541-02-6', sub:'Decamethylcyclopentasiloxane (D5)', role:'REACTANT'},
         {cas:'1310-58-3', sub:'Potassium hydroxide (catalyst)', role:'CATALYST'}],
  products:[{sub:'Polydimethylsiloxane (PDMS 60K)', cas:'63148-62-9', role:'PRODUCT', yield:97},
            {sub:'Residual cyclics (D4/D5)', cas:'541-02-6', role:'BYPRODUCT', yield:3}]
};
var IN_ARS = {}, IN_ARC = {};   // [맥락] 지금 값 · 마지막 Commit 때 값(초안을 버리면 여기로 되돌림)
function inAr(k){
  k = k || (typeof IN !== 'undefined' && IN && IN.wk) || '_';
  if(!IN_ARS[k]){ IN_ARS[k] = JSON.parse(JSON.stringify(IN_AR0)); IN_ARC[k] = JSON.parse(JSON.stringify(IN_AR0)); }
  return IN_ARS[k];
}
Object.defineProperty(window, 'IN_AR', {get:function(){ return inAr(); }, configurable:true});
// 전환율 — 잔류의 "기대값" 안내 · 일관성 확인에만 씀 (잔류를 자동으로 정하지 않음 — 계산 Logic 정의 3C)
Object.defineProperty(window, 'IN_CONV', {get:function(){ return inAr().cv; }, set:function(v){ inAr().cv = v; }, configurable:true});
function inArChanged(k){ inAr(k); return JSON.stringify(IN_ARS[k]) !== JSON.stringify(IN_ARC[k]); }
function inArRevert(k){ if(IN_ARC[k]) IN_ARS[k] = JSON.parse(JSON.stringify(IN_ARC[k])); }
function inArCommit(k){ if(IN_ARS[k]) IN_ARC[k] = JSON.parse(JSON.stringify(IN_ARS[k])); }
// Source Template lineage — "ROP-001 · v3"
function inArTplLbl(a){ return a.tplId+' · v'+a.tplVer; }
function inArTpl(a){ var t = rxtFind(a.tplId); return t ? {t:t, v:rxtVer(t, a.tplVer)} : null; }
// 지금 맥락 = Template Applicability 를 가르는 키 (CI · Plant · Material · Composition Variant)
function inArCtx(k){
  var c = bwCtx(k || IN.wk);
  return {ci:window.CMP_ACTIVE ? CMP_ACTIVE.ci : 'E14P60K', plant:c.plant, mat:c.mat, variant:RXT_SCOPE_VARIANT[c.scope] || 'Plant Default'};
}
// "140 – 160 °C" → [140, 160]
function inArRange(s){ var m = String(s || '').match(/-?\d+(\.\d+)?/g) || []; return [m[0] == null ? '' : +m[0], m[1] == null ? (m[0] == null ? '' : +m[0]) : +m[1]]; }
var IN_BEHS = ['Remains', 'Reacts', 'Removed', 'Excluded'];

// Ingredient Type → 허용 Behavior (참조 inAllowedBeh)
function inAllowed(t){
  if(t === 'Blend') return ['Remains'];
  if(t === 'Process Aid' || t === 'Clean-up' || t === 'Filter Aid') return ['Excluded'];
  if(t === 'Reagent') return ['Reacts', 'Remains', 'Removed'];
  if(t === 'Separates' || t === 'Other') return ['Remains', 'Removed'];
  return IN_BEHS;
}
// Ingredient Type → 기본 Behavior (참조 resolveInputBehavior). level: LOCKED(자동) · REQUIRED(Technology 확인) · SKIP(Input 제외)
function inResolve(t, s){
  if(t === 'Alt Ingredient' || t === 'Recycle') return {level:'SKIP'};
  if(t === 'Blend') return {beh:'Remains', res:100, level:'LOCKED'};
  if(t === 'Process Aid' || t === 'Clean-up' || t === 'Filter Aid') return {beh:'Excluded', res:0, level:'LOCKED'};
  if(t === 'Reagent')   return {beh:'', res:null, level:'REQUIRED', sug:s.rr === 'REACTANT' ? 'Reacts' : ''};
  if(t === 'Separates') return {beh:'', res:null, level:'REQUIRED', sug:s.rr === 'CATALYST' ? 'Removed' : ''};
  return {beh:'', res:null, level:'REQUIRED', sug:''};
}
// 이미 확정된(persisted) 판단 — 시작 데이터의 Current. Reagent 반응물 = Reacts · 잔류 3(Technology 가 정해 둔 값), Separates 촉매 = Removed 0, 그 밖 = Remains
function inPersisted(t, s){
  var r = inResolve(t, s);
  if(r.level !== 'REQUIRED') return r;
  if(t === 'Reagent' && s.rr === 'REACTANT') return {beh:'Reacts', res:3};
  if(t === 'Separates' && s.rr === 'CATALYST') return {beh:'Removed', res:0};
  return {beh:'Remains', res:100};
}
// Behavior 를 고르면 따라오는 잔류 — Remains 100 · Excluded 0 만 정해짐. Reacts · Removed 는 Technology 가 입력(전환율은 기대값 안내만)
function inResFor(beh){ return beh === 'Remains' ? 100 : (beh === 'Excluded' ? 0 : null); }

// 상태 — 전부 맥락 key(BW_CTX.key) 기준
var IN = {
  wk: 'LV01',                                      // 작업 맥락 — 버튼 · Lineage · 반응 구역이 따라가는 Input 하나
  show: {},                                        // 같이 비교해 볼 다른 맥락 [key] = true (Current 만)
  states: {cur:true, sim:true, upd:true},          // 보이기 — 상태 열
  ver: {},                                         // Active Input 버전 번호 [key] (없으면 0)
  basis: {},                                       // Active Input 의 Creation Basis [key]
  sim: {},                                         // Simulation 을 만들어 둔 맥락 [key] = true
  draft: {},                                       // Update 초안 [key] = {ver, isNew}
  dec: {},                                         // Technology 판단 덮어쓰기 [key][행 key] = {beh, res}
  rx: {},                                          // 반응 조건을 바꾼 맥락 [key] = true (Commit 때 지움)
  committed: {},                                   // Commit 된 Current 스냅샷 [key] = rows (이후 다시 계산하지 않음 — 가이드 19장)
  exPend: null,                                    // Add Substance Exception 으로 생긴 빈 줄 {code} — 화면 상태(저장 안 함)
  man: {},                                         // 성분 예외 [key] = [{code, sid, name, cas, ec, conc, beh, res, reason}]
  ciReq: {},                                       // Request CI 를 누른 원료 [cid] = true
  uom: {}                                          // 성분별 표시 · 입력 단위 [key][행 key] = '%' | 'ppm' | 'ppb' (설계자 최종 요청 06)
};
function inKey(code, s){ return code + '|' + s.name; }
function inNum(v){ return v == null || v === '' ? '' : (+(+v).toFixed(2)).toFixed(2); }
// UoM (설계자 최종 요청 06) — 표시 · 입력 단위만 바꿈. 값은 늘 % w/w 로 저장 · 계산하고 합계도 % (150 ppm = 0.015%)
//   계산으로 만든 행은 0.01% 까지라 ppm 은 100 단위로 보임. 손으로 넣는 성분 예외는 넣은 값 그대로 저장
var IN_UOM = {'%':1, 'ppm':1e4, 'ppb':1e7};
function inUom(key){ return (IN.uom[IN.wk] || {})[key] || '%'; }
function inVal(v, u){
  if(v == null || v === '') return '';
  if(!u || u === '%'){ var t = +(+v).toFixed(7); return t === +t.toFixed(2) ? inNum(t) : t.toFixed(7).replace(/0+$/, ''); }   // 지수 표기(5e-7) 안 씀   // 2자리보다 정밀한 값(손으로 넣은 ppm 등)은 그 자리까지
  return (+(+v * IN_UOM[u]).toFixed(3)).toLocaleString('en-US', {maximumFractionDigits:3});
}
function inUomCell(key, ed){
  var u = inUom(key);
  return ed ? '<select class="browser-default ht25 jsInUom">'+Object.keys(IN_UOM).map(function(x){ return '<option'+(x === u ? ' selected' : '')+'>'+x+'</option>'; }).join('')+'</select>' : u;
}
function inEsc(t){ return $('<div>').text(t == null ? '' : String(t)).html().replace(/"/g, '&quot;'); }
// 화면에 나오는 맥락 — Active CBOM 이 있거나 새 CBOM 초안이 열려 있는 것
function inCtxList(){ return BW_CTX.filter(function(c){ return !c.noActive || BW_DRAFT[c.key]; }); }
// Input Composition ID — CBOM 과 1:1 (CB-… ↔ IN-…)
function inId(c){ var d = BW_DRAFT[c.key]; return ((c.noActive && d && d.code) || c.cbom).replace(/^CB-/, 'IN-'); }
function inFocus(k){ if(bwCtx(k)) IN.wk = k; }
function inOpen(){ return Object.keys(IN.draft).length > 0; }

// 원료를 성분으로 풀 수 있나 — '' 준비됨 · 'CI' Compliance Item 없음 · 'MIC' 성분 구성(Master Item Composition) 없음
function inSrcState(cid){
  if(IN_SUBS[cid]) return '';
  var m = BW_MAT_MASTER.find(function(x){ return x.matId === cid; });
  return m && !m.ci ? 'CI' : 'MIC';
}
// 맥락의 CBOM 줄 — mode 'cur' = Active CBOM, 그 밖(Simulation · Update) = Working Draft(있으면) 또는 Active
function inSource(k, mode){
  var c = bwCtx(k), d = mode !== 'cur' && bwRev(k) && BW_DRAFT[k];   // 안 바꾼 초안은 원본으로 치지 않음
  return {draft:!!d, cbom:(d && d.code) || c.cbom, ver:d ? d.ver : c.ver,
          line:function(ing){ var x = d ? d.lines[ing.cid] : (c.noActive ? null : ing.cb[k]); return x && x.val != null ? x : null; }};
}
// 최신 원본에서 성분으로 못 푼 원료들 (Alt Ingredient · Recycle 은 원래 Input 에 안 들어가니 제외)
function inIssues(k){
  var src = inSource(k, 'upd'), a = [];
  BW_ING.forEach(function(ing){
    var l = src.line(ing); if(!l || l.type === 'Alt Ingredient' || l.type === 'Recycle') return;
    var st = inSrcState(ing.cid); if(st) a.push({code:ing.cid, mat:ing.name, comp:ing.comp, kind:st, val:l.val});
  });
  return a;
}
// 이 맥락의 Input 이 그 원본 위에 서 있을 때만(Simulation · Update 가 있을 때) Not Ready
function inNotReady(k){ return IN.draft[k] || IN.sim[k] ? inIssues(k) : []; }

// 성분 행 만들기 (참조 secaBuild) — mode 'act' = Active CBOM + 확정 판단(시작 스냅샷용),
//   'sim' = 최신 원본으로 다시 계산 + 이전 판단 이어받기(유형이 같을 때), 'upd' = sim + Technology 판단 · 성분 예외
function inBuild(k, mode){
  var src = inSource(k, mode === 'act' ? 'cur' : 'upd'), curMap = {}, rows = [];
  if(mode !== 'act') inRows(k, 'cur').forEach(function(r){ curMap[r.key] = r; });
  // 새 CBOM 을 다른 CBOM 에서 복사해 만들었으면 그 CBOM 의 Input 판단을 시작값으로 이어받음 (Creation Basis lineage)
  var from = mode !== 'act' && !IN.ver[k] && BW_DRAFT[k] && BW_DRAFT[k].srcKey;
  if(from) inRows(from, 'cur').forEach(function(r){ curMap[r.key] = r; });
  BW_ING.forEach(function(ing){
    var l = src.line(ing); if(!l || inSrcState(ing.cid)) return;   // 못 푸는 원료는 성분 행이 없음(inIssues)
    var t = l.type;
    IN_SUBS[ing.cid].forEach(function(s){
      var rv = inResolve(t, s); if(rv.level === 'SKIP') return;
      var key = inKey(ing.cid, s);
      var row = {key:key, code:ing.cid, mat:ing.name, sub:s.name, cas:s.cas, ec:s.ec, rr:s.rr, svhc:s.svhc, itype:t, level:rv.level, sug:rv.sug || '',
                 conc:+(l.val * s.frac).toFixed(2), upper:+(l.val * (s.uf != null ? s.uf : s.frac)).toFixed(2)};
      if(mode === 'act'){ var p = inPersisted(t, s); row.beh = p.beh; row.res = p.res; }
      else if(rv.level === 'LOCKED'){ row.beh = rv.beh; row.res = rv.res; }
      else {
        var c = curMap[key];
        if(c && c.itype === t){ row.beh = c.beh; row.res = c.res; }          // 이전 판단 이어받기
        else { row.beh = ''; row.res = null; row.typeChg = !!c; row.prevBeh = c ? c.beh : ''; }
        var o = mode === 'upd' && (IN.dec[k] || {})[key];
        if(o){ row.beh = o.beh; row.res = o.res; }
      }
      row.ct = s.svhc ? 'Impurity' : (row.beh === 'Reacts' ? 'Active Component' : 'Constituent');
      rows.push(row);
    });
  });
  if(mode === 'upd') (IN.man[k] || []).forEach(function(m, i){
    rows.push({key:'MAN|'+m.code+'|'+(m.sid || m.name), code:m.code, mat:(bwIng(m.code) || {}).name || m.code, sub:m.name, cas:m.cas || '—', ec:m.ec || '—', svhc:false, itype:'', level:'MANUAL', manual:i,
               conc:m.conc, upper:m.conc, beh:m.beh, res:m.res, reason:m.reason, sid:m.sid, ct:'Constituent'});
  });
  return rows;
}
// mode 'cur' = 확정 스냅샷(Active Input 이 없으면 빈 목록) · 'sim' · 'upd'
function inRows(k, mode){
  if(mode === 'cur') return IN.committed[k] ? JSON.parse(JSON.stringify(IN.committed[k])) : [];
  return inBuild(k, mode);
}
function inTotal(rows, f){ return rows.reduce(function(a, r){ return a + (r.beh === 'Excluded' || r[f] == null || r[f] === '' ? 0 : +r[f]); }, 0); }
// Excluded 행만 (설계자 최종 요청 05) — 참고용 소계, Included TOTAL 에 안 더함
function inExTotal(rows, f){ return rows.reduce(function(a, r){ return a + (r.beh !== 'Excluded' || r[f] == null || r[f] === '' ? 0 : +r[f]); }, 0); }

// ── 초안 · Simulation 만들기 / 버리기 ──
// 초안 종류 — new = 새 CBOM 과 같이 생긴 v1 · rev = 원본 CBOM 이 개정 중(그 버전을 따라감) · upd = 같은 원본에서 판단 값만
function inKind(k){ return IN.draft[k].isNew ? 'new' : (bwRev(k) ? 'rev' : 'upd'); }
function inBasisTxt(k){
  var c = bwCtx(k), d = IN.draft[k], bd = BW_DRAFT[k];
  if(!d) return IN.basis[k] || '—';
  var kind = inKind(k);
  if(kind === 'new') return 'New CBOM '+d.ver+(bd && bd.basis ? ' · from '+(bd.basis === 'MFG' ? 'Manufacturing BOM' : bd.basis === 'MANUAL' ? 'Manual' : bd.basis) : '');
  return (kind === 'rev' ? 'Revision of ' : 'Update of ')+inId(c)+' v'+IN.ver[k];
}
// 요청 대상 CBOM 이 아니면 초안을 못 만듦 (한 요청 = CBOM 하나, 고르기 전엔 보기 모드)
function inBlocked(k){ return !!cmpReqBlk(k); }
function inDiscard(k, quiet){
  var c = bwCtx(k), d = IN.draft[k]; if(!d || d.isNew) return;
  delete IN.draft[k]; delete IN.dec[k]; delete IN.man[k]; delete IN.rx[k]; inArRevert(k);
  if(IN_RP.ctx === k && IN_RP.cur){ IN_RP.upd = JSON.parse(JSON.stringify(IN_RP.cur)); }
  if(quiet) return;
  tlToast({html:inId(c)+' '+d.ver+' Draft discarded — v'+IN.ver[k]+' stays Active', type:'info'});
  bwRender();
}
// 수정 모드 = 대상 CBOM 의 Input Update 가 자동으로 열림(이전 버전 값 그대로, 사용자는 고치기만) · 원본 CBOM 수량이 바뀌면 Simulation 도 자동
//   대상이 아닌 맥락의 자동 초안은 정리(새 CBOM v1 은 CBOM 초안과 같이 감). 안 고친 Update 는 요청에 안 들어감 (hoo 2026-12-14)
function inAuto(){
  var r = cmpReq();
  Object.keys(IN.draft).forEach(function(k){ if(k !== r && !IN.draft[k].isNew) inDiscard(k, true); });
  if(r && !apLocked() && bwCtx(r) && IN.ver[r] && !IN.draft[r]) IN.draft[r] = {ver:cmpVer(r)};
  BW_CTX.forEach(function(c){ if(bwRev(c.key)) IN.sim[c.key] = true; else delete IN.sim[c.key]; });
}
// 새 CBOM 초안 ↔ Input v1 초안을 맞춤 — 새 CBOM 이 생기면 Input v1 도 같이, 새 CBOM 이 취소되면 같이 없어짐 (수정 요청 9장)
// 시작 시 Active CBOM 마다 Current 스냅샷(= Active Input) — 이후 Current 는 그 Input 을 Commit 할 때만 바뀜(CBOM 이 먼저 승인돼도 그대로).
//   BOM 카드가 먼저 그리기를 부르므로(bwRender → inRender) 첫 그리기 전에 한 번 — 스냅샷 없이 Reaction Products 가 0 으로 잡히지 않게
function inInit(){
  if(IN.inited) return; IN.inited = true;
  BW_CTX.forEach(function(c){
    if(c.noActive) return;
    IN.committed[c.key] = inBuild(c.key, 'act').map(function(r){ r.level = 'COMMITTED'; return r; });
    IN.ver[c.key] = parseInt(c.ver.replace(/\D/g, ''), 10); IN.basis[c.key] = c.cbom+' '+c.ver;
  });
  IN.wk = cmpReq() && bwCtx(cmpReq()) ? cmpReq() : bwApplied(bwTarget(), true).key;
}
function inSync(){
  inInit(); inAuto();
  BW_CTX.forEach(function(c){ if(c.noActive && BW_DRAFT[c.key] && !IN.draft[c.key]) IN.draft[c.key] = {ver:'v1', isNew:true}; });
  ['draft', 'dec', 'man', 'rx', 'sim', 'show'].forEach(function(f){
    Object.keys(IN[f]).forEach(function(k){ var c = bwCtx(k); if(!c || (c.noActive && !BW_DRAFT[k])) delete IN[f][k]; });
  });
  var list = inCtxList();
  if(!list.some(function(c){ return c.key === IN.wk; })) IN.wk = (list.find(function(c){ return c.key === cmpReq(); }) || list.find(function(c){ return c.plant === bwTarget(); }) || list[0] || BW_CTX[0]).key;
  inViewSync();
}
// 작업 맥락 — 수정 모드 = 요청 대상 CBOM(고정, 행 클릭으로 안 바뀜) · 보기 모드 = 체크한 맥락 중 맨 위 (체크는 최소 하나)
function inViewSync(){
  var list = inCtxList(), r = cmpReq();
  if(r && list.some(function(c){ return c.key === r; })){
    // 수정 모드로 막 들어옴(또는 대상이 바뀜) — 예전 비교 체크는 비우고 대상 CBOM 만 (hoo 2026-12-14 "다른 CBOM 골라도 LV01 이 체크돼 있음")
    if(IN.editKey !== r){ IN.show = {}; IT.show = {}; IN.editKey = r; }
    IN.editMode = true; IN.wk = r; return;
  }
  if(IN.editMode){ IN.show = {}; IT.show = {}; IN.show[IN.wk] = true; IT.show[IN.wk] = true; IN.editMode = false; IN.editKey = null; }   // 수정 모드를 막 끝냄 — 방금 고치던 맥락 하나만 보이게
  var f = list.find(function(c){ return IN.show[c.key]; });
  if(!f){ f = list.find(function(c){ return c.key === IN.wk; }) || list[0]; if(f) IN.show[f.key] = true; }
  if(f) IN.wk = f.key;
}
// 원본 CBOM 초안 때문에 Input 이 달라지는데 Input 초안은 아직 없음 — Create Revision 이 필요
function inStale(k){ return bwRev(k) && !bwCtx(k).noActive && !IN.draft[k] && inDiffRows(inRows(k, 'cur'), inRows(k, 'sim')) > 0; }

// ── Input Composition Contexts — 맥락 고르기(행 = 작업 맥락, 체크 = 같이 비교) ──
function inChips(a){ return a.map(function(x, i){ return i ? x.replace('class="roundBox', 'class="roundBox ml5') : x; }).join(''); }
function inRenderCtx(){
  $('#inCtxBody').html(inCtxList().map(function(c){
    var k = c.key, on = !!IN.editMode && k === IN.wk, bd = bwRev(k) && BW_DRAFT[k], d = IN.draft[k], nr = inNotReady(k).length, p = bwPlant(c.plant);
    var sel = on ? '<span class="roundBox bdOrange inTgt" data-tip="Update Request target — edited here; check other rows to compare"><i class="material-symbols-outlined">check</i></span>'
                 : '<label class="chkCenter" data-tip="Compare side by side"><input type="checkbox" class="filled-in jsInShow" data-k="'+k+'"'+(IN.show[k] ? ' checked' : '')+'/><span></span></label>';
    var cbom = c.noActive ? (bd.code || c.cbom)+'<span class="roundBox bdBlue ml10">'+bd.ver+' DRAFT</span>'
                          : c.cbom+' '+c.ver+(bd ? '<span class="roundBox bdBlue ml10" data-tip="Working revision exists">'+bd.ver+' DRAFT</span>' : '');
    var appl = bwScopeChip(c) + (!c.noActive && !bwUsed(c) ? '<span class="roundBox bdGray ml5" data-tip="Active, but not applied to Mat '+p.mat+' — a more specific Override covers every MFG BOM Variant (see CBOM Coverage)">Not applied</span>' : '');
    var inp = inId(c)+(IN.ver[k] ? ' v'+IN.ver[k] : '')+(d ? '<span class="roundBox bdBlue ml10">'+d.ver+' DRAFT</span>' : '');
    var st = [];
    if(IN.ver[k]) st.push('<span class="roundBox bdGreen">ACTIVE</span>');
    if(d) st.push(apLocked() && cmpReqOn(k) ? '<span class="roundBox bdBlue">IN APPROVAL</span>' : '<span class="roundBox bdBlue">DRAFT</span>');
    if(nr) st.push('<span class="roundBox bdRed" data-tip="'+nr+' ingredient'+(nr > 1 ? 's' : '')+' cannot be exploded to substance level">NOT READY</span>');
    if(inStale(k)) st.push('<span class="roundBox bdOrange" data-tip="'+inSource(k, 'upd').cbom+' '+inSource(k, 'upd').ver+' DRAFT changes this Input — Create Revision">Revision needed</span>');
    return '<tr class="jsInCtx'+(on ? ' inCtxOn' : ' cPointer')+'" data-k="'+k+'"><td class="ac">'+sel+'</td><td class="al fontM">'+c.plant+'</td><td class="al nowrap">'+cbom+'</td>'
         + '<td class="al nowrap">'+appl+'</td><td class="al nowrap">'+inp+'</td><td class="al nowrap">'+inChips(st)+'</td></tr>';
  }).join(''));
}

// ── 작업 맥락 머리 — 어떤 Input 인지 (수정 요청 8장) ──
function inRenderHead(){
  var k = IN.wk, c = bwCtx(k), d = IN.draft[k], nr = inNotReady(k).length, bd = bwRev(k) && BW_DRAFT[k], lock = apLocked();
  $('#inHd').html('<span class="inHdTxt">'+c.plant+' · '+((c.noActive && bd && bd.code) || c.cbom)+'</span>'+bwScopeChip(c, 'ml10')
    + (IN.ver[k] ? '<span class="roundBox bdGreen ml5">Active Input v'+IN.ver[k]+'</span>' : '')
    + (d ? '<span class="roundBox bdBlue ml5">'+d.ver+' DRAFT</span>' : '')
    + (nr ? '<span class="roundBox bdRed ml5" data-tip="Total and completeness are provisional until every ingredient can be exploded — the Update Request cannot be submitted">NOT READY · '+nr+' Source Issue'+(nr > 1 ? 's' : '')+'</span>' : ''));
  // 버튼 없음 — 수정 모드면 Update 가 자동으로 열리고, 원본 CBOM 수량이 바뀌면 Simulation 도 자동 (hoo 2026-12-14)
}

// ── Basis / Lineage — 이 Input 이 어디서 왔나 (읽기 전용, 수정 요청 10장) ──
function inRenderLin(){
  var k = IN.wk, c = bwCtx(k), d = IN.draft[k], src = inSource(k, d ? 'upd' : 'cur'), p = bwPlant(c.plant);
  var f = [['Input Composition', inId(c)+' '+(d ? d.ver+'<span class="roundBox bdBlue ml10">DRAFT</span>' : 'v'+IN.ver[k]+'<span class="roundBox bdGreen ml10">ACTIVE</span>')],
           ['Plant', c.plant+' · '+p.name],
           ['Source CBOM', src.cbom],
           ['CBOM Version', src.ver+(src.draft ? '<span class="roundBox bdBlue ml10">DRAFT</span>' : '')],
           ['Composition Variant', bwScopeChip(c)],
           ['Creation Basis', inBasisTxt(k)]];
  var h = '';
  for(var i = 0; i < f.length; i += 2) h += '<div class="row"><div class="col s2 ar pl0">'+f[i][0]+'</div><div class="col s4 val">'+f[i][1]+'</div><div class="col s2 ar pl0">'+f[i + 1][0]+'</div><div class="col s4 val">'+f[i + 1][1]+'</div></div>';
  $('#inLin').html(h);
}

// ── 상태 보이기 — Current / Simulation / Update (만들어진 상태만 — 없는 건 위 버튼으로 만듦) ──
function inRenderSel(){}   // 상태 체크 없음 — Current · Update 는 늘, Simulation 은 원본 CBOM 수량이 바뀌었을 때 자동 (hoo 2026-12-14)

// ── 넓은 표 — 맥락(작업 맥락 + 비교) × 상태 ──
var IN_NR = {CI:['CI MISSING', 'No Compliance Item is linked — this ingredient cannot be exploded to substance level'],
             MIC:['MASTER ITEM COMPOSITION MISSING', 'The Compliance Item exists, but no governed Master Item Composition is available for the explosion']};
function inNrCell(x){
  // 두 줄 — 윗줄 = 상태, 아랫줄 = 할 일 (칸 너비를 넓히지 않게)
  var req = x.kind === 'CI' && IN.ciReq[x.code];
  return '<div class="fLine vCenter"><i class="material-icons inNrIc">warning</i><span class="fontM ml5">Source Not Ready</span>'
       + '<span class="roundBox '+(req ? 'bdOrange' : 'bdRed')+' ml10" data-tip="'+(req ? 'Requested from Compliance / HazCom — still not ready' : IN_NR[x.kind][1])+'">'+(req ? 'CI REQUESTED' : IN_NR[x.kind][0])+'</span></div>'
       + '<div class="fLine vCenter mt5">'
       + (inLocked() ? '' : (x.kind === 'CI' ? (req ? '' : '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall mr5 jsInReqCi">Request CI</a>')
                                             : '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall mr5 jsInOpenCmp">Open Composition</a>'))
       + '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall jsInSrcDet">View Details</a></div>';
}
function inRenderMx(){
  var $t = $('#inMx'), wk = IN.wk, st = IN.states, lock = inLocked();
  var groups = [];
  [wk].concat(inCtxList().map(function(c){ return c.key; }).filter(function(k){ return k !== wk && IN.show[k]; })).forEach(function(k){
    var parts = [];
    if(st.cur && IN.ver[k]) parts.push({mode:'cur', rows:inRows(k, 'cur')});
    if(k === wk && st.sim && IN.sim[k]) parts.push({mode:'sim', rows:inRows(k, 'sim')});
    if(k === wk && st.upd && IN.draft[k]) parts.push({mode:'upd', rows:inRows(k, 'upd')});
    if(parts.length) groups.push({k:k, c:bwCtx(k), parts:parts});
  });
  if(!groups.length){ $t.find('thead').html(''); $t.find('tbody').html('<tr><td class="ac grey-text">No state selected</td></tr>'); return; }
  // 행 순서 = 원료 순서(BOM 과 같음), 원료 안에서는 작업 맥락 Update → Simulation → Current → 비교 맥락 순으로 처음 나온 성분
  var meta = {}, byCode = {};
  function add(r){ if(meta[r.key]) return; meta[r.key] = r; (byCode[r.code] = byCode[r.code] || []).push(r.key); }
  ['upd', 'sim', 'cur'].forEach(function(m){ groups.forEach(function(g){ g.parts.forEach(function(p){ if(p.mode === m) p.rows.forEach(add); }); }); });
  // 성분으로 못 푼 원료 — 작업 맥락의 Simulation · Update 가 보일 때 그 원료 줄에 표시
  var nr = {}, nrOn = groups[0].k === wk && groups[0].parts.some(function(p){ return p.mode !== 'cur'; });
  if(nrOn) inIssues(wk).forEach(function(x){ nr[x.code] = x; });
  var codes = BW_ING.map(function(i){ return i.cid; }).filter(function(cid){ return byCode[cid] || nr[cid]; });
  var curMap = {}; inRows(wk, 'cur').forEach(function(r){ curMap[r.key] = r; });

  var stHead = {
    cur:function(g){ return 'Current<span class="roundBox bdGreen ml10">v'+IN.ver[g.k]+' ACTIVE</span>'; },
    sim:function(){ return 'Simulation<span class="roundBox bdBlue ml10" data-tip="Recalculated from the latest source — read-only, not submitted for approval">WHAT-IF</span>'; },
    upd:function(g){ return 'Update<span class="roundBox bdBlue ml10">'+IN.draft[g.k].ver+' DRAFT</span>'+cmpEditChip(lock); }
  };
  var stCls = {cur:'', sim:' inSimHead', upd:' inEditHead'}, tdCls = {cur:' inCur', sim:' inSimCell', upd:' inEditCell'};
  var uEd = true;   // UoM 은 보기 단위일 뿐 (값은 늘 % 로 저장) — 보기 · 결재 중에도 바꿀 수 있고 초안 변경으로 치지 않음
  var h1 = '<tr><th class="al nowrap" rowspan="3">Ingredient</th><th class="al nowrap" rowspan="3">Substance / CAS / EC</th>'
         + '<th class="al nowrap" rowspan="3" data-tip="Unit for Input Value and Upper of this substance, shared by Current, What-If and Update. Res stays %, totals and calculations stay in % w/w">UoM</th><th class="al nowrap" rowspan="3">CT</th>'
         + groups.map(function(g){
             var bd = BW_DRAFT[g.k];
             return '<th class="ac nowrap inGs" colspan="'+(g.parts.length * 4)+'"><div class="fLine vCenter hCenter">'+g.c.plant+' · '+((g.c.noActive && bd && bd.code) || g.c.cbom)+bwScopeChip(g.c, 'ml10')+'</div></th>';
           }).join('') + '</tr>';
  var h2 = '<tr>' + groups.map(function(g){ return g.parts.map(function(p){
             return '<th class="ac nowrap inGs'+stCls[p.mode]+'" colspan="4"><div class="fLine vCenter hCenter">'+stHead[p.mode](g)+'</div></th>'; }).join(''); }).join('') + '</tr>';
  var h3 = '<tr>' + groups.map(function(g){ return g.parts.map(function(p){
             var c = stCls[p.mode];
             return '<th class="al nowrap inGs'+c+'">Behavior</th><th class="ar nowrap'+c+'">Res</th>'
                  + (p.mode === 'cur' ? '<th class="ar nowrap" data-tip="Committed Input, in the UoM of the row">Input Value</th>' : '<th class="ar nowrap'+c+'" data-tip="Composition BOM amount × source material composition, in the UoM of the row">Input Value</th>')
                  + '<th class="ar nowrap'+c+'">Upper</th>'; }).join(''); }).join('') + '</tr>';
  $t.find('thead').html(h1 + h2 + h3);

  function find(rows, key){ return rows.find(function(r){ return r.key === key; }); }
  function partCells(g, p, key){
    var r = find(p.rows, key), cls = tdCls[p.mode], u = inUom(key);
    if(!r) return '<td class="al inGs'+cls+' grey-text" colspan="4">'+(p.mode === 'cur' ? '—' : '— not in source')+'</td>';
    if(p.mode === 'cur') return '<td class="al nowrap inGs inCur">'+(r.beh || '—')+'</td><td class="ar inCur">'+inNum(r.res)+'</td><td class="ar inCur">'+inVal(r.conc, u)+'</td><td class="ar inCur">'+inVal(r.upper, u)+'</td>';
    r.chg = inChg(r, curMap[key]);
    function bl(f){ return r.chg[f] ? ' blue-text fontM' : ''; }
    if(p.mode === 'sim' || lock)
      return '<td class="al nowrap inGs'+cls+bl('beh')+'">'+(r.beh || '<span class="orange-text" data-tip="'+(r.typeChg ? 'Ingredient Type changed'+(r.prevBeh ? ' · previous: '+r.prevBeh : '') : 'Needs a Technology decision'+(r.sug ? ' · suggested: '+r.sug : ''))+'">Review</span>')+'</td>'
           + '<td class="ar'+cls+bl('res')+'">'+inNum(r.res)+'</td><td class="ar'+cls+bl('conc')+'">'+inVal(r.conc, u)+'</td><td class="ar'+cls+bl('upper')+'">'+inVal(r.upper, u)+'</td>';
    return '<td class="al inGs inEditCell">'+inBehCell(r)+'</td><td class="ar nowrap inEditCell">'+inResCell(r)+'</td>'
         + '<td class="ar inEditCell'+(r.level === 'MANUAL' ? '' : bl('conc'))+'">'+(r.level === 'MANUAL' ? '<div class="aniInput inNumIn"><input type="text" class="browser-default ar jsInConc blue-text'+(r.conc == null || r.conc === '' ? ' inNeed' : '')+'" value="'+inVal(r.conc, u)+'" placeholder="0.00"><span class="focus-border"></span></div>' : inVal(r.conc, u))+'</td>'
         + '<td class="ar inEditCell'+bl('upper')+'">'+inVal(r.upper, u)+(r.level === 'MANUAL' ? '<a href="javascript:;" class="jsInManDel ml5" data-tip="Remove substance exception"><i class="material-symbols-outlined tiny">close</i></a>' : '')+'</td>';
  }
  function ingCell(code, n){
    var ing = bwIng(code) || {name:code};
    return '<td class="al inName inIng"'+(n > 1 ? ' rowspan="'+n+'"' : '')+'><span class="fontM matLink" data-tip="Open in Raw Material Hub" data-tip-pos="bottom">'+ing.name+'</span><div class="font13 grey-text">'+code+'</div></td>';
  }
  var body = '';
  codes.forEach(function(code){
    // 같은 원료의 성분 행은 원료 칸을 합침(rowspan). 원료 이름 클릭 = Raw Material Hub 상세 팝업(.matLink)
    if(nr[code]){
      body += '<tr class="inNr" data-code="'+inEsc(code)+'">'+ingCell(code, 1)+'<td class="al nowrap" colspan="3">'+inNrCell(nr[code])+'</td>'
            + groups.map(function(g){ return g.parts.map(function(p){ return '<td class="al inGs'+tdCls[p.mode]+' grey-text" colspan="4">—</td>'; }).join(''); }).join('') + '</tr>';
      return;
    }
    byCode[code].forEach(function(key, i){
      var m = meta[key];
      body += '<tr data-key="'+inEsc(key)+'">' + (i ? '' : ingCell(code, byCode[code].length))
            + '<td class="al inName">'+inSubLink(m.sub, m.code)+inExTag(m)+'<div class="font13 grey-text">'+m.cas+' · '+m.ec+'</div>'+inReasonCell(m, lock)+'</td>'
            + '<td class="al nowrap">'+inUomCell(key, uEd)+'</td><td class="al nowrap">'+m.ct+'</td>'
            + groups.map(function(g){ return g.parts.map(function(p){ return partCells(g, p, key); }).join(''); }).join('') + '</tr>';
    });
  });
  if(IN.exPend && !lock && IN.draft[wk]) body += inExPendRow(groups, tdCls);
  // 합계 두 줄 (설계자 최종 요청 05) — Excluded subtotal(참고) · Included TOTAL(Excluded 뺀 실제 합계, 참조 secaTotal). 못 푼 원료가 있으면 그 상태의 합계는 미완성
  var nNr = Object.keys(nr).length;
  function totRow(cls0, lbl, tip, fn){
    return '<tr class="fontB '+cls0+'"><td class="al fontB" colspan="4" data-tip="'+tip+'">'+lbl+'</td>' + groups.map(function(g){ return g.parts.map(function(p){
      var cls = p.mode === 'cur' ? '' : tdCls[p.mode];
      if(p.mode !== 'cur' && g.k === wk && nNr)
        return '<td class="inGs'+cls+'"></td><td class="'+cls+'"></td><td class="ar fontB orange-text'+cls+'" data-tip="Provisional, '+nNr+' ingredient'+(nNr > 1 ? 's' : '')+' could not be exploded to substance level">Incomplete</td><td class="ar fontB'+cls+'">-</td>';
      return '<td class="inGs'+cls+'"></td><td class="'+cls+'"></td><td class="ar fontB'+cls+'">'+fn(p.rows, 'conc').toFixed(2)+'</td><td class="ar fontB'+cls+'">'+fn(p.rows, 'upper').toFixed(2)+'</td>';
    }).join(''); }).join('') + '</tr>';
  }
  body += totRow('inTotEx grey-text', 'Excluded subtotal (%)', 'Process Aid, Clean-up and Filter Aid rows. Shown for reference, not added to the total', inExTotal)
        + totRow('inTot', 'Included TOTAL (%)', 'Every row except Excluded. This total flows on to Item Composition', inTotal);
  $t.find('tbody').html(body);
  inStick(); inExBind();
}

// Update 값 중 Current 와 다른 것 — 없던 성분(새로 생김 · 성분 예외)은 전부
function inChg(u, c){
  function n(v){ return v == null || v === '' ? '' : String(+v); }
  return {beh:!c || c.beh !== u.beh, res:!c || n(c.res) !== n(u.res), conc:!c || n(c.conc) !== n(u.conc), upper:!c || n(c.upper) !== n(u.upper)};
}
// Update Behavior 칸 — 자동(잠김) / 선택(허용 목록) + 비었으면 추천 안내
function inBehCell(u){
  var ch = u.chg || {};
  if(u.level === 'LOCKED') return '<span'+(ch.beh ? ' class="blue-text fontM"' : '')+'>'+u.beh+'</span> <span class="font13 grey-text">(auto)</span>';
  var opts = u.level === 'MANUAL' ? IN_BEHS : inAllowed(u.itype), blank = !u.beh;
  var note = '';
  if(blank && u.typeChg) note = '<div class="font13 orange-text mt5">Ingredient Type changed'+(u.prevBeh ? ' · previous: '+u.prevBeh : '')+'</div>';
  else if(blank && u.sug) note = '<div class="font13 orange-text mt5">Suggested: '+u.sug+(u.rr ? ' ('+u.rr+')' : '')+'</div>';
  else if(blank) note = '<div class="font13 orange-text mt5">Review required</div>';
  return '<select class="browser-default ht25 jsInBeh'+(blank ? ' inNeed' : '')+(ch.beh ? ' blue-text' : '')+'">'+(blank ? '<option value="" selected>— Select —</option>' : '')
       + opts.map(function(b){ return '<option'+(b === u.beh ? ' selected' : '')+'>'+b+'</option>'; }).join('')+'</select>'+note;
}
// Update Residual 칸 — Remains 100 / Excluded 0 잠김, Reacts · Removed 는 Technology 입력 (Reacts 는 전환율 기준 기대값을 안내만)
function inResCell(u){
  if(!u.beh) return '';
  var ch = u.chg || {};
  if(u.beh === 'Remains' || u.beh === 'Excluded') return '<span'+(ch.res ? ' class="blue-text fontM"' : '')+'>'+(u.beh === 'Remains' ? 100 : 0)+'</span> <span class="font13 grey-text">(locked)</span>';
  var hint = u.beh === 'Reacts' ? '<div class="font13 grey-text nowrap" data-tip="Expected residual from the Applied Reaction conversion ('+IN_CONV+'%) — a reference only, the Residual is set by Technology">exp ~'+(+(100 - IN_CONV).toFixed(1))+'%</div>' : '';
  return '<div class="aniInput inNumIn"><input type="text" class="browser-default ar jsInRes'+(u.res == null || u.res === '' ? ' inNeed' : '')+(ch.res ? ' blue-text' : '')+'" value="'+(u.res == null ? '' : u.res)+'" placeholder="0–100"><span class="focus-border"></span></div>'+hint;
}

// 앞 세 열 고정 (BOM Workspace 와 같은 방식) — 머리 세 줄
function inStick(){
  // 고정 열 4개 = Ingredient · Substance · UoM · CT (UoM 은 설계자 최종 요청 06)
  var $t = $('#inMx'), heads = $t.find('thead tr:first th').slice(0, 4), lefts = [0];
  if(heads.length < 4) return;
  var top = 0;
  $t.find('thead tr').each(function(i){ if(i) $(this).children('th').css('top', top + 'px'); top += this.getBoundingClientRect().height; });
  heads.each(function(i){ if(i < 3) lefts.push(lefts[i] + this.getBoundingClientRect().width); });
  function stick($c){ $c.each(function(i){ $(this).addClass('inStick' + (i === 3 ? ' inStickEnd' : '')).css('left', lefts[i] + 'px'); }); }
  stick(heads);
  $t.find('tbody tr').each(function(){
    var $td = $(this).children('td'), $f = $td.first();
    if($f.attr('colspan') === '4'){ $f.addClass('inStick inStickEnd').css('left', '0px'); return; }
    if($(this).hasClass('inNr')){ $f.addClass('inStick').css('left', '0px'); $td.eq(1).addClass('inStick inStickEnd').css('left', lefts[1] + 'px'); return; }
    if($f.hasClass('inIng') || $(this).hasClass('inTot')) stick($td.slice(0, 4));
    else $td.slice(0, 3).each(function(i){ $(this).addClass('inStick' + (i === 2 ? ' inStickEnd' : '')).css('left', lefts[i + 1] + 'px'); });
  });
}

// ── Source Not Ready — 자세히 보기 (수정 요청 14장) ──
function inSrcOpen(code){
  var x = inIssues(IN.wk).find(function(i){ return i.code === code; }); if(!x) return;
  var ci = x.kind === 'CI', req = ci && IN.ciReq[code];
  $('#inSrcTit').text(ci ? 'Compliance Item Missing' : 'Master Item Composition Missing');
  var f = [['Material', code+' · '+x.mat],
           ['Compliance Item', ci ? (req ? '<span class="roundBox bdOrange">Requested</span>' : '<span class="roundBox bdRed">Missing</span>') : '<span class="roundBox bdGreen">Exists</span>'],
           ['Source Composition', ci ? 'Not available' : x.comp+'<span class="roundBox bdRed ml10">Master Item Composition missing</span>'],
           ['Input Status', '<span class="roundBox bdRed">NOT READY</span>'],
           ['Next Action', ci ? 'Request the Compliance Item from Compliance / HazCom' : 'Complete the governed Master Item Composition in Composition Management']];
  $('#inSrcInfo').html(f.map(function(r){ return '<div class="row"><div class="col s3 ar pl0">'+r[0]+'</div><div class="col s9 val">'+r[1]+'</div></div>'; }).join(''));
  $('#inSrcBtn').html(inLocked() || req ? '' : (ci ? '<a href="javascript:;" class="waves-effect waves-light hBtn hBlue jsInReqCi" data-code="'+inEsc(code)+'"><i class="material-symbols-outlined left">send</i><span class="label">Request CI</span></a>'
                                                 : '<a href="javascript:;" class="waves-effect waves-light hBtn hBlue jsInOpenCmp"><i class="material-symbols-outlined left">open_in_new</i><span class="label">Open Composition</span></a>'));
  $('#inSrcModal').modal('open');
}
function inReqCi(code){
  IN.ciReq[code] = true;
  tlToast({html:'Compliance Item requested for '+code+' — Compliance / HazCom', type:'ok'});
  $('#inSrcModal').modal('close'); inRender();
}

// ── Add Substance Exception (참조 openSecaEx · 수정 요청 11~13장) ──
//   mapis 공통 추가 방식 (hoo 2026-12-17): 버튼 = 표 맨 아래에 빈 줄 → Leaf Material 고르고 성분 퀵서치로 불러옴
//   Behavior · Input % · 사유(필수)는 그 줄에서 입력. 성분으로 못 푸는 원료에는 못 붙임
function inExMats(k){ var src = inSource(k, 'upd'); return BW_ING.filter(function(ing){ return src.line(ing) && !inSrcState(ing.cid); }); }
function inExOpen(){
  if(!inExMats(IN.wk).length){ tlToast({html:'No leaf material is ready for an exception', type:'warn'}); return; }
  if(!IN.exPend) IN.exPend = {code:''};
  inRender(); $('#inExMat').focus();
}
// 빈 줄 — Ingredient 칸 = Leaf Material 고르기, Substance 칸 = 퀵서치(원료를 고른 뒤 열림)
function inExPendRow(groups, tdCls){
  var p = IN.exPend, mats = inExMats(IN.wk);
  return '<tr class="inExPend"><td class="al inName inIng"><select class="browser-default ht25'+(p.code ? '' : ' inNeed')+'" id="inExMat">'+(p.code ? '' : '<option value="" selected>— Leaf Material —</option>')
       + mats.map(function(ing){ return '<option value="'+ing.cid+'"'+(ing.cid === p.code ? ' selected' : '')+'>'+ing.cid+' · '+ing.name+'</option>'; }).join('')+'</select></td>'
       + '<td class="al inName">'+cmpQsIn('inExQs', p.code ? 'Search substance' : 'Select the Leaf Material first', !p.code)+'</td><td></td>'
       + '<td class="ac">'+cmpQsDel('jsInExPendDel')+'</td>'
       + groups.map(function(g){ return g.parts.map(function(pt){ return '<td class="inGs'+tdCls[pt.mode]+'" colspan="4"></td>'; }).join(''); }).join('') + '</tr>';
}
function inExBind(){
  var k = IN.wk, p = IN.exPend; if(!p) return;
  cmpQs('#inExQs', {
    src:cmpSubQs(function(x){ return inRows(k, 'upd').some(function(r){ return r.code === p.code && r.cas === x.cas; }); }),
    pick:function(s){
      var man = IN.man[k] = IN.man[k] || [];
      man.push({code:p.code, sid:s.id, name:s.name, cas:s.cas, ec:s.ec, conc:null, beh:'', res:null, reason:''});
      IN.exPend = null; inDirty(); inRender();
      $('#inMx tr[data-key="MAN|'+p.code+'|'+s.id+'"] .jsInBeh').focus();
    }});
}
// Request New Substance (수정 요청 13장) — 요청만 만들고, Canonical ID 는 Compliance / HazCom 검토 뒤에 생김
//   한 화면 입력 (hoo 2026-12-17 — 단계 없음). 퀵서치에 친 글자는 CAS 모양이면 CAS, 아니면 이름으로 채워 둠
function nsOpen(q){
  q = $.trim(q || '');
  var cas = /^\d{2,7}-\d{2}-\d$/.test(q);
  function inp(f, v, ph){ return '<div class="aniInput"><input type="text" class="browser-default" data-f="'+f+'" value="'+inEsc(v || '')+'"'+(ph ? ' placeholder="'+ph+'"' : '')+'><span class="focus-border"></span></div>'; }
  function lbl(t, req, w){ return '<div class="col s'+(w || 3)+' ar pl0">'+(req ? '<span class="essential">*</span>' : '')+t+'</div>'; }
  function row(t, f, req, ph, v){ return '<div class="row">'+lbl(t, req)+'<div class="col s9">'+inp(f, v, ph)+'</div></div>'; }
  var arr = '<i class="material-icons bnArr">arrow_forward</i>';
  $('#nsBody').html('<div class="inputArea">'
    + row('Substance Name', 'name', 1, '', cas ? '' : q)
    + '<div class="row">'+lbl('CAS Number')+'<div class="col s3">'+inp('cas', cas ? q : '')+'</div>'+lbl('EC Number')+'<div class="col s3">'+inp('ec')+'</div></div>'
    + row('Chemical Information', 'chem', 1, 'Structure · formula · chemical family')
    + row('SDS', 'sds', 0, 'File name or link')
    + row('Supporting Documents', 'docs', 0, 'File name or link')
    + row('Request Reason', 'reason', 1)
    + '<div class="row">'+lbl('Submit to')+'<div class="col s9 val"><div class="fLine vCenter bnTrail"><span data-tip="HazCom / PS Review">Compliance / HazCom</span>'+arr+'<span class="roundBox bdGray">SU No.</span>'+arr+'<span class="roundBox bdGray">Substance Master</span></div></div></div>'
    + '</div>');
  $('#inNsModal').modal('open');
}
function nsSubmit(){
  var d = {}; $('#nsBody [data-f]').each(function(){ d[$(this).data('f')] = $.trim($(this).val()); });
  var miss = [['name', 'Enter the substance name'], ['chem', 'Enter the chemical information'], ['reason', 'A request reason is required']].find(function(x){ return !d[x[0]]; });
  if(miss){ tlToast({html:miss[1], type:'warn'}); $('#nsBody [data-f="'+miss[0]+'"]').focus(); return; }
  var id = 'NSR-'+('000'+(CMP_SUBREQ.length + 1)).slice(-4);
  CMP_SUBREQ.push({id:id, name:d.name, cas:d.cas, ec:d.ec});
  $('#inNsModal').modal('close');
  tlToast({html:id+' submitted — pending Compliance / HazCom review', type:'ok'});
}

// ── ② Reagents · ⑤ Removed Components — 작업 맥락 기준 자동 계산 (참조 inRenderVertical / calcRemovedFromSectionA) ──
//   반응 구역이 보는 Input = 작업 맥락의 Update 초안(있으면) 또는 Current
function inRxMode(){ return IN.draft[IN.wk] ? 'upd' : 'cur'; }
function inRxRows(){ return inRows(IN.wk, inRxMode()); }
function inSubLink(name){ return name; }   // 성분(Substance / CAS / EC)은 링크 없음 — Raw Material Hub 는 MATERIAL 기준이라 원료(Ingredient)만 연동 (hoo 2026-12-17)
// 성분 예외 사유 — 수정 중이면 성분 칸 아래에서 입력(필수), 보기 모드는 ADD 꼬리표 툴팁
function inReasonCell(r, lock){
  if(r.level !== 'MANUAL' || lock) return '';
  return '<div class="aniInput inReasonIn mt5"><input type="text" class="browser-default jsInReason'+(r.reason ? '' : ' inNeed')+'" value="'+inEsc(r.reason || '')+'" placeholder="Reason (required)"><span class="focus-border"></span></div>';
}
function inExTag(r){ return r.level === 'MANUAL' ? '<span class="roundBox bdGreen ml5" data-tip="'+(r.reason ? 'Exception reason: '+inEsc(r.reason) : 'Exception reason required')+(r.sid ? ' · '+r.sid : '')+'">ADD</span>' : ''; }
function inSubCell(r){ return '<div class="fontM nowrap">'+inSubLink(r.sub, r.code)+inExTag(r)+'</div><div class="font13 grey-text">'+r.cas+'</div>'; }
function inRenderDerived(){
  var rows = inRxRows();
  var rg = rows.filter(function(r){ return r.beh === 'Reacts'; });
  // TOTAL 줄 (설계자 최종 요청 07) — 화면에 보이는 행 값(행마다 반올림한 값)을 더함
  var rgIn = 0, rgRes = 0, rgMiss = 0;
  $('#inRgTbody').html(rg.length ? rg.map(function(r){
    var res = r.res == null || r.res === '' ? null : +r.res, rv = res == null ? null : +(r.conc * res / 100).toFixed(2);
    rgIn += +(+r.conc || 0).toFixed(2); if(rv == null) rgMiss++; else rgRes += rv;
    return '<tr><td class="al">'+inSubCell(r)+'</td><td class="al">'+r.beh+'</td><td class="ar">'+inNum(r.conc)+'</td>'
         + '<td class="ar">'+(rv == null ? '<span class="orange-text" data-tip="Residual not entered yet">—</span>' : rv.toFixed(2))+'</td></tr>';
  }).join('') + '<tr class="fontB inTotRow"><td class="al fontB" colspan="2">TOTAL</td><td class="ar fontB">'+rgIn.toFixed(2)+'</td>'
         + '<td class="ar fontB'+(rgMiss ? ' orange-text' : '')+'"'+(rgMiss ? ' data-tip="'+rgMiss+' residual'+(rgMiss > 1 ? 's' : '')+' not entered yet, not counted"' : '')+'>'+rgRes.toFixed(2)+'</td></tr>'
    : '<tr><td colspan="4" class="ac grey-text">No reacting substances</td></tr>');
  var rm = rows.filter(function(r){ return r.beh === 'Removed' || r.beh === 'Excluded'; }).map(function(r){
    var ex = r.beh === 'Excluded', res = ex ? 0 : (r.res == null || r.res === '' ? 0 : +r.res);
    return {r:r, src:ex ? 'Excluded' : 'Removed',
            origin:ex ? 'Excluded (process aid / clean-up / filter aid)' : (r.rr === 'CATALYST' || /catalyst|koh|potassium/i.test(r.sub) ? 'Ingredient (catalyst)' : 'Ingredient'),
            val:r.conc * (1 - res / 100)};
  });
  (inRpData() || []).forEach(function(p){ var res = +p.resid; if(res < 100) rm.push({r:{sub:p.sub, cas:p.cas || '—'}, src:'Reaction Product (residual loss)', origin:p.origin, val:(+p.conc || 0) * (1 - res / 100)}); });
  // TOTAL 줄 (설계자 최종 요청 07) — Excluded(공정 보조제) 와 실제 Removed, Reaction Product 잔류 손실을 나눠 보임
  var rmBy = {Removed:0, Excluded:0, Loss:0};
  rm.forEach(function(x){ var v = +x.val.toFixed(4); rmBy[x.src === 'Removed' || x.src === 'Excluded' ? x.src : 'Loss'] += v; });
  var rmTot = '<tr class="fontB inTotRow"><td class="al fontB" colspan="2">TOTAL</td><td class="al font13">Removed '+rmBy.Removed.toFixed(4)+' / Excluded '+rmBy.Excluded.toFixed(4)+' / Residual loss '+rmBy.Loss.toFixed(4)+'</td>'
            + '<td class="ar fontB">'+(rmBy.Removed + rmBy.Excluded + rmBy.Loss).toFixed(4)+'</td></tr>';
  $('#inRmTbody').html(rm.length ? rm.map(function(x){
    return '<tr><td class="al">'+inSubCell(x.r)+'</td><td class="al">'+x.src+'</td><td class="al">'+x.origin+'</td><td class="ar">'+x.val.toFixed(4)+'</td></tr>';
  }).join('') + rmTot : '<tr><td colspan="4" class="ac grey-text">Nothing removed</td></tr>');
}

// ── ③ Reaction Scheme ──
function inArId(){ return 'AR-'+bwCtx(IN.wk).plant+'-001'; }
function inRenderAr(rows){
  var conv = IN_CONV === IN_AR.conv ? IN_CONV+'% <span class="font13 grey-text ml5">(Applied Reaction default)</span>'
                                     : IN_CONV+'% <span class="font13 grey-text ml5" data-tip="Applied Reaction default '+IN_AR.conv+'%">(applied)</span>';
  var src = inArTpl(IN_AR), ed = !inLocked() && !!IN.draft[IN.wk];
  // Source Template = 고정된 lineage. 그 Version 이 더는 Active 가 아니면 상태를 같이 보여 줌(자동으로 최신 Version 으로 안 바뀜)
  var tplSt = src && src.v && src.v.st !== 'ACTIVE' ? rxtChip(src.v.st, 'ml5') : '';
  $('#inArBar').html((ed ? '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall mr5" id="inTplBtn" data-tip="Applicable Active templates for this context"><i class="material-symbols-outlined left">swap_horiz</i><span class="label">Change Template</span></a>' : '')
    + '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall" id="inRxOpen"><i class="material-symbols-outlined left">science</i><span class="label">Reaction Details</span></a>');
  var f = [['Applied Reaction', inArId()+' <span class="roundBox bdGreen ml5">Active</span>'],
           ['Source Template', '<div class="fLine vCenter"><span data-tip="Reusable master knowledge — the Applied Reaction keeps the template version it was created from">'+IN_AR.tpl+'</span>'+tplSt+'</div>'],
           ['Compliance Item · Plant', (window.CMP_ACTIVE ? CMP_ACTIVE.ci : 'E14P60K')+' · '+bwCtx(IN.wk).plant],   // 새 조성 = 대상 CI (참조 WORK_CONTEXT)
           ['Reaction Type', IN_AR.type],
           ['Catalyst', IN_AR.catalyst],
           ['Default Conversion', conv],
           ['Temperature', IN_AR.temp],
           ['Reaction Time', IN_AR.time]];
  var h = '';
  for(var i = 0; i < f.length; i += 2) h += '<div class="row"><div class="col s2 ar pl0">'+f[i][0]+'</div><div class="col s3 val">'+f[i][1]+'</div><div class="col s2 ar pl0">'+f[i + 1][0]+'</div><div class="col s5 val">'+f[i + 1][1]+'</div></div>';
  $('#inArInfo').html(h);
  // 반응 역할 vs Input Behavior — 같은 CAS 가 여러 줄이면 그 역할(반응물)로 들어온 줄 우선
  $('#inArRoleTbody').html(IN_AR.lines.map(function(l){
    var hit = rows.filter(function(r){ return r.cas === l.cas; }), r = hit.find(function(x){ return x.rr === l.role; }) || hit[0], beh = r ? r.beh : '';
    var st = !beh ? '<span class="orange-text">Behavior pending</span>'
           : l.role === 'REACTANT' ? (beh === 'Reacts' ? '<span class="green-text">✓ Match</span>' : '<span class="orange-text">⚠ Review ('+beh+')</span>')
           : (beh === 'Removed' || beh === 'Excluded' ? '<span class="green-text">✓ Expected</span>' : '<span class="orange-text">⚠ Review ('+beh+')</span>');
    return '<tr><td class="al">'+inSubLink(l.sub, r ? r.code : '')+'</td><td class="al">'+l.role+'</td><td class="al">'+(beh || '—')+'</td><td class="al">'+st+'</td></tr>';
  }).join(''));
  $('#inArProdTbody').html(IN_AR.products.map(function(p){ return '<tr><td class="al">'+p.sub+'</td><td class="al">'+p.role+'</td><td class="ar">'+p.yield+'%</td></tr>'; }).join(''));
}

// ── ④ Reaction Products (참조 rxnpInit / inRenderRxnProducts / rxnpSet) — CI 단위 Current / Update 한 벌(플랜트마다 따로 두지 않음) ──
var IN_RP = {cur:null, upd:null};
var IN_RP_REACH = ['Polymer', 'Treated Filler', 'Substance'], IN_RP_ORIGIN = ['Rxn Product', 'By-product', 'Co-product', 'Side product'], IN_RP_CTYPE = ['Active', 'Bound', 'Biocide', 'Impurity'];
// 엔진 제안 = 반응한 양(Σ Input × (1 − 잔류)) × 수율 — 잔류가 비어 있으면 전환율 기대값으로(제안일 뿐)
function inRpEngine(rows){
  var reacted = rows.filter(function(r){ return r.beh === 'Reacts'; }).reduce(function(a, r){ var res = r.res == null || r.res === '' ? 100 - IN_CONV : +r.res; return a + r.conc * (1 - res / 100); }, 0);
  var m = {}; IN_AR.products.forEach(function(p){ m[p.sub] = +(reacted * p.yield / 100).toFixed(2); }); return m;
}
function inRpInit(rows){
  if(IN_RP.upd) return;
  var eng = inRpEngine(rows);
  IN_RP.upd = IN_AR.products.map(function(p){ var by = p.role === 'BYPRODUCT';
    return {sub:p.sub, cas:p.cas, reach:/polymer|pdms/i.test(p.sub) ? 'Polymer' : 'Substance', origin:by ? 'By-product' : 'Rxn Product', ctype:by ? 'Impurity' : 'Active', resid:100, conc:eng[p.sub], src:'Applied Reaction'}; });
  IN_RP.cur = JSON.parse(JSON.stringify(IN_RP.upd)); IN_RP.ctx = IN.wk;
}
// 지금 보는 값 — 작업 맥락에 Update 초안이 있으면 Update, 없으면 Current
function inRpData(){ return IN_RP.upd ? (IN.draft[IN.wk] ? IN_RP.upd : IN_RP.cur) : null; }
function inRpTouch(){ IN_RP.ctx = IN.wk; inDirty(); }   // Reaction Products 를 고친 맥락 — 그 Input 변경으로 요청에 들어감
function inRenderRp(rows){
  inRpInit(rows);
  var eng = inRpEngine(rows), ed = !inLocked() && !!IN.draft[IN.wk], data = inRpData();
  var curMap = {}; IN_RP.cur.forEach(function(c){ curMap[c.sub] = c; });
  var same = JSON.stringify(IN_RP.cur) === JSON.stringify(IN_RP.upd);
  $('#inRpBar').html(ed ? (same ? '' : '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall mr5 jsRpCopy" data-tip="Discard Update changes and copy the Current values"><i class="material-symbols-outlined left">restart_alt</i>Reset to Current</a>')
                        + '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall jsRpAdd"><i class="material-symbols-outlined left">add</i>Add Substance</a>' : '');
  function sel(i, f, opts, v){ return '<select class="browser-default ht25 jsRpSet" data-i="'+i+'" data-f="'+f+'">'+opts.map(function(o){ return '<option'+(o === v ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>'; }
  function inp(i, f, v, cls){ return '<div class="aniInput '+(cls || '')+'"><input type="text" class="browser-default '+(f === 'sub' ? 'al' : 'ar')+' jsRpSet" data-i="'+i+'" data-f="'+f+'" value="'+(v == null ? '' : String(v).replace(/"/g, '&quot;'))+'"><span class="focus-border"></span></div>'; }
  if(!ed) IN_RP.pend = false;
  var pend = IN_RP.pend ? '<tr class="inRpPend"><td class="al">'+cmpQsIn('inRpQs', 'Search substance')+'</td><td colspan="7"></td><td class="ac">'+cmpQsDel('jsRpPendDel')+'</td></tr>' : '';
  // TOTAL 줄 (설계자 최종 요청 07) — 보이는 행의 Current % · Conc % 합. Residual % 는 비율이라 안 더함
  var rpCur = 0, rpConc = 0;
  data.forEach(function(p){ var cc = curMap[p.sub]; if(cc) rpCur += +(+cc.conc || 0).toFixed(2); rpConc += +(+p.conc || 0).toFixed(2); });
  var rpTot = data.length ? '<tr class="fontB inTotRow"><td class="al fontB" colspan="4">TOTAL</td><td class="ar grey-text" data-tip="Residual % is a rate per product, not summed">—</td>'
            + '<td class="ar fontB">'+rpCur.toFixed(2)+'</td><td class="ar fontB">'+rpConc.toFixed(2)+'</td><td colspan="2"></td></tr>' : '';
  $('#inRpTbody').html(data.length || pend ? data.map(function(p, i){
    var e = eng[p.sub], div = e != null && Math.abs((+p.conc || 0) - e) > 0.009;
    var src = p.src + (div ? ' <span class="roundBox bdOrange ml5" data-tip="'+(p.divReason ? 'Override reason: '+String(p.divReason).replace(/"/g, '&quot;')+' · ' : '')+'Engine proposal '+e+'%">'+(p.divReason ? 'OVR' : 'Review')+'</span>' : '');
    var cc = curMap[p.sub], curCell = '<td class="ar inRpCur">'+(cc ? (+cc.conc).toFixed(2) : '—')+'</td>';
    if(!ed) return '<tr><td class="al"><span class="fontM">'+p.sub+'</span><div class="font13 grey-text">'+(p.cas || '—')+'</div></td><td class="al">'+p.reach+'</td><td class="al">'+p.origin+'</td><td class="al">'+p.ctype+'</td><td class="ar">'+p.resid+'</td>'+curCell+'<td class="ar">'+(+p.conc).toFixed(2)+'</td><td class="al">'+p.src+'</td><td></td></tr>';
    return '<tr><td class="al"><span class="fontM">'+p.sub+'</span><div class="font13 grey-text">'+(p.cas || '—')+'</div></td><td class="al">'+sel(i, 'reach', IN_RP_REACH, p.reach)+'</td><td class="al">'+sel(i, 'origin', IN_RP_ORIGIN, p.origin)+'</td><td class="al">'+sel(i, 'ctype', IN_RP_CTYPE, p.ctype)+'</td>'
         + '<td class="ar">'+inp(i, 'resid', p.resid, 'inRpNum')+'</td>'+curCell+'<td class="ar">'+inp(i, 'conc', p.conc, 'inRpNum')+'</td><td class="al nowrap">'+src+'</td>'
         + '<td class="ac"><a href="javascript:;" class="jsRpDel" data-i="'+i+'" data-tip="Remove"><i class="material-symbols-outlined tiny">close</i></a></td></tr>';
  }).join('') + pend + rpTot : '<tr><td colspan="9" class="ac grey-text">No reaction products</td></tr>');
  if(pend) cmpQs('#inRpQs', {
    src:cmpSubQs(function(x){ return IN_RP.upd.some(function(p){ return p.cas && p.cas === x.cas; }); }),
    pick:function(x){
      IN_RP.upd.push({sub:x.name, cas:x.cas, sid:x.id, reach:'Substance', origin:'Rxn Product', ctype:'Active', resid:100, conc:0, src:'Technology'});
      IN_RP.pend = false; inRpTouch(); inRender();
      $('#inRpTbody .jsRpSet[data-i="'+(IN_RP.upd.length - 1)+'"][data-f="conc"]').focus().select();
    }});
  $('#inRpNote').html(data.some(function(p){ return p.divReason; }) ? 'Contains governed overrides (reason logged)' : '');   // 합계는 TOTAL 줄로 (설계자 최종 요청 07)
}
function inRpSet(i, f, v){
  var p = IN_RP.upd[i]; if(!p) return;
  if(f === 'resid' || f === 'conc'){
    var n = parseFloat(String(v).replace(/[^0-9.]/g, '')); n = isNaN(n) ? 0 : n;
    if(f === 'conc'){
      var e = inRpEngine(inRxRows())[p.sub];
      if(e != null && Math.abs(n - e) > 0.009){
        bwAsk('Governed override — '+p.sub, 'Reason (engine proposal '+e+'%)', 'Save', function(rs){ p.conc = n; p.divReason = rs; p.src = 'Technology (governed)'; inRpTouch(); inRender(); });
        inRender(); return;
      }
      delete p.divReason; if(p.src === 'Technology (governed)') p.src = 'Applied Reaction';
    }
    p[f] = f === 'resid' ? Math.max(0, Math.min(100, n)) : n;
  } else p[f] = v;
  inRpTouch(); inRender();
}

// ── Change Template (수정 요청 29장 · 31장 ⑲) — 지금 맥락(CI · Plant · Material · Variant)에 Applicable 한 Active Template 만 ──
//   고르면 그 Template Version 의 기본값(전환율 · 온도 · 시간 · 반응 역할 · 기대 생성물)을 Applied Reaction 으로 가져옴 = 새 lineage.
//   자동 적용이 아니라 고르는 것이고, 이미 정한 Input Behavior · Residual · Reaction Products 값은 그대로 둠
var IN_TPL = {sel:null, opt:'ver'};
function inTplOpen(){
  IN_TPL.sel = null; inTplRender(); $('#inTplModal').modal('open');
}
function inTplRender(){
  var k = IN.wk, a = IN_AR, ctx = inArCtx(k), list = rxtApplicable(ctx);
  $('#inTplId').text(inArId());
  $('#inTplCtx').html(['CI · '+ctx.ci, 'Plant · '+ctx.plant, 'Material · '+ctx.mat, 'Variant · '+ctx.variant].map(function(x, i){ return '<span class="roundBox bdGray'+(i ? ' ml5' : '')+'">'+x+'</span>'; }).join(''));
  $('#inTplTbody').html(list.length ? list.map(function(x){
    var cur = x.t.id === a.tplId && x.v.v === a.tplVer, on = IN_TPL.sel === x.t.id;
    return '<tr class="'+(cur ? 'inTplCur' : 'cPointer')+(on ? ' on' : '')+'"'+(cur ? '' : ' data-id="'+x.t.id+'"')+'>'
         + '<td class="ac">'+(cur ? '<span class="roundBox bdGreen">Current</span>' : '<label><input type="radio" class="with-gap mocha25" name="inTplPick"'+(on ? ' checked' : '')+'><span></span></label>')+'</td>'
         + '<td class="al fontM nowrap">'+rxtLbl(x.t, x.v)+'</td><td class="al">'+rxtEsc(x.v.name)+'</td><td class="al nowrap">'+rxtScopeTxt(x.scope)+'</td>'
         + '<td class="ar nowrap">'+rxtConv(x.v)+'</td><td class="al nowrap">'+rxtTemp(x.v)+' · '+rxtTime(x.v)+'</td></tr>'; }).join('')
    : '<tr><td colspan="6" class="ac grey-text">No applicable Active template for this context</td></tr>');
  $('#inTplOk').toggleClass('disabled', !IN_TPL.sel);
}
function inTplApply(){
  var k = IN.wk, old = IN_AR, t = rxtFind(IN_TPL.sel); if(!t) return;
  var v = rxtActive(t), was = inArTplLbl(old);
  // 이 조성에서 쓰던 이름(예: PDMS 60K)은 같은 CAS 면 그대로 — 이름이 Reaction Products 의 키
  function nm(list, sub){ var h = list.find(function(x){ return x.cas === sub.cas; }); return h ? h.sub : sub.name; }
  IN_ARS[k] = {tplId:t.id, tplVer:v.v, tpl:rxtLbl(t, v)+' · '+v.name, type:v.type, conv:v.conv, cv:v.conv,
    formula:v.formula || old.formula, catalyst:v.cat ? (v.cat.cas === '1310-58-3' ? 'KOH' : v.cat.name) : '—', catalystDesc:v.cat && old.catalystDesc && v.cat.cas === '1310-58-3' ? old.catalystDesc : (v.cat ? v.cat.name : '—'),
    temp:rxtTemp(v).replace('–', ' – '), time:rxtTime(v).replace('–', ' – '),
    lines:v.lines.map(function(l){ return {cas:l.sub.cas, sub:nm(old.lines, l.sub), role:l.role}; }),
    products:v.prods.map(function(p){ return {sub:nm(old.products, p.sub), cas:p.sub.cas, role:p.role, yield:+p.yield || 0}; })};
  IN.rx[k] = inArChanged(k); inDirty();
  $('#inTplModal').modal('close'); inRender();
  tlToast({html:'Source Template '+was+' → '+inArTplLbl(IN_AR)+' — template defaults applied; governed Residuals and Reaction Products are kept', type:'ok'});
}

// ── Save to Reaction Template (수정 요청 26 · 27장) — Applied Reaction 에서 바꾼 값을 Master 로 올림 ──
//   Active Template 은 그 자리에서 고치지 않음: Create New Version(같은 ID 의 새 Draft) 또는 Save as New Template(새 ID · v1 Draft)
//   이 Applied Reaction 의 Source Template 은 그대로(자동으로 새 Version 을 따라가지 않음)
function inTplProdNames(){ var d = IN_RP.ctx === IN.wk && inRpData(); return d ? d : IN_AR.products; }
function inTplDiff(){
  var a = IN_AR, src = inArTpl(a); if(!src || !src.v) return [];
  var v = src.v, out = [], tr = inArRange(a.temp), hr = inArRange(a.time);
  if(+a.cv !== +v.conv) out.push({f:'Default Conversion', a:rxtConv(v), b:a.cv+'%'});
  if(tr[0] !== (v.tFrom === '' ? '' : +v.tFrom) || tr[1] !== (v.tTo === '' ? '' : +v.tTo)) out.push({f:'Temperature', a:rxtTemp(v), b:rxtRng(tr[0], tr[1], '°C')});
  if(hr[0] !== (v.hFrom === '' ? '' : +v.hFrom) || hr[1] !== (v.hTo === '' ? '' : +v.hTo)) out.push({f:'Reaction Time', a:rxtTime(v), b:rxtRng(hr[0], hr[1], 'h')});
  var tc = v.prods.map(function(p){ return p.sub.cas; }), ap = inTplProdNames();
  if(ap.some(function(p){ return tc.indexOf(p.cas) < 0; }) || tc.some(function(c){ return !ap.some(function(p){ return p.cas === c; }); }))
    out.push({f:'Expected Product', a:v.prods.map(function(p){ return p.sub.name; }).join(' / '), b:ap.map(function(p){ return p.sub; }).join(' / ')});
  return out;
}
function inTplSaveOpen(){ if(!inTplDiff().length) return; IN_TPL.opt = 'ver'; inTplSaveRender(); $('#inTplSaveModal').modal('open'); }
function inTplSaveRender(){
  var a = IN_AR, src = inArTpl(a), t = src.t, d = rxtDraft(t), ctx = inArCtx(), nv = d ? d.v : rxtLatest(t).v + 1;
  function opt(k, name, desc){ return '<div class="cmpCard ccPick ccRowPick'+(IN_TPL.opt === k ? ' ing' : '')+'" data-opt="'+k+'"><span class="cmpCardName">'+name+'</span><span class="ccPickDesc">'+desc+'</span><i class="material-icons ccPickOk">check_circle</i></div>'; }
  $('#inTplSaveOpt').html(
      opt('ver', 'Create New Version', inArTplLbl(a)+' → '+t.id+' · v'+nv+' Draft'+(d ? ' (already open — these values are written into it)' : ' · same template, no overwrite'))
    + opt('new', 'Save as New Template', 'New Template ID · v1 Draft — when the reaction path is materially different'));
  var rows = inTplDiff();
  $('#inTplSaveHead').html('<th class="al">Field</th><th class="al">Source Template · '+inArTplLbl(a)+'</th><th class="al">Current Applied Reaction · '+inArId()+'</th>');
  $('#inTplSaveTbody').html(rows.map(function(r){ return '<tr><td class="al fontM nowrap">'+r.f+'</td><td class="al">'+rxtEsc(r.a)+'</td><td class="al inTplChg">'+rxtEsc(r.b)+'</td></tr>'; }).join('')
    + '<tr><td class="al fontM nowrap">Applicability</td><td class="al">'+src.v.scopes.map(rxtScopeTxt).join(' / ')+'</td><td class="al">'
    + (IN_TPL.opt === 'new' ? ctx.ci+' · '+ctx.plant+' · MAT '+ctx.mat : 'Unchanged <span class="font13 grey-text ml5">current context '+ctx.plant+' · MAT '+ctx.mat+'</span>')+'</td></tr>');
}
function inTplSave(){
  var a = IN_AR, src = inArTpl(a), ctx = inArCtx(), t = src.t, d, left = 0;
  if(IN_TPL.opt === 'ver') d = rxtNewVersion(t);
  else {
    d = rxtClone(src.v); d.v = 1; d.st = 'DRAFT'; d.at = rxtToday(); d.by = RXT_USER; d.sum = ''; delete d.from;
    d.name = src.v.name+' ('+ctx.plant+' · '+ctx.mat+')'; d.scopes = [{ci:ctx.ci, plant:ctx.plant, mat:ctx.mat, variant:'ALL', from:rxtToday(), to:'', note:''}];
    t = {id:rxtNewId(d.type), vers:[d]}; RXT.push(t);
  }
  var tr = inArRange(a.temp), hr = inArRange(a.time);
  d.conv = a.cv; d.tFrom = tr[0]; d.tTo = tr[1]; d.hFrom = hr[0]; d.hTo = hr[1];
  // Reaction Products 에 새로 넣은 성분 → Expected Product 제안. 성분 마스터에 있는 것만(없는 건 Request New Substance 가 먼저)
  inTplProdNames().forEach(function(p){
    if(d.prods.some(function(x){ return x.sub.cas === p.cas; })) return;
    var s = CMP_SUBM.find(function(x){ return x.cas === p.cas; }); if(!s){ left++; return; }
    var by = /by|side/i.test(p.origin || p.role || '');
    d.prods.push({sub:{id:s.id, name:s.name, cas:s.cas}, role:by ? 'BYPRODUCT' : 'PRODUCT', yield:'', origin:p.origin || (by ? 'By-product' : 'Rxn Product'), ctype:p.ctype || '', note:'From '+inArId()});
  });
  $('#inTplSaveModal').modal('close');
  tlToast({html:rxtLbl(t, d)+' Draft saved to the Reaction Template Master — this Applied Reaction keeps '+inArTplLbl(a)+(left ? ' · '+left+' product'+(left === 1 ? ' is' : 's are')+' not in the Substance Master and left out' : ''), type:'ok'});
  window.open('apis_rxntpl_pop.html?id='+t.id+'&v='+d.v, '', 'width=1520, height=880, toolbar=no, menubar=no, scrollbars=yes, resizable=yes');
}

// Reaction Template 팝업에서 저장 · Activate · Obsolete 했을 때 부름 — Source Template 상태 칩 · Change Template 목록을 다시
function rxtListRefresh(){ inRender(); if($('#inTplModal').hasClass('open')) inTplRender(); }

// ── Reaction Details 모달 (참조 pane-RXN) ──
var IN_RX = {edit:false};
function inRxFate(r){
  if(r.beh === 'Reacts'){
    if(r.res == null || r.res === '') return {what:'Reacts', txt:'<span class="orange-text">Residual pending — enter it in Input Composition</span>'};
    return {what:'Reacts', txt:'<span class="fontM">'+(+(100 - r.res).toFixed(1))+'% reacted</span> · residual '+(r.conc * r.res / 100).toFixed(2)+'% → '+IN_AR.products[0].sub};
  }
  if(r.beh === 'Removed'){ var rr = r.res == null || r.res === '' ? 0 : +r.res; return {what:'Removed', txt:'<span class="fontM">'+(100 - rr)+'% removed</span>'+(rr ? ' · residual '+(r.conc * rr / 100).toFixed(2)+'%' : ' in process')}; }
  if(r.beh === 'Excluded') return {what:'Excluded', txt:'<span class="fontM">Not in product</span> · process aid (residual 0%)'};
  if(r.beh === 'Remains') return {what:'Remains', txt:'<span class="fontM">100% passes through</span> (residual = input)'};
  return {what:'—', txt:'<span class="orange-text">Behavior pending — confirm in Input Composition</span>'};
}
function inRenderRx(){
  var rows = inRxRows(), ed = !inLocked() && !!IN.draft[IN.wk];
  $('#inRxId').text(inArId()); $('#inRxTpl').text('Source Template '+inArTplLbl(IN_AR));
  if(!ed) IN_RX.edit = false;
  // Edit Conditions = 이 Applied Reaction 만(Master 는 그대로) / Save to Template = 바뀐 값을 Master 로 올림 — 서로 다른 버튼 (수정 요청 27장)
  //   Save to Template 은 Source Template 과 다른 점이 있을 때만 켜짐
  var tdiff = inTplDiff().length;
  var saveTpl = '<span'+(tdiff ? '' : ' class="inOff" data-tip="No template-relevant changes"')+'><a href="javascript:;" class="waves-effect waves-light hBtn hSmall'+(tdiff ? '' : ' disabled')+'" id="inTplSaveBtn"'+(tdiff ? ' data-tip="Promote these changes to the Reaction Template Master — as a new version or a new template"' : '')+'><i class="material-symbols-outlined left">save</i>Save to Template</a></span>';
  $('#inRxEditBar').html(IN_RX.edit
    ? '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall mr5 jsRxCancel">Cancel</a><a href="javascript:;" class="waves-effect waves-light hBtn hSmall hBlue jsRxSave"><i class="material-symbols-outlined left">check</i>Apply</a>'
    : (ed ? '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall mr5 jsRxEdit" data-tip="Changes this Applied Reaction only — the Source Template is not changed"><i class="material-symbols-outlined left">edit</i>Edit Conditions</a>' : '')+saveTpl);
  function fld(lbl, id, v){ return '<div class="row"><div class="col s2 ar pl0">'+lbl+'</div><div class="col s10'+(IN_RX.edit ? '' : ' val')+'">'
    + (IN_RX.edit && id ? '<div class="aniInput"><input type="text" class="browser-default" id="'+id+'" value="'+String(v).replace(/"/g, '&quot;')+'"><span class="focus-border"></span></div>' : v)+'</div></div>'; }
  $('#inRxCond').html(fld('Reaction', null, IN_AR.formula) + fld('Catalyst', 'inRxCat', IN_AR.catalystDesc) + fld('Conversion', 'inRxConv', IN_RX.edit ? IN_CONV : '~'+IN_CONV+'%')
    + fld('Temperature', 'inRxTemp', IN_AR.temp) + fld('Reaction Time', 'inRxTime', IN_AR.time));
  var n = {Reacts:0, Remains:0, Removed:0, Excluded:0};
  $('#inRxFateTbody').html(rows.map(function(r, i){ var x = inRxFate(r); if(n[r.beh] != null) n[r.beh]++;
    var first = !i || rows[i - 1].code !== r.code, sp = 1; if(first) while(rows[i + sp] && rows[i + sp].code === r.code) sp++;   // 같은 원료 합침
    return '<tr>'+(first ? '<td class="al fontM nowrap"'+(sp > 1 ? ' rowspan="'+sp+'"' : '')+'><span class="matLink" data-tip="Open in Raw Material Hub" data-tip-pos="bottom">'+r.mat+'</span></td>' : '')
         + '<td class="al"><div class="nowrap">'+inSubLink(r.sub, r.code)+'</div><div class="font13 grey-text">'+r.cas+'</div></td><td class="al nowrap">'+x.what+'</td><td class="ar nowrap">'+inNum(r.conc)+'%</td><td class="al">'+x.txt+'</td></tr>'; }).join(''));
  var pend = rows.filter(function(r){ return !r.beh; }).length;
  $('#inRxSum').html(pend ? '<span class="orange-text">'+pend+' substance(s) need a Behavior decision</span>'
    : '<span class="green-text">✓ Reaction definition complete</span> · '+n.Reacts+' react · '+n.Remains+' remain · '+n.Removed+' removed · '+n.Excluded+' excluded');
}

// ── ⑥ 변경 여부 · 검사 · Commit (참조 validateInputDraft) — 결재는 통합 Approval 카드(composition_pop_appr.js) ──
//   참조의 "원본 CBOM 이 Working Draft 면 Commit 막음" 은 통합 결재에서는 필요 없음: 그 초안이 같은 요청에서 먼저 활성화됨
function inLocked(){ return apLocked() || inBlocked(IN.wk); }   // 결재 중 · 요청 대상이 아닌 맥락 = 보기 모드
function inDirty(){ apDirty(); }
function inCheck(k){
  var issues = [], rows = inRows(k, 'upd'), byIng = {};
  // 성분으로 못 푼 원료가 하나라도 있으면 요청을 낼 수 없음 (수정 요청 14.3)
  inIssues(k).forEach(function(x){ issues.push('Source Not Ready — '+x.mat+' ('+(x.kind === 'CI' ? 'Compliance Item missing' : 'Master Item Composition missing')+')'); });
  rows.forEach(function(r){
    if(r.level === 'MANUAL' && !r.reason) issues.push('Exception reason required ('+r.sub+')');
    if(r.level === 'MANUAL' && (r.conc == null || r.conc === '')) issues.push('Input % required ('+r.sub+')');
    if(!r.beh) issues.push('Behavior required ('+r.sub+')');
    else if((r.beh === 'Reacts' || r.beh === 'Removed') && (r.res == null || r.res === '')) issues.push('Residual required ('+r.sub+')');
    if(r.level !== 'MANUAL') (byIng[r.code] = byIng[r.code] || {t:r.itype, mat:r.mat, behs:[]}).behs.push(r.beh);
  });
  // 원료 유형 규칙 (계산 Logic 정의 2장) — Reagent 는 성분 하나 이상 Reacts, Separates 는 하나 이상 Removed (판단이 다 채워진 뒤에 확인)
  Object.keys(byIng).forEach(function(code){
    var g = byIng[code]; if(g.behs.some(function(b){ return !b; })) return;
    if(g.t === 'Reagent' && g.behs.indexOf('Reacts') < 0) issues.push('Reagent needs at least one Reacts substance ('+g.mat+')');
    if(g.t === 'Separates' && g.behs.indexOf('Removed') < 0) issues.push('Separates needs at least one Removed substance ('+g.mat+')');
  });
  // 질량수지 (기준 8장 Reaction — 막음): 생성된 Reaction Products 합 ≤ 반응한 질량. RP 값은 소수 둘째 자리라 줄마다 반올림 0.005 허용
  var rx = rows.filter(function(r){ return r.beh === 'Reacts'; });
  if(rx.length && rx.every(function(r){ return r.res != null && r.res !== ''; })){
    var reacted = rx.reduce(function(a, r){ return a + (+r.conc || 0) * (1 - r.res / 100); }, 0), rps = itRps(k, rows) || [];
    var rpT = rps.reduce(function(a, p){ return a + (+p.conc || 0); }, 0);
    if(rpT > reacted + 0.005 * rps.length + 1e-9) issues.push('Reaction Products total '+rpT.toFixed(2)+'% exceeds the reacted mass '+reacted.toFixed(2)+'% (mass balance)');
  }
  if(IN.ver[k] && !inChanged(k) && !issues.length) issues.push('No effective change vs '+inId(bwCtx(k))+' v'+IN.ver[k]+' — no new version needed');
  return issues;
}
// 두 상태에서 달라진 성분 줄 수 (바뀜 + 새로 생김 + 없어짐)
function inSig(r){ return [r.itype, r.beh, r.res == null || r.res === '' ? '' : +r.res, r.conc, r.upper].join('|'); }
function inDiffRows(a, b){
  var cur = {}, n = 0;
  a.forEach(function(r){ cur[r.key] = inSig(r); });
  b.forEach(function(r){ if(cur[r.key] !== inSig(r)) n++; delete cur[r.key]; });
  return n + Object.keys(cur).length;
}
function inDiff(k){ return inDiffRows(inRows(k, 'cur'), inRows(k, 'upd')); }
function inRpChanged(k){ return k === IN_RP.ctx && !!IN_RP.upd && JSON.stringify(IN_RP.upd) !== JSON.stringify(IN_RP.cur); }
function inChanged(k){ return !!IN.draft[k] && (inDiff(k) > 0 || inRpChanged(k) || !!IN.rx[k]); }
// Commit — Update 초안을 그 맥락의 Current 로 확정(스냅샷 · 버전 올림). Reaction Products 도 같이 확정 (참조 Input + Reaction Product commit promotion)
//   basis = 요청을 만들 때의 Creation Basis (CBOM 초안이 먼저 활성화돼 없어지기 전에 잡아 둔 값)
function inCommit(k, basis){
  var d = IN.draft[k];
  IN.committed[k] = inRows(k, 'upd').map(function(r){ var c = JSON.parse(JSON.stringify(r)); c.level = 'COMMITTED'; return c; });
  if(inRpChanged(k)) IN_RP.cur = JSON.parse(JSON.stringify(IN_RP.upd));
  IN.ver[k] = parseInt(d.ver.replace(/\D/g, ''), 10); IN.basis[k] = basis || inBasisTxt(k);
  delete IN.draft[k]; delete IN.dec[k]; delete IN.man[k]; delete IN.rx[k]; delete IN.sim[k]; inArCommit(k);
}
// 통합 결재에 내놓는 변경 — Update 초안마다 한 줄 (+ 원본 CBOM 은 바뀌는데 Input 초안이 없는 맥락 = 막는 줄)
function inApItems(){
  var items = [];
  BW_CTX.forEach(function(c){
    var k = c.key, d = IN.draft[k];
    if(d && (!IN.ver[k] || inChanged(k))){   // 자동으로 열린 Update 는 고쳤을 때만
      var n = inDiff(k), parts = [], basis = inBasisTxt(k)+(bwRev(k) && IN.ver[k] ? ' · '+inSource(k, 'upd').cbom+' '+inSource(k, 'upd').ver : '');
      if(!IN.ver[k]) parts.push(n+' substance'+(n === 1 ? '' : 's'));
      else if(n) parts.push(n+' substance'+(n > 1 ? 's' : '')+' changed');
      if(inRpChanged(k)) parts.push('Reaction Products');
      if(IN.rx[k]){ var a1 = inAr(k), a0 = IN_ARC[k];
        parts.push(a0 && inArTplLbl(a0) !== inArTplLbl(a1) ? 'Reaction Template '+inArTplLbl(a0)+' → '+inArTplLbl(a1) : 'Reaction conditions'); }
      if(!parts.length) parts.push('no effective change');
      items.push({key:k, card:'pjContCard_3', cardLbl:'Input &amp; Transformation', target:c.plant+' · '+inId(c),
                  change:(IN.ver[k] ? 'v'+IN.ver[k]+' → '+d.ver : 'New '+d.ver)+' · '+parts.join(' · '),
                  issues:inCheck(k), commit:function(){ inCommit(k, basis); }, done:inId(c)+' '+d.ver+' committed'});
    } else if(inStale(k)){
      var src = inSource(k, 'upd');
      items.push({key:k, card:'pjContCard_3', cardLbl:'Input &amp; Transformation', target:c.plant+' · '+inId(c), change:'v'+IN.ver[k]+' · not revised',
                  issues:[src.cbom+' '+src.ver+' DRAFT changes this Input — Create Revision'], commit:function(){}, done:''});
    }
  });
  return items;
}

function inRender(){
  inSync();
  bwRenderSel();   // Input 초안만으로도 요청이 열리고 닫히니 BOM 의 Cancel Update 버튼도 다시
  inRenderCtx(); inRenderHead(); inRenderLin(); inRenderSel(); inRenderMx();
  var rows = inRxRows();
  inRenderAr(rows); inRenderRp(rows); inRenderDerived();
  var ex = !inLocked() && !!IN.draft[IN.wk];
  $('#inExBtn').toggle(ex);
  if(!ex && IN.exPend){ IN.exPend = null; inRenderMx(); }   // 초안이 닫히면 빈 줄도 정리
  if($('#inRxModal').is(':visible')) inRenderRx();
  if(typeof itRender === 'function') itRender();
  if(typeof msRender === 'function') msRender();   // Master 탭 — Master Item Composition · Properties · Master 결재 · 이력
  apRender();   // 통합 결재
  if(typeof refVhRender === 'function') refVhRender();   // Version History 카드 — 열린 초안 · 승인 계보 — 요청에 담긴 변경 · 검사 결과 다시
}

$(function(){
  inInit();
  inRender();
  $(window).on('resize', inStick);
  $('#inMx').parent().on('scroll', function(){ $(this).toggleClass('inScrolled', this.scrollLeft > 0); });
  // 맥락 표 — 행 = 작업 맥락, 체크 = 같이 비교
  //   Select 칸 전체 = 체크 칸(체크 상자 옆을 눌러도 작업 맥락이 옮겨 가지 않게). 작업 맥락이 된 행은 비교 체크를 지움
  //   (안 지우면 작업 맥락이 다른 데로 옮겨 갈 때 예전 체크가 다시 살아나 보임 — hoo 2026-12-14 "체크가 자꾸 변함")
  //   행 어디를 눌러도 그 행 체크를 토글 (수정 모드의 대상 행은 체크 없음 — 고정). 보기 모드에선 최소 하나는 체크
  $('#inCtxBody').on('click', '.jsInCtx', function(e){
    if($(e.target).closest('label, a').length) return;
    $(this).find('.jsInShow').trigger('click');
  });
  $('#inCtxBody').on('change', '.jsInShow', function(){
    var k = $(this).data('k');
    if(!this.checked && !IN.editMode && !inCtxList().some(function(c){ return c.key !== k && IN.show[c.key]; })){ this.checked = true; return; }
    IN.show[k] = this.checked; cmpAnimTable('#inMx', inRender);
  });
  // 초안 · Simulation 만들기 / 버리기
  function rowOf(el){ var key = $(el).closest('tr').data('key'); return inRows(IN.wk, 'upd').find(function(r){ return r.key === key; }); }
  $('#inMx').on('change', '.jsInBeh', function(){
    var r = rowOf(this), beh = $(this).val();
    if(r.level === 'MANUAL'){ var m = IN.man[IN.wk][r.manual]; m.beh = beh; m.res = inResFor(beh); }
    else (IN.dec[IN.wk] = IN.dec[IN.wk] || {})[r.key] = {beh:beh, res:inResFor(beh)};
    inDirty(); inRender();
  });
  $('#inMx').on('change', '.jsInRes', function(){
    var r = rowOf(this), raw = $(this).val().replace(/[^0-9.\-]/g, ''), v = raw === '' ? null : Math.max(0, Math.min(100, parseFloat(raw)));
    if(r.level === 'MANUAL') IN.man[IN.wk][r.manual].res = v;
    else (IN.dec[IN.wk] = IN.dec[IN.wk] || {})[r.key] = {beh:r.beh, res:v};
    inDirty(); inRender();
  });
  // 넣은 값은 그 행 UoM 기준 → % 로 바꿔 저장 (반올림 없음)
  $('#inMx').on('change', '.jsInConc', function(){ var r = rowOf(this), v = parseFloat(String($(this).val()).replace(/,/g, '')); if(!isNaN(v) && v >= 0){ IN.man[IN.wk][r.manual].conc = v / IN_UOM[inUom(r.key)]; inDirty(); inRender(); }
    else { tlToast({html:'Enter a value of 0 or more. Remove the row with x instead', type:'warn'}); inRenderMx(); } });   // 칸을 저장된 값으로 되돌림
  // UoM 바꾸기 — 값의 뜻은 그대로(저장된 % 는 안 바뀜), 표만 다시 그림
  $('#inMx').on('change', '.jsInUom', function(){ var key = $(this).closest('tr').data('key'); (IN.uom[IN.wk] = IN.uom[IN.wk] || {})[key] = $(this).val(); inRenderMx(); });
  $('#inMx').on('change', '.jsInReason', function(){ var r = rowOf(this); IN.man[IN.wk][r.manual].reason = $.trim($(this).val()); inDirty(); inRender(); });
  $('#inMx').on('click', '.jsInManDel', function(){ var r = rowOf(this); IN.man[IN.wk].splice(r.manual, 1); inDirty(); inRender(); });
  // Source Not Ready
  $('#inMx').on('click', '.jsInSrcDet', function(){ inSrcOpen(String($(this).closest('tr').data('code'))); });
  $('#inMx').on('click', '.jsInReqCi', function(){ inReqCi(String($(this).closest('tr').data('code'))); });
  $('#inSrcBtn').on('click', '.jsInReqCi', function(){ inReqCi(String($(this).data('code'))); });
  $(document).on('click', '.jsInOpenCmp', function(){ window.open('apis_composition_pop.html', '', 'width=1520, height=880, toolbar=no, menubar=no, scrollbars=yes, resizable=yes'); });
  $('#inRpBar').on('click', '.jsRpCopy', function(){ IN_RP.upd = JSON.parse(JSON.stringify(IN_RP.cur)); inRpTouch(); inRender(); tlToast({html:'Reaction Products reset to the Current values', type:'ok'}); });
  // Add Substance = 표 맨 아래 빈 줄 + 성분 퀵서치 (mapis 공통 추가 방식, hoo 2026-12-17). 값은 표에서
  $('#inRpBar').on('click', '.jsRpAdd', function(){ IN_RP.pend = true; inRender(); cmpQsGo('#inRpQs'); });
  $('#inRpTbody').on('click', '.jsRpPendDel', function(){ IN_RP.pend = false; inRender(); });
  $('#inRpTbody').on('change', '.jsRpSet', function(){ inRpSet($(this).data('i'), $(this).data('f'), $(this).val()); });
  $('#inRpTbody').on('click', '.jsRpDel', function(){ IN_RP.upd.splice($(this).data('i'), 1); inRpTouch(); inRender(); });
  $('#inArBar').on('click', '#inRxOpen', function(){ IN_RX.edit = false; inRenderRx(); $('#inRxModal').modal('open'); });
  // Change Template · Save to Reaction Template
  $('#inArBar').on('click', '#inTplBtn', inTplOpen);
  $('#inTplTbody').on('click', 'tr[data-id]', function(){ IN_TPL.sel = String($(this).data('id')); inTplRender(); });
  $('#inTplOk').on('click', inTplApply);
  $('#inRxEditBar').on('click', '#inTplSaveBtn', inTplSaveOpen);
  $('#inTplSaveOpt').on('click', '.ccPick', function(){ IN_TPL.opt = $(this).data('opt'); inTplSaveRender(); });
  $('#inTplSaveOk').on('click', inTplSave);
  $('#inRxEditBar').on('click', '.jsRxEdit', function(){ IN_RX.edit = true; inRenderRx(); });
  $('#inRxEditBar').on('click', '.jsRxCancel', function(){ IN_RX.edit = false; inRenderRx(); });
  $('#inRxEditBar').on('click', '.jsRxSave', function(){
    var cv = parseFloat($('#inRxConv').val());
    if(isNaN(cv) || cv <= 0 || cv > 100){ tlToast({html:'Conversion must be between 0 and 100', type:'warn'}); return; }
    var was = [IN_AR.catalystDesc, IN_AR.temp, IN_AR.time, IN_CONV].join('|');
    IN_AR.catalystDesc = $.trim($('#inRxCat').val()); IN_AR.temp = $.trim($('#inRxTemp').val()); IN_AR.time = $.trim($('#inRxTime').val());
    var changed = cv !== IN_CONV; IN_CONV = cv; IN_RX.edit = false;
    if(was !== [IN_AR.catalystDesc, IN_AR.temp, IN_AR.time, IN_CONV].join('|')){ IN.rx[IN.wk] = inArChanged(IN.wk); inDirty(); }
    inRender(); inRenderRx();
    tlToast({html:'Reaction conditions applied'+(changed ? ' — engine proposals refreshed; governed Residuals and Reaction Products are kept' : ''), type:'ok'});
  });
  // Add Substance Exception — 표 맨 아래 빈 줄(Leaf Material + 성분 퀵서치)
  $('#inExBtn').on('click', inExOpen);
  $('#inMx').on('change', '#inExMat', function(){ IN.exPend.code = $(this).val(); inRenderMx(); cmpQsGo('#inExQs'); });
  $('#inMx').on('click', '.jsInExPendDel', function(){ IN.exPend = null; inRenderMx(); });
  $('#nsFoot').on('click', '.jsNsSubmit', nsSubmit);
});

// ── BOM Workspace (참조 v265 pane-BOMW) — Display Selection 으로 고른 BOM 들을 성분 기준 한 표에서 플랜트별로 비교 ──
//   데이터 = 참조 BOMW_CTX · BOMW_ING · CBOM_BASE (E14P60K).
//   체크박스는 보이기만 바꾼다(Draft 를 만들지 않음). 수정은 Working Draft CBOM 열에서만.
//   저장 = 팝업 왼쪽 아래 공통 Save. 결재 = 팝업 맨 아래 통합 Approval 카드(js/composition_pop_appr.js) — 카드별 결재 없음(hoo 2026-11-30).
//   이 카드는 열린 초안을 bwApItems() 로 내놓고, Submit 때 Check Composition(합계 100% · 유형 누락), 마지막 승인 때 bwActivate() 가 불림.
//   수정 요청(2026-12-14 "Composition Management Tool 수정 요청사항" 1~5장): 플랜트마다 Active CBOM 여러 개(Applicability 칩) ·
//   CBOM Coverage 표(읽기 전용 Resolver 결과, 접기) · + New CBOM 마법사(새 ID + v1 Draft) · 변경 없는 Revision 은 Submit 막음.
//   Input 은 맥락(CBOM)마다 하나(composition_pop_input.js). Item · Monomer 는 아직 플랜트 단위 — 맥락 확장은 Item 단계에서.

// 플랜트(제조 맥락) — 수정 요청 문서(2026-12-14): 한 플랜트에 Applicability 가 다른 Active CBOM 여러 개 가능
var BW_PLANTS = [
  {key:'LV01', name:'Leverkusen Factory-DE', mat:'087962',
   vars:[{vid:'L1', bom:'00078827', pv:'PV0001', role:'PRIMARY'}, {vid:'L2', bom:'00078827', pv:'PV0002', role:'OTHER'}]},
  {key:'WTFD', name:'Momentive Waterford',   mat:'087962',
   vars:[{vid:'W1', bom:'00079676', pv:'PV1',    role:'PRIMARY'}, {vid:'W2', bom:'00079676', pv:'PV2',    role:'OTHER'}]},
  {key:'TG01', name:'Momentive Thailand',    mat:'087962',
   vars:[{vid:'T1', bom:'00077409', pv:'PV0001', role:'PRIMARY'}, {vid:'T2', bom:'00077409', pv:'PV0002', role:'OTHER'}]}
];
// Active CBOM 하나 = 맥락 하나. Plant Default 의 key 는 플랜트 코드 그대로(Input · Item 은 아직 플랜트 = Plant Default CBOM 으로 동작).
//   scope: PLANT_DEFAULT · MATERIAL_OVERRIDE(skey = Material) · BOM_VARIANT_OVERRIDE(skey = vid)
var BW_CTX = [
  {key:'LV01',     plant:'LV01', cbom:'CB-E14P60K-LV01-001', ver:'v4', scope:'PLANT_DEFAULT'},
  {key:'LV01_003', plant:'LV01', cbom:'CB-E14P60K-LV01-003', ver:'v2', scope:'BOM_VARIANT_OVERRIDE', skey:'L2'},
  {key:'WTFD',     plant:'WTFD', cbom:'CB-E14P60K-WTFD-001', ver:'v3', scope:'PLANT_DEFAULT'},
  {key:'WTFD_002', plant:'WTFD', cbom:'CB-E14P60K-WTFD-002', ver:'v1', scope:'MATERIAL_OVERRIDE', skey:'087962'},
  {key:'TG01',     plant:'TG01', cbom:'CB-E14P60K-TG01-001', ver:'v2', scope:'PLANT_DEFAULT'}
];
// 맥락마다 플랜트 정보(name · mat · vars)를 같이 들고 있게 — 다른 카드가 bwCtx(plant).vars 등을 그대로 씀
function bwPlant(k){ return BW_PLANTS.find(function(p){ return p.key === k; }); }
function bwLink(c){ var p = bwPlant(c.plant); c.name = p.name; c.mat = p.mat; c.vars = p.vars; return c; }
BW_CTX.forEach(bwLink);
// 플랜트별 Plant Default 맥락 — Input · Item · Standard BOM 처럼 아직 플랜트 단위로 도는 카드용
function bwPlantCtx(){ return BW_CTX.filter(function(c){ return c.key === c.plant; }); }

// 성분 행 — type = 원료 기본 유형, mfg = 플랜트별 Manufacturing BOM %, cb = 맥락(CBOM)별 Active CBOM {val, type}
//   (참조: 세 플랜트가 같은 canonical CBOM 값으로 시작 · Override CBOM 은 Reagent 비율만 조금 다름)
function bwCb(val, type, ov){
  var o = {LV01:{val:val, type:type}, WTFD:{val:val, type:type}, TG01:{val:val, type:type}};
  o.LV01_003 = {val:ov ? ov[0] : val, type:type}; o.WTFD_002 = {val:ov ? ov[1] : val, type:type};
  return o;
}
var BW_ING = [
  {comp:'CMP-005786',  cid:'005786',  name:'Octamethylcyclotetrasiloxane (D4)',  type:'Reagent',        mfg:{LV01:97.60, WTFD:97.20, TG01:98.00}, cb:bwCb(60.00, 'Reagent', [60.50, 59.50])},
  {comp:'CMP-00D5',    cid:'SUB-D5',  name:'Decamethylcyclopentasiloxane (D5)',  type:'Reagent',        mfg:{LV01:0.80,  WTFD:1.20,  TG01:1.00},  cb:bwCb(10.50, 'Reagent', [10.00, 11.00])},
  {comp:'CMP-079840',  cid:'079840',  name:'KOH Catalyst (EVH 6041)',            type:'Process Aid',    mfg:{LV01:0.052, WTFD:0.050, TG01:0.050}, cb:bwCb(14.00, 'Separates')},
  {comp:'CMP-006532',  cid:'006532',  name:'Silopren S-10 (process fluid)',      type:'Process Aid',    mfg:{LV01:1.50,  WTFD:null,  TG01:null},  cb:bwCb(0.85,  'Process Aid')},
  {comp:'CMP-005816',  cid:'005816',  name:'MGT 1928 (end-blocker)',             type:'Blend',          mfg:{LV01:0.09,  WTFD:0.10,  TG01:0.09},  cb:bwCb(0.50,  'Process Aid')},
  {comp:'CMP-079974',  cid:'079974',  name:'Viscasil 60M (viscosity reference)', type:'Process Aid',    mfg:{LV01:null,  WTFD:null,  TG01:0.10},  cb:bwCb(0.15,  'Process Aid')},
  {comp:'CMP-091650',  cid:'091650',  name:'Y-10980 (additive, alt)',            type:'Alt Ingredient', mfg:{LV01:null,  WTFD:0.69,  TG01:null},  cb:bwCb(11.00, 'Blend')},
  {comp:'CMP-ADD-SA2', cid:'ADD-SA2', name:'Siloxane additive SA-2',             type:'Blend',          mfg:{LV01:null,  WTFD:null,  TG01:null},  cb:bwCb(4.50,  'Blend')}
];

// Add Ingredient 검색 대상 — 참조 MAT_MASTER (internal = 사내 반제품, childCbOk = 그 원료 자체 CBOM 이 Active)
var BW_MAT_MASTER = [
  {matId:'006306', desc:'LSR 2670 - pail kit (40kg)',                 mtype:'FERT', internal:false, childCbOk:true,  ci:'E14P60K'},
  {matId:'126624', desc:'Aerosil 300 (fumed silica)',                 mtype:'FERT', internal:false, childCbOk:true,  ci:'E14P60K'},
  {matId:'167078', desc:'PX-P Russpaste EX / ST Drum 150kg',          mtype:'HALB', internal:false, childCbOk:true,  ci:'E14P60K'},
  {matId:'169541', desc:'MSD Intermediate (internal · no child CB)', mtype:'HALB', internal:true,  childCbOk:false, ci:'E14P60K'},
  {matId:'171204', desc:'New Intermediate A (no Compliance Item yet)', mtype:'HALB', internal:true,  childCbOk:false, ci:''}   // 수정 요청 14장 예시 — CI 없는 원료
];

// Ingredient Type 선택지 · CBOM 합계 기여 유형 (참조 cbomTypeLabel · contributesToCbomTotal)
var BW_TYPES   = ['Blend', 'Reagent', 'Process Aid', 'Separates', 'Clean-up', 'Filter Aid', 'Alt Ingredient', 'Recycle', 'Other'];
var BW_CONTRIB = ['Blend', 'Reagent', 'Separates', 'Other'];
var BW_EDITABLE = ['DRAFT', 'VALIDATION_FAILED', 'READY', 'RETURNED'];
var BW_ST_CLS = {DRAFT:'bdBlue', VALIDATION_FAILED:'bdRed', READY:'bdBlue', IN_REVIEW:'bdOrange', RETURNED:'bdOrange'};
var BW_USER = 'A. Mueller';

// Working Draft — 플랜트별 열린 초안 1개 (참조 초기값: LV01 에 Revision 초안 v5 가 열려 있음)
var BW_DRAFT = {};
var BW_SELD = null;        // Selected Draft (플랜트 key)
// 마지막으로 다룬 플랜트 — 요청 대상이 없을 때 플랜트 단위 화면(Standard BOM 모달 등)의 기본값
var BW_TARGET = 'LV01';
// 결재 단위 = CBOM(MFG BOM) 하나 (hoo 2026-12-14). BOM Workspace 에서 고른 CBOM 하나가 이 Update Request 의 대상 —
//   그 CBOM 의 개정 · Input · Plant Item · Technical Assessment · CT/TS · Master · Monomer · Properties 가 같은 요청에 담김.
//   요청은 한 번에 하나만. 고르기 전에는 모든 카드가 보기 모드 (Direct Item 조성은 CBOM 이 없어 대상 = DIRECT)
var CMP_REQ = {key:undefined};   // undefined = 아직 안 정함 → 처음 물을 때 열린 CBOM 초안(참조 초기값 LV01 v5)으로
function cmpReq(){
  if(typeof IT !== 'undefined' && IT.direct) return 'DIRECT';
  if(CMP_REQ.key === undefined) CMP_REQ.key = Object.keys(BW_DRAFT)[0] || null;
  if(CMP_REQ.key && !bwCtx(CMP_REQ.key)) CMP_REQ.key = null;   // 새 CBOM 을 취소하면 대상도 풀림
  return CMP_REQ.key;
}
function cmpReqOn(k){ var r = cmpReq(); return !!r && r === k; }
// 편집을 막는 이유(막지 않으면 '') — 카드 버튼 툴팁 공통
function cmpReqBlk(k){
  var r = cmpReq();
  if(!r) return 'View only — select a CBOM in BOM Workspace (Start Update) to edit';
  return r === k ? '' : 'The Update Request is for '+cmpReqLbl()+' — one request covers one CBOM';
}
function cmpCbLbl(k){
  if(k === 'DIRECT') return 'Direct Item';
  var c = bwCtx(k); return c ? c.plant+' · '+((c.noActive && BW_DRAFT[k] && BW_DRAFT[k].code) || c.cbom) : '';
}
function cmpReqLbl(){ var r = cmpReq(); return r ? cmpCbLbl(r) : ''; }
function bwTarget(){ var r = cmpReq(); return r && r !== 'DIRECT' ? bwCtx(r).plant : BW_TARGET; }
// 요청이 열려 있나 — CBOM 초안 · Input Update 초안 · Item / Monomer Update 중 하나라도 있으면
function bwOpen(){ return Object.keys(BW_DRAFT).length > 0 || (typeof inOpen === 'function' && inOpen()) || (typeof itOpen === 'function' && IT.ready && itOpen()) || (typeof MN !== 'undefined' && !!MN.upd); }

// 보이기 상태 — 참조 초기값: LV01 표준 BOM + LV01 Applicable Active CBOM.
//   Working Draft 는 체크 대상이 아님 — 열린 초안(=고칠 대상)은 항상 표에 보임 (hoo 결정 2026-11-30, 참조의 Working Draft 체크 행은 뺌)
var BW_SEL = {vars:{L1:true}, cb:{LV01:true}};   // vars[vid] = MFG BOM 열 · cb[맥락 key] = Active CBOM 열

function bwFmt(v){ return v == null ? '—' : v.toFixed(4); }
function bwNum(v){ return v == null ? '' : v.toFixed(4); }
function bwCtx(key){ return BW_CTX.find(function(c){ return c.key === key; }); }
function bwIng(cid){ return BW_ING.find(function(i){ return i.cid === cid; }); }
function bwNow(){ var d = new Date(), p = function(n){ return (n < 10 ? '0' : '') + n; }; return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes()); }
// 요청 버전 — 한 요청(CBOM 1개의 Rev) = 한 버전 번호. CBOM · Input · Item · Monomer 초안이 다 같은 번호 (hoo 2026-12-14)
function cmpVerN(k){ k = k || cmpReq(); return k ? (typeof apRevOf === 'function' ? apRevOf(cmpCbLbl(k)) : 0) + 1 : 0; }
function cmpVer(k){ return 'v'+cmpVerN(k); }
function cmpVerSync(){ var r = cmpReq(); if(!r || typeof apRevOf !== 'function') return; if(BW_DRAFT[r]) BW_DRAFT[r].ver = cmpVer(r); if(typeof IN !== 'undefined' && IN.draft[r]) IN.draft[r].ver = cmpVer(r); }
function bwNextVer(v){ return 'v' + (parseInt(v.replace(/\D/g, ''), 10) + 1); }
// 적용 CBOM 찾기 — 우선순위: BOM Variant Override ▸ Material Override ▸ Plant Default (참조 resolveApplicableCbom)
//   Active 가 없는 맥락(새 조성 · 아직 승인 안 된 새 CBOM = noActive)은 건너뜀
var BW_SCOPE_LBL = {BOM_VARIANT_OVERRIDE:'BOM Variant Override', MATERIAL_OVERRIDE:'Material Override', PLANT_DEFAULT:'Plant Default'};
function bwVar(vid){ var r = null; BW_PLANTS.forEach(function(p){ p.vars.forEach(function(v){ if(v.vid === vid) r = v; }); }); return r; }
function bwScopeTxt(c){
  return BW_SCOPE_LBL[c.scope] + (c.scope === 'MATERIAL_OVERRIDE' ? ' · MAT '+c.skey : (c.scope === 'BOM_VARIANT_OVERRIDE' ? ' · '+bwVar(c.skey).pv : ''));
}
function bwScopeChip(c, cls){ return '<span class="roundBox '+(c.scope === 'PLANT_DEFAULT' ? 'bdGray' : 'bdOrange')+(cls ? ' '+cls : '')+'">'+bwScopeTxt(c)+'</span>'; }
//   withDraft = 아직 Active 가 아닌 새 CBOM 초안도 넣고 찾기 — "승인되면 이 맥락에 적용될 CBOM" (Coverage 의 예정 줄)
function bwResolve(p, v, withDraft){
  var cs = BW_CTX.filter(function(c){ return c.plant === p.key && (!c.noActive || (withDraft && BW_DRAFT[c.key])); });
  return cs.find(function(c){ return c.scope === 'BOM_VARIANT_OVERRIDE' && c.skey === v.vid; })
      || cs.find(function(c){ return c.scope === 'MATERIAL_OVERRIDE' && c.skey === p.mat; })
      || cs.find(function(c){ return c.scope === 'PLANT_DEFAULT'; }) || null;
}
// 플랜트 단위로 도는 카드(Input · Monomer · Standard BOM 모달)가 볼 CBOM = 그 플랜트 표준(Primary) BOM 에 실제 적용되는 CBOM.
//   Coverage 와 같은 판정 — Override 가 있으면 Plant Default 가 아니라 Override. 적용되는 게 없으면(새 조성) Plant Default 맥락
function bwApplied(plantKey, withDraft){ var p = bwPlant(plantKey); return bwResolve(p, p.vars[0], withDraft) || bwCtx(plantKey); }
// 이 CBOM 이 지금 이 자재의 어느 제조 맥락에든 적용되고 있나 (Override 에 전부 가려지면 false)
function bwUsed(c){ var p = bwPlant(c.plant); return p.vars.some(function(v){ return bwResolve(p, v) === c; }); }
// 초안 이름 — 새 조성 초안은 대상 CI 의 새 CBOM 코드(d.code), 그 밖엔 플랜트 CBOM 코드
function bwDraftId(k){ var d = BW_DRAFT[k]; return (d.code || bwCtx(k).cbom)+' '+d.ver; }
// 결재 상태로 잠김(In Approval) · 요청 대상이 아닌 CBOM 의 초안(보기 전용)
function bwStLocked(d){ return BW_EDITABLE.indexOf(d.status) < 0; }
function bwLocked(d){ var r = cmpReq(); return bwStLocked(d) || !r || BW_DRAFT[r] !== d; }
// 편집 상태 칩 — BOM · Input 표 머리 공통 (hoo "edit 표현 통일")
function cmpEditChip(locked){ return locked ? '<span class="roundBox bdBlue ml10">In Approval</span>' : '<span class="roundBox bdOrange ml10">Edit</span>'; }

// 초안 만들기 — 현재 Applicable Active CBOM 을 그대로 복사한 Revision
function bwNewDraft(key){
  var c = bwCtx(key), lines = {};
  BW_ING.forEach(function(ing){ var a = ing.cb[key]; if(a && a.val != null) lines[ing.cid] = {val:a.val, type:a.type}; });
  BW_DRAFT[key] = {ver:bwNextVer(c.ver), status:'DRAFT', dirty:false, savedAt:bwNow(), issues:[], lines:lines};
  BW_SELD = key; BW_TARGET = c.plant;
}
bwNewDraft('LV01');
// Start Update — 요청 대상 CBOM 고르기 + Working Draft 열기(Active 를 그대로 복사, 새 CBOM 은 이미 초안)
function bwStart(k){
  var c = bwCtx(k); if(cmpReq() || apLocked() || !c) return;
  CMP_REQ.key = k; BW_TARGET = c.plant;
  if(!c.noActive && !BW_DRAFT[k]) bwNewDraft(k);
  if(typeof inFocus === 'function') inFocus(k);
  tlToast({html:'Update started for '+cmpReqLbl()+' — '+BW_DRAFT[k].ver+' Working Draft is open; Input · Item · Monomer · Properties can be edited too', type:'ok'});
  bwRender();
}

// 표에 나올 열 — 플랜트 순서대로, 플랜트 안에서는 MFG BOM(표준 → 기타) → CBOM 마다 Active → Working Draft
//   같은 플랜트의 CBOM 여러 개는 그 플랜트 묶음 아래 각자 열로 펼쳐 비교 (수정 요청 ④)
function bwCols(){
  var cols = [];
  BW_PLANTS.forEach(function(p){
    var pc = bwCtx(p.key);
    p.vars.forEach(function(v){ if(BW_SEL.vars[v.vid]) cols.push({ctx:pc, plant:p, kind:'MFG', v:v}); });
    BW_CTX.forEach(function(c){
      if(c.plant !== p.key) return;
      if(BW_SEL.cb[c.key] && !c.noActive) cols.push({ctx:c, plant:p, kind:'CBOM'});
      if(BW_DRAFT[c.key]) cols.push({ctx:c, plant:p, kind:'DRAFT'});
    });
  });
  return cols;
}
function bwCell(ing, col){
  var k = col.ctx.key;
  if(col.kind === 'MFG')  return {val:ing.mfg[col.plant.key]};
  if(col.kind === 'CBOM') return ing.cb[k] || {val:null};
  return BW_DRAFT[k].lines[ing.cid] || {val:null};
}
// 화면에 보이는 초안 중 이 성분을 ADD 로 넣은 게 있으면 칩 (사유는 툴팁)
//   (참조 편집 화면의 Change / Reason 열은 hoo 결정으로 넣지 않음 — 2026-11-30)
function bwAddTag(ing, cols){
  var l = null;
  cols.forEach(function(col){ if(col.kind === 'DRAFT'){ var x = BW_DRAFT[col.ctx.key].lines[ing.cid]; if(x && x.action === 'ADD') l = x; } });
  return l ? '<span class="roundBox bdGreen ml5" data-tip="Add reason: '+$('<div>').text(l.reason).html()+'">ADD</span>' : '';
}
function bwCounts(cell, kind){ return cell.val != null && (kind === 'MFG' || BW_CONTRIB.indexOf(cell.type) > -1); }

// ── Display Selection ──
function bwRenderSel(){
  function cb(cls, key, id, on, lbl){
    return '<label><input type="checkbox" class="filled-in '+cls+'" data-ctx="'+key+'" data-id="'+id+'"'+(on ? ' checked' : '')+'/><span>'+lbl+'</span></label>';
  }
  $('#bwSelHead').html('<th class="al">Location / Material</th>' + BW_PLANTS.map(function(p){
    return '<th class="al">'+p.key+' <span class="font13 grey-text ml5">Mat '+p.mat+'</span></th>';
  }).join(''));
  function row(lbl, fn){ return '<tr><td class="al fontM">'+lbl+'</td>' + BW_PLANTS.map(function(p){ return '<td class="al">'+fn(p)+'</td>'; }).join('') + '</tr>'; }
  $('#bwSelBody').html(
      row('Standard Manufacturing BOM (Primary Source)', function(p){
        var v = p.vars[0];
        return cb('jsBwVar', p.key, v.vid, BW_SEL.vars[v.vid], v.bom+' '+v.pv);
      })
    + row('Other Manufacturing BOM Variants', function(p){
        var o = p.vars.filter(function(v){ return v.role === 'OTHER'; });
        if(!o.length) return '<span class="grey-text">—</span>';
        return o.map(function(v){ return '<div>'+cb('jsBwVar', p.key, v.vid, BW_SEL.vars[v.vid], v.bom+' '+v.pv)+'</div>'; }).join('');
      })
    + row('Applicable Active CBOM', function(p){
        // 플랜트의 Active CBOM 마다 한 덩어리 — 윗줄 = 체크(Active 열 보이기), 아랫줄 = Applicability 칩 · 열린 초안 칩 · 버튼
        var cs = BW_CTX.filter(function(c){ return c.plant === p.key; });
        if(!cs.length) return '<span class="grey-text">—</span>';
        var rq = cmpReq();
        return cs.map(function(c, i){
          var d = BW_DRAFT[c.key], on = rq === c.key;
          // 요청 대상 고르기 · 풀기 (hoo 2026-12-14 — Start Update 하나로: 누르면 Working Draft 가 바로 열림, 수량을 안 바꾸면 버전도 안 오르고 요청에도 안 들어감)
          //   Cancel Update = 이 CBOM 의 초안(수량 변경 포함)을 버리고 보기 모드로. 다른 카드에 변경이 남아 있으면 그 카드에서 먼저 버림
          var req = apLocked() ? '' : on
            ? '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall hGrey jsBwReqEnd" data-tip="Discard every change of this request — every card goes back to view mode"><i class="material-symbols-outlined left">close</i>Cancel Update</a>'
            : rq ? ''
            : '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall hGreen jsBwReq" data-ctx="'+c.key+'" data-tip="Open this CBOM as a Working Draft with its Input · Item · Monomer · Properties — one approval request per CBOM"><i class="material-symbols-outlined left">edit</i>Start Update</a>';
          var chip = d ? '<span class="roundBox '+(BW_ST_CLS[d.status] || 'bdGray')+'" data-tip="'+(c.noActive ? (c.isNew ? 'New CBOM draft' : 'New Composition BOM draft') : 'Open revision draft')+' — edit it in the Working Draft column">'+d.ver+' '+d.status.replace('_', ' ')+'</span>' : '';
          var top;
          if(c.noActive && !d) return '<span class="grey-text">—</span>';   // 새 조성 — 이 플랜트엔 Active 도 초안도 없음
          // Active 가 아직 없음(새 조성 · 마법사로 만든 새 CBOM) — 체크할 Active 열이 없음, 코드만
          top = c.noActive ? '<span class="bwCbCode">'+(d.code || c.cbom)+'</span>' : cb('jsBwCbom', c.key, 'cbom', BW_SEL.cb[c.key], c.cbom+' '+c.ver);
          return '<div class="bwCbBlk'+(i ? ' mt10' : '')+'"><div class="fLine vCenter">'+top+'</div>'
               + '<div class="fLine vCenter bwRevRow mt5">'+bwScopeChip(c)
               // Active 지만 이 자재의 어떤 Variant 에도 적용되지 않는 CBOM(Override 에 가려짐) — Coverage 에 안 나오는 이유를 여기서 표시
               + (!c.noActive && !bwUsed(c) ? '<span class="roundBox bdGray" data-tip="Active, but not applied to Mat '+p.mat+' — a more specific Override covers every MFG BOM Variant (see CBOM Coverage)">Not applied</span>' : '')
               + chip+(on && !apLocked() ? cmpEditChip(false).replace(' ml10', '') : '')+req+'</div></div>';
        }).join('');
      })
  );
  // + New CBOM — 결재 중 · 새 조성(대상 CI 에 Active CBOM 없음)에서는 숨김. 요청 대상 CBOM 이 이미 있으면 못 만듦(한 번에 하나만)
  $('#bwNewBtn').toggle(!apLocked() && !window.CMP_ACTIVE).toggleClass('disabled', !!cmpReq())
    .parent().toggleClass('bwOff', !!cmpReq()).attr('data-tip', cmpReq() ? cmpReqBlk('') : null);
  bwRenderCov();
}

// ── CBOM Coverage — 제조 맥락(플랜트 · MFG BOM Variant)마다 실제로 적용되는 Active CBOM (읽기 전용 Resolver 결과, 수정 요청 2장) ──
function bwRenderCov(){
  var rows = '';
  BW_PLANTS.forEach(function(p){
    p.vars.forEach(function(v, i){
      var r = bwResolve(p, v), d = r && BW_DRAFT[r.key];
      // 새 CBOM 초안이 승인되면 이 맥락을 가져가는 경우 — 지금 적용 CBOM 아래에 예정 줄(파란 칩) 하나 더
      var n = bwResolve(p, v, true); if(n && n === r) n = null;
      var nd = n && BW_DRAFT[n.key];
      var nTip = 'New CBOM draft — applies to this context after approval';
      function ln(x, more){ return '<div class="bwCovLn'+(more ? ' mt5' : '')+'">'+x+'</div>'; }   // 줄 높이 20px 고정 — 두 칸의 예정 줄이 같은 높이에
      rows += '<tr>' + (i ? '' : '<td class="al fontM" rowspan="'+p.vars.length+'">'+p.key+'</td>')
            + '<td class="al nowrap">'+ln(v.bom+' '+v.pv+(v.role === 'PRIMARY' ? '<span class="roundBox bdGreen ml10">Primary</span>' : ''))+'</td>'
            + '<td class="al nowrap">'+ln(r ? r.cbom+' '+r.ver+(d ? '<span class="roundBox bdBlue ml10" data-tip="Working revision exists">'+d.ver+' DRAFT</span>' : '') : '<span class="roundBox bdRed">No Active CBOM</span>')
            +   (nd ? ln('<span class="roundBox bdBlue" data-tip="'+nTip+'">'+(nd.code || n.cbom)+' '+nd.ver+' DRAFT</span>', 1) : '')+'</td>'
            + '<td class="al nowrap">'+ln(r ? bwScopeChip(r) : '<span class="grey-text">—</span>')
            +   (nd ? ln('<span class="roundBox bdBlue" data-tip="'+nTip+'">'+bwScopeTxt(n)+'</span>', 1) : '')+'</td></tr>';
    });
  });
  $('#bwCovBody').html(rows);
}

// ── 비교 표 — 행 = 성분, 열 = 고른 BOM (플랜트별 묶음) ──
function bwRenderMx(){
  var cols = bwCols();
  var $t = $('#bwMx');
  if(!cols.length){
    $t.find('thead').html('<tr><th class="al">Composition ID</th><th class="al">Ingredient</th><th class="al">Ingredient Type</th></tr>');
    $t.find('tbody').html('<tr><td colspan="3" class="ac grey-text">Select BOMs in Display Selection</td></tr>');
    return;
  }
  var groups = [];
  cols.forEach(function(col){
    var g = groups[groups.length - 1];
    if(g && g.plant === col.plant) g.n++; else groups.push({plant:col.plant, n:1});
    col.gi = groups.length - 1; col.gs = groups[col.gi].n === 1;
  });
  function gc(col){ return col.gs ? ' bwGs' : ''; }   // 공장 구분 — 플랜트 묶음 첫 열 세로선
  var h1 = '<tr><th class="al nowrap" rowspan="2">Composition ID</th><th class="al nowrap" rowspan="2">Ingredient</th><th class="al nowrap" rowspan="2">Ingredient Type</th>'
         + groups.map(function(g){ return '<th class="ac nowrap bwGs" colspan="'+g.n+'">'+g.plant.key+' · Mat '+g.plant.mat+'</th>'; }).join('') + '</tr>';
  var h2 = '<tr>' + cols.map(function(col){
    var c = col.ctx;
    if(col.kind === 'CBOM'){
      // 같은 플랜트 CBOM 여러 개 — 코드 + Applicability 칩으로 구분 (MFG BOM 머리와 같은 2줄 모양)
      return '<th class="ar nowrap'+gc(col)+'"><span class="fontM">'+c.cbom+' '+c.ver+'</span><div class="mt5">'+bwScopeChip(c)+'</div></th>';
    }
    if(col.kind === 'DRAFT'){
      var d = BW_DRAFT[c.key];
      // 2줄: 제목 / 코드 + 상태 칩(같은 줄)
      return '<th class="ar nowrap'+gc(col)+(bwLocked(d) ? '' : ' bwEditHead')+'">Working Draft CBOM<div class="font13 grey-text fLine vCenter hFlexEnd">'+bwDraftId(c.key)
           + (bwLocked(d) && !bwStLocked(d) ? '' : cmpEditChip(bwStLocked(d)))+'</div></th>';   // 상태 자세한 건 Approval 카드에 — 머리엔 편집 가능 여부만 (hoo)
    }
    // 기타 Variant — 실제 적용 CBOM 이 Plant Default 면 Covered by Default, Override 면 그 Applicability (Coverage 와 같은 판정)
    var rv = bwResolve(col.plant, col.v);
    var tag = col.v.role === 'PRIMARY' ? '<span class="roundBox bdGreen">Primary Source</span>'
            : (!rv || rv.scope === 'PLANT_DEFAULT' ? '<span class="roundBox bdGray">Covered by Default</span>' : bwScopeChip(rv));
    return '<th class="ar nowrap'+gc(col)+'"><span class="fontM">'+col.v.bom+' '+col.v.pv+'</span><div class="mt5">'+tag+'</div></th>';
  }).join('') + '</tr>';
  $t.find('thead').html(h1 + h2);

  // 고른 열 중 하나라도 값이 있는 성분 + 편집 중인 초안 열이 있으면 모든 성분(빈 칸에 값을 넣어 추가할 수 있게)
  var editing = cols.some(function(col){ return col.kind === 'DRAFT' && !bwLocked(BW_DRAFT[col.ctx.key]); });
  var sums = cols.map(function(){ return 0; });
  var body = BW_ING.filter(function(ing){ return editing || cols.some(function(col){ return bwCell(ing, col).val != null; }); }).map(function(ing){
    return '<tr data-cid="'+ing.cid+'"><td class="al nowrap"><a href="javascript:;" class="link jsBwIng" data-tip="Open ingredient composition" data-tip-pos="bottom">'+ing.comp+'</a></td>'
         + '<td class="al nowrap"><span class="matLink" data-tip="Open in Raw Material Hub" data-tip-pos="bottom">'+ing.name+'</span>'+bwAddTag(ing, cols)+'</td><td class="al nowrap">'+ing.type+'</td>'
         + cols.map(function(col, i){
             var cell = bwCell(ing, col);
             if(bwCounts(cell, col.kind)) sums[i] += cell.val;
             if(col.kind === 'MFG') return '<td class="ar nowrap'+gc(col)+'">'+bwFmt(cell.val)+'</td>';
             if(col.kind === 'CBOM') return '<td class="ar nowrap'+gc(col)+'">'+bwFmt(cell.val)+(cell.val != null ? '<div class="font13 grey-text">'+cell.type+'</div>' : '')+'</td>';
             // Working Draft — 현재 Active 와 다르면 파란 글씨
             var d = BW_DRAFT[col.ctx.key], a = ing.cb[col.ctx.key] || {val:null};
             var chg = (cell.val !== a.val) || (cell.val != null && cell.type !== a.type);
             if(bwLocked(d)) return '<td class="ar nowrap'+gc(col)+(chg ? ' blue-text fontM' : '')+'">'+bwFmt(cell.val)+(cell.val != null ? '<div class="font13">'+cell.type+'</div>' : '')+'</td>';
             return '<td class="ar nowrap bwEditCell'+gc(col)+'" data-ctx="'+col.ctx.key+'">'
                  +   '<div class="aniInput bwValIn"><input type="text" class="browser-default ar jsBwVal'+(chg ? ' blue-text' : '')+'" value="'+bwNum(cell.val)+'" placeholder="—"><span class="focus-border"></span></div>'
                  +   '<select class="browser-default ht25 mt5 jsBwType'+(chg ? ' blue-text' : '')+'">'
                  +     (cell.type ? '' : '<option value="" selected>— Select —</option>')
                  +     BW_TYPES.map(function(t){ return '<option'+(t === cell.type ? ' selected' : '')+'>'+t+'</option>'; }).join('')
                  +   '</select></td>';
           }).join('') + '</tr>';
  }).join('');
  body += '<tr class="fontB bwTot"><td class="al fontB" colspan="3">TOTAL</td>' + sums.map(function(s, i){
    var comp = cols[i].kind !== 'MFG';
    // Tolling 새 조성(참조 renderBOMW · CC_ACTIVE.mode TOLLING): 부분 CBOM — 100% 미만도 유효(모르는 몫 = 수탁사 조달), 100% 로 맞추지 않음
    var partial = cols[i].kind === 'DRAFT' && bwTolling() && s < 100 - 0.01 && s > 0;
    var bad = cols[i].kind === 'DRAFT' && Math.abs(s - 100) > 0.01 && !partial;
    var editTot = cols[i].kind === 'DRAFT' && !bwLocked(BW_DRAFT[cols[i].ctx.key]);
    var tip = partial ? 'Valid Partial Tolling CBOM · '+(100 - s).toFixed(2)+'% toller-procured (not normalized to 100%)'
            : (comp ? 'Composition Total (contributor types only — Process Aid / Clean-up / Filter Aid excluded)' : 'Display Total (all Manufacturing BOM rows)');
    return '<td class="ar fontB nowrap'+gc(cols[i])+(editTot ? ' bwEditCell' : '')+(bad ? ' red-text' : '')+(partial ? ' green-text' : '')+'" data-tip="'+tip+'">'+s.toFixed(4)+'</td>';
  }).join('') + '</tr>';
  $t.find('tbody').html(body);
  bwStick();
}

// 가로 스크롤 때 Composition ID · Ingredient · Ingredient Type 고정 (position:sticky — left 는 실제 너비로)
function bwStick(){
  var $t = $('#bwMx'), heads = $t.find('thead tr:first th').slice(0, 3), lefts = [0];
  if(heads.length < 3) return;
  // 세로 스크롤 때 두 번째 머리 줄이 첫 줄 밑에 붙어 있게
  var r1 = $t.find('thead tr:first')[0]; $t.find('thead tr:eq(1) th').css('top', r1 ? r1.getBoundingClientRect().height + 'px' : 0);
  heads.each(function(i){ if(i < 2) lefts.push(lefts[i] + this.getBoundingClientRect().width); });
  function stick($cells){ $cells.each(function(i){ $(this).addClass('bwStick' + (i === 2 ? ' bwStickEnd' : '')).css('left', lefts[i] + 'px'); }); }
  stick(heads);
  $t.find('tbody tr').each(function(){
    var $f = $(this).children('td').first();
    if($f.attr('colspan') === '3') $f.addClass('bwStick bwStickEnd').css('left', '0px');   // TOTAL
    else stick($(this).children('td').slice(0, 3));
  });
}

// ── 통합 결재(Approval 카드)에 내놓는 변경 — 열린 초안마다 한 줄 ──
function bwChanged(k){
  var d = BW_DRAFT[k], n = 0;
  BW_ING.forEach(function(ing){ var a = ing.cb[k] || {val:null}, l = d.lines[ing.cid] || {val:null}; if(l.val !== a.val || (l.val != null && l.type !== a.type)) n++; });
  return n;
}
// Approve & Activate — 초안 값이 이 플랜트의 Applicable Active CBOM 이 되고 버전이 올라감
function bwActivate(k){
  var c = bwCtx(k), d = BW_DRAFT[k];
  BW_ING.forEach(function(ing){ var l = d.lines[ing.cid]; ing.cb[k] = l ? {val:l.val, type:l.type} : {val:null, type:''}; });
  c.ver = d.ver; if(d.code){ c.cbom = d.code; c.noActive = false; c.isNew = false; }
  delete BW_DRAFT[k]; BW_SEL.cb[k] = true; if(BW_SELD === k) BW_SELD = null;
}
// CBOM 이 실제로 개정되나 — 새 CBOM 이거나 Working Draft 수량 · 유형이 Active 와 다를 때.
//   Start Update 로 열기만 하고 안 바꾼 초안은 버전도 안 올리고 요청에도 안 들어감 (Input 은 이때 Create Update)
function bwRev(k){ var d = BW_DRAFT[k], c = bwCtx(k); return !!d && !!c && (!!c.noActive || bwChanged(k) > 0); }
function bwApItems(){
  return BW_CTX.filter(function(c){ return bwRev(c.key); }).map(function(c){
    var k = c.key, d = BW_DRAFT[k], n = bwChanged(k);
    var cnt = Object.keys(d.lines).filter(function(cid){ return d.lines[cid].val != null; }).length;
    return {key:k, card:'pjContCard_2', cardLbl:'BOM Workspace', target:c.plant+' · '+(d.code || c.cbom),
            change:c.noActive ? 'New '+d.ver+' · '+cnt+' ingredient'+(cnt === 1 ? '' : 's')+(c.isNew ? ' · '+bwScopeTxt(c) : '')
                  : c.ver+' → '+d.ver+' · '+(n ? n+' ingredient'+(n > 1 ? 's' : '')+' changed' : 'no effective change'),
            nochg:!c.noActive && !n, noChgLbl:bwDraftId(k),
            issues:bwCheck(k), fail:function(){ d.status = 'VALIDATION_FAILED'; }, commit:function(){ bwActivate(k); }, done:bwDraftId(k)+' activated'};
  });
}

// ── 검사 (참조 bomwDraftValidate) — Submit · Recall · Return · Approve 는 통합 결재(apAct) ──
function bwDirty(k){ var d = BW_DRAFT[k]; if(d.status !== 'RETURNED') d.status = 'DRAFT'; apDirty(); }
function bwCheck(k){
  var d = BW_DRAFT[k], tot = 0, any = false, issues = [];
  Object.keys(d.lines).forEach(function(cid){
    var r = d.lines[cid]; if(r.val == null) return;
    any = true;
    if(!r.type) issues.push('Ingredient Type missing ('+cid+')');
    else if(BW_CONTRIB.indexOf(r.type) > -1) tot += r.val;
    if((r.type === 'Alt Ingredient' || r.type === 'Recycle') && r.val > 0 && r.action !== 'EXCLUDE') issues.push(r.type+' must be 0 ('+cid+')');
  });
  if(!any) issues.push('Draft has no ingredients');
  // Change Validation (수정 요청 ⑥) — Revision 이 Active 와 실제로 다른 게 없으면 새 버전을 만들지 않음
  else if(!bwCtx(k).noActive && !bwChanged(k)) issues.push('No effective change vs '+bwCtx(k).cbom+' '+bwCtx(k).ver+' — no new version needed');
  // Tolling 새 조성 = 부분 CBOM: 아는 합계 0% 초과 · 100% 이하 (참조 bomwDraftCheck 문구 그대로)
  else if(bwTolling()){
    if(tot <= 0.01) issues.push('Partial Tolling CBOM known total = 0% (must be > 0%)');
    else if(tot > 100.01) issues.push('Partial Tolling CBOM known total = '+tot.toFixed(4)+'% (must be ≤ 100%)');
  }
  else if(Math.abs(tot - 100) > 0.01) issues.push('Contributor Total = '+tot.toFixed(4)+'% (must = 100%)');
  return issues;
}
// 새 조성 Tolling 시나리오인지 (js/composition_pop_new.js 의 CMP_ACTIVE)
function bwTolling(){ return !!(window.CMP_ACTIVE && window.CMP_ACTIVE.mode === 'TOLLING'); }
// 개정 취소 — 확인 없이 바로 초안만 지우고 토스트 (참조엔 없는 기능, hoo 요청 2026-11-30). Active CBOM 은 그대로, In Review 는 Recall 먼저
function bwCancelRev(k, quiet){
  var c = bwCtx(k), d = BW_DRAFT[k], id = bwDraftId(k);
  delete BW_DRAFT[k]; if(BW_SELD === k) BW_SELD = null;
  if(c.isNew){   // 마법사로 만든 새 CBOM — Active 가 없으니 CBOM 자체가 없어짐
    BW_CTX = BW_CTX.filter(function(x){ return x.key !== k; });
    BW_ING.forEach(function(ing){ delete ing.cb[k]; });
    if(!quiet) tlToast({html:'New CBOM '+id+' discarded', type:'info'});
  } else if(!quiet) tlToast({html:id+' discarded — '+c.cbom+' '+c.ver+' stays Active', type:'info'});
  if(quiet) return;
  // 남은 변경이 없으면 수정 모드도 끝 — Edit 칩이 사라지고 CBOM 마다 Start Update 로 돌아감 (hoo 2026-12-14)
  if(cmpReqOn(k) && !apItems().length) CMP_REQ.key = null;
  bwRender();
}

// ── + New CBOM 마법사 (수정 요청 3장 · ①⑦) — 1 Applicability → 2 Creation Basis → 3 Validate → 4 Create ──
//   새 CBOM = 새 ID + v1 Draft (Revision 아님). 같은 정확한 Applicability Key 에 Active CBOM 이 있으면 막고 Start Update 로 안내
var BN = {};
var BN_STEPS = ['Where does it apply?', 'What should it copy?', 'Validate', 'Create'];
var BN_SCOPES = [
  ['PLANT_DEFAULT', 'Plant Default', 'Default composition of the plant'],
  ['MATERIAL_OVERRIDE', 'Material Override', 'Only this material (SKU) differs within the plant'],
  ['BOM_VARIANT_OVERRIDE', 'BOM Variant Override', 'Applies to one MFG BOM Variant only']
];
var BN_BASIS = [
  ['applicable', 'Applicable Active CBOM', 'Copy the CBOM that applies to this context today'],
  ['other', 'Another Plant / CBOM', 'Copy an existing Active CBOM from any plant'],
  ['mfg', 'Manufacturing BOM', 'Start from the MFG BOM quantities']
];
function bnOpen(){
  if(cmpReq() || apLocked()) return;   // 요청은 한 번에 하나만 — 새 CBOM 이 곧 새 요청의 대상
  BN = {step:1, scope:'PLANT_DEFAULT', plant:BW_TARGET || 'LV01', vid:'', basis:'applicable', src:''};
  bnRender(); $('#bwNewModal').modal('open');
}
function bnPlant(){ return bwPlant(BN.plant); }
function bnVar(){ var p = bnPlant(); return BN.scope === 'BOM_VARIANT_OVERRIDE' ? (p.vars.find(function(v){ return v.vid === BN.vid; }) || p.vars[0]) : p.vars[0]; }
function bnSkey(){ return BN.scope === 'MATERIAL_OVERRIDE' ? bnPlant().mat : (BN.scope === 'BOM_VARIANT_OVERRIDE' ? bnVar().vid : undefined); }
function bnScopeCtx(){ return {scope:BN.scope, skey:bnSkey()}; }
// 같은 정확한 Key(플랜트 + Scope + Material/Variant)의 CBOM — Active 든 열린 새 CBOM 이든 있으면 충돌
function bnConflict(){ var sk = bnSkey(); return BW_CTX.find(function(c){ return c.plant === BN.plant && c.scope === BN.scope && c.skey === sk; }); }
function bnSource(){
  if(BN.basis === 'mfg') return {lbl:'MFG BOM '+bnVar().bom+' '+bnVar().pv};
  var c = BN.basis === 'other' ? bwCtx(BN.src) : bwResolve(bnPlant(), bnVar());
  return c ? {ctx:c, lbl:c.cbom+' '+c.ver} : null;
}
function bnNextId(){
  var used = BW_CTX.filter(function(c){ return c.plant === BN.plant; }).map(function(c){ return parseInt(c.cbom.slice(-3), 10); });
  var n = 1; while(used.indexOf(n) > -1) n++;
  return {key:BN.plant+'_'+('00'+n).slice(-3), code:'CB-E14P60K-'+BN.plant+'-'+('00'+n).slice(-3)};
}
function bnScopeTxt(){ return bwScopeTxt(bnScopeCtx()); }
function bnRow(lbl, val){ return '<div class="row"><div class="col s4 ar pl0">'+lbl+'</div><div class="col s8 val">'+val+'</div></div>'; }
function bnPick(k, on, lbl, desc, off){
  return '<div class="cmpCard ccPick bnPick'+(on ? ' ing' : '')+(off ? ' bnOff' : '')+'" data-v="'+k+'"'+(off ? ' data-tip="'+off+'"' : '')+'>'
       +   '<div class="cmpCardTop"><span class="cmpCardName">'+lbl+'</span><i class="material-icons ccPickOk">check_circle</i></div>'
       +   '<div class="ccPickDesc">'+desc+'</div></div>';
}
function bnSteps(){
  return '<div class="cmpProg mb20">' + BN_STEPS.map(function(t, i){
    var n = i + 1, done = n < BN.step, cur = n === BN.step;
    return (i > 0 ? '<span class="ln'+(n <= BN.step ? ' done' : '')+'"></span>' : '')
         + '<span class="st off'+(done ? ' done' : (cur ? ' ing cur' : ''))+'"><i class="material-icons">'+(done ? 'check_circle' : (cur ? 'play_circle_outline' : 'radio_button_unchecked'))+'</i>'+n+'. '+t+'</span>';
  }).join('') + '</div>';
}
// 미리보기 — CI → 플랜트 → Applicability 칩 한 줄
function bnTrail(){ return '<span class="roundBox bdGray">CI E14P60K</span><i class="material-icons bnArr">arrow_forward</i><span class="roundBox bdGray">'+BN.plant+'</span><i class="material-icons bnArr">arrow_forward</i>'+bwScopeChip(bnScopeCtx()); }
function bnRender(){
  var body = document.getElementById('bnBody'), animate = $('#bwNewModal').hasClass('open') && BN._shown !== BN.step;
  var from = body.getBoundingClientRect().height;
  BN._shown = BN.step;
  var p = bnPlant(), h = bnSteps();
  if(BN.step === 1){
    var plantSel = '<select class="browser-default ccSel" id="bnPlant">'+BW_PLANTS.map(function(x){ return '<option value="'+x.key+'"'+(x.key === BN.plant ? ' selected' : '')+'>'+x.key+' · '+x.name+'</option>'; }).join('')+'</select>';
    var key = BN.scope === 'MATERIAL_OVERRIDE' ? bnRow('Material', '<span class="fontM">'+p.mat+'</span>')
            : BN.scope === 'BOM_VARIANT_OVERRIDE' ? bnRow('MFG BOM Variant', '<select class="browser-default ccSel" id="bnVar">'+p.vars.map(function(v){ return '<option value="'+v.vid+'"'+(v.vid === bnVar().vid ? ' selected' : '')+'>'+v.bom+' '+v.pv+'</option>'; }).join('')+'</select>')
            : '';
    h += '<div class="cmpGrid ccGrid bnGrid3">' + BN_SCOPES.map(function(s){ return bnPick(s[0], BN.scope === s[0], s[1], s[2]); }).join('') + '</div>'
       + '<div class="inputArea mt20">' + bnRow('Plant', plantSel) + key
       + bnRow('Applicability', '<div class="fLine vCenter bnTrail">'+bnTrail()+'</div>') + '</div>';
  } else if(BN.step === 2){
    var ap = bwResolve(p, bnVar());
    var others = BW_CTX.filter(function(c){ return !c.noActive && (!ap || c.key !== ap.key); });
    if(BN.basis === 'other' && !BN.src) BN.src = (others[0] || {}).key || '';
    var src = bnSource();
    h += '<div class="cmpGrid ccGrid bnGrid3">'
       + bnPick('applicable', BN.basis === 'applicable', BN_BASIS[0][1], BN_BASIS[0][2], ap ? '' : 'No Active CBOM applies to this context')
       + bnPick('other', BN.basis === 'other', BN_BASIS[1][1], BN_BASIS[1][2])
       + bnPick('mfg', BN.basis === 'mfg', BN_BASIS[2][1], BN_BASIS[2][2]) + '</div>'
       + '<div class="inputArea mt20">'
       + (BN.basis === 'other' ? bnRow('Source CBOM', '<select class="browser-default ccSel" id="bnSrc">'+others.map(function(c){ return '<option value="'+c.key+'"'+(c.key === BN.src ? ' selected' : '')+'>'+c.plant+' · '+c.cbom+' '+c.ver+' · '+bwScopeTxt(c)+'</option>'; }).join('')+'</select>')
                                : bnRow('Source', '<span class="fontM">'+(src ? src.lbl : '—')+'</span>'+(src && src.ctx ? bwScopeChip(src.ctx, 'ml10') : '')))
       + bnRow('New CBOM', '<div class="fLine vCenter bnTrail">'+bnTrail()+'</div>')
       + '</div>';
  } else if(BN.step === 3){
    var cf = bnConflict();
    h += (cf
         ? '<div class="bnVal bnBad"><i class="material-icons">block</i><div><div class="fontM">'+(cf.noActive ? 'A new CBOM draft' : 'An Active CBOM')+' already uses this exact Applicability Key</div><div class="font13 mt5">'+cf.cbom+(cf.noActive ? ' '+BW_DRAFT[cf.key].ver+' DRAFT' : ' '+cf.ver)+' · '+bwScopeTxt(cf)
           // 상황에 맞는 다음 행동 — 새 CBOM 초안이 이미 있음 / 개정 초안이 이미 열려 있음 / 개정을 새로 만들면 됨
           + (cf.noActive ? ' — edit that draft in the Working Draft column'
              : BW_DRAFT[cf.key] ? ' — its revision '+BW_DRAFT[cf.key].ver+' is already open, edit it in the Working Draft column'
              : ' — change it with Start Update instead of a new CBOM')+'</div></div></div>'
         : '<div class="bnVal bnOk"><i class="material-icons">check_circle</i><div><div class="fontM">No conflict found</div><div class="font13 mt5">No Active CBOM uses this exact Applicability Key — a new CBOM can be created</div></div></div>')
       + '<div class="inputArea mt20">'
       + bnRow('Compliance Item', 'E14P60K') + bnRow('Plant', BN.plant)
       + bnRow('Scope Type', BW_SCOPE_LBL[BN.scope])
       + bnRow('Material / BOM Variant', BN.scope === 'MATERIAL_OVERRIDE' ? p.mat : (BN.scope === 'BOM_VARIANT_OVERRIDE' ? bnVar().bom+' '+bnVar().pv : '—'))
       + '</div>';
  } else {
    var id = bnNextId();
    h += '<div class="inputArea">'
       + bnRow('CBOM ID', '<span class="fontM">'+id.code+'</span>')
       + bnRow('Version · Status', 'v1<span class="roundBox bdBlue ml10">DRAFT</span>')
       + bnRow('Applicability', '<div class="fLine vCenter bnTrail">'+bnTrail()+'</div>')
       + bnRow('Creation Basis', bnSource().lbl)
       + '</div>';
  }
  $('#bnBody').html(h).scrollTop(0);
  if(animate){ bnMorph(body, from); $(body).children().not('.cmpProg').addClass('ccFadeIn'); }
  bnFoot();
}
function bnFoot(){
  var f = '';
  if(BN.step > 1) f += '<a href="javascript:;" class="waves-effect hBtn hGrey jsBnBack"><i class="material-icons left">arrow_back</i><span class="label">Back</span></a>';
  if(BN.step === 3 && bnConflict() && !bnConflict().noActive && !BW_DRAFT[bnConflict().key])
    f += '<a href="javascript:;" class="waves-effect waves-light hBtn hGreen ml10 jsBnRev"><i class="material-icons left">add</i><span class="label">Start Update</span></a>';
  if(BN.step < 4){
    var off = (BN.step === 2 && !bnSource()) || (BN.step === 3 && !!bnConflict());
    f += '<a href="javascript:;" class="waves-effect waves-light hBtn hViva ml10 jsBnNext'+(off ? ' disabled' : '')+'"><span class="label ml10 mr5">Next</span><i class="material-icons mr0">arrow_forward</i></a>';
  } else f += '<a href="javascript:;" class="waves-effect waves-light hBtn hBlue ml10 jsBnCreate"><i class="material-icons left">add</i><span class="label">Create CBOM</span></a>';
  $('#bnFoot').html(f);
}
var BN_MORPH_MS = 300;
function bnMorph(body, from){   // 단계 사이 높이 — 지난 높이에서 이어서 (Start New 마법사 wzMorph 와 같은 모션)
  clearTimeout(body._bnT);
  $(body).css({transition:'none', height:''});
  var to = body.getBoundingClientRect().height;
  if(Math.abs(to - from) < 2){ $(body).removeClass('ccMorph'); return; }
  $(body).addClass('ccMorph').css({transition:'none', height:from+'px'});
  body.offsetHeight;
  $(body).css({transition:'height '+BN_MORPH_MS+'ms cubic-bezier(.2,.8,.2,1)', height:to+'px'});
  body._bnT = setTimeout(function(){ $(body).removeClass('ccMorph').css({transition:'', height:''}); }, BN_MORPH_MS + 20);
}
function bnCreate(){
  var id = bnNextId(), src = bnSource(), lines = {};
  BW_ING.forEach(function(ing){
    if(BN.basis === 'mfg'){ var m = ing.mfg[BN.plant]; if(m != null) lines[ing.cid] = {val:m, type:ing.type}; }
    else { var a = ing.cb[src.ctx.key]; if(a && a.val != null) lines[ing.cid] = {val:a.val, type:a.type}; }
  });
  var c = bwLink({key:id.key, plant:BN.plant, cbom:id.code, ver:'—', scope:BN.scope, skey:bnSkey(), noActive:true, isNew:true});
  // 플랜트 안 순서 = Plant Default → Material Override → BOM Variant Override
  var ord = {PLANT_DEFAULT:0, MATERIAL_OVERRIDE:1, BOM_VARIANT_OVERRIDE:2};
  var at = BW_CTX.length; BW_CTX.forEach(function(x, i){ if(x.plant === c.plant && ord[x.scope] <= ord[c.scope]) at = i + 1; });
  if(!BW_CTX.some(function(x){ return x.plant === c.plant; })) at = BW_CTX.length;
  BW_CTX.splice(at, 0, c);
  BW_ING.forEach(function(ing){ ing.cb[c.key] = {val:null, type:''}; });
  BW_DRAFT[c.key] = {ver:'v1', code:id.code, status:'DRAFT', dirty:true, savedAt:bwNow(), issues:[], lines:lines, basis:BN.basis === 'mfg' ? 'MFG' : src.lbl, srcKey:BN.basis === 'mfg' ? '' : src.ctx.key};
  BW_SELD = c.key; BW_TARGET = c.plant; CMP_REQ.key = c.key; apDirty();
  if(typeof inFocus === 'function') inFocus(c.key);   // Input v1 초안이 같이 생김(inSync) — Input 카드도 이 맥락으로
  $('#bwNewModal').modal('close');
  tlToast({html:'New CBOM '+id.code+' v1 created as a Draft · '+c.plant+' · '+bwScopeTxt(c)+' — Input Composition v1 Draft created with it', type:'ok'});
  bwRender();
}

// 코멘트 묻기 모달 (필수 입력)
function bwAsk(title, label, okLbl, done){
  $('#bwAskTit').text(title); $('#bwAskLbl').text(label); $('#bwAskOk .label').text(okLbl);
  $('#bwAskTxt').val(''); $('#bwAskModal').data('done', done).modal('open');
  setTimeout(function(){ $('#bwAskTxt').focus(); }, 250);
}

// ── Add Ingredient — Material Search (참조 openMatSearch / cbomAddMaterial) ──
//   MFG BOM 에 없는 성분을 초안에 추가. 사유 필수. 추가한 줄 = action 'ADD'
var BW_ADD = {sel:null};
function bwEditable(){ return BW_CTX.map(function(c){ return c.key; }).filter(function(k){ return BW_DRAFT[k] && !bwLocked(BW_DRAFT[k]); }); }
// 표 위 Add Ingredient 는 Creation Basis = Manual 인 초안에서만 (참조의 옛 Edit 화면 출신 — v12 기준 표에는 없음, hoo 2026-11-30).
//   지금은 Manual 초안을 만드는 New Composition BOM 마법사가 미뤄져 있어 버튼이 안 보임. 마법사 때 draft.basis = 'MANUAL' 로 연결.
function bwRenderAddBtn(){ $('#bwAddRow').toggle(bwEditable().some(function(k){ return BW_DRAFT[k].basis === 'MANUAL'; })); }
function bwAddOpen(){
  var ks = bwEditable().filter(function(k){ return BW_DRAFT[k].basis === 'MANUAL'; }); if(!ks.length) return;
  BW_ADD.sel = null;
  $('#bwAddQ').val(''); $('#bwAddForm').hide(); $('#bwAddPct').val('2.0'); $('#bwAddReason').val('');
  $('#bwAddType').html('<option value="">— Select —</option>' + BW_TYPES.map(function(t){ return '<option>'+t+'</option>'; }).join(''));
  $('#bwAddTarget').html(ks.map(function(k){ return '<option value="'+k+'"'+(k === BW_SELD ? ' selected' : '')+'>'+bwDraftId(k)+'</option>'; }).join(''));
  bwAddList('');
  $('#bwAddModal').modal('open');
}
function bwAddList(q){
  q = (q || '').toLowerCase();
  var rows = BW_MAT_MASTER.filter(function(m){ return !q || (m.matId+' '+m.desc).toLowerCase().indexOf(q) > -1; }).map(function(m){
    var child = m.internal ? (m.childCbOk ? '<span class="roundBox bdGreen">Active</span>' : '<span class="roundBox bdOrange">Missing</span>') : '<span class="grey-text">N/A</span>';
    var on = BW_ADD.sel === m.matId;
    return '<tr class="cPointer jsBwAddPick'+(on ? ' active' : '')+'" data-id="'+m.matId+'">'
         + '<td class="ac"><label class="chkCenter"><input class="with-gap" name="bwAddSel" type="radio"'+(on ? ' checked' : '')+'/><span></span></label></td>'
         + '<td class="al fontM">'+m.matId+'</td><td class="al">'+m.desc+'</td><td class="ac">'+m.mtype+'</td><td class="al">'+(m.internal ? 'Internal' : 'Purchased')+'</td><td class="al">'+(m.ci || '<span class="roundBox bdRed">Missing</span>')+'</td><td class="ac">'+child+'</td></tr>';
  }).join('');
  $('#bwAddTbody').html(rows || '<tr><td colspan="7" class="ac grey-text">No matching Material</td></tr>');
}
function bwAddPick(id){
  id = String(id);   // jQuery .data() 가 숫자 코드를 숫자로 바꿈
  var m = BW_MAT_MASTER.find(function(x){ return x.matId === id; });
  BW_ADD.sel = id;
  $('#bwAddSel').text('['+m.matId+'] '+m.desc+(m.internal ? (m.childCbOk ? ' · Internal (Child CB Active)' : ' · Internal (Child CB MISSING)') : ' · Purchased'));
  $('#bwAddForm').show();
  bwAddList($('#bwAddQ').val());
}
function bwAddDo(){
  if(!BW_ADD.sel){ tlToast({html:'Select a Material first', type:'warn'}); return; }
  var m = BW_MAT_MASTER.find(function(x){ return x.matId === BW_ADD.sel; }), k = $('#bwAddTarget').val(), d = BW_DRAFT[k];
  var raw = $('#bwAddPct').val().replace(/[^0-9.\-]/g, ''), pct = parseFloat(raw), ty = $('#bwAddType').val(), rs = $.trim($('#bwAddReason').val());
  if(raw === '' || isNaN(pct)){ tlToast({html:'Enter the Proposed CB %', type:'warn'}); return; }
  if(!rs){ tlToast({html:'Add Reason is required', type:'warn'}); return; }
  if(d.lines[m.matId]){ tlToast({html:m.matId+' is already in '+bwDraftId(k), type:'warn'}); return; }
  if(!bwIng(m.matId)){
    var cb = {}; BW_CTX.forEach(function(c){ cb[c.key] = {val:null, type:''}; });
    BW_ING.push({comp:m.ci ? 'CMP-'+m.matId : '—', cid:m.matId, name:m.desc, type:ty || '—', mfg:{LV01:null, WTFD:null, TG01:null}, cb:cb, added:true});
  }
  d.lines[m.matId] = {val:pct, type:ty, action:'ADD', reason:rs};
  bwDirty(k); BW_SELD = k;
  $('#bwAddModal').modal('close');
  tlToast({html:m.matId+' '+m.desc+' added to '+bwDraftId(k), type:'ok'});
  bwRender();
}
// 어디에도 안 쓰이는 추가 성분 행 정리 (초안 취소 · 줄 삭제 뒤)
function bwPruneAdded(){
  BW_ING = BW_ING.filter(function(ing){
    if(!ing.added) return true;
    var used = Object.keys(BW_DRAFT).some(function(k){ return BW_DRAFT[k].lines[ing.cid]; });
    var active = BW_CTX.some(function(c){ return ing.cb[c.key] && ing.cb[c.key].val != null; });
    return used || active;
  });
}

// ── 원료 조성 정보 (Composition ID 링크) — MERP 에서 받은 원료 마스터 · 조성을 읽기 전용 모달로 ──
//   실제 개발: MERP 인터페이스로 받아 이 모달에 채움. 지금 항목 · 값은 임시(hoo "내용은 적당히") — 성분은 Input 카드의 IN_SUBS 와 같은 값
var BW_ING_MERP = {
  '005786':  {mtype:'ROH · Purchased', supplier:'Dow Silicones',       ver:'v3', st:'Released', sync:'2026-04-28 09:14'},
  'SUB-D5':  {mtype:'ROH · Purchased', supplier:'Wacker Chemie',       ver:'v2', st:'Released', sync:'2026-04-28 09:14'},
  '079840':  {mtype:'ROH · Purchased', supplier:'Evonik',              ver:'v1', st:'Released', sync:'2026-03-02 11:40'},
  '006532':  {mtype:'HALB · Internal', supplier:'— (internal)',        ver:'v4', st:'Released', sync:'2026-04-28 09:14'},
  '005816':  {mtype:'ROH · Purchased', supplier:'Gelest',              ver:'v2', st:'Released', sync:'2026-02-11 08:05'},
  '079974':  {mtype:'HALB · Internal', supplier:'— (internal)',        ver:'v5', st:'Released', sync:'2026-04-28 09:14'},
  '091650':  {mtype:'ROH · Purchased', supplier:'Momentive Japan',     ver:'v1', st:'Released', sync:'2026-01-19 15:22'},
  'ADD-SA2': {mtype:'ROH · Purchased', supplier:'Shin-Etsu',           ver:'v1', st:'In Review', sync:'2026-05-07 10:31'}
};
function bwIngOpen(cid){
  var ing = bwIng(cid), m = BW_ING_MERP[cid] || {mtype:'—', supplier:'—', ver:'—', st:'—', sync:'—'};
  var subs = (typeof IN_SUBS !== 'undefined' && IN_SUBS[cid]) || [];
  $('#bwIngTit').text(ing.comp);
  $('#bwIngMat').text(cid+' · '+ing.name);
  $('#bwIngType').text(m.mtype); $('#bwIngSup').text(m.supplier);
  $('#bwIngVer').html('<span>'+m.ver+'</span><span class="roundBox '+(m.st === 'Released' ? 'bdGreen' : 'bdBlue')+' ml10">'+m.st+'</span>');
  $('#bwIngSync').text(m.sync);
  var tf = 0, tu = 0;
  $('#bwIngSubs').html(subs.length ? subs.map(function(x){
    var f = x.frac * 100, u = (x.uf != null ? x.uf : x.frac) * 100; tf += f; tu += u;
    return '<tr><td class="al nowrap"><span class="fontM">'+x.name+'</span>'+(x.svhc ? '<span class="roundBox bdRed ml5">SVHC</span>' : '')+'<div class="font13 grey-text">'+x.cas+' · '+x.ec+'</div></td>'
         + '<td class="ar">'+f.toFixed(2)+'</td><td class="ar">'+u.toFixed(2)+'</td><td class="al">'+(x.rr ? x.rr.charAt(0)+x.rr.slice(1).toLowerCase() : '—')+'</td></tr>';
  }).join('') + '<tr class="fontB"><td class="al fontB">TOTAL</td><td class="ar fontB">'+tf.toFixed(2)+'</td><td class="ar fontB">'+tu.toFixed(2)+'</td><td></td></tr>'
                           : '<tr><td colspan="4" class="ac grey-text">No substance composition received from MERP</td></tr>');
  $('#bwIngUse').html(BW_CTX.filter(function(c){ return !c.noActive; }).map(function(c){   // Active CBOM 마다 한 줄 (같은 플랜트 여러 개면 CBOM 번호로 구분)
    var mf = ing.mfg[c.plant], cb = ing.cb[c.key] || {};
    return '<tr><td class="al">'+c.plant+(c.key !== c.plant ? '<span class="font13 grey-text ml5">'+c.cbom.slice(-3)+'</span>' : '')+'</td><td class="ar">'+(mf == null ? '—' : mf.toFixed(4))+'</td><td class="ar">'+(cb.val == null ? '—' : cb.val.toFixed(4))+'</td><td class="al">'+(cb.val == null ? '—' : cb.type)+'</td></tr>';
  }).join(''));
  $('#bwIngModal').modal('open');
}

function bwRender(){ cmpVerSync(); bwPruneAdded(); bwRenderSel(); bwRenderAddBtn(); bwRenderMx(); if(typeof inRender === 'function') inRender(); else apRender(); }   // CBOM 이 바뀌면 Input 도 다시 (Input 이 끝에 통합 결재를 다시 그림)

$(function(){
  bwRender();
  $(window).on('resize', bwStick);
  // 스크롤해서 뒤 열이 고정 열 밑으로 들어가면 고정 열 오른쪽에 옅은 그림자
  $('#bwMx').parent().on('scroll', function(){ $(this).toggleClass('bwScrolled', this.scrollLeft > 0); });
  $('#bwSelBody').on('change', '.jsBwVar', function(){ BW_SEL.vars[$(this).data('id')] = this.checked; cmpAnimTable('#bwMx', bwRenderMx); });
  $('#bwSelBody').on('change', '.jsBwCbom', function(){ BW_SEL.cb[$(this).data('ctx')] = this.checked; cmpAnimTable('#bwMx', bwRenderMx); });
  // + New CBOM 마법사
  $('#bwNewBtn').on('click', bnOpen);
  $('#bnBody').on('click', '.bnPick:not(.bnOff)', function(){
    var v = $(this).data('v');
    if(BN.step === 1){ BN.scope = v; if(v === 'BOM_VARIANT_OVERRIDE' && !BN.vid) BN.vid = (bnPlant().vars[1] || bnPlant().vars[0]).vid; }
    else BN.basis = v;
    BN._shown = null; bnRender(); BN._shown = BN.step;
  });
  $('#bnBody').on('change', '#bnPlant', function(){ BN.plant = this.value; BN.vid = ''; if(BN.scope === 'BOM_VARIANT_OVERRIDE') BN.vid = (bnPlant().vars[1] || bnPlant().vars[0]).vid; bnRender(); });
  $('#bnBody').on('change', '#bnVar', function(){ BN.vid = this.value; bnRender(); });
  $('#bnBody').on('change', '#bnSrc', function(){ BN.src = this.value; bnRender(); });
  $('#bnFoot').on('click', '.jsBnBack', function(){ BN.step--; bnRender(); });
  $('#bnFoot').on('click', '.jsBnNext', function(){
    if(BN.step === 1 && BN.basis === 'applicable' && !bwResolve(bnPlant(), bnVar())) BN.basis = 'mfg';
    BN.step++; bnRender();
  });
  $('#bnFoot').on('click', '.jsBnCreate', bnCreate);
  $('#bnFoot').on('click', '.jsBnRev', function(){   // 충돌 — 같은 Key 의 Active CBOM 을 Start Update 로
    var k = bnConflict().key; $('#bwNewModal').modal('close'); bwStart(k);
  });
  if(window.glassTrack){
    $('#bnBody').on('mousemove', '.bnPick', glassTrack);
    $('#bnBody').on('mouseleave', '.bnPick', function(){ if(typeof glassClear === 'function') glassClear(this); });
  }
  $('#bwAddBtn').on('click', bwAddOpen);
  $('#bwAddQ').on('input', function(){ bwAddList($(this).val()); });
  $('#bwAddTbody').on('click', '.jsBwAddPick', function(){ bwAddPick($(this).data('id')); });
  $('#bwAddOk').on('click', bwAddDo);
  // 요청 대상 CBOM 고르기 · 풀기
  $('#bwSelBody').on('click', '.jsBwReq', function(){ bwStart($(this).data('ctx')); });
  // 변경이 있으면 한 번 더 눌러야 버림 (버튼이 'Discard All Changes' 로 바뀌고 3초 뒤 돌아옴)
  $('#bwSelBody').on('click', '.jsBwReqEnd', function(){
    var k = cmpReq(), $b = $(this); if(!k || apLocked()) return;
    if(apItems().length && !$b.hasClass('jsArmed')){
      $b.addClass('jsArmed hViva').removeClass('hGrey').find('i').text('delete'); $b.contents().last()[0].textContent = 'Discard All Changes';
      setTimeout(function(){ if($b.hasClass('jsArmed')) bwRenderSel(); }, 3000);
      return;
    }
    var l = cmpReqLbl();
    if(typeof IN !== 'undefined') inDiscard(k, true);
    if(typeof IT !== 'undefined'){ delete IT.upd[k]; delete IT.basis[k]; IT.attrUpd = {}; if(IT.ta[k]) IT.ta[k].upd = null; }
    if(typeof MN !== 'undefined' && MN.upd){ MN.upd = null; MN.updBasis = ''; MN.updSrc = null; }
    if(typeof PR !== 'undefined') PR.upd = null;
    if(BW_DRAFT[k]) bwCancelRev(k, true);
    CMP_REQ.key = null;
    tlToast({html:l+' update cancelled — every card is back in view mode', type:'info'});
    bwRender();
  });
  // Working Draft 셀 편집 — 값은 입력 끝날 때(change) 반영, 빈 값 = 이 초안에서 뺌
  $('#bwMx').on('change', '.jsBwVal', function(){
    var k = $(this).closest('td').data('ctx'), cid = $(this).closest('tr').data('cid'), d = BW_DRAFT[k];
    var raw = $(this).val().replace(/[^0-9.\-]/g, ''), v = raw === '' ? null : parseFloat(raw);
    if(raw !== '' && isNaN(v)){ $(this).val(bwNum((d.lines[cid] || {}).val)); return; }
    if(v == null) delete d.lines[cid];
    else { if(!d.lines[cid]) d.lines[cid] = {val:v, type:bwIng(cid).type}; d.lines[cid].val = v; }
    bwDirty(k); bwRender();
  });
  $('#bwMx').on('change', '.jsBwType', function(){
    var k = $(this).closest('td').data('ctx'), cid = $(this).closest('tr').data('cid'), d = BW_DRAFT[k];
    if(!d.lines[cid]) d.lines[cid] = {val:null, type:''};
    d.lines[cid].type = $(this).val();
    bwDirty(k); bwRender();
  });
  $('#bwMx').on('click', '.jsBwIng', function(){ bwIngOpen(String($(this).closest('tr').data('cid'))); });
  $('#bwAskOk').on('click', function(){
    var t = $.trim($('#bwAskTxt').val());
    if(!t){ tlToast({html:'Required — please enter a comment', type:'warn'}); return; }
    var done = $('#bwAskModal').data('done');
    $('#bwAskModal').modal('close');
    if(done) done(t);
  });
});

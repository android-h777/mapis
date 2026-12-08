// ── BOM Workspace (참조 v265 pane-BOMW) — Display Selection 으로 고른 BOM 들을 성분 기준 한 표에서 플랜트별로 비교 ──
//   데이터 = 참조 BOMW_CTX · BOMW_ING · CBOM_BASE (E14P60K).
//   체크박스는 보이기만 바꾼다(Draft 를 만들지 않음). 수정은 Working Draft CBOM 열에서만.
//   저장 = 팝업 왼쪽 아래 공통 Save. 결재 = 팝업 맨 아래 통합 Approval 카드(js/composition_pop_appr.js) — 카드별 결재 없음(hoo 2026-11-30).
//   이 카드는 열린 초안을 bwApItems() 로 내놓고, Submit 때 Check Composition(합계 100% · 유형 누락), 마지막 승인 때 bwActivate() 가 불림.

var BW_CTX = [
  {key:'LV01', name:'Leverkusen Factory-DE', mat:'087962', cbom:'CB-E14P60K-LV01-001', ver:'v4', scope:'PLANT_DEFAULT',
   vars:[{vid:'L1', bom:'00078827', pv:'PV0001', role:'PRIMARY'}]},
  {key:'WTFD', name:'Momentive Waterford',   mat:'087962', cbom:'CB-E14P60K-WTFD-001', ver:'v3', scope:'PLANT_DEFAULT',
   vars:[{vid:'W1', bom:'00079676', pv:'PV1',    role:'PRIMARY'}, {vid:'W2', bom:'00079676', pv:'PV2',    role:'OTHER'}]},
  {key:'TG01', name:'Momentive Thailand',    mat:'087962', cbom:'CB-E14P60K-TG01-001', ver:'v2', scope:'PLANT_DEFAULT',
   vars:[{vid:'T1', bom:'00077409', pv:'PV0001', role:'PRIMARY'}, {vid:'T2', bom:'00077409', pv:'PV0002', role:'OTHER'}]}
];

// 성분 행 — type = 원료 기본 유형, mfg = 플랜트별 Manufacturing BOM %, cb = 플랜트별 Applicable Active CBOM {val, type}
//   (참조: 세 플랜트가 같은 canonical CBOM 값으로 시작)
function bwCb(val, type){ return {LV01:{val:val, type:type}, WTFD:{val:val, type:type}, TG01:{val:val, type:type}}; }
var BW_ING = [
  {comp:'CMP-005786',  cid:'005786',  name:'Octamethylcyclotetrasiloxane (D4)',  type:'Reagent',        mfg:{LV01:97.60, WTFD:97.20, TG01:98.00}, cb:bwCb(60.00, 'Reagent')},
  {comp:'CMP-00D5',    cid:'SUB-D5',  name:'Decamethylcyclopentasiloxane (D5)',  type:'Reagent',        mfg:{LV01:0.80,  WTFD:1.20,  TG01:1.00},  cb:bwCb(10.50, 'Reagent')},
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
  {matId:'169541', desc:'MSD Intermediate (internal · no child CB)', mtype:'HALB', internal:true,  childCbOk:false, ci:'E14P60K'}
];

// Ingredient Type 선택지 · CBOM 합계 기여 유형 (참조 cbomTypeLabel · contributesToCbomTotal)
var BW_TYPES   = ['Blend', 'Reagent', 'Process Aid', 'Separates', 'Clean-up', 'Filter Aid', 'Alt Ingredient', 'Recycle', 'Other'];
var BW_CONTRIB = ['Blend', 'Reagent', 'Separates', 'Other'];
var BW_EDITABLE = ['DRAFT', 'VALIDATION_FAILED', 'READY', 'RETURNED'];
var BW_ST_CLS = {DRAFT:'bdGray', VALIDATION_FAILED:'bdRed', READY:'bdBlue', IN_REVIEW:'bdOrange', RETURNED:'bdOrange'};
var BW_USER = 'A. Mueller';

// Working Draft — 플랜트별 열린 초안 1개 (참조 초기값: LV01 에 Revision 초안 v5 가 열려 있음)
var BW_DRAFT = {};
var BW_SELD = null;        // Selected Draft (플랜트 key)
// 이 요청의 대상 플랜트 — Update Request 하나 = 플랜트 하나(hoo 2026-11-30). 개정은 이 플랜트에서만, Input 도 이 플랜트만 편집
var BW_TARGET = 'LV01';
function bwTarget(){ return Object.keys(BW_DRAFT)[0] || BW_TARGET; }
// 요청이 열려 있나 — CBOM 초안이 있거나 대상 플랜트 Input 이 Current 와 다르면
function bwOpen(){ return Object.keys(BW_DRAFT).length > 0 || (typeof inChanged === 'function' && inChanged(BW_TARGET)) || (typeof itOpen === 'function' && IT.ready && itOpen()) || (typeof MN !== 'undefined' && !!MN.upd); }

// 보이기 상태 — 참조 초기값: LV01 표준 BOM + LV01 Applicable Active CBOM.
//   Working Draft 는 체크 대상이 아님 — 열린 초안(=고칠 대상)은 항상 표에 보임 (hoo 결정 2026-11-30, 참조의 Working Draft 체크 행은 뺌)
var BW_SEL = {};
BW_CTX.forEach(function(c){ BW_SEL[c.key] = {vars:{}, cbom:false}; c.vars.forEach(function(v){ BW_SEL[c.key].vars[v.vid] = false; }); });
BW_SEL.LV01.vars.L1 = true; BW_SEL.LV01.cbom = true;

function bwFmt(v){ return v == null ? '—' : v.toFixed(4); }
function bwNum(v){ return v == null ? '' : v.toFixed(4); }
function bwCtx(key){ return BW_CTX.find(function(c){ return c.key === key; }); }
function bwIng(cid){ return BW_ING.find(function(i){ return i.cid === cid; }); }
function bwNow(){ var d = new Date(), p = function(n){ return (n < 10 ? '0' : '') + n; }; return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes()); }
function bwNextVer(v){ return 'v' + (parseInt(v.replace(/\D/g, ''), 10) + 1); }
// 적용 CBOM 찾기 — 우선순위: BOM Variant Override ▸ Material Override ▸ Plant Default (참조 resolveApplicableCbom)
//   Override 가 생기면 vars[i].override / ctx.matOverride = {cbom, ver, scope}. (참조의 CBOM Coverage 표는 hoo 결정으로 뺌 — 이 문구로 대신)
var BW_SCOPE_LBL = {BOM_VARIANT_OVERRIDE:'BOM Variant Override', MATERIAL_OVERRIDE:'Material Override', PLANT_DEFAULT:'Default'};
function bwResolve(c, v){
  if(c.noActive) return null;   // 새 조성(js/composition_pop_new.js) — 대상 CI 에 Active CBOM 없음 (참조: NO ACTIVE CBOM)
  if(v.override) return v.override;
  if(c.matOverride) return c.matOverride;
  return c.cbom ? {cbom:c.cbom, ver:c.ver, scope:c.scope} : null;
}
// 적용 CBOM 은 예외일 때만 표시 — Plant Default 면 아래 Applicable Active CBOM 행과 같으니 숨김 (hoo 결정 2026-11-30)
function bwCover(c, v){
  var r = bwResolve(c, v);
  if(!r) return '<div class="fLine bwRevRow mt5"><span class="roundBox bdRed">No Active CBOM</span></div>';
  if(r.scope === 'PLANT_DEFAULT') return '';
  return '<div class="fLine bwRevRow mt5"><span class="roundBox bdOrange">'+BW_SCOPE_LBL[r.scope]+' · '+r.cbom+' '+r.ver+'</span></div>';
}
// 초안 이름 — 새 조성 초안은 대상 CI 의 새 CBOM 코드(d.code), 그 밖엔 플랜트 CBOM 코드
function bwDraftId(k){ var d = BW_DRAFT[k]; return (d.code || bwCtx(k).cbom)+' '+d.ver; }
function bwLocked(d){ return BW_EDITABLE.indexOf(d.status) < 0; }
// 편집 상태 칩 — BOM · Input 표 머리 공통 (hoo "edit 표현 통일")
function cmpEditChip(locked){ return locked ? '<span class="roundBox bdBlue ml10">In Approval</span>' : '<span class="roundBox bdOrange ml10">Edit</span>'; }

// 초안 만들기 — 현재 Applicable Active CBOM 을 그대로 복사한 Revision
function bwNewDraft(key){
  var c = bwCtx(key), lines = {};
  BW_ING.forEach(function(ing){ var a = ing.cb[key]; if(a && a.val != null) lines[ing.cid] = {val:a.val, type:a.type}; });
  BW_DRAFT[key] = {ver:bwNextVer(c.ver), status:'DRAFT', dirty:false, savedAt:bwNow(), issues:[], lines:lines};
  BW_SELD = key; BW_TARGET = key;
}
bwNewDraft('LV01');

// 표에 나올 열 — 플랜트 순서대로, 플랜트 안에서는 MFG BOM(표준 → 기타) → Applicable Active CBOM → Working Draft CBOM
function bwCols(){
  var cols = [];
  BW_CTX.forEach(function(c){
    c.vars.forEach(function(v){ if(BW_SEL[c.key].vars[v.vid]) cols.push({ctx:c, kind:'MFG', v:v}); });
    if(BW_SEL[c.key].cbom) cols.push({ctx:c, kind:'CBOM'});
    if(BW_DRAFT[c.key]) cols.push({ctx:c, kind:'DRAFT'});
  });
  return cols;
}
function bwCell(ing, col){
  var k = col.ctx.key;
  if(col.kind === 'MFG')  return {val:ing.mfg[k]};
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
  $('#bwSelHead').html('<th class="al">Location / Material</th>' + BW_CTX.map(function(c){
    return '<th class="al">'+c.key+' <span class="font13 grey-text ml5">Mat '+c.mat+'</span></th>';
  }).join(''));
  function row(lbl, fn){ return '<tr><td class="al fontM">'+lbl+'</td>' + BW_CTX.map(function(c){ return '<td class="al">'+fn(c)+'</td>'; }).join('') + '</tr>'; }
  $('#bwSelBody').html(
      row('Standard Manufacturing BOM (Primary Source)', function(c){
        var v = c.vars[0];
        return cb('jsBwVar', c.key, v.vid, BW_SEL[c.key].vars[v.vid], v.bom+' '+v.pv)
             + bwCover(c, v);
      })
    + row('Other Manufacturing BOM Variants', function(c){
        var o = c.vars.filter(function(v){ return v.role === 'OTHER'; });
        if(!o.length) return '<span class="grey-text">—</span>';
        return o.map(function(v){
          return cb('jsBwVar', c.key, v.vid, BW_SEL[c.key].vars[v.vid], v.bom+' '+v.pv)
               + bwCover(c, v);
        }).join('');
      })
    + row('Applicable Active CBOM', function(c){
        // 윗줄 = 체크 + 열린 초안 칩, 아랫줄 = 개정 버튼(Create / Cancel)
        var d = BW_DRAFT[c.key];
        var chip = d ? '<span class="roundBox '+(BW_ST_CLS[d.status] || 'bdGray')+'" data-tip="'+(c.noActive ? 'New Composition BOM draft' : 'Open revision draft')+' — edit it in the Working Draft column">'+d.ver+' '+d.status.replace('_', ' ')+'</span>' : '';
        var tgt = bwTarget(), other = bwOpen() && c.key !== tgt;
        // 새 조성: Active CBOM 이 없어 체크할 것도 개정할 것도 없음 — 초안 칩만
        if(c.noActive) return '<div class="fLine vCenter bwRevRow">'+(chip || '<span class="grey-text">—</span>')+'</div>';
        var btn = d
          ? (bwLocked(d) ? '' : '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall hViva jsBwCancelRev" data-ctx="'+c.key+'"><i class="material-symbols-outlined left">close</i>Cancel Revision</a>')
          : apLocked() || other || Object.keys(BW_DRAFT).length ? ''   // 한 요청 = 한 플랜트 — 열린 요청이 있으면 다른 플랜트는 버튼 없음
          : '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall hGreen jsBwRevise" data-ctx="'+c.key+'"><i class="material-symbols-outlined left">add</i>Create Revision</a>';
        return '<div class="fLine vCenter bwRevRow">'+cb('jsBwCbom', c.key, 'cbom', BW_SEL[c.key].cbom, c.cbom+' '+c.ver)+chip+'</div>'
             + (btn ? '<div class="fLine vCenter mt5">'+btn+'</div>' : '');
      })
  );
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
    if(g && g.ctx === col.ctx) g.n++; else groups.push({ctx:col.ctx, n:1});
    col.gi = groups.length - 1; col.gs = groups[col.gi].n === 1;
  });
  function gc(col){ return col.gs ? ' bwGs' : ''; }   // 공장 구분 — 플랜트 묶음 첫 열 세로선
  var h1 = '<tr><th class="al nowrap" rowspan="2">Composition ID</th><th class="al nowrap" rowspan="2">Ingredient</th><th class="al nowrap" rowspan="2">Ingredient Type</th>'
         + groups.map(function(g){ return '<th class="ac nowrap bwGs" colspan="'+g.n+'">'+g.ctx.key+' · Mat '+g.ctx.mat+'</th>'; }).join('') + '</tr>';
  var h2 = '<tr>' + cols.map(function(col){
    var c = col.ctx;
    if(col.kind === 'CBOM'){
      return '<th class="ar nowrap'+gc(col)+'">Applicable Active CBOM<div class="font13 grey-text">'+c.cbom+' '+c.ver+'</div></th>';
    }
    if(col.kind === 'DRAFT'){
      var d = BW_DRAFT[c.key];
      // 2줄: 제목 / 코드 + 상태 칩(같은 줄)
      return '<th class="ar nowrap'+gc(col)+(bwLocked(d) ? '' : ' bwEditHead')+'">Working Draft CBOM<div class="font13 grey-text fLine vCenter hFlexEnd">'+bwDraftId(c.key)
           + cmpEditChip(bwLocked(d))+'</div></th>';   // 상태 자세한 건 Approval 카드에 — 머리엔 편집 가능 여부만 (hoo)
    }
    var tag = col.v.role === 'PRIMARY' ? '<span class="roundBox bdGreen">Primary Source</span>' : '<span class="roundBox bdGray">Covered by Default</span>';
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
  c.ver = d.ver; if(d.code){ c.cbom = d.code; c.noActive = false; }
  delete BW_DRAFT[k]; BW_SEL[k].cbom = true; if(BW_SELD === k) BW_SELD = null;
}
function bwApItems(){
  return BW_CTX.filter(function(c){ return BW_DRAFT[c.key]; }).map(function(c){
    var k = c.key, d = BW_DRAFT[k], n = bwChanged(k);
    var cnt = Object.keys(d.lines).filter(function(cid){ return d.lines[cid].val != null; }).length;
    return {card:'pjContCard_2', cardLbl:'BOM Workspace', target:k+' · '+(d.code || c.cbom),
            change:c.noActive ? 'New '+d.ver+' · '+cnt+' ingredient'+(cnt === 1 ? '' : 's')
                  : c.ver+' → '+d.ver+' · '+(n ? n+' ingredient'+(n > 1 ? 's' : '')+' changed' : 'no changes yet'),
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
function bwCancelRev(k){
  var c = bwCtx(k), d = BW_DRAFT[k], id = c.cbom+' '+d.ver;
  delete BW_DRAFT[k]; if(BW_SELD === k) BW_SELD = null;
  tlToast({html:id+' discarded — '+c.cbom+' '+c.ver+' stays the Applicable Active CBOM', type:'info'});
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
         + '<td class="al fontM">'+m.matId+'</td><td class="al">'+m.desc+'</td><td class="ac">'+m.mtype+'</td><td class="al">'+(m.internal ? 'Internal' : 'Purchased')+'</td><td class="al">'+m.ci+'</td><td class="ac">'+child+'</td></tr>';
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
    BW_ING.push({comp:'CMP-'+m.matId, cid:m.matId, name:m.desc, type:ty || '—', mfg:{LV01:null, WTFD:null, TG01:null}, cb:cb, added:true});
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
  $('#bwIngUse').html(BW_CTX.map(function(c){
    var mf = ing.mfg[c.key], cb = ing.cb[c.key] || {};
    return '<tr><td class="al">'+c.key+'</td><td class="ar">'+(mf == null ? '—' : mf.toFixed(4))+'</td><td class="ar">'+(cb.val == null ? '—' : cb.val.toFixed(4))+'</td><td class="al">'+(cb.val == null ? '—' : cb.type)+'</td></tr>';
  }).join(''));
  $('#bwIngModal').modal('open');
}

function bwRender(){ bwPruneAdded(); bwRenderSel(); bwRenderAddBtn(); bwRenderMx(); if(typeof inRender === 'function') inRender(); else apRender(); }   // CBOM 이 바뀌면 Input 도 다시 (Input 이 끝에 통합 결재를 다시 그림)

$(function(){
  bwRender();
  $(window).on('resize', bwStick);
  // 스크롤해서 뒤 열이 고정 열 밑으로 들어가면 고정 열 오른쪽에 옅은 그림자
  $('#bwMx').parent().on('scroll', function(){ $(this).toggleClass('bwScrolled', this.scrollLeft > 0); });
  $('#bwSelBody').on('change', '.jsBwVar', function(){ BW_SEL[$(this).data('ctx')].vars[$(this).data('id')] = this.checked; cmpAnimTable('#bwMx', bwRenderMx); });
  $('#bwSelBody').on('change', '.jsBwCbom', function(){ BW_SEL[$(this).data('ctx')].cbom = this.checked; cmpAnimTable('#bwMx', bwRenderMx); });
  $('#bwAddBtn').on('click', bwAddOpen);
  $('#bwAddQ').on('input', function(){ bwAddList($(this).val()); });
  $('#bwAddTbody').on('click', '.jsBwAddPick', function(){ bwAddPick($(this).data('id')); });
  $('#bwAddOk').on('click', bwAddDo);
  $('#bwSelBody').on('click', '.jsBwCancelRev', function(){ bwCancelRev($(this).data('ctx')); });
  $('#bwSelBody').on('click', '.jsBwRevise', function(){
    var k = $(this).data('ctx');
    bwNewDraft(k);
    tlToast({html:'Revision draft '+bwCtx(k).cbom+' '+BW_DRAFT[k].ver+' created from the Applicable Active CBOM — edit it in the Working Draft column', type:'ok'});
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

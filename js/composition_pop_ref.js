// Composition 상세 팝업 — 참조 화면: Standard BOM · Change / MOC(왼쪽 아래 버튼 → 모달) · Version History(Approval 뒤 카드) + SDS Request(TBD 메뉴)
//   참조 v265 REFERENCE: Standard Manufacturing BOM(그림 11) · Version History(그림 23) · Change / MOC(그림 25), SDS Request = TBD(그림 22 · 가이드 29장)
//   모두 읽기 전용. 편집은 각 카드에서(MOC 는 영향 검토 — 조성을 직접 고치는 지름길이 아님, 가이드 32장)
//   옛 Ref. Compare 버튼 · 모달은 참조에서 이제 안 쓰는 기능이라 뺌(hoo 2026-11-30)

// ── Standard Manufacturing BOM — ERP(MERP) 제조 BOM, Composition BOM 의 원본 · 참고 ──
var REF_BOM = {plant:null};
function refBomOpen(){ REF_BOM.plant = REF_BOM.plant || bwTarget(); refBomRender(); $('#refBomModal').modal('open'); }
function refBomRender(){
  // 이 플랜트 표준 BOM 에 실제 적용되는 CBOM (Override 가 있으면 그 CBOM — CBOM Coverage 와 같은 판정). pc = 플랜트(Plant Default 맥락)
  var pc = bwCtx(REF_BOM.plant), c = bwApplied(REF_BOM.plant), pv = pc.vars[0], others = pc.vars.slice(1), d = BW_DRAFT[c.key];
  $('#refBomPlant').html(bwPlantCtx().map(function(x){ return '<option value="'+x.key+'"'+(x.key === pc.key ? ' selected' : '')+'>'+x.key+' · '+x.name+'</option>'; }).join(''));
  $('#refBomVer').html('<span>'+pv.bom+' · '+pv.pv+'</span><span class="roundBox bdGreen ml10">Released</span>'
    + (others.length ? '<span class="roundBox bdGray ml5" data-tip="Other same-site variants: '+others.map(function(v){ return v.bom+' '+v.pv; }).join(', ')+' — compare them in BOM Workspace">+'+others.length+' variant'+(others.length > 1 ? 's' : '')+'</span>' : ''));
  $('#refBomCb').html(c.noActive   // 새 조성 — 대상 CI 에 Active CBOM 없음, 초안은 새 CBOM
    ? '<span class="roundBox bdRed">No Active CBOM</span>'+(d ? '<span class="roundBox bdBlue ml5">'+bwDraftId(c.key)+' draft</span>' : '')
    : '<span>'+c.cbom+' '+c.ver+'</span><span class="roundBox bdGreen ml10">Active</span>'+(c.scope !== 'PLANT_DEFAULT' ? '<span class="roundBox bdOrange ml5">'+bwScopeTxt(c)+'</span>' : '')+(d ? '<span class="roundBox bdBlue ml5">'+d.ver+' in revision</span>' : ''));
  var tot = 0;
  $('#refBomTbody').html(BW_ING.filter(function(i){ return i.mfg[pc.key] != null; }).map(function(i){
    tot += i.mfg[pc.key];
    return '<tr><td class="al nowrap"><span class="fontM">'+i.name+'</span><div class="font13 grey-text">'+i.cid+'</div></td><td class="al">'+i.type+'</td><td class="ar">'+i.mfg[pc.key].toFixed(4)+'</td></tr>';
  }).join('') + '<tr class="fontB"><td class="al fontB" colspan="2">TOTAL</td><td class="ar fontB">'+tot.toFixed(4)+'</td></tr>');
}

// ── Version History — CBOM 마다 묶음 (결재 단위 = CBOM, hoo 2026-12-14) ──
//   묶음 머리 = CBOM, 줄 = 그 CBOM 의 승인된 Update Request 하나(Rev 도 CBOM 마다). 그 결재에 함께 들어간 카드 변경은 칩으로(툴팁 = 대상 · 내용)
//   열린 요청은 대상 CBOM 묶음 맨 위(Draft · Returned · In Approval). 묶음마다 가장 최근 승인 = Active, 나머지 = Superseded. 이력은 쌓이기만 함
var REF_REV = [   // 최근 순 — 카드마다 버전 = 그 카드가 승인된 Rev (Master · Properties 는 Master 탭 이력 MS.rev)
  {rev:3, cb:'LV01 · CB-E14P60K-LV01-003', at:'2026-05-12', drafter:'A. Mueller', appr:'Charles Kim', note:'PV0002 upper limits revised after the impurity re-test',
   items:[{card:'pjContCard_4', target:'LV01 · Item (PV0002)', change:'v1 → v3 · 2 substances changed'}]},
  {rev:4, cb:'LV01 · CB-E14P60K-LV01-001', at:'2026-04-28', drafter:'R. Wijnands', appr:'Charles Kim', note:'D4 / D5 ratio adjusted after the LV01 BOM update',
   items:[{card:'pjContCard_2', target:'LV01 · CB-E14P60K-LV01-001', change:'v3 → v4 · 2 ingredients changed'}, {card:'pjContCard_3', target:'LV01 · Input Composition', change:'2 substances changed'}, {card:'pjContCard_4', target:'LV01 · Item', change:'v1 → v4 · 3 substances changed'}]},
  {rev:2, cb:'TG01 · CB-E14P60K-TG01-001', at:'2026-04-06', drafter:'A. Mueller', appr:'Charles Kim', note:'TG01 filler source change',
   items:[{card:'pjContCard_2', target:'TG01 · CB-E14P60K-TG01-001', change:'v1 → v2 · 1 ingredient changed'}, {card:'pjContCard_3', target:'TG01 · Input Composition', change:'1 substance changed'}]},
  {rev:3, cb:'LV01 · CB-E14P60K-LV01-001', at:'2026-03-12', drafter:'R. Wijnands', appr:'Charles Kim', note:'Solvent charge corrected',
   items:[{card:'pjContCard_2', target:'LV01 · CB-E14P60K-LV01-001', change:'v2 → v3 · 1 ingredient changed'}, {card:'pjContCard_3', target:'LV01 · Input Composition', change:'1 substance changed'}]},
  {rev:2, cb:'LV01 · CB-E14P60K-LV01-003', at:'2026-02-09', drafter:'A. Mueller', appr:'Charles Kim', note:'PV0002 catalyst level adjusted',
   items:[{card:'pjContCard_2', target:'LV01 · CB-E14P60K-LV01-003', change:'v1 → v2 · 1 ingredient changed'}, {card:'pjContCard_3', target:'LV01 · Input Composition (PV0002)', change:'1 substance changed'}]},
  {rev:2, cb:'LV01 · CB-E14P60K-LV01-001', at:'2026-01-20', drafter:'A. Mueller', appr:'Charles Kim', note:'KOH catalyst grade change',
   items:[{card:'pjContCard_2', target:'LV01 · CB-E14P60K-LV01-001', change:'v1 → v2 · 1 ingredient changed'}, {card:'pjContCard_3', target:'LV01 · Input Composition', change:'1 substance changed'}]},
  {rev:1, cb:'WTFD · CB-E14P60K-WTFD-002', at:'2026-01-12', drafter:'R. Wijnands', appr:'Charles Kim', note:'Material Override for 087962 at WTFD',
   items:[{card:'pjContCard_2', target:'WTFD · CB-E14P60K-WTFD-002', change:'New v1 · Material Override · MAT 087962'}, {card:'pjContCard_3', target:'WTFD · Input Composition', change:'initial'}, {card:'pjContCard_4', target:'WTFD · Item', change:'initial'}]},
  {rev:1, cb:'LV01 · CB-E14P60K-LV01-003', at:'2025-12-15', drafter:'A. Mueller', appr:'Charles Kim', note:'BOM Variant Override for PV0002',
   items:[{card:'pjContCard_2', target:'LV01 · CB-E14P60K-LV01-003', change:'New v1 · BOM Variant Override · PV0002'}, {card:'pjContCard_3', target:'LV01 · Input Composition (PV0002)', change:'initial'}, {card:'pjContCard_4', target:'LV01 · Item (PV0002)', change:'initial'}]},
  {rev:3, cb:'WTFD · CB-E14P60K-WTFD-001', at:'2025-12-01', drafter:'R. Wijnands', appr:'Charles Kim', note:'Clean-up solvent volume adjusted',
   items:[{card:'pjContCard_2', target:'WTFD · CB-E14P60K-WTFD-001', change:'v2 → v3 · 1 ingredient changed'}, {card:'pjContCard_3', target:'WTFD · Input Composition', change:'1 substance changed'}]},
  {rev:1, cb:'LV01 · CB-E14P60K-LV01-001', at:'2025-11-10', drafter:'A. Mueller', appr:'Charles Kim', note:'Initial composition',
   items:[{card:'pjContCard_2', target:'LV01 · CB-E14P60K-LV01-001', change:'v1'}, {card:'pjContCard_3', target:'LV01 · Input Composition', change:'initial'}, {card:'pjContCard_4', target:'LV01 · Item', change:'initial'}, {card:'pjContCard_5', target:'Polydimethylsiloxane breakdown', change:'initial'}]},
  {rev:2, cb:'WTFD · CB-E14P60K-WTFD-001', at:'2025-09-01', drafter:'R. Wijnands', appr:'Charles Kim', note:'Filter aid grade change',
   items:[{card:'pjContCard_2', target:'WTFD · CB-E14P60K-WTFD-001', change:'v1 → v2 · 1 ingredient changed'}]},
  {rev:1, cb:'TG01 · CB-E14P60K-TG01-001', at:'2025-07-07', drafter:'A. Mueller', appr:'Charles Kim', note:'Initial composition — TG01',
   items:[{card:'pjContCard_2', target:'TG01 · CB-E14P60K-TG01-001', change:'v1'}, {card:'pjContCard_3', target:'TG01 · Input Composition', change:'initial'}, {card:'pjContCard_4', target:'TG01 · Item', change:'initial'}]},
  {rev:1, cb:'WTFD · CB-E14P60K-WTFD-001', at:'2025-06-16', drafter:'R. Wijnands', appr:'Charles Kim', note:'Initial composition — WTFD',
   items:[{card:'pjContCard_2', target:'WTFD · CB-E14P60K-WTFD-001', change:'v1'}, {card:'pjContCard_3', target:'WTFD · Input Composition', change:'initial'}, {card:'pjContCard_4', target:'WTFD · Item', change:'initial'}]}
];
var REF_CARD_LBL = {pjContCard_2:'BOM', pjContCard_3:'Input', pjContCard_4:'Item', pjContCard_5:'Monomer', pjContCard_prop:'Properties'};
// 통합 결재 마지막 승인 때 — 그 CBOM 묶음에 새 Rev 한 줄 (이전 줄은 그리기 때 Superseded)
function refLogApproval(items, rev, cb){
  REF_REV.unshift({rev:rev, cb:cb || '—', at:bwNow().slice(0, 10), drafter:(AP.last[0] || {}).name || '—', appr:(AP.last[AP.last.length - 1] || {}).name || '—', note:AP.submitComment,
                   items:items.map(function(it){ return {card:it.card, chip:it.chip, target:it.target, change:it.change}; })});
}
function refChips(items){
  return '<div class="fLine vCenter refChips">'+items.map(function(it){
    var lbl = it.chip || REF_CARD_LBL[it.card] || it.card;
    return '<span class="roundBox bdGray" data-tip="'+apEsc(it.target+' — '+it.change)+'">'+lbl+'</span>';
  }).join('')+'</div>';
}
function refVhRender(){
  var rows = REF_REV.slice();
  if(AP.status !== 'NONE')   // 열린 요청 — 대상 CBOM 묶음 맨 위
    rows.unshift({rev:apNext(), open:{DRAFT:'Draft', RETURNED:'Returned', IN_REVIEW:'In Approval'}[AP.status], cb:cmpReqLbl() || '—', at:'—', drafter:(AP.appr[0] || {}).name || '—', appr:'—', note:AP.submitComment, items:apItems()});
  // 묶음 순서 = BOM Workspace 의 CBOM 순서, 그 밖(지금 화면에 없는 CBOM)은 뒤에
  var order = BW_CTX.map(function(c){ return cmpCbLbl(c.key); }), cbs = [];
  order.concat(rows.map(function(r){ return r.cb; })).forEach(function(l){ if(cbs.indexOf(l) < 0 && rows.some(function(r){ return r.cb === l; })) cbs.push(l); });
  var cls = {'Active':'bdGreen', 'Superseded':'bdGray', 'Draft':'bdBlue', 'Returned':'bdOrange', 'In Approval':'bdBlue'};
  $('#refVhTbody').html(!cbs.length ? '<tr><td colspan="6" class="ac grey-text">No approved Update Request yet</td></tr>' : cbs.map(function(l){
    var c = BW_CTX.find(function(x){ return cmpCbLbl(x.key) === l; }), act = false;
    var h = '<tr class="refGrp"><td class="al" colspan="6"><div class="fLine vCenter"><span class="fontM">'+l+'</span>'+(c ? bwScopeChip(c, 'ml10') : '')+'</div></td></tr>';
    return h + rows.filter(function(r){ return r.cb === l; }).map(function(r){
      var st = r.open || (act ? 'Superseded' : (act = true, 'Active'));
      return '<tr'+(st === 'Superseded' ? ' class="refOld"' : '')+'><td class="al nowrap fontM"'+(r.note ? ' data-tip="'+apEsc(r.note)+'"' : '')+'>'+apRevLbl(r.rev)+'</td>'
           + '<td class="ac"><span class="roundBox '+cls[st]+'">'+st+'</span></td>'
           + '<td class="al">'+refChips(r.items)+'</td><td class="ac">'+r.at+'</td><td class="al nowrap">'+r.drafter+'</td><td class="al nowrap">'+r.appr+'</td></tr>';
    }).join('');
  }).join(''));
}

// ── Change / MOC — 제조 맥락 변경이 조성에 주는 영향 검토 (참조 그림 25, Where-used 엔진 재사용) ──
var REF_MOC = [
  {ctx:'087962 / LV01 / PV0001', plant:'LV01', cls:'QUANTITY_DIFF (Blend)',      dec:'Composition Impact'},
  {ctx:'087962 / WTFD / PV2',    plant:'WTFD', cls:'STRUCTURAL_DIFF (Reaction)', dec:'Revision Needed'},
  {ctx:'087962 / TG01 / PV0002', plant:'TG01', cls:'MATERIAL change',            dec:'Review'},
  {ctx:'087962 / WTFD / PV1',    plant:'WTFD', cls:'SAME (Packaging-only)',      dec:'No Impact'}
];
var REF_MOC_CLS = {'Composition Impact':'bdOrange', 'Revision Needed':'bdBlue', 'Review':'bdGray', 'No Impact':'bdGreen'};
function refMocOpen(){ refMocRender(); $('#refMocModal').modal('open'); }
function refMocRender(){
  $('#refMocTbody').html(REF_MOC.map(function(r){
    // 맥락(자재 / 플랜트 / PV)에 실제 적용되는 CBOM · Scope — CBOM Coverage 와 같은 판정
    var p = bwPlant(r.plant), pvn = r.ctx.split(' / ')[2], v = p.vars.find(function(x){ return x.pv === pvn; }) || p.vars[0], c = bwResolve(p, v);
    return '<tr><td class="al nowrap">'+r.ctx+'</td><td class="al nowrap">'+(!c ? '<span class="grey-text">—</span>' : c.cbom+' '+c.ver)+'</td><td class="al">'+(c ? bwScopeTxt(c) : '—')+'</td><td class="al">'+r.cls+'</td>'
         + '<td class="ac"><span class="roundBox '+REF_MOC_CLS[r.dec]+'">'+r.dec+'</span></td>'
         + '<td class="ac">'+(r.dec === 'No Impact' ? '' : '<a href="javascript:;" class="link jsRefMocGo" data-tip="Review the change in BOM Workspace — revisions are made there, not in MOC">Review</a>')+'</td></tr>';
  }).join(''));
}

$(function(){
  $('#refBomBtn').on('click', refBomOpen);
  $('#refMocBtn').on('click', refMocOpen);
  // Version History — Approval 카드의 버튼으로 여는 모달 (Plant refVhModal · Master msVhModal)
  $(document).on('click', '.jsVhOpen', function(){ $('#'+$(this).data('vh')).modal('open'); });
  $('#refBomPlant').on('change', function(){ REF_BOM.plant = $(this).val(); refBomRender(); });
  refVhRender();
  $('#refMocTbody').on('click', '.jsRefMocGo', function(){ $('#refMocModal').modal('close'); $('.menu-item[data-target="pjContCard_2"]').trigger('click'); });
  // SDS Request — 메뉴만(TBD). 상세 흐름은 별도 PS / HazCom 작업(가이드 29장)
  $(document).on('click', '.jsSdsMenu', function(){ tlToast({html:'SDS Request — TBD. The SDS Request lifecycle is a separate PS / HazCom workstream and is not part of this baseline.', type:'info'}); });
});

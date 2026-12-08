// Composition 상세 팝업 — 참조 화면: Standard BOM · Change / MOC(왼쪽 아래 버튼 → 모달) · Version History(Approval 뒤 카드) + SDS Request(TBD 메뉴)
//   참조 v265 REFERENCE: Standard Manufacturing BOM(그림 11) · Version History(그림 23) · Change / MOC(그림 25), SDS Request = TBD(그림 22 · 가이드 29장)
//   모두 읽기 전용. 편집은 각 카드에서(MOC 는 영향 검토 — 조성을 직접 고치는 지름길이 아님, 가이드 32장)
//   옛 Ref. Compare 버튼 · 모달은 참조에서 이제 안 쓰는 기능이라 뺌(hoo 2026-11-30)

// ── Standard Manufacturing BOM — ERP(MERP) 제조 BOM, Composition BOM 의 원본 · 참고 ──
var REF_BOM = {plant:null};
function refBomOpen(){ REF_BOM.plant = REF_BOM.plant || bwTarget(); refBomRender(); $('#refBomModal').modal('open'); }
function refBomRender(){
  var c = bwCtx(REF_BOM.plant), pv = c.vars[0], others = c.vars.slice(1), d = BW_DRAFT[c.key];
  $('#refBomPlant').html(BW_CTX.map(function(x){ return '<option value="'+x.key+'"'+(x.key === c.key ? ' selected' : '')+'>'+x.key+' · '+x.name+'</option>'; }).join(''));
  $('#refBomVer').html('<span>'+pv.bom+' · '+pv.pv+'</span><span class="roundBox bdGreen ml10">Released</span>'
    + (others.length ? '<span class="roundBox bdGray ml5" data-tip="Other same-site variants: '+others.map(function(v){ return v.bom+' '+v.pv; }).join(', ')+' — compare them in BOM Workspace">+'+others.length+' variant'+(others.length > 1 ? 's' : '')+'</span>' : ''));
  $('#refBomCb').html(c.noActive   // 새 조성 — 대상 CI 에 Active CBOM 없음, 초안은 새 CBOM
    ? '<span class="roundBox bdRed">No Active CBOM</span>'+(d ? '<span class="roundBox bdBlue ml5">'+bwDraftId(c.key)+' draft</span>' : '')
    : '<span>'+c.cbom+' '+c.ver+'</span><span class="roundBox bdGreen ml10">Active</span>'+(d ? '<span class="roundBox bdBlue ml5">'+d.ver+' in revision</span>' : ''));
  var tot = 0;
  $('#refBomTbody').html(BW_ING.filter(function(i){ return i.mfg[c.key] != null; }).map(function(i){
    tot += i.mfg[c.key];
    return '<tr><td class="al nowrap"><span class="fontM">'+i.name+'</span><div class="font13 grey-text">'+i.cid+'</div></td><td class="al">'+i.type+'</td><td class="ar">'+i.mfg[c.key].toFixed(4)+'</td></tr>';
  }).join('') + '<tr class="fontB"><td class="al fontB" colspan="2">TOTAL</td><td class="ar fontB">'+tot.toFixed(4)+'</td></tr>');
}

// ── Version History — 결재(Update Request) 한 건 = Composition Rev 한 줄 (통합 결재라서, hoo 2026-11-30) ──
//   줄마다 그 결재에 함께 들어간 카드 변경을 칩으로(툴팁 = 대상 · 내용). 열린 요청은 맨 위(Draft · Returned · In Approval). 이력은 쌓이기만 함
var REF_REV = [
  {rev:4, st:'Active', plant:'LV01', at:'2026-04-28', drafter:'R. Wijnands', appr:'Charles Kim', note:'D4 / D5 ratio adjusted after the LV01 BOM update',
   items:[{card:'pjContCard_2', target:'LV01 · CB-E14P60K-LV01-001', change:'v3 → v4 · 2 ingredients changed'}, {card:'pjContCard_3', target:'LV01 · Input Composition', change:'2 substances changed'}, {card:'pjContCard_4', target:'LV01 · Item + Master', change:'3 substances changed · Master'}]},
  {rev:3, st:'Superseded', plant:'—', at:'2026-03-12', drafter:'R. Wijnands', appr:'Charles Kim', note:'Flash point re-measured',
   items:[{card:'pjContCard_prop', target:'Compliance Item E14P60K · v2 → v3', change:'1 property changed'}]},
  {rev:2, st:'Superseded', plant:'LV01', at:'2026-01-20', drafter:'A. Mueller', appr:'Charles Kim', note:'KOH catalyst grade change',
   items:[{card:'pjContCard_2', target:'LV01 · CB-E14P60K-LV01-001', change:'v2 → v3 · 1 ingredient changed'}, {card:'pjContCard_3', target:'LV01 · Input Composition', change:'1 substance changed'}]},
  {rev:1, st:'Superseded', plant:'LV01', at:'2025-11-10', drafter:'A. Mueller', appr:'Charles Kim', note:'Initial composition',
   items:[{card:'pjContCard_2', target:'LV01 · CB-E14P60K-LV01-001', change:'v1'}, {card:'pjContCard_3', target:'LV01 · Input Composition', change:'initial'}, {card:'pjContCard_4', target:'LV01 · Item + Master', change:'initial'}, {card:'pjContCard_5', target:'Polydimethylsiloxane breakdown', change:'initial'}]}
];
var REF_CARD_LBL = {pjContCard_2:'BOM', pjContCard_3:'Input', pjContCard_4:'Item', pjContCard_5:'Monomer', pjContCard_prop:'Properties'};
// 통합 결재 마지막 승인 때 — 새 Rev 한 줄, 이전 Active 는 Superseded
function refLogApproval(items, rev){
  REF_REV.forEach(function(r){ if(r.st === 'Active') r.st = 'Superseded'; });
  var plants = {}; items.forEach(function(it){ var p = it.target.split(' · ')[0]; if(/^[A-Z]{2}\d\d$|^[A-Z]{4}$/.test(p)) plants[p] = 1; });
  REF_REV.unshift({rev:rev, st:'Active', plant:Object.keys(plants).join(' · ') || '—', at:bwNow().slice(0, 10), drafter:(AP.last[0] || {}).name || '—', appr:(AP.last[AP.last.length - 1] || {}).name || '—', note:AP.submitComment,
                   items:items.map(function(it){ return {card:it.card, target:it.target, change:it.change}; })});
}
function refChips(items){
  return '<div class="fLine vCenter refChips">'+items.map(function(it){
    var lbl = it.card === 'pjContCard_4' && it.target === 'Technical Assessment' ? 'SiH / PCAA' : REF_CARD_LBL[it.card] || it.card;
    return '<span class="roundBox bdGray" data-tip="'+apEsc(it.target+' — '+it.change)+'">'+lbl+'</span>';
  }).join('')+'</div>';
}
function refVhRender(){
  var rows = REF_REV.slice();
  if(AP.status !== 'NONE'){   // 열린 요청 — 맨 위
    var items = apItems(), plants = {};
    items.forEach(function(it){ var p = it.target.split(' · ')[0]; if(/^[A-Z]{2}\d\d$|^[A-Z]{4}$/.test(p)) plants[p] = 1; });
    rows.unshift({rev:AP.rev + 1, st:{DRAFT:'Draft', RETURNED:'Returned', IN_REVIEW:'In Approval'}[AP.status], plant:Object.keys(plants).join(' · ') || '—', at:'—', drafter:(AP.appr[0] || {}).name || '—', appr:'—', note:AP.submitComment, items:items});
  }
  var cls = {'Active':'bdGreen', 'Superseded':'bdGray', 'Draft':'bdBlue', 'Returned':'bdOrange', 'In Approval':'bdBlue'};
  $('#refVhTbody').html(rows.map(function(r){
    return '<tr'+(r.st === 'Superseded' ? ' class="refOld"' : '')+'><td class="al nowrap fontM"'+(r.note ? ' data-tip="'+apEsc(r.note)+'"' : '')+'>Rev.'+(r.rev < 10 ? '0' : '')+r.rev+'</td>'
         + '<td class="ac"><span class="roundBox '+cls[r.st]+'">'+r.st+'</span></td><td class="al nowrap">'+r.plant+'</td>'
         + '<td class="al">'+refChips(r.items)+'</td><td class="ac">'+r.at+'</td><td class="al nowrap">'+r.drafter+'</td><td class="al nowrap">'+r.appr+'</td></tr>';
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
    var c = bwCtx(r.plant);
    return '<tr><td class="al nowrap">'+r.ctx+'</td><td class="al nowrap">'+(c.noActive ? '<span class="grey-text">—</span>' : c.cbom+' '+c.ver)+'</td><td class="al">'+(BW_SCOPE_LBL[c.scope] || c.scope)+'</td><td class="al">'+r.cls+'</td>'
         + '<td class="ac"><span class="roundBox '+REF_MOC_CLS[r.dec]+'">'+r.dec+'</span></td>'
         + '<td class="ac">'+(r.dec === 'No Impact' ? '' : '<a href="javascript:;" class="link jsRefMocGo" data-tip="Review the change in BOM Workspace — revisions are made there, not in MOC">Review</a>')+'</td></tr>';
  }).join(''));
}

$(function(){
  $('#refBomBtn').on('click', refBomOpen);
  $('#refMocBtn').on('click', refMocOpen);
  $('#refBomPlant').on('change', function(){ REF_BOM.plant = $(this).val(); refBomRender(); });
  refVhRender();
  $('#refMocTbody').on('click', '.jsRefMocGo', function(){ $('#refMocModal').modal('close'); $('.menu-item[data-target="pjContCard_2"]').trigger('click'); });
  // SDS Request — 메뉴만(TBD). 상세 흐름은 별도 PS / HazCom 작업(가이드 29장)
  $(document).on('click', '.jsSdsMenu', function(){ tlToast({html:'SDS Request — TBD. The SDS Request lifecycle is a separate PS / HazCom workstream and is not part of this baseline.', type:'info'}); });
});

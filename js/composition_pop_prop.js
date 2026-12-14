// Composition 상세 팝업 — Properties 카드 (참조 v265 pane-PROP, 가이드 26~28장 · 그림 19~21)
//   Compliance Item 이 가진 물성 · 시험 데이터(조성 버전마다가 아님, 시스템 원장 = MERP)
//   Card A ITEM_PROPERTY — 템플릿: 표준 10종은 꼭 채움(값 / N/A / Pending, 빈칸 안 됨), 그 밖은 OTHER + 이름
//   Card B ITEM_STUDY_ENDPOINT — 기록형: 필요할 때 추가
//   Key ★ = 적용값 — MEASURED > CALCULATED > ESTIMATED 순으로 자동, 직접 지정도 가능
//   새 측정값 = 기존 값은 SUPERSEDED 로 이력에 남고 새 값이 ACTIVE. 다른 CI 에서 복사 = 그 시점 스냅샷 + 출처(라이브 연결 아님)
//   고치면 CI 단위 Update 초안(PR.upd) → 통합 Approval 카드(prApItems) 승인 때 확정

var PR_STD = ['PHYSICAL_STATE', 'FLASH_POINT', 'BOILING_POINT', 'MELTING_POINT', 'DENSITY', 'PH', 'VISCOSITY', 'SOLUBILITY', 'VAPOR_PRESSURE', 'LOG_KOW'];
var PR_BASIS = ['MEASURED', 'CALCULATED', 'ESTIMATED'];
var PR_STATE = ['Missing', 'Complete', 'N/A', 'Pending'];
var PR_RANK = {MEASURED:3, CALCULATED:2, ESTIMATED:1};
var PR_CI = 'E14P60K';
var PR_USER = 'A. Mueller';
function prRow(t, o){ return $.extend({id:'P-'+t, ptype:t, label:'', std:true, val:'', unit:'', basis:'MEASURED', cond:'', method:'', src:'', batch:'', state:'Missing', key:false, hist:[]}, o || {}); }
// 이 제품(PDMS 60,000 cSt) 값 — 참조 시드 기준, 점도 · 밀도 · 인화점은 제품명에 맞춤. BOILING_POINT · VAPOR_PRESSURE 는 비어 있는 예(참조와 같음)
var PR = {
  cur: {
    props: PR_STD.map(function(t){ return prRow(t, ({
      PHYSICAL_STATE:{val:'Liquid', src:'TR-001', batch:'B2401', state:'Complete', key:true},
      FLASH_POINT:{val:'>300', unit:'°C', cond:'Closed cup', method:'ISO 2719', src:'TR-002', batch:'B2401', state:'Complete', key:true},
      MELTING_POINT:{val:'N/A', cond:'Not applicable', state:'N/A'},
      DENSITY:{val:'0.97', unit:'g/cm³', cond:'25°C', method:'ISO 1183', src:'TR-003', batch:'B2401', state:'Complete', key:true},
      PH:{val:'7.0', basis:'ESTIMATED', state:'Complete', key:true},
      VISCOSITY:{val:'60000', unit:'mm²/s', cond:'25°C', method:'ISO 3104', src:'TR-004', batch:'B2401', state:'Complete', key:true},
      SOLUBILITY:{val:'Insoluble', method:'OECD 105', src:'TR-005', state:'Complete', key:true},
      LOG_KOW:{val:'N/A (polymer)', basis:'CALCULATED', cond:'Not applicable', state:'N/A'}
    })[t]); }),
    studies: [
      {id:'S-1', domain:'TOX', endpoint:'Skin Irritation', effect:'—', value:'Not Irritating', guide:'OECD 439', reliab:'Klimisch 1', batch:'B2401', date:'2026-07-02', ref:'DMS-2026-118'},
      {id:'S-2', domain:'ECO_TOX', endpoint:'Acute Fish Toxicity', effect:'LC50', value:'>100 mg/L', guide:'OECD 203', reliab:'Klimisch 2', batch:'B2401', date:'2026-07-05', ref:'DMS-2026-119'}
    ],
    copy: null,          // 스냅샷 복사 출처 {ci, name, ver, by, at}
    ver: 'v3'            // CI 물성 버전 — 승인 때 +1
  },
  upd: null,
  seq: 100
};
// 다른 CI 물성 세트 (복사 원본 — 미리보기 · 스냅샷)
var PR_SRC = {
  'E14P125K': {name:'ELEMENT14 PDMS 125K', ver:'v4', set:{PHYSICAL_STATE:['Liquid'], FLASH_POINT:['>300', '°C'], DENSITY:['0.97', 'g/cm³'], PH:['7.0'], VISCOSITY:['125000', 'mm²/s'], SOLUBILITY:['Insoluble'], MELTING_POINT:['N/A'], LOG_KOW:['N/A (polymer)']}},
  'E14P30KP': {name:'ELEMENT14 PDMS 30K-P', ver:'v3', set:{PHYSICAL_STATE:['Liquid'], FLASH_POINT:['>300', '°C'], BOILING_POINT:['>200', '°C'], DENSITY:['0.97', 'g/cm³'], PH:['7.0'], VISCOSITY:['30000', 'mm²/s'], SOLUBILITY:['Insoluble'], VAPOR_PRESSURE:['<0.1', 'kPa'], MELTING_POINT:['N/A'], LOG_KOW:['N/A (polymer)']}},
  'E14P10K':  {name:'ELEMENT14 PDMS 10K', ver:'v2', set:{PHYSICAL_STATE:['Liquid'], FLASH_POINT:['>300', '°C'], DENSITY:['0.97', 'g/cm³'], VISCOSITY:['10000', 'mm²/s'], SOLUBILITY:['Insoluble'], MELTING_POINT:['N/A'], LOG_KOW:['N/A (polymer)']}}
};
function prEff(){ return PR.upd || PR.cur; }
function prEdit(){ if(!PR.upd) PR.upd = JSON.parse(JSON.stringify(PR.cur)); return PR.upd; }
function prLocked(){ return apLocked() || !cmpReq(); }   // Properties 도 고른 CBOM 요청에 같이 — 고르기 전 = 보기 모드
function prEsc(t){ return $('<div>').text(String(t == null ? '' : t)).html().replace(/"/g, '&quot;'); }
function prToday(){ return bwNow().slice(0, 10); }
function prDone(){ if(PR.upd && JSON.stringify(PR.upd) === JSON.stringify(PR.cur)) PR.upd = null; apDirty(); bwRender(); }
function prCurRow(id){ return PR.cur.props.find(function(r){ return r.id === id; }); }
function prCurStudy(id){ return PR.cur.studies.find(function(s){ return s.id === id; }); }

// Key ★ 자동 — 같은 Property Type 중 Complete 인 것에서 MEASURED > CALCULATED > ESTIMATED
function prRekey(d, t){
  var best = null;
  d.props.forEach(function(r){ if(r.ptype === t && r.state === 'Complete' && (!best || (PR_RANK[r.basis] || 0) > (PR_RANK[best.basis] || 0))) best = r; });
  d.props.forEach(function(r){ if(r.ptype === t) r.key = r === best; });
}
function prSet(id, f, v){
  var d = prEdit(), r = d.props.find(function(x){ return x.id === id; }); if(!r) return;
  r[f] = v;
  if(f === 'val' && $.trim(v) && r.state === 'Missing') r.state = 'Complete';
  if(f === 'basis' || f === 'state' || f === 'val') prRekey(d, r.ptype);
  prDone();
}
function prSetKey(id){ var d = prEdit(), r = d.props.find(function(x){ return x.id === id; }); d.props.forEach(function(x){ if(x.ptype === r.ptype) x.key = x === r; }); prDone(); }
function prDel(id){ var d = prEdit(); d.props = d.props.filter(function(r){ return r.id !== id || r.std; }); prDone(); }

// 새 측정값 (참조 ipropSupersede) — 기존 값은 SUPERSEDED 이력으로
var PR_SUP = null;
function prSupOpen(id){
  var r = prEff().props.find(function(x){ return x.id === id; }); PR_SUP = id;
  var cur = r.val ? r.val + (r.unit ? ' ' + r.unit : '') : '(empty)';
  $('#prSupTit').text(r.std ? r.ptype : r.label);
  $('#prSupCur').html('<span class="fontM">'+prEsc(cur)+'</span><span class="grey-text ml10">'+r.basis+(r.batch ? ' · '+prEsc(r.batch) : '')+'</span><span class="roundBox bdGray ml10" data-tip="On save this value becomes SUPERSEDED and stays in the history">→ SUPERSEDED</span>');
  $('#prSupVal, #prSupSrc, #prSupBatch').val(''); $('#prSupUnit').val(r.unit || ''); $('#prSupMethod').val(r.method || ''); $('#prSupBasis').val('MEASURED');
  $('#prSupModal').modal('open'); setTimeout(function(){ $('#prSupVal').focus(); }, 250);
}
function prSupSave(){
  var nv = $.trim($('#prSupVal').val()); if(!nv){ tlToast({html:'A new value is required', type:'warn'}); return; }
  var d = prEdit(), r = d.props.find(function(x){ return x.id === PR_SUP; });
  var old = r.val ? r.val + (r.unit ? ' ' + r.unit : '') : '(empty)';
  r.hist = (r.hist || []).concat([{val:old, basis:r.basis, batch:r.batch, at:prToday()}]);
  r.val = nv; r.unit = $.trim($('#prSupUnit').val()); r.basis = $('#prSupBasis').val(); r.method = $.trim($('#prSupMethod').val()); r.src = $.trim($('#prSupSrc').val()); r.batch = $.trim($('#prSupBatch').val());
  r.state = 'Complete'; prRekey(d, r.ptype);
  $('#prSupModal').modal('close');
  tlToast({html:(r.std ? r.ptype : r.label)+': '+old+' → SUPERSEDED · new '+r.basis+' value '+nv+' → ACTIVE', type:'ok'});
  prDone();
}
// OTHER 물성 추가 (참조 ipropAddOther — prompt 대신 모달)
function prOtherOpen(){ $('#prOtherLbl').val(''); $('#prOtherModal').modal('open'); setTimeout(function(){ $('#prOtherLbl').focus(); }, 250); }
function prOtherSave(){
  var l = $.trim($('#prOtherLbl').val()); if(!l){ tlToast({html:'An OTHER property needs a label', type:'warn'}); return; }
  prEdit().props.push(prRow('OTHER', {id:'P-'+(++PR.seq), label:l, std:false}));
  $('#prOtherModal').modal('close'); tlToast({html:'OTHER · '+l+' added', type:'ok'}); prDone();
}
// 다른 CI 에서 복사 (참조 physCopyOpen / physCopyDo) — 스냅샷 + 출처
function prCopyOpen(){
  $('#prCopySrc').html('<option value="">— Select —</option>'+Object.keys(PR_SRC).map(function(k){ return '<option value="'+k+'">'+k+' · '+PR_SRC[k].name+'</option>'; }).join(''));
  prCopyShow(''); $('#prCopyModal').modal('open');
}
function prCopyShow(k){
  var s = PR_SRC[k];
  $('#prCopyVer').text(s ? 'property version '+s.ver : '');
  $('#prCopyPrev').html(s ? PR_STD.map(function(t){ var v = s.set[t]; return '<tr><td class="al">'+t+'</td><td class="al'+(v ? '' : ' grey-text')+'">'+(v ? v.join(' ') : '— not in source')+'</td></tr>'; }).join('')
                          : '<tr><td colspan="2" class="ac grey-text">Select a source to preview its properties</td></tr>');
}
function prCopyDo(){
  var k = $('#prCopySrc').val(), s = PR_SRC[k]; if(!s){ tlToast({html:'Select a source Compliance Item', type:'warn'}); return; }
  var d = prEdit();
  d.props.forEach(function(r){
    if(!r.std) return;
    var v = s.set[r.ptype];
    if(v){ r.val = v[0]; r.unit = v[1] || ''; r.state = /^N\/A/.test(v[0]) ? 'N/A' : 'Complete'; r.src = k+' '+s.ver; r.batch = ''; }
    prRekey(d, r.ptype);
  });
  d.copy = {ci:k, name:s.name, ver:s.ver, by:PR_USER, at:bwNow()};
  $('#prCopyModal').modal('close');
  tlToast({html:'Properties copied from '+k+' (property version '+s.ver+') as a snapshot — no live link to the source', type:'ok'});
  prDone();
}
// 시험 결과 (참조 istudyAdd / istudyEdit / istudySave / istudyDel)
var PR_ST_EDIT = null;
function prStudyOpen(id){
  PR_ST_EDIT = id || null;
  var e = id ? prEff().studies.find(function(s){ return s.id === id; }) : {domain:'TOX', endpoint:'', effect:'', value:'', guide:'', reliab:'Klimisch 2', batch:'', date:'', ref:''};
  $('#prStTit').text(id ? 'Edit Study Endpoint' : 'Add Study Endpoint');
  ['domain', 'endpoint', 'effect', 'value', 'guide', 'reliab', 'batch', 'date', 'ref'].forEach(function(f){ $('#prSt_'+f).val(e[f] === '—' ? '' : e[f]); });
  $('#prStModal').modal('open'); setTimeout(function(){ $('#prSt_endpoint').focus(); }, 250);
}
function prStudySave(){
  var ep = $.trim($('#prSt_endpoint').val()); if(!ep){ tlToast({html:'Endpoint is required', type:'warn'}); return; }
  var rec = {}; ['domain', 'endpoint', 'effect', 'value', 'guide', 'reliab', 'batch', 'date', 'ref'].forEach(function(f){ rec[f] = $.trim($('#prSt_'+f).val()); });
  var d = prEdit();
  if(PR_ST_EDIT){ var i = d.studies.findIndex(function(s){ return s.id === PR_ST_EDIT; }); rec.id = PR_ST_EDIT; d.studies[i] = rec; }
  else { rec.id = 'S-'+(++PR.seq); d.studies.push(rec); }
  $('#prStModal').modal('close'); tlToast({html:'Study endpoint '+ep+' saved', type:'ok'}); prDone();
}
function prStudyDel(id){ var d = prEdit(); d.studies = d.studies.filter(function(s){ return s.id !== id; }); prDone(); }

// 검사 · 변경 · 확정
function prMissing(d){ return d.props.filter(function(r){ return r.std && r.state === 'Missing'; }).map(function(r){ return r.ptype; }); }
function prSig(o, skip){ var c = $.extend({}, o); (skip || []).forEach(function(k){ delete c[k]; }); return JSON.stringify(c); }
function prDiff(){
  if(!PR.upd) return {p:0, s:0};
  var p = 0, s = 0, u = PR.upd, c = PR.cur;
  u.props.forEach(function(r){ var o = prCurRow(r.id); if(!o || prSig(o) !== prSig(r)) p++; });
  c.props.forEach(function(r){ if(!u.props.some(function(x){ return x.id === r.id; })) p++; });
  u.studies.forEach(function(r){ var o = prCurStudy(r.id); if(!o || prSig(o) !== prSig(r)) s++; });
  c.studies.forEach(function(r){ if(!u.studies.some(function(x){ return x.id === r.id; })) s++; });
  return {p:p, s:s};
}
function prChanged(){ return !!PR.upd; }
function prCommit(){ var n = parseInt(PR.cur.ver.replace(/\D/g, ''), 10) + 1; PR.cur = PR.upd; PR.cur.ver = 'v'+n; PR.upd = null; }
function prApItems(){
  if(!PR.upd) return [];
  var d = prDiff(), parts = [];
  if(d.p) parts.push(d.p+' propert'+(d.p > 1 ? 'ies' : 'y')+' changed');
  if(d.s) parts.push(d.s+' study endpoint'+(d.s > 1 ? 's' : ''));
  if(PR.upd.copy && (!PR.cur.copy || PR.upd.copy.at !== PR.cur.copy.at)) parts.push('snapshot from '+PR.upd.copy.ci);
  return [{card:'pjContCard_prop', cardLbl:'Properties', target:'Compliance Item '+PR_CI+' · '+PR.cur.ver+' → v'+(parseInt(PR.cur.ver.replace(/\D/g, ''), 10) + 1), change:parts.join(' · ') || 'no changes yet',
           issues:prMissing(PR.upd).map(function(t){ return 'Required property unresolved ('+t+')'; }), commit:prCommit, done:'Properties '+PR_CI+' committed'}];
}

// ── 그리기 ──
function prRender(){
  var d = prEff(), lock = prLocked(), miss = prMissing(d), std = d.props.filter(function(r){ return r.std; }).length;
  // Card A 머리 — 완료 현황 칩 · 복사 출처 칩 · 버튼
  $('#prCompl').html('<span class="roundBox ml10 '+(miss.length ? 'bdOrange' : 'bdGreen')+'" data-tip="'+(miss.length ? 'Unresolved: '+miss.join(', ')+' — set a value, N/A or Pending' : 'All required properties are addressed')+'">'+(std - miss.length)+' / '+std+' Addressed</span>'
    + (d.copy ? '<span class="roundBox bdBlue ml5" data-tip="Snapshot copy — '+d.copy.ci+' · '+prEsc(d.copy.name)+' · property version '+d.copy.ver+' · copied by '+d.copy.by+' · '+d.copy.at+'. Not a live link.">Copied from '+d.copy.ci+' '+d.copy.ver+'</span>' : ''));
  $('#prBarA').html(lock ? '' : '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall" id="prCopyBtn"><i class="material-symbols-outlined left">content_copy</i><span class="label">Copy from Existing CI</span></a>'
                             + '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall ml5" id="prOtherBtn" data-tip="Technology Specialist / Data Steward only"><i class="material-symbols-outlined left">add</i><span class="label">Add Other Property</span></a>');
  $('#prBarB').html(lock ? '' : '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall" id="prStAddBtn" data-tip="Technology Specialist / Data Steward only"><i class="material-symbols-outlined left">add</i><span class="label">Add Endpoint</span></a>');
  // Card A 표
  function bl(r, f){ var o = prCurRow(r.id); return PR.upd && (!o || String(o[f]) !== String(r[f])); }
  function inp(r, f, cls, ph){ return lock ? '<span class="'+(bl(r, f) ? 'blue-text fontM' : '')+'">'+prEsc(r[f] || '')+'</span>'
                                          : '<div class="aniInput '+cls+'"><input type="text" class="browser-default jsPrIn'+(bl(r, f) ? ' blue-text' : '')+'" data-f="'+f+'" value="'+prEsc(r[f])+'"'+(ph ? ' placeholder="'+ph+'"' : '')+'><span class="focus-border"></span></div>'; }
  function sel(r, f, opts, cls){ return lock ? '<span class="'+(bl(r, f) ? 'blue-text fontM' : '')+'">'+r[f]+'</span>'
                                             : '<select class="browser-default ht25 jsPrSel '+cls+(bl(r, f) ? ' blue-text' : '')+(f === 'state' && r[f] === 'Missing' ? ' inNeed' : '')+'" data-f="'+f+'">'+opts.map(function(o){ return '<option'+(o === r[f] ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>'; }
  $('#prTbody').html(d.props.map(function(r){
    var key = r.key ? '<span class="prKey on" data-tip="Applied value (Key)">★</span>'
            : (lock || r.state !== 'Complete' ? '<span class="prKey">☆</span>' : '<a href="javascript:;" class="prKey jsPrKey" data-tip="Set as applied value (Key)">☆</a>');
    var hist = r.hist && r.hist.length ? '<span class="roundBox bdGray ml5" data-tip="'+prEsc(r.hist.map(function(h){ return h.val+' · '+h.basis+' · '+h.at; }).join(' / '))+'">'+r.hist.length+' superseded</span>' : '';
    var act = lock ? '' : '<a href="javascript:;" class="jsPrSup" data-tip="New measured value — the current value is superseded (Technology Specialist / Data Steward)"><i class="material-symbols-outlined tiny">history</i></a>'
                       + (r.std ? '' : '<a href="javascript:;" class="jsPrDel ml5" data-tip="Remove"><i class="material-symbols-outlined tiny">close</i></a>');
    return '<tr data-id="'+r.id+'"><td class="ac">'+key+'</td>'
         + '<td class="al">'+(r.std ? '<span class="roundBox bdBlue">Required</span>' : '<span class="grey-text">Optional</span>')+'</td>'
         + '<td class="al nowrap">'+(r.std ? '<span class="fontM">'+r.ptype+'</span>' : '<span class="fontM">OTHER</span><div class="font13 grey-text">'+prEsc(r.label)+'</div>')+hist+'</td>'
         + '<td class="al">'+inp(r, 'val', 'prW110', 'value')+'</td><td class="al">'+inp(r, 'unit', 'prW60')+'</td>'
         + '<td class="al">'+sel(r, 'basis', PR_BASIS, 'prW120')+'</td>'
         + '<td class="al">'+inp(r, 'cond', 'prW90')+'</td><td class="al">'+inp(r, 'method', 'prW90')+'</td><td class="al">'+inp(r, 'src', 'prW80')+'</td><td class="al">'+inp(r, 'batch', 'prW70')+'</td>'
         + '<td class="al">'+sel(r, 'state', PR_STATE, 'prW100')+'</td><td class="ac nowrap">'+act+'</td></tr>';
  }).join(''));
  // Card B 표
  $('#prStTbody').html(d.studies.length ? d.studies.map(function(e){
    var o = prCurStudy(e.id), b = PR.upd && (!o || prSig(o) !== prSig(e));
    return '<tr data-id="'+e.id+'"'+(b ? ' class="blue-text"' : '')+'><td class="al"><span class="roundBox '+(e.domain === 'ECO_TOX' ? 'bdGreen' : 'bdBlue')+'">'+e.domain+'</span></td>'
         + '<td class="al fontM">'+prEsc(e.endpoint)+'</td><td class="al">'+prEsc(e.effect || '—')+'</td><td class="al">'+prEsc(e.value || '—')+'</td><td class="al">'+prEsc(e.guide || '—')+'</td>'
         + '<td class="al">'+prEsc(e.reliab || '—')+'</td><td class="al">'+prEsc(e.batch || '—')+'</td><td class="ac">'+prEsc(e.date || '—')+'</td><td class="al">'+prEsc(e.ref || '—')+'</td>'
         + '<td class="ac nowrap">'+(lock ? '' : '<a href="javascript:;" class="jsPrStEdit" data-tip="Edit"><i class="material-symbols-outlined tiny">edit</i></a><a href="javascript:;" class="jsPrStDel ml5" data-tip="Remove"><i class="material-symbols-outlined tiny">close</i></a>')+'</td></tr>';
  }).join('') : '<tr><td colspan="10" class="ac grey-text">No study endpoints registered</td></tr>');
}

$(function(){
  prRender();
  function id(el){ return String($(el).closest('tr').data('id')); }
  $('#prTbody').on('change', '.jsPrIn', function(){ prSet(id(this), $(this).data('f'), $.trim($(this).val())); });
  $('#prTbody').on('change', '.jsPrSel', function(){ prSet(id(this), $(this).data('f'), $(this).val()); });
  $('#prTbody').on('click', '.jsPrKey', function(){ prSetKey(id(this)); });
  $('#prTbody').on('click', '.jsPrSup', function(){ prSupOpen(id(this)); });
  $('#prTbody').on('click', '.jsPrDel', function(){ prDel(id(this)); });
  $('#prBarA').on('click', '#prCopyBtn', prCopyOpen);
  $('#prBarA').on('click', '#prOtherBtn', prOtherOpen);
  $('#prBarB').on('click', '#prStAddBtn', function(){ prStudyOpen(null); });
  $('#prStTbody').on('click', '.jsPrStEdit', function(){ prStudyOpen(id(this)); });
  $('#prStTbody').on('click', '.jsPrStDel', function(){ prStudyDel(id(this)); });
  $('#prSupOk').on('click', prSupSave);
  $('#prOtherOk').on('click', prOtherSave);
  $('#prCopySrc').on('change', function(){ prCopyShow($(this).val()); });
  $('#prCopyOk').on('click', prCopyDo);
  $('#prStOk').on('click', prStudySave);
});

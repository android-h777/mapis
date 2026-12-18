// Composition 상세 — Normalize 대화상자 (Standard Normalization, 정규화 가이드 · hoo 2026-12-17)
//   Master(Governed Final) · Plant Item(Update) · NPI Item 이 같이 씀. 계산은 js/composition_norm.js 의 cmpNormRun
//   한 화면 — 열면 바로 계산해서 검증(보호 최소값 · 막힘 코드)과 Conc 전후(Before → After)를 같이 보여 줌.
//     Calculate 단계 없음 (hoo 12-17 "계산 버튼 안 눌러도 자동으로 한 화면에 전후 비교"). 막히면 Apply 꺼짐
//   Apply 는 Conc 만 바꿈 — Upper · Lower 는 그대로. 저장은 그 카드의 요청 초안(Save)
//
//   nzOpen({target, applyLbl, rows:[{id, u, l}], now(id) → 지금 Conc, apply(res), meta(id)? → {name, cas}})
//   Apply 한 쪽은 res.rule(예 'NORM-STD v1') 을 기억 → Rule 이 새 버전이 되면 STALE 칩 + 검사에서 막음(nzStale*) — 다시 Normalize
//
//   Normalization Rule Master(nrOpen, #nrModal) — 같은 파일 아래. 규칙 데이터 · 버전 = composition_norm.js CMP_NORM_VERS

var NZ = {res:null, steps:false, opt:null};
var NZ_LIM = {A:'Hazard lock', B:'Max reduction', C:'Lower', D:'Threshold'};
var NZ_BY = {EQUAL:'Upper total = 100 — Conc = Upper', MIN:'Minimum total = 100 — Conc = Minimum', FIXED:'Upper = Minimum — kept', LIMIT:'Held at its protected minimum', PROP:'Reduced proportionally'};

function nzP4(v){ return v == null || v === '' || !isFinite(+v) ? '—' : (+v).toFixed(4); }
function nzMeta(id){ var m = NZ.opt && NZ.opt.meta ? NZ.opt.meta(id) : IT.meta[id]; return m || {name:id, cas:'—'}; }
function nzName(id){ return nzMeta(id).name || id; }
function nzHaz(id){ return typeof itHaz === 'function' ? itHaz(id) : 'U'; }
// Hazardous 표시 — Y 와 Unknown 만 칩 (N 은 표시 없음)
function nzHazChip(id){
  var h = nzHaz(id);
  return h === 'Y' ? '<span class="roundBox bdOrange ml5" data-tip="Hazardous — held at its Upper in normalization when Upper ≤ '+CMP_NORM_RULE.hazCut+'%">HAZ</span>'
       : h === 'U' ? '<span class="roundBox bdGray ml5" data-tip="Hazard classification unavailable — automatic normalization is blocked above 100%">HAZ ?</span>' : '';
}

// 규칙이 바뀐 뒤의 적용값 — 칩 · 검사 문구 (Master · Plant Item · NPI 공통)
//   규칙이 새 버전이 됐거나(lbl), 정규화한 뒤 성분 · Lower · Upper 가 바뀌었거나(was ≠ now, nzSig) — 둘 다 다시 Normalize (가이드 STALE = Input / Rule changed)
function nzSig(map){ return Object.keys(map || {}).filter(function(s){ var u = map[s].upper; return u != null && u !== ''; }).sort().map(function(s){ var r = map[s]; return s+':'+(r.lower == null || r.lower === '' ? '' : +r.lower)+'/'+(+r.upper); }).join('|'); }
function nzStaleIn(was, now){ return was != null && was !== now; }
function nzStale(lbl, was, now){ return (!!lbl && lbl !== cmpNormLbl()) || nzStaleIn(was, now); }
function nzStaleChip(lbl, was, now){ return nzStale(lbl, was, now) ? '<span class="roundBox bdOrange ml5" data-tip="'+nzStaleIssue(lbl, was, now)+'">STALE</span>' : ''; }
function nzStaleIssue(lbl, was, now){ return nzStaleIn(was, now) ? 'Substance, Lower or Upper changed since Conc was normalized (Normalize again)' : 'Conc normalized with '+lbl+' — the rule is now '+cmpNormLbl()+' (Normalize again)'; }

function nzOpen(opt){
  if(!opt.rows.length) return;
  NZ.opt = opt; NZ.steps = false;
  NZ.res = cmpNormRun(opt.rows.map(function(r){ return {id:r.id, name:nzName(r.id), u:r.u, l:r.l, h:nzHaz(r.id)}; }));
  nzRender(); $('#nzModal').modal('open');
}
function nzApply(){
  var r = NZ.res; if(!r || !r.ok) return;
  NZ.opt.apply(r);
  $('#nzModal').modal('close');
  tlToast({html:'Conc normalized — '+NZ.opt.target+' · '+r.rule+' · total 100.0000%', type:'ok'});
}

function nzRender(){
  var r = NZ.res, o = NZ.opt, rule = CMP_NORM_RULE, bad = {}, ok = r.ok, pin = {};
  o.rows.forEach(function(x){ if(x.pin) pin[x.id] = 1; });   // 고정 행(Master 의 Plant · Tech Override) — 엔진엔 Upper = Lower = Final Conc 로 들어감
  var msg = o.msgOf ? o.msgOf(r) || r.msg : r.msg;
  r.bad.forEach(function(id){ bad[id] = 1; });
  var rows = r.rows.length ? r.rows.slice() : o.rows.map(function(x){ return {id:x.id, u:x.u, l:x.l, h:nzHaz(x.id)}; });
  rows.sort(function(a, b){ return (+b.u || 0) - (+a.u || 0); });
  var sumU = o.rows.reduce(function(t, x){ return t + (+x.u || 0); }, 0), now = rows.reduce(function(t, x){ return t + (+o.now(x.id) || 0); }, 0);
  var chip = ok ? '<span class="roundBox bdGreen">'+(r.code === 'SUCCESS' ? 'PASS' : r.code.replace('_', ' '))+'</span>' : '<span class="roundBox bdRed">'+r.code.replace(/_/g, ' ')+'</span>';
  function fld(l, v, w){ return '<div class="col s2 ar pl0">'+l+'</div><div class="col s'+(w || 4)+' val"><div class="fLine vCenter">'+v+'</div></div>'; }
  var tip = '<i class="material-icons helpTooltip" data-tip="'+r.rule+' — largest of: hazard lock (Upper ≤ '+rule.hazCut+'%), max reduction '+rule.maxRed+'%, Lower, threshold ('+rule.thr.join(' / ')+')">help</i>';
  // 요약 = 대상 · 규칙 · 결과만 (Upper · Minimum 합계는 표 TOTAL 줄에 있음). 통과면 칩만(문구는 툴팁), 막히면 이유를 그대로 보임 (hoo 2026-12-17 화면 정리)
  $('#nzSum').html('<div class="row">'+fld('Target', o.target)+fld('Rule', '<a href="javascript:;" class="link jsNzRule" data-tip="Normalization Rule Master">'+r.rule+'</a>')+'</div>'
    + '<div class="row">'+fld('Result', ok ? chip.replace('class="roundBox', 'data-tip="'+msg+'" class="roundBox') : chip+'<span class="ml10 red-text">'+msg+'</span>', ok ? 4 : 10)+'</div>');
  $('#nzHead').html('<tr><th class="al" rowspan="2">Substance / CAS</th><th class="ar nowrap" rowspan="2">Lower</th><th class="ar nowrap" rowspan="2">Upper</th>'
    + '<th class="ar nowrap" rowspan="2">Protected Minimum '+tip+'</th><th class="al nowrap" rowspan="2">Limited By</th><th class="ac nowrap" colspan="2">Conc</th></tr>'
    + '<tr><th class="ar nowrap">Before</th><th class="ar nowrap">After</th></tr>');
  $('#nzBody').html(rows.map(function(x){
    var mt = nzMeta(x.id), b = o.now(x.id), a = ok ? x.n : null, chg = ok && nzP4(a) !== nzP4(b);
    // 위험 여부 = 이름 옆 HAZ 칩(다른 Item 표와 같음) — 열로 따로 두지 않음
    return '<tr'+(bad[x.id] ? ' class="red-text"' : '')+'><td class="al"><span class="fontM">'+mt.name+'</span>'+nzHazChip(x.id)+'<div class="font13 grey-text">'+(mt.cas || '—')+'</div></td>'
      + (pin[x.id] ? '<td class="ar grey-text">—</td><td class="ar grey-text" data-tip="Held at its Final Conc">'+nzP4(x.u)+'</td><td class="ar grey-text">—</td><td class="al nowrap">Held (Plant / Tech Override)</td>'
        : '<td class="ar">'+nzP4(x.l)+'</td><td class="ar">'+nzP4(x.u)+'</td><td class="ar">'+(x.mTk == null ? '—' : nzP4(x.m))+'</td>'
        + '<td class="al nowrap">'+(x.lim ? NZ_LIM[x.lim]+(x.lim === 'D' ? ' '+cmpNormPct(x.d) : x.lim === 'B' ? ' '+rule.maxRed+'%' : '') : '—')+'</td>')
      + '<td class="ar grey-text">'+nzP4(b)+'</td><td class="ar fontB'+(chg ? ' blue-text' : '')+'"'+(ok && x.by ? ' data-tip="'+NZ_BY[x.by]+'"' : '')+'>'+(ok ? nzP4(a) : '—')+'</td></tr>';
  }).join('') + '<tr class="fontB"><td class="al fontB" colspan="2">TOTAL</td><td class="ar fontB"'+(Object.keys(pin).length ? ' data-tip="Upper of the normalized rows plus the held Final Conc"' : '')+'>'+nzP4(sumU)+'</td><td class="ar fontB">'+(r.sumM == null ? '—' : nzP4(r.sumM))+'</td><td></td>'
    + '<td class="ar fontB grey-text">'+nzP4(now)+'</td><td class="ar fontB">'+(ok ? '100.0000' : '—')+'</td></tr>');
  // 계산 단계 — 반복(고정 → 비례) · 반올림 배분, 접어서 봄
  var it = ok && r.iters.length;
  $('#nzStepsBar').toggle(!!it).find('.nzStepsIc').text(NZ.steps ? 'expand_less' : 'expand_more');
  $('#nzSteps').toggle(!!it && NZ.steps).find('tbody').html(!it ? '' : r.iters.map(function(x){
    function nm(ids){ return ids.length ? ids.map(nzName).join(', ') : '—'; }
    return '<tr><td class="ac">'+x.n+'</td><td class="al">'+nm(x.fixed)+'</td><td class="ar">'+nzP4(x.T)+'</td><td class="ar">'+nzP4(x.R)+'</td><td class="ar">'+nzP4(x.S)+'</td><td class="ar">'+(x.r == null ? '—' : (x.r * 100).toFixed(4)+'%')+'</td><td class="al">'+(x.newly.length ? nm(x.newly) : x.r == null ? '—' : 'Proportional')+'</td></tr>';
  }).join('') + (r.round ? '<tr><td class="ac">—</td><td class="al" colspan="6">Rounding — '+r.round.residual+' × 0.0001% to '+(r.round.alloc.length ? r.round.alloc.map(nzName).join(', ') : '—')+'</td></tr>' : ''));
  function b(cls, icon, lbl, off){ return '<a href="javascript:;" class="waves-effect waves-light hBtn '+cls+(off ? ' disabled' : '')+'"><i class="material-symbols-outlined left">'+icon+'</i><span class="label">'+lbl+'</span></a>'; }
  $('#nzBtns').html(b('modal-close mr10', 'close', 'Cancel') + b('hBlue jsNzApply', 'check', o.applyLbl || 'Apply', !ok));
}


// ── Normalization Rule Master — Active 는 읽기 전용, Create New Version → 초안(값 · Threshold · 변경 사유) → Activate ──
//   검사(가이드 02): Threshold 는 0 초과 100 이하 · 소수 4자리 · 중복 금지, Max Reduction · Hazard Cutoff 는 0–100
var NR = {ed:null, back:null};   // ed = 새 버전 초안(입력값 문자열) · back = 닫으면 다시 열 Normalize (규칙이 바뀌었으면 새 규칙으로 다시 계산)
function nrOpen(back){
  NR.ed = null; NR.bh = ''; NR.back = back || null;
  var m = M.Modal.getInstance($('#nrModal')[0]); if(m) m.options.onCloseEnd = nrClosed;
  nrRender(); $('#nrModal').modal('open');
}
function nrClosed(){ var b = NR.back; NR.back = null; NR.ed = null; if(b) nzOpen(b); }
function nrNum(v){ v = $.trim(String(v == null ? '' : v)); return v !== '' && isFinite(+v) ? +v : null; }
function nrPct(v){ return v == null || v === '' ? '—' : String(+v); }
function nrIssues(d){
  var bad = {}, out = [], a = CMP_NORM_RULE;
  var mr = nrNum(d.maxRed), hc = nrNum(d.hazCut);
  if(mr == null || mr < 0 || mr > 100){ bad.maxRed = 1; out.push('Max Reduction must be 0–100%'); }
  if(hc == null || hc < 0 || hc > 100){ bad.hazCut = 1; out.push('Hazard Cutoff must be 0–100%'); }
  var seen = {};
  d.thr.forEach(function(t, i){
    var v = nrNum(t);
    if(v == null || v <= 0 || v > 100 || !cmpNormIsTk(v)){ bad['t'+i] = 1; out.push('Threshold must be above 0 and up to 100% (4 decimals)'); return; }
    if(seen[v] != null){ bad['t'+i] = 1; bad['t'+seen[v]] = 1; out.push('Duplicate threshold '+v+'%'); }
    seen[v] = i;
  });
  if(!$.trim(d.reason)){ bad.reason = 1; out.push('Change Reason required'); }
  var thr = nrThr(d.thr);
  if(!out.length && mr === a.maxRed && hc === a.hazCut && !!d.allHazEx === !!a.allHazEx && thr.join() === a.thr.slice().sort(function(x, y){ return y - x; }).join()) out.push('No change vs '+a.ver);
  return {bad:bad, list:out};
}
function nrThr(list){ var o = []; list.forEach(function(t){ var v = nrNum(t); if(v != null && v > 0 && o.indexOf(v) < 0) o.push(v); }); return o.sort(function(x, y){ return y - x; }); }
// Threshold 가 쓰이는 Upper 범위 — Upper 이하에서 가장 큰 Threshold
function nrRange(v, sorted){ var i = sorted.indexOf(v); return i < 0 ? '—' : i === 0 ? 'Upper ≥ '+v : v+' ≤ Upper < '+sorted[i - 1]; }
function nrRender(){
  var a = CMP_NORM_RULE, d = NR.ed, iss = d ? nrIssues(d) : {bad:{}, list:[]}, nx = 'v'+(CMP_NORM_VERS.length + 1), bad = iss.bad;
  function fld(l, v, tip, w, ed){ return '<div class="col s2 ar pl0">'+l+'</div><div class="col s'+(w || 4)+(ed ? '' : ' val')+'"><div class="fLine vCenter">'+v+(tip ? '<i class="material-icons helpTooltip ml5" data-tip="'+tip+'">help</i>' : '')+'</div></div>'; }
  function inp(f, v, w){ return '<div class="aniInput inNumIn" style="width:'+(w || 120)+'px"><input type="text" class="browser-default ar jsNrIn'+(bad[f] ? ' inNeed' : '')+'" data-f="'+f+'" value="'+apEsc(v)+'" placeholder="—"><span class="focus-border"></span></div>'; }
  var ver = d ? '<span class="fontM">'+nx+'</span><span class="roundBox bdBlue ml10">DRAFT</span><span class="grey-text ml10">from '+a.ver+'</span>' : '<span class="fontM">'+a.ver+'</span><span class="roundBox bdGreen ml10">ACTIVE</span>';
  var ex = d ? '<label class="fLine vCenter ht25"><input type="checkbox" class="filled-in jsNrEx"'+(d.allHazEx ? ' checked' : '')+'/><span>Enabled</span></label>' : (a.allHazEx ? 'Enabled' : 'Disabled');
  $('#nrSum').html('<div class="row">'+fld('Rule ID', a.id)+fld('Version', ver)+'</div>'
    + '<div class="row">'+fld('Effective From', d ? '<span class="grey-text">On activation</span>' : a.eff)+fld('Precision', '<span data-tip="Fixed by the calculation engine, not changed by a new rule version">'+a.dp+' decimals, 0.0001%</span>')+'</div>'
    + '<div class="row">'+fld('Max Reduction', d ? inp('maxRed', d.maxRed)+'<span class="ml5">%</span>' : a.maxRed+'%', 'Conc may go down to Upper × (100 − this)%', 4, d)
      + fld('Hazard Cutoff', d ? inp('hazCut', d.hazCut)+'<span class="ml5">%</span>' : a.hazCut+'%', 'A hazardous substance with Upper ≤ this is held at its Upper', 4, d)+'</div>'
    + '<div class="row">'+fld('All Hazardous Exception', ex, 'When every substance is hazardous and below the cutoff, none is held at its Upper', 4, d)+'</div>'   // Boundary 줄은 뺌 — 아래 Threshold 표 Applies When 이 같은 내용 (hoo 2026-12-17 화면 정리)
    + (d ? '<div class="row">'+fld('Change Reason', '<div class="aniInput wFull"><input type="text" class="browser-default jsNrIn'+(bad.reason ? ' inNeed' : '')+'" data-f="reason" value="'+apEsc(d.reason)+'" placeholder="Reason for the new version"><span class="focus-border"></span></div>', '', 10, d)+'</div>' : ''));
  // Threshold Values — 초안에선 입력 순서 그대로(입력하다 줄이 튀지 않게), 범위는 맞는 값으로 계산
  var list = d ? d.thr : a.thr.slice().sort(function(x, y){ return y - x; }), sorted = d ? nrThr(d.thr) : list;
  $('#nrThrBar').html(d ? itBtn('jsNrAdd', 'add', 'Add Threshold') : '');
  $('#nrThrHead').prev('colgroup').html('<col style="width:15%;"><col style="width:auto;">'+(d ? '<col style="width:60px;">' : ''));
  $('#nrThrHead').html('<tr><th class="ar nowrap">Threshold %</th><th class="al">Applies When</th>'+(d ? '<th class="ac"></th>' : '')+'</tr>');
  $('#nrThrBody').html(list.length ? list.map(function(t, i){
    var v = nrNum(t), base = a.thr.indexOf(v) >= 0;
    return '<tr><td class="ar">'+(d ? '<div class="fLine vCenter" style="justify-content:flex-end">'+inp('t'+i, t)+'</div>' : nrPct(t))+'</td>'
      + '<td class="al'+(d && !bad['t'+i] && !base ? ' blue-text' : '')+'">'+(bad['t'+i] ? '—' : nrRange(v, sorted))+'</td>'
      + (d ? '<td class="ac"><a href="javascript:;" class="jsNrDel" data-i="'+i+'" data-tip="Remove"><i class="material-symbols-outlined tiny">close</i></a></td>' : '')+'</tr>';
  }).join('') : '<tr><td colspan="'+(d ? 3 : 2)+'" class="ac grey-text">No threshold — protected minimum from hazard lock, max reduction and Lower only</td></tr>');
  // Version History — 최신 위, 초안이면 맨 위에 DRAFT 줄(Active 와 다른 값은 파랑)
  var vs = CMP_NORM_VERS.slice().reverse().map(function(x, i){ var nxt = CMP_NORM_VERS[CMP_NORM_VERS.length - i]; return $.extend({st:i ? 'SUPERSEDED' : 'ACTIVE', to:i && nxt ? nxt.eff : ''}, x); });
  if(d) vs.unshift({ver:nx, st:'DRAFT', eff:'', maxRed:nrNum(d.maxRed), hazCut:nrNum(d.hazCut), allHazEx:d.allHazEx, thr:sorted, reason:d.reason});
  var cls = {ACTIVE:'bdGreen', SUPERSEDED:'bdGray', DRAFT:'bdBlue'};
  $('#nrVh').html(vs.map(function(x){
    var dr = x.st === 'DRAFT';
    function c(f, v, al){ var chg = dr && (f === 'thr' ? x.thr.join() !== a.thr.slice().sort(function(p, q){ return q - p; }).join() : x[f] !== a[f]); return '<td class="'+(al || 'ar')+(chg ? ' blue-text fontM' : '')+'">'+v+'</td>'; }
    return '<tr'+(x.st === 'SUPERSEDED' ? ' class="refOld"' : '')+'><td class="al fontM">'+x.ver+'</td><td class="ac"><span class="roundBox '+cls[x.st]+'">'+x.st+'</span></td>'
      + '<td class="ac nowrap">'+(dr ? '—' : x.eff+' ~ '+(x.to || ''))+'</td>'+c('maxRed', nrPct(x.maxRed)+'%')+c('hazCut', nrPct(x.hazCut)+'%')+c('allHazEx', x.allHazEx ? 'Enabled' : 'Disabled', 'ac')
      + c('thr', x.thr.length ? x.thr.join(' · ') : '—', 'al')+'<td class="al">'+apEsc(x.reason || '—')+'</td></tr>';
  }).join(''));
  function b(cls, icon, lbl, tip){ return '<a href="javascript:;" class="waves-effect waves-light hBtn '+cls+'"'+(tip ? ' data-tip="'+tip+'"' : '')+'><i class="material-symbols-outlined left">'+icon+'</i><span class="label">'+lbl+'</span></a>'; }
  var bh = d
    ? b('jsNrCancel mr10', 'close', 'Cancel') + b('hBlue jsNrAct', 'check', 'Activate '+nx, 'Draft → Review → Activate — this prototype activates immediately')
    : b('modal-close mr10', 'close', 'Close') + b('hBlue jsNrNew', 'add', 'Create New Version', 'The active version is never edited — a new version replaces it');
  if(bh !== NR.bh){ NR.bh = bh; $('#nrBtns').html(bh); }   // 버튼이 그대로면 안 건드림 — 입력 뒤 바로 누른 Activate 클릭이 사라지지 않게
}
function nrNew(){ var a = CMP_NORM_RULE; NR.ed = {maxRed:String(a.maxRed), hazCut:String(a.hazCut), allHazEx:!!a.allHazEx, thr:a.thr.slice().sort(function(x, y){ return y - x; }).map(String), reason:''}; nrRender(); }
// 입력칸 → 초안 (다시 그리기 전에 늘 DOM 에서 읽음 — Tab 으로 옮겨 가도 값이 안 사라지게)
function nrSync(){
  var d = NR.ed; if(!d) return;
  $('#nrModal .jsNrIn').each(function(){ var f = String($(this).data('f')), v = $(this).val(); if(/^t\d+$/.test(f)) d.thr[+f.slice(1)] = $.trim(v); else d[f] = f === 'reason' ? v : $.trim(v); });
  var $x = $('#nrModal .jsNrEx'); if($x.length) d.allHazEx = $x.prop('checked');
}
function nrRerender(){ setTimeout(function(){ var f = $(document.activeElement).filter('.jsNrIn').data('f'); nrRender(); if(f != null) $('#nrModal .jsNrIn[data-f="'+f+'"]').focus(); }, 0); }
function nrAct(){
  var d = NR.ed; if(!d) return;
  nrSync(); var is = nrIssues(d).list;
  if(is.length){ nrRender(); tlToast({html:'Check failed — '+is[0]+(is.length > 1 ? ' …' : ''), type:'warn'}); return; }
  var was = cmpNormLbl(), n = CMP_NORM_VERS.length + 1;
  cmpNormActivate({id:CMP_NORM_RULE.id, ver:'v'+n, n:n, eff:bwNow().slice(0, 10), maxRed:nrNum(d.maxRed), hazCut:nrNum(d.hazCut), allHazEx:!!d.allHazEx, thr:nrThr(d.thr), dp:CMP_NORM_RULE.dp, reason:$.trim(d.reason)});
  NR.ed = null; nrRender();
  if(typeof FR !== 'undefined' && FR && typeof frRender === 'function') frRender(); else if(typeof bwRender === 'function') bwRender();
  tlToast({html:cmpNormLbl()+' active (was '+was+') — Conc normalized with '+was+' is marked STALE: normalize again', type:'ok'});
}

$(function(){
  $('#nzBtns').on('click', '.jsNzApply:not(.disabled)', nzApply);
  $('#nzStepsBar').on('click', function(e){ if($(e.target).is('.helpTooltip')) return; NZ.steps = !NZ.steps; nzRender(); });   // 도움말 아이콘은 펼치지 않음
  $('#nzSum').on('click', '.jsNzRule', function(){ var o = NZ.opt; $('#nzModal').modal('close'); setTimeout(function(){ nrOpen(o); }, 250); });
  var $r = $('#nrModal');
  $r.on('click', '.jsNrNew', nrNew);
  $r.on('click', '.jsNrCancel', function(){ NR.ed = null; nrRender(); });
  $r.on('click', '.jsNrAct', nrAct);
  $r.on('click', '.jsNrAdd', function(){ nrSync(); NR.ed.thr.push(''); nrRender(); $('#nrThrBody .jsNrIn').last().focus(); });
  $r.on('click', '.jsNrDel', function(){ nrSync(); NR.ed.thr.splice(+$(this).data('i'), 1); nrRender(); });
  $r.on('change', '.jsNrEx, .jsNrIn', function(){ nrSync(); nrRerender(); });
});

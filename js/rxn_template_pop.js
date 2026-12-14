/* Reaction Template Master — 상세 · 작성 팝업 (수정 요청 19~25장 · 33장)
 *  apis_rxntpl_pop.html?id=ROP-001[&v=3]  |  ?new=1
 *  카드: Basic Information → Default Conditions → Reaction Lines → Expected Products → Applicability → Assessment Rules → Version History
 *  입력 방식(20 · 22장): MASTER SEARCH(성분 · Compliance Item — 검색해서 고르기만, 자유 입력 없음) · DROPDOWN · KEY-IN · FREE TEXT · SYSTEM(ID · Version · Status · 이력)
 *  고칠 수 있는 건 Draft 뿐 — Active 는 New Version(Draft) 으로만. 화면은 작업본(RT.w)을 고치고 Save Draft 때 Master(RXT)에 반영
 *  Template 에 두지 않는 것: 실제 D4 농도 · SiH 결과 · PCAA Yes/No · 최종 Analogy Category (그건 Item Composition 맥락의 Technical Assessment)
 */
var RT = {t:null, w:null, ver:null, dirty:false, issues:null, pick:null};
var RT_QS = new URLSearchParams(location.search);

function rtEd(){ return RT.w.st === 'DRAFT'; }
function rtSaved(){ return !!RT.t && RT.t.vers.indexOf(RT.ver) > -1; }
// 저장된 Version 을 화면에 올림 — Draft 면 작업본(복사본)으로
function rtLoad(t, v){
  RT.t = t; RT.ver = v; RT.w = v.st === 'DRAFT' ? rxtClone(v) : v; RT.dirty = false; RT.issues = null;
  rtRender();
}
function rtTouch(){ RT.dirty = true; RT.issues = null; }
function rtNotify(){ try { if(window.opener && window.opener.rxtListRefresh) window.opener.rxtListRefresh(); } catch(e){} }

// ── 입력 칸 ──
function rtAttr(v){ return rxtEsc(v == null ? '' : v).replace(/"/g, '&quot;'); }
function rtInp(f, v, o){ o = o || {};
  return '<div class="aniInput'+(o.cls ? ' '+o.cls : '')+'"><input type="'+(o.type || 'text')+'" class="browser-default '+(o.al || 'al')+' jsRtSet" data-f="'+f+'"'+(o.arr ? ' data-arr="'+o.arr+'" data-i="'+o.i+'"' : '')
       + ' value="'+rtAttr(v)+'"'+(o.ph ? ' placeholder="'+o.ph+'"' : '')+' autocomplete="off"><span class="focus-border"></span></div>'; }
function rtSel(f, opts, v, o){ o = o || {};
  return '<select class="browser-default ht25 jsRtSet" data-f="'+f+'"'+(o.arr ? ' data-arr="'+o.arr+'" data-i="'+o.i+'"' : '')+'>'
       + (o.blank != null ? '<option value="">'+o.blank+'</option>' : '')
       + opts.map(function(x){ return '<option'+(x === v ? ' selected' : '')+'>'+x+'</option>'; }).join('')+'</select>'; }
function rtTxt(v){ return rxtEsc(v) || '—'; }
function rtRow(cells){   // [[label, html], [label, html]] — 한 줄에 둘
  return '<div class="row">'+cells.map(function(c){ return '<div class="col s2 ar pl0">'+c[0]+'</div><div class="col '+(cells.length === 1 ? 's10' : 's4')+(c[2] ? '' : ' val')+'">'+c[1]+'</div>'; }).join('')+'</div>'; }
function rtReq(l){ return '<span class="essential">*</span>'+l; }
function rtHelp(t){ return ' <i class="material-icons helpTooltip" data-tip="'+t+'">help</i>'; }
// MASTER SEARCH 칸 — 고른 값 + 검색(다시 고르기) · 지우기
function rtPickCell(kind, f, sub, opt){
  if(!rtEd()) return sub ? rxtEsc(sub.name)+' <span class="font13 grey-text ml5">'+sub.cas+'</span>' : '—';
  return '<div class="fLine vCenter rtPick">'+(sub ? '<span>'+rxtEsc(sub.name)+'</span><span class="font13 grey-text ml5">'+sub.cas+'</span>' : '<span class="grey-text">'+(opt || 'Not selected')+'</span>')
       + '<a href="javascript:;" class="ml10 jsRtPick" data-kind="'+kind+'" data-f="'+f+'" data-tip="Search the Substance Master"><i class="material-symbols-outlined tiny">search</i></a>'
       + (sub ? '<a href="javascript:;" class="ml5 jsRtPickClear" data-f="'+f+'" data-tip="Clear"><i class="material-symbols-outlined tiny">close</i></a>' : '')+'</div>';
}

// ── 카드 ──
function rtRenderHead(){
  var w = RT.w, id = RT.t ? RT.t.id : null;
  $('#rtTit').text(id ? '['+id+'] '+(w.name || 'Untitled') : 'New Reaction Template');
  $('#rtHdrSt').attr('class', 'roundBox '+RXT_ST[w.st][0]).text(RXT_ST[w.st][1]);
  document.title = (id || 'New Reaction Template')+' — APIS MPM';
}
function rtRenderBasic(){
  var w = RT.w, ed = rtEd(), id = RT.t ? RT.t.id : null;
  var ver = 'v'+w.v+' '+rxtChip(w.st, 'ml5')+(w.from ? '<span class="font13 grey-text ml10">from v'+w.from+'</span>' : '');
  $('#rtBasic').html(
      rtRow([['Template ID'+rtHelp('Assigned by the system on the first save — stays the same across versions'), id ? '<span class="fontM">'+id+'</span>' : '<span class="grey-text">Assigned on first save</span>'],
             ['Version · Status', '<div class="fLine vCenter">'+ver+'</div>']])
    + rtRow([[rtReq('Template Name'), ed ? rtInp('name', w.name, {ph:'Technology-readable reusable template name'}) : rtTxt(w.name), ed],
             [rtReq('Reaction Type')+rtHelp('Chemistry classification — not the same as Process Type'), ed ? rtSel('type', RXT_TYPES, w.type, {blank:'— Select —'}) : rtTxt(w.type), ed]])
    + rtRow([['Description', ed ? rtInp('desc', w.desc, {ph:'Purpose, chemistry boundary, assumptions or known limitations'}) : rtTxt(w.desc), ed]])
  );
}
function rtRenderCond(){
  var w = RT.w, ed = rtEd();
  function rng(a, b, unit){ return '<div class="fLine vCenter rtRng">'+rtInp(a, w[a], {al:'ar'})+'<span class="grey-text">–</span>'+rtInp(b, w[b], {al:'ar'})+'<span class="grey-text">'+unit+'</span></div>'; }
  $('#rtCond').html(
      rtRow([['Default Conversion'+rtHelp('Technical default / reference offered to the Applied Reaction — never the final Reaction Product concentration'),
              ed ? '<div class="fLine vCenter rtRng">'+rtInp('conv', w.conv, {al:'ar'})+'<span class="grey-text">%</span></div>' : rxtConv(w), ed],
             ['Catalyst / Initiator', rtPickCell('sub', 'cat', w.cat, 'None'), ed]])
    + rtRow([['Temperature', ed ? rng('tFrom', 'tTo', '°C') : rxtTemp(w), ed], ['Reaction Time', ed ? rng('hFrom', 'hTo', 'h') : rxtTime(w), ed]])
    + rtRow([['Pressure / Atmosphere', ed ? '<div class="fLine vCenter rtRng">'+rtInp('pressure', w.pressure, {al:'ar'})+'<span class="grey-text">bar</span>'+rtSel('atm', RXT_ATM, w.atm, {blank:'— Atmosphere —'})+'</div>'
                                           : ([w.pressure ? w.pressure+' bar' : '', w.atm].filter(Boolean).join(' · ') || '—'), ed],
             ['pH / Solvent / Other', ed ? rtInp('other', w.other) : rtTxt(w.other), ed]])
    + rtRow([['Condition Notes', ed ? rtInp('notes', w.notes) : rtTxt(w.notes), ed]])
  );
}
function rtSubCell(s){ return '<span class="fontM">'+rxtEsc(s.name)+'</span><div class="font13 grey-text">'+s.cas+' · '+s.id+'</div>'; }
function rtDel(arr, i){ return '<td class="ac"><a href="javascript:;" class="jsRtDel" data-arr="'+arr+'" data-i="'+i+'" data-tip="Remove"><i class="material-symbols-outlined tiny">close</i></a></td>'; }
function rtAddBtn(kind, arr, lbl){ return rtEd() ? '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall jsRtAdd" data-kind="'+kind+'" data-arr="'+arr+'"><i class="material-symbols-outlined left">add</i><span class="label">'+lbl+'</span></a>' : ''; }
function rtRenderLines(){
  var w = RT.w, ed = rtEd();
  $('#rtLineBar').html(rtAddBtn('sub', 'lines', 'Add Reaction Line'));
  $('#rtLineTbody').html(w.lines.length ? w.lines.map(function(l, i){ var o = {arr:'lines', i:i};
    return '<tr><td class="al">'+rtSubCell(l.sub)+'</td>'
         + (ed ? '<td class="al">'+rtSel('role', RXT_ROLES, l.role, o)+'</td><td class="al">'+rtInp('fg', l.fg, o)+'</td><td class="al">'+rtSel('beh', RXT_BEH, l.beh, $.extend({blank:'—'}, o))+'</td>'
               + '<td class="ar">'+rtInp('res', l.res, $.extend({al:'ar', cls:'rtNum'}, o))+'</td><td class="al">'+rtSel('match', RXT_MATCH, l.match, $.extend({blank:'—'}, o))+'</td><td class="al">'+rtInp('note', l.note, o)+'</td>'+rtDel('lines', i)
               : '<td class="al">'+l.role+'</td><td class="al">'+rtTxt(l.fg)+'</td><td class="al">'+rtTxt(l.beh)+'</td><td class="ar">'+(l.res === '' || l.res == null ? '—' : l.res)+'</td><td class="al">'+rtTxt(l.match)+'</td><td class="al">'+rtTxt(l.note)+'</td><td></td>')
         + '</tr>'; }).join('') : '<tr><td colspan="8" class="ac grey-text">No reaction lines</td></tr>');
}
function rtRenderProds(){
  var w = RT.w, ed = rtEd();
  $('#rtProdBar').html(rtAddBtn('sub', 'prods', 'Add Expected Product'));
  $('#rtProdTbody').html(w.prods.length ? w.prods.map(function(p, i){ var o = {arr:'prods', i:i};
    return '<tr><td class="al">'+rtSubCell(p.sub)+'</td>'
         + (ed ? '<td class="al">'+rtSel('role', RXT_PROLE, p.role, o)+'</td><td class="ar">'+rtInp('yield', p.yield, $.extend({al:'ar', cls:'rtNum'}, o))+'</td><td class="al">'+rtSel('origin', RXT_ORIGIN, p.origin, $.extend({blank:'—'}, o))+'</td>'
               + '<td class="al">'+rtSel('ctype', RXT_CTYPE, p.ctype, $.extend({blank:'—'}, o))+'</td><td class="al">'+rtInp('note', p.note, o)+'</td>'+rtDel('prods', i)
               : '<td class="al">'+p.role+'</td><td class="ar">'+(p.yield === '' || p.yield == null ? '—' : p.yield)+'</td><td class="al">'+rtTxt(p.origin)+'</td><td class="al">'+rtTxt(p.ctype)+'</td><td class="al">'+rtTxt(p.note)+'</td><td></td>')
         + '</tr>'; }).join('') : '<tr><td colspan="7" class="ac grey-text">No expected products</td></tr>');
}
function rtRenderScopes(){
  var w = RT.w, ed = rtEd();
  $('#rtScopeBar').html(rtAddBtn('ci', 'scopes', 'Add Scope'));
  $('#rtScopeTbody').html(w.scopes.length ? w.scopes.map(function(s, i){ var o = {arr:'scopes', i:i}, c = rxtCi(s.ci) || {name:'', plants:[], mats:[]};
    return '<tr><td class="al"><span class="fontM">'+s.ci+'</span><div class="font13 grey-text">'+rxtEsc(c.name)+'</div></td>'
         + (ed ? '<td class="al">'+rtSel('plant', ['ALL'].concat(c.plants), s.plant, o)+'</td><td class="al">'+rtSel('mat', ['ALL'].concat(c.mats), s.mat, o)+'</td><td class="al">'+rtSel('variant', ['ALL'].concat(RXT_VARIANT), s.variant, o)+'</td>'
               + '<td class="al">'+rtInp('from', s.from, $.extend({cls:'rtDate', ph:'YYYY-MM-DD'}, o))+'</td><td class="al">'+rtInp('to', s.to, $.extend({cls:'rtDate', ph:'YYYY-MM-DD'}, o))+'</td><td class="al">'+rtInp('note', s.note, o)+'</td>'+rtDel('scopes', i)
               : '<td class="al">'+s.plant+'</td><td class="al">'+s.mat+'</td><td class="al">'+s.variant+'</td><td class="al nowrap">'+(s.from || '—')+'</td><td class="al nowrap">'+(s.to || '—')+'</td><td class="al">'+rtTxt(s.note)+'</td><td></td>')
         + '</tr>'; }).join('') : '<tr><td colspan="8" class="ac grey-text">No applicability scope — at least one Compliance Item is required</td></tr>');
  // Effective From / To = 달력에서 고르기 (Materialize datepicker — 고르면 change 로 값이 들어옴)
  if(ed) $('#rtScopeTbody .rtDate input').each(function(){ try { M.Datepicker.init(this, {format:'yyyy-mm-dd', autoClose:true, showClearBtn:true, container:document.body}); } catch(e){} });
}
function rtRenderRules(){
  var r = RT.w.rules, ed = rtEd();
  function f(k, opts){ return ed ? rtSel('rules.'+k, opts, r[k]) : rtTxt(r[k]); }
  var lock = '<span class="roundBox bdGray ml10" data-tip="Client-defined rule — not editable per template">Client rule</span>';
  $('#rtRuleSih').html(
      rtRow([['SiH Assessment Applicable?', f('sih', RXT_SIH), ed], ['Expected SiH Chemistry', f('sihChem', RXT_SIH_CHEM), ed]])
    + rtRow([['Default Evidence Requirement', f('sihEv', RXT_SIH_EV), ed]]));
  $('#rtRulePcaa').html(
      rtRow([['Trigger Substance', '<div class="fLine vCenter">Octamethylcyclotetrasiloxane (D4) <span class="font13 grey-text ml5">556-67-2</span>'+lock+'</div>'],
             ['Trigger Band', '<div class="fLine vCenter">'+r.pcaaLo+'% (250 ppm) – '+r.pcaaHi+'%'+lock+'</div>']]));
  $('#rtRuleAna').html(
      rtRow([['Default Guidance', f('ana', RXT_ANA), ed], ['Preferred Category', f('anaCat', RXT_ANA_CAT), ed]])
    + rtRow([['Guidance Notes', ed ? rtInp('rules.anaNote', r.anaNote) : rtTxt(r.anaNote), ed]]));
}
function rtRenderHist(){
  var vers = RT.t ? RT.t.vers.slice().reverse() : [RT.w];
  $('#rtHistBar').html(rtEd() && rtSaved() ? '<a href="javascript:;" class="waves-effect hBtn hSmall hGrey" id="rtDiscardBtn"><i class="material-symbols-outlined left">delete</i><span class="label">Discard Draft</span></a>' : '');
  $('#rtHistTbody').html(vers.map(function(v){ var on = v === RT.ver || (!RT.t && v === RT.w);
    return '<tr class="'+(on ? 'on' : 'cPointer jsRtVer')+'" data-v="'+v.v+'"><td class="al fontM nowrap">v'+v.v+'</td><td class="al nowrap">'+rxtChip(v.st)+'</td>'
         + '<td class="al nowrap">'+(rtSaved() || v !== RT.w ? v.at : '—')+'</td><td class="al nowrap">'+v.by+'</td><td class="al">'+rtTxt(v.sum || (v.st === 'DRAFT' ? '' : ''))+'</td></tr>'; }).join(''));
}
// 왼쪽 아래 버튼 — 상태마다 할 수 있는 것만
function rtRenderBar(){
  var w = RT.w, act = RT.t ? rxtActive(RT.t) : null, h = '';
  function btn(id, ico, lbl, cls, tip, off){ return '<div class="mb10"><a href="javascript:;" id="'+id+'" class="waves-effect waves-light hBtn'+(cls ? ' '+cls : '')+(off ? ' disabled' : '')+'"'+(tip ? ' data-tip="'+tip+'"' : '')+'><i class="material-symbols-outlined left">'+ico+'</i><span class="label">'+lbl+'</span></a></div>'; }
  if(w.st === 'DRAFT'){
    if(act) h += btn('rtCmpBtn', 'compare_arrows', 'Compare', '', 'Differences vs v'+act.v+' Active');
    h += btn('rtValBtn', 'fact_check', 'Validate') + btn('rtSaveBtn', 'save', 'Save Draft')
       + btn('rtActBtn', 'verified', 'Activate', 'hBlue', act ? 'v'+act.v+' becomes Superseded — Applied Reactions keep the version they reference' : '');
  } else if(w.st === 'ACTIVE'){
    var d = rxtDraft(RT.t);
    h += btn('rtObsBtn', 'block', 'Set Obsolete', '', 'No longer selectable for new Applied Reactions')
       + btn('rtNewVerBtn', d ? 'edit' : 'add', d ? 'Open v'+d.v+' Draft' : 'New Version', 'hBlue', d ? '' : 'An Active template is never edited in place — changes go into a new Draft version');
  }
  $('#rtBar').html(h).find('.mb10').last().removeClass('mb10');
}
function rtRenderIssues(){
  var is = RT.issues;
  $('#rtIssues').html(is && is.length ? is.map(function(x){ return '<div class="rtIssue jsRtGo" data-target="'+x.card+'"><i class="material-symbols-outlined tiny">warning</i><span>'+x.msg+'</span></div>'; }).join('') : '').toggle(!!(is && is.length));
}
function rtRender(){
  rtRenderHead(); rtRenderBasic(); rtRenderCond(); rtRenderLines(); rtRenderProds(); rtRenderScopes(); rtRenderRules(); rtRenderHist(); rtRenderBar(); rtRenderIssues();
}

// ── 검증 (21 · 22 · 25장) ──
function rtNumBad(v, lo, hi){ if(v === '' || v == null) return false; var n = +v; return isNaN(n) || n < lo || n > hi; }
function rtCheck(forActivate){
  var w = RT.w, is = [];
  function add(card, msg){ is.push({card:card, msg:msg}); }
  if(!$.trim(w.name)) add('rtCard_1', 'Template Name is required');
  else if(RXT.some(function(t){ return t !== RT.t && rxtHead(t).name.toLowerCase() === $.trim(w.name).toLowerCase(); })) add('rtCard_1', 'Template Name is already used by another template');
  if(!w.type) add('rtCard_1', 'Reaction Type is required');
  if(rtNumBad(w.conv, 0, 100)) add('rtCard_2', 'Default Conversion must be a number between 0 and 100');
  [['tFrom', 'tTo', 'Temperature'], ['hFrom', 'hTo', 'Reaction Time']].forEach(function(x){
    if(rtNumBad(w[x[0]], -273, 9999) || rtNumBad(w[x[1]], -273, 9999)) add('rtCard_2', x[2]+' must be numeric');
    else if(w[x[0]] !== '' && w[x[1]] !== '' && w[x[0]] != null && w[x[1]] != null && +w[x[0]] > +w[x[1]]) add('rtCard_2', x[2]+' — From is above To');
  });
  if(rtNumBad(w.pressure, 0, 9999)) add('rtCard_2', 'Pressure must be numeric');
  w.lines.forEach(function(l){ if(rtNumBad(l.res, 0, 100)) add('rtCard_3', l.sub.name+' — Default Residual must be between 0 and 100'); });
  var dupL = {}; w.lines.forEach(function(l){ var k = l.sub.id+'|'+l.role; if(dupL[k]) add('rtCard_3', l.sub.name+' — listed twice as '+l.role); dupL[k] = 1; });
  w.prods.forEach(function(p){ if(rtNumBad(p.yield, 0, 100)) add('rtCard_4', p.sub.name+' — Reference Yield must be between 0 and 100'); });
  if(!w.scopes.length) add('rtCard_5', 'At least one Applicability Compliance Item is required');
  var dupS = {}; w.scopes.forEach(function(s){ var k = [s.ci, s.plant, s.mat, s.variant].join('|');
    if(dupS[k]) add('rtCard_5', rxtScopeTxt(s)+' — the same scope is listed twice'); dupS[k] = 1;
    if(s.from && s.to && s.from > s.to) add('rtCard_5', rxtScopeTxt(s)+' — Effective From is after Effective To'); });
  if(forActivate && w.from && RT.t){ var src = rxtVer(RT.t, w.from); if(src && !rxtDiff(src, w).length) add('rtCard_7', 'No change vs v'+src.v+' — nothing to activate'); }
  return is;
}

// ── 동작 ──
function rtSave(silent){
  var w = RT.w, is = rtCheck().filter(function(x){ return /required/.test(x.msg) && x.card === 'rtCard_1'; });   // Draft 저장엔 이름 · Reaction Type 만 있으면 됨(ID 를 붙여야 함)
  if(is.length){ RT.issues = is; rtRenderIssues(); tlToast({html:'Template Name and Reaction Type are needed to save a Draft', type:'warn'}); return false; }
  w.name = $.trim(w.name);
  if(!RT.t){ RT.t = {id:rxtNewId(w.type), vers:[]}; RXT.push(RT.t); RT.ver = rxtClone(w); RT.t.vers.push(RT.ver); }
  else { var i = RT.t.vers.indexOf(RT.ver); RT.ver = rxtClone(w); RT.t.vers[i] = RT.ver; }
  RT.dirty = false; rtNotify();
  if(!silent){ tlToast({html:rxtLbl(RT.t, w)+' Draft saved', type:'ok'}); rtRender(); }
  return true;
}
function rtActivate(){
  var is = rtCheck(true); RT.issues = is; rtRenderIssues();
  if(is.length){ tlToast({html:is.length+' issue'+(is.length === 1 ? '' : 's')+' to resolve before activation', type:'warn'}); rtGo(is[0].card); return; }
  var act = RT.t ? rxtActive(RT.t) : null;
  function go(sum){
    if(!rtSave(true)) return;
    rxtActivate(RT.t, RT.ver, sum); rtNotify();
    tlToast({html:rxtLbl(RT.t, RT.ver)+' is Active'+(act ? ' — v'+act.v+' Superseded' : ''), type:'ok'});
    rtLoad(RT.t, RT.ver);
  }
  if(act) rtAsk('Activate '+RT.t.id+' v'+RT.w.v, 'Change Summary', 'Activate', go); else go('Initial release');
}
function rtGo(card){
  var $c = $('#'+card); if(!$c.length) return;
  $('html, body').animate({scrollTop:$c.offset().top - parseFloat($('.contArea').css('margin-top'))}, {queue:false, duration:400});
}
function rtAsk(title, label, okLbl, done){
  $('#rtAskTit').text(title); $('#rtAskLbl').text(label); $('#rtAskOk .label').text(okLbl);
  $('#rtAskTxt').val(''); $('#rtAskModal').data('done', done).modal('open');
  setTimeout(function(){ $('#rtAskTxt').focus(); }, 250);
}
function rtCompare(){
  var act = rxtActive(RT.t), rows = rxtDiff(act, RT.w);
  $('#rtCmpTit').text(RT.t.id+' — v'+act.v+' Active vs v'+RT.w.v+' Draft');
  $('#rtCmpHead').html('<th class="al">Field</th><th class="al">v'+act.v+' · Active</th><th class="al">v'+RT.w.v+' · Draft</th>');
  $('#rtCmpTbody').html(rows.length ? rows.map(function(r){ return '<tr><td class="al fontM nowrap">'+r.f+'</td><td class="al">'+rxtEsc(r.a)+'</td><td class="al rtChg">'+rxtEsc(r.b)+'</td></tr>'; }).join('')
                                   : '<tr><td colspan="3" class="ac grey-text">No differences</td></tr>');
  $('#rtCmpModal').modal('open');
}

// ── MASTER SEARCH (23장) — 검색해서 고르기만. 없으면 여기서 임시 값을 만들지 않음 ──
function rtPickOpen(kind, done){
  RT.pick = {kind:kind, done:done};
  $('#rtPickTit').text(kind === 'ci' ? 'Compliance Item Master' : 'Substance Master');
  $('#rtPickQ').val('').attr('placeholder', kind === 'ci' ? 'Search — CI ID / Name / Material' : 'Search — Name / CAS / EC / Canonical ID');
  $('#rtPickHead').html(kind === 'ci' ? '<th class="al">Compliance Item</th><th class="al">Name</th><th class="al">Material</th><th class="al">Plant</th>'
                                      : '<th class="al">Substance</th><th class="al">CAS</th><th class="al">EC</th><th class="al">Canonical ID</th>');
  rtPickList(); $('#rtPickModal').modal('open');
  setTimeout(function(){ $('#rtPickQ').focus(); }, 250);
}
function rtPickList(){
  var q = $('#rtPickQ').val(), ci = RT.pick.kind === 'ci', hits = ci ? rxtCiFind(q) : cmpSubFind(q), h;
  if(!$.trim(q)){ $('#rtPickRes').hide(); return; }
  if(!hits.length) h = '<tr><td colspan="4" class="ac grey-text">'+(ci ? 'No match in the Compliance Item Master' : 'No match — a new substance goes through Request New Substance (Compliance / HazCom)')+'</td></tr>';
  else h = hits.map(function(x){
    return ci ? '<tr class="cPointer jsRtPickRow" data-id="'+x.id+'"><td class="al fontM nowrap">'+x.id+'</td><td class="al">'+rxtEsc(x.name)+'</td><td class="al nowrap">'+x.mats.join(' · ')+'</td><td class="al nowrap">'+x.plants.join(' · ')+'</td></tr>'
              : '<tr class="cPointer jsRtPickRow" data-id="'+x.id+'"><td class="al fontM">'+rxtEsc(x.name)+'</td><td class="al nowrap">'+x.cas+'</td><td class="al nowrap">'+x.ec+'</td><td class="al nowrap">'+x.id+'</td></tr>'; }).join('');
  $('#rtPickTbody').html(h); $('#rtPickRes').show();
}

$(function(){
  var t = rxtFind(RT_QS.get('id'));
  if(t) rtLoad(t, rxtVer(t, RT_QS.get('v')) || rxtHead(t));
  else { RT.t = null; RT.ver = null; RT.w = rxtBlank(); rtRender(); }

  // 값 고치기 — data-f(= 필드, rules.x 는 Assessment Rules) · data-arr / data-i(= 표의 줄)
  $(document).on('change', '.jsRtSet', function(){
    if(!rtEd()) return;
    var $e = $(this), f = String($e.data('f')), arr = $e.data('arr'), v = $e.val(), o = RT.w;
    if(arr) o = RT.w[arr][+$e.data('i')];
    else if(f.indexOf('rules.') === 0){ o = RT.w.rules; f = f.slice(6); }
    if(o[f] === v) return;
    o[f] = v; rtTouch();
    if(f === 'name') rtRenderHead();
    rtRenderIssues();
  });
  $(document).on('click', '.jsRtDel', function(){ RT.w[$(this).data('arr')].splice(+$(this).data('i'), 1); rtTouch(); rtRender(); });
  // + Add … — 먼저 Master 에서 고르고, 고른 것으로 한 줄
  $(document).on('click', '.jsRtAdd', function(){
    var arr = $(this).data('arr');
    rtPickOpen($(this).data('kind'), function(x){
      if(arr === 'lines') RT.w.lines.push({sub:{id:x.id, name:x.name, cas:x.cas}, role:'REACTANT', fg:'', beh:'Reacts', res:'', match:'Expected', note:''});
      else if(arr === 'prods') RT.w.prods.push({sub:{id:x.id, name:x.name, cas:x.cas}, role:RT.w.prods.length ? 'BYPRODUCT' : 'PRODUCT', yield:'', origin:RT.w.prods.length ? 'By-product' : 'Rxn Product', ctype:RT.w.prods.length ? 'Impurity' : 'Active', note:''});
      else RT.w.scopes.push({ci:x.id, plant:'ALL', mat:'ALL', variant:'ALL', from:rxtToday(), to:'', note:''});
      rtTouch(); rtRender();
    });
  });
  $(document).on('click', '.jsRtPick', function(){ var f = $(this).data('f'); rtPickOpen('sub', function(x){ RT.w[f] = {id:x.id, name:x.name, cas:x.cas}; rtTouch(); rtRender(); }); });
  $(document).on('click', '.jsRtPickClear', function(){ RT.w[$(this).data('f')] = null; rtTouch(); rtRender(); });
  $('#rtPickQ').on('input', rtPickList);
  $('#rtPickTbody').on('click', '.jsRtPickRow', function(){
    var id = String($(this).data('id')), x = RT.pick.kind === 'ci' ? rxtCi(id) : CMP_SUBM.find(function(s){ return s.id === id; });
    $('#rtPickModal').modal('close'); RT.pick.done(x);
  });

  // 왼쪽 아래 버튼
  $('#rtBar').on('click', '#rtValBtn', function(){
    RT.issues = rtCheck(true); rtRenderIssues();
    if(RT.issues.length){ tlToast({html:RT.issues.length+' issue'+(RT.issues.length === 1 ? '' : 's')+' found', type:'warn'}); rtGo(RT.issues[0].card); }
    else tlToast({html:'Validation passed', type:'ok'});
  });
  $('#rtBar').on('click', '#rtSaveBtn', function(){ rtSave(); });
  $('#rtBar').on('click', '#rtActBtn', rtActivate);
  $('#rtBar').on('click', '#rtCmpBtn', rtCompare);
  $('#rtBar').on('click', '#rtNewVerBtn', function(){
    var had = rxtDraft(RT.t), d = rxtNewVersion(RT.t); rtNotify();
    if(!had) tlToast({html:rxtLbl(RT.t, d)+' Draft created from v'+d.from, type:'ok'});
    rtLoad(RT.t, d); $('html, body').animate({scrollTop:0}, {queue:false, duration:300});
  });
  $('#rtBar').on('click', '#rtObsBtn', function(){
    rtAsk('Set '+rxtLbl(RT.t, RT.ver)+' Obsolete', 'Reason', 'Set Obsolete', function(rs){
      RT.ver.st = 'OBSOLETE'; RT.ver.sum = (RT.ver.sum ? RT.ver.sum+' · ' : '')+'Obsolete '+rxtToday()+': '+rs; rtNotify();
      tlToast({html:rxtLbl(RT.t, RT.ver)+' is Obsolete — existing Applied Reactions keep their reference', type:'info'}); rtLoad(RT.t, RT.ver);
    });
  });
  $('#rtAskOk').on('click', function(){
    var v = $.trim($('#rtAskTxt').val()); if(!v){ tlToast({html:$('#rtAskLbl').text()+' is required', type:'warn'}); return; }
    var done = $('#rtAskModal').data('done'); $('#rtAskModal').modal('close'); done(v);
  });
  // Version History — 다른 Version 보기 · Draft 버리기
  $('#rtHistTbody').on('click', '.jsRtVer', function(){
    var v = rxtVer(RT.t, $(this).data('v'));
    if(RT.dirty && rtEd()) tlToast({html:'Unsaved Draft changes were left behind — open v'+RT.w.v+' Draft again to continue from the last save', type:'info'});
    rtLoad(RT.t, v);
  });
  $('#rtHistBar').on('click', '#rtDiscardBtn', function(){
    var t = RT.t, lbl = rxtLbl(t, RT.ver); rxtDiscard(t, RT.ver); rtNotify();
    if(rxtFind(t.id)){ tlToast({html:lbl+' Draft discarded', type:'info'}); rtLoad(t, rxtHead(t)); }
    else { RT.t = null; RT.ver = null; RT.w = rxtBlank(); RT.dirty = false; RT.issues = null; rtRender(); tlToast({html:lbl+' Draft discarded', type:'info'}); }
  });
  $('#rtIssues').on('click', '.jsRtGo', function(){ rtGo($(this).data('target')); });
});

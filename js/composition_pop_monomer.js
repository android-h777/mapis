// Composition 상세 팝업 — Monomer Composition 카드 (참조 v265 pane-RG: MERP 하위 상태 + Monomer Composition / Polymer Breakdown, 가이드 25장 · 그림 18)
//   국가별 Legal / REACH 조성은 MERP(Product Stewardship / HazCom)가 만들고 가짐 → 여기선 상태만 읽기 전용
//   Technology 가 COMPASS 에서 쓰는 것 = Precursor · Monomer(REACH Composition) 분해 — Current / Simulated / Update
//   규칙(참조 · PPT p25-27 · 수정 요청 17장): Precursor Update 합계 ≥ 100%, Monomer Update 는 0 이상 아무 값(100% 로 맞추지 않음)
//   Simulation Source CBOM = Technology 가 고르는 원본 CBOM 버전(Active · Working Draft). 계산식은 Client TBD 라 여기서 계산하지 않음 —
//     원본별 Simulation 결과는 받은 값(MN_SIM 예시)을 보여 주기만 하고, 결과가 없는 원본은 비워 둠. 어느 원본에서 시작했는지는 Update 와 같이 남김
//   Update 는 Start Update 를 눌렀을 때만 생김 · 성분 추가는 성분 마스터 검색으로만 · REACH Comp Type 은 목록에서 고름(마스터 값은 TBD)
//   결재 = 통합 Approval 카드(mnApItems)

var MN_LEGAL = [   // 참조 그림 18 그대로
  {jur:'EU', reg:'EU REACH',   st:'Current'},
  {jur:'UK', reg:'UK REACH',   st:'Current'},
  {jur:'US', reg:'US TSCA',    st:'Generated'},
  {jur:'JP', reg:'JP CSCL',    st:'Under Review'},
  {jur:'KR', reg:'KR K-REACH', st:'Pending'},
  {jur:'TW', reg:'TW TCSCA',   st:'Pending'}
];
var MN_LEGAL_CLS = {'Current':'bdGreen', 'Generated':'bdBlue', 'Under Review':'bdOrange', 'Pending':'bdGray'};
var MN_CT = ['Active', 'Biocide', 'Bound', 'Impurity'];
// Precursor · Monomer — 이 제품(D4/D5 개환 중합 PDMS) 기준 예시값
var MN = {
  subs: [
    {sid:'000000002670', name:'Octamethylcyclotetrasiloxane (D4)', cas:'556-67-2', ct:'Active', pCur:83.9512, mCur:100.2104},
    {sid:'000000003571', name:'Decamethylcyclopentasiloxane (D5)', cas:'541-02-6', ct:'Active', pCur:15.6211, mCur:0},
    {sid:'000000003118', name:'Hexamethyldisiloxane (end-blocker)', cas:'107-46-0', ct:'Active', pCur:0.4120, mCur:0},
    {sid:'000000002910', name:'Water', cas:'7732-18-5', ct:'Active', pCur:0.1596, mCur:0}
  ],
  ver: 1, curSrc: 'CB-E14P60K-LV01-001 v4',   // 확정 버전 · 그 버전이 선 원본 CBOM
  src: null,       // {key, draft} — 고른 Simulation Source CBOM
  upd: null,       // [{sid, name, cas, ct, p, m}] — 열린 Update
  updBasis: '',    // Update 를 무엇에서 시작했나 (Creation Basis + 원본)
  updSrc: null     // Copy Simulated 로 시작했을 때 그 원본 {key, draft, id}
};
// 원본 CBOM(맥락)별 Simulation 결과 예시 — [Precursor, Monomer] (CAS 기준). 계산식은 Client TBD: 여기서 계산하지 않고 받은 값으로 봄
var MN_SIM = {
  LV01:     {'556-67-2':[84.3010, 100.2104], '541-02-6':[15.6990, 0], '107-46-0':[0.3980, 0], '7732-18-5':[0.1350, 0]},
  LV01_003: {'556-67-2':[85.0120, 100.2260], '541-02-6':[14.9880, 0], '107-46-0':[0.3980, 0], '7732-18-5':[0.1350, 0]},
  WTFD:     {'556-67-2':[84.3010, 100.2104], '541-02-6':[15.6990, 0], '107-46-0':[0.3980, 0], '7732-18-5':[0.1350, 0]},
  WTFD_002: {'556-67-2':[83.5240, 100.1930], '541-02-6':[16.4760, 0], '107-46-0':[0.3980, 0], '7732-18-5':[0.1350, 0]},
  TG01:     {'556-67-2':[84.3010, 100.2104], '541-02-6':[15.6990, 0], '107-46-0':[0.3980, 0], '7732-18-5':[0.1350, 0]}
};
function mnNum(x){ return x == null || x === '' ? '—' : (+x).toFixed(4); }
function mnLocked(){ return apLocked() || !cmpReq(); }   // 결재 중 · 요청 대상 CBOM 을 고르기 전 = 보기 모드
function mnCopy(o){ return JSON.parse(JSON.stringify(o)); }
// ── Simulation Source CBOM — 고를 수 있는 원본 = 맥락마다 Active 버전 + Working Draft (수정 요청 17A) ──
function mnSrcList(){
  var a = [];
  var r = cmpReq();
  inCtxList().forEach(function(c){
    if(r && r !== 'DIRECT' && c.key !== r) return;   // Monomer 도 CBOM 단위 — 요청이 열리면 그 CBOM 의 Active · Working Draft 만
    if(!c.noActive) a.push({key:c.key, draft:false, id:c.cbom+' '+c.ver, lbl:c.cbom+' '+c.ver+' · Active'});
    if(BW_DRAFT[c.key]) a.push({key:c.key, draft:true, id:bwDraftId(c.key), lbl:bwDraftId(c.key)+' · Working Draft'});
  });
  return a;
}
// 고른 원본(없어졌으면 기본값 = 요청 대상 플랜트에 적용되는 CBOM 의 Active, 없으면 첫 원본)
function mnSrcSel(){
  var list = mnSrcList(), s = MN.src && list.find(function(x){ return x.key === MN.src.key && x.draft === MN.src.draft; });
  if(!s){ var k = cmpReq() && cmpReq() !== 'DIRECT' ? cmpReq() : bwApplied(bwTarget(), true).key; s = list.find(function(x){ return x.key === k && !x.draft; }) || list.find(function(x){ return x.key === k; }) || list[0] || null; MN.src = s ? {key:s.key, draft:s.draft} : null; }
  return s;
}
function mnSimSet(){ var s = mnSrcSel(); return (s && MN_SIM[s.key]) || null; }
function mnSim(cas, i){ var m = mnSimSet(); return m && m[cas] ? m[cas][i] : null; }

// Update 시작 · 버리기 · 성분 추가 (참조 monomerCreateUpdate / monomerCopyCur / monomerCopySim / monomerAddSub)
function mnStart(basis){
  if(MN.upd || mnLocked()) return;
  var src = mnSrcSel();
  MN.upd = basis === 'manual' ? [] : MN.subs.map(function(s){ return {sid:s.sid, name:s.name, cas:s.cas, ct:s.ct, p:basis === 'cur' ? s.pCur : mnSim(s.cas, 0), m:basis === 'cur' ? s.mCur : mnSim(s.cas, 1)}; });
  MN.updBasis = {cur:'Copy Current', sim:'Copy Simulated'+(src ? ' · '+src.id : ''), manual:'Manual'}[basis];
  MN.updSrc = basis === 'sim' && src ? {key:src.key, draft:src.draft, id:src.id} : null;
  tlToast({html:'Monomer Composition v'+(MN.ver + 1)+' Draft started — '+MN.updBasis, type:'ok'});
  apDirty(); bwRender();
}
function mnDiscard(){ MN.upd = null; MN.updBasis = ''; MN.updSrc = null; tlToast({html:'Monomer Composition Update discarded'+(MN.ver ? ' — v'+MN.ver+' stays Current' : ''), type:'info'}); bwRender(); }
// 성분 추가 — 성분 마스터 검색(Item 카드와 같은 모달). 자유 입력 없음
function mnAddOpen(){ cmpSubPickOpen('· Monomer Composition', mnAddApply); }
function mnAddApply(s){
  if(MN.upd.some(function(u){ return u.cas === s.cas; })){ tlToast({html:s.name+' is already in this Update', type:'warn'}); return false; }
  MN.upd.push({sid:s.id, name:s.name, cas:s.cas, ct:'', p:null, m:null, added:true});
  tlToast({html:s.name+' added to the Update — set REACH Comp Type / Precursor / Monomer', type:'ok'});
  apDirty(); bwRender();
}

// 검사 · 변경 · 확정
function mnTot(f){ return (MN.upd || []).reduce(function(a, u){ return a + (u[f] == null || u[f] === '' ? 0 : +u[f]); }, 0); }
function mnCheck(){
  var is = [], pt = mnTot('p');
  if(!(MN.upd || []).length) is.push('At least one substance is required');
  else if(pt < 100 - 1e-6) is.push('Precursor total '+pt.toFixed(2)+'% (must be ≥ 100%)');
  (MN.upd || []).forEach(function(u){ if(!u.ct) is.push('REACH Comp Type required ('+u.name+')'); });
  // Working Draft 에서 시작했는데 그 초안이 버려짐 — 없는 CBOM 버전을 원본으로 남길 수 없음
  var us = MN.updSrc; if(us && us.draft && !BW_DRAFT[us.key]) is.push('Source '+us.id+' Working Draft was discarded — discard this Update and start again');
  if(MN.upd && MN.upd.length && MN.ver && !mnDiff()) is.push('No change vs Monomer Composition v'+MN.ver+' — no new version needed');
  return is;
}
function mnCurOf(u){ return u.added ? null : MN.subs.find(function(s){ return s.sid === u.sid && s.name === u.name; }) || null; }
function mnDiff(){
  if(!MN.upd) return 0;
  function v(x){ return x == null || x === '' ? '' : mnNum(x); }
  var n = MN.upd.filter(function(u){ var c = mnCurOf(u); return !c || v(c.pCur) !== v(u.p) || v(c.mCur) !== v(u.m) || c.ct !== u.ct; }).length;
  return n + MN.subs.filter(function(s){ return !MN.upd.some(function(u){ return mnCurOf(u) === s; }); }).length;
}
function mnCommit(){
  var src = mnSrcSel();
  MN.subs = MN.upd.map(function(u){ return {sid:u.sid, name:u.name, cas:u.cas, ct:u.ct, pCur:+u.p || 0, mCur:+u.m || 0}; });
  MN.ver++; MN.curSrc = MN.updSrc ? MN.updSrc.id : (MN.curSrc || (src ? src.id : ''));
  MN.upd = null; MN.updBasis = ''; MN.updSrc = null;
}
function mnApItems(){
  if(!MN.upd) return [];
  var n = mnDiff();
  return [{card:'pjContCard_5', cardLbl:'Monomer Composition', target:'Monomer Composition / Polymer Breakdown',
           change:(MN.ver ? 'v'+MN.ver+' → v'+(MN.ver + 1)+' · '+(n ? n+' substance'+(n > 1 ? 's' : '')+' changed' : 'no changes yet') : 'New v1 · '+MN.upd.length+' substance'+(MN.upd.length === 1 ? '' : 's'))+' · '+MN.updBasis,
           issues:mnCheck(), commit:mnCommit, done:'Monomer Composition v'+(MN.ver + 1)+' committed'}];
}

// ── 그리기 ──
function mnRenderLegal(){
  $('#mnLegal').html(MN_LEGAL.map(function(r){
    return '<tr><td class="al">'+r.jur+'</td><td class="al"><a href="javascript:;" class="link jsMnMerp" data-reg="'+r.reg+'" data-tip="Open in MERP" data-tip-pos="bottom">'+r.reg+'</a></td>'
         + '<td class="al">MERP · PS / HazCom</td><td class="ac"><span class="roundBox '+MN_LEGAL_CLS[r.st]+'">'+r.st+'</span></td></tr>';
  }).join(''));
}
// 원본 고르기 + 확정 버전이 선 원본 (읽기 전용 계보)
function mnRenderCtx(){
  var list = mnSrcList(), s = mnSrcSel(), has = !!mnSimSet();
  var sel = !list.length ? '<span class="grey-text">No governed CBOM yet</span>'
          : '<div class="fLine vCenter"><select class="browser-default ht25" id="mnSrcSel"'+(apLocked() ? ' disabled' : '')+'>'+list.map(function(x){ return '<option value="'+x.key+'|'+(x.draft ? 1 : 0)+'"'+(s && x.key === s.key && x.draft === s.draft ? ' selected' : '')+'>'+x.lbl+'</option>'; }).join('')+'</select>'
            + (has ? '' : '<span class="roundBox bdGray ml10" data-tip="No simulation result has been received for this CBOM version — the calculation rule is TBD with the client">No simulation result</span>')+'</div>';
  $('#mnCtx').html('<div class="row"><div class="col s2 ar pl0">Simulation Source CBOM <i class="material-icons helpTooltip" data-tip="The governed CBOM version the Simulated columns are based on — Active or Working Draft. The source is stored with the Update it starts.">help</i></div><div class="col s4 val">'+sel+'</div>'
    + '<div class="col s2 ar pl0">'+(MN.upd ? 'Update Basis' : 'Current Source')+'</div><div class="col s4 val">'+(MN.upd ? MN.updBasis : (MN.ver ? MN.curSrc || '—' : '—'))+'</div></div>');
  $('#mnHd').html((MN.ver && !MN.upd ? '<span class="roundBox bdGreen">Current v'+MN.ver+'</span>' : '') + (MN.upd ? '<span class="roundBox bdBlue">v'+(MN.ver + 1)+' DRAFT</span>' : ''));
}
function mnRenderBar(){
  var bar = '';
  if(!mnLocked()){
    if(!MN.upd){
      var opts = (MN.ver ? [['cur', 'Copy Current']] : []).concat(mnSimSet() && MN.subs.length ? [['sim', 'Copy Simulated']] : []).concat([['manual', 'Manual']]);
      bar = '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall hGreen dropdown-trigger" id="mnStartBtn" data-target="mnStartMenu"><i class="material-symbols-outlined left">add</i><span class="label">Start Update</span></a>'
          + '<ul id="mnStartMenu" class="dropdown-content">'+opts.map(function(o){ return '<li><a href="javascript:;" class="jsMnStart" data-b="'+o[0]+'">'+o[1]+'</a></li>'; }).join('')+'</ul>';
    } else {
      bar = '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall" id="mnAddBtn"><i class="material-symbols-outlined left">add</i><span class="label">Add Substance</span></a>'
          + '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall hViva ml5" id="mnDiscardBtn"><i class="material-symbols-outlined left">close</i><span class="label">Discard Update</span></a>';
    }
  }
  $('#mnBar').html(bar);
  var t = document.getElementById('mnStartBtn');
  if(t && window.M && M.Dropdown){ try { M.Dropdown.init(t, {constrainWidth:false, coverTrigger:false, alignment:'right'}); } catch(e){} }
}
function mnRenderMx(){
  var up = !!MN.upd, ed = up && !mnLocked(), n = up ? 3 : 2, src = mnSrcSel();
  var simTip = (src ? 'Result for '+src.id+' — ' : '')+'the simulation method is TBD with the client';
  var h = '<tr><th class="al nowrap" rowspan="2">Substance / Substance ID · CAS</th><th class="al nowrap" rowspan="2">REACH Comp Type</th>'
        + '<th class="ac nowrap mnGs" colspan="'+n+'">Precursor (Conc %)</th><th class="ac nowrap mnGs" colspan="'+n+'">Monomer / REACH Composition (Conc %)</th></tr>'
        + '<tr>'+['p', 'm'].map(function(){ return '<th class="ar nowrap mnGs">Current</th><th class="ar nowrap" data-tip="'+simTip+'">Simulated</th>'+(up ? '<th class="ar nowrap mnEditHead">Update</th>' : ''); }).join('')+'</tr>';
  $('#mnMx thead').html(h);
  function v(x){ return x == null || x === '' ? '' : mnNum(x); }
  var rows = up ? MN.upd.map(function(u, i){ return {u:u, c:mnCurOf(u), i:i}; }) : MN.subs.map(function(s){ return {u:null, c:s}; });
  if(up) MN.subs.forEach(function(s){ if(!MN.upd.some(function(u){ return mnCurOf(u) === s; })) rows.push({u:null, c:s, gone:true}); });
  var body = rows.map(function(r){
    var s = r.u || r.c, c = r.c, u = r.u;
    var ctBlue = u && (!c || c.ct !== u.ct);
    var ct = ed && u ? '<select class="browser-default ht25 jsMnCt'+(u.ct ? '' : ' inNeed')+(ctBlue ? ' blue-text' : '')+'" data-i="'+r.i+'">'+(u.ct ? '' : '<option value="" selected>— Select —</option>')+MN_CT.map(function(o){ return '<option'+(o === u.ct ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>'
           : '<span class="'+(ctBlue ? 'blue-text fontM' : '')+'">'+(s.ct || '—')+'</span>';
    function upd(f, cf){
      if(!up) return '';
      if(!u) return '<td class="ar mnEditCell grey-text">—</td>';
      var bl = !c || v(c[cf]) !== v(u[f]);
      if(!ed) return '<td class="ar mnEditCell'+(bl ? ' blue-text fontM' : '')+'">'+mnNum(u[f])+'</td>';
      return '<td class="ar mnEditCell"><div class="fLine vCenter hFlexEnd"><div class="aniInput mnNumIn"><input type="text" class="browser-default ar jsMnNum'+(bl ? ' blue-text' : '')+'" data-i="'+r.i+'" data-f="'+f+'" value="'+v(u[f])+'" placeholder="—"><span class="focus-border"></span></div>'
           + (f === 'm' ? '<a href="javascript:;" class="jsMnDel ml5" data-i="'+r.i+'" data-tip="Remove from Update"><i class="material-symbols-outlined tiny">close</i></a>' : '')+'</div></td>';
    }
    return '<tr'+(r.gone ? ' class="grey-text"' : '')+'><td class="al nowrap"><span class="fontM">'+s.name+'</span>'+(r.gone ? '<span class="roundBox bdGray ml5">Removed in Update</span>' : '')+'<div class="font13 grey-text">'+s.sid+' · '+s.cas+'</div></td>'
         + '<td class="al">'+ct+'</td>'
         + '<td class="ar mnGs mnCur">'+mnNum(c && c.pCur)+'</td><td class="ar">'+mnNum(mnSim(s.cas, 0))+'</td>'+upd('p', 'pCur')
         + '<td class="ar mnGs mnCur">'+mnNum(c && c.mCur)+'</td><td class="ar">'+mnNum(mnSim(s.cas, 1))+'</td>'+upd('m', 'mCur')
         + '</tr>';
  }).join('');
  if(!rows.length){ $('#mnMx tbody').html('<tr><td class="ac grey-text" colspan="'+(2 + n * 2)+'">'+(up ? 'Add Substance to start the breakdown' : 'No Monomer Composition yet')+'</td></tr>'); return; }
  function sum(f){ return MN.subs.reduce(function(a, s){ return a + (+s[f] || 0); }, 0); }
  function simSum(i){ var m = mnSimSet(); return m ? Object.keys(m).reduce(function(a, k){ return a + m[k][i]; }, 0).toFixed(4) : '—'; }
  var pt = mnTot('p');
  body += '<tr class="fontB"><td class="al fontB" colspan="2">TOTAL</td>'
        + '<td class="ar fontB mnGs">'+(MN.subs.length ? sum('pCur').toFixed(4) : '—')+'</td><td class="ar fontB">'+simSum(0)+'</td>'
        + (up ? '<td class="ar fontB mnEditCell'+(pt < 100 - 1e-6 ? ' red-text' : '')+'" data-tip="Precursor Update total must be ≥ 100%">'+pt.toFixed(4)+'</td>' : '')
        + '<td class="ar fontB mnGs">'+(MN.subs.length ? sum('mCur').toFixed(4) : '—')+'</td><td class="ar fontB">'+simSum(1)+'</td>'
        + (up ? '<td class="ar fontB mnEditCell" data-tip="Not normalized — any total ≥ 0 is valid">'+mnTot('m').toFixed(4)+'</td>' : '') + '</tr>';
  $('#mnMx tbody').html(body);
}
function mnRender(){ mnRenderCtx(); mnRenderBar(); mnRenderMx(); }

$(function(){
  // 새 조성(새 CI)에는 확정된 Monomer Composition 이 없음
  if(typeof CMP_ACTIVE !== 'undefined' && CMP_ACTIVE){ MN.subs = []; MN.ver = 0; MN.curSrc = ''; }
  mnRenderLegal(); mnRender();
  $('#mnCtx').on('change', '#mnSrcSel', function(){ var v = $(this).val().split('|'); MN.src = {key:v[0], draft:v[1] === '1'}; mnRender(); });
  $('#mnMx').on('click', '.jsMnDel', function(){ MN.upd.splice($(this).data('i'), 1); apDirty(); bwRender(); });
  $('#mnLegal').on('click', '.jsMnMerp', function(){ tlToast({html:$(this).data('reg')+' Legal Composition opens in MERP — authoring, approval and release are owned by Product Stewardship / HazCom', type:'info'}); });
  $('#mnBar').on('click', '.jsMnStart', function(){ mnStart($(this).data('b')); });
  $('#mnBar').on('click', '#mnAddBtn', mnAddOpen);
  $('#mnBar').on('click', '#mnDiscardBtn', mnDiscard);
  $('#mnMx').on('change', '.jsMnNum', function(){ var raw = $(this).val().replace(/[^0-9.]/g, ''); MN.upd[$(this).data('i')][$(this).data('f')] = raw === '' ? null : +(+raw).toFixed(4); apDirty(); bwRender(); });
  $('#mnMx').on('change', '.jsMnCt', function(){ MN.upd[$(this).data('i')].ct = $(this).val(); apDirty(); bwRender(); });
});

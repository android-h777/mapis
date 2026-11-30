// Composition 상세 팝업 — Monomer Composition 카드 (참조 v265 pane-RG: MERP 하위 상태 + Monomer Composition / Polymer Breakdown, 가이드 25장 · 그림 18)
//   국가별 Legal / REACH 조성은 MERP(Product Stewardship / HazCom)가 만들고 가짐 → 여기선 상태만 읽기 전용
//   Technology 가 COMPASS 에서 쓰는 것 = Precursor · Monomer(REACH Composition) 분해 — Current / Simulated / Update
//   규칙(참조 · PPT p25-27): Precursor Update 합계 ≥ 100%, Monomer Update 는 0 이상 아무 값. Simulated 계산식 · REACH Component Type 마스터는 TBD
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
// Precursor · Monomer — 이 제품(D4/D5 개환 중합 PDMS) 기준 예시값. Simulated 는 계산식 TBD 라 고정값
var MN = {
  subs: [
    {sid:'000000002670', name:'Octamethylcyclotetrasiloxane (D4)', cas:'556-67-2', ct:'Active', pCur:83.9512, pSim:84.3010, mCur:100.2104, mSim:100.2104},
    {sid:'000000003571', name:'Decamethylcyclopentasiloxane (D5)', cas:'541-02-6', ct:'Active', pCur:15.6211, pSim:15.6990, mCur:0, mSim:0},
    {sid:'000000003118', name:'Hexamethyldisiloxane (end-blocker)', cas:'107-46-0', ct:'Active', pCur:0.4120, pSim:0.3980, mCur:0, mSim:0},
    {sid:'000000002910', name:'Water', cas:'7732-18-5', ct:'Active', pCur:0.1596, pSim:0.1350, mCur:0, mSim:0}
  ],
  upd: null        // [{i | sid, name, cas, ct, p, m}] — 열린 Update
};
function mnNum(x){ return x == null || x === '' ? '—' : (+x).toFixed(4); }
function mnLocked(){ return apLocked(); }
function mnCopy(o){ return JSON.parse(JSON.stringify(o)); }
function mnSrc(){ var k = bwTarget(), c = bwCtx(k), d = BW_DRAFT[k]; return c.cbom + ' ' + (d ? d.ver : c.ver); }

// Update 시작 · 버리기 · 성분 추가 (참조 monomerCreateUpdate / monomerCopyCur / monomerCopySim / monomerAddSub)
function mnStart(basis){
  MN.upd = MN.subs.map(function(s){ return {sid:s.sid, name:s.name, cas:s.cas, ct:s.ct, p:basis === 'cur' ? s.pCur : basis === 'sim' ? s.pSim : null, m:basis === 'cur' ? s.mCur : basis === 'sim' ? s.mSim : null}; });
  tlToast({html:'Monomer Composition Update started from '+({cur:'Current', sim:'Simulated', manual:'Manual (empty)'})[basis], type:'ok'});
  apDirty(); bwRender();
}
function mnDiscard(){ MN.upd = null; tlToast({html:'Monomer Composition Update discarded — Current stays unchanged', type:'info'}); bwRender(); }
function mnAddOpen(){ $('#mnAddSub, #mnAddCas').val(''); $('#mnAddModal').modal('open'); setTimeout(function(){ $('#mnAddSub').focus(); }, 250); }
function mnAddSave(){
  var name = $.trim($('#mnAddSub').val()), cas = $.trim($('#mnAddCas').val()) || '—';
  if(!name){ tlToast({html:'Enter the substance name', type:'warn'}); return; }
  MN.upd.push({sid:'(new)', name:name, cas:cas, ct:'Active', p:null, m:null, added:true});
  $('#mnAddModal').modal('close');
  tlToast({html:name+' added to the Monomer Composition Update', type:'ok'});
  apDirty(); bwRender();
}

// 검사 · 변경 · 확정
function mnTot(f){ return (MN.upd || []).reduce(function(a, u){ return a + (u[f] == null || u[f] === '' ? 0 : +u[f]); }, 0); }
function mnCheck(){
  var is = [], pt = mnTot('p');
  if(pt < 100 - 1e-6) is.push('Precursor total '+pt.toFixed(2)+'% (must be ≥ 100%)');
  (MN.upd || []).forEach(function(u){ if(!u.ct) is.push('REACH Comp Type required ('+u.name+')'); });
  return is;
}
function mnCurOf(u){ return u.added ? null : MN.subs.find(function(s){ return s.sid === u.sid && s.name === u.name; }); }
function mnDiff(){
  if(!MN.upd) return 0;
  function v(x){ return x == null || x === '' ? '' : mnNum(x); }
  var n = MN.upd.filter(function(u){ var c = mnCurOf(u); return !c || v(c.pCur) !== v(u.p) || v(c.mCur) !== v(u.m) || c.ct !== u.ct; }).length;
  return n + MN.subs.filter(function(s){ return !MN.upd.some(function(u){ return mnCurOf(u) === s; }); }).length;
}
function mnCommit(){
  MN.subs = MN.upd.map(function(u){ var c = mnCurOf(u) || {}; return {sid:u.sid, name:u.name, cas:u.cas, ct:u.ct, pCur:+u.p || 0, pSim:c.pSim != null ? c.pSim : null, mCur:+u.m || 0, mSim:c.mSim != null ? c.mSim : null}; });
  MN.upd = null;
}
function mnApItems(){
  if(!MN.upd) return [];
  var n = mnDiff();
  return [{card:'pjContCard_5', cardLbl:'Monomer Composition', target:'Polymer Breakdown · '+mnSrc(), change:n ? n+' substance'+(n > 1 ? 's' : '')+' changed' : 'no changes yet',
           issues:mnCheck(), commit:mnCommit, done:'Monomer Composition committed'}];
}

// ── 그리기 ──
function mnRenderLegal(){
  $('#mnLegal').html(MN_LEGAL.map(function(r){
    return '<tr><td class="al">'+r.jur+'</td><td class="al"><a href="javascript:;" class="link jsMnMerp" data-reg="'+r.reg+'" data-tip="Open in MERP" data-tip-pos="bottom">'+r.reg+'</a></td>'
         + '<td class="al">MERP · PS / HazCom</td><td class="ac"><span class="roundBox '+MN_LEGAL_CLS[r.st]+'">'+r.st+'</span></td></tr>';
  }).join(''));
}
function mnRenderBar(){
  var bar = '';
  if(!mnLocked()){
    if(!MN.upd){
      bar = '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall hGreen dropdown-trigger" id="mnStartBtn" data-target="mnStartMenu"><i class="material-symbols-outlined left">add</i><span class="label">Start Update</span></a>'
          + '<ul id="mnStartMenu" class="dropdown-content">'+[['cur', 'Copy Current'], ['sim', 'Copy Simulated'], ['manual', 'Manual']].map(function(o){ return '<li><a href="javascript:;" class="jsMnStart" data-b="'+o[0]+'">'+o[1]+'</a></li>'; }).join('')+'</ul>';
    } else {
      bar = '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall" id="mnAddBtn"><i class="material-symbols-outlined left">add</i><span class="label">Add Substance</span></a>'
          + '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall hViva ml5" id="mnDiscardBtn"><i class="material-symbols-outlined left">close</i><span class="label">Discard Update</span></a>';
    }
  }
  $('#mnBar').html(bar);
  $('#mnSrc').text(mnSrc());
  var t = document.getElementById('mnStartBtn');
  if(t && window.M && M.Dropdown){ try { M.Dropdown.init(t, {constrainWidth:false, coverTrigger:false, alignment:'right'}); } catch(e){} }
}
function mnRenderMx(){
  var up = !!MN.upd, ed = up && !mnLocked(), n = up ? 3 : 2;
  var h = '<tr><th class="al nowrap" rowspan="2">Substance / Substance ID · CAS</th><th class="al nowrap" rowspan="2">REACH Comp Type</th>'
        + '<th class="ac nowrap mnGs" colspan="'+n+'">Precursor (Conc %)</th><th class="ac nowrap mnGs" colspan="'+n+'">Monomer / REACH Composition (Conc %)</th></tr>'
        + '<tr>'+['p', 'm'].map(function(){ return '<th class="ar nowrap mnGs">Current</th><th class="ar nowrap" data-tip="Simulation method is TBD with the client">Simulated</th>'+(up ? '<th class="ar nowrap mnEditHead">Update</th>' : ''); }).join('')+'</tr>';
  $('#mnMx thead').html(h);
  function v(x){ return x == null || x === '' ? '' : mnNum(x); }
  var rows = up ? MN.upd.map(function(u, i){ return {u:u, c:mnCurOf(u), i:i}; }) : MN.subs.map(function(s){ return {u:null, c:s}; });
  if(up) MN.subs.forEach(function(s){ if(!MN.upd.some(function(u){ return mnCurOf(u) === s; })) rows.push({u:null, c:s, gone:true}); });
  var body = rows.map(function(r){
    var s = r.u || r.c, c = r.c, u = r.u;
    var ctBlue = u && (!c || c.ct !== u.ct);
    var ct = ed && u ? '<select class="browser-default ht25 jsMnCt'+(u.ct ? '' : ' inNeed')+(ctBlue ? ' blue-text' : '')+'" data-i="'+r.i+'">'+MN_CT.map(function(o){ return '<option'+(o === u.ct ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>'
           : '<span class="'+(ctBlue ? 'blue-text fontM' : '')+'">'+(s.ct || '—')+'</span>';
    function upd(f, cf){
      if(!up) return '';
      if(!u) return '<td class="ar mnEditCell grey-text">—</td>';
      var bl = !c || v(c[cf]) !== v(u[f]);
      if(!ed) return '<td class="ar mnEditCell'+(bl ? ' blue-text fontM' : '')+'">'+mnNum(u[f])+'</td>';
      return '<td class="ar mnEditCell"><div class="aniInput mnNumIn"><input type="text" class="browser-default ar jsMnNum'+(bl ? ' blue-text' : '')+'" data-i="'+r.i+'" data-f="'+f+'" value="'+v(u[f])+'" placeholder="—"><span class="focus-border"></span></div></td>';
    }
    return '<tr'+(r.gone ? ' class="grey-text"' : '')+'><td class="al nowrap"><span class="fontM">'+s.name+'</span>'+(r.gone ? '<span class="roundBox bdGray ml5">Removed in Update</span>' : '')+'<div class="font13 grey-text">'+s.sid+' · '+s.cas+'</div></td>'
         + '<td class="al">'+ct+'</td>'
         + '<td class="ar mnGs">'+mnNum(c && c.pCur)+'</td><td class="ar">'+mnNum(c && c.pSim)+'</td>'+upd('p', 'pCur')
         + '<td class="ar mnGs">'+mnNum(c && c.mCur)+'</td><td class="ar">'+mnNum(c && c.mSim)+'</td>'+upd('m', 'mCur')
         + (ed ? '' : '') + '</tr>';
  }).join('');
  function sum(f){ return MN.subs.reduce(function(a, s){ return a + (+s[f] || 0); }, 0); }
  var pt = mnTot('p');
  body += '<tr class="fontB"><td class="al fontB" colspan="2">TOTAL</td>'
        + '<td class="ar fontB mnGs">'+sum('pCur').toFixed(4)+'</td><td class="ar fontB">'+sum('pSim').toFixed(4)+'</td>'
        + (up ? '<td class="ar fontB mnEditCell'+(pt < 100 - 1e-6 ? ' red-text' : '')+'" data-tip="Precursor Update total must be ≥ 100%">'+pt.toFixed(4)+'</td>' : '')
        + '<td class="ar fontB mnGs">'+sum('mCur').toFixed(4)+'</td><td class="ar fontB">'+sum('mSim').toFixed(4)+'</td>'
        + (up ? '<td class="ar fontB mnEditCell">'+mnTot('m').toFixed(4)+'</td>' : '') + '</tr>';
  $('#mnMx tbody').html(body);
}
function mnRender(){ mnRenderBar(); mnRenderMx(); }

$(function(){
  mnRenderLegal(); mnRender();
  $('#mnLegal').on('click', '.jsMnMerp', function(){ tlToast({html:$(this).data('reg')+' Legal Composition opens in MERP — authoring, approval and release are owned by Product Stewardship / HazCom', type:'info'}); });
  $('#mnBar').on('click', '.jsMnStart', function(){ mnStart($(this).data('b')); });
  $('#mnBar').on('click', '#mnAddBtn', mnAddOpen);
  $('#mnBar').on('click', '#mnDiscardBtn', mnDiscard);
  $('#mnAddOk').on('click', mnAddSave);
  $('#mnMx').on('change', '.jsMnNum', function(){ var raw = $(this).val().replace(/[^0-9.]/g, ''); MN.upd[$(this).data('i')][$(this).data('f')] = raw === '' ? null : +(+raw).toFixed(4); apDirty(); bwRender(); });
  $('#mnMx').on('change', '.jsMnCt', function(){ MN.upd[$(this).data('i')].ct = $(this).val(); apDirty(); bwRender(); });
});

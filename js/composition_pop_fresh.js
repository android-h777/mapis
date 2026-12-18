/* NEW Compliance Item — 리스트 NEW 항목에서 연 팝업(?fresh=1&ci=&nm=) (hoo 2026-12-16)
 *  CI 만 만들어졌고 맵핑된 Material · 공장 · 공장별 BOM 이 아직 없는 케이스 — 참조 COMPASS_NPI_Prototype_v6 흐름 그대로:
 *   - Basic Data = Compliance Item 만 값, 나머지 —
 *   - BOM Workspace = Display Selection "Not Assigned" · CBOM v1 Working Draft 하나 · 빈 Composition BOM + Add Ingredient
 *     (Manufacturing BOM · CBOM Coverage 는 제조 맥락이 없어 안 보임)
 *   - Composition BOM 값을 고치면 Input Composition 이 그 값대로 바로 다시 계산됨 + 공통 로딩 스피너 0.25초(au.fnSetLoading — 다시 계산된 걸 알게, hoo 2026-12-16)
 *     → Input · Reagents · Reaction Products · Removed → Item Composition(입력이 다 채워지면 자동 계산, 버튼 없음 — hoo 2026-12-17) → Submit
 *   - Master = 승인된 Master Item 없음 · Properties = 빈 템플릿(다른 CI 에서 복사 가능 — 가이드 27·28장)
 *  기존 카드 모듈은 그대로 돌고(그린 내용은 숨김), 이 파일이 같은 카드 자리에 따로 그림 — 다른 모듈 코드는 안 건드림
 *  저장 = 이 브라우저(localStorage)에만 — 참조 v6 와 같음. 저장 상태 = 왼쪽 아래 Save 버튼(Saved ✓ + 툴팁 시각 / 저장 전엔 Save)
 *  Reaction Scheme (참조 v6 · 2026-12-17): Change Template = 원래 상세 #inTplModal, Reaction Details = #inRxModal 을 이 화면 값으로 다시 그림
 *    템플릿 목록 = Reaction Template Master 에서 이 CI(Item Code) 에 Applicable 한 Active Template (v6 의 데모 템플릿 대신)
 *    적용하면 이 Applied Reaction 의 전환율 · 조건 · 기대 수율만 바뀜 — Input Residual · Reaction Products 값은 그대로 (v6 applyTemplate)
 *  Item Normalize (정규화 가이드) — 계산된 Item 의 Upper 로 Standard Normalization → Apply 하면 Conc % 가 그 값(파랑)
 */
var FR_QS = new URLSearchParams(location.search);
var FR = null;
(function(){
  if(FR_QS.get('fresh') !== '1') return;
  document.documentElement.classList.add('cmpFreshBoot');   // 기존 모듈이 먼저 그린 데모 값이 비치지 않게 — 신규 화면을 다 그리면 풂(아래 init 끝)
  var ci = FR_QS.get('ci') || 'CI-NEW', base = ci.replace(/^CI-/, '');
  FR = {ci:ci, nm:FR_QS.get('nm') || ci, cb:'CB-'+base, inId:'IN-'+base, itId:'ITEM-'+base, key:'cmpFresh:'+ci,
        s:{rows:[], rules:{}, rp:[], inSig:'', inAt:'', saved:'', submitted:'', ar:null, nz:null}};
  try { var raw = localStorage.getItem(FR.key); if(raw) $.extend(FR.s, JSON.parse(raw)); } catch(e){}
  // Properties — 이 CI 엔 아직 물성 데이터가 없음: 빈 템플릿 (prop.js 첫 렌더 전에)
  if(typeof PR !== 'undefined'){ PR_CI = ci; PR.cur = {props:PR_STD.map(function(t){ return prRow(t); }), studies:[], copy:null, ver:'—'}; PR.upd = null; }
  if(typeof REF_REV !== 'undefined') REF_REV = [];
})();

// Add Ingredient 검색 대상 — MERP 원료 마스터(임시: 기존 원료 + 성분 구성 IN_SUBS). 171204 = CI 없는 원료(성분으로 못 풂)
var FR_CAT = (function(){
  if(!FR || typeof BW_ING === 'undefined') return [];
  var mer = typeof BW_ING_MERP !== 'undefined' ? BW_ING_MERP : {};
  var a = BW_ING.map(function(g){ var m = (mer[g.cid] || {}).mtype || 'ROH · Purchased'; return {cid:g.cid, comp:g.comp, name:g.name, mtype:m.split(' · ')[0], internal:/Internal/.test(m), type:g.type}; });
  a.push({cid:'126624', comp:'CMP-126624', name:'Aerosil 300 (fumed silica)', mtype:'ROH', internal:false, type:'Blend'});
  a.push({cid:'171204', comp:'', name:'New Intermediate A (no Compliance Item yet)', mtype:'HALB', internal:true, type:''});
  return a;
})();
var FR_TYPES = ['Blend', 'Reagent', 'Separates', 'Process Aid', 'Clean-up', 'Filter Aid', 'Alt Ingredient', 'Recycle', 'Other'];
function frCat(cid){ return FR_CAT.find(function(m){ return m.cid === cid; }); }
function frParts(cid){ return (typeof IN_SUBS !== 'undefined' && IN_SUBS[cid]) || []; }
function frExcl(t){ return ['Process Aid', 'Clean-up', 'Filter Aid'].indexOf(t) > -1; }
function frSkip(t){ return ['Alt Ingredient', 'Recycle'].indexOf(t) > -1; }
// Ingredient Type → 허용 Behavior (참조 allowed)
function frAllowed(t){ return t === 'Blend' ? ['Remains'] : frExcl(t) ? ['Excluded'] : t === 'Reagent' ? ['Reacts', 'Remains', 'Removed'] : (t === 'Separates' || t === 'Other') ? ['Remains', 'Removed'] : []; }
function f4(n){ return (+n || 0).toFixed(4); }
function frValid(n){ return n !== '' && n != null && isFinite(+n) && +n >= 0 && +n <= 100; }
function frEsc(t){ return $('<div>').text(t == null ? '' : String(t)).html().replace(/"/g, '&quot;'); }
function frLock(){ return !!FR.s.submitted; }
// CBOM 합계 = 값이 있는 모든 줄 (Process Aid 포함), 4자리 — 상세 화면 cmpTot / cmpTotOk 와 같은 규칙 (설계자 최종 요청 02)
function frTotal(){ return cmpTot(FR.s.rows.map(function(r){ return {val:r.qty === '' || r.qty == null ? null : r.qty, type:r.type}; })).all; }
function frSig(){ return JSON.stringify(FR.s.rows.map(function(r){ return [r.cid, r.qty, r.type]; })); }
function frInCur(){ return !!FR.s.inSig && FR.s.inSig === frSig(); }

// Input 성분 = CBOM 줄 × 원료 성분 구성 (참조 inputs)
function frInputs(){
  if(!frInCur()) return [];
  var out = [];
  FR.s.rows.forEach(function(r, i){
    if(frSkip(r.type)) return;
    frParts(r.cid).forEach(function(p, j){
      var a = frAllowed(r.type), key = r.cid+':'+j, q = FR.s.rules[key] || {};
      var b = a.length === 1 ? a[0] : (a.indexOf(q.b) > -1 ? q.b : '');
      var res = b === 'Remains' ? 100 : b === 'Excluded' ? 0 : (q.res == null ? '' : q.res);
      out.push({i:i, key:key, cid:r.cid, ing:r.name, type:r.type, name:p.name, cas:p.cas, ec:p.ec, svhc:!!p.svhc, rr:p.rr || '', b:b, a:a, res:res,
                c:(+r.qty || 0) * p.frac, u:(+r.qty || 0) * (p.uf != null ? p.uf : p.frac)});
    });
  });
  return out;
}
// CBOM 검사 — Calculate Input Composition 전 (참조 bomErrors)
function frBomErr(){
  var e = [], t = frTotal();
  if(!FR.s.rows.length) e.push('Add at least one ingredient');
  else if(!cmpTotOk(t)) e.push(cmpTotMsg(t));
  FR.s.rows.forEach(function(r){
    if(r.pending && !frDocs(r).length) e.push(r.name+' — attach the documentation for the new ingredient');
    if(!r.type) e.push(r.name+' — select the Ingredient Type');
    else if(!frValid(r.qty)) e.push(r.name+' — enter Wt % between 0 and 100');
    else if(frSkip(r.type) && +r.qty > 0) e.push(r.name+' — '+r.type+' must be 0');   // 기존 상세 bwCheck 와 같음 (hoo 2026-12-17)
    else if(!frSkip(r.type) && !frParts(r.cid).length) e.push(r.name+' — source composition not ready (no Compliance Item)');
  });
  return e;
}
// Item 계산 전 검사 (참조 errors)
function frErrors(){
  if(!frInCur()) return [];
  var x = frInputs(), e = frBomErr();
  FR.s.rows.forEach(function(r, i){
    if(r.type === 'Reagent' && !x.some(function(p){ return p.i === i && p.b === 'Reacts'; })) e.push(r.name+' — at least one substance must React');
    if(r.type === 'Separates' && !x.some(function(p){ return p.i === i && p.b === 'Removed'; })) e.push(r.name+' — at least one substance must be Removed');
  });
  if(x.some(function(p){ return !p.b || !frValid(p.res); })) e.push('Complete Behavior and Residual % in Input Composition');
  if(x.some(function(p){ return p.b === 'Reacts' && +p.res < 100; }) && !FR.s.rp.length) e.push('Enter the governed Reaction Products');
  if(FR.s.rp.some(function(p){ return !frValid(p.c) || !frValid(p.res); })) e.push('Complete Conc. % and Residual % of Reaction Products');
  else if(FR.s.rp.length && !x.some(function(p){ return p.b === 'Reacts' && !frValid(p.res); })){   // 질량수지 — 기존 상세 inCheck 와 같음
    var rpT = FR.s.rp.reduce(function(a, p){ return a + (+p.c || 0); }, 0), reacted = frResult().consumed;
    if(rpT > reacted + 0.005 * FR.s.rp.length + 1e-9) e.push('Reaction Products total '+rpT.toFixed(2)+'% exceeds the reacted mass '+reacted.toFixed(2)+'% (mass balance)');
  }
  return e;
}
// Item 결과 (참조 result) — 같은 성분 합치고 남은 질량 기준으로 정규화
function frResult(){
  var m = {}, order = [], removed = [], consumed = 0;
  function key(cas, name){ return cas && cas !== '—' ? cas : name; }   // 같은 성분 = 같은 CAS (CAS 없으면 이름)
  function nm(cas, name){ var m = cas && cas !== '—' && typeof CMP_SUBM !== 'undefined' && CMP_SUBM.find(function(x){ return x.cas === cas; }); return m ? m.name : name; }   // 합친 줄 이름 = 성분 마스터 이름
  function put(id, name, c, u, src, cas){ if(!c && !u) return; if(!m[id]){ m[id] = {id:id, name:name, cas:cas, c:0, u:0, src:[]}; order.push(id); } m[id].c += c; m[id].u += u; if(m[id].src.indexOf(src) < 0) m[id].src.push(src); }
  frInputs().forEach(function(p){
    var r = +p.res / 100;
    // Source · Origin — 기존 상세 Removed Components(inRenderDerived)와 같은 이름
    if(p.b === 'Excluded'){ removed.push([p.name, 'Excluded', 'Excluded (process aid / clean-up / filter aid)', p.c, p.cas, p.cid]); return; }
    if(p.b === 'Removed') removed.push([p.name, 'Removed', p.rr === 'CATALYST' || /catalyst|koh|potassium/i.test(p.name) ? 'Ingredient (catalyst)' : 'Ingredient', p.c * (1 - r), p.cas, p.cid]);
    if(p.b === 'Reacts') consumed += p.c * (1 - r);
    if(p.b) put(key(p.cas, p.name), nm(p.cas, p.name), p.c * r, p.u * r, p.b === 'Reacts' ? 'Reagent' : 'Ingredient', p.cas);
  });
  FR.s.rp.forEach(function(p){
    var c = +p.c || 0, r = (+p.res || 0) / 100;
    put(key(p.cas, p.name), nm(p.cas, p.name), c * r, c * r, p.origin, p.cas);
    if(r < 1) removed.push([p.name, 'Reaction Product (residual loss)', p.origin || '—', c * (1 - r), p.cas, '']);
  });
  var rows = order.map(function(k){ return m[k]; }), mass = rows.reduce(function(a, p){ return a + p.c; }, 0);
  return {rows:rows, mass:mass, removed:removed, consumed:consumed};
}
function frReady(){ return frInCur() && !frErrors().length && frResult().mass > 0; }
function frDirty(){ FR.s.nz = null; FR.s.nzRule = ''; FR.s.saved = ''; frRender(); }
function frTouch(){ FR.s.saved = ''; frRender(); }   // 계산과 무관한 변경(반응 조건 · 정규화 적용) — 저장 표시만
// Composition BOM 이 바뀌면 Input Composition 을 그 값대로 바로 다시 계산 — 공통 로딩 스피너 0.25초로 알림 (운영 template/2.0/loading.jsp · au.fnSetLoading)
var FR_TM = null;
function frBomChanged(){
  FR.s.nz = null; FR.s.nzRule = ''; FR.s.saved = ''; FR.s.inSig = frSig(); FR.s.inAt = bwNow(); frRender();
  if(typeof au !== 'undefined' && au.fnSetLoading){
    if(!FR_TM) au.fnSetLoading('on');
    clearTimeout(FR_TM); FR_TM = setTimeout(function(){ FR_TM = null; au.fnSetLoading('off'); }, 250);   // 0.25초 (hoo 2026-12-16)
  }
}

// ── 그리기 ──
function frChip(cls, t, tip){ return '<span class="roundBox '+cls+'"'+(tip ? ' data-tip="'+tip+'"' : '')+'>'+t+'</span>'; }
function frRow2(l1, v1, l2, v2){ return '<div class="row"><div class="col s2 ar pl0">'+l1+'</div><div class="col s4 val">'+(v1 || '—')+'</div><div class="col s2 ar pl0">'+(l2 || '')+'</div><div class="col s4 val">'+(l2 ? (v2 || '—') : '')+'</div></div>'; }
// 표 — 기존 상세와 같은 fixedTable. 합계 줄은 tbody 마지막 줄(tr.fontB — 기존 상세 TOTAL 과 같음, tfoot 양식 안 씀). head 가 '<tr' 로 시작하면 여러 줄 머리
function frTbl(cols, head, body, foot, cls){ return '<div class="fixedTable hBorderTable vMiddle mg10'+(cls ? ' '+cls : '')+'"><table><colgroup>'+cols.map(function(w){ return '<col style="width:'+w+';">'; }).join('')+'</colgroup><thead>'+(/^<tr/.test(head) ? head : '<tr>'+head+'</tr>')+'</thead><tbody>'+body+(foot || '')+'</tbody></table></div>'; }
function frEmpty(n, t){ return '<tr><td colspan="'+n+'" class="ac grey-text">'+t+'</td></tr>'; }
// 소제목 — hd = 제목 옆 대상 · 상태 칩 (기존 상세 #inHd · #itHd 와 같은 자리)
function frSub(t, tip, right, hd){ return '<div class="cardSubTitArea mt30"><div class="cardSubTit">'+t+(tip ? ' <i class="material-icons helpTooltip" data-tip="'+tip+'">help</i>' : '')+(hd ? '<span class="frHd">'+hd+'</span>' : '')+'</div>'+(right ? '<div class="fLine vCenter mr10">'+right+'</div>' : '')+'</div>'; }
function frBtn(id, icon, label, cls, off, tip){ return '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall ml10 '+(cls || '')+(off ? ' disabled' : '')+'" id="'+id+'"'+(tip ? ' data-tip="'+tip+'"' : '')+'><i class="material-symbols-outlined left">'+icon+'</i><span class="label">'+label+'</span></a>'; }
// 결재 중엔 입력칸 대신 값 글자 — 기존 상세 잠금 화면과 같음
function frNum(cls, v, data, ph, wrap){ if(frLock()) return v == null || v === '' ? '—' : frEsc(v); return '<div class="aniInput'+(wrap ? ' '+wrap : '')+'"><input type="text" class="browser-default ar '+cls+'"'+(data || '')+' value="'+(v == null ? '' : frEsc(v))+'" placeholder="'+(ph || '—')+'"'+(frLock() ? ' disabled' : '')+'><span class="focus-border"></span></div>'; }
function frSel(cls, v, opts, data, need){ if(frLock()) return v ? frEsc(v) : '—'; return '<select class="browser-default ht25 '+cls+(need && !v ? ' inNeed' : '')+'"'+(data || '')+(frLock() ? ' disabled' : '')+'>'+(v ? '' : '<option value="" selected>— Select —</option>')+opts.map(function(o){ return '<option'+(o === v ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>'; }
function frCbLbl(){ return FR.cb+' v1'; }
// Export Excel — 표마다 하나, 제목 줄 오른쪽 (설계자 최종 요청 12, 일반 상세와 같은 버튼 · composition_pop_xlsx.js 의 fr* 키)
function frX(key){ return '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall ml5 jsXlsx" data-x="'+key+'" data-tip="Download this table as an Excel file (all rows, current view)"><i class="material-symbols-outlined left">download</i><span class="label">Export Excel</span></a>'; }
// Ingredient Details (설계자 최종 요청 03) — 일반 상세와 같은 8칸. Active CBOMs = 이 Compliance Item 의 Active CBOM 수(신규 CI 는 0), 나머지는 원료 참조값(BW_ING_DET)
function frDetHead(){ return BW_DET_COLS.map(function(c, i){ return '<th class="'+(i < 4 ? 'ac' : 'al')+' nowrap bwDet'+(i ? '' : ' bwGs')+'"'+(i ? '' : ' data-tip="Active CBOMs of this Compliance Item that contain the ingredient"')+'>'+c+'</th>'; }).join(''); }
function frDetCells(r){
  var d = !r || r.pending ? null : (BW_ING_DET[r.cid] || {});
  function v(x){ return x == null || x === '' ? '<span class="grey-text">—</span>' : x; }
  var a = d ? [0, v(d.ic), v(d.sds), d.eu == null ? v(null) : d.eu ? 'Yes' : 'No', v(d.cbu), v(d.inu), v(d.itu), v(d.leu)] : BW_DET_COLS.map(function(){ return v(null); });
  return a.map(function(x, i){ return '<td class="'+(i < 4 ? 'ac' : 'al')+' nowrap bwDet'+(i ? '' : ' bwGs')+'">'+x+'</td>'; }).join('');
}
// Input Value + UoM (설계자 최종 요청 06, 일반 상세와 같은 inVal) — UoM 은 성분 행마다 보기 설정. 저장 · 합계 · 계산은 %
function frUom(key){ return (FR.s.uom || {})[key] || '%'; }
function frInVal(v, key){ return inVal(v, frUom(key)); }
function frUomCell(key){ var u = frUom(key); return '<select class="browser-default ht25 jsFrUom" data-k="'+frEsc(key)+'">'+Object.keys(IN_UOM).map(function(x){ return '<option'+(x === u ? ' selected' : '')+'>'+x+'</option>'; }).join('')+'</select>'; }
function frDetBlank(){ return FR.det ? BW_DET_COLS.map(function(c, i){ return '<td class="bwDet'+(i ? '' : ' bwGs')+'"></td>'; }).join('') : ''; }
// 초안 칩 — 기존 상세와 같은 'v1 DRAFT'(파랑, 대문자) · 결재 중 'IN APPROVAL'
function frDraft(cls){ return frChip('bdBlue'+(cls ? ' '+cls : ''), frLock() ? 'IN APPROVAL' : 'v1 DRAFT'); }
function frCbSt(){ return frDraft(); }
function frN2(v){ return v == null || v === '' ? '' : (+v).toFixed(2); }   // 기존 Input · Item 표와 같은 소수 2자리
// 성분 칸 — 원래 상세(inSubLink · inSubCell)와 같게: 이름(링크 없음), 둘째 줄 CAS (· EC)
function frSubLink(name){ return frEsc(name); }   // 성분은 링크 없음 — Raw Material Hub 는 원료(Ingredient)만 (hoo 2026-12-17)
function frSubCell(name, cid, cas){ return '<div class="fontM nowrap">'+frSubLink(name, cid)+'</div><div class="font13 grey-text">'+(cas || '—')+'</div>'; }
// 작업 맥락 표시 — 기존 상세 Contexts 표의 편집 대상 칩(inTgt)과 같음
function frCtxChk(){ return '<span class="roundBox bdOrange inTgt" data-tip="Update Request target — the only context of this Compliance Item"><i class="material-symbols-outlined">check</i></span>'; }

// 머리 — 제목 · 상태 칩 · 탭 줄 오른쪽 요청 대상
function frHdr(){
  var st = frLock() ? ['bdBlue', 'In Approval'] : (FR.s.rows.length || FR.s.saved) ? ['bdOrange', 'On Going'] : ['bdBlue', 'New'];
  $('#apHdrSt').attr('class', 'roundBox '+st[0]).text(st[1]);
  // 요청 줄 — 기존 상세 apReqBar 와 같은 형식: Update Request · 대상 CBOM · New v1 · Rev · 결재 상태 칩
  $('#cmpReqBar').html('<span class="cmpReqLbl">Update Request</span><span class="fontM">'+FR.cb+'</span><span class="cmpReqVer">New v1</span><span class="cmpReqVer">'+apRevLbl(1)+'</span>'
    + (frLock() ? frChip('bdBlue', 'In Approval') : frChip('bdOrange', 'Draft')));
  // 저장 상태 = Save 버튼 자체로 (참조 v6 'Saved · 시각' / 'Unsaved draft') — 문구 줄은 늘리지 않음
  var $s = $('#cmpSaveBtn').toggle(!frLock());
  $s.find('i').text(FR.s.saved ? 'check' : 'save'); $s.find('.label').text(FR.s.saved ? 'Saved' : 'Save');
  $s.attr('data-tip', FR.s.saved ? 'Saved · '+FR.s.saved : 'Unsaved draft');
}
// Basic Data — Compliance Item 만 값 (기존 상세와 같은 9항목)
function frBasic(){
  var $v = $('#pjContCard_1 .inputArea .val');
  $v.html('—');
  $v.eq(0).text(FR.ci);
  $v.last().text(FR.s.saved ? FR.s.saved.slice(0, 10) : '—');
}

// 새 원료 근거 문서 — 파일 이름 목록(예전 저장본의 docs 글자도 읽음)
function frDocs(r){ return r.files ? r.files.slice() : r.docs ? r.docs.replace(/^Pending registration · /, '').split(', ') : []; }
function frBom(){
  // 다시 그려도 입력 중이던 칸 유지 (1초 뒤 재계산 반영 때 포커스가 날아가지 않게)
  var a = document.activeElement, keep = a && $(a).closest('#fr_pjContCard_2 tr[data-i]').length ? {i:$(a).closest('tr').data('i'), cls:$(a).hasClass('jsFrQty') ? 'jsFrQty' : $(a).hasClass('jsFrType') ? 'jsFrType' : ''} : null;
  var lock = frLock(), t = frTotal();
  var sel = frTbl(['28%', 'auto'], '<th class="al">Location / Material</th><th class="al">Not Assigned</th>',
    '<tr><td class="al fontM">Standard Manufacturing BOM (Primary Source)</td><td class="al"><span class="grey-text">—</span></td></tr>'
    + '<tr><td class="al fontM">Other Manufacturing BOM Variants</td><td class="al"><span class="grey-text">—</span></td></tr>'
    + '<tr><td class="al fontM">Applicable Active CBOM</td><td class="al">'+FR.cb+'<div class="fLine vCenter mt5">'+frCbSt()+'</div></td></tr>', '', 'frX_frSel');   // 체크박스가 없어 기존 bwCbBlk 의 30px 들여쓰기는 안 씀
  var rows = FR.s.rows.map(function(r, i){
    var m = frCat(r.cid) || {};
    var cid = r.pending ? frChip('bdOrange', 'Pending registration', 'Not in the material master yet — registered from the attached documentation') : (m.comp || frChip('bdRed', 'Missing', 'This material has no Compliance Item yet'));
    if(!r.pending && m.comp) cid = '<a href="javascript:;" class="link jsFrIng" data-tip="Open ingredient composition" data-tip-pos="bottom">'+m.comp+'</a>';
    // 마스터에 없는 원료 — 근거 문서(필수)는 이 줄에서 첨부. 올린 파일은 NPI 첨부 칸과 같은 fileChip
    var fs = frDocs(r), doc = fs.map(function(n, j){ return '<span><a class="fileChip hoverable-2" href="javascript:;">'+(lock ? '' : '<i class="material-symbols-outlined tiny mr5 btn_deleteFile jsFrDocDel" data-j="'+j+'">close</i>')+'<span class="link">'+frEsc(n)+'</span></a></span>'; }).join('')
      + (lock ? '' : (fs.length ? '<span><a class="fileChip hoverable-2 jsFrDoc" href="javascript:;" data-tip="Attach more"><i class="material-symbols-outlined tiny">attach_file</i></a></span>'
                      : '<a href="javascript:;" class="jsFrDoc font13 orange-text"><i class="material-symbols-outlined tiny mr5">attach_file</i>Attach documentation (required)</a>')+'<input type="file" class="hide jsFrDocIn" multiple>');
    return '<tr data-i="'+i+'"><td class="al nowrap">'+cid+'</td>'
         + '<td class="al'+(r.pending ? '' : ' nowrap')+'">'+(r.pending ? '<span class="fontM">'+frEsc(r.name)+'</span><div class="pt5">'+doc+'</div>' : '<span class="matLink" data-tip="Open in Raw Material Hub" data-tip-pos="bottom">'+frEsc(r.name)+'</span>')+'</td>'
         + (FR.det ? frDetCells(r) : '')
         + '<td class="ar nowrap bwEditCell">'+frNum('jsFrQty', r.qty === '' || r.qty == null ? '' : (+r.qty).toFixed(4), '', '', 'bwValIn')+(lock ? '<div class="font13">'+(r.type || '—')+'</div>' : frSel('jsFrType mt5', r.type, FR_TYPES, '', true))+'</td>'   // 기존 Working Draft 칸처럼 Wt % 아래 Ingredient Type
         + '<td class="ac">'+(lock ? '' : '<a href="javascript:;" class="jsFrDel" data-tip="Remove"><i class="material-symbols-outlined tiny">close</i></a>')+'</td></tr>';
  }).join('');
  if(FR.pend.ing) rows += '<tr class="frPend"><td class="al grey-text">—</td><td class="al">'+cmpQsIn('frIngQs', 'Search material')+'</td>'+frDetBlank()+'<td class="bwEditCell"></td><td class="ac">'+cmpQsDel('jsFrPendDel')+'</td></tr>';
  var foot = '<tr class="fontB"><td class="al fontB" colspan="'+(FR.det ? 2 + BW_DET_COLS.length : 2)+'" data-tip="'+(FR.s.rows.length && !cmpTotOk(t) ? frEsc(cmpTotMsg(t)) : 'CBOM total of every ingredient row, Process Aid included')+'">TOTAL</td><td class="ar fontB bwEditCell'+(FR.s.rows.length && !cmpTotOk(t) ? ' red-text' : '')+'">'+f4(t)+'</td><td></td></tr>';   // 비어 있어도 0.0000 (참조 v6)
  $('#fr_pjContCard_2').html(
      frSub('Display Selection', 'No manufacturing context is assigned to this Compliance Item yet — Manufacturing BOM and CBOM Coverage are not displayed. Display Selection only changes visibility.',
            frBtn('frNewBtn', 'add', 'New CBOM', 'hBlue', true) + frX('frSel'))
    + sel
    + frSub('Composition BOM', 'Manual authoring of the Working Draft CBOM — add ingredients, then set Wt % and Ingredient Type. TOTAL = every ingredient row, Process Aid / Clean-up / Filter Aid included, and must be 100%.',
            frBtn('frAddBtn', 'add', 'Add Ingredient', '', lock) + frX('frBom'))
    + '<div class="mt10 ml10 mr10 fLine vCenter"><label class="bwDetChk"><input type="checkbox" class="filled-in jsFrDet"'+(FR.det ? ' checked' : '')+'><span>Ingredient Details</span></label></div>'
    + frTbl(FR.det ? ['10%', 'auto', '6%', '7%', '7%', '8%', '7%', '7%', '7%', '7%', '13%', '40px'] : ['15%', 'auto', '22%', '50px'],
            '<th class="al">Compliance ID</th><th class="al">Ingredient</th>'+(FR.det ? frDetHead() : '')+'<th class="ar nowrap bwEditHead">Working Draft CBOM<div class="font13 grey-text">'+frCbLbl()+'</div></th><th class="ac"></th>',
            rows || frEmpty(FR.det ? 4 + BW_DET_COLS.length : 4, 'No ingredients added — select Add Ingredient to start building this CBOM'), foot, 'frX_frBom'+(FR.det ? ' xScroll' : ''))   // 상세 열을 켜면 넓은 표 — 일반 상세 #bwMx 처럼 가로 스크롤
  );
  if(keep && keep.cls){ var $f = $('#fr_pjContCard_2 tr[data-i="'+keep.i+'"] .'+keep.cls); if($f.length) $f[0].focus(); }
  if(FR.pend.ing) cmpQs('#frIngQs', {src:frIngQs, pick:frIngPick});
}

// ── Reaction Scheme — Applied Reaction (Source Template · 조건) ──
// 요약 아래 역할 · 생성물 표 — 기존 상세 inRenderAr 와 같음. 원본 = 적용한 Reaction Template 버전의 lines · prods (hoo 2026-12-17)
//   역할 vs Input Behavior: 반응물은 Reacts 면 Match, 그 밖(촉매 등)은 Removed · Excluded 면 Expected. 생성물 수율 = Applied Reaction 기대 수율(있으면) · 나머지는 Template 값
function frArTables(cur){
  var tp = frTpl(), x = cur ? frInputs() : [], a = FR.s.ar || {}, none = 'No Reaction Template applied';
  var roles = tp ? (tp.v.lines || []).map(function(l){
    var hit = x.filter(function(p){ return p.cas === l.sub.cas; }), r = hit.find(function(p){ return p.rr === l.role; }) || hit[0], beh = r ? r.b : '';
    var st = !beh ? '<span class="orange-text">Behavior pending</span>'
           : l.role === 'REACTANT' ? (beh === 'Reacts' ? '<span class="green-text">✓ Match</span>' : '<span class="orange-text">⚠ Review ('+beh+')</span>')
           : (beh === 'Removed' || beh === 'Excluded' ? '<span class="green-text">✓ Expected</span>' : '<span class="orange-text">⚠ Review ('+beh+')</span>');
    return '<tr><td class="al">'+frEsc(l.sub.name)+'</td><td class="al">'+l.role+'</td><td class="al">'+(beh || '—')+'</td><td class="al">'+st+'</td></tr>';
  }).join('') : '';
  var yd = a.yld === '' || a.yld == null ? null : +a.yld;
  var prods = tp ? (tp.v.prods || []).map(function(p){ return '<tr><td class="al">'+frEsc(p.sub.name)+'</td><td class="al">'+p.role+'</td><td class="ar">'+(p.role === 'PRODUCT' && yd != null ? yd : p.yield)+'%</td></tr>'; }).join('') : '';
  return '<div class="row mg0"><div class="col s7 pl0">'
       + frTbl(['auto', '18%', '22%', '24%'], '<th class="al">Substance</th><th class="al">Role</th><th class="al">Input Behavior</th><th class="al">Status</th>', roles || frEmpty(4, none))
       + '</div><div class="col s5 pr0">'
       + frTbl(['auto', '24%', '34%'], '<th class="al">Product</th><th class="al">Role</th><th class="ar nowrap">Applied Reaction Yield</th>', prods || frEmpty(3, none))
       + '</div></div>';
}
function frCode(){ var m = /^\[([^\]]+)\]/.exec(FR.nm); return m ? m[1] : FR.ci; }   // Template Applicability 는 Item Code 기준
function frArId(){ return 'AR-'+FR.ci.replace(/^CI-/, ''); }
function frArOn(){ var a = FR.s.ar; return !!a && Object.keys(a).some(function(k){ return a[k] !== '' && a[k] != null; }); }
function frTpl(){ var a = FR.s.ar, t = a && a.tplId && typeof rxtFind === 'function' && rxtFind(a.tplId); return t ? {t:t, v:rxtVer(t, a.tplVer)} : null; }
var FR_AR_F = [['Reaction Type / Description', 'type'], ['Catalyst', 'cat'], ['Applied Conversion %', 'conv'], ['Temperature', 'temp'], ['Reaction Time', 'time'], ['Expected Yield %', 'yld']];
// Change Template — 원래 상세의 #inTplModal (행 클릭 → IN_TPL.sel → inTplRender = 이 함수)
function frTplRender(){
  var a = FR.s.ar || {}, ctx = {ci:frCode(), plant:'—', mat:'—', variant:'—'}, list = rxtApplicable(ctx);
  $('#inTplId').text(frArOn() ? frArId() : 'Initial Reaction');
  $('#inTplCtx').html(['CI · '+FR.ci, 'Plant · —', 'Material · —', 'Variant · —'].map(function(x, i){ return '<span class="roundBox bdGray'+(i ? ' ml5' : '')+'">'+x+'</span>'; }).join(''));
  $('#inTplTbody').html(list.length ? list.map(function(x){
    var cur = x.t.id === a.tplId && x.v.v === a.tplVer, on = IN_TPL.sel === x.t.id;
    return '<tr class="'+(cur ? 'inTplCur' : 'cPointer')+(on ? ' on' : '')+'"'+(cur ? '' : ' data-id="'+x.t.id+'"')+'>'
         + '<td class="ac">'+(cur ? '<span class="roundBox bdGreen">Current</span>' : '<label><input type="radio" class="with-gap mocha25" name="inTplPick"'+(on ? ' checked' : '')+'><span></span></label>')+'</td>'
         + '<td class="al fontM nowrap">'+rxtLbl(x.t, x.v)+'</td><td class="al">'+rxtEsc(x.v.name)+'</td><td class="al nowrap">'+rxtScopeTxt(x.scope)+'</td>'
         + '<td class="ar nowrap">'+rxtConv(x.v)+'</td><td class="al nowrap">'+rxtTemp(x.v)+' · '+rxtTime(x.v)+'</td></tr>'; }).join('')
    : '<tr><td colspan="6" class="ac grey-text">No applicable Active template for this Compliance Item</td></tr>');
  $('#inTplOk').toggleClass('disabled', !IN_TPL.sel);
}
function frTplApply(){
  if(frLock() || !IN_TPL.sel) return;
  var t = rxtFind(IN_TPL.sel), v = t && rxtActive(t); if(!v) return;
  var p = v.prods.find(function(x){ return x.role === 'PRODUCT'; });
  FR.s.ar = {tplId:t.id, tplVer:v.v, type:v.type || '', cat:v.cat ? v.cat.name : '', conv:v.conv === '' || v.conv == null ? '' : +v.conv,
             temp:rxtTemp(v) === '—' ? '' : rxtTemp(v), time:rxtTime(v) === '—' ? '' : rxtTime(v), yld:p && p.yield !== '' && p.yield != null ? +p.yield : ''};
  $('#inTplModal').modal('close'); frTouch();
  tlToast({html:'Source Template '+rxtLbl(t, v)+' — defaults applied to '+frArId()+' only; Input Residual and Reaction Products are kept', type:'ok'});
}
// Reaction Details — 원래 상세의 #inRxModal (Edit Conditions · Cancel 은 원래 핸들러가 IN_RX.edit 를 바꾸고 inRenderRx = 이 함수를 부름)
function frRxRender(){
  var a = FR.s.ar || {}, tp = frTpl(), ed = IN_RX.edit && !frLock();
  $('#inRxId').text(frArOn() ? frArId() : 'Initial Reaction');
  $('#inRxTpl').text('Source Template '+(tp ? rxtLbl(tp.t, tp.v) : '—'));
  $('#inRxEditBar').html(ed
    ? '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall mr5 jsRxCancel">Cancel</a><a href="javascript:;" class="waves-effect waves-light hBtn hSmall hBlue jsFrRxSave"><i class="material-symbols-outlined left">check</i>Apply</a>'
    : (frLock() ? '' : '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall mr5 jsRxEdit" data-tip="Changes this Applied Reaction only — the Source Template is not changed. Conversion and yield are reference values"><i class="material-symbols-outlined left">edit</i>Edit Conditions</a>')
      + '<span class="inOff" data-tip="Template Master maintenance is outside this request"><a href="javascript:;" class="waves-effect waves-light hBtn hSmall disabled"><i class="material-symbols-outlined left">save</i>Save to Template</a></span>');
  $('#inRxCond').html(FR_AR_F.map(function(f){
    var v = a[f[1]] == null ? '' : a[f[1]];
    return '<div class="row"><div class="col s2 ar pl0">'+f[0].replace(' / Description', '').replace('Applied ', '')+'</div><div class="col s10'+(ed ? '' : ' val')+'">'
      + (ed ? '<div class="aniInput"><input type="text" class="browser-default jsFrRxIn" data-f="'+f[1]+'" value="'+frEsc(v)+'"><span class="focus-border"></span></div>' : (v === '' ? '—' : frEsc(v)))+'</div></div>';
  }).join(''));
  // Process Action — Input Substance Fate (v6 fateTable)
  var x = frInputs(), n = {Reacts:0, Remains:0, Removed:0, Excluded:0}, pend = 0;
  $('#inRxFateTbody').html(x.length ? x.map(function(p, i){
    if(n[p.b] != null) n[p.b]++; if(!p.b || p.res === '') pend++;
    var first = !i || x[i - 1].i !== p.i, sp = 1; if(first) while(x[i + sp] && x[i + sp].i === p.i) sp++;
    var r = +p.res / 100, fate = !p.b || p.res === '' ? '<span class="orange-text">Not defined</span>'
      : p.b === 'Excluded' ? 'Excluded from calculation'
      : '<span class="fontM">'+p.res+'% retained</span> · '+f4(p.c * r)+'% of basis'+(p.b === 'Reacts' ? ' · '+f4(p.c * (1 - r))+'% consumed' : p.b === 'Removed' ? ' · '+f4(p.c * (1 - r))+'% removed' : '');
    return '<tr>'+(first ? '<td class="al fontM nowrap"'+(sp > 1 ? ' rowspan="'+sp+'"' : '')+'><span class="matLink" data-tip="Open in Raw Material Hub" data-tip-pos="bottom">'+frEsc(p.ing)+'</span><div class="font13 grey-text">'+p.cid+'</div></td>' : '')
         + '<td class="al"><div class="nowrap">'+frEsc(p.name)+'</div><div class="font13 grey-text">'+(p.cas || '—')+'</div></td><td class="al nowrap">'+(p.b || '—')+'</td><td class="ar nowrap">'+f4(p.c)+'%</td><td class="al">'+fate+'</td></tr>';
  }).join('') : '<tr><td colspan="5" class="ac grey-text">No input substances available</td></tr>');
  $('#inRxSum').html(!x.length ? '' : pend ? '<span class="orange-text">'+pend+' substance(s) need a Behavior / Residual decision</span>'
    : '<span class="green-text">✓ Reaction definition complete</span> · '+n.Reacts+' react · '+n.Remains+' remain · '+n.Removed+' removed · '+n.Excluded+' excluded');
}
function frRxSave(){
  if(frLock()) return;
  var v = {}; $('#inRxCond .jsFrRxIn').each(function(){ v[$(this).data('f')] = $.trim($(this).val()); });
  var bad = ['conv', 'yld'].filter(function(k){ return v[k] !== '' && !frValid(v[k]); });
  if(bad.length){ tlToast({html:'Conversion and yield must be between 0 and 100%', type:'warn'}); return; }
  ['conv', 'yld'].forEach(function(k){ if(v[k] !== '') v[k] = +v[k]; });
  FR.s.ar = $.extend({}, FR.s.ar || {}, v);
  IN_RX.edit = false; frTouch(); frRxRender();
  tlToast({html:frArId()+' conditions updated — the Source Template is not changed', type:'ok'});
}

function frIn(){
  var cur = frInCur() && FR.s.rows.length > 0, lock = frLock(), x = frInputs(), z = frResult();
  var wait = 'Add ingredients in BOM Workspace to build the Input Composition';
  var lin = '<div class="inputArea mt10">'
          + frRow2('Input Composition', cur ? FR.inId+' v1'+frChip('bdBlue ml10', frLock() ? 'IN APPROVAL' : 'DRAFT') : '', 'Plant', '')
          + frRow2('Source CBOM', FR.cb, 'CBOM Version', 'v1')
          + frRow2('Composition Variant', '', 'Creation Basis', 'Initial creation from Working Draft CBOM')
          + '</div>';
  var ctx = frTbl(['70px', '8%', '25%', '24%', 'auto', '17%'], '<th class="ac">Select</th><th class="al">Plant</th><th class="al">CBOM</th><th class="al">Applicability</th><th class="al">Input Composition</th><th class="al">Status</th>',
    '<tr class="inCtxOn"><td class="ac">'+frCtxChk()+'</td><td class="al fontM">—</td><td class="al nowrap">'+FR.cb+frDraft('ml10')+'</td><td class="al">—</td><td class="al nowrap">'+(cur ? FR.inId+frDraft('ml10') : '—')+'</td><td class="al nowrap">'+(cur ? frChip('bdBlue', frLock() ? 'IN APPROVAL' : 'DRAFT') : '—')+'</td></tr>', '', 'frCtx');
  // 같은 원료의 성분 행은 원료 칸을 합침(rowspan) — 원래 상세 inRenderMx 와 같음. 원료 이름 = Raw Material Hub 링크
  var span = {}; x.forEach(function(p){ span[p.i] = (span[p.i] || 0) + 1; });
  var inRows = x.map(function(p, n){
    // Behavior · Res — 기존 상세 inBehCell · inResCell 과 같은 표현: 하나뿐이면 '(auto)', Remains · Excluded 는 '(locked)', Reacts 는 기대 잔류 힌트
    var beh = p.a.length === 1 ? p.b+' <span class="font13 grey-text">(auto)</span>' : frSel('jsFrBeh', p.b, p.a, ' data-k="'+p.key+'"', true);
    var conv = FR.s.ar && FR.s.ar.conv !== '' && FR.s.ar.conv != null ? +FR.s.ar.conv : null;
    var hint = p.b === 'Reacts' && conv != null ? '<div class="font13 grey-text nowrap" data-tip="Expected residual from the Applied Reaction conversion ('+conv+'%) — a reference only, the Residual is set by Technology">exp ~'+(+(100 - conv).toFixed(1))+'%</div>' : '';
    var res = (p.b === 'Reacts' || p.b === 'Removed') ? frNum('jsFrRes'+(p.res === '' ? ' inNeed' : ''), p.res, ' data-k="'+p.key+'"', '0–100', 'inNumIn')+hint : (p.res === '' ? '' : p.res+' <span class="font13 grey-text">(locked)</span>');
    var ct = p.svhc ? 'Impurity' : (p.b === 'Reacts' ? 'Active Component' : 'Constituent');   // 기존 상세 Input 의 CT 와 같은 규칙
    var first = !n || x[n - 1].i !== p.i;
    var ing = first ? '<td class="al inName inIng"'+(span[p.i] > 1 ? ' rowspan="'+span[p.i]+'"' : '')+'><span class="fontM matLink" data-tip="Open in Raw Material Hub" data-tip-pos="bottom">'+frEsc(p.ing)+'</span><div class="font13 grey-text">'+p.cid+'</div></td>' : '';
    return '<tr>'+ing+'<td class="al inName">'+frSubLink(p.name, p.cid)+'<div class="font13 grey-text">'+(p.cas || '—')+' · '+(p.ec || '—')+'</div></td><td class="al nowrap">'+ct+'</td>'
         + '<td class="al nowrap inGs bwEditCell">'+beh+'</td><td class="ar nowrap bwEditCell">'+res+'</td><td class="ar bwEditCell">'+frInVal(p.c, p.key)+'</td><td class="al bwEditCell">'+frUomCell(p.key)+'</td><td class="ar bwEditCell">'+frInVal(p.u, p.key)+'</td></tr>';
  }).join('');
  // 합계 두 줄 (설계자 최종 요청 05, 일반 상세와 같음) — Excluded subtotal(참고) · Included TOTAL(Excluded 뺀 실제 합계), 둘 다 %
  function inTot(cls, lbl, tip, ex){ var r = x.filter(function(p){ return (p.b === 'Excluded') === ex; });
    return '<tr class="fontB '+cls+'"><td class="al fontB" colspan="3" data-tip="'+tip+'">'+lbl+'</td><td class="inGs bwEditCell"></td><td class="bwEditCell"></td><td class="ar fontB bwEditCell">'+frN2(r.reduce(function(a, p){ return a + p.c; }, 0))+'</td><td class="bwEditCell"></td><td class="ar fontB bwEditCell">'+frN2(r.reduce(function(a, p){ return a + p.u; }, 0))+'</td></tr>'; }
  var inFoot = x.length ? inTot('inTotEx grey-text', 'Excluded subtotal (%)', 'Process Aid, Clean-up and Filter Aid rows. Shown for reference, not added to the total', true)
                        + inTot('inTot', 'Included TOTAL (%)', 'Every row except Excluded. This total flows on to Item Composition', false) : '';
  // TOTAL 줄 (설계자 최종 요청 07, 일반 상세와 같음) — 보이는 행 값의 합
  var rgIn = 0, rgRes = 0, rgMiss = 0;
  var rg = x.filter(function(p){ return p.b === 'Reacts'; }).map(function(p){
    var ok = p.res !== '';
    rgIn += +frN2(p.c); if(ok) rgRes += +frN2(p.c * p.res / 100); else rgMiss++;
    return '<tr><td class="al">'+frSubCell(p.name, p.cid, p.cas)+'</td><td class="al">Reacts</td><td class="ar">'+frN2(p.c)+'</td><td class="ar">'+(ok ? frN2(p.c * p.res / 100) : '<span class="orange-text" data-tip="Residual not entered yet">—</span>')+'</td></tr>';
  }).join('');
  if(rg) rg += '<tr class="fontB inTotRow"><td class="al fontB" colspan="2">TOTAL</td><td class="ar fontB">'+rgIn.toFixed(2)+'</td><td class="ar fontB'+(rgMiss ? ' orange-text' : '')+'"'+(rgMiss ? ' data-tip="'+rgMiss+' residual'+(rgMiss > 1 ? 's' : '')+' not entered yet, not counted"' : '')+'>'+rgRes.toFixed(2)+'</td></tr>';
  var rp = FR.s.rp.map(function(p, i){
    var d = ' data-i="'+i+'"';
    return '<tr><td class="al">'+frSubCell(p.name, '', p.cas)+'</td>'
         + '<td class="al">'+frSel('jsFrRp', p.reach, IN_RP_REACH, d+' data-f="reach"')+'</td>'
         + '<td class="al">'+frSel('jsFrRp', p.origin, IN_RP_ORIGIN, d+' data-f="origin"')+'</td>'
         + '<td class="al">'+frSel('jsFrRp', p.ct, IN_RP_CTYPE, d+' data-f="ct"')+'</td>'
         + '<td class="ar">'+frNum('jsFrRp', p.res, d+' data-f="res"', '', 'inRpNum')+'</td><td class="ar inRpCur">—</td><td class="ar">'+frNum('jsFrRp', p.c, d+' data-f="c"', '', 'inRpNum')+'</td>'
         + '<td class="al nowrap">Technology</td><td class="ac">'+(lock ? '' : '<a href="javascript:;" class="jsFrRpDel"'+d+' data-tip="Remove"><i class="material-symbols-outlined tiny">close</i></a>')+'</td></tr>';
  }).join('');
  if(FR.pend.rp) rp += '<tr class="frPend"><td class="al">'+cmpQsIn('frRpQs', 'Search substance')+'</td><td colspan="7"></td><td class="ac">'+cmpQsDel('jsFrPendDel')+'</td></tr>';
  var rpSum = FR.s.rp.reduce(function(a, p){ return a + +(+p.c || 0).toFixed(2); }, 0);
  // TOTAL 줄 (설계자 최종 요청 07) — Current % · Conc % 합(신규 CI 는 Current 없음). Residual % 는 비율이라 안 더함
  if(FR.s.rp.length) rp += '<tr class="fontB inTotRow"><td class="al fontB" colspan="4">TOTAL</td><td class="ar grey-text" data-tip="Residual % is a rate per product, not summed">—</td><td class="ar grey-text">—</td>'
    + '<td class="ar fontB"'+(z.consumed ? ' data-tip="Reacted input '+z.consumed.toFixed(2)+'%, not auto-balanced"' : '')+'>'+rpSum.toFixed(2)+'</td><td colspan="2"></td></tr>';
  var rmBy = {Removed:0, Excluded:0, Loss:0};
  var rm = z.removed.map(function(p){ rmBy[p[1] === 'Removed' || p[1] === 'Excluded' ? p[1] : 'Loss'] += +f4(p[3]); return '<tr><td class="al">'+frSubCell(p[0], p[5], p[4])+'</td><td class="al">'+p[1]+'</td><td class="al">'+frEsc(p[2])+'</td><td class="ar">'+f4(p[3])+'</td></tr>'; }).join('');
  // TOTAL 줄 (설계자 최종 요청 07) — Excluded 와 실제 Removed, Reaction Product 잔류 손실을 나눠 보임
  if(rm) rm += '<tr class="fontB inTotRow"><td class="al fontB" colspan="2">TOTAL</td><td class="al font13">Removed '+rmBy.Removed.toFixed(4)+' / Excluded '+rmBy.Excluded.toFixed(4)+' / Residual loss '+rmBy.Loss.toFixed(4)+'</td><td class="ar fontB">'+(rmBy.Removed + rmBy.Excluded + rmBy.Loss).toFixed(4)+'</td></tr>';
  // Reaction Scheme — 기존 상세 inRenderAr 와 같은 칸 · 순서 · 폭(s2 s3 s2 s5). Expected Yield 는 NPI 에서 Reaction Details 로 정하는 값이라 끝에 한 칸
  var a = FR.s.ar || {}, tp = frTpl(), on = frArOn();
  function av(f, unit){ var v = a[f]; return v === '' || v == null ? '—' : frEsc(v)+(unit || ''); }
  var tc = tp && tp.v.conv !== '' && tp.v.conv != null ? +tp.v.conv : null;
  var conv = a.conv === '' || a.conv == null ? '—' : a.conv+'% <span class="font13 grey-text ml5"'+(tc != null && +a.conv !== tc ? ' data-tip="Source Template default '+tc+'%">(applied)' : '>(Applied Reaction default)')+'</span>';
  var arF = [['Applied Reaction', on ? frArId()+' '+frChip('bdBlue ml5', lock ? 'In Approval' : 'Draft') : '—'],
             ['Source Template', tp ? rxtLbl(tp.t, tp.v)+' · '+rxtEsc(tp.v.name) : '—'],
             ['Compliance Item · Plant', frCode()+' · —'], ['Reaction Type', av('type')],
             ['Catalyst', av('cat')], ['Default Conversion', conv],
             ['Temperature', av('temp')], ['Reaction Time', av('time')],
             ['Expected Yield', av('yld', '%')], ['', '']];
  var ar = '<div class="inputArea mt10">';
  for(var i = 0; i < arF.length; i += 2) ar += '<div class="row"><div class="col s2 ar pl0">'+arF[i][0]+'</div><div class="col s3 val">'+arF[i][1]+'</div><div class="col s2 ar pl0">'+arF[i + 1][0]+'</div><div class="col s5 val">'+arF[i + 1][1]+'</div></div>';
  ar += '</div>';
  $('#fr_pjContCard_3').html(
      frSub('Input Composition Basis / Lineage', 'Where the working Input Composition comes from — read-only traceability.')
    + lin
    + frSub('Input Composition Contexts', 'No plant yet — one context: the Working Draft CBOM v1.')
    + ctx
    + frSub('Input Composition', 'Starting-material substances — Composition BOM line × source material composition. Behavior follows the Ingredient Type: Blend → Remains 100%, Process Aid / Clean-up / Filter Aid → Excluded 0%. Reagent and Separates need Technology confirmation. UoM changes how Input Value and Upper are shown; totals stay in %.', frX('frIn'), cur ? '<span class="inHdTxt">'+FR.cb+'</span>'+frDraft('ml10') : '')
    + frTbl(['17%', 'auto', '9%', '13%', '10%', '9%', '80px', '9%'], '<th class="al">Ingredient</th><th class="al">Substance / CAS / EC</th><th class="al">CT</th><th class="al inGs bwEditHead">Behavior</th><th class="ar bwEditHead">Res</th><th class="ar bwEditHead" data-tip="Composition BOM amount × source material composition, in the UoM of the row">Input Value</th><th class="al bwEditHead">UoM</th><th class="ar bwEditHead">Upper</th>',
            cur ? (inRows || frEmpty(8, 'No source substance composition available')) : frEmpty(8, wait), cur ? inFoot : '', 'frX_frIn')
    + frSub('Reagents', 'Auto-derived from Input Composition (Behavior = Reacts) · read-only.', frX('frRg'))
    + frTbl(['auto', '16%', '16%', '16%'], '<th class="al">Substance / CAS</th><th class="al">Behavior</th><th class="ar">Input %</th><th class="ar">Residual %</th>',
            cur ? (rg || frEmpty(4, 'No reacting substances')) : frEmpty(4, wait), '', 'frX_frRg')
    + frSub('Reaction Scheme', 'A Reaction Template is optional — conversion and yield are reference values, not automatic commitments.',
            frBtn('frTplBtn', 'swap_horiz', 'Change Template', '', lock || !cur, 'Applicable Active templates for this Compliance Item') + frBtn('frRxBtn', 'science', 'Reaction Details', '', !cur))
    + ar
    + frArTables(cur)
    + frSub('Reaction Products', 'Technology-authored. Conc. is a batch-basis concentration; Retained = Conc. × Residual, the rest goes to Removed Components. Not auto-balanced against the reacted input.',
            frBtn('frRpAdd', 'add', 'Add Substance', '', lock || !cur || !FR.s.rows.length) + frX('frRp'))
    + frTbl(['auto', '12%', '12%', '12%', '10%', '9%', '10%', '11%', '50px'], '<th class="al">Substance / CAS</th><th class="al">REACH Type</th><th class="al">Origin</th><th class="al">Component Type</th><th class="ar">Residual %</th><th class="ar nowrap" data-tip="Committed Current value (read-only)">Current %</th><th class="ar nowrap">Conc. %</th><th class="al">Source</th><th class="ac"></th>',
            cur ? (rp || frEmpty(9, 'No reaction products')) : frEmpty(9, wait), '', 'frX_frRp')
    + frSub('Removed Components', 'Auto-derived · read-only. Excluded quantities are trace only; reacted consumption is not physical removal.', frX('frRm'))
    + frTbl(['auto', '14%', '30%', '14%'], '<th class="al">Substance / CAS</th><th class="al">Source</th><th class="al">Origin</th><th class="ar">Removed %</th>',
            cur ? (rm || frEmpty(4, 'Nothing removed')) : frEmpty(4, wait), '', 'frX_frRm')
  );
  if(FR.pend.rp) cmpQs('#frRpQs', {src:cmpSubQs(function(x){ return FR.s.rp.some(function(p){ return p.cas === x.cas && p.name === x.name; }); }), pick:frRpPick});
}

// Item Conc — 정규화를 Apply 했으면 그 값(FR.s.nz), 아니면 남은 질량 기준
function frItConc(p, z){ return FR.s.nz && FR.s.nz[p.id] != null ? FR.s.nz[p.id] : p.c / z.mass * 100; }
function frItNorm(){
  var z = frResult(); if(frLock() || !frReady()) return;
  var by = {}; z.rows.forEach(function(p){ by[p.id] = p; });
  nzOpen({target:FR.itId+' v1 · Draft', applyLbl:'Apply to Item',
    rows:z.rows.map(function(p){ return {id:p.id, u:+(p.u / z.mass * 100).toFixed(4), l:null}; }),
    now:function(id){ return +frItConc(by[id], z).toFixed(4); },
    meta:function(id){ var p = by[id]; return p ? {name:p.name, cas:p.cas || '—'} : null; },
    apply:function(res){ FR.s.nz = {}; res.rows.forEach(function(x){ FR.s.nz[x.id] = x.n; }); FR.s.nzRule = res.rule; frTouch(); }});
}

// Item CT · TS — 기존 상세 Item 표와 같은 공유 속성(목록 IT_CT · IT_TS). 새 CI 라 기본값 없이 고름, 계산에 영향 없음 (hoo 2026-12-17)
function frAttr(id){ FR.s.attr = FR.s.attr || {}; return FR.s.attr[id] || {ct:'', ts:''}; }
function frAttrHead(){
  var tip = 'Shared attribute — one value for every plant item and the Master. Changed only through an Update';
  return '<th class="al nowrap" rowspan="2"><span data-tip="Component Type · '+tip+'">CT</span></th><th class="al nowrap" rowspan="2"><span data-tip="Trade Secret · '+tip+'">TS</span></th>';
}
function frAttrCells(id){
  var a = frAttr(id), d = ' data-k="'+frEsc(id)+'"';
  return '<td class="al">'+frSel('jsFrAttr', a.ct, IT_CT, d+' data-f="ct"', true)+'</td><td class="al">'+frSel('jsFrAttr', a.ts, IT_TS, d+' data-f="ts"', true)+'</td>';
}
// CT · TS 를 안 고른 성분 (Submit 막음 — 기존 itCheck 'Component Type required' · 'Trade Secret required')
function frAttrMiss(){ return frReady() ? frResult().rows.filter(function(p){ var a = frAttr(p.id); return !a.ct || !a.ts; }) : []; }
// Technical Composition Assessment — 기존 상세 itRenderTa · itTaCheck 와 같은 입력 · 검사 (SiH · 밴드 · 최대 ppm · D4 → PCAA · Analogy) (hoo 2026-12-17)
var FR_TA0 = {sih:'', band:'', ppm:'', follow:'', cat:''};
function frTaV(){ return $.extend({}, FR_TA0, FR.s.ta || {}); }
function frD4(z){ var p = z && z.rows.find(function(r){ return r.cas === '556-67-2'; }); return p ? frItConc(p, z) : 0; }
function frTaIssues(){
  if(!frReady()) return [];
  var t = frTaV(), d4 = frD4(frResult()), req = d4 >= 0.025 && d4 <= 3, is = [];
  if(!t.sih) is.push('Contains SiH? required');
  if(t.sih === 'Yes' && !t.band) is.push('SiH band required');
  if(itSihConflict(t)) is.push('SiH '+t.ppm+' ppm conflicts with band '+t.band);
  if(req && !t.follow) is.push('PCAA — analogy followed? required');
  if(req && t.follow && !t.cat) is.push('PCAA — analogy category required');
  return is;
}
function frTa(ok, z){
  var lock = frLock(), t = frTaV(), tp = frTpl();
  function sel(f, opts, cls){
    if(lock) return t[f] ? frEsc(t[f]) : '—';
    return '<select class="browser-default ht25 jsFrTa '+cls+(t[f] ? '' : ' inNeed')+'" data-f="'+f+'"><option value=""'+(t[f] ? '' : ' selected')+'>— Select —</option>'
         + opts.map(function(o){ return '<option'+(o === t[f] ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>';
  }
  function row(a, b){ return '<div class="row">'+a+(b || '<div class="col s6"></div>')+'</div>'; }
  function f(lbl, val){ return '<div class="col s2 ar pl0">'+lbl+'</div><div class="col s4 val">'+val+'</div>'; }
  var h = row(f('Item Composition', '<div class="fLine vCenter"><span>'+(ok ? FR.itId : '—')+'</span>'+(ok ? frChip('bdBlue ml10', 'v1 Update') : frChip('bdGray ml10', 'No Item yet'))+'</div>'),
              f('Reaction Template', tp ? '<span data-tip="Source Reaction Template of this Applied Reaction — supplies the assessment rules, the result is confirmed here">'+rxtLbl(tp.t, tp.v)+'</span>' : '—'));
  if(ok){
    var det = z.rows.some(function(p){ return /hydrogen ?siloxane|methylhydrogen|si-?h\b|\bsih\b|hydrido/i.test(p.name || ''); }), d4 = frD4(z), req = d4 >= 0.025 && d4 <= 3;
    h += row(f('Contains SiH?', '<div class="fLine vCenter">'+sel('sih', ['Yes', 'No'], 'itTaYn')
              + frChip('ml10 '+(det ? 'bdOrange' : 'bdGray'), det ? 'SiH structure detected' : 'No SiH structure detected', 'Prototype name match — production uses the Substance Master contains_sih flag')+'</div>'),
             t.sih === 'Yes' ? f('SiH Band', sel('band', IT_SIH_BANDS, 'itTaBand')) : '');
    if(t.sih === 'Yes'){
      var ppm = lock ? (t.ppm ? frEsc(t.ppm) : '—') : '<div class="aniInput itTaPpm"><input type="text" class="browser-default ar jsFrTaPpm" value="'+frEsc(t.ppm)+'" placeholder="ppm"><span class="focus-border"></span></div>';
      h += row(f('Max SiH (ppm) <i class="material-icons helpTooltip" data-tip="Maximum expected / test value, if available · 1 cc H₂/g = 44.6 ppm H₂">help</i>',
                 '<div class="fLine vCenter">'+ppm+(itSihConflict(t) ? '<span class="orange-text ml10">Conflicts with the selected band</span>' : '')+'</div>'));
    }
    h += row(f('D4 Concentration', '<div class="fLine vCenter"><span>'+(d4 > 0 ? d4.toFixed(3)+' %' : 'not present')+'</span>'
              + frChip('ml10 '+(req ? 'bdOrange' : 'bdGray'), req ? 'PCAA Required' : 'PCAA Not Applicable', 'Calculated from this Item Composition — PCAA applies when D4 is between 250 ppm and 3%')+'</div>'),
             req ? f('Analogy Followed?', sel('follow', ['Yes', 'No'], 'itTaYn')) : '');
    if(req && t.follow) h += row('<div class="col s2 ar pl0">Analogy Category</div><div class="col s10 val">'+sel('cat', t.follow === 'Yes' ? IT_PCAA_YES : IT_PCAA_NO, 'itTaCat')+'</div>', ' ');
  }
  return '<div class="inputArea mt10 frTa">'+h+'</div>';
}
// Submit 을 막는 이유 (기존 Item 검사와 같은 조건) — 없으면 ''
function frSubmitWhy(){
  if(frAttrMiss().length) return 'Select Component Type (CT) and Trade Secret (TS) for every substance in Item Composition';
  var ti = frTaIssues(); return ti.length ? 'Technical Composition Assessment — '+ti.join(' · ') : '';
}
function frIt(){
  var lock = frLock(), cur = frInCur() && FR.s.rows.length > 0, e = cur ? frErrors() : [], ok = cur && frReady(), z = ok ? frResult() : null;
  var ctx = frTbl(['70px', '8%', '25%', '24%', 'auto', '17%'], '<th class="ac">Select</th><th class="al">Plant</th><th class="al">Applicable Active CBOM</th><th class="al">Applicability</th><th class="al">Item Composition</th><th class="al">States</th>',
    '<tr class="inCtxOn"><td class="ac">'+frCtxChk()+'</td><td class="al fontM">—</td><td class="al nowrap">'+FR.cb+frDraft('ml10')+'</td><td class="al">—</td><td class="al nowrap">'+(ok ? FR.itId+frDraft('ml10') : '—')+'</td>'
    + '<td class="al nowrap">'+(ok ? frChip('bdBlue', lock ? 'IN APPROVAL' : 'UPDATE') : frChip('bdRed', 'v1 required', 'A new CBOM needs its Item Composition v1 — calculated once the governed inputs are complete'))+'</td></tr>', '', 'frCtx');
  var body = !cur ? frEmpty(7, 'Add ingredients in BOM Workspace first')
           : !ok ? frEmpty(7, 'Calculated automatically once the governed inputs are complete')
           : z.rows.map(function(p){ var nz = FR.s.nz && FR.s.nz[p.id] != null;
               return '<tr><td class="al inName"><span class="fontM">'+frEsc(p.name)+'</span>'+nzHazChip(p.id)+'<div class="font13 grey-text">'+(p.cas || '—')+'</div></td>'+frAttrCells(p.id)+'<td class="al inGs bwEditCell">'+p.src.join(' + ')+'</td>'
                    + '<td class="ar bwEditCell'+(nz ? ' blue-text fontM' : '')+'"'+(nz ? ' data-tip="Normalized — retained-mass value '+frN2(p.c / z.mass * 100)+'"' : ' data-tip="Retained mass '+f4(p.c)+'% of batch"')+'>'+frN2(frItConc(p, z))+'</td><td class="ar bwEditCell">—</td><td class="ar bwEditCell">'+frN2(p.u / z.mass * 100)+'</td></tr>'; }).join('');
  var foot = ok ? '<tr class="fontB"><td class="al fontB">TOTAL</td><td></td><td></td><td class="inGs bwEditCell"></td><td class="ar fontB bwEditCell">100.00</td><td class="bwEditCell"></td><td class="ar fontB bwEditCell">'+frN2(z.rows.reduce(function(a, p){ return a + p.u; }, 0) / z.mass * 100)+'</td></tr>' : '';
  $('#fr_pjContCard_4').html(
      frSub('Item Composition Contexts', 'No plant yet — one context: the Working Draft CBOM v1.')
    + ctx
    + frSub('Item Composition', 'Final technical product composition — Remains + residual reactants + retained Reaction Products, Removed / Excluded taken out, identical substances combined and normalized to the retained mass.',
            (FR.s.nz ? nzStaleChip(FR.s.nzRule) : '') + frBtn('frItNorm', 'percent', 'Normalize', '', lock || !ok, 'Standard Normalization — Conc to 100% from Upper, within each substance\'s protected minimum') + frX('frIt'), ok ? '<span class="inHdTxt">'+FR.itId+'</span>'+frDraft('ml10') : '')
    + (e.length ? '<div class="font13 red-text ml10 mt10">'+e.map(frEsc).join('<br>')+'</div>' : '')
    + frTbl(['auto', '130px', '130px', '22%', '11%', '11%', '11%'], '<tr><th class="al" rowspan="2">Substance / CAS</th>'+frAttrHead()+'<th class="ac inGs bwEditHead" colspan="4"><div class="fLine vCenter hCenter">Update'+frDraft('ml10')+'</div></th></tr>'
            + '<tr><th class="al inGs bwEditHead">Src</th><th class="ar bwEditHead">Conc</th><th class="ar bwEditHead">Lower</th><th class="ar bwEditHead">Upper</th></tr>', body, foot, 'frX_frIt')
    + frSub('Technical Composition Assessment', 'SiH and PCAA confirmation after Item Composition. EU REACH compositions are kept in the EU REACH Composition tab.')
    + frTa(ok, z)
  );
}

function frAp(){
  var lock = frLock(), why = frSubmitWhy(), ok = frReady() && !why;
  var st = lock ? frChip('bdBlue ml5', 'In Approval') : frChip('bdOrange ml5', 'Draft');
  // 결재선 — 기존 상세 apLine 그대로(초안이면 날짜 · 상태 빈칸, 올리면 작성자 Drafted · 다음 Pending)
  var line = apLine().map(function(r, i){
    var st = lock ? (i ? (i === 1 ? 'pending' : '') : 'drafted') : '', dt = lock && !i ? FR.s.submitted : '-';
    return '<tr'+(st === 'pending' ? ' class="active"' : '')+'><td class="ac">'+r.type+'</td><td class="ac">'+r.name+'</td><td class="ac">'+dt+'</td><td class="ac">'+apprRowBadge(st)+'</td></tr>';
  }).join('');
  $('#fr_pjContCard_appr').html(
      '<div class="cardSubTitArea mt30"><div class="cardSubTit">Approval Status <i class="material-icons helpTooltip" data-tip="The first request of this Compliance Item covers the Working Draft CBOM v1 with its Input and Item Composition. No SDS, Legal Composition or MERP publication is triggered — review routing and release gates require confirmation.">help</i> '+st+'</div>'
    + '<div class="fLine vCenter mr10">'+frBtn('frVhBtn', 'history', 'Version History')+(lock ? '' : frBtn('frSubmit', 'send', 'Submit for Approval', 'hViva', !ok, why))+'</div></div>'
    + frTbl(['auto', '35%', '160px', '120px'], '<th class="ac">Approval Type</th><th class="ac">Name</th><th class="ac">Date</th><th class="ac">Status</th>', line)
  );
}

function frMaster(){
  $('#fr_pjContCard_master').html(
      frSub('Master Item Composition', 'A Working Draft is not automatically published as a Master or Legal Composition — inclusion rules require business confirmation.')
    + frTbl(['auto'], '<th class="al">Master Item Composition</th>', frEmpty(1, 'No approved Master Item Composition is available'))
  );
}

function frRender(){ if(frLock()) FR.pend = {ing:false, rp:false}; frHdr(); frBasic(); frBom(); frIn(); frIt(); frAp(); }

function frSave(){
  if(frLock()) return;
  FR.s.saved = bwNow();
  try { localStorage.setItem(FR.key, JSON.stringify(FR.s)); tlToast({html:'Draft saved · '+FR.s.saved, type:'ok'}); }
  catch(e){ FR.s.saved = ''; tlToast({html:'Draft could not be saved — browser storage unavailable', type:'warn'}); }
  frRender();
}

// Add Ingredient — mapis 공통 추가 방식 (hoo 2026-12-17): 표 맨 아래 빈 줄 + 원료 퀵서치. Wt % · Ingredient Type 은 그 줄에서
//   첫 생성이라 Add Reason 없음. 마스터에 없는 원료 = 입력한 이름 그대로 New ingredient (not registered) → Pending registration 줄, 근거 문서는 그 줄에서 첨부 (참조 v6 addNew)
function frAddOpen(){ if(frLock()) return; FR.pend.ing = true; frRender(); cmpQsGo('#frIngQs'); }
function frIngQs(q, raw){
  var l = FR_CAT.filter(function(m){ return !FR.s.rows.some(function(r){ return r.cid === m.cid; }) && (!q || (m.cid+' '+m.name+' '+(m.comp || '')).toLowerCase().indexOf(q) > -1); })
    .map(function(m){ return {label:m.name, html:'<span class="fontM">'+m.cid+'</span> '+frEsc(m.name)+'<span class="cmpQsSub">'+(m.comp || 'No Compliance Item')+'</span>', x:m}; });
  if(raw) l.push({label:raw, html:'New ingredient (not registered) — <span class="fontM">'+frEsc(raw)+'</span>', x:{newName:raw}});
  return l.length ? l : [{label:'', html:'Type to search or to add a new ingredient'}];
}
function frIngPick(m){
  FR.s.rows.push(m.newName ? {cid:'PEND-'+Date.now(), name:m.newName, qty:'', type:'', pending:true, docs:''} : {cid:m.cid, name:m.name, qty:'', type:''});
  FR.pend.ing = false; frBomChanged();
  $('#fr_pjContCard_2 tbody tr[data-i="'+(FR.s.rows.length - 1)+'"] .jsFrQty').focus();
}

// Compliance ID 링크 → 원료 조성 정보 모달(#bwIngModal, 원래 상세 bwIngOpen 과 같은 모달) — Used in this Composition 은 이 CBOM v1 한 줄
function frIngOpen(i){
  var r = FR.s.rows[i], m = frCat(r.cid) || {}, mer = (typeof BW_ING_MERP !== 'undefined' && BW_ING_MERP[r.cid]) || {mtype:'—', supplier:'—', ver:'—', st:'—', sync:'—'};
  var subs = frParts(r.cid), tf = 0, tu = 0;
  $('#bwIngTit').text(m.comp || r.cid);
  $('#bwIngMat').text(r.cid+' · '+r.name);
  $('#bwIngType').text(mer.mtype); $('#bwIngSup').text(mer.supplier);
  $('#bwIngVer').html('<span>'+mer.ver+'</span>'+(mer.st !== '—' ? '<span class="roundBox '+(mer.st === 'Released' ? 'bdGreen' : 'bdBlue')+' ml10">'+mer.st+'</span>' : ''));
  $('#bwIngSync').text(mer.sync);
  $('#bwIngSubs').html(subs.length ? subs.map(function(x){
    var f = x.frac * 100, u = (x.uf != null ? x.uf : x.frac) * 100; tf += f; tu += u;
    return '<tr><td class="al nowrap"><span class="fontM">'+x.name+'</span>'+(x.svhc ? '<span class="roundBox bdRed ml5">SVHC</span>' : '')+'<div class="font13 grey-text">'+x.cas+' · '+x.ec+'</div></td>'
         + '<td class="ar">'+f.toFixed(2)+'</td><td class="ar">'+u.toFixed(2)+'</td><td class="al">'+(x.rr ? x.rr.charAt(0)+x.rr.slice(1).toLowerCase() : '—')+'</td></tr>';
  }).join('') + '<tr class="fontB"><td class="al fontB">TOTAL</td><td class="ar fontB">'+tf.toFixed(2)+'</td><td class="ar fontB">'+tu.toFixed(2)+'</td><td></td></tr>'
               : '<tr><td colspan="4" class="ac grey-text">No substance composition received from MERP</td></tr>');
  $('#bwIngUse').html('<tr><td class="al">— <span class="font13 grey-text ml5">'+frCbLbl()+'</span></td><td class="ar">—</td><td class="ar">'+(r.qty === '' ? '—' : f4(r.qty))+'</td><td class="al">'+(r.type || '—')+'</td></tr>');
  $('#bwIngModal').modal('open');
}

// Add Substance (Reaction Products) — 표 맨 아래 빈 줄 + 성분 퀵서치 (기존 상세와 같음). 값은 표에서
function frSubOpen(){ if(frLock()) return; FR.pend.rp = true; frRender(); cmpQsGo('#frRpQs'); }
function frRpPick(x){
  FR.s.rp.push({id:x.id, name:x.name, cas:x.cas, reach:'', origin:'Rxn Product', ct:'', c:'', res:100});
  FR.pend.rp = false; frDirty();
  $('.frBody .jsFrRp[data-i="'+(FR.s.rp.length - 1)+'"][data-f="c"]').focus();
}

$(function(){
  if(!FR) return;
  FR.pend = {ing:false, rp:false};   // Add 로 생긴 빈 줄(퀵서치) — 화면 상태, 저장 안 함
  $('body').addClass('cmpFresh');
  $('header .statusTit .tit').text(FR.nm);
  // 기존 카드 내용은 숨기고(모듈은 그대로 돎) 같은 카드 자리에 새로 그림
  ['pjContCard_2', 'pjContCard_3', 'pjContCard_4', 'pjContCard_appr', 'pjContCard_master'].forEach(function(id){
    var $c = $('#'+id); $c.children().not('.cardTit2').wrapAll('<div class="hide frOrig"></div>'); $c.append('<div class="frBody" id="fr_'+id+'"></div>');
  });
  // 제조 맥락이 없어 Standard BOM · Change / MOC 는 쓸 수 없음 (참조 v6)
  $('#refBomBtn, #refMocBtn').addClass('disabled');
  // Master — 승인 이력 · 알림 없음
  if(typeof MS !== 'undefined'){ MS.ntf = []; MS.ver = []; MS.rev = []; MS.ping = false; MS.ap.last = []; $('#cmpTab a[href="#cmpTabMaster"]').removeClass('cmpPing'); }
  // Master 탭 막음은 공통(composition_pop_master.js msTabGate)
  // 머리 · 저장 버튼은 이 화면 값으로 — 통합 결재가 다시 그려도 덮어씀
  window.apHdr = frHdr;
  window.apReqBar = function(){};
  var apR = window.apRender; window.apRender = function(){ apR.apply(this, arguments); frHdr(); };
  if(typeof bwRender === 'function') bwRender();
  setTimeout(function(){ $('#cmpSaveBtn').off('click').on('click', frSave); }, 0);   // 팝업 머리 스크립트의 Save 핸들러가 이 파일 뒤에 붙음 — 그 뒤에 바꿔 끼움
  FR.s.inSig = frSig();   // 저장된 초안도 지금 CBOM 기준 Input 으로 바로
  frMaster();
  frRender();

  var $b = $('.frBody');
  $b.on('click', '#frAddBtn:not(.disabled)', frAddOpen);
  $b.on('click', '.jsFrPendDel', function(){ FR.pend[$(this).closest('#fr_pjContCard_2').length ? 'ing' : 'rp'] = false; frRender(); });
  $b.on('click', '.jsFrDoc', function(){ $(this).closest('td').find('.jsFrDocIn').trigger('click'); });
  $b.on('change', '.jsFrDocIn', function(){
    var r = FR.s.rows[+$(this).closest('tr').data('i')], f = this.files; if(!f.length) return;
    var fs = frDocs(r); Array.prototype.forEach.call(f, function(x){ if(fs.indexOf(x.name) < 0) fs.push(x.name); });
    r.files = fs; delete r.docs; this.value = ''; frDirty();
  });
  $b.on('click', '.jsFrDocDel', function(e){ e.stopPropagation(); var r = FR.s.rows[+$(this).closest('tr').data('i')]; r.files = frDocs(r); r.files.splice(+$(this).data('j'), 1); delete r.docs; frDirty(); });
  $b.on('change', '.jsFrAttr', function(){ var id = String($(this).data('k')); FR.s.attr = FR.s.attr || {}; (FR.s.attr[id] = FR.s.attr[id] || {})[$(this).data('f')] = $(this).val(); frTouch(); });
  $b.on('change', '.jsFrTa', function(){
    var t = FR.s.ta = frTaV(), f = $(this).data('f'); t[f] = $(this).val();
    if(f === 'sih' && t.sih !== 'Yes'){ t.band = ''; t.ppm = ''; }   // 기존 itTaSet 과 같음
    if(f === 'follow') t.cat = '';
    frTouch();
  });
  $b.on('change', '.jsFrTaPpm', function(){ FR.s.ta = frTaV(); FR.s.ta.ppm = $.trim($(this).val()); frTouch(); });
  $b.on('click', '.jsFrIng', function(){ frIngOpen(+$(this).closest('tr').data('i')); });
  $b.on('change', '.jsFrQty', function(){ var i = +$(this).closest('tr').data('i'), raw = $(this).val().replace(/[^0-9.]/g, '');
    if(/\.\d{5,}/.test(raw)){ tlToast({html:'Wt % takes at most 4 decimals (0.0001%)', type:'warn'}); var q = FR.s.rows[i].qty; $(this).val(q === '' || q == null ? '' : (+q).toFixed(4)); return; }   // 보이는 값 = 합계에 든 값
    FR.s.rows[i].qty = raw === '' ? '' : +raw; frBomChanged(); });
  $b.on('change', '.jsFrUom', function(){ FR.s.uom = FR.s.uom || {}; FR.s.uom[$(this).data('k')] = $(this).val(); frRender(); });   // 보기 설정 — 값 · 저장 상태 그대로
  $b.on('change', '.jsFrDet', function(){ FR.det = this.checked; frBom(); });   // 보기 설정 — 저장 대상 아님
  $b.on('change', '.jsFrType', function(){
    var r = FR.s.rows[+$(this).closest('tr').data('i')]; r.type = $(this).val();
    Object.keys(FR.s.rules).forEach(function(k){ if(k.indexOf(r.cid+':') === 0) delete FR.s.rules[k]; });   // 유형이 바뀌면 그 원료의 Behavior 판단은 처음부터
    frBomChanged();
  });
  $b.on('click', '.jsFrDel', function(){
    var r = FR.s.rows.splice(+$(this).closest('tr').data('i'), 1)[0];
    Object.keys(FR.s.rules).forEach(function(k){ if(k.indexOf(r.cid+':') === 0) delete FR.s.rules[k]; });
    frBomChanged();
  });
  $b.on('change', '.jsFrBeh', function(){ var k = $(this).data('k'), q = FR.s.rules[k] = FR.s.rules[k] || {}; q.b = $(this).val(); q.res = null; frDirty(); });
  $b.on('change', '.jsFrRes', function(){ var k = $(this).data('k'), raw = $(this).val().replace(/[^0-9.]/g, ''); (FR.s.rules[k] = FR.s.rules[k] || {}).res = raw === '' ? null : +raw; frDirty(); });
  $b.on('click', '#frRpAdd:not(.disabled)', frSubOpen);
  // Reaction Scheme — 원래 상세의 모달 두 개를 이 화면 값으로 (그리기 함수를 바꿔 끼우고, Apply 만 따로 붙임)
  window.inTplRender = frTplRender; window.inRenderRx = frRxRender;
  $('#inTplOk').off('click').on('click', function(){ if(!$(this).hasClass('disabled')) frTplApply(); });
  $('#inRxEditBar').on('click', '.jsFrRxSave', frRxSave);
  $b.on('click', '#frTplBtn:not(.disabled)', function(){ IN_TPL.sel = null; frTplRender(); $('#inTplModal').modal('open'); });
  $b.on('click', '#frRxBtn:not(.disabled)', function(){ IN_RX.edit = false; frRxRender(); $('#inRxModal').modal('open'); });
  $b.on('click', '#frItNorm:not(.disabled)', frItNorm);
  $b.on('change', '.jsFrRp', function(){ var p = FR.s.rp[+$(this).data('i')], f = $(this).data('f'), v = $(this).val(); if(f === 'c' || f === 'res'){ v = v.replace(/[^0-9.]/g, ''); v = v === '' ? '' : +v; } p[f] = v; frDirty(); });
  $b.on('click', '.jsFrRpDel', function(){ FR.s.rp.splice(+$(this).data('i'), 1); frDirty(); });
  $b.on('click', '#frSubmit:not(.disabled)', function(){
    if(!frReady() || frSubmitWhy()) return;
    if(FR.s.nz && nzStale(FR.s.nzRule)){ tlToast({html:nzStaleIssue(FR.s.nzRule), type:'warn'}); return; }
    FR.s.submitted = bwNow().slice(0, 10); FR.s.saved = bwNow();
    try { localStorage.setItem(FR.key, JSON.stringify(FR.s)); } catch(e){}
    frRender(); tlToast({html:frCbLbl()+' submitted for approval', type:'ok'});
  });
  $b.on('click', '#frVhBtn', function(){
    var s = FR.s, objs = [frChip('bdGray', frCbLbl())];
    if(frInCur()) objs.push(frChip('bdGray', FR.inId+' v1'));
    if(frReady()) objs.push(frChip('bdGray', FR.itId+' v1'));
    $('#refVhTbody').html('<tr><td class="al">Rev.01</td><td class="ac">'+(frLock() ? frChip('bdBlue', 'In Approval') : frChip('bdOrange', 'Draft'))+'</td><td class="al"><div class="fLine vCenter">'+objs.join('<span class="ml5"></span>')+'</div></td><td class="ac">—</td><td class="al">'+BW_USER+'</td><td class="al">—</td></tr>');
    $('#refVhModal').modal('open');
  });
  // 다 그렸으면 보여줌 — 숨어 있는 동안 지나간 카드 등장 모션은 다시 틀어 줌
  var $an = $('.contArea .animate__fadeInLeft').removeClass('animate__fadeInLeft');
  document.documentElement.classList.remove('cmpFreshBoot');
  void document.body.offsetWidth; $an.addClass('animate__fadeInLeft');
});

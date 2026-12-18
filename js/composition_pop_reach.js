// EU REACH Composition 탭 (EU REACH 가이드 Part 2, 2026-12-18) — 옛 Monomer Composition 카드를 대신함
//   카드 넷: Source CBOM(CBOM Revisions 열 머리 라디오로 출처 고르기) → REACH Compositions(P / E 비교 · Update) → Calculation Trace → Approval(REACH 결재 · Legal, Version History 는 모달)
//   계산 · 검사 = composition_reach.js, 예시 데이터 = composition_reach_data.js
//   Update 하나 = Precursor + EU REACH 함께 (Plant 의 Input · Item 처럼 버전 하나, 2026-12-18 사용자 결정)
//     CBOM 은 고치는 대상이 아니라 계산 입력 — 라디오로 고르면 계산해서 보기만 함(가이드 ④, 요청 안 열림). Start Update 로 Update 를 엶 (Plant 와 같은 흐름, 2026-12-18 사용자 결정):
//     고른 계산이 있으면 그 값(BLOCK 된 Kind 는 Current), 없으면 Manual(Current 값, 없으면 빈 칸). 열린 뒤 출처를 바꾸면 다시 계산만 하고 Update 는 그대로 —
//     새 결과는 Kind 의 Update 줄에서 Copy Simulated (가이드: 명시적으로 골라야 바뀜). 버리기 = Approval 카드의 Cancel Update 하나
//     고른 라디오를 다시 누르면 선택을 풂(값이 바뀐 출처면 다시 계산)
//     Active CBOM 이 없는 품목(NPI 등)은 Working Draft CBOM 도 계산할 수 있음(가이드 R07, 판단 11). 결재 = 이 탭 전용 REACH 요청(판단 5)
//   저장 = 왼쪽 아래 공통 Save(판단 9, 다른 탭과 같이). 검사 = Kind 칩이 늘 보이고(툴팁에 문제), 저장 · Submit for Approval 때 문제 목록 (Validate · Save Draft 버튼은 흐름에 맞춰 뺌, 2026-12-18). 이 브라우저(localStorage)에 CI · Kind 별로

var RC = {
  ci: 'E14P60K', ciLbl: '', onlyRel: false, sim: null, open: {P:true, E:true},
  k: {P:{cur:null, d:null, hist:[]}, E:{cur:null, d:null, hist:[]}},
  ap: {status:'NONE', appr:null, last:[], submitComment:'', submittedAt:'', returnComment:''},
  n: 0,            // 승인된 REACH 요청 수 (Rev 번호)
  pend: false,     // Add Substance 빈 줄 (표 위 버튼 하나) — 넣을 Kind 는 pendK: 'PE' | 'P' | 'E'
  pendK: 'PE',
  arm: null,       // 고친 Kind 의 출발값을 바꿀 때 한 번 더 고르게 — {k, b, t}
  ready: false, later: false, md: false
};
var RC_KIND = {P:'Precursor', E:'EU REACH'};
var RC_BASIS = {MANUAL:'Manual', CURRENT:'Copy Current', SIMULATED:'Copy Simulated', CARRIED:'Unchanged'};

// ── 작은 도구 ──
function rcEsc(t){ return apEsc(t == null ? '' : t); }
function rcSub(sid){ return CMP_SUBM.find(function(s){ return s.id === sid; }) || {id:sid, name:sid, cas:''}; }
function rcChip(cls, t, tip){ return '<span class="roundBox '+cls+'"'+(tip ? ' data-tip="'+rcEsc(tip)+'"' : '')+'>'+rcEsc(t)+'</span>'; }
function rcBtn(cls, icon, label, extra, off, tip){ return '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall '+cls+(off ? ' disabled' : '')+'"'+(extra || '')+(tip ? ' data-tip="'+rcEsc(tip)+'"' : '')+'><i class="material-symbols-outlined left">'+icon+'</i><span class="label">'+label+'</span></a>'; }
function rcLocked(){ return RC.ap.status === 'IN_REVIEW'; }
function rcFresh(){ return typeof FR !== 'undefined' && !!FR; }
function rcDirect(){ return typeof IT !== 'undefined' && !!IT.direct; }
function rcOpen(){ return !!(RC.k.P.d || RC.k.E.d); }
function rcCurV(){ return Math.max(RC.k.P.cur ? RC.k.P.cur.rev : 0, RC.k.E.cur ? RC.k.E.cur.rev : 0); }
function rcNext(){ return rcCurV() + 1; }   // 두 Kind 가 버전 하나
function rcTkOf(v){ return cmpRcNumOk(v) ? cmpRcTk(v) : null; }

// ── Source CBOM — Active CBOM. Active 가 하나도 없는 품목(NPI 등)만 Working Draft CBOM (판단 11). 신규 CI · Direct Item 은 CBOM 없음 ──
function rcCols(){
  if(rcDirect()) return [];
  // 신규 CI(Plant · Material 없음) — BOM Workspace 의 CBOM v1 Working Draft 하나 (가이드 R07, 판단 11)
  if(rcFresh()){
    var fl = FR.s.rows.filter(function(r){ return r.qty !== '' && r.qty != null; }).map(function(r, i){ var m = frCat(r.cid) || {}; return {cid:r.cid || 'NEW-'+i, comp:m.comp || '', name:m.name || r.name || r.cid, type:r.type || '', pct:+r.qty}; });
    return fl.length ? [{id:'FRESH', plant:'Not Assigned', lbl:FR.cb+' v1', ctx:null, wd:true, lines:fl}] : [];
  }
  var act = BW_CTX.filter(function(c){ return !c.noActive; });
  if(act.length) return act.map(function(c){
    return {id:c.key, plant:c.plant, lbl:c.cbom+' '+c.ver, ctx:c, wd:false,
      lines:BW_ING.filter(function(g){ return g.cb[c.key] && g.cb[c.key].val != null; }).map(function(g){ return {cid:g.cid, name:g.name, type:g.cb[c.key].type, pct:g.cb[c.key].val}; })};
  });
  return BW_CTX.filter(function(c){ return BW_DRAFT[c.key]; }).map(function(c){
    var d = BW_DRAFT[c.key];
    return {id:c.key, plant:c.plant, lbl:(d.code || c.cbom)+' '+d.ver, ctx:c, wd:true,
      lines:BW_ING.filter(function(g){ return d.lines[g.cid] && d.lines[g.cid].val != null; }).map(function(g){ return {cid:g.cid, name:g.name, type:d.lines[g.cid].type, pct:d.lines[g.cid].val}; })};
  });
}
// 원료 Compliance ID — Source 표 · Trace · Excel 이 같은 번호 (가이드 4: Ingredient Composition ID)
function rcComp(cid, l){ var g = typeof bwIng === 'function' ? bwIng(cid) : null; return (l && l.comp) || (g && g.comp) || (rcFresh() && frCat(cid) ? frCat(cid).comp : '') || ''; }
function rcCol(id){ return rcCols().find(function(c){ return c.id === id; }) || null; }
// CBOM 합계 (설계자 최종 요청 11) — TOTAL = 모든 줄, included = Blend · Reagent · Separates, excluded = 나머지. BOM Workspace 와 같은 판정(cmpTot)
function rcColTot(c){ return cmpTot(c.lines.map(function(l){ return {val:l.pct, type:l.type}; }), CMP_RC_TYPES); }
function rcColTotOk(c){ return cmpTotOk(rcColTot(c).all, c.wd && bwTolling()); }
// 출처가 될 수 있나 — 합계 100% + 줄마다 Ingredient Type 이 있음 (Type 이 빈 줄은 포함 · 제외를 정할 수 없음, BOM Workspace 검사와 같음. 신규 CI 화면에서만 생김)
function rcNoType(c){ return c.lines.filter(function(l){ return !l.type; }).map(function(l){ return l.name; }); }
function rcColOk(c){ return rcColTotOk(c) && !rcNoType(c).length; }
function rcColMsg(c){ var n = rcNoType(c); return !rcColTotOk(c) ? cmpTotMsg(rcColTot(c).all) : n.length ? 'Ingredient Type missing: '+n.join(', ')+'. Select it in BOM Workspace.' : ''; }
// 고른 출처가 지금 유효하지 않으면 그 사유 — 고를 때 · 새로고침 복원 · 상신 세 곳에서 같은 판정
//   + 고른 뒤 그 CBOM 줄(값 · Type)이 바뀌었으면 계산이 낡은 것 → 같은 열을 다시 골라 재계산할 때까지 상신 막음
function rcColSig(c){ return JSON.stringify(c.lines.map(function(l){ return [l.cid, l.type, l.pct]; })); }
function rcSrcStale(){ var c = RC.sim ? rcCol(RC.sim.col) : null; return !!(c && RC.sim.sig && rcColSig(c) !== RC.sim.sig); }
function rcSrcBad(){
  var c = RC.sim ? rcCol(RC.sim.col) : null;
  if(c && !rcColOk(c)) return 'Source CBOM '+RC.sim.lbl+': '+rcColMsg(c);
  return rcSrcStale() ? 'Source CBOM '+RC.sim.lbl+' changed after it was selected. Select it again in CBOM Revisions to recalculate' : '';
}
function rcSimOf(col, at){ var lines = JSON.parse(JSON.stringify(col.lines)); return {col:col.id, lbl:col.lbl+(col.wd ? ' Working Draft' : ''), plant:col.plant, at:at, lines:lines, sig:rcColSig(col), P:cmpReachCalc(lines, 'P', RC_ING), E:cmpReachCalc(lines, 'E', RC_ING)}; }


// ── Update — 두 Kind 를 함께 열고 닫음 ──
//   d = {basis, baseRev, rows:[{sid, conc(글자), ct}], base:[바뀜 판정 기준], src:{lbl, at, trace}|null(Simulated 를 복사했을 때), reason, dirty, savedAt, chk}
function rcRowsOf(rows, k){ return rows.map(function(r){ return {sid:r.sid, conc:r.tk != null ? (r.tk / CMP_RC_TK).toFixed(4) : (r.conc == null ? '' : Number(r.conc).toFixed(4)), ct:k === 'P' ? (r.ct || '') : ''}; }); }
function rcFill(k, basis){
  var K = RC.k[k], d = K.d, s = RC.sim;
  d.basis = basis; d.rows = basis === 'SIMULATED' ? rcRowsOf(s[k].rows, k) : K.cur ? rcRowsOf(K.cur.rows, k) : [];
  d.base = JSON.parse(JSON.stringify(d.rows)); d.src = basis === 'SIMULATED' ? {lbl:s.lbl, at:s.at, trace:s[k].trace, sig:s.sig} : null;   // sig = 그때 CBOM 줄 서명 (같은 이름의 Working Draft 값이 바뀐 것도 구분)
  d.reason = ''; d.dirty = true; d.chk = null;
}
function rcNewD(k){ RC.k[k].d = {basis:'', baseRev:RC.k[k].cur ? RC.k[k].cur.rev : 0, rows:[], base:[], src:null, reason:'', dirty:true, savedAt:'', chk:null}; }
// 출처 고르기 — 계산해서 보기만 함 (가이드 ④: Current · Update 덮어쓰기 금지, 요청 안 열림). id 없음 = 선택 풂
//   Update 가 열려 있어도 다시 계산만 — Update 는 그대로, 새 결과는 Kind 의 Update 줄에서 Copy Simulated (가이드 3장 마지막 문단)
function rcSelect(id){
  if(rcLocked()) return;
  RC.arm = null;   // 출처가 바뀌면 출발값 두 번 고르기 대기도 풂
  var col = id ? rcCol(id) : null; if(id && !col) return;
  if(col && !rcColOk(col)){ tlToast({html:rcEsc(rcColMsg(col)), type:'warn'}); rcRender(); return; }   // 100% 가 아니거나 Type 이 빈 줄이 있는 CBOM 은 계산에 안 씀
  var open = rcOpen();
  RC.sim = col ? rcSimOf(col, bwNow()) : null;
  if(open) rcStoreSt();
  var bl = RC.sim ? ['P', 'E'].filter(function(k){ return !RC.sim[k].ok; }).map(function(k){ return RC_KIND[k]; }) : [];
  var msg = !col ? 'Source CBOM cleared'+(open ? ', the Update stays as it is' : '')
    : rcEsc(RC.sim.lbl)+' calculated'+(open ? '. The Update stays as it is, choose Copy Simulated on a Kind\'s Update line to take this result' : '. Start Update opens the Update from it');
  tlToast({html:msg+(bl.length ? '. '+bl.join(' and ')+' blocked' : ''), type:bl.length ? 'warn' : open || !col ? 'info' : 'ok'});
  rcRender();
}
// Start Update — 두 Kind Update 를 함께 엶: 고른 계산이 있으면 계산된 Kind 는 Simulated · BLOCK 된 Kind 는 Current (판단 10), 고른 것이 없으면 Manual(Current 값, 없으면 빈 칸)
function rcStart(){
  if(rcLocked() || rcOpen()) return;
  var bad = rcSrcBad(); if(bad){ tlToast({html:rcEsc(bad), type:'warn'}); return; }
  RC.arm = null;
  function base(k){ return RC.sim && RC.sim[k].ok ? 'SIMULATED' : (RC.k[k].cur ? 'CURRENT' : 'MANUAL'); }
  ['P', 'E'].forEach(function(k){ rcNewD(k); rcFill(k, base(k)); });
  var bl = RC.sim ? ['P', 'E'].filter(function(k){ return !RC.sim[k].ok; }).map(function(k){ return '. '+RC_KIND[k]+' blocked, started '+(RC.k[k].cur ? 'from Current' : 'empty'); }) : [];
  rcApSync(); rcStoreSt();
  tlToast({html:(RC.sim ? 'Update opened from '+rcEsc(RC.sim.lbl) : 'Update opened without a CBOM, from Current')+bl.join(''), type:bl.length ? 'warn' : 'ok'});
  rcRender();
}
function rcArm($b, txt, icon){
  if(RC.later){ var sel = rcSelOf($b[0]); rcFlush(); $b = $(sel).first(); }   // 입력 끝난 값이 먼저 화면에 반영된 뒤 새 버튼에 표시
  var cls = $b.attr('class'), lbl = $b.find('.label').text(), $i = $b.find('i'), ico = $i.text();
  $b.addClass('jsArmed hViva').removeClass('hGrey').find('.label').text(txt);
  if(icon) $i.text(icon);
  setTimeout(function(){ if($b.hasClass('jsArmed') && document.body.contains($b[0])){ $b.attr('class', cls).find('.label').text(lbl); $i.text(ico); } }, 3000);
}
// 이 Kind 의 Update 가 지금 계산(RC.sim)에서 온 것인가 — CBOM 이름과 줄 서명이 둘 다 같아야 (서명이 없는 예전 저장본은 이름만)
function rcFromSim(k){ var d = RC.k[k].d, s = RC.sim; return !!(d && s && d.basis === 'SIMULATED' && d.src && d.src.lbl === s.lbl && (!d.src.sig || d.src.sig === s.sig)); }
// 이 Kind 의 Update 가 어디서 시작했나 — "Copy Simulated of CB-... v4" / "Copy Current from v1" / "Manual"
function rcBasisTxt(k){ var d = RC.k[k].d, c = RC.k[k].cur; return !d ? '' : RC_BASIS[d.basis] + (d.src ? ' of '+d.src.lbl : (d.basis === 'CURRENT' || d.basis === 'MANUAL') && c ? ' from v'+c.rev : ''); }
// Kind 하나의 출발값(Update 줄의 선택) — Copy Simulated / Copy Current 로 다시 채움. 고친 값 · 사유가 있으면 4초 안에 한 번 더 골라야 바뀜
function rcBasisPick(k, basis, $s){
  var d = RC.k[k].d; if(!d || rcLocked()) return;
  var a = RC.arm;
  if((rcChanged(k) || $.trim(d.reason)) && !(a && a.k === k && a.b === basis && Date.now() - a.t < 4000)){
    RC.arm = {k:k, b:basis, t:Date.now()}; rcRender();
    setTimeout(function(){ if(RC.arm && Date.now() - RC.arm.t >= 4000){ RC.arm = null; rcRender(); } }, 4100);   // 대기 표시(주황)를 끝나면 지움
    tlToast({html:'Your '+RC_KIND[k]+' changes and reason will be replaced. Choose it again to confirm', type:'warn'}); return;
  }
  RC.arm = null;
  rcFill(k, basis);
  tlToast({html:RC_KIND[k]+' Update filled from '+(basis === 'CURRENT' ? 'Current v'+RC.k[k].cur.rev : rcEsc(RC.sim.lbl)+' simulation'), type:'ok'});
  rcRender();
}
// Cancel Update — Update 를 버리고 출처 선택도 풂. 고친 값 · 사유 · 저장본이 있을 때만 한 번 더 누름(Plant 와 같은 규칙)
function rcCancel($b){
  var kept = ['P', 'E'].some(function(k){ var d = RC.k[k].d; return d && (rcChanged(k) || !!$.trim(d.reason) || !!d.savedAt); });
  if(kept && !$b.hasClass('jsArmed')){ rcArm($b, 'Discard All Changes', 'delete'); return; }
  ['P', 'E'].forEach(function(k){ RC.k[k].d = null; rcStoreDel(k); });
  RC.sim = null; RC.pend = false; RC.arm = null; rcApSync(); rcStoreSt();
  tlToast({html:'EU REACH Update cancelled, Current kept', type:'info'});
  rcRender();
}
function rcSig(rows){ return rows.map(function(r){ var t = rcTkOf(r.conc); return r.sid+'='+(t == null ? String(r.conc) : t)+'/'+(r.ct || ''); }).sort().join('|'); }
function rcChanged(k){ var d = RC.k[k].d; return !!d && rcSig(d.rows) !== rcSig(d.base); }
// 이 Kind 는 이번 Update 에서 그대로인가 — Current 와 같거나, Current 가 없고 비어 있음 → 새 버전에 그대로 넘어감 / Not Created 로 남음
function rcIdle(k){ var K = RC.k[k], d = K.d; return !!d && (K.cur ? rcSig(d.rows) === rcSig(rcRowsOf(K.cur.rows, k)) : !d.rows.length); }
function rcCheck(k){
  var d = RC.k[k].d;
  if(rcIdle('P') && rcIdle('E')) return {ok:false, issues:[{code:'NO_CHANGE', msg:'Precursor and EU REACH are both the same as Current, nothing to approve.', sid:''}]};
  if(rcIdle(k)) return {ok:true, issues:[], idle:true};
  var sb = rcSrcBad(); if(sb) return {ok:false, issues:[{code:'SOURCE_CBOM', msg:sb, sid:''}]};
  return cmpReachCheck(d.rows, k, {known:function(sid){ return CMP_SUBM.some(function(s){ return s.id === sid; }); },
    reasonNeed:d.basis === 'MANUAL' || rcChanged(k), reason:d.reason});
}
function rcTouch(k){ var d = RC.k[k].d; d.dirty = true; ['P', 'E'].forEach(function(x){ if(RC.k[x].d) RC.k[x].d.chk = null; }); RC.arm = null; rcLater(); }   // 검사 결과는 두 Kind 가 서로 걸림(NO_CHANGE) — 둘 다 비움
//   입력칸 change 는 마우스 누른 순간(포커스 이동)에 옴 — 그때 다시 그리면 누르던 버튼이 바뀌어 클릭이 사라짐
function rcLater(){ RC.later = true; if(!RC.md) setTimeout(rcFlush, 0); }
// 다시 그린 뒤 같은 요소를 찾을 선택자 — js 클래스 + data-k / i / b
function rcSelOf(a){
  var js = a && typeof a.className === 'string' ? (a.className.match(/\bjsRc\w+/) || [])[0] : null;
  return js ? '.'+js + ['k', 'i', 'b'].map(function(n){ var v = a.getAttribute('data-'+n); return v == null ? '' : '[data-'+n+'="'+v+'"]'; }).join('') : null;
}
function rcFlush(){
  if(!RC.later) return;
  var a = document.activeElement, sel = a && $(a).closest('#cmpTabReach').length ? rcSelOf(a) : null;
  rcRender();
  if(sel){ var $n = $(sel).first(); if($n.length){ $n.focus(); if($n.is('input')){ var l = $n.val().length; try { $n[0].setSelectionRange(l, l); } catch(e){} } } }
}

// ── 저장 — CI · Kind 별 키. 저장이 실제로 된 뒤에만 Saved 표시 ──
function rcKey(k){ return 'cmpReach:v2:'+RC.ci+':'+k; }
function rcStore(k){
  var d = RC.k[k].d; if(!d) return true;
  var at = bwNow(), o = $.extend({}, d, {dirty:false, savedAt:at, chk:null});
  try { localStorage.setItem(rcKey(k), JSON.stringify(o)); } catch(e){ return false; }
  d.dirty = false; d.savedAt = at; return true;
}
function rcStoreDel(k){ try { localStorage.removeItem(rcKey(k)); } catch(e){} }
// Save Draft · 공통 Save — 두 Kind 를 함께 (quiet = 다른 화면 저장과 같이 불릴 때 성공 토스트 생략)
function rcSaveAll(quiet){
  if(rcLocked() || !rcOpen()) return true;
  if(!rcDirty()){ if(!quiet) tlToast({html:'EU REACH Update has no unsaved change', type:'info'}); return true; }
  var bad = ['P', 'E'].filter(function(k){ var ok = rcStore(k); if(ok) RC.k[k].d.chk = rcCheck(k); return !ok; });
  if(bad.length) tlToast({html:'EU REACH Update not saved, browser storage unavailable', type:'warn'});
  else if(!quiet){
    var ok = ['P', 'E'].every(function(k){ return RC.k[k].d.chk.ok; });
    tlToast({html:'EU REACH saved as '+(ok ? 'Validated' : 'Incomplete')+' Draft', type:'ok'});
  }
  rcRender();
  return !bad.length;
}
// 결재 상태 · Rev · Current · 이력 — 새로고침해도 결재 중 · 승인 결과가 남게 (Draft 와 같은 CI 키 아래)
function rcStKey(){ return 'cmpReach:v2:'+RC.ci+':state'; }
function rcStoreSt(){
  var A = RC.ap, o = {n:RC.n, sim:RC.sim ? {col:RC.sim.col, at:RC.sim.at, sig:RC.sim.sig} : null, ap:{status:A.status, appr:A.appr, last:A.last, submitComment:A.submitComment, submittedAt:A.submittedAt, returnComment:A.returnComment},
    P:{cur:RC.k.P.cur, hist:RC.k.P.hist}, E:{cur:RC.k.E.cur, hist:RC.k.E.hist}};
  try { localStorage.setItem(rcStKey(), JSON.stringify(o)); } catch(e){}
}
// 저장본 모양 확인 — 깨진 값 하나가 탭 전체를 멈추지 않게, 맞지 않으면 버림
function rcStrs(o, ks){ return !!o && typeof o === 'object' && ks.every(function(k){ return typeof o[k] === 'string'; }); }
function rcRowsOk(a){ return Array.isArray(a) && a.every(function(r){ return rcStrs(r, ['sid', 'conc', 'ct']); }); }
function rcDraftOk(o){
  return rcStrs(o, ['basis', 'reason', 'savedAt']) && !!RC_BASIS[o.basis] && typeof o.baseRev === 'number' && rcRowsOk(o.rows) && rcRowsOk(o.base)
    && (o.src === null || rcStrs(o.src, ['lbl', 'at']) && Array.isArray(o.src.trace) && o.src.trace.every(function(t){ return rcStrs(t, ['cid', 'name', 'st']) && Array.isArray(t.terms); }));
}
function rcVerOk(v){ return v === null || !!v && typeof v === 'object' && typeof v.rev === 'number' && rcStrs(v, ['src', 'at']) && Array.isArray(v.rows); }
function rcLoad(){
  var t = null, sc = null;
  try {
    t = JSON.parse(localStorage.getItem(rcStKey()) || 'null');
    if(t && typeof t.n === 'number' && t.ap && /^(NONE|DRAFT|IN_REVIEW|RETURNED)$/.test(t.ap.status) && (t.ap.appr === null || Array.isArray(t.ap.appr)) && Array.isArray(t.ap.last)
       && ['P', 'E'].every(function(k){ return t[k] && rcVerOk(t[k].cur) && Array.isArray(t[k].hist) && t[k].hist.every(rcVerOk); })){
      RC.n = t.n; $.extend(RC.ap, t.ap);
      ['P', 'E'].forEach(function(k){ RC.k[k].cur = t[k].cur; RC.k[k].hist = t[k].hist; });
    }
    sc = t && rcStrs(t.sim, ['col', 'at']) ? rcCol(t.sim.col) : null;
  } catch(e){}
  var ds = {};
  ['P', 'E'].forEach(function(k){ try { var o = JSON.parse(localStorage.getItem(rcKey(k)) || 'null'); if(rcDraftOk(o)) ds[k] = o; } catch(e){} });
  if(ds.P && ds.E){   // 두 Kind 가 함께 있어야 한 Update — 한쪽만 남았으면 버림
    ['P', 'E'].forEach(function(k){ ds[k].dirty = false; ds[k].chk = null; delete ds[k].cb; RC.k[k].d = ds[k]; });
    // 고른 출처를 그대로 살리고 고른 때의 줄 서명을 이어받음 — 그 사이 100% 가 아니게 됐거나 값이 바뀌었으면 rcSrcBad 가 상신을 막고 다시 고르게 함
    if(sc){ RC.sim = rcSimOf(sc, t.sim.at); if(typeof t.sim.sig === 'string') RC.sim.sig = t.sim.sig; }
  } else ['P', 'E'].forEach(rcStoreDel);
  rcApSync();
}
function rcDirty(){ return ['P', 'E'].some(function(k){ return RC.k[k].d && RC.k[k].d.dirty; }); }

// ── REACH 결재 (판단 5) — Master 탭 결재와 같은 흐름. Update 가 열려 있으면 요청이 열림 ──
function rcApSync(){
  var open = rcOpen();
  if(open && RC.ap.status === 'NONE'){ RC.ap.status = 'DRAFT'; RC.ap.appr = apLine(); RC.ap.returnComment = ''; }
  if(!open && RC.ap.status !== 'NONE'){ RC.ap.status = 'NONE'; RC.ap.appr = null; if(RC.ready) rcStoreSt(); }
}
function rcReqId(){ return 'EU REACH '+apRevLbl(RC.n + 1); }
function rcApAct(act){
  var A = RC.ap, today = bwNow().slice(0, 10), id = rcReqId();
  function pending(){ return A.appr.find(function(r){ return r.st === 'pending'; }); }
  if(act === 'submit'){
    if(rcDirty() && !rcSaveAll(true)) return;
    var bad = ['P', 'E'].filter(function(k){ RC.k[k].d.chk = rcCheck(k); return !RC.k[k].d.chk.ok; });
    if(bad.length){ tlToast({html:'Check failed: '+RC_KIND[bad[0]]+', '+rcEsc(RC.k[bad[0]].d.chk.issues[0].msg), type:'warn'}); rcRender();
      var iss = document.querySelector('#rcSum .rcIssues'); if(iss) iss.scrollIntoView({behavior:'smooth', block:'center'});   // 문제 목록은 위쪽 Kind 요약에 — 그리로
      return; }
    bwAsk('Submit for Approval: '+id, 'Change summary / approval comment', 'Submit', function(cm){
      A.status = 'IN_REVIEW'; A.submitComment = cm; A.submittedAt = bwNow(); A.returnComment = '';
      A.appr.forEach(function(r, i){ if(i){ r.st = ''; r.date = '-'; } }); A.appr[0].st = 'drafted'; A.appr[0].date = today; A.appr[1].st = 'pending';
      tlToast({html:id+' submitted for approval. Current stays unchanged until the last approval', type:'ok'});
      rcStoreSt(); rcRender();
    });
    return;
  }
  if(act === 'approve'){
    var p = pending(); p.st = 'approved'; p.date = today;
    var next = A.appr.find(function(r){ return r.st === ''; });
    if(next){ next.st = 'pending'; tlToast({html:id+' step approved', type:'ok'}); }
    else {
      // 새 버전 하나 — 바뀐 Kind 는 Update 값, 그대로인 Kind 는 같은 값으로 넘어감, Current 가 없고 비운 Kind 는 Not Created 그대로
      var v = rcNext(), chg = [];
      ['P', 'E'].forEach(function(k){
        var K = RC.k[k], d = K.d, idle = rcIdle(k);
        if(idle && !K.cur){ K.d = null; rcStoreDel(k); return; }
        if(K.cur) K.hist.unshift($.extend({}, K.cur));
        K.cur = idle ? $.extend({}, K.cur, {rev:v, basis:'CARRIED', at:today, req:id, reason:''})
          : {rev:v, src:d.src ? d.src.lbl : d.basis === 'CURRENT' && K.cur ? K.cur.src : 'Manual', basis:d.basis, at:today, req:id, reason:d.reason,
             rows:d.rows.map(function(r){ return {sid:r.sid, conc:Number(r.conc), ct:r.ct}; })};
        if(!idle) chg.push(RC_KIND[k]);
        K.d = null; rcStoreDel(k);
      });
      RC.n++; RC.sim = null; A.last = A.appr; A.appr = null; A.status = 'NONE';
      tlToast({html:id+' approved: v'+v+' now Current ('+chg.join(' and ')+' changed)', type:'ok'});
    }
  } else if(act === 'reject'){
    bwAsk('Reject: '+id, 'Reason', 'Reject', function(rc){
      var p2 = pending(); if(p2){ p2.st = 'rejected'; p2.date = today; }
      A.status = 'RETURNED'; A.returnComment = rc;
      tlToast({html:id+' rejected, returned to the author', type:'info'}); rcStoreSt(); rcRender();
    });
    return;
  } else if(act === 'recall'){
    var p3 = pending(); if(p3) p3.st = '';
    A.status = 'DRAFT'; tlToast({html:id+' recalled, editable again', type:'info'});
  }
  rcStoreSt(); rcRender();
}

// ── 그리기 ──
function rcRender(){
  if(!RC.ready) return;
  RC.later = false;
  rcApSync();
  rcRenderSrc(); rcRenderWork(); rcRenderTrace(); rcRenderAp(); rcRenderBar();
  rcHdrSync();
}
// 제목 옆 진행 상태 · 왼쪽 아래 Save — 다른 탭 상태와 합침
function rcHdrSync(){
  // 신규 CI 화면 — Save 는 Plant 초안 상태로 그려짐. REACH 탭에서는 REACH 기준으로 (Plant 를 상신해도 REACH 는 따로 저장, Save Draft 를 뺀 뒤 유일한 저장)
  if(rcFresh()){ if(typeof MS !== 'undefined' && MS.tab === 'reach'){ var $b = $('#cmpSaveBtn').toggle(rcOpen() && !rcLocked()); $b.find('i').text('save'); $b.find('.label').text('Save'); $b.attr('data-tip', 'Save the EU REACH Update'); } else if(typeof frHdr === 'function') frHdr(); return; }   // 다른 탭으로 나가면 Plant 기준 Save 로 되돌림
  if(typeof apHdr === 'function') apHdr();   // 감싼 apHdr — Plant · Master · REACH 요청을 함께 봄
  if(typeof MS === 'undefined') return;
  if(MS.tab === 'reach') $('#cmpSaveBtn').toggle(rcOpen() && !rcLocked());
  else $('#cmpSaveBtn').toggle((typeof cmpReq === 'function' && !!cmpReq() && !apLocked()) || (typeof msCanSave === 'function' && msCanSave()));
}

// 탭 줄 오른쪽 — REACH 요청 한 줄
function rcRenderBar(){
  var A = RC.ap, h = '<span class="cmpReqLbl">Update Request</span>';
  if(!rcOpen()) h += '<span class="cmpReqOff">None, Start Update in REACH Update</span>';
  else {
    var m = {DRAFT:['bdOrange', 'Draft'], RETURNED:['bdOrange', 'Returned'], IN_REVIEW:['bdBlue', 'In Approval']}[A.status];
    h += '<span class="fontM">EU REACH</span><span class="cmpReqVer">'+(RC.sim ? rcEsc(RC.sim.lbl) : 'No CBOM')+'</span><span class="cmpReqVer">'+(rcCurV() ? 'v'+rcCurV()+' → ' : 'New ')+'v'+rcNext()+'</span>'
       + '<span class="cmpReqVer">'+apRevLbl(RC.n + 1)+'</span>'+rcChip(m[0], m[1]);
  }
  $('#rcReqBar').html(h);
}

// Current 가 계산된 CBOM 표시 — 코드가 같은 열: 같은 버전 = 'Current vN', 그 뒤 새 버전 = 'Current vN from vX' (Plant 에서 새 Revision 이 승인됨, 다시 계산할 때)
function rcVerNo(t){ var m = /\bv(\d+)\b/.exec(t || ''); return m ? +m[1] : null; }
function rcCurMark(c){
  var code = (c.lbl || '').split(' ')[0], out = null;
  ['P', 'E'].forEach(function(k){
    var cu = RC.k[k].cur; if(!cu || (cu.src || '').split(' ')[0] !== code) return;
    var sv = rcVerNo(cu.src), cv = rcVerNo(c.lbl);
    out = {rev:Math.max(out ? out.rev : 0, cu.rev), old:sv != null && cv != null && cv > sv, from:sv};
  });
  return out;
}
function rcNewer(k){   // 이 Kind 의 Current 를 계산한 CBOM 에 새 버전이 있나
  var cu = RC.k[k].cur; if(!cu) return null;
  var code = (cu.src || '').split(' ')[0], sv = rcVerNo(cu.src);
  var c = rcCols().find(function(x){ return x.lbl.split(' ')[0] === code; });
  return c && sv != null && rcVerNo(c.lbl) > sv ? c.lbl : null;
}
// Source CBOM 카드 — CBOM Revisions 표 하나. 열 머리 라디오로 출처를 고름(고른 열 = #fdf7ef)
function rcRenderSrc(){
  var cols = rcCols(), sel = RC.sim ? RC.sim.col : null, open = rcOpen(), lk = rcLocked();
  function radio(id, on, txt, bad){ return '<label'+(bad ? ' data-tip="'+rcEsc(bad)+'"' : '')+'><input type="radio" name="rcSrc" class="with-gap jsRcSel" data-id="'+id+'"'+(on ? ' checked' : '')+(lk || bad ? ' disabled' : '')+'><span class="fontM">'+rcEsc(txt)+'</span></label>'; }
  var $t = $('#rcSrcMx');
  if(!cols.length){   // CBOM 이 없는 품목 — Manual 라디오 하나
    $t.find('thead').html('<tr><th class="al">Source</th></tr>');
    $t.find('tbody').html('<tr><td class="al grey-text">No CBOM for this item. Start Update in REACH Update to enter Precursor and EU REACH by hand</td></tr>');
    $('#rcSrcBar').html(''); return;
  }
  var cids = [], name = {};
  var lnOf = {};
  cols.forEach(function(c){ c.lines.forEach(function(l){ if(cids.indexOf(l.cid) < 0){ cids.push(l.cid); name[l.cid] = l.name; lnOf[l.cid] = l; } }); });
  function cell(c, cid){ return c.lines.find(function(l){ return l.cid === cid; }) || null; }
  function inc(l){ return !!l && CMP_RC_TYPES.indexOf(l.type) > -1; }
  if(RC.onlyRel) cids = cids.filter(function(cid){ return cols.some(function(c){ return inc(cell(c, cid)); }); });
  var groups = [];
  cols.forEach(function(c){ var g = groups[groups.length - 1]; if(g && g.plant === c.plant) g.n++; else groups.push({plant:c.plant, n:1}); c.gs = !g || g.plant !== c.plant; });
  function cls(c){ return (c.gs ? ' rcGs' : '') + (c.id === sel ? ' rcSel' : ''); }
  var h1 = '<tr><th class="al nowrap" rowspan="2">Compliance ID</th><th class="al nowrap" rowspan="2">Ingredient</th>'
         + groups.map(function(g){ var bp = bwPlant(g.plant); return '<th class="ac nowrap rcGs" colspan="'+g.n+'">'+rcEsc(g.plant)+(bp ? ' Mat '+rcEsc(bp.mat) : '')+'</th>'; }).join('') + '</tr>';
  var h2 = '<tr>' + cols.map(function(c){
    var cm = rcCurMark(c);
    var chips = (c.ctx ? bwScopeChip(c.ctx) : '') + (c.wd ? rcChip('bdBlue ml5', 'Working Draft') : '')
      + (cm ? (cm.old ? rcChip('bdOrange ml5', 'Current v'+cm.rev+' from v'+cm.from, 'The Current REACH compositions were calculated from v'+cm.from+' of this CBOM. Select it to recalculate from '+c.lbl.split(' ')[1])
                      : rcChip('bdGreen ml5', 'Current v'+cm.rev, 'The Current REACH compositions were calculated from this CBOM')) : '');
    var bad = rcColOk(c) ? '' : 'Cannot be the source. '+rcColMsg(c);
    return '<th class="al nowrap'+cls(c)+'">'+radio(c.id, c.id === sel, c.lbl, bad)+'<div class="mt5">'+chips+'</div></th>';
  }).join('') + '</tr>';
  $t.find('thead').html(h1 + h2);
  var body = cids.map(function(cid){
    var comp = rcComp(cid, lnOf[cid]);
    return '<tr><td class="al nowrap">'+(comp ? rcEsc(comp) : '<span class="grey-text">—</span>')+'</td><td class="al nowrap">'+rcEsc(name[cid])+'</td>'
      + cols.map(function(c){
          var l = cell(c, cid);
          if(!l) return '<td class="ar grey-text'+cls(c)+'">—</td>';
          var x = !inc(l);
          return '<td class="ar nowrap'+cls(c)+(x ? ' rcExcl' : '')+'"'+(x ? ' data-tip="Not included in the REACH calculation ('+rcEsc(l.type || 'no type')+')"' : '')+'>'+(l.pct == null ? '—' : Number(l.pct).toFixed(4))
               + '<div class="font13'+(x ? '' : ' grey-text')+'">'+rcEsc(l.type || 'No type')+(x ? ', excluded' : '')+'</div></td>';
        }).join('') + '</tr>';
  }).join('');
  if(!cids.length) body = '<tr><td colspan="'+(2 + cols.length)+'" class="ac grey-text">No ingredient</td></tr>';
  // 합계 네 줄 (설계자 최종 요청 11) — 필터와 상관없이 전체 줄로 (가이드 R13). CBOM TOTAL = included + excluded, 100% 아니면 FAIL (자동 Normalize 없음)
  function totRow(trCls, lbl, tip, f){ return '<tr class="'+trCls+'"><td class="al'+(trCls.indexOf('fontB') > -1 ? ' fontB' : '')+'" colspan="2">'+lbl+'</td>'+cols.map(function(c){ return f(c, rcColTot(c)); }).join('')+'</tr>'; }
  body += totRow('fontB rcTot', 'CBOM TOTAL', '', function(c, t){ var ok = rcColTotOk(c); return '<td class="ar fontB'+cls(c)+(ok ? '' : ' red-text')+'" data-tip="'+(ok ? 'Every ingredient line of the CBOM, Process Aid included' : rcEsc(cmpTotMsg(t.all)))+'">'+t.all.toFixed(4)+'</td>'; })
        + totRow('fontM rcInc', 'REACH included', '', function(c, t){ return '<td class="ar fontM'+cls(c)+'" data-tip="Blend, Reagent and Separates lines, used by the calculation">'+t.inc.toFixed(4)+'</td>'; })
        + totRow('rcExc', 'REACH excluded', '', function(c, t){ return '<td class="ar grey-text'+cls(c)+'" data-tip="Process Aid and other excluded lines">'+t.exc.toFixed(4)+'</td>'; })
        + totRow('rcVal', 'Validation', '', function(c, t){ return '<td class="ar'+cls(c)+'">'+(rcColOk(c) ? rcChip('bdGreen', 'PASS') : rcChip('bdRed', 'FAIL', rcColMsg(c)))+'</td>'; });
  $t.find('tbody').html(body);
  $('#rcSrcBar').html('<div class="switch"><label><span class="font13">Only REACH-relevant ingredients</span><input type="checkbox" class="jsRcRel"'+(RC.onlyRel ? ' checked' : '')+'><span class="lever"></span></label></div>');
}

// REACH Compositions 카드 — Update(공통) + Kind 별 요약 + 비교 표
function rcRenderWork(){
  var lk = rcLocked(), open = rcOpen(), s = RC.sim, A = RC.ap, dirty = rcDirty();
  var st = !open ? rcChip('bdGray', 'No Update') : A.status === 'IN_REVIEW' ? rcChip('bdBlue', 'In Approval') : A.status === 'RETURNED' ? rcChip('bdOrange', 'Returned')
         : rcChip('bdBlue', 'Draft') + (dirty ? '<span class="red-text fontM ml10">● Unsaved</span>' : '<span class="grey-text font13 ml10">Saved '+rcEsc(RC.k.P.d.savedAt)+'</span>');
  $('#rcUpdSt').html(st);
  // Start Update — Update 가 없을 때만 (Plant 의 Start Update 와 같은 초록 edit). 열린 뒤 버튼은 Approval 카드(Cancel · Submit)
  var why = rcSrcBad();
  $('#rcStartBar').html(open || lk ? '' : rcBtn('hGreen jsRcStart', 'edit', 'Start Update', '', !!why,
    why || (s ? 'Open the Update for Precursor and EU REACH from the '+s.lbl+' calculation' : rcCols().length ? 'No source CBOM selected: open the Update from Current and enter by hand' : 'Open the Update from Current and enter by hand')));
  // 버튼 없음 — 상신 · 취소는 Approval 카드(Master 와 같이), 저장은 공통 Save, 성분 추가 · 내보내기는 표 위 (흐름 순서대로, 2026-12-18)
  var src = s ? '<span class="fontM">'+rcEsc(s.lbl)+'</span> ('+rcEsc(s.plant)+')<span class="grey-text font13 ml10">simulated '+rcEsc(s.at)+'</span>'
          : '<span class="grey-text">'+(!rcCols().length ? 'No CBOM for this item, enter the values by hand' : open ? 'Manual, no CBOM calculation' : 'None selected. Pick a source CBOM to see its calculation, or Start Update without one')+'</span>';
  $('#rcSimLn').html('<div class="row"><div class="col s2 ar pl0">Source CBOM</div><div class="col s4 val">'+src+'</div>'
    + '<div class="col s2 ar pl0">Version</div><div class="col s4 val">'+(open ? (rcCurV() ? 'v'+rcCurV()+' → ' : 'New ')+'<span class="fontM">v'+rcNext()+'</span> <span class="grey-text font13">Precursor and EU REACH together</span>' : (rcCurV() ? '<span class="fontM">v'+rcCurV()+'</span> '+rcChip('bdGreen', 'Current') : rcChip('bdGray', 'Not Created')))+'</div></div>');
  $('#rcSum').html(rcKindSum('P', lk) + rcKindSum('E', lk));
  rcRenderMx(lk);
}
function rcStChip(k){
  var d = RC.k[k].d;
  if(!d) return '';
  if(rcIdle(k)) return rcChip('bdGray', 'No change', RC.k[k].cur ? 'Same as Current, carried into the new version unchanged' : 'Empty, stays Not Created');
  var c = rcCheck(k);
  return c.ok ? rcChip('bdBlue', 'Validated') : rcChip('bdOrange', 'Incomplete', c.issues.map(function(i){ return i.msg; }).join('\n'));
}
function rcKindSum(k, lk){
  var K = RC.k[k], c = K.cur, d = K.d, s = RC.sim && RC.sim[k];
  var nw = rcNewer(k);
  var cur = c ? '<span class="fontM">v'+c.rev+'</span> '+rcChip('bdGreen', 'Current')+' <span class="grey-text font13">'+rcEsc(c.src)+'</span>'+(nw ? ' '+rcChip('bdOrange', 'Newer CBOM', rcEsc(nw)+' is approved since. Select it in Source CBOM to recalculate') : '') : rcChip('bdGray', 'Not Created');
  var sim = !s ? '<span class="grey-text">—</span>' : s.ok
    ? '<span class="fontM">'+cmpRcFmt(s.total)+'%</span>'+(k === 'P' && s.total < 100 * CMP_RC_TK ? ' <span class="orange-text font13">Below the Precursor criterion</span>' : '')
    : rcChip('bdRed', 'BLOCK', s.issues.join('\n')) + ' <span class="red-text font13">'+rcEsc(s.issues[0])+(s.issues.length > 1 ? ' (+'+(s.issues.length - 1)+')' : '')+'</span>';
  var upd = !d ? '<span class="grey-text">No Update</span>'
    : rcIdle(k) ? '<span class="grey-text">'+(c ? 'Unchanged, v'+rcNext()+' keeps the v'+c.rev+' values' : 'Empty, stays Not Created')+'</span>'
    : '<span class="fontM">v'+rcNext()+'</span> <span class="grey-text font13">'+rcEsc(rcBasisTxt(k))+'</span>';
  var ed = d && !lk;
  // 출발값 선택 — 고를 것이 있을 때만 (Simulated 가 되는 소스 · Current). 지금 값이 목록에 없으면(예전 소스 · Manual) 그 글자를 맨 위에 둠
  var opts = [];
  if(s && s.ok) opts.push(['SIMULATED', 'Copy Simulated of '+RC.sim.lbl]);
  if(c) opts.push(['CURRENT', 'Copy Current v'+c.rev]);
  //   고친 Kind 는 맨 위에 "Edited, ..." 를 두어 같은 출발값도 다시 고를 수 있게 (= 고친 값 버리고 다시 채우기)
  var has = d && !rcChanged(k) && opts.some(function(o){ return o[0] === d.basis; }) && (d.basis !== 'SIMULATED' || rcFromSim(k));
  if(ed && opts.length){
    var armed = RC.arm && RC.arm.k === k && Date.now() - RC.arm.t < 4000;
    upd = '<div class="fLine vCenter"><span class="fontM mr10">v'+rcNext()+'</span><select class="browser-default ht25 jsRcBasis'+(armed ? ' orange-text' : '')+'" data-k="'+k+'">'
        + (has ? '' : '<option value="" selected disabled>'+rcEsc((rcChanged(k) ? 'Edited, ' : '')+rcBasisTxt(k))+'</option>')
        + opts.map(function(o){ return '<option value="'+o[0]+'"'+(has && o[0] === d.basis ? ' selected' : '')+'>'+rcEsc(o[1])+'</option>'; }).join('')+'</select>'
        + (rcIdle(k) ? '<span class="grey-text font13 ml10">'+(c ? 'Unchanged' : 'Empty, stays Not Created')+'</span>' : '')+'</div>';
  }
  var reason = !d ? '' : '<div class="col s2 ar pl0">Reason / Evidence</div><div class="col s4 val">'+(ed
    ? '<div class="aniInput"><input type="text" class="browser-default jsRcReason'+((d.basis === 'MANUAL' || rcChanged(k)) && !rcIdle(k) && !$.trim(d.reason) ? ' inNeed' : '')+'" data-k="'+k+'" value="'+rcEsc(d.reason)+'" placeholder="'+((d.basis === 'MANUAL' || rcChanged(k)) && !rcIdle(k) ? 'Required: reason or source document' : 'Needed only when you change the copied values')+'"><span class="focus-border"></span></div>'
    : rcEsc(d.reason || '—'))+'</div>';
  var iss = d && d.chk && !d.chk.ok ? '<div class="rcIssues">'+d.chk.issues.map(function(i){ return '<div class="rcIssue">'+rcEsc(i.msg)+'</div>'; }).join('')+'</div>' : '';
  return '<div class="cardSubTitArea mt30"><div class="cardSubTit">'+RC_KIND[k]+(k === 'P' ? ' <i class="material-icons helpTooltip" data-tip="REACH Composition Precursor: breakdown by the raw materials before reaction. Update total must be 100% or more. Component Type (Active, Biocide) applies to Precursor only.">help</i>' : ' <i class="material-icons helpTooltip" data-tip="EU REACH Composition: breakdown on the EU REACH registration basis. Any total of 0% or more is valid, never normalized to 100%.">help</i>')+' '+rcStChip(k)+'</div>'
    + '</div>'
    + '<div class="inputArea mt10 rcSumArea">'
    + '<div class="row"><div class="col s2 ar pl0">Current</div><div class="col s4 val">'+cur+'</div><div class="col s2 ar pl0">Simulated</div><div class="col s4 val">'+sim+'</div></div>'
    + '<div class="row"><div class="col s2 ar pl0">Update</div><div class="col s4 val">'+upd+'</div>'+reason+'</div>'
    + '</div>' + (iss ? '<div class="mg10">'+iss+'</div>' : '');
}
// 비교 표 — 행 = 모든 열 성분의 합집합(판단 4). P 칸은 값 아래 Type(가이드 ⑥)
function rcRenderMx(lk){
  var s = RC.sim, K = RC.k, sids = [];
  function addS(rows){ (rows || []).forEach(function(r){ if(r.sid && sids.indexOf(r.sid) < 0) sids.push(r.sid); }); }
  ['P', 'E'].forEach(function(k){ addS(K[k].cur && K[k].cur.rows); addS(s && s[k].ok && s[k].rows); addS(K[k].d && K[k].d.rows); });
  var up = {P:!!K.P.d, E:!!K.E.d};
  // Fallback 기여가 있는 성분 (P 시뮬레이션)
  var fb = {}; if(s && s.P.ok) s.P.trace.forEach(function(t){ if(t.st === 'Fallback') t.terms.forEach(function(x){ fb[x.sid] = 1; }); });
  var h = '<tr><th class="al nowrap" rowspan="2">Substance / Substance ID, CAS</th>'
        + ['P', 'E'].map(function(k){ return '<th class="ac nowrap rcGs" colspan="'+(up[k] ? 3 : 2)+'">'+RC_KIND[k]+' (Conc %)</th>'; }).join('') + '</tr><tr>'
        + ['P', 'E'].map(function(k){ return '<th class="ar nowrap rcGs">Current</th><th class="ar nowrap rcSimCell">Simulated</th>'+(up[k] ? '<th class="ar nowrap rcEditHead">Update</th>' : ''); }).join('') + '</tr>';
  $('#rcMx thead').html(h);
  function curRow(k, sid){ var c = K[k].cur; return c ? c.rows.find(function(r){ return r.sid === sid; }) || null : null; }
  function simRow(k, sid){ return s && s[k].ok ? s[k].rows.find(function(r){ return r.sid === sid; }) || null : null; }
  function typeLn(t, note){ return '<div class="font13 '+(t ? 'grey-text' : 'orange-text')+'">'+rcEsc(t || note || 'No type')+'</div>'; }
  var body = sids.map(function(sid){
    var sub = rcSub(sid), tds = '';
    ['P', 'E'].forEach(function(k){
      var c = curRow(k, sid), m = simRow(k, sid), d = K[k].d, ui = d ? d.rows.findIndex(function(r){ return r.sid === sid; }) : -1, u = ui > -1 ? d.rows[ui] : null;
      tds += '<td class="ar rcGs rcCur">'+(c ? Number(c.conc).toFixed(4) + (k === 'P' ? typeLn(c.ct) : '') : '—')+'</td>';
      tds += '<td class="ar rcSimCell">'+(m ? cmpRcFmt(m.tk) + (k === 'P' ? (m.ct ? typeLn(m.ct) : '<div class="font13">'+rcChip('bdOrange', m.ctNote === 'Conflict' ? 'Type conflict' : 'Review')+(fb[sid] ? ' '+rcChip('bdOrange', 'Fallback') : '')+'</div>') : '') : (s && !s[k].ok ? '<span class="red-text">—</span>' : '—'))+'</td>';
      if(!up[k]) return;
      if(!u){ tds += '<td class="ar rcEditCell grey-text">—</td>'; return; }
      var b = d.base.find(function(r){ return r.sid === sid; }), chg = !b || rcTkOf(b.conc) !== rcTkOf(u.conc) || String(b.conc) !== String(u.conc) && rcTkOf(u.conc) == null, tchg = !b || b.ct !== u.ct;
      var bad = d.chk && d.chk.issues.some(function(i){ return i.sid === sid && i.code === 'INVALID_CONC'; });
      if(lk){ tds += '<td class="ar rcEditCell'+(chg ? ' blue-text fontM' : '')+'">'+rcEsc(u.conc === '' ? '—' : u.conc)+(k === 'P' ? typeLn(u.ct) : '')+'</td>'; return; }
      tds += '<td class="ar rcEditCell"><div class="fLine vCenter hFlexEnd"><div class="aniInput rcNumIn"><input type="text" class="browser-default ar jsRcNum'+(chg ? ' blue-text' : '')+(bad || u.conc === '' ? ' inNeed' : '')+'" data-k="'+k+'" data-i="'+ui+'" value="'+rcEsc(u.conc)+'" placeholder="—"><span class="focus-border"></span></div>'
           + '<a href="javascript:;" class="jsRcDel ml5" data-k="'+k+'" data-i="'+ui+'" data-tip="Remove from this Update"><i class="material-symbols-outlined tiny">close</i></a></div>'
           + (k === 'P' ? '<select class="browser-default ht25 mt5 jsRcCt'+(u.ct ? '' : ' inNeed')+(tchg && u.ct ? ' blue-text' : '')+'" data-i="'+ui+'">'+(u.ct ? '' : '<option value="" selected>- Select -</option>')+CMP_RC_CT.map(function(o){ return '<option'+(o === u.ct ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>' : '')
           + '</td>';
    });
    return '<tr><td class="al nowrap"><span class="fontM">'+rcEsc(sub.name)+'</span><div class="font13 grey-text">'+rcEsc(sid)+(sub.cas ? ', '+rcEsc(sub.cas) : '')+'</div></td>'+tds+'</tr>';
  }).join('');
  var n = 1 + (up.P ? 3 : 2) + (up.E ? 3 : 2);
  // 성분 추가는 편집하는 표에서 — 버튼 하나, 빈 줄에서 넣을 Kind 를 고름 (Update 가 열린 Kind 만)
  var ks = ['P', 'E'].filter(function(k){ return !!K[k].d; });
  $('#rcMxBar').html(ks.length && !lk ? rcBtn('hGrey jsRcAdd', 'add', 'Add Substance') : '');
  if(RC.pend && ks.length && !lk){
    if(RC.pendK.split('').some(function(k){ return ks.indexOf(k) < 0; })) RC.pendK = ks.join('');
    var kSel = ks.length > 1 ? '<select class="browser-default ht25 mr10 jsRcPendK">'+[['PE', 'Precursor and EU REACH'], ['P', 'Precursor only'], ['E', 'EU REACH only']].map(function(o){ return '<option value="'+o[0]+'"'+(o[0] === RC.pendK ? ' selected' : '')+'>'+o[1]+'</option>'; }).join('')+'</select>' : '';
    body += '<tr class="rcPend"><td class="al" colspan="'+n+'"><div class="fLine vCenter">'+kSel+cmpQsIn('rcQs', 'Search substance')+'<span class="ml5">'+cmpQsDel('jsRcPendDel')+'</span></div></td></tr>';
  } else RC.pend = false;
  if(!sids.length && !RC.pend){ $('#rcMx tbody').html('<tr><td colspan="'+n+'" class="ac grey-text">'+(rcOpen() ? 'No substance yet. Use Add Substance above this table.' : 'No REACH composition yet. Pick a source CBOM to calculate, or Start Update to enter by hand.')+'</td></tr>'); return; }
  function tot(rows, f){ return (rows || []).reduce(function(a, r){ var t = f(r); return a + (t == null ? 0 : t); }, 0); }
  var foot = '<tr class="fontB rcTot"><td class="al fontB">TOTAL</td>' + ['P', 'E'].map(function(k){
    var c = K[k].cur, m = s && s[k], d = K[k].d, ut = d ? tot(d.rows, function(r){ return rcTkOf(r.conc); }) : 0;
    return '<td class="ar fontB rcGs">'+(c ? cmpRcFmt(tot(c.rows, function(r){ return cmpRcTk(r.conc); })) : '—')+'</td>'
         + '<td class="ar fontB rcSimCell">'+(m && m.ok ? cmpRcFmt(m.total) : '—')+'</td>'
         + (up[k] ? '<td class="ar fontB rcEditCell'+(k === 'P' && d.rows.length && ut < 100 * CMP_RC_TK ? ' red-text' : '')+'" data-tip="'+(!d.rows.length ? 'No substance, not created (different from an explicit 0%)' : k === 'P' ? 'Precursor Update total must be 100% or more' : 'Any total of 0% or more is valid, never normalized')+'">'+(d.rows.length ? cmpRcFmt(ut) : '—')+'</td>' : '');
  }).join('') + '</tr>';
  $('#rcMx tbody').html(body + foot);
  if(RC.pend) cmpQs('#rcQs', {src:cmpSubQs(function(x){ return RC.pendK.split('').every(function(k){ return K[k].d.rows.some(function(r){ return r.sid === x.id; }); }); }), pick:rcQsPick});
}
function rcQsPick(x){
  var ks = RC.pendK.split('').filter(function(k){ var d = RC.k[k].d; return d && !d.rows.some(function(r){ return r.sid === x.id; }); }), first = null;
  RC.pend = false;
  ks.forEach(function(k){ var d = RC.k[k].d; d.rows.push({sid:x.id, conc:'', ct:''}); d.dirty = true; d.chk = null; if(!first) first = [k, d.rows.length - 1]; });
  tlToast({html:rcEsc(x.name)+' added to the '+ks.map(function(k){ return RC_KIND[k]; }).join(' and ')+' Update', type:'ok'});
  rcRender();
  if(first) $('#rcMx .jsRcNum[data-k="'+first[0]+'"][data-i="'+first[1]+'"]').focus();
}

// Calculation Trace — Kind 별 접기 (가이드 4: Ingredient Composition ID + Type + BOM% + Source Kind/Version + Fallback + 기여량, 실패 시 누락 Source).
//   위 = 고른 소스 CBOM 의 계산. 그 Kind 의 Update 가 다른(예전) 계산에서 복사된 것이면 아래에 복사할 때 고정된 계산 내역도 (가이드 의사코드 pin source versions)
//   기여량 칸 = 원료의 Current REACH 농도 → 기여량 (가이드 1장 "Ingredient의 Current REACH Data")
function rcSrcOf(k){ var s = RC.sim; return s ? {lbl:s.lbl, at:s.at, trace:s[k].trace, res:s[k]} : null; }
function rcCopiedOf(k){ var d = RC.k[k].d; return d && d.src && d.src.trace && !rcFromSim(k) ? d.src : null; }
function rcNum8(v){ return Number(v).toFixed(8).replace(/0+$/, '').replace(/\.$/, ''); }
function rcTermTxt(x){ return rcSub(x.sid).name+' '+(x.conc == null ? '' : rcNum8(x.conc)+' → ')+rcNum8(Number(x.x) / 1e13); }
function rcTrTbl(trace){
  var stc = {Direct:'bdGreen', Fallback:'bdOrange', Missing:'bdRed', Excluded:'bdGray', Invalid:'bdRed'};
  var rows = trace.map(function(t){
    var comp = rcComp(t.cid);
    return '<tr'+(t.st === 'Excluded' ? ' class="grey-text"' : '')+'><td class="al nowrap">'+rcEsc(t.name)+'<div class="font13 grey-text">'+rcEsc(comp || t.cid)+'</div></td><td class="al">'+rcEsc(t.type || '—')+'</td><td class="ar">'+(t.pct == null ? '—' : Number(t.pct).toFixed(4))+'</td>'
         + '<td class="al nowrap">'+rcEsc(t.src || '—')+'</td><td class="ac">'+rcChip(stc[t.st] || 'bdGray', t.st, t.why)+'</td>'
         + '<td class="al">'+(t.terms.length ? t.terms.map(function(x){ return '<span class="nowrap">'+rcEsc(rcTermTxt(x))+'</span>'; }).join('<br>') : (t.why ? '<span class="'+(t.st === 'Missing' ? 'red-text' : 'grey-text')+'">'+rcEsc(t.why)+'</span>' : '—'))+'</td></tr>';
  }).join('');
  return '<div class="fixedTable hBorderTable vMiddle mg10"><table><colgroup><col style="width:22%;"><col style="width:11%;"><col style="width:10%;"><col style="width:15%;"><col style="width:12%;"><col style="width:auto;"></colgroup>'
    + '<thead><tr><th class="al">Ingredient</th><th class="al">CBOM Type</th><th class="ar">CBOM %</th><th class="al">Source Kind / Version</th><th class="ac">Status</th><th class="al" data-tip="Concentration in the ingredient\'s Current REACH data → contribution = CBOM % × that concentration / 100">Source Conc → Contribution by Substance (%)</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}
function rcRenderTrace(){
  var s = RC.sim;
  $('.jsXlsx[data-x="rcTr"]').toggleClass('disabled', !s && !rcCopiedOf('P') && !rcCopiedOf('E'));   // 내보내기는 보일 계산 내역이 있을 때만
  $('#rcTrace').html(['P', 'E'].map(function(k){
    var d = RC.k[k].d, src = rcSrcOf(k), res = src && src.res;
    var o = RC.open[k];
    var from = !d || !src || rcFromSim(k) ? '' : d.basis === 'SIMULATED' && d.src ? ' '+rcChip('bdOrange', 'Update from '+d.src.lbl+(d.src.lbl === src.lbl ? ' (earlier values)' : ''), 'This Kind keeps the values copied from '+d.src.lbl+' at '+d.src.at+'. Choose Copy Simulated on its Update line to take this result')
             : ' '+rcChip('bdGray', 'Update: '+rcBasisTxt(k), 'This Kind of the Update was not taken from this calculation');
    var head = '<div class="cardSubTitArea mt20 cPointer jsRcTrBar" data-k="'+k+'"><div class="cardSubTit">'+RC_KIND[k]
      + (src ? ' <span class="grey-text font13 ml5">'+(res.ok ? 'Simulated '+cmpRcFmt(res.total)+'%, ' : '')+rcEsc(src.lbl)+', '+rcEsc(src.at)+'</span>' : ' <span class="grey-text font13 ml5">Not run</span>')
      + (res && !res.ok ? ' '+rcChip('bdRed', 'BLOCK') : '')+from+'<i class="material-symbols-outlined tiny">'+(o ? 'expand_less' : 'expand_more')+'</i></div></div>';
    if(!o) return head;
    var cp = rcCopiedOf(k);
    var copied = cp ? '<div class="font13 fontM mt10 ml10">Copied into the Update: '+rcEsc(cp.lbl)+', calculated '+rcEsc(cp.at)+'</div>'+rcTrTbl(cp.trace) : '';
    if(!src) return head + '<div class="font13 grey-text mt10 ml10">'+(rcOpen() ? 'Manual Update, no CBOM calculation.' : 'No calculation trace yet. Pick a source CBOM in Source CBOM.')+'</div>' + copied;
    var iss = !res.ok && res.issues && res.issues.length ? '<div class="mg10 rcIssues">'+res.issues.map(function(m){ return '<div class="rcIssue">'+rcEsc(m)+'</div>'; }).join('')+'</div>' : '';
    return head + iss + rcTrTbl(src.trace) + copied;
  }).join(''));
}

// Approval 카드 — 상태 · 버튼 · 결재선 + Downstream Legal. Version History 는 Plant · Master 처럼 모달
function rcRenderAp(){
  var A = RC.ap, open = A.status !== 'NONE', lk = rcLocked();
  var m = {NONE:RC.k.P.cur || RC.k.E.cur ? ['bdGreen', 'Active'] : ['bdGray', 'Not Created'], DRAFT:['bdOrange', 'Draft'], RETURNED:['bdOrange', 'Returned'], IN_REVIEW:['bdBlue', 'In Approval']}[A.status];
  $('#rcApSt').html(rcChip(m[0]+' ml5', m[1]) + (open ? ' '+rcChip('bdGray ml5', rcReqId()) : ''));
  function b(act, cls, icon, label){ return '<a href="javascript:;" class="waves-effect waves-light hBtn '+cls+' hSmall jsRcAp ml10" data-act="'+act+'"><i class="material-symbols-outlined left">'+icon+'</i><span class="label">'+label+'</span></a>'; }
  $('#rcApBar').html('<a href="javascript:;" class="waves-effect waves-light hBtn hSmall jsVhOpen" data-vh="rcVhModal"><i class="material-symbols-outlined left">history</i><span class="label">Version History</span></a>'
    + (!open ? '' : lk ? b('approve', 'hGreen', 'check', 'Approve') + b('reject', 'hGrey', 'close', 'Reject') + b('recall', 'hGrey', 'undo', 'Recall')
       : rcBtn('hGrey ml10 jsRcCancel', 'close', 'Cancel Update', '', false, 'Discard the EU REACH Update and the source selection. Current stays') + b('submit', 'hViva', 'send', 'Submit for Approval')));   // Master 와 같이 Cancel · Submit 나란히
  var note = A.status === 'RETURNED' && A.returnComment ? '<span class="orange-text">Returned: '+rcEsc(A.returnComment)+'</span>'
           : A.status === 'IN_REVIEW' && A.submitComment ? '<span class="grey-text">Submitted '+rcEsc(A.submittedAt)+', '+rcEsc(A.submitComment)+'</span>' : '';
  $('#rcApNote').toggle(!!note).html(note);
  $('#rcApLine').html(((A.appr || A.last) || []).length ? (A.appr || A.last).map(function(r){
    return '<tr'+(r.st === 'pending' ? ' class="active"' : '')+'><td class="ac">'+rcEsc(r.type)+'</td><td class="ac">'+rcEsc(r.name)+'</td><td class="ac">'+rcEsc(r.date)+'</td><td class="ac">'+apprRowBadge(r.st)+'</td></tr>';
  }).join('') : '<tr><td colspan="4" class="ac grey-text">No REACH request yet</td></tr>');
  rcRenderVh();
  $('#rcLegal').html(RC_LEGAL.map(function(r){
    return '<tr><td class="al">'+r.jur+'</td><td class="al"><a href="javascript:;" class="link jsRcMerp" data-reg="'+r.reg+'" data-tip="Open in MERP" data-tip-pos="bottom">'+r.reg+'</a></td>'
         + '<td class="al">MERP, PS / HazCom</td><td class="ac">'+rcChip(RC_LEGAL_CLS[r.st], r.st)+'</td></tr>';
  }).join(''));
}
// Version History 모달 — 버전 한 줄 = Precursor · EU REACH 를 함께 (열린 Update · Current · 지난 버전)
function rcRenderVh(){
  var A = RC.ap, vs = {};
  ['P', 'E'].forEach(function(k){
    var K = RC.k[k];
    [K.cur].concat(K.hist).forEach(function(h){ if(!h) return; (vs[h.rev] = vs[h.rev] || {v:h.rev, at:h.at, req:h.req || 'Monomer Composition v1'})[k] = h; });
  });
  var rows = Object.keys(vs).map(function(v){ return vs[v]; }).sort(function(a, b){ return b.v - a.v; });
  rows.forEach(function(r, i){ r.st = i ? 'Superseded' : 'Current'; });
  if(rcOpen()) rows.unshift({v:rcNext(), at:'—', req:A.status !== 'NONE' ? rcReqId() : '', st:{DRAFT:'Draft', RETURNED:'Returned', IN_REVIEW:'In Approval'}[A.status] || 'Draft', open:true});
  function kc(r, k){
    if(r.open){
      var d = RC.k[k].d; if(!d) return '<span class="grey-text">—</span>';
      if(rcIdle(k)) return '<span class="grey-text">'+(RC.k[k].cur ? 'Unchanged' : 'Not Created')+'</span>';
      return rcEsc(RC_BASIS[d.basis]+(d.src ? ', '+d.src.lbl : ''));
    }
    var h = r[k]; if(!h) return '<span class="grey-text">Not Created</span>';
    if(h.basis === 'CARRIED') return '<span class="grey-text">Unchanged</span>';
    return '<span'+(h.reason ? ' data-tip="'+rcEsc(h.reason)+'"' : '')+'>'+rcEsc(h.basis ? RC_BASIS[h.basis]+', '+h.src : h.src)+'</span>';
  }
  var cls = {'Current':'bdGreen', 'Superseded':'bdGray', 'Draft':'bdBlue', 'Returned':'bdOrange', 'In Approval':'bdBlue'};
  $('#rcVhBody').html(rows.length ? rows.map(function(r){
    return '<tr'+(r.st === 'Superseded' ? ' class="refOld"' : '')+'><td class="al fontM">v'+r.v+'</td><td class="ac">'+rcChip(cls[r.st], r.st)+'</td><td class="al">'+kc(r, 'P')+'</td><td class="al">'+kc(r, 'E')+'</td>'
         + '<td class="ac">'+rcEsc(r.at)+'</td><td class="al nowrap">'+rcEsc(r.req)+'</td></tr>';
  }).join('') : '<tr><td colspan="6" class="ac grey-text">No REACH composition yet</td></tr>');
}

// CSV — Current / Simulated / Update 와 원본 · 버전 (Excel 이 한글 · 기호를 깨지 않게 BOM 붙임)
// Excel Export 용 — 예전 CSV 와 같은 열 (화면에서 접힌 Kind 도 포함). 글자 · 숫자 그대로 넘기고 칸 서식은 composition_pop_xlsx.js 가 정함
function rcExportRows(){
  function q(v){ return v == null ? '' : String(v); }
  var out = [['Compliance Item', 'Kind', 'Substance ID', 'Substance', 'CAS', 'Current %', 'Current Type', 'Current Version', 'Current Source', 'Simulated %', 'Simulated Type', 'Simulation Source', 'Update %', 'Update Type', 'Update Version', 'Update Basis', 'Update Source', 'Reason / Evidence']];
  var ust = {DRAFT:'Draft', RETURNED:'Returned', IN_REVIEW:'In Approval'}[RC.ap.status] || 'Draft';
  function tot(rows, f){ return (rows || []).reduce(function(a, r){ var t = f(r); return a + (t == null ? 0 : t); }, 0); }
  ['P', 'E'].forEach(function(k){
    var K = RC.k[k], s = RC.sim && RC.sim[k], sids = [], uv = K.d ? 'v'+rcNext()+' '+ust : '', ub = K.d ? (rcIdle(k) ? 'Unchanged' : RC_BASIS[K.d.basis]) : '', us = K.d && K.d.src ? K.d.src.lbl : '', ur = K.d ? K.d.reason : '';
    [K.cur && K.cur.rows, s && s.ok && s.rows, K.d && K.d.rows].forEach(function(rs){ (rs || []).forEach(function(r){ if(sids.indexOf(r.sid) < 0) sids.push(r.sid); }); });
    if(!sids.length) out.push([RC.ci, RC_KIND[k], '', '', '', K.cur ? '' : 'Not Created', '', '', K.cur ? K.cur.src : '', s && !s.ok ? 'BLOCK' : '', '', RC.sim ? RC.sim.lbl : '', '', '', uv, ub, us, ur].map(q));
    sids.forEach(function(sid){
      var c = K.cur && K.cur.rows.find(function(r){ return r.sid === sid; }), m = s && s.ok && s.rows.find(function(r){ return r.sid === sid; }), u = K.d && K.d.rows.find(function(r){ return r.sid === sid; }), sub = rcSub(sid);
      out.push([RC.ci, RC_KIND[k], sid, sub.name, sub.cas, c ? Number(c.conc).toFixed(4) : (K.cur ? '' : 'Not Created'), c ? c.ct : '', K.cur ? 'v'+K.cur.rev : '', K.cur ? K.cur.src : '',
        m ? cmpRcFmt(m.tk) : (s && !s.ok ? 'BLOCK' : ''), m ? (m.ct || m.ctNote) : '', RC.sim ? RC.sim.lbl : '',
        u ? u.conc : '', u ? u.ct : '', uv, ub, us, ur].map(q));
    });
    // TOTAL — 화면 표 바닥 줄과 같은 값 (행이 없는 Update 는 — , 명시적 0% 와 구분)
    if(sids.length) out.push([RC.ci, RC_KIND[k], 'TOTAL', '', '', K.cur ? cmpRcFmt(tot(K.cur.rows, function(r){ return cmpRcTk(r.conc); })) : 'Not Created', '', '', '',
      s && s.ok ? cmpRcFmt(s.total) : (s ? 'BLOCK' : ''), '', '', K.d ? (K.d.rows.length ? cmpRcFmt(tot(K.d.rows, function(r){ return rcTkOf(r.conc); })) : '—') : '', '', '', '', '', ''].map(q));
  });
  return out;
}
// Calculation Trace — Kind 마다 시트 하나, 화면에서 접혀 있어도 (보기 = 화면의 Source CBOM of this Update / Copied into the Update)
function rcTraceSheets(){
  function rowsOf(trace){
    var rows = [['Ingredient', 'Ingredient ID', 'CBOM Type', 'CBOM %', 'Source Kind / Version', 'Status', 'Status Reason', 'Source Conc → Contribution by Substance (%)']];
    trace.forEach(function(t){
      rows.push([t.name, rcComp(t.cid) || t.cid, t.type || '', t.pct == null ? '' : Number(t.pct).toFixed(4), t.src || '', t.st, t.why || '', t.terms.map(rcTermTxt).join(' / ')]);
    });
    return rows;
  }
  var out = [];
  ['P', 'E'].forEach(function(k){
    var src = rcSrcOf(k), cp = rcCopiedOf(k), rows = src ? rowsOf(src.trace) : [['No calculation trace yet']];
    out.push({name:'Trace '+RC_KIND[k], ctx:[['Kind', RC_KIND[k]], ['Source', src ? src.lbl+', '+src.at : '']].concat(src && src.res && !src.res.ok ? [['Result', 'BLOCK']] : []), rows:rows});
    // 다른 계산에서 복사된 Update 면 그 고정된 계산 내역도 (화면 아래 표와 같음)
    if(cp) out.push({name:'Trace '+RC_KIND[k]+' Copied', ctx:[['Kind', RC_KIND[k]], ['Copied into the Update', cp.lbl+', '+cp.at]], rows:rowsOf(cp.trace)});
  });
  return out;
}

// ── 다른 모듈과 잇기 — 공통 함수를 감싸기만 함(다른 모듈 코드는 그대로) ──
//   CBOM 이 바뀌면 Source CBOM 도 다시(REACH 탭일 때만, 아니면 탭에 들어올 때) · 공통 Save 가 REACH Draft 도 저장(판단 9) · 제목 옆 상태에 REACH 요청 반영
(function(){
  var bwR = window.bwRender; if(bwR) window.bwRender = function(){ bwR.apply(this, arguments); if(typeof MS === 'undefined' || MS.tab === 'reach') rcRender(); };
  var apS = window.apSave; if(apS) window.apSave = function(){ apS.apply(this, arguments); rcSaveAll(true); };
  var apH = window.apHdr; if(apH) window.apHdr = function(){ apH.apply(this, arguments); if(RC.ap.status !== 'NONE') $('#apHdrSt').attr('class', 'roundBox bdOrange').text('On Going'); };
  var apR = window.apRender; if(apR) window.apRender = function(){ apR.apply(this, arguments); rcHdrSync(); };
  var frS = window.frSave; if(frS) window.frSave = function(){ frS.apply(this, arguments); rcSaveAll(true); };
})();

$(function(){
  RC.ci = rcFresh() ? FR.ci : typeof CMP_ACTIVE !== 'undefined' && CMP_ACTIVE ? 'NEW-'+(CMP_ACTIVE.ci || CMP_ACTIVE.sc) : 'E14P60K';
  RC.ciLbl = rcFresh() ? FR.ci+' '+FR.nm : $.trim($('header .statusTit .tit').text());
  var newCi = rcFresh() || rcDirect() || (typeof CMP_ACTIVE !== 'undefined' && CMP_ACTIVE);
  if(!newCi){ RC.k.P.cur = JSON.parse(JSON.stringify(RC_CUR.P)); RC.k.E.cur = JSON.parse(JSON.stringify(RC_CUR.E)); }
  RC.ap.last = newCi ? [] : AP.last.map(function(r){ return $.extend({}, r); });
  rcLoad();
  RC.ready = true;
  rcRender();
  document.addEventListener('mousedown', function(){ RC.md = true; }, true);
  // 선택 상자를 누른 경우는 펼친 목록이 다시 그리기로 닫히지 않게 — 고르거나 떠날 때 그림
  document.addEventListener('mouseup', function(e){ RC.md = false; if(!RC.later) return; var t = e.target;
    if(t && t.tagName === 'SELECT' && $(t).closest('#cmpTabReach').length){ $(t).one('change blur', function(){ setTimeout(rcFlush, 0); }); return; }
    setTimeout(rcFlush, 0); }, true);
  window.addEventListener('beforeunload', function(e){ if(rcDirty() && !rcLocked()){ e.preventDefault(); e.returnValue = ''; } });

  var $s = $('#pjContCard_reachSrc'), $w = $('#pjContCard_reachWork'), $tr = $('#pjContCard_reachTrace'), $a = $('#pjContCard_reachAppr');
  $s.on('change', '.jsRcRel', function(){ RC.onlyRel = this.checked; rcRenderSrc(); });
  $s.on('change', '.jsRcSel', function(){ rcSelect(String($(this).data('id') || '') || null); });
  // 이미 고른 라디오는 다시 눌러도 change 가 없음 — 그 사이 값이 바뀐 출처(STALE)면 눌러서 다시 계산
  //   고른 라디오를 다시 누르면 선택을 풂 — 그 사이 값이 바뀐 출처(STALE)면 대신 다시 계산 (click 은 change 보다 먼저라 RC.sim 은 아직 이전 선택)
  $s.on('click', '.jsRcSel', function(){ var id = String($(this).data('id') || ''); if(!RC.sim || RC.sim.col !== id) return; if(rcSrcStale()) rcSelect(id); else { this.checked = false; rcSelect(null); } });
  $w.on('click', '.jsRcStart:not(.disabled)', rcStart);
  $a.on('click', '.jsRcCancel', function(){ rcCancel($(this)); });
  $w.on('change', '.jsRcBasis', function(){ var b = $(this).val(); if(b) rcBasisPick($(this).data('k'), b, $(this)); });
  $w.on('click', '.jsRcAdd', function(){ RC.pend = true; RC.pendK = RC.k.P.d && RC.k.E.d ? 'PE' : RC.k.P.d ? 'P' : 'E'; rcRenderMx(rcLocked()); cmpQsGo('#rcQs'); });
  $w.on('change', '.jsRcPendK', function(){ var q = $('#rcQs').val(); RC.pendK = $(this).val(); rcRenderMx(rcLocked()); $('#rcQs').val(q || ''); cmpQsGo('#rcQs'); });   // 친 검색어는 남김
  $w.on('click', '.jsRcPendDel', function(){ RC.pend = false; rcRenderMx(rcLocked()); });
  $w.on('change', '.jsRcReason', function(){ var k = $(this).data('k'); RC.k[k].d.reason = $.trim($(this).val()); rcTouch(k); });
  // 값은 친 글자 그대로 둠 — 빈 값 · 0 · 잘못된 값을 서로 다르게 (검사가 INVALID_CONC 로 알려 줌)
  $w.on('change', '.jsRcNum', function(){ var k = $(this).data('k'); RC.k[k].d.rows[+$(this).data('i')].conc = $.trim($(this).val()); rcTouch(k); });
  $w.on('change', '.jsRcCt', function(){ RC.k.P.d.rows[+$(this).data('i')].ct = $(this).val(); rcTouch('P'); });
  $w.on('click', '.jsRcDel', function(){ var k = $(this).data('k'); RC.k[k].d.rows.splice(+$(this).data('i'), 1); rcTouch(k); });
  $tr.on('click', '.jsRcTrBar', function(e){ if($(e.target).closest('.helpTooltip').length) return; var k = $(this).data('k'); RC.open[k] = !RC.open[k]; rcRenderTrace(); });
  $a.on('click', '.jsRcAp', function(){ rcApAct($(this).data('act')); });
  $a.on('click', '.jsRcMerp', function(){ tlToast({html:$(this).data('reg')+' Legal Composition opens in MERP. Authoring, approval and release are owned by Product Stewardship / HazCom', type:'info'}); });
});

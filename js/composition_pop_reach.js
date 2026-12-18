// EU REACH Composition 탭 (EU REACH 가이드 Part 2, 2026-12-18) — 옛 Monomer Composition 카드를 대신함
//   카드 넷: Source CBOM(고르기 · Simulate) → REACH Compositions(P / E 비교 · Update) → Calculation Trace → Approval(REACH 결재 · 이력 · Legal)
//   계산 · 검사 = composition_reach.js, 예시 데이터 · 판단 문구 = composition_reach_data.js
//   결재 = 이 탭 전용 REACH 요청(판단 5) — Plant(CBOM) · Master 결재와 따로, 서로 막지 않음. 결재 모양은 Master 탭과 같음
//   저장 = Kind 별 Save Draft + 왼쪽 아래 공통 Save(열린 것 모두, 판단 9). 이 브라우저(localStorage)에 CI · Kind 별로
//   판단 표시 = 빨간 느낌표 아이콘(.cmpJudge) + 점선 영역(.cmpJudgeArea). 탭 줄 오른쪽 스위치로 숨김, 목록으로 전체

var RC = {
  ci: 'E14P60K', ciLbl: '', sel: null, onlyRel: false, sim: null, view: 'LATEST', open: {P:true, E:true},
  k: {P:{cur:null, d:null, hist:[]}, E:{cur:null, d:null, hist:[]}},
  ap: {status:'NONE', appr:null, last:[], submitComment:'', submittedAt:'', returnComment:''},
  n: 0,            // 승인된 REACH 요청 수 (Rev 번호)
  pend: null,      // Add Substance 빈 줄 — 'P' | 'E'
  judge: true, ready: false
};
var RC_KIND = {P:'Precursor', E:'EU REACH'};
var RC_BASIS = {MANUAL:'Manual', CURRENT:'Copy Current', SIMULATED:'Copy Simulated'};

// ── 작은 도구 ──
function rcEsc(t){ return apEsc(t == null ? '' : t); }
function rcSub(sid){ return CMP_SUBM.find(function(s){ return s.id === sid; }) || {id:sid, name:sid, cas:''}; }
function rcJ(id){ return '<i class="material-icons cmpJudge" data-tip="'+rcEsc(rcJudgeTip(id))+'">priority_high</i>'; }
function rcChip(cls, t, tip){ return '<span class="roundBox '+cls+'"'+(tip ? ' data-tip="'+rcEsc(tip)+'"' : '')+'>'+rcEsc(t)+'</span>'; }
function rcBtn(cls, icon, label, extra, off, tip){ return '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall '+cls+(off ? ' disabled' : '')+'"'+(extra || '')+(tip ? ' data-tip="'+rcEsc(tip)+'"' : '')+'><i class="material-symbols-outlined left">'+icon+'</i><span class="label">'+label+'</span></a>'; }
function rcLocked(){ return RC.ap.status === 'IN_REVIEW'; }
function rcFresh(){ return typeof FR !== 'undefined' && !!FR; }
function rcDirect(){ return typeof IT !== 'undefined' && !!IT.direct; }
function rcNext(k){ var c = RC.k[k].cur; return c ? c.rev + 1 : 1; }
function rcTkOf(v){ return cmpRcNumOk(v) ? cmpRcTk(v) : null; }

// ── Source CBOM 열 — Active CBOM 마다 하나 + 열린 Working Draft (fresh = 신규 CI 의 v1 초안 하나, Direct Item = 없음) ──
function rcCols(){
  if(rcFresh()){
    return [{id:'FR', plant:'', lbl:FR.cb+' v1', wd:true, lines:FR.s.rows.map(function(r){ return {cid:r.cid, name:r.name, type:r.type, pct:r.qty === '' || r.qty == null ? null : Number(r.qty)}; })}];
  }
  if(rcDirect()) return [];
  var a = [];
  BW_CTX.forEach(function(c){
    if(!c.noActive) a.push({id:c.key+'|A', key:c.key, plant:c.plant, lbl:c.cbom+' '+c.ver, wd:false, ctx:c,
      lines:BW_ING.filter(function(g){ return g.cb[c.key] && g.cb[c.key].val != null; }).map(function(g){ return {cid:g.cid, name:g.name, type:g.cb[c.key].type, pct:g.cb[c.key].val}; })});
    var d = BW_DRAFT[c.key];
    if(d) a.push({id:c.key+'|D', key:c.key, plant:c.plant, lbl:bwDraftId(c.key), wd:true, ctx:c, same:!bwRev(c.key),
      lines:BW_ING.filter(function(g){ return d.lines[g.cid] && d.lines[g.cid].val != null; }).map(function(g){ return {cid:g.cid, name:g.name, type:d.lines[g.cid].type, pct:d.lines[g.cid].val}; })});
  });
  return a;
}
function rcCol(id){ return rcCols().find(function(c){ return c.id === id; }) || null; }

// ── Simulate — 고른 열 하나로 두 Kind 를 따로 계산. Current · Update 는 그대로 (가이드 ④) ──
function rcSimulate(){
  var col = rcCol(RC.sel); if(!col) return;
  var lines = JSON.parse(JSON.stringify(col.lines));
  RC.sim = {col:col.id, lbl:col.lbl, plant:col.plant, wd:col.wd, at:bwNow(), lines:lines, P:cmpReachCalc(lines, 'P', RC_ING), E:cmpReachCalc(lines, 'E', RC_ING)};
  var bl = ['P', 'E'].filter(function(k){ return !RC.sim[k].ok; }).map(function(k){ return RC_KIND[k]; });
  tlToast({html:'Simulated from '+rcEsc(col.lbl)+(bl.length ? ', '+bl.join(' and ')+' blocked' : ''), type:bl.length ? 'warn' : 'ok'});
  rcRender();
  $('html, body').animate({scrollTop:$('#pjContCard_reachWork').offset().top - parseFloat($('.contArea').css('margin-top'))}, {queue:false, duration:400});
}

// ── Update (Kind 별 Draft) ──
//   d = {basis, baseRev, rows:[{sid, conc(글자), ct}], base:[같은 모양 — 바뀜 판정 기준], src:{lbl, wd, at, lines, trace}|null, reason, dirty, savedAt, chk}
function rcRowsOf(rows, k){ return rows.map(function(r){ return {sid:r.sid, conc:r.tk != null ? (r.tk / CMP_RC_TK).toFixed(4) : (r.conc == null ? '' : Number(r.conc).toFixed(4)), ct:k === 'P' ? (r.ct || '') : ''}; }); }
function rcStart(k, basis){
  if(rcLocked()) return;
  var K = RC.k[k], rows = [], src = null;
  if(basis === 'CURRENT') rows = rcRowsOf(K.cur.rows, k);
  if(basis === 'SIMULATED'){ var s = RC.sim; rows = rcRowsOf(s[k].rows, k); src = {lbl:s.lbl, plant:s.plant, wd:s.wd, col:s.col, at:s.at, lines:s.lines, trace:s[k].trace}; }
  K.d = {basis:basis, baseRev:K.cur ? K.cur.rev : 0, rows:rows, base:JSON.parse(JSON.stringify(rows)), src:src, reason:'', dirty:true, savedAt:'', chk:null};
  rcApSync();
  tlToast({html:RC_KIND[k]+' Update '+(basis === 'MANUAL' ? 'started (Manual)' : 'filled from '+(basis === 'CURRENT' ? 'Current v'+K.cur.rev : rcEsc(src.lbl)+' simulation')), type:'ok'});
  rcRender();
}
function rcArm($b, txt){
  if(RC.later){ var sel = rcSelOf($b[0]); rcFlush(); $b = $(sel).first(); }   // 입력 끝난 값이 먼저 화면에 반영된 뒤 새 버튼에 표시
  var cls = $b.attr('class'), lbl = $b.find('.label').text();
  $b.addClass('jsArmed hViva').removeClass('hGrey').find('.label').text(txt);
  setTimeout(function(){ if($b.hasClass('jsArmed') && document.body.contains($b[0])) $b.attr('class', cls).find('.label').text(lbl); }, 3000);
}
// 이미 값이 있으면 덮어쓸지 확인 (가이드: 기존 입력이 있으면 확인) — 두 번 누름(jsArmed)
function rcCopy(k, basis, $b){
  var d = RC.k[k].d;
  if(d && (d.rows.length || $.trim(d.reason)) && !$b.hasClass('jsArmed')){
    rcArm($b, 'Click again to replace'); return;
  }
  rcStart(k, basis);
}
function rcCancel(k, $b){
  if(!$b.hasClass('jsArmed')){
    rcArm($b, 'Click again to discard'); return;
  }
  RC.k[k].d = null; rcStoreDel(k); rcApSync();
  tlToast({html:RC_KIND[k]+' Update discarded, Current kept', type:'info'});
  rcRender();
}
function rcSig(rows){ return rows.map(function(r){ var t = rcTkOf(r.conc); return r.sid+'='+(t == null ? String(r.conc) : t)+'/'+(r.ct || ''); }).sort().join('|'); }
function rcChanged(k){ var d = RC.k[k].d; return !!d && rcSig(d.rows) !== rcSig(d.base); }
function rcSameAsCur(k){ var d = RC.k[k].d, c = RC.k[k].cur; return !!d && !!c && rcSig(d.rows) === rcSig(rcRowsOf(c.rows, k)); }
function rcCheck(k){
  var d = RC.k[k].d;
  return cmpReachCheck(d.rows, k, {known:function(sid){ return CMP_SUBM.some(function(s){ return s.id === sid; }); },
    reasonNeed:d.basis === 'MANUAL' || rcChanged(k), reason:d.reason, same:rcSameAsCur(k)});
}
function rcValidate(k){
  var d = RC.k[k].d; d.chk = rcCheck(k);
  tlToast({html:RC_KIND[k]+(d.chk.ok ? ' Update validated' : ' Update: '+d.chk.issues.length+' check'+(d.chk.issues.length > 1 ? 's' : '')+' failed'), type:d.chk.ok ? 'ok' : 'warn'});
  rcRender();
}
function rcTouch(k){ var d = RC.k[k].d; d.dirty = true; d.chk = null; rcLater(); }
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
function rcKey(k){ return 'cmpReach:v1:'+RC.ci+':'+k; }
function rcStore(k){
  var d = RC.k[k].d; if(!d) return true;
  var at = bwNow(), o = $.extend({}, d, {dirty:false, savedAt:at, chk:null});
  try { localStorage.setItem(rcKey(k), JSON.stringify(o)); } catch(e){ return false; }
  d.dirty = false; d.savedAt = at; return true;
}
function rcStoreDel(k){ try { localStorage.removeItem(rcKey(k)); } catch(e){} }
function rcSave(k){
  if(rcLocked()) return;
  var ok = rcStore(k), d = RC.k[k].d, c = ok ? rcCheck(k) : null;
  tlToast(ok ? {html:RC_KIND[k]+' saved as '+(c.ok ? 'Validated' : 'Incomplete')+' Draft', type:'ok'} : {html:RC_KIND[k]+' could not be saved, browser storage unavailable', type:'warn'});
  if(ok) d.chk = c;
  rcRender();
}
// 공통 Save — 바뀐 REACH Draft 모두 (quiet = 다른 화면 저장과 같이 불릴 때 성공 토스트 생략)
function rcSaveAll(quiet){
  if(rcLocked()) return true;
  var ks = ['P', 'E'].filter(function(k){ return RC.k[k].d && RC.k[k].d.dirty; }); if(!ks.length) return true;
  var bad = ks.filter(function(k){ var ok = rcStore(k); if(ok) RC.k[k].d.chk = rcCheck(k); return !ok; });
  if(bad.length) tlToast({html:'EU REACH: '+bad.map(function(k){ return RC_KIND[k]; }).join(' and ')+' not saved, browser storage unavailable', type:'warn'});
  else if(!quiet) tlToast({html:'EU REACH saved: '+ks.map(function(k){ return RC_KIND[k]; }).join(' and '), type:'ok'});
  rcRender();
  return !bad.length;
}
// 결재 상태 · Rev · Current · 이력 — 새로고침해도 결재 중 · 승인 결과가 남게 (Draft 와 같은 CI 키 아래)
function rcStKey(){ return 'cmpReach:v1:'+RC.ci+':state'; }
function rcStoreSt(){
  var A = RC.ap, o = {n:RC.n, ap:{status:A.status, appr:A.appr, last:A.last, submitComment:A.submitComment, submittedAt:A.submittedAt, returnComment:A.returnComment},
    P:{cur:RC.k.P.cur, hist:RC.k.P.hist}, E:{cur:RC.k.E.cur, hist:RC.k.E.hist}};
  try { localStorage.setItem(rcStKey(), JSON.stringify(o)); } catch(e){}
}
// 저장본 모양 확인 — 깨진 값 하나가 탭 전체를 멈추지 않게, 맞지 않으면 버림
function rcStrs(o, ks){ return !!o && typeof o === 'object' && ks.every(function(k){ return typeof o[k] === 'string'; }); }
function rcRowsOk(a){ return Array.isArray(a) && a.every(function(r){ return rcStrs(r, ['sid', 'conc', 'ct']); }); }
function rcDraftOk(o){
  return rcStrs(o, ['basis', 'reason', 'savedAt']) && !!RC_BASIS[o.basis] && typeof o.baseRev === 'number' && rcRowsOk(o.rows) && rcRowsOk(o.base)
    && (o.src === null || rcStrs(o.src, ['lbl', 'at', 'col']) && Array.isArray(o.src.lines) && Array.isArray(o.src.trace)
        && o.src.trace.every(function(t){ return rcStrs(t, ['cid', 'name', 'st']) && Array.isArray(t.terms); }));
}
function rcVerOk(v){ return v === null || !!v && typeof v === 'object' && typeof v.rev === 'number' && rcStrs(v, ['src', 'at']) && Array.isArray(v.rows); }
function rcLoad(){
  try {
    var t = JSON.parse(localStorage.getItem(rcStKey()) || 'null');
    if(t && typeof t.n === 'number' && t.ap && /^(NONE|DRAFT|IN_REVIEW|RETURNED)$/.test(t.ap.status) && (t.ap.appr === null || Array.isArray(t.ap.appr)) && Array.isArray(t.ap.last)
       && ['P', 'E'].every(function(k){ return t[k] && rcVerOk(t[k].cur) && Array.isArray(t[k].hist) && t[k].hist.every(rcVerOk); })){
      RC.n = t.n; $.extend(RC.ap, t.ap);
      ['P', 'E'].forEach(function(k){ RC.k[k].cur = t[k].cur; RC.k[k].hist = t[k].hist; });
    }
  } catch(e){}
  ['P', 'E'].forEach(function(k){
    try {
      var o = JSON.parse(localStorage.getItem(rcKey(k)) || 'null');
      if(rcDraftOk(o)){ o.dirty = false; o.chk = null; RC.k[k].d = o; } else if(o) rcStoreDel(k);
    } catch(e){ rcStoreDel(k); }
  });
  rcApSync();
}
function rcDirty(){ return ['P', 'E'].some(function(k){ return RC.k[k].d && RC.k[k].d.dirty; }); }

// ── REACH 결재 (판단 5) — Master 탭 결재와 같은 흐름. 열린 Draft 가 있으면 요청이 열림 ──
function rcOpenKs(){ return ['P', 'E'].filter(function(k){ return !!RC.k[k].d; }); }
function rcApSync(){
  var open = rcOpenKs().length > 0;
  if(open && RC.ap.status === 'NONE'){ RC.ap.status = 'DRAFT'; RC.ap.appr = apLine(); RC.ap.returnComment = ''; }
  if(!open && RC.ap.status !== 'NONE'){ RC.ap.status = 'NONE'; RC.ap.appr = null; if(RC.ready) rcStoreSt(); }
}
// Working Draft 에서 복사한 Update 를 막아야 하나 — 그 초안이 아직 열려 있거나, 닫혔는데 지금 Active 와 값이 다르면(취소됨) 막음
function rcLineSig(lines){ return (lines || []).map(function(l){ return l.cid+'='+cmpRcPct(l.pct)+'/'+(l.type || ''); }).sort().join('|'); }
function rcWdBlock(src){
  if(!src || !src.wd) return false;
  if(rcCol(src.col)) return true;
  var act = src.col ? rcCol(src.col.replace(/\|D$/, '|A')) : null;
  return !act || rcLineSig(act.lines) !== rcLineSig(src.lines);
}
function rcReqId(){ return 'EU REACH '+apRevLbl(RC.n + 1); }
function rcApAct(act){
  var A = RC.ap, today = bwNow().slice(0, 10), id = rcReqId(), ks = rcOpenKs();
  function pending(){ return A.appr.find(function(r){ return r.st === 'pending'; }); }
  if(act === 'submit'){
    if(rcDirty() && !rcSaveAll(true)) return;
    var bad = ks.filter(function(k){ RC.k[k].d.chk = rcCheck(k); return !RC.k[k].d.chk.ok; });
    if(bad.length){ tlToast({html:'Check failed: '+RC_KIND[bad[0]]+', '+rcEsc(RC.k[bad[0]].d.chk.issues[0].msg), type:'warn'}); rcRender(); return; }
    var wd = ks.filter(function(k){ return rcWdBlock(RC.k[k].d.src); });
    if(wd.length){
      var gone = !rcCol(RC.k[wd[0]].d.src.col);
      tlToast({html:RC_KIND[wd[0]]+' was simulated from Working Draft '+rcEsc(RC.k[wd[0]].d.src.lbl)+(gone ? ', which is no longer open and differs from the Active CBOM. Simulate the Active CBOM again.' : '. Submit it after that CBOM is approved, or copy a simulation of an Active CBOM.'), type:'warn'}); return;
    }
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
      var done = ks.map(function(k){
        var K = RC.k[k], d = K.d, v = rcNext(k);
        if(K.cur) K.hist.unshift($.extend({}, K.cur, {k:k}));
        K.cur = {rev:v, src:d.src ? d.src.lbl : 'Manual', basis:d.basis, at:today, req:id, reason:d.reason,
                 rows:d.rows.map(function(r){ return {sid:r.sid, conc:Number(r.conc), ct:r.ct}; })};
        K.d = null; rcStoreDel(k);
        return RC_KIND[k]+' v'+v;
      });
      RC.n++; A.last = A.appr; A.appr = null; A.status = 'NONE';
      tlToast({html:id+' approved: '+done.join(' and ')+' now Current', type:'ok'});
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
  $('#rcJ5').text('priority_high').attr('data-tip', rcJudgeTip('8'));
  $('body').toggleClass('rcJudgeOff', !RC.judge);
}
// 제목 옆 진행 상태 · 왼쪽 아래 Save — 다른 탭 상태와 합침
function rcHdrSync(){
  if(rcFresh()) return;
  if(typeof apHdr === 'function') apHdr();   // 감싼 apHdr — Plant · Master · REACH 요청을 함께 봄
  if(typeof MS === 'undefined') return;
  if(MS.tab === 'reach') $('#cmpSaveBtn').toggle(rcOpenKs().length > 0 && !rcLocked());
  else $('#cmpSaveBtn').toggle((typeof cmpReq === 'function' && !!cmpReq() && !apLocked()) || (typeof msCanSave === 'function' && msCanSave()));
}

// 탭 줄 오른쪽 — REACH 요청 한 줄 + 판단 표시 스위치 · 목록
function rcRenderBar(){
  var A = RC.ap, ks = rcOpenKs(), h = '<span class="cmpReqLbl">Update Request</span>';
  if(!ks.length) h += '<span class="cmpReqOff">None, Start Update in REACH Compositions</span>';
  else {
    var m = {DRAFT:['bdOrange', 'Draft'], RETURNED:['bdOrange', 'Returned'], IN_REVIEW:['bdBlue', 'In Approval']}[A.status];
    h += '<span class="fontM">EU REACH</span>' + ks.map(function(k){ var c = RC.k[k].cur; return '<span class="cmpReqVer">'+k+' '+(c ? 'v'+c.rev+' → ' : 'New ')+'v'+rcNext(k)+'</span>'; }).join('')
       + '<span class="cmpReqVer">'+apRevLbl(RC.n + 1)+'</span>'+rcChip(m[0], m[1]);
  }
  h += '<span class="cmpReqVer rcJudgeSw"><label><input type="checkbox" class="filled-in jsRcJudge"'+(RC.judge ? ' checked' : '')+'><span>판단 표시</span></label>'
     + '<a href="javascript:;" class="jsRcJudgeList ml10" data-tip="요청이 분명하지 않아 정한 곳 전체 목록" data-tip-pos="bottom">목록</a></span>';
  $('#rcReqBar').html(h);
}

// Source CBOM 카드
function rcRenderSrc(){
  var cols = rcCols();
  var sites = rcFresh() ? 'No plant yet' : rcDirect() ? 'Direct Item' : BW_PLANTS.map(function(p){ return p.key; }).join(', ');
  $('#rcCi').html('<div class="row"><div class="col s2 ar pl0">Compliance Item</div><div class="col s4 val">'+rcEsc(RC.ciLbl)+' '+rcJ('6')+rcJ('7')+'</div>'
    + '<div class="col s2 ar pl0">Manufacturing Sites</div><div class="col s4 val">'+rcEsc(sites)+'</div></div>');
  var $t = $('#rcSrcMx');
  if(!cols.length){
    $t.find('thead').html('<tr><th class="al">Compliance ID</th><th class="al">Ingredient</th></tr>');
    $t.find('tbody').html('<tr><td colspan="2" class="ac grey-text">No Composition BOM for this item. Use Start Update (Manual) in REACH Compositions.</td></tr>');
    $('#rcSrcBar').html(''); return;
  }
  if(RC.sel && !rcCol(RC.sel)) RC.sel = null;   // 고른 초안이 사라짐(취소 · 승인)
  // 행 = 모든 열의 원료 합집합 (BOM Workspace 원료 순서)
  var cids = [], name = {};
  cols.forEach(function(c){ c.lines.forEach(function(l){ if(cids.indexOf(l.cid) < 0){ cids.push(l.cid); name[l.cid] = l.name; } }); });
  function cell(c, cid){ return c.lines.find(function(l){ return l.cid === cid; }) || null; }
  function inc(l){ return !!l && CMP_RC_TYPES.indexOf(l.type) > -1; }
  if(RC.onlyRel) cids = cids.filter(function(cid){ return cols.some(function(c){ return inc(cell(c, cid)); }); });
  var groups = [];
  cols.forEach(function(c){ var g = groups[groups.length - 1]; if(g && g.plant === c.plant) g.n++; else groups.push({plant:c.plant, n:1}); c.gs = !g || g.plant !== c.plant; });
  function cls(c){ return (c.gs ? ' rcGs' : '') + (c.id === RC.sel ? ' rcSel' : ''); }
  var h1 = '<tr><th class="al nowrap" rowspan="2">Compliance ID</th><th class="al nowrap" rowspan="2">Ingredient</th>'
         + groups.map(function(g){ return '<th class="ac nowrap rcGs" colspan="'+g.n+'">'+(g.plant ? g.plant+' Mat '+bwPlant(g.plant).mat : 'NPI, no plant')+'</th>'; }).join('') + '</tr>';
  var h2 = '<tr>' + cols.map(function(c){
    var chip = c.wd ? rcChip('bdBlue', 'Working Draft', c.same ? 'Same values as the Active CBOM so far' : '') : rcChip('bdGreen', 'Active');
    return '<th class="ac nowrap'+cls(c)+'"><label><input type="radio" class="with-gap mocha25 jsRcSel" name="rcSel" value="'+c.id+'"'+(c.id === RC.sel ? ' checked' : '')+'><span class="fontM">'+rcEsc(c.lbl)+'</span></label>'
         + '<div class="mt5 fLine vCenter hCenter">'+chip+(c.ctx && c.ctx.scope !== 'PLANT_DEFAULT' ? ' '+bwScopeChip(c.ctx, 'ml5') : '')+'</div></th>';
  }).join('') + '</tr>';
  $t.find('thead').html(h1 + h2);
  var body = cids.map(function(cid){
    var ing = typeof bwIng === 'function' ? bwIng(cid) : null;
    return '<tr><td class="al nowrap">'+(ing && ing.comp ? rcEsc(ing.comp) : '<span class="grey-text">—</span>')+'</td><td class="al nowrap">'+rcEsc(name[cid])+'</td>'
      + cols.map(function(c){
          var l = cell(c, cid);
          if(!l) return '<td class="ar grey-text'+cls(c)+'">—</td>';
          var x = !inc(l);
          return '<td class="ar nowrap'+cls(c)+(x ? ' rcExcl' : '')+'"'+(x ? ' data-tip="Not included in the REACH calculation ('+rcEsc(l.type || 'no type')+')"' : '')+'>'+(l.pct == null ? '—' : Number(l.pct).toFixed(4))
               + '<div class="font13'+(x ? '' : ' grey-text')+'">'+rcEsc(l.type || 'No type')+(x ? ', excluded' : '')+'</div></td>';
        }).join('') + '</tr>';
  }).join('');
  if(!cids.length) body = '<tr><td colspan="'+(2 + cols.length)+'" class="ac grey-text">No ingredient</td></tr>';
  // 합계 두 줄 — 필터와 상관없이 전체 줄로 (가이드 R13)
  function tot(c, f){ return c.lines.reduce(function(a, l){ return a + (l.pct != null && f(l) ? Number(l.pct) : 0); }, 0); }
  body += '<tr class="fontB rcTot"><td class="al fontB" colspan="2">CBOM TOTAL</td>'+cols.map(function(c){ return '<td class="ar fontB'+cls(c)+'" data-tip="Composition total of the CBOM (BOM Workspace rule)">'+tot(c, function(l){ return BW_CONTRIB.indexOf(l.type) > -1; }).toFixed(4)+'</td>'; }).join('')+'</tr>'
        + '<tr class="fontM rcInc"><td class="al" colspan="2">REACH included '+'</td>'+cols.map(function(c){ return '<td class="ar fontM'+cls(c)+'" data-tip="Blend, Reagent and Separates lines only">'+tot(c, inc).toFixed(4)+'</td>'; }).join('')+'</tr>';
  $t.find('tbody').html(body);
  $('#rcSrcBar').html('<div class="switch mr10"><label><span class="font13">Only REACH-relevant ingredients</span><input type="checkbox" class="jsRcRel"'+(RC.onlyRel ? ' checked' : '')+'><span class="lever"></span></label></div>'
    + rcBtn('hBlue jsRcSim', 'calculate', 'Simulate', '', !RC.sel, RC.sel ? '' : 'Select one CBOM column first'));
}

// REACH Compositions 카드 — P / E 요약 + 비교 표
function rcRenderWork(){
  var lk = rcLocked(), s = RC.sim;
  $('#rcSimLn').html('<div class="row">' + (s
    ? '<div class="col s2 ar pl0">Source CBOM</div><div class="col s4 val"><span class="fontM">'+rcEsc(s.lbl)+'</span>'+(s.plant ? ' ('+rcEsc(s.plant)+')' : '')+(s.wd ? ' '+rcChip('bdBlue ml5', 'Working Draft') : '')+'</div>'
      + '<div class="col s2 ar pl0">Simulated At</div><div class="col s4 val">'+rcEsc(s.at)+'</div>'
    : '<div class="col s2 ar pl0">Source CBOM</div><div class="col s10 val grey-text">No simulation yet. Select a CBOM in Source CBOM and Simulate.</div>') + '</div>');
  $('#rcSum').html(rcKindSum('P', lk) + rcKindSum('E', lk));
  rcRenderMx(lk);
}
function rcStChip(k){
  var d = RC.k[k].d, A = RC.ap;
  if(!d) return rcChip('bdGray', 'No Update');
  if(A.status === 'IN_REVIEW') return rcChip('bdBlue', 'In Approval');
  if(A.status === 'RETURNED') return rcChip('bdOrange', 'Returned');
  if(d.dirty) return rcChip('bdBlue', 'Draft') + '<span class="red-text fontM ml10">● Unsaved</span>';
  var c = rcCheck(k);
  return (c.ok ? rcChip('bdBlue', 'Validated Draft') : rcChip('bdOrange', 'Incomplete Draft', c.issues.map(function(i){ return i.msg; }).join('\n'))) + '<span class="grey-text font13 ml10">Saved '+rcEsc(d.savedAt)+'</span>';
}
function rcKindSum(k, lk){
  var K = RC.k[k], c = K.cur, d = K.d, s = RC.sim && RC.sim[k];
  var cur = c ? '<span class="fontM">v'+c.rev+'</span> '+rcChip('bdGreen', 'Current')+' <span class="grey-text font13">'+rcEsc(c.src)+'</span>' : rcChip('bdGray', 'Not Created');
  var sim = !s ? '<span class="grey-text">—</span>' : s.ok
    ? '<span class="fontM">'+cmpRcFmt(s.total)+'%</span>'+(k === 'P' && s.total < 100 * CMP_RC_TK ? ' <span class="orange-text font13">Below the Precursor criterion</span>' : '') + ' ' + rcJ('1')
    : rcChip('bdRed', 'BLOCK', s.issues.join('\n')) + ' <span class="red-text font13">'+rcEsc(s.issues[0])+(s.issues.length > 1 ? ' (+'+(s.issues.length - 1)+')' : '')+'</span>';
  var upd = !d ? '<span class="grey-text">No Update</span>'
    : '<span class="fontM">v'+rcNext(k)+'</span> <span class="grey-text font13">'+(c ? 'from v'+c.rev+', ' : 'new, ')+RC_BASIS[d.basis]+(d.src ? ' of '+rcEsc(d.src.lbl) : '')+'</span>';
  var ed = d && !lk;
  var reason = !d ? '' : '<div class="col s2 ar pl0">Reason / Evidence'+(ed ? rcJ('3') : '')+'</div><div class="col s4 val">'+(ed
    ? '<div class="aniInput cmpJudgeArea"><input type="text" class="browser-default jsRcReason'+((d.basis === 'MANUAL' || rcChanged(k)) && !$.trim(d.reason) ? ' inNeed' : '')+'" data-k="'+k+'" value="'+rcEsc(d.reason)+'" placeholder="'+(d.basis === 'MANUAL' || rcChanged(k) ? 'Required: reason or source document' : 'Needed only when you change the copied values')+'"><span class="focus-border"></span></div>'
    : rcEsc(d.reason || '—'))+'</div>';
  var simOk = !!(s && s.ok), b = '';
  if(!lk){
    if(!d) b += rcBtn('hGrey jsRcStart', 'edit_note', 'Start Update (Manual)', ' data-k="'+k+'"');
    if(c) b += rcBtn('hGrey jsRcCopy', 'content_copy', 'Copy Current', ' data-k="'+k+'" data-b="CURRENT"');
    b += rcBtn('hGrey jsRcCopy', 'content_copy', 'Copy Simulated', ' data-k="'+k+'" data-b="SIMULATED"', !simOk, simOk ? '' : (s ? RC_KIND[k]+' simulation is blocked' : 'Simulate a CBOM first'));
    if(d) b += rcBtn('hGrey jsRcAdd', 'add', 'Add Substance', ' data-k="'+k+'"') + rcBtn('hGrey jsRcVal', 'rule', 'Validate', ' data-k="'+k+'"') + rcBtn('hBlue jsRcSave', 'save', 'Save Draft', ' data-k="'+k+'"') + rcJ('9') + rcBtn('hGrey jsRcCancel', 'close', 'Cancel Update', ' data-k="'+k+'"');
  }
  var iss = d && d.chk && !d.chk.ok ? '<div class="rcIssues">'+d.chk.issues.map(function(i, n){ return '<div class="rcIssue">'+rcEsc(i.msg)+'</div>'; }).join('')+'</div>' : '';
  return '<div class="cardSubTitArea mt30"><div class="cardSubTit">'+RC_KIND[k]+(k === 'P' ? ' <i class="material-icons helpTooltip" data-tip="REACH Composition Precursor: breakdown by the raw materials before reaction. Update total must be 100% or more. Component Type (Active, Biocide) applies to Precursor only.">help</i>' : ' <i class="material-icons helpTooltip" data-tip="EU REACH Composition: breakdown on the EU REACH registration basis. Any total of 0% or more is valid, never normalized to 100%.">help</i>')+' '+rcStChip(k)+'</div>'
    + (b ? '<div class="fLine vCenter mr10 rcBtns">'+b+'</div>' : '') + '</div>'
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
        + ['P', 'E'].map(function(k){ return '<th class="ac nowrap rcGs" colspan="'+(up[k] ? 3 : 2)+'">'+RC_KIND[k]+' (Conc %)'+(k === 'E' ? rcJ('4') : '')+'</th>'; }).join('') + '</tr><tr>'
        + ['P', 'E'].map(function(k){ return '<th class="ar nowrap rcGs">Current</th><th class="ar nowrap rcSimCell">Simulated</th>'+(up[k] ? '<th class="ar nowrap rcEditHead">Update'+'</th>' : ''); }).join('') + '</tr>';
  $('#rcMx thead').html(h);
  function curRow(k, sid){ var c = K[k].cur; return c ? c.rows.find(function(r){ return r.sid === sid; }) || null : null; }
  function simRow(k, sid){ return s && s[k].ok ? s[k].rows.find(function(r){ return r.sid === sid; }) || null : null; }
  function typeLn(t, note){ return '<div class="font13 '+(t ? 'grey-text' : 'orange-text')+'">'+(t || note || 'No type')+'</div>'; }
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
  if(RC.pend && K[RC.pend].d && !lk){
    var pk = RC.pend;
    body += '<tr class="rcPend"><td class="al"><div class="fLine vCenter">'+cmpQsIn('rcQs', 'Search substance for '+RC_KIND[pk])+'<span class="ml5">'+cmpQsDel('jsRcPendDel')+'</span></div></td><td colspan="'+(n - 1)+'"></td></tr>';
  } else RC.pend = null;
  if(!sids.length && !RC.pend){ $('#rcMx tbody').html('<tr><td colspan="'+n+'" class="ac grey-text">No REACH composition yet. Simulate a CBOM, or Start Update (Manual).</td></tr>'); return; }
  function tot(rows, f){ return (rows || []).reduce(function(a, r){ var t = f(r); return a + (t == null ? 0 : t); }, 0); }
  var foot = '<tr class="fontB rcTot"><td class="al fontB">TOTAL</td>' + ['P', 'E'].map(function(k){
    var c = K[k].cur, m = s && s[k], d = K[k].d, ut = d ? tot(d.rows, function(r){ return rcTkOf(r.conc); }) : 0;
    return '<td class="ar fontB rcGs">'+(c ? cmpRcFmt(tot(c.rows, function(r){ return cmpRcTk(r.conc); })) : '—')+'</td>'
         + '<td class="ar fontB rcSimCell">'+(m && m.ok ? cmpRcFmt(m.total) : '—')+'</td>'
         + (up[k] ? '<td class="ar fontB rcEditCell'+(k === 'P' && ut < 100 * CMP_RC_TK ? ' red-text' : '')+'" data-tip="'+(k === 'P' ? 'Precursor Update total must be 100% or more' : 'Any total of 0% or more is valid, never normalized')+'">'+cmpRcFmt(ut)+'</td>' : '');
  }).join('') + '</tr>';
  $('#rcMx tbody').html(body + foot);
  if(RC.pend) cmpQs('#rcQs', {src:cmpSubQs(function(x){ return K[RC.pend].d.rows.some(function(r){ return r.sid === x.id; }); }), pick:rcQsPick});
}
function rcQsPick(x){
  var k = RC.pend, d = RC.k[k].d; RC.pend = null;
  d.rows.push({sid:x.id, conc:'', ct:''});
  tlToast({html:rcEsc(x.name)+' added to the '+RC_KIND[k]+' Update', type:'ok'});
  RC.k[k].d.dirty = true; RC.k[k].d.chk = null; rcRender();
  $('#rcMx .jsRcNum[data-k="'+k+'"][data-i="'+(d.rows.length - 1)+'"]').focus();
}

// Calculation Trace 카드 — Kind 별 접기. 보기 = 최신 Simulation 또는 각 Update 가 복사한 원본 (판단 없이 가이드 Trace 항목 그대로)
function rcRenderTrace(){
  var s = RC.sim;
  $('#rcTrView').html('<select class="browser-default ht25 jsRcTrView"><option value="LATEST"'+(RC.view === 'LATEST' ? ' selected' : '')+'>Latest simulation</option><option value="UPDATE"'+(RC.view === 'UPDATE' ? ' selected' : '')+'>Source of each Update</option></select>');
  $('#rcTrace').html(['P', 'E'].map(function(k){
    var d = RC.k[k].d, src = RC.view === 'LATEST' ? (s ? {lbl:s.lbl, at:s.at, trace:s[k].trace, res:s[k]} : null) : (d && d.src ? {lbl:d.src.lbl, at:d.src.at, trace:d.src.trace} : null);
    var o = RC.open[k];
    var head = '<div class="cardSubTitArea mt20 cPointer jsRcTrBar" data-k="'+k+'"><div class="cardSubTit">'+RC_KIND[k]+(src ? ' <span class="grey-text font13 ml5">'+rcEsc(src.lbl)+', '+rcEsc(src.at)+'</span>' : '')
      + (src && src.res && !src.res.ok ? ' '+rcChip('bdRed', 'BLOCK') : '')+'<i class="material-symbols-outlined tiny">'+(o ? 'expand_less' : 'expand_more')+'</i></div></div>';
    if(!o) return head;
    if(!src) return head + '<div class="font13 grey-text mt10 ml10">'+(RC.view === 'LATEST' ? 'No simulation yet' : (d ? 'This Update was not copied from a simulation ('+RC_BASIS[d.basis]+')' : 'No Update'))+'</div>';
    var stc = {Direct:'bdGreen', Fallback:'bdOrange', Missing:'bdRed', Excluded:'bdGray', Invalid:'bdRed'};
    var rows = src.trace.map(function(t){
      return '<tr'+(t.st === 'Excluded' ? ' class="grey-text"' : '')+'><td class="al nowrap">'+rcEsc(t.name)+'<div class="font13 grey-text">'+rcEsc(t.cid)+'</div></td><td class="al">'+rcEsc(t.type || '—')+'</td><td class="ar">'+(t.pct == null ? '—' : Number(t.pct).toFixed(4))+'</td>'
           + '<td class="al nowrap">'+rcEsc(t.src || '—')+'</td><td class="ac">'+rcChip(stc[t.st] || 'bdGray', t.st, t.why)+(t.st === 'Fallback' || t.st === 'Missing' ? ' '+rcJ('2') : '')+'</td>'
           + '<td class="al">'+(t.terms.length ? t.terms.map(function(x){ return '<span class="nowrap">'+rcEsc(rcSub(x.sid).name)+' '+(Number(x.x) / 1e13).toFixed(8).replace(/0+$/, '').replace(/\.$/, '')+'</span>'; }).join('<br>') : (t.why ? '<span class="'+(t.st === 'Missing' ? 'red-text' : 'grey-text')+'">'+rcEsc(t.why)+'</span>' : '—'))+'</td></tr>';
    }).join('');
    return head + '<div class="fixedTable hBorderTable vMiddle mg10"><table><colgroup><col style="width:22%;"><col style="width:11%;"><col style="width:10%;"><col style="width:15%;"><col style="width:12%;"><col style="width:auto;"></colgroup>'
      + '<thead><tr><th class="al">Ingredient</th><th class="al">CBOM Type</th><th class="ar">CBOM %</th><th class="al">Source Kind / Version</th><th class="ac">Status</th><th class="al">Contribution by Substance (%)</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
  }).join(''));
}

// Approval 카드 — 상태 · 버튼 · 결재선 + Version History + Downstream Legal
function rcRenderAp(){
  var A = RC.ap, open = A.status !== 'NONE', lk = rcLocked();
  var m = {NONE:['bdGreen', 'Active'], DRAFT:['bdOrange', 'Draft'], RETURNED:['bdOrange', 'Returned'], IN_REVIEW:['bdBlue', 'In Approval']}[A.status];
  $('#rcApSt').html(rcChip(m[0]+' ml5', m[1]) + (open ? ' '+rcChip('bdGray ml5', rcReqId()) : '') + ' ' + rcJ('5'));
  function b(act, cls, icon, label){ return '<a href="javascript:;" class="waves-effect waves-light hBtn '+cls+' hSmall jsRcAp ml10" data-act="'+act+'"><i class="material-symbols-outlined left">'+icon+'</i><span class="label">'+label+'</span></a>'; }
  $('#rcApBar').html(!open ? '' : lk ? b('approve', 'hGreen', 'check', 'Approve') + b('reject', 'hGrey', 'close', 'Reject') + b('recall', 'hGrey', 'undo', 'Recall') : b('submit', 'hViva', 'send', 'Submit for Approval'));
  var note = A.status === 'RETURNED' && A.returnComment ? '<span class="orange-text">Returned: '+rcEsc(A.returnComment)+'</span>'
           : A.status === 'IN_REVIEW' && A.submitComment ? '<span class="grey-text">Submitted '+A.submittedAt+', '+rcEsc(A.submitComment)+'</span>' : '';
  $('#rcApNote').toggle(!!note).html(note);
  $('#rcApLine').html(((A.appr || A.last) || []).length ? (A.appr || A.last).map(function(r){
    return '<tr'+(r.st === 'pending' ? ' class="active"' : '')+'><td class="ac">'+r.type+'</td><td class="ac">'+r.name+'</td><td class="ac">'+r.date+'</td><td class="ac">'+apprRowBadge(r.st)+'</td></tr>';
  }).join('') : '<tr><td colspan="4" class="ac grey-text">No REACH request yet</td></tr>');
  // Version History — Kind 별: 열린 Update · Current · 지난 버전
  var rows = [];
  ['P', 'E'].forEach(function(k){
    var K = RC.k[k];
    if(K.d) rows.push({k:k, v:rcNext(k), st:{DRAFT:'Draft', RETURNED:'Returned', IN_REVIEW:'In Approval'}[A.status] || 'Draft', at:'—', src:K.d.src ? K.d.src.lbl : 'Manual', basis:K.d.basis, req:open ? rcReqId() : '', note:K.d.reason});
    if(K.cur) rows.push({k:k, v:K.cur.rev, st:'Current', at:K.cur.at, src:K.cur.src, basis:K.cur.basis, req:K.cur.req || 'Monomer Composition v1', note:K.cur.reason});
    K.hist.forEach(function(h){ rows.push({k:k, v:h.rev, st:'Superseded', at:h.at, src:h.src, basis:h.basis, req:h.req || 'Monomer Composition v1', note:h.reason}); });
  });
  var cls = {'Current':'bdGreen', 'Superseded':'bdGray', 'Draft':'bdBlue', 'Returned':'bdOrange', 'In Approval':'bdBlue'};
  $('#rcVh').html(rows.length ? rows.map(function(r){
    return '<tr'+(r.st === 'Superseded' ? ' class="refOld"' : '')+'><td class="al nowrap">'+RC_KIND[r.k]+'</td><td class="al fontM">v'+r.v+'</td><td class="ac">'+rcChip(cls[r.st], r.st)+'</td><td class="ac">'+rcEsc(r.at)+'</td>'
         + '<td class="al nowrap">'+rcEsc(r.src)+(r.basis ? '<div class="font13 grey-text">'+RC_BASIS[r.basis]+'</div>' : '')+'</td><td class="al nowrap">'+rcEsc(r.req)+'</td><td class="al">'+rcEsc(r.note || '')+'</td></tr>';
  }).join('') : '<tr><td colspan="7" class="ac grey-text">No REACH composition yet</td></tr>');
  $('#rcLegal').html(RC_LEGAL.map(function(r){
    return '<tr><td class="al">'+r.jur+'</td><td class="al"><a href="javascript:;" class="link jsRcMerp" data-reg="'+r.reg+'" data-tip="Open in MERP" data-tip-pos="bottom">'+r.reg+'</a></td>'
         + '<td class="al">MERP, PS / HazCom</td><td class="ac">'+rcChip(RC_LEGAL_CLS[r.st], r.st)+'</td></tr>';
  }).join(''));
}

// 판단 목록 모달 — 회의용
function rcJudgeList(){
  $('#rcJudgeBody').html(Object.keys(REACH_JUDGE).map(function(id){
    var j = REACH_JUDGE[id];
    return '<tr><td class="al fontM nowrap">'+id+'</td><td class="al fontM">'+rcEsc(j.t)+'</td><td class="al">'+rcEsc(j.d)+'</td><td class="al grey-text">'+rcEsc(j.o)+'</td><td class="al nowrap">'+rcEsc(j.q)+'</td></tr>';
  }).join(''));
  $('#rcJudgeModal').modal('open');
}

// CSV — Current / Simulated / Update 와 원본 · 버전 (Excel 이 한글 · 기호를 깨지 않게 BOM 붙임)
function rcExport(){
  function q(v){ v = v == null ? '' : String(v); if(/^[=+@\t\r]/.test(v) || /^-/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'"+v; return /[",\r\n]/.test(v) ? '"'+v.replace(/"/g, '""')+'"' : v; }
  var out = [['Compliance Item', 'Kind', 'Substance ID', 'Substance', 'CAS', 'Current %', 'Current Type', 'Current Version', 'Simulated %', 'Simulated Type', 'Simulation Source', 'Update %', 'Update Type', 'Update Version', 'Update Basis', 'Update Source'].join(',')];
  ['P', 'E'].forEach(function(k){
    var K = RC.k[k], s = RC.sim && RC.sim[k], sids = [];
    [K.cur && K.cur.rows, s && s.ok && s.rows, K.d && K.d.rows].forEach(function(rs){ (rs || []).forEach(function(r){ if(sids.indexOf(r.sid) < 0) sids.push(r.sid); }); });
    if(!sids.length) out.push([RC.ci, RC_KIND[k], '', '', '', K.cur ? '' : 'Not Created', '', '', s && !s.ok ? 'BLOCK' : '', '', RC.sim ? RC.sim.lbl : '', '', '', '', '', ''].map(q).join(','));
    sids.forEach(function(sid){
      var c = K.cur && K.cur.rows.find(function(r){ return r.sid === sid; }), m = s && s.ok && s.rows.find(function(r){ return r.sid === sid; }), u = K.d && K.d.rows.find(function(r){ return r.sid === sid; }), sub = rcSub(sid);
      out.push([RC.ci, RC_KIND[k], sid, sub.name, sub.cas, c ? Number(c.conc).toFixed(4) : (K.cur ? '' : 'Not Created'), c ? c.ct : '', K.cur ? 'v'+K.cur.rev : '',
        m ? cmpRcFmt(m.tk) : (s && !s.ok ? 'BLOCK' : ''), m ? (m.ct || m.ctNote) : '', RC.sim ? RC.sim.lbl : '',
        u ? u.conc : '', u ? u.ct : '', K.d ? 'v'+rcNext(k)+' Draft' : '', K.d ? RC_BASIS[K.d.basis] : '', K.d && K.d.src ? K.d.src.lbl : ''].map(q).join(','));
    });
  });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + out.join('\r\n')], {type:'text/csv;charset=utf-8'}));
  a.download = 'EU_REACH_'+RC.ci.replace(/[^\w-]/g, '_')+'.csv'; document.body.appendChild(a); a.click(); a.remove();
}

// ── 다른 모듈과 잇기 — 공통 함수를 감싸기만 함(다른 모듈 코드는 그대로) ──
//   CBOM 이 바뀌면 Source CBOM 열도 다시 · 공통 Save 가 REACH Draft 도 저장(판단 9) · 제목 옆 상태에 REACH 요청 반영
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
  // 판단 표시 툴팁은 도움말 툴팁과 다르게 보이게 — 같은 글래스 툴팁에 클래스만 붙임
  document.addEventListener('mouseover', function(e){ $('.tlFixedTip').toggleClass('rcJudgeTipOn', !!$(e.target).closest('.cmpJudge').length); }, true);
  document.addEventListener('mousedown', function(){ RC.md = true; }, true);
  document.addEventListener('mouseup', function(){ RC.md = false; if(RC.later) setTimeout(rcFlush, 0); }, true);
  window.addEventListener('beforeunload', function(e){ if(rcDirty() && !rcLocked()){ e.preventDefault(); e.returnValue = ''; } });

  var $s = $('#pjContCard_reachSrc'), $w = $('#pjContCard_reachWork'), $tr = $('#pjContCard_reachTrace'), $a = $('#pjContCard_reachAppr');
  $s.on('change', '.jsRcSel', function(){ RC.sel = $(this).val(); rcRenderSrc(); });
  $s.on('change', '.jsRcRel', function(){ RC.onlyRel = this.checked; rcRenderSrc(); });
  $s.on('click', '.jsRcSim:not(.disabled)', rcSimulate);
  $w.on('click', '.jsRcStart', function(){ rcStart($(this).data('k'), 'MANUAL'); });
  $w.on('click', '.jsRcCopy:not(.disabled)', function(){ rcCopy($(this).data('k'), $(this).data('b'), $(this)); });
  $w.on('click', '.jsRcCancel', function(){ rcCancel($(this).data('k'), $(this)); });
  $w.on('click', '.jsRcVal', function(){ rcValidate($(this).data('k')); });
  $w.on('click', '.jsRcSave', function(){ rcSave($(this).data('k')); });
  $w.on('click', '.jsRcAdd', function(){ RC.pend = $(this).data('k'); rcRenderMx(rcLocked()); cmpQsGo('#rcQs'); });
  $w.on('click', '.jsRcPendDel', function(){ RC.pend = null; rcRenderMx(rcLocked()); });
  $w.on('click', '#rcExport', rcExport);
  $w.on('change', '.jsRcReason', function(){ var k = $(this).data('k'); RC.k[k].d.reason = $.trim($(this).val()); rcTouch(k); });
  // 값은 친 글자 그대로 둠 — 빈 값 · 0 · 잘못된 값을 서로 다르게 (검사가 INVALID_CONC 로 알려 줌)
  $w.on('change', '.jsRcNum', function(){ var k = $(this).data('k'); RC.k[k].d.rows[+$(this).data('i')].conc = $.trim($(this).val()); rcTouch(k); });
  $w.on('change', '.jsRcCt', function(){ RC.k.P.d.rows[+$(this).data('i')].ct = $(this).val(); rcTouch('P'); });
  $w.on('click', '.jsRcDel', function(){ var k = $(this).data('k'); RC.k[k].d.rows.splice(+$(this).data('i'), 1); rcTouch(k); });
  $tr.on('click', '.jsRcTrBar', function(e){ if($(e.target).closest('.cmpJudge, .helpTooltip').length) return; var k = $(this).data('k'); RC.open[k] = !RC.open[k]; rcRenderTrace(); });
  $tr.on('change', '.jsRcTrView', function(){ RC.view = $(this).val(); rcRenderTrace(); });
  $a.on('click', '.jsRcAp', function(){ rcApAct($(this).data('act')); });
  $a.on('click', '.jsRcMerp', function(){ tlToast({html:$(this).data('reg')+' Legal Composition opens in MERP. Authoring, approval and release are owned by Product Stewardship / HazCom', type:'info'}); });
  $('#rcReqBar').on('change', '.jsRcJudge', function(){ RC.judge = this.checked; $('body').toggleClass('rcJudgeOff', !RC.judge); });
  $('#rcReqBar').on('click', '.jsRcJudgeList', rcJudgeList);
});

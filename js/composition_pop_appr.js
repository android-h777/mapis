// Composition 통합 결재 (Approval 카드) — 팝업 하나에 결재 하나 (hoo 결정 2026-11-30)
//   참조 v265 는 CBOM(Approve & Activate) · Input(Commit) · Item(Update Request) 을 따로 확정하지만,
//   가이드 33장이 Input / Item 결재 경로는 "설정 가능"으로 열어 둬서 결재(경로)만 하나로 묶는다.
//   버전 · 스냅샷 · 확정 단위는 그대로 — 마지막 승인 때 CBOM 활성화 → Input 확정 → Item 확정 순서로 한 번에 처리.
//   카드가 요청에 넣을 변경을 내놓는 방식: bwApItems() · inApItems() · itApItems() · mnApItems()  (Master · Properties 는 Master 탭 결재 — composition_pop_master.js)
//     → [{card, cardLbl, target, change, issues:[], fail:function, commit:function, done:'토스트용 한마디'}]
//   저장 = 왼쪽 아래 공통 Save. Submit 때 모든 카드 검사를 한꺼번에.

var AP = {
  status: 'NONE',        // NONE(열린 변경 없음) | DRAFT | IN_REVIEW | RETURNED
  dirty: false, savedAt: null,
  appr: null,            // 열린 요청의 결재선
  last: [                // 마지막으로 승인된 요청의 결재선 (열린 변경이 없을 때 보여 줌)
    {type:'Author (Drafter)',  name:'R. Wijnands', date:'2026-04-28', st:'drafted'},
    {type:'Technology Leader', name:'Charles Kim', date:'2026-04-28', st:'approved'}
  ],
  submitComment: '', submittedAt: '', returnComment: ''
};
function apRevLbl(n){ return 'Rev.' + (n < 10 ? '0' : '') + n; }
// Rev 는 CBOM 마다 따로 (결재 단위 = CBOM, hoo 2026-12-14) — 그 CBOM 의 승인된 요청 수. Basic Data 에선 뺌(조성 전체 Rev 는 애매)
function apRevOf(lbl){ var n = 0; (typeof REF_REV !== 'undefined' ? REF_REV : []).forEach(function(r){ if(r.cb === lbl && r.rev > n) n = r.rev; }); return n; }
function apNext(){ return apRevOf(cmpReqLbl()) + 1; }
function apReqId(){ return cmpReqLbl()+' '+apRevLbl(apNext()); }
function apLine(){ return [
  {type:'Author (Drafter)',  name:'R. Wijnands', date:bwNow().slice(0, 10), st:'drafted'},
  {type:'Technology Leader', name:'Charles Kim', date:'-', st:''}
]; }
function apLocked(){ return AP.status === 'IN_REVIEW'; }
function apDirty(){ AP.dirty = true; }

// 요청에 담기는 변경 — 카드 순서(BOM → Input → Item) = 승인 때 확정 순서
function apItems(){
  var a = [];
  if(typeof bwApItems === 'function') a = a.concat(bwApItems());
  if(typeof inApItems === 'function') a = a.concat(inApItems());
  if(typeof itApItems === 'function') a = a.concat(itApItems());
  if(typeof mnApItems === 'function') a = a.concat(mnApItems());
  // 요청 = 고른 CBOM 하나 — 다른 CBOM 의 초안(새 조성은 플랜트마다 v1 초안)은 그 CBOM 차례에 따로 올라감
  var r = typeof cmpReq === 'function' ? cmpReq() : null;
  return a.filter(function(it){ return !it.key || it.key === r; });
}

function apRender(){
  var items = apItems();
  // 변경이 생기면 요청이 열리고, 다 없어지면(개정 취소 등) 닫힘
  if(items.length && AP.status === 'NONE'){ AP.status = 'DRAFT'; AP.appr = apLine(); AP.savedAt = bwNow(); AP.returnComment = ''; }
  if(!items.length && AP.status !== 'NONE'){ AP.status = 'NONE'; AP.appr = null; AP.dirty = false; }

  var m = {NONE:['bdGreen', 'Active'], DRAFT:['bdOrange', 'Draft'], RETURNED:['bdOrange', 'Returned'], IN_REVIEW:['bdBlue', 'In Approval']}[AP.status];
  var open = AP.status !== 'NONE';
  var save = !open || apLocked() ? '' : (AP.dirty ? '<span class="red-text fontM ml10">● Unsaved</span>' : '<span class="grey-text font13 ml10">✓ Saved '+AP.savedAt+'</span>');
  // 검사 결과 = 머리 칩 하나 (Ready / N issues — 툴팁에 카드별 문제). 표는 없앰(hoo 2026-11-30)
  var iss = []; items.forEach(function(it){ it.issues.forEach(function(x){ iss.push(it.cardLbl.replace('&amp;', '&')+' — '+x); }); });
  var chk = !open || apLocked() ? '' : (iss.length ? '<span class="roundBox bdRed ml10" data-tip="'+apEsc(iss.join(' / '))+'">'+iss.length+' issue'+(iss.length > 1 ? 's' : '')+'</span>' : '<span class="roundBox bdGreen ml10" data-tip="All checks passed">Ready</span>');
  // 상태 칩 하나만 (Rev · 검사 · 저장 표시는 뺌 — Rev 는 Basic Data, 검사는 Submit 때 토스트) (hoo)
  // 대상 CBOM 은 탭 줄 오른쪽(#cmpReqBar)에 한 번만 — 여기선 상태 칩만
  $('#apSt').html('<span class="roundBox '+m[0]+' ml5">'+m[1]+'</span>');
  apReqBar(m);

  function b(act, cls, icon, label){ return '<a href="javascript:;" class="waves-effect waves-light hBtn '+cls+' hSmall jsApAct ml10" data-act="'+act+'"><i class="material-symbols-outlined left">'+icon+'</i><span class="label">'+label+'</span></a>'; }
  $('#apBar').html(!open ? '' : apLocked()
    ? b('approve', 'hGreen', 'check', 'Approve') + b('reject', 'hGrey', 'close', 'Reject') + b('recall', 'hGrey', 'undo', 'Recall')
    : b('submit', 'hViva', 'send', 'Submit for Approval'));

  var note = '';
  if(AP.status === 'RETURNED' && AP.returnComment) note = '<span class="orange-text">Returned: '+apEsc(AP.returnComment)+'</span>';
  if(AP.status === 'IN_REVIEW' && AP.submitComment) note = '<span class="grey-text">Submitted '+AP.submittedAt+' · '+apEsc(AP.submitComment)+'</span>';
  $('#apNote').toggle(!!note).html(note);

  $('#apLine').html((AP.appr || AP.last).map(function(r){
    return '<tr'+(r.st === 'pending' ? ' class="active"' : '')+'><td class="ac">'+r.type+'</td><td class="ac">'+r.name+'</td><td class="ac">'+r.date+'</td><td class="ac">'+apprRowBadge(r.st)+'</td></tr>';
  }).join(''));

  apHdr();
  // 왼쪽 아래 Save — 고칠 수 있을 때만 (보기 모드 · 결재 중엔 저장할 게 없음)
  $('#cmpSaveBtn').toggle((!!cmpReq() && !apLocked()) || (typeof msCanSave === 'function' && msCanSave()));
}
// 탭 줄 오른쪽 — 지금 Update Request: 대상 CBOM · 버전(Active → 초안) · Rev · 결재 상태. 요청이 없으면 안내 한 줄
function apReqBar(m){
  var r = typeof cmpReq === 'function' ? cmpReq() : null, h;
  if(!r && bwMsOpen()){   // 열린 요청이 Master 쪽 — 같은 줄에 (한 조성에 요청은 하나)
    var s = {DRAFT:['bdOrange', 'Draft'], RETURNED:['bdOrange', 'Returned'], IN_REVIEW:['bdBlue', 'In Approval']}[MS.ap.status];
    h = '<span class="cmpReqLbl">Update Request</span><span class="fontM">Master</span><span class="cmpReqVer">'+(IT.m.ver ? 'v'+IT.m.ver+' → ' : 'New ')+msVer()+'</span><span class="cmpReqVer">'+apRevLbl(msNextN())+'</span><span class="roundBox '+s[0]+'">'+s[1]+'</span>';
  }
  else if(!r) h = '<span class="cmpReqLbl">Update Request</span><span class="cmpReqOff">None — Start Update in BOM Workspace</span>';
  else {
    var c = r === 'DIRECT' ? null : bwCtx(r), v = c ? (c.noActive ? 'New ' : 'v'+String(c.ver).replace(/\D/g, '')+' → ')+cmpVer(r) : '';
    h = '<span class="cmpReqLbl">Update Request</span><span class="fontM">'+cmpReqLbl()+'</span>'
      + (v ? '<span class="cmpReqVer">'+v+'</span>' : '') + '<span class="cmpReqVer">'+apRevLbl(apNext())+'</span>'
      + (AP.status !== 'NONE' ? '<span class="roundBox '+m[0]+'">'+m[1]+'</span>' : '');
  }
  $('#cmpReqBar').html(h); if(typeof msBarShow === 'function' && typeof MS !== 'undefined') msBarShow();
}
// 제목 옆 진행 상태 칩 (NPI 상세 팝업 양식) — 리스트 상태(ciStatus)와 같은 기준: Plant · Master 요청이 하나라도 열려 있거나 Master 가 검토할 Plant 변경이 남아 있으면 On Going(주황), 없으면 Completed(초록)
function apHdr(){
  var open = AP.status !== 'NONE' || (typeof MS !== 'undefined' && (MS.ap.status !== 'NONE' || msNew().length > 0));
  $('#apHdrSt').attr('class', 'roundBox '+(open ? 'bdOrange' : 'bdGreen')).text(open ? 'On Going' : 'Completed');
}
function apEsc(t){ return $('<div>').text(String(t)).html().replace(/"/g, '&quot;'); }

// 공통 Save(왼쪽 아래)
function apSave(){ if(AP.status !== 'NONE' && !apLocked()){ AP.dirty = false; AP.savedAt = bwNow(); } if(typeof msSave === 'function') msSave(); apRender(); }

function apAct(act){
  var items = apItems(), today = bwNow().slice(0, 10), id = apReqId();
  function pending(){ return AP.appr.find(function(r){ return r.st === 'pending'; }); }
  if(act === 'submit'){
    AP.dirty = false; AP.savedAt = bwNow();                       // 저장 안 했으면 같이 저장
    var bad = items.filter(function(it){ return it.issues.length; });
    if(bad.length){                                               // 모든 카드 검사를 한꺼번에
      bad.forEach(function(it){ if(it.fail) it.fail(); });
      tlToast({html:'Check failed — '+bad[0].cardLbl+' · '+bad[0].issues[0]+(bad.length > 1 || bad[0].issues.length > 1 ? ' …' : ''), type:'warn'});
      bwRender(); return;
    }
    var rk = cmpReq(), warn = rk && rk !== 'DIRECT' && typeof itRecLeft === 'function' && itRecLeft(rk)
      ? 'Item Composition — Update Recommended: this request changes the Simulated Item, but <span class="nowrap">'+itId(rk)+' v'+IT.ver[rk]+'</span> is not updated' : '';
    bwAsk('Submit for Approval — '+id, 'Change summary / approval comment', 'Submit', function(cm){
      AP.status = 'IN_REVIEW'; AP.submitComment = cm; AP.submittedAt = bwNow(); AP.returnComment = '';
      AP.appr.forEach(function(r, i){ if(i){ r.st = ''; r.date = '-'; } }); AP.appr[0].st = 'drafted'; AP.appr[0].date = today; AP.appr[1].st = 'pending';
      apSync();
      tlToast({html:id+' submitted for approval — all changes are locked, Current stays unchanged until the last approval', type:'ok'});
      bwRender();
    }, warn);
    apRender();
    return;
  }
  if(act === 'approve'){
    var p = pending(); p.st = 'approved'; p.date = today;
    var next = AP.appr.find(function(r){ return r.st === ''; });
    if(next){ next.st = 'pending'; tlToast({html:id+' step approved', type:'ok'}); }
    else {
      // 마지막 승인 — CBOM 활성화 → Input 확정 → Item 확정 순서로 한 번에
      var tg = cmpReqLbl(), nr = apNext();
      var done = items.map(function(it){ it.commit(); return it.done; });
      AP.last = AP.appr; AP.appr = null; AP.status = 'NONE'; AP.dirty = false;
      var rk = cmpReq(); if(rk && BW_DRAFT[rk]) delete BW_DRAFT[rk];             // 수량을 안 바꿔 요청에 안 든 초안
      CMP_REQ.key = null;                                                         // 요청이 끝나면 대상도 풀림 → 다음 CBOM 을 고를 수 있음
      if(typeof refLogApproval === 'function') refLogApproval(items, nr, tg);   // Version History 계보
      tlToast({html:tg+' '+apRevLbl(nr)+' approved — '+done.join(' · '), type:'ok'});
    }
  } else if(act === 'reject'){
    bwAsk('Reject — '+id, 'Reason', 'Reject', function(rc){
      var p2 = pending(); if(p2){ p2.st = 'rejected'; p2.date = today; }
      AP.status = 'RETURNED'; AP.returnComment = rc; apSync();
      tlToast({html:id+' rejected — returned to the author', type:'info'});
      bwRender();
    });
    return;
  } else if(act === 'recall'){
    var p3 = pending(); if(p3) p3.st = '';
    AP.status = 'DRAFT'; apSync();
    tlToast({html:id+' recalled — editable again', type:'info'});
  }
  bwRender();
}
// 요청 상태를 CBOM 초안 상태 칩에 맞춤 (Input · Item 은 apLocked() 를 직접 봄)
function apSync(){
  Object.keys(BW_DRAFT).forEach(function(k){ if(!cmpReqOn(k)) return; BW_DRAFT[k].status = AP.status === 'IN_REVIEW' ? 'IN_REVIEW' : (AP.status === 'RETURNED' ? 'RETURNED' : 'DRAFT'); });
}

$(function(){
  apRender();
  // 저장 안 한 변경이 있으면 창을 닫거나 새로고침할 때 브라우저 확인 (결재 중 · 저장됨이면 안 물음)
  window.addEventListener('beforeunload', function(e){ if((AP.status !== 'NONE' && AP.dirty && !apLocked()) || (typeof msDirtyOpen === 'function' && msDirtyOpen())){ e.preventDefault(); e.returnValue = ''; } });
  $('#apBar').on('click', '.jsApAct', function(){ apAct($(this).data('act')); });
  $('#cmpSaveBtn').on('click', apSave);
});

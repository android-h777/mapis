// Composition 상세 — Master 탭 (hoo 2026-12-15)
//   Master 는 Plant Item 을 단순히 불러오는 게 아님. Plant 요청이 승인되어 Item Composition 이 바뀌면 여기로 알림이 오고,
//   Master 담당이 검토해서 직접 고친 뒤 Master 요청을 따로 결재한다 — Plant(CBOM) 결재와 따로, 버전도 따로.
//   Master 요청 하나 = Master Item Composition + Properties(Compliance Item 소유) + 함께 검토한 Plant 변경, 버전 번호 하나(Rev).
//   Start Update 없음 — Governed Final · Properties 는 늘 고칠 수 있고, 바꾸면 그대로 Master 요청이 열림 (hoo 2026-12-15)
//   Master 카드 = 옛 Master 모달 내용(Version History · Worst-case Derivation · Update Impact). 사람이 고치는 칸 = Governed Final
//     (Basis · Basis Reference · Final Lower · Final Upper · Final Conc · Status — 참조 v265 ITEM_FINAL 의 Basis 종류)
//   Normalize = Standard Normalization 한 화면 대화상자(composition_pop_norm.js nzOpen) · Hazardous · Lower — 정규화 가이드 (hoo 2026-12-17)
//   Rule 버튼(NORM-STD vN) = Normalization Rule Master(nrOpen). 규칙이 새 버전이 되면 적용값 STALE → 검사에서 막음

// Basis 셋 (hoo 2026-12-17) — Worst-case = 도출값 그대로 · Plant = 고른 Plant Item 값(Basis Reference 에서 플랜트 퀵서치, ref = 맥락 key) · Tech Override = 직접 입력 + 사유
var MS_BASIS = {WORST_CASE:'Worst-case', PLANT:'Plant', TECHNOLOGY_OVERRIDE:'Tech Override'};
var MS = {
  upd: null,             // Master Update — Governed Final {성분 key: {upper, conc, from, basis, ref}}, 늘 열려 있음(현재 버전 값이 기본)
  view: 'upd',           // Worst-case Derivation 표 — upd(고치는 쪽, 기본) | cur(승인된 현재 버전)
  ntf: [],               // Plant Item 변경 알림 (최근 순) — st: NEW | REVIEWED(by = Master 버전) | NO_IMPACT
  ver: [],               // Master 버전 이력 (오래된 순) — {ver, at, from:{맥락:Plant Item 버전}, prev, ur}
  ap: {status:'NONE', dirty:false, savedAt:null, appr:null, submitComment:'', submittedAt:'', returnComment:'',
       last:[{type:'Author (Drafter)', name:'R. Wijnands', date:'2026-04-30', st:'drafted'}, {type:'Technology Leader', name:'Charles Kim', date:'2026-04-30', st:'approved'}]},
  rev: [                 // 승인된 Master 요청 (최근 순) — Master Item 과 Properties 는 한 쌍 = 버전 하나. Rev 번호 = 둘의 버전, 한쪽만 바뀌어도 같이 올라감 (hoo 2026-12-17)
    {rev:3, at:'2026-04-30', drafter:'R. Wijnands', appr:'Charles Kim', note:'Master reviewed after the LV01 D4 / D5 change',
     items:[{chip:'Master', target:'Master Item Composition', change:'v2 → v3 · 3 substances changed'}, {chip:'Reviewed', target:'Plant item changes', change:'LV01-001 Item v4'}]},
    {rev:2, at:'2026-03-12', drafter:'R. Wijnands', appr:'Charles Kim', note:'Flash point re-measured',
     items:[{chip:'Properties', target:'Compliance Item E14P60K', change:'v1 → v2 · 1 property changed'}]},
    {rev:1, at:'2025-11-12', drafter:'A. Mueller', appr:'Charles Kim', note:'Initial Master',
     items:[{chip:'Master', target:'Master Item Composition', change:'New v1'}, {chip:'Properties', target:'Compliance Item E14P60K', change:'New v1'}]}
  ]
};

function msNextN(){ return (MS.rev.length ? MS.rev[0].rev : 0) + 1; }
function msVer(){ return 'v' + msNextN(); }
function msApLocked(){ return MS.ap.status === 'IN_REVIEW'; }
function msOpen(){ return MS.ap.status !== 'NONE'; }   // 바뀐 게 있어 Master 요청이 열려 있나
// 한 조성에 요청은 하나만 — Plant 와 Master 가 동시에 돌지 않음 (hoo 2026-12-17). Master 는 승인된 Plant Item 에서 도출되므로
//   Plant 요청이 열려 있으면 Master 는 보기만, Master 요청이 열리면 Plant 는 보기만(Start Update · New CBOM 막힘). 먼저 바꾼 쪽이 열림
function msBlk(){ return !IT.direct && apItems().length > 0; }   // AP.status 는 이 뒤에 갱신돼서(apRender) 바뀐 항목 수로 봄
function msLocked(){ return msApLocked() || msBlk(); }
function msCanSave(){ return msOpen() && !msApLocked(); }
function msDirtyOpen(){ return MS.ap.status !== 'NONE' && MS.ap.dirty && !msApLocked(); }
function msSave(){ if(MS.ap.status !== 'NONE' && !msApLocked()){ MS.ap.dirty = false; MS.ap.savedAt = bwNow(); } }
function msTouch(){ MS.ap.dirty = true; bwRender(); }
function msN(v){ return v == null || v === '' ? '' : String(itR(v)); }   // 비교는 저장 정밀도로 (표시 반올림으로 작은 변경을 놓치지 않게)
function msPl(n, w){ return n + ' ' + w + (n === 1 ? '' : 's'); }
function msName(s){ return (IT.meta[s] || {}).name || s; }
function msShortId(k){ return itId(k).replace('ITEM-', ''); }
// 승인된 Master (Governed Final) · 그때의 도출(der)
function msCur(){ return (IT.m.cur && IT.m.cur.rows) || {}; }
function msCurDer(){ var c = IT.m.cur; return c ? {keys:c.keys || [], rows:c.der || c.rows, norm:c.norm || null} : {keys:[], rows:{}, norm:null}; }
function msRec(){ return itMasterUpd(); }                                         // 지금 승인된 Plant Item 으로 다시 계산
function msRecChanged(){ return !!IT.m.ver && itMasterSig(msCurDer()) !== itMasterSig(msRec()); }   // 도출이 달라졌나(= Plant 쪽 변경)
function msCopy(rows, basis){ var o = {}; Object.keys(rows).forEach(function(s){ var r = rows[s]; o[s] = {lower:r.lower == null ? null : r.lower, upper:r.upper, conc:r.conc, from:r.from, basis:basis || r.basis || 'WORST_CASE', ref:basis ? '' : (r.ref || '')}; if(!basis && r.refVer) o[s].refVer = $.extend({}, r.refVer); }); return o; }
function msVerSet(keys){ var o = {}; keys.forEach(function(k){ o[k] = IT.ver[k] || 0; }); return o; }
function msVerTxt(o){ return Object.keys(o || {}).map(function(k){ return msShortId(k)+' v'+o[k]; }).join(' · ') || '—'; }

// 바뀐 성분 수 (Current 대비 — 값 · Basis)
function msDiff(){
  if(!MS.upd) return 0;
  var a = msCur(), b = MS.upd, all = {}, n = 0;
  Object.keys(a).concat(Object.keys(b)).forEach(function(s){ all[s] = 1; });
  Object.keys(all).forEach(function(s){ if(!a[s] || !b[s] || msN(a[s].lower) !== msN(b[s].lower) || msN(a[s].upper) !== msN(b[s].upper) || msN(a[s].conc) !== msN(b[s].conc) || (a[s].basis || 'WORST_CASE') !== b[s].basis || (a[s].ref || '') !== (b[s].ref || '') || ((a[s].refVer || {}).item || 0) !== ((b[s].refVer || {}).item || 0)) n++; });
  return n;
}
function msSum(rows, f){ return Object.keys(rows).reduce(function(t, s){ var v = rows[s][f]; return t + (v == null || v === '' ? 0 : +v); }, 0); }
function msCheck(){
  var is = [], d = MS.upd || {};
  Object.keys(d).forEach(function(s){
    var r = d[s];
    if(r.upper == null || r.upper === '' || r.conc == null || r.conc === '') is.push(r.basis === 'WORST_CASE' && (r.conc == null || r.conc === '') ? 'Worst-case Final Conc is not available, the derivation could not be normalized. Choose Tech Override or Plant ('+msName(s)+')'
      : r.basis === 'PLANT' && !r.ref ? 'Pick the plant for Basis Plant ('+msName(s)+')' : 'Final Upper and Final Conc required ('+msName(s)+')');
    if(r.lower != null && r.lower !== '' && r.upper != null && r.upper !== '' && +r.lower > +r.upper) is.push('Final Lower must not exceed Final Upper ('+msName(s)+')');
    else if(r.conc != null && r.conc !== '' && ((r.upper != null && r.upper !== '' && +r.conc > +r.upper) || (r.lower != null && r.lower !== '' && +r.conc < +r.lower))) is.push('Final Conc must be within Final Lower and Final Upper ('+msName(s)+')');
    if(r.basis !== 'WORST_CASE' && !$.trim(r.ref || '')) is.push('Basis Reference required ('+msName(s)+')');
  });
  var t = msSum(d, 'conc');
  if(Object.keys(d).length && Math.abs(t - 100) > 0.005) is.push(msOffMsg(t));
  if(nzStale(MS.nzRule, MS.nzSig, nzSig(d))) is.push(nzStaleIssue(MS.nzRule, MS.nzSig, nzSig(d)));
  return is;
}

// ── 알림 — Plant 요청 승인 때 Item 이 바뀌면 (composition_pop_item.js itCommitCtx) ──
function msShort(cb){ return cb.split(' · ').pop().split('-').slice(-2).join('-'); }   // 'LV01 · CB-E14P60K-LV01-003' → 'LV01-003'
function msNotify(k, from, to){
  var c = bwCtx(k);
  MS.ntf.unshift({key:k, plant:c.plant, cb:cmpCbLbl(k), item:itId(k), from:from, to:to, rev:apNext(), at:bwNow().slice(0, 10), st:'NEW'});
  MS.ping = true;   // Master 탭이 숨 쉬듯 깜빡여 알림 — 숫자는 안 띄움, Master 탭을 열면 꺼짐 (hoo 2026-12-15)
  setTimeout(function(){ tlToast({html:'Sent to Master for review — '+itId(k)+' v'+to, type:'info'}); }, 400);
}
function msNew(){ return MS.ntf.filter(function(n){ return n.st === 'NEW'; }); }

// 고치는 쪽(Update)을 현재 버전 값으로
function msReset(){ MS.upd = msCopy(msCur()); MS.view = 'upd'; MS.nzRule = ''; MS.nzSig = nzSig(MS.upd); }
// Governed Final 도구 — Worst-case 를 시작값으로(참조 itemUseWorstAll: 확정 아님, 검토 후 결재) · Normalize
function msUseWorst(){
  MS.upd = msCopy(msRec().rows, 'WORST_CASE'); MS.nzRule = cmpNormLbl(); MS.nzSig = nzSig(MS.upd);   // 도출 Conc 는 지금 규칙으로 정규화한 값
  tlToast({html:'Governed Final seeded from the worst-case derivation — review and adjust', type:'ok'}); msTouch();
}
// ── Normalize — Standard Normalization (검증 → 결과 → Apply to Governed Final). Final Upper · Lower · Basis 는 그대로, Final Conc 만 바뀜 ──
//   (한 성분을 Plant 로 바꾸고 맞추면 나머지 Conc 도 조금씩 바뀌는데, 그걸 Tech Override 로 보면 성분마다 사유를 써야 해서 Basis 는 안 건드림)
//   Plant · Tech Override 행은 고정 (사용자가 정한 값, hoo 2026-12-18) — Upper = Lower = 그 Final Conc 로 넘기면 엔진이 고정 행(U = M)으로 다룸.
//   나머지 Worst-case 행들로 100 - 고정 합계를 채움. 고정 합계가 이미 100 을 넘거나 Rule 한도로 못 채우면 엔진이 막고 아무 값도 안 바뀜
// 그 보기의 Normalization Rule — Current = 승인 기록, Update = 이번 요청에 적용한 것(없으면 이어받는 기록)
function msRuleOf(view){ var last = (MS.ver[MS.ver.length - 1] || {}).rule || ''; return (view === 'cur' ? last : (MS.nzRule || last)) || 'Not normalized'; }
function msPinned(r){ return r.basis !== 'WORST_CASE'; }
function msNormOpen(){
  if(!MS.upd) return;
  // 고정 행에 값이 없으면 시작 안 함 — Normalize 가 사용자 몫의 값을 채우지 않게
  var empty = Object.keys(MS.upd).filter(function(s){ var r = MS.upd[s]; return msPinned(r) && (r.conc == null || r.conc === ''); });
  if(empty.length){ tlToast({html:'Enter Final Conc for the Tech Override rows and pick the plant for the Plant rows before Normalize ('+empty.map(msName).join(', ')+')', type:'warn'}); return; }
  var pins = Object.keys(MS.upd).filter(function(s){ return msPinned(MS.upd[s]); }).length;
  nzOpen({target:'Master Item Composition, Governed Final '+msVer()+(pins ? ' ('+pins+' Plant / Tech Override row'+(pins > 1 ? 's' : '')+' held)' : ''), applyLbl:'Apply to Governed Final',
    rows:Object.keys(MS.upd).map(function(s){ var r = MS.upd[s]; return msPinned(r) ? {id:s, u:r.conc, l:r.conc, pin:true} : {id:s, u:r.upper, l:r.lower}; }),
    // 고정 행이 있을 때 막힌 사유를 그 뜻대로 (엔진 문구는 Upper 합계 기준이라 헷갈림)
    msgOf:function(res){ return !pins ? '' : res.code === 'UNDER_100' ? 'Worst-case Upper total plus the held Plant / Tech Override values is below 100%. Raise a Final Upper, or raise a held value with Tech Override'
      : res.code === 'MIN_GT_100' ? 'The held Plant / Tech Override values plus the protected minimums of the other rows exceed 100%. Lower a Tech Override value, or pick another Basis for a held row' : ''; },
    now:function(s){ return (MS.upd[s] || {}).conc; },
    apply:function(res){ res.rows.forEach(function(x){ var d = MS.upd[x.id]; if(d && !msPinned(d)) d.conc = itR(x.n); }); MS.nzRule = res.rule; MS.nzSig = nzSig(MS.upd); msTouch(); }});
}
// 합계가 100 이 아닐 때 안내 — Bar · 검사 같은 문구
function msOffMsg(t){ return 'Final Conc total '+t.toFixed(2)+'%. Normalize to rebalance the Worst-case rows to 100%'; }
function msOff(){ var d = MS.upd || {}; return Object.keys(d).length && Math.abs(msSum(d, 'conc') - 100) > 0.005 ? msSum(d, 'conc') : null; }
// Basis 는 사용자가 고를 때만 바뀜 — 값을 고쳐도 자동 전환 없음 (설계자 최종 요청 10). Final Conc 는 Tech Override 일 때만 고침
// Basis = Plant — 승인된 Plant Item 중 이 성분이 있는 것만, 플랜트 이름 · 코드 · Item 으로 찾음. 고르면 Final Lower · Upper · Conc 가 그 값
function msPlantVal(k, s){ var v = k && (IT.cur[k] || {})[s]; return v && +v.conc > 0 ? {lower:v.lower == null || v.lower === '' ? null : +v.lower, upper:v.upper == null || v.upper === '' ? +v.conc : +v.upper, conc:+v.conc} : null; }
function msPlantQs(s){
  return function(q){
    var r = MS.upd[s], l; if(r.ref && q === msShortId(r.ref).toLowerCase()) q = '';   // 고른 값이 들어 있는 칸에 들어가면 전체 목록
    l = msRec().keys.filter(function(k){ return msPlantVal(k, s); }).map(function(k){ var c = itC(k), n = bwPlant(c.plant).name, v = msPlantVal(k, s);
      return {label:n, txt:(c.plant+' '+n+' '+itId(k)).toLowerCase(), html:'<span class="fontM">'+c.plant+'</span> '+n+'<span class="cmpQsSub">'+msShortId(k)+' · Upper '+itNum(v.upper)+'</span>', x:k}; })
      .filter(function(i){ return !q || i.txt.indexOf(q) > -1; });
    return l.length ? l : [{label:'', html:'No matching Plant'}];
  };
}
function msPlantPick(s, k){ var r = MS.upd[s]; $.extend(r, msPlantVal(k, s)); r.from = k; r.ref = k; r.refVer = {cb:bwCtx(k) ? bwCtx(k).ver : '', item:IT.ver[k] || 0}; msTouch(); }
// Plant 참조 = 공장 + CBOM / Item 버전 (고른 때의 버전, 설계자 최종 요청 10)
function msPlantRefTxt(r){ var v = r.refVer || {}; return msShortId(r.ref)+(v.item ? ', Item v'+v.item : ''); }
function msPlantRefTip(r){ var c = itC(r.ref), v = r.refVer || {}; return itEsc(c.plant+' '+bwPlant(c.plant).name+', '+itId(r.ref)+(v.cb ? ', CBOM '+v.cb : '')+(v.item ? ', Item v'+v.item : '')); }

// ── 결재에 담기는 변경 — Master → Properties → 함께 검토한 Plant 변경 ──
function msApItems(){
  var out = [], n = msDiff();
  if(MS.upd && n) out.push({card:'pjContCard_master', cardLbl:'Master Item Composition', chip:'Master', target:itMasterId(),
    change:(IT.m.ver ? 'v'+IT.m.ver+' → ' : 'New ')+msVer()+' · '+msPl(n, 'substance')+(IT.m.ver ? ' changed' : ''), issues:msCheck(), commit:msCommit, done:'Master '+msVer()+' committed'});
  if(typeof prApItems === 'function') prApItems().forEach(function(it){ it.chip = 'Properties'; out.push(it); });
  var nw = msNew();
  if(out.length && nw.length) out.push({card:'pjContCard_master', cardLbl:'Plant Item Changes', chip:'Reviewed', target:'Plant item changes',
    change:nw.map(function(x){ return msShort(x.cb)+' Item v'+x.to; }).join(' · '), issues:[],
    commit:function(){ var by = msNextN(); nw.forEach(function(x){ x.st = 'REVIEWED'; x.by = by; }); }, done:msPl(nw.length, 'plant item change')+' reviewed'});
  return out;
}
function msCommit(){
  var d = MS.upd, rc = msRec(), nr = msNextN();
  // 승인된 결과의 Normalization Rule (설계자 최종 요청 13) — 이 요청에서 Normalize · Use Worst-case 로 적용한 Rule, 안 했으면 이전 버전 값을 그대로 이어받은 것
  var prevRule = (MS.ver[MS.ver.length - 1] || {}).rule || '';
  MS.ver.push({ver:nr, at:bwNow().slice(0, 10), from:msVerSet(rc.keys), prev:IT.m.ver, ur:'Master '+apRevLbl(nr), rule:MS.nzRule || prevRule});
  IT.m = {cur:{rows:msCopy(d), der:msCopy(rc.rows, 'WORST_CASE'), keys:rc.keys, per:rc.per, perL:rc.perL, norm:rc.norm, upperTotal:itR(msSum(d, 'upper')), total:itR(msSum(d, 'conc'))}, ver:nr};
}

// ── 결재 (Plant 결재 apAct 와 같은 흐름 · 결재선) ──
function msApAct(act){
  var items = msApItems(), today = bwNow().slice(0, 10), id = 'Master '+apRevLbl(msNextN());
  function pending(){ return MS.ap.appr.find(function(r){ return r.st === 'pending'; }); }
  if(act === 'cancel'){   // Plant 의 Cancel Update 와 같음 — Master Item · Properties 변경을 버리고 요청을 닫음 (그래야 Plant 를 다시 열 수 있음)
    var $b = $('#msApBar .jsMsAct[data-act="cancel"]');
    if(!$b.hasClass('jsArmed')){ $b.addClass('jsArmed hViva').removeClass('hGrey').find('i').text('delete'); $b.find('.label').text('Discard All Changes'); setTimeout(function(){ if($b.hasClass('jsArmed')) msRender(); }, 3000); return; }
    msReset(); PR.upd = null; MS.ap.status = 'NONE'; MS.ap.appr = null; MS.ap.dirty = false;
    tlToast({html:id+' update cancelled', type:'info'}); bwRender(); return;
  }
  if(act === 'submit'){
    MS.ap.dirty = false; MS.ap.savedAt = bwNow();
    var bad = items.filter(function(it){ return it.issues.length; });
    if(bad.length){ tlToast({html:'Check failed — '+bad[0].cardLbl+' · '+bad[0].issues[0]+(bad.length > 1 || bad[0].issues.length > 1 ? ' …' : ''), type:'warn'}); bwRender(); return; }
    bwAsk('Submit for Approval — '+id, 'Change summary / approval comment', 'Submit', function(cm){
      MS.ap.status = 'IN_REVIEW'; MS.ap.submitComment = cm; MS.ap.submittedAt = bwNow(); MS.ap.returnComment = '';
      MS.ap.appr.forEach(function(r, i){ if(i){ r.st = ''; r.date = '-'; } }); MS.ap.appr[0].st = 'drafted'; MS.ap.appr[0].date = today; MS.ap.appr[1].st = 'pending';
      tlToast({html:id+' submitted for approval — the Master stays unchanged until the last approval', type:'ok'});
      bwRender();
    });
    return;
  }
  if(act === 'approve'){
    var p = pending(); p.st = 'approved'; p.date = today;
    var next = MS.ap.appr.find(function(r){ return r.st === ''; });
    if(next){ next.st = 'pending'; tlToast({html:id+' step approved', type:'ok'}); }
    else {
      var nr = msNextN(), done = items.map(function(it){ it.commit(); return it.done; });
      // 안 바뀐 쪽도 같은 버전으로 — Master 만 / Properties 만 바뀐 요청이어도 한 쌍이 같이 v(nr)
      if(!items.some(function(it){ return it.chip === 'Master'; })) msCommit();
      PR.cur.ver = 'v'+nr;
      MS.rev.unshift({rev:nr, at:today, drafter:(MS.ap.appr[0] || {}).name || '—', appr:(MS.ap.appr[MS.ap.appr.length - 1] || {}).name || '—', note:MS.ap.submitComment,
                      items:items.map(function(it){ return {chip:it.chip, target:it.target, change:it.change}; })});
      MS.ap.last = MS.ap.appr; MS.ap.appr = null; MS.ap.status = 'NONE'; MS.ap.dirty = false;
      msReset();
      tlToast({html:'Master '+apRevLbl(nr)+' approved — '+done.join(' · '), type:'ok'});
    }
  } else if(act === 'reject'){
    bwAsk('Reject — '+id, 'Reason', 'Reject', function(rc){
      var p2 = pending(); if(p2){ p2.st = 'rejected'; p2.date = today; }
      MS.ap.status = 'RETURNED'; MS.ap.returnComment = rc;
      tlToast({html:id+' rejected — returned to the author', type:'info'}); bwRender();
    });
    return;
  } else if(act === 'recall'){
    var p3 = pending(); if(p3) p3.st = '';
    MS.ap.status = 'DRAFT'; tlToast({html:id+' recalled — editable again', type:'info'});
  }
  bwRender();
}

// ── 그리기 ──
function msRender(){
  if(!IT.ready) return;
  var items = msApItems();
  if(items.length && MS.ap.status === 'NONE'){ MS.ap.status = 'DRAFT'; MS.ap.appr = apLine(); MS.ap.savedAt = bwNow(); MS.ap.returnComment = ''; }
  if(!items.length && MS.ap.status !== 'NONE'){ MS.ap.status = 'NONE'; MS.ap.appr = null; MS.ap.dirty = false; }
  // 보는 쪽 — 수정 중이면 Update, 아니면 Current (다시 계산한 값은 달라졌을 때만 고를 수 있음)
  if(!MS.upd) msReset();
  if(msOpen() && cmpReq() && !msBlk()){ bwReqEnd(cmpReq()); setTimeout(bwRender, 0); }   // 열기만 하고 안 바꾼 Plant 초안은 닫음 — Plant 는 보기 모드로
  var blk = msBlk();
  if(blk !== !!MS.blk){ MS.blk = blk; MS.view = blk ? 'cur' : 'upd'; }   // Plant 요청이 열려 있는 동안은 Current 만
  if(MS.view === 'cur' && !IT.m.ver) MS.view = 'upd';
  if(typeof prRender === 'function') prRender();
  msRenderNtf(); msRenderVer(); msRenderBar(); msRenderMx(); msRenderImp(); msRenderAp(items); msRenderVh(items);
  $('#cmpTab a[href="#cmpTabMaster"]').toggleClass('cmpPing', !!MS.ping && msNew().length > 0);
  msTabGate();
}
// Master 탭 — 승인된 Plant Item 도 Master 버전도 없으면 도출할 게 없어 못 넘어감 (참조 v6) · Direct Item 은 Master 없음(기준 5-4)
//   신규 CI(fresh) · Start New Composition 첫 요청 · 3rd Party / Waste 가 여기에 걸림. 첫 Plant Item 이 승인되면 풀림 (hoo 2026-12-17)
function msTabOff(){ return (typeof FR !== 'undefined' && !!FR) || !!IT.direct || (!itMasterKeys(false).length && !(MS.ver || []).length); }
function msTabGate(){
  var off = msTabOff();
  $('#cmpTab a[href="#cmpTabMaster"]').parent().toggleClass('disabled', off)
    .attr('data-tip', off ? (IT.direct ? 'Direct Item — no plant or Master Item Composition' : 'No approved plant Item Composition yet — the Master is derived from approved plant items') : null);
}
function msRenderNtf(){
  var rows = MS.ntf.filter(function(x, i){ return x.st === 'NEW' || i < 3; });
  $('#msNtfBody').html(!rows.length ? '<tr><td colspan="6" class="ac grey-text">No plant item change yet</td></tr>' : rows.map(function(x){
    var c = bwCtx(x.key), i = MS.ntf.indexOf(x);
    var st = x.st === 'NEW'
      ? '<span class="roundBox bdOrange"'+(msOpen() ? ' data-tip="Reviewed together with this Master request — closed on its approval"' : '')+'>'+(msOpen() ? 'In Review' : 'Not Reviewed')+'</span>'
        + (msLocked() ? '' : '<a href="javascript:;" class="link jsMsNoImp ml10" data-i="'+i+'" data-tip="The Master does not need to change for this plant item">No Impact</a>')
      : x.st === 'REVIEWED' ? '<span class="roundBox bdGreen">Reviewed · Master v'+x.by+'</span>'
      : '<span class="roundBox bdGray" data-tip="'+apEsc((x.noBy || '')+' · '+(x.noAt || ''))+'">No Impact</span>';
    return '<tr'+(x.st === 'NEW' ? '' : ' class="refOld"')+'><td class="al">'+x.plant+'</td>'
      + '<td class="al nowrap"><div class="fLine vCenter">'+x.cb.split(' · ').pop()+(c ? bwScopeChip(c, 'ml10') : '')+'</div></td>'
      + '<td class="al nowrap">'+x.item+' <span class="grey-text">v'+x.from+' →</span> <span class="fontM">v'+x.to+'</span></td>'
      + '<td class="al nowrap">'+msShort(x.cb)+' '+apRevLbl(x.rev)+'</td><td class="ac nowrap">'+x.at+'</td><td class="al nowrap"><div class="fLine vCenter">'+st+'</div></td></tr>';
  }).join(''));
}
// Version History — 승인된 Master 버전 + (수정 중이면) Update
function msRenderVer(){
  var rows = MS.ver.map(function(h, i){ return $.extend({st:i === MS.ver.length - 1 ? 'CURRENT' : 'SUPERSEDED'}, h); });
  if(msOpen()) rows.push({ver:msNextN(), st:'UPDATE / DRAFT', at:'Not effective', from:msVerSet(msRec().keys), prev:IT.m.ver, ur:'Master '+apRevLbl(msNextN())+' (open)', rule:MS.nzRule || ((MS.ver[MS.ver.length - 1] || {}).rule || '')});
  var cls = {'CURRENT':'bdGreen', 'SUPERSEDED':'bdGray', 'UPDATE / DRAFT':'bdBlue'};
  $('#msVer').html(rows.length ? rows.slice().reverse().map(function(h){
    return '<tr'+(h.st === 'SUPERSEDED' ? ' class="refOld"' : '')+'><td class="al fontM">v'+h.ver+'</td><td class="ac"><span class="roundBox '+cls[h.st]+'">'+h.st+'</span></td><td class="ac nowrap">'+h.at+'</td>'
         + '<td class="al">'+msVerTxt(h.from)+'</td><td class="ac">'+(h.prev ? 'v'+h.prev : '—')+'</td><td class="al nowrap">'+(h.rule ? itEsc(h.rule) : h.at && /^\d/.test(h.at) && h.at < CMP_NORM_VERS[0].eff ? '<span class="grey-text" data-tip="Approved before the Normalization Rule Master ('+CMP_NORM_VERS[0].id+' '+CMP_NORM_VERS[0].ver+', effective '+CMP_NORM_VERS[0].eff+')">—</span>' : '<span class="grey-text">Not normalized</span>')+'</td><td class="al nowrap">'+h.ur+'</td></tr>'; }).join('')
    : '<tr><td colspan="7" class="ac grey-text">No Master version yet</td></tr>');
}
function msRenderBar(){
  var lock = msLocked(), opts = [];
  if(!MS.blk || !IT.m.ver) opts.push(['upd', 'Update '+msVer()]);
  if(IT.m.ver) opts.push(['cur', 'Current v'+IT.m.ver]);
  $('#msView').html(opts.length > 1 ? opts.map(function(o){ return '<label class="mr20"><input type="radio" class="with-gap jsMsView" name="msView" value="'+o[0]+'"'+(MS.view === o[0] ? ' checked' : '')+'/><span>'+o[1]+'</span></label>'; }).join('') : '');
  var h = '';
  if(!lock && MS.view === 'upd'){
    h += itBtn('jsMsWorst', 'sync', 'Use Worst-case', 'Seed every Governed Final from the worst-case derivation — still reviewed and approved');
    h += nzStaleChip(MS.nzRule, MS.nzSig, nzSig(MS.upd));
    var off = msOff();
    if(off != null) h += '<span class="roundBox bdOrange ml5 nowrap" data-tip="'+msOffMsg(off)+'">Total '+off.toFixed(2)+'%</span>';
    h += itBtn('jsMsNorm'+(off != null ? ' hViva' : ''), 'percent', 'Normalize', 'Standard Normalization of the Worst-case rows. Plant and Tech Override rows are held at their Final Conc');
  }
  h += itBtn('jsMsRule', 'rule', cmpNormLbl(), 'Normalization Rule Master — the active rule of Normalized Conc and Normalize');
  $('#msBar').html(h);
}
function msRefTxt(r){ return !r.ref ? '—' : r.basis === 'PLANT' ? '<span data-tip="'+msPlantRefTip(r)+'">'+msPlantRefTxt(r)+'</span>' : itEsc(r.ref); }
// Worst-case Derivation — Plant Item Upper 비교 → System Derivation → Governed Final (옛 모달 표 그대로 + Governed Final 수정)
//   팝업 폭(1520)에 옆 스크롤 없이 — 머리글 두 줄, Worst-case Lower 는 플랜트 칸처럼 Upper 아래, Basis Reference 는 Basis 아래 (hoo 2026-12-17)
function msRenderMx(){
  var v = MS.view, $t = $('#msMx'), lock = msLocked();
  var der = v === 'cur' ? msCurDer() : msRec(), per = v === 'cur' ? ((IT.m.cur || {}).per || {}) : der.per, perL = (v === 'cur' ? (IT.m.cur || {}).perL : der.perL) || {};
  var fin = v === 'cur' ? msCur() : v === 'upd' ? MS.upd : msCopy(msRec().rows, 'WORST_CASE');
  var edit = v === 'upd' && !lock, cur = msCur(), ks = der.keys;
  var all = {}; Object.keys(der.rows).concat(Object.keys(fin)).forEach(function(s){ all[s] = 1; });
  var subs = Object.keys(all).sort(function(a, b){ function u(s){ return +((der.rows[s] || fin[s] || {}).upper) || 0; } return u(b) - u(a); });
  var tag = v === 'cur' ? '<span class="roundBox bdGreen ml10">v'+IT.m.ver+' CURRENT</span>' : v === 'upd' ? '<span class="roundBox bdBlue ml10">'+msVer()+' DRAFT</span>'+(MS.blk ? '' : cmpEditChip(lock)) : '<span class="roundBox bdGray ml10" data-tip="Default path from the approved plant items — reference only">RECALCULATED</span>';
  $t.find('thead').html('<tr><th class="al" rowspan="2">Substance / CAS</th><th class="ac itGs" colspan="'+Math.max(ks.length, 1)+'">Plant Item Upper Comparison</th><th class="ac itGs" colspan="3">System Derivation</th>'
    + '<th class="ac itGs'+(v === 'upd' ? ' itEditHead' : '')+'" colspan="5"><div class="fLine vCenter hCenter">Governed Final'+tag+'</div></th></tr>'
    + '<tr>'+(ks.length ? ks.map(function(k, i){ var c = itC(k); return '<th class="ar nowrap'+(i ? '' : ' itGs')+'" data-tip="'+itEsc(c.plant+' · '+itId(k)+' · '+bwScopeTxt(c))+'">'+msShortId(k)+'<div class="font13 grey-text">v'+(v === 'cur' ? ((MS.ver[MS.ver.length - 1] || {}).from || {})[k] || IT.ver[k] : IT.ver[k])+'</div></th>'; }).join('') : '<th class="itGs"></th>')
    + '<th class="ar itGs nowrap" data-tip="Largest Upper across the plant items — Lower is of the same plant item">Worst-case<br>Upper</th><th class="al nowrap">From</th><th class="ar nowrap" data-tip="Standard Normalization of the worst-case values — '+CMP_NORM_RULE.id+' '+CMP_NORM_RULE.ver+'">Normalized<br>Conc</th>'
    + ['Basis<br>Basis Reference', 'Final<br>Lower', 'Final<br>Upper', 'Final<br>Conc', 'Status'].map(function(x, i){ return '<th class="'+(i === 4 ? 'ac' : i ? 'ar' : 'al')+' nowrap'+(i ? '' : ' itGs')+(v === 'upd' ? ' itEditHead' : '')+'">'+x+'</th>'; }).join('')+'</tr>');
  var ec = v === 'upd' ? ' itEditCell' : '';
  if(!subs.length){ $t.find('tbody').html('<tr><td colspan="'+(Math.max(ks.length, 1) + 9)+'" class="ac grey-text">'+'No Master yet — Use Worst-case'+'</td></tr>'); return; }
  function bl(s, f){ var c = cur[s], r = fin[s]; return v !== 'cur' && r && (!c || msN(c[f]) !== msN(r[f])) ? ' blue-text' : ''; }
  function inp(s, f, val, cls){ return '<div class="aniInput inNumIn"><input type="text" class="browser-default ar jsMsNum'+cls+'" data-k="'+itEsc(s)+'" data-f="'+f+'" value="'+(val == null || val === '' ? '' : itNum(val))+'" placeholder="—"><span class="focus-border"></span></div>'; }
  $t.find('tbody').html(subs.map(function(s){
    var d = der.rows[s], r = fin[s], mt = IT.meta[s] || {name:s, cas:'—'};
    var tr = '<tr data-k="'+itEsc(s)+'"><td class="al msName"><span class="fontM">'+mt.name+'</span>'+(mt.svhc ? '<span class="roundBox bdRed ml5">SVHC</span>' : '')+nzHazChip(s)+'<div class="font13 grey-text">'+mt.cas+'</div></td>'
      + (ks.length ? ks.map(function(k, i){ var u = (per[s] || {})[k], l = (perL[s] || {})[k]; return '<td class="ar nowrap'+(i ? '' : ' itGs')+(d && k === d.from ? ' itMdMax' : '')+'">'+(u == null ? '—' : itNum(u))+(l == null ? '' : '<div class="font13 grey-text">Lower '+itNum(l)+'</div>')+'</td>'; }).join('') : '<td class="itGs"></td>')
      + (d ? '<td class="ar nowrap itGs"><span class="fontM">'+itNum(d.upper)+'</span>'+(d.lower == null ? '' : '<div class="font13 grey-text">Lower '+itNum(d.lower)+'</div>')+'</td><td class="al nowrap">'+msShortId(d.from)+'</td><td class="ar fontM'+(d.conc == null ? ' grey-text' : '')+'">'+itNum(d.conc)+'</td>' : '<td class="ar itGs grey-text">—</td><td></td><td class="ar grey-text">—</td>');
    if(!r) return tr + '<td class="al itGs grey-text'+ec+'" colspan="5">—</td></tr>';
    // Status — Worst-case DEFAULT · Plant PLANT · Tech Override OVERRIDE (설계자 최종 요청 10 예시)
    var wc = r.basis === 'WORST_CASE', st = r.basis === 'PLANT' ? '<span class="roundBox bdBlue" data-tip="Final = the picked plant item value">PLANT</span>' : wc ? '<span class="roundBox bdGray" data-tip="Default path — Final = worst-case derivation">DEFAULT</span>' : '<span class="roundBox bdOrange" data-tip="Set by the Master owner — '+apEsc(MS_BASIS[r.basis] || r.basis)+'">OVERRIDE</span>';
    if(!edit) return tr + '<td class="al nowrap itGs'+ec+'">'+(MS_BASIS[r.basis] || r.basis)+'<div class="font13 grey-text">'+(wc ? (r.from ? msShortId(r.from) : '—') : msRefTxt(r))+'</div></td>'
      + '<td class="ar'+ec+bl(s, 'lower')+'">'+itNum(r.lower)+'</td><td class="ar'+ec+bl(s, 'upper')+'">'+itNum(r.upper)+'</td><td class="ar'+ec+bl(s, 'conc')+'">'+itNum(r.conc)+'</td><td class="ac'+ec+'">'+st+'</td></tr>';
    var sel = '<select class="browser-default ht25 jsMsBasis" data-k="'+itEsc(s)+'">'+Object.keys(MS_BASIS).map(function(b){ return '<option value="'+b+'"'+(b === r.basis ? ' selected' : '')+'>'+MS_BASIS[b]+'</option>'; }).join('')+'</select>';
    var ref = wc ? '<div class="font13 grey-text">'+(d ? msShortId(d.from) : '—')+'</div>'
            : '<div class="aniInput"><input type="text" class="browser-default '+(r.basis === 'PLANT' ? 'jsMsPlant' : 'jsMsRef')+($.trim(r.ref || '') ? '' : ' inNeed')+'" data-k="'+itEsc(s)+'" value="'+(r.basis === 'PLANT' ? (r.ref ? msShortId(r.ref) : '') : itEsc(r.ref || ''))+'" placeholder="'+(r.basis === 'PLANT' ? 'Search plant" autocomplete="off' : 'Reason')+'"><span class="focus-border"></span></div>'
            + (r.basis === 'PLANT' && r.ref && r.refVer && r.refVer.item ? '<div class="font13 grey-text mt5" data-tip="'+msPlantRefTip(r)+'">Item v'+r.refVer.item+'</div>' : '');
    return tr + '<td class="al itGs'+ec+'">'+sel+ref+'</td>'
      + '<td class="ar'+ec+'">'+inp(s, 'lower', r.lower, bl(s, 'lower'))+'</td>'
      + '<td class="ar'+ec+'">'+inp(s, 'upper', r.upper, bl(s, 'upper')+(r.upper == null || r.upper === '' ? ' inNeed' : ''))+'</td>'
      + '<td class="ar'+ec+'">'+(r.basis === 'TECHNOLOGY_OVERRIDE' ? inp(s, 'conc', r.conc, bl(s, 'conc')+(r.conc == null || r.conc === '' ? ' inNeed' : ''))
          : '<div class="fLine vCenter hFlexEnd msLock" data-tip="Locked by Basis '+MS_BASIS[r.basis]+'. Choose Tech Override to enter a value"><i class="material-symbols-outlined tiny grey-text mr5">lock</i><span class="'+bl(s, 'conc')+'">'+(r.conc == null || r.conc === '' ? '—' : itNum(r.conc))+'</span></div>')+'</td>'
      + '<td class="ac nowrap'+ec+'"><div class="fLine vCenter hCenter">'+st+'<a href="javascript:;" class="jsMsDel ml5" data-tip="Remove from Update"><i class="material-symbols-outlined tiny">close</i></a></div></td></tr>';
  }).join('') + '<tr class="fontB"><td class="al fontB" colspan="'+(Math.max(ks.length, 1) + 1)+'">TOTAL</td><td class="ar fontB itGs">'+msSum(der.rows, 'upper').toFixed(2)+'</td><td></td>'
    + '<td class="ar fontB">'+(der.norm && !der.norm.ok ? '<span class="roundBox bdRed" data-tip="'+apEsc(der.norm.msg)+'">'+der.norm.code.replace(/_/g, ' ')+'</span>' : msSum(der.rows, 'conc').toFixed(2))+'</td>'
    + '<td class="itGs'+ec+'" colspan="2"></td><td class="ar fontB'+ec+'">'+msSum(fin, 'upper').toFixed(2)+'</td><td class="ar fontB'+ec+(Math.abs(msSum(fin, 'conc') - 100) > 0.005 ? ' red-text' : '')+'">'+msSum(fin, 'conc').toFixed(2)+'</td><td class="'+ec+'"></td></tr>');
  msStick();
  $t.find('.jsMsPlant').each(function(){ var s = String($(this).data('k')); cmpQs(this, {src:msPlantQs(s), pick:function(k){ msPlantPick(s, k); }}); });
}
// 머리 두 줄 고정 — 둘째 줄은 첫째 줄 높이만큼 아래에 (안 그러면 스크롤 때 첫째 줄을 덮음, Item 표 itStick 과 같은 방식)
function msStick(){
  var top = 0;
  $('#msMx thead tr').each(function(i){ if(i) $(this).children('th').css('top', top + 'px'); top += this.getBoundingClientRect().height; });
}
// Update Impact — 승인된 Plant Item 으로 다시 계산한 도출 vs 지금 Master 버전
function msRenderImp(){
  var mc = msCur(), cd = msCurDer().rows, mu = msRec().rows, chg = msRecChanged(), mv = IT.m.ver;
  var all = {}; Object.keys(mc).concat(Object.keys(mu)).forEach(function(s){ all[s] = 1; });
  var act = !mv ? 'Create Master v1' : chg ? 'Review in Update '+msVer() : 'Keep Master v'+mv+' Current';
  $('#msImpSt').html(!mv ? '' : chg ? '<span class="roundBox bdBlue">CHANGED · review needed</span>' : '<span class="roundBox bdGray">NO CHANGE · v'+mv+' stays Current</span>');
  var ks = Object.keys(all);
  $('#msImp').html(!ks.length ? '<tr><td colspan="8" class="ac grey-text">No plant item to roll up</td></tr>' : ks.sort(function(x, y){ return ((mu[y] || mc[y]).upper) - ((mu[x] || mc[x]).upper); }).map(function(s){
    var a = mc[s], b = mu[s], c = cd[s], mt = IT.meta[s] || {name:s, cas:'—'};
    var yes = !c || !b || itNum(c.upper) !== itNum(b.upper) || itNum(c.conc) !== itNum(b.conc) || c.from !== b.from;
    return '<tr><td class="al nowrap"><span class="fontM">'+mt.name+'</span><div class="font13 grey-text">'+mt.cas+'</div></td><td class="ar">'+itNum(a && a.upper)+'</td><td class="ar'+(yes ? ' blue-text fontM' : '')+'">'+itNum(b && b.upper)+'</td>'
         + '<td class="ar">'+itNum(a && a.conc)+'</td><td class="ar'+(yes ? ' blue-text fontM' : '')+'">'+itNum(b && b.conc)+'</td><td class="al nowrap">'+(b ? msShortId(b.from) : '—')+'</td>'
         + '<td class="ac"><span class="roundBox '+(yes ? 'bdOrange' : 'bdGray')+'">'+(yes ? 'YES' : 'NO')+'</span></td><td class="al nowrap">'+(yes ? act : 'Keep')+'</td></tr>';
  }).join(''));
}
function msRenderAp(items){
  var A = MS.ap, open = A.status !== 'NONE', lock = msApLocked();
  var m = {NONE:['bdGreen', 'Active'], DRAFT:['bdOrange', 'Draft'], RETURNED:['bdOrange', 'Returned'], IN_REVIEW:['bdBlue', 'In Approval']}[A.status];
  $('#msApSt').html('<span class="roundBox '+m[0]+' ml5">'+m[1]+'</span>'+(msOpen() ? '<span class="roundBox bdGray ml5" data-tip="One Master request — Master Item Composition and Properties are approved together">Master '+apRevLbl(msNextN())+'</span>' : ''));
  function b(act, cls, icon, label){ return '<a href="javascript:;" class="waves-effect waves-light hBtn '+cls+' hSmall jsMsAct ml10" data-act="'+act+'"><i class="material-symbols-outlined left">'+icon+'</i><span class="label">'+label+'</span></a>'; }
  $('#msApBar').html(!open ? '' : lock ? b('approve', 'hGreen', 'check', 'Approve') + b('reject', 'hGrey', 'close', 'Reject') + b('recall', 'hGrey', 'undo', 'Recall') : b('cancel', 'hGrey', 'close', 'Cancel Update') + b('submit', 'hViva', 'send', 'Submit for Approval'));
  var note = A.status === 'RETURNED' && A.returnComment ? '<span class="orange-text">Returned: '+apEsc(A.returnComment)+'</span>'
           : A.status === 'IN_REVIEW' && A.submitComment ? '<span class="grey-text">Submitted '+A.submittedAt+' · '+apEsc(A.submitComment)+'</span>' : '';
  $('#msApNote').toggle(!!note).html(note);
  $('#msApLine').html((A.appr || A.last).map(function(r){
    return '<tr'+(r.st === 'pending' ? ' class="active"' : '')+'><td class="ac">'+r.type+'</td><td class="ac">'+r.name+'</td><td class="ac">'+r.date+'</td><td class="ac">'+apprRowBadge(r.st)+'</td></tr>';
  }).join(''));
}
function msRenderVh(items){
  var rows = MS.rev.slice(), act = false;
  if(MS.ap.status !== 'NONE') rows.unshift({rev:msNextN(), open:{DRAFT:'Draft', RETURNED:'Returned', IN_REVIEW:'In Approval'}[MS.ap.status], at:'—', drafter:(MS.ap.appr[0] || {}).name || '—', appr:'—', note:MS.ap.submitComment, items:items});
  var cls = {'Active':'bdGreen', 'Superseded':'bdGray', 'Draft':'bdBlue', 'Returned':'bdOrange', 'In Approval':'bdBlue'};
  $('#msVhTbody').html(!rows.length ? '<tr><td colspan="6" class="ac grey-text">No approved Master request yet</td></tr>' : rows.map(function(r){
    var st = r.open || (act ? 'Superseded' : (act = true, 'Active'));
    return '<tr'+(st === 'Superseded' ? ' class="refOld"' : '')+'><td class="al nowrap fontM"'+(r.note ? ' data-tip="'+apEsc(r.note)+'"' : '')+'>'+apRevLbl(r.rev)+'</td>'
         + '<td class="ac"><span class="roundBox '+cls[st]+'">'+st+'</span></td>'
         + '<td class="al">'+refChips(r.items)+'</td><td class="ac">'+r.at+'</td><td class="al nowrap">'+r.drafter+'</td><td class="al nowrap">'+r.appr+'</td></tr>';
  }).join(''));
}

// 탭 줄 오른쪽 요청 한 줄 — Plant 탭은 늘, Master 탭은 열린 요청이 있을 때만(그게 Plant 요청이면 Master 가 보기 모드인 이유)
//   EU REACH 탭은 자기 요청 줄(#rcReqBar, composition_pop_reach.js 2026-12-18)
function msBarShow(){ $('#cmpReqBar').toggle(MS.tab === 'plant' || (MS.tab === 'master' && (msOpen() || AP.status !== 'NONE'))); $('#rcReqBar').toggle(MS.tab === 'reach'); }

// ── 탭 — Master / Plant / EU REACH (S-NPI 상세 fnSetLeftMenu 와 같이: 메뉴 · 카드가 0.1초 간격으로 차례로 들어옴) ──
//   EU REACH 탭은 Basic Data 카드 없이 — 품목 요약은 Source CBOM 카드 위에 (2026-12-18)
var MS_TAB = {master:['#cmpMenuMaster', '#cmpTabMaster'], plant:['#cmpMenuPlant', '#cmpTabPlant'], reach:['#cmpMenuReach', '#cmpTabReach']};
function msTab(t, anim){
  var m = t === 'master', r = t === 'reach', $ul = $(MS_TAB[t][0]), $cards = (r ? $() : $('#pjContCard_1')).add(MS_TAB[t][1]+' > .cardBox');
  $('#pjContCard_1').toggle(!r);
  if(m && MS.ping){ MS.ping = false; $('#cmpTab a[href="#cmpTabMaster"]').removeClass('cmpPing'); }
  $('.jsSdsMenu').parent().toggle(m);
  $('#refBomBtn').parent().toggle(t === 'plant');   // Standard BOM 은 Plant Composition 에서만 (hoo 2026-12-16)
  MS.tab = t; msBarShow();   // SDS Request 는 Master(Compliance Item) 쪽에서만 (hoo 2026-12-15)
  $('.menuUl').not($ul).hide();
  $ul.find('.menu-item').removeClass('active').first().addClass('active');
  if(r && typeof rcRender === 'function') rcRender();   // EU REACH 탭 — 숨은 동안 안 그렸으니 들어올 때 최신으로
  if(typeof rcHdrSync === 'function') rcHdrSync();   // 왼쪽 아래 Save · 제목 옆 칩 — 탭마다 규칙이 다름
  if(!anim){ $ul.show(); if(m) setTimeout(msStick, 50); return; }
  $(window).scrollTop(0);
  var $items = $ul.find('.menu-item').removeClass('animate__fadeInLeft').attr('style', 'display: none !important');
  $cards = $cards.filter(function(){ return !$('.menu-item[data-target="'+this.id+'"]').hasClass('menuNa'); });   // 새 조성에서 N/A 인 카드는 그대로 숨김
  $cards.removeClass('animate__fadeInLeft').hide();
  $ul.show();
  $items.each(function(i, o){ setTimeout(function(){ $(o).css('display', '').addClass('animate__fadeInLeft'); }, i * 100); });
  $cards.each(function(i, o){ setTimeout(function(){ $(o).show().addClass('animate__fadeInLeft'); }, i * 100); });
  setTimeout(m ? msStick : r ? $.noop : (typeof itStick === 'function' ? itStick : $.noop), $cards.length * 100 + 50);   // 숨어 있던 표는 높이가 0 — 보인 뒤 다시 잼
}

$(function(){
  // Master 이력 · 처음 샘플 알림 — 승인된 LV01-003 Rev.03 (Item v1 → v3) 은 아직 검토 전 · LV01-001 Rev.04 는 Master v3 에서 검토됨
  if(typeof CMP_ACTIVE !== 'undefined' && CMP_ACTIVE){ MS.rev = []; MS.ap.last = apLine().map(function(r){ r.date = '-'; r.st = ''; return r; }); }
  else if(IT.m.cur && !IT.direct){
    var ks = IT.m.cur.keys, v1 = {}, v3 = {}; ks.forEach(function(k){ v1[k] = 1; v3[k] = k === 'LV01' ? 4 : 1; });
    MS.ver = [{ver:1, at:'2025-11-12', from:v1, prev:0, ur:'Master Rev.01'}, {ver:2, at:'2026-03-12', from:v1, prev:1, ur:'Master Rev.02'}, {ver:3, at:'2026-04-30', from:v3, prev:2, ur:'Master Rev.03'}];
    IT.m.cur.der = msCopy(IT.m.cur.rows, 'WORST_CASE'); IT.m.cur.rows = msCopy(IT.m.cur.rows, 'WORST_CASE');
    [['LV01_003', 1, 3, 3, '2026-05-12', 'NEW'], ['LV01', 1, 4, 4, '2026-04-28', 'REVIEWED']].forEach(function(a){
      var c = bwCtx(a[0]); if(!c) return;
      MS.ntf.push({key:a[0], plant:c.plant, cb:cmpCbLbl(a[0]), item:itId(a[0]), from:a[1], to:a[2], rev:a[3], at:a[4], st:a[5], by:3});
    });
  }
  MS.upd = null;   // 위에서 고친 현재 버전으로 다시 — 고치는 쪽(Update)은 늘 현재 버전 값에서 시작
  // 탭 — Master 가 첫 번째, 처음 열면 Plant (hoo 2026-12-15)
  if(/^#cmpTab/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);   // 새로고침해도 처음은 Plant
  var $tab = $('#cmpTab');
  var quiet = false;   // 코드로 탭을 고를 땐(?card=) 애니메이션 없이 — 카드로 스크롤할 위치가 바로 잡히게
  $tab.tabs({onShow:function(el){ msTab(el && el.id === 'cmpTabMaster' ? 'master' : el && el.id === 'cmpTabReach' ? 'reach' : 'plant', !quiet); }});
  msTab('plant');
  // 리스트 · 링크에서 Master 쪽 카드로 들어오면(?card=) Master 탭으로
  var card = new URLSearchParams(location.search).get('card');
  if(card && $('#cmpTabMaster #'+card).length && !msTabOff()){   // Master 탭이 막힌 경우(신규 · Direct Item)엔 그대로 Plant
    var ti = M.Tabs.getInstance($tab[0]); quiet = true; if(ti) ti.select('cmpTabMaster'); quiet = false; msTab('master'); }
  else if(card && $('#cmpTabReach #'+card).length){ var tr = M.Tabs.getInstance($tab[0]); quiet = true; if(tr) tr.select('cmpTabReach'); quiet = false; msTab('reach'); }
  bwRender();
  $(window).on('resize', msStick);
  $('#msBar').on('click', '.jsMsWorst', msUseWorst);
  $('#msBar').on('click', '.jsMsNorm', msNormOpen);
  $('#msBar').on('click', '.jsMsRule', function(){ nrOpen(); });
  $('#msView').on('change', '.jsMsView', function(){ MS.view = $(this).val(); cmpAnimTable('#msMx', msRender); });
  $('#msApBar').on('click', '.jsMsAct', function(){ msApAct($(this).data('act')); });
  // Final Lower · Upper 는 지금처럼 고침. Final Conc 는 Tech Override 일 때만 (입력칸이 없어도 여기서 한 번 더 막음)
  $('#msMx').on('change', '.jsMsNum', function(){ var s = String($(this).data('k')), f = $(this).data('f'), raw = $(this).val().replace(/[^0-9.]/g, '');
    if(f === 'conc' && MS.upd[s].basis !== 'TECHNOLOGY_OVERRIDE'){ msTouch(); return; }
    MS.upd[s][f] = raw === '' ? null : itR(parseFloat(raw)); msTouch(); });
  $('#msMx').on('change', '.jsMsBasis', function(){
    // Worst-case = 도출값으로 되돌리고 잠금 · Plant = 공장을 고를 때 그 값으로(고르기 전엔 Final Conc 비움) · Tech Override = 지금 값에서 시작해 직접 입력
    var s = String($(this).data('k')), r = MS.upd[s], d = msRec().rows[s]; r.basis = $(this).val(); r.ref = ''; delete r.refVer;
    if(r.basis === 'WORST_CASE'){ if(d){ r.lower = d.lower; r.upper = d.upper; r.conc = d.conc; r.from = d.from; } else { r.lower = null; r.upper = null; r.conc = null; r.from = ''; } }   // 도출에 없는 성분은 비워 검사에서 걸리게
    if(r.basis === 'PLANT') r.conc = null;
    msTouch();
    var $i = $('#msMx').find('.jsMsPlant, .jsMsRef').filter(function(){ return String($(this).data('k')) === s; });
    if(r.basis === 'PLANT') cmpQsGo($i); else $i.focus();   // 고르자마자 플랜트 목록 · 사유 칸으로
  });
  $('#msMx').on('change', '.jsMsPlant', function(){ var r = MS.upd[String($(this).data('k'))]; $(this).val(r.ref ? msShortId(r.ref) : ''); });   // 목록에서 안 고르고 친 글자는 안 남김
  $('#msMx').on('change', '.jsMsRef', function(){ MS.upd[String($(this).data('k'))].ref = $.trim($(this).val()); msTouch(); });
  $('#msMx').on('click', '.jsMsDel', function(){ delete MS.upd[String($(this).closest('tr').data('k'))]; msTouch(); });
  $('#msNtfBody').on('click', '.jsMsNoImp', function(){ var x = MS.ntf[+$(this).data('i')]; x.st = 'NO_IMPACT'; x.noBy = 'R. Wijnands'; x.noAt = bwNow().slice(0, 10); tlToast({html:x.item+' v'+x.to+' — No Impact on the Master', type:'info'}); bwRender(); });
});

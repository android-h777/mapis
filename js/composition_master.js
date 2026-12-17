/* 공용 마스터 — Composition 상세 팝업 · Reaction Template Master 가 같이 씀 (canonical identity 는 여기서 검색해 고르기만, 자유 입력 없음) */
// 성분 마스터 (Substance Master) — 예외 성분은 여기서 골라서만 추가. id = Canonical ID(SU No.)
var CMP_SUBM = [
  {id:'SU-005786', name:'Octamethylcyclotetrasiloxane (D4)',        cas:'556-67-2',    ec:'209-136-7', haz:'Y'},
  {id:'SU-00D5',   name:'Decamethylcyclopentasiloxane (D5)',        cas:'541-02-6',    ec:'208-764-9', haz:'N'},
  {id:'SU-00D6',   name:'Dodecamethylcyclohexasiloxane (D6)',       cas:'540-97-6',    ec:'208-762-8', haz:'N'},
  {id:'SU-070131', name:'Hydroxyl-terminated polydimethylsiloxane', cas:'70131-67-8',  ec:'274-408-4', haz:'N'},
  {id:'SU-063148', name:'Polydimethylsiloxane',                     cas:'63148-62-9',  ec:'613-156-5', haz:'N'},
  {id:'SU-009006', name:'Polydimethylsiloxane, silanol',            cas:'9006-65-9',   ec:'232-910-4', haz:'N'},
  {id:'SU-009016', name:'Polydimethylsiloxane (siloxane additive SA-2)', cas:'9016-00-6',   ec:'618-331-6', haz:'N'},
  {id:'SU-000107', name:'Hexamethyldisiloxane (MM)',                cas:'107-46-0',    ec:'203-492-7', haz:'Y'},
  {id:'SU-001310', name:'Potassium hydroxide',                      cas:'1310-58-3',   ec:'215-181-3', haz:'Y'},
  {id:'SU-112945', name:'Silicon dioxide (fumed silica)',           cas:'112945-52-5', ec:'231-545-4', haz:'N'},
  {id:'SU-007732', name:'Water',                                    cas:'7732-18-5',   ec:'231-791-2', haz:'N'},
  {id:'SU-000067', name:'Methanol',                                 cas:'67-56-1',     ec:'200-659-6', haz:'Y'}
];
// Hazardous (Y | N) — Standard Normalization 의 위험 고정(A)에 씀. 마스터에 없거나 값이 없으면 'U'(Unknown) → 100 % 초과 시 자동 계산 막음
function cmpHaz(cas){ var x = CMP_SUBM.find(function(s){ return s.cas === cas; }); return x && (x.haz === 'Y' || x.haz === 'N') ? x.haz : 'U'; }
var CMP_SUBREQ = [];   // Request New Substance 로 낸 요청 — Compliance / HazCom 검토 전이라 아직 고를 수 없음
function cmpSubFind(q){
  q = $.trim(q || '').toLowerCase(); if(!q) return [];
  return CMP_SUBM.filter(function(s){ return (s.name+' '+s.cas+' '+s.ec+' '+s.id).toLowerCase().indexOf(q) > -1; });
}

// ── 표 안 퀵서치 — mapis 공통 추가 방식 (hoo 2026-12-17): Add 를 누르면 표에 빈 줄이 생기고, 그 줄에서 퀵서치로 불러옴
//   jQuery UI autocomplete + .cmpSubMenu 스킨 (TechLib 결재자 피커와 같은 부품). 칸에 들어가기만 해도 전체 목록이 뜸
//   o = {src:function(q, raw){ return [{label, html, x}] — x 없으면 고를 수 없는 안내 줄 }, pick:function(x){}}
function cmpQs(el, o){
  var $i = $(el); if(!$i.length || $i.data('ui-autocomplete')) return $i;
  $i.autocomplete({minLength:0, delay:0, appendTo:'body',
    source:function(req, res){ var raw = $.trim(req.term || ''); res(o.src(raw.toLowerCase(), raw)); },
    focus:function(e){ e.preventDefault(); },
    select:function(e, ui){ e.preventDefault(); if(ui.item.x) o.pick(ui.item.x); else if(ui.item.req != null && typeof nsOpen === 'function') nsOpen(ui.item.req); }
  }).on('focus', function(){ $(this).autocomplete('search', this.value); });
  $i.autocomplete('widget').addClass('cmpSubMenu');
  $i.data('ui-autocomplete')._renderItem = function(ul, it){ return $('<li'+(it.x || it.req != null ? '' : ' class="ui-state-disabled"')+'>').append('<a>'+it.html+'</a>').appendTo(ul); };
  return $i;
}
// 빈 줄의 퀵서치 칸으로 들어가 목록을 바로 펼침 (포커스 이벤트가 안 오는 경우도 있어 직접 search)
function cmpQsGo(sel){ var $i = $(sel); if(!$i.length || $i.prop('disabled')) return; $i.focus(); if($i.data('ui-autocomplete')) $i.autocomplete('search', $i.val()); }
// 성분 마스터 퀵서치 목록 — skip(x) 가 true 면 뺌(이미 들어간 성분)
//   마스터에 없으면 맨 아래 Request New Substance(수정 요청 13장 · 상세 팝업에서만) · 요청해 둔 성분은 검토 전이라 고를 수 없는 줄
function cmpSubQs(skip){
  return function(q, raw){
    var l = CMP_SUBM.filter(function(x){ return !(skip && skip(x)) && (!q || (x.name+' '+x.cas+' '+x.ec+' '+x.id).toLowerCase().indexOf(q) > -1); })
      .map(function(x){ return {label:x.name, html:x.name+'<span class="cmpQsSub">'+x.cas+' · '+x.id+'</span>', x:x}; });
    var esc = function(t){ return $('<i>').text(t || '').html(); };
    var pend = q ? CMP_SUBREQ.filter(function(r){ return (r.name+' '+r.cas+' '+r.ec).toLowerCase().indexOf(q) > -1; })
      .map(function(r){ return {label:'', html:esc(r.name)+'<span class="cmpQsSub">'+r.id+' · Requested — pending Compliance / HazCom review</span>'}; }) : [];
    if(!l.length && !pend.length) l.push({label:'', html:'No matching Substance'});
    if(q && !l.some(function(i){ return i.x; }) && !pend.length && typeof nsOpen === 'function') pend.push({label:'', html:'Request New Substance<span class="cmpQsSub">'+esc(raw)+'</span>', req:raw});
    return l.concat(pend);
  };
}
// 퀵서치 줄 입력 칸 · 취소 버튼 (Add 로 생긴 빈 줄)
function cmpQsIn(id, ph, dis){ return '<div class="aniInput"><input type="text" class="browser-default" id="'+id+'" placeholder="'+ph+'" autocomplete="off"'+(dis ? ' disabled' : '')+'><span class="focus-border"></span></div>'; }
function cmpQsDel(cls){ return '<a href="javascript:;" class="'+cls+'" data-tip="Cancel"><i class="material-symbols-outlined tiny">close</i></a>'; }

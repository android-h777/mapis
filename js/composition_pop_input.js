// ── Input & Transformation · ① Input Composition (참조 v265 pane-INA — secaBuild / renderSecA) ──
//   Input 성분 = BOM Workspace 의 CBOM 원료 줄 × 원료별 성분 구성(SUBSTANCE_BY_LEAF).
//   기본 Behavior 는 CBOM Ingredient Type 으로 정해짐(resolveInputBehavior). Reagent / Separates 는 Technology 확인 필요.
//   Display Selection = Plants × States(Current 읽기 전용 · Update 편집). Update 는 편집 플랜트 하나만, 소스 = 그 플랜트 Working Draft CBOM(있으면) 또는 Active CBOM.
//   Current = 그 플랜트 Active CBOM + 이미 확정된(persisted) 판단. (참조의 공장 배수 데모 대신 플랜트별 자기 CBOM 으로 — 가이드 41장)

// 원료(CBOM 줄)별 성분 구성 — 참조 SUBSTANCE_BY_LEAF. rr = 반응 역할(REACTANT / CATALYST), frac = 비율, uf = 상한 비율
var IN_SUBS = {
  '005786':  [{name:'Octamethylcyclotetrasiloxane (D4)', cas:'556-67-2', ec:'209-136-7', rr:'REACTANT', frac:0.94, uf:0.97, svhc:true},
              {name:'Decamethylcyclopentasiloxane (D5, cyclic impurity)', cas:'541-02-6', ec:'208-764-9', rr:'', frac:0.05, uf:0.08, svhc:true},
              {name:'Hydroxyl-terminated polydimethylsiloxane', cas:'70131-67-8', ec:'274-408-4', rr:'', frac:0.01, uf:0.02, svhc:false}],
  '079840':  [{name:'Potassium hydroxide (catalyst)', cas:'1310-58-3', ec:'215-181-3', rr:'CATALYST', frac:1.0, svhc:false}],
  'SUB-D5':  [{name:'Decamethylcyclopentasiloxane (D5)', cas:'541-02-6', ec:'208-764-9', rr:'REACTANT', frac:1.0, svhc:true}],
  '091650':  [{name:'Polydimethylsiloxane, silanol (Y-10980 additive)', cas:'9006-65-9', ec:'232-910-4', rr:'', frac:1.0, svhc:false}],
  'ADD-SA2': [{name:'Polydimethylsiloxane (siloxane additive SA-2)', cas:'9016-00-6', ec:'618-331-6', rr:'', frac:1.0, svhc:false}],
  '006532':  [{name:'Silopren S-10 (process fluid)', cas:'—', ec:'—', rr:'', frac:1.0, svhc:false}],
  '005816':  [{name:'MGT 1928 process aid (siloxane)', cas:'—', ec:'—', rr:'', frac:1.0, svhc:false}],
  '079974':  [{name:'Viscasil 60M (polydimethylsiloxane)', cas:'63148-62-9', ec:'613-156-5', rr:'', frac:1.0, svhc:false}]
};
// Applied Reaction (참조 APPLIED_REACTION · REACT_LINES) — 템플릿은 참고 지식, 이 조성의 반응 정의는 Applied Reaction
var IN_AR = {
  tpl:'ROP-001 · Standard Anionic Ring-Opening Polymerization · Ver. 1', type:'Ring-opening polymerization', conv:97,
  formula:'[(CH₃)₂SiO]₄ (D4) + (CH₃)₃SiO–Si(CH₃)₃ (end-blocker) → –[Si(CH₃)₂O]ₙ– (PDMS 60K) + residual cyclics (D4/D5)',
  catalyst:'KOH', catalystDesc:'KOH · potassium silanolate (Type D — neutralized)', temp:'140 – 160 °C', time:'4 – 6 h',
  lines:[{cas:'556-67-2', sub:'Octamethylcyclotetrasiloxane (D4)', role:'REACTANT'},
         {cas:'541-02-6', sub:'Decamethylcyclopentasiloxane (D5)', role:'REACTANT'},
         {cas:'1310-58-3', sub:'Potassium hydroxide (catalyst)', role:'CATALYST'}],
  products:[{sub:'Polydimethylsiloxane (PDMS 60K)', cas:'63148-62-9', role:'PRODUCT', yield:97},
            {sub:'Residual cyclics (D4/D5)', cas:'541-02-6', role:'BYPRODUCT', yield:3}]
};
var IN_CONV = IN_AR.conv;   // 기본 전환율 — Reacts 의 기대 잔류 = 100 − 97 = 3%
var IN_BEHS = ['Remains', 'Reacts', 'Removed', 'Excluded'];

// Ingredient Type → 허용 Behavior (참조 inAllowedBeh)
function inAllowed(t){
  if(t === 'Blend') return ['Remains'];
  if(t === 'Process Aid' || t === 'Clean-up' || t === 'Filter Aid') return ['Excluded'];
  if(t === 'Reagent') return ['Reacts', 'Remains', 'Removed'];
  if(t === 'Separates' || t === 'Other') return ['Remains', 'Removed'];
  return IN_BEHS;
}
// Ingredient Type → 기본 Behavior (참조 resolveInputBehavior). level: LOCKED(자동) · REQUIRED(Technology 확인) · SKIP(Input 제외)
function inResolve(t, s){
  if(t === 'Alt Ingredient' || t === 'Recycle') return {level:'SKIP'};
  if(t === 'Blend') return {beh:'Remains', res:100, level:'LOCKED'};
  if(t === 'Process Aid' || t === 'Clean-up' || t === 'Filter Aid') return {beh:'Excluded', res:0, level:'LOCKED'};
  if(t === 'Reagent')   return {beh:'', res:null, level:'REQUIRED', sug:s.rr === 'REACTANT' ? 'Reacts' : ''};
  if(t === 'Separates') return {beh:'', res:null, level:'REQUIRED', sug:s.rr === 'CATALYST' ? 'Removed' : ''};
  return {beh:'', res:null, level:'REQUIRED', sug:''};
}
// 이미 확정된(persisted) 판단 — Current 기준. Reagent: 반응물이면 Reacts(잔류 3), 아니면 Remains / Separates: 촉매면 Removed(0), 아니면 Remains
function inPersisted(t, s){
  var r = inResolve(t, s);
  if(r.level !== 'REQUIRED') return r;
  if(t === 'Reagent' && s.rr === 'REACTANT') return {beh:'Reacts', res:+(100 - IN_CONV).toFixed(1)};
  if(t === 'Separates' && s.rr === 'CATALYST') return {beh:'Removed', res:0};
  return {beh:'Remains', res:100};
}
function inResFor(beh){ return beh === 'Remains' ? 100 : (beh === 'Excluded' ? 0 : (beh === 'Reacts' ? +(100 - IN_CONV).toFixed(1) : null)); }

// 상태
var IN = {
  active: 'LV01',                                  // Update 편집 플랜트 = 요청의 대상 플랜트(bwTarget) — 다른 플랜트는 보기만
  show: {LV01:true, WTFD:false, TG01:false},       // Display Selection — Plants
  states: {cur:true, upd:true},                    // Display Selection — States
  dec: {},                                         // Technology 판단 덮어쓰기 [plant][key] = {beh, res}
  rx: {},                                          // 반응 조건을 바꾼 플랜트 [plant] = true (Commit 때 지움)
  committed: {},                                   // Commit 된 Current 스냅샷 [plant] = rows (이후 다시 계산하지 않음 — 가이드 19장)
  man: {}                                          // 수동 성분 예외 [plant] = [{code, name, cas, ec, conc, beh, res, reason}]
};
function inKey(code, s){ return code + '|' + s.name; }
function inNum(v){ return v == null || v === '' ? '' : (+(+v).toFixed(2)).toFixed(2); }

// 플랜트의 CBOM 줄 — mode 'cur' = Active, 'upd' = Working Draft(있으면) 또는 Active
function inSource(plant, mode){
  var d = mode === 'upd' && BW_DRAFT[plant], c = bwCtx(plant);
  return {draft:!!d, cbom:c.cbom, ver:d ? d.ver : c.ver,
          line:function(ing){ var x = d ? d.lines[ing.cid] : ing.cb[plant]; return x && x.val != null ? x : null; }};
}
// 성분 행 만들기 (참조 secaBuild) — Current 는 확정 판단, Update 는 이전 판단을 이어받고(유형이 같을 때) 없으면 확인 필요
function inRows(plant, mode){
  if(mode === 'cur' && IN.committed[plant]) return JSON.parse(JSON.stringify(IN.committed[plant]));
  var src = inSource(plant, mode), cur = mode === 'upd' ? inRows(plant, 'cur') : null, curMap = {};
  if(cur) cur.forEach(function(r){ curMap[r.key] = r; });
  var rows = [];
  BW_ING.forEach(function(ing){
    var l = src.line(ing); if(!l) return;
    var t = l.type, subs = IN_SUBS[ing.cid] || [{name:'(substance mapping pending)', cas:'—', ec:'—', rr:'', frac:1.0, svhc:false}];
    subs.forEach(function(s){
      var rv = inResolve(t, s); if(rv.level === 'SKIP') return;
      var key = inKey(ing.cid, s);
      var row = {key:key, code:ing.cid, mat:ing.name, sub:s.name, cas:s.cas, ec:s.ec, rr:s.rr, svhc:s.svhc, itype:t, level:rv.level, sug:rv.sug || '',
                 conc:+(l.val * s.frac).toFixed(2), upper:+(l.val * (s.uf != null ? s.uf : s.frac)).toFixed(2)};
      if(mode === 'cur'){ var p = inPersisted(t, s); row.beh = p.beh; row.res = p.res; }
      else if(rv.level === 'LOCKED'){ row.beh = rv.beh; row.res = rv.res; }
      else {
        var c = curMap[key];
        if(c && c.itype === t){ row.beh = c.beh; row.res = c.res; }          // 이전 판단 이어받기
        else { row.beh = ''; row.res = null; row.typeChg = !!c; row.prevBeh = c ? c.beh : ''; }
        var o = (IN.dec[plant] || {})[key];
        if(o){ row.ov = o.beh !== row.beh || String(o.res) !== String(row.res); row.beh = o.beh; row.res = o.res; }
      }
      row.ct = s.svhc ? 'Impurity' : (row.beh === 'Reacts' ? 'Active Component' : 'Constituent');
      rows.push(row);
    });
  });
  if(mode === 'upd') (IN.man[plant] || []).forEach(function(m, i){
    rows.push({key:'MAN|'+i, code:m.code, mat:(bwIng(m.code) || {}).name || m.code, sub:m.name, cas:m.cas || '—', ec:m.ec || '—', svhc:false, itype:'', level:'MANUAL', manual:i,
               conc:m.conc, upper:m.conc, beh:m.beh, res:m.res, reason:m.reason, ct:'Constituent'});
  });
  return rows;
}
function inTotal(rows, f){ return rows.reduce(function(a, r){ return a + (r.beh === 'Excluded' || r[f] == null || r[f] === '' ? 0 : +r[f]); }, 0); }

// ── Display Selection ──
function inRenderSel(){
  // 편집 플랜트 = 맨 앞 주황 칩 하나(늘 보이니 체크박스 없음 · 표 머리 Edit 칩 · 편집 칸 바탕과 같은 색), 나머지 = 비교로 켜고 끄는 체크
  var plants = '<span class="roundBox bdOrange inTgt mr20" data-tip="Editing plant — the plant of this Update Request"><i class="material-symbols-outlined">check</i>'+IN.active+'</span>'
    + BW_CTX.filter(function(c){ return c.key !== IN.active; }).map(function(c){
        return '<label class="mr20"><input type="checkbox" class="filled-in jsInPlant" data-p="'+c.key+'"'+(IN.show[c.key] ? ' checked' : '')+'/><span>'+c.key+'</span></label>';
      }).join('');
  var states = '<label class="mr20"><input type="checkbox" class="filled-in jsInState" data-s="cur"'+(IN.states.cur ? ' checked' : '')+'/><span>Current (read-only)</span></label>'
             + '<label><input type="checkbox" class="filled-in jsInState" data-s="upd"'+(IN.states.upd ? ' checked' : '')+'/><span>Update (editable)</span></label>';
  // 한 줄 — 플랜트 | 상태, 라벨 없이 왼쪽 정렬 (hoo)
  $('#inSel').html(plants+'<span class="inSelDiv"></span>'+states);
}

// ── 넓은 표 ──
function inRenderMx(){
  var plants = BW_CTX.map(function(c){ return c.key; }).filter(function(p){ return p === IN.active || IN.show[p]; });
  var sc = IN.states.cur, su = IN.states.upd;
  function nOf(p){ return (sc ? 4 : 0) + (su && p === IN.active ? 4 : 0); }   // 플랜트별 열 수 — Update 는 대상 플랜트만
  plants = plants.filter(function(p){ return nOf(p) > 0; });
  var $t = $('#inMx');
  if(!plants.length){ $t.find('thead').html(''); $t.find('tbody').html('<tr><td class="ac grey-text">Select a State in Display Selection</td></tr>'); return; }
  var act = inRows(IN.active, 'upd'), byPlant = {};
  plants.forEach(function(p){ byPlant[p] = {cur:inRows(p, 'cur'), upd:p === IN.active ? act : null}; });
  // 행 순서 = 편집 플랜트 Update 기준 + 다른 플랜트에만 있는 성분 뒤에
  var order = [], meta = {};
  function add(r){ if(!meta[r.key]){ meta[r.key] = r; order.push(r.key); } }
  act.forEach(add); plants.forEach(function(p){ byPlant[p].cur.forEach(add); });

  var h1 = '<tr><th class="al nowrap" rowspan="2">Ingredient</th><th class="al nowrap" rowspan="2">Substance / CAS / EC</th><th class="al nowrap" rowspan="2">CT</th>'
         + plants.map(function(p){
             var edit = p === IN.active;
             return '<th class="ac nowrap inGs" colspan="'+nOf(p)+'"><div class="fLine vCenter hCenter">'+p+(edit ? cmpEditChip(inLocked()) : '')+'</div></th>';
           }).join('') + '</tr>';
  var h2 = '<tr>' + plants.map(function(p){
    var edit = p === IN.active, h = '';
    if(sc) h += '<th class="al nowrap inGs">Cur Beh</th><th class="ar nowrap">Res</th><th class="ar nowrap">Conc</th><th class="ar nowrap">Upper</th>';
    if(su && edit) h += '<th class="al nowrap inEditHead'+(sc ? '' : ' inGs')+'">Upd Beh</th><th class="ar nowrap inEditHead">Res</th>'
              + '<th class="ar nowrap inEditHead" data-tip="Composition BOM amount × source material composition">Input %</th><th class="ar nowrap inEditHead">Upper</th>';
    return h;
  }).join('') + '</tr>';
  $t.find('thead').html(h1 + h2);

  function find(rows, key){ return rows ? rows.find(function(r){ return r.key === key; }) : null; }
  // 같은 원료가 이어지는 행은 원료 칸을 합침(rowspan). 원료 이름 클릭 = Raw Material Hub 상세 팝업(.matLink)
  var span = {};
  order.forEach(function(key, i){
    var code = meta[key].code;
    if(i && meta[order[i - 1]].code === code) return;
    var n = 1; while(order[i + n] && meta[order[i + n]].code === code) n++;
    span[key] = n;
  });
  var body = order.map(function(key){
    var m = meta[key];
    var tr = '<tr data-key="'+bwEsc2(key)+'">'
           + (span[key] ? '<td class="al inName inIng"'+(span[key] > 1 ? ' rowspan="'+span[key]+'"' : '')+'><span class="fontM matLink" data-tip="Open in Raw Material Hub" data-tip-pos="bottom">'+m.mat+'</span><div class="font13 grey-text">'+m.code+'</div></td>' : '')
           + '<td class="al inName">'+inSubLink(m.sub, m.code)+inExTag(m)+'<div class="font13 grey-text">'+m.cas+' · '+m.ec+'</div></td>'
           + '<td class="al nowrap">'+m.ct+'</td>';
    plants.forEach(function(p){
      var c = find(byPlant[p].cur, key);
      if(sc) tr += c ? '<td class="al nowrap inGs inCur">'+(c.beh || '—')+'</td><td class="ar inCur">'+inNum(c.res)+'</td><td class="ar inCur">'+inNum(c.conc)+'</td><td class="ar inCur">'+inNum(c.upper)+'</td>'
                     : '<td class="al inGs inCur grey-text" colspan="4">—</td>';
      if(!su || p !== IN.active) return;
      var u = find(byPlant[p].upd, key);
      if(u) u.chg = inChg(u, c);
      function bl(f){ return u.chg[f] ? ' blue-text fontM' : ''; }
      if(u && inLocked()){ tr += '<td class="al'+(sc ? '' : ' inGs')+bl('beh')+'">'+(u.beh || '—')+'</td><td class="ar'+bl('res')+'">'+inNum(u.res)+'</td><td class="ar'+bl('conc')+'">'+inNum(u.conc)+'</td><td class="ar'+bl('upper')+'">'+inNum(u.upper)+'</td>'; return; }
      if(!u){ tr += '<td class="al inEditCell'+(sc ? '' : ' inGs')+' grey-text" colspan="4">— not in source</td>'; return; }
      tr += '<td class="al inEditCell'+(sc ? '' : ' inGs')+'">'+inBehCell(u)+'</td><td class="ar nowrap inEditCell">'+inResCell(u)+'</td>'
          + '<td class="ar inEditCell'+(u.level === 'MANUAL' ? '' : bl('conc'))+'">'+(u.level === 'MANUAL' ? '<div class="aniInput inNumIn"><input type="text" class="browser-default ar jsInConc blue-text" value="'+inNum(u.conc)+'"><span class="focus-border"></span></div>' : inNum(u.conc))+'</td>'
          + '<td class="ar inEditCell'+bl('upper')+'">'+inNum(u.upper)+(u.level === 'MANUAL' ? '<a href="javascript:;" class="jsInManDel ml5" data-tip="Remove substance exception"><i class="material-symbols-outlined tiny">close</i></a>' : '')+'</td>';
    });
    return tr + '</tr>';
  }).join('');
  // TOTAL (Excluded 는 빼고 — 참조 secaTotal)
  body += '<tr class="fontB inTot"><td class="al fontB" colspan="3" data-tip="Excluded substances are not counted">TOTAL</td>' + plants.map(function(p){
    var h = '', c = byPlant[p].cur;
    if(sc) h += '<td class="inGs"></td><td></td><td class="ar fontB">'+inTotal(c, 'conc').toFixed(2)+'</td><td class="ar fontB">'+inTotal(c, 'upper').toFixed(2)+'</td>';
    if(su && p === IN.active) h += '<td class="inEditCell'+(sc ? '' : ' inGs')+'"></td><td class="inEditCell"></td><td class="ar fontB inEditCell">'+inTotal(act, 'conc').toFixed(2)+'</td><td class="ar fontB inEditCell">'+inTotal(act, 'upper').toFixed(2)+'</td>';
    return h;
  }).join('') + '</tr>';
  $t.find('tbody').html(body);
  inStick();
}
function bwEsc2(t){ return String(t).replace(/"/g, '&quot;'); }

// Update Behavior 칸 — 자동(잠김) / 선택(허용 목록) + 비었으면 추천 안내
// Update 값 중 Current 와 다른 것 — 없던 성분(새로 생김 · 수동 예외)은 전부
function inChg(u, c){
  function n(v){ return v == null || v === '' ? '' : String(+v); }
  return {beh:!c || c.beh !== u.beh, res:!c || n(c.res) !== n(u.res), conc:!c || n(c.conc) !== n(u.conc), upper:!c || n(c.upper) !== n(u.upper)};
}
function inBehCell(u){
  var ch = u.chg || {};
  if(u.level === 'LOCKED') return '<span'+(ch.beh ? ' class="blue-text fontM"' : '')+'>'+u.beh+'</span> <span class="font13 grey-text">(auto)</span>';
  var opts = u.level === 'MANUAL' ? IN_BEHS : inAllowed(u.itype), blank = !u.beh;
  var note = '';
  if(blank && u.typeChg) note = '<div class="font13 orange-text mt5">Ingredient Type changed'+(u.prevBeh ? ' · previous: '+u.prevBeh : '')+'</div>';
  else if(blank && u.sug) note = '<div class="font13 orange-text mt5">Suggested: '+u.sug+(u.rr ? ' ('+u.rr+')' : '')+'</div>';
  else if(blank) note = '<div class="font13 orange-text mt5">Review required</div>';
  return '<select class="browser-default ht25 jsInBeh'+(blank ? ' inNeed' : '')+(ch.beh ? ' blue-text' : '')+'">'+(blank ? '<option value="" selected>— Select —</option>' : '')
       + opts.map(function(b){ return '<option'+(b === u.beh ? ' selected' : '')+'>'+b+'</option>'; }).join('')+'</select>'+note;
}
// Update Residual 칸 — Remains 100 / Excluded 0 잠김, Reacts · Removed 입력 (Reacts 는 전환율 기준 기대값 안내)
function inResCell(u){
  if(!u.beh) return '';
  var ch = u.chg || {};
  if(u.beh === 'Remains' || u.beh === 'Excluded') return '<span'+(ch.res ? ' class="blue-text fontM"' : '')+'>'+(u.beh === 'Remains' ? 100 : 0)+'</span> <span class="font13 grey-text">(locked)</span>';
  var hint = u.beh === 'Reacts' ? '<div class="font13 grey-text nowrap" data-tip="Expected residual from the Applied Reaction conversion ('+IN_CONV+'%)">exp ~'+(+(100 - IN_CONV).toFixed(1))+'%</div>' : '';
  return '<div class="aniInput inNumIn"><input type="text" class="browser-default ar jsInRes'+(u.res == null || u.res === '' ? ' inNeed' : '')+(ch.res ? ' blue-text' : '')+'" value="'+(u.res == null ? '' : u.res)+'" placeholder="0–100"><span class="focus-border"></span></div>'+hint;
}

// 앞 세 열 고정 (BOM Workspace 와 같은 방식)
function inStick(){
  var $t = $('#inMx'), heads = $t.find('thead tr:first th').slice(0, 3), lefts = [0];
  if(heads.length < 3) return;
  var r1 = $t.find('thead tr:first')[0]; $t.find('thead tr:eq(1) th').css('top', r1 ? r1.getBoundingClientRect().height + 'px' : 0);
  heads.each(function(i){ if(i < 2) lefts.push(lefts[i] + this.getBoundingClientRect().width); });
  function stick($c){ $c.each(function(i){ $(this).addClass('inStick' + (i === 2 ? ' inStickEnd' : '')).css('left', lefts[i] + 'px'); }); }
  stick(heads);
  $t.find('tbody tr').each(function(){
    var $td = $(this).children('td'), $f = $td.first();
    if($f.attr('colspan') === '3'){ $f.addClass('inStick inStickEnd').css('left', '0px'); return; }
    if($f.hasClass('inIng') || $(this).hasClass('inTot')) stick($td.slice(0, 3));
    else $td.slice(0, 2).each(function(i){ $(this).addClass('inStick' + (i === 1 ? ' inStickEnd' : '')).css('left', lefts[i + 1] + 'px'); });
  });
}

// ── Add Substance Exception (참조 openSecaEx / secaExSave) — 기존 원료 아래 성분 추가, 사유 필수 ──
function inExOpen(){
  var src = inSource(IN.active, 'upd');
  $('#inExMat').html(BW_ING.filter(function(ing){ return src.line(ing); }).map(function(ing){ return '<option value="'+ing.cid+'">'+ing.cid+' · '+ing.name+'</option>'; }).join(''));
  $('#inExSub, #inExCas, #inExEc, #inExConc, #inExReason').val(''); $('#inExBeh').val('Remains');
  $('#inExPlant').text('· '+IN.active);   // 앞 간격은 ml5 하나만
  $('#inExModal').modal('open');
}
function inExSave(){
  // 참조 secaExSave — 성분 · 사유 필수, 농도는 비우면 0, Behavior 는 고른 값(잔류는 Remains 100 / Reacts 기대값 / Removed 는 입력)
  var name = $.trim($('#inExSub').val()), conc = parseFloat($('#inExConc').val()) || 0, rs = $.trim($('#inExReason').val()), beh = $('#inExBeh').val();
  if(!name){ tlToast({html:'Enter the substance name', type:'warn'}); return; }
  if(!rs){ tlToast({html:'A substance exception requires a reason', type:'warn'}); return; }
  (IN.man[IN.active] = IN.man[IN.active] || []).push({code:$('#inExMat').val(), name:name, cas:$.trim($('#inExCas').val()), ec:$.trim($('#inExEc').val()), conc:conc, beh:beh, res:inResFor(beh), reason:rs});
  $('#inExModal').modal('close');
  tlToast({html:name+' added as a substance exception ('+IN.active+')', type:'ok'});
  inDirty(); inRender();
}

// ── ② Reagents · ⑤ Removed Components — 편집 플랜트 Update 기준 자동 계산 (참조 inRenderVertical / calcRemovedFromSectionA) ──
function inSubLink(name, code){ return code ? '<span class="matLink" data-tip="Open source material '+code+' in Raw Material Hub" data-tip-pos="bottom">'+name+'</span>' : name; }
function inExTag(r){ return r.level === 'MANUAL' ? '<span class="roundBox bdGreen ml5" data-tip="Exception reason: '+$('<div>').text(r.reason || '').html().replace(/"/g, '&quot;')+'">ADD</span>' : ''; }
function inSubCell(r){ return '<div class="fontM nowrap">'+inSubLink(r.sub, r.code)+inExTag(r)+'</div><div class="font13 grey-text">'+r.cas+'</div>'; }
function inRenderDerived(){
  var rows = inRows(IN.active, 'upd');
  var rg = rows.filter(function(r){ return r.beh === 'Reacts'; });
  $('#inRgTbody').html(rg.length ? rg.map(function(r){
    var res = r.res == null || r.res === '' ? null : +r.res;
    return '<tr><td class="al">'+inSubCell(r)+'</td><td class="al">'+r.beh+'</td><td class="ar">'+inNum(r.conc)+'</td>'
         + '<td class="ar">'+(res == null ? '<span class="orange-text" data-tip="Residual not entered yet">—</span>' : (r.conc * res / 100).toFixed(2))+'</td></tr>';
  }).join('') : '<tr><td colspan="4" class="ac grey-text">No reacting substances</td></tr>');
  var rm = rows.filter(function(r){ return r.beh === 'Removed' || r.beh === 'Excluded'; }).map(function(r){
    var ex = r.beh === 'Excluded', res = ex ? 0 : (r.res == null || r.res === '' ? 0 : +r.res);
    return {r:r, src:ex ? 'Excluded' : 'Removed',
            origin:ex ? 'Excluded (process aid / clean-up / filter aid)' : (r.rr === 'CATALYST' || /catalyst|koh|potassium/i.test(r.sub) ? 'Ingredient (catalyst)' : 'Ingredient'),
            val:r.conc * (1 - res / 100)};
  });
  (IN_RP.upd || []).forEach(function(p){ var res = +p.resid; if(res < 100) rm.push({r:{sub:p.sub, cas:p.cas || '—'}, src:'Reaction Product (residual loss)', origin:p.origin, val:(+p.conc || 0) * (1 - res / 100)}); });
  $('#inRmTbody').html(rm.length ? rm.map(function(x){
    return '<tr><td class="al">'+inSubCell(x.r)+'</td><td class="al">'+x.src+'</td><td class="al">'+x.origin+'</td><td class="ar">'+x.val.toFixed(4)+'</td></tr>';
  }).join('') : '<tr><td colspan="4" class="ac grey-text">Nothing removed</td></tr>');
}

// ── ③ Reaction Scheme ──
function inArId(){ return 'AR-'+IN.active+'-001'; }
function inRenderAr(rows){
  var conv = IN_CONV === IN_AR.conv ? IN_CONV+'% <span class="font13 grey-text ml5">(Applied Reaction default)</span>'
                                     : IN_CONV+'% <span class="font13 grey-text ml5" data-tip="Applied Reaction default '+IN_AR.conv+'%">(applied)</span>';
  var f = [['Applied Reaction', inArId()+' <span class="roundBox bdGreen ml5">Active</span>'],
           ['Source Template', '<span data-tip="Reusable master knowledge">'+IN_AR.tpl+'</span>'],
           ['Compliance Item · Plant', (window.CMP_ACTIVE ? CMP_ACTIVE.ci : 'E14P60K')+' · '+IN.active],   // 새 조성 = 대상 CI (참조 WORK_CONTEXT)
           ['Reaction Type', IN_AR.type],
           ['Catalyst', IN_AR.catalyst],
           ['Default Conversion', conv],
           ['Temperature', IN_AR.temp],
           ['Reaction Time', IN_AR.time]];
  var h = '';
  for(var i = 0; i < f.length; i += 2) h += '<div class="row"><div class="col s2 ar pl0">'+f[i][0]+'</div><div class="col s3 val">'+f[i][1]+'</div><div class="col s2 ar pl0">'+f[i + 1][0]+'</div><div class="col s5 val">'+f[i + 1][1]+'</div></div>';
  $('#inArInfo').html(h);
  // 반응 역할 vs Input Behavior — 같은 CAS 가 여러 줄이면 그 역할(반응물)로 들어온 줄 우선
  $('#inArRoleTbody').html(IN_AR.lines.map(function(l){
    var hit = rows.filter(function(r){ return r.cas === l.cas; }), r = hit.find(function(x){ return x.rr === l.role; }) || hit[0], beh = r ? r.beh : '';
    var st = !beh ? '<span class="orange-text">Behavior pending</span>'
           : l.role === 'REACTANT' ? (beh === 'Reacts' ? '<span class="green-text">✓ Match</span>' : '<span class="orange-text">⚠ Review ('+beh+')</span>')
           : (beh === 'Removed' || beh === 'Excluded' ? '<span class="green-text">✓ Expected</span>' : '<span class="orange-text">⚠ Review ('+beh+')</span>');
    return '<tr><td class="al">'+inSubLink(l.sub, r ? r.code : '')+'</td><td class="al">'+l.role+'</td><td class="al">'+(beh || '—')+'</td><td class="al">'+st+'</td></tr>';
  }).join(''));
  $('#inArProdTbody').html(IN_AR.products.map(function(p){ return '<tr><td class="al">'+p.sub+'</td><td class="al">'+p.role+'</td><td class="ar">'+p.yield+'%</td></tr>'; }).join(''));
}

// ── ④ Reaction Products (참조 rxnpInit / inRenderRxnProducts / rxnpSet) ──
var IN_RP = {cur:null, upd:null};
var IN_RP_REACH = ['Polymer', 'Treated Filler', 'Substance'], IN_RP_ORIGIN = ['Rxn Product', 'By-product', 'Co-product', 'Side product'], IN_RP_CTYPE = ['Active', 'Bound', 'Biocide', 'Impurity'];
// 엔진 제안 = 반응한 양(Σ Input × (1 − 잔류)) × 수율
function inRpEngine(rows){
  var reacted = rows.filter(function(r){ return r.beh === 'Reacts'; }).reduce(function(a, r){ var res = r.res == null || r.res === '' ? 100 - IN_CONV : +r.res; return a + r.conc * (1 - res / 100); }, 0);
  var m = {}; IN_AR.products.forEach(function(p){ m[p.sub] = +(reacted * p.yield / 100).toFixed(2); }); return m;
}
function inRpInit(rows){
  if(IN_RP.upd) return;
  var eng = inRpEngine(rows);
  IN_RP.upd = IN_AR.products.map(function(p){ var by = p.role === 'BYPRODUCT';
    return {sub:p.sub, cas:p.cas, reach:/polymer|pdms/i.test(p.sub) ? 'Polymer' : 'Substance', origin:by ? 'By-product' : 'Rxn Product', ctype:by ? 'Impurity' : 'Active', resid:100, conc:eng[p.sub], src:'Applied Reaction'}; });
  IN_RP.cur = JSON.parse(JSON.stringify(IN_RP.upd)); IN_RP.plant = IN.active;
}
function inRpTouch(){ IN_RP.plant = IN.active; inDirty(); }   // Reaction Products 를 고친 플랜트 — 그 플랜트의 Input 변경으로 요청에 들어감
function inRenderRp(rows){
  inRpInit(rows);
  var eng = inRpEngine(rows), ed = !inLocked(), data = IN_RP.upd;
  var curMap = {}; IN_RP.cur.forEach(function(c){ curMap[c.sub] = c; });
  var same = JSON.stringify(IN_RP.cur) === JSON.stringify(IN_RP.upd);
  $('#inRpBar').html(ed ? (same ? '' : '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall mr5 jsRpCopy" data-tip="Discard Update changes and copy the Current values"><i class="material-symbols-outlined left">restart_alt</i>Reset to Current</a>')
                        + '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall jsRpAdd"><i class="material-symbols-outlined left">add</i>Add Substance</a>' : '');
  function sel(i, f, opts, v){ return '<select class="browser-default ht25 jsRpSet" data-i="'+i+'" data-f="'+f+'">'+opts.map(function(o){ return '<option'+(o === v ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>'; }
  function inp(i, f, v, cls){ return '<div class="aniInput '+(cls || '')+'"><input type="text" class="browser-default '+(f === 'sub' ? 'al' : 'ar')+' jsRpSet" data-i="'+i+'" data-f="'+f+'" value="'+(v == null ? '' : String(v).replace(/"/g, '&quot;'))+'"><span class="focus-border"></span></div>'; }
  $('#inRpTbody').html(data.length ? data.map(function(p, i){
    var e = eng[p.sub], div = e != null && Math.abs((+p.conc || 0) - e) > 0.009;
    var src = p.src + (div ? ' <span class="roundBox bdOrange ml5" data-tip="'+(p.divReason ? 'Override reason: '+String(p.divReason).replace(/"/g, '&quot;')+' · ' : '')+'Engine proposal '+e+'%">'+(p.divReason ? 'OVR' : 'Review')+'</span>' : '');
    var cc = curMap[p.sub], curCell = '<td class="ar inRpCur">'+(cc ? (+cc.conc).toFixed(2) : '—')+'</td>';
    if(!ed) return '<tr><td class="al"><span class="fontM">'+p.sub+'</span><div class="font13 grey-text">'+(p.cas || '—')+'</div></td><td class="al">'+p.reach+'</td><td class="al">'+p.origin+'</td><td class="al">'+p.ctype+'</td><td class="ar">'+p.resid+'</td>'+curCell+'<td class="ar">'+(+p.conc).toFixed(2)+'</td><td class="al">'+p.src+'</td><td></td></tr>';
    return '<tr><td class="al">'+inp(i, 'sub', p.sub)+'<div class="font13 grey-text">'+(p.cas || '—')+'</div></td><td class="al">'+sel(i, 'reach', IN_RP_REACH, p.reach)+'</td><td class="al">'+sel(i, 'origin', IN_RP_ORIGIN, p.origin)+'</td><td class="al">'+sel(i, 'ctype', IN_RP_CTYPE, p.ctype)+'</td>'
         + '<td class="ar">'+inp(i, 'resid', p.resid, 'inRpNum')+'</td>'+curCell+'<td class="ar">'+inp(i, 'conc', p.conc, 'inRpNum')+'</td><td class="al nowrap">'+src+'</td>'
         + '<td class="ac"><a href="javascript:;" class="jsRpDel" data-i="'+i+'" data-tip="Remove"><i class="material-symbols-outlined tiny">close</i></a></td></tr>';
  }).join('') : '<tr><td colspan="9" class="ac grey-text">No reaction products</td></tr>');
  var tot = data.reduce(function(a, p){ return a + (+p.conc || 0); }, 0);
  $('#inRpNote').html('Generated Reaction Product total (Σ Conc): <span class="fontM">'+tot.toFixed(2)+'%</span> of batch'+(data.some(function(p){ return p.divReason; }) ? ' · contains governed overrides (reason logged)' : ''));
}
function inRpSet(i, f, v){
  var p = IN_RP.upd[i]; if(!p) return;
  if(f === 'resid' || f === 'conc'){
    var n = parseFloat(String(v).replace(/[^0-9.]/g, '')); n = isNaN(n) ? 0 : n;
    if(f === 'conc'){
      var e = inRpEngine(inRows(IN.active, 'upd'))[p.sub];
      if(e != null && Math.abs(n - e) > 0.009){
        bwAsk('Governed override — '+p.sub, 'Reason (engine proposal '+e+'%)', 'Save', function(rs){ p.conc = n; p.divReason = rs; p.src = 'Technology (governed)'; inRpTouch(); inRender(); });
        inRender(); return;
      }
      delete p.divReason; if(p.src === 'Technology (governed)') p.src = 'Applied Reaction';
    }
    p[f] = f === 'resid' ? Math.max(0, Math.min(100, n)) : n;
  } else p[f] = v;
  inRpTouch(); inRender();
}

// ── Reaction Details 모달 (참조 pane-RXN) ──
var IN_RX = {edit:false};
function inRxFate(r){
  if(r.beh === 'Reacts'){ var res = r.res == null || r.res === '' ? 100 - IN_CONV : +r.res; return {what:'Reacts', txt:'<span class="fontM">'+(+(100 - res).toFixed(1))+'% reacted</span> · residual '+(r.conc * res / 100).toFixed(2)+'% → '+IN_AR.products[0].sub}; }
  if(r.beh === 'Removed'){ var rr = r.res == null || r.res === '' ? 0 : +r.res; return {what:'Removed', txt:'<span class="fontM">'+(100 - rr)+'% removed</span>'+(rr ? ' · residual '+(r.conc * rr / 100).toFixed(2)+'%' : ' in process')}; }
  if(r.beh === 'Excluded') return {what:'Excluded', txt:'<span class="fontM">Not in product</span> · process aid (residual 0%)'};
  if(r.beh === 'Remains') return {what:'Remains', txt:'<span class="fontM">100% passes through</span> (residual = input)'};
  return {what:'—', txt:'<span class="orange-text">Behavior pending — confirm in Input Composition</span>'};
}
function inRenderRx(){
  var rows = inRows(IN.active, 'upd');
  $('#inRxId').text(inArId()); $('#inRxTpl').text('Template '+IN_AR.tpl.split(' · ')[0]);
  $('#inRxEditBar').html(IN_RX.edit
    ? '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall mr5 jsRxCancel">Cancel</a><a href="javascript:;" class="waves-effect waves-light hBtn hSmall hBlue jsRxSave"><i class="material-symbols-outlined left">check</i>Apply</a>'
    : '<a href="javascript:;" class="waves-effect waves-light hBtn hSmall jsRxEdit"><i class="material-symbols-outlined left">edit</i>Edit Conditions</a>');
  function fld(lbl, id, v){ return '<div class="row"><div class="col s2 ar pl0">'+lbl+'</div><div class="col s10'+(IN_RX.edit ? '' : ' val')+'">'
    + (IN_RX.edit && id ? '<div class="aniInput"><input type="text" class="browser-default" id="'+id+'" value="'+String(v).replace(/"/g, '&quot;')+'"><span class="focus-border"></span></div>' : v)+'</div></div>'; }
  $('#inRxCond').html(fld('Reaction', null, IN_AR.formula) + fld('Catalyst', 'inRxCat', IN_AR.catalystDesc) + fld('Conversion', 'inRxConv', IN_RX.edit ? IN_CONV : '~'+IN_CONV+'%')
    + fld('Temperature', 'inRxTemp', IN_AR.temp) + fld('Reaction Time', 'inRxTime', IN_AR.time));
  var n = {Reacts:0, Remains:0, Removed:0, Excluded:0};
  $('#inRxFateTbody').html(rows.map(function(r, i){ var x = inRxFate(r); if(n[r.beh] != null) n[r.beh]++;
    var first = !i || rows[i - 1].code !== r.code, sp = 1; if(first) while(rows[i + sp] && rows[i + sp].code === r.code) sp++;   // 같은 원료 합침
    return '<tr>'+(first ? '<td class="al fontM nowrap"'+(sp > 1 ? ' rowspan="'+sp+'"' : '')+'><span class="matLink" data-tip="Open in Raw Material Hub" data-tip-pos="bottom">'+r.mat+'</span></td>' : '')
         + '<td class="al"><div class="nowrap">'+inSubLink(r.sub, r.code)+'</div><div class="font13 grey-text">'+r.cas+'</div></td><td class="al nowrap">'+x.what+'</td><td class="ar nowrap">'+inNum(r.conc)+'%</td><td class="al">'+x.txt+'</td></tr>'; }).join(''));
  var pend = rows.filter(function(r){ return !r.beh; }).length;
  $('#inRxSum').html(pend ? '<span class="orange-text">'+pend+' substance(s) need a Behavior decision</span>'
    : '<span class="green-text">✓ Reaction definition complete</span> · '+n.Reacts+' react · '+n.Remains+' remain · '+n.Removed+' removed · '+n.Excluded+' excluded');
}

// ── ⑥ 변경 여부 · 검사 · Commit (참조 validateInputDraft) — 결재는 통합 Approval 카드(composition_pop_appr.js) ──
//   참조의 "원본 CBOM 이 Working Draft 면 Commit 막음" 은 통합 결재에서는 필요 없음: 그 초안이 같은 요청에서 먼저 활성화됨
function inLocked(){ return apLocked(); }
function inDirty(){ apDirty(); }
function inCheck(p){
  var issues = [];
  inRows(p, 'upd').forEach(function(r){
    if(!r.beh) issues.push('Behavior required ('+r.sub+')');
    else if((r.beh === 'Reacts' || r.beh === 'Removed') && (r.res == null || r.res === '')) issues.push('Residual required ('+r.sub+')');
  });
  return issues;
}
// Current 와 달라진 성분 줄 수 (바뀜 + 새로 생김 + 없어짐)
function inSig(r){ return [r.itype, r.beh, r.res == null || r.res === '' ? '' : +r.res, r.conc, r.upper].join('|'); }
function inDiff(p){
  var cur = {}, n = 0;
  inRows(p, 'cur').forEach(function(r){ cur[r.key] = inSig(r); });
  inRows(p, 'upd').forEach(function(r){ if(cur[r.key] !== inSig(r)) n++; delete cur[r.key]; });
  return n + Object.keys(cur).length;
}
function inRpChanged(p){ return p === IN_RP.plant && !!IN_RP.upd && JSON.stringify(IN_RP.upd) !== JSON.stringify(IN_RP.cur); }
function inChanged(p){ return inDiff(p) > 0 || inRpChanged(p) || !!IN.rx[p]; }
// Commit — Update 를 그 플랜트 Current 로 확정(스냅샷). Reaction Products 도 같이 확정 (참조 Input + Reaction Product commit promotion)
function inCommit(p){
  IN.committed[p] = inRows(p, 'upd').map(function(r){ var c = JSON.parse(JSON.stringify(r)); c.level = 'COMMITTED'; return c; });
  delete IN.dec[p]; delete IN.man[p]; delete IN.rx[p];
  if(inRpChanged(p)) IN_RP.cur = JSON.parse(JSON.stringify(IN_RP.upd));
}
// 통합 결재에 내놓는 변경 — Current 와 달라진 플랜트마다 한 줄
function inApItems(){
  return BW_CTX.map(function(c){ return c.key; }).filter(inChanged).map(function(p){
    var n = inDiff(p), parts = [];
    if(n) parts.push(n+' substance'+(n > 1 ? 's' : '')+' changed');
    if(inRpChanged(p)) parts.push('Reaction Products');
    if(IN.rx[p]) parts.push('Reaction conditions');
    return {card:'pjContCard_3', cardLbl:'Input &amp; Transformation', target:p+' · Input Composition', change:parts.join(' · '),
            issues:inCheck(p), commit:function(){ inCommit(p); }, done:'Input '+p+' committed'};
  });
}

function inRender(){
  IN.active = bwTarget();
  bwRenderSel();   // Input 만 바뀌어도 요청이 열리고 닫히니 BOM 의 Create Revision 버튼도 다시
  inRenderSel(); inRenderMx();
  var rows = inRows(IN.active, 'upd');
  inRenderAr(rows); inRenderRp(rows); inRenderDerived();
  $('#inExBtn, #inRpBar .jsRpCopy, #inRpBar .jsRpAdd').toggle(!inLocked());
  if($('#inRxModal').is(':visible')) inRenderRx();
  if(typeof itRender === 'function') itRender();
  if(typeof mnRender === 'function') mnRender();
  if(typeof prRender === 'function') prRender();   // Properties — 잠금 · 파란 표시   // Monomer — 원본 CBOM 표시 · 잠금   // Item Simulated = 이 Input 에서 계산
  apRender();   // 통합 결재
  if(typeof refVhRender === 'function') refVhRender();   // Version History 카드 — 열린 초안 · 승인 계보 — 요청에 담긴 변경 · 검사 결과 다시
}

$(function(){
  // 시작 시 플랜트별 Current 스냅샷 — 이후 Current 는 그 플랜트 Input 을 Commit 할 때만 바뀜(CBOM 이 먼저 승인돼도 그대로)
  BW_CTX.forEach(function(c){ IN.committed[c.key] = inRows(c.key, 'cur').map(function(r){ r.level = 'COMMITTED'; return r; }); });
  inRender();
  $(window).on('resize', inStick);
  $('#inMx').parent().on('scroll', function(){ $(this).toggleClass('inScrolled', this.scrollLeft > 0); });
  $('#inSel').on('change', '.jsInPlant', function(){ IN.show[$(this).data('p')] = this.checked; cmpAnimTable('#inMx', inRender); });
  $('#inSel').on('change', '.jsInState', function(){ IN.states[$(this).data('s')] = this.checked; cmpAnimTable('#inMx', inRenderMx); });
  function rowOf(el){ var key = $(el).closest('tr').data('key'); return inRows(IN.active, 'upd').find(function(r){ return r.key === key; }); }
  $('#inMx').on('change', '.jsInBeh', function(){
    var r = rowOf(this), beh = $(this).val();
    if(r.level === 'MANUAL'){ var m = IN.man[IN.active][r.manual]; m.beh = beh; m.res = inResFor(beh); }
    else (IN.dec[IN.active] = IN.dec[IN.active] || {})[r.key] = {beh:beh, res:inResFor(beh)};
    inDirty(); inRender();
  });
  $('#inMx').on('change', '.jsInRes', function(){
    var r = rowOf(this), raw = $(this).val().replace(/[^0-9.\-]/g, ''), v = raw === '' ? null : Math.max(0, Math.min(100, parseFloat(raw)));
    if(r.level === 'MANUAL') IN.man[IN.active][r.manual].res = v;
    else (IN.dec[IN.active] = IN.dec[IN.active] || {})[r.key] = {beh:r.beh, res:v};
    inDirty(); inRender();
  });
  $('#inMx').on('change', '.jsInConc', function(){ var r = rowOf(this), v = parseFloat($(this).val()); if(!isNaN(v)){ IN.man[IN.active][r.manual].conc = v; inDirty(); inRender(); } });
  $('#inMx').on('click', '.jsInManDel', function(){ var r = rowOf(this); IN.man[IN.active].splice(r.manual, 1); inDirty(); inRender(); });
  $('#inRpBar').on('click', '.jsRpCopy', function(){ IN_RP.upd = JSON.parse(JSON.stringify(IN_RP.cur)); inRpTouch(); inRender(); tlToast({html:'Reaction Products reset to the Current values', type:'ok'}); });
  $('#inRpBar').on('click', '.jsRpAdd', function(){ IN_RP.upd.push({sub:'New reaction product', cas:'', reach:'Substance', origin:'Rxn Product', ctype:'Active', resid:100, conc:0, src:'Manual'}); inRpTouch(); inRender(); });
  $('#inRpTbody').on('change', '.jsRpSet', function(){ inRpSet($(this).data('i'), $(this).data('f'), $(this).val()); });
  $('#inRpTbody').on('click', '.jsRpDel', function(){ IN_RP.upd.splice($(this).data('i'), 1); inRpTouch(); inRender(); });
  $('#inRxOpen').on('click', function(){ IN_RX.edit = false; inRenderRx(); $('#inRxModal').modal('open'); });
  $('#inRxEditBar').on('click', '.jsRxEdit', function(){ IN_RX.edit = true; inRenderRx(); });
  $('#inRxEditBar').on('click', '.jsRxCancel', function(){ IN_RX.edit = false; inRenderRx(); });
  $('#inRxEditBar').on('click', '.jsRxSave', function(){
    var cv = parseFloat($('#inRxConv').val());
    if(isNaN(cv) || cv <= 0 || cv > 100){ tlToast({html:'Conversion must be between 0 and 100', type:'warn'}); return; }
    var was = [IN_AR.catalystDesc, IN_AR.temp, IN_AR.time, IN_CONV].join('|');
    IN_AR.catalystDesc = $.trim($('#inRxCat').val()); IN_AR.temp = $.trim($('#inRxTemp').val()); IN_AR.time = $.trim($('#inRxTime').val());
    var changed = cv !== IN_CONV; IN_CONV = cv; IN_RX.edit = false;
    if(was !== [IN_AR.catalystDesc, IN_AR.temp, IN_AR.time, IN_CONV].join('|')){ IN.rx[IN.active] = true; inDirty(); }
    inRender(); inRenderRx();
    tlToast({html:'Reaction conditions applied'+(changed ? ' — engine proposals refreshed; governed Reaction Products are kept and flagged for review' : ''), type:'ok'});
  });
  $('#inExBtn').on('click', inExOpen);
  $('#inExOk').on('click', inExSave);
});

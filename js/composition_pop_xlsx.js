// Excel Export — 표마다 버튼 하나 (설계자 최종 요청 12, 2026-12-18). 라이브러리: mapis_lib/js/lib/xlsx.full.min.js
//   화면 표를 읽기만 해서(복제 · 수정 없음) 칸 글자 그대로 배열로 만듦 — HTML 로 넣는 경로 없음.
//   입력칸 = 값, 선택 = 고른 글자, 체크 · 라디오 = 켜짐 Y / 꺼짐 빈칸, 칸 안 여러 줄 = " / " 로 이음, 아이콘 · 도움말은 뺌.
//   순수 숫자만 숫자 칸(화면 자리 수를 서식으로), 나머지는 글자 그대로(앞자리 0, 날짜 유지). 맨 위에 품목 · 화면 · 조회 조건 · 내보낸 때.
//   REACH Compositions · Calculation Trace 는 화면이 아니라 데이터에서 (접힌 Kind 도, 예전 CSV 열 그대로)

// 칸 글자 — 보이는 것만
function cmpXlsxText(el){
  var parts = [], cur = '';
  function flush(){ var t = $.trim(cur.replace(/\s+/g, ' ')); if(t) parts.push(t); cur = ''; }
  (function walk(n){
    if(n.nodeType === 3){ cur += n.nodeValue; return; }
    if(n.nodeType !== 1) return;
    var tg = n.tagName;
    if(tg === 'SCRIPT' || tg === 'STYLE' || tg === 'TEMPLATE') return;
    if(/(^|\s)(material-icons|material-symbols-outlined|helpTooltip)(\s|$)/.test(n.className || '')) return;
    if(window.getComputedStyle(n).display === 'none') return;
    if(tg === 'INPUT'){
      var ty = (n.type || '').toLowerCase();
      if(ty === 'checkbox' || ty === 'radio'){ if(n.checked) cur += 'Y '; }
      else if(ty !== 'hidden' && ty !== 'button' && ty !== 'submit') cur += n.value;
      return;
    }
    if(tg === 'SELECT'){ var o = n.options[n.selectedIndex]; cur += o && o.value !== '' ? o.text : ''; return; }
    if(tg === 'TEXTAREA'){ cur += n.value; return; }
    // 줄 단위 요소와 칩(roundBox)은 따로 끊음 — "v4" 와 "v5 DRAFT" 가 붙지 않게
    var blk = tg === 'DIV' || tg === 'P' || tg === 'BR' || tg === 'LI' || /(^|\s)roundBox(\s|$)/.test(n.className || '');
    if(blk) flush();
    for(var c = n.firstChild; c; c = c.nextSibling) walk(c);
    if(blk) flush();
  })(el);
  flush();
  return parts.join(' / ');
}
// 글자 → 칸. 숫자 모양(앞자리 0 없는 정수 · 소수 · 천 단위 쉼표)만 숫자, 화면 자리 수를 서식으로
function cmpXlsxCell(t){
  var s = t == null ? '' : String(t), m;
  if(/^\d{5,}$/.test(s)) return {t:'s', v:s};   // 5자리 이상 정수 = 코드 · ID (앞자리 0 있는 것과 같은 글자 칸으로)
  if((m = /^-?(?:0|[1-9]\d*)(?:\.(\d+))?$/.exec(s))) return {t:'n', v:+s, z:m[1] ? '0.' + new Array(m[1].length + 1).join('0') : '0'};
  if((m = /^-?[1-9]\d{0,2}(?:,\d{3})+(?:\.(\d+))?$/.exec(s))) return {t:'n', v:+s.replace(/,/g, ''), z:'#,##0' + (m[1] ? '.' + new Array(m[1].length + 1).join('0') : '')};
  return {t:'s', v:s};
}
// 화면 표 → 칸 배열 + 병합 (rowspan · colspan 그대로)
function cmpXlsxGrid(table){
  var grid = [], merges = [], r = -1;   // r = 실제로 내보내는 줄 번호 (rowspan 이 미리 만든 아래 줄과 따로)
  $.each(table.rows, function(ri, tr){
    if(window.getComputedStyle(tr).display === 'none') return;
    r++; grid[r] = grid[r] || [];
    var c = 0;
    $.each(tr.cells, function(ci, td){
      while(grid[r][c] !== undefined) c++;
      var cs = Math.max(1, +td.colSpan || 1), rs = Math.max(1, +td.rowSpan || 1), txt = cmpXlsxText(td);
      for(var i = 0; i < rs; i++){ grid[r + i] = grid[r + i] || []; for(var j = 0; j < cs; j++) grid[r + i][c + j] = i || j ? null : txt; }
      if(cs > 1 || rs > 1) merges.push({s:{r:r, c:c}, e:{r:r + rs - 1, c:c + cs - 1}});
      c += cs;
    });
  });
  grid.length = r + 1;
  return {rows:grid.map(function(row){ return row.map(function(v){ return v == null ? '' : v; }); }), merges:merges};
}
// 시트 하나 = 맥락 줄 + 표. sheets = [{name, ctx:[[라벨, 값]], rows, merges}]
function cmpXlsxSave(sheets, file){
  if(typeof XLSX === 'undefined'){ tlToast({html:'Excel library is not loaded', type:'warn'}); return false; }
  var wb = XLSX.utils.book_new(), used = {};
  sheets.forEach(function(sh){
    var ws = {}, top = (sh.ctx || []).length ? sh.ctx.length + 1 : 0, maxC = 1, widths = [];
    function put(r, c, cell){ ws[XLSX.utils.encode_cell({r:r, c:c})] = cell; maxC = Math.max(maxC, c + 1); widths[c] = Math.max(widths[c] || 8, Math.min(60, String(cell.v).length + 2)); }
    (sh.ctx || []).forEach(function(x, i){ put(i, 0, {t:'s', v:x[0]}); put(i, 1, {t:'s', v:x[1] == null ? '' : String(x[1])}); });
    sh.rows.forEach(function(row, r){ row.forEach(function(v, c){ if(v !== '' && v != null) put(top + r, c, cmpXlsxCell(v)); }); });
    var lastR = Math.max(top + sh.rows.length - 1, 0);
    ws['!ref'] = XLSX.utils.encode_range({s:{r:0, c:0}, e:{r:lastR, c:maxC - 1}});
    ws['!merges'] = (sh.merges || []).map(function(m){ return {s:{r:m.s.r + top, c:m.s.c}, e:{r:m.e.r + top, c:m.e.c}}; });
    ws['!cols'] = widths.map(function(w){ return {wch:w || 8}; });
    // 시트 이름 — 엑셀이 막는 글자 빼고 31자, 겹치면 번호
    var nm = String(sh.name || 'Sheet').replace(/[\\\/\?\*\[\]:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 28) || 'Sheet', base = nm, n = 2;
    while(used[nm.toLowerCase()]) nm = base + ' ' + (n++);
    used[nm.toLowerCase()] = 1;
    XLSX.utils.book_append_sheet(wb, ws, nm);
  });
  XLSX.writeFile(wb, file);
  return true;
}
function cmpXlsxStamp(){ var d = new Date(); function p(x){ return (x < 10 ? '0' : '') + x; } return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()); }
function cmpXlsxItem(){ return $.trim($('header .statusTit .tit').first().text()) || 'Composition'; }

// 표 목록 — 버튼 data-x 와 같은 키. tab · card = 화면 위치, ctx = 그 표의 조회 조건, el = 표, data = 데이터에서 만드는 시트
function cmpXlsxTry(f){ try { return f(); } catch(e){ return ''; } }
var CMP_XLSX = {
  bwSel: {tab:'Plant Composition', card:'BOM Workspace', name:'Display Selection', el:function(){ return $('#bwSelHead').closest('table')[0]; }},
  bwCov: {tab:'Plant Composition', card:'BOM Workspace', name:'CBOM Coverage', el:function(){ return $('#bwCovBody').closest('table')[0]; }},
  bwMx:  {tab:'Plant Composition', card:'BOM Workspace', name:'CBOM Matrix', el:function(){ return $('#bwMx')[0]; },
          ctx:function(){ return [['Ingredient Details', BW_DET_ON ? 'Shown' : 'Hidden']]; }},
  inMx:  {tab:'Plant Composition', card:'Input & Transformation', name:'Input Composition', el:function(){ return $('#inMx')[0]; },
          ctx:function(){ return [['Input Context', cmpXlsxTry(function(){ return bwCtx(IN.wk).plant + ' ' + inId(bwCtx(IN.wk)); })], ['Totals', '% w/w (UoM changes Input Value and Upper only)']]; }},
  inRg:  {tab:'Plant Composition', card:'Input & Transformation', name:'Reagents', el:function(){ return $('#inRgTbody').closest('table')[0]; }, ctx:function(){ return CMP_XLSX.inMx.ctx().slice(0, 1); }},
  inRp:  {tab:'Plant Composition', card:'Input & Transformation', name:'Reaction Products', el:function(){ return $('#inRpTbody').closest('table')[0]; }, ctx:function(){ return CMP_XLSX.inMx.ctx().slice(0, 1); }},
  inRm:  {tab:'Plant Composition', card:'Input & Transformation', name:'Removed Components', el:function(){ return $('#inRmTbody').closest('table')[0]; }, ctx:function(){ return CMP_XLSX.inMx.ctx().slice(0, 1); }},
  itMx:  {tab:'Plant Composition', card:'Item Composition', name:'Item Composition', el:function(){ return $('#itMx')[0]; }},
  msMx:  {tab:'Master Composition', card:'Master Item Composition', name:'Master Item Composition', el:function(){ return $('#msMx')[0]; },
          ctx:function(){ return [['View', cmpXlsxTry(function(){ return MS.view === 'cur' ? 'Current v' + IT.m.ver : 'Update ' + msVer(); })], ['Normalization Rule', cmpXlsxTry(function(){ return msRuleOf(MS.view); })]]; }},
  pr:    {tab:'Master Composition', card:'Properties', name:'Physico-chemical Properties', el:function(){ return $('#prTbody').closest('table')[0]; }},
  prSt:  {tab:'Master Composition', card:'Properties', name:'Product Mixture Test Studies', el:function(){ return $('#prStTbody').closest('table')[0]; }},
  rcSrc: {tab:'EU REACH Composition', card:'Source CBOM', name:'REACH Source CBOM', el:function(){ return $('#rcSrcMx')[0]; },
          ctx:function(){ return [['Selected Source', cmpXlsxTry(function(){ return RC.sim ? RC.sim.lbl : 'None'; })], ['Only REACH-relevant ingredients', cmpXlsxTry(function(){ return RC.onlyRel ? 'On' : 'Off'; })]]; }},
  rcMx:  {tab:'EU REACH Composition', card:'REACH Compositions', name:'REACH Compositions', data:function(){ return [{name:'REACH Compositions', rows:rcExportRows()}]; },
          ctx:function(){ return CMP_XLSX.rcSrc.ctx().slice(0, 1); }},
  rcTr:  {tab:'EU REACH Composition', card:'Calculation Trace', name:'Calculation Trace', data:function(){ return rcTraceSheets(); }},
  // 신규 CI 화면(composition_pop_fresh.js) — 같은 카드 자리에 따로 그린 표 (설계자 최종 요청 12)
  frSel: {tab:'Plant Composition', card:'BOM Workspace', name:'Display Selection', el:function(){ return $('.frX_frSel table')[0]; }},
  frBom: {tab:'Plant Composition', card:'BOM Workspace', name:'CBOM Matrix', el:function(){ return $('.frX_frBom table')[0]; },
          ctx:function(){ return [['Ingredient Details', FR && FR.det ? 'Shown' : 'Hidden']]; }},
  frIn:  {tab:'Plant Composition', card:'Input & Transformation', name:'Input Composition', el:function(){ return $('.frX_frIn table')[0]; },
          ctx:function(){ return [['Input Context', cmpXlsxTry(function(){ return FR.inId + ' v1, ' + FR.cb + ' v1 Working Draft'; })], ['Totals', '% w/w (UoM changes Input Value and Upper only)']]; }},
  frRg:  {tab:'Plant Composition', card:'Input & Transformation', name:'Reagents', el:function(){ return $('.frX_frRg table')[0]; }, ctx:function(){ return CMP_XLSX.frIn.ctx().slice(0, 1); }},
  frRp:  {tab:'Plant Composition', card:'Input & Transformation', name:'Reaction Products', el:function(){ return $('.frX_frRp table')[0]; }, ctx:function(){ return CMP_XLSX.frIn.ctx().slice(0, 1); }},
  frRm:  {tab:'Plant Composition', card:'Input & Transformation', name:'Removed Components', el:function(){ return $('.frX_frRm table')[0]; }, ctx:function(){ return CMP_XLSX.frIn.ctx().slice(0, 1); }},
  frIt:  {tab:'Plant Composition', card:'Item Composition', name:'Item Composition', el:function(){ return $('.frX_frIt table')[0]; }}
};
function cmpXlsxExport(key){
  var x = CMP_XLSX[key]; if(!x) return;
  var ctx = [['Compliance Item', cmpXlsxItem()], ['Screen', x.tab + ' > ' + x.card + ' > ' + x.name]].concat(x.ctx ? x.ctx() : []).concat([['Exported', bwNow()]]);
  var sheets;
  if(x.data) sheets = x.data().map(function(s){ return {name:s.name, ctx:ctx.concat(s.ctx || []), rows:s.rows, merges:[]}; });
  else {
    var el = x.el(); if(!el){ tlToast({html:'Nothing to export', type:'warn'}); return; }
    var g = cmpXlsxGrid(el); sheets = [{name:x.name, ctx:ctx, rows:g.rows, merges:g.merges}];
  }
  var file = ('COMPASS_' + cmpXlsxItem().replace(/^\[([^\]]+)\].*$/, '$1') + '_' + x.name + '_' + cmpXlsxStamp()).replace(/[^\w\-]+/g, '_') + '.xlsx';
  if(cmpXlsxSave(sheets, file)) tlToast({html:x.name + ' exported to Excel', type:'ok'});
}
$(function(){ $(document).on('click', '.jsXlsx:not(.disabled)', function(){ cmpXlsxExport($(this).data('x')); }); });

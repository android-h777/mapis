// Display Selection 체크박스로 표의 열 · 줄이 늘고 줄 때 부드럽게 (hoo 2026-12-01 "너무 딱딱 변해서")
//   cmpAnimTable(표 선택자, 그리기 함수) — 한 번 그려 보고 어떤 열 · 줄이 빠지고 생기는지 비교한 뒤,
//   빠지는 열은 그 자리에서 좌우로 접히고(옛 표로 잠깐 되돌려서) → 새 표로 바꾸고 → 생긴 열은 그 자리에서 좌우로 펼쳐짐(hoo "추가 · 사라지는 지점에서").
//   칸 내용을 잠깐 div 로 감싸 max-width · 좌우 여백 · 투명도를 0 ↔ 원래 너비로 바꿔 열 너비가 실제로 늘고 줆. 줄은 서서히 나타나고 흐려짐
//   BOM(#bwMx) · Input(#inMx) · Item(#itMx) 표의 Display Selection 변경 핸들러에서 씀
(function(){
  var MS = 280;

  // 머리 칸 → 열마다 이름(위 머리들 글자 + 맨 아래 글자 + 같은 이름 순번)
  function colKeys(table){
    var rows = table.tHead ? table.tHead.rows : [], taken = [], byCol = [];
    for(var r = 0; r < rows.length; r++){
      var c = 0; taken[r] = taken[r] || [];
      [].forEach.call(rows[r].cells, function(th){
        while(taken[r][c]) c++;
        var cs = th.colSpan || 1, rs = th.rowSpan || 1, t = th.textContent.replace(/\s+/g, ' ').trim();
        for(var y = r; y < r + rs; y++){ taken[y] = taken[y] || []; for(var x = c; x < c + cs; x++){ taken[y][x] = 1; (byCol[x] = byCol[x] || []).push(t); } }
        c += cs;
      });
    }
    var seen = {};
    return byCol.map(function(p){ var k = p.join(' › '); seen[k] = (seen[k] || 0) + 1; return k + '#' + seen[k]; });
  }
  // 줄 · 칸 → 열 번호 (rowspan · colspan)
  function cells(rows){
    var taken = [], out = [];
    for(var r = 0; r < rows.length; r++){
      var c = 0; taken[r] = taken[r] || [];
      [].forEach.call(rows[r].cells, function(td){
        while(taken[r][c]) c++;
        var cs = td.colSpan || 1, rs = td.rowSpan || 1;
        for(var y = r; y < r + rs; y++){ taken[y] = taken[y] || []; for(var x = c; x < c + cs; x++) taken[y][x] = 1; }
        out.push({td:td, c0:c, c1:c + cs - 1}); c += cs;
      });
    }
    return out;
  }
  function allRows(table){ return [].concat([].slice.call(table.tHead ? table.tHead.rows : []), [].slice.call(table.tBodies[0] ? table.tBodies[0].rows : [])); }
  function rowKey(tr){ return tr.getAttribute('data-k') || tr.getAttribute('data-key') || tr.getAttribute('data-cid'); }
  function rowKeys(table){ var o = {}; [].forEach.call(table.tBodies[0] ? table.tBodies[0].rows : [], function(tr){ var k = rowKey(tr); if(k) o[k] = 1; }); return o; }
  // 열 번호 목록에 걸친 칸들에 클래스
  function mark(table, colSet, cls){
    cells(allRows(table)).forEach(function(x){ for(var c = x.c0; c <= x.c1; c++){ if(colSet[c]){ x.td.classList.add(cls); break; } } });
  }

  function tdsOf(table, colSet){
    var out = []; cells(allRows(table)).forEach(function(x){ for(var c = x.c0; c <= x.c1; c++){ if(colSet[c]){ out.push(x.td); break; } } }); return out;
  }
  // 칸 내용을 감쌈 — 끝나면 풀기
  function wrap(td){ var w = document.createElement('div'); w.className = 'cmpCw'; while(td.firstChild) w.appendChild(td.firstChild); td.appendChild(w); td.classList.add('cmpColAnim'); return w; }
  function unwrap(td){ var w = td.querySelector(':scope > .cmpCw'); if(w){ while(w.firstChild) td.insertBefore(w.firstChild, w); w.remove(); } td.classList.remove('cmpColAnim'); td.style.paddingLeft = td.style.paddingRight = td.style.opacity = ''; }
  // 0 → 원래 너비 (펼치기)
  function grow(table, tds){
    var items = tds.map(function(td){ var w = wrap(td); return {td:td, w:w, nat:w.offsetWidth}; });
    items.forEach(function(x){ x.w.style.maxWidth = '0px'; x.td.style.paddingLeft = x.td.style.paddingRight = '0px'; x.td.style.opacity = '0'; });
    void table.offsetWidth;
    items.forEach(function(x){ x.w.style.maxWidth = x.nat + 'px'; x.td.style.paddingLeft = x.td.style.paddingRight = ''; x.td.style.opacity = ''; });
    setTimeout(function(){ items.forEach(function(x){ if(x.td.isConnected) unwrap(x.td); }); }, MS + 40);
  }
  // 원래 너비 → 0 (접기)
  function shrink(table, tds){
    var items = tds.map(function(td){ var w = wrap(td); return {td:td, w:w, nat:w.offsetWidth}; });
    items.forEach(function(x){ x.w.style.maxWidth = x.nat + 'px'; });
    void table.offsetWidth;
    items.forEach(function(x){ x.w.style.maxWidth = '0px'; x.td.style.paddingLeft = x.td.style.paddingRight = '0px'; x.td.style.opacity = '0'; });
  }

  window.cmpAnimTable = function(sel, render){
    var table = $(sel)[0];
    if(!table || !table.tHead){ render(); return; }
    if(table._animT){ clearTimeout(table._animT); table._animT = null; table.innerHTML = table._animHtml; }
    var oldKeys = colKeys(table), oldRows = rowKeys(table), oldHtml = table.innerHTML;
    render();
    table = $(sel)[0];
    var newKeys = colKeys(table), newRows = rowKeys(table), newHtml = table.innerHTML;
    var gone = {}, nGone = 0, born = {}, nBorn = 0;
    oldKeys.forEach(function(k, i){ if(newKeys.indexOf(k) < 0){ gone[i] = 1; nGone++; } });
    newKeys.forEach(function(k, i){ if(oldKeys.indexOf(k) < 0){ born[i] = 1; nBorn++; } });
    var goneRows = Object.keys(oldRows).filter(function(k){ return !newRows[k]; });
    function enter(){
      if(nBorn){ if(table.classList.contains('crsFixed')) mark(table, born, 'cmpColIn'); else { grow(table, tdsOf(table, born)); mark(table, born, 'cmpColNew'); } }
      [].forEach.call(table.tBodies[0] ? table.tBodies[0].rows : [], function(tr){ var k = rowKey(tr); if(k && !oldRows[k]) tr.classList.add('cmpRowIn'); });
      // 새 열이 가로 스크롤 밖(오른쪽)에 생기면 보이게 부드럽게 스크롤 — 앞 고정 열 너비만큼 비켜서
      var th = $(table).find('thead .cmpColIn, thead .cmpColNew')[0], box = table.parentElement;
      if(th && box && box.scrollWidth > box.clientWidth){
        var br = box.getBoundingClientRect(), tr = th.getBoundingClientRect(), stick = 0;
        $(table).find('thead .bwStickEnd, thead .inStickEnd, thead .itStickEnd').each(function(){ stick = Math.max(stick, this.getBoundingClientRect().right - br.left); });
        if(tr.left < br.left + stick || tr.left > br.right - 60) setTimeout(function(){ box.scrollTo({left:box.scrollLeft + th.getBoundingClientRect().left - box.getBoundingClientRect().left - stick - 10, behavior:'smooth'}); }, MS);   // 다 펼쳐진 뒤
      }
      setTimeout(function(){ $(table).find('.cmpColIn, .cmpColNew, .cmpRowIn').removeClass('cmpColIn cmpColNew cmpRowIn'); }, MS + 120);
    }
    if(!nGone && !goneRows.length){ enter(); return; }
    // 빠지는 칸 · 줄 — 옛 표로 잠깐 되돌려 흐리게 한 뒤 새 표로
    table.innerHTML = oldHtml;
    if(nGone){ if(table.classList.contains('crsFixed')) mark(table, gone, 'cmpColOut'); else shrink(table, tdsOf(table, gone)); }
    [].forEach.call(table.tBodies[0] ? table.tBodies[0].rows : [], function(tr){ var k = rowKey(tr); if(k && goneRows.indexOf(k) > -1) tr.classList.add('cmpRowOut'); });
    table._animHtml = newHtml;
    table._animT = setTimeout(function(){
      table._animT = null;
      table.innerHTML = newHtml;
      // 표 안을 통째로 바꿔 tbody 가 새로 생겼으므로 행 호버 글래스(glass_engine initGlassOverlay)를 다시 연결
      if(typeof initGlassOverlay === 'function' && table.closest('.hBorderTable')) initGlassOverlay(table.closest('.hBorderTable'), table.tBodies[0]);
      ['bwStick', 'inStick', 'itStick'].forEach(function(fn){ if(typeof window[fn] === 'function') window[fn](); });
      enter();
    }, MS);
  };
})();

// 표 열 너비 조절 — 이 팝업의 모든 표(.fixedTable table, 모달 포함). 머리 칸 경계선에 마우스를 대면 ↔ 커서, 끌면 너비 조절 (hoo 2026-11-30)
//   경계 양쪽 두 열이 너비를 주고받음 → 표 전체 너비는 그대로라 위아래 끝선이 안 흔들림. 맨 오른쪽 끝선은 대상 아님.
//   조절한 너비는 표마다 기억 → 표를 다시 그려도(Display Selection 변경 등) 같은 이름의 열에 다시 적용.
(function(){
  var EDGE = 5, MIN = 40;

  // 머리 칸 → 열 번호 (rowspan · colspan 반영)
  function grid(table){
    var rows = table.tHead ? table.tHead.rows : [], taken = [], map = [], n = 0;
    for(var r = 0; r < rows.length; r++){
      var c = 0; taken[r] = taken[r] || [];
      [].forEach.call(rows[r].cells, function(th){
        while(taken[r][c]) c++;
        var cs = th.colSpan || 1, rs = th.rowSpan || 1;
        for(var y = r; y < r + rs; y++){ taken[y] = taken[y] || []; for(var x = c; x < c + cs; x++) taken[y][x] = 1; }
        map.push({th:th, c0:c, c1:c + cs - 1, leaf:cs === 1});
        c += cs; n = Math.max(n, c);
      });
    }
    return {cells:map, n:n};
  }
  // 열마다 이름(맨 아래 머리 글자 + 같은 이름 순번) · 지금 너비
  function cols(table){
    var g = grid(table), out = [];
    for(var i = 0; i < g.n; i++) out.push({key:'', w:0});
    g.cells.forEach(function(m){ if(m.leaf){ out[m.c0].th = m.th; out[m.c0].w = m.th.getBoundingClientRect().width; } });
    var seen = {};
    out.forEach(function(o, i){
      if(!o.th){   // 머리에 한 칸짜리가 없는 열 — 본문 첫 줄 칸 너비로
        var tr = table.tBodies[0] && table.tBodies[0].rows[0], td = tr && tr.cells[i];
        o.w = td ? td.getBoundingClientRect().width : MIN;
      }
      var t = o.th ? o.th.textContent.replace(/\s+/g, ' ').trim() : '#';
      seen[t] = (seen[t] || 0) + 1; o.key = t + '|' + seen[t];
    });
    return out;
  }
  // 고정 너비 걸기 — 우리 colgroup 으로 바꿔 끼우고 table-layout:fixed (원래 colgroup 은 보관)
  function apply(table, ws){
    var cg = table.querySelector('colgroup.crs');
    if(!cg){
      var orig = table.querySelector(':scope > colgroup');
      if(orig){ table._crsOrig = orig; orig.remove(); }
      cg = document.createElement('colgroup'); cg.className = 'crs'; table.insertBefore(cg, table.firstChild);
    }
    cg.innerHTML = ws.map(function(w){ return '<col style="width:'+Math.ceil(w)+'px">'; }).join('');   // 올림 — 반올림으로 0.4px 줄면 숫자가 말줄임(100.…)
    table.style.tableLayout = 'fixed'; table.classList.add('crsFixed');
    table.style.width = ws.reduce(function(a, b){ return a + Math.ceil(b); }, 0) + 'px';
  }
  function release(table){
    var cg = table.querySelector('colgroup.crs'); if(cg) cg.remove();
    if(table._crsOrig){ table.insertBefore(table._crsOrig, table.firstChild); table._crsOrig = null; }
    table.style.tableLayout = ''; table.style.width = ''; table.classList.remove('crsFixed');
  }
  // 고정 열(position:sticky) 위치는 열 너비로 계산하므로 너비가 바뀌면 다시 — BOM · Input · Item 표
  function restick(){ ['bwStick', 'inStick', 'itStick'].forEach(function(fn){ if(typeof window[fn] === 'function') window[fn](); }); }
  // 줄들의 칸 → 열 번호 (rowspan · colspan 반영)
  function gridRows(rows){
    var taken = [], out = [];
    for(var r = 0; r < rows.length; r++){
      var c = 0; taken[r] = taken[r] || [];
      [].forEach.call(rows[r].cells, function(td){
        while(taken[r][c]) c++;
        var cs = td.colSpan || 1, rs = td.rowSpan || 1;
        for(var y = r; y < r + rs; y++){ taken[y] = taken[y] || []; for(var x = c; x < c + cs; x++) taken[y][x] = 1; }
        out.push({td:td, c0:c, cs:cs}); c += cs;
      });
    }
    return out;
  }
  // 열마다 더 줄일 수 없는 너비 — 숫자(오른쪽 정렬) · 입력칸 · 셀렉트 · 버튼 · 가운데 상태 칩이 있는 열은 내용 최소 너비(잘리면 안 됨),
  //   글자만 있는 열(이름 등)은 MIN 까지 줄이고 말줄임. 최소 너비는 표를 잠깐 1px 로 줄여 브라우저가 계산한 min-content 로
  function colMins(table, n){
    var w = table.style.width, mw = table.style.minWidth;
    table.style.width = '1px'; table.style.minWidth = '0';
    var g = grid(table), mc = [];
    g.cells.forEach(function(m){ if(m.leaf) mc[m.c0] = m.th.getBoundingClientRect().width; });
    table.style.width = w; table.style.minWidth = mw;
    var keep = [], rows = [].concat([].slice.call(table.tBodies[0] ? table.tBodies[0].rows : []), [].slice.call(table.tFoot ? table.tFoot.rows : []));
    gridRows(rows).forEach(function(x){ if(x.cs === 1 && (x.td.classList.contains('ar') || x.td.querySelector('input, select, .hBtn') || (x.td.classList.contains('ac') && x.td.querySelector('.roundBox')))) keep[x.c0] = true; });
    var out = []; for(var i = 0; i < n; i++) out.push(keep[i] && mc[i] ? Math.max(MIN, Math.ceil(mc[i])) : MIN);
    return out;
  }

  // 다시 그려진 표 — 원래 배치로 재고, 기억한 열 너비를 넣고 나머지 열이 남은 너비를 비율대로 나눔
  function reapply(table){
    var mem = table._crsMem; if(!mem || table._crsBusy) return;
    table._crsBusy = true;
    release(table);
    var cs = cols(table), total = cs.reduce(function(a, o){ return a + o.w; }, 0);
    if(total > 0 && table.offsetParent){
      var fixed = 0, restNat = 0;
      cs.forEach(function(o){ if(mem[o.key] != null){ o.nw = mem[o.key]; fixed += o.nw; } else restNat += o.w; });
      if(fixed){
        var f = restNat ? Math.max(0, total - fixed) / restNat : 0;
        apply(table, cs.map(function(o){ return o.nw != null ? o.nw : Math.max(MIN, o.w * f); }));
      }
    }
    table._crsBusy = false;
  }
  function watch(table){
    if(table._crsObs) return;
    table._crsObs = new MutationObserver(function(ms){
      if(table._crsBusy || !table._crsMem) return;
      if(!ms.some(function(m){ return m.target === table.tHead || $(m.target).closest('thead')[0] || [].some.call(m.addedNodes, function(n){ return n.tagName === 'THEAD' || n.tagName === 'TR' && $(n).closest('thead').length; }); })) return;
      cancelAnimationFrame(table._crsRaf);
      table._crsRaf = requestAnimationFrame(function(){ reapply(table); restick(); });
    });
    table._crsObs.observe(table, {childList:true, subtree:true});
  }

  // 마우스가 경계선 근처면 그 경계 왼쪽 열 번호
  function edgeAt(th, x){
    var table = th.closest('table'), m = grid(table).cells.find(function(c){ return c.th === th; }), r = th.getBoundingClientRect(), n = grid(table).n;
    if(!m) return null;
    if(x > r.right - EDGE && m.c1 < n - 1) return {table:table, i:m.c1};
    if(x < r.left + EDGE && m.c0 > 0) return {table:table, i:m.c0 - 1};
    return null;
  }

  var drag = null;
  $(document).on('mousemove', '.fixedTable thead th', function(e){
    if(drag) return;
    this.style.cursor = edgeAt(this, e.clientX) ? 'col-resize' : '';
  });
  $(document).on('mouseleave', '.fixedTable thead th', function(){ if(!drag) this.style.cursor = ''; });
  $(document).on('mousedown', '.fixedTable thead th', function(e){
    if(e.which !== 1) return;
    var at = edgeAt(this, e.clientX); if(!at) return;
    e.preventDefault(); e.stopPropagation();
    var table = at.table, cs = cols(table);
    table._crsBusy = true;
    release(table); var mins = colMins(table, cs.length);   // 원래 배치에서 최소 너비 재고
    apply(table, cs.map(function(o){ return o.w; }));        // 지금 너비로 다시 고정
    table._crsBusy = false;
    drag = {table:table, cs:cs, i:at.i, x:e.clientX, a:cs[at.i].w, b:cs[at.i + 1].w, minA:mins[at.i], minB:mins[at.i + 1]};
    $('body').addClass('crsDragging');
    watch(table);
  });
  $(document).on('mousemove.crs', function(e){
    if(!drag) return;
    var d = e.clientX - drag.x, sum = drag.a + drag.b;
    if(sum < drag.minA + drag.minB) return;   // 두 열 다 최소 너비 — 더 못 줄임
    var a = Math.min(Math.max(drag.minA, drag.a + d), sum - drag.minB);
    var ws = drag.cs.map(function(o){ return o.w; }); ws[drag.i] = a; ws[drag.i + 1] = sum - a;
    drag.table._crsBusy = true; apply(drag.table, ws); drag.table._crsBusy = false;
    drag.ws = ws;
    restick();
  });
  $(document).on('mouseup.crs', function(){
    if(!drag) return;
    var t = drag.table, mem = t._crsMem = t._crsMem || {};
    if(drag.ws){ mem[drag.cs[drag.i].key] = drag.ws[drag.i]; mem[drag.cs[drag.i + 1].key] = drag.ws[drag.i + 1]; }
    drag = null; $('body').removeClass('crsDragging');
  });
  // 창 크기가 바뀌면 원래 배치 기준으로 다시
  $(window).on('resize', function(){ $('.fixedTable table').each(function(){ if(this._crsMem) reapply(this); }); });
})();

/* ── 팝업 좌측 메뉴 접기(아이콘 줄) ──────────────────────────────────────────
   표가 오른쪽으로 넓어질 때 내용 자리를 넓히려고 메뉴를 아이콘만 남기고 접는다.
   - 토글 = 메뉴 오른쪽 경계선(.asideEdge, 이 스크립트가 넣음). 따로 버튼 줄을 두지 않음
       · 커서가 경계선 가까이(30px) 오면 손잡이(.asideKnob)가 나타나 커서 높이를 따라 미끄러짐
       · 클릭 → 토글 / 경계선을 왼쪽으로 밀면 접힘 · 오른쪽으로 밀면 펴짐 / [ 키(입력 중엔 무시)
   - 접힌 동안 메뉴 · 버튼 이름은 오른쪽 글래스 툴팁(data-tip + data-tip-pos="right", glass_engine.js)
     툴팁 엔진이 없는 화면(mapis_lib 기반 등)은 여기서 같은 모양으로 대신 띄움(html.asideTipFb)
   - 강조색(--asideAccent)은 그 화면의 '선택된 메뉴' 테두리색 — 화면마다 테마가 달라도 맞춰짐
   - 상태는 페이지별 localStorage. html.asideMini 를 head 에서 바로 걸어 첫 화면에서 튀지 않게(asideNoAnim)
   - 접고 펴는 애니메이션(0.28s)이 끝나면 resize 를 쏴서 표 고정 열 · 열 너비를 다시 맞춤
   스타일: css/aside_fold.css. 팝업에는 <link css/aside_fold.css> + <script js/aside_fold.js>(jQuery 뒤) 두 줄 */
(function(){
  var KEY = 'asideMini:' + (location.pathname.split('/').pop() || 'index');
  var root = document.documentElement;
  try { if (localStorage.getItem(KEY) === '1') root.classList.add('asideMini', 'asideNoAnim'); } catch(e){}

  function isMini(){ return root.classList.contains('asideMini'); }
  function label($el){ return $.trim($el.clone().find('i, .elnNavHandle').remove().end().text().replace(/\s+/g, ' ')); }   // 아이콘 글자(ligature) 빼고 이름만

  function sync(){
    var on = isMini();
    $('aside.leftAside ul li').each(function(){
      if (on) $(this).attr({'data-tip': label($(this)), 'data-tip-pos': 'right'});
      else $(this).removeAttr('data-tip data-tip-pos');
    });
    $('aside.leftAside .btnArea .hBtn').each(function(){
      var $b = $(this);
      if ($b.data('tipOrig') === undefined) $b.data('tipOrig', $b.attr('data-tip') || '');
      var orig = $b.data('tipOrig');
      if (on) $b.attr({'data-tip': orig || label($b), 'data-tip-pos': 'right'});
      else { $b.removeAttr('data-tip-pos'); if (orig) $b.attr('data-tip', orig); else $b.removeAttr('data-tip'); }
    });
    $('.asideEdge').attr('aria-label', on ? 'Expand menu' : 'Collapse menu');
  }

  // 툴팁 엔진(glass_engine.js 의 glassTipInit + mpm_common.css 스킨)이 없는 화면용 — 같은 모양 · 같은 배치
  function tipFallback(){
    if (!document.querySelector('link[href*="mpm_common.css"]')) root.classList.add('asideTipFb');   // 스킨은 aside_fold.css
    if (typeof window.glassTipInit === 'function') return;   // 엔진 있으면 그쪽이 data-tip 처리
    if (window._glassTipReady) return;
    window._glassTipReady = true;
    var tip = $('<div class="material-tooltip glassTip tlFixedTip"><div class="tooltip-content"></div></div>').appendTo('body')[0];
    $(document).on('mouseover', '[data-tip]', function(e){
      var r = this.getBoundingClientRect();
      tip.firstChild.textContent = this.getAttribute('data-tip');
      tip.classList.add('show');
      var tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = Math.min(r.right + 10, window.innerWidth - tw - 8) + 'px';
      tip.style.top = Math.min(Math.max(8, r.top + r.height / 2 - th / 2), window.innerHeight - th - 8) + 'px';
    }).on('mouseout', '[data-tip]', function(e){
      if (e.relatedTarget && this.contains(e.relatedTarget)) return;
      tip.classList.remove('show');
    });
  }

  function toggle(){
    var on = !isMini();
    root.classList.toggle('asideMini', on);
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch(e){}
    $('.tlFixedTip').removeClass('show');   // 메뉴가 움직이니 떠 있던 툴팁은 닫기
    sync();
    setTimeout(function(){ $(window).trigger('resize'); }, 300);
  }

  $(function(){
    var $aside = $('aside.leftAside').first();
    if (!$aside.length) return;
    var $edge = $('<div class="asideEdge" role="button"><span class="asideKnob"><i class="material-symbols-outlined">chevron_left</i></span></div>').appendTo($aside);
    var edge = $edge[0];
    var act = $aside.find('ul li.active')[0];
    if (act) { var c = getComputedStyle(act).borderTopColor; if (c && !/rgba\(.*,\s*0\)$|transparent/.test(c)) root.style.setProperty('--asideAccent', c); }
    var btn = $aside.find('.btnArea .hBtn')[0];
    if (btn) root.style.setProperty('--asideBtnBw', getComputedStyle(btn).borderLeftWidth);   // 접힌 버튼 아이콘 가운데 계산용(테마마다 1 · 2px)
    tipFallback();
    sync();
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ root.classList.remove('asideNoAnim'); }); });

    // 커서가 경계선 30px 안으로 오면 손잡이가 나타나 커서 높이를 따라감(위아래 끝에선 멈춤).
    // 메뉴를 고르는 동안엔 안 보임 — 접힌 상태의 이름 툴팁과 겹치지 않게
    $aside.on('mouseleave', function(){ if (!root.classList.contains('asideDragging')) $aside.removeClass('asideNear'); })
          .on('mousemove', function(e){
            var r = $aside[0].getBoundingClientRect();
            edge.style.setProperty('--ky', Math.min(Math.max(e.clientY - r.top, 25), r.height - 25) + 'px');
            $aside.toggleClass('asideNear', r.right - e.clientX < 30 || root.classList.contains('asideDragging'));
          });

    // 클릭 = 토글 · 좌우로 밀기 = 접기/펴기 (밀다가 문턱 25px 을 넘는 순간 바로 바뀜)
    var sx = null, done = false;
    edge.addEventListener('pointerdown', function(e){
      if (e.button !== 0) return;
      sx = e.clientX; done = false;
      edge.setPointerCapture(e.pointerId);
      root.classList.add('asideDragging');
      e.preventDefault();
    });
    edge.addEventListener('pointermove', function(e){
      if (sx === null || done) return;
      var dx = e.clientX - sx;
      if ((dx < -25 && !isMini()) || (dx > 25 && isMini())) { done = true; toggle(); }
    });
    function end(e){
      if (sx === null) return;
      if (!done && Math.abs(e.clientX - sx) < 5) toggle();
      sx = null;
      root.classList.remove('asideDragging');
      if (!$aside.is(':hover')) $aside.removeClass('asideNear');
    }
    edge.addEventListener('pointerup', end);
    edge.addEventListener('pointercancel', end);

    // [ 키 — 입력칸 · 모달 열려 있을 땐 무시
    $(document).on('keydown', function(e){
      if (e.key !== '[' || e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if ($('.modal.open').length) return;
      toggle();
    });
  });
})();

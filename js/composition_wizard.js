/* Start New Composition 마법사 (참조 v265 ccWizOpen · ccWizRender · ccWizNext · ccWizCreate) — 리스트 Create 버튼
 *  1 Scenario → 2 Process(Experimental · Commercial · Tolling 만) → 3 General Information → 4 Technical Setup
 *  참조 동작 그대로:
 *   - 시나리오 카드 · Process 라디오는 누르면 선택만 (다음 단계는 Next)
 *   - 고르기 전엔 Next 비활성, Target Compliance Item 고르기 전엔 Create 비활성 + 안내 문구
 *   - 단계 칩은 표시만 (지난 단계 ✓ — 건너뛴 Process 도 지난 단계로 표시)
 *   - 시나리오를 다시 고르면 Process 초기화 (Process 고르는 시나리오는 빈 값, 나머지는 Blend)
 *  만들기 → 상세 팝업을 새 조성으로 엶(?new=1…). Direct Item 경로는 Item Composition, 나머지는 BOM Workspace 에서 시작
 *  데이터: js/composition_scenario.js · 대상 Compliance Item 목록: 리스트 COMPOSITIONS
 */
var WZ = {};
var WZ_STEPS = ['Scenario','Process','General Information','Technical Setup'];
function wzReset(){ WZ = {step:1, sc:null, proc:'', use:[], appl:'', restr:'', chem:'', analog:'', ci:''}; }
function wzOpen(){ wzReset(); wzRender(); M.Modal.getInstance(document.getElementById('ccWizard')).open(); }
function wzHasProc(){ return WZ.sc && SCN[WZ.sc].procChoice; }
function wzNext(){
  if(WZ.step === 1){ if(!WZ.sc) return; WZ.step = wzHasProc() ? 2 : 3; }
  else if(WZ.step === 2){ if(!WZ.proc) return; WZ.step = 3; }
  else if(WZ.step === 3){ wzSaveGi(); WZ.step = 4; }
  wzRender();
}
function wzBack(){
  if(WZ.step === 4) WZ.step = 3;
  else if(WZ.step === 3){ wzSaveGi(); WZ.step = wzHasProc() ? 2 : 1; }
  else if(WZ.step === 2) WZ.step = 1;
  wzRender();
}
function wzSaveGi(){
  WZ.use = $('#ccBody .jsGiUse:checked').map(function(){ return this.value; }).get();
  WZ.appl = $('#giAppl').val(); WZ.restr = $('#giRestr').val(); WZ.chem = $('#giChem').val(); WZ.analog = $('#giAnalog').val();
}
function wzEsc(t){ return $('<div>').text(t == null ? '' : String(t)).html().replace(/"/g, '&quot;'); }

// 단계 칩 (표시만) — 지난 단계 초록 ✓ · 지금 단계 파랑 + 빛 고리 · 남은 단계 흰 칩
function wzSteps(){
  return '<div class="cmpProg mb20">' + WZ_STEPS.map(function(t, i){
    var n = i + 1, done = n < WZ.step, cur = n === WZ.step;
    return (i > 0 ? '<span class="ln'+(n <= WZ.step ? ' done' : '')+'"></span>' : '')
         + '<span class="st off'+(done ? ' done' : (cur ? ' ing cur' : ''))+'"><i class="material-icons">'+(done ? 'check_circle' : (cur ? 'play_circle_outline' : 'radio_button_unchecked'))+'</i>'+n+'. '+t+'</span>';
  }).join('') + '</div>';
}
function wzTit(t, tip){ return '<div class="cardSubTit mb10">'+t+(tip ? ' <i class="material-icons helpTooltip" data-tip="'+tip+'">help</i>' : '')+'</div>'; }
function wzPick(k, on){
  return '<div class="cmpCard ccPick'+(on ? ' ing' : '')+'" data-sc="'+k+'">'
       // 체크 아이콘은 늘 자리를 잡아 두고 선택된 카드만 보이게 — 고를 때 카드 크기가 변하지 않게
       +   '<div class="cmpCardTop"><span class="cmpCardName">'+SCN[k].label+'</span><i class="material-icons ccPickOk">check_circle</i></div>'
       +   '<div class="ccPickDesc">'+SCN[k].desc+'</div>'
       + '</div>';
}
function wzRow(lbl, val){ return '<div class="row"><div class="col s3 ar pl0">'+lbl+'</div><div class="col s9 val">'+val+'</div></div>'; }
function wzInput(id, val, ph, list){ return '<div class="aniInput"><input type="text" class="browser-default" id="'+id+'" value="'+wzEsc(val)+'" placeholder="'+ph+'"'+(list ? ' list="'+list+'"' : '')+' autocomplete="off"><span class="focus-border"></span></div>'; }
function wzList(id, opts){ return '<datalist id="'+id+'">'+opts.map(function(o){ return '<option value="'+wzEsc(o)+'">'; }).join('')+'</datalist>'; }
function wzSel(id, opts, cur, ph){
  return '<select class="browser-default ccSel" id="'+id+'"><option value="">'+ph+'</option>'
       + opts.map(function(o){ return '<option'+(o === cur ? ' selected' : '')+'>'+o+'</option>'; }).join('')+'</select>';
}
function wzRadio(name, val, label, on){ return '<label><input class="with-gap mocha25" name="'+name+'" type="radio" value="'+val+'"'+(on ? ' checked' : '')+'/><span>'+label+'</span></label>'; }

// 단계가 바뀔 때 모달 높이 — 지난 높이에서 새 높이로 이어서 움직임(끊기지 않게), 새 내용은 살짝 페이드인
var WZ_MORPH_MS = 300;
function wzMorph(body, from){
  // 목표 = 실제로 보일 높이(낮은 화면에선 모달 최대 높이에 맞춰 잘린 값) — 그래야 끝까지 감속하며 멈춤
  clearTimeout(body._wzMorphT);
  $(body).css({transition:'none', height:''});
  var to = body.getBoundingClientRect().height;
  if(Math.abs(to - from) < 2){ $(body).removeClass('ccMorph'); return; }
  $(body).addClass('ccMorph').css({transition:'none', height:from+'px'});
  body.offsetHeight;   // 시작 높이 고정
  $(body).css({transition:'height '+WZ_MORPH_MS+'ms cubic-bezier(.2,.8,.2,1)', height:to+'px'});
  body._wzMorphT = setTimeout(function(){ $(body).removeClass('ccMorph').css({transition:'', height:''}); }, WZ_MORPH_MS + 20);
}

function wzRender(){
  var body = document.getElementById('ccBody'), animate = $('#ccWizard').hasClass('open') && WZ._shown !== WZ.step;
  var from = body.getBoundingClientRect().height;
  WZ._shown = WZ.step;
  var h = wzSteps(), s = WZ.sc ? SCN[WZ.sc] : null;
  if(WZ.step === 1){
    h += wzTit('Business Scenario — what are you creating?')
       + '<div class="cmpGrid ccGrid">' + SCN_ORDER.map(function(k){ return wzPick(k, WZ.sc === k); }).join('') + '</div>';
  } else if(WZ.step === 2){
    // 참조의 Blend / Partial Reaction 설명 상자는 design-note(설계 메모 — Design Notes 켤 때만 보임)라 화면엔 안 넣음
    h += wzTit('Composition Process — '+s.label)
       + '<div class="ccRadios">'
       +   wzRadio('ccProc', 'BLEND', 'Blend <span class="grey-text ml5">— '+PROC.BLEND.desc+'</span>', WZ.proc === 'BLEND')
       +   wzRadio('ccProc', 'PARTIAL_REACTION', 'Partial Reaction <span class="grey-text ml5">— '+PROC.PARTIAL_REACTION.desc+'</span>', WZ.proc === 'PARTIAL_REACTION')
       + '</div>';
  } else if(WZ.step === 3){
    var use = GI_USE.map(function(u){ return '<label class="mr30"><input type="checkbox" class="filled-in jsGiUse" value="'+u+'"'+(WZ.use.indexOf(u) > -1 ? ' checked' : '')+'/><span>'+u+'</span></label>'; }).join('');
    h += wzTit('General Information', 'Flows to MERP · SDS country field excluded · saved on Next. Controlled suggestions are demo values — final MERP-aligned master lists are TBD.')
       + '<div class="inputArea">'
       + wzRow('Product Use', use)
       + wzRow('Product Application', wzInput('giAppl', WZ.appl, 'Intended / recommended use (type or pick)', 'dlAppl'))
       + wzRow('Restricted Use', wzInput('giRestr', WZ.restr, 'e.g. not for food-contact applications (optional)', 'dlRestr'))
       + wzRow('Chemical Characterisation', wzSel('giChem', GI_CHEM, WZ.chem, '— select —'))
       + wzRow('Analogous Product', wzInput('giAnalog', WZ.analog, 'Search trade name / SKU', 'dlAnalog'))
       + '</div>' + wzList('dlAppl', GI_APPL) + wzList('dlRestr', GI_RESTR) + wzList('dlAnalog', COMPOSITIONS.map(function(c){ return c.name; }));
  } else {
    var proc = WZ.proc || 'BLEND';
    var ci = '<select class="browser-default ccSel'+(WZ.ci ? '' : ' ccReq')+'" id="giCi"><option value="">— select Target Compliance Item —</option>'
           + '<optgroup label="Existing Compliance Item">'
           + COMPOSITIONS.map(function(c){ return '<option value="'+c.id+'"'+(WZ.ci === c.id ? ' selected' : '')+'>'+c.id+' · '+c.name+'</option>'; }).join('')
           + '</optgroup><optgroup label="NPI / Pre-commercial">'
           + '<option value="CI-NPI-2050"'+(WZ.ci === 'CI-NPI-2050' ? ' selected' : '')+'>CI-NPI-2050 · New Elastomer Y</option>'
           + '<option value="CI-NPI-NEW"'+(WZ.ci === 'CI-NPI-NEW' ? ' selected' : '')+'>+ New NPI Compliance Context</option>'
           + '</optgroup></select>';
    var rows = SCN_STAGES.map(function(st){
      var v = STAGE_VAL[stageVal(WZ.sc, proc, st.key)];
      return '<tr'+(v[1] === 'N/A' ? ' class="ccNa"' : '')+'><td class="al">'+st.label+'</td><td class="ac"><span class="roundBox '+v[0]+'">'+v[1]+'</span></td></tr>';
    }).join('');
    // 참조 순서: Target Compliance Item → Technical Context · Process → 적용 단계 표 → Creation Basis(첫 항목 기본)
    //   (참조의 Tolling 안내 상자도 design-note 라 화면엔 안 넣음)
    h += wzTit('Technical Setup')
       + '<div class="inputArea">'
       + wzRow('Target Compliance Item <span class="red-text">*</span> <i class="material-icons helpTooltip" data-tip="Required — a Composition is owned by a Compliance Item">help</i>', ci)
       + wzRow('Technical Context', '<span class="fontM">'+s.ctx+(s.mode ? ' · '+s.mode : '')+'</span><span class="grey-text ml20 mr5">Process</span><span class="fontM">'+(PROC[proc] ? PROC[proc].label : proc)+'</span>')
       + '</div>'
       + '<div class="fixedTable hBorderTable vMiddle"><table><colgroup><col style="width:auto;"><col style="width:180px;"></colgroup>'
       + '<thead><tr><th class="al">Applicable Stage</th><th class="ac">This Scenario</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
       + '<div class="inputArea mt10">'
       + wzRow('Creation Basis <i class="material-icons helpTooltip" data-tip="Where the starting values come from">help</i>',
               '<div class="ccRadios">'+BASIS_BY_CTX[s.ctx].map(function(b, i){ return wzRadio('ccBasis', b, b, i === 0); }).join('')+'</div>')
       + '</div>';
  }
  $('#ccBody').html(h).scrollTop(0);
  if(animate){ wzMorph(body, from); $(body).children().not('.cmpProg').addClass('ccFadeIn'); }
  wzFoot();
}
// 아래 버튼 줄 (Back · Next / Create) — 선택만 바뀔 땐 본문은 그대로 두고 이것만 다시 그림
function wzFoot(){
  var f = '';
  if(WZ.step > 1) f += '<a href="javascript:;" class="waves-effect hBtn hGrey jsWzBack"><i class="material-icons left">arrow_back</i><span class="label">Back</span></a>';
  if(WZ.step < 4){
    var off = (WZ.step === 1 && !WZ.sc) || (WZ.step === 2 && !WZ.proc);
    // Next 는 화살표가 글자 오른쪽 — hBtn 기본 여백(아이콘 왼쪽 기준)을 거울처럼 뒤집음
    f += '<a href="javascript:;" class="waves-effect waves-light hBtn hViva ml10 jsWzNext'+(off ? ' disabled' : '')+'"><span class="label ml10 mr5">Next</span><i class="material-icons mr0">arrow_forward</i></a>';
  } else {
    f += (WZ.ci ? '' : '<span class="ccHint ml10">Select a Target Compliance Item</span>')
       + '<a href="javascript:;" class="waves-effect waves-light hBtn hBlue ml10 jsWzCreate'+(WZ.ci ? '' : ' disabled')+'"><i class="material-icons left">add</i><span class="label">Create Composition</span></a>';
  }
  $('#ccFoot').html(f);
}

// 만들기 → 상세 팝업(새 조성)
function wzCreate(){
  if(!WZ.ci){ glassToast('Select a Target Compliance Item before creating the Composition', 'warn'); return; }
  var s = SCN[WZ.sc];
  var basis = $('#ccBody input[name="ccBasis"]:checked').val() || '';
  M.Modal.getInstance(document.getElementById('ccWizard')).close();
  var c = COMPOSITIONS.find(function(x){ return x.id === WZ.ci; });
  var nm = c ? '['+c.id+'] '+c.name : (WZ.ci === 'CI-NPI-2050' ? '[CI-NPI-2050] New Elastomer Y' : '[CI-NPI-NEW] New NPI Compliance Context');
  var q = {new:1, sc:WZ.sc, proc:WZ.proc || 'BLEND', ci:WZ.ci, nm:nm,
           card:(s.ctx === 'DIRECT_ITEM' ? 'pjContCard_4' : 'pjContCard_2'), basis:basis,
           use:WZ.use.join(', '), appl:WZ.appl || '', restr:WZ.restr || '', chem:WZ.chem || '', analog:WZ.analog || ''};
  window.open('apis_composition_pop.html?'+$.param(q), '', 'width=1520, height=880, toolbar=no, menubar=no, scrollbars=yes, resizable=yes');
}

$(function(){
  var el = document.getElementById('ccWizard'); if(!el) return;
  M.Modal.init(el, {
    onOpenStart: function(){ $('header, aside, .contArea').addClass('modalBlur'); },
    onCloseStart: function(){ $('header, aside, .contArea').removeClass('modalBlur'); }
  });
  $('#ccNewBtn').on('click', wzOpen);
  // 시나리오 카드 — 선택만 (Process 는 다시 고르게 초기화)
  $('#ccBody').on('click', '.ccPick', function(){
    WZ.sc = $(this).data('sc'); WZ.proc = SCN[WZ.sc].procChoice ? '' : 'BLEND';
    $(this).addClass('ing').siblings('.ccPick').removeClass('ing'); wzFoot();
  });
  $('#ccBody').on('change', 'input[name="ccProc"]', function(){ WZ.proc = this.value; wzFoot(); });
  $('#ccBody').on('change', '#giCi', function(){ WZ.ci = this.value; wzRender(); });
  $('#ccFoot').on('click', '.jsWzBack', wzBack);
  $('#ccFoot').on('click', '.jsWzNext', wzNext);
  $('#ccFoot').on('click', '.jsWzCreate', wzCreate);
  if(window.glassTrack){
    $('#ccBody').on('mousemove', '.ccPick', glassTrack);
    $('#ccBody').on('mouseleave', '.ccPick', function(){ if(typeof glassClear === 'function') glassClear(this); });
  }
});

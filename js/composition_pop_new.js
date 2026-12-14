/* 새 조성 — 리스트 Start New Composition 마법사에서 연 팝업(?new=1&sc=&proc=&ci=&nm=&basis=&use=&appl=&restr=&chem=&analog=&card=)
 *  참조 v265 ccWizCreate 뒤 화면에 실제로 보이는 것만 옮김 (design-note 는 설계 메모라 제외):
 *   - 시나리오 정보(참조 renderCcBanner 배너 내용) — mapis 는 Basic Data 카드의 행을 이걸로 대치 (hoo 2026-12-08)
 *       기존 Basic Data 행은 양산 배합에서 불러오는 값이라 새 조성엔 없음 · 배너의 Clear 도 두지 않음
 *   - N/A 단계는 메뉴 · 카드 숨김(ccApplyNav) — Direct Item = BOM Workspace · Input 없음
 *   - Blend = 반응 구역(Reagents · Reaction Scheme · Reaction Products) 숨김
 *   - Direct Item = Item Composition 이 Master 만 · 플랜트 Update 대신 "Direct Item · single item" 칩(renderITC _dit)
 *   - Tolling = CBOM 합계 100% 미만도 유효(부분 CBOM)
 *   - BOM Workspace 범위 = 대상 CI → 표준 BOM 마다 No Active CBOM, 열린 초안은 새 CBOM v1 (승인되면 그게 Active)
 *   - 시작 카드: Direct Item → Item Composition, 나머지 → BOM Workspace (+ 토스트)
 *  상태는 그대로. Version History 는 비움 — 새 CI 의 CBOM 엔 승인 이력이 없음 (2026-12-14, 결재 단위 = CBOM)
 */
var CMP_QS = new URLSearchParams(location.search);
var CMP_ACTIVE = null;
(function(){
  var sc = CMP_QS.get('sc');
  if(CMP_QS.get('new') !== '1' || !SCN[sc]) return;
  var s = SCN[sc];
  CMP_ACTIVE = {sc:sc, label:s.label, ctx:s.ctx, mode:s.mode || null,
                proc:s.procChoice && CMP_QS.get('proc') === 'PARTIAL_REACTION' ? 'PARTIAL_REACTION' : 'BLEND',
                ci:CMP_QS.get('ci') || '', basis:CMP_QS.get('basis') || '',
                gi:{use:CMP_QS.get('use'), appl:CMP_QS.get('appl'), restr:CMP_QS.get('restr'), chem:CMP_QS.get('chem'), analog:CMP_QS.get('analog')}};
  CMP_ACTIVE.direct = s.ctx === 'DIRECT_ITEM';
  // 카드 렌더 전에 정해 둘 것 — Direct Item 은 Item 표를 Master 만, N/A 카드는 결재 요청에서 빠짐
  // 새 CI 엔 Override CBOM 도 없음 — 플랜트마다 Plant Default 맥락 하나만
  if(typeof BW_CTX !== 'undefined') BW_CTX = bwPlantCtx();
  if(CMP_ACTIVE.direct && typeof IT !== 'undefined'){ IT.direct = true; IT.master = true; IT.show = {}; BW_CTX.forEach(function(c){ IT.show[c.key] = false; }); }
  // 작업 범위 = 대상 CI (참조 WORK_CONTEXT.targetComplianceItemId) — 이 CI 엔 Active CBOM 이 없음:
  //   표준 BOM 마다 No Active CBOM · Applicable Active CBOM 비어 있음 · 열린 초안 = 새 CBOM v1 (참조 화면 그대로)
  if(cnSv('cbom') !== 'na' && typeof BW_CTX !== 'undefined'){
    BW_CTX.forEach(function(c){ c.noActive = true; BW_SEL.cb[c.key] = false; });
    Object.keys(BW_DRAFT).forEach(function(k){ BW_DRAFT[k].ver = 'v1'; BW_DRAFT[k].code = 'CB-'+CMP_ACTIVE.ci+'-'+k+'-001';
      if(/^Manual/.test(CMP_ACTIVE.basis)) BW_DRAFT[k].basis = 'MANUAL'; });   // Creation Basis = Manual → 표 위 Add Ingredient (bwRenderAddBtn)
  }
  if(typeof REF_REV !== 'undefined') REF_REV = [];
  if(cnSv('cbom') === 'na') window.bwApItems = function(){ return []; };
  if(cnSv('input') === 'na') window.inApItems = function(){ return []; };
})();
function cnSv(k){ return stageVal(CMP_ACTIVE.sc, CMP_ACTIVE.proc, k); }
function cnEsc(t){ return $('<div>').text(t == null ? '' : String(t)).html(); }

// 새 조성 Basic Data — 참조 renderCcBanner 의 항목 · 표시 규칙 그대로, 기존 Basic Data 행 자리에 대치
//   Compliance Item · Scenario · Process · Context → Applicable Stages(9칸 한 줄) → General Information (hoo 2026-12-08 정리)
function cnBasic(){
  var a = CMP_ACTIVE;
  // 단계 칸: 칩 = 마법사 Technical Setup 표와 같은 값(Required · Conditional · Optional · Partial · TBD · N/A), General Information 은 입력 끝 ✓
  function cell(name, chip, cls, na){ return '<div class="cnStage'+(na ? ' na' : '')+'"><span class="roundBox '+cls+'">'+chip+'</span><span class="cnNm">'+name+'</span></div>'; }
  var stages = cell('General Information', '<i class="material-icons">check</i>', 'bdGreen')
             + SCN_STAGES.map(function(st){ var k = cnSv(st.key), sv = STAGE_VAL[k]; return cell(st.label, sv[1], sv[0], k === 'na'); }).join('');
  function v(t){ return cnEsc(t) || '—'; }
  function row2(l1, v1, l2, v2){ return '<div class="row"><div class="col s2 ar pl0">'+l1+'</div><div class="col s4 val">'+v1+'</div><div class="col s2 ar pl0">'+(l2 || '')+'</div><div class="col s4 val">'+(v2 || '')+'</div></div>'; }
  var ci = (CMP_QS.get('nm') || a.ci).replace(/^\[([^\]]+)\]\s*/, '$1 · ');
  return '<div class="inputArea">'
       +   row2('Compliance Item', v(ci), 'Business Scenario', cnEsc(a.label))
       +   row2('Process', PROC[a.proc] ? PROC[a.proc].label : a.proc,'Technical Context', a.ctx+(a.mode ? ' · '+a.mode : ''))
       +   row2('Creation Basis', v(a.basis), 'Next Required Stage', scnNextStage(a.sc, a.proc))
       + '</div>'
       + '<div class="cardSubTitArea mt30"><div class="cardSubTit">Applicable Stages</div></div>'
       + '<div class="cnStages mt15">'+stages+'</div>'
       + '<div class="cardSubTitArea mt30"><div class="cardSubTit">General Information</div></div>'
       + '<div class="inputArea mt10">'
       +   row2('Product Use', v(a.gi.use), 'Product Application', v(a.gi.appl))
       +   row2('Restricted Use', v(a.gi.restr), 'Chemical Characterisation', v(a.gi.chem))
       +   row2('Analogous Product', v(a.gi.analog))
       + '</div>';
}

// N/A 단계 숨김 — 메뉴 · 카드 (참조 ccApplyNav)
function cnApply(){
  function card(id, show){ $('#'+id).toggle(show); $('.menu-item[data-target="'+id+'"]').toggleClass('menuNa', !show); }
  card('pjContCard_2', cnSv('cbom') !== 'na');
  card('pjContCard_3', cnSv('input') !== 'na');
  card('pjContCard_5', cnSv('mono') !== 'na');
  $('#pjContCard_3 .jsRxnOnly').toggle(cnSv('rxn') !== 'na');
}

$(function(){
  if(!CMP_ACTIVE) return;
  if(CMP_QS.get('nm')) $('header .statusTit .tit').text(CMP_QS.get('nm'));
  $('#pjContCard_1 > .cardTit2').next().html(cnBasic());   // 양산 배합 Basic Data 행 → 새 조성 정보
  cnApply();   // 카드 내용(Item Master 만 · Tolling 합계)은 CMP_ACTIVE 가 먼저 정해져 있어 첫 렌더부터 반영됨
  var lbl = CMP_ACTIVE.label;
  setTimeout(function(){ glassToast('New Composition · '+lbl, 'ok', 3000); }, 400);
});

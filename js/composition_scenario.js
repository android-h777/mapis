/* Composition — Business Scenario · Process · 단계 적용 매트릭스 (리스트 마법사 · 상세 팝업 공용)
 * 출처: Composition Management Tool v265 / Guide v12 — Start New Composition (CC_SCENARIOS · SCENARIO_CAPABILITIES) + 수정 요청 18장
 * Start New Composition 에서 고르는 시나리오는 5개(SCN_ORDER). MPM Commercial / Intermediate 는 여기서 시작하지 않음 —
 *   이미 Material / Plant 가 정해져 있으니 Overview(리스트) → BOM Workspace 의 Create Revision · + New CBOM 으로 들어감 (단계 적용 값은 그대로 둠)
 * basis = 시나리오별 Creation Basis 선택지(첫 항목이 기본) — 없으면 Technical Context 기본값(BASIS_BY_CTX)
 * 단계 값: req(Required) · cond(Conditional) · opt(Optional) · partial(Partial allowed) · tbd(TBD) · na(N/A) · proc(Process 따라)
 */
var SCN = {
  experimental: { label:'Experimental',                            desc:'R&D / design · Formulation-based',                       ctx:'FORMULATION', procChoice:true,
                  st:{ mfg:'na',  cbom:'req',     input:'req',     rxn:'proc', item:'req', assess:'cond', mono:'cond', phys:'req' } },
  commercial:   { label:'MPM Commercial Product / Intermediate',   desc:'Manufactured at a Momentive plant',                      ctx:'PLANT',       procChoice:true,
                  st:{ mfg:'req', cbom:'req',     input:'req',     rxn:'proc', item:'req', assess:'cond', mono:'cond', phys:'req' } },
  thirdparty:   { label:'3rd Party Material (ROH · buy / resell)', desc:'Purchased & resold · supplier composition',              ctx:'DIRECT_ITEM', procChoice:false,
                  basis:['Supplier / Vendor composition','Manual — enter from scratch'],
                  st:{ mfg:'na',  cbom:'na',      input:'na',      rxn:'na',   item:'req', assess:'cond', mono:'cond', phys:'req' } },
  tolling:      { label:'Tolling Material',                        desc:'External / toller manufacturing · partial composition', ctx:'PLANT',       procChoice:true, mode:'TOLLING',
                  basis:['Manufacturing BOM','Existing Composition BOM (another plant)','Toller Partial Composition','Manual'],
                  st:{ mfg:'opt', cbom:'partial', input:'partial', rxn:'tbd',  item:'req', assess:'cond', mono:'cond', phys:'req' } },
  customcolor:  { label:'Custom Color Sealant',                    desc:'Plant blend · no reaction',                              ctx:'PLANT',       procChoice:false,
                  st:{ mfg:'req', cbom:'req',     input:'req',     rxn:'na',   item:'req', assess:'cond', mono:'cond', phys:'req' } },
  waste:        { label:'Waste / In-process Sample',               desc:'Technology / analytical composition',                    ctx:'DIRECT_ITEM', procChoice:false,
                  basis:['Technology / Analytical composition','Manual — enter from scratch'],
                  st:{ mfg:'na',  cbom:'na',      input:'na',      rxn:'na',   item:'req', assess:'cond', mono:'tbd',  phys:'req' } }
};
var SCN_ORDER = ['experimental','thirdparty','tolling','customcolor','waste'];
function scnBasis(sc){ var s = SCN[sc]; return s.basis || BASIS_BY_CTX[s.ctx]; }
// 다음에 해야 할 단계 — 만들고 처음 들어가는 작성 단계 (Direct Item = Item, 나머지 = Composition BOM)
function scnNextStage(sc, proc){
  var k = ['cbom', 'input', 'item'].find(function(x){ return stageVal(sc, proc, x) !== 'na'; });
  return SCN_STAGES.find(function(s){ return s.key === k; }).label;
}

// Process — Experimental · Commercial · Tolling 만 고름, 나머지는 Blend 로 동작
var PROC = {
  BLEND:            { label:'Blend',            desc:'physical mixture, no reaction' },
  PARTIAL_REACTION: { label:'Partial Reaction', desc:'reaction chemistry applies' }
};

// General Information — 데모 값(최종 MERP 마스터 목록은 TBD)
var GI_USE   = ['Consumer','Industrial','Professional'];
var GI_APPL  = ['Sealant','Adhesive','Coating','Antifoam','Release agent','Water repellent','Lubricant','Elastomer','Emulsifier','Additive','Other'];
var GI_RESTR = ['None','Not for food-contact applications','Not for medical / implant use','Not for cosmetic use','Not for toys / childcare articles','Other'];
var GI_CHEM  = ['Silicone sealant','Antifoam emulsion','Aminofunctional silane','Silicone fluid','Silicone elastomer','Silicone emulsion','Other'];
// Creation Basis — Technical Context 별 (첫 항목이 기본)
var BASIS_BY_CTX = {
  FORMULATION: ['Copy an existing Design / Formulation CBOM','Manual — enter from scratch'],
  PLANT:       ['Manufacturing BOM','Existing Composition BOM (another plant)','Manual'],
  DIRECT_ITEM: ['Supplier / Vendor composition','Manual — enter from scratch']
};

// 단계 이름 (Technical Setup 표 · 팝업 Basic Data 공용)
var SCN_STAGES = [
  { key:'mfg',    label:'Manufacturing BOM' },
  { key:'cbom',   label:'Composition BOM' },
  { key:'input',  label:'Input Composition' },
  { key:'rxn',    label:'Reaction Details' },
  { key:'item',   label:'Item Composition' },
  { key:'assess', label:'Technical Assessment (SiH / PCAA)' },
  { key:'mono',   label:'Monomer / Polymer Breakdown' },
  { key:'phys',   label:'Physical Properties' }
];
var STAGE_VAL = {
  req:     ['bdGreen', 'Required'],
  cond:    ['bdBlue',  'Conditional'],
  opt:     ['bdBlue',  'Optional'],
  partial: ['bdOrange','Partial'],
  tbd:     ['bdOrange','TBD'],
  na:      ['bdGray',  'N/A']
};

// 시나리오 + Process → 단계 값 (rxn 은 Process 따라, Blend 면 N/A · Tolling 은 Process 와 상관없이 TBD)
function stageVal(sc, proc, key){
  var s = SCN[sc] || SCN.commercial, v = s.st[key];
  if(key === 'rxn' && v === 'tbd') return 'tbd';
  if(key === 'rxn' && proc !== 'PARTIAL_REACTION') return 'na';
  if(v === 'proc') v = 'req';
  return v;
}

// EU REACH — 예시 데이터 · 판단 문구 (2026-12-18)
//   원료 Current P/E 는 실제로는 MERP PS 에서 옴 — 여기선 이 제품(E14P60K PDMS) 원료에 맞춘 가상 값.
//   판단 문구 = 요청서가 애매해서 정한 곳. 회의 뒤 결정이 바뀌면 이 표의 한 줄만 고침 (화면 빨간 느낌표 아이콘 · List 모달이 여기서 읽음)

// 원료(cid = BOM Workspace 원료 cid)별 Current — st: ACTIVE 만 계산에 씀(판단 U3). null = 아직 만들지 않음(Not Created)
var RC_ING = {
  '005786':  {P:{ver:'v2', st:'ACTIVE', rows:[{sid:'SU-005786', conc:99.8, ct:'Active'}, {sid:'SU-00D5', conc:0.2, ct:'Active'}]},
              E:{ver:'v3', st:'ACTIVE', rows:[{sid:'SU-005786', conc:99.8}, {sid:'SU-00D5', conc:0.2}]}},
  'SUB-D5':  {P:{ver:'v1', st:'ACTIVE', rows:[{sid:'SU-00D5', conc:100, ct:'Active'}]},
              E:{ver:'v1', st:'ACTIVE', rows:[{sid:'SU-00D5', conc:100}]}},
  '079840':  {P:null,                                                                       // KOH — Precursor 없음 → EU REACH 로 Fallback
              E:{ver:'v2', st:'ACTIVE', rows:[{sid:'SU-001310', conc:45}, {sid:'SU-007732', conc:55}]}},
  '091650':  {P:{ver:'v1', st:'ACTIVE', rows:[{sid:'SU-000107', conc:100, ct:'Active'}]},
              E:{ver:'v1', st:'ACTIVE', rows:[{sid:'SU-000107', conc:100}]}},
  'ADD-SA2': {P:{ver:'v1', st:'DRAFT', rows:[{sid:'SU-009016', conc:100, ct:'Active'}]},     // Precursor 는 Draft 뿐 → Fallback (판단 U3)
              E:{ver:'v1', st:'ACTIVE', rows:[{sid:'SU-009016', conc:100}]}},
  '126624':  {P:{ver:'v1', st:'ACTIVE', rows:[{sid:'SU-112945', conc:100, ct:'Active'}]},
              E:{ver:'v1', st:'ACTIVE', rows:[{sid:'SU-112945', conc:100}]}}
  // 006532 · 005816 · 079974 (Process Aid) · 171204 (CI 없는 원료) — 데이터 없음. 포함 Type 으로 바꾸면 그 Kind 가 BLOCK
};

// 이 Compliance Item 의 Current — 옛 Monomer Composition v1 값을 옮김 (Precursor = Precursor, EU REACH = Monomer / REACH)
var RC_CUR = {
  P:{rev:1, src:'CB-E14P60K-LV01-001 v4', at:'2026-04-28', rows:[
    {sid:'SU-005786', conc:83.9512, ct:'Active'}, {sid:'SU-00D5', conc:15.6211, ct:'Active'},
    {sid:'SU-000107', conc:0.4120, ct:'Active'},  {sid:'SU-007732', conc:0.1596, ct:'Active'}]},
  E:{rev:1, src:'CB-E14P60K-LV01-001 v4', at:'2026-04-28', rows:[
    {sid:'SU-005786', conc:100.2104}, {sid:'SU-00D5', conc:0}, {sid:'SU-000107', conc:0}, {sid:'SU-007732', conc:0}]}
};

// Downstream Legal Compositions — MERP 소유, 읽기 전용 (옛 Monomer 카드에서 옮김, 판단 J5)
var RC_LEGAL = [
  {jur:'EU', reg:'EU REACH',   st:'Current'},
  {jur:'UK', reg:'UK REACH',   st:'Current'},
  {jur:'US', reg:'US TSCA',    st:'Generated'},
  {jur:'JP', reg:'JP CSCL',    st:'Under Review'},
  {jur:'KR', reg:'KR K-REACH', st:'Pending'},
  {jur:'TW', reg:'TW TCSCA',   st:'Pending'}
];
var RC_LEGAL_CLS = {'Current':'bdGreen', 'Generated':'bdBlue', 'Under Review':'bdOrange', 'Pending':'bdGray'};

// 판단 목록 — {t:주제, d:지금 화면이 하는 것, o:다른 안, q:확인할 곳}. 문구는 검토 후 직접 고쳐 씀
var REACH_JUDGE = {
  '1':{t:'결과 반올림', d:'성분별 값을 소수 4자리로 반올림하되, 반올림한 값의 합이 정확한 합계를 반올림한 값과 같도록 나머지가 큰 성분부터 0.0001씩 나눠 줍니다(Standard Normalization과 같은 방식). 합계를 100으로 맞추지는 않습니다. 가이드는 최종값만 성분마다 4자리로 반올림하자고 제안하면서 요청 측 확인으로 남겨 두었습니다.', o:'가이드 제안대로 성분마다 따로 반올림(실제 100이 99.9999로 보여 Precursor 검사에 걸릴 수 있음), 또는 그렇게 반올림하고 검사에만 허용 오차를 둠.', q:'요청 측 #08'},
  '2':{t:'쓰는 원료 데이터', d:'원료의 Current Active Precursor / EU REACH만 씁니다. 가이드는 Source가 없거나 쓸 수 없으면 BLOCK이라고만 해서, Draft나 빈 버전은 없는 것으로 보고, Precursor는 EU REACH로 대신하고 EU REACH는 BLOCK합니다.', o:'최신 Draft도 허용, 또는 Active가 아니면 모두 BLOCK.', q:'요청 측 (쓸 수 있는 원본)'},
  '3':{t:'사유(근거)', d:'Manual Update이거나, 복사한 값에서 실제로 바뀐 것(농도, 성분 추가나 삭제, Type 선택)이 있으면 사유가 필수입니다. 복사한 값으로 되돌리면 필수가 풀립니다. 가이드의 "adjustment"를 이렇게 읽었습니다.', o:'항상 필수, 또는 필수 아님.', q:'요청 측 (근거 규칙, 가이드에는 제안으로만 적혀 있음)'},
  '4':{t:'Kind별로 다른 성분', d:'Precursor와 EU REACH의 성분 목록이 달라도 됩니다(가이드는 차이 처리를 확인 사항으로 둠). 표에는 두 목록을 합쳐 보여 주고, 각 Kind는 자기 행만 저장합니다.', o:'두 Kind의 성분 목록을 같게 강제.', q:'요청 측 #05'},
  '5':{t:'결재 단위', d:'저장한 REACH Update는 Plant(CBOM), Master 요청과 따로인 REACH 전용 결재를 거쳐 Current가 되고, 조성당 열린 요청은 하나라는 규칙에서도 빠집니다. 원본이 Working Draft CBOM이면 저장은 되지만 상신은 그 CBOM이 승인된 뒤에만 됩니다. 가이드는 결재를 범위 밖으로 두었습니다.', o:'열려 있는 Plant CBOM 요청에 함께 넣기(예전 Monomer처럼), 또는 요청 하나 규칙 안에 드는 REACH 요청.', q:'설계자, 요청 측'},
  '6':{t:'품목 고정', d:'이 창을 연 품목만 다룹니다. 다른 품목은 이 탭이 아니라 목록에서 찾습니다.', o:'탭 안에서 품목 검색(요청 프로토타입처럼).', q:'설계자'},
  '7':{t:'Basic Data 카드 없음', d:'이 탭에서는 Basic Data를 숨기고, 품목과 사이트를 Source CBOM 위에 보여 줍니다.', o:'다른 탭처럼 Basic Data 표시.', q:'설계자'},
  '8':{t:'Legal Composition 위치', d:'Downstream Legal Compositions는 요청 측 #11이 정해질 때까지 REACH 결재 아래에 읽기 전용으로 둡니다.', o:'없애기, 또는 Plant 탭에 남기기.', q:'요청 측 #11'},
  '9':{t:'저장', d:'왼쪽 Save 버튼은 열려 있는 것을 REACH Draft까지 모두 저장합니다. Kind마다 있는 Save Draft는 그 Kind만 저장합니다(가이드).', o:'둘 중 하나만.', q:'설계자'}
};
function rcJudgeTip(id){ var j = REACH_JUDGE[id]; return '[판단 '+id+'] '+j.t+'\n현재: '+j.d+'\n다른 안: '+j.o+'\n확인할 곳: '+j.q; }

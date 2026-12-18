// EU REACH — 예시 데이터 (2026-12-18)
//   원료 Current P/E 는 실제로는 MERP PS 에서 옴 — 여기선 이 제품(E14P60K PDMS) 원료에 맞춘 가상 값.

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


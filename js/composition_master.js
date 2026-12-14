/* 공용 마스터 — Composition 상세 팝업 · Reaction Template Master 가 같이 씀 (canonical identity 는 여기서 검색해 고르기만, 자유 입력 없음) */
// 성분 마스터 (Substance Master) — 예외 성분은 여기서 골라서만 추가. id = Canonical ID(SU No.)
var CMP_SUBM = [
  {id:'SU-005786', name:'Octamethylcyclotetrasiloxane (D4)',        cas:'556-67-2',    ec:'209-136-7'},
  {id:'SU-00D5',   name:'Decamethylcyclopentasiloxane (D5)',        cas:'541-02-6',    ec:'208-764-9'},
  {id:'SU-00D6',   name:'Dodecamethylcyclohexasiloxane (D6)',       cas:'540-97-6',    ec:'208-762-8'},
  {id:'SU-070131', name:'Hydroxyl-terminated polydimethylsiloxane', cas:'70131-67-8',  ec:'274-408-4'},
  {id:'SU-063148', name:'Polydimethylsiloxane',                     cas:'63148-62-9',  ec:'613-156-5'},
  {id:'SU-009006', name:'Polydimethylsiloxane, silanol',            cas:'9006-65-9',   ec:'232-910-4'},
  {id:'SU-000107', name:'Hexamethyldisiloxane (MM)',                cas:'107-46-0',    ec:'203-492-7'},
  {id:'SU-001310', name:'Potassium hydroxide',                      cas:'1310-58-3',   ec:'215-181-3'},
  {id:'SU-112945', name:'Silicon dioxide (fumed silica)',           cas:'112945-52-5', ec:'231-545-4'},
  {id:'SU-007732', name:'Water',                                    cas:'7732-18-5',   ec:'231-791-2'},
  {id:'SU-000067', name:'Methanol',                                 cas:'67-56-1',     ec:'200-659-6'}
];
var CMP_SUBREQ = [];   // Request New Substance 로 낸 요청 — Compliance / HazCom 검토 전이라 아직 고를 수 없음
function cmpSubFind(q){
  q = $.trim(q || '').toLowerCase(); if(!q) return [];
  return CMP_SUBM.filter(function(s){ return (s.name+' '+s.cas+' '+s.ec+' '+s.id).toLowerCase().indexOf(q) > -1; });
}

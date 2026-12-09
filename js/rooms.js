/* 객실 정보 — 요금이 바뀌면 여기와 apps-script/Code.gs 의 ROOMS 를 같이 고쳐 주세요.
   maxGuests: 최대 인원 */
window.ROOMS = [
  { id: "206", name: "206호", view: "성산일출봉뷰", size: "5평", bed: "슈퍼싱글 1", rent: 170000, mgmt: 20000, cleaning: 50000, maxGuests: 1 },
  { id: "306", name: "306호", view: "성산일출봉뷰 · 발코니", size: "5평", bed: "슈퍼싱글 1", rent: 170000, mgmt: 20000, cleaning: 50000, maxGuests: 1 },
  { id: "201", name: "201호", view: "성산일출봉뷰", size: "6평", bed: "퀸 1", rent: 250000, mgmt: 20000, cleaning: 50000, maxGuests: 1 },
  { id: "202", name: "202호", view: "우도뷰", size: "5평", bed: "슈퍼싱글 2", rent: 250000, mgmt: 20000, cleaning: 50000, maxGuests: 2 },
  { id: "302", name: "302호", view: "우도뷰", size: "5평", bed: "퀸 1", rent: 250000, mgmt: 20000, cleaning: 50000, maxGuests: 2 },
  { id: "203", name: "203호", view: "마을뷰", size: "7평", bed: "퀸 2", rent: 280000, mgmt: 30000, cleaning: 70000, maxGuests: 2 },
  { id: "303", name: "303호", view: "마을뷰", size: "7평", bed: "퀸 2", rent: 280000, mgmt: 30000, cleaning: 70000, maxGuests: 2 }
];
window.DEPOSIT = 330000;

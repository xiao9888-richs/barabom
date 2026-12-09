/**
 * 바라봄 예약 신청 접수 프로그램 (구글 Apps Script)
 *
 * 하는 일
 *  1) 홈페이지 예약 신청서를 받아 이 구글 시트의 '예약신청' 탭에 한 줄씩 저장
 *  2) 신청이 들어오면 사장님 메일로 알림
 *  3) 홈페이지에 "이미 예약된 기간"(방 + 날짜 + 확정/대기, 개인정보 없음)을 알려 줌
 *  4) 시트에서 '결제방법'을 고르면 상태를 자동으로 '확정'으로 바꾸고 결제금액 · 결제일을 채움
 *
 * 사용법은 jeju-stay/README.md 의 '예약 신청서 연결하기'를 보세요.
 * 아래 OWNER_EMAIL 만 고치면 됩니다. (비워 두면 이 시트 주인 메일로 보내요)
 */

var OWNER_EMAIL = '';            // 예: 'myname@gmail.com'
var SHEET_NAME = '예약신청';

// 상태가 이 중 하나인 줄은 그 기간에 방이 '찬 것'으로 봅니다.
// (사장님이 시트에서 '취소'로 바꾸면 그 기간이 다시 열려요)
var BLOCKING_STATUSES = ['대기', '확정'];

var HEADERS = ['신청번호', '접수시각', '상태', '객실', '입주일', '퇴실일', '기간(주)', '인원',
  '이름', '연락처', '차량', '요청사항', '예상금액(원)', '메모', '결제방법', '결제금액(원)', '결제일'];
var COL = { status: 3, total: 13, payMethod: 15, payAmount: 16, payDate: 17 }; // 칸 번호 (A=1)
var PAY_METHODS = ['카드', '계좌이체', '현금'];

// 객실 정보 (홈페이지 js/rooms.js 와 같게 유지)
var ROOMS = {
  '206': { name: '206호 · 성산일출봉뷰', rent: 170000, mgmt: 20000, cleaning: 50000, maxGuests: 1 },
  '306': { name: '306호 · 성산일출봉뷰', rent: 170000, mgmt: 20000, cleaning: 50000, maxGuests: 1 },
  '201': { name: '201호 · 성산일출봉뷰', rent: 250000, mgmt: 20000, cleaning: 50000, maxGuests: 1 },
  '202': { name: '202호 · 우도뷰',       rent: 250000, mgmt: 20000, cleaning: 50000, maxGuests: 2 },
  '302': { name: '302호 · 우도뷰',       rent: 250000, mgmt: 20000, cleaning: 50000, maxGuests: 2 },
  '203': { name: '203호 · 마을뷰',       rent: 280000, mgmt: 30000, cleaning: 70000, maxGuests: 2 },
  '303': { name: '303호 · 마을뷰',       rent: 280000, mgmt: 30000, cleaning: 70000, maxGuests: 2 }
};

/* ---------------- 계산 · 검사 (시트와 무관한 순수 함수) ---------------- */

function discountRate(weeks) {
  if (weeks >= 12) return 0.10;
  if (weeks >= 8) return 0.07;
  if (weeks >= 4) return 0.05;
  return 0;
}

function estimate(roomId, weeks) {
  var r = ROOMS[roomId];
  var weeklyRent = Math.round(r.rent * (1 - discountRate(weeks)));
  return weeklyRent * weeks + r.mgmt * weeks + r.cleaning;
}

function parseYmd(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return d;
}

function ymd(d) {
  return d.toISOString().slice(0, 10);
}

function addDays(d, n) {
  return new Date(d.getTime() + n * 86400000);
}

/** 두 기간이 겹치는지 (퇴실일 당일 입주는 겹치지 않는 것으로 봄) */
function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

function clean(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

/** 신청 내용 검사. 문제가 있으면 {error}, 없으면 정리된 값 반환 */
function validate(input, todayYmd) {
  if (!input || typeof input !== 'object') return { error: '잘못된 요청이에요.' };
  if (input.website) return { error: 'spam' }; // 사람에게는 안 보이는 칸(스팸 방지)
  var roomId = clean(input.room, 10);
  var room = ROOMS[roomId];
  if (!room) return { error: '객실을 선택해 주세요.' };
  var start = parseYmd(input.checkIn);
  if (!start) return { error: '입주일을 확인해 주세요.' };
  if (ymd(start) < todayYmd) return { error: '입주일은 오늘 이후로 골라 주세요.' };
  var weeks = parseInt(input.weeks, 10);
  if (!(weeks >= 1 && weeks <= 52)) return { error: '기간은 1주에서 52주 사이로 골라 주세요.' };
  var guests = parseInt(input.guests, 10);
  if (!(guests >= 1 && guests <= room.maxGuests)) return { error: '이 방은 최대 ' + room.maxGuests + '명까지 머물 수 있어요.' };
  var name = clean(input.name, 30);
  if (name.length < 2) return { error: '이름을 입력해 주세요.' };
  var phone = clean(input.phone, 20).replace(/[^0-9]/g, '');
  if (!/^01[016789][0-9]{7,8}$/.test(phone)) return { error: '휴대폰 번호를 확인해 주세요.' };
  if (input.consent !== true) return { error: '개인정보 수집에 동의해 주세요.' };
  return {
    roomId: roomId, room: room, start: start, end: addDays(start, weeks * 7), weeks: weeks, guests: guests,
    name: name, phone: phone.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3'),
    car: input.car === 'yes' ? '있음' : '없음',
    note: clean(input.note, 500),
    total: estimate(roomId, weeks)
  };
}

/** 시트 행들 중 지금 막혀 있는 기간 목록 (개인정보 없이 방 · 날짜만) */
function blockedRanges(rows) {
  var out = [];
  rows.forEach(function (r) {
    var status = String(r[2] || '').trim();
    if (BLOCKING_STATUSES.indexOf(status) === -1) return;
    var roomId = String(r[3] || '').slice(0, 3);
    var s = toDate(r[4]), e = toDate(r[5]);
    if (!ROOMS[roomId] || !s || !e) return;
    out.push({ room: roomId, start: ymd(s), end: ymd(e), status: status });
  });
  return out;
}

/** 시트 칸의 값(날짜 또는 'YYYY-MM-DD' 글자)을 날짜로 */
function toDate(v) {
  if (v instanceof Date && !isNaN(v)) {
    return new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()));
  }
  return parseYmd(String(v || '').slice(0, 10));
}

/* ---------------- 구글 시트 · 메일 ---------------- */

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    // 상태 칸은 목록에서 고르게
    var rule = SpreadsheetApp.newDataValidation().requireValueInList(['대기', '확정', '취소'], true).build();
    sh.getRange('C2:C').setDataValidation(rule);
    sh.getRange('O2:O').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(PAY_METHODS, true).build());
    sh.getRange('Q:Q').setNumberFormat('@');
    // 날짜 칸은 글자로 저장(시간대 문제 방지)
    sh.getRange('E:F').setNumberFormat('@');
  }
  // 예전 버전으로 만든 시트에 '결제' 칸이 없으면 추가
  if (sh.getLastColumn() < HEADERS.length || sh.getRange(1, COL.payMethod).getValue() !== HEADERS[COL.payMethod - 1]) {
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    var payRule = SpreadsheetApp.newDataValidation().requireValueInList(PAY_METHODS, true).build();
    sh.getRange(2, COL.payMethod, sh.getMaxRows() - 1, 1).setDataValidation(payRule);
    sh.getRange(2, COL.payDate, sh.getMaxRows() - 1, 1).setNumberFormat('@');
  }
  return sh;
}

/** 시트에서 결제방법을 고르면 → 상태 '확정', 결제금액 · 결제일 자동 기입
 *  (구글 시트가 칸을 고칠 때마다 자동으로 불러요. 따로 설정할 필요 없어요) */
function onEdit(e) {
  if (!e || !e.range) return;
  var sh = e.range.getSheet();
  if (sh.getName() !== SHEET_NAME || e.range.getRow() < 2) return;
  if (e.range.getColumn() > COL.payMethod || e.range.getLastColumn() < COL.payMethod) return;
  for (var row = e.range.getRow(); row <= e.range.getLastRow(); row++) {
    var method = String(sh.getRange(row, COL.payMethod).getValue() || '').trim();
    if (PAY_METHODS.indexOf(method) === -1) continue;
    markPaid_(sh, row);
  }
}

function markPaid_(sh, row) {
  var statusCell = sh.getRange(row, COL.status);
  if (String(statusCell.getValue()).trim() !== '취소') statusCell.setValue('확정');
  var amount = sh.getRange(row, COL.payAmount);
  if (amount.getValue() === '') amount.setValue(sh.getRange(row, COL.total).getValue());
  var date = sh.getRange(row, COL.payDate);
  if (date.getValue() === '') date.setValue(todayKst_());
}

function dataRows_(sh) {
  var n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, HEADERS.length).getValues() : [];
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function todayKst_() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
}

/** 홈페이지가 '이미 예약된 기간'을 물어볼 때 */
function doGet() {
  var sh = sheet_();
  return json_({ ok: true, blocked: blockedRanges(dataRows_(sh)) });
}

/** 홈페이지에서 예약 신청이 들어올 때 */
function doPost(e) {
  var input;
  try { input = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: '잘못된 요청이에요.' }); }

  var v = validate(input, todayKst_());
  if (v.error === 'spam') return json_({ ok: true, id: '-' });
  if (v.error) return json_({ ok: false, error: v.error });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return json_({ ok: false, error: '신청이 몰리고 있어요. 잠시 후 다시 시도해 주세요.' });
  try {
    var sh = sheet_();
    var clash = blockedRanges(dataRows_(sh)).some(function (b) {
      return b.room === v.roomId && overlaps(v.start, v.end, parseYmd(b.start), parseYmd(b.end));
    });
    if (clash) return json_({ ok: false, error: '죄송해요, 그 기간에는 이 방이 이미 예약되어 있어요. 다른 날짜나 방을 골라 주세요.' });

    var id = 'B' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMdd') + '-' + sh.getLastRow();
    sh.appendRow([id, Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), '대기',
      v.room.name, ymd(v.start), ymd(v.end), v.weeks, v.guests, v.name, v.phone, v.car, v.note, v.total, '']);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  try {
    var to = OWNER_EMAIL || Session.getEffectiveUser().getEmail();
    MailApp.sendEmail(to, '[바라봄] 새 예약 신청 · ' + v.room.name + ' · ' + ymd(v.start),
      '새 예약 신청이 들어왔어요.\n\n' +
      '객실: ' + v.room.name + '\n' +
      '기간: ' + ymd(v.start) + ' ~ ' + ymd(v.end) + ' (' + v.weeks + '주)\n' +
      '인원: ' + v.guests + '명 / 차량: ' + v.car + '\n' +
      '이름: ' + v.name + '\n연락처: ' + v.phone + '\n' +
      '요청사항: ' + (v.note || '-') + '\n' +
      '예상 금액: ' + v.total.toLocaleString('ko-KR') + '원 (보증금 별도)\n\n' +
      '시트에서 상태를 "확정" 또는 "취소"로 바꿔 주세요.\n' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
  } catch (err) {
    // 메일이 실패해도 신청은 이미 시트에 저장되어 있어요.
  }
  return json_({ ok: true, id: id, total: v.total });
}

// 노드(node)에서 검사할 때만 쓰는 부분 — 구글에서는 무시돼요.
if (typeof module !== 'undefined') {
  module.exports = { onEdit: onEdit, validate: validate, estimate: estimate, overlaps: overlaps, blockedRanges: blockedRanges, parseYmd: parseYmd, ROOMS: ROOMS };
}

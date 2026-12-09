/* 예약 신청서 — 고치지 않아도 됩니다.
   신청을 보낼 주소는 js/config.js 의 reservationApiUrl 에 넣어요. */
(function () {
  var form = document.getElementById("book-form");
  if (!form) return;

  var cfg = window.SITE_CONFIG || {};
  var api = (cfg.reservationApiUrl || "").trim();
  var rooms = window.ROOMS || [];
  var blocked = [];          // [{room, start, end, status}] — 이미 예약된 기간 (status: confirmed=예약완료, pending=대기)
  var loaded = false;
  var $ = function (id) { return document.getElementById(id); };
  var won = function (n) { return n.toLocaleString("ko-KR") + "원"; };

  /* ---------- 날짜 도우미 (YYYY-MM-DD 글자로만 다룸) ---------- */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function todayYmd() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function toUtc(s) { var p = s.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { return new Date(toUtc(s) + n * 86400000).toISOString().slice(0, 10); }
  function pretty(s) { var p = s.split("-"); return +p[1] + "월 " + +p[2] + "일"; }
  function prettyFull(s) { var p = s.split("-"); return p[0] + "년 " + +p[1] + "월 " + +p[2] + "일"; }
  function discount(w) { return w >= 12 ? 0.10 : w >= 8 ? 0.07 : w >= 4 ? 0.05 : 0; }

  /* ---------- 선택 목록 채우기 ---------- */
  var roomSel = $("bk-room");
  rooms.forEach(function (r) {
    var o = document.createElement("option");
    o.value = r.id;
    o.textContent = r.name + " · " + r.view + " · 최대 " + r.maxGuests + "명 · 1주 " + won(r.rent);
    roomSel.appendChild(o);
  });
  var weeksSel = $("bk-weeks");
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 20, 24].forEach(function (w) {
    var o = document.createElement("option");
    o.value = w;
    o.textContent = w + "주" + (w === 4 ? " (약 한 달)" : w === 12 ? " (약 석 달)" : "") +
      (discount(w) ? " · " + Math.round(discount(w) * 100) + "% 할인" : "");
    weeksSel.appendChild(o);
  });
  weeksSel.value = "4";
  $("bk-checkin").min = todayYmd();

  // 방 카드에서 넘어온 경우(reservation.html?room=203#book) 그 방을 미리 선택
  var pre = new URLSearchParams(location.search).get("room");
  if (pre && rooms.some(function (r) { return r.id === pre; })) roomSel.value = pre;

  function room() { return rooms.filter(function (r) { return r.id === roomSel.value; })[0]; }

  function fillGuests() {
    var r = room(), sel = $("bk-guests"), cur = sel.value;
    sel.innerHTML = "";
    for (var i = 1; i <= (r ? r.maxGuests : 2); i++) {
      var o = document.createElement("option"); o.value = i; o.textContent = i + "명"; sel.appendChild(o);
    }
    if (cur && +cur <= sel.options.length) sel.value = cur;
  }

  /* ---------- 요금 계산 · 예약된 기간 확인 ---------- */
  function clash() {
    var r = room(), s = $("bk-checkin").value, w = +weeksSel.value;
    if (!r || !s) return null;
    var e = addDays(s, w * 7);
    return blocked.filter(function (b) { return b.room === r.id && s < b.end && b.start < e; })[0] || null;
  }

  function render() {
    var r = room(), s = $("bk-checkin").value, w = +weeksSel.value;
    var sum = $("bk-summary");
    $("bk-submit").disabled = !api;
    if (!r) { sum.hidden = true; $("bk-mini").hidden = true; return; }
    sum.hidden = false;
    $("sum-room").textContent = r.name + " · " + r.view + " (" + r.size + ", " + r.bed + ")";
    $("sum-dates").textContent = s ? pretty(s) + " 입주 → " + pretty(addDays(s, w * 7)) + " 퇴실 · " + w + "주" : "입주일을 골라 주세요";
    var weekly = Math.round(r.rent * (1 - discount(w)));
    $("sum-rent-label").textContent = "임대료 " + won(weekly) + " × " + w + "주" + (discount(w) ? " (" + Math.round(discount(w) * 100) + "% 할인)" : "");
    $("sum-rent").textContent = won(weekly * w);
    $("sum-mgmt-label").textContent = "관리비 " + won(r.mgmt) + " × " + w + "주";
    $("sum-mgmt").textContent = won(r.mgmt * w);
    $("sum-clean").textContent = won(r.cleaning);
    $("sum-total").textContent = won(weekly * w + r.mgmt * w + r.cleaning);
    var mini = $("bk-mini");
    mini.hidden = !s;
    mini.textContent = "예상 합계 " + won(weekly * w + r.mgmt * w + r.cleaning) + " (" + w + "주, 관리비·청소비 포함 · 보증금 별도)";
    $("sum-deposit").textContent = won(window.DEPOSIT || 0);

    // 이 방의 예약된 기간
    var list = $("sum-booked"), mine = blocked.filter(function (b) { return b.room === r.id && b.end > todayYmd(); });
    list.innerHTML = "";
    if (!api) {
      list.innerHTML = '<li class="muted">온라인 신청이 열리면 여기에 이미 예약된 기간이 보여요.</li>';
    } else if (!mine.length) {
      list.innerHTML = '<li class="free">지금 잡힌 예약이 없어요</li>';
    } else {
      mine.sort(function (a, b) { return a.start < b.start ? -1 : 1; }).forEach(function (b) {
        var li = document.createElement("li");
        li.textContent = pretty(b.start) + " ~ " + pretty(b.end) + (b.status === "pending" ? " · 대기" : " · 예약완료");
        li.className = b.status;
        list.appendChild(li);
      });
    }

    var c = clash(), warn = $("bk-clash");
    if (c) {
      warn.textContent = r.name + "는 " + pretty(c.start) + " ~ " + pretty(c.end) + "에 이미 예약이 있어요. 날짜나 방을 바꿔 주세요.";
      warn.hidden = false;
    } else {
      warn.hidden = true;
    }
    $("bk-submit").disabled = !api || !!c;
  }

  // 신청서가 화면에 보일 때는 아래 떠 있는 '예약 신청하기' 버튼을 숨김 (입력칸을 가리지 않게)
  var sticky = document.querySelector(".sticky-cta");
  if (sticky && window.IntersectionObserver) {
    var onScreen = {};
    var stickyObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { onScreen[en.target.id] = en.isIntersecting; });
      sticky.classList.toggle("is-hidden", !!(onScreen.book || onScreen.availability));
    });
    stickyObs.observe(document.getElementById("book"));
    stickyObs.observe(document.getElementById("availability"));
  }

  roomSel.addEventListener("change", function () { fillGuests(); render(); });
  ["bk-checkin", "bk-weeks"].forEach(function (id) { $(id).addEventListener("change", render); $(id).addEventListener("input", render); });
  fillGuests();

  // 첫 화면 '빈 방 찾기'에서 넘어온 값(checkin · weeks · guests)을 미리 채우기
  (function () {
    var q = new URLSearchParams(location.search);
    var ci = q.get("checkin"), wk = q.get("weeks"), gs = q.get("guests");
    if (ci && /^\d{4}-\d{2}-\d{2}$/.test(ci) && ci >= todayYmd()) $("bk-checkin").value = ci;
    if (wk && [].some.call(weeksSel.options, function (o) { return o.value === wk; })) weeksSel.value = wk;
    var gSel = $("bk-guests");
    if (gs && [].some.call(gSel.options, function (o) { return o.value === gs; })) gSel.value = gs;
  })();
  render();

  /* ---------- 연결 상태 ---------- */
  if (!api) {
    $("bk-offline").hidden = false;
    $("bk-submit").textContent = "온라인 신청 준비 중";
  } else {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 10000);
    fetch(api, { signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        clearTimeout(timer);
        if (data && data.ok && Array.isArray(data.blocked)) {
          blocked = data.blocked.filter(function (b) {
            return b && /^\d{3}$/.test(b.room) && /^\d{4}-\d{2}-\d{2}$/.test(b.start) && /^\d{4}-\d{2}-\d{2}$/.test(b.end);
          }).map(function (b) {
            return { room: b.room, start: b.start, end: b.end, status: b.status === "대기" ? "pending" : "confirmed" };
          });
          loaded = true;
        }
        render();
        renderCal();
      })
      .catch(function () { clearTimeout(timer); render(); });
  }

  /* ---------- 예약 현황 달력 ---------- */
  var calOffset = 0; // 0 = 이번 달
  var WEEK = ["일", "월", "화", "수", "목", "금", "토"];
  function statusOn(roomId, day) {
    var hit = blocked.filter(function (b) { return b.room === roomId && b.start <= day && day < b.end; });
    if (!hit.length) return "";
    return hit.some(function (b) { return b.status === "confirmed"; }) ? "confirmed" : "pending";
  }
  function renderCal() {
    var wrap = $("availability");
    if (!api || !loaded) { wrap.hidden = true; return; }
    wrap.hidden = false;
    var now = new Date(), y = now.getFullYear(), m = now.getMonth() + calOffset;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    var days = new Date(y, m + 1, 0).getDate(), today = todayYmd();
    $("cal-month").textContent = y + "년 " + (m + 1) + "월";
    $("cal-prev").disabled = calOffset <= 0;
    $("cal-next").disabled = calOffset >= 11;

    var head = '<thead><tr><th class="rm" scope="col">객실</th>';
    for (var d = 1; d <= days; d++) {
      var wd = new Date(y, m, d).getDay();
      var hd = y + "-" + pad(m + 1) + "-" + pad(d);
      head += '<th scope="col" class="' + (wd === 0 ? "sun" : wd === 6 ? "sat" : "") + (hd === today ? " today" : "") + '">' + d + "<small>" + (hd === today ? "오늘" : WEEK[wd]) + "</small></th>";
    }
    head += "</tr></thead>";
    var body = "<tbody>";
    rooms.forEach(function (r) {
      body += '<tr><th class="rm" scope="row">' + r.name + "<small>" + r.view.split(" ·")[0] + "</small></th>";
      for (var d = 1; d <= days; d++) {
        var day = y + "-" + pad(m + 1) + "-" + pad(d);
        var st = statusOn(r.id, day), past = day < today;
        var cls = st || (past ? "past" : "free");
        var label = r.name + " " + (m + 1) + "월 " + d + "일 " + (st === "confirmed" ? "예약 완료" : st === "pending" ? "예약 대기" : past ? "지난 날짜" : "예약 가능");
        body += '<td class="' + cls + '">' + (!st && !past
          ? '<button type="button" data-room="' + r.id + '" data-day="' + day + '" aria-label="' + label + '"></button>'
          : '<span aria-label="' + label + '"></span>') + "</td>";
      }
      body += "</tr>";
    });
    $("cal").innerHTML = head + body + "</tbody>";
    // 휴대폰처럼 좁은 화면에서는 오늘 날짜가 보이도록 옆으로 밀어 둠
    var sc = document.querySelector(".cal-scroll"), th = $("cal").querySelector("thead th.today"), rm = $("cal").querySelector("th.rm");
    sc.scrollLeft = th && rm ? Math.max(0, th.offsetLeft - rm.offsetWidth - 2 * th.offsetWidth) : 0;
  }
  $("cal-prev").addEventListener("click", function () { if (calOffset > 0) { calOffset--; renderCal(); } });
  $("cal-next").addEventListener("click", function () { if (calOffset < 11) { calOffset++; renderCal(); } });
  $("cal").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-room]");
    if (!b) return;
    roomSel.value = b.getAttribute("data-room");
    $("bk-checkin").value = b.getAttribute("data-day");
    fillGuests(); render();
    $("book").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* ---------- 신청 보내기 ---------- */
  function showError(msg) {
    var el = $("bk-error"); el.textContent = msg; el.hidden = false;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    $("bk-error").hidden = true;
    if (!api) return;
    if (!form.reportValidity()) return;
    if (clash()) { render(); return; }

    var r = room(), s = $("bk-checkin").value, w = +weeksSel.value;
    var payload = {
      room: r.id, checkIn: s, weeks: w, guests: +$("bk-guests").value,
      name: $("bk-name").value.trim(), phone: $("bk-phone").value.trim(),
      car: form.querySelector('input[name="car"]:checked').value,
      note: $("bk-note").value.trim(), consent: $("bk-consent").checked,
      website: $("bk-website").value
    };
    var btn = $("bk-submit");
    btn.disabled = true; btn.textContent = "보내는 중…";

    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
    fetch(api, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" }, // 구글 Apps Script 와 잘 통하는 방식
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        clearTimeout(timer);
        if (!data || !data.ok) throw new Error((data && data.error) || "신청을 보내지 못했어요.");
        form.hidden = true;
        $("bk-done").hidden = false;
        $("done-id").textContent = data.id && data.id !== "-" ? data.id : "";
        $("done-id-row").hidden = !(data.id && data.id !== "-");
        $("done-room").textContent = r.name + " · " + r.view;
        $("done-dates").textContent = prettyFull(s) + " ~ " + prettyFull(addDays(s, w * 7)) + " (" + w + "주)";
        $("done-phone").textContent = payload.phone.replace(/[^0-9]/g, "").replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3");
        $("bk-done").scrollIntoView({ behavior: "smooth", block: "start" });
      })
      .catch(function (err) {
        clearTimeout(timer);
        var msg = err && err.name === "AbortError" ? "응답이 늦어요. 잠시 후 다시 시도해 주세요." :
          (err && err.message && !/fetch|network|json/i.test(err.message) ? err.message : "신청을 보내지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.");
        showError(msg);
        btn.textContent = "예약 신청하기";
        render();
      });
  });
})();

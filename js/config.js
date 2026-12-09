/* =========================================================
   ✏️ 여기만 고치면 됩니다!

   카카오톡 오픈채팅방을 만든 뒤, 그 방의 "링크 공유" 주소를
   아래 따옴표("") 사이에 붙여 넣고 저장하세요.
   예) kakaoOpenChatUrl: "https://open.kakao.com/o/sAbCdEfG",

   주소가 비어 있으면 카카오톡 버튼은 숨겨지고,
   문의 버튼은 아래 bookingUrl(삼삼엠투 바라봄 페이지)로 연결됩니다.
   ========================================================= */
window.SITE_CONFIG = {
  kakaoOpenChatUrl: "",

  // 오픈채팅 주소가 없을 때 문의 버튼이 연결되는 곳 (삼삼엠투 바라봄 페이지)
  bookingUrl: "https://web.33m2.co.kr/profile/952820",

  // 예약 신청서를 받을 구글 Apps Script 주소 ("웹 앱 URL", https://script.google.com/macros/s/.../exec)
  // README.md 의 '예약 신청서 연결하기'를 따라 만든 뒤 붙여 넣으세요. 비어 있으면 신청서는 '준비 중'으로 보여요.
  reservationApiUrl: "https://script.google.com/macros/s/AKfycbyeZYITsR5uFTwgax2DF9mr2izMD6B-iPCFsSdjOD0eIEjUxm7EQdrngTRNVXVeaIHYbQ/exec",
};

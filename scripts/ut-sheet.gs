// UT 기록을 구글 시트에 받는 Apps Script
// 시트에서 [확장 프로그램 > Apps Script]를 열고 이 코드를 통째로 붙여넣은 뒤,
// [배포 > 새 배포 > 웹 앱], 실행 계정 "나", 액세스 권한 "모든 사용자"로 배포한다.
// 나온 웹 앱 주소(https://script.google.com/macros/s/.../exec)를 public/ut.js의 SHEET에 넣는다.
function doPost(e) {
  var lock = LockService.getScriptLock()
  lock.waitLock(10000)
  try {
    var body = JSON.parse(e.postData.contents)
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0]
    var last = sh.getLastRow()
    var ids = last > 1 ? sh.getRange(2, 15, last - 1, 1).getValues().map(function (r) { return String(r[0]) }) : []
    var rows = (body.rows || []).filter(function (r) { return ids.indexOf(String(r[14])) < 0 })
    if (rows.length) sh.getRange(last + 1, 1, rows.length, rows[0].length).setValues(rows)
    return ContentService.createTextOutput(JSON.stringify({ ok: true, added: rows.length })).setMimeType(ContentService.MimeType.JSON)
  } finally {
    lock.releaseLock()
  }
}

const torahTitleMeanings = {
  '베조트 하브라카':'이것이 축복이다',
  '베레쉬트':'태초에',
  '노아흐':'노아',
  '레크 레카':'너를 위해 가라',
  '바예라':'그리고 그가 나타났다',
  '하예이 사라':'사라의 향년',
  '톨도트':'족보/역사',
  '바예쩨':'그리고 그가 나갔다',
  '바이쉴라흐':'그리고 그가 보냈다',
  '바예쉐브':'그리고 그가 정착했다',
  '미케쯔':'~후에/끝에',
  '바이가쉬':'그리고 그가 다가갔다',
  '바예히':'그리고 그가 살았다',
  '쉐모트':'이름들',
  '바에라':'그리고 내가 나타났다',
  '보':'들어가라',
  '베샬라흐':'그가 보낼 때',
  '이트로':'이드로',
  '미쉬파팀':'법규들',
  '테루마':'예물-자원예물/헌물',
  '테짜베':'너는 명령하여',
  '키 티사':'네가 셀 때',
  '바야크헬':'그리고 그가 불러 모았다',
  '페쿠데이':'물품 목록',
  '바이크라':'그리고 그가 부르셨다',
  '짜브':'명령하라',
  '쉐미니':'여덟째 날에',
  '타즈리아':'임신/잉태하여',
  '메쪼라':'나병 환자',
  '아하레이 모트':'죽은 후에',
  '케도쉼':'거룩',
  '에모르':'말하여',
  '베하르':'산에서',
  '베후코타이':'내 규례 안에서',
  '바미드바르':'광야에서',
  '낫소':'계수하되',
  '베하알로트카':'네가 등불을 켤 때',
  '쉘라흐':'너를 위해 보내라',
  '코라흐':'고라',
  '후카트':'영원한 율례/규례',
  '발라크':'발락',
  '핀하스':'비느하스',
  '마토트':'지파들',
  '마쎄이':'여정들',
  '데바림':'말씀들',
  '바에트하난':'그리고 간구했다',
  '에케브':'만약~하면/결과적으로',
  '레에':'보라',
  '쇼프팀':'재판장들',
  '키 테쩨':'네가 나가서',
  '키 타보':'네가 들어가서',
  '니짜빔':'서 있는 것은',
  '바옐레흐':'가서',
  '하아지누':'귀를 기울이라'
};

export function torahTitleMeaning(name) {
  return name.split(/ · |–/).map(part=>torahTitleMeanings[part]).filter(Boolean).join(' · ');
}

// Reading-reference table transcribed from the user-provided 5787 Korean PDF.
const rows=[{"group":"창세기","number":"1","name":"베레쉬트","torah":"창 1:1–6:8","haftarah":"삼상 20:18–42","brit":"마 24:29–36"},{"group":"창세기","number":"2","name":"노아흐","torah":"창 6:9–11:32","haftarah":"사 54:1–55:5","brit":"눅 17:20–27"},{"group":"창세기","number":"3","name":"레크 레카","torah":"창 12:1–17:27","haftarah":"사 40:27–41:16","brit":"요 8:51–58"},{"group":"창세기","number":"4","name":"바예라","torah":"창 18:1–22:24","haftarah":"왕하 4:1–37","brit":"눅 17:28–37"},{"group":"창세기","number":"5","name":"하예이 사라","torah":"창 23:1–25:18","haftarah":"왕상 1:1–31","brit":"요 4:3–14"},{"group":"창세기","number":"6","name":"톨도트","torah":"창 25:19–28:9","haftarah":"말 1:1–2:7","brit":"마 10:21–38"},{"group":"창세기","number":"7","name":"바예쩨","torah":"창 28:10–32:3(2)*","haftarah":"호 12:13(12)–14:10(9)*","brit":"요 1:41–51"},{"group":"창세기","number":"8","name":"바이쉴라흐","torah":"창 32:4(3)–36:43*","haftarah":"옵 1–21","brit":"마 2:13–23"},{"group":"창세기","number":"9","name":"바예쉐브","torah":"창 37:1–40:23","haftarah":"슥 2:14(10)–4:7*","brit":"요 10:22–28"},{"group":"창세기","number":"10","name":"미케쯔","torah":"창 41:1–44:17","haftarah":"왕상 7:40–50","brit":"마 24:8–22"},{"group":"창세기","number":"11","name":"바이가쉬","torah":"창 44:18–47:27","haftarah":"겔 37:15–28","brit":"눅 24:30–48"},{"group":"창세기","number":"12","name":"바예히","torah":"창 47:28–50:26","haftarah":"왕상 2:1–12","brit":"요 13:1–19"},{"group":"출애굽기","number":"13","name":"쉐모트","torah":"출 1:1–6:1","haftarah":"사 27:6–28:13, 29:22–23","brit":"마 2:1–12"},{"group":"출애굽기","number":"14","name":"바에라","torah":"출 6:2–9:35","haftarah":"사 66:1–24","brit":"막 9:40–50"},{"group":"출애굽기","number":"15","name":"보","torah":"출 10:1–13:16","haftarah":"렘 46:13–28","brit":"요 19:31–37"},{"group":"출애굽기","number":"16","name":"베샬라흐","torah":"출 13:17–17:16","haftarah":"삿 4:4–5:31","brit":"마 14:22–33"},{"group":"출애굽기","number":"17","name":"이트로","torah":"출 18:1–20:23(26)*","haftarah":"사 6:1–7:6, 9:5–6(6–7)*","brit":"마 19:16–26"},{"group":"출애굽기","number":"18","name":"미쉬파팀","torah":"출 21:1–24:18","haftarah":"삼상 20:18–42","brit":"마 24:29–36"},{"group":"출애굽기","number":"19","name":"테루마","torah":"출 25:1–27:19","haftarah":"왕상 5:26(12)–6:13*","brit":"막 12:35–44"},{"group":"출애굽기","number":"20","name":"테짜베","torah":"출 27:20–30:10","haftarah":"겔 43:10–27","brit":"마 5:13–20"},{"group":"출애굽기","number":"21","name":"키 티사","torah":"출 30:11–34:35","haftarah":"왕상 18:1–39","brit":"막 9:1–10"},{"group":"출애굽기","number":"22","name":"바야크헬","torah":"출 35:1–38:20","haftarah":"왕하 12:1–17(11:21–12:16)*","brit":"마 17:22–27"},{"group":"출애굽기","number":"23","name":"페쿠데이","torah":"출 38:21–40:38","haftarah":"왕상 7:51–8:21","brit":"눅 16:1–13"},{"group":"레위기","number":"24","name":"바이크라","torah":"레 1:1–5:26(6:7)*","haftarah":"삼상 15:2–34","brit":"막 6:14–29"},{"group":"레위기","number":"25","name":"짜브","torah":"레 6:1(8)–8:36*","haftarah":"겔 36:16–38","brit":"요 11:47–56"},{"group":"레위기","number":"26","name":"쉐미니","torah":"레 9:1–11:47","haftarah":"겔 45:16–46:18","brit":"눅 22:1–13"},{"group":"레위기","number":"27","name":"타즈리아","torah":"레 12:1–13:59","haftarah":"왕하 4:42–5:19","brit":"눅 2:22–33"},{"group":"레위기","number":"28","name":"메쪼라","torah":"레 14:1–15:33","haftarah":"말 3:4–24(4:6)*","brit":"마 17:9–13"},{"group":"절기","number":"절기","name":"페사크 I","torah":"출 12:21–51","haftarah":"수 3:5–7, 5:2–6:1, 6:27","brit":"요 19:31–20:1"},{"group":"절기","number":"절기","name":"페사크 II","torah":"레 22:26–23:44","haftarah":"왕하 23:1–9, 21–25","brit":"막 16:1–8"},{"group":"절기","number":"절기","name":"페사크 Vii","torah":"출 13:17–15:26","haftarah":"삼하 22:1–51","brit":"요 20:1–14"},{"group":"절기","number":"절기","name":"페사크 Viii","torah":"신 15:19–16:17","haftarah":"사 10:32–12:6","brit":"요 20:15–20"},{"group":"레위기","number":"29","name":"아하레이 모트","torah":"레 16:1–18:30","haftarah":"암 9:7–15","brit":"마 15:10–20"},{"group":"레위기","number":"30","name":"케도쉼","torah":"레 19:1–20:27","haftarah":"사 66:1–24","brit":"막 9:40–50"},{"group":"레위기","number":"31","name":"에모르","torah":"레 21:1–24:23","haftarah":"겔 44:15–31","brit":"마 26:59–66; 26:64"},{"group":"레위기","number":"32","name":"베하르","torah":"레 25:1–26:2","haftarah":"렘 32:6–27","brit":"눅 4:14–22"},{"group":"레위기","number":"33","name":"베후코타이","torah":"레 26:3–27:34","haftarah":"렘 16:19–17:14","brit":"마 16:20–28"},{"group":"민수기","number":"34","name":"바미드바르","torah":"민 1:1–4:20","haftarah":"삼상 20:18–42","brit":"마 24:29–36"},{"group":"절기","number":"절기","name":"샤부옷 I","torah":"출 19:1–20:23","haftarah":"겔 1:1–28, 3:12","brit":"행 2:1–21"},{"group":"절기","number":"절기","name":"샤부옷 II","torah":"신 14:22–16:17","haftarah":"합 3:1–19","brit":"행 2:21–42"},{"group":"민수기","number":"35","name":"낫소","torah":"민 4:21–7:89","haftarah":"삿 13:2–25","brit":"눅 1:11–20"},{"group":"민수기","number":"36","name":"베하알로트카","torah":"민 8:1–12:16","haftarah":"슥 2:14(10)–4:7*","brit":"마 14:14–21"},{"group":"민수기","number":"37","name":"쉘라흐","torah":"민 13:1–15:41","haftarah":"수 2:1–24","brit":"마 10:1–14"},{"group":"민수기","number":"38","name":"코라흐","torah":"민 16:1–18:32","haftarah":"삼상 11:14–12:22","brit":"마 26:13–24"},{"group":"민수기","number":"39","name":"후카트","torah":"민 19:1–22:1","haftarah":"미 5:6(7)–6:8*","brit":"마 21:1–11","combined":"39–40"},{"group":"민수기","number":"40","name":"발라크","torah":"민 22:2–25:9","haftarah":"미 5:6(7)–6:8*","brit":"마 21:1–11","combined":"39–40"},{"group":"민수기","number":"41","name":"핀하스","torah":"민 25:10–30:1(29:40)*","haftarah":"렘 1:1–2:3","brit":"눅 13:1–10"},{"group":"민수기","number":"42","name":"마토트","torah":"민 30:2(1)–32:42*","haftarah":"렘 2:4–28, 3:4","brit":"막 11:12–25","combined":"42–43"},{"group":"민수기","number":"43","name":"마쎄이","torah":"민 33:1–36:13","haftarah":"렘 2:4–28, 3:4","brit":"막 11:12–25","combined":"42–43"},{"group":"신명기","number":"44","name":"데바림","torah":"신 1:1–3:22","haftarah":"사 1:1–27","brit":"마 24:1–22"},{"group":"신명기","number":"45","name":"바에트하난","torah":"신 3:23–7:11","haftarah":"사 40:1–26","brit":"눅 3:2–15"},{"group":"신명기","number":"46","name":"에케브","torah":"신 7:12–11:25","haftarah":"사 49:14–51:3","brit":"마 16:13–20"},{"group":"신명기","number":"47","name":"레에","torah":"신 11:26–16:17","haftarah":"사 54:11–55:5","brit":"요 6:35–51"},{"group":"신명기","number":"48","name":"쇼프팀","torah":"신 16:18–21:9","haftarah":"사 51:12–52:12","brit":"요 14:9–20"},{"group":"신명기","number":"49","name":"키 테쩨","torah":"신 21:10–25:19","haftarah":"사 54:1–10","brit":"마 24:29–42"},{"group":"신명기","number":"50","name":"키 타보","torah":"신 26:1–29:8(9)*","haftarah":"사 60:1–22","brit":"마 4:13–24"},{"group":"신명기","number":"51","name":"니짜빔","torah":"신 29:9(10)–30:20*","haftarah":"사 61:10–63:9","brit":"요 12:41–50","combined":"51–52"},{"group":"신명기","number":"52","name":"바옐레흐","torah":"신 31:1–30","haftarah":"사 61:10–63:9","brit":"요 12:41–50","combined":"51–52"},{"group":"절기","number":"절기","name":"로쉬 하샤나 I","torah":"창 21:1–34","haftarah":"삼상 1:1–2:10","brit":"눅 1:39–55"},{"group":"절기","number":"절기","name":"로쉬 하샤나 II","torah":"창 22:1–24","haftarah":"렘 31:2–20","brit":"마 24:29–36"},{"group":"신명기","number":"53","name":"하아지누","torah":"신 32:1–52","haftarah":"호 14:2–10(1–9);* 욜 2:15–27","brit":"마 18:21–35"},{"group":"절기","number":"절기","name":"욤 키푸르","torah":"레 16:1–34","haftarah":"사 57:14–58:14","brit":"마 25:31–46"},{"group":"절기","number":"절기","name":"수콧 I","torah":"레 22:26–23:44","haftarah":"슥 14:1–21","brit":"눅 2:1–20"},{"group":"절기","number":"절기","name":"수콧 II","torah":"레 22:26–23:44","haftarah":"왕상 8:2–21","brit":"요 7:1–10"},{"group":"절기","number":"절기","name":"쉐미니 아쩨렛","torah":"신 14:22–16:17","haftarah":"왕상 8:54–66","brit":"눅 2:21–32"},{"group":"신명기","number":"54","name":"베조트 하브라카","torah":"신 33:1–34:12","haftarah":"수 1:1–18","brit":"행 1:1–14"}];
let selected='창세기';
const groups=['창세기','출애굽기','레위기','민수기','신명기','절기'];
const safe=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function scheduleMeaning(name) {
  const meaning = torahTitleMeaning(name);
  return meaning ? ' <span class="torah-schedule-meaning">'+safe(meaning)+'</span>' : '';
}
export function torahScheduleAction(target){if(!groups.includes(target.torahScheduleGroup))return false;selected=target.torahScheduleGroup;return true;}
export function torahScheduleScreen(){
 const shown=rows.filter(row=>row.group===selected);
 return '<header class="page-heading torah-schedule-heading"><p class="eyebrow">TORAH READING PLAN · 5787</p><h1>토라포션 일정표</h1><p class="lead">포션별 토라 · 하프타라 · 브릿 하다샤 범위를 함께 살펴보세요.</p></header><nav class="torah-schedule-filters" aria-label="일정표 분류">'+groups.map(group=>'<button type="button" data-torah-schedule-group="'+group+'" aria-pressed="'+(selected===group)+'">'+group+'</button>').join('')+'</nav><div class="torah-schedule-tables">'+groups.filter(group=>shown.some(row=>row.group===group)).map(group=>{const items=shown.filter(row=>row.group===group);return '<section class="torah-schedule-section"><header><h2>'+group+(group==='절기'?' 특별 낭독':'')+'</h2><span>'+items.length+'개 항목</span></header><div class="torah-schedule-table" role="table" aria-label="'+group+' 읽기 범위"><div class="torah-schedule-columns" role="row"><span role="columnheader">순서</span><span role="columnheader">포션</span><span role="columnheader">토라</span><span role="columnheader">하프타라</span><span role="columnheader">브릿 하다샤</span></div>'+items.map(row=>'<article class="torah-schedule-row" role="row"><span class="torah-schedule-number" role="cell">'+row.number+'</span><h3 role="cell">'+safe(row.name)+scheduleMeaning(row.name)+'</h3>'+[['토라',row.torah],['하프타라',row.haftarah],['브릿 하다샤',row.brit]].map(([label,value])=>'<div class="torah-schedule-range" role="cell"><span>'+label+'</span><p>'+safe(value)+'</p></div>').join('')+'</article>').join('')+'</div></section>';}).join('')+'</div><aside class="torah-schedule-footnote"><p>* 원자료는 히브리 성경의 장·절 번호를 사용하며, 다른 번호는 괄호 안에 병기되어 있어요.</p><p>토라 범위는 개별 포션으로 나누었으며, 분리된 항목의 하프타라·브릿 하다샤는 원자료의 합본 범위를 유지했습니다.</p><p>개별 토라 범위: <a href="https://www.hebcal.com/sedrot/" target="_blank" rel="noopener">Hebcal</a></p><p>자료: Torah Portions 5787 한국어 일정표 · 날짜 열을 제외하고 재구성했습니다.</p></aside>';
}

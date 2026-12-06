import {books} from './books.js';
import {HebrewCalendar,HDate,flags} from './vendor/hebcal.mjs';
const reference = ref => { const [book,chapter,verse]=ref.split('/'); return (Object.fromEntries(books)[book] ?? book)+' '+chapter+':'+verse; };
const months={Nisan:'니산',Iyyar:'이야르',Sivan:'시완',Tamuz:'탐무즈',Av:'아브',Elul:'엘룰',Tishrei:'티슈리',Cheshvan:'헤슈반',Kislev:'키슬레브',Tevet:'테베트',"Sh'vat":'쉐바트',Adar:'아다르','Adar I':'아다르 1','Adar II':'아다르 2'};
const holidays=[
 [/^Rosh Hashana(?: [0-9]{4}| II)?$/,'나팔절 · 로쉬 하샤나','유대력의 새해입니다. 성경은 일곱째 달 첫날을 나팔을 불며 기념하는 성회로 기록합니다.','LEV/23/24'],
 [/^Yom Kippur$/,'대속죄일','회개와 속죄를 기억하는 금식일입니다.','LEV/23/27'],
 [/^Sukkot(?: [IVX]+(?: .*)?)?$/,'초막절 · 수장절 · 장막절','광야에서 초막에 거했던 일을 기억하고 수확을 감사하는 절기입니다.','LEV/23/42'],
 [/Shmini Atzeret/,'쉐미니 아체레트 · 여덟째 날 성회','초막절 뒤에 이어지는 여덟째 날의 성회입니다.','LEV/23/36'],
 [/Simchat Torah/,'심핫 토라 · 율법의 기쁨','토라의 연간 낭독을 마치고 다시 시작하는 유대교 전통 절기입니다. 성경에 같은 이름의 절기로 제정되지는 않았습니다.','DEU/31/11'],
 [/^Pesach$/,'유월절','애굽에서의 해방을 기억하는 절기입니다.','EXO/12/14'],
 [/^Pesach Sheni$/,'페사흐 셰니 · 두 번째 유월절','정한 때에 유월절을 지키지 못한 사람을 위한 날입니다.','NUM/9/11'],
 [/^Yom HaShoah$/,'홀로코스트 추모일','홀로코스트 희생자를 추모하는 날입니다.',''],
 [/^Yom HaZikaron$/,'이스라엘 현충일','이스라엘의 전몰자와 테러 희생자를 추모하는 날입니다.',''],
 [/^Yom HaAtzma'ut$/,'이스라엘 독립기념일','이스라엘의 독립을 기념하는 날입니다.',''],
 [/^Yom Yerushalayim$/,'예루살렘의 날','이스라엘의 현대 기념일입니다.',''],
 [/^Shavuot(?: I{1,2})?$/,'칠칠절 · 맥추절 · 오순절','첫 수확과 일곱 주가 찬 때를 기념합니다. 유대교 전통에서는 율법 수여도 기억합니다.','LEV/23/15'],
 [/Chanukah/,'하누카 · 수전절','성전 재봉헌을 기념하는 여드레의 절기입니다. 요한복음에는 수전절이 언급됩니다.','JHN/10/22'],
 [/^Shushan Purim$/,'수산 부림절','수산에서 구원을 기뻐한 날을 기억하며, 예루살렘 등 성벽 도시에서 지킵니다.','EST/9/18'],
 [/^Purim$/,'부림절','에스더서에 기록된 유대 백성의 구원을 기억합니다.','EST/9/22'],
 [/Tu BiShvat/,'투 비슈바트','나무의 새해로 알려진 유대교 전통 기념일입니다.',''],
 [/Lag BaOmer/,'라그 바오메르','오메르를 세는 33일째의 유대교 전통 기념일입니다.',''],
 [/Rosh Chodesh/,'로쉬 호데쉬 · 월삭','히브리력 새 달의 시작을 표시합니다. 30일과 다음 달 1일 이틀인 경우도 있습니다.','NUM/28/11'],
 [/Tzom Gedaliah/,'그달리야 금식','총독 그달리야의 죽음을 기억하는 금식일입니다.','2KI/25/25'],
 [/Asara B'Tevet/,'테베트 10일 금식','예루살렘 포위의 시작을 기억합니다.','2KI/25/1'],
 [/Ta'anit Esther/,'에스더 금식','부림절에 앞서 금식과 구원의 이야기를 기억합니다.','EST/4/16'],
 [/Ta'anit Bechorot/,'장자 금식','유월절 전날의 전통적 금식입니다.','EXO/12/29'],
 [/Tzom Tammuz/,'탐무즈 17일 금식','예루살렘 성벽이 뚫린 일을 기억하는 유대교 전통 금식일입니다.',''],
 [/Tish'a B'Av/,'아브 9일 금식','성전 파괴 등 민족의 슬픔을 기억하는 유대교 전통 금식일입니다.','2KI/25/9'],
 [/^Shabbat /,'안식일 특별 기념','회당의 토라 낭독과 절기 준비에 연결된 특별 안식일입니다.','EXO/20/8'],
];
let enabled=false, israel=true;
try { enabled=localStorage.getItem('logbible-hebrew-calendar')==='true';israel=localStorage.getItem('logbible-hebrew-israel')!=='false'; } catch {}
const cache=new Map();
const dateKey=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const safe=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function hebrewDate(day) {
 const h=new HDate(new Date(day+'T12:00:00'));
 return {day:h.getDate(),month:months[h.getMonthName()] ?? h.getMonthName(),year:h.getFullYear()};
}
function eventsFor(day) {
 const year=Number(day.slice(0,4)),key=year+'/'+israel;
 if(!cache.has(key)) {
  const entries=HebrewCalendar.calendar({year,isHebrewYear:false,il:israel,omer:true,sedrot:true});
  const map=new Map();
  for(const event of entries) {
   if(event.getDesc()==='Rosh Hashana LaBehemot')continue;
   const date=dateKey(event.getDate().greg());
   const list=map.get(date) ?? [];
   list.push(event);
   map.set(date,list);
  }
  cache.set(key,map);
 }
 return cache.get(key).get(day) ?? [];
}
const omerDay=event=>Number(event.getDesc().match(/^Omer ([1-9]|[1-4][0-9])$/)?.[1])||0;
function eventInfo(event) {
 const omer=omerDay(event);
 if(omer)return {title:(omer===1?'초실절 · ':'')+'오메르 '+omer+'일차',detail:'초실을 드리는 날부터 칠칠절까지 일곱 주를 세는 기간입니다.',ref:'LEV/23/15',english:'Omer '+omer,eve:false};
 const desc=event.getDesc();
 const eve=desc.startsWith('Erev ');
 const name=eve?desc.slice(5):desc;
 if(event.getFlags()&flags.PARSHA_HASHAVUA)return {title:'주간 토라 낭독',detail:desc};
 if(/^Pesach [IVX]+(?: |$)/.test(name)){
  const number=event.getDate().getDate()-14;
  const title=number===8?'유월절 8일차 · 해외 공동체':'유월절 · 무교절 '+number+'일차';
  return {title,detail:'누룩을 넣지 않은 빵을 먹으며 출애굽을 기억하는 절기입니다.',ref:'LEV/23/6',english:desc};
 }
 if(name==='Shmini Atzeret'&&israel)return {title:'쉐미니 아체레트 · 심핫 토라',detail:'이스라엘에서는 여덟째 날 성회와 심핫 토라를 같은 날에 지킵니다.',ref:'LEV/23/36',english:desc,eve};
 const entry=holidays.find(([pattern])=>pattern.test(name));
 const detail=entry?.[2] ?? ((event.getFlags()&flags.MODERN_HOLIDAY)?'이스라엘의 현대 기념일입니다.':'유대력의 전통 기념일입니다.');
 return {title:entry?.[1] ?? name,detail,ref:entry?.[3] ?? '',english:desc,eve};
}
// Centers of the oil surfaces, as percentages of the illustration.
const hanukkahWicks=[[18.5,19.8],[26.4,19.8],[34.4,20],[42,20.1],[49.9,14.9],[57.9,20],[65.7,19.8],[73.5,19.9],[81.5,19.7]];
function hanukkahLighting(desc) {
 const candles=desc.match(/^Chanukah: ([1-8]) Candles?$/);
 const finalDay=desc==='Chanukah: 8th Day';
 const night=finalDay?8:Number(candles?.[1]);
 if(!night)return '';
 const lights=hanukkahWicks.map(([x,y],index)=>{
  const helper=index===4;
  const order=8-index+(index<4?0:1);
  if(!helper && order>night)return '';
  return '<span class="hanukkah-flame" style="--wick-x:'+x+'%;--wick-y:'+y+'%"></span>';
 }).join('');
 const caption=night+'일차 · '+night+'개 + 샤마시'+(finalDay?' (전날 밤 점등)':'');
 return '<figure class="hanukkah-lighting"><div class="hanukkah-menorah" role="img" aria-label="기름 등잔 9개 중 점등 '+(night+1)+'개. 가운데는 샤마시.">'+
  '<img src="./hanukkah-sanctuary-compact.jpg" width="900" height="600" alt=""><div class="hanukkah-flames" aria-hidden="true">'+lights+'</div></div>'+
  '<figcaption>'+caption+'</figcaption></figure>';
}
export function hebrewOptions() {
 const toggle='<button type="button" class="btn hebrew-toggle-compact" data-hebrew-toggle="true" aria-pressed="'+enabled+'"><span class="calendar-toggle-track" aria-hidden="true"></span>히브리력</button>';
 const scheme=enabled?'<details class="hebrew-scheme-menu"><summary aria-label="절기 기준 선택: '+(israel?'이스라엘':'해외 공동체')+'"><span class="hebrew-scheme-label">'+(israel?'이스라엘':'해외 공동체')+'</span><svg class="hebrew-scheme-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></summary><div class="hebrew-scheme-options"><button type="button" data-hebrew-scheme="israel" aria-pressed="'+israel+'">이스라엘</button><button type="button" data-hebrew-scheme="diaspora" aria-pressed="'+!israel+'">해외 유대 공동체</button></div></details>':'';
 return '<div class="hebrew-options" role="group" aria-label="달력 표시 설정">'+toggle+scheme+'</div>';
}
const festivalIcons={
 shabbat:['안식일','indigo','M12 5v16m-5 1h10M2 6v4a10 8 0 0 0 20 0V6M5.3 6v4a6.7 5 0 0 0 13.4 0V6M8.7 6v4a3.3 2.2 0 0 0 6.6 0V6'],
 pesach:['유월절','rose','M7 8a5 5 0 0 1 10 0c3-1 5 .5 4 3-1 2-3 2-4 1v2a5 5 0 0 1-10 0v-2c-1 1-3 1-4-1-1-2.5 1-4 4-3Zm3 6h.01m4 0h.01m-3 3 1 1 1-1'],
 matzah:['무교절','umber','M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 5h.01m8 0h.01m-4 4h.01m-4 4h.01m8 0h.01'],
 firstfruits:['초실절','olive','M12 21V4M8 19l-4-8m12 8 4-8M5 19h14M12 9C8 9 8 5 8 5s4 0 4 4Zm0 4c4 0 4-4 4-4s-4 0-4 4Z'],
 shavuot:['오순절·칠칠절','violet','M12 7a4.5 4.5 0 0 0-9 0v13h18V7a4.5 4.5 0 0 0-9 0Zm0 0v13M6 10h3m-3 4h3m6-4h3m-3 4h3'],
 trumpets:['나팔절','copper','M3 14c5 3 9 1 11-5l1-4 6 4c-1 7-6 12-12 12-3 0-5-2-6-4l-1-2Zm12-9c-1 2 4 6 6 4'],
 atonement:['속죄일','plum','M3 4h18M5 4v15l4 1 3-2 3 2 4-1V4M9 8v7m6-7v7'],
 sukkot:['초막절','teal','M3 9h18M5 9v12m14-12v12M2 9l5-5h10l5 5M8 9l3-5m5 5-3-5'],
 purim:['부림절','magenta','m3 7 5 4 4-6 4 6 5-4-2 11H5L3 7Zm2 14h14'],
 hanukkah:['수전절','gold','M12 2c2 5 8 8 8 13a8 8 0 1 1-16 0c0-3 2-5 4-7 0 3 1 4 2 4 2-2 3-6 2-10Z']
};
const isShabbat=day=>new Date(day+'T12:00:00').getDay()===6;
function festivalsOn(day,events,omer) {
 const names=events.map(event=>event.getDesc()).join('|');
 return [
  /(?:^|\|)(?:Erev Pesach|Pesach VIII)(?:\||$)/.test(names)&&'pesach',
  /(?:^|\|)Pesach (?:I|II|III|IV|V|VI|VII)(?: |\||$)/.test(names)&&'matzah',
  omer===1&&'firstfruits',
  /(?:^|\|)Shavuot/.test(names)&&'shavuot',
  /(?:^|\|)Rosh Hashana (?:I{1,2}|[0-9]{4})/.test(names)&&'trumpets',
  /(?:^|\|)Yom Kippur(?:\||$)/.test(names)&&'atonement',
  /(?:^|\|)Sukkot/.test(names)&&'sukkot',
  /(?:^|\|)(?:Shushan )?Purim(?:\||$)/.test(names)&&'purim',
  /(?:^|\|)Chanukah:/.test(names)&&'hanukkah',
  isShabbat(day)&&'shabbat'
 ].filter(Boolean);
}
export function hebrewDayCell(day,number) {
 const dayNumber='<span class="calendar-day-number">'+number+'</span>';
 if(!enabled)return {markup:'<span class="calendar-day-heading">'+dayNumber+'</span>',label:''};
 const h=hebrewDate(day),events=eventsFor(day);
 const omer=events.map(omerDay).find(Boolean);
 const festivals=festivalsOn(day,events,omer);
 const icons=festivals.map(id=>{
  const [label,color,path]=festivalIcons[id];
  return '<svg class="calendar-festival-icon festival-'+color+'" viewBox="0 0 24 24" aria-hidden="true"><title>'+label+'</title><path d="'+path+'"/></svg>';
 }).join('');
 const markup='<span class="calendar-day-heading">'+dayNumber+'</span>'+
  '<small class="hebrew-cell-date">'+(h.day===1?h.month+' ':'')+h.day+'</small>'+
  ((icons||omer)?'<span class="calendar-day-details">'+
   (icons?'<span class="calendar-day-festivals" aria-hidden="true">'+icons+'</span>':'')+
   (omer?'<small class="hebrew-omer-day">오메르 '+omer+'</small>':'')+'</span>':'');
 const label=festivals.map(id=>festivalIcons[id][0]).concat(omer?['오메르 '+omer+'일차']:[]).join(', ');
 return {markup,label};
}
export function hebrewDayDetail(day) {
 if(!enabled)return '';
 const h=hebrewDate(day),dayEvents=eventsFor(day),events=dayEvents.map(eventInfo);
 const festivals=festivalsOn(day,dayEvents,dayEvents.map(omerDay).find(Boolean));
 if(isShabbat(day)&&!events.some(info=>info.title.startsWith('안식일')))events.push({title:'안식일',detail:'한 주의 일곱째 날에 쉬는 날입니다.',ref:'EXO/20/8'});
 const titles={shabbat:/안식일/,pesach:/유월절/,matzah:/^유월절 · 무교절/,firstfruits:/^초실절/,shavuot:/^칠칠절/,trumpets:/^나팔절/,atonement:/^대속죄일/,sukkot:/^초막절/,purim:/부림절/};
 const illustrations=new Map();
 for(const id of festivals){
  const info=events.find(item=>titles[id]?.test(item.title));
  if(info)illustrations.set(info,'<img class="hebrew-festival-art" src="./festival-art/'+(id==='shabbat'?'shabbat-v483':id)+'.jpg" width="498" height="332" alt="" decoding="async">');
 }
 return '<section class="card hebrew-day-detail"><header class="row"><h2>'+h.month+' '+h.day+'일</h2><span class="reading-badge">'+h.year+'년</span></header>'+
 '<p class="muted">'+(israel?'이스라엘':'해외 유대 공동체')+' 기준 · 해당 양력일 낮의 히브리 날짜</p>'+
 (events.length?events.map(info=>'<article><h3>'+safe(info.title)+(info.eve?' 전날':'')+'</h3>'+(info.english?(hanukkahLighting(info.english)||'<p class="muted">'+safe(info.english)+'</p>'):'')+(illustrations.get(info)||'')+'<p>'+safe(info.detail)+'</p>'+(info.ref?'<button type="button" class="note-link" data-atlas-ref="'+info.ref+'">'+safe(reference(info.ref))+' 읽기 →</button>':'')+'</article>').join(''):'<p>이날은 등록된 절기나 특별 기념일이 없어요.</p>')+
 '</section>';
}
export function hebrewAction(target) {
 if(target.hebrewToggle){enabled=!enabled;try{localStorage.setItem('logbible-hebrew-calendar',String(enabled));}catch{}return true;}
 if(target.hebrewScheme){israel=target.hebrewScheme==='israel';try{localStorage.setItem('logbible-hebrew-israel',String(israel));}catch{}return true;}
 return false;
}
export function hebrewEnabled() {return enabled;}

"use strict";
const APP_VERSION="v250";
const $=(s,el=document)=>el.querySelector(s);
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v);return true}catch{return false}},del(k){try{localStorage.removeItem(k)}catch{}}};
const LS={data:"shhDiary.data.v1",config:"shhDiary.githubConfig.v1",sha:"shhDiary.sha.v1",dirty:"shhDiary.dirty.v1",recent:"shhDiary.recentSearch.v2",recentV1:"shhDiary.recentSearch.v1",bio:"shhDiary.bio.v1",google:"shhDiary.google.v1",accountSplit:"shhDiary.accountSplit.v1",githubOwner:"shhDiary.githubOwner.v1",seenAccounts:"shhDiary.seenAccounts.v1"};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const DAYS=["일","월","화","수","목","금","토"];
const pad=n=>String(n).padStart(2,"0");
const dateKey=d=>{const x=new Date(d);return `${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}`};
const fmtTime=d=>{const x=new Date(d);return `${pad(x.getHours())}:${pad(x.getMinutes())}`};
const fmtDayLabel=k=>{const[y,m,d]=k.split("-").map(Number);const dt=new Date(y,m-1,d);const today=dateKey(new Date());const yest=dateKey(Date.now()-864e5);const base=`${m}월 ${d}일 (${DAYS[dt.getDay()]})`;return k===today?`오늘 · ${base}`:k===yest?`어제 · ${base}`:base};

// 페이지 핀치 줌 차단 (iOS Safari는 viewport user-scalable=no를 무시할 수 있음). 라이트박스 이미지 확대는 예외.
(function blockPageZoom(){
  const inLightbox=e=>!!(e.target&&e.target.closest&&e.target.closest(".lightbox"));
  ["gesturestart","gesturechange","gestureend"].forEach(ev=>
    document.addEventListener(ev,e=>{if(!inLightbox(e))e.preventDefault()},{passive:false}));
  document.addEventListener("touchmove",e=>{
    if(e.touches.length>1&&!inLightbox(e))e.preventDefault();
  },{passive:false});
})();
/* v230: 프로필 이미지 우선순위 — 직접 바꾼 이미지 > 구글 사진(기본) > 기본 이미지.
   삭제하면 profileImageMode="default"가 되어 구글 사진이 다시 뜨지 않고 기본 이미지로 돌아간다. */
const profileImageSrc=()=>{
  const st=(typeof data!=="undefined"&&data.settings)||{};
  if(st.profileImage)return st.profileImage;
  if(st.profileImageMode!=="default"&&typeof googleConfig!=="undefined"&&googleConfig.profile&&googleConfig.profile.picture)
    return googleConfig.profile.picture;
  return `default-profile.png?v=${APP_VERSION.slice(1)}`;
};
const mascotSrc=profileImageSrc;
const profileDisplayName=()=>{
  const st=(typeof data!=="undefined"&&data.settings)||{};
  if(st.profileName)return st.profileName;
  const p=(typeof googleConfig!=="undefined"&&googleConfig.profile)||null;
  return (p&&p.name)||"";
};
const mascotSVG=()=>`<img class="mascot-img" src="${mascotSrc()}" alt="프로필">`;
const ICONS={
 cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="7.5" cy="14" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="14" r="1" fill="currentColor" stroke="none"/><circle cx="16.5" cy="14" r="1" fill="currentColor" stroke="none"/><circle cx="7.5" cy="17.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="17.5" r="1" fill="currentColor" stroke="none"/></svg>',
 search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>',
 gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 8.5A3.5 3.5 0 1 0 12 15.5 3.5 3.5 0 1 0 12 8.5z"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.7 7.7 0 0 0-2.6-1.5L14 2.5h-4L9.6 5a7.7 7.7 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.7 7.7 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.7 7.7 0 0 0 2.6-1.5l2.4 1 2-3.4z"/></svg>',
 mic:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
 tag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20 20 4M9 4H4v5M20 15v5h-5" opacity="0"/><path d="M10 3 8 21M16 3l-2 18M4 9h17M3 15h17"/></svg>',
 file:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/></svg>',
  photo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="6" width="15" height="14" rx="2"/><path d="M18 6h1a2 2 0 0 1 2 2v10"/><circle cx="8.5" cy="11" r="1.6"/><path d="m4 18 4.5-4.5 3 3L15 13l3 3"/></svg>',
 camera:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
 reply:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 7 4 12l5 5M4 12h9a7 7 0 0 1 7 7v1"/></svg>',
 edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
 faceid:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 10v1.5M15 10v1.5M12 9v4h-1M9.5 16.5a4 4 0 0 0 5 0"/></svg>',
 lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
 check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5.5"/></svg>',
 trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
 chart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 20V10M12 20V4M19 20v-8"/></svg>',
 bell:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15zM10 21a2.2 2.2 0 0 0 4 0"/></svg>',
 globe:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/></svg>',
 sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>',
 moon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 14A8.5 8.5 0 1 1 10 4a7 7 0 0 0 10 10z"/></svg>',
 phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/></svg>',
 upload:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 16V4m0 0L7 9m5-5 5 5M4 20h16"/></svg>',
 download:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 4v12m0 0 5-5m-5 5-5-5M4 20h16"/></svg>',
 db:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
 branch:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="6" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="7" r="2.5"/><path d="M6 7.5v9M18 9.5c0 5-7 3-9.5 6"/></svg>',
 key:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="15" r="5"/><path d="m11.5 11.5 8-8M17 6l3 3M14 9l2.5 2.5"/></svg>',
 dots:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="5" r="1.6"/><circle cx="12" cy="5" r="1.6"/><circle cx="19" cy="5" r="1.6"/><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/><circle cx="5" cy="19" r="1.6"/><circle cx="12" cy="19" r="1.6"/><circle cx="19" cy="19" r="1.6"/></svg>',
 expand:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 4H4v5M4 4l6 6M15 20h5v-5M20 20l-6-6"/></svg>',
 info:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none"/></svg>',
 pie:'<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9h-9z" fill="currentColor"/><path d="M14 3.2A9 9 0 0 1 20.8 10H14z" fill="currentColor" opacity=".25"/></svg>',
 palette:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.9 1.8-1.8 0-.8-.6-1.4-.6-2.2 0-.9.7-1.6 1.7-1.6H17a4.5 4.5 0 0 0 4.5-4.5C21.5 6.4 17.2 3 12 3z"/><circle cx="7.5" cy="10.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="11" cy="7.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="9" r="1.1" fill="currentColor" stroke="none"/></svg>',
 grid:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>'
};

/* v199: 긍정 그룹 색을 차분한 초록으로 변경 (혜린 요청).
   v198: 기분 총 23종 — 걱정·안도·놀람·부끄러움·답답함·후회·그리움 추가.
   v197: 기분 색을 감정 그룹별로 통일 — 색만 봐도 어떤 감정인지 알 수 있게.
   긍정=차분한 초록, 애매/차분=연보라 회색, 부정=붉은 주황, 우울/가라앉음=슬레이트 파랑.
   v191 톤 다운 수준은 유지.
   v187: 기분(감정) 기록 — 설정에서 켠 경우에만 UI/표시/통계가 나타난다.
   표시는 "😊행복"처럼 이모지+이름을 붙인 알약. 한 글에 기분 여러 개, 원글에만. */
const MOOD_GROUP_COLORS={
  positive:{bg:"#e1efe0",fg:"#527a52"}, /* 긍정: 행복·기쁨·즐거움·뿌듯·안도·감사·설렘 */
  calm:{bg:"#e9e6f0",fg:"#655f78"},     /* 애매/차분: 평온·반성·놀람·부끄러움 */
  negative:{bg:"#f6e1da",fg:"#96503f"}, /* 부정: 화남·불안·걱정·피곤·힘듦·답답함 */
  low:{bg:"#dfe8f2",fg:"#4d637e"}       /* 우울/가라앉음: 슬픔·우울·외로움·무기력·후회·그리움 */
};
const MOODS=[
  {id:"happy",emoji:"🥰",label:"행복",group:"positive"},
  {id:"joy",emoji:"😊",label:"기쁨",group:"positive"},
  {id:"fun",emoji:"😄",label:"즐거움",group:"positive"},
  {id:"sad",emoji:"😢",label:"슬픔",group:"low"},
  {id:"angry",emoji:"😡",label:"화남",group:"negative"},
  {id:"anxious",emoji:"😰",label:"불안",group:"negative"},
  {id:"worried",emoji:"😟",label:"걱정",group:"negative"},
  {id:"depressed",emoji:"😔",label:"우울",group:"low"},
  {id:"tired",emoji:"😴",label:"피곤",group:"negative"},
  {id:"proud",emoji:"🤗",label:"뿌듯",group:"positive"},
  {id:"struggling",emoji:"😫",label:"힘듦",group:"negative"},
  {id:"frustrated",emoji:"😤",label:"답답함",group:"negative"},
  {id:"calm",emoji:"😌",label:"평온",group:"calm"},
  {id:"relief",emoji:"😮‍💨",label:"안도",group:"positive"},
  {id:"reflect",emoji:"🪞",label:"반성",group:"calm"},
  {id:"surprised",emoji:"😲",label:"놀람",group:"calm"},
  {id:"embarrassed",emoji:"🙈",label:"부끄러움",group:"calm"},
  {id:"gratitude",emoji:"🙏",label:"감사",group:"positive"},
  {id:"flutter",emoji:"💗",label:"설렘",group:"positive"},
  {id:"lonely",emoji:"🌙",label:"외로움",group:"low"},
  {id:"lethargic",emoji:"🫠",label:"무기력",group:"low"},
  {id:"regret",emoji:"😞",label:"후회",group:"low"},
  {id:"longing",emoji:"🥺",label:"그리움",group:"low"}
].map(m=>({...m,...MOOD_GROUP_COLORS[m.group]}));
const moodDef=id=>MOODS.find(m=>m.id===id)||null;
/* v188: 옛 기분 값 처리 — 좋음→기쁨, 괜찮음→즐거움으로 옮기고,
   보통은 대응하는 새 기분이 없어 비운다. */
const MOOD_ALIASES={good:"joy",okay:"fun"};
const normalizeMoodId=id=>moodDef(id)?id:(MOOD_ALIASES[id]||null);
/* v194: 한 글에 기분 여러 개 — moods 배열로 저장하고, 옛 단일 mood도 읽는다. */
function normalizeMoodIds(value){
  const raw=Array.isArray(value)?value:(value?[value]:[]);
  const out=[];
  raw.forEach(v=>{const id=normalizeMoodId(v);if(id&&!out.includes(id))out.push(id)});
  return out;
}
const entryMoodIds=e=>normalizeMoodIds(e&&Array.isArray(e.moods)?e.moods:(e?e.mood:null));
const moodEnabled=()=>!!(typeof data!=="undefined"&&data.settings&&data.settings.moodEnabled);
function moodPillHTML(id){
  const m=moodDef(id);if(!m)return "";
  return `<span class="tag-pill mood-pill" style="--tag-bg:${m.bg};--tag-fg:${m.fg}">${m.emoji}${m.label}</span>`;
}
const moodPillsHTML=ids=>normalizeMoodIds(ids).map(moodPillHTML).join("");
/* 감정 분석 집계: 원글만, 기간(today/month/all) 필터. 한 글에 기분이
   여러 개면 각각 센다. 날짜 대표 기분은 그날 가장 최근 원글의 첫 번째 기분.
   byDay는 달력 표시용으로 전체를 담고, days는 선택 기간 안의 기록한 날 수.
   v202: 기간별 화면 재구성용으로 오늘 시간순 목록, 그룹 비율,
   월별 흐름, 최장 연속 기록을 함께 낸다. */
const MOOD_GROUPS=[
  {id:"positive",label:"긍정"},
  {id:"calm",label:"애매·차분"},
  {id:"negative",label:"부정"},
  {id:"low",label:"우울·가라앉음"}
].map(g=>({...g,...MOOD_GROUP_COLORS[g.id]}));
function moodStatsData(entries,period,nowDate){
  const now=nowDate||new Date();
  const counts={};MOODS.forEach(m=>counts[m.id]=0);
  const byDay={};const periodDays=new Set();let total=0,entryCount=0;
  /* v195 추가 통계: 요일별·시간대별 대표 기분(선택 기간 기준),
     연속 기록과 최근 7일 흐름(기간과 무관하게 전체 기준). */
  const weekdayCounts=Array.from({length:7},()=>({}));
  const bandCounts=[{},{},{},{}]; /* 아침(5-11) 낮(11-17) 저녁(17-22) 밤(그 외) */
  const allDays=new Set();
  const todayList=[]; /* 오늘 화면: 시간순 기분 목록 */
  const groupCounts={positive:0,calm:0,negative:0,low:0};
  const monthMap=new Map(); /* 전체 화면: 월별 흐름 (전체 기준) */
  (entries||[]).filter(e=>e&&!e.replyTo&&entryMoodIds(e).length).slice().sort(byCreatedAsc).forEach(e=>{
    const d=new Date(e.createdAt);
    if(Number.isNaN(d.getTime()))return;
    const ids=entryMoodIds(e);
    byDay[dateKey(d)]=ids[0]; /* 시간순이라 가장 최근 원글의 첫 기분이 남는다 */
    allDays.add(dateKey(d));
    if(dateKey(d)===dateKey(now))todayList.push({time:fmtTime(d),ids:[...ids]});
    { /* 월별 흐름은 기간과 무관하게 전체를 쌓는다 */
      const mk=`${d.getFullYear()}-${pad(d.getMonth()+1)}`;
      if(!monthMap.has(mk))monthMap.set(mk,{key:mk,year:d.getFullYear(),month:d.getMonth()+1,total:0,counts:{},groups:{positive:0,calm:0,negative:0,low:0}});
      const mo=monthMap.get(mk);
      ids.forEach(id=>{mo.total++;mo.counts[id]=(mo.counts[id]||0)+1;mo.groups[moodDef(id).group]++});
    }
    if(period==="today"&&dateKey(d)!==dateKey(now))return;
    if(period==="month"&&!(d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth()))return;
    entryCount++;
    const h=d.getHours();
    const band=h>=5&&h<11?0:h>=11&&h<17?1:h>=17&&h<22?2:3;
    ids.forEach(id=>{
      counts[id]++;total++;
      groupCounts[moodDef(id).group]++;
      weekdayCounts[d.getDay()][id]=(weekdayCounts[d.getDay()][id]||0)+1;
      bandCounts[band][id]=(bandCounts[band][id]||0)+1;
    });
    periodDays.add(dateKey(d));
  });
  const topOf=obj=>{
    let best=null;
    MOODS.forEach(m=>{const n=obj[m.id]||0;if(n&&(!best||n>best.n))best={id:m.id,n}});
    return best;
  };
  const weekday=weekdayCounts.map(topOf);
  const bands=bandCounts.map(obj=>({...topOf(obj),total:Object.values(obj).reduce((a,b)=>a+b,0)}));
  /* 연속 기록: 오늘 기록이 없으면 어제까지 이어진 연속으로 센다 */
  let streak=0;
  {
    const cur=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    if(!allDays.has(dateKey(cur)))cur.setDate(cur.getDate()-1);
    while(allDays.has(dateKey(cur))){streak++;cur.setDate(cur.getDate()-1)}
  }
  const recent7=[...Array(7)].map((_,i)=>{
    const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-(6-i));
    const k=dateKey(d);
    return{key:k,day:d.getDate(),weekday:d.getDay(),moodId:byDay[k]||null,isToday:i===6};
  });
  /* 최장 연속 기록 (전체 기준) */
  let longestStreak=0;
  {
    const sorted=[...allDays].sort();
    let run=0,prev=null;
    sorted.forEach(k=>{
      const [y,m,dd]=k.split("-").map(Number);
      const cur=new Date(y,m-1,dd);
      run=prev&&Math.round((cur-prev)/864e5)===1?run+1:1;
      if(run>longestStreak)longestStreak=run;
      prev=cur;
    });
  }
  const months=[...monthMap.values()].sort((a,b)=>a.key<b.key?-1:1)
    .map(mo=>({...mo,topId:(topOf(mo.counts)||{}).id||null}));
  return{counts,total,entryCount,byDay,days:periodDays.size,weekday,bands,streak,longestStreak,recent7,todayList,groupCounts,months,hasAny:allDays.size>0};
}
const defaultSettings={design:"chat",designResetV11:false,replyLine:true,sortAsc:true,writeMode:"inline",fontSize:14,language:"device",weekStart:0,dark:"light",theme:"mono",fontFamily:"default",customFont:null,customFonts:[],profileImage:"",profileImageMode:"",profileName:"",tagColors:{},tagPaletteV2:false,moodEnabled:false,pinEnabled:false,pinHash:""};
/* v230: 계정별 데이터 분리.
   - 로그인한 구글 계정마다 일기 데이터를 따로 저장한다. 로그아웃하면 게스트
     데이터로 바뀌어 그 계정 일기가 보이지 않고, 같은 계정으로 다시 로그인하면
     그 계정 데이터가 다시 보인다.
   - 계정 키는 이메일 기준이다(v229에서 저장된 프로필에 sub가 없어도 같은 키가
     유지되게). 프로필이 저장돼 있으면 토큰이 만료됐어도 그 계정 데이터를
     보여 주고 다시 로그인을 유도한다. 로그아웃하면 프로필을 지워 게스트가 된다.
   - 기존 단일 데이터(LS.data)는 처음 한 번 현재 계정(로그인 상태면 그 계정,
     아니면 게스트) 키로 복사해 귀속시킨다. 원본 키는 백업으로 남겨 두고
     다시 읽지 않으며, 삭제하지 않는다. */
const googleConfig=loadJSON(LS.google,{profile:null});
const accountKeyForProfile=p=>(p&&(p.email||p.sub))?"g:"+String(p.email||p.sub).toLowerCase():"guest";
let currentAccount=accountKeyForProfile(googleConfig.profile);
const accountDataKey=acct=>LS.data+"."+encodeURIComponent(acct);
const accountDirtyKey=acct=>LS.dirty+"."+encodeURIComponent(acct);
const accountShaKey=acct=>LS.sha+"."+encodeURIComponent(acct);
const accountDriveDirtyKey=acct=>"shhDiary.driveDirty.v1."+encodeURIComponent(acct);
const accountDriveSyncAtKey=acct=>"shhDiary.driveSyncAt.v1."+encodeURIComponent(acct);
const accountRecentKey=acct=>LS.recent+"."+encodeURIComponent(acct);
(function migrateAccountSplit(){
  if(store.get(LS.accountSplit)==="1")return;
  const legacy=store.get(LS.data);
  const target=accountDataKey(currentAccount);
  if(legacy&&store.get(target)==null)store.set(target,legacy);
  if(store.get(accountDirtyKey(currentAccount))==null&&store.get(LS.dirty)!=null)
    store.set(accountDirtyKey(currentAccount),store.get(LS.dirty));
  if(store.get(accountShaKey(currentAccount))==null&&store.get(LS.sha)!=null)
    store.set(accountShaKey(currentAccount),store.get(LS.sha));
  if(store.get(accountRecentKey(currentAccount))==null&&store.get(LS.recent)!=null)
    store.set(accountRecentKey(currentAccount),store.get(LS.recent));
  store.set(LS.accountSplit,"1");
})();
let seenAccounts=loadJSON(LS.seenAccounts,[]);
if(!Array.isArray(seenAccounts))seenAccounts=[];
function markAccountSeen(acct){
  if(acct&&acct!=="guest"&&!seenAccounts.includes(acct)){
    seenAccounts.push(acct);
    store.set(LS.seenAccounts,JSON.stringify(seenAccounts));
  }
}
markAccountSeen(currentAccount);
/* v231: 게스트 복사본 정리 — 기존 데이터가 게스트 키로 귀속된 뒤 계정으로
   복사되면 게스트 쪽에도 같은 글이 남아 로그아웃해도 보였다. 계정에 있는
   글(id 동일)은 게스트 쪽에서 지우고, 게스트에서 새로 쓴 글(id가 계정에
   없음)은 그대로 둔다. 프로필도 계정 것과 같으면 기본으로 되돌린다. */
function stripDataPayload(d){
  const st=d.settings||{};
  const strip=f=>f?{...f,dataUrl:""}:f;
  return{...d,entries:(d.entries||[]).map(e=>{const{_revealed,...rest}=e;return{...rest,media:(e.media||[]).map(m=>{const{dataUrl,poster,_fetching,_hydrating,...meta}=m;return meta})}}),
    settings:{...st,customFonts:(Array.isArray(st.customFonts)?st.customFonts:[]).map(strip),customFont:strip(st.customFont)}};
}
function cleanGuestCopies(sourceDatas,{clearProfile=false}={}){
  const sources=(sourceDatas||[]).filter(Boolean);
  if(!sources.length&&!clearProfile)return false;
  if(store.get(accountDataKey("guest"))==null)return false;
  const guest=loadData("guest");
  const accountIds=new Set();
  sources.forEach(d=>(d.entries||[]).forEach(e=>accountIds.add(e.id)));
  const before=guest.entries.length;
  guest.entries=guest.entries.filter(e=>!accountIds.has(e.id));
  let changed=guest.entries.length!==before;
  const accountDeleted=new Set();
  sources.forEach(d=>Object.keys(d.deleted||{}).forEach(id=>accountDeleted.add(id)));
  Object.keys(guest.deleted||{}).forEach(id=>{
    if(accountIds.has(id)||accountDeleted.has(id)){delete guest.deleted[id];changed=true}
  });
  const gs=guest.settings||(guest.settings={});
  const sameProfile=sources.some(d=>d.settings&&((gs.profileImage&&gs.profileImage===d.settings.profileImage)||(gs.profileName&&gs.profileName===d.settings.profileName)));
  if(clearProfile||sameProfile){
    if(gs.profileImage||gs.profileName||gs.profileImageMode!=="default"){gs.profileImage="";gs.profileName="";gs.profileImageMode="default";changed=true}
  }
  if(changed)store.set(accountDataKey("guest"),JSON.stringify(stripDataPayload(guest)));
  return changed;
}
cleanGuestCopies(seenAccounts.map(acct=>loadData(acct)));
let data=loadData(currentAccount);
const SYNC_REPO="haedoz/diary-data";
let config=loadJSON(LS.config,{name:"",token:"",repoFullName:SYNC_REPO,branch:"main",folder:"shh-diary"});
["name","token","branch","folder"].forEach(k=>{if(typeof config[k]!=="string")config[k]=k==="branch"?"main":k==="folder"?"shh-diary":""});
config.repoFullName=SYNC_REPO; /* 동기화 레포는 내부 기본값으로 고정하고 화면에는 노출하지 않는다. */
/* GitHub 동기화 설정(이름·토큰)은 처음 설정한 계정 전용으로 묶는다.
   다른 계정/게스트 상태에서는 GitHub 동기화를 멈춰, 그 계정 데이터가
   기존 동기화 폴더를 덮어쓰지 않게 한다. */
let githubOwner=store.get(LS.githubOwner)||"";
if(!githubOwner&&config.name&&config.token){
  githubOwner=currentAccount;
  store.set(LS.githubOwner,githubOwner);
}
let remoteSha=store.get(accountShaKey(currentAccount))||"";
let dirty=store.get(accountDirtyKey(currentAccount))==="1";
let driveDirty=store.get(accountDriveDirtyKey(currentAccount))==="1"||dirty;
let lastDriveSyncAt=store.get(accountDriveSyncAtKey(currentAccount))||"";
let replyTo=null, editingId=null, selecting=false, selected=new Set(), syncing=false, lastSyncAt="";
let syncState=dirty?"pending":"idle", pushTimer=null, pushRetryDelay=0, dataRev=0, lastPullAt=0;
let appLocked=false,syncDeferred=false,afterUnlockWork=null,lastLockMascotSrc="";
/* v222: 잠긴 글 PIN 확인은 이번 앱 세션 동안만 열린 상태로 유지한다.
   메모리에만 두고 저장하지 않으므로 앱을 나가거나 새로고침하면 다시 잠긴다. */
const sessionRevealed=new Set();
const isLocked=e=>!!(e&&e.secret&&!sessionRevealed.has(e.id));
const mediaURLCache=new Map();

function loadJSON(k,f){try{const v=JSON.parse(store.get(k));if(v==null)return f;return (f&&typeof f==="object"&&!Array.isArray(f)&&typeof v==="object")?{...f,...v}:v}catch{return f}}
function loadData(acct){const d=loadJSON(accountDataKey(acct||currentAccount),null);return normalizeData(d||{version:1,entries:[],deleted:{},settings:{...defaultSettings}})}
function normalizeData(d){d=(d&&typeof d==="object")?d:{};const entries=(Array.isArray(d.entries)?d.entries:[]).filter(e=>e&&typeof e==="object"&&e.id).map(e=>{const entry={text:"",media:[],tags:[],secret:false,replyTo:null,createdAt:new Date().toISOString(),updatedAt:"",...e,media:Array.isArray(e.media)?e.media:[],tags:Array.isArray(e.tags)?e.tags:[],moods:entryMoodIds(e)};delete entry.mood;delete entry._revealed;return entry});return{version:1,updatedAt:d.updatedAt||"",entries,deleted:(d.deleted&&typeof d.deleted==="object")?d.deleted:{},settings:(()=>{const st={...defaultSettings,...((d.settings&&typeof d.settings==="object")?d.settings:{})};if(st.fontSize===15)st.fontSize=14;st.fontSize=Math.min(19,Math.max(12,Number(st.fontSize)||14));delete st.ghostDots;delete st.bioEnabled;delete st.bioCredId;delete st.credId;if(!["mono","peach","orange","cream","sage","sky","lavender"].includes(st.theme))st.theme="mono";if(typeof st.profileImage!=="string")st.profileImage="";if(!["","custom","google","default"].includes(st.profileImageMode))st.profileImageMode=st.profileImage?"custom":"";if(typeof st.profileName!=="string")st.profileName="";st.profileName=st.profileName.slice(0,40);st.moodEnabled=!!st.moodEnabled;{const normFont=cf=>(cf&&typeof cf==="object"&&cf.name)?{id:String(cf.id||""),name:String(cf.name),size:Number(cf.size)||0,type:String(cf.type||""),path:String(cf.path||""),updatedAt:String(cf.updatedAt||""),...(typeof cf.dataUrl==="string"&&cf.dataUrl?{dataUrl:cf.dataUrl}:{})}:null;
      let fonts=(Array.isArray(st.customFonts)?st.customFonts:[]).map(normFont).filter(Boolean);
      const legacy=normFont(st.customFont);
      if(legacy&&!fonts.some(f=>(legacy.path&&f.path===legacy.path)||(f.name===legacy.name&&f.updatedAt===legacy.updatedAt&&f.size===legacy.size)))fonts.push(legacy);
      const seenIds=new Set();
      fonts=fonts.filter(f=>{
        if(!f.id){let h=0;const seed=[f.name,f.size,f.updatedAt,f.path].join("|");for(const c of seed)h=((h*31)+c.codePointAt(0))>>>0;f.id="f"+h.toString(36)}
        f.id=f.id.replace(/[^a-zA-Z0-9_-]/g,"")||"font";
        if(seenIds.has(f.id))return false;
        seenIds.add(f.id);return true;
      });
      st.customFonts=fonts;
      if(st.fontFamily==="custom"){const sel=legacy?fonts.find(f=>(legacy.path&&f.path===legacy.path)||(f.name===legacy.name&&f.updatedAt===legacy.updatedAt)):fonts[0];st.fontFamily=sel?sel.id:"default"}
      if(st.fontFamily!=="default"&&!fonts.some(f=>f.id===st.fontFamily))st.fontFamily="default";
      st.customFont=fonts.find(f=>f.id===st.fontFamily)||null;}st.tagColors=(st.tagColors&&typeof st.tagColors==="object"&&!Array.isArray(st.tagColors))?Object.fromEntries(Object.entries(st.tagColors).filter(([k,v])=>typeof k==="string"&&Number.isInteger(v)&&v>=0&&v<17)):{};if(!st.tagPaletteV2){const remap=[0,1,4,6,8,9,5,10,1,2,3,5,7,8,9,10,11];st.tagColors=Object.fromEntries(Object.entries(st.tagColors).map(([k,v])=>[k,remap[v]]));st.tagPaletteV2=true}if(!st.designResetV11){st.design="chat";st.designResetV11=true}if(st.design==="thread")st.design="timeline";if(!["chat","card","timeline"].includes(st.design))st.design="chat";st.dark={off:"light",device:"system",always:"dark"}[st.dark]||st.dark;if(!["light","dark","system"].includes(st.dark))st.dark="light";return st})()}}
function localDataPayload(){
  const st=data.settings||{};
  const fonts=Array.isArray(st.customFonts)?st.customFonts:[];
  /* 사진·영상·폰트 본문(dataUrl)을 localStorage에 넣으면 5MB 한도에 걸려
     일기 저장 자체가 막힌다. 본문은 IndexedDB/동기화 레포에 두고
     여기에는 메타데이터만 남긴다. */
  const strip=f=>f?{...f,dataUrl:""}:f;
  const entries=(data.entries||[]).map(e=>{const{_revealed,...rest}=e;return{...rest,media:(e.media||[]).map(m=>{
    const{dataUrl,poster,_fetching,_hydrating,...meta}=m;
    return meta;
  })}});
  return{...data,entries,settings:{...st,customFonts:fonts.map(strip),customFont:strip(st.customFont)}};
}
function saveLocal(){
  const ok=store.set(accountDataKey(currentAccount),JSON.stringify(localDataPayload()));
  if(!ok)toast("기기 저장 공간이 부족해요.");
  store.set(accountDirtyKey(currentAccount),dirty?"1":"0");
  store.set(accountDriveDirtyKey(currentAccount),driveDirty?"1":"0");
  if(remoteSha)store.set(accountShaKey(currentAccount),remoteSha);
  if(lastDriveSyncAt)store.set(accountDriveSyncAtKey(currentAccount),lastDriveSyncAt);
}
function saveConfig(){store.set(LS.config,JSON.stringify(config))}
function markDirty(){dataRev++;data.updatedAt=new Date().toISOString();dirty=true;driveDirty=true;if(syncState!=="syncing")syncState="pending";saveLocal();schedulePush();scheduleDriveSync();updateSyncStatusUI();updateDriveStatusUI()}
let toastTimer;function toast(msg){const t=$("#toast");if(!t)return;t.textContent=msg;t.classList.remove("hidden");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.add("hidden"),2600)}
const settings=()=>data.settings;
const sortedEntries=()=>[...data.entries].sort((a,b)=>settings().sortAsc?new Date(a.createdAt)-new Date(b.createdAt):new Date(b.createdAt)-new Date(a.createdAt));
const byCreatedAsc=(a,b)=>new Date(a.createdAt)-new Date(b.createdAt);
/* 답글은 시간순으로 흩어지지 않고 원글 바로 밑에 붙는다.
   원글(루트)만 정렬 순서 설정을 따르고, 답글은 원글 아래에 쓴 순서대로 묶인다. */
function threadedEntries(){
  const all=data.entries,ids=new Set(all.map(e=>e.id));
  const children=new Map(),roots=[];
  for(const e of all){
    const p=e.replyTo;
    if(p&&p!==e.id&&ids.has(p)){if(!children.has(p))children.set(p,[]);children.get(p).push(e)}
    else roots.push(e);
  }
  const seen=new Set(),out=[];
  const visit=(e,depth)=>{
    if(seen.has(e.id))return;
    seen.add(e.id);out.push({entry:e,depth});
    (children.get(e.id)||[]).slice().sort(byCreatedAsc).forEach(c=>visit(c,depth+1));
  };
  roots.sort((a,b)=>settings().sortAsc?byCreatedAsc(a,b):byCreatedAsc(b,a)).forEach(r=>visit(r,0));
  all.slice().sort(byCreatedAsc).forEach(e=>{if(!seen.has(e.id))visit(e,0)});/* 순환 참조 등 도달 못 한 글 */
  return out;
}
const entryById=id=>data.entries.find(e=>e.id===id);
const extractTags=text=>[...new Set([...String(text).matchAll(/#([^\s#]+)/g)].map(m=>m[1]))];
/* 글에 적힌 태그 목록 */
const entryTagList=e=>e?[...new Set([...extractTags(e.text||""),...(e.tags||[])])]:[];
/* 태그 칩: 같은 태그는 항상 같은 색(해시), 태그마다 차분한 다른 색 */
/* v169: 겹치는 색 정리, 확실히 다른 12종. 기존 지정은 가장 가까운 색으로 매핑. */
const TAG_PALETTE=[["#f1c8c4","#9e3429"],["#f1d7ba","#9e5512"],["#ebdfa8","#816812"],["#d0e1b9","#51701b"],["#c0dfcb","#297047"],["#b9deda","#0e6a63"],["#c2dbed","#276395"],["#c6cfec","#354790"],["#d8ccec","#624790"],["#ecc8de","#90346c"],["#d2d2d4","#535358"],["#3a3a3e","#2b2b30"]];
const TAG_COLOR_NAMES=["빨강","주황","노랑","연두","초록","청록","하늘","파랑","보라","자홍","회색","검정"];
function tagColorIndex(tag){const custom=settings().tagColors&&settings().tagColors[tag];if(Number.isInteger(custom)&&TAG_PALETTE[custom])return custom;let h=0;for(const c of String(tag))h=(h*31+c.codePointAt(0))>>>0;return h%TAG_PALETTE.length}
function tagColor(tag){return TAG_PALETTE[tagColorIndex(tag)]}
function allTagsWithCount(){const m=new Map();data.entries.forEach(e=>{const tags=new Set([...(e.tags||[]),...extractTags(e.text||"")]);tags.forEach(t=>m.set(t,(m.get(t)||0)+1))});return[...m.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"ko"))}
function setTagColor(tag,index){
  const tagColors={...(settings().tagColors||{})};
  if(index===null)delete tagColors[tag];else tagColors[tag]=index;
  updateSettings({tagColors});
  /* 검색 화면이 열려 있으면 태그 칩·결과 색도 바로 반영 */
  const sp=$("#searchPage");
  if(sp&&!sp.classList.contains("hidden")){const inp=$("#searchInput",sp);renderSearch(inp?inp.value:"",false)}
}
function openTagColorSheet(tag,{backToList=false}={}){
  const custom=settings().tagColors&&Object.prototype.hasOwnProperty.call(settings().tagColors,tag);
  const current=tagColorIndex(tag);
  const body=openSheet(`<h2>#${esc(tag)} 색상</h2>
    <div class="tag-color-grid">
      ${TAG_PALETTE.map(([bg,fg],i)=>`<button class="tag-color-opt${i===current?" sel":""}" type="button" data-tag-color="${i}" aria-label="${TAG_COLOR_NAMES[i]}">
        <span class="tag-color-swatch" style="--tag-bg:${bg};--tag-fg:${fg}">#</span>
        <span>${TAG_COLOR_NAMES[i]}</span>
        ${i===current?'<span class="tag-color-check">✓</span>':""}
      </button>`).join("")}
    </div>
    ${custom?'<button class="ghost-btn" id="tagColorReset" type="button">기본값으로 되돌리기</button>':'<p class="note" style="text-align:center;margin:14px 0 2px">지금은 기본 색이에요.</p>'}`);
  const done=()=>{if(backToList)openTagColorsSheet();else closeSheet()};
  body.querySelectorAll("[data-tag-color]").forEach(b=>b.onclick=()=>{setTagColor(tag,Number(b.dataset.tagColor));toast(`#${tag} 색을 바꿨어요.`);done()});
  const reset=$("#tagColorReset",body);
  if(reset)reset.onclick=()=>{setTagColor(tag,null);toast(`#${tag} 기본 색으로 되돌렸어요.`);done()};
}
function openTagColorsSheet(){
  const tags=allTagsWithCount();
  const body=openSheet(`<h2>태그 색상</h2>
    ${tags.length?`<div class="group" style="padding:2px 17px">
      ${tags.map(([t,n])=>{const[bg,fg]=tagColor(t);const custom=settings().tagColors&&Object.prototype.hasOwnProperty.call(settings().tagColors,t);return`<button class="row" type="button" data-tag-color-row="${esc(t)}">
        <span class="tag-color-dot" style="--tag-bg:${bg};--tag-fg:${fg}">#</span>
        <span class="grow" style="color:${fg};font-weight:400">#${esc(t)}<span class="sub">${n}개${custom?" · 지정한 색":""}</span></span>
        <span class="chev">›</span>
      </button>`}).join("")}
    </div>`:'<div class="empty">아직 태그가 없어요. 일기에 #태그를 쓰면 여기에서 색을 정할 수 있어요.</div>'}`);
  body.querySelectorAll("[data-tag-color-row]").forEach(b=>b.onclick=()=>openTagColorSheet(b.dataset.tagColorRow,{backToList:true}));
}
/* v155: 설정에서 태그 이름 수정 — 모든 글의 그 태그를 일괄 변경.
   본문 속 #태그와 tags 배열 모두 바꾸고, 지정해 둔 색상은 새 이름으로 옮긴다. */
function renameTag(oldTag,newTag){
  const escRe=t=>String(t).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const re=new RegExp("#"+escRe(oldTag)+"(?=[\\s#]|$)","g");
  let changed=0;
  data.entries.forEach(e=>{
    let touched=false;
    if(typeof e.text==="string"&&re.test(e.text)){e.text=e.text.replace(re,"#"+newTag);touched=true}
    re.lastIndex=0;
    if(Array.isArray(e.tags)&&e.tags.includes(oldTag)){e.tags=[...new Set(e.tags.map(t=>t===oldTag?newTag:t))];touched=true}
    if(touched){e.updatedAt=new Date().toISOString();changed++}
  });
  const tagColors={...(settings().tagColors||{})};
  if(Object.prototype.hasOwnProperty.call(tagColors,oldTag)){
    if(!Object.prototype.hasOwnProperty.call(tagColors,newTag))tagColors[newTag]=tagColors[oldTag];
    delete tagColors[oldTag];
    settings().tagColors=tagColors;
  }
  if(typeof pendingTags!=="undefined")pendingTags=[...new Set(pendingTags.map(t=>t===oldTag?newTag:t))];
  markDirty();renderHome(false);refreshOpenPages();
  if(!$("#settingsPage").classList.contains("hidden"))renderSettings(false);
  return changed;
}
function openTagRenamePopup(tag){
  const body=openSheet(`
    <h2 class="confirm-msg">태그 이름 수정</h2>
    <label class="tag-input-row"><span aria-hidden="true">#</span><input id="tagRenameField" type="text" value="${esc(tag)}" autocomplete="off" autocapitalize="off" enterkeyhint="done"></label>
    <div class="confirm-actions">
      <button class="ghost-btn" id="tagRenameNo" type="button">취소</button>
      <button class="primary-btn" id="tagRenameYes" type="button">바꾸기</button>
    </div>`,{center:true});
  body.classList.add("confirm-sheet","tag-input-sheet");
  const field=$("#tagRenameField",body);
  const submit=()=>{
    const name=field.value.trim().replace(/^#+/,"");
    if(!name||/[\s#,]/.test(name)){toast("공백 없이 한 단어로 써 주세요.");field.focus();return}
    if(name===tag){openTagRenameSheet();return}
    const exists=allTagsWithCount().some(([t])=>t===name);
    const doRename=()=>{const n=renameTag(tag,name);toast(`#${tag} → #${name} · ${n}개 글 바꿨어요.`);openTagRenameSheet()};
    if(exists)confirmSheet(`#${name} 태그가 이미 있어요. 하나로 합칠까요?`,doRename,{confirmText:"합치기",danger:false});
    else doRename();
  };
  $("#tagRenameNo",body).onclick=()=>openTagRenameSheet();
  $("#tagRenameYes",body).onclick=submit;
  field.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();submit()}});
  field.focus();field.select();
}
function openTagRenameSheet(){
  const tags=allTagsWithCount();
  const body=openSheet(`<h2>태그 이름 수정</h2>
    ${tags.length?`<div class="group" style="padding:2px 17px">
      ${tags.map(([t,n])=>{const[bg,fg]=tagColor(t);return`<button class="row" type="button" data-tag-rename-row="${esc(t)}">
        <span class="tag-color-dot" style="--tag-bg:${bg};--tag-fg:${fg}">#</span>
        <span class="grow" style="color:${fg};font-weight:400">#${esc(t)}<span class="sub">${n}개 글</span></span>
        <span class="chev">›</span>
      </button>`}).join("")}
    </div><p class="note" style="text-align:center;margin:12px 0 2px">이름을 바꾸면 모든 글에서 한꺼번에 바뀌어요.</p>`:'<div class="empty">아직 태그가 없어요.</div>'}`);
  body.querySelectorAll("[data-tag-rename-row]").forEach(b=>b.onclick=()=>openTagRenamePopup(b.dataset.tagRenameRow));
}
/* v183: 설정에서 태그 삭제 — 글은 그대로 두고 모든 글에서 그 태그만 제거.
   본문 속 #태그 토큰과 tags 배열, 지정해 둔 색상까지 지운다. */
function stripTagFromText(text,tag){
  const escRe=t=>String(t).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const re=new RegExp("#"+escRe(tag)+"(?=[\\s#]|$)","g");
  if(!re.test(text))return null;
  let s=text.replace(re,"\u0001");
  /* 태그만 있던 줄은 줄째로 제거 */
  s=s.split("\n").filter(line=>!/^[\s\u0001]*\u0001[\s\u0001]*$/.test(line)).join("\n");
  /* 줄 맨 앞 태그는 뒤 공백까지, 중간 태그는 앞 공백까지 같이 제거 */
  s=s.replace(/^\u0001[ \t]+/gm,"").replace(/[ \t]+\u0001(?=[ \t]|$)/gm,"").replace(/\u0001/g,"");
  return s;
}
function deleteTag(tag){
  let changed=0;
  data.entries.forEach(e=>{
    let touched=false;
    if(typeof e.text==="string"){
      const stripped=stripTagFromText(e.text,tag);
      if(stripped!==null){e.text=stripped;touched=true}
    }
    if(Array.isArray(e.tags)&&e.tags.includes(tag)){e.tags=e.tags.filter(t=>t!==tag);touched=true}
    if(touched){e.updatedAt=new Date().toISOString();changed++}
  });
  const tagColors={...(settings().tagColors||{})};
  if(Object.prototype.hasOwnProperty.call(tagColors,tag)){delete tagColors[tag];settings().tagColors=tagColors}
  if(typeof pendingTags!=="undefined"&&pendingTags.includes(tag)){pendingTags=pendingTags.filter(t=>t!==tag);if(typeof renderPendingTags==="function")renderPendingTags()}
  markDirty();renderHome(false);refreshOpenPages();
  if(!$("#settingsPage").classList.contains("hidden"))renderSettings(false);
  return changed;
}
function openTagDeleteConfirm(tag,count){
  const body=openSheet(`
    <h2 class="confirm-msg">#${esc(tag)} 태그를 ${count}개 글에서 지울까요? 글은 그대로 남아요.</h2>
    <div class="confirm-actions">
      <button class="ghost-btn" id="tagDeleteNo" type="button">취소</button>
      <button class="primary-btn danger-btn" id="tagDeleteYes" type="button">삭제</button>
    </div>`,{center:true});
  body.classList.add("confirm-sheet");
  $("#tagDeleteNo",body).onclick=()=>openTagDeleteSheet();
  $("#tagDeleteYes",body).onclick=()=>{const n=deleteTag(tag);toast(`#${tag} 태그를 ${n}개 글에서 지웠어요.`);openTagDeleteSheet()};
}
function openTagDeleteSheet(){
  const tags=allTagsWithCount();
  const body=openSheet(`<h2>태그 삭제</h2>
    ${tags.length?`<div class="group" style="padding:2px 17px">
      ${tags.map(([t,n])=>{const[bg,fg]=tagColor(t);return`<button class="row" type="button" data-tag-delete-row="${esc(t)}" data-tag-delete-count="${n}">
        <span class="tag-color-dot" style="--tag-bg:${bg};--tag-fg:${fg}">#</span>
        <span class="grow" style="color:${fg};font-weight:400">#${esc(t)}<span class="sub">${n}개 글</span></span>
        <span class="chev">›</span>
      </button>`}).join("")}
    </div><p class="note" style="text-align:center;margin:12px 0 2px">태그를 지워도 글은 그대로 남아요.</p>`:'<div class="empty">아직 태그가 없어요.</div>'}`);
  body.querySelectorAll("[data-tag-delete-row]").forEach(b=>b.onclick=()=>openTagDeleteConfirm(b.dataset.tagDeleteRow,Number(b.dataset.tagDeleteCount)));
}
function tagChipHTML(tag,removable=false){const[bg,fg]=tagColor(tag);return `<span class="tag-pill" data-tag="${esc(tag)}" contenteditable="false" style="--tag-bg:${bg};--tag-fg:${fg}">#${esc(tag)}${removable?'<button type="button" class="tag-x" aria-label="태그 삭제">×</button>':""}</span>`}
/* 본문 속 #태그를 칩으로 한 번만 표시 (아래 태그 줄 중복 제거) */
function richTextHTML(text,removable=false,hideTags=false,moods=[]){
  /* v184: 답글 목록 표시에서는 태그를 숨긴다. 데이터(e.text/tags)는 그대로 두고
     화면에 그릴 문자열에서만 #태그 토큰을 빼며, URL 속 #조각은 건드리지 않는다.
     편집기(removable)에서는 기존처럼 태그 알약이 보인다. */
  let src=String(text||"");
  if(hideTags&&!removable){
    src=src.split(/(https?:\/\/[^\s<>"']+)/g)
      .map(part=>/^https?:\/\//.test(part)?part:part.replace(/\s*#[^\s#]+/g,""))
      .join("")
      .replace(/[ \t]+\n/g,"\n")
      .replace(/\n{3,}/g,"\n\n")
      .trim();
  }
  /* v138: 태그 사이 공백 문자 제거(알약 마진과 중복돼 간격이 벌어짐) */
  const renderTags=t=>String(t||"").replace(/(#[^\s#]+)[ \t]+(?=#)/g,"$1").split(/(#[^\s#]+)/g).map(part=>{
    const m=part.match(/^#([^\s#]+)$/);
    return m?tagChipHTML(m[1],removable):esc(part);
  }).join("");
  if(removable)return renderTags(src);
  /* v140: 글 끝 태그들은 한 줄 태그 행으로 분리한다. 인라인 알약으로
     두면 말풍선 너비가 본문 줄 기준으로만 잡혀, 본문보다 긴 태그 줄이
     두 줄로 떨어졌다. 태그 행(width:max-content)이 너비 계산에 들어가
     말풍선이 태그 한 줄만큼 넓어진다(최대 너비 넘으면 그때만 감김). */
  const moodHTML=moodPillsHTML(moods);
  const renderBody=t=>{
    const s=String(t||"");
    const m=s.match(/(?:^|\s)((?:#[^\s#]+)(?:\s+#[^\s#]+)*)\s*$/);
    if(!m)return renderTags(s)+(moodHTML?`<span class="bubble-tag-row${s.trim()?"":" only"}">${moodHTML}</span>`:"");
    const before=s.slice(0,m.index).replace(/\s+$/,"");
    const pills=m[1].trim().split(/\s+/).map(tag=>tagChipHTML(tag.slice(1))).join("");
    /* 순서는 태그들 → 기분들(선택 순서). 기분 알약이 태그 행 맨 뒤에 붙는다. */
    return (before?renderTags(before):"")+`<span class="bubble-tag-row${before?"":" only"}">${pills}${moodHTML}</span>`;
  };
  /* 링크는 본문에서 빼고 아래 미리보기 카드로 보여준다(원본 앱 방식). */
  const urls=extractUrls(src);
  if(!urls.length)return renderBody(src);
  let body=src;
  urls.forEach(u=>{body=body.split(u).join("")});
  body=body.replace(/\n{3,}/g,"\n\n").trim();
  const cards=urls.slice(0,3).map(linkCardHTML).join("");
  setTimeout(hydrateLinkCards,0);
  return (body?renderBody(body):(moodHTML?`<span class="bubble-tag-row only">${moodHTML}</span>`:""))+cards;
}
const URL_RE=/https?:\/\/[^\s<>"']+/g;
function extractUrls(text){
  const found=String(text||"").match(URL_RE)||[];
  const clean=found.map(u=>u.replace(/[)\]}>.,!?;:'"」』]+$/,"")).filter(Boolean);
  return [...new Set(clean)];
}
function youtubeId(url){
  try{
    const u=new URL(url),h=u.hostname.replace(/^(www\.|m\.)/,"");
    if(h==="youtu.be")return u.pathname.slice(1).split("/")[0]||null;
    if(h==="youtube.com"||h==="music.youtube.com"||h==="youtube-nocookie.com"){
      if(u.pathname==="/watch")return u.searchParams.get("v");
      const m=u.pathname.match(/^\/(shorts|live|embed|v)\/([^/?#]+)/);
      if(m)return m[2];
    }
  }catch{}
  return null;
}
/* v163: 일반 사이트 링크도 OG 제목/설명/대표이미지를 보여준다.
   브라우저 CORS 때문에 직접 HTML을 못 읽는 사이트가 많아 공개 프록시
   (Microlink → AllOrigins)를 거쳐 메타만 가져오고 기기에 캐시한다.
   둘 다 실패하면 기존 파비콘+도메인 카드 그대로 둔다. */
let linkMetaCache={};
try{linkMetaCache=JSON.parse(localStorage.getItem("shhDiary.linkMeta.v2")||"{}")}catch{}
/* v164: v1 실패 캐시(6시간)가 성공 가능한 링크까지 막아 무효화.
   성공한 메타만 v2로 옮긴다. */
try{
  const old=JSON.parse(localStorage.getItem("shhDiary.linkMeta.v1")||"{}");
  let moved=false;
  for(const k in old){if(old[k]&&(old[k].title||old[k].desc||old[k].image)&&!linkMetaCache[k]){linkMetaCache[k]=old[k];moved=true}}
  localStorage.removeItem("shhDiary.linkMeta.v1");
  if(moved)localStorage.setItem("shhDiary.linkMeta.v2",JSON.stringify(linkMetaCache));
}catch{}
const linkFetching=new Set();
function saveLinkMetaCache(){try{localStorage.setItem("shhDiary.linkMeta.v2",JSON.stringify(linkMetaCache))}catch{}}
function linkHostPath(url){
  let host=url,path="";
  try{const u=new URL(url);host=u.hostname.replace(/^www\./,"");path=(u.pathname!=="/"||u.search)?decodeURIComponent(u.pathname+u.search):""}catch{}
  return{host,path};
}
function linkCardHTML(url){
  const yt=youtubeId(url);
  if(yt){
    const title=ytTitleCache[yt]||"";
    return `<a class="link-card" href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-yt="${esc(yt)}">
      <img class="link-thumb" src="https://i.ytimg.com/vi/${encodeURIComponent(yt)}/hqdefault.jpg" alt="" loading="lazy">
      <span class="link-meta"><span class="link-title">${esc(title||"YouTube 영상")}</span><span class="link-domain">YouTube</span></span></a>`;
  }
  const{host,path}=linkHostPath(url);
  const m=linkMetaCache[url];
  const hasMeta=m&&(m.title||m.desc||m.image);
  const thumb=hasMeta&&m.image
    ?`<img class="link-thumb" src="${esc(m.image)}" alt="" loading="lazy" onerror="this.style.display='none'">`
    :`<span class="link-favicon"><img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64" alt="" loading="lazy"></span>`;
  return `<a class="link-card" href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-link="${esc(url)}">
    ${thumb}
    <span class="link-meta"><span class="link-title">${esc(hasMeta&&m.title?m.title:host)}</span>${hasMeta&&m.desc?`<span class="link-desc">${esc(m.desc)}</span>`:""}<span class="link-domain">${esc(hasMeta&&m.site?m.site:(path||host))}</span></span></a>`;
}
function applyLinkMeta(url,m){
  if(!m)return;
  document.querySelectorAll(".link-card[data-link]").forEach(card=>{
    if(card.dataset.link!==url)return;
    const{host}=linkHostPath(url);
    const titleEl=card.querySelector(".link-title"),domainEl=card.querySelector(".link-domain"),metaEl=card.querySelector(".link-meta");
    if(titleEl&&m.title)titleEl.textContent=m.title;
    if(domainEl)domainEl.textContent=m.site||host;
    if(metaEl&&m.desc){
      let descEl=card.querySelector(".link-desc");
      if(!descEl){descEl=document.createElement("span");descEl.className="link-desc";metaEl.insertBefore(descEl,domainEl||null)}
      descEl.textContent=m.desc;
    }
    if(m.image&&!card.querySelector(".link-thumb")){
      const img=document.createElement("img");
      img.className="link-thumb";img.alt="";img.loading="lazy";img.src=m.image;
      img.onerror=()=>{img.remove()};
      const fav=card.querySelector(".link-favicon");
      if(fav)fav.replaceWith(img);else card.prepend(img);
    }
  });
}
function fetchWithTimeout(u,ms=8000){
  const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),ms);
  return fetch(u,{signal:ctl.signal}).finally(()=>clearTimeout(t));
}
function cleanMetaText(v,max=300){return String(v||"").replace(/\s+/g," ").trim().slice(0,max)}
function absHttpUrl(v,base){
  try{const u=new URL(String(v||""),base);return /^https?:$/.test(u.protocol)?u.href:""}catch{return""}
}
async function fetchLinkMeta(url){
  /* 1) Microlink: OG 메타를 JSON으로 주는 공개 API (CORS 허용) */
  try{
    const r=await fetchWithTimeout(`https://api.microlink.io/?url=${encodeURIComponent(url)}`,15000);
    if(r.ok){
      const j=await r.json(),d=(j&&j.data)||{};
      const m={title:cleanMetaText(d.title),desc:cleanMetaText(d.description),
        image:absHttpUrl(d.image&&d.image.url,url),site:cleanMetaText(d.publisher||"",80)};
      if(m.title||m.desc||m.image)return m;
    }
  }catch{}
  /* 2) AllOrigins 프록시로 HTML 받아 OG 태그 직접 파싱 */
  try{
    const r=await fetchWithTimeout(`https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,10000);
    if(r.ok){
      const html=(await r.text()).slice(0,600000);
      const doc=new DOMParser().parseFromString(html,"text/html");
      const meta=(sel)=>{const el=doc.querySelector(sel);return el?el.getAttribute("content")||"":""};
      const m={
        title:cleanMetaText(meta('meta[property="og:title"]')||meta('meta[name="twitter:title"]')||(doc.title||"")),
        desc:cleanMetaText(meta('meta[property="og:description"]')||meta('meta[name="description"]')||meta('meta[name="twitter:description"]')),
        image:absHttpUrl(meta('meta[property="og:image"]')||meta('meta[name="twitter:image"]'),url),
        site:cleanMetaText(meta('meta[property="og:site_name"]'),80)
      };
      if(m.title||m.desc||m.image)return m;
    }
  }catch{}
  return null;
}
/* 유튜브 제목은 oEmbed로 받아 기기에 캐시한다. 실패하면 'YouTube 영상'으로 둔다. */
let ytTitleCache={};
try{ytTitleCache=JSON.parse(localStorage.getItem("shhDiary.ytTitles.v1")||"{}")}catch{}
const ytFetching=new Set();
function hydrateLinkCards(){
  document.querySelectorAll(".link-card[data-link]").forEach(card=>{
    const url=card.dataset.link;if(!url)return;
    const cached=linkMetaCache[url];
    if(cached&&(cached.title||cached.desc||cached.image)){applyLinkMeta(url,cached);return}
    /* 실패 기록이 최근(5분 이내)이면 잠시 쉬었다가 다시 시도한다 */
    if(cached&&cached.failedAt&&Date.now()-cached.failedAt<5*60*1000)return;
    if(linkFetching.has(url))return;
    linkFetching.add(url);
    fetchLinkMeta(url).then(m=>{
      if(m){linkMetaCache[url]={...m,at:Date.now()};applyLinkMeta(url,m)}
      else linkMetaCache[url]={failedAt:Date.now()};
      saveLinkMetaCache();
    }).catch(()=>{}).finally(()=>linkFetching.delete(url));
  });
  document.querySelectorAll(".link-card[data-yt]").forEach(card=>{
    const id=card.dataset.yt,titleEl=card.querySelector(".link-title");
    if(!id||!titleEl)return;
    if(ytTitleCache[id]){titleEl.textContent=ytTitleCache[id];return}
    if(ytFetching.has(id))return;
    ytFetching.add(id);
    fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent("https://www.youtube.com/watch?v="+id)}&format=json`)
      .then(r=>r.ok?r.json():null)
      .then(j=>{
        if(j&&j.title){
          ytTitleCache[id]=j.title;
          try{localStorage.setItem("shhDiary.ytTitles.v1",JSON.stringify(ytTitleCache))}catch{}
          document.querySelectorAll(`.link-card[data-yt="${CSS.escape(id)}"] .link-title`).forEach(el=>el.textContent=j.title);
        }
      }).catch(()=>{}).finally(()=>ytFetching.delete(id));
  });
}
/* contenteditable 에디터 ↔ 순수 텍스트 (#태그 형태 유지해 저장) */
function editorText(el){
  let out="";
  const walk=n=>{
    if(n.nodeType===3){out+=n.textContent;return}
    if(n.nodeType!==1)return;
    if(n.classList.contains("tag-pill")){out+="#"+n.dataset.tag+" ";return}
    if(n.tagName==="BR"){out+="\n";return}
    const block=/^(DIV|P)$/.test(n.tagName);
    if(block&&out&&!out.endsWith("\n"))out+="\n";
    n.childNodes.forEach(walk);
    if(block&&out&&!out.endsWith("\n"))out+="\n";
  };
  el.childNodes.forEach(walk);
  return out.replace(/\u00a0/g," ");
}
function setEditor(el,text){el.innerHTML=richTextHTML(text||"",true);el.classList.toggle("is-empty",!editorText(el).trim())}
function placeCaretAfter(node){
  const sel=getSelection(),r=document.createRange();
  r.setStartAfter(node);r.collapse(true);sel.removeAllRanges();sel.addRange(r);
}
function insertAtCursor(el,text){
  /* v142: 태그 직접 입력(#)도 항상 맨 뒤에 — 먼저 고른 태그가 앞,
     나중에 고른/입력한 태그가 뒤에 붙는다. (focus 시 커서가 맨 앞으로
     돌아가 순서가 뒤집히던 문제) */
  try{el.focus({preventScroll:true})}catch{el.focus()}
  const sel=getSelection();
  const r=document.createRange();r.selectNodeContents(el);r.collapse(false);
  sel.removeAllRanges();sel.addRange(r);
  const cur=editorText(el);
  const prefix=(cur&&!/[\s]$/.test(cur))?" ":"";
  document.execCommand("insertText",false,prefix+text);
  el.dispatchEvent(new Event("input",{bubbles:true}));
}
function convertTagBeforeCaret(el,trailingSpace,toPending){
  const sel=getSelection();
  if(!sel.rangeCount||!sel.isCollapsed)return false;
  const node=sel.anchorNode;
  if(!node||node.nodeType!==3||!el.contains(node)||!node.parentNode)return false;
  const before=node.textContent.slice(0,sel.anchorOffset);
  const m=before.match(trailingSpace?/#([^\s#]+)[ \u00a0]$/:/#([^\s#]+)$/);
  if(!m)return false;
  if(toPending){
    const start0=sel.anchorOffset-m[0].length;
    node.textContent=node.textContent.slice(0,start0)+node.textContent.slice(sel.anchorOffset);
    const r=document.createRange();r.setStart(node,start0);r.collapse(true);
    sel.removeAllRanges();sel.addRange(r);
    addPendingTags([m[1]]);
    el.dispatchEvent(new Event("input",{bubbles:true}));
    return true;
  }
  const parent=node.parentNode;
  const start=sel.anchorOffset-m[0].length;
  const after=node.splitText(sel.anchorOffset);
  node.textContent=node.textContent.slice(0,start);
  const tmp=document.createElement("span");tmp.innerHTML=tagChipHTML(m[1],true);
  const chip=tmp.firstChild;
  parent.insertBefore(chip,after);
  const space=document.createTextNode("\u00a0");
  parent.insertBefore(space,after);
  placeCaretAfter(space);
  el.dispatchEvent(new Event("input",{bubbles:true}));
  return true;
}
function bindTagEditor(el,onChange,opts){const toPending=!!(opts&&opts.pending);
  let composing=false;
  el.addEventListener("compositionstart",()=>{composing=true});
  el.addEventListener("compositionend",()=>{composing=false;
    /* 한글 조합을 끝내는 스페이스는 keydown 시점엔 isComposing이라 변환을 놓친다.
       조합 종료 직후 들어온 스페이스까지 포함해 변환한다. */
    setTimeout(()=>convertTagBeforeCaret(el,true,toPending),0);
  });
  el.addEventListener("keydown",e=>{
    if(e.key!==" "||e.isComposing||composing)return;
    const sel=getSelection();
    if(!sel.rangeCount||!sel.isCollapsed)return;
    const node=sel.anchorNode;
    if(!node||node.nodeType!==3||!el.contains(node))return;
    if(!/#([^\s#]+)$/.test(node.textContent.slice(0,sel.anchorOffset)))return;
    e.preventDefault();
    convertTagBeforeCaret(el,false,toPending);
  });
  el.addEventListener("click",e=>{
    const x=e.target.closest(".tag-x");
    if(x){x.closest(".tag-pill").remove();el.focus();el.dispatchEvent(new Event("input",{bubbles:true}))}
  });
  el.addEventListener("paste",e=>{
    e.preventDefault();
    document.execCommand("insertText",false,(e.clipboardData||window.clipboardData).getData("text"));
  });
  el.addEventListener("input",e=>{
    if(!composing&&!e.isComposing&&(e.data===" "||e.data==="\u00a0"))convertTagBeforeCaret(el,true,toPending);
    el.classList.toggle("is-empty",!editorText(el).trim());
    if(onChange)onChange();
  });
}


/* v136: 태그 선택 바 — # 버튼을 누르면 이미 쓴 태그를 자주 쓴 순
   (동률이면 최근 쓴 순)으로 보여주고 눌러서 바로 넣는다.
   이미 들어간 태그는 ✓ 표시, 다시 누르면 빠진다. 직접 입력도 가능. */
function tagsForPicker(){
  const m=new Map();
  data.entries.forEach(e=>{
    const tags=new Set([...(e.tags||[]),...extractTags(e.text||"")]);
    const t=Date.parse(e.createdAt||"")||0;
    tags.forEach(tag=>{
      const cur=m.get(tag)||{tag,count:0,last:0};
      cur.count++;if(t>cur.last)cur.last=t;
      m.set(tag,cur);
    });
  });
  return[...m.values()].sort((a,b)=>b.count-a.count||b.last-a.last||a.tag.localeCompare(b.tag,"ko"));
}
function insertTagChip(el,tag){
  /* v142: 커서 위치와 무관하게 항상 맨 뒤에 붙인다 — 먼저 선택한
     태그가 앞, 나중에 선택한 태그가 뒤. */
  try{el.focus({preventScroll:true})}catch{el.focus()}
  const sel=getSelection();
  const r=document.createRange();r.selectNodeContents(el);r.collapse(false);
  sel.removeAllRanges();sel.addRange(r);
  const range=sel.getRangeAt(0);
  range.deleteContents();
  /* 앞 글자와 붙어 있으면 한 칸 띄운다 */
  let needSpace=false;
  const node=range.startContainer;
  if(node.nodeType===3&&range.startOffset>0)needSpace=!/[\s\u00a0]/.test(node.textContent[range.startOffset-1]);
  else if(node.nodeType===1&&range.startOffset>0){
    const prev=node.childNodes[range.startOffset-1];
    needSpace=!!prev&&prev.tagName!=="BR";
  }
  const tmp=document.createElement("span");tmp.innerHTML=tagChipHTML(tag,true);
  const chip=tmp.firstChild;
  const space=document.createTextNode("\u00a0");
  range.insertNode(space);
  range.insertNode(chip);
  if(needSpace)chip.parentNode.insertBefore(document.createTextNode(" "),chip);
  placeCaretAfter(space);
  el.dispatchEvent(new Event("input",{bubbles:true}));
}
function removeTagChip(el,tag){
  el.querySelectorAll(`.tag-pill[data-tag="${CSS.escape(tag)}"]`).forEach(p=>{
    const n=p.nextSibling;
    if(n&&n.nodeType===3&&/^[\s\u00a0]$/.test(n.textContent))n.remove();
    p.remove();
  });
  el.dispatchEvent(new Event("input",{bubbles:true}));
}
/* v149: 홈 입력창에 #를 쳐서 선택 바를 연 경우, 태그를 고르면
   쳐 둔 #(+쓰던 글자)를 지우고 그 자리에 태그가 붙게 한다. */
function stripTrailingHashToken(el){
  const find=node=>{
    for(let i=node.childNodes.length-1;i>=0;i--){
      const n=node.childNodes[i];
      if(n.nodeType===3)return n;
      if(n.nodeType===1&&!n.classList.contains("tag-pill")){
        const hit=find(n);if(hit)return hit;
      }
    }
    return null;
  };
  const node=find(el);
  if(!node)return;
  node.textContent=node.textContent.replace(/(^|[\s\u00a0])#[^\s#]*$/,"$1");
}
let tagPickerEl=null,tagPickerTarget=null;
/* v179: iOS에서 입력 중 버튼을 누르면 포커스가 빠지며 키보드가 내려가고
   버튼 위치가 밀려 click이 씹힌다(두 번 눌러야 동작). 그래서 +/메뉴/태그
   선택은 pointerdown에서 바로 실행하고, 뒤따라오는 click은 삼킨다. */
let suppressClickUntil=0;
document.addEventListener("click",e=>{
  if(Date.now()<suppressClickUntil){e.preventDefault();e.stopPropagation()}
},true);
function suppressNextClick(){suppressClickUntil=Date.now()+700}
/* v217: 키보드가 올라온 상태에서 바 버튼(받아쓰기/녹음 완료·취소 등)을
   누르면 첫 탭이 키보드 닫기에 먹혀 두 번 눌러야 했다. 마이크 버튼과
   같은 방식으로 touchend에서 바로 실행하고 뒤 click은 삼킨다.
   touchstart에서 기본 동작을 막아 입력 포커스가 빠지지 않게 하고,
   이 버튼에서 시작된 터치만 실행해 다른 탭 누수도 막는다.
   마우스/키보드는 click 그대로. */
function bindOneTapButton(btn,handler){
  if(!btn)return;
  const ownTouches=new Set();
  let lastTouchRun=0;
  btn.addEventListener("touchstart",e=>{
    e.preventDefault();
    for(const t of e.changedTouches)ownTouches.add(t.identifier);
  },{passive:false});
  btn.addEventListener("touchend",e=>{
    e.preventDefault();e.stopPropagation();
    let own=false;
    for(const t of e.changedTouches){if(ownTouches.delete(t.identifier))own=true}
    if(!own)return;
    lastTouchRun=Date.now();
    suppressNextClick();
    handler();
  },{passive:false});
  btn.addEventListener("touchcancel",e=>{
    for(const t of e.changedTouches)ownTouches.delete(t.identifier);
  },{passive:true});
  btn.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse")e.preventDefault()});
  btn.onclick=()=>{
    if(Date.now()-lastTouchRun<700)return;
    handler();
  };
}
let pendingTags=[]; /* v154: 홈 태그는 본문에 안 넣고 입력창 위 표시로만 둔다 */
function closeTagPicker(){
  if(tagPickerEl)tagPickerEl.remove();
  tagPickerEl=null;tagPickerTarget=null;
  queueKbSync();
}
function renderTagPicker(){
  if(!tagPickerEl||!tagPickerTarget)return;
  const {el}=tagPickerTarget;
  const present=new Set(tagPickerTarget.pending?[...pendingTags,...extractTags(editorText(el))]:extractTags(editorText(el)));
  const tags=tagsForPicker();
  tagPickerEl.innerHTML=
    `<button type="button" class="tag-pick tag-pick-new" data-pick-new>+ 직접 입력</button>`+
    (tags.length
      ? tags.map(({tag,count})=>{const[bg,fg]=tagColor(tag);const on=present.has(tag);
          return `<button type="button" class="tag-pick${on?" on":""}" data-pick-tag="${esc(tag)}" aria-pressed="${on}" style="--tag-bg:${bg};--tag-fg:${fg}">${on?"✓ ":""}#${esc(tag)}<span class="tag-pick-count">${count}</span></button>`}).join("")
      : `<span class="tag-pick-empty">아직 쓴 태그가 없어요</span>`)+
    `<button type="button" class="tag-pick-close" data-pick-close aria-label="태그 목록 닫기">✕</button>`;
  tagPickerEl.querySelectorAll("button").forEach(b=>{
    /* v179: pointerdown에서 바로 실행(키보드 내려가며 click 씹힘 방지),
       뒤 click은 suppressNextClick으로 삼켜 누수도 막는다 */
    b.addEventListener("pointerdown",e=>{
      e.preventDefault();e.stopPropagation();suppressNextClick();
      if(b.hasAttribute("data-pick-close")){closeTagPicker();return}
      if(b.hasAttribute("data-pick-new")){
        /* v143: 인라인 # 대신 팝업으로 입력받아 추가한다 */
        const strip=tagPickerTarget&&tagPickerTarget.replaceHash;
        if(tagPickerTarget)tagPickerTarget.replaceHash=false;
        if(tagPickerTarget&&tagPickerTarget.pending)openTagInputPopup(el,tagPickerTarget.onChange,strip?()=>stripTrailingHashToken(el):null,tags=>addPendingTags(tags));
        else openTagInputPopup(el,tagPickerTarget&&tagPickerTarget.onChange,strip?()=>stripTrailingHashToken(el):null);
        return;
      }
      const tag=b.dataset.pickTag;
      const wasReplaceHash=!!(tagPickerTarget&&tagPickerTarget.replaceHash);
      if(wasReplaceHash){
        stripTrailingHashToken(el);
        tagPickerTarget.replaceHash=false;
      }
      /* # 뒤에 태그 이름을 다 쳐 둔 경우 present에 잡히지만 알약은 없다.
         그때는 지우는 게 아니라 알약으로 바꿔 넣는다. */
      if(tagPickerTarget&&tagPickerTarget.pending){
        if(pendingTags.includes(tag))pendingTags=pendingTags.filter(t=>t!==tag);
        else if(!extractTags(editorText(el)).includes(tag))pendingTags.push(tag);
        renderPendingTags();
      }else{
        const hasChip=!!el.querySelector(`.tag-pill[data-tag="${CSS.escape(tag)}"]`);
        if(present.has(tag)&&(!wasReplaceHash||hasChip))removeTagChip(el,tag);
        else insertTagChip(el,tag);
      }
      if(tagPickerTarget&&tagPickerTarget.onChange)tagPickerTarget.onChange();
      renderTagPicker();
    });
  });
}
function toggleTagPicker(el,insertBefore,onChange,opts){
  if(tagPickerEl&&tagPickerTarget&&tagPickerTarget.el===el){closeTagPicker();return}
  closeTagPicker();
  const bar=document.createElement("div");
  bar.className="tag-picker";bar.id="tagPicker";
  insertBefore.parentNode.insertBefore(bar,insertBefore);
  tagPickerEl=bar;tagPickerTarget={el,onChange,replaceHash:!!(opts&&opts.replaceHash),pending:!!(opts&&opts.pending)};
  renderTagPicker();
  queueKbSync();
}
/* v143: 태그 직접 입력 팝업 — 본문에 #를 끼워 넣지 않고,
   팝업에서 입력 후 '추가'를 누르면 맨 뒤에 알약으로 붙는다.
   공백/쉼표로 여러 개를 한 번에 넣을 수도 있다. */
function openTagInputPopup(el,onChange,beforeInsert,onTags){
  const body=openSheet(`
    <h2 class="confirm-msg">태그 추가</h2>
    <label class="tag-input-row"><span aria-hidden="true">#</span><input id="tagInputField" type="text" placeholder="태그 이름" autocomplete="off" autocapitalize="off" enterkeyhint="done"></label>
    <div class="confirm-actions">
      <button class="ghost-btn" id="tagInputNo" type="button">취소</button>
      <button class="primary-btn" id="tagInputYes" type="button">추가</button>
    </div>`,{center:true});
  body.classList.add("confirm-sheet","tag-input-sheet");
  const field=$("#tagInputField",body);
  const refocus=()=>{try{el.focus({preventScroll:true})}catch{el.focus()}};
  const cancel=()=>{closeSheet();refocus()};
  /* 바깥 탭으로 닫을 때도 입력하던 곳으로 포커스를 돌려준다 */
  const wrap=$("#sheet");
  wrap.onclick=e=>{if(e.target===wrap)cancel()};
  const submit=()=>{
    const tags=[...new Set(field.value.split(/[\s#,]+/).map(t=>t.trim()).filter(Boolean))];
    if(!tags.length){field.focus();return}
    const present=new Set([...extractTags(editorText(el)),...(onTags?pendingTags:[])]);
    const fresh=tags.filter(t=>!present.has(t));
    closeSheet();
    if(!fresh.length){toast("이미 있는 태그예요.");refocus();return}
    if(beforeInsert)beforeInsert();
    if(onTags){onTags(fresh);renderPendingTags()}else fresh.forEach(t=>insertTagChip(el,t));
    if(onChange)onChange();
    /* v179: 팝업 입력칸이 가져간 포커스를 원래 입력창으로 돌려준다.
       안 돌리면 키보드가 내려간 채라 추가된 태그 알약이 안 보인다. */
    refocus();
    if(tagPickerEl&&tagPickerTarget&&tagPickerTarget.el===el)renderTagPicker();
  };
  $("#tagInputNo",body).onclick=cancel;
  $("#tagInputYes",body).onclick=submit;
  field.addEventListener("keydown",e=>{
    if(e.key==="Enter"&&!e.isComposing){e.preventDefault();submit()}
  });
  field.focus();
}

/* 꾸미기 테마: 배경·카드·글자 색은 기본(연회색/다크 회색)으로 모든 테마 공통 고정.
   테마 선택은 말풍선(--bubble)·버튼(--btn)·포인트(--accent) 색만 바꾼다. */
const BASE_VARS={
  light:{"--bg":"#ececee","--card":"#ffffff","--pill":"#f6f6f7","--ink":"#1a1a1a","--muted":"#8b8b90","--line":"#dbdbde"},
  dark:{"--bg":"#202327","--card":"#2a2d33","--pill":"#2e3138","--ink":"#e8e6e1","--muted":"#a7a49d","--line":"#3a3d44"}
};
const THEMES={
  mono:{label:"모노",
    light:{"--accent":"#55565c","--bubble":"#ffffff","--btn":"#55565c","--highlight":"#d9a441"},
    dark:{"--accent":"#ececec","--bubble":"#2e3138","--btn":"#ececec","--highlight":"#e8c476"}},
  peach:{label:"복숭아",
    light:{"--accent":"#e58bb0","--bubble":"#fbe0ec","--btn":"#ee97b8","--highlight":"#e58bb0"},
    dark:{"--accent":"#f4bdd3","--bubble":"#5d3d50","--btn":"#f4bdd3","--highlight":"#f4bdd3"}},
  orange:{label:"오렌지",
    light:{"--accent":"#e3944d","--bubble":"#fde3c8","--btn":"#eda568","--highlight":"#e3944d"},
    dark:{"--accent":"#f4c48f","--bubble":"#65462c","--btn":"#f4c48f","--highlight":"#f4c48f"}},
  cream:{label:"크림",
    light:{"--accent":"#d8ad35","--bubble":"#fbf0bd","--btn":"#e6bf4e","--highlight":"#d8ad35"},
    dark:{"--accent":"#f6e19a","--bubble":"#5e512e","--btn":"#f6e19a","--highlight":"#f6e19a"}},
  sage:{label:"세이지",
    light:{"--accent":"#86aa76","--bubble":"#e2f0d5","--btn":"#9cbb8c","--highlight":"#86aa76"},
    dark:{"--accent":"#c2dcb2","--bubble":"#43563c","--btn":"#c2dcb2","--highlight":"#c2dcb2"}},
  sky:{label:"하늘",
    light:{"--accent":"#6f9dc2","--bubble":"#d9ecfa","--btn":"#8cb7dc","--highlight":"#6f9dc2"},
    dark:{"--accent":"#b5d5ee","--bubble":"#385166","--btn":"#b5d5ee","--highlight":"#b5d5ee"}},
  lavender:{label:"라벤더",
    light:{"--accent":"#9781bd","--bubble":"#e6dcf6","--btn":"#b09ad4","--highlight":"#9781bd"},
    dark:{"--accent":"#d3c2ea","--bubble":"#4d4268","--btn":"#d3c2ea","--highlight":"#d3c2ea"}}
};
/* 폰트: 시스템 폰트 스택 + 커스텀 폰트 파일 업로드(기기 IndexedDB + 동기화 레포 별도 파일) */
const FONTS={
  default:{label:"기본",stack:'-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif'}
};
const CUSTOM_FONT_MAX_BYTES=10*1024*1024;
let fontUploading=false;
const fontFaceCache=new Map(); /* id -> {key,face,url,loading} */
const fontFamilyName=cf=>`ShhFont-${String(cf&&cf.id||"").replace(/[^a-zA-Z0-9_-]/g,"")}`;
const customFonts=()=>Array.isArray(settings().customFonts)?settings().customFonts:[];
const selectedCustomFont=()=>customFonts().find(f=>f.id===settings().fontFamily)||null;
const customFontKey=cf=>cf?[cf.path||"",cf.name||"",cf.size||"",cf.updatedAt||""].join("|"):"";
function fontMime(ext){
  return{woff2:"font/woff2",woff:"font/woff",ttf:"font/ttf",otf:"font/otf"}[ext]||"application/octet-stream";
}
function idbRequest(req){
  return new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
function fontDbOpen(){
  return new Promise((resolve,reject)=>{
    if(!("indexedDB"in window)){reject(new Error("IndexedDB unsupported"));return}
    const req=indexedDB.open("shhDiary.font.v1",1);
    req.onupgradeneeded=()=>{
      if(!req.result.objectStoreNames.contains("fonts"))req.result.createObjectStore("fonts");
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function fontDbGet(key="custom"){
  const db=await fontDbOpen();
  try{return await idbRequest(db.transaction("fonts","readonly").objectStore("fonts").get(key))}
  finally{db.close()}
}
async function fontDbPut(record,key="custom"){
  const db=await fontDbOpen();
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction("fonts","readwrite");
      tx.objectStore("fonts").put(record,key);
      tx.oncomplete=()=>resolve(true);
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
    return true;
  }finally{db.close()}
}
async function fontDbDelete(key){
  const db=await fontDbOpen();
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction("fonts","readwrite");
      tx.objectStore("fonts").delete(key);
      tx.oncomplete=()=>resolve(true);
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
    return true;
  }finally{db.close()}
}
function fontRecordMatches(record,cf){
  if(!record||!record.blob||!cf)return false;
  if(record.updatedAt&&cf.updatedAt&&record.updatedAt!==cf.updatedAt)return false;
  if(record.path&&cf.path)return record.path===cf.path;
  return record.name===cf.name&&(!cf.size||record.size===cf.size);
}
async function fetchCustomFontBlob(cf){
  if(!cf.path||!isConfigured())return null;
  const res=await githubRequest(cf.path);
  if(!res||(!res.content&&!res.sha))return null;
  const bytes=res.content?b64ToBytes(res.content):await githubBlobBytes(res.sha);
  const ext=(cf.name.match(/\.([a-zA-Z0-9]+)$/)||[])[1]?.toLowerCase()||"";
  return new Blob([bytes],{type:cf.type||fontMime(ext)});
}
function ensureFontFace(cf){
  if(!cf||!cf.id)return Promise.resolve(false);
  const key=customFontKey(cf);
  const cached=fontFaceCache.get(cf.id);
  if(cached&&cached.key===key&&(cached.face||cached.loading))return cached.loading||Promise.resolve(true);
  const entry={key,face:null,url:"",loading:null};
  fontFaceCache.set(cf.id,entry);
  entry.loading=(async()=>{
    try{
      let blob=null;
      let record=await fontDbGet(cf.id).catch(()=>null);
      if(!fontRecordMatches(record,cf)){
        /* 예전 단일 폰트는 "custom" 키에 저장돼 있다. */
        const legacy=await fontDbGet("custom").catch(()=>null);
        if(fontRecordMatches(legacy,cf)){record=legacy;fontDbPut(legacy,cf.id).catch(()=>{})}
      }
      if(fontRecordMatches(record,cf))blob=record.blob;
      if(!blob&&cf.dataUrl){
        blob=await(await fetch(cf.dataUrl)).blob();
        fontDbPut({name:cf.name,size:cf.size||blob.size,type:cf.type||blob.type,path:cf.path||"",updatedAt:cf.updatedAt||"",blob},cf.id).catch(()=>{});
      }
      if(!blob&&cf.path){
        blob=await fetchCustomFontBlob(cf);
        if(blob)await fontDbPut({name:cf.name,size:cf.size||blob.size,type:cf.type||blob.type,path:cf.path,updatedAt:cf.updatedAt||"",blob},cf.id).catch(()=>{});
      }
      if(!blob)return false;
      const url=URL.createObjectURL(blob);
      try{
        const face=new FontFace(fontFamilyName(cf),`url(${url})`);
        await face.load();
        if(entry.face)document.fonts.delete(entry.face);
        if(entry.url)URL.revokeObjectURL(entry.url);
        document.fonts.add(face);
        entry.face=face;entry.url=url;
        return true;
      }catch(err){
        URL.revokeObjectURL(url);
        throw err;
      }
    }catch(err){
      console.warn(err);
      return false;
    }finally{
      entry.loading=null;
    }
  })();
  return entry.loading;
}
function applyCustomFont(){
  const cf=selectedCustomFont();
  if(cf)ensureFontFace(cf);
}
function fontStack(){
  const cf=selectedCustomFont();
  if(cf)return `"${fontFamilyName(cf)}",${FONTS.default.stack}`;
  return FONTS.default.stack;
}
function applySettings(){
  const s=settings();
  const fontSize=Math.min(19,Math.max(12,Number(s.fontSize)||14));
  document.documentElement.style.setProperty("--font",fontSize+"px");
  document.documentElement.style.setProperty("--font-scale",String(fontSize/14));
  document.documentElement.style.setProperty("--font-family",fontStack());
  applyCustomFont();
  /* 라이트모드/다크모드: '시스템 설정에 맞추기'는 시스템(prefers-color-scheme)을 따르고,
     시스템이 바뀌면 init의 change 리스너가 다시 적용한다. */
  const dark=s.dark==="dark"||(s.dark==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.body.classList.toggle("dark",dark);
  const theme=THEMES[s.theme]||THEMES.mono;
  const vars={...(dark?BASE_VARS.dark:BASE_VARS.light),...(dark?theme.dark:theme.light)};
  Object.entries(vars).forEach(([k,v])=>document.documentElement.style.setProperty(k,v));
  document.body.dataset.theme=s.theme in THEMES?s.theme:"mono";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",document.querySelector(".lightbox")?"#0b0b0c":vars["--bg"]);
  const hm=$("#homeMascot");if(hm)hm.innerHTML=mascotSVG();
  $("#composer").classList.toggle("hidden",s.writeMode!=="inline");
  $("#fab").classList.toggle("hidden",s.writeMode!=="fab");
  document.body.classList.toggle("write-fab",s.writeMode==="fab");
}


/* 사진·영상 본문은 IndexedDB에 저장한다(localStorage 5MB 한도 회피).
   일기 JSON에는 메타데이터(id/type/mime/name/path/size)만 남고,
   화면 표시는 오브젝트 URL 캐시로 한다. */
function mediaDbOpen(){
  return new Promise((resolve,reject)=>{
    if(!("indexedDB"in window)){reject(new Error("IndexedDB unsupported"));return}
    const req=indexedDB.open("shhDiary.media.v1",1);
    req.onupgradeneeded=()=>{
      if(!req.result.objectStoreNames.contains("media"))req.result.createObjectStore("media");
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function mediaDbGet(id){
  const db=await mediaDbOpen();
  try{return await idbRequest(db.transaction("media","readonly").objectStore("media").get(id))}
  finally{db.close()}
}
async function mediaDbPut(id,record){
  const db=await mediaDbOpen();
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction("media","readwrite");
      tx.objectStore("media").put(record,id);
      tx.oncomplete=()=>resolve(true);
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
    return true;
  }finally{db.close()}
}
async function mediaDbDelete(id){
  const db=await mediaDbOpen();
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction("media","readwrite");
      tx.objectStore("media").delete(id);
      tx.oncomplete=()=>resolve(true);
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
    return true;
  }finally{db.close()}
}
const dataUrlToBlob=async u=>(await fetch(u)).blob();
function blobToDataUrl(blob){
  return new Promise(resolve=>{
    const r=new FileReader();
    r.onload=()=>resolve(r.result);
    r.onerror=()=>resolve("");
    r.readAsDataURL(blob);
  });
}
function cacheMediaBlob(m,blob){
  const old=mediaURLCache.get(m.id);
  if(old)URL.revokeObjectURL(old);
  const url=URL.createObjectURL(blob);
  mediaURLCache.set(m.id,url);
  return url;
}
/* dataUrl/Blob 본문을 IndexedDB로 옮기고 메모리에서는 비운다. */
async function storeMediaBody(m,blob=null){
  if(!m||!m.id)return false;
  try{
    if(!blob&&m.dataUrl)blob=await dataUrlToBlob(m.dataUrl);
    if(blob){
      m.size=blob.size;
      if(!m.mime)m.mime=blob.type;
      await mediaDbPut(m.id,{blob,mime:m.mime||blob.type,name:m.name||"",type:m.type||"",poster:m.poster||"",size:blob.size});
      cacheMediaBlob(m,blob);
      delete m.dataUrl;
      return true;
    }
    if(m.poster){
      const rec=await mediaDbGet(m.id).catch(()=>null);
      if(rec&&rec.blob){rec.poster=m.poster;await mediaDbPut(m.id,rec);return true}
    }
  }catch(err){console.warn(err)}
  return false;
}
async function mediaBlob(m){
  if(!m)return null;
  if(m.dataUrl){try{return await dataUrlToBlob(m.dataUrl)}catch{return null}}
  const rec=await mediaDbGet(m.id).catch(()=>null);
  return rec&&rec.blob?rec.blob:null;
}
/* IndexedDB에서 본문을 불러와 오브젝트 URL 캐시에 올린다. */
function hydrateMedia(m){
  if(!m||!m.id)return Promise.resolve("");
  const cached=mediaURLCache.get(m.id);
  if(cached)return Promise.resolve(cached);
  if(m._hydrating)return m._hydrating;
  m._hydrating=(async()=>{
    try{
      if(m.dataUrl){await storeMediaBody(m);return mediaURLCache.get(m.id)||""}
      const rec=await mediaDbGet(m.id).catch(()=>null);
      if(rec&&rec.blob){
        if(rec.poster&&!m.poster)m.poster=rec.poster;
        if(rec.size)m.size=rec.size;
        return cacheMediaBlob(m,rec.blob);
      }
      return "";
    }finally{delete m._hydrating}
  })();
  return m._hydrating;
}
const mediaHydrateTried=new Set();
function ensureMediaLoaded(m){
  if(!m||mediaSrc(m)||mediaHydrateTried.has(m.id))return;
  mediaHydrateTried.add(m.id);
  hydrateMedia(m).then(url=>{
    if(url&&!appLocked){renderHome(false);refreshOpenPages();if(composeState)renderComposeMedia()}
    else if(m.path)fetchMedia(m);
  }).catch(()=>{});
}
/* 기존 localStorage에 들어 있던 사진·영상 본문을 IndexedDB로 이전한다. */
let mediaMigrationDone=false;
async function migrateAndHydrateMedia(){
  const all=[];
  const seen=new Set();
  (data.entries||[]).forEach(e=>(e.media||[]).forEach(m=>{
    if(m&&m.id&&!seen.has(m.id)){seen.add(m.id);all.push(m)}
  }));
  let migrated=false;
  for(let i=0;i<all.length;i+=8){
    await Promise.all(all.slice(i,i+8).map(async m=>{
      if(m.dataUrl){if(await storeMediaBody(m))migrated=true}
      else await hydrateMedia(m);
    }));
  }
  mediaMigrationDone=true;
  if(migrated)saveLocal(); /* 본문을 뺀 JSON으로 다시 저장해 공간을 비운다 */
  if(!appLocked){renderHome(false);refreshOpenPages()}
}

/* v160: 이미지 디코딩/형식 판별/깨진 사진 복구 */
async function decodeImageBlob(blob){
  if(window.createImageBitmap){try{return await createImageBitmap(blob)}catch{}}
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(blob);const img=new Image();
    img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};
    img.onerror=e=>{URL.revokeObjectURL(url);reject(e)};
    img.src=url;
  });
}
async function sniffImageMime(blob){
  try{
    const b=new Uint8Array(await blob.slice(0,16).arrayBuffer());
    if(b[0]===0xFF&&b[1]===0xD8)return"image/jpeg";
    if(b[0]===0x89&&b[1]===0x50)return"image/png";
    if(b[0]===0x47&&b[1]===0x49)return"image/gif";
    if(b[0]===0x52&&b[8]===0x57)return"image/webp";
    const brand=String.fromCharCode(...b.slice(4,12));
    if(brand.includes("ftyp")&&(brand.includes("hei")||brand.includes("mif")))return"image/heic";
  }catch{}
  return"";
}
function findMediaById(id){
  for(const e of data.entries||[]){const m=(e.media||[]).find(x=>x.id===id);if(m)return m}
  return (typeof pendingMedia!=="undefined"?pendingMedia:[]).find(x=>x.id===id)||null;
}
const mediaRepairTried=new Map(); /* id -> 마지막 시도 시각. 실패해도 영구히 포기하지 않고 간격을 두고 재시도한다. */
function markBrokenImage(img){
  if(!img||img.classList.contains("media-broken"))return;
  img.alt="";img.classList.add("media-broken");
  const cell=img.closest(".collage-cell");
  if(cell&&!cell.querySelector(".media-broken-note")){
    const note=document.createElement("div");note.className="media-broken-note";note.textContent="사진을 불러오지 못했어요";cell.appendChild(note);return;
  }
  const stage=img.closest(".lightbox-stage");
  if(stage&&!stage.querySelector(".lightbox-broken")){
    const note=document.createElement("div");note.className="lightbox-broken";note.textContent="사진을 불러오지 못했어요";stage.appendChild(note);
  }
}
/* 깨진 사진 복구: 동기화 레포본과 기기 본문을 모두 후보로 시도한다.
   실제 바이트 형식(sniff)이 jpeg/png/gif/webp면 원본을 그대로 다시 저장해
   GIF 애니메이션·PNG 투명도를 죽이지 않는다. HEIC 등 그 외 형식만
   디코딩이 될 때 JPEG로 재인코딩한다. 디코딩 자체가 안 되면 복구 불가. */
async function repairMediaImage(m){
  if(!m||m.type==="video"||m.type==="audio"||m.type==="file")return;
  const now=Date.now(),last=mediaRepairTried.get(m.id)||0;
  if(now-last<20000)return;
  mediaRepairTried.set(m.id,now);
  const candidates=[];
  if(m.path&&typeof isConfigured==="function"&&isConfigured()){
    try{
      const res=await githubRequest(m.path);
      if(res&&(res.content||res.sha)){
        const bytes=res.content?b64ToBytes(res.content):await githubBlobBytes(res.sha);
        candidates.push(new Blob([bytes],{type:m.mime||"application/octet-stream"}));
      }
    }catch(err){console.warn(err)}
  }
  const local=await mediaBlob(m).catch(()=>null);
  if(local&&local.size)candidates.push(local);
  for(const blob of candidates){
    if(!blob||!blob.size)continue;
    const sniffed=await sniffImageMime(blob);
    try{
      const bmp=await decodeImageBlob(blob);
      const safe=["image/jpeg","image/png","image/gif","image/webp"].includes(sniffed);
      let out,changed=false;
      if(safe){
        out=sniffed===blob.type?blob:new Blob([blob],{type:sniffed});
        changed=sniffed!==m.mime;
        if(bmp.close)bmp.close();
      }else{
        const scale=Math.min(1,1400/Math.max(bmp.width,bmp.height));
        const c=document.createElement("canvas");c.width=Math.max(1,Math.round(bmp.width*scale));c.height=Math.max(1,Math.round(bmp.height*scale));
        const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bmp,0,0,c.width,c.height);
        if(bmp.close)bmp.close();
        out=await new Promise(r=>c.toBlob(r,"image/jpeg",.85));
        if(!out)continue;
        changed=true;
      }
      const mime=safe?sniffed:"image/jpeg";
      const ext=mime==="image/jpeg"?"jpg":mime.split("/")[1];
      if(!(await storeMediaBody(m,out)))continue;
      if(changed){
        m.mime=mime;m.name=String(m.name||"사진").replace(/\.[^.]+$/,"")+"."+ext;
        if(m.path){m.path="";markDirty()}else saveLocal();
      }
      mediaRepairTried.delete(m.id);
      if(!appLocked){renderHome(false);refreshOpenPages();if(typeof composeState!=="undefined"&&composeState)renderComposeMedia()}
      return;
    }catch(err){console.warn("사진 복구 후보 실패",m.name,err)}
  }
}
document.addEventListener("error",e=>{
  const img=e.target;
  if(img instanceof HTMLImageElement&&img.dataset.mediaId){
    markBrokenImage(img);
    const m=findMediaById(img.dataset.mediaId);
    if(m)repairMediaImage(m);
  }
},true);
function mediaSrc(m){return m.dataUrl||mediaURLCache.get(m.id)||""}
/* 동영상 썸네일: 첫 프레임(0.1초 지점)을 캔버스로 뽑아 poster(dataUrl)로 저장한다.
   iOS는 preload만으로는 프레임을 안 그려 흰 바탕+재생 버튼만 보이는 경우가 있어,
   저장된 포스터 이미지를 보여주는 쪽이 확실하다. */
function extractVideoPoster(src){
  return new Promise(resolve=>{
    if(!src){resolve("");return}
    const v=document.createElement("video");
    v.muted=true;v.playsInline=true;v.preload="auto";
    let done=false;
    const finish=val=>{if(done)return;done=true;clearTimeout(timer);v.removeAttribute("src");try{v.load()}catch{}resolve(val||"")};
    const timer=setTimeout(()=>finish(""),6000);
    const draw=()=>{
      try{
        if(!v.videoWidth||!v.videoHeight){finish("");return}
        const scale=Math.min(1,640/v.videoWidth,640/v.videoHeight);
        const c=document.createElement("canvas");
        c.width=Math.max(1,Math.round(v.videoWidth*scale));
        c.height=Math.max(1,Math.round(v.videoHeight*scale));
        c.getContext("2d").drawImage(v,0,0,c.width,c.height);
        finish(c.toDataURL("image/jpeg",.72));
      }catch{finish("")}
    };
    v.addEventListener("loadedmetadata",()=>{
      const d=v.duration;
      const t=(Number.isFinite(d)&&d>0)?Math.min(.1,d/2):.1;
      try{v.currentTime=t}catch{draw()}
    });
    v.addEventListener("seeked",draw);
    v.addEventListener("error",()=>finish(""));
    v.src=src;
  });
}
const posterTried=new Set();
/* 포스터 없는 기존 동영상: 화면에 뜰 때 한 번 추출해 저장·동기화한다. */
function ensureVideoPoster(m){
  if(!m||m.type!=="video"||m.poster||posterTried.has(m.id))return;
  const src=mediaSrc(m);
  if(!src)return;
  posterTried.add(m.id);
  extractVideoPoster(src).then(poster=>{
    if(!poster||m.poster)return;
    m.poster=poster;
    storeMediaBody(m).catch(()=>{});
    markDirty();
    if(!appLocked){renderHome(false);refreshOpenPages()}
  }).catch(()=>{});
}
function collageCellHTML(m,i,extra){
  const src=mediaSrc(m);
  let inner;
  if(m.type==="video"&&m.poster){
    if(!src)ensureMediaLoaded(m);
    inner=`<img src="${m.poster}" alt="동영상 미리보기" loading="lazy"><span class="play-badge" aria-hidden="true">▶</span>`;
  }
  else if(!src){ensureMediaLoaded(m);inner=`<div class="media-loading">불러오는 중…</div>`}
  else if(m.type==="video"){ensureVideoPoster(m);inner=`<video src="${src}#t=0.1" muted playsinline preload="metadata"></video><span class="play-badge" aria-hidden="true">▶</span>`}
  else inner=`<img src="${src}" alt="일기 사진" loading="lazy" data-media-id="${m.id}">`;
  const more=extra?`<span class="collage-more">${extra}개 더</span>`:"";
  return `<div class="collage-cell" data-media-index="${i}" role="button" aria-label="${m.type==="video"?"동영상":"사진"} 크게 보기">${inner}${more}</div>`;
}
/* 사진 콜라주(채팅앱식): 1장 크게 / 2장 나란히 / 3장 2x2 중 왼쪽 칸 크게(세로로 길게) /
   4장 이상 2x2 그리드, 넘치면 마지막 칸 어둡게+'N개 더' 오버레이 */
function mediaCollageHTML(media,inBubble=false){
  const n=media.length;
  const shown=Math.min(n,4);
  const cells=media.slice(0,shown).map((m,i)=>collageCellHTML(m,i,(n>4&&i===shown-1)?n-shown:0)).join("");
  return `<div class="collage collage-${Math.min(n,4)}${inBubble?" in-bubble":""}">${cells}</div>`;
}
function entryHTML(e,{showDate=false,prevId=null,lineAbove=false,depth=null,hideQuote=false,noIndent=false}={}){
  const parent=e.replyTo?entryById(e.replyTo):null;
  /* 답장은 원글보다 한 단계 들여쓰기(tab). 중첩 답장은 단계별로 더 들어가되 최대 3단계까지만.
     noIndent(검색): 들여쓰기만 빼고 답글 색상(is-reply)은 유지한다. */
  const d=depth==null?(parent?1:0):depth;
  const indent=noIndent?0:Math.min(d,3);
  const hideTags=!!e.replyTo||d>0; /* v184: 답글은 목록에서 태그 표시 숨김(데이터 유지) */
  const moods=(moodEnabled()&&!hideTags&&!isLocked(e))?entryMoodIds(e):[]; /* 기분은 원글에만, 기능 켠 경우에만 */
  const moodHTML=moodPillsHTML(moods);
  const quote=parent&&!hideQuote?`<div class="reply-quote">${ICONS.reply}<span class="reply-quote-text">${esc(isLocked(parent)?"잠긴 일기":(parent.text||"사진").slice(0,80))}</span></div>`:"";
  const line=parent&&settings().replyLine&&(lineAbove||prevId===parent.id)?`<div class="reply-line" aria-hidden="true"></div>`:"";
  const visualMedia=(e.media||[]).filter(m=>m.type!=="audio"&&m.type!=="file");
  /* v214: 파일 첨부 카드 (이름·크기, 누르면 열기/다운로드) */
  const fileHTML=isLocked(e)?"":(e.media||[]).filter(m=>m.type==="file").map(m=>
    `<button type="button" class="file-card" data-file-id="${m.id}" aria-label="파일 열기"><span class="file-ico">${ICONS.file}</span><span class="file-meta"><span class="file-name">${esc(m.name||"파일")}</span><span class="file-size">${m.size?fmtBytes(m.size):""}</span></span></button>`).join("");
  const audioHTML=isLocked(e)?"":(e.media||[]).filter(m=>m.type==="audio").map(m=>{
    const src=mediaSrc(m);if(!src)ensureMediaLoaded(m);
    /* 파형 막대: id 해시로 결정적 높이 (같은 녹음은 항상 같은 모양) */
    let h=0;for(const c of String(m.id||""))h=(h*31+c.charCodeAt(0))>>>0;
    const bars=Array.from({length:28},(_,i)=>{h=(h*1103515245+12345)>>>0;return `<i style="height:${5+(h%15)}px"></i>`}).join("");
    return `<div class="audio-player"><button type="button" class="audio-play" aria-label="음성 재생"><span class="audio-play-ico"></span></button><span class="audio-wave">${bars}</span><span class="audio-dur">${fmtDur(m.duration)}</span><audio preload="metadata" src="${src}"></audio></div>`;
  }).join("");
  let body;
  if(isLocked(e))body=`<div class="bubble secret-bubble locked-bubble"><span class="locked-ico">${ICONS.lock}</span><span class="locked-text"><b>잠긴 일기</b><small>눌러서 열기</small></span></div>`;
  else if(visualMedia.length&&!e.text)body=`<div class="entry-stack">${quote}${mediaCollageHTML(visualMedia)}${moodHTML?`<span class="bubble-tag-row only">${moodHTML}</span>`:""}${audioHTML}${fileHTML}</div>`;
  else if(!e.text&&(audioHTML||fileHTML))body=`<div class="entry-stack">${quote}${audioHTML}${fileHTML}${moodHTML?`<span class="bubble-tag-row only">${moodHTML}</span>`:""}</div>`;
  else if(audioHTML||fileHTML)body=`<div class="entry-stack"><div class="bubble">${quote}${richTextHTML(e.text,false,hideTags,moods)}</div>${audioHTML}${fileHTML}</div>`;
  else body=`<div class="bubble">${quote}${richTextHTML(e.text,false,hideTags,moods)}</div>`;
  /* 사진+글: 콜라주는 말풍선 밖에 먼저, 글은 그 아래 말풍선으로 분리.
     시간은 글 말풍선 바로 옆에 붙인다(묶음이 가로로 꽉 차 시간을 오른쪽 끝으로 밀지 않게). */
  let timeInBody=false;
  if(visualMedia.length&&e.text&&!isLocked(e)){
    body=`<div class="entry-stack">${quote}${mediaCollageHTML(visualMedia)}<div class="stack-bubble-row"><div class="bubble">${richTextHTML(e.text,false,hideTags,moods)}</div><span class="time">${fmtTime(e.createdAt)}</span></div>${audioHTML}${fileHTML}</div>`;
    timeInBody=true;
  }
  const check=selecting?`<button class="check ${selected.has(e.id)?"on":""}" data-check="${e.id}">${selected.has(e.id)?"✓":""}</button>`:"";
  return `<div class="entry-row ${selecting?"selecting":""}${selecting&&selected.has(e.id)?" selected-entry":""}${d>0?" is-reply":""}" data-id="${e.id}" data-depth="${d}" style="--depth:${indent}">${line}${check}${body}${timeInBody?"":`<span class="time">${fmtTime(e.createdAt)}</span>`}</div>`;
}
/* v214: 파일 카드 누르면 열기/다운로드. 본문이 아직 없으면
   IndexedDB/동기화 레포에서 받아온 뒤 연다. */
async function openFileMedia(m){
  if(!m)return;
  let src=mediaSrc(m);
  if(!src)src=await hydrateMedia(m).catch(()=>"");
  if(!src&&m.path)src=await fetchMedia(m).catch(()=>"");
  if(!src){toast("파일을 불러오지 못했어요.");return}
  const a=document.createElement("a");
  a.href=src;a.download=m.name||"파일";a.target="_blank";a.rel="noopener";
  document.body.appendChild(a);a.click();a.remove();
}
document.addEventListener("click",e=>{
  const card=e.target.closest(".file-card");if(!card)return;
  e.stopPropagation();
  if(selecting)return; /* 선택 모드에서는 행 클릭이 선택 토글을 맡는다 */
  openFileMedia(findMediaById(card.dataset.fileId));
});
/* 음성 플레이어: 재생/일시정지 + 파형 진행 표시 */
document.addEventListener("click",e=>{
  const btn=e.target.closest(".audio-play");if(!btn)return;
  e.stopPropagation();
  const wrap=btn.closest(".audio-player"),au=wrap&&wrap.querySelector("audio");if(!au)return;
  document.querySelectorAll(".audio-player audio").forEach(o=>{if(o!==au&&!o.paused)o.pause()});
  if(au.paused)au.play().catch(()=>{});else au.pause();
});
document.addEventListener("play",e=>{
  const au=e.target;if(!(au instanceof HTMLAudioElement))return;
  const wrap=au.closest(".audio-player");if(wrap)wrap.classList.add("playing");
},true);
document.addEventListener("pause",e=>{
  const au=e.target;if(!(au instanceof HTMLAudioElement))return;
  const wrap=au.closest(".audio-player");if(wrap)wrap.classList.remove("playing");
},true);
document.addEventListener("timeupdate",e=>{
  const au=e.target;if(!(au instanceof HTMLAudioElement))return;
  const wrap=au.closest(".audio-player");if(!wrap)return;
  const bars=wrap.querySelectorAll(".audio-wave i");
  const ratio=au.duration?au.currentTime/au.duration:0;
  bars.forEach((b,i)=>b.classList.toggle("on",(i+1)/bars.length<=ratio));
  const dur=wrap.querySelector(".audio-dur");
  if(dur&&au.duration)dur.textContent=fmtDur(au.currentTime);
},true);
document.addEventListener("ended",e=>{
  const au=e.target;if(!(au instanceof HTMLAudioElement))return;
  const wrap=au.closest(".audio-player");if(!wrap)return;
  wrap.classList.remove("playing");
  wrap.querySelectorAll(".audio-wave i").forEach(b=>b.classList.remove("on"));
},true);
function renderHome(scrollBottom=true){
  const home=$("#home");const s=settings();
  home.className="home"+(s.design!=="chat"?" design-"+s.design:"");
  const threaded=threadedEntries();
  $("#datePill").innerHTML=`${ICONS.cal}<span>${fmtDayLabel(dateKey(new Date())).replace("오늘 · ","")}</span>`;
  if(!threaded.length){home.innerHTML="";return}
  /* 날짜 구분은 원글 기준. 답글은 다른 날 썼어도 원글 날짜 아래에 붙는다.
     카드형은 미리보기처럼 왼쪽 날짜 열+세로선, 오른쪽 카드 열로 묶는다. */
  const sections=[];let cur=null;
  threaded.forEach(({entry:e,depth},i)=>{
    if(depth===0){
      const k=dateKey(e.createdAt);
      if(!cur||cur.key!==k){cur={key:k,rows:[]};sections.push(cur)}
    }
    if(!cur){cur={key:dateKey(e.createdAt),rows:[]};sections.push(cur)}
    cur.rows.push(entryHTML(e,{prevId:threaded[i-1]?.entry.id||null,lineAbove:depth>0,depth}));
  });
  let html="";
  sections.forEach(sec=>{
    const[y,m,d]=sec.key.split("-").map(Number);
    const dow=DAYS[new Date(y,m-1,d).getDay()];
    if(s.design==="card"){
      html+=`<div class="card-day"><div class="card-date-col"><b>${d}</b><small>${dow}요일</small></div><div class="card-col">${sec.rows.join("")}</div></div>`;
    }else{
      html+=`<div class="day-sep"><span>${fmtDayLabel(sec.key)}</span></div>`+sec.rows.join("");
    }
  });
  home.innerHTML=html;
  bindEntryRows(home);
  if(scrollBottom&&s.sortAsc)requestAnimationFrame(()=>{home.scrollTop=home.scrollHeight});
}
function mediaFileName(m){
  if(m.name)return m.name;
  const ext=((m.mime||"image/jpeg").split("/")[1]||"jpg").replace("jpeg","jpg");
  return `일기-${m.id}.${ext}`;
}
function openLightbox(entry,startIndex=0){
  const items=((entry&&entry.media)||[]).filter(m=>m.type!=="audio"&&m.type!=="file");
  if(!items.length)return;
  document.querySelector(".lightbox")?.remove();
  let idx=Math.min(Math.max(startIndex,0),items.length-1);
  const box=document.createElement("div");box.className="lightbox";
  box.innerHTML=`
    <div class="lightbox-top">
      <span class="lightbox-count"></span>
      <span class="lightbox-actions">
        <a class="lightbox-btn lightbox-download" aria-label="다운로드" title="다운로드">${ICONS.download}</a>
        <button class="lightbox-btn lightbox-close" type="button" aria-label="닫기">✕</button>
      </span>
    </div>
    <button class="lightbox-nav lightbox-prev" type="button" aria-label="이전"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m14.5 5.5-6.5 6.5 6.5 6.5"/></svg></button>
    <div class="lightbox-stage"></div>
    <button class="lightbox-nav lightbox-next" type="button" aria-label="다음"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9.5 5.5 6.5 6.5-6.5 6.5"/></svg></button>`;
  document.body.appendChild(box);
  document.documentElement.classList.add("lightbox-open");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content","#0b0b0c");
  const stage=$(".lightbox-stage",box),count=$(".lightbox-count",box),dl=$(".lightbox-download",box);
  const prev=$(".lightbox-prev",box),next=$(".lightbox-next",box);
  let zoom=1,tx=0,ty=0;
  const zoomImg=()=>$("img",stage);
  function applyZoom(anim){
    const img=zoomImg();if(!img)return;
    img.classList.toggle("zoom-anim",!!anim);
    img.style.transform=`translate(${tx}px,${ty}px) scale(${zoom})`;
  }
  function resetZoom(){zoom=1;tx=0;ty=0;applyZoom(false)}
  function close(){box.remove();document.removeEventListener("keydown",onKey);document.documentElement.classList.remove("lightbox-open");const bg=getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();document.querySelector('meta[name="theme-color"]')?.setAttribute("content",bg||"#ececee")}
  function show(i){
    idx=(i+items.length)%items.length;
    zoom=1;tx=0;ty=0;
    const m=items[idx],src=mediaSrc(m);
    count.textContent=items.length>1?`${idx+1} / ${items.length}`:"";
    prev.classList.toggle("hidden",items.length<2);
    next.classList.toggle("hidden",items.length<2);
    if(src){dl.href=src;dl.setAttribute("download",mediaFileName(m));dl.classList.remove("hidden")}
    else dl.classList.add("hidden");
    if(!src){hydrateMedia(m).then(u=>{if(u&&box.isConnected)show(idx);else if(m.path)fetchMedia(m).then(()=>{if(box.isConnected)show(idx)})});stage.innerHTML=`<div class="lightbox-loading">불러오는 중…</div>`;return}
    stage.innerHTML=m.type==="video"
      ?`<video src="${src}"${m.poster?` poster="${m.poster}"`:""} controls autoplay playsinline></video>`
      :`<img src="${src}" alt="일기 사진 크게 보기" draggable="false" data-media-id="${m.id}">`;
  }
  function onKey(e){
    if(e.key==="Escape")close();
    else if(e.key==="ArrowLeft")show(idx-1);
    else if(e.key==="ArrowRight")show(idx+1);
  }
  document.addEventListener("keydown",onKey);
  $(".lightbox-close",box).onclick=close;
  prev.onclick=e=>{e.stopPropagation();show(idx-1)};
  next.onclick=e=>{e.stopPropagation();show(idx+1)};
  dl.onclick=e=>e.stopPropagation();
  box.addEventListener("click",e=>{if(zoom<=1&&(e.target===box||e.target===stage))close()});
  const pointers=new Map();
  let startX=null,startY=null,pinchDist=0,pinchZoom=1,panX=0,panY=0,panTx=0,panTy=0,wasPinch=false,lastTap=0,lastTapX=0,lastTapY=0;
  const dist2=()=>{const[a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
  box.addEventListener("pointerdown",e=>{
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2){wasPinch=true;pinchDist=dist2();pinchZoom=zoom;startX=null}
    else if(pointers.size===1){startX=e.clientX;startY=e.clientY;panX=e.clientX;panY=e.clientY;panTx=tx;panTy=ty}
  });
  box.addEventListener("pointermove",e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2&&pinchDist>0){
      zoom=Math.min(4,Math.max(1,pinchZoom*dist2()/pinchDist));
      if(zoom<=1){tx=0;ty=0}
      applyZoom(false);
    }else if(pointers.size===1&&zoom>1){
      const lim=320*(zoom-1);
      tx=Math.max(-lim,Math.min(lim,panTx+e.clientX-panX));
      ty=Math.max(-lim,Math.min(lim,panTy+e.clientY-panY));
      applyZoom(false);
    }
  });
  const endPointer=e=>{
    const had=pointers.delete(e.pointerId);
    if(pointers.size<2)pinchDist=0;
    if(!had||pointers.size>0)return;
    if(wasPinch){wasPinch=false;startX=null;if(zoom<=1)resetZoom();return}
    if(startX==null)return;
    const dx=e.clientX-startX,dy=e.clientY-startY;startX=startY=null;
    if(zoom>1)return; // 확대 중 드래그는 팬, 넘기기 안 함
    if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy)*1.4){show(idx+(dx<0?1:-1));return}
    // 더블탭 확대/축소 (이미지일 때만)
    if(zoomImg()&&Math.abs(dx)<12&&Math.abs(dy)<12){
      const now=Date.now();
      if(now-lastTap<320&&Math.hypot(e.clientX-lastTapX,e.clientY-lastTapY)<40){
        zoom=zoom>1?1:2.5;tx=0;ty=0;applyZoom(true);lastTap=0;
      }else{lastTap=now;lastTapX=e.clientX;lastTapY=e.clientY}
    }
  };
  box.addEventListener("pointerup",endPointer);
  box.addEventListener("pointercancel",endPointer);
  show(idx);
}
function bindEntryRows(root,onTap=null){
  root.querySelectorAll(".entry-row").forEach(row=>{
    if(row.dataset.bound)return;row.dataset.bound="1";
    const id=row.dataset.id;let timer=null,long=false,downX=0,downY=0;
    row.addEventListener("pointerdown",e=>{long=false;downX=e.clientX;downY=e.clientY;timer=setTimeout(()=>{long=true;if(!selecting)openContextMenu(id,row)},480)});
    row.addEventListener("pointermove",e=>{if(Math.hypot(e.clientX-downX,e.clientY-downY)>10)clearTimeout(timer)}); /* 스와이프 중 길게 누르기 메뉴 방지 */
    ["pointerup","pointerleave","pointercancel"].forEach(ev=>row.addEventListener(ev,()=>clearTimeout(timer)));
    row.addEventListener("contextmenu",e=>{e.preventDefault();if(!selecting)openContextMenu(id,row)});
    row.addEventListener("click",e=>{
      if(long)return; /* 길게 누르기 메뉴가 열린 뒤의 클릭은 무시 */
      if(e.target.closest("[data-check]")||selecting){toggleSelect(id);return}
      const entry=entryById(id);if(!entry)return;
      const cell=e.target.closest(".collage-cell");
      if(cell){openLightbox(entry,Number(cell.dataset.mediaIndex)||0);return}
      if(e.target.closest("a,audio,.audio-player,.file-card"))return; /* 링크·음성 재생은 그쪽으로 */
      /* v170: 검색에서는 탭 = 달력의 그 글 위치로 이동. 편집은 길게 누르기 메뉴로만. */
      if(onTap){onTap(entry);return}
      if(isLocked(entry)){revealSecret(entry);return}
      /* 게시물 클릭 = 바로 편집. 하단 입력창에 포커스가 있어도 거기에 싣지 않고
         항상 전체 화면 편집 시트로 연다. */
      closePages();
      editingId=null;
      openCompose({entry});
    });
  });
}
/* v222: 잠긴 글은 입력해 둔 PIN으로만 열린다. PIN 확인하면 이번 세션 동안
   계속 볼 수 있고, 앱을 나가면 다시 잠긴다. PIN이 없으면 설정 안내. */
async function ensureUnlocked(entry){
  if(!isLocked(entry))return true;
  if(!settings().pinHash){toast("설정에서 암호 잠금을 먼저 켜 주세요.");return false}
  if(!(await askPin("비밀번호를 입력해 주세요")))return false;
  sessionRevealed.add(entry.id);
  refreshEntryRows(entry);
  return true;
}
/* 영구 잠금 해제는 세션에서 이미 열려 있어도 PIN을 다시 입력해야 한다. */
async function confirmPinAlways(){
  if(!settings().pinHash){toast("설정에서 암호 잠금을 먼저 켜 주세요.");return false}
  return askPin("비밀번호를 입력해 주세요");
}
function refreshEntryRows(entry){
  document.querySelectorAll(`.entry-row[data-id="${entry.id}"]`).forEach(row=>{
    const inSearch=!!row.closest("#searchPage");
    row.outerHTML=entryHTML(entry,{lineAbove:!!row.querySelector(".reply-line"),depth:+row.dataset.depth||0,hideQuote:inSearch,noIndent:inSearch});
    const fresh=document.querySelector(`.entry-row[data-id="${entry.id}"]:not([data-bound])`);
    if(fresh)bindEntryRows(fresh.parentElement,inSearch?e=>gotoEntryInCalendar(e):null);
  });
  if(selecting)syncSelectChecks();
}
function animateEntry(id,kind){
  document.querySelectorAll(`.entry-row[data-id="${id}"]`).forEach(row=>{
    row.classList.remove("anim-lock","anim-unlock");
    void row.offsetWidth;
    row.classList.add(kind==="lock"?"anim-lock":"anim-unlock");
    setTimeout(()=>row.classList.remove("anim-lock","anim-unlock"),650);
  });
}
async function revealSecret(entry){
  if(!(await ensureUnlocked(entry)))return;
  animateEntry(entry.id,"unlock");
}
/* 앱을 나가면(백그라운드/종료) 세션 해제를 버리고 다시 잠근다. */
function relockSession(){
  if(!sessionRevealed.size)return;
  sessionRevealed.clear();
  renderHome(false);refreshOpenPages();
}
/* v214: 여러 글 선택 삭제. 길게 누르기 메뉴 "선택"으로 들어가고,
   홈·달력·검색 어디서든 체크 표시가 그 자리에서 갱신된다
   (다시 그리지 않아 스크롤·검색 상태가 유지된다). */
function syncSelectChecks(){
  document.body.classList.toggle("selecting-mode",selecting); /* v219: 선택 중 입력창 숨김 */
  document.querySelectorAll(".entry-row[data-id]").forEach(row=>{
    row.classList.toggle("selecting",selecting);
    row.classList.toggle("selected-entry",selecting&&selected.has(row.dataset.id));
    let check=row.querySelector(":scope > .check");
    if(selecting){
      if(!check){
        check=document.createElement("button");
        check.type="button";check.className="check";check.dataset.check=row.dataset.id;
        check.setAttribute("aria-label","글 선택");
        row.appendChild(check); /* v216: 체크는 오른쪽 끝에 둔다 */
      }
      const on=selected.has(row.dataset.id);
      check.classList.toggle("on",on);
      check.textContent=on?"✓":"";
      check.setAttribute("aria-pressed",String(on));
    }else if(check)check.remove();
  });
}
function selectVisibleIds(){
  const page=PAGES.map(id=>$("#"+id)).find(el=>el&&!el.classList.contains("hidden"));
  const root=page||$("#home");
  return[...new Set([...root.querySelectorAll(".entry-row[data-id]")].map(r=>r.dataset.id))];
}
function toggleSelect(id){selected.has(id)?selected.delete(id):selected.add(id);syncSelectChecks();renderSelectBar()}
function renderSelectBar(){
  document.querySelector(".select-bar")?.remove();
  if(!selecting)return;
  const visible=selectVisibleIds();
  const allOn=visible.length>0&&visible.every(id=>selected.has(id));
  const bar=document.createElement("div");bar.className="select-bar";
  bar.innerHTML=`<span class="sel-count">${selected.size}개 선택</span><button type="button" id="selAll">${allOn?"전체 해제":"전체 선택"}</button><button type="button" id="selShare">공유</button><button type="button" id="selCancel">취소</button><button type="button" id="selDelete" class="del">삭제</button>`;
  document.body.appendChild(bar);
  $("#selAll").onclick=()=>{
    if(allOn)visible.forEach(id=>selected.delete(id));
    else visible.forEach(id=>selected.add(id));
    syncSelectChecks();renderSelectBar();
  };
  $("#selShare").onclick=shareSelected;
  $("#selCancel").onclick=exitSelect;
  $("#selDelete").onclick=()=>{
    if(!selected.size)return toast("삭제할 일기를 선택해 주세요.");
    const ids=[...selected];
    const lockedIds=ids.filter(id=>isLocked(entryById(id)));
    const openIds=ids.filter(id=>!lockedIds.includes(id));
    if(!openIds.length)return toast("잠긴 일기는 삭제할 수 없어요. 먼저 잠금을 풀어 주세요.");
    confirmSheet(`${openIds.length}개 일기를 삭제할까요?`,()=>{
      openIds.forEach(id=>deleteEntry(id,true));
      exitSelect();markDirty();renderHome(false);refreshOpenPages();
      toast(lockedIds.length?`삭제했어요. 잠긴 일기 ${lockedIds.length}개는 제외했어요.`:"삭제했어요.");
    });
  };
}
/* v221: 선택한 글들을 날짜/시간 순서로 묶어 텍스트 공유.
   잠긴 글은 제외하고 제외 개수를 안내한다. */
async function shareSelected(){
  if(!selected.size)return toast("공유할 일기를 선택해 주세요.");
  const entries=[...selected].map(entryById).filter(Boolean)
    .sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt));
  const locked=entries.filter(e=>isLocked(e)).length;
  const open=entries.filter(e=>!isLocked(e));
  if(!open.length)return toast("잠긴 일기는 공유할 수 없어요.");
  const text=open.map(e=>{
    const body=(e.text||"").trim()||((e.media||[]).length?"(첨부 파일)":"");
    return `[${fmtDayLabel(dateKey(e.createdAt)).replace("오늘 · ","").replace("어제 · ","")} ${fmtTime(e.createdAt)}]\n${body}`;
  }).join("\n\n");
  const note=locked?`잠긴 일기 ${locked}개는 제외했어요.`:"";
  if(navigator.share){
    try{
      await navigator.share({text});
      if(note)toast(note);
      return;
    }catch(err){
      if(err&&err.name==="AbortError")return;
    }
  }
  try{
    await navigator.clipboard.writeText(text);
    toast(note?`공유를 지원하지 않아 글을 복사했어요. ${note}`:"공유를 지원하지 않아 글을 복사했어요.");
  }catch{toast("공유에 실패했어요.")}
}
function exitSelect(){selecting=false;selected.clear();syncSelectChecks();renderSelectBar()}

/* 기분 선택 시트 — "😊행복" 형식, 여러 개 토글 선택, 선택 즉시 반영.
   바깥 탭이나 완료로 닫는다. */
function openMoodSheet(current,onPick){
  let selected=normalizeMoodIds(current);
  const body=openSheet(`<h2>기분</h2>
    <div class="mood-grid">
      ${MOODS.map(m=>`<button type="button" class="mood-opt${selected.includes(m.id)?" sel":""}" data-mood="${m.id}" style="--tag-bg:${m.bg};--tag-fg:${m.fg}" aria-pressed="${selected.includes(m.id)}">${m.emoji}${m.label}</button>`).join("")}
    </div>
    <div class="mood-actions">
      <button type="button" class="ghost-btn mood-none" id="moodNone">기분 없음</button>
      <button type="button" class="ghost-btn mood-done" id="moodDone">완료</button>
    </div>`);
  const syncSheet=()=>body.querySelectorAll("[data-mood]").forEach(b=>{
    const on=selected.includes(b.dataset.mood);
    b.classList.toggle("sel",on);b.setAttribute("aria-pressed",String(on));
  });
  body.querySelectorAll("[data-mood]").forEach(b=>b.onclick=()=>{
    const id=b.dataset.mood;
    selected=selected.includes(id)?selected.filter(v=>v!==id):[...selected,id];
    syncSheet();onPick([...selected]);
  });
  $("#moodNone",body).onclick=()=>{selected=[];syncSheet();onPick([])};
  $("#moodDone",body).onclick=closeSheet;
}
/* composer */
/* v135: 홈 입력창 첨부 대기 사진 — 전송 눌러야 글과 함께 저장된다 */
let pendingMedia=[];
let pendingMoods=[]; /* 홈에서 고른 기분들 (전송 시 글에 붙음, 선택 순서 유지) */
function renderAttachBar(){
  const bar=$("#attachBar");if(!bar)return;
  if(!pendingMedia.length){bar.classList.add("hidden");bar.innerHTML="";queueKbSync();return}
  bar.classList.remove("hidden");
  bar.innerHTML=pendingMedia.map((m,i)=>{
    const src=m.type==="video"?(m.poster||""):mediaSrc(m);
    const inner=m.type==="audio"?`<span class="attach-audio">${ICONS.mic}<small>${fmtDur(m.duration)}</small></span>`:m.type==="file"?`<span class="attach-file">${ICONS.file}<small>${esc((m.name||"파일").split(".").pop().slice(0,5).toUpperCase())}</small></span>`:src?`<img src="${src}" alt="첨부 사진">`:`<span class="attach-loading">…</span>`;
    return `<div class="attach-thumb">${inner}${m.type==="video"?'<span class="attach-play">▶</span>':""}<button class="attach-del" data-del-attach="${i}" type="button" aria-label="첨부 삭제">✕</button></div>`;
  }).join("");
  bar.querySelectorAll("[data-del-attach]").forEach(b=>{
    b.addEventListener("pointerdown",e=>{e.preventDefault();const m=pendingMedia[Number(b.dataset.delAttach)];if(!m)return;confirmSheet("이 첨부를 삭제할까요?",()=>{const i=pendingMedia.indexOf(m);if(i>=0)pendingMedia.splice(i,1);renderAttachBar();autoGrow()})});
  });
  queueKbSync();
}
function autoGrow(){const t=$("#input");const text=editorText(t);const has=!!text.trim()||pendingMedia.length>0||pendingTags.length>0||pendingMoods.length>0;$("#sendBtn").classList.toggle("hidden",!has);$("#micBtn").classList.toggle("hidden",has);const multi=text.includes("\n")||t.scrollHeight>48;document.querySelector(".composer-row")?.classList.toggle("multiline",multi);queueKbSync()}
function addEntry(text,media=[],opts={}){
  const now=new Date().toISOString();
  const body=text.trim();
  /* v161: 답글에 원글 태그를 붙이지 않는다. 검색에서 원글과 함께 따라 나온다. */
  const e={id:uid(),text:body,media,tags:extractTags(body),secret:false,replyTo:replyTo?replyTo.id:null,moods:replyTo?[]:normalizeMoodIds(opts.moods??opts.mood),createdAt:opts.createdAt||now,updatedAt:now};
  data.entries.push(e);replyTo=null;renderReplyBar();markDirty();renderHome();return e;
}
function renderReplyBar(){
  const bar=$("#replyBar");
  if(!replyTo){bar.classList.add("hidden");bar.innerHTML="";return}
  const first=replyTo.media&&replyTo.media[0];
  const thumbSrc=first?(first.type==="video"?first.poster:mediaSrc(first)):"";
  const thumb=thumbSrc?`<img class="reply-bar-thumb" src="${thumbSrc}" alt="">`:"";
  const preview=isLocked(replyTo)?"잠긴 일기":(replyTo.text||"사진");
  bar.classList.remove("hidden");queueKbSync();
  bar.innerHTML=`${thumb}<span class="reply-bar-text"><span class="reply-bar-label">답글 다는 중</span><span class="reply-bar-preview">${esc(preview.slice(0,80))}</span></span><button id="replyCancel" class="reply-bar-x" type="button" aria-label="답글 취소">✕</button>`;
  $("#replyCancel").onclick=()=>{replyTo=null;renderReplyBar();autoGrow()};
}
function submitInput(){
  const t=$("#input");let text=editorText(t).trim();
  if(!text&&!pendingMedia.length&&!pendingTags.length&&!pendingMoods.length)return;
  /* v212: 받아쓰기가 켜진 채 저장하면 늦게 도착한 인식 결과가
     비운 입력창을 다시 채웠다. 저장 전에 받아쓰기를 종료하고
     늦은 결과를 버린다. */ 
  stopDictation();
  /* v154: 표시로만 둔 태그는 저장할 때 글 밑에 붙인다 */
  const addTags=pendingTags.filter(tag=>!extractTags(text).includes(tag));
  if(addTags.length)text=(text?text+"\n":"")+addTags.map(tag=>"#"+tag).join(" ");
  pendingTags=[];
  const moods=replyTo?[]:[...pendingMoods];pendingMoods=[];renderPendingTags();
  const media=pendingMedia;pendingMedia=[];
  if(editingId){const e=entryById(editingId);if(e){e.text=text;e.tags=extractTags(text);if(media.length)e.media=[...(e.media||[]),...media];if(moods.length&&!e.replyTo){e.moods=moods;delete e.mood}e.updatedAt=new Date().toISOString()}editingId=null;markDirty();renderHome(false);toast("수정했어요.")}
  else addEntry(text,media,{moods});
  setEditor(t,"");renderAttachBar();closeTagPicker();autoGrow();
}
function fileToMedia(file){
  return new Promise((resolve,reject)=>{
    const isVideo=file.type.startsWith("video/");
    if(isVideo){
      const url=URL.createObjectURL(file);
      const posterP=extractVideoPoster(url).catch(()=>"");
      const r=new FileReader();
      r.onload=async()=>{
        const poster=await posterP;
        URL.revokeObjectURL(url);
        const m={id:uid(),type:"video",mime:file.type,name:file.name,dataUrl:r.result};
        if(poster)m.poster=poster;
        resolve(m);
      };
      r.onerror=()=>{URL.revokeObjectURL(url);reject(r.error)};
      r.readAsDataURL(file);
      return;
    }
    /* v160: 작은 사진도 원본 그대로 저장하지 않는다. HEIC 등 브라우저가
       못 그리는 형식이 그대로 들어가면 깨진 사진(물음표)이 된다.
       디코딩으로 검증하고, 안전한 형식(jpeg/png/gif/webp)이 아니면 JPEG로 변환.
       디코딩 자체가 안 되면 저장하지 않고 실패로 알린다. */
    Promise.all([decodeImageBlob(file),sniffImageMime(file)]).then(([bmp,sniffed])=>{
      /* 파일이 주장하는 형식이 아니라 실제 바이트로 판단한다.
         GIF(움짤)는 크기와 무관하게 원본 그대로 저장해야 움직인다. */
      const safe=["image/jpeg","image/png","image/gif","image/webp"].includes(sniffed);
      if(safe&&(sniffed==="image/gif"||file.size<900000)){
        const ext=sniffed==="image/jpeg"?"jpg":sniffed.split("/")[1];
        const name=file.name.replace(/\.[^.]+$/,"")+"."+ext;
        const r=new FileReader();r.onload=()=>resolve({id:uid(),type:"image",mime:sniffed,name,dataUrl:r.result});r.onerror=reject;r.readAsDataURL(file);return;
      }
      const scale=Math.min(1,1400/Math.max(bmp.width,bmp.height));
      const c=document.createElement("canvas");c.width=Math.max(1,Math.round(bmp.width*scale));c.height=Math.max(1,Math.round(bmp.height*scale));
      const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bmp,0,0,c.width,c.height);
      if(bmp.close)bmp.close();
      resolve({id:uid(),type:"image",mime:"image/jpeg",name:file.name.replace(/\.[^.]+$/,"")+".jpg",dataUrl:c.toDataURL("image/jpeg",.85)});
    }).catch(reject);
  });
}

/* v154: 홈 + 메뉴 — 태그 / 사진·영상 / 음성녹음 */
function fmtDur(sec){sec=Math.max(0,Math.round(sec||0));return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0")}
function renderPendingTags(){
  const bar=$("#pendingTagBar");if(!bar)return;
  const moods=moodEnabled()?normalizeMoodIds(pendingMoods).map(moodDef):[];
  if(!pendingTags.length&&!moods.length){bar.classList.add("hidden");bar.innerHTML="";queueKbSync();return}
  bar.classList.remove("hidden");
  /* 순서는 태그들 → 기분 */
  bar.innerHTML=pendingTags.map(tag=>{const[bg,fg]=tagColor(tag);
    return `<span class="pending-tag" style="--tag-bg:${bg};--tag-fg:${fg}">#${esc(tag)}<button type="button" data-del-pending-tag="${esc(tag)}" aria-label="태그 빼기">✕</button></span>`}).join("")
    +moods.map(mood=>`<span class="pending-tag pending-mood" style="--tag-bg:${mood.bg};--tag-fg:${mood.fg}">${mood.emoji}${mood.label}<button type="button" data-del-pending-mood="${mood.id}" aria-label="${mood.label} 기분 빼기">✕</button></span>`).join("");
  bar.querySelectorAll("[data-del-pending-tag]").forEach(b=>{
    b.addEventListener("pointerdown",e=>{e.preventDefault();pendingTags=pendingTags.filter(t=>t!==b.dataset.delPendingTag);renderPendingTags();if(tagPickerEl)renderTagPicker();autoGrow()});
  });
  bar.querySelectorAll("[data-del-pending-mood]").forEach(b=>{
    b.addEventListener("pointerdown",e=>{e.preventDefault();pendingMoods=pendingMoods.filter(id=>id!==b.dataset.delPendingMood);renderPendingTags();autoGrow()});
  });
  queueKbSync();
}
function addPendingTags(tags){
  const inBody=new Set(extractTags(editorText($("#input"))));
  tags.forEach(t=>{if(!pendingTags.includes(t)&&!inBody.has(t))pendingTags.push(t)});
  renderPendingTags();autoGrow();
}
let plusMenuEl=null;
function closePlusMenu(){if(plusMenuEl)plusMenuEl.remove();plusMenuEl=null;queueKbSync()}
function togglePlusMenu(){
  if(plusMenuEl){closePlusMenu();return}
  closeTagPicker();
  const menu=document.createElement("div");
  menu.className="plus-menu";menu.id="plusMenu";
  menu.innerHTML=`
    <button type="button" class="plus-item" data-plus="tag"><span class="plus-ico">#</span>태그</button>
    ${moodEnabled()?`<button type="button" class="plus-item" data-plus="mood"><span class="plus-ico">${(moodDef(pendingMoods[0])||{}).emoji||"🙂"}</span>기분${pendingMoods.length?` · ${(moodDef(pendingMoods[0])||{}).label||""}${pendingMoods.length>1?` 외 ${pendingMoods.length-1}개`:""}`:""}</button>`:""}
    <button type="button" class="plus-item" data-plus="media"><span class="plus-ico">${ICONS.photo}</span>사진·영상·파일</button>
    <button type="button" class="plus-item" data-plus="record"><span class="plus-ico">${ICONS.mic}</span>음성녹음</button>`;
  $("#composer").appendChild(menu);
  plusMenuEl=menu;
  menu.querySelectorAll(".plus-item").forEach(item=>{
    const kind=item.dataset.plus;
    if(kind==="media"){
      /* v180: label 네이티브 click은 입력 중 탭하면 포커스가 빠져 키보드가
         내려가고 메뉴 위치가 밀려 첫 click이 씹혔다(두 번째 탭에야 열림).
         pointerdown/touchstart 기본 동작을 막아 포커스·위치를 유지하고,
         손을 떼는 touchend/pointerup(사용자 제스처로 인정되는 시점)에 파일 입력을
         코드로 직접 연다. 파일 입력은 display:none이 아니라 1px로 렌더링돼
         있어(.file-input-hidden) 코드 click이 무시되지 않는다. */
      let armed=false,openedAt=0;
      const openPicker=()=>{
        if(Date.now()-openedAt<700)return;
        openedAt=Date.now();
        pickerReturnFocus=document.activeElement===$("#input")?"#input":pickerReturnFocus;
        $("#filePicker").click();
        /* 뒤따라오는 click이 뒤 요소로 누수되지 않게 삼킨다.
           파일 입력 click을 먼저 보낸 뒤에 걸어야 그 click까지 막지 않는다. */
        suppressNextClick();
        setTimeout(closePlusMenu,500);
      };
      item.addEventListener("touchstart",e=>{e.preventDefault()},{passive:false});
      item.addEventListener("pointerdown",e=>{
        e.preventDefault();e.stopPropagation();armed=true;
        pickerReturnFocus=document.activeElement===$("#input")?"#input":null;
      });
      item.addEventListener("pointerup",e=>{
        e.preventDefault();e.stopPropagation();
        /* 터치는 iOS가 확실히 제스처로 인정하는 touchend에서 연다 */
        if(e.pointerType==="touch")return;
        if(!armed)return;armed=false;
        openPicker();
      });
      item.addEventListener("touchend",e=>{
        e.preventDefault();e.stopPropagation();
        if(!armed)return;armed=false;
        openPicker();
      },{passive:false});
      item.addEventListener("pointercancel",()=>{armed=false});
      item.addEventListener("touchcancel",()=>{armed=false});
      /* 키보드 Enter 등 pointerup 없이 오는 click 폴백 */
      item.addEventListener("click",e=>{e.stopPropagation();openPicker()});
      return;
    }
    item.addEventListener("touchstart",e=>{e.preventDefault()},{passive:false});
    item.addEventListener("pointerdown",e=>{
      e.preventDefault();e.stopPropagation();suppressNextClick();
      closePlusMenu();
      if(kind==="tag")toggleTagPicker($("#input"),document.querySelector(".composer-row"),autoGrow,{pending:true});
      else if(kind==="mood"){
        if(replyTo){toast("기분은 원글에만 붙어요.");return}
        openMoodSheet(pendingMoods,ids=>{pendingMoods=ids;renderPendingTags();autoGrow()});
      }
      else if(kind==="record")startRecording();
    });
  });
  queueKbSync();
}
/* 음성녹음: MediaRecorder → 첨부 대기 → 전송 시 글과 함께 저장.
   v207: 일시정지/재개, 완료(저장), 취소(버리기). 취소는 마지막
   dataavailable가 stop 뒤에 와도 첨부되지 않게 플래그로 막는다
   (전에는 chunks를 비워도 마지막 조각이 다시 들어와 취소가 안 됐다). */
let recorder=null,recordChunks=[],recordTimer=null,recordStream=null;
let recordBaseMs=0,recordSegmentStart=0,recordPaused=false,recordCancelled=false,recordStarting=false;
function recordElapsedMs(now=Date.now()){return recordBaseMs+(recordPaused||!recordSegmentStart?0:Math.max(0,now-recordSegmentStart))}
function recordPauseSupported(){return !!(recorder&&typeof recorder.pause==="function"&&typeof recorder.resume==="function")}
async function startRecording(){
  if(recorder||recordStarting)return;
  if(!navigator.mediaDevices||!window.MediaRecorder){toast("이 브라우저는 음성녹음을 지원하지 않아요.");return}
  recordStarting=true;
  try{recordStream=await navigator.mediaDevices.getUserMedia({audio:true})}
  catch{recordStarting=false;toast("마이크 권한이 필요해요.");return}
  recordStarting=false;
  const mime=["audio/mp4","audio/webm;codecs=opus","audio/webm"].find(t=>{try{return MediaRecorder.isTypeSupported(t)}catch{return false}});
  recorder=new MediaRecorder(recordStream,mime?{mimeType:mime}:undefined);
  recordChunks=[];recordBaseMs=0;recordSegmentStart=Date.now();recordPaused=false;recordCancelled=false;
  recorder.ondataavailable=e=>{if(!recordCancelled&&e.data&&e.data.size)recordChunks.push(e.data)};
  recorder.onstop=finishRecording;
  recorder.onerror=()=>{recordCancelled=true;if(recorder&&recorder.state!=="inactive"){try{recorder.stop()}catch{}}};
  recorder.start();
  renderRecordBar();
}
function renderRecordBar(){
  const bar=$("#recordBar");if(!bar)return;
  bar.classList.remove("hidden");
  const canPause=recordPauseSupported();
  bar.innerHTML=`<span class="record-dot${recordPaused?" paused":""}"></span><span class="record-label">${recordPaused?"일시정지 중":"녹음 중"} <b id="recordTime">${fmtDur(recordElapsedMs()/1000)}</b></span>${canPause?`<button type="button" id="recordPause">${recordPaused?"재개":"일시정지"}</button>`:""}<button type="button" id="recordCancel">취소</button><button type="button" id="recordStop" class="record-stop">완료</button>`;
  const tick=()=>{const el=$("#recordTime");if(el)el.textContent=fmtDur(recordElapsedMs()/1000)};
  clearInterval(recordTimer);recordTimer=setInterval(tick,250);tick();
  const pauseBtn=$("#recordPause");
  if(pauseBtn)bindOneTapButton(pauseBtn,()=>{
    if(!recorder)return;
    try{
      if(recordPaused&&recorder.state==="paused"){recorder.resume();recordSegmentStart=Date.now();recordPaused=false}
      else if(!recordPaused&&recorder.state==="recording"){recorder.pause();recordBaseMs=recordElapsedMs();recordPaused=true}
      else return;
    }catch{toast("이 브라우저에서는 일시정지를 지원하지 않아요.");pauseBtn.remove();return}
    renderRecordBar();
  });
  bindOneTapButton($("#recordStop"),()=>{if(recorder&&recorder.state!=="inactive")recorder.stop()});
  bindOneTapButton($("#recordCancel"),()=>{
    recordCancelled=true;recordChunks=[];
    if(recorder&&recorder.state!=="inactive")recorder.stop();
    else finishRecording();
  });
  queueKbSync();
}
async function finishRecording(){
  clearInterval(recordTimer);
  const bar=$("#recordBar");if(bar){bar.classList.add("hidden");bar.innerHTML=""}
  const cancelled=recordCancelled;
  const chunks=cancelled?[]:recordChunks;recordChunks=[];
  const duration=recordElapsedMs()/1000;
  const mime=(recorder&&recorder.mimeType)||"audio/mp4";
  recorder=null;recordPaused=false;recordSegmentStart=0;recordBaseMs=0;recordCancelled=false;
  if(recordStream){recordStream.getTracks().forEach(t=>t.stop());recordStream=null}
  queueKbSync();
  if(cancelled){toast("녹음을 취소했어요.");return}
  if(!chunks.length)return;
  const blob=new Blob(chunks,{type:mime});
  const ext=mime.includes("webm")?"webm":mime.includes("ogg")?"ogg":"m4a";
  const id=uid();
  const m={id,type:"audio",mime,name:`음성-${id}.${ext}`,duration:Math.round(duration)};
  const stored=await storeMediaBody(m,blob);
  if(!stored){ /* IndexedDB 저장이 실패해도 첨부가 사라지지 않게 본문을 들고 있는다 */
    cacheMediaBlob(m,blob);
    m.dataUrl=await blobToDataUrl(blob);
  }
  pendingMedia.push(m);renderAttachBar();autoGrow();
  toast("음성녹음을 첨부했어요.");
}

async function attachFiles(files){
  const list=[...files];if(!list.length)return;
  toast("첨부하는 중…");
  const media=[];let failed=0;for(const f of list){try{media.push(await fileToMedia(f))}catch{failed++}}
  if(failed)toast("읽을 수 없는 사진 "+failed+"장은 건너뛰었어요.");
  if(!media.length)return;
  for(const m of media)await storeMediaBody(m);
  if(composeState){composeState.media.push(...media);renderComposeMedia();updateComposeSend()}
  else{
    /* v135: 홈에서는 바로 저장하지 않고 입력창 위에 첨부로 대기.
       글 입력 후 전송을 눌러야 사진+글이 함께 저장된다. */
    pendingMedia.push(...media);renderAttachBar();autoGrow();
    const input=$("#input");if(input&&document.activeElement!==input)input.focus({preventScroll:true});
  }
}

/* v214: 파일 첨부. 사진/영상과 같은 media 배열에 type:"file"로 들어가고,
   본문은 IndexedDB, 동기화는 레포 media/{id}.확장자, 백업 JSON에도
   dataUrl로 포함된다. 개당 25MB까지. */
const FILE_MAX_BYTES=25*1024*1024;
async function attachDocFiles(files){
  const list=[...files];if(!list.length)return;
  const media=[];let tooBig=0,failed=0;
  for(const f of list){
    if(f.size>FILE_MAX_BYTES){tooBig++;continue}
    const m={id:uid(),type:"file",mime:f.type||"application/octet-stream",name:f.name||"파일",size:f.size};
    const stored=await storeMediaBody(m,f).catch(()=>false);
    if(!stored){ /* IndexedDB 실패 시에도 첨부가 사라지지 않게 본문을 들고 있는다 */
      try{cacheMediaBlob(m,f);m.dataUrl=await blobToDataUrl(f)}catch{failed++;continue}
    }
    media.push(m);
  }
  if(tooBig)toast("25MB가 넘는 파일은 첨부할 수 없어요.");
  if(failed)toast("파일을 읽지 못했어요.");
  if(!media.length)return;
  if(composeState){composeState.media.push(...media);renderComposeMedia();updateComposeSend()}
  else{
    pendingMedia.push(...media);renderAttachBar();autoGrow();
    const input=$("#input");if(input&&document.activeElement!==input)input.focus({preventScroll:true});
  }
}

/* v215: 첨부 버튼 하나로 합침. 사진/영상은 기존 변환 경로, 그 외 파일은
   파일 카드 경로(25MB 제한)로 종류를 나눠 보낸다. */
async function attachUnified(files){
  const list=[...files];if(!list.length)return;
  const mediaExt=/\.(jpe?g|png|gif|webp|heic|heif|bmp|tiff?|mp4|mov|m4v|webm|avi|mkv)$/i;
  const isMedia=f=>/^(image|video)\//.test(f.type||"")||(!f.type&&mediaExt.test(f.name||""));
  const media=list.filter(isMedia),docs=list.filter(f=>!isMedia(f));
  if(media.length)await attachFiles(media);
  if(docs.length)await attachDocFiles(docs);
}

/* +로 쓰기: 전체 화면 작성 시트 (원본 스크린샷)
   X 원형 버튼 · '오늘 ∨' 날짜 알약 · 시간 알약 · 본문 · 하단 툴바(카메라/보관함/마이크/#) · 보내기 ↑ */
let composeState=null;
function composeDateLabel(d){
  const k=dateKey(d),today=dateKey(new Date()),yest=dateKey(Date.now()-864e5);
  if(k===today)return "오늘";
  if(k===yest)return "어제";
  return `${d.getMonth()+1}월 ${d.getDate()}일`;
}
/* v123: 편집 열 때 글과 태그 사이 큰 빈 줄/태그 사이 넓은 간격 정리.
   공백만 있는 줄까지 포함해 빈 줄 연속을 한 줄로 줄이고,
   마지막 태그 줄 앞의 빈 줄은 없애 글 바로 아래 붙인다. */
function normalizeComposeText(text){
  /* v125: nbsp/제로폭 공백만 있는 줄도 빈 줄로 보고 확실히 정리한다.
     빈 줄 연속은 최대 한 줄, 마지막 태그 줄 앞 빈 줄은 전부 없앤다. */
  let t=String(text||"").replace(/[\u2028\u2029\v\f]/g,"\n").replace(/\r\n?/g,"\n").replace(/\u00a0/g," ").replace(/[\u200b\ufeff]/g,"");
  let lines=t.split("\n").map(l=>l.replace(/[ \t]+$/,"").replace(/^[ \t]+(?=#)/,""));
  lines=lines.map(l=>/^\s*$/.test(l)?"":l);
  const out=[];
  for(const l of lines){
    if(l===""&&(out.length===0||out[out.length-1]===""))continue;
    out.push(l);
  }
  while(out.length&&out[out.length-1]==="")out.pop();
  /* 마지막 줄이 태그만 있는 줄이면 그 앞 빈 줄 제거 */
  if(out.length>1&&/^(#[^\s#]+[ \t]*)+$/.test(out[out.length-1].trim())){
    out[out.length-1]=out[out.length-1].trim().replace(/(#[^\s#]+)[ \t]+(?=#)/g,"$1 ");
    if(out[out.length-2]==="")out.splice(out.length-2,1);
  }
  /* v128: 태그만 있는 줄 앞 빈 줄은 위치와 무관하게 전부 제거 */
  for(let i=out.length-1;i>0;i--){
    if(out[i-1]===""&&/^(#[^\s#]+[ \t]*)+$/.test(out[i].trim()))out.splice(i-1,1);
  }
  t=out.join("\n");
  t=t.replace(/(#[^\s#]+)[ \t]{2,}(?=#)/g,"$1 ");
  return t.trim();
}
/* v125: 편집을 열면 본문을 맨 아래(사진 전체가 보이는 위치)까지 스크롤한다.
   키보드가 올라오며 본문 높이가 줄어드는 동안에도 아래에 붙여 두고,
   사용자가 직접 스크롤하면 그때부터는 건드리지 않는다. */
let composePinBottomUntil=0,composePinCancelled=false;
function pinComposeBodyToBottom(){
  composePinCancelled=false;
  composePinBottomUntil=Date.now()+3000;
  const body=$(".compose-body");
  if(body)body.scrollTop=body.scrollHeight;
  [80,200,450,800,1200,1800,2400,3000].forEach(ms=>setTimeout(()=>{
    if(composePinCancelled)return;
    const b=$(".compose-body");
    if(b)b.scrollTop=b.scrollHeight;
  },ms));
}
function cancelComposePin(){composePinCancelled=true;composePinBottomUntil=0}

/* v139: 작성/편집 시트 순서 글 → 사진 → 태그.
   태그는 본문 에디터에서 분리해 사진 아래 태그 줄(#composeTags)에 둔다.
   저장할 때는 본문 뒤에 태그를 붙여 기존 텍스트 형식(#태그)을 유지한다. */
function splitComposeText(text){
  const tags=extractTags(text||"");
  let body=String(text||"").replace(/#[^\s#]+/g,"");
  body=body.split("\n").map(l=>l.replace(/[ \t]{2,}/g," ").replace(/^[ \t]+/,"").replace(/[ \t]+$/,"")).join("\n");
  return {body:normalizeComposeText(body),tags};
}
function composeTagTokens(){
  const tagEl=$("#composeTags"),input=$("#composeInput");
  const fromArea=tagEl?editorText(tagEl).split(/\s+/).map(t=>t.replace(/^#+/,"")).filter(Boolean):[];
  const fromBody=input?extractTags(editorText(input)):[];
  return [...new Set([...fromArea,...fromBody])];
}
function composeFullText(){
  const input=$("#composeInput");
  const {body}=splitComposeText(input?editorText(input):"");
  const tags=composeTagTokens();
  const tagLine=tags.map(t=>"#"+t).join(" ");
  return body&&tagLine?body+"\n"+tagLine:(body||tagLine);
}
function syncComposeTagArea(){
  const tagEl=$("#composeTags");if(!tagEl)return;
  const has=!!editorText(tagEl).trim();
  tagEl.classList.toggle("has-tags",has);
  const row=$("#composeTagMoodRow");
  if(row){row.classList.toggle("has-tags",has);syncComposeTagMoodRow()}
}
function syncComposeTagMoodRow(){
  const row=$("#composeTagMoodRow");if(!row)return;
  const moodBox=$("#composeMood");
  const show=row.classList.contains("has-tags")||(moodBox&&!moodBox.classList.contains("hidden"));
  row.classList.toggle("show",!!show);
}
/* 본문에서 알약으로 변환된 태그를 사진 아래 태그 줄로 옮긴다 */
function relocateComposeTags(){
  const input=$("#composeInput"),tagEl=$("#composeTags");
  if(!input||!tagEl)return;
  const pills=[...input.querySelectorAll(".tag-pill")];
  if(pills.length){
    const existing=new Set(extractTags(editorText(tagEl)));
    pills.forEach(p=>{
      const next=p.nextSibling;
      if(next&&next.nodeType===3&&/^[\s\u00a0]$/.test(next.textContent))next.remove();
      if(existing.has(p.dataset.tag)){p.remove();return}
      existing.add(p.dataset.tag);
      tagEl.appendChild(p);
      tagEl.appendChild(document.createTextNode("\u00a0"));
    });
  }
  syncComposeTagArea();
}
function openCompose(opts={}){
  const base=opts.entry?new Date(opts.entry.createdAt):new Date();
  composeState={date:new Date(base),media:opts.entry?[...(opts.entry.media||[])]:[],editId:opts.entry?opts.entry.id:null,calCursor:new Date(base.getFullYear(),base.getMonth(),1),moods:opts.entry?entryMoodIds(opts.entry):[],isReply:!!(opts.entry?opts.entry.replyTo:replyTo)};
  let el=$("#composePage");
  if(!el){el=document.createElement("section");el.id="composePage";el.className="compose-page hidden";document.body.appendChild(el)}
  el.innerHTML=`
    <div class="compose-inner">
      <div class="compose-head">
        <button class="compose-x" id="composeClose" type="button" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        <div class="compose-pills">
          <button class="compose-pill" id="composeDatePill" type="button"><span id="composeDateText"></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg></button>
          <button class="compose-pill" id="composeTimePill" type="button"><span id="composeTimeText"></span></button>
        </div>
        ${opts.entry?`<button class="compose-x compose-del" id="composeDelete" type="button" aria-label="일기 삭제">${ICONS.trash}</button>`:'<span class="compose-head-spacer"></span>'}
      </div>
      <div class="compose-pop hidden" id="composePop"></div>
      <div class="compose-body">
        ${replyTo?`<div class="reply-quote compose-reply"><span class="compose-reply-label">답글 다는 중</span>${esc((isLocked(replyTo)?"잠긴 일기":(replyTo.text||"사진")).slice(0,80))}</div>`:""}
        <div id="composeInput" contenteditable="true" role="textbox" aria-multiline="true"></div>
        <div id="composeMedia" class="compose-media"></div>
        <div class="compose-tag-mood-row" id="composeTagMoodRow">
          <div id="composeTags" class="compose-tags" contenteditable="true" role="textbox" aria-label="태그"></div>
          <div id="composeMood" class="compose-mood hidden"></div>
        </div>
      </div>
      <div id="dictationBarCompose" class="record-bar dictation-bar-compose hidden"></div>
      <div class="compose-toolbar">
        <label class="tool-btn" id="composeCamera" for="cameraPicker" aria-label="사진 찍기">${ICONS.camera}</label>
        <label class="tool-btn" id="composeLibrary" for="filePicker" aria-label="사진·영상·파일 첨부">${ICONS.photo}</label>
        <button class="tool-btn" id="composeMic" type="button" aria-label="음성 입력">${ICONS.mic}</button>
        <button class="tool-btn" id="composeTag" type="button" aria-label="태그">${ICONS.tag}</button>
        ${moodEnabled()&&!composeState.isReply?`<button class="tool-btn compose-mood-btn" id="composeMoodBtn" type="button" aria-label="기분">${(moodDef(composeState.moods[0])||{}).emoji||"🙂"}</button>`:""}
        <span class="compose-tool-spacer"></span>
        <button class="compose-send" id="composeSend" type="button" aria-label="보내기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5m0 0-6 6m6-6 6 6"/></svg></button>
      </div>
    </div>`;
  el.classList.remove("hidden");
  document.body.classList.add("compose-open");
  syncComposeSheetToViewport();startComposeWatch();
  const input=$("#composeInput");
  const tagEl=$("#composeTags");
  const split=splitComposeText(opts.entry?normalizeComposeText(opts.entry.text||""):"");
  setEditor(input,split.body);
  /* v161: 답글에 원글 태그를 붙이지 않는다 */
  const initialTags=opts.entry?split.tags:[];
  tagEl.innerHTML=initialTags.map(t=>tagChipHTML(t,true)).join("\u00a0")+(initialTags.length?"\u00a0":"");
  syncComposeTagArea();
  /* v127: 에디터 DOM에 남은 빈 줄(<br> 연속/빈 div)을 실제로 제거한다.
     정규화된 텍스트와 DOM 텍스트가 다르면 다시 세팅해 태그가 글 바로 아래 붙게 한다. */
  {const want=normalizeComposeText(editorText(input));
   if(editorText(input).trim()!==want)setEditor(input,want);
   input.querySelectorAll("div,p").forEach(d=>{if(!d.textContent.trim()&&!d.querySelector(".tag-pill"))d.remove()});
   let brs=[...input.querySelectorAll("br")];
   brs.forEach((b,i)=>{const n=b.nextSibling;if(n&&n.tagName==="BR")b.remove()});}bindTagEditor(input,updateComposeSend);bindTagEditor(tagEl,updateComposeSend);bindComposeCaretScroll(input);
  /* 본문에서 #태그 뒤 엔터를 쳐도 태그 줄로 내려보낸다 */
  input.addEventListener("keydown",e=>{
    if(e.key!=="Enter"||e.isComposing)return;
    if(convertTagBeforeCaret(input,false)){e.preventDefault();relocateComposeTags();updateComposeSend()}
  });
  updateComposePills();renderComposeMedia();renderComposeMood();updateComposeSend();
  
  $("#composeClose").onclick=closeCompose;
  const delBtn=$("#composeDelete");
  if(delBtn)delBtn.onclick=()=>{
    const id=composeState&&composeState.editId;if(!id)return;
    confirmSheet("이 일기를 삭제할까요?",()=>{closeCompose();deleteEntry(id);toast("삭제했어요.")});
  };
  $("#composeDatePill").onclick=()=>toggleComposePop("date");
  $("#composeTimePill").onclick=()=>toggleComposePop("time");
  /* v146: 카메라/보관함은 label이라 탭 한 번에 선택창이 열린다(코드 .click() 없음).
     돌아오면 작성 입력창으로 포커스를 돌려 키보드를 다시 올린다. */
  $("#composeCamera").addEventListener("click",()=>{pickerReturnFocus="#composeInput"});
  $("#composeLibrary").addEventListener("click",()=>{pickerReturnFocus="#composeInput"});
  /* v136: # 버튼 = 기존 태그 선택 바 토글 (직접 입력도 바 안에 있음) */
  {let tagHandledAt=0;
   $("#composeTag").addEventListener("pointerdown",e=>{
     e.preventDefault();tagHandledAt=Date.now();
     toggleTagPicker(tagEl,$(".compose-toolbar"),updateComposeSend);
   });
   $("#composeTag").onclick=e=>{if(Date.now()-tagHandledAt<700)e.preventDefault()};}
  {const moodBtn=$("#composeMoodBtn");
   if(moodBtn){let moodHandledAt=0;
     moodBtn.addEventListener("pointerdown",e=>{
       e.preventDefault();moodHandledAt=Date.now();
       openMoodSheet(composeState.moods,ids=>{if(composeState){composeState.moods=ids;renderComposeMood();updateComposeSend()}});
     });
     moodBtn.onclick=e=>{if(Date.now()-moodHandledAt<700)e.preventDefault()};
   }}
  bindDictationButton($("#composeMic"),input,updateComposeSend);
  $("#composeSend").onclick=submitCompose;
  const cbody=$(".compose-body");
  if(cbody){cbody.ontouchmove=cancelComposePin;cbody.onwheel=cancelComposePin;
    /* v128: 에디터 최소높이 제거 대신 본문 빈 곳 클릭 시 입력 포커스 */
    cbody.addEventListener("click",e=>{
      if(e.target.closest("#composeInput,#composeTags,#composeMood,.compose-media,button,a"))return;
      input.focus();
      try{const r=document.createRange();r.selectNodeContents(input);r.collapse(false);
        const sel=getSelection();sel.removeAllRanges();sel.addRange(r)}catch(err){}
    });}
  setTimeout(()=>{input.focus();
    /* 커서를 글 맨 뒤로 — 열자마자 입력해도 위치가 튀지 않게 */
    try{const r=document.createRange();r.selectNodeContents(input);r.collapse(false);
      const sel=getSelection();sel.removeAllRanges();sel.addRange(r)}catch(e){}
    pinComposeBodyToBottom();
  },60);
  pinComposeBodyToBottom();
}
function closeCompose(){
  stopDictation();
  closeTagPicker();
  closeComposePop();
  composeState=null;
  const page=$("#composePage");
  if(page){page.classList.add("hidden");page.style.top="";page.style.left="";page.style.width="";page.style.height=""}
  document.body.classList.remove("compose-open");
  if(replyTo){replyTo=null;renderReplyBar()}
}
function renderComposeMood(){
  const box=$("#composeMood");if(!box||!composeState)return;
  const moods=(moodEnabled()&&!composeState.isReply)?normalizeMoodIds(composeState.moods).map(moodDef):[];
  box.classList.toggle("hidden",!moods.length);
  syncComposeTagMoodRow();
  box.innerHTML=moods.map(m=>`<span class="pending-tag pending-mood" style="--tag-bg:${m.bg};--tag-fg:${m.fg}">${m.emoji}${m.label}<button type="button" data-compose-mood-del="${m.id}" aria-label="${m.label} 기분 빼기">✕</button></span>`).join("");
  box.querySelectorAll("[data-compose-mood-del]").forEach(del=>{
    del.addEventListener("pointerdown",e=>{e.preventDefault();composeState.moods=composeState.moods.filter(id=>id!==del.dataset.composeMoodDel);renderComposeMood();updateComposeSend()});
  });
  const btn=$("#composeMoodBtn");
  if(btn)btn.textContent=(moodDef(composeState.moods[0])||{}).emoji||"🙂";
}
function updateComposePills(){
  if(!composeState)return;
  $("#composeDateText").textContent=composeDateLabel(composeState.date);
  $("#composeTimeText").textContent=fmtTime(composeState.date);
}
function updateComposeSend(){
  const btn=$("#composeSend");if(!btn||!composeState)return;
  relocateComposeTags();
  const tagEl=$("#composeTags");
  const has=!!(editorText($("#composeInput")).trim()||(tagEl&&editorText(tagEl).trim())||composeState.media.length||composeState.moods.length);
  btn.classList.toggle("ready",has);
}
function renderComposeMedia(){
  const box=$("#composeMedia");if(!box||!composeState)return;
  /* v127: 사진 유무를 클래스로 명시해 에디터 최소높이(빈 공간)를 확실히 끈다 */
  const cb=box.closest(".compose-body");if(cb)cb.classList.toggle("has-media",composeState.media.length>0);
  const sortable=composeState.media.length>1;
  box.innerHTML=composeState.media.map((m,i)=>{
    const src=mediaSrc(m);
    const inner=m.type==="file"?`<span class="compose-file">${ICONS.file}<small>${esc(m.name||"파일")}</small><small class="compose-file-size">${m.size?fmtBytes(m.size):""}</small></span>`:m.type==="audio"?`<span class="compose-file">${ICONS.mic}<small>${fmtDur(m.duration)}</small></span>`:m.type==="video"?(m.poster?`<img src="${m.poster}" alt="동영상 미리보기" draggable="false"><span class="play-badge">▶</span>`:`<video src="${src}#t=0.1" muted playsinline preload="metadata"></video><span class="play-badge">▶</span>`):`<img src="${src}" alt="첨부 사진" draggable="false">`;
    return `<div class="compose-thumb${sortable?" sortable":""}" data-media-index="${i}" ${sortable?`tabindex="0" role="button" aria-label="${i+1}번째 첨부, 끌어당겨 순서 바꾸기" title="끌어당겨 순서 바꾸기"`:""}>${inner}${sortable?`<span class="thumb-order">${i+1}</span>`:""}<button class="thumb-del" data-del-media="${i}" type="button" aria-label="첨부 삭제">✕</button></div>`;
  }).join("");
  box.querySelectorAll("[data-del-media]").forEach(b=>{
    b.addEventListener("pointerdown",e=>e.stopPropagation());
    b.onclick=()=>{
      const m=composeState.media[Number(b.dataset.delMedia)];if(!m)return;
      confirmSheet("이 첨부를 삭제할까요?",()=>{const i=composeState.media.indexOf(m);if(i>=0)composeState.media.splice(i,1);renderComposeMedia();updateComposeSend()});
    };
  });
  if(sortable)bindComposeMediaDrag(box);
}
/* 입력창 첨부 순서 바꾸기: 마우스는 바로 끌고, 터치는 잠깐 눌렀다 끌기 */
function bindComposeMediaDrag(box){
  box.querySelectorAll(".compose-thumb").forEach(thumb=>{
    thumb.addEventListener("keydown",e=>{
      if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;
      e.preventDefault();
      const from=Number(thumb.dataset.mediaIndex);
      const to=from+(e.key==="ArrowLeft"?-1:1);
      if(to<0||to>=composeState.media.length)return;
      const[moved]=composeState.media.splice(from,1);
      composeState.media.splice(to,0,moved);
      renderComposeMedia();updateComposeSend();
      box.querySelector(`[data-media-index="${to}"]`)?.focus();
    });
    thumb.addEventListener("pointerdown",e=>{
      if(e.button!==undefined&&e.button!==0)return;
      if(e.target.closest(".thumb-del"))return;
      const pointerId=e.pointerId,startX=e.clientX,startY=e.clientY;
      const rect=thumb.getBoundingClientRect();
      const offsetX=startX-rect.left,offsetY=startY-rect.top;
      let active=false,clone=null,lastX=startX,lastY=startY,holdTimer=null,scrollTimer=null;
      const body=box.closest(".compose-body");
      const moveClone=()=>{
        if(!clone)return;
        clone.style.left=`${lastX-offsetX}px`;
        clone.style.top=`${lastY-offsetY}px`;
      };
      const reorderAtPoint=()=>{
        const others=[...box.querySelectorAll(".compose-thumb:not(.drag-source)")];
        if(!others.length)return;
        /* 포인터와 가장 가까운 썸네일 앞/뒤로 자리 이동 */
        let best=null,bestDist=Infinity;
        for(const el of others){
          const r=el.getBoundingClientRect();
          const dx=lastX-(r.left+r.width/2),dy=lastY-(r.top+r.height/2);
          const dist=dx*dx+dy*dy;
          if(dist<bestDist){bestDist=dist;best={el,r}}
        }
        if(!best)return;
        const before=lastY<best.r.top+best.r.height/2&&(lastY<best.r.top||lastX<best.r.left+best.r.width/2);
        const ref=before?best.el:best.el.nextSibling;
        if(ref!==thumb&&thumb.nextSibling!==ref)box.insertBefore(thumb,ref);
      };
      const autoScroll=()=>{
        if(!active||!body)return;
        const r=body.getBoundingClientRect(),edge=56;
        let dy=0;
        if(lastY<r.top+edge)dy=-10;
        else if(lastY>r.bottom-edge)dy=10;
        if(dy){body.scrollTop+=dy;reorderAtPoint()}
      };
      const activate=()=>{
        if(active)return;
        active=true;
        thumb.classList.add("drag-source");
        clone=thumb.cloneNode(true);
        clone.classList.remove("drag-source");
        clone.classList.add("drag-clone");
        clone.querySelector(".thumb-del")?.remove();
        clone.style.width=`${rect.width}px`;
        clone.style.height=`${rect.height}px`;
        document.body.appendChild(clone);
        document.body.classList.add("media-dragging");
        moveClone();
        scrollTimer=setInterval(autoScroll,30);
      };
      const cleanup=commit=>{
        clearTimeout(holdTimer);clearInterval(scrollTimer);
        thumb.removeEventListener("pointermove",onMove);
        thumb.removeEventListener("pointerup",onUp);
        thumb.removeEventListener("pointercancel",onCancel);
        document.removeEventListener("keydown",onKey);
        clone?.remove();
        document.body.classList.remove("media-dragging");
        if(active&&commit){
          const order=[...box.querySelectorAll(".compose-thumb")].map(el=>composeState.media[Number(el.dataset.mediaIndex)]);
          if(order.length===composeState.media.length)composeState.media=order;
        }
        if(active){renderComposeMedia();updateComposeSend()}
      };
      const onMove=ev=>{
        if(ev.pointerId!==pointerId)return;
        lastX=ev.clientX;lastY=ev.clientY;
        if(!active){
          const dist=Math.hypot(lastX-startX,lastY-startY);
          if(ev.pointerType==="mouse"&&dist>6)activate();
          else if(dist>14){clearTimeout(holdTimer);cleanup(false);return}
          else return;
        }
        ev.preventDefault();
        moveClone();reorderAtPoint();
      };
      const onUp=ev=>{if(ev.pointerId===pointerId)cleanup(true)};
      const onCancel=ev=>{if(ev.pointerId===pointerId)cleanup(false)};
      const onKey=ev=>{if(ev.key==="Escape")cleanup(false)};
      try{thumb.setPointerCapture(pointerId)}catch{}
      thumb.addEventListener("pointermove",onMove);
      thumb.addEventListener("pointerup",onUp);
      thumb.addEventListener("pointercancel",onCancel);
      document.addEventListener("keydown",onKey);
      if(e.pointerType!=="mouse")holdTimer=setTimeout(activate,220);
    });
  });
}
function submitCompose(){
  if(!composeState)return;
  const text=composeFullText();
  if(!text&&!composeState.media.length&&!composeState.moods.length)return;
  stopDictation();
  const createdAt=composeState.date.toISOString();
  if(composeState.editId){
    const e=entryById(composeState.editId);
    if(e){e.text=text;e.media=composeState.media;e.tags=extractTags(text);if(!e.replyTo){e.moods=normalizeMoodIds(composeState.moods);delete e.mood}e.createdAt=createdAt;e.updatedAt=new Date().toISOString()}
    markDirty();renderHome(false);toast("수정했어요.");
  }else{
    addEntry(text,composeState.media,{createdAt,moods:composeState.moods});
  }
  closeComposePop();
  composeState=null;
  const page=$("#composePage");
  if(page){page.classList.add("hidden");page.style.top="";page.style.left="";page.style.width="";page.style.height=""}
  document.body.classList.remove("compose-open");
}
function closeComposePop(){
  $("#composePop")?.classList.add("hidden");
}
function toggleComposePop(kind){
  const pop=$("#composePop");if(!pop||!composeState)return;
  if(!pop.classList.contains("hidden")&&pop.dataset.kind===kind){closeComposePop();return}
  pop.dataset.kind=kind;
  pop.classList.remove("hidden");
  if(kind==="date")renderComposeCalendar(pop);else renderComposeTimeWheel(pop);
}
function renderComposeCalendar(pop){
  const cur=composeState.calCursor,y=cur.getFullYear(),m=cur.getMonth();
  const first=new Date(y,m,1),startOffset=(first.getDay()-settings().weekStart+7)%7;
  const daysInMonth=new Date(y,m+1,0).getDate();
  const weekNames=[...Array(7)].map((_,i)=>DAYS[(settings().weekStart+i)%7]);
  const selKey=dateKey(composeState.date),todayKey=dateKey(new Date());
  let cells="";
  for(let i=0;i<startOffset;i++)cells+=`<span class="pop-day dim"></span>`;
  for(let d=1;d<=daysInMonth;d++){
    const k=`${y}-${pad(m+1)}-${pad(d)}`;
    const cls=["pop-day",k===selKey?"selected":"",k>todayKey?"future":""].join(" ");
    cells+=`<button class="${cls}" data-pop-day="${k}" type="button" ${k>todayKey?"disabled":""}>${d}</button>`;
  }
  pop.innerHTML=`<div class="pop-cal">
    <div class="pop-cal-head"><span class="pop-cal-title">${y}년 ${m+1}월</span>
      <span class="pop-cal-nav"><button id="popCalPrev" type="button" aria-label="이전 달">‹</button><button id="popCalNext" type="button" aria-label="다음 달" ${y===new Date().getFullYear()&&m===new Date().getMonth()?'class="dim"':""}>›</button></span></div>
    <div class="pop-week">${weekNames.map(w=>`<span>${w}</span>`).join("")}</div>
    <div class="pop-grid">${cells}</div></div>`;
  $("#popCalPrev").onclick=()=>{composeState.calCursor=new Date(y,m-1,1);renderComposeCalendar(pop)};
  $("#popCalNext").onclick=()=>{composeState.calCursor=new Date(y,m+1,1);renderComposeCalendar(pop)};
  pop.querySelectorAll("[data-pop-day]").forEach(b=>b.onclick=()=>{
    const[yy,mm,dd]=b.dataset.popDay.split("-").map(Number);
    composeState.date.setFullYear(yy,mm-1,dd);
    updateComposePills();closeComposePop();
  });
}
function renderComposeTimeWheel(pop){
  const d=composeState.date;
  const ampm=d.getHours()<12?0:1,h12=d.getHours()%12||12,min=d.getMinutes();
  const col=(name,items,sel)=>`<div class="wheel-col" data-wheel="${name}">${items.map((v,i)=>`<button class="wheel-item${i===sel?" sel":""}" data-wheel-val="${i}" type="button">${v}</button>`).join("")}</div>`;
  pop.innerHTML=`<div class="pop-wheel"><div class="wheel-band"></div>
    ${col("ampm",["오전","오후"],ampm)}
    ${col("hour",[...Array(12)].map((_,i)=>String(i+1)),h12-1)}
    ${col("min",[...Array(60)].map((_,i)=>pad(i)),min)}
  </div>`;
  pop.querySelectorAll(".wheel-col").forEach(colEl=>{
    const itemH=40,selIdx=Number(colEl.querySelector(".wheel-item.sel")?.dataset.wheelVal||0);
    requestAnimationFrame(()=>{colEl.scrollTop=selIdx*itemH});
    let timer;
    colEl.addEventListener("scroll",()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>{
        const idx=Math.max(0,Math.min(colEl.children.length-1,Math.round(colEl.scrollTop/itemH)));
        applyWheelValue(colEl.dataset.wheel,idx);
        colEl.querySelectorAll(".wheel-item").forEach((it,i)=>it.classList.toggle("sel",i===idx));
      },90);
    },{passive:true});
    colEl.querySelectorAll(".wheel-item").forEach(it=>it.onclick=()=>{
      colEl.scrollTo({top:Number(it.dataset.wheelVal)*itemH,behavior:"smooth"});
    });
  });
}
function applyWheelValue(name,idx){
  if(!composeState)return;
  const d=composeState.date;
  if(name==="ampm"){const h=d.getHours()%12;d.setHours(idx===1?h+12:h)}
  else if(name==="hour"){const pm=d.getHours()>=12;d.setHours((idx+1)%12+(pm?12:0))}
  else if(name==="min"){d.setMinutes(idx)}
  d.setSeconds(0,0);
  updateComposePills();
}
/* 음성 입력(음성인식): Web Speech, ko-KR, 중간 결과까지 실시간 반영.
   v208: 듣는 중 바에 취소/완료. 완료는 받아쓴 글을 그대로 두고 멈추고,
   취소는 시작 전 원래 글로 되돌린 뒤 늦게 오는 인식 결과를 버린다.
   마이크를 다시 눌러도 완료와 같다. (음성인식에는 일시정지가 없어
   녹음 바와 달리 일시정지 버튼은 없다.) */
let recognition=null;
let dictationDiscard=null;
let dictationFinish=null;
/* v216: 탭 누수 차단을 시간(700ms) 방식에서 탭 정체성 방식으로 바꿨다.
   v215의 시간 차단은 완료 직후 일부러 마이크를 다시 눌러도 그 탭을
   삼켜버렸고, 삼킨 탭의 뒤 click까지 lastTouchRun 가드에 막혀
   "한 번 하고 나면 다시 안 되는" 것처럼 보였다. 이제는 마이크
   버튼에서 시작된 터치(touchstart/pointerdown가 이 버튼에서 온 탭)만
   실행하고, 저장 탭처럼 다른 버튼에서 시작돼 이 버튼으로 새어 온
   touchend/click만 버린다. 의도적인 다음 탭은 즉시 허용된다. */
/* 저장 등으로 받아쓰기를 끝낼 때: 늦게 오는 인식 결과를 버리고 종료.
   v208 취소와 달리 입력 내용을 되돌리지는 않는다(저장한 글이 기준). */
function stopDictation(){
  if(dictationDiscard){dictationDiscard();return}
  if(recognition){
    const r=recognition;recognition=null;dictationFinish=null;
    r.onresult=r.onerror=r.onend=null;
    try{r.abort()}catch{try{r.stop()}catch{}}
  }
}
function startDictation(target,btn,onDone){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){toast("이 브라우저는 음성 입력을 지원하지 않아요.");if(btn)btn.classList.add("off");return}
  if(recognition&&dictationFinish){/* 듣는 중 마이크를 다시 누르면 완료와 같다 */
    dictationFinish();
    return;
  }
  if(recognition){/* v216: 종료됐는데 남은 옛 인식 객체면 버리고 새로 시작한다.
     전에는 이 경우 stop만 하고 돌아가서, 이후 탭이 영영 시작되지 않았다. */
    const stale=recognition;recognition=null;
    stale.onresult=stale.onerror=stale.onend=null;
    try{stale.abort()}catch{}
  }
  const wasFocused=document.activeElement===target;
  const cur=target.isContentEditable?editorText(target):target.value;const base=cur?cur.replace(/\s+$/,"")+" ":"";
  let finalText="",cancelled=false,finished=false,suppressFocus=false;
  let userEnded=false,rec=null;
  /* v214: 세션 번호로 옛 세션의 늦은 이벤트를 버린다. 완료/취소/저장
     뒤에는 세션을 즉시 무효화해서, 늦게 도착한 인식 결과가 입력창을
     다시 채우거나 자동 재시작이 다시 켜지는 일이 없게 한다.
     (v213까지는 완료 후에도 onresult가 살아 있어, 저장해 비운
     입력창에 글이 다시 뜨는 경우가 있었다.) */
  let sessionSeq=0,activeSession=0;
  const bar=target.id==="composeInput"?$("#dictationBarCompose"):$("#dictationBar");
  const hideBar=()=>{if(bar){bar.classList.add("hidden");bar.innerHTML=""}queueKbSync()};
  if(btn)btn.classList.add("listening");
  /* v215: 종료는 이 한 곳에서만. 세대 번호 증가 + 핸들러 해제 +
     abort까지 확실히 한다. 전에는 완료만 stop()을 써서
     (취소는 abort) iOS 세션이 늦게까지 살아 있었고, 저장 탭이 같은
     자리의 마이크 버튼으로 새는 경로와 겹쳐 다시 켜졌다. 받아쓴 글은
     이미 입력창에 들어가 있어 abort해도 사라지지 않는다. */
  const teardown=()=>{
    if(finished)return;finished=true;userEnded=true;cancelled=true;
    sessionSeq++;activeSession=0;
    const r=rec;rec=null;
    if(r){
      r.onresult=r.onerror=r.onend=null;
      try{r.abort()}catch{try{r.stop()}catch{}}
    }
    hideBar();if(btn)btn.classList.remove("listening");
    recognition=null; /* v216: 옛 세션 객체가 남아 다음 시작을 막지 않게 */
    if(dictationDiscard===discard)dictationDiscard=null;
    if(dictationFinish===finish)dictationFinish=null;
    if(!suppressFocus&&wasFocused&&document.activeElement!==target){try{target.focus({preventScroll:true})}catch{}}
    if(onDone)onDone();
  };
  const finish=()=>{teardown()}; /* 완료: 받아쓴 글 그대로 두고 즉시 종료 */
  const discard=()=>{ /* 저장/닫기: 입력 내용은 건드리지 않고 늦은 결과만 버린다 */
    suppressFocus=true;teardown();
  };
  dictationDiscard=discard;dictationFinish=finish;
  if(bar){
    bar.classList.remove("hidden");
    bar.innerHTML=`<span class="record-dot"></span><span class="record-label">듣는 중</span><button type="button" id="dictationCancel">취소</button><button type="button" id="dictationStop" class="record-stop">완료</button>`;
    bindOneTapButton($("#dictationStop",bar),finish);
    bindOneTapButton($("#dictationCancel",bar),()=>{
      if(target.isContentEditable)setEditor(target,cur);else target.value=cur;
      teardown();
      toast("음성 입력을 취소했어요.");
    });
    queueKbSync();
  }
  /* v218: 자동 재시작을 없앴다. v213부터 인식이 끊길 때마다 새
     세션을 만들어 이어서 받아썼는데, iOS가 새 세션마다 마이크
     권한 팝업을 다시 띄워서 한 번 허용해도 계속 떴다. 이제는
     한 번 시작하면 한 세션으로만 듣고(continuous 유지), 세션이
     스스로 끝나면 듣는 중 바를 정리하고 조용히 멈춘다.
     받아쓴 글은 입력창에 그대로 남는다. 다시 들으려면 마이크를
     다시 누르면 된다. */
  const launch=()=>{
    if(finished||userEnded||cancelled)return;
    const mySession=++sessionSeq;activeSession=mySession;
    const alive=()=>mySession===activeSession&&!finished&&!userEnded&&!cancelled;
    rec=new SR();recognition=rec;
    rec.lang="ko-KR";rec.interimResults=true;rec.continuous=true;
    rec.onresult=e=>{
      if(!alive())return;
      let interim="";
      for(let i=e.resultIndex;i<e.results.length;i++){
        const r=e.results[i];
        if(r.isFinal)finalText+=r[0].transcript;else interim+=r[0].transcript;
      }
      if(target.isContentEditable)setEditor(target,base+finalText+interim);else target.value=base+finalText+interim;
      if(onDone)onDone();
    };
    rec.onerror=e=>{
      if(!alive())return;
      if(e.error==="not-allowed"){
        toast("마이크 권한을 허용해 주세요.");teardown();
      }else if(e.error==="audio-capture"){
        toast("마이크를 사용할 수 없어요.");teardown();
      }
      /* 그 외 오류(no-speech/network 등)는 뒤이어 오는 onend에서
         바를 정리하고 조용히 멈춘다. 새 세션은 만들지 않는다. */
    };
    rec.onend=()=>{
      if(!alive())return;
      teardown(); /* 끊기면 조용히 멈춤. 받아쓴 글은 그대로 남는다 */
    };
    try{rec.start()}catch{
      if(!alive())return;
      teardown();
    }
  };
  launch();
}

/* v213: 실행 시점을 touchend로 옮겼다. v210의 pointerdown 실행은
   iOS에서 받아쓰기가 아예 안 켜졌고, v211의 click 실행은 키보드가
   닫히며 버튼이 밀려 첫 탭 click이 씹혔다(두 번 탭). touchend는
   click과 같은 사용자 제스처라 SpeechRecognition 시작 조건을
   만족할 가능성이 높고, 위치가 밀리기 전에 실행된다.
   touchend에서 preventDefault로 뒤 click과 포커스 이동을 막고,
   혹시 click이 따라와도 시간 가드로 삼킨다. 마우스/키보드는
   click 그대로. 실기기 확인은 혜린 확인이 필요하다. */
function bindDictationButton(btn,target,onDone){
  if(!btn)return;
  let lastTouchRun=0;
  const ownTouches=new Set(); /* 이 버튼에서 시작된 터치 id */
  let ownPointerAt=0; /* 이 버튼에서 pointerdown이 온 시각 */
  btn.addEventListener("touchstart",e=>{
    for(const t of e.changedTouches)ownTouches.add(t.identifier);
  },{passive:true});
  btn.addEventListener("pointerdown",e=>{
    ownPointerAt=Date.now();
    if(e.pointerType==="mouse")e.preventDefault();
  });
  btn.addEventListener("touchend",e=>{
    e.preventDefault();
    /* 저장/완료 탭처럼 다른 곳에서 시작돼 새어 온 touchend는 버린다.
       이 버튼에서 시작한 의도적인 탭은 종료 직후여도 바로 실행한다. */
    let own=false;
    for(const t of e.changedTouches){if(ownTouches.delete(t.identifier))own=true}
    if(!own)return;
    lastTouchRun=Date.now();
    startDictation(target,btn,onDone);
  },{passive:false});
  btn.addEventListener("touchcancel",e=>{
    for(const t of e.changedTouches)ownTouches.delete(t.identifier);
  },{passive:true});
  btn.onclick=e=>{
    if(Date.now()-lastTouchRun<700)return; /* touchend 실행 뒤 click 중복 */
    if(e.detail>0&&Date.now()-ownPointerAt>1000)return; /* 다른 버튼 탭 누수 */
    startDictation(target,btn,onDone);
  };
}

/* 시트 (하단/중앙) */
function openSheet(html,{center=false}={}){
  const wrap=$("#sheet"),body=$("#sheetBody");
  body.className="sheet"+(center?" center":"");
  body.innerHTML=html;
  wrap.classList.remove("hidden");
  // 바깥 클릭은 click에서만 닫는다. pointerdown에서 닫으면 뒤에 있던
  // 설정 항목이 뒤이어 오는 click을 받아 그 팝업이 열려버린다.
  wrap.onclick=e=>{if(e.target===wrap)closeSheet()};
  return body;
}
function closeSheet(){
  const wrap=$("#sheet");if(!wrap)return;
  wrap.classList.add("hidden");
  $("#sheetBody").innerHTML="";
}
function confirmSheet(message,onConfirm,{confirmText="삭제",danger=true,onCancel=null}={}){
  const body=openSheet(`
    <h2 class="confirm-msg">${esc(message)}</h2>
    <div class="confirm-actions">
      <button class="ghost-btn" id="confirmNo" type="button">취소</button>
      <button class="primary-btn${danger?" danger-btn":""}" id="confirmYes" type="button">${esc(confirmText)}</button>
    </div>`,{center:true});
  body.classList.add("confirm-sheet");
  $("#confirmNo",body).onclick=()=>{if(onCancel)onCancel();else closeSheet()};
  $("#confirmYes",body).onclick=()=>{closeSheet();onConfirm()};
}
function deleteEntry(id,silent=false){
  const idx=data.entries.findIndex(e=>e.id===id);
  if(idx<0)return;
  data.entries.splice(idx,1);
  data.deleted[id]=new Date().toISOString();
  if(replyTo&&replyTo.id===id){replyTo=null;renderReplyBar()}
  if(editingId===id)editingId=null;
  selected.delete(id);
  if(!silent){markDirty();renderHome(false);refreshOpenPages()}
}

/* 말풍선 길게 누르기 메뉴: 반투명 둥근 카드, 아이콘+라벨 세로 목록 */
const CTX_ICONS={
  copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" transform="translate(2 2)"/></svg>',
  image:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 3.5 3.5L16 13l4 4"/></svg>',
  select:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.5 2.5 2.5 4.5-5.5"/></svg>',
  share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4m0 0L8 8m4-4 4 4"/><path d="M5 13v6a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6"/></svg>',
  unlock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 7.9-.9"/></svg>'
};
function closeContextMenu(){const el=document.getElementById("ctxMenu");if(el)el.remove()}
async function copyEntryText(e){
  const text=isLocked(e)?"":(e.text||"");
  if(!text){toast(isLocked(e)?"잠긴 일기는 복사할 수 없어요.":"복사할 글이 없어요.");return}
  try{
    await navigator.clipboard.writeText(text);
    toast("복사했어요.");
  }catch{
    const ta=document.createElement("textarea");
    ta.value=text;ta.style.position="fixed";ta.style.opacity="0";
    document.body.appendChild(ta);ta.select();
    let ok=false;try{ok=document.execCommand("copy")}catch{}
    ta.remove();
    toast(ok?"복사했어요.":"복사에 실패했어요.");
  }
}
/* v221: 공유 — Web Share API로 글 텍스트, 가능하면 첨부 파일까지.
   지원하지 않으면 복사 폴백. 잠긴 글은 공유할 수 없다. */
async function shareEntry(e){
  if(isLocked(e)){toast("잠긴 일기는 공유할 수 없어요.");return}
  const text=(e.text||"").trim();
  const fallback=async()=>{
    if(!text){toast("공유할 글이 없어요.");return}
    try{await navigator.clipboard.writeText(text);toast("공유를 지원하지 않아 글을 복사했어요.")}
    catch{toast("공유에 실패했어요.")}
  };
  if(!navigator.share){await fallback();return}
  /* 첨부 파일 준비: 본문이 있는 미디어만 File로 변환 */
  let files=[];
  try{
    for(const m of (e.media||[])){
      let src=mediaSrc(m);
      if(!src)src=await hydrateMedia(m).catch(()=>"");
      if(!src)continue;
      const blob=await (await fetch(src)).blob();
      const name=m.name||`moment-${m.id}.${mediaExt(m)}`;
      files.push(new File([blob],name,{type:m.mime||blob.type||"application/octet-stream"}));
    }
  }catch{files=[]}
  try{
    if(files.length&&navigator.canShare&&navigator.canShare({files})){
      await navigator.share(text?{text,files}:{files});
    }else if(text){
      await navigator.share({text});
    }else if(files.length){
      await navigator.share({files});
    }else{
      toast("공유할 내용이 없어요.");
    }
  }catch(err){
    if(err&&err.name==="AbortError")return; /* 사용자가 취소 */
    await fallback();
  }
}
function openContextMenu(id,anchor){
  const e=entryById(id);if(!e)return;
  window.getSelection()?.removeAllRanges();
  closeContextMenu();
  const wrap=document.createElement("div");
  wrap.className="ctx-backdrop";wrap.id="ctxMenu";
  wrap.innerHTML=`<div class="ctx-card" role="menu">
    <button type="button" data-act="reply">${ICONS.reply}<span>답글 달기</span></button>
    <button type="button" data-act="edit">${ICONS.edit}<span>편집</span></button>
    <button type="button" data-act="copy">${CTX_ICONS.copy}<span>복사</span></button>
    <button type="button" data-act="share">${CTX_ICONS.share}<span>공유</span></button>
    <button type="button" data-act="secret">${e.secret?CTX_ICONS.unlock:ICONS.lock}<span>${e.secret?"잠금 해제":"잠그기"}</span></button>
    <button type="button" data-act="select">${CTX_ICONS.select}<span>선택</span></button>
    <div class="ctx-sep" aria-hidden="true"></div>
    <button type="button" data-act="delete" class="danger">${ICONS.trash}<span>삭제</span></button>
  </div>`;
  document.body.appendChild(wrap);
  const card=wrap.querySelector(".ctx-card");
  if(anchor&&card){
    const r=anchor.getBoundingClientRect(),cw=card.offsetWidth,ch=card.offsetHeight;
    const vw=window.visualViewport?.width||window.innerWidth,vh=window.visualViewport?.height||window.innerHeight;
    const left=Math.max(10,Math.min(r.left,vw-cw-10));
    let top=r.bottom+8;
    if(top+ch>vh-12)top=Math.max(10,Math.min(r.top-ch-8,vh-ch-10));
    card.style.left=left+"px";card.style.top=top+"px";
  }
  // 시트와 같은 이유로 click에서만 닫아 뒤 요소로 클릭이 새지 않게 한다.
  wrap.addEventListener("click",ev=>{if(ev.target===wrap)closeContextMenu()});
  wrap.querySelectorAll("[data-act]").forEach(b=>b.onclick=async()=>{
    const act=b.dataset.act;
    closeContextMenu();
    if(act==="reply"){
      replyTo=e;
      closePages();
      if(settings().writeMode==="fab")openCompose();
      else{
        renderReplyBar();
        /* v151: 원글 태그는 입력창에 붙이지 않는다. 저장할 때 글 밑에 자동 */
        const t=$("#input");
        t.focus();autoGrow();
      }
    }else if(act==="copy"){
      copyEntryText(e);
    }else if(act==="share"){
      shareEntry(e);
    }else if(act==="edit"){
      if(!(await ensureUnlocked(e)))return;
      closePages();
      editingId=null;
      openCompose({entry:e});
        }else if(act==="secret"){
      if(e.secret){
        if(!(await confirmPinAlways()))return;
        e.secret=false;sessionRevealed.delete(e.id);
        e.updatedAt=new Date().toISOString();
        markDirty();renderHome(false);refreshOpenPages();
        animateEntry(e.id,"unlock");
        toast("잠금을 풀었어요.");
      }else{
        e.secret=true;sessionRevealed.delete(e.id);
        e.updatedAt=new Date().toISOString();
        markDirty();renderHome(false);refreshOpenPages();
        animateEntry(e.id,"lock");
        toast("잠갔어요.");
      }
    }else if(act==="select"){
      selecting=true;selected=new Set([id]);
      syncSelectChecks();renderSelectBar();
    }else if(act==="delete"){
      if(isLocked(e)){toast("잠긴 일기는 삭제할 수 없어요. 먼저 잠금을 풀어 주세요.");return}
      confirmSheet("이 일기를 삭제할까요?",()=>{deleteEntry(id);toast("삭제했어요.")});
    }
  });
}

/* 일기를 말풍선 이미지로 저장 (캔버스) */
function wrapCanvasText(ctx,text,maxWidth){
  const lines=[];
  String(text).split("\n").forEach(par=>{
    if(!par){lines.push("");return}
    let line="";
    for(const ch of par){
      if(ctx.measureText(line+ch).width>maxWidth&&line){lines.push(line);line=ch}
      else line+=ch;
    }
    lines.push(line);
  });
  return lines;
}
function roundRectPath(ctx,x,y,w,h,r){
  r=Math.min(r,w/2,h/2);
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}
function loadImageEl(src){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.onload=()=>resolve(img);img.onerror=reject;img.src=src;
  });
}
async function exportEntryImage(e){
  try{
    const W=640,pad=36,bubblePad=26,scale=2;
    const cs=getComputedStyle(document.documentElement);
    const cssVar=(n,f)=>{const v=cs.getPropertyValue(n).trim();return v||f};
    const bg=cssVar("--bg","#ececee"),bubble=cssVar("--bubble","#ffffff"),
          ink=cssVar("--ink","#1a1a1a"),muted=cssVar("--muted","#8b8b90");
    const fontSize=19,lineH=30;
    const meas=document.createElement("canvas").getContext("2d");
    meas.font=`${fontSize}px ${fontStack()}`;
    const textW=W-pad*2-bubblePad*2;
    const bodyText=isLocked(e)?"잠긴 일기":(e.text||"");
    const lines=bodyText?wrapCanvasText(meas,bodyText,textW):[];
    const tagLine=e.tags&&e.tags.length?e.tags.map(t=>"#"+t).join(" "):"";
    let img=null,imgH=0;
    const m=(e.media||[]).find(x=>x.type!=="video"&&mediaSrc(x));
    if(m&&!isLocked(e)){
      img=await loadImageEl(mediaSrc(m)).catch(()=>null);
      if(img)imgH=Math.min(440,Math.round(textW*img.height/img.width));
    }
    const dateLabel=`${fmtDayLabel(dateKey(e.createdAt)).replace("오늘 · ","").replace("어제 · ","")} ${fmtTime(e.createdAt)}`;
    const bubbleH=bubblePad+20+8+lines.length*lineH+(img?imgH+12:0)+(tagLine?26:0)+bubblePad-6;
    const H=pad+bubbleH+44+pad;
    const canvas=document.createElement("canvas");
    canvas.width=W*scale;canvas.height=H*scale;
    const ctx=canvas.getContext("2d");
    ctx.scale(scale,scale);
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    ctx.fillStyle=bubble;
    roundRectPath(ctx,pad,pad,W-pad*2,bubbleH,26);ctx.fill();
    let y=pad+bubblePad;
    ctx.fillStyle=muted;ctx.font=`13px ${fontStack()}`;ctx.textBaseline="top";
    ctx.fillText(dateLabel,pad+bubblePad,y);y+=28;
    ctx.fillStyle=ink;ctx.font=`${fontSize}px ${fontStack()}`;
    lines.forEach(line=>{ctx.fillText(line,pad+bubblePad,y);y+=lineH});
    if(img){
      y+=6;
      ctx.save();
      roundRectPath(ctx,pad+bubblePad,y,textW,imgH,16);ctx.clip();
      const s=Math.max(textW/img.width,imgH/img.height);
      const dw=img.width*s,dh=img.height*s;
      ctx.drawImage(img,pad+bubblePad+(textW-dw)/2,y+(imgH-dh)/2,dw,dh);
      ctx.restore();
      y+=imgH+6;
    }
    if(tagLine){
      ctx.fillStyle=muted;ctx.font=`15px ${fontStack()}`;
      ctx.fillText(tagLine,pad+bubblePad,y+2);
    }
    ctx.fillStyle=muted;ctx.font=`600 15px ${fontStack()}`;
    ctx.fillText("일기",pad,pad+bubbleH+16);
    const a=document.createElement("a");
    a.href=canvas.toDataURL("image/png");
    a.download=`일기-${dateKey(e.createdAt)}.png`;
    document.body.appendChild(a);a.click();a.remove();
    toast("이미지로 저장했어요.");
  }catch(err){
    console.warn(err);
    if(auto&&/popup_closed|user_cancel|access_denied/i.test(String(err&&err.message||""))){
      googleAutoSuppressedUntil=Date.now()+24*60*60*1000;
      store.set("shhDiary.googleAutoSuppress.v1",String(googleAutoSuppressedUntil));
    }
    toast("이미지를 만들지 못했어요.");
  }
}

/* 사진 선택 후 포커스 복귀 대상 */
let pickerReturnFocus=null;
/* 전체 화면 페이지 공통 */
const PAGES=["calendarPage","searchPage","statsPage","settingsPage"];
function showPage(id){
  PAGES.forEach(p=>$("#"+p).classList.toggle("hidden",p!==id));
  const el=$("#"+id);el.scrollTop=0;
  return el;
}
function closePages(){PAGES.forEach(p=>$("#"+p).classList.add("hidden"))}
function pageHead(title,extra=""){
  return `<div class="page-head"><button class="back-btn" data-back type="button" aria-label="뒤로">‹</button><h1>${esc(title)}</h1>${extra||'<span class="head-spacer"></span>'}</div>`;
}
function bindBack(root,onBack=closePages){
  const b=root.querySelector("[data-back]");
  if(b)b.onclick=onBack;
}
/* 페이지 전환: 위 페이지 하나만 슬라이드하고 아래 화면은 제자리에 둔다. */
let swipeAnimating=false;
const swipeReducedMotion=()=>!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
function swipeSetX(el,x){if(el)el.style.transform=x?`translate3d(${Math.round(x*10)/10}px,0,0)`:""}
function swipeClear(el){if(!el)return;el.classList.remove("swipe-surface","swipe-mover");el.style.transition="";el.style.transform="";el.style.zIndex=""}
function swipeAnimate(pairs,dur,done){
  pairs=pairs.filter(([el])=>el&&el.isConnected);
  if(!pairs.length||dur<=0||swipeReducedMotion()){
    pairs.forEach(([el,x])=>swipeSetX(el,x));
    if(done)done();
    return;
  }
  swipeAnimating=true;
  pairs.forEach(([el])=>{el.classList.add("swipe-surface");el.style.transition=`transform ${dur}ms cubic-bezier(.25,.8,.25,1)`});
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    pairs.forEach(([el,x])=>swipeSetX(el,x));
    setTimeout(()=>{
      pairs.forEach(([el])=>{el.style.transition=""});
      swipeAnimating=false;
      if(done)done();
    },dur+40);
  }));
}
/* 달력 달 넘기기: 스와이프와 버튼 모두 애니메이션 없이 즉시 전환한다. */
function changeCalendarMonth(delta){
  calCursor=new Date(calCursor.getFullYear(),calCursor.getMonth()+delta,1);
  $("#calendarPage").classList.remove("cal-jump");
  renderCalendar(false);
}
/* 스와이프 제스처 (혜린 지정):
   홈 오른쪽→왼쪽: 설정 / 설정 왼쪽→오른쪽: 홈
   홈 왼쪽→오른쪽: 달력 / 달력(격자 밖) 오른쪽→왼쪽: 홈
   달력 격자(.cal-grid) 안에서만 좌우 스와이프로 이전/다음 달 넘기기.
   검색은 왼쪽 가장자리에서 오른쪽으로 밀면 홈, 통계는 같은 스와이프로 설정으로 돌아간다.
   세로 스크롤과 충돌하지 않게 가로 움직임이 확실히 우세할 때만 동작한다.
   가로로 확정되면 위 페이지 하나만 손가락을 따라 움직인다. */
function bindSwipeGestures(){
  let start=null,suppressClickUntil=0,rafId=0;
  const overlayOpen=()=>
    selecting||
    !!document.querySelector(".lightbox,#ctxMenu")||
    !$("#sheet").classList.contains("hidden")||
    !$("#lock").classList.contains("hidden")||
    !!document.querySelector("#composePage:not(.hidden)");
  const openPage=()=>PAGES.map(id=>$("#"+id)).find(el=>el&&!el.classList.contains("hidden"));
  document.addEventListener("click",e=>{
    if(Date.now()<suppressClickUntil){e.preventDefault();e.stopPropagation()}
  },true);
  /* 방향에 맞는 전환 계획. 허용되지 않은 방향이면 null(화면이 밀리지 않음) */
  const planFor=(s,dx)=>{
    const dir=dx<0?-1:1,app=$("#app");
    if(s.pageId==="home"){
      const targetId=dir<0?"settingsPage":"calendarPage";
      return{kind:"page",dir,cur:app,tgt:$("#"+targetId),targetId,
             prepare:()=>{if(dir<0)renderSettings();else renderCalendar()}};
    }
    if(s.pageId==="calendarPage"&&s.inCalGrid){
      return{kind:"month",dir};
    }
    if(s.pageId==="calendarPage"&&dir<0)
      return{kind:"page",dir,cur:$("#calendarPage"),tgt:app,targetId:"home"};
    if(s.pageId==="settingsPage"&&dir>0)
      return{kind:"page",dir,cur:$("#settingsPage"),tgt:app,targetId:"home"};
    if(s.pageId==="searchPage"&&s.edge&&dir>0)
      return{kind:"page",dir,cur:$("#searchPage"),tgt:app,targetId:"home"};
    if(s.pageId==="statsPage"&&s.edge&&dir>0)
      return{kind:"page",dir,cur:$("#statsPage"),tgt:$("#settingsPage"),targetId:"settingsPage",
             prepare:()=>renderSettings(false)};
    return null;
  };
  const animEls=a=>a.kind==="month"?[]:[a.cur,a.tgt];
  const applyDrag=s=>{
    const a=s.anim;if(!a)return;
    const W=window.innerWidth;
    /* 방향 확정 지점만큼 빼서 페이지가 갑자기 튀지 않고 손가락을 따라간다 */
    let dx=s.dx-(s.lockOffset||0);
    if(s.pageId==="settingsPage")dx=Math.max(0,Math.min(W,dx)); /* 설정은 오른쪽(홈)으로만, 왼쪽 드리프트 없음 */
    else{
      if(dx&&Math.sign(dx)!==a.dir)dx*=0.18; /* 반대쪽으로 되밀면 고무줄처럼 살짝만 */
      dx=Math.max(-W,Math.min(W,dx));
    }
    s.shownDx=dx;
    if(a.kind!=="month"){
      /* 차분한 슬라이드: 위 페이지 하나만 움직이고 아래 화면은 제자리에 가려짐 */
      if(a.mover===a.cur){swipeSetX(a.cur,dx);swipeSetX(a.tgt,0)}
      else{swipeSetX(a.cur,0);swipeSetX(a.tgt,dx-a.dir*W)}
    }
  };
  const beginAnim=(s,dx)=>{
    s.anim=planFor(s,dx);
    if(!s.anim)return false;
    if(s.anim.prepare)s.anim.prepare(); /* 다음 화면을 미리 그려 옆에 붙임(같은 프레임이라 안 보임) */
    if(s.anim.kind==="page"){
      /* 페이지가 열릴 땐 새 페이지가, 닫힐 땐 현재 페이지가 위에서 슬라이드 */
      s.anim.mover=s.anim.cur.classList.contains("page")?s.anim.cur:s.anim.tgt;
      if(s.anim.tgt.classList.contains("page"))s.anim.tgt.classList.remove("hidden");
      s.anim.mover.classList.add("swipe-mover");
      if(s.anim.mover.classList.contains("page"))s.anim.mover.style.zIndex="41";
    }
    animEls(s.anim).forEach(el=>{if(el){el.classList.add("swipe-surface");el.style.transition="none"}});
    applyDrag(s);
    return true;
  };
  document.addEventListener("touchstart",e=>{
    start=null;
    if(e.touches.length!==1||swipeAnimating||overlayOpen())return;
    const page=openPage();
    if(page?!page.contains(e.target):!e.target.closest("#app"))return;
    if(e.target.closest("input,textarea,select,[contenteditable='true'],#composer,.heat-scroll,.grass,.choice-row.scroll"))return;
    const t=e.touches[0];
    start={x:t.clientX,y:t.clientY,dx:0,dy:0,shownDx:0,anim:null,dead:false,lockOffset:0,
           pageId:page?page.id:"home",edge:t.clientX<=28,horizontal:false,
           inCalGrid:!!(page&&page.id==="calendarPage"&&e.target.closest(".cal-grid")),
           samples:[{x:t.clientX,t:performance.now()}]};
  },{passive:true});
  document.addEventListener("touchmove",e=>{
    if(!start||e.touches.length!==1)return;
    const t=e.touches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;
    start.dx=dx;start.dy=dy;
    const now=performance.now();
    start.samples.push({x:t.clientX,t:now});
    while(start.samples.length>2&&now-start.samples[0].t>120)start.samples.shift();
    if(start.dead){e.preventDefault();return} /* 허용되지 않은 방향으로 확정된 제스처는 끝까지 무효(되밀어도 갑자기 전환 안 됨) */
    if(!start.horizontal){
      /* 설정은 긴 세로 목록이라 대각선 스크롤에 가로로 끌려가지 않게 더 엄격히 확정 */
      const onSettings=start.pageId==="settingsPage";
      const lockDist=onSettings?26:16,lockRatio=onSettings?2.2:1.5;
      if(Math.abs(dy)>16&&Math.abs(dy)>=Math.abs(dx)){start=null;return} /* 세로 스크롤 우선 */
      if(onSettings&&Math.abs(dy)>20&&Math.abs(dx)<=Math.abs(dy)*1.2){start=null;return}
      if(Math.abs(dx)>lockDist&&Math.abs(dx)>Math.abs(dy)*lockRatio){
        start.horizontal=true;
        start.lockOffset=dx-Math.sign(dx)*2;
        /* v87: 위 페이지 하나만 손가락 따라 부드럽게 슬라이드 */
        if(!swipeReducedMotion()&&!beginAnim(start,dx))start.dead=true;
      }
    }
    if(start.horizontal){
      e.preventDefault(); /* 가로 제스처 확정 후 스크롤 방지 */
      if(start.anim&&!rafId)rafId=requestAnimationFrame(()=>{rafId=0;if(start)applyDrag(start)});
    }
  },{passive:false});
  const finish=(e,cancelled)=>{
    if(!start)return;
    const s=start;start=null;
    if(rafId){cancelAnimationFrame(rafId);rafId=0}
    const t=e.changedTouches&&e.changedTouches[0];
    if(t){s.dx=t.clientX-s.x;s.dy=t.clientY-s.y}
    if(!s.horizontal)return;
    if(Math.abs(s.dx)>12)suppressClickUntil=Date.now()+350;
    if(s.dead)return;
    const W=window.innerWidth;
    /* 최근 120ms 속도(px/ms)로 튕기기 판정 */
    const sm=s.samples,first=sm[0],last=sm[sm.length-1];
    /* 멈췄다 뗀 경우 예전 속도로 튕긴 걸로 판정하지 않는다 */
    const vel=(performance.now()-last.t>80||last.t<=first.t)?0:(last.x-first.x)/(last.t-first.t);
    if(!s.anim){ /* 모션 줄이기 설정이거나 허용되지 않은 방향: 기존처럼 즉시 전환 */
      const a=planFor(s,s.dx);
      if(!a||cancelled||overlayOpen())return;
      if(Math.abs(s.dx)<56||Math.abs(s.dx)<=Math.abs(s.dy)*1.5)return;
      if(a.kind==="month")changeCalendarMonth(a.dir<0?1:-1);
      else if(a.targetId==="home")closePages();
      else if(a.targetId==="settingsPage")renderSettings();
      else renderCalendar();
      return;
    }
    const a=s.anim,dir=a.dir;
    const flick=vel*dir>0.42&&Math.abs(s.dx)>24;
    const commit=!cancelled&&!overlayOpen()&&Math.sign(s.dx)===dir&&
      vel*dir>-0.42&&(Math.abs(s.dx)>=Math.max(64,W*0.18)||flick);
    if(a.kind==="month"){
      if(commit)changeCalendarMonth(dir<0?1:-1);
      return;
    }
    const mover=a.mover,under=mover===a.cur?a.tgt:a.cur;
    if(commit){
      const dur=Math.round(Math.max(240,Math.min(340,340-Math.abs(s.shownDx)/W*120)));
      swipeAnimate([[mover,mover===a.cur?dir*W:0],[under,0]],dur,()=>{
        if(a.targetId==="home")closePages();
        else if(s.pageId==="statsPage")renderSettings();
        animEls(a).forEach(swipeClear);
      });
    }else{
      swipeAnimate([[mover,mover===a.cur?0:-dir*W],[under,0]],240,()=>{
        if(a.tgt.classList.contains("page")&&mover===a.tgt)a.tgt.classList.add("hidden"); /* 미리 그렸던 다음 화면 다시 숨김 */
        animEls(a).forEach(swipeClear);
      });
    }
  };
  document.addEventListener("touchend",e=>finish(e,false),{passive:true});
  document.addEventListener("touchcancel",e=>finish(e,true),{passive:true});
}
function refreshOpenPages(){
  if(!$("#calendarPage").classList.contains("hidden"))renderCalendar(false);
  else if(!$("#searchPage").classList.contains("hidden")){
    const q=($("#searchInput")||{}).value||"";
    renderSearch(q,false);
  }
  else if(!$("#statsPage").classList.contains("hidden")){
    if(statsView==="mood"&&moodEnabled())renderMoodStats(false);
    else renderStats(statsPeriod,false);
  }
}

/* 달력: 42칸 고정, 기록 점, 선택 날짜 일기(답글 묶음) */
let calCursor=(()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),1)})();
let calSelected=dateKey(new Date());
let calHighlightId=null; /* 검색에서 넘어온 글 위치 표시 (해당 글만) */
/* 연/월 선택 창: 제목(2026년 12월)을 누르면 뜨고, 월을 고르면 그 달로 이동.
   바깥 클릭·Esc 닫힘은 openSheet/전역 핸들러가 처리한다. */
function openYearMonthSheet(){
  let year=calCursor.getFullYear(),yearMode=false;
  const body=openSheet("",{center:true});
  body.classList.add("ym-sheet");
  const render=()=>{
    const now=new Date();
    const months=[...Array(12)].map((_,mm)=>{
      const sel=year===calCursor.getFullYear()&&mm===calCursor.getMonth();
      const cur=year===now.getFullYear()&&mm===now.getMonth();
      return `<button class="ym-month${sel?" selected":""}${cur?" cur":""}" data-ym-month="${mm}" type="button" aria-pressed="${sel}">${mm+1}월</button>`;
    }).join("");
    if(yearMode){
      const y0=year-24,years=[...Array(49)].map((_,i)=>y0+i);
      body.innerHTML=`
      <div class="ym-head">
        <button id="ymPrevYear" type="button" aria-label="이전">‹</button>
        <span class="ym-year">연도 선택</span>
        <button id="ymNextYear" type="button" aria-label="다음">›</button>
      </div>
      <div class="ym-year-grid">${years.map(y=>`<button class="ym-year-opt${y===year?" selected":""}" data-ym-year="${y}" type="button">${y}년</button>`).join("")}</div>`;
      $("#ymPrevYear",body).onclick=()=>{year-=49;render()};
      $("#ymNextYear",body).onclick=()=>{year+=49;render()};
      body.querySelectorAll("[data-ym-year]").forEach(b=>b.onclick=()=>{year=Number(b.dataset.ymYear);yearMode=false;render()});
      const sel=body.querySelector(".ym-year-opt.selected");if(sel)sel.scrollIntoView({block:"center"});
      return;
    }
    body.innerHTML=`
      <div class="ym-head">
        <button id="ymPrevYear" type="button" aria-label="이전 해">‹</button>
        <button class="ym-year" id="ymYearBtn" type="button" aria-label="연도 선택">${year}년</button>
        <button id="ymNextYear" type="button" aria-label="다음 해">›</button>
      </div>
      <div class="ym-grid">${months}</div>`;
    $("#ymPrevYear",body).onclick=()=>{year--;render()};
    $("#ymNextYear",body).onclick=()=>{year++;render()};
    $("#ymYearBtn",body).onclick=()=>{yearMode=true;render()};
    body.querySelectorAll("[data-ym-month]").forEach(b=>b.onclick=()=>{
      const mm=Number(b.dataset.ymMonth),now2=new Date();
      calCursor=new Date(year,mm,1);
      if(year===now2.getFullYear()&&mm===now2.getMonth())calSelected=dateKey(now2);
      else{
        const selDay=Number(calSelected.slice(8))||1;
        const dim=new Date(year,mm+1,0).getDate();
        calSelected=dateKey(new Date(year,mm,Math.min(selDay,dim)));
      }
      closeSheet();
      renderCalendar(false);
    });
  };
  render();
}
function renderCalendar(show=true){
  const page=show?showPage("calendarPage"):$("#calendarPage");
  /* 검색 이동용 하단 여백은 달력을 새로 열 때(하이라이트 없을 때)만 걷는다.
     데이터 새로고침(show=false) 때 걷으면 상단에 맞춰 둔 글이 튄다. */
  if(show&&!calHighlightId)page.classList.remove("cal-jump");
  const y=calCursor.getFullYear(),m=calCursor.getMonth();
  const weekStart=settings().weekStart;
  const first=new Date(y,m,1);
  const start=new Date(y,m,1-((first.getDay()-weekStart+7)%7));
  const todayKey=dateKey(new Date());
  const hasDay=new Set(data.entries.map(e=>dateKey(e.createdAt)));
  const weekNames=[...Array(7)].map((_,i)=>{
    const dow=(weekStart+i)%7;
    return `<span class="${dow===0?"sun":dow===6?"sat":""}">${DAYS[dow]}</span>`;
  }).join("");
  let cells="";
  for(let i=0;i<42;i++){
    const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i);
    const k=dateKey(d),dow=d.getDay();
    const cls=["cal-day",d.getMonth()!==m?"dim":"",k===todayKey?"today":"",k===calSelected?"selected":"",
               hasDay.has(k)?"has":"",dow===0?"sun":dow===6?"sat":""].join(" ");
    cells+=`<button class="${cls}" data-cal-day="${k}" type="button"><span>${d.getDate()}</span><i class="dot"></i></button>`;
  }
  /* 선택 날짜의 원글 + 그 답글 묶음 */
  const threaded=threadedEntries();
  const rows=[];let rootKey=null;
  threaded.forEach(({entry:e,depth},i)=>{
    if(depth===0)rootKey=dateKey(e.createdAt);
    if(rootKey===calSelected)rows.push(entryHTML(e,{prevId:threaded[i-1]?threaded[i-1].entry.id:null,lineAbove:depth>0,depth}));
  });
  /* 달력 아래 목록도 선택한 홈 디자인(채팅/카드/타임라인) 그대로 적용 */
  const design=settings().design;
  let entriesHTML;
  if(!rows.length)entriesHTML='<div class="empty">이 날은 기록이 없어요.</div>';
  else if(design==="card"){
    const[yy,mm,dd]=calSelected.split("-").map(Number);
    const dow=DAYS[new Date(yy,mm-1,dd).getDay()];
    entriesHTML=`<div class="home design-card cal-home"><div class="card-day"><div class="card-date-col"><b>${dd}</b><small>${dow}요일</small></div><div class="card-col">${rows.join("")}</div></div></div>`;
  }else{
    entriesHTML=`<div class="home${design!=="chat"?" design-"+design:""} cal-home">${rows.join("")}</div>`;
  }
  page.innerHTML=`<div class="page-inner">
    <div class="page-head cal-head">
      <button class="back-btn" data-back type="button" aria-label="뒤로">‹</button>
      <div class="month-pill">
        <button id="calPrev" type="button" aria-label="이전 달">‹</button>
        <button id="calTitle" class="month-title" type="button" aria-label="연도와 월 선택">${y}년 ${m+1}월</button>
        <button id="calNext" type="button" aria-label="다음 달">›</button>
      </div>
      <button class="today-btn" id="calToday" type="button">오늘</button>
    </div>
    <div class="cal-week">${weekNames}</div>
    <div class="cal-grid">${cells}</div>
    <div class="cal-entries">
      <h2>${fmtDayLabel(calSelected)}</h2>
      ${entriesHTML}
    </div>
  </div>`;
  bindBack(page);
  $("#calPrev",page).onclick=()=>changeCalendarMonth(-1);
  $("#calNext",page).onclick=()=>changeCalendarMonth(1);
  $("#calTitle",page).onclick=openYearMonthSheet;
  $("#calToday",page).onclick=()=>{
    page.classList.remove("cal-jump");
    const n=new Date();
    calCursor=new Date(n.getFullYear(),n.getMonth(),1);
    calSelected=dateKey(n);
    renderCalendar(false);
  };
  page.querySelectorAll("[data-cal-day]").forEach(b=>b.onclick=()=>{
    page.classList.remove("cal-jump");
    calSelected=b.dataset.calDay;
    const[yy,mm]=calSelected.split("-").map(Number);
    calCursor=new Date(yy,mm-1,1);
    renderCalendar(false);
  });
  bindEntryRows(page);
  if(calHighlightId){
    const hid=calHighlightId;calHighlightId=null;
    /* 글이 목록 끝에 있어도 화면 상단까지 올라갈 수 있게 하단 여백을 둔다 */
    page.classList.add("cal-jump");
    requestAnimationFrame(()=>{
      const row=page.querySelector(`.entry-row[data-id="${String(hid).replace(/"/g,'\\"')}"]`);
      if(!row){page.classList.remove("cal-jump");return}
      /* v174: 하이라이트는 누른 글 해당 부분만. 댓글까지 통째로 칠하지 않는다.
         테두리 없이 테마 포인트색(--highlight)이 연하게 깜박인다. */
      const inner=page.querySelector(".page-inner");
      if(inner){
        const innerRect=inner.getBoundingClientRect();
        const r=row.getBoundingClientRect();
        const lump=document.createElement("div");
        lump.className="cal-highlight-lump";
        lump.setAttribute("aria-hidden","true");
        lump.style.left=(r.left-innerRect.left-6)+"px";
        lump.style.width=(r.width+12)+"px";
        lump.style.top=(r.top-innerRect.top-6)+"px";
        lump.style.height=(r.height+12)+"px";
        inner.prepend(lump);
        setTimeout(()=>lump.remove(),2700);
      }
      /* 누른 글이 화면 상단에 오게 (안전영역 아래 여백만 남긴다) */
      const topPad=inner?parseFloat(getComputedStyle(inner).paddingTop)||14:14;
      const top=page.scrollTop+row.getBoundingClientRect().top-page.getBoundingClientRect().top-topPad-6;
      page.scrollTo({top:Math.max(0,top),behavior:swipeReducedMotion()?"auto":"smooth"});
    });
  }
}
/* v170: 검색 결과 글 클릭 → 원글 날짜 달력으로 이동해 그 글 위치 하이라이트.
   답글은 다른 날 썼어도 원글 날짜 아래 묶이므로 날짜는 원글 기준. */
function gotoEntryInCalendar(entry){
  let root=entry,guard=0;
  while(root.replyTo&&entryById(root.replyTo)&&guard++<50)root=entryById(root.replyTo);
  calSelected=dateKey(root.createdAt);
  const[yy,mm]=calSelected.split("-").map(Number);
  calCursor=new Date(yy,mm-1,1);
  calHighlightId=entry.id;
  renderCalendar(true);
}

/* 검색: 글·#태그, 태그 칩, 최근 검색 */
let recentMigrated=false;
function recentSearches(){
  if(!recentMigrated){
    recentMigrated=true;
    if(store.get(accountRecentKey(currentAccount))==null&&store.get(LS.recent)==null){
      /* v168: 태그 칩을 눌러 쌓인 #태그 항목은 최근 검색이 아니므로 버리고,
         직접 검색했던 기록만 옮긴다. v230부터는 계정별 키에 저장한다. */
      const old=loadJSON(LS.recentV1,[]);
      const kept=Array.isArray(old)?old.filter(x=>typeof x==="string"&&x.trim()&&!x.trim().startsWith("#")):[];
      store.set(accountRecentKey(currentAccount),JSON.stringify(kept.slice(0,10)));
    }
    store.del(LS.recentV1);
  }
  const v=loadJSON(accountRecentKey(currentAccount),[]);
  return Array.isArray(v)?v.filter(x=>typeof x==="string"&&x.trim()):[];
}
function saveRecentSearch(q){
  q=q.trim();if(!q)return;
  const list=[q,...recentSearches().filter(x=>x!==q)].slice(0,10);
  store.set(accountRecentKey(currentAccount),JSON.stringify(list));
}
let selectedSearchTags=new Set();
let selectedSearchYear=null;
let searchShowAll=false;
function renderSearch(query="",show=true){
  searchShowAll=false;
  const page=show?showPage("searchPage"):$("#searchPage");
  page.innerHTML=`<div class="page-inner">
    <div class="search-sticky">
      <div class="search-row">
        <button class="back-btn" data-back type="button" aria-label="뒤로">‹</button>
        <div class="search-pill">${ICONS.search}<input id="searchInput" type="search" placeholder="일기 검색" value="${esc(query)}" autocomplete="off"></div>
      </div>
      <div id="searchTags"></div>
    </div>
    <div id="searchBody"></div>
  </div>`;
  bindBack(page);
  const input=$("#searchInput",page);
  const run=q=>{
    const body=$("#searchBody",page),tagsBox=$("#searchTags",page);
    q=q.trim();
    /* 태그 칩은 검색 중에도 상단에 고정 */
    const tagCount=new Map();
    data.entries.forEach(e=>(e.tags||[]).forEach(t=>tagCount.set(t,(tagCount.get(t)||0)+1)));
    selectedSearchTags=new Set([...selectedSearchTags].filter(t=>tagCount.has(t)));
    const tags=[...tagCount.entries()].sort((a,b)=>b[1]-a[1]).map(([t])=>t);
    const allOn=!selectedSearchTags.size;
    /* v182: 연도 모아보기. 태그로 저장하지 않고 기록 날짜에서 연도를 뽑는다.
       기록이 있는 연도만 자동으로 나오고, 검색어/태그 필터와 조합된다. */
    const years=[...new Set(data.entries.map(e=>new Date(e.createdAt).getFullYear()).filter(y=>Number.isFinite(y)))].sort((a,b)=>a-b);
    if(selectedSearchYear&&!years.includes(selectedSearchYear))selectedSearchYear=null;
    const yearHTML=years.length?`<div class="section-label search-tag-label">연도</div>
      <div class="tag-chips"><button class="tag-chip tag-all${!selectedSearchYear?" selected":""}" type="button" data-year-all aria-pressed="${!selectedSearchYear}">전체</button>${years.map(y=>{const on=selectedSearchYear===y;return `<button class="tag-chip year-chip${on?" selected":""}" type="button" data-year="${y}" aria-pressed="${on}">${y}</button>`}).join("")}</div>`:"";
    const tagHTML=tags.length?`<div class="section-label search-tag-label">태그 <span class="search-tag-hint">길게 누르면 색상 변경</span></div>
      <div class="tag-chips"><button class="tag-chip tag-all${allOn?" selected":""}" type="button" data-tag-all aria-pressed="${allOn}">전체</button>${tags.map(t=>{const[bg,fg]=tagColor(t);const on=selectedSearchTags.has(t);return `<button class="tag-chip${on?" selected":""}" type="button" data-tag="${esc(t)}" aria-pressed="${on}" style="--tag-bg:${bg};--tag-fg:${fg}">#${esc(t)}</button>`}).join("")}</div>`:"";
    tagsBox.innerHTML=yearHTML+tagHTML;
    const yearAllBtn=tagsBox.querySelector("[data-year-all]");
    if(yearAllBtn)yearAllBtn.onclick=()=>{selectedSearchYear=null;run(input.value);};
    tagsBox.querySelectorAll("[data-year]").forEach(b=>b.onclick=()=>{
      const y=Number(b.dataset.year);
      selectedSearchYear=selectedSearchYear===y?null:y; /* 같은 연도 다시 누르면 전체로 */
      searchShowAll=false;
      run(input.value);
    });
    const allBtn=tagsBox.querySelector("[data-tag-all]");
    if(allBtn)allBtn.onclick=()=>{selectedSearchTags.clear();searchShowAll=true;input.value="";run("");};
    tagsBox.querySelectorAll("[data-tag]").forEach(b=>{
      let pressTimer=null,longPressed=false;
      const cancelPress=()=>{if(pressTimer)clearTimeout(pressTimer);pressTimer=null};
      b.addEventListener("pointerdown",e=>{
        if(e.pointerType==="mouse"&&e.button!==0)return;
        longPressed=false;cancelPress();
        pressTimer=setTimeout(()=>{longPressed=true;openTagColorSheet(b.dataset.tag)},500);
      });
      ["pointerup","pointerleave","pointercancel"].forEach(ev=>b.addEventListener(ev,cancelPress));
      b.addEventListener("contextmenu",e=>{e.preventDefault();cancelPress();longPressed=true;openTagColorSheet(b.dataset.tag)});
      b.onclick=()=>{
      if(longPressed){longPressed=false;return}
      const t=b.dataset.tag;
      searchShowAll=false;
      if(selectedSearchTags.has(t))selectedSearchTags.delete(t);
      else selectedSearchTags.add(t); /* 태그 선택은 최근 검색에 남기지 않는다 */
      run(input.value);
      };
    });
    if(!q&&!selectedSearchTags.size&&!selectedSearchYear&&!searchShowAll){
      const recent=recentSearches();
      body.innerHTML=`
        ${recent.length?`<div class="section-label recent-head">최근 검색 <button type="button" class="recent-clear" data-clear-recent>전체 삭제</button></div>
        <div class="recent-list">${recent.map(r=>`<div class="recent-item"><button type="button" class="recent-word" data-recent="${esc(r)}">${esc(r)}</button><button type="button" class="recent-del" data-del-recent="${esc(r)}" aria-label="최근 검색 삭제">✕</button></div>`).join("")}</div>`:""}
        ${!tags.length&&!recent.length?'<div class="empty">글 내용이나 #태그로 검색할 수 있어요.</div>':""}`;
    }else{
      const isTag=q.startsWith("#");
      const needle=(isTag?q.slice(1):q).toLowerCase();
      /* v175: 검색 결과는 오래된 것 위로 시간순(홈 정렬 설정과 무관). */
      const hits=[...data.entries].sort(byCreatedAsc).filter(e=>{
        if(isLocked(e)&&(q||selectedSearchTags.size))return false; /* 잠긴 글은 내용·태그로 검색되지 않는다 */
        if(selectedSearchYear&&new Date(e.createdAt).getFullYear()!==selectedSearchYear)return false;
        const et=(e.tags||[]).map(t=>t.toLowerCase());
        if(![...selectedSearchTags].every(t=>et.includes(t.toLowerCase())))return false; /* 여러 태그 AND */
        if(!q)return true;
        if(isTag)return et.some(t=>t.includes(needle));
        return (e.text||"").toLowerCase().includes(needle)||et.some(t=>t.includes(needle));
      });
      /* v174: 미리보기 없이 검색에 걸린 글만 결과로 보여준다.
         v176: 답글 "댓글" 표시도 제거. 회색 말풍선 색상으로만 구분한다. */
      let html="",lastKey="";
      hits.forEach(e=>{
        const k=dateKey(e.createdAt);
        if(k!==lastKey){html+=`<div class="result-date">${fmtDayLabel(k)}</div>`;lastKey=k}
        const isReply=!!(e.replyTo&&entryById(e.replyTo));
        html+=`<div class="search-hit">${entryHTML(e,{depth:isReply?1:0,hideQuote:true,noIndent:true})}</div>`;
      });
      body.innerHTML=`<div class="search-results">${hits.length?html:'<div class="empty">검색 결과가 없어요.</div>'}</div>`;
    }
    body.querySelectorAll("[data-recent]").forEach(b=>b.onclick=()=>{
      searchShowAll=false;input.value=b.dataset.recent;saveRecentSearch(input.value);run(input.value);
    });
    body.querySelectorAll("[data-clear-recent]").forEach(b=>b.onclick=()=>{
      confirmSheet("최근 검색을 모두 삭제할까요?",()=>{store.set(accountRecentKey(currentAccount),"[]");run(input.value)});
    });
    body.querySelectorAll("[data-del-recent]").forEach(b=>b.onclick=()=>{
      confirmSheet("이 최근 검색을 삭제할까요?",()=>{store.set(accountRecentKey(currentAccount),JSON.stringify(recentSearches().filter(x=>x!==b.dataset.delRecent)));run(input.value)});
    });
    /* v170: 검색 결과 탭은 편집이 아니라 달력의 그 글 위치로 이동. 편집은 길게 누르기. */
    bindEntryRows(body,entry=>{
      saveRecentSearch(input.value); /* 결과를 눌러 본 검색은 실제 검색 기록으로 남긴다 */
      gotoEntryInCalendar(entry);
    });
  };
  let timer;
  input.addEventListener("input",()=>{searchShowAll=false;clearTimeout(timer);timer=setTimeout(()=>run(input.value),180)});
  input.addEventListener("keydown",e=>{
    if(e.key==="Enter"&&!e.isComposing){saveRecentSearch(input.value);run(input.value)}
  });
  /* 엔터를 안 눌러도, 검색어를 치고 입력창을 벗어나면 실제 검색 기록으로 남긴다.
     타이핑 도중 부분 검색어는 남기지 않는다. */
  input.addEventListener("blur",()=>saveRecentSearch(input.value));
  run(query);
  if(show)setTimeout(()=>input.focus(),60);
}
let statsPeriod="all",statsMetric="count",statsHeatYear=null,statsView="main",moodPeriod="today"; /* 감정 분석 기간은 통계 기간과 분리 */
function renderStats(period=statsPeriod,show=true){
  statsPeriod=period;statsView="main";
  const page=show?showPage("statsPage"):$("#statsPage");
  const scrollTop=show?0:page.scrollTop;
  const now=new Date();
  const todayKey=dateKey(now);
  const dayNum=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5;
  const keyDayNum=k=>{const[y,m,d]=k.split("-").map(Number);return Date.UTC(y,m-1,d)/864e5};
  const inPeriod=e=>{
    const d=new Date(e.createdAt);
    if(Number.isNaN(d.getTime()))return false;
    if(period==="month")return d.getFullYear()===now.getFullYear()&&d.getMonth()===now.getMonth();
    if(period==="year")return d.getFullYear()===now.getFullYear();
    return true;
  };
  const list=data.entries.filter(inPeriod).slice().sort(byCreatedAsc);
  const days=new Set(list.map(e=>dateKey(e.createdAt)));
  const chars=list.reduce((sum,e)=>sum+(e.text||"").length,0);

  /* 연속 기록은 선택한 기간 안의 쓴 날만으로 계산한다. */
  const sortedDays=[...days].sort();
  let longestStreak=0,run=0,prevDay=null;
  sortedDays.forEach(k=>{
    const n=keyDayNum(k);
    run=(prevDay!==null&&n===prevDay+1)?run+1:1;
    longestStreak=Math.max(longestStreak,run);
    prevDay=n;
  });
  let currentStreak=0;
  const streakCursor=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  if(!days.has(dateKey(streakCursor)))streakCursor.setDate(streakCursor.getDate()-1);
  while(days.has(dateKey(streakCursor))){
    currentStreak++;
    streakCursor.setDate(streakCursor.getDate()-1);
  }

  const countByDay=new Map();
  list.forEach(e=>{
    const k=dateKey(e.createdAt);
    countByDay.set(k,(countByDay.get(k)||0)+1);
  });

  /* 잔디: 선택 기간의 기록을 연도 단위로 보여준다. 전체 기간에서는 연도 이동 가능. */
  const allYears=data.entries.map(e=>new Date(e.createdAt).getFullYear()).filter(Number.isFinite);
  const minYear=Math.min(now.getFullYear(),...allYears);
  const maxYear=Math.max(now.getFullYear(),...allYears);
  if(statsHeatYear===null)statsHeatYear=now.getFullYear();
  statsHeatYear=Math.min(maxYear,Math.max(minYear,statsHeatYear));
  const heatYear=period==="all"?statsHeatYear:now.getFullYear();
  const weekStart=settings().weekStart;
  const jan1=new Date(heatYear,0,1),dec31=new Date(heatYear,11,31);
  const heatStart=new Date(heatYear,0,1-((jan1.getDay()-weekStart+7)%7));
  /* 올해는 오늘이 마지막 칸, 지난 연도는 연말까지 전체를 보여준다. */
  const heatEnd=heatYear===now.getFullYear()
    ?new Date(now.getFullYear(),now.getMonth(),now.getDate())
    :new Date(heatYear,11,31+(6-((dec31.getDay()-weekStart+7)%7)));
  const heatWeeks=Math.floor((dayNum(heatEnd)-dayNum(heatStart))/7)+1;
  let monthLabels="";
  for(let m=0;m<12;m++){
    const first=new Date(heatYear,m,1);
    if(first>heatEnd)break;
    const col=Math.floor((dayNum(first)-dayNum(heatStart))/7)+1;
    monthLabels+=`<span style="grid-column:${col}">${m+1}월</span>`;
  }
  let heatCells="";
  for(let d=new Date(heatStart);d<=heatEnd;d.setDate(d.getDate()+1)){
    const k=dateKey(d),n=countByDay.get(k)||0;
    const outside=d.getFullYear()!==heatYear;
    const level=n===0?"":n===1?" l1":n===2?" l2":n===3?" l3":" l4";
    heatCells+=`<i class="heat-cell${level}${outside?" outside":""}${k===todayKey?" today":""}"${outside?"":` title="${k} · ${n}개"`}></i>`;
  }
  const heatYearControl=period==="all"
    ?`<span class="heat-year"><button type="button" data-heat-year="-1" ${heatYear<=minYear?"disabled":""} aria-label="이전 연도">‹</button><b>${heatYear}</b><button type="button" data-heat-year="1" ${heatYear>=maxYear?"disabled":""} aria-label="다음 연도">›</button></span>`
    :`<b class="stats-year">${heatYear}</b>`;

  /* 이번 달은 일별, 올해/전체는 월별 막대. 전체는 모든 연도의 같은 달을 합산한다. */
  const chartIsDaily=period==="month";
  const chartData=[];
  if(chartIsDaily){
    const lastDay=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
    for(let d=1;d<=lastDay;d++){
      const dayList=list.filter(e=>new Date(e.createdAt).getDate()===d);
      chartData.push({
        label:String(d),
        showLabel:d===1||d%5===0||d===lastDay||d===now.getDate(),
        value:statsMetric==="chars"?dayList.reduce((sum,e)=>sum+(e.text||"").length,0):dayList.length,
        cur:d===now.getDate()
      });
    }
  }else{
    for(let m=0;m<12;m++){
      const monthList=list.filter(e=>new Date(e.createdAt).getMonth()===m);
      chartData.push({
        label:`${m+1}월`,
        showLabel:true,
        value:statsMetric==="chars"?monthList.reduce((sum,e)=>sum+(e.text||"").length,0):monthList.length,
        cur:m===now.getMonth()
      });
    }
  }
  const chartMax=Math.max(1,...chartData.map(x=>x.value));
  const chartBars=chartData.map(x=>`
    <div class="stats-bar-col${x.cur?" cur":""}">
      <span class="stats-bar-value">${x.value?x.value.toLocaleString():""}</span>
      <div class="stats-bar-track"><div class="stats-bar" style="height:${x.value?Math.max(5,Math.round(x.value/chartMax*118)):3}px"></div></div>
      <span class="stats-bar-label">${x.showLabel?esc(x.label):""}</span>
    </div>`).join("");

  /* 기억에 남는 날 */
  const fullDate=k=>{
    const[y,m,d]=k.split("-").map(Number);
    return `${y}년 ${m}월 ${d}일 (${DAYS[new Date(y,m-1,d).getDay()]})`;
  };
  const busiest=[...countByDay.entries()].sort((a,b)=>b[1]-a[1]||b[0].localeCompare(a[0]))[0];
  const longestEntry=list.slice().sort((a,b)=>(b.text||"").length-(a.text||"").length||byCreatedAsc(b,a))[0];
  const flameIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 3c1 3-3 4.5-3 8a4.5 4.5 0 0 0 9 0c0-2-1-3.5-2-5-.3 1.2-1 2-2 2.5C14.5 6 13.5 4 12 3z"/><path d="M6.5 13.5A6 6 0 1 0 18 18"/></svg>';
  const docIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/></svg>';
  const memorableHTML=list.length?`
    <button class="memorable-row" type="button" data-stat-date="${busiest[0]}">
      <span class="memorable-icon">${flameIcon}</span>
      <span class="memorable-text"><small>가장 많이 쓴 날</small><b>${fullDate(busiest[0])} · ${busiest[1]}개</b></span>
      <span class="stats-chev">›</span>
    </button>
    <button class="memorable-row" type="button" data-stat-date="${dateKey(longestEntry.createdAt)}">
      <span class="memorable-icon">${docIcon}</span>
      <span class="memorable-text"><small>가장 긴 일기</small><b>${fullDate(dateKey(longestEntry.createdAt))} · ${(longestEntry.text||"").length.toLocaleString()}자</b><span class="memorable-preview">${esc(isLocked(longestEntry)?"잠긴 일기":((longestEntry.text||"").trim()||"사진·동영상 기록"))}</span></span>
      <span class="stats-chev">›</span>
    </button>`:'<div class="stats-empty">아직 이 기간의 기록이 없어요.</div>';

  /* 자주 쓰는 태그 */
  const tagCount=new Map();
  list.forEach(e=>{
    const tags=new Set([...(e.tags||[]),...extractTags(e.text||"")]);
    tags.forEach(t=>tagCount.set(t,(tagCount.get(t)||0)+1));
  });
  const topTags=[...tagCount.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"ko")).slice(0,5);
  const tagMax=Math.max(1,...topTags.map(([,n])=>n));
  const tagsHTML=topTags.length?topTags.map(([tag,n])=>`
    <div class="stats-hrow"><span class="stats-hlabel">${tagChipHTML(tag)}</span><span class="stats-htrack"><i style="width:${Math.round(n/tagMax*100)}%;background:${tagColor(tag)[1]}"></i></span><b>${n}</b></div>`).join("")
    :'<div class="stats-empty">아직 쓴 태그가 없어요.</div>';

  /* 쓰는 시간대와 요일 */
  const cloudIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.2 12 3.5 3.5 0 0 0 7 18z"/><path d="M8.5 5.5 7 4M12 4V2.5M15.5 5.5 17 4"/></svg>';
  const starIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.7l-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z"/></svg>';
  const timeBands=[
    {label:"아침",icon:ICONS.sun,test:h=>h>=6&&h<12},
    {label:"낮",icon:cloudIcon,test:h=>h>=12&&h<18},
    {label:"밤",icon:ICONS.moon,test:h=>h>=18},
    {label:"새벽",icon:starIcon,test:h=>h<6}
  ].map(band=>({...band,n:list.filter(e=>band.test(new Date(e.createdAt).getHours())).length}));
  const bandMax=Math.max(1,...timeBands.map(x=>x.n));
  const weekdayCounts=[0,0,0,0,0,0,0];
  list.forEach(e=>weekdayCounts[new Date(e.createdAt).getDay()]++);
  const weekdayMax=Math.max(1,...weekdayCounts);
  const weekdayBars=weekdayCounts.map((n,i)=>`
    <div class="stats-bar-col weekday${n===weekdayMax&&n>0?" cur":""}">
      <span class="stats-bar-value">${n||""}</span>
      <div class="stats-bar-track"><div class="stats-bar solid" style="height:${n?Math.max(5,Math.round(n/weekdayMax*82)):3}px"></div></div>
      <span class="stats-bar-label">${DAYS[i]}</span>
    </div>`).join("");

  /* 남긴 방법: 한 일기를 대표 방법 하나로 분류해 도넛 합계가 일기 수와 맞게 한다. */
  const methodOf=e=>{
    const media=e.media||[];
    if(media.some(m=>m.type==="audio"||m.type==="voice"||String(m.mime||"").startsWith("audio/")))return 3;
    if(media.some(m=>m.type==="video"))return 2;
    if(media.length)return 1;
    return 0;
  };
  const methods=["글","사진","동영상","음성 메모"].map((label,i)=>({label,n:list.filter(e=>methodOf(e)===i).length}));
  const donutR=52,donutC=2*Math.PI*donutR;
  let donutOffset=0;
  const donutSegments=list.length?methods.map((m,i)=>{
    const len=m.n/list.length*donutC;
    const seg=`<circle class="donut-seg method-${i}" cx="70" cy="70" r="${donutR}" stroke-dasharray="${Math.max(0,len-1.5)} ${donutC-Math.max(0,len-1.5)}" stroke-dashoffset="${-donutOffset}"></circle>`;
    donutOffset+=len;
    return seg;
  }).join(""):`<circle class="donut-empty" cx="70" cy="70" r="${donutR}"></circle>`;

  const seg=[["month","이번 달"],["year","올해"],["all","전체 기간"]]
    .map(([v,label])=>`<button type="button" data-period="${v}" class="${period===v?"sel":""}">${label}</button>`).join("");
  page.innerHTML=`<div class="page-inner stats-inner">
    ${pageHead("통계")}
    <div class="seg stats-seg">${seg}</div>
    <div class="stats-card stats-hero">
      <div class="stats-hero-top">
        <div class="stats-hero-item main"><span>일기 수</span><b>${list.length.toLocaleString()}<small>개</small></b></div>
        <div class="stats-hero-item main"><span>쓴 날</span><b>${days.size.toLocaleString()}<small>일</small></b></div>
      </div>
      <div class="stats-hero-sub">
        <div class="stats-hero-item"><b>${chars.toLocaleString()}<small>자</small></b><span>쓴 글자 수</span></div>
        <div class="stats-hero-item"><b>${currentStreak.toLocaleString()}<small>일</small></b><span>지금 연속</span></div>
        <div class="stats-hero-item"><b>${longestStreak.toLocaleString()}<small>일</small></b><span>최장 연속</span></div>
      </div>
    </div>

    <div class="stats-section-head"><span class="stats-section-title">쓴 날</span>${heatYearControl}</div>
    <div class="stats-card heat-card">
      <div class="heat-scroll" id="heatScroll">
        <div class="heat-months" style="--weeks:${heatWeeks}">${monthLabels}</div>
        <div class="heat-grid" style="--weeks:${heatWeeks}">${heatCells}</div>
      </div>
      <div class="heat-legend"><span>적음</span><i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>많음</span></div>
    </div>

    <div class="stats-section-head">
      <span class="stats-section-title">${chartIsDaily?"일별 일기":"월별 일기"}</span>
      <span class="stats-metric">
        <button type="button" data-stats-metric="count" class="${statsMetric==="count"?"sel":""}">개수</button>
        <button type="button" data-stats-metric="chars" class="${statsMetric==="chars"?"sel":""}">글자 수</button>
      </span>
    </div>
    <div class="stats-card stats-chart-card"><div class="stats-bars${chartIsDaily?" daily":""}">${chartBars}</div></div>

    <div class="stats-section-head"><span class="stats-section-title">기억에 남는 날</span></div>
    <div class="stats-card memorable-card">${memorableHTML}</div>

    <div class="stats-section-head"><span class="stats-section-title">자주 쓰는 태그</span></div>
    <div class="stats-card stats-hcard">${tagsHTML}</div>

    <div class="stats-section-head"><span class="stats-section-title">쓰는 시간대</span></div>
    <div class="stats-card stats-hcard">
      ${timeBands.map(band=>`<div class="stats-hrow time${band.n===bandMax&&band.n>0?" top":""}"><span class="stats-hlabel"><span class="stats-hicon">${band.icon}</span>${band.label}</span><span class="stats-htrack"><i style="width:${Math.round(band.n/bandMax*100)}%"></i></span><b>${band.n}</b></div>`).join("")}
      <div class="stats-weekday-label">요일</div>
      <div class="stats-bars weekday-bars">${weekdayBars}</div>
    </div>

    <div class="stats-section-head"><span class="stats-section-title">남긴 방법</span></div>
    <div class="stats-card donut-card">
      <div class="donut-wrap">
        <svg class="donut" viewBox="0 0 140 140" role="img" aria-label="남긴 방법 비율">
          ${donutSegments}
        </svg>
        <div class="donut-center"><b>${list.length.toLocaleString()}</b><span>일기 수</span></div>
      </div>
      <div class="donut-legend">
        ${methods.map((m,i)=>`<div class="${m.n?"":"dim"}"><span class="donut-dot method-${i}"></span><span>${m.label}</span><b>${m.n.toLocaleString()}${list.length?` · ${Math.round(m.n/list.length*100)}%`:""}</b></div>`).join("")}
      </div>
    </div>
  </div>`;
  bindBack(page,()=>renderSettings());
  page.querySelectorAll("[data-period]").forEach(b=>b.onclick=()=>renderStats(b.dataset.period,false));
  page.querySelectorAll("[data-stats-metric]").forEach(b=>b.onclick=()=>{
    statsMetric=b.dataset.statsMetric;
    renderStats(period,false);
  });
  page.querySelectorAll("[data-heat-year]").forEach(b=>b.onclick=()=>{
    statsHeatYear=heatYear+Number(b.dataset.heatYear);
    renderStats(period,false);
  });
  page.querySelectorAll("[data-stat-date]").forEach(b=>b.onclick=()=>{
    calSelected=b.dataset.statDate;
    const[y,m]=calSelected.split("-").map(Number);
    calCursor=new Date(y,m-1,1);
    renderCalendar(true);
  });
  const heatScroll=$("#heatScroll",page);
  if(heatScroll&&heatYear===now.getFullYear())heatScroll.scrollLeft=heatScroll.scrollWidth;
  if(!show)page.scrollTop=scrollTop;
}


/* v187: 감정 분석 — 기분 기능을 켠 경우에만 설정 통계 아래 항목에서 들어온다.
   v202: 기간별 구성 재설계 (혜린 지적: 오늘에 달력은 안 맞고,
   전체는 전체 통계에 맞는 구성이어야 한다).
   - 오늘: 달력 없이 오늘 기분을 시간순으로 + 비율 + 시간대별.
   - 이번 달: 이번 달 달력 + 최근 7일 + 비율 + 패턴.
   - 전체: 달력 대신 전체 요약·그룹 비율·월별 흐름·비율·패턴.
   기간은 통계 기간과 분리된 moodPeriod. */
function renderMoodStats(show=true){
  if(!moodEnabled()){renderSettings(show);return}
  statsView="mood";
  const page=show?showPage("statsPage"):$("#statsPage");
  const scrollTop=show?0:page.scrollTop;
  const now=new Date();
  const cy=now.getFullYear(),cm=now.getMonth();
  const {counts,total,entryCount,byDay,days:moodDays,weekday,bands,streak,longestStreak,recent7,todayList,groupCounts,months,hasAny}=moodStatsData(data.entries,moodPeriod,now);
  const topMood=MOODS.map((m,i)=>({m,n:counts[m.id],i})).sort((a,b)=>b.n-a.n||a.i-b.i)[0];
  const seg=[["today","오늘"],["month","이번 달"],["all","전체"]]
    .map(([v,label])=>`<button type="button" data-mood-period="${v}" class="${moodPeriod===v?"sel":""}">${label}</button>`).join("");
  const weekStart=settings().weekStart;
  const todayKey=dateKey(now);
  /* 요약 카드: 전체는 4개(총 기록·기록한 날·가장 많은 기분·최장 연속),
     오늘은 기록한 글 수, 이번 달은 기록한 날 수로 가운데 항목이 바뀐다. */
  const summaryHTML=moodPeriod==="all"?`
    <div class="stats-card mood-summary mood-summary-all">
      <div class="mood-sum-item"><b>${total.toLocaleString()}</b><span>총 기분 기록</span></div>
      <div class="mood-sum-item"><b>${moodDays.toLocaleString()}일</b><span>기록한 날</span></div>
      <div class="mood-sum-item mood-sum-top">${topMood&&topMood.n?moodPillHTML(topMood.m.id):"<b>-</b>"}<span>가장 많은 기분</span></div>
      <div class="mood-sum-item"><b>${longestStreak.toLocaleString()}일</b><span>최장 연속 기록</span></div>
    </div>`:`
    <div class="stats-card mood-summary">
      <div class="mood-sum-item"><b>${total.toLocaleString()}</b><span>기분 기록</span></div>
      <div class="mood-sum-item"><b>${moodPeriod==="today"?entryCount.toLocaleString():moodDays.toLocaleString()}${moodPeriod==="today"?"개":"일"}</b><span>${moodPeriod==="today"?"기분 남긴 글":"기록한 날"}</span></div>
      <div class="mood-sum-item mood-sum-top">${topMood&&topMood.n?moodPillHTML(topMood.m.id):"<b>-</b>"}<span>가장 많은 기분</span></div>
    </div>`;
  /* 오늘: 시간순 기분 목록 (달력 없음) */
  const todayHTML=moodPeriod!=="today"?"":`
    <div class="stats-section-head"><span>오늘의 기분</span></div>
    <div class="stats-card mood-today-card">${todayList.length?todayList.map(t=>`
      <div class="mood-today-row"><span class="mood-today-time">${t.time}</span><span class="mood-today-pills">${moodPillsHTML(t.ids)}</span></div>`).join("")
      :'<div class="stats-empty mood-empty">오늘은 아직 기분 기록이 없어요.</div>'}</div>`;
  /* 최근 7일 흐름 + 연속 기록 (이번 달 화면에만) */
  const recentHTML=moodPeriod!=="month"||!hasAny?"":`
    <div class="stats-section-head"><span>최근 7일</span>${streak?`<span class="mood-streak">${streak}일 연속 기록 중</span>`:""}</div>
    <div class="stats-card mood-recent-card"><div class="mood-recent-row">${recent7.map(r=>{
      const m=moodDef(r.moodId);
      return `<span class="mood-recent-day${r.isToday?" today":""}"${m?` title="${r.key} · ${m.emoji}${m.label}"`:""}><small>${DAYS[r.weekday]}</small><i${m?` style="--tag-bg:${m.bg}"`:""}>${m?m.emoji:"·"}</i><small>${r.day}일</small></span>`;
    }).join("")}</div></div>`;
  /* 이번 달 달력 (이번 달 화면에만) */
  let calHTML="";
  if(moodPeriod==="month"){
    const first=new Date(cy,cm,1),startOffset=(first.getDay()-weekStart+7)%7;
    const daysInMonth=new Date(cy,cm+1,0).getDate();
    const weekNames=[...Array(7)].map((_,i)=>DAYS[(weekStart+i)%7]);
    let cells="";
    for(let i=0;i<startOffset;i++)cells+=`<span class="mood-cal-cell dim"></span>`;
    for(let d=1;d<=daysInMonth;d++){
      const k=`${cy}-${pad(cm+1)}-${pad(d)}`;
      const m=moodDef(byDay[k]);
      cells+=`<span class="mood-cal-cell${k===todayKey?" today":""}${k>todayKey?" future":""}"${m?` title="${k} · ${m.emoji}${m.label}" style="--tag-bg:${m.bg}"`:""}><small>${d}</small>${m?`<b>${m.emoji}</b>`:""}</span>`;
    }
    calHTML=`
    <div class="stats-section-head"><span>${cy}년 ${cm+1}월</span></div>
    <div class="stats-card mood-cal-card">
      <div class="mood-cal-week">${weekNames.map(w=>`<span>${w}</span>`).join("")}</div>
      <div class="mood-cal-grid">${cells}</div>
      <p class="note mood-cal-note">그날 가장 최근에 쓴 글의 첫 번째 기분이에요.</p>
    </div>`;
  }
  /* 전체: 그룹 비율 (긍정/애매·차분/부정/우울·가라앉음) */
  const groupHTML=moodPeriod!=="all"||!total?"":`
    <div class="stats-section-head"><span>그룹 비율</span></div>
    <div class="stats-card mood-group-card">
      <div class="mood-group-bar">${MOOD_GROUPS.filter(g=>groupCounts[g.id]>0).map(g=>`<i style="width:${groupCounts[g.id]/total*100}%;background:${g.fg}" title="${g.label} ${groupCounts[g.id]} · ${Math.round(groupCounts[g.id]/total*100)}%"></i>`).join("")}</div>
      <div class="mood-group-legend">${MOOD_GROUPS.map(g=>`
        <span class="mood-group-item${groupCounts[g.id]?"":" dim"}"><i style="background:${g.fg}"></i>${g.label}<b>${groupCounts[g.id]} · ${Math.round(groupCounts[g.id]/total*100)}%</b></span>`).join("")}
      </div>
    </div>`;
  /* 전체: 월별 흐름 (달마다 그룹 비율 막대 + 대표 기분). 한 달뿐이면 숨긴다. */
  const monthsHTML=moodPeriod!=="all"||months.length<2?"":`
    <div class="stats-section-head"><span>월별 흐름</span></div>
    <div class="stats-card mood-months-card">${months.map(mo=>{
      const top=moodDef(mo.topId);
      return `
      <div class="mood-month-row">
        <span class="mood-month-label">${mo.year===cy?`${mo.month}월`:`${mo.year}년 ${mo.month}월`}</span>
        <span class="mood-group-bar mood-month-bar">${MOOD_GROUPS.filter(g=>mo.groups[g.id]>0).map(g=>`<i style="width:${mo.groups[g.id]/mo.total*100}%;background:${g.fg}" title="${g.label} ${mo.groups[g.id]}"></i>`).join("")}</span>
        <span class="mood-month-top" title="대표 기분">${top?top.emoji:""}</span>
        <b class="mood-month-n">${mo.total}</b>
      </div>`;
    }).join("")}
      <p class="note mood-cal-note">막대는 긍정·애매·부정·우울 그룹 비율, 오른쪽은 그달 대표 기분이에요.</p>
    </div>`;
  /* 감정별 개수/비율 */
  const rows=MOODS.map((m,i)=>({m,n:counts[m.id],i})).sort((a,b)=>b.n-a.n||a.i-b.i);
  const maxN=Math.max(1,...rows.map(r=>r.n));
  const rowsHTML=total?rows.filter(r=>r.n>0).map(({m,n})=>`
    <div class="stats-hrow mood-hrow"><span class="stats-hlabel">${moodPillHTML(m.id)}</span><span class="stats-htrack"><i style="width:${Math.round(n/maxN*100)}%;background:${m.fg}"></i></span><b>${n} · ${Math.round(n/total*100)}%</b></div>`).join("")
    :'<div class="stats-empty mood-empty">아직 기분 기록이 없어요.</div>';
  /* 패턴: 오늘은 시간대별만, 이번 달/전체는 요일별+시간대별 (선택 기간 기준) */
  const weekOrder=[...Array(7)].map((_,i)=>(weekStart+i)%7);
  const bandHTML=`
      <div class="mood-pattern-label">시간대별 대표 기분</div>
      <div class="mood-band-row">${[["아침","5–11시"],["낮","11–17시"],["저녁","17–22시"],["밤","22–5시"]].map(([label,sub],i)=>{
        const t=bands[i];const m=t&&t.id?moodDef(t.id):null;
        return `<span class="mood-band"${m?` title="${label} · ${m.emoji}${m.label} ${t.n}번"`:""}><small>${label}</small>${m?moodPillHTML(m.id):'<span class="mood-band-none">기록 없음</span>'}<small class="mood-band-sub">${m?`${t.total}번 기록`:sub}</small></span>`;
      }).join("")}</div>`;
  const patternHTML=!total?"":`
    <div class="stats-section-head"><span>패턴</span></div>
    <div class="stats-card mood-pattern-card">${moodPeriod==="today"?"":`
      <div class="mood-pattern-label">요일별 대표 기분</div>
      <div class="mood-week-row">${weekOrder.map(w=>{
        const t=weekday[w];const m=t?moodDef(t.id):null;
        return `<span class="mood-week-day"${m?` title="${DAYS[w]}요일 · ${m.emoji}${m.label} ${t.n}번"`:""}><small>${DAYS[w]}</small><i${m?` style="--tag-bg:${m.bg}"`:""}>${m?m.emoji:"·"}</i></span>`;
      }).join("")}</div>`}${bandHTML}
    </div>`;
  page.innerHTML=`<div class="page-inner stats-inner mood-stats-inner">
    ${pageHead("감정 분석")}
    <div class="seg stats-seg">${seg}</div>
    ${summaryHTML}
    ${todayHTML}
    ${recentHTML}
    ${calHTML}
    ${groupHTML}
    ${monthsHTML}
    <div class="stats-section-head"><span>감정 비율</span></div>
    <div class="stats-card stats-hcard mood-ratio-card">${rowsHTML}</div>
    ${patternHTML}
  </div>`;
  bindBack(page,()=>renderSettings());
  page.querySelectorAll("[data-mood-period]").forEach(b=>b.onclick=()=>{
    moodPeriod=b.dataset.moodPeriod;
    renderMoodStats(false);
  });
  if(!show)page.scrollTop=scrollTop;
}


/* Face ID / Touch ID (WebAuthn 패스키, 플랫폼 인증기)
   자격증명 ID와 사용 여부는 이 기기 localStorage에만 저장한다.
   data/settings에 넣지 않으므로 GitHub 동기화·백업 파일에 포함되지 않는다. */
const BIO_OK="__bio_ok__";
let bioState=(()=>{const b=loadJSON(LS.bio,null);return{enabled:!!(b&&b.enabled&&b.credId),credId:(b&&typeof b.credId==="string")?b.credId:""}})();
let bioSupport=null; /* null=확인 중, true/false */
let bioSupportPromise=null;
function saveBio(){store.set(LS.bio,JSON.stringify(bioState))}
const bioLabel=()=>{const ua=navigator.userAgent||"";if(/iPhone|iPad|iPod/.test(ua))return"Face ID";if(/Macintosh|Mac OS/.test(ua))return navigator.maxTouchPoints>1?"Face ID":"Touch ID";return"생체 인증"};
const bioUsable=()=>!!(bioState.enabled&&bioState.credId&&settings().pinEnabled&&settings().pinHash);
function checkBioSupport(){
  if(bioSupport!==null)return Promise.resolve(bioSupport);
  if(!bioSupportPromise)bioSupportPromise=(async()=>{
    try{
      bioSupport=!!(window.isSecureContext&&window.PublicKeyCredential&&navigator.credentials&&navigator.credentials.create&&navigator.credentials.get
        &&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
    }catch{bioSupport=false}
    return bioSupport;
  })();
  return bioSupportPromise;
}
const b64urlEncode=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
function b64urlDecode(str){
  const b64=str.replace(/-/g,"+").replace(/_/g,"/");
  const bin=atob(b64+"=".repeat((4-b64.length%4)%4));
  return Uint8Array.from(bin,c=>c.charCodeAt(0));
}
async function registerBio(){
  if(!(await checkBioSupport()))return false;
  let cred;
  try{cred=await navigator.credentials.create({publicKey:{
    challenge:crypto.getRandomValues(new Uint8Array(32)),
    rp:{name:"일기",id:location.hostname},
    user:{id:crypto.getRandomValues(new Uint8Array(16)),name:"diary",displayName:"일기"},
    pubKeyCredParams:[{type:"public-key",alg:-7},{type:"public-key",alg:-257}],
    authenticatorSelection:{authenticatorAttachment:"platform",userVerification:"required",residentKey:"preferred"},
    timeout:60000,
    attestation:"none",
    excludeCredentials:bioState.credId?[{type:"public-key",id:b64urlDecode(bioState.credId)}]:[]
  }})}catch(e){
    /* 이미 이 기기에 등록된 자격증명이면 그대로 사용한다. */
    if(e&&e.name==="InvalidStateError"&&bioState.credId){bioState.enabled=true;saveBio();return true}
    throw e;
  }
  if(!cred||!cred.rawId)return false;
  bioState={enabled:true,credId:b64urlEncode(cred.rawId)};
  saveBio();
  return true;
}
async function authenticateBio(signal){
  /* 등록된 자격증명이 있으면 지원 확인을 기다리지 않고 바로 호출한다(실행 즉시 자동 호출).
     미지원·실패·취소는 호출 쪽에서 PIN 입력으로 폴백한다. */
  if(!bioState.credId||!window.PublicKeyCredential||!navigator.credentials||!navigator.credentials.get)return false;
  const cred=await navigator.credentials.get({
    signal,
    publicKey:{
      challenge:crypto.getRandomValues(new Uint8Array(32)),
      rpId:location.hostname,
      allowCredentials:[{type:"public-key",id:b64urlDecode(bioState.credId)}],
      userVerification:"required",
      timeout:60000
    }
  });
  return !!(cred&&cred.rawId&&b64urlEncode(cred.rawId)===bioState.credId);
}

/* PIN 잠금 (SHA-256 해시만 저장) */
async function hashPin(pin){
  try{
    const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("shh-diary:"+pin));
    return[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
  }catch{
    let h=0x811c9dc5;
    for(const ch of "shh-diary:"+pin){h^=ch.codePointAt(0);h=Math.imul(h,0x01000193)}
    return"fnv"+(h>>>0).toString(16);
  }
}
function pinPadHTML(){
  return[1,2,3,4,5,6,7,8,9].map(n=>`<button type="button" data-pin="${n}">${n}</button>`).join("")
    +`<span></span><button type="button" data-pin="0">0</button><button type="button" data-pin="del" aria-label="지우기">⌫</button>`;
}
function deferAfterUnlock(work){
  if(!afterUnlockWork){afterUnlockWork=work;return}
  const prev=afterUnlockWork;
  afterUnlockWork=()=>{prev();work()};
}
function hideLock(){
  const wasLocked=appLocked;
  appLocked=false;
  $("#lock").classList.add("hidden");
  document.documentElement.classList.remove("boot-locked","boot-dark");
  const cancel=document.getElementById("pinCancel");
  if(cancel)cancel.remove();
  const bioBtn=document.getElementById("bioBtn");
  if(bioBtn)bioBtn.classList.add("hidden");
  if(!wasLocked||(!afterUnlockWork&&!syncDeferred))return;
  const work=afterUnlockWork,shouldSync=syncDeferred;
  afterUnlockWork=null;syncDeferred=false;
  const run=()=>{
    /* 해제 직후 다시 잠금 화면이 떴다면 무거운 작업을 또 미룬다. */
    if(appLocked){
      if(work)deferAfterUnlock(work);
      syncDeferred=syncDeferred||shouldSync;
      return;
    }
    try{if(work)work()}finally{if(shouldSync)syncOnResume()}
  };
  /* 잠금 해제가 먼저 그려진 뒤 홈 렌더·동기화를 시작한다. */
  requestAnimationFrame(()=>requestAnimationFrame(run));
}
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
async function verifyPin(pin){
  /* 해시는 바로 계산하되, 네 번째 점이 화면에 그려진 뒤에만 잠금을 풀거나 흔든다. */
  const hashPromise=hashPin(pin);
  await nextPaint();
  return (await hashPromise)===settings().pinHash;
}
/* PIN 4자리 입력. 완료하면 잠금 화면을 그대로 둔 채 resolve(호출 쪽이 닫음), 취소하면 닫고 null. */
function pinEntry(title,{cancelable=false,bio=false}={}){
  return new Promise(resolve=>{
    appLocked=true;
    const lock=$("#lock");
    const src=mascotSrc();
    if(src!==lastLockMascotSrc){
      $("#lockMascot").innerHTML=mascotSVG();
      lastLockMascotSrc=src;
    }
    lock.querySelector(".lock-title").textContent=title;
    const dots=$("#pinDots"),pad=$("#pinPad");
    if(!pad.querySelector("[data-pin]"))pad.innerHTML=pinPadHTML();
    while(dots.children.length<4)dots.appendChild(document.createElement("span"));
    const dotEls=[...dots.children].slice(0,4);
    let pin="",done=false,completing=false,bioBusy=false,bioAbort=null;
    const draw=()=>dotEls.forEach((dot,i)=>dot.classList.toggle("fill",i<pin.length));
    draw();
    lock.classList.remove("hidden");
    let cancelBtn=document.getElementById("pinCancel");
    if(cancelable){
      if(!cancelBtn){
        cancelBtn=document.createElement("button");
        cancelBtn.id="pinCancel";cancelBtn.type="button";cancelBtn.textContent="취소";
        cancelBtn.style.cssText="margin-top:26px;color:var(--muted);padding:10px 22px";
        lock.appendChild(cancelBtn);
      }
      cancelBtn.onclick=()=>{if(!completing)finish(null)};
    }else if(cancelBtn)cancelBtn.remove();
    const bioBtn=document.getElementById("bioBtn");
    const tryBio=async()=>{
      if(done||completing||bioBusy)return;
      bioBusy=true;
      bioAbort=new AbortController();
      try{
        if(await authenticateBio(bioAbort.signal)&&!done&&!pin){completing=true;finish(BIO_OK)}
      }catch{/* 취소·실패하면 PIN 입력으로 폴백 (버튼으로 다시 시도 가능) */}
      finally{bioBusy=false}
    };
    if(bioBtn){
      if(bio&&bioUsable()){
        bioBtn.innerHTML=`${ICONS.faceid}<span>${bioLabel()}로 열기</span>`;
        bioBtn.classList.remove("hidden");
        bioBtn.onclick=tryBio;
        /* 실행 즉시 자동으로 한 번 호출한다. 이미 PIN을 누르기 시작했다면
           방해하지 않고 PIN 입력으로 폴백한다. 실패·취소 시에도 PIN 패드는
           그대로 남아 있고 버튼으로 다시 시도할 수 있다. */
        if(!pin&&!(window.__shhEarlyPin&&window.__shhEarlyPin.keys.length))tryBio();
      }else{
        bioBtn.classList.add("hidden");
        bioBtn.onclick=null;
      }
    }
    const clearPressed=()=>pad.querySelectorAll(".pin-pressed").forEach(b=>b.classList.remove("pin-pressed"));
    function finish(value){
      if(done)return;
      done=true;
      document.removeEventListener("keydown",onKey);
      pad.removeEventListener("pointerdown",onPointerDown);
      pad.removeEventListener("click",onClick);
      window.removeEventListener("pointerup",clearPressed);
      window.removeEventListener("pointercancel",clearPressed);
      clearPressed();
      if(bioAbort)bioAbort.abort();
      const bb=document.getElementById("bioBtn");
      if(bb){bb.classList.add("hidden");bb.onclick=null}
      if(value===null)hideLock();
      resolve(value);
    }
    function press(key){
      if(done||completing)return;
      if(bioAbort)bioAbort.abort();
      if(key==="del")pin=pin.slice(0,-1);
      else if(pin.length<4)pin+=key;
      draw();
      if(pin.length===4){
        completing=true;
        finish(pin);
      }
    }
    const onKey=e=>{
      if(/^[0-9]$/.test(e.key))press(e.key);
      else if(e.key==="Backspace")press("del");
      else if(e.key==="Escape"&&cancelable&&!completing)finish(null);
    };
    /* click(손을 뗀 뒤)이 아니라 pointerdown(닿는 순간)에 입력해 첫 터치부터 바로 반응한다. */
    const onPointerDown=e=>{
      const button=e.target.closest&&e.target.closest("[data-pin]");
      if(!button||done||completing)return;
      e.preventDefault();
      button.classList.add("pin-pressed");
      press(button.dataset.pin);
    };
    const onClick=e=>{
      /* 포인터 입력은 pointerdown에서 이미 처리했다. 키보드 Enter/Space만 click으로 받는다. */
      if(e.detail!==0)return;
      const button=e.target.closest&&e.target.closest("[data-pin]");
      if(button)press(button.dataset.pin);
    };
    document.addEventListener("keydown",onKey);
    pad.addEventListener("pointerdown",onPointerDown);
    pad.addEventListener("click",onClick);
    window.addEventListener("pointerup",clearPressed);
    window.addEventListener("pointercancel",clearPressed);
    /* app.js가 준비되기 전에 눌린 첫 입력도 버리지 않고 이어받는다. */
    if(window.__shhEarlyPin){
      const earlyKeys=window.__shhEarlyPin.keys.splice(0);
      window.__shhEarlyPin.stop();
      window.__shhEarlyPin=null;
      earlyKeys.forEach(press);
    }
  });
}
function shakeLock(){
  const dots=$("#pinDots");
  dots.classList.remove("shake");
  void dots.offsetWidth;
  dots.classList.add("shake");
}
async function setupLock(){
  if(!(settings().pinEnabled&&settings().pinHash))return;
  while(true){
    const pin=await pinEntry("비밀번호를 입력해 주세요",{bio:true});
    if(pin===BIO_OK||(pin!==null&&await verifyPin(pin)))break;
    shakeLock();
  }
  hideLock();
}
async function askPin(title="비밀번호를 입력해 주세요"){
  const pin=await pinEntry(title,{cancelable:true,bio:true});
  if(pin===null)return false;
  const ok=pin===BIO_OK||await verifyPin(pin);
  if(!ok){
    shakeLock();
    await new Promise(r=>setTimeout(r,380));
    hideLock();
    toast("비밀번호가 달라요.");
    return false;
  }
  hideLock();
  return true;
}
async function createPin(){
  const p1=await pinEntry("새 비밀번호를 입력해 주세요",{cancelable:true});
  if(p1===null)return null;
  await nextPaint();
  const p2=await pinEntry("한 번 더 입력해 주세요",{cancelable:true});
  if(p2===null)return null;
  await nextPaint();
  hideLock();
  if(p1!==p2){toast("비밀번호가 서로 달라요.");return null}
  return hashPin(p1);
}

/* GitHub 동기화: {folder}/{name}/diary.json + {folder}/{name}/media/{id}.확장자 */
const isConfigured=()=>!!(config.name&&config.token&&(!githubOwner||githubOwner===currentAccount));
const dataPath=()=>`${config.folder}/${config.name}/diary.json`;
function mediaExt(m){
  const fromName=(m.name||"").match(/\.([a-zA-Z0-9]+)$/);
  if(fromName)return fromName[1].toLowerCase();
  return((m.mime||"image/jpeg").split("/")[1]||"jpg").replace("jpeg","jpg");
}
const mediaPath=m=>`${config.folder}/${config.name}/media/${m.id}.${mediaExt(m)}`;
async function githubRequest(path,{method="GET",body=null}={}){
  const encoded=path.split("/").map(encodeURIComponent).join("/");
  const url=`https://api.github.com/repos/${config.repoFullName}/contents/${encoded}`
    +(method==="GET"?`?ref=${encodeURIComponent(config.branch)}`:"");
  const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),45000);
  let res;
  try{res=await fetch(url,{
    method,signal:ctl.signal,
    headers:{
      Authorization:`Bearer ${config.token}`,
      Accept:"application/vnd.github+json",
      "X-GitHub-Api-Version":"2022-11-28",
      ...(body?{"Content-Type":"application/json"}:{})
    },
    body:body?JSON.stringify(body):undefined
  });}finally{clearTimeout(timer)}
  if(res.status===404)return null;
  if(!res.ok){
    let msg="";try{msg=(await res.json()).message||""}catch{}
    throw new Error(`GitHub ${res.status} ${msg}`.trim());
  }
  return res.json();
}
function b64encode(str){
  const bytes=new TextEncoder().encode(str);
  let bin="";
  for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return btoa(bin);
}
function b64decode(b64){
  const bin=atob(String(b64).replace(/\s/g,""));
  const bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
function b64ToBytes(b64){
  const bin=atob(String(b64).replace(/\s/g,""));
  const bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return bytes;
}
/* 파일이 1MB를 넘으면 Contents API GET이 content를 비워서 준다.
   그때는 git blob으로 본문을 받아와야 충돌 복구·pull이 깨지지 않는다. */
async function githubBlobBytes(sha){
  const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),45000);
  try{
    const res=await fetch(`https://api.github.com/repos/${config.repoFullName}/git/blobs/${sha}`,{
      signal:ctl.signal,
      headers:{Authorization:`Bearer ${config.token}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"}
    });
    if(!res.ok)throw new Error(`GitHub blob ${res.status}`);
    const j=await res.json();
    if(!j.content)throw new Error("blob content empty");
    return b64ToBytes(j.content);
  }finally{clearTimeout(timer)}
}
async function fetchRemoteData(){
  const res=await githubRequest(dataPath());
  if(!res)return null;
  if(res.content)return{data:normalizeData(JSON.parse(b64decode(res.content))),sha:res.sha};
  if(res.sha){
    const bytes=await githubBlobBytes(res.sha);
    return{data:normalizeData(JSON.parse(new TextDecoder().decode(bytes))),sha:res.sha};
  }
  return null;
}
function fetchMedia(m){
  if(!m||mediaSrc(m))return Promise.resolve(mediaSrc(m));
  if(!m.path||!isConfigured())return hydrateMedia(m);
  if(m._fetching)return m._fetching;
  m._fetching=(async()=>{
    try{
      const res=await githubRequest(m.path);
      if(!res||(!res.content&&!res.sha))throw new Error("media not found");
      const bytes=res.content?b64ToBytes(res.content):await githubBlobBytes(res.sha);
      const blob=new Blob([bytes],{type:m.mime||"application/octet-stream"});
      await storeMediaBody(m,blob);
      const url=mediaURLCache.get(m.id)||cacheMediaBlob(m,blob);
      if(appLocked)deferAfterUnlock(()=>{renderHome(false);refreshOpenPages()});
      else{renderHome(false);refreshOpenPages()}
      return url;
    }catch(err){
      console.warn(err);
      return"";
    }finally{
      delete m._fetching;
    }
  })();
  return m._fetching;
}
async function uploadMedia(m){
  const blob=await mediaBlob(m);
  if(!blob)return m.path||"";
  const path=mediaPath(m);
  const existing=await githubRequest(path).catch(()=>null);
  const dataUrl=await blobToDataUrl(blob);
  const body={
    message:`일기 미디어 ${m.id}`,
    content:String(dataUrl).split(",")[1]||"",
    branch:config.branch
  };
  if(existing&&existing.sha)body.sha=existing.sha;
  await githubRequest(path,{method:"PUT",body});
  await storeMediaBody(m,blob);
  m.path=path;
  delete m.dataUrl;
  return path;
}
/* id 기준 최신 updatedAt 우선, 삭제 기록(deleted) 반영 */
function mergeData(local,remote){
  const deleted={};
  [remote.deleted||{},local.deleted||{}].forEach(src=>{
    Object.entries(src).forEach(([id,at])=>{
      if(!deleted[id]||new Date(at)>new Date(deleted[id]))deleted[id]=at;
    });
  });
  const byId=new Map();
  [...(remote.entries||[]),...(local.entries||[])].forEach(e=>{
    const cur=byId.get(e.id);
    const at=new Date(e.updatedAt||e.createdAt),curAt=cur?new Date(cur.updatedAt||cur.createdAt):null;
    if(!cur||at>curAt)byId.set(e.id,e);
  });
  const entries=[...byId.values()].filter(e=>{
    const del=deleted[e.id];
    return!del||new Date(e.updatedAt||e.createdAt)>new Date(del);
  });
  const localNewer=new Date(local.updatedAt||0)>=new Date(remote.updatedAt||0);
  return normalizeData({
    version:1,
    updatedAt:localNewer?(local.updatedAt||""):(remote.updatedAt||""),
    entries,deleted,
    settings:localNewer?local.settings:remote.settings
  });
}
async function pullRemote(silent=false){
  if(appLocked){syncDeferred=true;return false}
  if(!isConfigured()||syncing)return false;
  syncing=true;syncState="syncing";updateSyncStatusUI();
  try{
    const remote=await fetchRemoteData();
    lastPullAt=Date.now();
    if(remote){
      remoteSha=remote.sha;
      data=mergeData(data,remote.data);
      applySettings();renderHome(false);refreshOpenPages();saveLocal();
      migrateAndHydrateMedia().catch(()=>{});
      if(!silent)toast("동기화했어요.");
    }else if(!silent)toast("원격에 아직 데이터가 없어요.");
    lastSyncAt=new Date().toISOString();
    syncState=dirty?"pending":"idle";
    return true;
  }catch(err){
    console.warn(err);
    syncState=dirty?"error":"idle";
    if(!silent)toast("동기화에 실패했어요. 이름·토큰을 확인해 주세요.");
    if(dirty)scheduleRetry();
    return false;
  }finally{
    syncing=false;updateSyncStatusUI();
  }
}
function syncPayload(stripMediaData=false){
  const payload=JSON.parse(JSON.stringify(data));
  if(payload.settings){
    delete payload.settings.bioEnabled;delete payload.settings.bioCredId;delete payload.settings.credId;
    (payload.settings.customFonts||[]).forEach(f=>{if(f&&f.path)delete f.dataUrl});
    if(payload.settings.customFont&&payload.settings.customFont.path)delete payload.settings.customFont.dataUrl;
  }
  payload.entries.forEach(e=>{
    delete e._revealed;
    (e.media||[]).forEach(m=>{delete m._fetching;delete m._hydrating;if(m.path||stripMediaData)delete m.dataUrl});
  });
  return payload;
}
async function pushRemote(){
  if(appLocked){syncDeferred=true;return false}
  if(!isConfigured())return false;
  if(syncing){schedulePush(1000);return false}
  syncing=true;syncState="syncing";updateSyncStatusUI();
  const revAtStart=dataRev;
  try{
    for(let attempt=0;attempt<2;attempt++){
      /* 미디어 하나가 실패해도 일기 글 동기화까지 막히지 않게 따로 잡는다.
         실패한 미디어는 dirty를 남겨 자동 재시도로 다시 올린다. */
      let mediaFailed=false;
      for(const e of data.entries)
        for(const m of e.media||[])
          if(!m.path&&(m.dataUrl||mediaURLCache.has(m.id)||m.size)){try{await uploadMedia(m)}catch(err){mediaFailed=true;console.warn(err)}}
      data.updatedAt=new Date().toISOString();
      const body={
        message:`일기 동기화 ${dateKey(new Date())} ${fmtTime(new Date())}`,
        content:b64encode(JSON.stringify(syncPayload(true))),
        branch:config.branch
      };
      if(remoteSha)body.sha=remoteSha;
      try{
        const res=await githubRequest(dataPath(),{method:"PUT",body});
        remoteSha=(res.content&&res.content.sha)||remoteSha;
        lastSyncAt=new Date().toISOString();
        if(dataRev===revAtStart&&!mediaFailed){
          dirty=false;pushRetryDelay=0;syncState="idle";
        }else{
          dirty=true;syncState="pending";
        }
        saveLocal();renderHome(false);
        if(dirty){
          if(dataRev!==revAtStart)schedulePush(800); /* 올리는 동안 새 변경이 생김 */
          else scheduleRetry(); /* 미디어 업로드 실패 */
        }
        return !dirty;
      }catch(err){
        if(attempt===1)throw err;
        /* sha 충돌 등: 원격을 받아 합친 뒤 한 번 더 시도 */
        const remote=await fetchRemoteData();
        if(!remote)throw err;
        remoteSha=remote.sha;
        data=mergeData(data,remote.data);
        applySettings();
      }
    }
    return false;
  }catch(err){
    console.warn(err);
    dirty=true;syncState="error";
    saveLocal();
    scheduleRetry(); /* 실패해도 여기서 끝나지 않고 자동으로 다시 시도 */
    return false;
  }finally{
    syncing=false;updateSyncStatusUI();
  }
}
async function syncNow(){
  if(config.name&&config.token&&githubOwner&&githubOwner!==currentAccount){
    toast("다른 계정에서 설정한 동기화예요. 그 계정으로 로그인해 주세요.");return false;
  }
  if(!isConfigured()){toast("이름·토큰을 먼저 입력해 주세요.");return false}
  if(syncing){toast("동기화 중…");schedulePush(800);return false}
  clearTimeout(pushTimer);pushTimer=null;pushRetryDelay=0;
  toast("동기화 중…");
  const pulled=await pullRemote(true);
  const pushed=await pushRemote();
  if(!dirty&&(pulled||pushed))toast("동기화했어요.");
  else if(dirty)toast("아직 올리지 못했어요. 자동으로 다시 시도할게요.");
  else toast("동기화에 실패했어요. 이름·토큰을 확인해 주세요.");
  updateSyncStatusUI();
  return !dirty;
}
function schedulePush(delay=2500){
  if(appLocked){syncDeferred=true;clearTimeout(pushTimer);pushTimer=null;return}
  if(!isConfigured()||!dirty)return;
  clearTimeout(pushTimer);
  pushTimer=setTimeout(()=>{
    pushTimer=null;
    if(syncing){schedulePush(1000);return}
    if(dirty)pushRemote();
  },delay);
}
function scheduleRetry(){
  if(!isConfigured()||!dirty)return;
  pushRetryDelay=pushRetryDelay?Math.min(pushRetryDelay*2,60000):5000;
  schedulePush(pushRetryDelay);
}
function syncStatusText(){
  if(config.name&&config.token&&githubOwner&&githubOwner!==currentAccount)
    return "다른 계정에서 설정한 동기화예요. 그 계정으로 로그인하면 다시 동기화돼요.";
  if(!isConfigured())return "이름·토큰을 입력하면 기기끼리 같은 일기를 볼 수 있어요. 토큰은 이 기기에만 저장돼요.";
  if(syncState==="syncing")return "동기화 중…";
  if(dirty&&syncState==="error")return `아직 올리지 않은 변경이 있어요 · 자동으로 다시 시도할게요${lastSyncAt?` · 마지막 동기화 ${fmtTime(lastSyncAt)}`:""}`;
  if(dirty)return "아직 올리지 않은 변경이 있어요 · 곧 자동으로 올라가요";
  return `연결됨${lastSyncAt?` · 마지막 동기화 ${fmtTime(lastSyncAt)}`:" · 동기화 완료"}`;
}
function updateSyncStatusUI(){
  const el=document.getElementById("syncStatus");
  if(el)el.textContent=syncStatusText();
}
/* 앱을 다시 열거나 화면으로 돌아왔을 때: 올릴 게 있으면 바로 올리고,
   없으면 1분에 한 번만 원격을 확인한다. */
function syncOnResume(){
  if(appLocked){syncDeferred=true;return}
  if(isConfigured()&&!syncing){
    if(dirty)schedulePush(300);
    else if(Date.now()-lastPullAt>=60000)
      pullRemote(true).then(()=>{if(dirty)schedulePush(300)});
  }
  if(googleLoggedIn()){
    if(driveDirty)scheduleDriveSync(300);
    else if(Date.now()-lastDrivePullAt>=60000)driveSyncNow().catch(()=>{});
  }
  maybeAutoRenewGoogle(); /* 만료 임박/만료 시 자동 재연결 */
}

/* v230: 계정 전환 — 현재 계정 데이터를 저장하고 대상 계정 데이터를 불러온다.
   미디어 본문(IndexedDB)은 기기 캐시로 공유하지만, 글 목록이 계정별로
   분리돼 있어 다른 계정 글·사진은 화면에 나타나지 않는다. */
function switchAccount(acct){
  if(acct===currentAccount)return false;
  saveLocal();
  currentAccount=acct;
  data=loadData(acct);
  remoteSha=store.get(accountShaKey(acct))||"";
  dirty=store.get(accountDirtyKey(acct))==="1";
  driveDirty=store.get(accountDriveDirtyKey(acct))==="1"||dirty;
  lastDriveSyncAt=store.get(accountDriveSyncAtKey(acct))||"";
  lastSyncAt="";lastPullAt=0;dataRev++;
  syncState=dirty?"pending":"idle";
  drivePulledAccount="";driveSyncState=driveDirty?"pending":"idle";
  replyTo=null;editingId=null;selecting=false;selected=new Set();
  sessionRevealed.clear();
  if(typeof renderReplyBar==="function")renderReplyBar();
  applySettings();
  if(!appLocked){renderHome(false);refreshOpenPages()}
  refreshSettings();
  migrateAndHydrateMedia().catch(()=>{});
  updateSyncStatusUI();updateDriveStatusUI();
  return true;
}

/* v230: 구글 로그인 / 드라이브 자동 동기화.
   - 로그인 상태에서는 변경 시 디바운스로 자동 업로드하고, 앱을 열 때·로그인할 때·
     화면으로 돌아올 때 자동으로 받아 병합한 뒤 올린다. 수동 버튼은 보조로만 둔다.
   - 올리기 전에는 항상 먼저 받아 병합한다. 그래야 삭제 전파(미디어 파일 정리)가
     다른 기기에서 올린 파일을 지우지 않는다.
   - 삭제는 data.deleted tombstone이 diary.json으로 전파되고, 참조되지 않는
     media-* 파일은 드라이브에서도 삭제한다.
   - 드라이브 파일은 appDataFolder(앱 전용 숨은 폴더)에만 둔다.
   - 클라이언트 ID는 공개 식별자라 상수에 박아 둔다. 보안 비밀(secret)은 넣지 않는다.
   - 액세스 토큰은 메모리에만 둔다. 만료되면 조용히 재로그인을 시도하고,
     안 되면 프로필을 남긴 채 다시 로그인을 유도한다. */
const GOOGLE_CLIENT_ID="72183755429-n2dr2609nhvv919ketdkhda0qsfegcia.apps.googleusercontent.com";
const GOOGLE_SCOPES="openid email profile https://www.googleapis.com/auth/drive.appdata";
let googleAccessToken="",googleTokenExpiry=0,googleBusy=false,googleTokenTimer=null;
let googleDriveScopeOk=true,driveLastError="";
/* v244: 액세스 토큰(1시간)을 기기에만 저장해 앱을 다시 열어도 만료 전에는
   바로 자동 동기화한다. 만료·로그아웃·401이면 지운다. */
const GOOGLE_TOKEN_KEY="shhDiary.googleToken.v1";
/* v246: 토큰 유지 버그 수정.
   - 로그인 실패(팝업 닫기·네트워크 오류)로 기존 유효 토큰까지 지우지 않는다.
   - 만료 시각이 지났어도 실제 동기화가 401로 실패하기 전에는 "다시 연결"로
     고정하지 않는다. 만료 5분 전~직후에는 상태만 유지하고 동기화를 시도해
     서버 판정을 받는다(만료 계산에 이미 60초 여유를 뒀다).
   - 프로필 저장이 꼬였어도 토큰만으로 복원하고, 프로필은 userinfo로 채운다. */
let googleAuthFailed=false;
/* v250: 자동 재연결 상태. 사용자가 자동 팝업을 닫으면 하루 동안 자동 시도를
   멈추고(수동 버튼은 항상 가능), 실패가 반복되면 쿨다운을 둔다. */
let googleAutoRenewAt=0,googleGestureArmed=false;
let googleAutoSuppressedUntil=Number(store.get("shhDiary.googleAutoSuppress.v1"))||0;
function saveGoogleToken(){
  if(!googleAccessToken)return;
  try{store.set(GOOGLE_TOKEN_KEY,JSON.stringify({token:googleAccessToken,expiry:googleTokenExpiry,scopeOk:googleDriveScopeOk,email:(googleConfig.profile&&googleConfig.profile.email)||""}))}catch{}
}
function clearGoogleToken(){googleAccessToken="";googleTokenExpiry=0;store.del(GOOGLE_TOKEN_KEY)}
function armGoogleTokenTimer(){
  clearTimeout(googleTokenTimer);
  if(!googleTokenExpiry)return;
  /* v250: 만료 5분 전에 미리 자동 갱신을 시도해, 앱을 쓰는 동안에는
     토큰이 끊기지 않게 굴린다. 실패하면 첫 탭에서 다시 시도한다. */
  googleTokenTimer=setTimeout(()=>{
    updateDriveStatusUI();
    maybeAutoRenewGoogle();
  },Math.max(1000,googleTokenExpiry-5*60*1000-Date.now()));
}
function restoreGoogleToken(){
  try{
    const saved=JSON.parse(store.get(GOOGLE_TOKEN_KEY)||"null");
    if(!saved||!saved.token)return false;
    const expiry=Number(saved.expiry)||0;
    /* 만료 후 5분까지는 복원해 동기화를 시도한다. 그보다 오래됐으면 정리. */
    if(expiry<=Date.now()-5*60*1000){store.del(GOOGLE_TOKEN_KEY);return false}
    const profileEmail=googleConfig.profile&&googleConfig.profile.email;
    if(saved.email&&profileEmail&&saved.email.toLowerCase()!==profileEmail.toLowerCase())return false;
    googleAccessToken=saved.token;googleTokenExpiry=expiry;
    googleDriveScopeOk=saved.scopeOk!==false;
    googleAuthFailed=false;
    armGoogleTokenTimer();
    return true;
  }catch{return false}
}
restoreGoogleToken();
/* 다른 탭/창에서 로그인·로그아웃하면 이 창도 토큰 상태를 맞춘다. */
window.addEventListener("storage",e=>{
  if(e.key!==GOOGLE_TOKEN_KEY)return;
  if(e.newValue){if(restoreGoogleToken()){updateDriveStatusUI();refreshSettingsIfIdle()}}
  else{googleAccessToken="";googleTokenExpiry=0;updateDriveStatusUI();refreshSettingsIfIdle()}
});
function googleScopeHasDrive(scopeStr){
  return String(scopeStr||"").split(/\s+/).includes("https://www.googleapis.com/auth/drive.appdata");
}
function driveErrorText(err){
  const st=err&&err.status;
  if(st===401)return "로그인이 만료됐어요";
  if(st===403)return "드라이브 권한이 없어요";
  if(st===404)return "드라이브 파일을 찾지 못했어요";
  if(st===429)return "요청이 많아 잠시 뒤 다시 시도해요";
  if(st>=500)return "구글 쪽 오류예요 · 잠시 뒤 다시 시도해요";
  if(err instanceof TypeError)return "연결을 확인해 주세요";
  return "자동으로 다시 시도해요";
}
let driveSyncing=false,driveSyncQueued=false,driveTimer=null,driveRetryDelay=0;
let driveSyncState=driveDirty?"pending":"idle",drivePulledAccount="",lastDrivePullAt=0;
let silentLoginTriedAt=0,silentLoginPending=false,silentLoginFailed=false;
/* 토큰이 있고 실제 인증 실패가 없으면 연결된 것으로 본다.
   만료 시각을 살짝 넘겨도 동기화를 시도해 서버 판정을 받는다. */
const googleLoggedIn=()=>!!(googleAccessToken&&!googleAuthFailed&&Date.now()<googleTokenExpiry+5*60*1000);
function saveGoogleConfig(){store.set(LS.google,JSON.stringify({profile:googleConfig.profile||null}))}
function driveStatusText(){
  if(driveSyncState==="syncing")return "동기화 중이에요…";
  if(driveSyncState==="error")return `동기화 실패 · ${driveLastError||"자동으로 다시 시도해요"}`;
  if(driveDirty)return "곧 자동으로 올라가요";
  if(lastDriveSyncAt)return `마지막 동기화 ${fmtTime(lastDriveSyncAt)}`;
  return "자동 동기화 켜짐";
}
function googleStatusText(){
  const p=googleConfig.profile;
  if(googleLoggedIn()&&p&&!googleDriveScopeOk)return "드라이브 권한이 필요해요";
  if(googleLoggedIn()&&p)return driveStatusText();
  if(p)return "자동으로 다시 연결해요";
  return "";
}
function refreshSettingsIfIdle(){
  const ae=document.activeElement;
  if(ae&&(/INPUT|TEXTAREA/.test(ae.tagName)||ae.isContentEditable))return;
  refreshSettings();
}
function updateDriveStatusUI(){
  const el=document.getElementById("googleStatus");
  if(el)el.textContent=googleStatusText();
  const btn=document.getElementById("driveSyncNowBtn");
  if(btn)btn.disabled=driveSyncing||googleBusy;
}
let googleScriptPromise=null;
function loadGoogleScript(){
  if(window.google&&google.accounts&&google.accounts.oauth2)return Promise.resolve();
  if(googleScriptPromise)return googleScriptPromise;
  googleScriptPromise=new Promise((resolve,reject)=>{
    const s=document.createElement("script");
    s.src="https://accounts.google.com/gsi/client";
    s.async=true;s.defer=true;
    s.onload=()=>resolve();
    s.onerror=()=>{googleScriptPromise=null;reject(new Error("gis load"))};
    document.head.appendChild(s);
  });
  return googleScriptPromise;
}
async function googleLogin({silent=false,forceConsent=false,auto=false}={}){
  if(googleBusy)return false;
  googleBusy=true;
  const prevToken=googleAccessToken,prevExpiry=googleTokenExpiry,prevScopeOk=googleDriveScopeOk;
  try{
    await loadGoogleScript();
    const requestToken=prompt=>new Promise((resolve,reject)=>{
      let settled=false,timer=null;
      const done=(fn,v)=>{if(settled)return;settled=true;clearTimeout(timer);fn(v)};
      const client=google.accounts.oauth2.initTokenClient({
        client_id:GOOGLE_CLIENT_ID,
        scope:GOOGLE_SCOPES,
        /* v250: 이미 로그인한 계정이 있으면 login_hint로 그 계정을 지정하고
           prompt:""로 요청한다. 동의가 이미 돼 있으면 계정 선택/동의 화면
           없이 팝업이 열렸다 바로 닫히며 토큰만 재발급된다.
           (prompt:"none"은 v238에서 iPhone 500 화면을 만들었고,
            select_account는 매번 계정 선택을 강제해 재로그인이 반복됐다) */
        ...((googleConfig.profile&&googleConfig.profile.email)?{login_hint:googleConfig.profile.email}:{}),
        callback:resp=>{
          if(resp&&resp.access_token)done(resolve,resp);
          else done(reject,new Error((resp&&resp.error)||"no token"));
        },
        error_callback:err=>done(reject,new Error((err&&err.type)||"oauth error"))
      });
      client.requestAccessToken({prompt});
      timer=setTimeout(()=>done(reject,new Error("oauth timeout")),120000);
    });
    let token=await requestToken(forceConsent?"consent":(googleConfig.profile?"":"select_account"));
    /* 드라이브 권한이 빠진 채 동의됐으면(체크 해제 등) 동기화가 403으로
       계속 실패한다. 동의 화면을 한 번 더 띄워 권한을 받는다. */
    if(!googleScopeHasDrive(token.scope)){
      token=await requestToken("consent");
    }
    googleDriveScopeOk=googleScopeHasDrive(token.scope);
    silentLoginFailed=false;googleAuthFailed=false;
    googleAccessToken=token.access_token;
    googleTokenExpiry=Date.now()+((Number(token.expires_in)||3600)-60)*1000;
    saveGoogleToken();
    armGoogleTokenTimer();
    const res=await fetch("https://www.googleapis.com/oauth2/v3/userinfo",{
      headers:{Authorization:`Bearer ${googleAccessToken}`}
    });
    if(!res.ok)throw new Error("userinfo "+res.status);
    const u=await res.json();
    const profile={sub:u.sub||"",name:u.name||"",email:u.email||"",picture:u.picture||""};
    const acct=accountKeyForProfile(profile);
    const firstSeen=!seenAccounts.includes(acct);
    const prevAccount=currentAccount;
    googleConfig.profile=profile;
    saveGoogleConfig();
    saveGoogleToken(); /* 프로필 이메일까지 포함해 다시 저장 */
    if(acct!==currentAccount){
      /* 게스트로 쓰던 일기는 이 기기에서 처음 로그인하는 계정에만 복사해 이어받는다.
         게스트 원본은 지우지 않는다. 이미 쓰던 계정이면 계정 데이터만 보여 준다. */
      if(firstSeen&&prevAccount==="guest"&&seenAccounts.length===0&&store.get(accountDataKey(acct))==null&&data.entries.length)
        store.set(accountDataKey(acct),JSON.stringify(localDataPayload()));
      switchAccount(acct);
      if(firstSeen&&prevAccount==="guest"&&seenAccounts.length===0){driveDirty=true;saveLocal();cleanGuestCopies([data])}
    }
    markAccountSeen(acct);
    try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}catch{}
    if(!silent&&!auto)toast("구글 계정으로 로그인했어요.");
    refreshSettingsIfIdle();updateDriveStatusUI();
    /* v244: 로그인 직후 바로 받아 병합+올리기까지 끝낸다.
       실패하면 이유를 상태 문구와 토스트로 알려 준다. */
    googleBusy=false;
    if(googleDriveScopeOk){
      const ok=await driveSyncNow();
      if(!ok&&driveSyncState==="error"&&!silent&&!auto)
        toast(`드라이브 동기화에 실패했어요 · ${driveLastError||"잠시 뒤 다시 시도해 주세요"}`);
    }else if(!silent&&!auto)toast("드라이브 권한이 필요해요. 지금 동기화를 눌러 주세요.");
    refreshSettingsIfIdle();updateDriveStatusUI();
    return true;
  }catch(err){
    console.warn(err);
    /* 팝업 닫기·네트워크 오류 같은 로그인 실패로 기존 유효 토큰까지
       지우지 않는다. 새 토큰을 받았던 경우에만 이전 상태로 되돌린다. */
    if(prevToken&&prevExpiry>Date.now()){
      googleAccessToken=prevToken;googleTokenExpiry=prevExpiry;googleDriveScopeOk=prevScopeOk;
      saveGoogleToken();armGoogleTokenTimer();
    }else if(!prevToken){
      googleAccessToken="";googleTokenExpiry=0;
    }
    if(!silent&&!auto)toast("구글 로그인에 실패했어요. 잠시 뒤 다시 시도해 주세요.");
    updateDriveStatusUI();
    return false;
  }finally{
    googleBusy=false;
    refreshSettingsIfIdle();updateDriveStatusUI();
  }
}
/* v238: 앱 열 때·설정 열 때·토큰 만료 때 조용한 재로그인을 먼저 시도해
   만료 문구가 뜨지 않게 한다. 실패했을 때만 짧게 안내하고,
   지금 동기화 버튼이 재로그인(조용히 → 안 되면 계정 선택)을 시도한다. */
function armGoogleGestureRenew(){
  if(googleGestureArmed)return;
  googleGestureArmed=true;
  const onTap=()=>{
    document.removeEventListener("pointerdown",onTap,true);
    googleGestureArmed=false;
    /* 첫 탭이 사용자 제스처라 팝업 차단을 피할 수 있다. */
    setTimeout(()=>maybeAutoRenewGoogle(true),0);
  };
  document.addEventListener("pointerdown",onTap,true);
}
/* v250: 자동 재연결. 앱 열 때/화면 복귀/설정 열 때/만료 5분 전에 시도한다.
   - 토큰이 아직 살아 있으면 아무것도 하지 않는다.
   - 프로필이 없으면(한 번도 로그인 안 함) 자동 시도하지 않는다.
   - 잠금(PIN) 중이거나 화면이 숨겨져 있으면 미룬다.
   - 자동 팝업이 차단되거나 실패하면 첫 탭에서 한 번 더 시도한다.
   - 사용자가 자동 팝업을 닫으면 하루 동안 자동 시도를 멈춘다. */
async function maybeAutoRenewGoogle(fromGesture=false){
  if(!googleConfig.profile||googleBusy||appLocked)return false;
  if(document.visibilityState&&document.visibilityState!=="visible")return false;
  if(googleLoggedIn()&&Date.now()<googleTokenExpiry-5*60*1000)return false;
  if(Date.now()<googleAutoSuppressedUntil)return false;
  if(!fromGesture&&Date.now()-googleAutoRenewAt<10*60*1000){armGoogleGestureRenew();return false}
  googleAutoRenewAt=Date.now();
  const ok=await googleLogin({auto:true});
  if(!ok&&!fromGesture)armGoogleGestureRenew();
  updateDriveStatusUI();refreshSettingsIfIdle();
  return ok;
}
function maybeSilentGoogleLogin(force=false){
  return maybeAutoRenewGoogle(false);
}
function googleLogout(){
  saveLocal();
  cleanGuestCopies([data],{clearProfile:true});
  clearTimeout(driveTimer);driveTimer=null;
  clearTimeout(googleTokenTimer);googleTokenTimer=null;
  clearGoogleToken();googleDriveScopeOk=true;driveLastError="";googleAuthFailed=false;
  googleConfig.profile=null;saveGoogleConfig();
  googleAutoSuppressedUntil=0;store.del("shhDiary.googleAutoSuppress.v1");
  driveQuota=null;driveQuotaFailed=false;driveQuotaAccount="";
  drivePulledAccount="";driveSyncState="idle";
  /* 권한 자체를 해지(revoke)하지 않는다. 해지하면 다시 로그인할 때마다
     동의 화면이 반복된다. 이 기기에서만 로그아웃하고 게스트 데이터로 바꾼다. */
  switchAccount("guest");
  toast("구글 계정에서 로그아웃했어요.");
  refreshSettings();
}

/* v233: 로그인 버튼을 설정 맨 위에 바로 배치 — 누르면 곧장 구글 계정 선택으로 이어진다.
   계정 선택 화면 자체는 구글이 띄우는 화면이라 앱에서 만들지 않는다. */
const GOOGLE_G_SVG=`<svg class="google-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>`;

/* v230: 프로필 수정 — 왼쪽 프로필 이미지를 누르면 이름·이미지를 바꿀 수 있다.
   이름과 이미지는 계정 데이터(settings)에 저장돼 드라이브/GitHub로 동기화된다. */
function openGoogleProfileSheet(){
  const gp=googleConfig.profile;
  const body=openSheet(`<h2>프로필</h2>
    <div class="profile-sheet-head">
      <button class="profile-avatar-btn" id="profileAvatarBtn" type="button" aria-label="프로필 이미지 변경">
        <img src="${esc(profileImageSrc())}" alt="프로필" referrerpolicy="no-referrer">
        <span class="profile-camera-badge">${ICONS.camera}</span>
      </button>
      ${gp&&gp.email?`<span class="profile-sheet-email">${esc(gp.email)}</span>`:""}
    </div>
    <div class="profile-card">
      <label class="profile-name-row profile-name-only" for="profileNameField">
        <span>이름</span>
        <input id="profileNameField" type="text" value="${esc(profileDisplayName())}" placeholder="${esc((gp&&gp.name)||"이름을 입력해 주세요")}" maxlength="40" autocomplete="off" enterkeyhint="done">
      </label>
    </div>
    <div class="profile-btn-row">
      <button class="account-btn" id="profileChange" type="button">이미지 변경</button>
      <button class="account-btn account-btn-danger" id="profileReset" type="button" ${settings().profileImage||settings().profileImageMode!=="default"?"":"disabled"}>삭제</button>
    </div>
    <button class="primary-btn profile-save" id="profileSave" type="button">저장</button>`);
  const field=$("#profileNameField",body);
  const persistName=()=>{
    const name=field.value.trim().slice(0,40);
    if(name!==(settings().profileName||""))updateSettings({profileName:name},{rerender:false});
  };
  const changeImage=()=>{persistName();$("#profilePicker").click()};
  $("#profileChange",body).onclick=changeImage;
  $("#profileAvatarBtn",body).onclick=changeImage;
  const reset=$("#profileReset",body);
  if(reset)reset.onclick=()=>{
    persistName();
    confirmSheet("프로필 이미지를 삭제할까요?",()=>{
      updateSettings({profileImage:"",profileImageMode:"default"});
      toast("기본 이미지로 바꿨어요.");
    },{onCancel:()=>openGoogleProfileSheet()});
  };
  const save=()=>{
    persistName();closeSheet();refreshSettings();
    toast("프로필을 저장했어요.");
  };
  $("#profileSave",body).onclick=save;
  field.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();save()}});
}

/* 드라이브 appDataFolder 자동 동기화 백엔드 */
async function driveRequest(url,{method="GET",body=null,headers={}}={}){
  if(!googleLoggedIn()){const e=new Error("not logged in");e.status=401;throw e}
  const res=await fetch(url,{
    method,body,
    headers:{Authorization:`Bearer ${googleAccessToken}`,...headers}
  });
  if(!res.ok){
    let msg="";try{msg=(await res.json()).error?.message||""}catch{}
    const e=new Error(`Drive ${res.status} ${msg}`.trim());
    e.status=res.status;
    throw e;
  }
  return res;
}
async function driveListFiles(){
  const files=[];let pageToken="";
  do{
    const q=new URLSearchParams({
      spaces:"appDataFolder",pageSize:"1000",
      fields:"nextPageToken,files(id,name,modifiedTime,size)",
      ...(pageToken?{pageToken}:{})
    });
    const res=await driveRequest(`https://www.googleapis.com/drive/v3/files?${q}`);
    const j=await res.json();
    files.push(...(j.files||[]));
    pageToken=j.nextPageToken||"";
  }while(pageToken);
  return files;
}
async function driveUploadFile(name,blob,mime,existingId){
  if(existingId){
    const res=await driveRequest(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingId)}?uploadType=media`,
      {method:"PATCH",body:blob,headers:{"Content-Type":mime||"application/octet-stream"}});
    return res.json();
  }
  const boundary="moment-"+Math.random().toString(36).slice(2);
  const meta=JSON.stringify({name,parents:["appDataFolder"]});
  const body=new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`,
    `--${boundary}\r\nContent-Type: ${mime||"application/octet-stream"}\r\n\r\n`,
    blob,
    `\r\n--${boundary}--`
  ]);
  const res=await driveRequest(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name",
    {method:"POST",body,headers:{"Content-Type":`multipart/related; boundary=${boundary}`}});
  return res.json();
}
async function driveDeleteFile(id){
  try{
    await driveRequest(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}`,{method:"DELETE"});
  }catch(err){
    if(err.status!==404)throw err;
  }
}
const driveMediaName=m=>`media-${m.id}.${mediaExt(m)}`;
function referencedMedia(){
  const map=new Map();
  for(const e of data.entries)
    for(const m of e.media||[])
      if(m&&m.id&&!map.has(m.id))map.set(m.id,m);
  return map;
}
/* 받기: 드라이브 diary.json을 기존 병합 규칙으로 합치고 없는 미디어를 내려받는다.
   덮어쓰지 않으며, 삭제 tombstone도 병합으로 전파된다. */
async function drivePullMerge(files){
  const byName=new Map(files.map(f=>[f.name,f]));
  /* diary.json이 중복으로 생겼으면 전부 병합한다(최신 파일이 마지막).
     하나만 골라 읽으면 다른 파일에 있는 글이 안 보일 수 있다. */
  const diaries=files.filter(f=>f.name==="diary.json")
    .sort((a,b)=>new Date(a.modifiedTime||0)-new Date(b.modifiedTime||0));
  const diary=diaries[diaries.length-1];
  let mediaFailed=0;
  if(diary){
    for(const d of diaries){
      const res=await driveRequest(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(d.id)}?alt=media`);
      const remote=normalizeData(await res.json());
      data=mergeData(data,remote);
    }
    for(const m of referencedMedia().values()){
      if(await mediaBlob(m))continue;
      const f=byName.get(driveMediaName(m));
      if(!f)continue;
      try{
        const mr=await driveRequest(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.id)}?alt=media`);
        await storeMediaBody(m,await mr.blob());
      }catch(err){mediaFailed++;console.warn(err)}
    }
    applySettings();renderHome(false);refreshOpenPages();saveLocal();
    migrateAndHydrateMedia().catch(()=>{});
    refreshSettingsIfIdle();
  }
  drivePulledAccount=currentAccount;
  lastDrivePullAt=Date.now();
  return{mediaFailed,hadRemote:!!diary};
}
/* 올리기: 새 미디어만 올리고(기존 파일은 크기까지 같으면 건너뜀),
   diary.json을 올린 뒤 참조되지 않는 media-* 파일을 드라이브에서 삭제한다. */
async function drivePush(files){
  const byName=new Map(files.map(f=>[f.name,f]));
  const referenced=referencedMedia();
  const referencedNames=new Set([...referenced.values()].map(driveMediaName));
  let failed=0,uploaded=0,deleted=0;
  for(const m of referenced.values()){
    const name=driveMediaName(m);
    const existing=byName.get(name);
    if(existing&&(!m.size||!existing.size||Number(existing.size)===Number(m.size)))continue;
    const blob=await mediaBlob(m);
    if(!blob){failed++;continue}
    try{
      const saved=await driveUploadFile(name,blob,m.mime||blob.type,existing&&existing.id);
      byName.set(name,{id:saved.id||(existing&&existing.id),name,size:blob.size});
      uploaded++;
    }catch(err){failed++;console.warn(err)}
  }
  const payload=syncPayload(true);
  payload.updatedAt=new Date().toISOString();
  const diaries=files.filter(f=>f.name==="diary.json")
    .sort((a,b)=>new Date(a.modifiedTime||0)-new Date(b.modifiedTime||0));
  const diaryTarget=diaries[diaries.length-1];
  await driveUploadFile("diary.json",
    new Blob([JSON.stringify(payload)],{type:"application/json"}),
    "application/json",diaryTarget&&diaryTarget.id);
  for(const d of diaries.slice(0,-1)){
    try{await driveDeleteFile(d.id);deleted++}
    catch(err){failed++;console.warn(err)}
  }
  for(const f of files){
    if(!f.name||!f.name.startsWith("media-")||referencedNames.has(f.name))continue;
    try{await driveDeleteFile(f.id);deleted++}
    catch(err){failed++;console.warn(err)}
  }
  return{failed,uploaded,deleted};
}
async function driveSyncNow({manual=false}={}){
  if(!googleLoggedIn()){
    if(manual)toast("구글 계정으로 먼저 로그인해 주세요.");
    return false;
  }
  if(!googleDriveScopeOk){
    driveSyncState="error";driveLastError="드라이브 권한이 없어요";
    updateDriveStatusUI();
    if(manual)toast("드라이브 권한이 필요해요. 다시 로그인해 주세요.");
    return false;
  }
  if(appLocked){syncDeferred=true;return false}
  if(driveSyncing){driveSyncQueued=true;return false}
  driveSyncing=true;driveSyncState="syncing";updateDriveStatusUI();
  const acctAtStart=currentAccount,revAtStart=dataRev;
  try{
    const files=await driveListFiles();
    const pulled=await drivePullMerge(files);
    if(currentAccount!==acctAtStart)return false; /* 동기화 중 계정이 바뀜 */
    const pushed=await drivePush(files);
    if(currentAccount!==acctAtStart)return false;
    const failed=pulled.mediaFailed+pushed.failed;
    googleAuthFailed=false;
    if(!failed)driveLastError="";
    lastDriveSyncAt=new Date().toISOString();
    if(dataRev===revAtStart&&!failed){
      driveDirty=false;driveRetryDelay=0;driveSyncState="idle";
    }else{
      driveDirty=true;
      driveSyncState=failed?"error":"pending";
      if(dataRev!==revAtStart)scheduleDriveSync(800);
      else scheduleDriveRetry();
    }
    saveLocal();updateDriveStatusUI();
    if(manual)toast(failed?"동기화했어요. 일부 파일은 처리하지 못해 자동으로 다시 시도할게요.":"드라이브와 동기화했어요.");
    return !driveDirty;
  }catch(err){
    console.warn(err);
    driveSyncState="error";
    driveLastError=driveErrorText(err);
    if(err.status===401){
      googleAuthFailed=true;
      clearGoogleToken();
      refreshSettingsIfIdle();updateDriveStatusUI();
    }else if(err.status===403){
      /* 권한이 없으면 자동 재시도로는 안 풀린다. 상태 문구로 안내만 한다. */
      googleDriveScopeOk=false;saveGoogleToken();
      refreshSettingsIfIdle();updateDriveStatusUI();
    }else scheduleDriveRetry();
    updateDriveStatusUI();
    if(manual)toast(`드라이브 동기화에 실패했어요 · ${driveLastError}`);
    return false;
  }finally{
    driveSyncing=false;updateDriveStatusUI();
    if(driveSyncQueued){
      driveSyncQueued=false;
      if(googleLoggedIn())scheduleDriveSync(300);
    }
  }
}
function scheduleDriveSync(delay=2500){
  if(!googleLoggedIn()||!driveDirty)return;
  clearTimeout(driveTimer);
  driveTimer=setTimeout(()=>{
    driveTimer=null;
    if(driveSyncing){scheduleDriveSync(1000);return}
    if(googleLoggedIn()&&driveDirty)driveSyncNow().catch(()=>{});
  },delay);
}
function scheduleDriveRetry(){
  if(!googleLoggedIn())return;
  driveRetryDelay=driveRetryDelay?Math.min(driveRetryDelay*2,120000):10000;
  clearTimeout(driveTimer);
  driveTimer=setTimeout(()=>{
    driveTimer=null;
    if(googleLoggedIn())driveSyncNow().catch(()=>{});
  },driveRetryDelay);
}
/* 옛 수동 버튼 이름 호환 — 이제는 받기+올리기 자동 동기화를 한 번 실행한다. */
const driveUploadDiary=()=>driveSyncNow({manual:true});
const driveDownloadDiary=()=>driveSyncNow({manual:true});


/* 백업 / 저장 공간 */
async function exportBackup(){
  const payload=syncPayload();
  for(const e of payload.entries||[]){
    for(const m of e.media||[]){
      if(m.dataUrl)continue;
      const blob=await mediaBlob(m);
      if(blob){const u=await blobToDataUrl(blob);if(u)m.dataUrl=u}
    }
  }
  const fonts=(payload.settings&&payload.settings.customFonts)||[];
  for(const cf of fonts){
    if(cf.dataUrl)continue;
    let record=await fontDbGet(cf.id).catch(()=>null);
    if(!fontRecordMatches(record,cf)){
      const legacy=await fontDbGet("custom").catch(()=>null);
      if(fontRecordMatches(legacy,cf))record=legacy;
    }
    if(fontRecordMatches(record,cf)){
      cf.dataUrl=await new Promise(resolve=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>resolve("");
        reader.readAsDataURL(record.blob);
      });
      if(!cf.dataUrl)delete cf.dataUrl;
    }
  }
  if(payload.settings){
    const sel=fonts.find(f=>f.id===payload.settings.fontFamily);
    payload.settings.customFont=sel||null;
  }
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=`일기-백업-${dateKey(new Date())}.json`;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast("백업 파일을 내보냈어요.");
}
async function restoreBackup(file){
  if(!file)return;
  try{
    const parsed=JSON.parse(await file.text());
    const backup=normalizeData(parsed);
    confirmSheet(`백업 일기 ${backup.entries.length}개를 지금 일기와 합쳐서 복원할까요?`,async()=>{
      for(const e of backup.entries||[])
        for(const m of e.media||[])if(m.dataUrl)await storeMediaBody(m);
      data=mergeData(data,backup);
      applySettings();markDirty();renderHome(false);refreshOpenPages();
      toast("복원했어요.");
    },{confirmText:"복원",danger:false});
  }catch{
    toast("백업 파일을 읽지 못했어요.");
  }
}
function fmtBytes(n){
  if(n<1024)return`${n}B`;
  if(n<1024*1024)return`${(n/1024).toFixed(1)}KB`;
  if(n<1024*1024*1024)return`${(n/1024/1024).toFixed(1)}MB`;
  return`${(n/1024/1024/1024).toFixed(2)}GB`;
}
/* v223: 동기화 레포 용량은 설정 열 때 토큰으로 한 번만 조회한다(폴링 없음).
   GitHub size는 KB 단위. 토큰 없거나 실패하면 조용히 안내만 바꾼다. */
let repoSizeKB=null,repoSizeLoading=false,repoSizeFailed=false;
function repoSizeText(){
  if(repoSizeKB!==null)return fmtBytes(repoSizeKB*1024);
  if(repoSizeLoading)return"확인 중이에요";
  if(repoSizeFailed)return"확인하지 못했어요";
  return"—";
}
async function fetchRepoSize(){
  if(!config.token||repoSizeLoading)return;
  repoSizeLoading=true;repoSizeFailed=false;
  const el0=$("#repoSizeVal");if(el0)el0.textContent=repoSizeText();
  try{
    const res=await fetch(`https://api.github.com/repos/${config.repoFullName}`,{
      headers:{Authorization:`Bearer ${config.token}`,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"}
    });
    if(!res.ok)throw new Error(String(res.status));
    const info=await res.json();
    if(typeof info.size!=="number")throw new Error("size");
    repoSizeKB=info.size;
  }catch{repoSizeFailed=true}
  repoSizeLoading=false;
  const el=$("#repoSizeVal");
  if(el)el.textContent=repoSizeText();
}
/* v237: 구글 드라이브 용량은 설정 열 때 about.get으로 한 번만 조회한다(폴링 없음).
   삭제가 드라이브에 반영된 뒤 설정을 다시 열면 줄어든 용량이 보인다. */
let driveQuota=null,driveQuotaLoading=false,driveQuotaFailed=false,driveQuotaAccount="";
function driveQuotaAcct(){
  const gp=googleConfig.profile;
  return gp?String(gp.sub||gp.email||currentAccount):"";
}
function driveQuotaTexts(){
  const gp=googleConfig.profile;
  if(!gp)return{sub:"",val:"",pct:null};
  if(!googleLoggedIn())return{sub:"다시 연결이 필요해요",val:"—",pct:null};
  if(driveQuotaAccount!==driveQuotaAcct()||driveQuotaLoading)return{sub:"확인 중이에요",val:"—",pct:null};
  if(driveQuotaFailed||!driveQuota)return{sub:"확인하지 못했어요",val:"—",pct:null};
  const usage=Number(driveQuota.usage)||0;
  const limit=Number(driveQuota.limit)||0;
  if(!limit)return{sub:`사용 ${fmtBytes(usage)}`,val:"무제한",pct:null};
  const remain=Math.max(0,limit-usage);
  const pct=Math.min(100,Math.max(0,usage/limit*100));
  return{sub:`사용 ${fmtBytes(usage)} · 전체 ${fmtBytes(limit)}`,val:`남은 ${fmtBytes(remain)}`,pct};
}
function updateDriveQuotaUI(){
  const t=driveQuotaTexts();
  const sub=$("#driveQuotaSub");if(sub)sub.textContent=t.sub;
  const val=$("#driveQuotaVal");if(val)val.textContent=t.val;
  const bar=$("#driveQuotaBar");
  if(bar){
    bar.style.width=t.pct===null?"0%":`${Math.max(t.pct,t.pct>0?1.5:0)}%`;
    bar.classList.toggle("full",t.pct!==null&&t.pct>=90);
    bar.parentElement.classList.toggle("hidden-bar",t.pct===null);
  }
}
async function fetchDriveQuota(force=false){
  if(!googleConfig.profile||!googleLoggedIn()||driveQuotaLoading)return;
  const acct=driveQuotaAcct();
  if(!force&&driveQuotaAccount===acct)return;
  driveQuotaAccount=acct;driveQuotaLoading=true;driveQuotaFailed=false;
  updateDriveQuotaUI();
  try{
    const res=await driveRequest("https://www.googleapis.com/drive/v3/about?fields=storageQuota");
    const info=await res.json();
    if(!info||!info.storageQuota)throw new Error("storageQuota");
    if(driveQuotaAccount===acct)driveQuota=info.storageQuota;
  }catch{
    if(driveQuotaAccount===acct){driveQuota=null;driveQuotaFailed=true}
  }
  driveQuotaLoading=false;
  updateDriveQuotaUI();
}
function storageUsage(){
  let photo=0,video=0;
  data.entries.forEach(e=>(e.media||[]).forEach(m=>{
    const bytes=m.size||(m.dataUrl?Math.round(m.dataUrl.length*3/4):0);
    if(m.type==="video")video+=bytes;else photo+=bytes;
  }));
  const payload=syncPayload();
  const font=customFonts().reduce((sum,cf)=>sum+(cf.size||(cf.dataUrl?Math.round(cf.dataUrl.length*3/4):0)),0);
  if(payload.settings){
    (payload.settings.customFonts||[]).forEach(f=>delete f.dataUrl);
    if(payload.settings.customFont)delete payload.settings.customFont.dataUrl;
  }
  const diary=new Blob([JSON.stringify(payload)]).size;
  return{photo,video,font,diary,total:photo+video+font+diary};
}
/* v245: 기기 저장 공간 비율 막대 + 색 점 범례 (표시 전용) */
function storageDetailHTML(usage){
  const items=[
    ["photo","사진",usage.photo],
    ["video","동영상",usage.video],
    ["diary","일기",usage.diary],
    ...(usage.font?[["font","글꼴",usage.font]]:[])
  ];
  const total=usage.total||1;
  const bar=items.filter(([, ,n])=>n>0)
    .map(([k,,n])=>`<i class="seg-${k}" style="width:${Math.max(n/total*100,1.2)}%"></i>`).join("");
  const legend=items.map(([k,label,n])=>
    `<div class="storage-legend-item"><i class="seg-${k}"></i><span>${label}</span><b>${fmtBytes(n)}</b></div>`).join("");
  return`<div class="storage-bar">${bar}</div><div class="storage-legend">${legend}</div>`;
}

/* 설정 */
function refreshSettings(){
  const page=$("#settingsPage");
  if(page.classList.contains("hidden"))return;
  const y=page.scrollTop;
  /* 다시 그리면 가로 스크롤 행(홈 디자인)이 새로 생겨 scrollLeft가 0으로 돌아간다.
     클릭한 항목이 그 자리에 그대로 있게 위치를 저장했다가 같은 프레임에 복원한다. */
  const rowScrolls=[...page.querySelectorAll(".choice-row.scroll")].map(el=>el.scrollLeft);
  renderSettings(false);
  page.scrollTop=y;
  page.querySelectorAll(".choice-row.scroll").forEach((el,i)=>{
    if(rowScrolls[i])el.scrollLeft=rowScrolls[i];
  });
}
function updateSettings(patch,{rerender=true}={}){
  Object.assign(settings(),patch);
  applySettings();
  markDirty();
  renderHome(false);
  if(rerender)refreshSettings();
}
function openChoiceSheet(title,options,current,onPick){
  const body=openSheet(`<h2>${esc(title)}</h2><div class="group" style="padding:2px 17px">
    ${options.map(o=>`<button class="row" type="button" data-choice="${esc(String(o.value))}">
      <span class="grow">${esc(o.label)}${o.sub?`<span class="sub">${esc(o.sub)}</span>`:""}</span>
      ${String(o.value)===String(current)?'<span class="check-badge">✓</span>':'<span class="radio"></span>'}
    </button>`).join("")}
  </div>`);
  body.querySelectorAll("[data-choice]").forEach(b=>b.onclick=()=>{
    const opt=options.find(o=>String(o.value)===b.dataset.choice);
    closeSheet();
    if(opt)onPick(opt.value);
  });
}
function themeSwatchesHTML(themeKey,big=false){
  const theme=THEMES[themeKey]||THEMES.mono;
  const dark=document.body.classList.contains("dark");
  const vars=dark?theme.dark:theme.light;
  /* 스와치는 말풍선 · 답글 말풍선(모든 테마 회색 고정) · 버튼 색만 */
  const reply=dark?"#45474d":"#e6e6e8";
  const colors=[vars["--bubble"],reply,vars["--btn"]];
  return`<span class="theme-swatches${big?" big":""}">${colors.map(c=>`<i style="background:${c}"></i>`).join("")}</span>`;
}
function openThemeSheet(){
  const body=openSheet(`<h2>꾸미기</h2><div class="group" style="padding:2px 17px">
    ${Object.entries(THEMES).map(([key,theme])=>`<button class="row" type="button" data-theme="${key}">
      ${themeSwatchesHTML(key,true)}
      <span class="grow">${esc(theme.label)}</span>
      ${settings().theme===key?'<span class="check-badge">✓</span>':'<span class="radio"></span>'}
    </button>`).join("")}
  </div>`);
  body.querySelectorAll("[data-theme]").forEach(b=>b.onclick=()=>{
    closeSheet();
    updateSettings({theme:b.dataset.theme});
  });
}
function openProfileSheet(){openGoogleProfileSheet()}
function handleProfileImage(file){
  if(!file)return;
  const img=new Image();
  const url=URL.createObjectURL(file);
  img.onload=()=>{
    const size=Math.min(img.width,img.height);
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=512;
    canvas.getContext("2d").drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,512,512);
    URL.revokeObjectURL(url);
    closeSheet();
    updateSettings({profileImage:canvas.toDataURL("image/jpeg",.85),profileImageMode:"custom"});
    toast("프로필 이미지를 바꿨어요.");
  };
  img.onerror=()=>{URL.revokeObjectURL(url);toast("이미지를 읽지 못했어요.")};
  img.src=url;
}
function readFileDataUrl(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(file);
  });
}
async function uploadCustomFontFile(file,ext,id){
  const path=`${config.folder}/${config.name}/fonts/${id}.${ext}`;
  const dataUrl=await readFileDataUrl(file);
  const existing=await githubRequest(path).catch(()=>null);
  const body={
    message:"일기 폰트 업로드",
    content:String(dataUrl).split(",")[1]||"",
    branch:config.branch
  };
  if(existing&&existing.sha)body.sha=existing.sha;
  await githubRequest(path,{method:"PUT",body});
  return path;
}
async function handleFontUpload(files){
  const list=[...(files||[])].filter(Boolean);
  if(!list.length||fontUploading)return;
  fontUploading=true;
  refreshSettings();
  let added=0,failed=0,syncFailed=false,lastId="";
  try{
    for(const file of list){
      const ext=((file.name.match(/\.([a-zA-Z0-9]+)$/)||[])[1]||"").toLowerCase();
      if(!["woff2","woff","ttf","otf"].includes(ext)||file.size>CUSTOM_FONT_MAX_BYTES){failed++;continue}
      try{
        const blob=new Blob([file],{type:fontMime(ext)});
        const checkUrl=URL.createObjectURL(blob);
        try{await new FontFace("ShhFontCheck"+Math.random().toString(36).slice(2,8),`url(${checkUrl})`).load()}
        finally{URL.revokeObjectURL(checkUrl)}
        const existing=customFonts().find(f=>f.name===file.name&&f.size===file.size);
        const id=existing?existing.id:"f"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
        let path=existing&&existing.path?existing.path:"";
        if(isConfigured()){
          try{path=await uploadCustomFontFile(file,ext,id)}
          catch(err){console.warn(err);syncFailed=true}
        }
        const meta={id,name:file.name,size:file.size,type:blob.type,path,updatedAt:new Date().toISOString()};
        await fontDbPut({...meta,blob},id).catch(()=>false);
        fontFaceCache.delete(id);
        const fonts=existing?customFonts().map(f=>f.id===id?meta:f):[...customFonts(),meta];
        settings().customFonts=fonts;
        lastId=id;added++;
        ensureFontFace(meta);
      }catch(err){
        console.warn(err);failed++;
      }
    }
    if(added){
      const sel=customFonts().find(f=>f.id===lastId)||null;
      updateSettings({customFonts:customFonts(),customFont:sel,fontFamily:lastId});
    }
    if(added&&!failed)toast(syncFailed?"폰트는 이 기기에 추가했어요. 동기화 업로드는 실패했어요.":added>1?`폰트 ${added}개를 목록에 추가했어요.`:"폰트를 목록에 추가했어요.");
    else if(added)toast(`폰트 ${added}개 추가, ${failed}개는 올리지 못했어요. (woff2·woff·ttf·otf · 최대 10MB)`);
    else toast("폰트 파일을 읽지 못했어요. woff2·woff·ttf·otf · 최대 10MB 파일로 다시 시도해 주세요.");
  }finally{
    fontUploading=false;
    refreshSettings();
  }
}
function deleteCustomFont(id){
  const cf=customFonts().find(f=>f.id===id);
  if(!cf)return;
  confirmSheet(`'${cf.name}' 폰트를 목록에서 삭제할까요?`,async()=>{
    const fonts=customFonts().filter(f=>f.id!==id);
    const fontFamily=settings().fontFamily===id?"default":settings().fontFamily;
    const sel=fonts.find(f=>f.id===fontFamily)||null;
    updateSettings({customFonts:fonts,customFont:sel,fontFamily});
    const cached=fontFaceCache.get(id);
    if(cached){
      if(cached.face)document.fonts.delete(cached.face);
      if(cached.url)URL.revokeObjectURL(cached.url);
      fontFaceCache.delete(id);
    }
    fontDbDelete(id).catch(()=>{});
    if(cf.path&&isConfigured()){
      try{
        const existing=await githubRequest(cf.path).catch(()=>null);
        if(existing&&existing.sha)await githubRequest(cf.path,{method:"DELETE",body:{message:"일기 폰트 삭제",sha:existing.sha,branch:config.branch}});
      }catch(err){console.warn(err)}
    }
    toast("폰트를 삭제했어요.");
  });
}
function homeDesignPreview(kind){
  const day=`<div class="pv-day">${new Date().getMonth()+1}월 ${new Date().getDate()}일 (${DAYS[new Date().getDay()]})</div>`;
  const rows=`
    <div class="pv-row"><div class="pv-bubble">원두가 떨어졌다.</div><span>07:30</span></div>
    <div class="pv-row"><div class="pv-bubble">오늘은 일찍 자기.</div><span>21:40</span></div>`;
  if(kind==="card"){
    return`<div class="pv-card">
      <div class="pv-date"><b>${new Date().getDate()}</b><small>${DAYS[new Date().getDay()]}요일</small></div>
      <div class="pv-col">${rows}</div>
    </div>`;
  }
  if(kind==="timeline"){
    return day+`
      <div class="pv-tl-row"><span class="pv-tl-time">07:30</span><span class="pv-tl-dot"></span><span class="pv-tl-text">원두가 떨어졌다.</span></div>
      <div class="pv-tl-row"><span class="pv-tl-time">21:40</span><span class="pv-tl-dot"></span><span class="pv-tl-text">오늘은 일찍 자기.</span></div>
      <div class="pv-tl-row pv-tl-reply-row"><span class="pv-tl-time">21:41</span><span class="pv-tl-dot"></span><span class="pv-tl-reply"><i>↩ 오늘은 일찍 자기.</i>답글</span></div>`;
  }
  return day+rows;
}
function renderSettings(show=true){
  const page=show?showPage("settingsPage"):$("#settingsPage");
  if(bioSupport===null)checkBioSupport().then(()=>{if(!$("#settingsPage").classList.contains("hidden"))refreshSettings()});
  const s=settings();
  const usage=storageUsage();
  const toggle=(id,on)=>`<button class="toggle${on?" on":""}" id="${id}" type="button" role="switch" aria-checked="${on}"></button>`;
  const mark=sel=>sel?'<span class="check-badge">✓</span>':'<span class="radio"></span>';
  const darkOptions=[["light","라이트모드",ICONS.sun],["dark","다크모드",ICONS.moon],["system","시스템 설정에 맞추기",ICONS.phone]];
  const designOptions=[["chat","채팅"],["card","카드"],["timeline","타임라인"]];
  const writeOptions=[
    ["fab","+로 쓰기",`<div class="pv-bubble blank" style="width:72%"></div><div class="pv-bubble blank" style="width:55%"></div><div class="mini-fab">+</div>`],
    ["inline","아래 칸에 바로 쓰기",`<div class="pv-bubble blank" style="width:72%"></div><div class="pv-bubble blank" style="width:55%"></div><div class="pv-input"><span>+</span><i></i>${ICONS.mic}</div>`]
  ];
  customFonts().forEach(cf=>ensureFontFace(cf)); /* 목록 미리보기용 */
  const fontRows=Object.entries(FONTS).map(([key,font])=>`
    <button class="row font-row${s.fontFamily===key?" sel":""}" type="button" data-font="${key}">
      <span class="font-sample" style="font-family:${font.stack}">가</span>
      <span class="grow"><span class="font-row-title">${esc(font.label)}</span><span class="font-preview-line" style="font-family:${font.stack}">오늘의 일기 Aa 123</span></span>${mark(s.fontFamily===key)}
    </button>`).join("")
    +customFonts().map(cf=>{
      const sub=[cf.size?fmtBytes(cf.size):"",cf.path?"동기화됨":"이 기기에 저장"].filter(Boolean).join(" · ");
      const fam=`'${fontFamilyName(cf)}',${FONTS.default.stack}`;
      const title=cf.name.replace(/\.(woff2|woff|ttf|otf)$/i,"");
      return`<div class="row font-row custom-font-row${s.fontFamily===cf.id?" sel":""}">
      <button class="font-row-main" type="button" data-font="${esc(cf.id)}">
        <span class="font-sample" style="font-family:${fam}">가</span>
        <span class="grow"><span class="font-row-title">${esc(title)}</span><span class="sub">${esc(cf.name)}${sub?" · "+esc(sub):""}</span><span class="font-preview-line" style="font-family:${fam}">오늘의 일기 Aa 123</span></span>${mark(s.fontFamily===cf.id)}
      </button>
      <button class="font-delete" type="button" data-font-delete="${esc(cf.id)}" aria-label="${esc(cf.name)} 삭제">${ICONS.trash}</button>
    </div>`;
    }).join("")
    +`<button class="row font-upload-row" type="button" id="fontUpload"${fontUploading?" disabled":""}>
      <span class="font-upload-ic">${ICONS.upload}</span>
      <span class="grow"><span class="font-row-title">폰트 추가</span><span class="sub">여러 개 선택 가능 · woff2 · woff · ttf · otf · 개당 최대 10MB</span></span>
      <span class="font-upload-pill">${fontUploading?"올리는 중":"파일 선택"}</span>
    </button>
    <p class="font-upload-note">추가한 폰트는 목록에 쌓이고, 눌러서 바꿀 수 있어요. 큰 폰트는 localStorage에 넣지 않고 이 기기 저장소에 따로 보관해요. 동기화를 켜면 비공개 레포에도 올라가서 다른 기기에서 받아와요.</p>`;
  const syncStatus=syncStatusText();
  const gp=googleConfig.profile;
  /* v247: 저장 공간은 지금 연결된 곳만 보여 준다.
     구글 계정이 있으면 드라이브만(깃허브도 연결돼 있으면 구글 우선),
     구글 없이 깃허브만 연결됐으면 깃허브+기기, 둘 다 없으면 기기만. */
  const storageMode=gp?"google":(isConfigured()?"github":"device");
  const googleLoginBtnHTML=`<button class="login-google-btn google-login-btn" id="googleLoginBtn" type="button" ${googleBusy?"disabled":""}>${GOOGLE_G_SVG}<span>${googleBusy?"로그인 중이에요…":"Google로 로그인"}</span></button>`;
  const googleAccountHTML=`
    <div class="group-label">프로필</div>
    <div class="group google-group">
      <button class="row google-profile" id="googleProfileBtn" type="button">
        <img class="google-avatar" src="${esc(profileImageSrc())}" alt="" referrerpolicy="no-referrer">
        <span class="grow"><span class="google-name">${esc(profileDisplayName()||config.name||"프로필")}</span>${gp&&gp.email?`<span class="sub">${esc(gp.email)}</span>`:""}</span>
        <span class="chev">›</span>
      </button>
      ${gp?`<div class="google-sync-status">드라이브 자동 동기화 · <span id="googleStatus">${esc(googleStatusText())}</span></div>
      <div class="account-actions">
        <button class="account-btn" id="driveSyncNowBtn" type="button" ${driveSyncing||googleBusy?"disabled":""}>지금 동기화</button>
        <button class="account-btn account-btn-danger" id="googleLogoutBtn" type="button">로그아웃</button>
      </div>`
      :googleLoginBtnHTML}
    </div>
`;
  page.innerHTML=`<div class="page-inner">
    ${pageHead("설정")}
${googleAccountHTML}
    <div class="group solo">
      <button class="row" type="button" id="setStats">
        <span class="row-ic">${ICONS.chart}</span>
        <span class="grow">통계<span class="sub">기록을 한눈에 보기</span></span>
        <span class="chev">›</span>
      </button>
      ${s.moodEnabled?`<button class="row" type="button" id="setMoodStats">
        <span class="row-ic">🙂</span>
        <span class="grow">감정 분석<span class="sub">날짜별 기분 달력과 감정 비율</span></span>
        <span class="chev">›</span>
      </button>`:""}
    </div>

    <div class="group-label">디자인</div>
    <div class="group">
      <button class="row" type="button" id="setTheme">
        <span class="grow">꾸미기<span class="sub">${esc((THEMES[s.theme]||THEMES.mono).label)}</span></span>
        ${themeSwatchesHTML(s.theme)}
        <span class="chev">›</span>
      </button>
    </div>

    <div class="group-label">태그</div>
    <div class="group">
      ${(()=>{const tags=allTagsWithCount();return tags.length
        ?`<div class="tag-preview">${tags.slice(0,14).map(([t])=>tagChipHTML(t)).join("")}${tags.length>14?`<span class="tag-preview-more">+${tags.length-14}</span>`:""}</div>`
        :'<div class="tag-preview empty">아직 태그가 없어요</div>'})()}
      <div class="tag-menu">
        <button type="button" id="setTagColors"><span class="tag-menu-ic">${ICONS.palette}</span><span class="grow">태그 색상</span><span class="chev">›</span></button>
        <button type="button" id="setTagRename"><span class="tag-menu-ic">${ICONS.edit}</span><span class="grow">태그 수정</span><span class="chev">›</span></button>
        <button type="button" id="setTagDelete" class="danger"><span class="tag-menu-ic">${ICONS.trash}</span><span class="grow">태그 삭제</span><span class="chev">›</span></button>
      </div>
    </div>

    <div class="group-label">라이트모드/다크모드</div>
    <div class="group">
      ${darkOptions.map(([value,label,icon])=>`
      <button class="row" type="button" data-dark="${value}">
        <span class="row-ic dark-ic">${icon}</span>
        <span class="grow">${label}</span>${mark(s.dark===value)}
      </button>`).join("")}
    </div>

    <div class="group-label">홈 디자인</div>
    <div class="group"><div class="choice-row scroll">
      ${designOptions.map(([value,label])=>`
      <div class="choice${s.design===value?" sel":""}">
        <button class="preview" type="button" data-design="${value}" style="display:block">${homeDesignPreview(value)}</button>
        <div class="cap">${label}${mark(s.design===value)}</div>
      </div>`).join("")}
    </div></div>

    <div class="group-label">보기</div>
    <div class="group">
      <div class="row">
        <span class="row-ic">${ICONS.branch}</span>
        <span class="grow">답글을 선으로 잇기</span>
        ${toggle("setReplyLine",s.replyLine)}
      </div>
      <button class="row" type="button" id="setSort">
        <span class="sort-nums">${s.sortAsc?"<span>1</span><span>2</span>":"<span>2</span><span>1</span>"}</span>
        <span class="grow">정렬 순서<span class="sub">${s.sortAsc?"오래된 일기부터":"최신 일기부터"}</span></span>
        <span class="chev">›</span>
      </button>
    </div>

    <div class="group-label">기능</div>
    <div class="group">
      <div class="row">
        <span class="row-ic">🙂</span>
        <span class="grow">기분 기록<span class="sub">글에 기분 붙이고 감정 분석 보기</span></span>
        ${toggle("setMoodEnabled",s.moodEnabled)}
      </div>
    </div>

    <div class="group-label">쓰는 방법</div>
    <div class="group"><div class="choice-row">
      ${writeOptions.map(([value,label,preview])=>`
      <div class="choice${s.writeMode===value?" sel":""}">
        <button class="preview" type="button" data-write="${value}" style="display:block">${preview}</button>
        <div class="cap">${label}${mark(s.writeMode===value)}</div>
      </div>`).join("")}
    </div></div>

    <div class="group-label">글자 크기</div>
    <div class="group font-group">
      <div class="font-preview">
        <span id="fontSizePreview" style="font-size:${s.fontSize}px">오늘 일기 미리보기</span>
        <span class="val" id="fontSizeVal">${s.fontSize}pt</span>
      </div>
      <div class="font-slider">
        <span class="a-small">A</span>
        <input type="range" id="fontSizeRange" min="12" max="19" step="1" value="${s.fontSize}" aria-label="글자 크기">
        <span class="a-big">A</span>
      </div>
    </div>

    <div class="group-label">글꼴</div>
    <div class="group">${fontRows}</div>

    <div class="group-label">일반</div>
    <div class="group">
      <button class="row" type="button" id="setLanguage">
        <span class="row-ic">${ICONS.globe}</span>
        <span class="grow">언어</span>
        <span class="val">기기 설정과 같게</span>
        <span class="chev">›</span>
      </button>
      <button class="row" type="button" id="setWeekStart">
        <span class="row-ic">${ICONS.cal}</span>
        <span class="grow">캘린더 시작 요일</span>
        <span class="val">${s.weekStart===1?"월요일":"일요일"}</span>
        <span class="chev">›</span>
      </button>
    </div>

    <div class="group-label">개인정보 보호</div>
    <div class="group">
      <div class="row">
        <span class="row-ic">${ICONS.lock}</span>
        <span class="grow">암호 잠금<span class="sub">숫자 4자리 PIN</span></span>
        ${toggle("setPinEnabled",s.pinEnabled)}
      </div>
      <div class="row">
        <span class="row-ic">${ICONS.faceid}</span>
        <span class="grow">${bioLabel()}로 열기<span class="sub">${bioSupport===false?"이 기기에서는 사용할 수 없어요":s.pinEnabled?"이 기기에서만 등록돼요":"암호 잠금을 먼저 켜 주세요"}</span></span>
        ${toggle("setBioEnabled",bioUsable())}
      </div>
      <button class="row" type="button" id="setPinChange">
        <span class="row-ic">${ICONS.key}</span>
        <span class="grow">암호 변경</span>
        <span class="chev">›</span>
      </button>
    </div>

    <div class="group-label">동기화</div>
    <div class="group sync-group">
      <label class="note" for="syncName" style="margin:0 0 2px">이름 (기기마다 같은 이름)</label>
      <input class="text-input" id="syncName" type="text" placeholder="예: haedo" value="${esc(config.name)}" autocomplete="off">
      <label class="note" for="syncToken" style="margin:0 0 2px">GitHub 토큰</label>
      <input class="text-input" id="syncToken" type="password" placeholder="github_pat_…" value="${esc(config.token)}" autocomplete="off">
      <button class="primary-btn" id="syncSave" type="button">저장하고 동기화</button>
      <button class="ghost-btn" id="syncNowBtn" type="button">지금 동기화</button>
      ${config.name&&config.token?`<button class="ghost-btn account-btn-danger" id="syncDisconnectBtn" type="button">깃허브 연결 끊기</button>`:""}
      <p class="note" id="syncStatus" style="margin-top:12px">${syncStatus}</p>
    </div>

    <div class="group-label">백업</div>
    <div class="group">
      <button class="row" type="button" id="backupExport">
        <span class="row-ic">${ICONS.download}</span>
        <span class="grow">백업 내보내기<span class="sub">JSON 파일로 저장</span></span>
        <span class="chev">›</span>
      </button>
      <button class="row" type="button" id="backupRestore">
        <span class="row-ic">${ICONS.upload}</span>
        <span class="grow">백업에서 복원</span>
        <span class="chev">›</span>
      </button>
    </div>

    <div class="group-label">저장 공간</div>
    <div class="group">
      ${storageMode==="google"?`<div class="storage-block last">
        <div class="storage-head">
          <span class="row-ic">${ICONS.globe}</span>
          <span class="grow">구글 드라이브<span class="sub" id="driveQuotaSub">${esc(driveQuotaTexts().sub)}</span></span>
          <span class="val" id="driveQuotaVal">${esc(driveQuotaTexts().val)}</span>
        </div>
        <div class="storage-bar drive${driveQuotaTexts().pct===null?" hidden-bar":""}"><i id="driveQuotaBar" class="${driveQuotaTexts().pct!==null&&driveQuotaTexts().pct>=90?"full":""}" style="width:${driveQuotaTexts().pct===null?0:Math.max(driveQuotaTexts().pct,driveQuotaTexts().pct>0?1.5:0)}%"></i></div>
      </div>`:`
      <div class="storage-block${storageMode==="device"?" last":""}">
        <div class="storage-head">
          <span class="row-ic">${ICONS.phone}</span>
          <span class="grow">기기 저장 공간</span>
          <span class="val">${fmtBytes(usage.total)}</span>
        </div>
        ${storageDetailHTML(usage)}
      </div>
      ${storageMode==="github"?`<div class="row">
        <span class="row-ic">${ICONS.branch}</span>
        <span class="grow">동기화 저장 용량<span class="sub">비공개 레포 전체</span></span>
        <span class="val" id="repoSizeVal">${repoSizeText()}</span>
      </div>`:""}`}
    </div>

    <p class="note" style="text-align:center;margin-top:26px">모먼트 ${APP_VERSION}</p>
  </div>`;
  bindBack(page);
  $("#setStats",page).onclick=()=>renderStats();
  {const moodStatsBtn=$("#setMoodStats",page);if(moodStatsBtn)moodStatsBtn.onclick=()=>{moodPeriod="today";renderMoodStats()};}
  $("#setTheme",page).onclick=openThemeSheet;
  $("#setTagColors",page).onclick=openTagColorsSheet;
  $("#setTagRename",page).onclick=openTagRenameSheet;
  $("#setTagDelete",page).onclick=openTagDeleteSheet;
  page.querySelectorAll("[data-dark]").forEach(b=>b.onclick=()=>updateSettings({dark:b.dataset.dark}));
  page.querySelectorAll("[data-design]").forEach(b=>b.onclick=()=>updateSettings({design:b.dataset.design}));
  $("#setReplyLine",page).onclick=()=>updateSettings({replyLine:!settings().replyLine});
  $("#setMoodEnabled",page).onclick=()=>{
    const on=!settings().moodEnabled;
    if(!on){pendingMoods=[];renderPendingTags();autoGrow()}
    updateSettings({moodEnabled:on});
    toast(on?"기분 기록을 켰어요.":"기분 기록을 껐어요.");
  };
  $("#setSort",page).onclick=()=>openChoiceSheet("정렬 순서",[
    {value:"asc",label:"오래된 일기부터",sub:"답글은 원글 아래에 묶여요"},
    {value:"desc",label:"최신 일기부터",sub:"답글은 원글 아래에 묶여요"}
  ],settings().sortAsc?"asc":"desc",v=>updateSettings({sortAsc:v==="asc"}));
  page.querySelectorAll("[data-write]").forEach(b=>b.onclick=()=>updateSettings({writeMode:b.dataset.write}));
  const range=$("#fontSizeRange",page);
  range.addEventListener("input",()=>{
    settings().fontSize=Number(range.value);
    $("#fontSizeVal",page).textContent=`${range.value}pt`;
    $("#fontSizePreview",page).style.fontSize=`${range.value}px`;
    applySettings();
  });
  range.addEventListener("change",()=>{markDirty();renderHome(false)});
  page.querySelectorAll("[data-font]").forEach(b=>b.onclick=()=>{
    const id=b.dataset.font;
    updateSettings({fontFamily:id,customFont:customFonts().find(f=>f.id===id)||null});
  });
  page.querySelectorAll("[data-font-delete]").forEach(b=>b.onclick=()=>deleteCustomFont(b.dataset.fontDelete));
  $("#fontUpload",page).onclick=()=>$("#fontPicker").click();
  $("#setLanguage",page).onclick=()=>openChoiceSheet("언어",[
    {value:"device",label:"기기 설정과 같게"}
  ],settings().language,v=>updateSettings({language:v}));
  $("#setWeekStart",page).onclick=()=>openChoiceSheet("캘린더 시작 요일",[
    {value:0,label:"일요일"},{value:1,label:"월요일"}
  ],settings().weekStart,v=>updateSettings({weekStart:Number(v)}));
  $("#setPinEnabled",page).onclick=async()=>{
    if(settings().pinEnabled){
      if(await askPin("비밀번호를 입력해 주세요")){
        if(bioState.enabled){bioState.enabled=false;saveBio()}
        updateSettings({pinEnabled:false});
        toast("암호 잠금을 껐어요.");
      }
    }else if(settings().pinHash){
      updateSettings({pinEnabled:true});
      toast("암호 잠금을 켰어요.");
    }else{
      const pinHash=await createPin();
      if(pinHash){
        updateSettings({pinHash,pinEnabled:true});
        toast("암호 잠금을 켰어요.");
      }
    }
  };
  $("#setBioEnabled",page).onclick=async()=>{
    if(bioState.enabled){
      bioState.enabled=false;saveBio();refreshSettings();
      toast(`${bioLabel()}를 껐어요.`);
      return;
    }
    if(!(settings().pinEnabled&&settings().pinHash)){toast("암호 잠금을 먼저 켜 주세요.");return}
    if(!(await checkBioSupport())){toast(`이 기기에서는 ${bioLabel()}를 사용할 수 없어요.`);refreshSettings();return}
    if(!(await askPin("비밀번호를 입력해 주세요")))return;
    try{
      /* 이미 등록된 자격증명이 있으면 인증 테스트로 재사용하고, 안 되면 새로 등록한다. */
      let ok=false;
      if(bioState.credId){try{ok=await authenticateBio()}catch{ok=false}}
      if(ok){bioState.enabled=true;saveBio()}
      else ok=await registerBio();
      if(ok)toast(`${bioLabel()}를 켰어요.`);
    }catch{
      toast(`${bioLabel()} 등록을 마치지 못했어요.`);
    }
    refreshSettings();
  };
  $("#setPinChange",page).onclick=async()=>{
    if(settings().pinHash&&!(await askPin("지금 비밀번호를 입력해 주세요")))return;
    const pinHash=await createPin();
    if(pinHash){
      updateSettings({pinHash,pinEnabled:true});
      toast("암호를 바꿨어요.");
    }
  };
  const saveSyncConfig=()=>{
    config.name=$("#syncName",page).value.trim();
    config.token=$("#syncToken",page).value.trim();
    config.repoFullName=SYNC_REPO;
    if(!config.branch)config.branch="main";
    if(!config.folder)config.folder="shh-diary";
    if(config.name&&config.token){githubOwner=currentAccount;store.set(LS.githubOwner,githubOwner)}
    saveConfig();
  };
  $("#syncSave",page).onclick=async()=>{saveSyncConfig();await syncNow();refreshSettings()};
  $("#syncNowBtn",page).onclick=async()=>{saveSyncConfig();await syncNow();refreshSettings()};
  {const b=$("#syncDisconnectBtn",page);if(b)b.onclick=()=>confirmSheet("깃허브 연결을 끊을까요? 일기는 이 기기에 그대로 남아요.",()=>{
    /* v248: 이름·토큰만 지우고 동기화를 멈춘다. 일기 데이터는 건드리지 않는다. */
    clearTimeout(pushTimer);pushTimer=null;pushRetryDelay=0;
    config.name="";config.token="";saveConfig();
    githubOwner="";store.del(LS.githubOwner);
    repoSizeKB=null;repoSizeFailed=false;
    toast("깃허브 연결을 끊었어요.");
    refreshSettings();
  },{confirmText:"연결 끊기"});}
  {const b=$("#googleLoginBtn",page);if(b)b.onclick=async()=>{if(googleBusy)return;b.disabled=true;const sp=b.querySelector("span");if(sp)sp.textContent="로그인 중이에요…";await googleLogin();refreshSettings();};}
  {const b=$("#googleProfileBtn",page);if(b)b.onclick=openGoogleProfileSheet;}
  {const b=$("#googleLogoutBtn",page);if(b)b.onclick=()=>confirmSheet("로그아웃할까요?",googleLogout,{confirmText:"로그아웃"});}
  {const b=$("#driveSyncNowBtn",page);if(b)b.onclick=async()=>{
    if(googleLoggedIn()&&googleDriveScopeOk){driveSyncNow({manual:true});return}
    b.disabled=true;
    /* 로그인하면 그 자리에서 자동 동기화까지 끝난다(중복 실행 없음).
       드라이브 권한이 빠졌으면 동의 화면으로 다시 받는다. */
    await googleLogin({forceConsent:googleLoggedIn()&&!googleDriveScopeOk});
    refreshSettings();
  };}
  $("#backupExport",page).onclick=exportBackup;
  $("#backupRestore",page).onclick=()=>$("#backupPicker").click();
  if(show){maybeSilentGoogleLogin(true);
    /* v247: 화면에 보이는 저장 공간만 조회한다. */
    if(storageMode==="github")fetchRepoSize();
    if(storageMode==="google")fetchDriveQuota(true);
    /* v244: 토큰이 살아 있으면 설정 열 때 자동으로 받아 병합한다. */
    if(googleLoggedIn()&&googleDriveScopeOk&&(driveDirty||Date.now()-lastDrivePullAt>=60000))
      driveSyncNow().catch(()=>{});
  }
  else if(!page.classList.contains("hidden")&&storageMode==="google")fetchDriveQuota();
}

/* v132: 홈 결정적 재설계 — 작성 시트(v124/v129 성공 방식)와 동일하게
   #app 자체를 visualViewport에 정확히 맞춘다(top=offsetTop, height=vv.height).
   글 목록(#home)만 내부 스크롤하고 입력창은 컨테이너 하단에 있어,
   키보드가 열리면 컨테이너가 줄어 입력창이 액세서리 바 바로 위에 붙는다.
   window 스크롤·여백 보정을 전혀 쓰지 않으므로 iOS 자동 스크롤과
   서로 밀어내는 진동/공간/위로 튐이 구조적으로 생기지 않는다. */
let kbRaf=0,homeWatchRaf=0;
function syncHomeToViewport(){
  const vv=window.visualViewport,app=$("#app"),home=$("#home");
  if(!app)return;
  if(app.style.paddingBottom)app.style.paddingBottom="";
  if(!vv){app.style.top="0px";app.style.height="100dvh";return}
  const top=Math.round(vv.offsetTop*10)/10;
  const height=Math.round(vv.height*10)/10;
  /* 아래쪽(최근 글)을 보고 있었으면 높이가 바뀌어도 아래에 붙여 둔다.
     위쪽 옛 글을 읽는 중이면 스크롤 위치를 건드리지 않는다. */
  const nearBottom=home&&(home.scrollHeight-home.scrollTop-home.clientHeight<90);
  if(app.__vvTop!==top){app.__vvTop=top;app.style.top=top+"px"}
  if(app.__vvHeight!==height){app.__vvHeight=height;app.style.height=height+"px"}
  if(home&&nearBottom&&home.scrollTop<home.scrollHeight-home.clientHeight-1)
    home.scrollTop=home.scrollHeight;
}
function homeWatchLoop(){
  homeWatchRaf=0;
  const vv=window.visualViewport,el=$("#composer");
  syncHomeToViewport();
  const focused=el&&!el.classList.contains("hidden")&&el.contains(document.activeElement);
  const kbOpen=vv&&Math.max(0,kbInsetNow(vv))>80;
  /* 키보드 애니메이션 동안 매 프레임 맞추고, 닫히면 마지막 동기화 후 멈춘다. */
  if(focused||kbOpen)homeWatchRaf=requestAnimationFrame(homeWatchLoop);
}
function startHomeWatch(){
  if(!homeWatchRaf)homeWatchRaf=requestAnimationFrame(homeWatchLoop);
}
function syncComposerToKeyboard(){
  const vv=window.visualViewport,el=$("#composer");
  if(!vv){syncHomeToViewport();return}
  const kbInset=Math.max(0,kbInsetNow(vv));
  const kbOpen=kbInset>80;
  document.body.classList.toggle("kb-open",kbOpen);
  syncHomeToViewport();
  const page=$("#composePage");
  if(page&&!page.classList.contains("hidden")){
    syncComposeSheetToViewport();
    startComposeWatch();
  }
  if(el&&!el.classList.contains("hidden")&&el.contains(document.activeElement))
    startHomeWatch();
}
/* v112: iOS에서 getBoundingClientRect 좌표계와 visualViewport 좌표계가
   offsetTop만큼 어긋나, gap 계산이 음수가 되어 보정이 전혀 안 먹었다
   (v109~v112에서 빈 공간이 그대로였던 원인). fixed top:0 프로브의
   rect.top으로 좌표계 차이를 실측해 목표 위치를 보정한다.
   또 innerHeight가 키보드와 함께 줄어드는 환경에서는 kbInset이 0이
   되므로, 키보드 없을 때의 visualViewport 높이를 기준값으로 잡는다. */
let vvBaseHeight=0,kbProbe=null;
function kbInsetNow(vv){
  const ae=document.activeElement;
  const editing=ae&&(ae.isContentEditable||/INPUT|TEXTAREA/.test(ae.tagName));
  if(!editing)vvBaseHeight=vv.height;
  else if(vv.height>vvBaseHeight)vvBaseHeight=vv.height;
  return Math.max(window.innerHeight-vv.height,vvBaseHeight-vv.height);
}
function visualBottomInRectCoords(vv){
  if(!kbProbe){
    kbProbe=document.createElement("div");
    kbProbe.style.cssText="position:fixed;top:0;left:0;width:1px;height:1px;pointer-events:none;visibility:hidden";
    document.body.appendChild(kbProbe);
  }
  return vv.height-kbProbe.getBoundingClientRect().top;
}
/* v122: 작성 시트에서 글을 써내려갈 때 커서가 항상 보이게 본문 스크롤.
   에디터 높이는 내용만큼만 늘고 사진은 글 바로 아래에 있어,
   본문(.compose-body)을 스크롤하면 글과 사진이 같이 내려간다.
   입력/커서 이동 때마다 커서 위치를 재서 본문 보이는 영역
   (툴바 위) 밖이면 그만큼 본문을 스크롤한다. 사용자가 직접
   스크롤해 사진을 보는 동안에는 커서가 안 움직여 건드리지 않는다. */
let composeCaretRaf=0,composeInputPinUntil=0;
/* v129: 사진이 있을 때 입력/줄바꿈하면 본문을 맨 아래까지 스크롤해
   사진 전체와 커서가 툴바 위에 보이게 한다. 커서만 보이게 하면
   커서 아래 사진이 툴바 뒤로 밀려 잘렸다. */
function scrollComposeBodyToBottom(){
  const page=$("#composePage");
  if(!page||page.classList.contains("hidden"))return;
  const body=$(".compose-body",page);
  if(body)body.scrollTop=body.scrollHeight;
}
function pinComposeBottomOnInput(){
  if(!composeState||!composeState.media.length)return;
  composeInputPinUntil=Date.now()+700;
  scrollComposeBodyToBottom();
  requestAnimationFrame(scrollComposeBodyToBottom);
  [60,180,350].forEach(ms=>setTimeout(scrollComposeBodyToBottom,ms));
}
function scrollComposeCaretIntoView(){
  composeCaretRaf=0;
  if(Date.now()<composeInputPinUntil){scrollComposeBodyToBottom();return}
  if(Date.now()<composePinBottomUntil&&!composePinCancelled)return;
  const page=$("#composePage"),input=$("#composeInput");
  if(!page||page.classList.contains("hidden")||!input)return;
  if(document.activeElement!==input)return;
  const body=$(".compose-body",page),toolbar=$(".compose-toolbar",page);
  if(!body)return;
  const sel=getSelection();
  if(!sel||!sel.rangeCount||!input.contains(sel.anchorNode))return;
  const range=sel.getRangeAt(0).cloneRange();
  range.collapse(true);
  let rect=range.getBoundingClientRect();
  if(!rect.height){
    const rects=range.getClientRects();
    if(rects.length)rect=rects[0];
  }
  if(!rect.height&&!rect.top)return;
  const bodyRect=body.getBoundingClientRect();
  const visibleTop=bodyRect.top+8;
  let visibleBottom=bodyRect.bottom-16;
  if(toolbar)visibleBottom=Math.min(visibleBottom,toolbar.getBoundingClientRect().top-16);
  const vv=window.visualViewport;
  if(vv)visibleBottom=Math.min(visibleBottom,visualBottomInRectCoords(vv)-16);
  const caretBottom=rect.bottom||rect.top+20;
  if(caretBottom>visibleBottom)body.scrollTop+=caretBottom-visibleBottom;
  else if(rect.top<visibleTop)body.scrollTop-=visibleTop-rect.top;
}
function scheduleComposeCaretScroll(){
  if(!composeCaretRaf)composeCaretRaf=requestAnimationFrame(scrollComposeCaretIntoView);
  /* iOS는 입력 직후 레이아웃/키보드 위치가 늦게 잡혀 한 번만 재면
     커서가 툴바·액세서리 바 뒤에 남을 수 있어 짧게 재확인한다. */
  [60,180].forEach(ms=>setTimeout(scrollComposeCaretIntoView,ms));
}
function bindComposeCaretScroll(input){
  input.addEventListener("input",()=>{pinComposeBottomOnInput();scheduleComposeCaretScroll()});
  input.addEventListener("keyup",e=>{if(e.key==="Enter")pinComposeBottomOnInput();scheduleComposeCaretScroll()});
  input.addEventListener("click",scheduleComposeCaretScroll);
  input.addEventListener("focus",scheduleComposeCaretScroll);
  input.addEventListener("compositionend",scheduleComposeCaretScroll);
  if(!document.__composeCaretBound){
    document.__composeCaretBound=true;
    document.addEventListener("selectionchange",()=>{
      const el=$("#composeInput");
      if(el&&document.activeElement===el)scheduleComposeCaretScroll();
    });
  }
}
/* v124: 작성 시트를 visualViewport에 정확히 맞춘다.
   fixed 시트의 top을 vv.offsetTop, 높이를 vv.height로 두면
   시트 아래끝 = 액세서리 바 바로 위가 된다. inner는 flex column이라
   본문이 남은 높이를 다 차지하고 툴바가 그 아래에 붙으므로,
   본문 아래끝도 툴바 바로 위에서 끝난다(가려짐/빈 공간 없음).
   키보드 애니메이션·iOS 자동 스크롤로 offsetTop/height가 바뀌는 동안은
   감시 루프가 매 프레임 다시 맞춰 값이 달라질 때만 스타일을 쓴다. */
let composeWatchRaf=0;
function syncComposeSheetToViewport(){
  const vv=window.visualViewport,page=$("#composePage");
  if(!page||page.classList.contains("hidden"))return;
  if(!vv){page.style.top="0px";page.style.height="100dvh";return}
  /* v139: 너비/왼쪽은 CSS로 화면 가득 고정한다. vv.width를 쓰면
     시트가 화면보다 좁아져 왼쪽으로 쏠리고 전송 버튼이 오른쪽 끝에
     붙지 않았다. top/height만 키보드에 맞춘다. */
  const top=Math.round(vv.offsetTop*10)/10;
  const height=Math.round(vv.height*10)/10;
  if(page.__vvTop!==top){page.__vvTop=top;page.style.top=top+"px"}
  if(page.style.left)page.style.left="";
  if(page.style.width)page.style.width="";
  if(page.__vvHeight!==height){page.__vvHeight=height;page.style.height=height+"px"}
  const inner=$(".compose-inner",page);
  if(inner&&inner.style.paddingBottom)inner.style.paddingBottom="";
}
function alignComposeToolbar(){syncComposeSheetToViewport()}
function composeWatchLoop(){
  composeWatchRaf=0;
  const vv=window.visualViewport,page=$("#composePage");
  if(!page||page.classList.contains("hidden"))return;
  syncComposeSheetToViewport();
  if(Date.now()<composeInputPinUntil){
    const b=$(".compose-body",page);
    if(b&&b.scrollTop<b.scrollHeight-b.clientHeight-1)b.scrollTop=b.scrollHeight;
  }else if(Date.now()<composePinBottomUntil&&!composePinCancelled){
    const b=$(".compose-body",page);
    if(b&&b.scrollTop<b.scrollHeight-b.clientHeight-1)b.scrollTop=b.scrollHeight;
  }else if(vv&&Math.max(0,kbInsetNow(vv))>80)scrollComposeCaretIntoView();
  composeWatchRaf=requestAnimationFrame(composeWatchLoop);
}
function startComposeWatch(){
  if(!composeWatchRaf)composeWatchRaf=requestAnimationFrame(composeWatchLoop);
}
function queueKbSync(){
  if(kbRaf)return;
  kbRaf=requestAnimationFrame(()=>{kbRaf=0;syncComposerToKeyboard()});
}
function bindKeyboardSync(){
  const vv=window.visualViewport;
  if(vv){vv.addEventListener("resize",queueKbSync);vv.addEventListener("scroll",queueKbSync)}
  window.addEventListener("resize",queueKbSync);
  document.addEventListener("focusin",()=>{
    queueKbSync();
    /* v132: 홈은 #app을 visualViewport에 맞추는 감시로 입력창을 붙인다. */
    [200,500,900].forEach(ms=>setTimeout(()=>{queueKbSync();alignComposeToolbar();startComposeWatch()},ms));
  });
  document.addEventListener("focusout",()=>{setTimeout(()=>{const ae=document.activeElement;if(!ae||!(ae.isContentEditable||/INPUT|TEXTAREA/.test(ae.tagName)))document.body.classList.remove("kb-open");queueKbSync()},120);setTimeout(queueKbSync,350)});
  queueKbSync();
}

/* 시작 */
function init(){
  window.__shhReady=true;
  if(window.__shhBoot)clearTimeout(window.__shhBoot);
  $("#searchBtn").innerHTML=ICONS.search;
  $("#settingsBtn").innerHTML=ICONS.gear;
  $("#micBtn").innerHTML=ICONS.mic;
  $("#lockMascot").innerHTML=mascotSVG();
  lastLockMascotSrc=mascotSrc();
  applySettings();
  /* 홈 내용을 그리기 전에 잠금을 먼저 띄우고 PIN 핸들러부터 붙인다.
     홈 렌더·동기화·서비스워커 갱신은 잠금 해제 뒤로 미뤄 첫 터치가 씹히거나
     입력 도중 버벅이지 않게 한다. */
  const locked=settings().pinEnabled&&settings().pinHash;
  appLocked=!!locked;
  if(locked)$("#lock").classList.remove("hidden");
  else{
    document.documentElement.classList.remove("boot-locked","boot-dark");
    if(window.__shhEarlyPin){window.__shhEarlyPin.stop();window.__shhEarlyPin=null}
  }
  const startApp=()=>{
    migrateAndHydrateMedia().catch(()=>{});
    renderHome();
    renderReplyBar();
    autoGrow();
    if(isConfigured())pullRemote(true).then(()=>{if(dirty)schedulePush(300)});
    if(!googleAccessToken)restoreGoogleToken();
    if(googleLoggedIn())driveSyncNow().catch(()=>{});
    maybeAutoRenewGoogle();
    if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(r=>r.update()).catch(()=>{});
  };
  if(locked){
    afterUnlockWork=startApp;
    setupLock();
  }else startApp();
  bindSwipeGestures();
  bindKeyboardSync();
  $("#datePill").onclick=()=>{
    const n=new Date();
    calCursor=new Date(n.getFullYear(),n.getMonth(),1);
    calSelected=dateKey(n);
    renderCalendar();
  };
  $("#searchBtn").onclick=()=>renderSearch();
  $("#settingsBtn").onclick=()=>renderSettings();
  /* v154: + 메뉴 복원 — 태그/사진·영상/음성녹음.
     pointerdown에서 포커스 이동만 막아 키보드·위치를 유지한다. */
  $("#plusBtn").addEventListener("touchstart",e=>{e.preventDefault()},{passive:false});
  $("#plusBtn").addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();suppressNextClick();togglePlusMenu()});
  /* v149: # 버튼 없음. 입력창에 #를 치면 태그 선택 바가 뜬다.
     이어서 태그 이름을 직접 치고 스페이스를 눌러도 기존처럼 변환된다. */
  $("#input").addEventListener("input",e=>{
    if(e.data!=="#"||e.isComposing)return;
    const input=$("#input");
    if(tagPickerEl&&tagPickerTarget&&tagPickerTarget.el===input){
      tagPickerTarget.replaceHash=true;
      return;
    }
    toggleTagPicker(input,document.querySelector(".composer-row"),autoGrow,{replaceHash:true,pending:true});
  });
  /* v134: 전송 버튼 탭 시 입력창 포커스를 유지해 한 번에 저장.
     기존에는 탭 순간 blur로 키보드가 내려가며 버튼 위치가 밀려 클릭이 씹혔고,
     두 번째 탭에야 저장됐다. pointerdown에서 기본 동작(포커스 이동)을 막고
     그 자리에서 바로 저장한다. 저장 후 텍스트가 비워지므로 뒤이은 click은 무해. */
  const sendBtn=$("#sendBtn");
  sendBtn.addEventListener("pointerdown",e=>{
    e.preventDefault();
    const inputEl=$("#input");
    const wasFocused=document.activeElement===inputEl;
    submitInput();
    if(wasFocused&&document.activeElement!==inputEl)inputEl.focus({preventScroll:true});
  });
  sendBtn.onclick=submitInput;
  const input=$("#input");
  bindTagEditor(input,autoGrow,{pending:true});setEditor(input,"");
  /* v132: 입력창을 누르면 최근 글이 입력창 바로 위에 오게 목록을 맨 아래로.
     이후 키보드 애니메이션 동안은 nearBottom 유지가 아래에 붙여 둔다. */
  input.addEventListener("focus",()=>{
    const home=$("#home");if(home)home.scrollTop=home.scrollHeight;
    startHomeWatch();
  });
  /* v133: 엔터는 줄바꿈, 등록은 전송 버튼으로만. (Enter 핸들러 없음 = contenteditable 기본 줄바꿈) */
  $("#fab").onclick=()=>openCompose();
  const bindPicker=(id,handler)=>{
    const el=$(id);
    const restoreFocus=()=>{
      if(!pickerReturnFocus)return;
      const t=$(pickerReturnFocus);pickerReturnFocus=null;
      if(t)setTimeout(()=>{if(document.activeElement!==t)t.focus({preventScroll:true})},60);
    };
    el.addEventListener("change",()=>{
      if(el.files&&el.files.length)handler(el.files);
      el.value="";
      restoreFocus();
    });
    /* 선택을 취소해도 입력하던 곳으로 포커스를 돌려 키보드를 다시 올린다 */
    el.addEventListener("cancel",restoreFocus);
  };
  bindPicker("#filePicker",attachUnified);
  bindPicker("#cameraPicker",attachFiles);
  bindPicker("#profilePicker",files=>handleProfileImage(files[0]));
  bindPicker("#fontPicker",files=>handleFontUpload(files));
  bindPicker("#backupPicker",files=>restoreBackup(files[0]));
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){$("#micBtn").classList.add("off");$("#micBtn").title="이 브라우저는 음성 입력을 지원하지 않아요"}
  bindDictationButton($("#micBtn"),$("#input"),autoGrow);
  // 팝오버/메뉴는 바깥을 누르는 즉시 닫는다. 여는 버튼과 팝오버 안쪽은 제외해
  // 토글·날짜/시간 전환·휠 스크롤이 그대로 동작하게 한다.
  // 작성 시트 자체는 여기서 닫지 않으므로 입력 중인 내용은 사라지지 않는다.
  document.addEventListener("pointerdown",e=>{
    if(!e.target.closest("#composePop,#composeDatePill,#composeTimePill"))closeComposePop();
    if(!e.target.closest("#tagPicker,#composeTag,#plusMenu,#plusBtn")){closeTagPicker();closePlusMenu()}
  });
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"){closeComposePop();closeTagPicker();closePlusMenu();closeSheet();closeContextMenu()}
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change",applySettings);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")syncOnResume();else relockSession()});
  window.addEventListener("pagehide",relockSession);
  window.addEventListener("focus",syncOnResume);
  window.addEventListener("pageshow",syncOnResume);
  window.addEventListener("online",()=>{pushRetryDelay=0;syncOnResume()});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
if("serviceWorker"in navigator){
  // 이미 옛 서비스워커가 제어 중이었다면 새 버전 활성화 시 1회 자동 새로고침.
  // 첫 설치(제어자 없음) 때는 새로고침하지 않음.
  const hadController=!!navigator.serviceWorker.controller;
  let reloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{
    if(reloaded||!hadController)return;
    reloaded=true;location.reload();
  });
}

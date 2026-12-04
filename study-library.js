import {spiritStudyContent} from './spirit-study.js';
import {canaanStudyMap} from './canaan-map.js';
import {studyContent} from './study-content.js';
const entries=[["헷", "Hittites", "두려움 · 낙심", "헤브론 산지", "두려움 때문에 약속보다 환경을 크게 바라보는 모습을 돌아봅니다. 자료는 과거의 상처, 위압감, 부정적인 예상이 마음을 위축시키는 과정을 설명합니다.", "하나님의 사랑을 신뢰하고, 상황을 넘어서는 믿음과 담대함을 구합니다.", "지혜의 영", "여호와의 영", "두려움이 커질 때 내가 붙잡을 약속은 무엇인가요?", "요한일서 4:18", "1JN/4/18", "디모데후서 1:7", "2TI/1/7", "3–4"], ["기르가스", "Girgashites", "세상 집착 · 불안정", "자료에서 갈릴리 서편으로 설명", "눈앞의 이익과 염려에 마음이 묶여 신앙의 우선순위가 흔들리는 모습을 상징적으로 설명합니다. 불신과 회의, 과거의 습관으로 돌아가려는 태도를 함께 다룹니다.", "위의 것을 구하고, 감정이나 상황보다 말씀을 삶의 기준으로 삼습니다.", "지식의 영", "지혜의 영", "지금 나의 선택을 가장 크게 움직이는 가치는 무엇인가요?", "골로새서 3:1", "COL/3/1", "골로새서 3:2", "COL/3/2", "5–6"], ["아모리", "Amorites", "교만 · 비방", "요단 서편 산지", "자기 지식과 경험을 앞세우고 말로 자신을 높이거나 타인을 판단하는 태도를 돌아봅니다. 인정 욕구와 자기 의, 공동체를 해치는 말이 주요 주제입니다.", "겸손히 듣고, 자기주장보다 순종을 선택하며 말의 방향을 생명과 치유로 바꿉니다.", "모략의 영", "총명의 영", "내 말은 누군가를 세우고 있나요, 나를 높이고 있나요?", "야고보서 4:6", "JAS/4/6", "갈라디아서 2:20", "GAL/2/20", "7–8"], ["가나안", "Canaanites", "탐욕 · 물질주의", "해변과 요단 평지", "소유와 성공을 신앙의 목적이나 안전의 근거로 삼는 태도를 살핍니다. 하나님과의 관계를 거래처럼 생각하거나 이익 때문에 원칙을 타협하는 모습도 다룹니다.", "자족과 감사, 나눔을 실천하고 모든 소유를 맡겨진 것으로 바라보는 청지기 태도를 배웁니다.", "여호와의 영", "모략의 영", "물질은 내 삶에서 도구인가요, 주인인가요?", "디모데전서 6:6", "1TI/6/6", "마태복음 6:21", "MAT/6/21", "9–10"], ["브리스", "Perizzites", "무절제 · 나태", "산지의 성벽 없는 마을", "성벽 없는 마을이라는 자료의 비유를 통해 삶의 경계와 습관이 무너진 상태를 설명합니다. 유혹을 거절하지 못하거나 말씀과 기도의 기준이 희미해지는 모습을 돌아봅니다.", "작은 거룩한 습관을 다시 세우고, 절제와 실행할 힘을 구하며 필요한 경계를 분명히 합니다.", "재능의 영", "재능의 영", "이번 주 다시 세울 작은 습관 하나는 무엇인가요?", "잠언 25:28", "PRO/25/28", "갈라디아서 5:23", "GAL/5/23", "11–12"], ["히위", "Hivites", "타협 · 인본주의", "세겜과 기브온 근처", "겉으로 평화롭고 합리적으로 보여도 진리의 기준을 놓칠 수 있다는 주제를 다룹니다. 기브온의 조약 이야기를 통해 속임수, 형식적 신앙, 편안함에 안주하는 태도를 살핍니다.", "결정하기 전에 하나님께 묻고, 관계와 감정만으로 판단하기보다 말씀에 비추어 분별합니다.", "총명의 영", "지식의 영", "좋은 게 좋은 것이라며 넘겨버린 기준은 없나요?", "여호수아 9:14", "JOS/9/14", "마태복음 10:16", "MAT/10/16", "13–14"], ["여부스", "Jebusites", "완고함 · 자기중심성", "예루살렘 · 여부스", "마음의 높은 자리를 끝까지 내어주지 않으려는 고집을 요새에 비유합니다. 냉소와 조롱, 타인을 누르는 태도, 익숙한 신앙 뒤에서 변화를 거부하는 모습을 돌아봅니다.", "겸손과 경외로 자신을 내려놓고, 자기중심의 자리를 예배와 순종의 자리로 바꿉니다.", "여호와를 경외하는 영", "여호와를 경외하는 영", "하나님께 내어드리기 어려운 나의 고집은 무엇인가요?", "사무엘하 5:6", "2SA/5/6", "역대하 3:1", "2CH/3/1", "15–16"]];
const safe=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const heading=(tag,title,sub)=>`<header class="page-heading"><p class="eyebrow">${tag}</p><h1>${title}</h1><p class="lead">${sub}</p></header>`;
export function libraryScreen() {
 const resources=[
  ['bible-map','map','성경 지도','성경 속 장소와 인물의 여정을 살펴보세요.'],
  ['seven-study','studyMode','일곱 족속과 일곱 영','족속별 이야기와 일곱 영을 비교해 보세요.']
 ];
 return '<header class="page-heading library-page-heading"><p class="eyebrow">STUDY LIBRARY</p><h1>자료실</h1><p class="lead">성경 지도와 주제별 학습 자료로 말씀의 배경을 살펴보세요.</p></header>'+
  '<div class="study-library-grid">'+resources.map(([route,symbol,title,description])=>
   '<button type="button" class="study-library-card" data-nav="'+route+'">'+
   '<span class="study-library-art" data-icon="'+symbol+'" aria-hidden="true"></span>'+
   '<span class="study-library-copy"><strong>'+title+'</strong><span>'+description+'</span></span>'+
   '<span class="study-library-arrow" data-icon="right" aria-hidden="true"></span></button>'
  ).join('')+'</div>';
}
let section='overview',tribe=0,contrast='A';
const tabs=[['overview','족속과 지도'],['tribes','족속별 상세'],['spirits','여호와의 일곱 영'],['compare','일곱 성령 대조'],['warfare','영적 전쟁']];
export function studyLibraryAction(target){if(['A','B'].includes(target.studyContrast)){contrast=target.studyContrast;return true;}if(tabs.some(([key])=>key===target.studySection)){section=target.studySection;return true;}if('studyTribe' in target){const n=Number(target.studyTribe);if(Number.isInteger(n)&&n>=0&&n<entries.length){tribe=n;return true;}}return false;}
const pointIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12 4 4 8-8"/></svg>';
function pointParts(text){let depth=0;for(let i=0;i<text.length;i++){if('（('.includes(text[i]))depth++;if('）)'.includes(text[i]))depth=Math.max(0,depth-1);if(':：'.includes(text[i])&&!depth&&!( /\d/.test(text[i-1]||'')&&/\d/.test(text[i+1]||'')))return [text.slice(0,i+1),text.slice(i+1).trim()];}return ['',text];}
function prose(blocks){
 let html='',open=false,list=false,index=0;
 const closeList=()=>{if(list){html+='</div>';list=false;}};
 const closeSection=()=>{closeList();if(open){html+='</div></section>';open=false;}};
 for(const [blockIndex,[kind,text]] of blocks.entries()){
  if(kind==='h'){
   closeSection();index++;
   if(blocks[blockIndex+1]?.[0]==='h'){html+=`<h2 class="study-section-title study-group-title">${safe(text)}</h2>`;continue;}
   const match=text.match(/^(\d+[.)]|[①-⑦])\s*(.*)$/),number=match?match[1]:String(index).padStart(2,'0'),title=match?match[2]:text;
   html+=`<section class="study-topic-section"><h3><span class="study-topic-number">${safe(number)}</span><span>${safe(title)}</span></h3><div class="study-topic-body">`;open=true;
  }else if(kind==='quote'){closeList();html+=`<blockquote class="study-source-quotation">${safe(text)}</blockquote>`;}else if(kind==='li'){
   if(!list){html+='<div class="study-point-grid" role="list">';list=true;}
   const [label,body]=pointParts(text);
   html+=`<div class="study-point" role="listitem"><span class="study-point-symbol">${pointIcon}</span><div>${label?`<h4>${safe(label)}</h4>`:''}<p>${safe(body)}</p></div></div>`;
  }else{closeList();html+=`<p class="${open?'study-body-paragraph':'study-intro-paragraph'}">${safe(text)}</p>`;}
 }
 closeSection();return html;
}
const meanings=studyContent.profileTable.map(row=>row[2]);
const symbols=studyContent.profileTable.map(row=>row[4]);
const locations=studyContent.profileTable.map(row=>row[3]);
function overview(){const intro=studyContent.overview.map(([kind,text],i)=>[kind,i===0?text.replace(/^가나안 일곱 족속과 영적 의미\s*/,''):text]);return `<div class="study-prose study-panel"><h2>가나안 일곱 족속과 영적 의미</h2>${prose(intro)}</div><div class="study-overview-layout"><div class="study-overview-map">${canaanStudyMap()}</div><section class="study-overview-summary"><h2 class="study-section-title">족속별 비교</h2><div class="study-background-grid">${entries.map((e,i)=>`<article><header><span>0${i+1}</span><h3>${e[0]}</h3><small>${e[1]}</small></header><dl><div><dt>이름의 의미</dt><dd>${meanings[i]}</dd></div><div><dt>주요 거주지</dt><dd>${locations[i]}</dd></div><div><dt>영적·상징적 의미</dt><dd>${symbols[i]}</dd></div></dl><button class="text-action" data-study-section="tribes" data-study-tribe="${i}">자세한 설명 →</button></article>`).join('')}</div></section></div><section class="study-prose study-panel study-structured"><h2>각 족속의 배경</h2>${prose(studyContent.descriptions)}</section>`;}
function tribeDetail(){const e=entries[tribe];return `<nav class="study-tribe-picker" aria-label="족속 선택">${entries.map((v,i)=>`<button data-study-tribe="${i}" aria-pressed="${tribe===i}">${v[0]}</button>`).join('')}</nav><article class="study-prose study-panel study-full-detail"><header><small>${e[1]}</small><h2>${e[0]} 족속</h2></header>${prose(studyContent.tribes[tribe])}</article>`;}
function contrastTable(which){return `<div class="study-contrast-table">${studyContent['table'+which].map(row=>`<article><div class="study-contrast-flow"><div><small>${which==='A'?'가나안 족속 (대적의 영)':'가나안 7족속 (육의 속성)'}</small><h3>${row.name} 족속</h3></div><span class="study-contrast-arrow">↔</span><div><small>${which==='A'?'여호와의 일곱 성령':'하나님의 일곱 영 (사 11:2)'}</small><h3>${row.spirit}</h3></div></div><dl><div><dt>${which==='A'?'영적 의미 (공격 내용)':'영적 의미 (대적하는 세력)'}</dt><dd>${row.meaning}</dd></div><div><dt>영적 승리의 원리</dt><dd>${row.principle}</dd></div></dl></article>`).join('')}</div>`;}
function comparison(){return `<nav class="study-comparison-switch" aria-label="대조 내용 선택"><button data-study-contrast="A" aria-pressed="${contrast==='A'}">주권과 속성의 관계</button><button data-study-contrast="B" aria-pressed="${contrast==='B'}">상세 영적 비교</button></nav>${contrast==='A'?`<h2 class="study-section-title">여호와의 영 vs 가나안 족속 · 주권의 대결</h2><div class="study-prose study-panel"><p>가나안 일곱 족속이 우리 영혼의 성장을 가로막는 '일곱 가지 죄의 뿌리'라면, 이사야 11장 2절에 언급된 '여호와의 일곱 영'은 그 대적들을 진멸하고 하나님의 통치를 완성하는 '성령의 일곱 가지 속성'이다.</p></div>${contrastTable('A')}<div class="study-prose study-panel study-structured"><h2>구체적인 관계 분석 및 적용</h2>${prose(studyContent.relations)}</div>`:`<h2 class="study-section-title">가나안 7족속과 일곱 성령의 대조표</h2><div class="study-prose study-panel"><p>성경적 관점에서 가나안 7족속은 우리가 정복해야 할 인간의 본성적 죄악과 어두움을 상징하며, 하나님의 일곱 영(성령)은 이를 이기고 온전함에 이르게 하는 하나님의 신성한 능력을 상징한다.</p></div>${contrastTable('B')}<div class="study-prose study-panel study-structured"><h2>상세 영적 비교 분석</h2>${prose(studyContent.alternate)}</div>`}`;}
export function sevenStudyScreen(){return heading('BIBLE STUDY','일곱 성령과 가나안 일곱 족속','지도와 배경, 족속별 세부 설명, 일곱 성령의 관계를 살펴보세요.')+`<nav class="study-section-tabs" aria-label="학습 분류">${tabs.map(([key,title])=>`<button data-study-section="${key}" aria-pressed="${section===key}">${title}</button>`).join('')}</nav><div class="study-reading-content">${({overview,tribes:tribeDetail,spirits:()=>spiritStudyContent(prose),compare:comparison,warfare:()=>`<article class="study-prose study-panel study-structured"><h2>영적 전쟁 · 대체와 통치</h2>${prose(studyContent.warfare)}</article>`})[section]()}</div>`;}

export {prose as renderStudyBlocks};

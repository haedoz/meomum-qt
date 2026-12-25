import {genEstLiteral} from './ot-literal-gen-est.js?v=569';
import {jobMalLiteral} from './ot-literal-job-mal.js?v=574';
import {matRevLiteral} from './nt-literal-mat-rev.js?v=574';
import {koreanRevisedHeadings} from './korean-revised-headings.js?v=398';
import {cleanReflectionHtml, mountReflectionEditor, prepareReflectionPreviews, validReflectionFormat, compressedPhoto} from './reflection-editor.js?v=556';
import {spiritStudyAction} from './spirit-study.js';
import {startAppUpdates} from './app-updates.js?v=464';
import {libraryScreen,sevenStudyScreen,studyLibraryAction} from './study-library.js?v=512';
import {enochChapters} from './enoch-data.js?v=575';
import {jubileesChapters} from './jubilees-data.js?v=576';
import {jasherChapters} from './jasher-data.js?v=581';
import {torahScheduleScreen,torahScheduleAction,torahTitleMeaning} from './torah-schedule.js?v=464';
import {torahDays,torahVerseCounts,adjacentTorahDay} from './torah-calendar-days.js';
import {mergeSync,mergeReadingPlan} from './offline-sync.js?v=2';
import {hebrewGuideScreen,hebrewGuideAction,prepareHebrewGuide} from './hebrew-guide.js?v=10';
import {atlasScreen,mountAtlas,atlasAction} from './bible-atlas.js?v=9';
import {hebrewOptions,hebrewDayCell,hebrewDayDetail,hebrewAction,hebrewEnabled} from './hebrew-calendar.js?v=497';
import { books, chapterCounts } from './books.js';
import { dailyVerseRefs } from './daily-verse-refs.js?v=1';
import { bdbSizeSupported, editionKind, editionName, readBdb } from './bdb.js?v=39';

const ghCloudRepo = 'haedoz/logbible-data';
let ghDevices = [], ghDeviceScope = '', ghDeviceChecked = 0, ghDeviceBusy = false, ghDeviceInputTimer;
let ghPresence = null, ghPageLeaving = false, ghResolvedDeviceId = '', ghOwnDeviceHidden = false;
const ghDeviceCache = new Map();
function ghDeviceName() {
  const ua = navigator.userAgent;
  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints>1)) return '아이패드';
  if (/iPhone/i.test(ua)) return '아이폰';
  if (/Android/i.test(ua)) return /Mobile/i.test(ua)?'안드로이드 폰':'안드로이드 태블릿';
  if (/Mac/i.test(ua)) return 'Mac';
  if (/Windows/i.test(ua)) return 'Windows PC';
  return '이 기기';
}
function ghDeviceMode(){return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches?'app':'browser';}
function ghModeLabel(mode){return mode==='app'?'홈화면 웹앱':mode==='browser'?'웹 브라우저':'이전 접속';}
async function ghDeviceIdentity(){
  if(ghResolvedDeviceId)return ghResolvedDeviceId;
  let id=localStorage.getItem('logbible-gh-device-id');
  if(!id)try{id=await loadLocal('sync-device-id');}catch{}
  if(typeof id!=='string'||! /^[a-zA-Z0-9-]{8,80}$/.test(id))id=crypto.randomUUID();
  localStorage.setItem('logbible-gh-device-id',id);
  try{await storeLocal('sync-device-id',id);}catch{}
  ghResolvedDeviceId=id;return id;
}
function ghDeviceMarkup() {
  const user = (localStorage.getItem('logbible-gh-user') || '').replace(/\.json$/i,'').trim();
  const current=ghResolvedDeviceId||localStorage.getItem('logbible-gh-device-id');
  let html='<div class="gh-devices-heading"><span>동기화 기기</span><small>'+((ghDeviceScope===user)?ghDevices.length:0)+'</small></div>';
  if (!user || ghDeviceScope!==user || !ghDevices.length) html+='<p class="gh-devices-empty">'+(ghDeviceBusy?'동기화 기기 확인 중…':'표시할 동기화 기기가 없어요.')+'</p>';
  else html+='<div class="gh-managed-devices">'+ghDevices.map(device=>{
    const recent = device.online===true && Date.now()-device.seen<90000 && (device.id!==current||ghIsOnline());
    return '<div class="gh-managed-device '+(recent?'online':'')+'"><i class="gh-device-dot" aria-hidden="true"></i><div class="gh-device-copy"><div><strong>'+esc(device.name)+'</strong>'+(device.id===current?'<span class="gh-this-device">이 기기</span>':'')+'</div><p>'+ghModeLabel(device.mode)+'<span>·</span>'+(recent?'접속 중':ghLastSeen(device.seen))+'</p></div><button type="button" class="gh-device-remove" data-gh-device-remove="'+esc(device.id)+'" aria-label="'+esc(device.name)+' '+ghModeLabel(device.mode)+' 기기 목록에서 삭제"'+(ghDeviceBusy?' disabled':'')+'>'+icon('trash')+'</button></div>';
  }).join('')+'</div><p class="gh-device-hint">기기 목록만 관리하며, 저장된 묵상과 성경 자료는 유지돼요.</p>';
  if(ghOwnDeviceHidden&&ghDeviceScope===user)html+='<button type="button" class="text-action gh-device-restore" data-gh-device-restore="true"'+(ghDeviceBusy?' disabled':'')+'>이 기기 다시 표시</button>';
  return html;
}
function ghLastSeen(seen) {
  const minutes = Math.floor(Math.max(0,Date.now()-seen)/60000);
  if (minutes<1) return '방금 전';
  if (minutes<60) return minutes+'분 전';
  const hours = Math.floor(minutes/60);
  return hours<24?hours+'시간 전':Math.floor(hours/24)+'일 전';
}
function ghIsOnline() {
  return navigator.onLine!==false && !ghPageLeaving && !document.hidden && localStorage.getItem('logbible-gh-auto')!=='false';
}
const ghDeviceEncode=value=>btoa(Array.from(new TextEncoder().encode(JSON.stringify(value)),byte=>String.fromCharCode(byte)).join(''));
function ghDeviceDecode(entry){try{return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(entry.content.replace(/\s/g,'')),c=>c.charCodeAt(0))));}catch{return null;}}
function ghDeviceConnection(){
 const token=localStorage.getItem('logbible-gh-token')?.trim().replace(/[^\x21-\x7E]/g,''),user=localStorage.getItem('logbible-gh-user')?.replace(/\.json$/i,'').trim();
 return token&&user?{user,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'},base:'https://api.github.com/repos/'+ghCloudRepo+'/contents/'}:null;
}
function renderGhDevices(){const panel=document.getElementById('gh-device-list');if(panel)panel.innerHTML=ghDeviceMarkup();}
async function markGhOffline() {
  if (!ghPresence||ghDeviceBusy) return;
  const {url,headers,sha,user} = ghPresence;
  if (user!==localStorage.getItem('logbible-gh-user')?.replace(/\.json$/i,'').trim()) return;
  const device={name:ghDeviceName(),mode:ghDeviceMode(),seen:Date.now(),online:false};
  try {
    const response=await fetch(url,{method:'PUT',keepalive:true,headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({message:'Mark sync device offline',content:ghDeviceEncode(device),sha})});
    if(response.ok){const updated=await response.json();if(ghPresence?.url===url)ghPresence.sha=updated.content.sha;ghDeviceChecked=0;}
  }catch{}
}
async function refreshGhDevices(force=false){
 const connection=ghDeviceConnection();
 if(navigator.onLine===false||!connection||ghDeviceBusy)return;
 if(!force&&ghDeviceScope===connection.user&&Date.now()-ghDeviceChecked<45000)return;
 ghDeviceBusy=true;
 const {user,headers,base}=connection;
 try{
  const id=await ghDeviceIdentity(),path='sync-devices/'+encodeURIComponent(user)+'/'+id+'.json';
  if(force||ghDeviceScope!==user||Date.now()-ghDeviceChecked>=45000){
   let response=await fetch(base+path,{headers,cache:'no-store'});
   if(!response.ok&&response.status!==404)throw Error('device');
   const previous=response.ok?await response.json():null,record=previous?ghDeviceDecode(previous):null;
   ghOwnDeviceHidden=record?.removed===true;
   if(ghOwnDeviceHidden){ghPresence=null;}
   else if(localStorage.getItem('logbible-gh-auto')!=='false'){
    const device={name:ghDeviceName(),mode:ghDeviceMode(),seen:Date.now(),online:ghIsOnline()};
    response=await fetch(base+path,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({message:'Update sync device',content:ghDeviceEncode(device),...(previous?.sha?{sha:previous.sha}:{})})});
    if(!response.ok)throw Error('device');
    const updated=await response.json();ghPresence={url:base+path,headers,sha:updated.content.sha,user};
   }
   ghDeviceChecked=Date.now();
  }
  const response=await fetch(base+'sync-devices/'+encodeURIComponent(user),{headers,cache:'no-store'});
  if(!response.ok&&response.status!==404)throw Error('devices');
  const files=response.ok?await response.json():[];
  if(!Array.isArray(files))throw Error('devices');
  const valid=files.filter(file=>file.type==='file'&&/^[a-zA-Z0-9-]{8,80}\.json$/.test(file.name)&&file.path==='sync-devices/'+user+'/'+file.name);
  const devices=[];
  // Cache unchanged records and limit concurrent reads; do not silently omit older entries.
  for(let offset=0;offset<valid.length;offset+=6){
   devices.push(...await Promise.all(valid.slice(offset,offset+6).map(async file=>{
    const cacheKey=user+'/'+file.name,cached=ghDeviceCache.get(cacheKey);
    if(cached&&cached.sha===file.sha)return cached.device;
    const result=await fetch(base+file.path.split('/').map(encodeURIComponent).join('/'),{headers,cache:'no-store'});
    if(!result.ok)return null;
    const entry=await result.json(),item=ghDeviceDecode(entry);
    const device=item?.removed!==true&&typeof item?.name==='string'&&Number.isFinite(item?.seen)?{...item,id:file.name.slice(0,-5)}:null;
    ghDeviceCache.set(cacheKey,{sha:file.sha,device});return device;
   })));
  }
  if(ghDeviceConnection()?.user!==user)return;
  ghDevices=devices.filter(Boolean).sort((a,b)=>b.seen-a.seen);ghDeviceScope=user;
 }catch{ghDeviceChecked=0;}finally{ghDeviceBusy=false;if(ghPresence&&!ghIsOnline())markGhOffline();renderGhDevices();}
}
function confirmGhDeviceRemoval(id){
 const device=ghDevices.find(item=>item.id===id);
 if(!device||ghDeviceScope!==ghDeviceConnection()?.user)return;
 dialog('기기 목록에서 삭제','<div class="gh-remove-summary"><strong>'+esc(device.name)+'</strong><span>'+ghModeLabel(device.mode)+' · '+ghLastSeen(device.seen)+'</span></div><p>이 접속 기록을 목록에서 삭제할까요? 묵상과 성경 자료는 삭제되지 않으며, 해당 기기의 동기화 권한을 해제하는 기능은 아니에요.</p><div class="gh-remove-actions"><button type="button" class="btn" data-action="close-dialog">취소</button><button type="button" class="btn primary" data-gh-device-confirm="'+esc(id)+'" data-record-icon aria-label="목록에서 삭제" title="목록에서 삭제">'+icon('trash')+'</button></div>','gh-device-remove');
}
async function changeGhDeviceVisibility(id,removed){
 const connection=ghDeviceConnection();
 if(!connection||ghDeviceScope!==connection.user||ghDeviceBusy)return;
 if(navigator.onLine===false){notify('인터넷에 연결한 뒤 기기 목록을 변경해 주세요.');return;}
 if(removed&&!ghDevices.some(item=>item.id===id))return;
 if(!removed&&id!==await ghDeviceIdentity())return;
 ghDeviceBusy=true;renderGhDevices();
 const {user,headers,base}=connection;
 try{
  const url=base+'sync-devices/'+encodeURIComponent(user)+'/'+encodeURIComponent(id)+'.json';
  for(let attempt=0;attempt<3;attempt++){
   const response=await fetch(url,{headers,cache:'no-store'});
   if(!response.ok&&response.status!==404)throw Error('기기 정보를 가져오지 못했어요.');
   const entry=response.ok?await response.json():null,previous=entry?ghDeviceDecode(entry):null;
   if(ghDeviceConnection()?.user!==user)throw Error('사용자 설정이 변경됐어요.');
   const device=removed?{name:previous?.name??'기기',mode:previous?.mode,seen:previous?.seen??Date.now(),online:false,removed:true,removedAt:Date.now()}:{name:ghDeviceName(),mode:ghDeviceMode(),seen:Date.now(),online:ghIsOnline()};
   const put=await fetch(url,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({message:removed?'Remove device from sync list':'Show sync device',content:ghDeviceEncode(device),...(entry?.sha?{sha:entry.sha}:{})})});
   if((put.status===409||put.status===422)&&attempt<2)continue;
   if(!put.ok)throw Error('기기 목록을 변경하지 못했어요.');
   ghDeviceCache.delete(user+'/'+id+'.json');
   if(removed)ghDevices=ghDevices.filter(item=>item.id!==id);
   if(id===ghResolvedDeviceId){ghOwnDeviceHidden=removed;ghPresence=null;}
   ghDeviceChecked=0;
   if(modal.querySelector('[name="gh-device-remove"]'))modal.close();
   notify(removed?'기기 목록에서 삭제했어요.':'이 기기를 다시 표시해요.');
   return;
  }
 }catch(error){notify(error.message||'잠시 후 다시 시도해 주세요.');}finally{ghDeviceBusy=false;renderGhDevices();refreshGhDevices(true);}
}

const icons = {
  statistics:'<path d="M3 3v16a2 2 0 0 0 2 2h16M8 16v-3m5 3V8m5 8V5"/>',
  recordExtras:'<rect x="4" y="4" width="6" height="6" rx="2"/><rect x="14" y="4" width="6" height="6" rx="2"/><rect x="4" y="14" width="6" height="6" rx="2"/><path d="M17 14v6m-3-3h6"/>',
  spiritFlame:'<path d="M13 3c1 5-4 6-3 10 2-1 3-3 3-4 4 3 6 5 6 8a7 7 0 0 1-14 0c0-4 3-7 8-14Z"/>',
  brandBook:'<path d="m12 7-8-4v14l8 4 8-4V3l-8 4Zm0 0v14M6 8v6m3-5v6M16 5v6l2-1V4"/>',
  library:'<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l4-1 4 15-4 1z" transform="translate(-1 0)"/>',
  studyMode:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  yearVerse:'<path d="M6 3h12v18l-6-4-6 4V3Z"/><path d="m12 6 1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L9 8.3l2-.3 1-2Z"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
  book:'<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v14"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
  folder:'<path d="M3 6h7l2 2h9v12H3z"/><path d="M8 13h8m-8 3h5"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-.5 3-2 1-3-.5-1.5 3 2 2v2l-2 2 1.5 3 3-.5 2 1 .5 3h4l.5-3 2-1 3 .5 1.5-3-2-2v-2l2-2-1.5-3-3 .5-2-1-.5-3z" transform="translate(1 -1)"/>',
  prayer:'<path d="M12 3v12m0-12c-1.5 0-2 1.2-2.2 2.6L9 11l-3 4 4 5 2-5m0-12c1.5 0 2 1.2 2.2 2.6L15 11l3 4-4 5-2-5M3 17l4-3 4 6-4 2m14-5-4-3-4 6 4 2"/>',
  thoughtBulb:'<path d="M8.5 16c0-2-3-3.3-3-6.5a6.5 6.5 0 0 1 13 0c0 3.2-3 4.5-3 6.5M8.5 17h7M9 20h6m-5 3h4M12 1V0M3 4 1.5 2.5M21 4l1.5-1.5M1 10h2m18 0h2"/>',
  scripture:'<path d="M4 3h13a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V3Zm0 14h15M9 8h6m-3-3v8"/>',
  studyComment:'<path d="M4 4h16v12H10l-6 4V4Zm4 4h8m-8 4h5"/>',
  studyAnalysis:'<path d="m7 5-5 7 5 7m10-14 5 7-5 7M14 3l-4 18M9 9h6m-6 6h6"/>',
  marker:'<path d="m7 13 7-8a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3l-8 7m-4-4 4 4m-4-4-3 4 3 3 4-3M3 21h7"/>',
  split:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14"/>',
  compare:'<rect x="3" y="4" width="12" height="14" rx="2"/><path d="M8 18v1a1 1 0 0 0 1 1h10a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-4M6 8h6m-6 4h4"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  filter:'<path d="M4 7h16M7 12h10m-7 5h4"/>',
  memoVerse:'<path d="M7 4h10a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-6l-5 3v-3a3 3 0 0 1-2-3V7a3 3 0 0 1 3-3Z"/><path d="M9 9h6m-6 4h4"/>',
  memoExpand:'<path d="m9 5 3-3 3 3m-6 14 3 3 3-3"/><rect x="5" y="8" width="14" height="8" rx="2"/><path d="M9 12h6"/>',
  memoCollapse:'<path d="m9 2 3 3 3-3m-6 20 3-3 3 3"/><rect x="5" y="8" width="14" height="8" rx="2"/><path d="M9 12h6"/>',
  triangleLeft:'<path d="m16 5-10 7 10 7z" fill="currentColor" stroke="none"/>',
  triangleRight:'<path d="m8 5 10 7-10 7z" fill="currentColor" stroke="none"/>',
  comment:'<path d="M20 11a7 7 0 0 1-7 7H7l-4 3v-9a7 7 0 0 1 7-7h3a7 7 0 0 1 7 6Z"/><path d="M8 11h7m-7 3h4"/>',
  note:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h4M9 12h6m-6 4h5"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',
  left:'<path d="m15 5-7 7 7 7"/>',
  edit:'<path d="m4 16 11-11 4 4L8 20H4v-4Zm9-9 4 4"/>',
  right:'<path d="m9 5 7 7-7 7"/>',
  external:'<path d="M13 5h6v6m0-6-8 8m5 0v6H5V8h6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  back:'<path d="m14 6-6 6 6 6m-6-6h13"/>',
  arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
};
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
const main = document.querySelector('#main');
const bibleFileInput=document.getElementById('bdb-files') ?? document.body.appendChild(Object.assign(document.createElement('input'),{id:'bdb-files',type:'file',multiple:true}));
bibleFileInput.className='persistent-bible-file';
bibleFileInput.setAttribute('aria-label','성경 번역본 및 자료 파일 선택');
bibleFileInput.removeAttribute('accept');
function finishBibleFilePicker(){pickingBibleFiles=false;delete document.documentElement.dataset.filePickerOpen;}
bibleFileInput.addEventListener('change',()=>{const files=Array.from(bibleFileInput.files||[]);bibleFileInput.value='';finishBibleFilePicker();if(files.length)importBibleFiles(files);});
bibleFileInput.addEventListener('cancel',finishBibleFilePicker);
window.addEventListener('focus',()=>{if(pickingBibleFiles)setTimeout(finishBibleFilePicker,500);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&pickingBibleFiles)setTimeout(finishBibleFilePicker,500);});
const modal = document.querySelector('#modal');
const toast = document.querySelector('#toast');
const readerSearchForm = document.querySelector('#reader-search');
const readerSearchInput = document.querySelector('#reader-search-input');
const readerSearchButton = readerSearchForm.querySelector('.bible-search-button');
const readerSearchClose = readerSearchForm.querySelector('.reader-search-close');
const readerSearchPanel = readerSearchForm.querySelector('#reader-search-results');
const topBar = document.querySelector('.top-inner');
const menuBar = document.querySelector('.bottom .nav-inner');
const menuItems = new Map([...menuBar.querySelectorAll('[data-nav]')].map(button=>[button.dataset.nav,button]));
const settingsSections = {
  display:['화면',displaySettings],menu:['메뉴',menuOrderSettings],
  library:['성경 자료',importPanel],backup:['백업',backupSettings],
};
let settingsSection = 'display';
const titles = Object.fromEntries(books);
const testamentByBook = Object.fromEntries(books.map(([book],index)=>[book,index<39?'old':'new']));
const retiredEditions = {krv:'개역한글',web:'WEB (영어)'};
const editions = {};
const commentaries = {}, originals = {}, dictionaries = {};
const bundledOriginalId = "local-d1e384c654d5983a";
const studySelection = {commentary:{},original:{}};
let readingArrival;
let readingBookmark = '', renderedBible = '', readingBookmarkTimer, lastBibleScrollTop;
const readingBookmarkKey = '로그바이블-reading-bookmark';
const draftEditors = new WeakMap();
const sessionDrafts = new Map();
let bibleSearchScope = 'all';
let bibleSearchResults, bibleSearchPage = 0, bibleSearchPageSize = 1;
const searchScopeLabels = {all:'전체 성경',old:'구약',new:'신약'};
const personalSearchTypes = {all:'모든 종류',journal:'QT 묵상',daily:'말씀 묵상',thought:'생각 노트',
  torah:'토라포션 묵상',prayer:'기도 노트',yearly:'새해 말씀',mark:'구절 메모·표시',bundle:'구절 모음'};
const personalSearchFilters = {type:'all',year:'all'};
let personalSearchSubmitted = false;
const selectedSearchVerses = new Set();
let readerSwipe, ignoreReaderSwipeClickUntil = 0;
let calendarSwipe, ignoreCalendarSwipeClickUntil = 0;
const localLanguages = {};
const localBibleHeadings = {};
let importMessage = '', importingEditions = false, deletingEdition = false, chapterCheckBusy = false, pickingBibleFiles = false;
const colors = {gold:'노랑',sage:'연두',rose:'분홍'};
const markerColors = {gold:'#e6bc43',sage:'#7cb668',rose:'#dc7d9c',blue:'#6d9ddf'};
let lastMarkerHistory, lastMarkerEdit, markerHold, markerPointer, ignoreMarkerClick = 0;
const settings = {
  fontSize:{label:'한글 본문 크기',min:12,max:48,step:1,unit:'px',initial:15},
  fontSizeEn:{label:'영어 성경 크기',min:12,max:48,step:1,unit:'px',initial:15},
  fontSizeHe:{label:'히브리어 원어 크기',min:12,max:56,step:1,unit:'px',initial:22},
  fontSizeGrc:{label:'헬라어 원어 크기',min:12,max:56,step:1,unit:'px',initial:20},
  lineHeight:{label:'줄 간격',min:1.2,max:3,step:.05,unit:'배',initial:1.25},
  verseGap:{label:'구절 사이 간격',min:0,max:48,step:1,unit:'px',initial:0},
  letterSpace:{label:'글자 사이 간격',min:-1,max:5,step:.1,unit:'px',initial:0},
};
const themes = {system:'시스템 설정',light:'라이트',dark:'다크'};
const palettes = {slate:'미스트 블루',lavender:'모브 그레이',oat:'오트 베이지',gray:'라이트 그레이'};
const fontChoices = {
  pretendard: '프리텐다드',
  paperlogy: '페이퍼로지',
  notosanskr: '노토 산스 KR',
  system: '기기 기본 글꼴',
  custom: '가져온 글꼴'
};
let customFont, importingFont = false;
const markStyles = {fill:'형광펜',solid:'실선',wavy:'물결선',dashed:'점선'};
const parts = {morning:'아침 묵상',daytime:'하루 중 떠오른 생각',evening:'밤에 다시 돌아보기',question:'아직 남은 질문'};
const data = {};
const chosen = new Set();
let pickingIndividualVerses = false;
const blank = () => ({journal:{},torahNotes:{},dailyNotes:{},dailyVerses:{},marks:{},verseIllustrations:{},literalEdits:{},wordGlossEdits:{},reader:{edition:'',book:'JHN',chapter:1},backup:'',display:{},theme:'system',palette:'gray',fontChoice:'pretendard',quickMarkers:['#e6bc43','#7cb668','#dc7d9c'],menuOrder:[...menuItems.keys()],alignVerseAtTop:true,markerColor:markerColors.gold,markerStyle:'fill',comparison:[],chapterLog:{},readingExtras:{},highlightPalette:null,highlightHistory:{},readingGoal:3,readingRange:null,readingHistory:[],editionLabels:{},prayers:[],newYear:[],verseBundles:[]});
let state = blank(), db, writeError = false;
let activeJournalId='';
let todayThoughtsOpen=false;
let selectedTorahDay='';
let todayPlanMode='books',todayPlanBook='',todayBookPicker=false,todayBookScope='new';
let view, selectedDay = dateKey(), month = selectedDay.slice(0,7), filter = 'all';
const recordSelection = {edition:'',book:'',year:'',month:''};
let recordPage = 0;
let oldestRecordsFirst = false;
const recordPickerLabels = {edition:['번역본','모든 번역본'],book:['성경','모든 성경'],year:['연도','모든 연도'],month:['월','모든 월']};
let renderedDailyDate;
const dailyNoteLimit = 20000;
let verseArrivalTimer, arrivedVerse, verseAlignmentEpoch=0;
let toastTimer, jumpTo, activeRoute, prayerFilter = 'open', editId, trackerBook;
let trackerYear;
const trackerScopes = {all:'전체',old:'구약',new:'신약'};
let trackerScope = 'all';

function dateKey(date = new Date()) {
  return [String(date.getFullYear()).padStart(4,'0'),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
function longDate(key) {
  return new Intl.DateTimeFormat('ko-KR',{month:'long',day:'numeric',weekday:'long'}).format(new Date(key+'T12:00:00'));
}
function shortDate(key) {
  return Number(key.slice(5,7))+'월 '+Number(key.slice(8,10))+'일';
}
function esc(value = '') {
  return String(value).replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
}
function notify(message,label,action) {
  toast.textContent = message;
  if (label && action) {
    const button = document.createElement('button');
    button.textContent = label;
    button.dataset.action = action;
    toast.append(button);
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.textContent = '',3200);
}
function openDB() {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('meomum-qt',1);
    request.onupgradeneeded = () => request.result.createObjectStore('local');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function readLocalEditions() {
  const keys = await new Promise((resolve,reject) => {
    const request = db.transaction('local').objectStore('local').getAllKeys(IDBKeyRange.bound('bible:','bible:~'));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const added = [];
  for (const key of keys) {
    if (hasLocalEdition(key.slice(6))) continue;
    const edition = await loadLocal(key).catch(()=>null);
    if (edition?.id && (edition.verses || edition.entries)) added.push(edition);
  }
  return {keys,added};
}
function hasLocalEdition(id) {
  return [editions,commentaries,originals,dictionaries].some(group=>Object.hasOwn(group,id));
}
async function refreshLocalEditions() {
  if (!db || importingEditions || deletingEdition || pickingBibleFiles) return;
  const library = await readLocalEditions().catch(()=>null);
  if (!library || importingEditions || deletingEdition || pickingBibleFiles) return;
  const available = new Set(library.keys.map(key=>key.slice(6)));
  const removed = installedEditionIds().filter(id=>!available.has(id));
  if (!library.added.length && !removed.length) return;
  for (const id of removed) forgetLocalEdition(id);
  for (const edition of library.added) registerLocalEdition(edition);
  reconcileReaderEdition();
  if (['today','calendar','bible','settings','commentary','original'].includes(view)) render();
}
function storeLocal(key,value) {
  return new Promise((resolve,reject) => {
    const transaction = db.transaction('local','readwrite');
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
    transaction.objectStore('local').put(value,key);
  });
}
function installedEditionIds() {
  return [...Object.keys(editions),...Object.keys(commentaries),...Object.keys(originals),...Object.keys(dictionaries)];
}
function clearLocalEdition(id) {
  delete editions[id];
  delete data[id];
  delete localLanguages[id];
  delete localBibleHeadings[id];
  delete commentaries[id];
  delete originals[id];
  delete dictionaries[id];
}
function forgetLocalEdition(id) {
  if (Object.hasOwn(editions,id)) state.editionLabels[id] = editions[id];
  clearLocalEdition(id);
}
function reconcileReaderEdition() {
  if (!Object.hasOwn(editions,state.reader.edition)) state.reader = initialReader(Object.keys(editions)[0] ?? '');
  state.comparison = comparisonEditions(state.comparison,state.reader.edition);
}
function comparisonEditions(value,primary) {
  const ids = Array.isArray(value) ? value : [value];
  return [...new Set(ids)].filter(id=>typeof id==='string' && id!==primary && Object.hasOwn(editions,id));
}
function swapComparison(edition) {
  if (state.comparison.includes(edition)) {
    state.comparison = state.comparison.map(id=>id===edition?state.reader.edition:id);
  }
}
function registerLocalEdition(edition) {
  const {id} = edition;
  const kind = editionKind(edition.label,edition.kind);
  clearLocalEdition(id);
  if (kind==='dictionary') {
    dictionaries[id] = edition;
    return;
  }
  if (kind==='commentary') {
    commentaries[edition.id] = edition;
    return;
  }
  if (kind==='original') {
    originals[edition.id] = edition;
    return;
  }
  editions[edition.id] = edition.label;
  data[edition.id] = edition.verses;
  localBibleHeadings[id]=edition.headings;
  const sample = (edition.verses?.GEN?.[1]?.[1] ?? edition.verses?.MAT?.[1]?.[1] ?? edition.verses?.PSA?.[23]?.[1] ?? '');
  localLanguages[edition.id] = /[가-힣]/.test(sample) ? 'ko' :
    /[\u0590-\u05ff]/.test(sample) || /BHS/i.test(edition.label) ? 'he' :
    /[\u0370-\u03ff]/.test(sample) || /LXX/i.test(edition.label) ? 'grc' : 'en';
}
function localEditionId(id) {
  return /^local-[0-9a-f]{16}$/.test(id);
}
function editionLabel(id) {
  return editions[id] ?? retiredEditions[id] ?? state.editionLabels[id] ?? '가져온 역본';
}
function importPanel() {
  const installedCards = installedEditionIds().map(id=>{
    const bible = Object.hasOwn(editions,id);
    const commentary = commentaries[id];
    const original = originals[id];
    const dictionary = dictionaries[id];
    const label = editions[id] ?? commentary?.label ?? original?.label ?? dictionary?.label ?? '성경 자료';
    const kind = bible ? 'bible' : commentary ? 'commentary' : original ? 'original' : 'dictionary';
    const kindLabel = bible ? '성경' : commentary ? '주석' : original ? '원전분해' : '원어사전';
    const kindIcon = bible ? icon('book') : commentary ? icon('comment') : original ? icon('search') : icon('folder');
    const kindDesc = bible ? '성경 본문 읽기 및 번역본 대조' : commentary ? '장별·절별 성경 해설 주석' : original ? '히브리어·헬라어 원문 및 단어 분해' : '스트롱 코드 원어사전 및 어원';

    return '<article class="installed-edition-card '+kind+'">'+
      '<div class="edition-card-main">'+
        '<div class="edition-card-icon">'+kindIcon+'</div>'+
        '<div class="edition-card-info">'+
          '<div class="edition-card-title-row">'+
            '<strong class="edition-card-name">'+esc(label)+'</strong>'+
            '<span class="edition-kind-pill '+kind+'">'+kindLabel+'</span>'+
          '</div>'+
          '<p class="edition-card-desc muted">'+kindDesc+'</p>'+
        '</div>'+
      '</div>'+
      '<div class="edition-card-actions">'+
        (bible ? '<button type="button" class="btn edition-read-btn" data-read-edition="'+id+'">본문 읽기 '+icon('arrow')+'</button>' : '')+
        '<button type="button" class="text-action destructive" data-remove-edition="'+id+
        '" aria-label="'+esc(label)+' 파일 삭제" '+(importingEditions || deletingEdition?'disabled':'')+' data-record-icon>'+icon('trash')+'</button>'+
      '</div>'+
    '</article>';
  });
  return '<div class="section-head"><h2 id="local-library-heading" tabindex="-1">자료 추가하기</h2></div><section class="card stack local-editions">'+
    '<p>사용할 성경 번역본 파일(.bdb)을 추가해 주세요. 주석(.cdb), 원전분해(.sdb), 원어사전(.dct) 파일도 추가할 수 있어요. 가져온 파일은 이 기기에 안전하게 저장돼요.</p>'+
    '<button class="btn primary record-create-button" data-action="choose-bdb" '+(importingEditions || deletingEdition?'disabled':'')+'>'+recordCreateGlyph()+(importingEditions?'읽는 중…':'성경 번역본·자료 파일 추가')+'</button>'+
    '<p id="bdb-status" class="muted" role="status">'+esc(importMessage)+'</p>'+
    '</section>'+
    '<div class="section-head" style="margin-top:24px;"><div class="row"><h2>내 성경 자료 목록</h2><span class="reading-badge">'+installedCards.length+'개 보관 중</span></div></div>'+
    (installedCards.length ? '<div class="installed-editions-list">'+installedCards.join('')+'</div>' :
      '<section class="card empty" style="margin-top:10px;"><p class="muted">아직 기기에 추가된 성경이나 주석 자료가 없어요. 위에서 파일을 추가해 보세요.</p></section>');
}
async function importBibleFiles(files) {
  if (!files.length || importingEditions || deletingEdition) return;
  importingEditions = true;
  importMessage = '기기에서 성경 파일을 확인하고 있어요.';
  render();
  const results = [];
  try {
    for (const [index,file] of files.entries()) {
      importMessage=(index+1)+' / '+files.length+' · '+file.name.normalize('NFC')+' 읽는 중…';
      const status=document.getElementById('bdb-status');if(status)status.textContent=importMessage;
      await new Promise(resolve=>setTimeout(resolve,0));
      try {
        if (!bdbSizeSupported(file.size)) throw Error('size');
        const edition = await readBdb(new Uint8Array(await file.arrayBuffer()),file.name,chapterCounts);
        const {id,kind} = edition;
        const alreadyCorrect = kind==='bible'?Object.hasOwn(editions,id)&&localBibleHeadings[id]!==undefined:
          kind==='commentary'?Object.hasOwn(commentaries,id):kind==='dictionary'?Object.hasOwn(dictionaries,id):
          originals[id]?.formatVersion===edition.formatVersion;
        if (alreadyCorrect) {
          results.push(edition.label+' · 이미 추가됨');
          continue;
        }
        await storeLocal('bible:'+edition.id,edition);
        registerLocalEdition(edition);
        results.push(edition.label+' · 추가됨 ('+({bible:'성경 번역본',commentary:'주석',original:'원전분해',dictionary:'원어사전'})[kind]+')');
      } catch(error) {
        const reason=error?.name==='QuotaExceededError'?'기기의 저장 공간이 부족해요.':!db||error?.name==='InvalidStateError'?'기기 저장소에 접근하지 못했어요. 앱을 다시 열어 시도해 주세요.':error?.name==='NotReadableError'?'파일을 읽지 못했어요. 파일 앱에서 다운로드를 완료한 뒤 다시 선택해 주세요.':error?.message==='size'?'지원하는 파일 크기는 100바이트부터 96MB까지예요.':'파일 형식을 읽지 못했어요. BDB·CDB·SDB·DCT 파일인지 확인해 주세요.';
        results.push(file.name.normalize('NFC').slice(0,80)+' · '+reason);
      }
    }
  } finally {
    importingEditions = false;
    const previous = state.reader.edition, comparisonCount = state.comparison.length;
    reconcileReaderEdition();
    if (previous!==state.reader.edition || comparisonCount!==state.comparison.length) save();
    importMessage = results.join('\n');
    if (['today','calendar','bible','commentary','original','settings'].includes(view)) render();
    if (view!=='settings') notify('성경 파일 처리가 끝났어요. 설정에서 결과를 확인할 수 있어요.');
  }
}
function confirmEditionRemoval(id) {
  if (importingEditions || deletingEdition || !hasLocalEdition(id)) return;
  const label = editions[id] ?? commentaries[id]?.label ?? originals[id]?.label ?? dictionaries[id]?.label;
  dialog('자료 삭제','<p>'+esc(label)+' 파일을 이 기기에서 삭제할까요? 묵상과 구절 메모는 남아 있어요.</p>'+
    '<div class="row"><button class="btn" value="cancel">취소</button>'+
    '<button type="button" class="btn danger" data-confirm-edition-removal="'+id+'" data-record-icon aria-label="삭제 확인" title="삭제 확인">'+icon('trash')+'</button></div>');
}
async function removeLocalEdition(id,button) {
  if (importingEditions || deletingEdition || !hasLocalEdition(id)) return;
  deletingEdition = true;
  button.disabled = true;
  const label = editions[id] ?? commentaries[id]?.label ?? originals[id]?.label ?? dictionaries[id]?.label;
  try {
    await new Promise((resolve,reject)=>{
      const transaction = db.transaction('local','readwrite');
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore('local').delete('bible:'+id);
    });
    forgetLocalEdition(id);
    reconcileReaderEdition();
    await save();
    importMessage = label+' · 삭제됨';
    modal.close();
  } catch {
    notify('자료를 삭제하지 못했어요. 다시 시도해 주세요.');
    button.disabled = false;
  } finally {
    deletingEdition = false;
    render();
  }
}
function loadLocal(key) {
  return new Promise((resolve,reject) => {
    const request = db.transaction('local').objectStore('local').get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
let ghAutoBackupTimer, ghSyncFailure, ghSyncRetryAt=0, ghSyncTask, ghRemoteCheck;
function ghQueueKey(){return 'logbible-gh-pending/'+(localStorage.getItem('logbible-gh-user')||'').replace(/\.json$/i,'').trim();}
function ghSyncStatus(){
  if(!ghDeviceConnection())return '클라우드 연결 설정이 필요해요';
  if(navigator.onLine===false)return '오프라인 · 기록은 이 기기에 저장돼요';
  if(ghSyncFailure?.key===ghQueueKey())return '동기화 실패 · '+ghSyncFailure.message;
  if(localStorage.getItem(ghQueueKey()))return '동기화 대기 · 연결되면 자동으로 이어져요';
  const last=localStorage.getItem('logbible-gh-last-sync/'+ghQueueKey());
  const cloud=ghRemoteCheck?.key===ghQueueKey()?' · GitHub 직역 수정 '+ghRemoteCheck.literalCount+'개':'';
  return last?'기록 동기화 완료 · '+last+cloud:'온라인 · 자동 동기화 준비됨';
}
function updateGhSyncStatus(){
  const panel=document.getElementById('gh-sync-status');
  if(panel)panel.textContent=ghSyncStatus();
  const count=document.getElementById('gh-literal-count');
  if(count)count.textContent='이 기기의 직역 수정 '+literalEditCount(state.literalEdits)+'개';
}
function scheduleGhAutoBackup() {
  clearTimeout(ghAutoBackupTimer);
  ghAutoBackupTimer=setTimeout(()=>checkGhAutoSync(true),500);
}
function triggerGhAutoBackup({schedule=true}={}) {
  if(!localStorage.getItem('logbible-gh-user'))return;
  localStorage.setItem(ghQueueKey(),crypto.randomUUID());
  updateGhSyncStatus();
  if(schedule)scheduleGhAutoBackup();
}
async function save() {
  const status = document.querySelector('#save-status');
  if(status){status.textContent='';status.hidden=true;}
  try {
    if (!db) throw Error('storage unavailable');
    await storeLocal('journal',state);
    writeError = false;
    if(status?.isConnected){status.textContent='';status.hidden=true;}
    triggerGhAutoBackup();
    return true;
  } catch {
    writeError = true;
    if(status?.isConnected){status.hidden=false;status.textContent='저장 실패 · 백업을 내보내세요';}
    notify('기기에 저장하지 못했어요. 백업 파일을 내보낼 수 있어요.');
    return false;
  }
}
function navigationFamily(route){
  const page=route.replace(/^#/,'').split('/')[0];
  if(['journals','torah-notes','newyear'].includes(page))return 'devotions';
  if(['bible','commentary','original'].includes(page))return 'bible';
  if(['reading','book-checks'].includes(page))return 'reading-checks';
  if(page==='torah')return 'torah-daily';
  if(apocryphaBooks.has(page))return page;
  return '';
}
const pageReturnPositions=new Map();
let displayedHistoryKey,returningThroughHistory=false,returnScrollToken=0;
function ensurePageHistoryKey(){
 if(!history.state?.pageKey)history.replaceState({...history.state,pageKey:crypto.randomUUID()},'');
 return history.state.pageKey;
}
function rememberPagePosition(){
 if(!displayedHistoryKey||readerSearchLock)return;
 pageReturnPositions.set(displayedHistoryKey,{x:window.scrollX,y:window.scrollY,details:[...main.querySelectorAll('details')].map(el=>el.open)});
}
function restorePagePosition(position){
 const token=++returnScrollToken,route=activeRoute;
 [...main.querySelectorAll('details')].forEach((el,index)=>{if(index<position.details.length)el.open=position.details[index];});
 const restore=()=>{if(token===returnScrollToken&&activeRoute===route)window.scrollTo({left:position.x,top:position.y,behavior:'instant'});};
 restore();requestAnimationFrame(()=>requestAnimationFrame(restore));setTimeout(restore,140);
}
window.addEventListener('scroll',()=>{if(displayedHistoryKey===history.state?.pageKey)rememberPagePosition();},{passive:true});
for(const type of ['pointerdown','wheel','touchstart'])window.addEventListener(type,()=>{returnScrollToken++;},{passive:true});
function navigate(screen, context, studyFromSelection = false, studyFromFirstVerse = false) {
  rememberPagePosition();returningThroughHistory=false;
  const hash = '#'+screen;
  if (location.hash!==hash){
    const current=location.hash||('#'+(activeRoute||view));
    const family=navigationFamily(screen);
    if(family&&family===navigationFamily(current))history.replaceState({...history.state,...context},'',hash);
    else history.pushState({pageKey:crypto.randomUUID(),qtPrevious:true,...(screen.startsWith('journal/')||screen.startsWith('prayer-edit/')?{editorOrigin:current.slice(1)}:{}),...context},'',hash);
  }
  checkGhAutoSync();
  render(studyFromSelection,studyFromFirstVerse);
}
function goBack() {
  rememberPagePosition();returningThroughHistory=true;
  if (history.state?.qtPrevious) return history.back();
  const fallback = {apocrypha:'atlas','bible-map':'atlas','seven-study':'atlas','bible-background':'atlas','torah-schedule':'calendar','hebrew-guide':'calendar','today-reading':'today','verse-memo':'bible','verse-illustration':'bible',thoughts:'records',journals:'records',bundles:'records',journal:'calendar',atlas:'records',calendar:'records',prayers:'records',newyear:'calendar','torah-notes':'records',torah:'calendar',prayer:'prayers','prayer-edit':'prayers',reading:'records','book-checks':'records',search:'bible',commentary:'bible',original:'bible'};
  const target = view==='prayer-edit' && main.querySelector('[data-thought-editor]')?'thoughts':fallback[view] ?? 'today';
  history.replaceState(null,'','#'+target);
  render();
}
function journalDate(hash) {
  const day = hash.startsWith('journal/') ? hash.slice(8).split('/')[0] : '';
  return validDay(day)?day:'';
}
function validDay(day) {
  return typeof day==='string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && dateKey(new Date(day+'T12:00:00'))===day;
}
const heading = (label,title,sub) => '<header class="page-heading"><p class="eyebrow">'+label+'</p><h1>'+title+'</h1><p class="lead">'+sub+'</p></header>';
function readRef(key) {
  const [edition,book,chapter,verse] = key.split('/');
  return {edition,book,chapter:Number(chapter),verse:Number(verse)};
}
function reference(key) {
  const {book,chapter,verse} = readRef(key);
  return titles[book]+' '+chapter+':'+verse;
}
function verseText(key) {
  const {edition,book,chapter,verse} = readRef(key);
  return data[edition]?.[book]?.[chapter]?.[verse] ?? '';
}
function setReader(key) {
  const {edition,book,chapter,verse} = readRef(key);
  swapComparison(edition);
  state.reader = {edition,book,chapter};
  setReadingBookmark(key);
  chosen.clear();
  const vNum = Number(verse) || 1;
  studySelection.commentary.location = {book,chapter,verse:vNum};
  studySelection.original.location = {book,chapter,verse:vNum};
  save();
}
function visit(key) {
  const {edition,book,chapter,verse} = readRef(key);
  if (Object.hasOwn(retiredEditions,edition) && state.reader.edition) {
    key = [state.reader.edition,book,chapter,verse].join('/');
  } else if (!Object.hasOwn(editions,edition)) {
    notify('설정에서 성경 파일을 가져오면 본문을 열 수 있어요.');
    return;
  }
  if (!verseText(key)) return notify('이 역본에서 해당 구절을 찾을 수 없어요.');
  const vNum = Number(verse) || 1;
  studySelection.commentary.location = {book,chapter,verse:vNum};
  studySelection.original.location = {book,chapter,verse:vNum};
  setReader(key);
  jumpTo = 'v-'+vNum;
  navigate('bible');
}
function returnToBible(location, verse = location?.verse) {
  if (!location || !state.reader.edition) return navigate('bible');
  const {book,chapter} = location;
  const editionsToCheck = new Set([state.reader.edition,...state.comparison,...Object.keys(editions)]);
  for (const edition of editionsToCheck) {
    const passage = data[edition]?.[book]?.[chapter];
    if (!passage) continue;
    const number = verse ?? Object.keys(passage)[0];
    const key = [edition,book,chapter,number].join('/');
    if (!verseText(key)) continue;
    if (verse) return visit(key);
    setReader(key);
    return navigate('bible');
  }
  notify(verse?'가져온 역본에서 해당 절을 찾을 수 없어요.':'가져온 역본에서 이 장을 찾을 수 없어요.');
}
function savedVerseText(key) {
  return verseText(key) || '해당 역본의 본문을 표시할 수 없어요.';
}
function dailyVerse(day,edition) {
  const available = dailyVerseRefs.map(ref=>edition+'/'+ref).filter(ref=>verseText(ref).trim());
  if (!available.length) return;
  let hash = 2166136264;
  for (const char of day) hash = Math.imul(hash ^ char.charCodeAt(0),16777619);
  return available[(hash>>>0)%available.length];
}
function rememberDailyVerse(day) {
  const edition = state.reader.edition;
  const saved = state.dailyVerses[day];
  const note = state.dailyNotes[day];
  if (saved && (note || day!==dateKey() || state.journal[day]?.verses.includes(saved.ref))) return;
  const address = saved?.ref.slice(saved.ref.indexOf('/')+1);
  const matchingRef = dailyVerseRefs.includes(address)?edition+'/'+address:undefined;
  const ref = note?.ref ?? (edition && (matchingRef && verseText(matchingRef).trim()?matchingRef:dailyVerse(day,edition)));
  if (!ref || !validRef(ref) || !verseText(ref).trim()) {
    if (edition && saved && !matchingRef) {
      delete state.dailyVerses[day];
      if (db) save();
    }
    return;
  }
  const body = verseText(ref);
  const label = editionLabel(readRef(ref).edition);
  if (saved?.ref===ref && saved.body===body && saved.label===label) return;
  state.dailyVerses[day] = {ref,body,label};
  if (db) save();
}
function journalsOn(day) {
  const entry=state.journal[day];
  return entry?[[day,entry,''],...(entry.notes ?? []).map(note=>[day,note,note.id])]:[];
}
function allJournalEntries(){return Object.keys(state.journal).flatMap(journalsOn);}
function journalRoute(day,id=''){return 'journal/'+day+(id?'/'+id:'');}
function journalEntry(day,id=activeJournalId) {
  const parent=state.journal[day] ??= {done:false,verses:[]};
  return id?(parent.notes ?? []).find(note=>note.id===id) ?? parent:parent;
}
function startTodayJournal(){
  const day=dateKey(),parent=state.journal[day];
  if(!parent || !parent.done){navigate(journalRoute(day));return;}
  let note=(parent.notes ?? []).find(note=>!note.done);
  if(!note){note={id:newId(),done:false,verses:[],reflection:'',created:new Date().toISOString()};(parent.notes ??= []).push(note);save();}
  navigate(journalRoute(day,note.id));
}
function hasJournalContent(entry) {
  return Boolean(entry.done || entry.title?.trim() || entry.reflection?.trim() || entry.verses.length || entry.comments?.length);
}
function writingHeader(symbol,label,title,meta = '') {
  return '<header class="writing-header"><span class="writing-icon">'+icon(symbol)+'</span><div>'+
    '<p class="eyebrow">'+label+'</p><h1>'+title+'</h1>'+meta+'</div></header>';
}
function requestRemoval(title,message,acceptLabel='삭제'){
  return new Promise(resolve=>{
    const confirmDialog=document.createElement('dialog');confirmDialog.className='removal-confirmation polished-removal';
    confirmDialog.innerHTML='<form method="dialog" class="stack"><div class="row"><h2>'+esc(title)+'</h2><button type="button" class="btn dialog-close" data-removal-close aria-label="닫기">'+icon('close')+'</button></div><p>'+esc(message)+'</p><footer><button type="button" class="btn" data-removal-cancel>취소</button><button type="button" class="btn danger" data-removal-accept>'+esc(acceptLabel)+'</button></footer></form>';
    document.body.append(confirmDialog);let accepted=false;
    confirmDialog.querySelector('[data-removal-close]').onclick=event=>{event.stopPropagation();confirmDialog.close();};
    confirmDialog.querySelector('[data-removal-cancel]').onclick=event=>{event.stopPropagation();confirmDialog.close();};
    confirmDialog.querySelector('[data-removal-accept]').onclick=event=>{event.stopPropagation();accepted=true;confirmDialog.close();};
    let outside=false;const isOutside=event=>{const r=confirmDialog.getBoundingClientRect();return event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom;};
    confirmDialog.addEventListener('pointerdown',event=>{outside=event.target===confirmDialog&&isOutside(event);});
    confirmDialog.addEventListener('click',event=>{if(outside&&event.target===confirmDialog&&isOutside(event))confirmDialog.close();outside=false;});
    confirmDialog.addEventListener('close',()=>{confirmDialog.remove();resolve(accepted);},{once:true});
    confirmDialog.showModal();confirmDialog.querySelector('[data-removal-cancel]').focus();
  });
}
function confirmJournalVerseRemoval(ref,day){
  const noteId=activeJournalId||'';
  const entry=journalsOn(day).find(([,note,id])=>id===noteId)?.[1];
  if(!entry?.verses.includes(ref))return;
  dialog('이 구절을 묵상에서 뺄까요?',
    '<p class="journal-remove-reference">'+esc(reference(ref))+'</p><p class="muted journal-remove-description">묵상에 담은 말씀 목록에서만 빠져요. 작성한 묵상 내용은 그대로 남아요.</p>'+
    '<footer class="journal-remove-actions"><button type="button" class="btn" data-action="close-dialog">취소</button><button type="button" class="btn destructive" data-confirm-journal-remove="'+ref+'" data-date="'+day+'" data-note-id="'+noteId+'">구절 빼기</button></footer>','journal-verse-removal');
}
async function removeJournalVerse(ref,day,noteId){
  const entry=journalsOn(day).find(([,note,id])=>id===noteId)?.[1];
  if(!entry?.verses.includes(ref))return;
  const previous=[...entry.verses];
  const button=modal.querySelector('[data-confirm-journal-remove]');if(button)button.disabled=true;
  entry.verses=entry.verses.filter(key=>key!==ref);
  if(!await save()){entry.verses=previous;if(button)button.disabled=false;return;}
  modal.close();render();notify('묵상에서 구절을 뺐어요.');
}
let pendingJournalAttach=[];
const editingCompletedJournals=new Set(),editingCompletedTorah=new Set();
function journalEditKey(day,id=activeJournalId){return day+'/'+(id||'');}
async function beginJournalAttach(){
  if(!chosen.size)return;
  pendingJournalAttach=[...chosen];const day=dateKey(),entries=journalsOn(day).filter(([,entry])=>hasJournalContent(entry));
  if(!entries.length)return addSelectionToJournal('__new');
  dialog('어느 묵상에 담을까요?','<p class="muted">선택한 '+pendingJournalAttach.length+'구절을 담을 묵상을 골라 주세요.</p><div class="attach-journal-list">'+entries.map(([,entry,id],index)=>'<button type="button" data-attach-journal="'+(id||'__root')+'"><span><strong>'+esc(entry.title||'오늘의 묵상 '+(index+1))+'</strong><small>'+(entry.done?'완료한 묵상':'작성 중')+' · '+entry.verses.length+'구절</small></span>'+icon('right')+'</button>').join('')+'</div><button type="button" class="btn primary" data-attach-journal="__new">'+icon('edit')+' 새 묵상에 담기</button>','attach-journal');
}
async function addSelectionToJournal(target){
  const day=dateKey(),previous=state.journal[day]?structuredClone(state.journal[day]):undefined;
  let entry;
  if(target==='__new'){
    const parent=state.journal[day];
    if(!parent||!hasJournalContent(parent)){entry=state.journal[day]={...(parent||{}),done:false,verses:[]};}
    else {entry={id:newId(),done:false,verses:[],created:new Date().toISOString()};(parent.notes??=[]).push(entry);}
  }else entry=journalsOn(day).find(([,note,id])=>id===(target==='__root'?'':target))?.[1];
  if(!entry)return;
  entry.recordAt??=new Date().toISOString();entry.verses=[...new Set([...entry.verses,...pendingJournalAttach])];
  const button=modal.querySelector('[data-attach-journal="'+target+'"]');if(button)button.disabled=true;
  if(!await save()){if(previous)state.journal[day]=previous;else delete state.journal[day];if(button)button.disabled=false;return;}
  pendingJournalAttach=[];chosen.clear();modal.close();render();notify('선택한 묵상에 말씀을 담았어요.');
}
const commentPages=new Map(),commentDrafts=new Map();
function commentPager(key,page,pages){
  return pages>1?'<nav class="comment-pagination" aria-label="댓글 페이지"><button type="button" class="btn" data-comments-key="'+esc(key)+'" data-comments-page="'+(page-1)+'" '+(!page?'disabled':'')+' aria-label="이전 댓글">'+icon('left')+'</button><span>'+(page+1)+' / '+pages+'</span><button type="button" class="btn" data-comments-key="'+esc(key)+'" data-comments-page="'+(page+1)+'" '+(page===pages-1?'disabled':'')+' aria-label="다음 댓글">'+icon('right')+'</button></nav>':'';
}
function commentSlice(comments,key){
  const items=[...comments].reverse().sort((a,b)=>(b.created||'').localeCompare(a.created||'')),pages=Math.max(1,Math.ceil(items.length/5)),page=Math.max(0,Math.min(commentPages.get(key)||0,pages-1));
  return {items:items.slice(page*5,page*5+5),pager:commentPager(key,page,pages)};
}
function devotionCommentSummary(comments=[],key){
  if(!comments.length)return '';
  const {items,pager}=commentSlice(comments,key ?? 'summary/'+comments[0].id);
  return '<section class="devotion-comment-summary"><h3>'+icon('comment')+' 덧붙인 생각 <span>'+comments.length+'</span></h3><div class="comment-thread">'+items.map(item=>'<article class="comment-thread-item"><div class="comment-thread-copy"><time>'+esc(new Date(item.created).toLocaleString('ko-KR'))+'</time><p>'+esc(item.body)+'</p></div></article>').join('')+'</div>'+pager+'</section>';
}
function devotionCardHeading(title,torah=false){return '<header class="devotion-card-heading"><h2>'+icon(torah?'book':'edit')+'<span>'+esc(title||'나의 묵상')+'</span></h2><span class="devotion-kind'+(torah?' devotion-kind-torah':'')+'">'+(torah?'토라포션':'묵상 노트')+'</span></header>';}
const journalChosen=new Set(),journalTextSelection=new Map();
function journalMarkedText(ref,text,entry){
 const ranges=(entry.localHighlightRanges?.[ref]||[]).filter(r=>r.start>=0&&r.end<=text.length&&r.end>r.start&&validColor(r.color));
 if(!ranges.length)return entry.localHighlights?.[ref]?markedText(text,{highlight:entry.localHighlights[ref]}):esc(text);
 const points=[...new Set([0,text.length,...ranges.flatMap(r=>[r.start,r.end])])].sort((a,b)=>a-b);
 return points.slice(0,-1).map((start,i)=>{const end=points[i+1],r=[...ranges].reverse().find(r=>r.start<=start&&r.end>=end),color=r?.color||entry.localHighlights?.[ref];return color?markedText(text.slice(start,end),{highlight:color}):esc(text.slice(start,end));}).join('');
}
function captureJournalTextSelection(){
 if(view!=='journal')return;const selection=window.getSelection();if(!selection||selection.isCollapsed||!selection.rangeCount)return;
 const range=selection.getRangeAt(0),fields=[...main.querySelectorAll('.journal-verse-select .verse-text')];
 if(!fields.some(field=>field.contains(selection.anchorNode))||!fields.some(field=>field.contains(selection.focusNode)))return;
 journalChosen.clear();journalTextSelection.clear();
 for(const field of fields){if(!range.intersectsNode(field))continue;const ref=field.closest('[data-journal-select]').dataset.journalSelect;
  const offset=(node,n,fallback)=>{if(!field.contains(node))return fallback;const prefix=document.createRange();prefix.selectNodeContents(field);prefix.setEnd(node,n);return prefix.toString().length;};
  const start=offset(range.startContainer,range.startOffset,0),end=offset(range.endContainer,range.endOffset,field.textContent.length);
  if(end>start){journalChosen.add(ref);journalTextSelection.set(ref,{start,end});}
 }
 if(!journalTextSelection.size)return;
 main.querySelectorAll('[data-journal-select]').forEach(button=>button.setAttribute('aria-pressed',String(journalChosen.has(button.dataset.journalSelect))));
 const tools=main.querySelector('.journal-verse-tools');if(tools)tools.outerHTML=journalVerseTools();else main.querySelector('.journal-verses-list')?.insertAdjacentHTML('beforeend',journalVerseTools());
}
document.addEventListener('selectionchange',captureJournalTextSelection);

function journalVerseTools(){
 const refs=[...journalChosen].filter(ref=>journalEntry(selectedDay).verses.includes(ref));if(!refs.length)return '';
 return '<aside class="journal-verse-tools"><header><span>'+(journalTextSelection.size?'선택한 부분':refs.length+'절 선택')+'</span><button type="button" data-journal-selection-clear aria-label="선택 해제">'+icon('close')+'</button></header><div class="journal-private-colors">'+state.quickMarkers.map((color,i)=>'<button type="button" data-journal-highlight="'+color+'" style="--memo-color:'+color+'" aria-label="묵상 형광펜 '+(i+1)+'"></button>').join('')+'<button type="button" data-journal-highlight="erase">지우기</button><small>이 묵상에만 표시돼요</small></div><footer><button type="button" class="btn" data-journal-study="commentary">'+icon('studyComment')+' 주석 보기</button><button type="button" class="btn" data-journal-study="original">'+icon('studyAnalysis')+' 원전분해 보기</button></footer></aside>';
}
function journalScreen() {
  const day = selectedDay;
  const entry = journalEntry(day);
  const locked=entry.done&&!editingCompletedJournals.has(journalEditKey(day));
  const validRefs = (entry.verses || []).filter(validRef);
  let refs = '';
  if(validRefs.length)refs='<section class="journal-verses-card card"><header class="journal-verses-header row"><h3>'+icon('note')+' 묵상에 담은 말씀</h3><span class="journal-selection-count">'+validRefs.length+'구절</span></header><div class="journal-verses-list">'+journalPassageMarkup(validRefs,{removable:!locked,day,interactive:true,highlights:entry.localHighlights||{},localEntry:entry})+journalVerseTools()+'</div></section>';
  const date = new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(new Date(day+'T12:00:00'));
  return '<article class="post-editor journal-editor'+(locked?' journal-saved':'')+'" data-journal-day="'+day+'" data-journal-id="'+(activeJournalId||'')+'">'+writingHeader('comment','묵상 노트','나의 묵상',
    '<div class="post-meta"><time datetime="'+day+'">'+esc(date)+'</time><span id="save-status" class="save">'+
    (writeError?'저장 실패':'')+'</span></div>')+
    '<div class="journal-editor-fields writing-panel">'+
    editorField('제목','title',entry.title,'text',''+(locked?'readonly ':'')+'aria-label="묵상 제목" data-journal-field="title" maxlength="150" placeholder="제목을 입력하세요 (선택)"')+
    refs+
    editorField('묵상 내용','reflection',entry.reflection,'textarea',''+(locked?'readonly ':'')+'aria-label="묵상 본문" data-journal-field="reflection" rows="5" placeholder="마음에 남은 말씀과 생각을 적어보세요."')+
    '</div><footer class="post-actions">'+
    '<button class="text-action destructive" data-delete-journal="'+day+'" '+(!hasJournalContent(entry)?'hidden':'')+' data-record-icon aria-label="묵상 삭제" title="묵상 삭제">'+icon('trash')+'</button>'+
    (locked?'<span class="completion-label">'+icon('check')+' QT 완료</span><button type="button" class="btn" data-edit-completed-journal="'+day+'" data-record-icon aria-label="수정" title="수정">'+icon('edit')+'</button>':'<button class="btn primary" data-done="'+day+'"'+(entry.done?' data-record-icon aria-label="수정 저장" title="수정 저장"':'')+'>'+(entry.done?icon('check'):'QT 마치기')+'</button>')+
    '</footer></article>'+
    (state.dailyNotes[day]?dailyNoteCard(day):'')+(entry.done?journalComments(day,entry.comments ?? []):'');
}
function journalComments(day,comments){
  const key=journalEditKey(day),{items,pager}=commentSlice(comments,'journal/'+key);
  return '<section class="post-comments"><h2>'+icon('comment')+' 댓글 <span class="comment-count">'+comments.length+'</span></h2>'+
    '<form class="comment-compose" data-comment-form="'+day+'">'+editorField('댓글 쓰기','comment',commentDrafts.get(key)||'','textarea','rows="2" required placeholder="묵상에 덧붙이고 싶은 생각을 남겨보세요."')+'<div class="comment-submit-row"><button class="btn primary" type="submit">등록</button></div></form>'+
    '<div class="comment-thread">'+(items.length?items.map(item=>'<article class="post-comment comment-thread-item"><div class="comment-thread-copy"><div class="comment-thread-meta"><time datetime="'+esc(item.created)+'">'+esc(new Date(item.created).toLocaleString('ko-KR'))+'</time></div><p class="record-text">'+esc(item.body)+'</p></div><footer class="comment-entry-actions"><button type="button" class="text-action" data-comment-day="'+day+'" data-comment-id="'+item.id+'" data-record-icon aria-label="수정" title="수정">'+icon('edit')+'</button><button type="button" class="text-action destructive" data-delete-comment="'+item.id+'" data-date="'+day+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button></footer></article>').join(''):'')+'</div>'+pager+'</section>';
}
function recordCreateGlyph(symbol) {
  return '<span class="record-create-glyph" aria-hidden="true">'+(symbol?icon(symbol):'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>')+'</span>';
}
function devotionHeading(active) {
  const yearly=active==='newyear',torah=active==='torah-notes';
  const title=yearly?'새해 말씀':torah?'토라포션 묵상':'묵상 기록 모아보기';
  return '<header class="page-heading journal-feed-page-heading"><p class="eyebrow">'+(yearly?'YEARLY VERSES':'MY DEVOTIONS')+'</p><div class="journal-feed-title-row"><h1>'+title+'</h1><button type="button" class="btn primary journal-feed-add record-create-button" '+(yearly?'data-action="add-year"':torah?'data-nav="torah/'+dateKey()+'"':'data-add-journal="true"')+'>'+recordCreateGlyph(torah?'book':null)+'<span class="journal-add-label">'+(yearly?'새해 말씀 추가':torah?'오늘 포션 읽기':'묵상 노트 추가')+'</span></button></div><p class="lead">'+(yearly?'한 해 동안 붙들고 싶은 말씀을 연도별로 모아보세요.':torah?'날짜별 토라포션을 읽으며 남긴 묵상을 모아보세요.':'마음에 남은 말씀과 묵상을 모아보세요.')+'</p></header>';
}
function yearDisplayReference(ref) {
  const saved=readRef(ref),edition=state.reader.edition || saved.edition;
  const key=[edition,saved.book,saved.chapter,saved.verse].join('/');
  const body=verseText(key);
  return {key,edition,label:editionLabel(edition),available:Boolean(body.trim()),body:body || '현재 선택한 번역본에는 이 구절의 본문이 없어요.'};
}
function torahAddresses(portion){
  if(!portion)return [];
  return portion.ranges.flatMap(([book,c1,v1,c2,v2])=>{
    const result=[];
    for(let chapter=c1;chapter<=c2;chapter++)for(let verse=chapter===c1?v1:1;verse<=(chapter===c2?v2:torahVerseCounts[book][chapter-1]);verse++)result.push(book+'/'+chapter+'/'+verse);
    return result;
  });
}
function torahRangeLabel(portion){return portion?.ranges.map(([book,c1,v1,c2,v2])=>titles[book]+' '+c1+':'+v1+'–'+(c1===c2?'':c2+':')+v2).join(' · ')||'';}
function torahRangeLinks(portion) {
  return '<div class="torah-range-links">'+portion.ranges.map(range=>{
    const [book,chapter,verse]=range;
    const label=torahRangeLabel({ranges:[range]});
    return '<button type="button" class="torah-range-link" data-atlas-ref="'+book+'/'+chapter+'/'+verse+
      '" aria-label="'+esc(label+' 성경에서 읽기')+'">'+esc(label)+icon('right')+'</button>';
  }).join('')+'</div>';
}

function torahNoteExists(day){const note=state.torahNotes[day];return Boolean(note?.body?.trim()||note?.done);}
function torahMeaningMarkup(name) {
  const meaning = torahTitleMeaning(name);
  return meaning ? ' <span class="torah-title-meaning">'+esc(meaning)+'</span>' : '';
}
function torahCalendarCard(day,label='매일 토라포션'){
  const portion=torahDays[day];if(!portion)return '';
  const note=state.torahNotes[day];
  return '<button type="button" class="torah-calendar-card" data-nav="torah/'+day+'"><span class="torah-card-icon">'+icon('book')+'</span><span><small>'+esc(label)+' · '+(portion.part?'이번 주 포션 '+portion.part+'/7':'심핫 토라')+'</small><strong>'+icon('book')+'<span>'+esc(portion.name)+torahMeaningMarkup(portion.name)+'</span></strong><span>'+esc(torahRangeLabel(portion))+'</span>'+'</span>'+icon('right')+'</button>';
}
let torahPopupTimer,torahTappedVerse;
function clearTorahTapFeedback(){
  clearTimeout(torahPopupTimer);torahPopupTimer=undefined;
  torahTappedVerse?.classList.remove('torah-tapped');torahTappedVerse=undefined;
}
function previewTorahVerse(button){
  clearTorahTapFeedback();
  if(!validRef(button.dataset.torahVerse))return;
  torahTappedVerse=button;button.classList.add('torah-tapped');
  const route=location.hash;
  torahPopupTimer=setTimeout(()=>{
    torahPopupTimer=undefined;
    if(button.isConnected&&view==='torah'&&location.hash===route)showTorahVerse(button.dataset.torahVerse);
    else clearTorahTapFeedback();
  },140);
}
modal.addEventListener('close',clearTorahTapFeedback);
let popupCommentaryContext;
function popupCommentaryButton(source){
 const items=Object.values(commentaries);
 return '<details class="popup-commentary-menu"><summary><span>'+esc(source?.label||'주석 선택')+'</span>'+icon('down')+'</summary><div class="popup-commentary-options" role="group" aria-label="주석 선택"><span class="popup-commentary-caption">주석 자료 · '+items.length+'개</span>'+items.map(item=>'<button type="button" data-popup-commentary-choice="'+item.id+'" aria-pressed="'+(source?.id===item.id)+'"><span>'+esc(item.label)+'</span>'+(source?.id===item.id?icon('check'):'')+'</button>').join('')+(!items.length?'<p class="muted">추가한 주석 자료가 없어요.</p>':'')+'</div></details>';
}
function restorePopupCommentary(){if(popupCommentaryContext?.key)showTorahVerse(popupCommentaryContext.key,'commentary');else showSelectedStudy('commentary',popupCommentaryContext?.includeScripture,popupCommentaryContext?.refs||chosen);}
function showSelectedStudy(mode,includeScripture=view!=='torah',selection=chosen){
  if(!['commentary','original'].includes(mode))return;
  const seen=new Set();
  const refs=[...selection].filter(validRef).filter(key=>{const address=verseAddress(key);if(seen.has(address))return false;seen.add(address);return true;}).sort((a,b)=>{
    const x=readRef(a),y=readRef(b);return books.findIndex(([id])=>id===x.book)-books.findIndex(([id])=>id===y.book)||x.chapter-y.chapter||x.verse-y.verse;
  });
  if(!refs.length)return notify('먼저 구절을 선택해 주세요.');
  const original=mode==='original',source=studySource(mode),label=original?'원전분해':'주석';
  if(!original)popupCommentaryContext={includeScripture,refs};
  const sections=refs.map(key=>{
    const {book,chapter,verse}=readRef(key),body=source?.verses[book]?.[chapter]?.[verse]||'';
    let content;
    if(original)content=originalVerseReading(body,verse,originalPassageSource(book,chapter),chapter);
    else content=body?'<div class="commentary-copy">'+commentaryParagraphs(body).join('')+'</div>':'<p class="study-popup-empty">이 구절의 주석 자료가 없어요.</p>';
    return '<section class="study-popup-verse"><header>'+icon(original?'studyAnalysis':'studyComment')+'<span>'+esc(reference(key))+'</span></header>'+(includeScripture?'<p class="study-popup-scripture">'+esc(verseText(key))+'</p>':'')+'<div class="study-popup-detail">'+content+'</div></section>';
  }).join('');
  dialog(label+' 모아보기','<div class="study-selection-popup"><div class="study-popup-meta"><span>'+refs.length+'개 구절</span>'+(original?'<span>'+esc(source?.label||label)+'</span>':popupCommentaryButton(source))+'</div>'+sections+(!source?'<button type="button" class="btn" data-nav="settings" data-import-link>자료 추가</button>':'')+'</div>','selected-study');
}
function showTorahVerse(key,mode='original'){
  if(!validRef(key))return;
  const {book,chapter,verse,edition}=readRef(key),source=originalPassageSource(book,chapter);
  const body=studySource('original')?.verses[book]?.[chapter]?.[verse]||'';
  const mark=activeVerseMarkers().get(verseAddress(key))?.mark,appearance=verseMark(mark);
  const colors=[...new Set((state.quickMarkers||['#e6bc43','#7cb668','#dc7d9c']).filter(validColor))];
  const palette='<section class="torah-popup-marker"><span>'+icon('marker')+' 형광펜</span><div>'+colors.map((color,index)=>'<button type="button" class="torah-highlight-color" data-torah-mark-ref="'+key+'" data-torah-mark-color="'+color+'" style="--marker-color:'+color+'" aria-label="형광펜 색상 '+(index+1)+' 적용" aria-pressed="'+(appearance?.style==='fill'&&appearance.color===color)+'">'+icon('check')+'</button>').join('')+'<button type="button" class="text-action torah-highlight-erase" data-torah-mark-ref="'+key+'" data-torah-mark-erase="true" '+(!appearance?'disabled':'')+'>지우기</button></div></section>';
  const reading=originalVerseReading(body,verse,source,chapter);
  const commentary=studySource('commentary'),copy=commentary?.verses[book]?.[chapter]?.[verse]||'';
  const tabs='<div class="torah-popup-tabs" role="group" aria-label="구절 해설 선택">'+[['original','원전분해','studyAnalysis'],['commentary','주석','studyComment']].map(([id,label,symbol])=>'<button type="button" data-torah-study-ref="'+key+'" data-torah-study-mode="'+id+'" aria-pressed="'+(mode===id)+'">'+icon(symbol)+label+'</button>').join('')+'</div>';
  if(mode==='commentary')popupCommentaryContext={key};
  const sources=mode==='commentary'?popupCommentaryButton(commentary):'';
  const detail=mode==='commentary'?(copy?'<div class="commentary-copy">'+commentaryParagraphs(copy).join('')+'</div>':'<p class="study-popup-empty">이 구절의 주석 자료가 없어요.</p>'):reading;
  dialog(esc(reference(key)),'<div class="torah-verse-popup"><p class="torah-popup-edition">'+esc(editionLabel(edition))+'</p><blockquote class="torah-popup-passage">'+markedText(verseText(key),mark)+'</blockquote>'+palette+tabs+sources+'<section class="torah-popup-original">'+detail+'</section></div>','torah-verse-preview');

}
function torahScreen(){
  const day=selectedTorahDay||dateKey(),portion=torahDays[day],note=state.torahNotes[day]||{};
  if(!portion)return heading('DAILY TORAH','매일 토라포션','날짜를 다시 선택해 주세요.')+'<button class="btn" data-nav="calendar">캘린더로 돌아가기</button>';
  const previousDay=adjacentTorahDay(day,-1),nextDay=adjacentTorahDay(day,1),edition=state.reader.edition;
  const addresses=torahAddresses(portion),markers=activeVerseMarkers();
  const memoChapters=new Map();
  for(const address of addresses){
    const key=edition+'/'+address;
    if(!verseMemosFor(key).length)continue;
    const chapter=memoChapterKey(key);
    if(!memoChapters.has(chapter))memoChapters.set(chapter,[]);
    memoChapters.get(chapter).push(key);
  }
  const split=Boolean(edition)&&splitViews.has('torah');
  let lastChapter='';
  const passage=addresses.map(address=>{
    const [book,chapter,verse]=address.split('/'),key=edition+'/'+address,body=edition?verseText(key):'';
    const chapterKey=book+'/'+chapter,head=chapterKey===lastChapter||(!lastChapter&&split)?'':'<h3>'+titles[book]+' '+chapter+'장'+chapterMemoToggle(memoChapters.get(edition+'/'+chapterKey))+'</h3>';lastChapter=chapterKey;
    const marker=markers.get(verseAddress(key))?.mark;
    const verseMarkup='<button type="button" class="verse torah-verse'+verseNumberClass(verse)+'" data-torah-verse="'+key+'" aria-pressed="'+chosen.has(key)+'" aria-label="'+esc(titles[book]+' '+chapter+'장 '+verse+'절 선택')+'" lang="'+(localLanguages[edition]||'ko')+'"><span class="number">'+verse+'</span><span class="verse-content">'+markedText(body||'현재 번역본에 이 구절이 없어요.',marker)+'</span></button>';
    return head+inlineVerseMemo(key,verseMarkup,verse);
  }).join('');
  const textContent=edition?passage:'<p class="muted">설정에서 한국어 성경 번역본을 한 번 추가하면 이 범위를 선택한 번역본으로 읽을 수 있어요.</p><button class="btn" data-nav="settings" data-import-link>성경 자료 추가</button>';
  return '<section class="torah-reader"><header class="torah-page-header"><div><p class="eyebrow">DAILY TORAH</p><h1>'+esc(portion.name)+torahMeaningMarkup(portion.name)+'</h1><p class="muted">'+longDate(day)+' · '+(portion.part?'이번 주 포션 '+portion.part+'/7':'심핫 토라')+'</p></div><nav aria-label="토라포션 날짜 이동"><button type="button" data-nav="torah/'+(previousDay||day)+'" '+(!previousDay?'disabled':'')+' aria-label="전날">'+icon('left')+'</button><button type="button" data-nav="torah/'+(nextDay||day)+'" '+(!nextDay?'disabled':'')+' aria-label="다음 날">'+icon('right')+'</button></nav></header><div class="torah-reading-meta">'+torahRangeLinks(portion)+(split?'':torahEditionButton(edition))+'</div><div class="torah-study-layout"><article class="reading bible-passage torah-passage">'+textContent+'</article><section class="card torah-note-editor"><header class="torah-reflection-heading"><span class="torah-reflection-icon">'+icon('edit')+'</span><div><h2>오늘의 토라 묵상</h2></div><span class="save" id="save-status" hidden></span></header><div class="field"><textarea '+(note.done&&!editingCompletedTorah.has(day)?'readonly ':'')+'aria-label="토라포션 묵상 내용" data-torah-note="'+day+'" rows="5" placeholder="읽으며 마음에 남은 말씀과 생각을 남겨보세요.">'+esc(note.body||'')+'</textarea></div><footer class="torah-reflection-footer"><div class="torah-reflection-status">'+(note.done&&!editingCompletedTorah.has(day)?'<span class="completion-label">'+icon('check')+' 묵상 완료</span>':'')+'</div><div class="torah-reflection-actions"><button type="button" class="btn destructive" data-delete-torah="'+day+'" '+(!torahNoteExists(day)?'hidden':'')+' data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button>'+(note.done&&!editingCompletedTorah.has(day)?'<button type="button" class="btn" data-edit-completed-torah="'+day+'" data-record-icon aria-label="수정" title="수정">'+icon('edit')+'</button>':'<button type="button" class="btn primary" data-torah-done="'+day+'"'+(note.done?' data-record-icon aria-label="수정 저장" title="수정 저장"':'')+'>'+(note.done?icon('check'):icon('check')+' 묵상 마치기')+'</button>')+'</div></footer></section></div>'+torahSelectionTools()+'</section>';
}
function torahNotesScreen(){return journalsScreen();}
function torahSelectionTools(){
  if(!chosen.size)return '';
  const markers=activeVerseMarkers(),selected=[...chosen].map(key=>verseMark(markers.get(verseAddress(key))?.mark));
  const colors=state.quickMarkers||['#e6bc43','#7cb668','#dc7d9c'];
  const dots=colors.map((color,idx)=>'<button type="button" class="marker-dot-btn '+(selected.length&&selected.every(mark=>mark&&mark.color?.toLowerCase()===color.toLowerCase())?'active':'')+'" data-action="apply-dot-marker" data-preset="'+idx+'" style="background:'+color+'" aria-label="'+(idx+1)+'번 형광펜 바로 칠하기"></button>').join('');
  return '<aside class="selection verse-actions torah-selection" aria-label="선택한 토라포션 구절 도구"><div class="verse-actions-top"><span class="compact">'+chosen.size+'절 선택</span><button type="button" class="icon-action" data-action="clear" aria-label="선택 해제">'+icon('close')+'</button></div><div class="torah-selection-main"><div class="quick-marker-palette" role="group" aria-label="퀵 형광펜">'+dots+'<button type="button" class="marker-dot-more" data-action="highlight" aria-haspopup="dialog" aria-label="형광펜 상세 설정">'+icon('down')+'</button></div><button type="button" class="btn" data-action="note">'+icon('edit')+' 메모</button><button type="button" class="btn" data-action="copy-verses">'+icon('copy')+' 복사</button></div><div class="torah-selection-study"><button type="button" class="btn" data-study-preview="commentary">'+icon('studyComment')+' 주석 보기</button><button type="button" class="btn" data-study-preview="original">'+icon('studyAnalysis')+' 원전분해 보기</button></div></aside>';
}

function showTorahSelectionNote(){
  const groups=groupedPassageRefs([...chosen].filter(validRef));if(!groups.length)return;
  openVerseMemo(groups.map(group=>({key:group.key,verses:group.keys.map(verseNumber)})));
}
function showTorahNoteEditor(day){
  if(!validDay(day)||!state.torahNotes[day])return;
  const note=state.torahNotes[day],portion=torahDays[day];
  dialog('토라포션 묵상 수정','<p class="torah-edit-context">'+esc(longDate(day))+(portion?' · '+esc(portion.name):'')+'</p>'+
    editorField('묵상 내용','body',note.body||'','textarea','rows="5" placeholder="마음에 남은 말씀과 생각을 적어보세요."')+
    '<footer class="torah-edit-actions"><button type="button" class="btn" data-action="close-dialog">닫기</button><button type="button" class="btn primary" data-save-torah-edit="'+day+'" data-record-icon aria-label="수정 저장" title="수정 저장">'+icon('check')+'</button></footer>','torah-note-edit');
  const form=modal.querySelector('form');form.classList.add('note-editor-dialog');form.dataset.torahEditDay=day;
  prepareDraft(form,'torah-edit/'+day,['body']);resizeWriting(form.elements.body);
}
async function persistTorahEdit(form){
  const day=form?.dataset.torahEditDay,previous=state.torahNotes[day];
  if(!previous||form?.name!=='torah-note-edit')return true;
  const body=form.elements.body.value.trim();if(body===(previous.body||''))return true;
  const snapshot=draftSnapshot(form);
  state.torahNotes[day]={...previous,body,updated:new Date().toISOString()};
  if(!await save()){if(state.torahNotes[day]?.body===body)state.torahNotes[day]=previous;return false;}
  finishDraft(form,snapshot);return true;
}
async function saveTorahNoteEdit(day,button){
  const form=button.form;if(!form.elements.body.value.trim())return notify('묵상 내용을 적어 주세요.');
  button.disabled=true;
  if(!await persistTorahEdit(form)){button.disabled=false;return;}
  modal.close();render();notify('토라포션 묵상을 수정했어요.');
}
function flushDevotionEdits(){
  const journal=main.querySelector('[data-journal-day]');
  if(journal){clearTimeout(journalSaveTimer);editingCompletedJournals.delete(journalEditKey(journal.dataset.journalDay,journal.dataset.journalId));save();}
  const torah=main.querySelector('[data-torah-note]');if(torah){editingCompletedTorah.delete(torah.dataset.torahNote);save();}
  const form=modal.querySelector('form[name=torah-note-edit]');if(form)persistTorahEdit(form);
}
function torahEditionButton(edition) {
  return '<button type="button" class="btn split-edition-button" data-action="torah-edition" aria-haspopup="dialog"><strong>'+
    esc(edition?editionLabel(edition):'번역본 선택')+'</strong>'+icon('down')+'</button>';
}
function showTorahEdition(){dialog('토라포션 번역본','<div class="reader-picker-options">'+Object.keys(editions).map(id=>'<button type="button" class="btn" data-torah-edition="'+id+'" aria-current="'+(id===state.reader.edition)+'">'+esc(editionLabel(id))+'</button>').join('')+'</div>');}

function todayYearVerse(day) {
  const year=Number(day.slice(0,4));
  const entries=state.newYear.filter(item=>Number(item.year)===year).sort((a,b)=>(b.day ?? '').localeCompare(a.day ?? ''));
  const item=entries[0];
  const preview=item?(item.refs.map(ref=>{const shown=yearDisplayReference(ref);return '<span class="today-year-line" lang="'+(localLanguages[shown.edition] ?? 'ko')+'">'+esc(shown.body)+'</span>';}).join('')||'<span class="today-year-line" lang="ko">'+esc(item.title||item.note||'')+'</span>'):'';
  return '<button type="button" class="card today-year-verse" data-open-year="'+year+'"><span class="today-year-emblem">'+icon('yearVerse')+'</span><span class="today-year-copy"><small>'+year+' 올해의 말씀'+(entries.length>1?' · '+entries.length+'건':'')+(item?.refs.length?' · '+esc(yearDisplayReference(item.refs[0]).label):'')+'</small><span class="today-year-body">'+(preview||'<span class="today-year-line" lang="ko">한 해 동안 묵상할 말씀을 담아보세요.</span>')+'</span></span>'+icon('right')+'</button>';
}
function groupedPassageRefs(refs){
  const groups=[],byChapter=new Map();
  for(const key of refs){
    const position=readRef(key),id=[position.edition,position.book,position.chapter].join('/');
    let group=byChapter.get(id);
    if(!group){group={...position,keys:[]};byChapter.set(id,group);groups.push(group);}
    if(!group.keys.includes(key))group.keys.push(key);
  }
  for(const group of groups){group.keys.sort((a,b)=>readRef(a).verse-readRef(b).verse);group.key=group.keys[0];}
  return groups;
}
function passageGroupLabel(group,short=true){
  const name=short?(searchAliases[books.findIndex(([id])=>id===group.book)]||titles[group.book]):titles[group.book];
  const ranges=[];
  for(const key of group.keys){const n=readRef(key).verse,last=ranges.at(-1);if(last&&last[1]+1===n)last[1]=n;else ranges.push([n,n]);}
  return name+' '+group.chapter+':'+ranges.map(([a,b])=>a===b?a:a+'–'+b).join(', ');
}
function journalPassageMarkup(refs,options={}){
  return groupedPassageRefs(refs).map(group=>{
    const label=passageGroupLabel(group);
    return '<section class="devotion-passage"><header><button type="button" class="note-link" data-visit="'+group.key+'">'+icon('book')+'<span>'+esc(label)+'</span>'+icon('right')+'</button></header><div class="devotion-passage-lines">'+group.keys.map(key=>'<div class="devotion-passage-line'+(options.removable?' removable':'')+(options.interactive?' journal-interactive-verse':'')+'">'+(options.interactive?'<button type="button" class="journal-verse-select" data-journal-select="'+key+'" aria-pressed="'+journalChosen.has(key)+'">':'')+'<span class="devotion-verse-number">'+readRef(key).verse+'</span><span class="verse-text" lang="'+(localLanguages[group.edition]||'ko')+'">'+(options.localEntry?journalMarkedText(key,savedVerseText(key)||verseText(key),options.localEntry):esc(savedVerseText(key)||verseText(key)))+'</span>'+(options.interactive?'</button>':'')+(options.removable?'<button type="button" class="destructive passage-remove" data-remove="'+key+'" data-date="'+options.day+'" aria-label="'+esc(reference(key))+' 묵상에서 빼기">'+icon('close')+'</button>':'')+'</div>').join('')+'</div></section>';
  }).join('');
}
function devotionReferenceChips(refs){
  const groups=groupedPassageRefs(refs);
  return groups.length?'<nav class="devotion-reference-chips" aria-label="묵상에 담은 구절">'+groups.map(group=>'<button type="button" class="devotion-reference-chip" data-visit="'+group.key+'" aria-label="'+esc(passageGroupLabel(group,false))+' 본문 읽기">'+icon('book')+'<span>'+esc(passageGroupLabel(group))+'</span>'+icon('right')+'</button>').join('')+'</nav>':'';
}
function torahReferenceChips(day){
  const portion=torahDays[day];if(!portion)return '';
  return '<nav class="devotion-reference-chips" aria-label="토라포션 구절 범위">'+portion.ranges.map(([book,c1,v1,c2,v2])=>{
    const label=(searchAliases[books.findIndex(([id])=>id===book)]||titles[book])+' '+c1+':'+v1+'–'+(c1===c2?'':c2+':')+v2;
    return '<button type="button" class="devotion-reference-chip" data-nav="torah/'+day+'">'+icon('book')+'<span>'+esc(label)+'</span>'+icon('right')+'</button>';
  }).join('')+'</nav>';
}
function torahDevotionCard(day,note){
  return '<article class="card stack journal-feed-card torah-feed-card">'+devotionCardHeading(torahDays[day]?.name||'토라포션',true)+torahReferenceChips(day)+'<div class="devotion-reflection-copy">'+(noteRichBody(note.body,note.reflectionFormat)||esc(note.body||''))+'</div><footer class="journal-feed-actions"><button type="button" class="text-action destructive" data-delete-torah="'+day+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button><button type="button" class="btn" data-edit-torah-note="'+day+'" data-record-icon aria-label="수정" title="수정">'+icon('edit')+'</button><button type="button" class="btn" data-nav="torah/'+day+'">본문 읽기 '+icon('right')+'</button></footer></article>';
}
function journalsScreen() {
  const entries = [
    ...allJournalEntries().filter(([_,entry])=>hasJournalContent(entry)),
    ...Object.entries(state.torahNotes).filter(([day])=>torahNoteExists(day)).map(([day,note])=>[day,note,'','torah'])
  ].map((entry,index)=>({entry,index})).sort((a,b)=>b.entry[0].localeCompare(a.entry[0])||(b.entry[1].created||b.entry[1].updated||'').localeCompare(a.entry[1].created||a.entry[1].updated||'')||b.index-a.index).map(({entry})=>entry);

  const count = entries.length;
  const cards = entries.map(([day, entry, noteId, kind]) => {
    if(kind==='torah')return torahDevotionCard(day,entry);
    const date = new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(new Date(day+'T12:00:00'));
    const validRefs = (entry.verses || []).filter(validRef);
    const versesHtml=devotionReferenceChips(validRefs);

    return '<article class="card stack journal-feed-card" style="gap:10px">'+
      devotionCardHeading(entry.title||'나의 묵상')+
      versesHtml+
      (entry.reflection ? '<div class="record-text devotion-reflection-copy">'+(noteRichBody(entry.reflection,entry.reflectionFormat)||esc(entry.reflection))+'</div>' : '')+
      devotionCommentSummary(entry.comments)+
      '<footer class="journal-feed-actions">'+
      '<button type="button" class="text-action destructive" data-delete-journal="'+day+'" data-journal-note="'+noteId+'" aria-label="'+esc(date)+' 묵상 삭제" data-record-icon title="삭제">'+icon('trash')+'</button>'+
      '<button type="button" class="btn" data-edit-journal="'+day+'" data-journal-note="'+noteId+'" aria-label="'+esc(date)+' 묵상 수정" data-record-icon title="수정">'+icon('edit')+'</button>'+
      (validRefs.length?'<button type="button" class="btn" data-visit="'+validRefs[0]+'">본문 읽기 '+icon('right')+'</button>':'')+
      '</footer>'+
      '</article>';
  });
  const days=[...new Set(entries.map(([day])=>day))];
  const grouped=days.map(day=>'<section class="devotion-day-group"><header class="devotion-day-heading"><h2>'+esc(longDate(day))+'</h2><span>'+entries.filter(([date])=>date===day).length+'건</span></header><div class="stack">'+cards.filter((_,index)=>entries[index][0]===day).join('')+'</div></section>').join('');

  return '<div class="devotion-feed-page">'+devotionHeading('journals')+
    '<div class="devotion-total"><span>'+icon('note')+' 전체 묵상</span><strong>'+count+'<small>건</small></strong></div>'+
    '<div class="journal-feed stack">'+(grouped || '<p class="empty">아직 작성된 묵상 노트가 없어요. 위의 추가 버튼으로 첫 묵상을 기록해 보세요.</p>')+'</div></div>';
}
function dailyVerseQuote(key) {
  const quote = verseText(key);
  return (quote?'<blockquote>'+esc(quote)+'</blockquote>':'<p class="muted">이 구절의 번역본을 가져오면 본문을 볼 수 있어요.</p>')+
    '<p class="ref">'+esc(reference(key))+' · '+esc(editionLabel(readRef(key).edition))+'</p>'+
    (quote?'<button type="button" class="btn" data-visit="'+key+'">본문에서 읽기 '+icon('arrow')+'</button>':'');
}
function dailyNoteFields(day, note, compact = false) {
  return editorField('묵상 내용','body',note?.body,'textarea','rows="'+(compact?3:7)+'" maxlength="'+dailyNoteLimit+
    '" required placeholder="마음에 남은 생각을 적어보세요."')+draftNotice()+
    '<div class="row daily-note-actions"><span class="muted">'+(note?'✓ 묵상 달력에 기록됨':'저장하면 묵상 달력에 표시돼요.')+'</span>'+
    (note?'<button type="button" class="text-action destructive" data-delete-daily-note="'+day+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button>':'')+
    '<button class="btn primary" type="submit" data-record-icon aria-label="저장" title="저장">'+icon('check')+'</button></div>';
}
function dailyNoteCard(day) {
  const note = state.dailyNotes[day];
  return '<section id="daily-note" class="card daily-note-history" aria-labelledby="daily-note-heading">'+
    '<h2 id="daily-note-heading" class="kicker" tabindex="-1"><span aria-hidden="true">✦</span> 이날의 말씀</h2>'+
    dailyVerseQuote(note.ref)+'<form class="daily-note-form" data-daily-note="'+day+'" data-ref="'+note.ref+'">'+
    dailyNoteFields(day,note)+'</form></section>';
}
function noteEditorContext(refLabel,key,quote,collapsed = false) {
  const body = quote?'<blockquote>'+esc(quote)+'</blockquote>':'';
  return '<div class="note-editor-context"><p class="ref">'+icon('book')+'<span>'+
    esc(refLabel)+' · '+esc(editionLabel(readRef(key).edition))+'</span></p>'+
    (collapsed?'<details><summary>선택한 말씀 펼치기</summary>'+body+'</details>':body)+'</div>';
}
function showDailyNote(day = dateKey()) {
  const note = state.dailyNotes[day];
  const saved = state.dailyVerses[day];
  const key = note?.ref ?? saved?.ref;
  if (!key) return;
  const quote = saved?.ref===key?saved.body:verseText(key);
  dialog('말씀 묵상 노트',noteEditorContext(reference(key),key,quote)+dailyNoteFields(day,note,true));
  const form = modal.querySelector('form');
  form.classList.add('note-editor-dialog');
  form.dataset.dailyNote = day;
  form.dataset.ref = key;
  prepareDraft(form,'daily/'+day+'/'+key,['body']);
  resizeWriting(form.elements.body);
}
async function saveDailyNote(form) {
  const day = form.dataset.dailyNote, ref = form.dataset.ref;
  const field = form.elements.body, body = field.value.trim();
  if (!body) return notify('묵상을 적어 주세요.');
  if (!validDay(day) || !validRef(ref)) return;
  const draft = draftSnapshot(form);
  const previous = state.dailyNotes[day];
  const entry = {ref,body};
  state.dailyNotes[day] = entry;
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  field.readOnly = true;
  if (await save()) {
    finishDraft(form,draft);
    const inDialog = modal.contains(form);
    if (inDialog) modal.close();
    if (form.isConnected) {
      render();
      if (inDialog) main.querySelector('[data-action="open-today-note"]')?.focus({preventScroll:true});
    }
    notify('말씀 묵상을 달력에 기록했어요.');
  } else {
    if (state.dailyNotes[day]===entry) {
      if (previous) state.dailyNotes[day] = previous;
      else delete state.dailyNotes[day];
    }
    submit.disabled = false;
    field.readOnly = false;
  }
}
function cardHit(label,attributes) {
  return '<button type="button" class="card-hit" aria-label="'+esc(label)+'" '+attributes+'></button>';
}
function todaySummary(day,journal) {
  const entries=[
    ['comment','묵상 작성','data-start-journal="true"'],
    ['prayer','기도 작성','data-action="add-prayer"'],
    ['thoughtBulb','생각 작성','data-action="add-thought"'],
  ];
  return '<section class="today-summary today-compose" aria-labelledby="today-summary-heading"><div class="row today-summary-heading"><h2 id="today-summary-heading"><span>동행하는 발걸음</span></h2><button type="button" class="text-action today-calendar-link" data-action="open-today-calendar">'+icon('calendar')+'<span>캘린더</span></button></div><div class="today-summary-grid">'+entries.map(([symbol,label,action])=>'<button type="button" class="today-summary-item" '+action+'><span>'+icon(symbol)+label+'</span></button>').join('')+'</div></section>';
}
function todayThoughts(day){
  const items=state.prayers.filter(item=>item.kind==='thought'&&item.day===day);
  return '<section class="today-thoughts-section" id="today-thoughts" aria-labelledby="today-thoughts-title" '+(!todayThoughtsOpen?'hidden':'')+'><header class="row today-section-header"><div><h2 id="today-thoughts-title">오늘의 생각</h2><span>'+items.length+'개의 기록</span></div><button type="button" class="text-action" data-nav="thoughts">전체 생각노트 '+icon('right')+'</button></header><div class="card today-thoughts-card">'+
    (items.length?'<div class="today-thoughts-list">'+items.map(item=>'<button type="button" class="today-thought-preview" data-prayer="'+item.id+'" aria-label="생각노트 열기"><p>'+esc(item.body)+'</p>'+icon('right')+'</button>').join('')+'</div>':'<div class="today-thoughts-empty"><span>'+icon('note')+'</span><p>오늘 남긴 생각노트가 없어요.</p><small>떠오른 생각을 편하게 남겨보세요.</small></div>')+
    '<button type="button" class="today-thought-add" data-action="add-thought">'+icon('edit')+' 생각노트 추가</button></div></section>';
}
function todayPlan(day=dateKey()) {
  const canon=canonChapters(),progress=readingProgress(canon,'',day),planned=planChapters(canon,state.readingRange);
  const scope=planned.length?planned:canon,checked=checkedChaptersOn(day);
  const queue=state.readingRange?scope.filter(key=>!progress.counts.has(key)):[];
  const assigned=[...new Set([...queue.slice(0,state.readingGoal),...(state.readingExtras?.[day]||[]).filter(validChapter)])],next=assigned.filter(key=>!checked.has(key));
  const done=[...checked].filter(validChapter),plannedDone=assigned.filter(key=>checked.has(key));
  return {assigned,next,done,plannedDone,extra:done.filter(key=>!assigned.includes(key))};
}
function todayPlanBrowser(day,next){
  const book=todayPlanBook || next[0]?.split('/')[0] || state.reader.book || 'GEN';
  const year=day.slice(0,4);
  const {counts}=readingProgress([],year);
  const checkedToday=checkedChaptersOn(day);
  const switcher='<div class="today-plan-view-switch">'+[['books','성경별'],['due','오늘 분량']].map(([mode,label])=>'<button type="button" data-today-plan-mode="'+mode+'" aria-pressed="'+(todayPlanMode===mode)+'">'+label+'</button>').join('')+'</div>';
  if(todayPlanMode==='due')return switcher;
  const picker=todayBookPicker?'<div class="today-book-picker"><div class="today-book-scopes">'+[['old','구약'],['new','신약']].map(([id,label])=>'<button type="button" data-today-book-scope="'+id+'" aria-pressed="'+(todayBookScope===id)+'">'+label+'</button>').join('')+'</div><div class="today-book-grid">'+books.filter(([id])=>testamentByBook[id]===todayBookScope).map(([id,title])=>'<button type="button" data-today-plan-book="'+id+'" aria-pressed="'+(id===book)+'">'+title+'</button>').join('')+'</div></div>':'';
  const check=icon('check');
  const legend='<div class="today-chapter-legend"><span><span class="today-chapter-mark is-current" aria-hidden="true">'+check+'</span>오늘 읽음</span><span><span class="today-chapter-mark is-history" aria-hidden="true">'+check+'</span>'+year+'년 다른 날에 읽음</span></div>';
  return switcher+'<div class="today-plan-book-heading"><strong>'+esc(titles[book])+'</strong><button type="button" data-today-book-picker="true" aria-expanded="'+todayBookPicker+'">성경책 선택 '+icon('down')+'</button></div>'+picker+''+legend+'<div class="today-plan-chapters">'+chapterNumbers(book).map(chapter=>{
    const key=book+'/'+chapter, today=checkedToday.has(key);
    const readOtherDay=!today&&counts.has(key);
    const status=today?'오늘 읽음':readOtherDay?year+'년 다른 날에 읽음':'미독';
    const mark=today?' is-current':readOtherDay?' is-history':'';
    const name=esc(chapterLabel(key));
    return '<div class="today-chapter-tile '+(today?'read-today':readOtherDay?'done':'')+'">'+
      '<button type="button" class="today-chapter-open" data-open-chapter="'+key+'" aria-label="'+name+' 본문 보기 · '+status+'"><strong>'+chapterNumberLabel(book,chapter)+'</strong></button>'+
      '<button type="button" class="today-chapter-checkbox" role="checkbox" data-check-chapter="'+key+'" aria-checked="'+today+'" aria-label="'+name+' 오늘 읽기" '+(chapterCheckBusy?'disabled':'')+'><span class="today-chapter-mark'+mark+'" aria-hidden="true">'+(mark?check:'')+'</span></button>'+
      '</div>';
  }).join('')+'</div>';
}
function todayPlanCard(day){
  const {assigned,done,next,plannedDone,extra}=todayPlan(day),fromJournal=new Set();const target=assigned.length||state.readingGoal;
  const row=(key,complete)=>'<div class="today-plan-row '+(complete?'is-complete':'')+'"><button type="button" class="today-plan-open" data-open-chapter="'+key+'"><span>'+icon('book')+'</span><span><strong>'+esc(chapterLabel(key))+'</strong><small>'+(complete?'오늘 읽은 말씀':'본문으로 이동')+'</small></span>'+icon('right')+'</button><button type="button" class="today-plan-check" data-check-chapter="'+key+'" aria-pressed="'+complete+'" aria-label="'+esc(chapterLabel(key))+' '+(complete?'완료 체크 해제':'완료 체크')+'" '+(fromJournal.has(key)?'disabled':'')+'>'+icon('check')+'<span>'+(complete?'완료':'체크')+'</span></button></div>';
  const range=state.readingRange;
  const unit=rangeChapterUnit(range);
  return '<section class="card today-plan-card" aria-label="통독 계획"><header class="row"><div><p class="eyebrow daily-reading-label">'+icon('book')+'<span>매일 말씀 읽기</span></p></div><span class="pill">'+plannedDone.length+' / '+target+unit+'</span></header><progress class="today-plan-progress" max="'+target+'" value="'+Math.min(plannedDone.length,target)+'" aria-label="오늘의 통독 진행"></progress><div class="today-reading-progress-meta"><span>'+(range?esc(chapterLabel(range.start)+'부터 '+chapterLabel(range.end)+'까지')+' · 하루 '+state.readingGoal+unit:'하루 '+state.readingGoal+unit)+'</span><strong>'+Math.round(Math.min(plannedDone.length,target)/Math.max(target,1)*100)+'%</strong></div>'+todayPlanBrowser(day,next)+(extra.length?'<p class="today-extra-reading">계획 외 읽기 '+extra.length+'장 완료</p>':'')+(todayPlanMode==='due'?'<div class="today-plan-grid">'+next.map(key=>row(key,false)).join('')+done.map(key=>row(key,true)).join('')+'<button type="button" class="today-add-reading-tile" data-extra-reading-open><span>+</span><strong>오늘 분량 추가</strong></button></div>':'')+(range&&!next.length?'<p class="today-plan-finished">'+(done.length>=state.readingGoal?'오늘의 통독 목표를 마쳤어요.':'계획한 범위를 모두 읽었어요.')+'</p>':'')+'</section>';
}
let extraReadingDay='',extraReadingBook='GEN',extraReadingScope='old',extraReadingSelection=new Set();
function showExtraReading(day=dateKey(),book){
  if(!book){extraReadingDay=day;extraReadingBook=state.reader.book||'GEN';extraReadingSelection=new Set(state.readingExtras?.[day]||[]);extraReadingScope=testamentByBook[extraReadingBook]||'old';}else extraReadingBook=book;
  dialog('오늘 읽을 말씀 추가','<p class="muted">기존 통독 계획은 유지하고 오늘 읽을 장만 추가해요.</p><div class="extra-reading-scopes" role="group" aria-label="구약 신약 선택">'+[['old','구약'],['new','신약']].map(([id,label])=>'<button type="button" data-extra-scope="'+id+'" aria-pressed="'+(extraReadingScope===id)+'">'+label+'</button>').join('')+'</div><div class="extra-reading-books">'+books.filter(([id])=>testamentByBook[id]===extraReadingScope).map(([id,title])=>'<button type="button" data-extra-book="'+id+'" aria-pressed="'+(id===extraReadingBook)+'">'+title+'</button>').join('')+'</div><h3>'+esc(titles[extraReadingBook])+'</h3><div class="extra-reading-chapters">'+chapterNumbers(extraReadingBook).map(chapter=>{const key=extraReadingBook+'/'+chapter;return '<button type="button" data-extra-chapter="'+key+'" aria-pressed="'+extraReadingSelection.has(key)+'">'+chapterNumberLabel(extraReadingBook,chapter)+'</button>';}).join('')+'</div><footer class="row"><span class="muted">여러 장을 선택할 수 있어요</span><button type="button" class="btn primary" data-extra-save>적용</button></footer>','extra-reading');
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.hasAttribute('data-extra-reading-open'))showExtraReading();
  if(button.dataset.extraScope){extraReadingScope=button.dataset.extraScope;const book=books.find(([id])=>testamentByBook[id]===extraReadingScope)?.[0];if(book)showExtraReading(extraReadingDay,book);}
  if(button.dataset.extraBook)showExtraReading(extraReadingDay,button.dataset.extraBook);
  if(button.dataset.extraChapter){const key=button.dataset.extraChapter;extraReadingSelection.has(key)?extraReadingSelection.delete(key):extraReadingSelection.add(key);button.setAttribute('aria-pressed',extraReadingSelection.has(key));}
  if(button.hasAttribute('data-extra-save')){const previous=state.readingExtras?.[extraReadingDay];state.readingExtras??={};state.readingExtras[extraReadingDay]=[...extraReadingSelection];button.disabled=true;if(!await save()){if(previous)state.readingExtras[extraReadingDay]=previous;else delete state.readingExtras[extraReadingDay];button.disabled=false;return;}modal.close();render();notify('오늘 읽을 분량을 반영했어요.');}
});
function todayReadingScreen() {
  const day=dateKey(),{done,next}=todayPlan(day);
  const row=(key,complete)=>'<button type="button" class="today-reading-row" data-open-chapter="'+key+'"><span class="today-reading-symbol">'+icon(complete?'check':'book')+'</span><span><strong>'+esc(chapterLabel(key))+'</strong><small>'+(complete?'오늘 묵상 완료':'읽고 묵상하기')+'</small></span>'+icon('right')+'</button>';
  return heading('TODAY’S READING','오늘의 묵상',longDate(day))+
    (!state.readingRange?'<section class="card today-reading-list"><h2>오늘 읽을 말씀</h2><button type="button" class="btn primary" data-action="edit-reading-range">통독 계획 설정</button></section>':'')+
    (state.readingRange||next.length?'<section class="card today-reading-list"><div class="row"><h2>오늘 읽을 말씀</h2><span class="pill">'+done.length+' / '+state.readingGoal+'장</span></div><p class="muted">'+(state.readingRange?'설정한 통독 범위':'성경 순서')+'와 하루 '+state.readingGoal+'장 목표에 맞춘 분량이에요.</p>'+
    (next.length?next.map(key=>row(key,false)).join(''):'<p class="today-reading-finished">'+(done.length>=state.readingGoal?'오늘 목표를 마쳤어요.':'설정한 범위의 읽을 분량을 모두 마쳤어요.')+'</p>')+'</section>':'')+
    (done.length?'<section class="card today-reading-list"><h2>오늘 묵상한 말씀</h2>'+done.map(key=>row(key,true)).join('')+'</section>':'');
}
const dailyRecordViews={today:{filter:'묵상',page:0},calendar:{filter:'묵상',page:0}};
function todayRecordContent(item){
 if(item.passages?.length){const appearance=item.appearance,mark=appearance.style==='fill'?{highlight:appearance.color}:{underline:appearance};return '<span class="today-record-excerpt today-record-passages">'+item.passages.map(([number,body])=>'<span class="today-record-passage"><span class="today-record-verse-number">'+number+'</span><span>'+markedText(body,mark)+'</span></span>').join('')+'</span>';}
 return item.body?'<span class="today-record-excerpt">'+esc(item.body)+'</span>':'';
}
function todayRecords(day,calendar=false){
 const recordView=dailyRecordViews[calendar?'calendar':'today'];
 if(calendar&&recordView.day!==day){recordView.day=day;recordView.page=0;}
 const groups=new Map();const add=(type,symbol,title,body,attributes,editAttributes,deleteAttributes,appearance,passages,format,extra='',searchKey='')=>{if(!groups.has(type))groups.set(type,{symbol,items:[]});groups.get(type).items.push({title,body,attributes,editAttributes,deleteAttributes,appearance,passages,format,extra,searchKey});};
 for(const row of recordRows().filter(row=>row.day===day)){
  const {key,mark,journalDay,noteKey}=row;
  if(mark.torah)add('토라포션','book',torahDays[day]?.name||'토라포션',mark.journalReflection||'','data-nav="torah/'+day+'"','data-edit-torah-page="'+day+'"','data-delete-torah="'+day+'"',undefined,undefined,mark.reflectionFormat,'','torah:'+day);
  else if(mark.journal){
    const [date,id='']=journalDay.split('/');
    const route=journalRoute(date,id), journalAttrs='="'+date+'" data-journal-note="'+id+'"';
    const comments=devotionCommentSummary(journalEntry(date,id).comments,calendar?undefined:'today/'+route);
    add('묵상 노트','comment',mark.journalTitle||'나의 묵상',mark.journalReflection||'','data-nav="'+route+'"','data-edit-journal'+journalAttrs,'data-delete-journal'+journalAttrs,undefined,undefined,mark.reflectionFormat,comments,'journal:'+route);
  }
  else if(mark.note)add('구절 메모','edit',selectionReference(key,row.verses),mark.note,'data-edit-verse-note="'+noteKey+'"','data-edit-verse-note="'+noteKey+'"','data-delete-note="'+noteKey+'"',undefined,undefined,mark.noteFormat,'','mark:'+noteKey);
  else if(verseMark(mark)){const token=historyActionKey(row),appearance=verseMark(mark);add(appearance.style==='fill'?'형광펜':'밑줄','marker',selectionReference(key,row.verses),recordPassage(key,row.verses).map(([,body])=>body).join(' '),'data-visit="'+key+'"','data-edit-record-color="'+token+'"','data-delete-highlight="'+token+'"',appearance,recordPassage(key,row.verses),undefined,'','mark:'+token);}
 }
 for(const item of state.prayers.filter(item=>item.day===day)){
   const thought=item.kind==='thought';
   const searchKey=(thought?'thought:':'prayer:')+item.id;
   const response=calendar&&item.answer?'<div class="calendar-record-response"><small>응답 기록</small>'+(noteRichBody(item.answer,item.answerFormat)||calendarText(item.answer))+'</div>':'';
   const comments=calendar?'':devotionCommentSummary(item.comments,'today/'+searchKey);
   add(thought?'생각 노트':'기도 노트',thought?'thoughtBulb':'prayer',thought?'남긴 생각':item.title,item.body,'data-prayer="'+item.id+'"','data-prayer="'+item.id+'"','data-delete-prayer="'+item.id+'"',undefined,undefined,item.bodyFormat,response+comments,searchKey);
 }
 if(state.dailyNotes[day]?.body)add('묵상 노트','comment','말씀 묵상',state.dailyNotes[day].body,'data-edit-daily-note="'+day+'"','data-edit-daily-note="'+day+'"','data-delete-daily-note="'+day+'"',undefined,undefined,undefined,'','daily:'+day);
 if(calendar){
   for(const item of state.newYear.filter(item=>item.day===day))
     add('새해 말씀','yearVerse',item.title,item.note,'data-year-edit="'+esc(item.id)+'"','','',undefined,undefined,undefined,'','yearly:'+item.id);
   for(const bundle of state.verseBundles.filter(item=>item.day===day&&item.verses.length))
     add('구절 모음','book',reference(bundle.verses[0].ref),bundle.verses.map(verse=>verse.body).join('\n'),
       'data-open-verse-bundle="'+esc(bundle.id)+'"','','',undefined,undefined,undefined,'','bundle:'+bundle.id);
 }
 const total=[...groups.values()].reduce((sum,group)=>sum+group.items.length,0);
 const categories=[['묵상','comment'],['토라포션','book'],['생각','thoughtBulb'],['기도','prayer'],['기타','recordExtras']];
 const categoryOf=type=>({'묵상 노트':'묵상','토라포션':'토라포션','생각 노트':'생각','기도 노트':'기도'}[type]||'기타');
 const allRows=[...groups].flatMap(([type,{symbol,items}])=>items.map(item=>({...item,type,symbol,category:categoryOf(type)})));
 const chapters=calendar?[...checkedChaptersOn(day)]:[];
 const types=categories.filter(([type])=>(type==='묵상'&&chapters.length)||allRows.some(item=>item.category===type));
 if(!types.some(([type])=>type===recordView.filter)){recordView.filter=types[0]?.[0]||'묵상';recordView.page=0;}
 const found=calendar&&allRows.find(item=>item.searchKey===calendarSearchKey);
 if(found)recordView.filter=found.category;
 const chapterChecks=chapters.length&&recordView.filter==='묵상'
  ?calendarDetail('check','묵상 체크',chapters.length+'장','<div class="calendar-chapter-grid">'+chapters.map(key=>'<button type="button" class="calendar-chapter-pill" data-calendar-record="chapter:'+esc(key)+'" data-open-chapter="'+key+'"><span class="chapter-check-mark">'+icon('book')+'</span><strong>'+esc(chapterLabel(key))+'</strong>'+icon('right')+'</button>').join('')+'</div>')
  :'';
 const rows=allRows.filter(item=>item.category===recordView.filter);
 if(found)recordView.page=Math.floor(rows.indexOf(found)/5);
 const pages=Math.max(1,Math.ceil(rows.length/5));recordView.page=Math.min(recordView.page,pages-1);
 return '<section class="today-records today-records-refined" data-daily-record-view="'+(calendar?'calendar':'today')+'"'+(calendar?' aria-label="선택한 날짜의 기록"':'')+'>'+
   (calendar?'<hr class="calendar-record-divider">':'<header class="row"><h2>오늘의 기록</h2><span>'+total+'건</span></header>')+(types.length?'<div class="today-records-panel"><nav class="today-record-tabs" aria-label="오늘의 기록 종류">'+types.map(([type,symbol])=>'<button type="button" data-today-record-filter="'+type+'" aria-pressed="'+(recordView.filter===type)+'">'+icon(symbol)+'<span>'+type+'</span></button>').join('')+'</nav><div class="today-record-list">'+rows.slice(recordView.page*5,recordView.page*5+5).map(item=>{
   const rich = noteRichBody(item.body,item.format,item.type!=='구절 메모');
   return '<article class="today-record-entry" data-record-category="'+item.category+'"'+(calendar?' data-calendar-record="'+esc(item.searchKey)+'"':'')+'><button type="button" class="today-record-item" '+item.attributes+'>'+
     '<span class="today-record-heading"><strong><span class="today-record-symbol">'+icon(item.symbol)+'</span><span>'+esc(item.title)+'</span></strong>'+
     '<span class="today-record-label" data-record-category="'+item.category+'" data-record-type="'+item.type+'">'+
     (item.appearance?'<i class="today-marker-swatch" style="--record-marker:'+item.appearance.color+'"></i>':'')+item.type+'</span></span>'+icon('right')+'</button>'+
     '<div class="today-record-body'+(item.type==='구절 메모'?' today-record-memo':'')+'">'+(rich||todayRecordContent(item))+'</div>'+item.extra+
     '<footer class="today-record-actions">'+calendarItemActions(item.editAttributes,item.deleteAttributes)+'</footer></article>';}).join('')+'</div>'+chapterChecks+(pages>1?'<footer class="today-record-pages"><button type="button" data-today-record-page="'+(recordView.page-1)+'" aria-label="이전 기록" '+(!recordView.page?'disabled':'')+'>'+icon('left')+'</button><span>'+(recordView.page+1)+' / '+pages+'</span><button type="button" data-today-record-page="'+(recordView.page+1)+'" aria-label="다음 기록" '+(recordView.page===pages-1?'disabled':'')+'>'+icon('right')+'</button></footer>':'')+'</div>':'<p class="today-records-empty">'+(calendar?'이날 남긴 기록이 없어요.':'오늘 남긴 기록이 없어요.')+'</p>')+'</section>';
}
function todayScreen() {
  const today = dateKey(), reader = state.reader;
  const saved = state.dailyVerses[today];
  const selectedRef = saved && reader.edition?reader.edition+saved.ref.slice(saved.ref.indexOf('/')):undefined;
  const selectedText = selectedRef?verseText(selectedRef):'';
  const {ref:key,body:quote,label} = selectedText.trim()?
    {ref:selectedRef,body:selectedText,label:editionLabel(reader.edition)}:saved ?? {};
  const hasPassage = Boolean(key && verseText(key));
  const quoteLanguage = key && (localLanguages[readRef(key).edition] ?? (/^[^\p{L}]*[\u05d0-\u05ea]/u.test(quote) ? 'he' : 'ko'));
  const quoteAttributes = quoteLanguage ? ' lang="'+quoteLanguage+'"'+(quoteLanguage==='he'?' dir="rtl"':'') : '';
  const heroLink = hasPassage?'오늘의 말씀 본문으로 이동':'성경 번역본 추가';
  const heroAction = hasPassage?'data-visit="'+key+'"':'data-nav="settings" data-import-link';
  return '<header class="today-heading"><time class="date-tag" datetime="'+today+'">'+icon('calendar')+longDate(today)+'</time><h1><span class="manna-title-text">TODAY&#39;S</span></h1></header>'+
    '<section class="hero today-verse-card tappable-card" aria-labelledby="today-verse-heading">'+cardHit(heroLink,heroAction)+
    '<h2 id="today-verse-heading"><span class="today-verse-icon">'+icon('sun')+'</span>오늘의 말씀</h2>'+
    (key?'<div class="today-quote"><div><blockquote'+quoteAttributes+'>'+esc(quote)+
      '</blockquote><p class="ref"><strong>'+esc(reference(key))+'</strong><span>'+esc(label)+'</span></p></div></div>':
      '<p class="today-verse-empty">'+(reader.edition?'이 번역본에는 오늘의 말씀 후보에 해당하는 구절이 없어요.':'사용할 성경 번역본 파일을 추가해 주세요.')+'</p>')+
    '</section>'+
    torahCalendarCard(today,'오늘의 토라포션')+todaySummary(today,state.journal[today])+todayPlanCard(today)+todayRecords(today);
}
function options(items,active) {
  return items.map(([value,label]) => '<option value="'+esc(value)+'" '+(String(value)===String(active)?'selected':'')+'>'+esc(label)+'</option>').join('');
}
function readerPickerField(label,value,action,description) {
  return '<div class="field">'+(label?'<span>'+label+'</span>':'')+'<button type="button" class="reader-picker-trigger" data-action="'+action+'" '+
    'aria-haspopup="dialog" aria-label="'+description+' · '+esc(value)+'">'+
    '<span>'+esc(value)+'</span>'+(description==='번역본 선택'?icon('scripture'):description==='성경책 선택'?icon('book'):action==='jump-chapter'?icon('calendar'):'')+'</button></div>';
}
function bookPickerField(book,label = '성경') {
  return readerPickerField(label,titles[book],'pick-book','성경책 선택');
}
const expandedVerseMemos=new Set();
let verseMemosByAddress=new Map();
function indexVerseMemos() {
  const index=new Map();
  for(const [ref,mark] of Object.entries(state.marks)){
    const memos=verseMemoEntries(mark);
    if(!memos.length)continue;
    const address=verseAddress(ref);
    if(!index.has(address))index.set(address,[]);
    index.get(address).push(...memos.map(memo=>({ref,memo})));
  }
  return index;
}
function verseMemosFor(key) {
  return verseMemosByAddress.get(verseAddress(key))||[];
}
function memoChapterKey(key) { return key.slice(0,key.lastIndexOf('/')); }
function chapterMemoKeys(edition,book,chapter,verses) {
  return Object.keys(verses||{}).map(verse=>[edition,book,chapter,verse].join('/')).filter(key=>verseMemosFor(key).length);
}
function memoAppearance(value) {
  return isObject(value)&&['fill','solid','dashed'].includes(value.style)&&validColor(value.color)?value:undefined;
}
function chapterMemoToggle(keys) {
  if(!keys?.length)return '';
  const expanded=keys.every(key=>expandedVerseMemos.has(verseAddress(key)));
  return '<button type="button" class="chapter-memo-toggle" data-toggle-chapter-memos="'+esc(memoChapterKey(keys[0]))+
    '" aria-expanded="'+expanded+'" aria-label="'+(expanded?'장 메모 모두 접기':'장 메모 모두 펼치기')+'">'+icon(expanded?'memoCollapse':'memoExpand')+'</button>';
}
function setVerseMemoExpanded(button,open) {
  const key=button.dataset.toggleVerseMemo;
  if(open)expandedVerseMemos.add(verseAddress(key));
  else expandedVerseMemos.delete(verseAddress(key));
  button.setAttribute('aria-expanded',String(open));
  const panel=document.getElementById(button.getAttribute('aria-controls'));
  if(panel)panel.hidden=!open;
}
function refreshChapterMemoToggle(chapter) {
  const toggles=[...main.querySelectorAll('[data-toggle-verse-memo]')].filter(button=>memoChapterKey(button.dataset.toggleVerseMemo)===chapter);
  const open=toggles.length>0&&toggles.every(button=>button.getAttribute('aria-expanded')==='true');
  for(const control of main.querySelectorAll('[data-toggle-chapter-memos]')){
    if(control.dataset.toggleChapterMemos!==chapter)continue;
    control.setAttribute('aria-expanded',String(open));
    control.innerHTML=icon(open?'memoCollapse':'memoExpand');
    control.setAttribute('aria-label',open?'장 메모 모두 접기':'장 메모 모두 펼치기');
  }
  return toggles;
}
function verseMemoEntries(mark) {
  return [...(mark?.note?[mark]:[]),...(mark?.extraMemos||[])];
}
function selectedVerseMemo(key) {
  const id=history.state?.verseMemoId;
  if(id===null)return undefined;
  const mark=state.marks[key];
  return id?mark?.extraMemos?.find(memo=>memo.id===id):mark;
}
function verseNumberClass(number) {
  return Number(number)>=100?' wide-verse-number':'';
}
function inlineVerseMemo(key,verse,num){
  const memos=verseMemosFor(key);
  const illustration=state.verseIllustrations[verseAddress(key)];
  const art=illustration?'<figure class="verse-illustration"><img src="'+esc(illustration.src)+'" alt="구절 삽화" loading="lazy"><button type="button" class="verse-illustration-edit" data-nav="verse-illustration/'+esc(key)+'" aria-label="삽화 수정">'+icon('edit')+'</button></figure>':'';
  if(!memos.length)return verse+art;
  const id='verse-memo-panel-'+encodeURIComponent(key);
  const open=expandedVerseMemos.has(verseAddress(key));
  const appearance=memoAppearance((memos.find(item=>item.ref===key)||memos[0]).memo.noteAppearance);
  const cards=memos.map(({ref,memo})=>{
    const token=esc(memo.id?ref+'|'+memo.id:ref);
    const content=noteRichBody(memo.note,memo.noteFormat,false)||'<p>'+esc(memo.note)+'</p>';
    return '<section class="verse-memo-preview" data-memo-page="'+token+'">'+content+
      '<footer class="verse-memo-actions"><button type="button" class="text-action" aria-label="메모 수정" data-edit-verse-note="'+token+'" data-record-icon title="수정">'+icon('edit')+'</button>'+
      '<button type="button" class="text-action destructive" data-delete-note="'+token+'" aria-label="메모 삭제" data-record-icon title="삭제">'+icon('trash')+'</button></footer></section>';
  }).join('');
  return '<div class="verse-memo-flag'+verseNumberClass(num)+'"'+(appearance?' data-memo-style="'+appearance.style+'" style="--memo-color:'+esc(appearance.color)+'"':'')+
    '><div class="verse-memo-line">'+verse+
    '<button type="button" class="verse-memo-toggle" data-toggle-verse-memo="'+esc(key)+'" aria-label="'+num+'절 메모 '+memos.length+'개 펼치기 또는 접기" aria-expanded="'+open+'" aria-controls="'+id+'">'+icon('memoVerse')+'</button></div>'+
    '<section class="verse-memo-group" id="'+id+'" '+(open?'':'hidden')+'><header>'+icon('comment')+
    ' <span>메모'+(memos.length>1?' '+memos.length+'개':'')+'</span></header>'+cards+'</section>'+art+'</div>';
}
main.addEventListener('click',event=>{
  const card=event.target.closest('[data-memo-page]');
  if(card&&!event.target.closest('button,a,input,iframe')&&!window.getSelection()?.toString())showVerseNote(card.dataset.memoPage);
});
function verseButton(edition,book,chapter,num,content,marker,secondary = false) {
  if (!content) return '<span class="missing-verse">'+(secondary?esc(editionLabel(edition)):num+'절')+' · 이 역본에 본문 없음</span>';
  const key = [edition,book,chapter,num].join('/');
  const mark = state.marks[key];
  const verse = '<button id="'+(secondary?'compare-v-'+edition+'-':'v-')+num+'" class="verse'+(secondary?' verse-support':'')+verseNumberClass(num)+'" data-verse="'+key+'"'+
    (!secondary && !state.comparison.length?' data-reading-verse="'+num+'"':'')+' lang="'+(localLanguages[edition] ?? 'ko')+'" aria-pressed="'+chosen.has(key)+'">'+
    '<span class="number" '+(secondary?'aria-hidden="true" style="visibility:hidden"':'')+'>'+num+'</span><span class="verse-content">'+(secondary?'<span class="comparison-edition">'+esc(editionLabel(edition))+'</span><span class="comparison-text">'+markedText(content,marker)+'</span>':markedText(content,marker))+'</span></button>';
  return inlineVerseMemo(key,verse,num);
}
const splitButton=document.querySelector('[data-reader-split]');
const splitReader=document.querySelector('.split-reader');
const splitWorkspace=splitReader.parentElement;
const splitViews=new Set();
const splitAddresses=new Map();
let leftSplitStudy;
let splitStudyOrigin;
splitButton.addEventListener('click',()=>{
  if(['commentary','original'].includes(view)){
    const mode=view,source=studySource(mode),loc=currentReadingPosition(true)||studySelection[mode].location;
    if(!loc)return;
    const {book,chapter,verse=1}=loc;
    const edition=[state.reader.edition,...Object.keys(editions)].find(id=>data[id]?.[book]?.[chapter]);
    if(!edition)return notify('이 장을 읽을 성경 번역본을 먼저 추가해 주세요.');
    if(!source&&mode==='commentary')return notify('주석 자료를 먼저 추가해 주세요.');
    leftSplitStudy=undefined;
    splitStudyOrigin=mode;
    splitViews.add('bible');
    splitAddresses.set('bible',{edition:source?.id||torahOriginalSource,book,chapter});
    navigate('bible');
    // Align independently within both panes, not the document.
    cancelVerseArrival();
    const address=[book,chapter,verse].join('/');
    const align=()=>{
      if(view!=='bible'||!splitViews.has('bible'))return;
      for(const pane of main.querySelectorAll('.reading-split-columns > .bible-passage,.reading-split-columns .split-reader-scroll')){
        moveSplitPane(pane,splitVerseRows(pane).find(row=>splitVerseAddress(row)===address));
      }
      window.scrollTo({top:0,behavior:'instant'});
      lastBibleScrollTop=document.scrollingElement.scrollTop;
    };
    align();
    return;
  }
  if(view==='bible'&&splitViews.has('bible')&&splitStudyOrigin){
    const mode=splitStudyOrigin;splitStudyOrigin=undefined;
    navigate(mode);
    splitViews.delete('bible');
    return;
  }
  const opening=!splitViews.has(view);
  if(opening)splitViews.add(view);
  else splitViews.delete(view);
  const startAtTop=opening&&view==='bible';
  if(startAtTop){
    jumpTo=undefined;
    returnScrollToken++;
  }
  render();
  if(!startAtTop)return;
  const columns=main.querySelector('.bible-split-columns');
  if(!columns)return;
  const reset=()=>{
    if(!columns.isConnected)return;
    columns.querySelector(':scope > .bible-passage').scrollTop=0;
    const right=columns.querySelector('.split-reader-scroll');
    if(right)right.scrollTop=0;
    window.scrollTo({top:0,behavior:'instant'});
    lastBibleScrollTop=document.scrollingElement.scrollTop;
  };
  reset();
  requestAnimationFrame(reset);
});
const splitPickerLabels={edition:'자료 선택',book:'성경책 선택',chapter:'장 선택',translation:'번역본 선택',commentary:'주석 선택',original:'원전분해 선택'};
function splitSourceGroups() {
  return [
    ['translation','역본',Object.keys(editions).map(id=>[id,editionLabel(id)])],
    ['commentary','주석',Object.values(commentaries).map(({id,label})=>[id,label])],
    ['original','원전분해',Object.values(originals).map(({id,label})=>[id,id===bundledOriginalId?'원전분해':label])]
  ];
}
function splitSource(id) {
  return data[id]||commentaries[id]?.verses||originals[id]?.verses||{};
}
function splitChapters(id) {
  const source=splitSource(id);
  return books.flatMap(([book])=>Object.keys(source[book]||{}).map(chapter=>book+'/'+chapter));
}
const torahOriginalSource='torah-original';
function torahSplitSources(edition) {
  const active=edition===torahOriginalSource||originals[edition]?'original':commentaries[edition]?'commentary':'translation';
  return '<div class="torah-split-sources" role="group" aria-label="오른쪽 자료 선택">'+[
    ['translation','scripture','번역본 선택'],
    ['commentary','studyComment','주석 선택'],
    ['original','studyAnalysis','원전분해']
  ].map(([field,symbol,label])=>'<button type="button" class="btn" '+
    (field==='original'?'data-torah-split-original':'data-split-field="'+field+'" aria-haspopup="dialog"')+
    ' aria-pressed="'+(field===active)+'" aria-label="'+label+'" title="'+label+'">'+icon(symbol)+'</button>').join('')+'</div>';
}
function showSplitPicker(field,left=false) {
  const address=left?(leftSplitStudy||state.reader):splitAddresses.get(view);
  if(!address||!Object.hasOwn(splitPickerLabels,field))return;
  if(left&&!leftSplitStudy&&field!=='edition')return field==='book'?showBookPicker():showChapterJump();
  const source=splitSource(address.edition);
  const attribute='data-split-option';
  const groups=splitSourceGroups();
  const group=groups.find(([id])=>id===field);
  const groupOptions=items=>items.length?pickerOptions(items,address.edition,attribute):'<p class="muted">가져온 자료가 없어요.</p>';
  const body=field==='edition'?groups.map(([,label,items])=>'<section class="split-source-group"><h3>'+label+'</h3>'+groupOptions(items)+'</section>').join(''):
    group?groupOptions(group[2]):
    field==='book'?bookPickerSections(books.filter(([id])=>source[id]),address.book,attribute):
    pickerOptions(Object.keys(source[address.book]||{}).map(chapter=>[chapter,chapterNumberLabel(address.book,chapter)]),String(address.chapter),attribute);
  dialog(field==='chapter'?chapterUnit(address.book)+' 선택':splitPickerLabels[field],body,'split-reading-picker');
  const form=modal.querySelector('form');
  form.dataset.splitPicker=field;
  form.dataset.splitSide=left?'left':'right';
}
function selectSplitOption(value,restoreFocus) {
  const form=modal.querySelector('form[name=split-reading-picker]');
  const field=form?.dataset.splitPicker;
  const left=form?.dataset.splitSide==='left';
  const address=left?{...(leftSplitStudy||state.reader)}:splitAddresses.get(view);
  if(!field||!address)return;
  if(view==='torah'){
    if(!splitSourceGroups().find(([id])=>id===field)?.[2].some(([id])=>id===value))return;
    address.edition=value;
  }else if(field==='edition'){
    if(!Object.keys(splitSource(value)).length)return;
    if(left&&Object.hasOwn(editions,value)){
      const {book,chapter}=state.reader;
      if(!splitSource(value)[book]?.[chapter])return notify('이 번역본에 '+chapterLabel(book+'/'+chapter)+' 본문이 없어요.');
      leftSplitStudy=undefined;
      if(value===state.reader.edition){modal.close();render();}
      else chooseEdition(value);
      return;
    }
    address.edition=value;
  }else return;
  modal.close();
  if(left){
    leftSplitStudy=address;
    render();
    main.querySelector('[data-split-left][data-split-field="'+field+'"]')?.focus({preventScroll:true});
  }else renderSplitReader(field,restoreFocus);
}
function showSplitLocation(book=state.reader.book,stage='chapter',page) {
  const {edition,book:currentBook,chapter}=state.reader;
  const source=splitSource(edition);
  const booksStage=stage==='book';
  const tabs='<div class="split-location-tabs" role="group" aria-label="이동할 위치">'+
    '<button type="button" data-split-location-stage="book" aria-pressed="'+booksStage+'">'+icon('book')+'성경</button>'+
    '<button type="button" data-split-location-stage="chapter" aria-pressed="'+!booksStage+'">'+icon('calendar')+esc(titles[book])+' · '+chapterUnit(book)+'</button></div>';
  let content;
  if(booksStage){
    content=bookPickerSections(books.filter(([id])=>source[id]),book,'data-split-location-book');
  }else{
    const numbers=Object.keys(source[book]||{}).map(Number).sort((a,b)=>a-b);
    const pageSize=24;
    const pages=Math.max(1,Math.ceil(numbers.length/pageSize));
    const selected=book===currentBook?chapter:0;
    const current=Math.max(0,Math.min(pages-1,page??Math.floor(numbers.indexOf(selected)/pageSize)));
    content='<div class="chapter-choice-grid">'+numbers.slice(current*pageSize,(current+1)*pageSize).map(number=>
      '<button type="button" class="chapter-choice" data-split-location-chapter="'+number+'" aria-pressed="'+(number===selected)+'">'+chapterNumberLabel(book,number)+'</button>').join('')+'</div>'+
      (pages>1?'<div class="row split-location-pages"><button type="button" class="btn" data-split-location-page="'+(current-1)+'" aria-label="이전 '+chapterUnit(book)+' 목록" '+(current===0?'disabled':'')+'>'+icon('left')+'</button>'+
      '<span>'+(current+1)+' / '+pages+'</span><button type="button" class="btn" data-split-location-page="'+(current+1)+'" aria-label="다음 '+chapterUnit(book)+' 목록" '+(current===pages-1?'disabled':'')+'>'+icon('right')+'</button></div>':'');
  }
  dialog('성경·'+chapterUnit(book)+' 선택',tabs+content,'split-location-picker');
  const form=modal.querySelector('form');
  form.dataset.splitBook=book;
  modal.scrollTop=0;
  form.querySelector('[aria-current="true"],.chapter-choice[aria-pressed="true"],[aria-pressed="true"]')?.focus({preventScroll:true});
}
function applySplitLocation(book,chapter) {
  const {edition}=state.reader;
  if(!splitSource(edition)[book]?.[chapter])return;
  modal.close();
  setReader([edition,book,chapter,1].join('/'));
  render();
  main.querySelector('[data-split-location]')?.focus({preventScroll:true});
}
let splitVerseCursor;
function splitVerseRows(pane) {
  return [...pane.querySelectorAll('[data-reading-verse],[data-split-verse],[data-verse].verse,[data-torah-verse]')];
}
function splitVerseAddress(row) {
  const ref=row.dataset.torahVerse||row.dataset.verse;
  return row.dataset.splitVerse||row.dataset.studyAddress||(ref?verseAddress(ref):'');
}
function splitVerseTop(pane) {
  return pane.getBoundingClientRect().top+pane.clientTop;
}
function moveSplitPane(pane,row) {
  pane.querySelector('.split-verse-current')?.classList.remove('split-verse-current');
  if(!row)return;
  const targetTop=pane.scrollTop+row.getBoundingClientRect().top-splitVerseTop(pane);
  pane.querySelector(':scope > .split-verse-scroll-room')?.remove();
  if(state.alignVerseAtTop===true&&targetTop>pane.scrollHeight-pane.clientHeight){
    const room=document.createElement('span');
    room.className='split-verse-scroll-room';
    room.setAttribute('aria-hidden','true');
    room.style.insetBlockStart=Math.ceil(targetTop+pane.clientHeight-1)+'px';
    pane.append(room);
  }
  pane.scrollTop=targetTop;
  row.classList.add('split-verse-current');
}
function stepSplitVerse(direction) {
  const leftPane='.reading-split-columns > .bible-passage';
  const rightPane='.reading-split-columns .split-reader-scroll';
  let left=main.querySelector(leftPane);
  let right=main.querySelector(rightPane);
  if(!left||!right)return;
  const rows=splitVerseRows(left);
  if(!rows.length)return;
  const cursor=splitVerseCursor;
  const top=splitVerseTop(left);
  const current=cursor&&cursor.pane===left&&Math.abs(cursor.scrollTop-left.scrollTop)<1?rows.indexOf(cursor.row):
    rows.findIndex(row=>row.getBoundingClientRect().bottom>top+2);
  const nextIndex=(current<0?rows.length-1:current)+direction;
  let target=rows[view==='bible'?nextIndex:Math.max(0,Math.min(rows.length-1,nextIndex))];
  if(!target){
    const {edition,book,chapter}=state.reader;
    const next=adjacentChapter(book,chapter,direction);
    if(!next)return;
    const bibleVerses=data[edition]?.[next.book]?.[next.chapter];
    const leftEdition=leftSplitStudy?.edition;
    const leftSource=originals[leftEdition]||commentaries[leftEdition];
    const verses=leftSource
      ? studyChapterVerses(originals[leftEdition]?'original':'commentary',next.book,next.chapter,leftSource)
      : bibleVerses;
    const verse=chapterEdgeVerse(verses,direction);
    if(!bibleVerses||!verse)return notify('이 자료에 '+chapterLabel(next.book+'/'+next.chapter)+' 내용이 없어요.');
    const address=[next.book,next.chapter,verse].join('/');
    setReader(edition+'/'+address);
    render();
    left=main.querySelector(leftPane);
    right=main.querySelector(rightPane);
    if(!left||!right)return;
    target=splitVerseRows(left).find(row=>splitVerseAddress(row)===address);
    if(!target)return;
    main.querySelector('[data-split-verse-step="'+direction+'"]')?.focus({preventScroll:true});
  }
  const address=splitVerseAddress(target), number=address.split('/').at(-1);
  moveSplitPane(left,target);
  splitVerseCursor={pane:left,row:target,scrollTop:left.scrollTop};
  const corresponding=splitVerseRows(right).find(row=>splitVerseAddress(row)===address);
  moveSplitPane(right,corresponding);
  const position=main.querySelector('.split-verse-position');
  if(position){position.textContent=number+'절';position.hidden=false;}
  if(!corresponding)notify('오른쪽 자료에 '+number+'절이 없어요.');
}
function splitVerseButtons() {
  return '<div class="split-verse-controls" role="group" aria-label="양쪽 절 이동">'+
    '<button type="button" class="btn" data-split-verse-step="-1" aria-label="양쪽 이전 절" title="양쪽 이전 절">'+icon('triangleLeft')+'</button>'+
    '<button type="button" class="btn" data-split-verse-step="1" aria-label="양쪽 다음 절" title="양쪽 다음 절">'+icon('triangleRight')+'</button></div>';
}
function bibleSplitBar(left,right) {
  const pick=(address,isLeft)=>{
    const text=commentaries[address.edition]?.label||originals[address.edition]?.label||editionLabel(address.edition);
    const side=isLeft?'왼쪽':'오른쪽';
    return '<button type="button" class="btn split-edition-button" data-split-field="edition"'+(isLeft?' data-split-left':'')+
      ' aria-haspopup="dialog" aria-label="'+esc(side+' 역본 선택 · '+text)+'"><strong>'+esc(text)+'</strong>'+icon('down')+'</button>';
  };
  const memo=leftSplitStudy?'':chapterMemoToggle(chapterMemoKeys(state.reader.edition,state.reader.book,state.reader.chapter,splitSource(state.reader.edition)[state.reader.book]?.[state.reader.chapter]));
  return '<div class="bible-split-bar" role="group" aria-label="분할 자료 선택과 절 이동">'+
    '<div class="split-context-bar"><button type="button" class="btn split-shared-location" data-split-location aria-haspopup="dialog" aria-label="양쪽 성경·'+chapterUnit(state.reader.book)+' 선택" title="'+
    esc(chapterLabel(state.reader.book+'/'+state.reader.chapter))+'"><strong>'+esc(chapterLabel(state.reader.book+'/'+state.reader.chapter))+'</strong>'+icon('down')+'</button>'+memo+'</div>'+
    pick(left,true)+pick(right,false)+splitVerseButtons()+'<small class="split-verse-position" aria-live="polite" hidden></small></div>';
}
function torahSplitBar(edition) {
  const first=torahDays[selectedTorahDay]?.ranges[0];
  const memoKeys=first?torahAddresses(torahDays[selectedTorahDay]).filter(ref=>ref.startsWith(first[0]+'/'+first[1]+'/'))
    .map(ref=>state.reader.edition+'/'+ref).filter(ref=>verseMemosFor(ref).length):[];
  return '<div class="torah-split-bar"><div class="torah-split-primary">'+torahEditionButton(state.reader.edition)+chapterMemoToggle(memoKeys)+splitVerseButtons()+
    '<small class="split-verse-position" aria-live="polite" hidden></small></div>'+torahSplitSources(edition)+'</div>';
}
function splitStudyPassage(edition,book,chapter,side,allowed) {
  const mode=edition===torahOriginalSource||originals[edition]?'original':commentaries[edition]?'commentary':'';
  const source=edition===torahOriginalSource?studySource('original')?.verses:splitSource(edition);
  return mode?studyPassage(mode,book,chapter,source?.[book]?.[chapter]||{},side,allowed):'';
}
function renderSplitReader(focusField,restoreFocus=true) {
  const available=['bible','torah'].includes(view)&&Boolean(state.reader.edition);
  const open=available&&splitViews.has(view);
  splitButton.hidden=!(available||['commentary','original'].includes(view));
  splitButton.setAttribute('aria-pressed',String(open));
  splitReader.hidden=!open;
  const passage=main.querySelector('.bible-passage:not(.split-passage)');
  let columns=main.querySelector('.reading-split-columns');
  main.classList.toggle('split-reading',open);
  if(open&&passage){
    if(!columns){
      columns=document.createElement('div');
      columns.className='reading-split-columns'+(view==='bible'?' bible-split-columns':'');
      passage.before(columns);
      columns.append(passage,splitReader);
    } else if(splitReader.parentElement!==columns)columns.append(splitReader);
    if(['bible','torah'].includes(view)){
      passage.tabIndex=0;
      passage.setAttribute('aria-label','왼쪽 본문');
    }
  } else {
    if(splitReader.parentElement!==splitWorkspace)main.after(splitReader);
    if(columns&&passage){
      columns.replaceWith(passage);
      passage.removeAttribute('tabindex');
      passage.removeAttribute('aria-label');
    }
  }
  if(!open){main.querySelector('.bible-split-bar,.torah-split-bar')?.remove();return;}
  let splitAddress=splitAddresses.get(view);
  if(!splitAddress||(splitAddress.edition!==torahOriginalSource&&!Object.keys(splitSource(splitAddress.edition)).length)){
    const range=view==='torah'?torahDays[selectedTorahDay]?.ranges[0]:undefined;
    splitAddress=range?{edition:state.reader.edition,book:range[0],chapter:range[1]}:{...state.reader};
    splitAddresses.set(view,splitAddress);
  }
  if(view==='bible'&&columns){
    const {book,chapter}=state.reader;
    const chapterChanged=splitAddress.book!==book||splitAddress.chapter!==chapter;
    Object.assign(splitAddress,{book,chapter});
    if(chapterChanged)focusField||='location';
    main.querySelector('.bible-split-bar')?.remove();
    columns.insertAdjacentHTML('beforebegin',bibleSplitBar(leftSplitStudy||state.reader,splitAddress));
  } else if(view==='torah'&&columns){
    main.querySelector('.torah-split-bar')?.remove();
    columns.insertAdjacentHTML('beforebegin',torahSplitBar(splitAddress.edition));
  }
  const previousScroll=focusField?0:(splitReader.firstElementChild?.scrollTop||0);
  const {edition,book,chapter}=splitAddress;
  const source=splitSource(edition);
  const verseRow=(book,chapter,number,body)=>'<div class="verse'+verseNumberClass(number)+'" data-split-verse="'+esc([book,chapter,number].join('/'))+
    '" lang="'+(localLanguages[edition]||'ko')+'"><span class="number">'+esc(number)+'</span><span class="verse-content">'+markedText(body)+'</span></div>';
  let content;
  if(view==='torah'){
    const chapters=new Map();
    const portion=torahDays[selectedTorahDay];
    for(const ref of portion?torahAddresses(portion):[]){
      const [book,chapter,number]=ref.split('/');
      const key=book+'/'+chapter;
      if(!chapters.has(key))chapters.set(key,[]);
      chapters.get(key).push(number);
    }
    content=[...chapters].map(([key,numbers],index)=>{
      const [book,chapter]=key.split('/');
      const rows=splitStudyPassage(edition,book,chapter,'right',new Set(numbers))||numbers.map(number=>
        verseRow(book,chapter,number,source[book]?.[chapter]?.[number]||'현재 번역본에 이 구절이 없어요.')).join('');
      return (index?'<h3>'+esc(chapterLabel(book+'/'+chapter))+'</h3>':'')+rows;
    }).join('');
  }else{
    content=splitStudyPassage(edition,book,chapter,'right')||Object.entries(source[book]?.[chapter]||{}).map(([number,body])=>
      bibleSectionHeading(edition,[book,chapter,number].join('/'))+verseRow(book,chapter,number,body)).join('');
  }
  splitReader.innerHTML='<div class="split-reader-scroll" tabindex="0" role="region" aria-label="오른쪽 본문">'+
    '<article class="reading bible-passage split-passage">'+
    (content||'<p class="muted">선택한 범위의 자료가 없어요.</p>')+'</article></div>';
  if(bibleTextScale!==1)applyBibleTextScale(splitReader.querySelector('.bible-passage'));
  const pane=splitReader.firstElementChild;
  pane.scrollTop=previousScroll;
  const cursor=splitVerseCursor;
  if(cursor?.pane===passage&&cursor.row.isConnected&&Math.abs(cursor.scrollTop-passage.scrollTop)<1){
    const address=splitVerseAddress(cursor.row);
    moveSplitPane(pane,splitVerseRows(pane).find(row=>splitVerseAddress(row)===address));
    const position=main.querySelector('.split-verse-position');
    position.textContent=address.split('/').at(-1)+'절';
    position.hidden=false;
  }
  if(focusField&&restoreFocus)main.querySelector('[data-split-field="'+focusField+'"]:not([data-split-left])')?.focus({preventScroll:true});
}
// Editorial headings for the example passages when the imported file has no headings there.
const sampleBibleHeadings={
  '1SA/3/1':'여호와께서 사무엘을 부르시다',
  '1SA/3/10':'사무엘이 하나님의 말씀을 듣다',
  '1SA/3/19':'사무엘이 선지자로 세워지다',
  'RUT/4/1':'보아스가 성문에서 기업 무를 일을 의논하다',
  'RUT/4/13':'룻이 오벳을 낳다',
  'RUT/4/18':'베레스에서 다윗까지의 계보'
};
function bibleSectionHeading(edition,address){
  const attached=editionName(editionLabel(edition)).startsWith('개역개정')?koreanRevisedHeadings[address]:'';
  const stored=localBibleHeadings[edition]?.[address];
  const title=Array.isArray(stored)?stored.filter(value=>typeof value==='string').join(' · '):'';
  const fallback=localLanguages[edition]==='ko'?sampleBibleHeadings[address]:'';
  const heading=attached||title||fallback;
  return heading?'<h3 class="bible-section-heading">'+esc(heading)+'</h3>':'';
}
function readingModeMenu() {
    const modes=[['bible','본문','scripture'],['commentary','주석','studyComment'],['original','원전','studyAnalysis']];
    const active=modes.find(([route])=>route===view);
    return '<details class="reading-mode-menu"><summary aria-label="성경 본문, 주석, 원전분해 전환">'+icon(active?.[2]||'scripture')+'</summary><nav class="reading-mode-options" aria-label="성경 보기 방식">'+modes.map(([route,label,symbol])=>'<button type="button" data-nav="'+route+'" aria-current="'+(route===view?'page':'false')+'">'+icon(symbol)+(route==='bible'?'성경 본문':route==='original'?'원전분해':label)+'</button>').join('')+'</nav></details>';
}
function comparisonButton(active,action='compare') {
  return '<button type="button" class="btn compare-toggle" data-action="'+action+'" aria-label="역본 대조" title="역본 대조" aria-haspopup="dialog" aria-pressed="'+
    Boolean(active.length)+'" '+(Object.keys(editions).length<2?'disabled':'')+'>'+icon('compare')+'</button>';
}
function readerScreen() {
  const {edition,book,chapter} = state.reader;
  if (!edition) return '<section class="card stack spaced"><p>사용할 성경 번역본 파일을 추가해 주세요.</p><button class="btn primary record-create-button" data-nav="settings" data-import-link>'+recordCreateGlyph()+'<span>성경 번역본 추가</span></button></section>';
  const chapters = data[edition]?.[book] ?? {};
  const verses = chapters[chapter] ?? {};
  const split=splitViews.has('bible');
  const comparison = split?[]:state.comparison;
  const otherVerses = comparison.map(id=>data[id]?.[book]?.[chapter] ?? {});
  const numbers = [...new Set([...Object.keys(verses),...otherVerses.flatMap(Object.keys)])].sort((a,b)=>a-b);
  const markers = indexVerseMarkers();
  const rows = numbers.map(num => {
    const marker = markers.get([book,chapter,num].join('/'))?.mark;
    const first = verseButton(edition,book,chapter,num,verses[num],marker);
    const heading=verses[num]?bibleSectionHeading(edition,[book,chapter,num].join('/')):'';
    if (!comparison.length) return heading+first;
    const alternatives = comparison.map((id,index)=>verseButton(id,book,chapter,num,otherVerses[index][num],undefined,true));
    return heading+'<div class="verse-pair'+verseNumberClass(num)+'" data-reading-verse="'+num+'">'+first+'<div class="comparison-stack" role="group" aria-label="'+num+'절 대조 번역본">'+alternatives.join('')+'</div></div>';
  }).join('');
  const available = availableChapters(edition);
  const index = available.indexOf(book+'/'+chapter);
  const atStart = index<=0;
  const atEnd = index>=available.length-1;
  return '<div class="reader-controls">'+readerPickerField('',editionLabel(edition),'pick-edition','번역본 선택')+
      comparisonButton(comparison)+
      bookPickerField(book,'')+readerPickerField('',chapterNumberLabel(book,chapter),'jump-chapter',chapterUnit(book)+'·절 이동')+'</div>'+
    (split&&leftSplitStudy?'<article class="reading bible-passage split-study-left">'+
      splitStudyPassage(leftSplitStudy.edition,book,chapter,'left')+'</article>':
    '<article class="reading bible-passage'+(comparison.length?' comparing':'')+'">'+(split?'':'<header class="passage-heading passage-navigation">'+
    '<button class="btn chapter-arrow" data-step="-1" aria-label="위쪽 이전 '+chapterUnit(book)+'" '+(atStart?'disabled':'')+'>'+icon('left')+'</button>'+
    '<div class="passage-title"><strong>'+chapterLabel(book+'/'+chapter)+'</strong></div>'+
    '<div class="chapter-navigation-end">'+chapterMemoToggle(chapterMemoKeys(edition,book,chapter,verses))+
    '<button class="btn chapter-arrow" data-step="1" aria-label="위쪽 다음 '+chapterUnit(book)+'" '+(atEnd?'disabled':'')+'>'+icon('right')+'</button></div></header>')+
    (rows || '<p>본문을 불러올 수 없어요. 연결을 확인한 뒤 다시 열어주세요.</p>')+'</article>')+verseActions()+
    (rows?chapterCheckControl(book,chapter):'')+
    '<div class="row"><button class="btn" data-step="-1" '+(atStart?'disabled':'')+'>← 이전 '+chapterUnit(book)+'</button><button class="btn" data-step="1" '+(atEnd?'disabled':'')+'>다음 '+chapterUnit(book)+' →</button></div>';
}
function initialReader(edition) {
  const [book,chapter] = (availableChapters(edition)[0] ?? 'JHN/1').split('/');
  return {edition,book,chapter:Number(chapter)};
}
function availableChapters(edition) {
  return books.flatMap(([book])=>Object.keys(data[edition]?.[book] ?? {}).map(chapter=>book+'/'+chapter));
}
const searchAliases = '창 출 레 민 신 수 삿 룻 삼상 삼하 왕상 왕하 대상 대하 스 느 에 욥 시 잠 전 아 사 렘 애 겔 단 호 욜 암 옵 욘 미 나 합 습 학 슥 말 마 막 눅 요 행 롬 고전 고후 갈 엡 빌 골 살전 살후 딤전 딤후 딛 몬 히 약 벧전 벧후 요일 요이 요삼 유 계'.split(' ');
const searchBooks = Object.fromEntries(books.flatMap(([code,title],index)=>[[title,code],[searchAliases[index],code],[code.toLowerCase(),code]]));
const searchText = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function parseChapterVerse(query) {
  const match = query.match(/^(\d+)(?:(?:\s*:\s*|\s+|\s*[장편]\s*:?\s*)(\d+)\s*절?|\s*[장편])?$/);
  if (!match) return;
  return {chapter:Number(match[1]),verse:match[2]===undefined?undefined:Number(match[2])};
}
function parseBibleReference(query) {
  const normalized = query.normalize('NFKC').trim();
  const bookName = normalized.toLowerCase();
  if (Object.hasOwn(searchBooks,bookName)) return {book:searchBooks[bookName]};
  const position = parseChapterVerse(normalized);
  if (position) return position;
  const match = normalized.match(/^(.+?)\s*(\d.*)$/);
  const alias = match?.[1].trim().toLowerCase();
  if (!Object.hasOwn(searchBooks,alias)) return;
  const namedPosition = parseChapterVerse(match[2]);
  if (namedPosition) return {...namedPosition,book:searchBooks[alias]};
}
function searchBible(edition,query) {
  const source = data[edition] ?? {};
  const position = parseBibleReference(query);
  let bookStart;
  if (position) {
    const {book = state.reader.book} = position;
    const chapters = source[book] ?? {};
    const chapter = position.chapter ?? Object.keys(chapters).find(number=>Object.values(chapters[number]).some(Boolean));
    const verses = chapters[chapter] ?? {};
    const verse = position.verse ?? (verses[1]?1:Object.keys(verses).find(number=>verses[number]));
    const key = verses[verse]?[edition,book,chapter,verse].join('/'):undefined;
    const fullBookName = position.chapter===undefined && position.book && titles[position.book]===query.normalize('NFKC').trim();
    if (!fullBookName) return {keys:key?[key]:[],reference:true};
    bookStart = key;
  }
  const needle = searchText(query), keys = [];
  if (needle) for (const [book] of books) {
    if (bibleSearchScope!=='all' && bibleSearchScope!==book && bibleSearchScope!==testamentByBook[book]) continue;
    for (const [chapter,verses] of Object.entries(source[book] ?? {})) {
      for (const [verse,body] of Object.entries(verses)) {
        if (!searchText(body).includes(needle)) continue;
        keys.push([edition,book,chapter,verse].join('/'));
      }
    }
  }
  return {keys,bookStart};
}
const originalSearchText = text => searchText(text.normalize('NFKD').replace(/\p{M}/gu,'')).replace(/ς/g,'σ');
function originalSearchCode(text) {
  const code = text.trim().match(/^W?([HG])\s*0*(\d{1,5})([A-Z]?)$/i);
  return code?(code[1]+Number(code[2])+code[3]).toUpperCase():'';
}
function searchOriginal(query) {
  const excerpts = new Map();
  const keys = [];
  const add = (book,chapter,verse,excerpt) => {
    const key = ['original',book,chapter,verse].join('/');
    keys.push(key);
    excerpts.set(key,excerpt);
  };
  const position = parseBibleReference(query);
  if (position) {
    const book = position.book ?? studySelection.original.location?.book ?? state.reader.book;
    const chapters = studyBookChapters('original',book) ?? {};
    const chapter = position.chapter ?? Object.keys(chapters)[0];
    const verses = studyChapterVerses('original',book,chapter);
    const verse = position.verse ?? Object.keys(verses).find(number=>Number(number)>0 && verses[number]);
    if (verse>0 && verse<=500 && verses[verse]) {
      const original = originalPassageSource(book,chapter).chapters?.[chapter]?.[verse];
      const words = originalVerseLines(studySource('original')?.verses[book]?.[chapter]?.[verse] ?? '');
      add(book,chapter,verse,original || words.map(word=>word.form ?? word.line).join(' '));
    }
    return {keys,excerpts,reference:true};
  }
  const needle = originalSearchText(query);
  const strong = originalSearchCode(query);
  const analysis = studySource('original')?.verses;
  if (needle) for (const [book] of books) {
    if (bibleSearchScope!=='all' && bibleSearchScope!==book && bibleSearchScope!==testamentByBook[book]) continue;
    const chapters = studyBookChapters('original',book) ?? {};
    for (const chapter of Object.keys(chapters)) {
      const original = originalPassageSource(book,chapter).chapters?.[chapter] ?? {};
      const breakdown = analysis?.[book]?.[chapter] ?? {};
      for (const verse of new Set([...Object.keys(original),...Object.keys(breakdown)].sort((a,b)=>a-b))) {
        if (Number(verse)<=0 || Number(verse)>500) continue;
        const text = original[verse] ?? '';
        if (!strong && originalSearchText(text).includes(needle)) {
          add(book,chapter,verse,text);
          continue;
        }
        const words = originalVerseLines(breakdown[verse] ?? '');
        const forms = words.map(word=>word.form ?? '').join(' ');
        const match = words.find(word=>{
          if (strong) return [...(word.lemma ?? word.line ?? '').matchAll(/(?:<|\b)(W?[HG]\s*\d+[A-Z]?)(?=>|\b)/gi)]
            .some(([,code])=>originalSearchCode(code)===strong);
          return [word.form,word.lemma,word.gloss,word.line].some(field=>field && originalSearchText(field).includes(needle));
        });
        if (match || (!strong && originalSearchText(forms).includes(needle))) {
          add(book,chapter,verse,[match?.form,match?.gloss].filter(Boolean).join(' · ') || text || forms || match?.line || '');
        }
      }
    }
  }
  return {keys,excerpts};
}
function searchCommentary(query) {
  const keys=[], excerpts=new Map();
  const source=studySource('commentary')?.verses ?? {};
  const add=(book,chapter,verse,text)=>{
    const key=['commentary',book,chapter,verse].join('/');
    keys.push(key);
    excerpts.set(key,text.replace(/<br\s*\/?\s*>/gi,' '));
  };
  const position=parseBibleReference(query);
  if (position) {
    const book=position.book ?? studySelection.commentary.location?.book ?? state.reader.book;
    const chapters=source[book] ?? {};
    const chapter=position.chapter ?? Object.keys(chapters)[0];
    const verses=chapters[chapter] ?? {};
    const verse=position.verse ?? Object.keys(verses).find(number=>Number(number)>0 && Number(number)<=500 && verses[number]);
    if (verse>0 && verse<=500 && verses[verse]) add(book,chapter,verse,verses[verse]);
    return {keys,excerpts,reference:true};
  }
  const needle=searchText(query);
  if (!needle) return {keys,excerpts};
  for (const [book] of books) {
    if (bibleSearchScope!=='all' && bibleSearchScope!==book && bibleSearchScope!==testamentByBook[book]) continue;
    for (const [chapter,verses] of Object.entries(source[book] ?? {})) {
      for (const [verse,text] of Object.entries(verses)) {
        if (Number(verse)>0 && Number(verse)<=500 && text && searchText(text.replace(/<br\s*\/?\s*>/gi,' ')).includes(needle)) {
          add(book,chapter,verse,text);
        }
      }
    }
  }
  return {keys,excerpts};
}
function readerSearchName(screen) {
  return screen==='records'?'기록 검색':screen==='original'?'원문 검색':screen==='commentary'?'주석 검색':'성경 검색';
}
function pageSearchType(currentView) {
  if(currentView==='torah-notes')return 'torah';
  if (currentView === 'journals') return 'journal';
  if (currentView === 'prayers') return 'prayer';
  if (currentView === 'thoughts') return 'thought';
  if (currentView === 'newyear') return 'yearly';
  return 'all';
}
function pageSearchTitle(currentView) {
  if(currentView==='torah-notes')return '토라포션 묵상 검색';
  if (currentView === 'journals') return '묵상 노트 검색';
  if (currentView === 'prayers') return '기도 검색';
  if (currentView === 'thoughts') return '생각 노트 검색';
  if (currentView === 'newyear') return '새해 말씀 검색';
  if (currentView === 'calendar') return '달력 기록 검색';
  return '내 기록 검색';
}
function isPageSearchable(currentView) {
  return ['records', 'journals', 'torah-notes','calendar', 'prayers', 'thoughts', 'newyear'].includes(currentView);
}
let readerSearchOrigin,readerSearchPositionToken=0;
function holdReaderSearchPosition(position,token){if(!readerSearchLock&&position&&activeRoute===position.route&&token===readerSearchPositionToken)window.scrollTo({left:position.x,top:position.y,behavior:'instant'});}
let readerSearchLock;
function lockReaderSearchPage(){
  if(readerSearchLock)return;
  const position={x:scrollX,y:scrollY,route:activeRoute};
  const pinned=[topBar.closest('.top'),main.querySelector(':scope > .reading-toolbar')].filter(Boolean).map(element=>({element,rect:element.getBoundingClientRect(),style:element.getAttribute('style')}));
  readerSearchLock={position,style:document.body.getAttribute('style'),pinned};
  for(const item of pinned){
    const spacer=document.createElement('div');spacer.style.height=item.rect.height+'px';spacer.setAttribute('aria-hidden','true');item.element.before(spacer);item.spacer=spacer;
    Object.assign(item.element.style,{position:'fixed',left:item.rect.left+'px',width:item.rect.width+'px',margin:'0',top:item.rect.top+'px'});
  }
  Object.assign(document.body.style,{position:'fixed',left:-position.x+'px',top:-position.y+'px',width:'100%',overflow:'hidden'});
  layoutReaderSearchViewport();
}
function unlockReaderSearchPage(){
  const lock=readerSearchLock;if(!lock)return;readerSearchLock=undefined;
  if(lock.style===null)document.body.removeAttribute('style');else document.body.setAttribute('style',lock.style);
  for(const item of lock.pinned){if(item.style===null)item.element.removeAttribute('style');else item.element.setAttribute('style',item.style);item.spacer.remove();}
  window.scrollTo({left:lock.position.x,top:lock.position.y,behavior:'instant'});
  layoutReaderSearchViewport();
}
function layoutReaderSearchViewport(){
  const header=topBar.closest('.top'),active=!readerSearchInput.hidden;
  const viewport=window.visualViewport;
  header.style.setProperty('--search-viewport-top',active?(viewport?.offsetTop||0)+'px':'0px');
  if(readerSearchLock){const offset=viewport?.offsetTop||0;document.body.style.top=(offset-readerSearchLock.position.y)+'px';for(const item of readerSearchLock.pinned)item.element.style.top=(item.rect.top+offset)+'px';}
  const height=viewport?.height||innerHeight;
  const headerHeight=header.getBoundingClientRect().height;
  readerSearchPanel.style.maxHeight=active?Math.max(0,Math.min(660,height-headerHeight-12))+'px':'';
}
window.visualViewport?.addEventListener('resize',()=>{if(!readerSearchInput.hidden)requestAnimationFrame(()=>{holdReaderSearchPosition(readerSearchOrigin,readerSearchPositionToken);layoutReaderSearchViewport();});});
window.visualViewport?.addEventListener('scroll',()=>{if(!readerSearchInput.hidden)layoutReaderSearchViewport();});
readerSearchInput.addEventListener('blur',unlockReaderSearchPage);
readerSearchInput.addEventListener('focus',()=>{lockReaderSearchPage();layoutReaderSearchViewport();[60,220,480].forEach(delay=>setTimeout(()=>{if(!readerSearchInput.hidden)layoutReaderSearchViewport();},delay));});
function showReaderSearch() {
  readerSearchOrigin={x:scrollX,y:scrollY,route:activeRoute};const position=readerSearchOrigin,token=++readerSearchPositionToken;
  topBar.classList.add('search-open');
  readerSearchInput.value = '';
  readerSearchInput.hidden = false;
  readerSearchClose.hidden = false;
  readerSearchButton.setAttribute('aria-expanded','true');
  readerSearchButton.setAttribute('aria-label','검색 실행');
  layoutReaderSearchViewport();
  readerSearchInput.focus({preventScroll:true});
  requestAnimationFrame(()=>holdReaderSearchPosition(position,token));setTimeout(()=>holdReaderSearchPosition(position,token),200);
  if (isPageSearchable(view)) {
    personalSearchFilters.type = pageSearchType(view);
    personalSearchFilters.year = 'all';
    personalSearchSubmitted = false;
    renderPersonalSearch();
  }
}
function closeReaderSearch(restoreFocus = false,preservePosition=true) {
  const position=readerSearchOrigin,token=++readerSearchPositionToken;readerSearchOrigin=undefined;
  if(document.activeElement===readerSearchInput)readerSearchInput.blur();
  unlockReaderSearchPage();
  if(preservePosition&&position){requestAnimationFrame(()=>holdReaderSearchPosition(position,token));setTimeout(()=>holdReaderSearchPosition(position,token),120);setTimeout(()=>holdReaderSearchPosition(position,token),320);}
  bibleSearchScope = 'all';
  personalSearchFilters.type = personalSearchFilters.year = 'all';
  personalSearchSubmitted = false;
  if (modal.open && ['search-scope','search-selected','personal-search-filter'].includes(modal.firstElementChild?.name)) modal.close();
  topBar.classList.remove('search-open');
  readerSearchInput.value = '';
  readerSearchInput.hidden = true;
  layoutReaderSearchViewport();
  readerSearchClose.hidden = true;
  clearReaderSearchResults();
  readerSearchButton.setAttribute('aria-expanded','false');
  const searchName = isPageSearchable(view) ? pageSearchTitle(view) : readerSearchName(view);
  readerSearchButton.setAttribute('aria-label',searchName+' 열기');
  if (restoreFocus) readerSearchButton.focus({preventScroll:true});
}
function clearReaderSearchResults() {
  bibleSearchResults = undefined;
  selectedSearchVerses.clear();
  readerSearchPanel.hidden = true;
  readerSearchPanel.innerHTML = '';
}
const searchGraphemes = new Intl.Segmenter(undefined,{granularity:'grapheme'});
function highlightedSearchText(text,needle,normalize=searchText,limit=Infinity) {
  if (!needle) return esc(text.slice(0,limit));
  let normalized='';
  const offsets=[];
  for (const {segment,index} of searchGraphemes.segment(text)) {
    const part=normalize(segment);
    normalized+=part;
    for (let i=0;i<part.length;i++) offsets.push({start:index,end:index+segment.length});
  }
  const matches=[];
  for (let i=normalized.indexOf(needle);i>=0;i=normalized.indexOf(needle,i+needle.length)) {
    const start=offsets[i].start,end=offsets[i+needle.length-1].end;
    const previous=matches.at(-1);
    if (previous && start<previous.end) previous.end=end;
    else matches.push({start,end});
  }
  const first=matches[0];
  const start=first && Number.isFinite(limit)?Math.max(0,first.start-28):0;
  const end=Math.min(text.length,Math.max(start+limit,first?.end ?? 0));
  let result=start?'…':'', cursor=start;
  for (const match of matches) {
    if (match.end>end) break;
    result+=esc(text.slice(cursor,match.start))+'<mark class="search-match">'+esc(text.slice(match.start,match.end))+'</mark>';
    cursor=match.end;
  }
  return result+esc(text.slice(cursor,end))+(end<text.length?'…':'');
}
function searchResultRow(key,canSelect,excerpts,query) {
  const title = esc(reference(key));
  const normalize = key.startsWith('original/')?originalSearchText:searchText;
  const needle = normalize(query);
  const checkbox = canSelect?'<label class="search-result-check"><input type="checkbox" data-search-select="'+key+'" aria-label="'+
    title+' 선택" '+(selectedSearchVerses.has(key)?'checked':'')+'><span class="search-result-box" aria-hidden="true">'+icon('check')+'</span></label>':'';
  return '<div class="search-result-row"><button type="button" class="record-open search-result" data-search-visit="'+key+'">'+
    '<strong>'+highlightedSearchText(reference(key),searchText(query))+'</strong><span'+(excerpts?' dir="auto"':'')+'>'+highlightedSearchText(excerpts?.get(key) ?? verseText(key),needle,normalize,160)+'</span></button>'+checkbox+'</div>';
}
function searchToolbar(title,actions) {
  return '<div class="reader-search-toolbar"><div class="search-panel-heading"><span class="search-panel-symbol">'+
    icon('search')+'</span><h3>'+title+'</h3></div><div class="reader-search-actions">'+actions+'</div></div>';
}
function searchTool(action,label,glyph,attributes = '') {
  return '<button type="button" class="search-tool" data-action="'+action+'" aria-haspopup="dialog" '+attributes+
    '><span class="search-tool-pill">'+icon(glyph)+'<span>'+esc(label)+'</span></span></button>';
}
function readerSearchResults(page = 0,pageSize = bibleSearchPageSize) {
  if (!bibleSearchResults) return '';
  const {keys,bookStart,excerpts,reference:isReference,query=''} = bibleSearchResults;
  const pages = Math.ceil(keys.length/pageSize);
  page = Math.min(page,Math.max(0,pages-1));
  const visible = keys.slice(page*pageSize,(page+1)*pageSize);
  const pager = pages>1 ? '<nav class="reader-search-pages" aria-label="검색 결과 페이지">'+
    '<button type="button" class="search-page-arrow" aria-label="이전 페이지" data-search-page="'+(page-1)+'" data-search-direction="previous" '+(!page?'disabled':'')+'>'+icon('left')+'</button>'+
    '<span class="search-page-number" aria-label="'+(page+1)+'페이지, 전체 '+pages+'페이지">'+(page+1)+' / '+pages+'</span>'+
    '<button type="button" class="search-page-arrow" aria-label="다음 페이지" data-search-page="'+(page+1)+'" data-search-direction="next" '+(page+1>=pages?'disabled':'')+'>'+icon('right')+'</button></nav>' : '';
  const scopeLabel = searchScopeLabels[bibleSearchScope] ?? titles[bibleSearchScope];
  const scope = isReference?'':searchTool('pick-search-scope',scopeLabel,'filter','aria-label="범위 · '+esc(scopeLabel)+'"');
  const selectedCount = selectedSearchVerses.size;
  const collect = !excerpts && !isReference && (keys.length || selectedCount)?searchTool('view-search-selection',
    selectedCount?'모아 보기 ('+selectedCount+')':'모아 보기','copy',selectedCount?'':'disabled'):'';
  const bookLink = bookStart?'<div class="reader-search-book-start"><button type="button" class="search-book-link" data-search-book-start="'+
    bookStart+'"><span class="search-book-symbol">'+icon('book')+'</span><span>'+esc(titles[readRef(bookStart).book])+' 책 열기</span>'+icon('right')+'</button></div>':'';
  return '<section class="reader-search-group">'+searchToolbar('검색 결과',scope+collect)+bookLink+'<div class="reader-search-list">'+
    (visible.map(key=>searchResultRow(key,!excerpts && !isReference,excerpts,query)).join('') ||
      '<p class="muted">'+(bookStart?'본문에 일치하는 구절이 없어요.':'검색 결과가 없어요.')+'</p>')+'</div>'+pager+'</section>';
}
function fitReaderSearchPage() {
  const count = bibleSearchResults?.keys.length ?? 0;
  if (count<2) return 1;
  readerSearchPanel.hidden = false;
  readerSearchPanel.innerHTML = readerSearchResults(0,1);
  const heightOf = selector=>readerSearchPanel.querySelector(selector)?.getBoundingClientRect().height ?? 0;
  const rowHeight = heightOf('.search-result-row');
  if (!rowHeight) return 1;
  const maxHeight = parseFloat(getComputedStyle(readerSearchPanel).maxHeight);
  const panelHeight = Number.isFinite(maxHeight) ? maxHeight : Math.min(window.innerHeight*.76,660);
  const available = panelHeight-heightOf('.reader-search-toolbar')-heightOf('.reader-search-book-start')-2;
  if (count*rowHeight+7<=available) return count;
  return Math.max(1,Math.floor((available-heightOf('.reader-search-pages'))/rowHeight));
}
function submitReaderSearch() {
  const query = readerSearchInput.value.trim();
  const position=parseBibleReference(query);
  if(view!=='commentary'&&position?.chapter&&position?.verse){
    const book=position.book||state.reader.book,chapter=position.chapter,verse=position.verse;
    if(view==='original'&&studyChapterVerses('original',book,chapter)?.[verse]){closeReaderSearch(false,false);studySelection.original.location={book,chapter,verse};render();showVerseArrival('study-v-'+verse);return;}
    const key=[state.reader.edition,book,chapter,verse].join('/');
    if(verseText(key)){closeReaderSearch(false,false);visit(key);return;}
  }
  bibleSearchResults = query?(view==='original'?searchOriginal(query):view==='commentary'?searchCommentary(query):searchBible(state.reader.edition,query)):undefined;
  if (bibleSearchResults) bibleSearchResults.query=query;
  bibleSearchPageSize = fitReaderSearchPage();
  updateReaderSearch();
}
function updateReaderSearch(page = 0) {
  if (readerSearchInput.hidden || readerSearchForm.hidden) return;
  bibleSearchPage = page;
  const results = readerSearchResults(page);
  readerSearchPanel.innerHTML = results;
  readerSearchPanel.hidden = !results;
}
function changeSearchPage(button) {
  const page = Number(button.dataset.searchPage);
  if (!Number.isInteger(page) || page<0) return;
  updateReaderSearch(page);
  const direction = button.dataset.searchDirection;
  (readerSearchPanel.querySelector('[data-search-direction="'+direction+'"]:not(:disabled)') ??
    readerSearchPanel.querySelector('[data-search-page]:not(:disabled)'))?.focus({preventScroll:true});
}
function showSearchScopePicker() {
  const source = data[state.reader.edition];
  const attribute = 'data-search-scope';
  dialog('검색 범위','<div class="search-scope-presets">'+
    pickerOptions(Object.entries(searchScopeLabels),bibleSearchScope,attribute)+'</div>'+
    bookPickerSections(books.filter(([book])=>view==='original'?studyBookChapters('original',book):source?.[book]),bibleSearchScope,attribute),'search-scope');
}
function chooseSearchScope(scope) {
  bibleSearchScope = scope;
  modal.close();
  submitReaderSearch();
  readerSearchPanel.querySelector('[data-action="pick-search-scope"]')?.focus({preventScroll:true});
}
function showSelectedSearchVerses() {
  if (!selectedSearchVerses.size) return;
  showVerseBundle(selectedVerseSnapshots());
}
function selectedVerseSnapshots() {
  return [...selectedSearchVerses].filter(ref=>verseText(ref)).map(ref=>
    ({ref,body:verseText(ref),label:editionLabel(readRef(ref).edition)}));
}
function showVerseBundle(verses,id) {
  const needle=id?'':searchText(bibleSearchResults?.query ?? '');
  const passages = verses.map(({ref,body,label})=>{
    const address=esc(reference(ref));
    const open=verseText(ref)?
      '<button type="button" class="text-action bundle-open-verse" data-search-visit="'+esc(ref)+'" aria-label="'+address+' 본문 보기" title="본문 보기">'+icon('right')+'</button>':'';
    return '<section class="search-selected-verse"><header class="row"><div class="bundle-verse-meta">'+
      '<h3>'+address+'</h3><span>'+esc(label)+'</span></div>'+open+'</header>'+
      '<p>'+highlightedSearchText(body,needle)+'</p></section>';
  }).join('');
  const saveButton=id?'':'<button type="button" class="btn primary" data-action="save-verse-bundle">'+icon('check')+' 저장</button>';
  dialog('구절 모아보기','<div class="bundle-actions"><span class="bundle-count">'+verses.length+'구절</span>'+saveButton+
    '<button type="button" class="btn" data-copy-bundle="'+esc(id ?? 'selection')+'">'+icon('copy')+' 복사</button></div>'+
    '<p class="muted" role="status" data-bundle-status></p><div class="bundle-passages" tabindex="0" role="region" aria-label="구절 목록">'+passages+'</div>',
    id?'saved-verse-bundle':'search-selected');
}
async function saveVerseBundle(button) {
  const verses = selectedVerseSnapshots();
  if (!verses.length) return;
  const bundle = {id:newId(),day:dateKey(),verses};
  const status = modal.querySelector('[data-bundle-status]');
  button.disabled = true;
  state.verseBundles.unshift(bundle);
  if (await save()) {
    status.textContent = '통계실의 구절 모음에 저장했어요.';
  } else {
    state.verseBundles = state.verseBundles.filter(item=>item.id!==bundle.id);
    status.textContent = '저장하지 못했어요. 다시 시도해 주세요.';
    button.disabled = false;
  }
}
async function copyVerseBundle(id) {
  const verses = id==='selection'?selectedVerseSnapshots():state.verseBundles.find(bundle=>bundle.id===id)?.verses;
  if (!verses?.length) return;
  const text = verses.map(({ref,body,label})=>reference(ref)+' · '+label+'\n'+body).join('\n\n');
  const status = modal.querySelector('[data-bundle-status]');
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = '구절 모음을 복사했어요.';
  } catch {
    if (!status.isConnected) return;
    status.textContent = '자동 복사가 되지 않았어요. 아래 본문을 선택해서 복사해 주세요.';
    if (!modal.querySelector('[data-bundle-copy-text]')) {
      status.insertAdjacentHTML('afterend',editorField('복사할 구절','verses',text,'textarea','readonly rows="6" data-bundle-copy-text'));
    }
    const field = modal.querySelector('[data-bundle-copy-text]');
    field.focus();
    field.select();
  }
}
function visitSearchResult(key) {
  readerSearchOrigin=undefined;readerSearchPositionToken++;
  if (modal.open && modal.firstElementChild?.name==='saved-verse-bundle') modal.close();
  closeReaderSearch();
  if (Object.hasOwn(studySelection,view) && key.startsWith(view+'/')) {
    const {book,chapter,verse} = readRef(key);
    studySelection[view].location = {book,chapter,verse};
    render();
    showVerseArrival('study-v-'+verse);
    return;
  }
  visit(key);
}
function showChapterJump() {
  const {book,source,selection} = bookPickerContext();
  const chapter = selection?.location?.chapter ?? state.reader.chapter;
  const chapters = Object.keys(source?.[book] ?? {});
  if (!chapters.length) return notify('이 책에 등록된 자료가 없어요.');
  dialog(esc(titles[book])+' · '+chapterUnit(book)+' 선택','<input type="hidden" name="chapter" value="'+chapter+'"><div class="chapter-choice-grid">'+chapters.sort((a,b)=>Number(a)-Number(b)).map(number=>'<button type="submit" class="chapter-choice" data-pick-chapter="'+number+'" aria-pressed="'+(Number(number)===Number(chapter))+'">'+chapterNumberLabel(book,number)+'</button>').join('')+'</div><p class="muted" data-chapter-error role="status"></p>','chapter-jump');

}
function jumpToChapter(form) {
  const input = form.elements.chapter;
  const {chapter,verse:requestedVerse} = parseChapterVerse(input.value.normalize('NFKC').trim()) ?? {};
  const {edition,book,source,selection} = bookPickerContext();
  const verses = selection?studyChapterVerses(view,book,chapter):source?.[book]?.[chapter] ?? {};
  const available = Object.keys(verses).filter(number=>verses[number] &&
    (!selection || (Number(number)>0 && Number(number)<=500)));
  const verse = Number(requestedVerse ?? (available.includes('1')?'1':available[0]));
  if (!available.includes(String(verse))) {
    form.querySelector('[data-chapter-error]').textContent = '이 자료에서 열 수 있는 '+chapterUnit(book)+'·절 번호를 입력해 주세요.';
    input.focus();
    return;
  }
  modal.close();
  studySelection.commentary.location = {book,chapter,verse};
  studySelection.original.location = {book,chapter,verse};
  if (selection) {
    selection.location = {book,chapter,verse};
    state.reader.book = book;
    state.reader.chapter = chapter;
    return render();
  }
  visit([edition,book,chapter,verse].join('/'));
}
function originalCodes(text) {
  return esc(text).replace(/&lt;(W?[HG]\s*\d+[A-Za-z]?)\s*&gt;/gi,(_,code)=>strongCodeButton(code));
}
function strongCodeButton(code,current) {
  const label = code.replace(/^W|\s/gi,'').replace(/^([HG])0+(?=\d)/i,'$1').toUpperCase();
  return label===current?esc(code):'<button type="button" class="original-code" data-strong-code="'+label+
    '" aria-label="'+label+' 뜻 보기">'+label+'</button>';
}
function dictionaryCodes(text,current) {
  return esc(text).replace(/&lt;(W?[HG]\s*\d{1,5}[A-Za-z]?)\s*&gt;|\b(W?[HG]\s*\d{1,5}[A-Za-z]?)\b/gi,
    (_,bracketed,bare)=>strongCodeButton(bracketed ?? bare,current));
}
function originalVerseLines(body) {
  // Some imports flatten the record separators. A word starts with [surface]
  // and its lemma declaration; [root] inside that declaration is not a new word.
  const normalized=String(body??'').replace(/<br\s*\/?\s*>/gi,'\n').replace(/\r\n?|[\u2028\u2029]/g,'\n').replace(/\*\s*(?=\[[^\]\n]+\])/g,'*\n');
  const records=normalized.split(/\n|(?=\[[^\]\n]+\]\s*\(\s*기본)/u).map(line=>line.trim()).filter(Boolean);
  return records.map(line=>{
    const word=line.match(/^\[([^\]]+)\]\s*(.*?)\s*@([^#]*)(?:#([\s\S]*))?$/);
    if(!word)return {line};
    const [,form,lemma,grammar,meaning]=word;
    const gloss=meaning?.replace(/\*\s*$/,'').trim()||'';
    return {form,lemma,grammar:grammar.trim(),gloss:gloss==='_'?'':gloss};
  });
}

function literalBibleEdition() {
  const candidates = Object.keys(editions).filter(id=>
    localLanguages[id]==='ko' && /직역/.test(editionName(editions[id])));
  return candidates.find(id=>id===state.reader.edition) ??
    candidates.find(id=>editionName(editions[id])==='히브리어헬라어직역') ??
    candidates.find(id=>editionName(editions[id])==='한국어직역') ?? candidates[0];
}
const suppliedVerses = {...genEstLiteral,...jobMalLiteral,...matRevLiteral};
const suppliedLiteralChapters = Object.fromEntries(Object.entries(suppliedVerses).map(([book,chapters]) => [
  book, Object.fromEntries(Object.entries(chapters).map(([chapter,verses]) => [
    chapter, Object.fromEntries(Object.entries(verses).map(([verse,[literal]]) => [verse,literal]))
  ]))
]));
function originalPassageSource(book,chapter) {
  const hebrew = testamentByBook[book]==='old';
  const label = hebrew?'BHSStp':'LXXStp';
  const candidates = Object.keys(editions).filter(id=>editionName(editions[id]).toLowerCase().includes(label.toLowerCase()));
  const edition = candidates.find(id=>data[id]?.[book]?.[chapter]) ?? candidates.find(id=>data[id]?.[book]);
  const literalEdition=literalBibleEdition();
  const supplied = suppliedLiteralChapters[book];
  const fallback = data[literalEdition]?.[book];
  const hasSupplied = Boolean(chapter===undefined ? supplied : supplied?.[chapter]);
  const literalChapters = supplied && fallback ? {...fallback,...supplied} : supplied ?? fallback;
  if (supplied?.[chapter] && fallback?.[chapter]) {
    literalChapters[chapter]={...fallback[chapter],...supplied[chapter]};
  }
  return {book,label,literalLabel:hasSupplied?'직역':editions[literalEdition] ?? '직역',literalChapters,language:hebrew?'he':'grc',direction:hebrew?'rtl':'ltr',chapters:data[edition]?.[book]};
}
function renderOriginalWordBreakdown(words,source) {
  return words.map(({line,form,lemma,grammar,gloss})=>{
    if (line) return '<p>'+originalCodes(line)+'</p>';
    return '<div class="original-word"><div class="original-word-head">'+
      '<bdi class="original-word-text" lang="'+source.language+'" dir="'+source.direction+'">'+esc(form)+'</bdi>'+
      (gloss?'<span class="original-gloss" lang="ko">'+esc(gloss)+'</span>':'')+'</div>'+
      (grammar?'<div class="muted original-grammar" lang="ko">'+esc(grammar)+'</div>':'')+
      (lemma?'<div class="original-lemma">'+originalCodes(lemma)+'</div>':'')+'</div>';
  }).join('');
}

function validLiteralEditAddress(address) {
  const [book,chapter,verse,...rest]=address.split('/');
  return !rest.length&&validChapter(book+'/'+chapter)&&Number.isInteger(Number(verse))&&
    Number(verse)>=1&&Number(verse)<=500&&String(Number(verse))===verse;
}
function readLiteralEdits(input) {
  if(!isObject(input))return {};
  return Object.fromEntries(Object.entries(input).filter(([address,edit])=>
    validLiteralEditAddress(address)&&isObject(edit)&&
    (edit.text===null||(typeof edit.text==='string'&&edit.text.trim()))&&
    Number.isSafeInteger(edit.updatedAt)&&edit.updatedAt>=0
  ).map(([address,{text,updatedAt}])=>[address,{text,updatedAt}]));
}
function literalEditCount(edits={}) {
  return Object.values(edits).filter(edit=>edit.text!==null).length;
}
function mergeTextEdits(local={},remote={}) {
  const combined={...remote};
  for(const [address,edit] of Object.entries(local)){
    const known=combined[address];
    if(!known||edit.updatedAt>known.updatedAt||
      (edit.updatedAt===known.updatedAt&&(edit.text ?? '')>(known.text ?? '')))combined[address]=edit;
  }
  return combined;
}
function textEditsDiffer(merged,remote) {
  return Object.entries(merged).some(([address,edit])=>{
    const known=remote?.[address];
    return known?.updatedAt!==edit.updatedAt||known?.text!==edit.text;
  });
}
async function migrateLocalLiteralEdits() {
  const prefix='logbible-literal-edit/';
  const keys=Array.from({length:localStorage.length},(_,index)=>localStorage.key(index)).filter(key=>{
    if(!key?.startsWith(prefix))return false;
    const address=key.slice(prefix.length);
    return validLiteralEditAddress(address)&&!Object.hasOwn(state.literalEdits,address);
  });
  if(!keys.length)return;
  const migrated=Object.fromEntries(keys.flatMap(key=>{
    const text=localStorage.getItem(key);
    return text?.trim()?[[key.slice(prefix.length),{text,updatedAt:0}]]:[];
  }));
  if(!Object.keys(migrated).length)return;
  state.literalEdits=mergeTextEdits(migrated,state.literalEdits);
  await storeLocal('journal',state);
  triggerGhAutoBackup({schedule:false});
}
function readLiteralEdit(address) {
  const edit=state.literalEdits[address];
  if(edit)return edit.text;
  try { return localStorage.getItem('logbible-literal-edit/'+address); }
  catch { return null; }
}
const literalDisplayKey = 'logbible-literal-display/';
const temporaryLiteralDisplay = new Map();
function literalShowsBase(address) {
  if(temporaryLiteralDisplay.has(address))return temporaryLiteralDisplay.get(address);
  try { return localStorage.getItem(literalDisplayKey+address)==='base'; }
  catch { return false; }
}
function setLiteralDisplay(address,showBase) {
  try {
    if(showBase)localStorage.setItem(literalDisplayKey+address,'base');
    else localStorage.removeItem(literalDisplayKey+address);
    temporaryLiteralDisplay.delete(address);
  } catch {
    temporaryLiteralDisplay.set(address,showBase);
  }
}
function literalComparisonOpen(card) {
  return Boolean(card.querySelector('[data-literal-action="compare"][aria-expanded="true"]'));
}
function refreshLiteralCards(previousEdits) {
  if(previousEdits===state.literalEdits)return;
  for(const card of document.querySelectorAll('.original-literal-card[data-literal-address]')){
    const address=card.dataset.literalAddress;
    const before=previousEdits[address]?.text, after=state.literalEdits[address]?.text;
    if(card.querySelector('textarea')||before===after)continue;
    const [book,chapter,verse]=address.split('/');
    const source=originalPassageSource(book,chapter);
    card.innerHTML=literalCardContents(address,source.literalLabel,source.literalChapters?.[chapter]?.[verse] ?? '',
      {comparing:literalComparisonOpen(card)});
  }
}
function originalEditButton(attribute,action,label,content,className='text-action') {
  return '<button type="button" class="'+className+'" data-'+attribute+'="'+action+'" aria-label="'+label+'" title="'+label+'">'+content+'</button>';
}
function literalCardContents(address,label,base,{editing=false,comparing=false}={}) {
  const personal=readLiteralEdit(address);
  const comparable=Boolean(base.trim()&&personal?.trim());
  const showBase=comparable&&literalShowsBase(address);
  comparing=comparing&&comparable&&!editing;
  const text=editing||!showBase?personal ?? base:base;
  const compareButton=comparable?'<button type="button" class="literal-compare-button" data-literal-action="compare" aria-expanded="'+comparing+'">'+
    icon('compare')+'<span>비교</span></button>':'';
  const actions=editing
    ? originalEditButton('literal-action','save','직역 저장',icon('check'))+originalEditButton('literal-action','cancel','편집 취소',icon('close'))
    : compareButton+originalEditButton('literal-action','edit','직역 편집',icon('edit'));
  const comparisonPart=(title,value,action,selected)=>'<section class="literal-compare-option"><header><h5>'+title+'</h5>'+
    '<button type="button" class="literal-compare-button" data-literal-action="'+action+'" aria-label="'+title+' 표시" aria-pressed="'+selected+'">'+
    (selected?'표시 중':'본문에 표시')+'</button></header><p lang="ko" dir="ltr">'+esc(value)+'</p></section>';
  return '<header class="original-literal-header"><div class="literal-card-title"><h4 class="original-caption">'+esc(label)+'</h4>'+
    (comparable&&!editing?'<span class="literal-version-label">'+(showBase?'기본 직역':'내 수정본')+'</span>':'')+'</div>'+
    '<div class="original-literal-actions">'+actions+'</div></header>'+
    (editing?'<textarea class="original-literal-input" lang="ko" dir="ltr" rows="3" aria-label="나의 직역">'+esc(text)+'</textarea>':
      comparing?'<div class="literal-compare-grid">'+comparisonPart('기본 직역',base,'show-base',showBase)+
        comparisonPart('내 수정본',personal,'show-personal',!showBase)+'</div>':
        '<p class="original-literal-verse" lang="ko" dir="ltr">'+esc(text)+'</p>');
}
function updateVisibleLiteralCards(address,label,base,activeCard) {
  for(const card of document.querySelectorAll('.original-literal-card[data-literal-address]')){
    if(card.dataset.literalAddress!==address||(card!==activeCard&&card.querySelector('textarea')))continue;
    card.innerHTML=literalCardContents(address,label,base,{comparing:card!==activeCard&&literalComparisonOpen(card)});
  }
}
async function changeLiteralEdit(button) {
  const card=button.closest('.original-literal-card');
  if (!card) return;
  const address=card.dataset.literalAddress;
  if(!validLiteralEditAddress(address))return;
  const [book,chapter,verse]=address.split('/');
  const source=originalPassageSource(book,chapter);
  const base=source.literalChapters?.[chapter]?.[verse] ?? '';
  const label=source.literalLabel;
  const action=button.dataset.literalAction;
  if(card.querySelector('textarea')?.readOnly)return;
  if(action==='compare'){
    card.innerHTML=literalCardContents(address,label,base,{comparing:!literalComparisonOpen(card)});
    card.querySelector('[data-literal-action="compare"]')?.focus({preventScroll:true});
    return;
  }
  if(action==='show-base'||action==='show-personal'){
    if(!base.trim()||!readLiteralEdit(address)?.trim())return;
    setLiteralDisplay(address,action==='show-base');
    updateVisibleLiteralCards(address,label,base,card);
    card.querySelector('[data-literal-action="compare"]')?.focus({preventScroll:true});
    return;
  }
  if (action==='edit') {
    card.innerHTML=literalCardContents(address,label,base,{editing:true});
    card.querySelector('textarea').focus();
    return;
  }
  if (action==='cancel') {
    card.innerHTML=literalCardContents(address,label,base);
    card.querySelector('[data-literal-action="edit"]').focus({preventScroll:true});
    return;
  }
  if (action!=='save') return;
  const editor=card.querySelector('textarea');
  if(!editor||editor.readOnly)return;
  const text=editor.value.trim();
  if (!text) return notify('직역 내용을 입력해 주세요.');
  const previousEdit=state.literalEdits[address];
  const edit={text,updatedAt:Math.max(Date.now(),(previousEdit?.updatedAt ?? 0)+1)};
  state.literalEdits={...state.literalEdits,[address]:edit};
  editor.readOnly=true;
  if(!await save()){
    if(state.literalEdits[address]===edit){
      if(previousEdit)state.literalEdits[address]=previousEdit;
      else delete state.literalEdits[address];
    }
    editor.readOnly=false;
    return;
  }
  updateVisibleLiteralCards(address,label,base,card);
  card.querySelector('[data-literal-action="edit"]')?.focus({preventScroll:true});
  notify('나의 직역을 저장했어요.');
}

function readWordGlossEdits(input) {
  if(!isObject(input))return {};
  return Object.fromEntries(Object.entries(input).filter(([key,edit])=>{
    const match=key.match(/^(.+)\/\p{L}+\/[1-9]\d*$/u);
    return match&&validLiteralEditAddress(match[1])&&isObject(edit)&&typeof edit.text==='string'&&
      Number.isSafeInteger(edit.updatedAt)&&edit.updatedAt>=0;
  }).map(([key,{text,updatedAt}])=>[key,{text,updatedAt}]));
}
function wordGlossActions(editing) {
  const button=(action,label,text,symbol='')=>originalEditButton('word-gloss-action',action,label,
    '<span class="original-overview-action-label">'+symbol+esc(text)+'</span>','original-overview-button');
  return editing
    ? button('cancel','단어 뜻 편집 취소','취소')+button('save','단어 뜻 저장','저장',icon('check'))
    : button('edit','단어 뜻 편집','뜻 편집',icon('edit'));
}
function refreshWordGlosses(previousEdits) {
  for(const gloss of document.querySelectorAll('[data-word-gloss-key]')){
    const key=gloss.dataset.wordGlossKey;
    const text=state.wordGlossEdits[key]?.text;
    if(previousEdits[key]?.text===text)continue;
    gloss.textContent=text ?? gloss.dataset.defaultGloss;
    gloss.hidden=!gloss.textContent||Boolean(gloss.nextElementSibling?.matches('.original-gloss-input'));
  }
}
function setWordGlossEditing(panel,editing) {
  panel.querySelector('.original-overview-actions').innerHTML=wordGlossActions(editing);
  for(const gloss of panel.querySelectorAll('[data-word-gloss-key]')){
    gloss.hidden=editing||!gloss.textContent;
    const word=gloss.parentElement;
    const dictionary=word.querySelector('[data-strong-code]');
    if(dictionary)dictionary.disabled=editing;
    if(!editing){
      word.querySelector('.original-gloss-input')?.remove();
      continue;
    }
    const input=document.createElement('input');
    input.type='text';
    input.className='original-gloss-input';
    input.lang='ko';
    input.dir='ltr';
    input.defaultValue=gloss.textContent;
    input.dataset.wordGlossInput=gloss.dataset.wordGlossKey;
    input.setAttribute('aria-label',word.querySelector('bdi').textContent+' 뜻');
    input.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&!event.isComposing)event.preventDefault();
    });
    gloss.after(input);
  }
  panel.querySelector(editing?'.original-gloss-input':'[data-word-gloss-action="edit"]')?.focus({preventScroll:true});
}
async function changeWordGloss(button) {
  const panel=button.closest('.original-overview-section');
  if(!panel)return;
  const action=button.dataset.wordGlossAction;
  if(action==='edit')return setWordGlossEditing(panel,true);
  const inputs=[...panel.querySelectorAll('.original-gloss-input')];
  if(!inputs.length||inputs.some(input=>input.readOnly))return;
  if(action==='cancel')return setWordGlossEditing(panel,false);
  if(action!=='save')return;
  const previous=state.wordGlossEdits;
  const edits=Object.fromEntries(inputs.flatMap(input=>{
    const text=input.value.trim();
    if(text===input.defaultValue.trim())return [];
    const key=input.dataset.wordGlossInput;
    return [[key,{text,updatedAt:Math.max(Date.now(),(previous[key]?.updatedAt ?? 0)+1)}]];
  }));
  if(!Object.keys(edits).length)return setWordGlossEditing(panel,false);
  state.wordGlossEdits={...previous,...edits};
  for(const input of inputs)input.readOnly=true;
  if(!await save()){
    const restored={...state.wordGlossEdits};
    for(const [key,edit] of Object.entries(edits)){
      if(restored[key]!==edit)continue;
      if(previous[key])restored[key]=previous[key];
      else delete restored[key];
    }
    state.wordGlossEdits=restored;
    refreshWordGlosses(edits);
    for(const input of inputs)input.readOnly=false;
    return;
  }
  refreshWordGlosses(previous);
  setWordGlossEditing(panel,false);
  notify('단어 뜻을 저장했어요.');
}

function originalVerseReading(body,verse,source,chapter) {
  const words = originalVerseLines(body);
  const imported = source.chapters?.[chapter]?.[verse]?.replace(/<W?[HG]\s*\d+[A-Za-z]?\s*>/gi,'').trim();
  const supplied = suppliedVerses[source.book]?.[chapter]?.[verse];
  const text = Number(verse)<=500?
    imported || words.filter(word=>word.form).map(word=>word.form).join(' ').replace(/־\s+/g,'־'):'';
  const original = text?
    '<h4 class="original-caption">'+(source.language==='he'?'히브리어 원문':'헬라어 원문')+'</h4>'+
    '<p class="original-verse-text" lang="'+source.language+'" dir="'+source.direction+'">'+esc(text)+'</p>':'';
  const suppliedPreview = supplied?.[1];
  const detailWords=words.filter(({form})=>form);
  const wordKey=value=>String(value||'').normalize('NFKD').replace(/[\u0591-\u05c7\u0300-\u036f\s־׃]/gu,'');
  const detailKeys=detailWords.map(w=>wordKey(w.form));
  const previewKeys=suppliedPreview?.map(w=>wordKey(w[0]))||[];
  const identical=previewKeys.length===detailKeys.length&&previewKeys.every((k,i)=>k===detailKeys[i]);
  const previewWords = suppliedPreview ? suppliedPreview.map(([form,gloss,code],i)=>{
    const key=previewKeys[i], matches=detailKeys.map((k,j)=>k===key?j:-1).filter(j=>j>=0);
    const matched=identical?detailWords[i]:key&&matches.length===1&&previewKeys.filter(k=>k===key).length===1?detailWords[matches[0]]:undefined;
    const annotations=[...String(gloss||'').matchAll(/\[([^\]]+)\]/g)].map(m=>m[1]);
    const grammar=[matched?.grammar,...annotations.filter(a=>!matched?.grammar?.includes(a))].filter(Boolean).join(' · ');
    return {form,gloss:String(gloss||'').replace(/\s*\[[^\]]+\]/g,'').trim(),code:code??matched?.lemma?.match(/<(W?[HG]\s*\d+[A-Za-z]?)\s*>/i)?.[1],grammar};
  }) : detailWords;
  const address=[source.book,chapter,verse].join('/');
  const verseEditable=validLiteralEditAddress(address);
  const baseLiteral=source.literalChapters?.[chapter]?.[verse] ?? '';
  const wordOccurrences=new Map();
  const overview = previewWords.map(({form,lemma,gloss='',grammar,code:assignedCode})=>{
    const code = assignedCode ?? lemma?.match(/<(W?[HG]\s*\d+[A-Za-z]?)\s*>/i)?.[1];
    const normalized=wordKey(form).replace(/[^\p{L}]/gu,'');
    const occurrence=(wordOccurrences.get(normalized) ?? 0)+1;
    const key=verseEditable&&normalized?[address,normalized,occurrence].join('/'):'';
    if(key)wordOccurrences.set(normalized,occurrence);
    const glossHere = state.wordGlossEdits[key]?.text ?? gloss;
    return '<div class="original-overview-word">'+
      '<bdi class="original-word-text" lang="'+source.language+'" dir="'+source.direction+'">'+esc(form)+'</bdi>'+
      (key||glossHere?'<span class="original-gloss" lang="ko" dir="ltr"'+
        (key?' data-word-gloss-key="'+esc(key)+'" data-default-gloss="'+esc(gloss)+'"':'')+
        (glossHere?'':' hidden')+'>'+esc(glossHere)+'</span>':'')+
      (grammar?'<span class="original-overview-grammar" lang="ko" dir="ltr">'+originalCodes(grammar)+'</span>':'')+
      (code?strongCodeButton(code):'')+
      '</div>';
  }).join('');
  const breakdown = renderOriginalWordBreakdown(words,source);
  const literal=verseEditable
    ? '<div class="original-literal-card" data-literal-address="'+esc(address)+'">'+
      literalCardContents(address,source.literalLabel,baseLiteral)+'</div>'
    : '';
  const overviewActions=!baseLiteral.trim()&&wordOccurrences.size
    ? '<div class="original-overview-actions">'+wordGlossActions(false)+'</div>' : '';
  return '<div class="original-body">'+original+literal+
    (overview?'<section class="original-overview-section"><header class="original-overview-header">'+
      '<h4 class="original-caption">단어 한눈에 보기</h4>'+overviewActions+'</header>'+
      '<div class="original-overview" dir="'+source.direction+'">'+overview+'</div></section>':'')+
    (breakdown?'<section class="original-breakdown"><h4 class="original-caption">단어별 풀이</h4>'+
      '<div class="original-breakdown-list">'+breakdown+'</div></section>':'')+'</div>';
}
let dictionaryTrail=[];
function restoreDictionaryParent(){
  const snapshot=dictionaryTrail.pop();if(!snapshot)return;
  modal.innerHTML=snapshot.html;modal.className=snapshot.className;
  const elements=[modal,...modal.querySelectorAll('*')];
  snapshot.positions.forEach(([index,top,left])=>{if(elements[index]){elements[index].scrollTop=top;elements[index].scrollLeft=left;}});
  modal.querySelector('[data-dictionary-back],#active-dialog-title')?.focus({preventScroll:true});
}
document.addEventListener('click',event=>{if(event.target.closest('[data-dictionary-back]'))restoreDictionaryParent();});
function showOriginalMeaning(button) {
  const code = button.dataset.strongCode;
  const word = button.closest('.original-word, .original-overview-word');
  const originalForm = word?.querySelector('bdi');
  const form = originalForm?.textContent;
  const formLanguage = originalForm?.lang === 'he' ? ' lang="he"' : '';
  const gloss = word?.querySelector('.original-gloss')?.textContent;
  const lemma = word?.querySelector('.original-lemma')?.textContent.trim();
  const grammar = word?.querySelector('.original-grammar')?.textContent;
  const fields = [['이 구절에서의 뜻',gloss],['기본형·읽는 법',lemma],['문법',grammar]];
  const dictionariesByLanguage = Object.values(dictionaries);
  const entry = dictionariesByLanguage.find(item=>/^HebGrkKo$/i.test(item.label) && item.entries[code]) ??
    dictionariesByLanguage.find(item=>item.entries[code]);
  const definition = entry?
    '<section class="dictionary-detail"><h3>원어사전 · '+esc(entry.label)+'</h3><div class="dictionary-copy">'+dictionaryParagraphs(entry.entries[code],code)+'</div></section>':
    '<div class="stack"><p class="muted">'+(dictionariesByLanguage.length?'가져온 원어사전에 이 코드의 상세 항목이 없어요.':'어원과 용례까지 보려면 한국어 원어사전 파일(.dct)을 추가해 주세요.')+'</p>'+
      '<button class="btn" type="button" data-nav="settings" data-import-link>원어사전 파일 가져오기</button></div>';
  const linkedEntry = modal.open && modal.contains(button);
  if(linkedEntry){const elements=[modal,...modal.querySelectorAll('*')];dictionaryTrail.push({html:modal.innerHTML,className:modal.className,positions:elements.map((el,index)=>[index,el.scrollTop,el.scrollLeft]).filter(([,top,left])=>top||left)});}else dictionaryTrail=[];
  dialog(esc(code)+' · '+(code.startsWith('H')?'히브리어':'헬라어'),
    '<div class="dictionary-body" tabindex="0" role="region" aria-label="원어사전 내용">'+definition+
    (form?'<div class="original-detail-form"><bdi'+formLanguage+'>'+esc(form)+'</bdi></div>':'')+
    '<dl class="original-detail">'+fields.filter(([,value])=>value).map(([label,value])=>
      '<div><dt>'+label+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl></div>','dictionary');
  if(dictionaryTrail.length){const row=modal.querySelector('form>.row');row.insertAdjacentHTML('afterbegin','<button type="button" class="dictionary-back" data-dictionary-back aria-label="이전 해설로 돌아가기">'+icon('left')+'<span>뒤로</span></button>');}
  if (linkedEntry) modal.querySelector('#active-dialog-title')?.focus({preventScroll:true});
}
function dictionaryParagraphs(text,current) {
  return text.trim().split(/\r?\n[ \t]*(?:\r?\n)+/).map((block,index)=>{
    const lines = block.trim().split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
    if (!lines.length) return '';
    const hasHeadword = index===0 && lines[0].length<=110 && /[\u0370-\u03ff\u0590-\u05ff]/u.test(lines[0]);
    const headwordLanguage = /[\u0590-\u05ff]/u.test(lines[0]) ? ' lang="he"' : '';
    const headword = hasHeadword?'<p class="dictionary-headword"><bdi'+headwordLanguage+'>'+dictionaryCodes(lines.shift().replace(/\s*\^+\s*/g,' '),current)+'</bdi></p>':'';
    return headword+lines.map(line=>'<p>'+dictionaryCodes(line,current).replace(/^(\([\da-z]{1,3}\))(?=\s)/i,'<strong class="dictionary-sense">$1</strong>')+'</p>').join('');
  }).join('');
}
function mannaCommentary() {
  return Object.values(commentaries).find(item=>editionName(item.label)==='만나주석');
}
const commentarySentenceBreak = /(?<=[다요]\.|\)\.)\s+(?=[가-힣“‘「])/u;
function commentaryParagraphs(body) {
  return body.split(/\r?\n[ \t]*(?:\r?\n)+|[ \t]*(?=[▷▶▸])/)
    .map(block=>block.trim()).filter(Boolean).flatMap(block=>{
      const heading = block.match(/^[▷▶▸]\s*([^:\n]{1,90})[:：]\s*/u);
      const text = heading?block.slice(heading[0].length):block;
      const parts = [];
      let paragraph = '';
      for (const sentence of text.split(commentarySentenceBreak)) {
        if (paragraph && paragraph.length+sentence.length>230) {
          parts.push('<p>'+esc(paragraph)+'</p>');
          paragraph = '';
        }
        paragraph += (paragraph?' ':'')+sentence;
      }
      if (paragraph) parts.push('<p>'+esc(paragraph)+'</p>');
      if (heading) parts.unshift('<h4 class="commentary-subhead">'+esc(heading[1])+'</h4>');
      return parts;
    });
}
function studySource(mode) {
  if (mode==='original') {
    const imported=Object.values(originals).findLast(item=>item.id!==bundledOriginalId && editionName(item.label)==='원전분해');
    return imported ?? originals[bundledOriginalId];
  }
  return commentaries[state.commentaryEdition] ?? mannaCommentary() ?? Object.values(commentaries)[0];
}
function originalStudyBibleChapters(book) {
  return data[state.reader.edition]?.[book] ?? Object.values(data).find(edition=>edition[book])?.[book];
}
function originalStudyChapterVerses(source,chapter,analysis) {
  const original = source.chapters?.[chapter];
  const bible = original ? undefined : originalStudyBibleChapters(source.book)?.[chapter];
  return {...bible,...source.literalChapters?.[chapter],...original,...analysis};
}
function studyBookChapters(mode,book) {
  const analysis = studySource(mode)?.verses[book];
  if (mode!=='original') return analysis;
  const source = originalPassageSource(book);
  const chapters = {...originalStudyBibleChapters(book),...source.literalChapters,...source.chapters,...analysis};
  return Object.keys(chapters).length?chapters:undefined;
}
function studyChapterVerses(mode,book,chapter,resource=studySource(mode)) {
  const analysis = resource?.verses[book]?.[chapter] ?? {};
  if (mode!=='original') return analysis;
  const source = originalPassageSource(book,chapter);
  return originalStudyChapterVerses(source,chapter,analysis);
}
function adjacentChapter(book,chapter,direction) {
  const chapters=canonChapters();
  const index=chapters.indexOf(book+'/'+chapter);
  if(index<0||!chapters[index+direction])return;
  const [nextBook,nextChapter]=chapters[index+direction].split('/');
  return {book:nextBook,chapter:Number(nextChapter)};
}
function chapterEdgeVerse(verses,direction) {
  const numbers=Object.entries(verses ?? {})
    .filter(([verse,text])=>Number(verse)>0&&Number(verse)<=500&&text)
    .map(([verse])=>Number(verse));
  if(numbers.length)return direction>0?Math.min(...numbers):Math.max(...numbers);
}
function studyVersePicker(book,chapter,verse,canStep) {
  const picker=readerPickerField('',chapterNumberLabel(book,chapter)+(verse?' '+verse+'절':''),'jump-chapter',chapterUnit(book)+'·절 이동');
  if (!canStep) return picker;
  return '<div class="study-verse-controls">'+
    picker+'<div class="study-verse-arrows" role="group" aria-label="절 이동">'+
    '<button type="button" class="btn" data-study-verse-step="-1" aria-label="이전 절">'+icon('triangleLeft')+'</button>'+
    '<button type="button" class="btn" data-study-verse-step="1" aria-label="다음 절">'+icon('triangleRight')+'</button></div></div>';
}
function stepStudyVerse(direction) {
  const location=studySelection[view]?.location;
  const page=document.scrollingElement;
  const controls=main.querySelector('.commentary-controls');
  if (!location || !page || !controls) return;
  const rows=[...main.querySelectorAll('.commentary-page > [data-reading-verse]')];
  if (!rows.length) return;
  const {book,chapter}=location;
  const arrival=readingArrival;
  const top=readingTop(view)+9;
  const stored=arrival?.book===book && arrival.chapter===chapter && Math.abs(arrival.scrollTop-page.scrollTop)<1
    ? rows.findIndex(row=>Number(row.dataset.readingVerse)===arrival.verse):-1;
  const visible=stored>=0?stored:rows.findIndex(row=>row.getBoundingClientRect().bottom>top);
  const current=visible<0?rows.length-1:visible;
  const row=rows[current+direction];
  if(!row){
    const next=adjacentChapter(book,chapter,direction);
    if(!next)return;
    const verse=chapterEdgeVerse(studyChapterVerses(view,next.book,next.chapter),direction);
    if(!verse)return notify('이 자료에 '+chapterLabel(next.book+'/'+next.chapter)+' 내용이 없어요.');
    studySelection[view].location={...next,verse};
    render();
    showVerseArrival('study-v-'+verse);
    main.querySelector('[data-study-verse-step="'+direction+'"]')?.focus({preventScroll:true});
    return;
  }
  const verse=Number(row.dataset.readingVerse);
  location.verse=verse;
  const picker=controls.querySelector('[data-action="jump-chapter"]');
  if (picker) {
    const label=chapterNumberLabel(book,chapter)+' '+verse+'절';
    picker.querySelector('span').textContent=label;
    picker.setAttribute('aria-label',chapterUnit(book)+'·절 이동 · '+label);
  }
  showVerseArrival('study-v-'+verse);
}
function studyScreen(mode) {
  const original = mode==='original';
  const source = studySource(mode);
  if (!source && !original) {
    return '<section class="card stack"><p>주석 파일(.cdb)을 가져오면 여기서 볼 수 있어요.</p>'+
      '<button class="btn primary" data-nav="settings" data-import-link>주석 파일 가져오기</button></section>';
  }
  const selection = studySelection[mode];
  const firstBook = books.find(([code])=>studyBookChapters(mode,code))?.[0];
  const loc = selection.location ?? {book: state.reader.book, chapter: state.reader.chapter, verse: 1};
  const book = loc.book ?? state.reader.book ?? firstBook;
  const chapter = loc.chapter ?? state.reader.chapter ?? 1;
  const verse = loc.verse ?? 1;
  const entries = source?.verses[book]?.[chapter] ?? {};
  selection.location = {book,chapter,verse};
  const canStep=Object.entries(studyChapterVerses(mode,book,chapter)).some(([number,text])=>Number(number)>0&&Number(number)<=500&&text);
  return '<div class="reader-controls commentary-controls'+(original?'':' with-commentary-source')+'">'+
      (original?'':readerPickerField('',source.label,'pick-commentary','주석 선택'))+
      bookPickerField(book,'')+studyVersePicker(book,chapter,verse,canStep)+'</div>'+
    (original && !source?'<div class="original-source-note"><p>단어별 풀이를 보려면 원전분해.sdb 파일을 추가해 주세요.</p>'+
      '<button type="button" class="text-action" data-nav="settings" data-import-link>원어 파일 가져오기 '+icon('arrow')+'</button></div>':'')+
    '<article class="card commentary-page">'+studyPassage(mode,book,chapter,entries)+'</article>';
}
function studyPassage(mode,book,chapter,entries,side,allowed) {
  const original = mode==='original';
  const source = original?originalPassageSource(book,chapter):undefined;
  const verses = original?originalStudyChapterVerses(source,chapter,entries):entries;
  const verseNumbers = Object.entries(verses)
    .filter(([verse,text])=>Number(verse)>0 && text && (!allowed||allowed.has(verse)))
    .map(([verse])=>verse);
  if(original && allowed) {
    for(const verse of allowed) {
      if(!verses[verse] && validLiteralEditAddress([book,chapter,verse].join('/')))verseNumbers.push(verse);
    }
  }
  verseNumbers.sort((a,b)=>a-b);
  return ''+
    (verseNumbers.map(verse=>'<section class="commentary-verse"'+
      (Number(verse)<=500?' data-reading-verse="'+verse+'" data-study-address="'+[book,chapter,verse].join('/')+'"':'')+'><div class="row study-verse-heading"><h3 id="study-v-'+(side?side+'-'+book+'-'+chapter+'-':'')+verse+'" tabindex="-1">'+
      (Number(verse)>500?'참고 항목 '+verse:verse+'절')+'</h3>'+
      (!side&&Number(verse)<=500?'<button type="button" class="text-action" data-study-return="'+verse+'" aria-label="'+verse+'절 성경 본문 보기">본문 보기 '+icon('arrow')+'</button>':'')+'</div>'+
      (original?'<div class="original-body">'+originalVerseReading(entries[verse] ?? '',verse,source,chapter)+'</div>':
        '<div class="commentary-copy">'+commentaryParagraphs(entries[verse]).join('')+'</div>')+
      '</section>').join('') || '<p class="empty">이 장에 등록된 자료가 없어요.</p>');
}
function chapterNumbers(book) {
  return Array.from({length:chapterCounts[book] ?? 0},(_,index)=>index+1);
}
function validChapter(key) {
  if (typeof key!=='string') return false;
  const [book,chapter] = key.split('/');
  return Object.hasOwn(titles,book) && /^\d+$/.test(chapter) &&
    book+'/'+Number(chapter)===key && Number(chapter)>=1 && Number(chapter)<=chapterCounts[book];
}
function journalChapters(){return new Set();}
function checkedChaptersOn(day){return new Set(state.chapterLog[day]||[]);}
function openChapter(key) {
  if (!validChapter(key)) return;
  const [book,chapter] = key.split('/');
  if (state.reader.edition && !data[state.reader.edition]?.[book]?.[chapter]) {
    const edition = Object.keys(editions).find(id=>data[id]?.[book]?.[chapter]);
    if (!edition) return notify('가져온 역본에서 이 장을 찾을 수 없어요.');
    state.reader.edition = edition;
    state.comparison = state.comparison.filter(id=>id!==edition);
  }
  state.reader = {...state.reader,book,chapter:Number(chapter)};
  chosen.clear();
  save();
  navigate('bible');
  window.scrollTo(0,0);
}
function chapterCheckControl(book,chapter) {
  const key = book+'/'+chapter, today = dateKey();
  const manual = Boolean(state.chapterLog[today]?.includes(key));
  const fromJournal = journalChapters(state.journal[today]).has(key);
  const count = readingProgress([key]).counts.get(key) ?? 0;
  const label = fromJournal?'오늘 QT 체크됨':manual?'오늘 체크 해제':'이 '+chapterUnit(book)+' 묵상 체크';
  const action = '<button class="btn '+(manual || fromJournal?'':'primary')+'" data-check-chapter="'+key+'" aria-pressed="'+Boolean(manual || fromJournal)+'" '+
    (chapterCheckBusy || fromJournal?'disabled':'')+'>'+icon('check')+label+'</button>';
  const countLabel = '<span class="chapter-count" aria-live="polite">누적 '+count+'회</span>';
  return '<section class="card chapter-check row" data-chapter-control><div><div class="eyebrow">'+chapterUnit(book)+'별 묵상</div><h3>'+
    chapterLabel(key)+'</h3>'+countLabel+'</div>'+action+'</section>';
}
async function toggleChapter(key) {
  if (!validChapter(key) || chapterCheckBusy) return;
  const day = dateKey();
  if (journalChapters(state.journal[day]).has(key)) return;
  const previous = state.chapterLog[day];
  const checked = Boolean(previous?.includes(key));
  const next = checked ? previous.filter(value=>value!==key) : [...(previous ?? []),key];
  if (next.length) state.chapterLog[day] = next;
  else delete state.chapterLog[day];
  chapterCheckBusy = true;
  main.querySelectorAll('[data-check-chapter]').forEach(control=>control.disabled=true);
  const stored = await save();
  chapterCheckBusy = false;
  if (!stored) {
    if (previous) state.chapterLog[day] = previous;
    else delete state.chapterLog[day];
  }
  if (view==='bible') {
    const {book,chapter} = state.reader;
    const control = main.querySelector('[data-chapter-control]');
    if (control) control.outerHTML = chapterCheckControl(book,chapter);
  }
  if(view==='today'||view==='today-reading')render();
  if (stored) notify(checked?'오늘의 장 체크를 해제했어요.':'오늘 묵상한 장으로 체크했어요.');
}
function canonChapters() {
  return books.flatMap(([code])=>chapterNumbers(code).map(chapter=>code+'/'+chapter));
}
function planChapters(canon,range) {
  if (!range) return canon;
  const start = canon.indexOf(range.start), end = canon.indexOf(range.end);
  return start>=0 && end>=start ? canon.slice(start,end+1) : [];
}
function chapterUnit(book) {
  return book==='PSA'?'편':'장';
}
function chapterNumberLabel(book,chapter) {
  return chapter+chapterUnit(book);
}
function chapterLabel(key) {
  const [book,chapter] = key.split('/');
  return titles[book]+' '+chapterNumberLabel(book,chapter);
}
function rangeChapterUnit(range) {
  return range?.start.startsWith('PSA/')&&range.end.startsWith('PSA/')?'편':'장';
}
function readingRangeLabel(label) {
  if(typeof label!=='string')return '';
  return label.replace(/시편 (\d+)장/g,'시편 $1편');
}
function readingProgress(canon,year = '',excludeDay = '') {
  const daily = new Map(Object.entries(state.chapterLog).filter(([day])=>(!excludeDay||day<excludeDay)&&(!year || day.startsWith(year+'-')))
    .map(([day,chapters])=>[day,new Set(chapters)]));
  const counts = new Map();
  for (const checked of daily.values()) {
    for (const key of checked) counts.set(key,(counts.get(key) ?? 0)+1);
  }
  const rounds = canon.length ? Math.min(...canon.map(key=>counts.get(key) ?? 0)) : 0;
  const remaining = canon.filter(key=>(counts.get(key) ?? 0)<=rounds);
  return {counts,rounds,remaining,today:daily.get(dateKey()) ?? new Set()};
}
function readingScreen() {
  const canon = canonChapters();
  const {counts,rounds,remaining,today} = readingProgress(canon);
  const progress = canon.length-remaining.length;
  const percent = canon.length ? (progress/canon.length*100).toFixed(1) : '0.0';
  return heading('READING','통독 체크','일독 계획과 진행률을 확인해요.')+
    '<section class="card reading-progress"><div class="row"><h2>누적 일독 · '+String(rounds+1)+'회차</h2><span class="reading-badge">일독 완료 '+rounds+'회</span></div>'+
    '<div class="row reading-count"><strong>'+progress+' <small>/ '+canon.length+'장</small></strong><span>'+percent+'%</span></div>'+
    '<progress max="'+Math.max(1,canon.length)+'" value="'+progress+'" aria-label="현재 일독 진행률"></progress>'+
    '<p class="muted">직접 체크한 장만 집계해요. 같은 장은 하루 한 번 기록돼요.</p></section>'+
    readingPlan(canon,counts,today);
}
function trackerYears() {
  return [...new Set([dateKey(),...Object.keys(state.chapterLog),
    ...Object.keys(state.journal).filter(day=>journalChapters(state.journal[day]).size)].map(day=>day.slice(0,4)))].sort().reverse();
}
function selectedTrackerYear() {
  if (trackerYear==='' || trackerYears().includes(trackerYear)) return trackerYear;
  return dateKey().slice(0,4);
}
function bookChecksSection() {
  const year=selectedTrackerYear();
  const yearLabel=year?year+'년':'전체 연도';
  const {counts}=readingProgress([],year);
  const yearTiles=[...trackerYears().map(value=>[value,value+'년']),['','전체']].map(([value,label])=>
    '<button type="button" class="stats-year-tile" data-tracker-year="'+esc(value)+'" aria-pressed="'+(value===year)+'">'+
    '<span>'+icon('calendar')+'</span><strong>'+esc(label)+'</strong></button>').join('');
  return '<section class="stats-book-checks" aria-labelledby="stats-book-checks-title">'+
    '<h2 id="stats-book-checks-title">성경별 체크</h2>'+
    '<div class="stats-year-tiles" role="group" aria-label="연도 선택">'+yearTiles+'</div>'+
    (trackerBook?bookChecksDetail(trackerBook,yearLabel,counts):bookChecksOverview(yearLabel,counts))+'</section>';
}
function bookChecksProgress(label,yearLabel,visited,total,unit='장') {
  const percent = total ? (visited/total*100).toFixed(1) : '0.0';
  return '<section class="card reading-book-progress"><div class="row">'+
    '<div><span class="eyebrow">'+yearLabel+'</span><h2 id="book-checks-heading" tabindex="-1">'+label+'</h2></div>'+
    '<span class="reading-book-count"><strong>'+visited+'</strong> / '+total+unit+' ('+percent+'%)</span></div>'+
    '<progress max="'+total+'" value="'+visited+'" aria-label="'+yearLabel+' '+label+' 묵상 진행률"></progress></section>';
}
function bookChecksOverview(yearLabel,counts) {
  const tabs = '<div class="settings-tabs book-checks-scopes" role="group" aria-label="성경 범위">'+
    Object.entries(trackerScopes).map(([key,label])=>'<button type="button" data-tracker-scope="'+key+
      '" aria-pressed="'+(key===trackerScope)+'">'+label+'</button>').join('')+'</div>';
  const groups = trackerScope==='all'?['old','new']:[trackerScope];
  let visited = 0, total = 0;
  const list = groups.map(scope=>{
    let groupVisited=0,groupTotal=0;
    const rows = books.filter(([book])=>testamentByBook[book]===scope).map(([book,title])=>{
      const chapterTotal = chapterCounts[book];
      const checked = chapterNumbers(book).filter(chapter=>counts.has(book+'/'+chapter)).length;
      visited += checked; groupVisited += checked;
      total += chapterTotal; groupTotal += chapterTotal;
      const percent = Math.round((checked / chapterTotal) * 100);
      const isDone = checked === chapterTotal && chapterTotal > 0;
      return '<button type="button" class="book-check-tile '+(isDone?'done':'')+'" data-book-check-detail="'+book+'">'+
        '<div class="book-check-tile-main">'+
          '<strong>'+title+'</strong>'+
          '<span class="book-check-tile-count">'+checked+'/'+chapterTotal+'</span>'+
        '</div>'+
        '<div class="book-check-mini-bar"><div class="book-check-mini-fill" style="width:'+percent+'%"></div></div>'+
        '</button>';
    });
    return '<section class="card book-check-group"><header class="row book-check-group-header"><h3>'+trackerScopes[scope]+' <small>'+rows.length+'권</small></h3><span class="muted">'+groupVisited+' / '+groupTotal+'장</span></header>'+
      '<div class="book-check-grid">'+rows.join('')+'</div></section>';
  }).join('');
  return tabs+bookChecksProgress(trackerScopes[trackerScope],yearLabel,visited,total)+list;
}
function bookChecksDetail(book,yearLabel,counts) {
  const chapters = chapterNumbers(book);
  const visited = chapters.filter(chapter=>counts.has(book+'/'+chapter)).length;
  const chapterButtons = chapters.map(chapter=>{
    const key = book+'/'+chapter, count = counts.get(key) ?? 0;
    return '<button type="button" class="chapter-tile" data-open-chapter="'+key+'" data-checked="'+Boolean(count)+'" aria-label="'+
      chapterLabel(key)+', '+(count?count+'회 묵상':'묵상 체크 없음')+'">'+
      '<strong>'+chapterNumberLabel(book,chapter)+'</strong><span>'+(count?'✓ '+count+'회':'—')+'</span></button>';
  }).join('');
  return '<button type="button" class="text-action book-checks-back" data-action="tracker-overview">'+icon('left')+
    '책 목록으로 돌아가기</button>'+
    bookChecksProgress(titles[book],yearLabel,visited,chapters.length,chapterUnit(book))+
    '<section class="card reading-chapters book-checks">'+
    (!visited?'<p class="muted" style="margin-bottom:12px;">이 기간에 아직 체크한 본문이 없어요. 번호를 누르면 해당 본문으로 바로 이동해요.</p>':'<p class="muted" style="margin-bottom:12px;">번호를 누르면 성경 본문으로 이동해요. 읽은 본문에는 체크가 표시돼요.</p>')+
    '<div class="chapter-grid">'+chapterButtons+'</div></section>';
}
let readingHistoryYear = '';
let readingHistoryPage = 0;
const readingHistoryPageSize = 9;

function readingHistoryStatus(item,canon) {
  if (item.status==='paused' || item.status==='completed') return item.status;
  // Older versions set completedAt even when the plan still had unread chapters.
  const end = item.completedAt || item.endDate;
  const range = item.range || {
    start:canon.find(key=>chapterLabel(key)===readingRangeLabel(item.rangeLabel).split(' ~ ')[0]),
    end:canon.find(key=>chapterLabel(key)===readingRangeLabel(item.rangeLabel).split(' ~ ').at(-1)),
  };
  const scope = item.rangeLabel?.startsWith('성경 전체') && !item.range ? canon : planChapters(canon,range);
  if (!validDay(end) || !scope.length) return 'unknown';
  const dayAfter = new Date(end+'T12:00:00');
  dayAfter.setDate(dayAfter.getDate()+1);
  const {counts}=readingProgress([], '', dateKey(dayAfter));
  if (scope.every(key=>counts.has(key))) return 'completed';
  return counts.size ? 'paused' : 'unknown';
}
function readingHistorySection(canon) {
  const history = (state.readingHistory || []).filter(item=>item && validId(item.id));
  if (!history.length) return '';
  const archiveDate = item=>[item.endDate,item.completedAt].find(validDay) || '';
  const years = [...new Set(history.map(item=>archiveDate(item).slice(0,4)).filter(year=>/^\d{4}$/.test(year)))].sort().reverse();
  if (!years.includes(readingHistoryYear)) readingHistoryYear = '';
  const filtered = history.map((item,index)=>({item,index})).filter(({item})=>
    !readingHistoryYear || archiveDate(item).startsWith(readingHistoryYear+'-'));
  const pages = Math.ceil(filtered.length/readingHistoryPageSize);
  readingHistoryPage = Math.min(readingHistoryPage,pages-1);
  const start = readingHistoryPage*readingHistoryPageSize;
  const records = filtered.slice(start,start+readingHistoryPageSize).map(({item,index})=>{
    const status = readingHistoryStatus(item,canon);
    const label = {completed:'완료',paused:'중단 · 보관',unknown:'상태 미확인'}[status];
    const dates = [item.startDate,archiveDate(item)].filter(Boolean).join(' ~ ').replace(/-/g,'.');
    return '<article class="card reading-history-item"><div class="reading-history-copy"><header>'+
      '<span class="reading-history-icon">'+icon('book')+'</span><strong>'+esc(item.title || (history.length-index)+'회차 성경 통독')+
      '</strong><span class="reading-history-status" data-status="'+status+'">'+label+'</span></header>'+
      '<p class="reading-history-range">'+esc(readingRangeLabel(item.rangeLabel))+'</p><p class="reading-history-meta">'+
      (Number(item.chaptersCount)||0)+'장 범위'+(dates?' · '+esc(dates):'')+'</p></div>'+
      '<div class="reading-history-actions"><button type="button" class="btn" data-resume-plan="'+item.id+'">'+icon('book')+' 이어서 시작</button>'+
      '<button type="button" class="btn destructive" data-delete-plan="'+item.id+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button></div></article>';
  }).join('');
  return '<section aria-labelledby="reading-history-title"><div class="section-head reading-history-head"><h2 id="reading-history-title">지난 통독 기록</h2>'+
    '<select data-reading-history-year aria-label="통독 기록 연도">'+['',...years].map(year=>'<option value="'+year+'"'+
      (year===readingHistoryYear?' selected':'')+'>'+(year?year+'년':'전체 연도')+'</option>').join('')+'</select></div>'+
    '<div class="reading-history-group">'+records+'</div>'+
    (pages>1?'<nav class="today-record-pages reading-history-pages" aria-label="통독 기록 페이지">'+
      [-1,1].map(step=>'<button type="button" data-reading-history-page="'+step+'" aria-label="'+(step<0?'이전':'다음')+' 페이지" '+
        (readingHistoryPage+step<0||readingHistoryPage+step>=pages?'disabled':'')+'>'+icon(step<0?'left':'right')+'</button>')
        .join('<span aria-live="polite">'+(readingHistoryPage+1)+' / '+pages+' 페이지</span>')+'</nav>':'')+'</section>';
}
document.addEventListener('change',event=>{
  if (!event.target.matches('[data-reading-history-year]')) return;
  readingHistoryYear = event.target.value;
  readingHistoryPage = 0;
  render();
  main.querySelector('[data-reading-history-year]')?.focus({preventScroll:true});
});

function readingPlan(canon,counts,today) {
  const planned = planChapters(canon,state.readingRange);
  const scope = planned.length ? planned : canon;
  const range = state.readingRange;
  const queue = range ? scope.filter(key=>!counts.has(key)) : [];
  const checkedToday = scope.filter(key=>today.has(key)).length;
  const goal = state.readingGoal, slots = Math.max(0,goal-checkedToday);
  const unit = rangeChapterUnit(range);
  const suggestions = queue.slice(0,slots).map(key=>
    '<button class="reading-suggestion" data-open-chapter="'+key+'">'+chapterLabel(key)+' '+icon('arrow')+'</button>').join('');
  const label = range ? chapterLabel(range.start)+(range.start===range.end?'':' ~ '+chapterLabel(range.end)) : '성경 전체 (1,189장)';
  const progress = scope.length-queue.length;
  const percent = scope.length ? (progress/scope.length*100).toFixed(1) : '0.0';

  let periodMeta = '';
  if (range?.targetDate) {
    const todayStr = dateKey();
    let dDayText = '';
    const diffMs = new Date(range.targetDate).getTime() - new Date(todayStr).getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays > 0) dDayText = 'D-' + diffDays;
    else if (diffDays === 0) dDayText = 'D-Day';
    else dDayText = 'D+' + Math.abs(diffDays) + ' (종료)';
    const dateRangeStr = (range.startDate ? range.startDate.replace(/-/g,'.') : '시작') + ' ~ ' + range.targetDate.replace(/-/g,'.');
    periodMeta = '<div class="plan-period-badge"><span>'+icon('calendar')+' '+dateRangeStr+'</span><strong>'+dDayText+'</strong></div>';
  } else {
    const remaining = queue.length;
    const estDays = goal > 0 ? Math.ceil(remaining / goal) : 0;
    const estDate = new Date(Date.now() + estDays * 24 * 60 * 60 * 1000);
    const estDateStr = estDate.getFullYear() + '.' + String(estDate.getMonth() + 1).padStart(2, '0') + '.' + String(estDate.getDate()).padStart(2, '0');
    const startStr = range?.startDate ? range.startDate.replace(/-/g,'.') + ' 시작' : '기간 제한 없음';
    periodMeta = '<div class="plan-period-badge"><span>'+icon('calendar')+' '+startStr+' · 매일 '+goal+unit+' 페이스</span><strong>남은 '+remaining+unit+' · 약 '+estDays+'일 소요 ('+estDateStr+' 완독 예상)</strong></div>';
  }

  const historySection = readingHistorySection(canon);
  if(!range)return '<section class="card reading-plan"><div class="row"><h2>'+icon('book')+' 나의 통독 계획</h2></div>'+
    '<div class="plan-scope row"><div><strong>통독 계획을 설정해 주세요.</strong><p class="muted">시작할 말씀과 하루 읽을 분량을 선택할 수 있어요.</p></div>'+
    '<button type="button" class="btn primary" data-action="edit-reading-range">계획 설정</button></div></section>'+historySection;
  return '<section class="card reading-plan"><div class="row"><h2>'+icon('book')+' 나의 통독 계획</h2><span class="reading-badge">오늘 '+checkedToday+unit+' 체크</span></div>'+
    '<div class="plan-scope row"><div><strong>'+label+'</strong><p class="muted">진행 '+progress+' / '+scope.length+'장 ('+percent+'%)</p></div><button class="btn" data-action="edit-reading-range">계획 설정</button></div>'+
    periodMeta +
    '<div class="plan-progress-bar"><progress max="'+Math.max(1,scope.length)+'" value="'+progress+'" aria-label="통독 진행률"></progress></div>'+
    '<div class="plan-management"><p class="reading-goal-summary muted">하루 '+goal+unit+'</p><div class="plan-management-actions"><button type="button" class="btn" data-pause-plan>'+icon('book')+' 잠시 보관</button><button type="button" class="btn" data-action="archive-reading-plan">'+icon('check')+' 완료 후 보관</button></div></div>'+
    (suggestions?'<section class="reading-suggestions"><h3>'+icon('book')+' 이어 읽을 말씀</h3><div class="reading-suggestion-grid">'+suggestions+'</div></section>':
      '<p class="muted">'+(slots?'성경 본문을 불러오면 추천 장을 볼 수 있어요.':'오늘 목표를 채웠어요.')+'</p>')+'</section>'+
    historySection;
}
function rangeFields(side,key){
 const [book,chapter]=key.split('/');return '<section class="range-choice" data-range-side="'+side+'"><h3>'+side+' 말씀</h3><input type="hidden" data-range-book="'+side+'" value="'+book+'"><input type="hidden" data-range-chapter="'+side+'" value="'+chapter+'"><div class="range-choice-triggers"><button type="button" data-range-open="book">'+esc(titles[book])+icon('down')+'</button><button type="button" data-range-open="chapter">'+chapterNumberLabel(book,chapter)+icon('down')+'</button></div><div class="range-inline-picker" hidden></div></section>';
}
function renderRangePicker(section,mode,scope){
 const side=section.dataset.rangeSide,book=section.querySelector('[data-range-book]').value,chapter=section.querySelector('[data-range-chapter]').value,panel=section.querySelector('.range-inline-picker');panel.hidden=false;
 panel.innerHTML=mode==='book'?'<div class="range-testaments">'+[['old','구약'],['new','신약']].map(([id,label])=>'<button type="button" data-range-scope="'+id+'" aria-pressed="'+(id===(scope||testamentByBook[book]))+'">'+label+'</button>').join('')+'</div><div class="range-picker-grid">'+books.filter(([id])=>testamentByBook[id]===(scope||testamentByBook[book])).map(([id,title])=>'<button type="button" data-range-pick-book="'+id+'" aria-pressed="'+(id===book)+'">'+title+'</button>').join('')+'</div>':'<div class="range-picker-grid">'+chapterNumbers(book).map(number=>'<button type="button" data-range-pick-chapter="'+number+'" aria-pressed="'+(String(number)===chapter)+'">'+chapterNumberLabel(book,number)+'</button>').join('')+'</div>';
}
document.addEventListener('click',async event=>{
 const button=event.target.closest('button');if(!button)return;const section=button.closest('[data-range-side]');
 if(section){const book=section.querySelector('[data-range-book]'),chapter=section.querySelector('[data-range-chapter]');if(button.dataset.rangeOpen)renderRangePicker(section,button.dataset.rangeOpen);if(button.dataset.rangeScope)renderRangePicker(section,'book',button.dataset.rangeScope);if(button.dataset.rangePickBook){book.value=button.dataset.rangePickBook;chapter.value='1';section.querySelector('[data-range-open=book]').innerHTML=esc(titles[book.value])+icon('down');section.querySelector('[data-range-open=chapter]').innerHTML=chapterNumberLabel(book.value,1)+icon('down');renderRangePicker(section,'chapter');}if(button.dataset.rangePickChapter){chapter.value=button.dataset.rangePickChapter;section.querySelector('[data-range-open=chapter]').innerHTML=chapterNumberLabel(book.value,chapter.value)+icon('down');section.querySelector('.range-inline-picker').hidden=true;}}
 if(button.dataset.resumePlan){const item=state.readingHistory.find(item=>item.id===button.dataset.resumePlan);if(!item)return;let range=item.range;if(!range){const labels=readingRangeLabel(item.rangeLabel).split(' ~ '),canon=canonChapters(),start=canon.find(key=>chapterLabel(key)===labels[0]),end=canon.find(key=>chapterLabel(key)===(labels[1]||labels[0]));if(start&&end)range={start,end,startDate:dateKey(),targetDate:''};}if(!range)return notify('이전 기록에 범위 정보가 없어 계획 설정이 필요해요.');if(!await requestRemoval('통독 계획 이어서 시작','선택한 범위와 하루 분량을 다시 적용할까요? 기존 읽기 체크는 유지돼요. 현재 계획은 자동 보관됩니다.','이어서 시작'))return;const old=structuredClone(state);if(state.readingRange)storePausedPlan();state.readingRange=structuredClone(range);state.readingGoal=item.goal||state.readingGoal;state.readingPlanUpdated=new Date().toISOString();if(!await save()){state=old;return;}render();notify('보관한 계획을 다시 적용했어요.');}
 if(button.dataset.deletePlan){if(!await requestRemoval('통독 기록 삭제','보관한 계획만 삭제해요. 읽은 장의 체크는 유지됩니다.'))return;const old=state.readingHistory;state.readingHistory=old.filter(item=>item.id!==button.dataset.deletePlan);if(!await save()){state.readingHistory=old;return;}render();}
 if(button.hasAttribute('data-pause-plan')){if(!await requestRemoval('통독 계획 잠시 보관','현재 범위와 하루 분량을 보관하고 계획 선택을 초기화할까요? 읽은 장의 체크는 유지돼요.','보관'))return;const old=structuredClone(state);storePausedPlan();state.readingRange=null;state.readingPlanUpdated=new Date().toISOString();if(!await save()){state=old;return;}render();}
});
function storePausedPlan(){const range=state.readingRange,canon=canonChapters(),scope=planChapters(canon,range);state.readingHistory??=[];state.readingHistory.unshift({id:'plan-'+newId(),title:'보관한 통독 계획',range:range?structuredClone(range):{start:canon[0],end:canon.at(-1)},goal:state.readingGoal,rangeLabel:range?chapterLabel(range.start)+' ~ '+chapterLabel(range.end):'성경 전체',startDate:range?.startDate||'',endDate:dateKey(),chaptersCount:scope.length,status:'paused'});}
function showReadingRange() {
  const canon = canonChapters();
  if (!canon.length) return notify('성경 본문을 먼저 불러와 주세요.');
  const range = state.readingRange ?? {start:canon[0],end:canon.at(-1)};
  const startDate = state.readingRange?.startDate ?? dateKey();
  const targetDate = state.readingRange?.targetDate ?? '';
  const hasTarget = Boolean(targetDate);
  dialog('통독 계획 설정','<p class="muted">통독할 성경 범위와 계획 방식을 설정할 수 있어요.</p>'+
    rangeFields('시작',range.start)+rangeFields('끝',range.end)+
    '<div class="plan-mode-tabs" role="tablist">'+
      '<button type="button" class="plan-mode-tab '+(hasTarget?'':'active')+'" data-action="plan-mode-daily">매일 꾸준히 (자유)</button>'+
      '<button type="button" class="plan-mode-tab '+(hasTarget?'active':'')+'" data-action="plan-mode-target">목표 기간 정하기</button>'+
    '</div>'+
    '<div id="plan-mode-daily-panel" '+(hasTarget?'hidden':'')+'>'+
      '<div class="plan-daily-goal"><label for="range-daily-goal">하루 읽을 분량</label><div class="plan-goal-stepper"><button type="button" data-reading-goal-step="-1" aria-label="하루 분량 한 장 줄이기" '+(state.readingGoal<=1?'disabled':'')+'>−</button><div><input type="number" id="range-daily-goal" inputmode="numeric" min="1" max="30" step="1" value="'+state.readingGoal+'" aria-label="하루 읽을 장 수"><span>장</span></div><button type="button" data-reading-goal-step="1" aria-label="하루 분량 한 장 늘리기" '+(state.readingGoal>=30?'disabled':'')+'>＋</button></div></div>'+
      '<label class="field"><span>통독 시작일</span><input type="date" id="range-start-date" value="'+esc(startDate)+'"></label>'+
      '<p class="muted" style="margin-top:6px; font-size:0.8rem;">정해진 마감일 없이 하루 1–30장 중 편한 분량으로 꾸준히 읽어요.</p>'+
    '</div>'+
    '<div id="plan-mode-target-panel" '+(hasTarget?'':'hidden')+'>'+
      '<div class="range-date-fields">'+
        '<label class="field"><span>시작일</span><input type="date" id="range-start-date-target" value="'+esc(startDate)+'"></label>'+
        '<label class="field"><span>목표 완료일</span><input type="date" id="range-target-date" value="'+esc(targetDate)+'"></label>'+
      '</div>'+
      '<p class="muted" style="margin-top:6px; font-size:0.8rem;">목표일까지 남은 D-Day와 일정에 맞춰 진행률이 표시돼요.</p>'+
    '</div>'+
    '<p class="range-error" role="status"></p>'+
    '<div class="row" style="margin-top:16px;"><button type="button" class="btn" data-action="reset-reading-range">성경 전체로</button><button type="button" class="btn primary" data-action="save-reading-range" data-record-icon aria-label="계획 저장" title="계획 저장">'+icon('check')+'</button></div>','reading-plan-editor');
}
function saveReadingRange() {
  const [start,end] = ['시작','끝'].map(side=>modal.querySelector('[data-range-book="'+side+'"]').value+'/'+modal.querySelector('[data-range-chapter="'+side+'"]').value);
  const isTargetMode = modal.querySelector('.plan-mode-tab[data-action="plan-mode-target"]')?.classList.contains('active');
  const startDate = (isTargetMode ? modal.querySelector('#range-start-date-target')?.value : modal.querySelector('#range-start-date')?.value) || dateKey();
  const targetDate = isTargetMode ? (modal.querySelector('#range-target-date')?.value || '') : '';
  const range = {start,end,startDate,targetDate};
  if (!planChapters(canonChapters(),range).length) {
    modal.querySelector('.range-error').textContent = '끝 장은 시작 장과 같거나 뒤에 있어야 해요.';
    return;
  }
  const goal=isTargetMode?state.readingGoal:Number(modal.querySelector('#range-daily-goal').value);
  if(!Number.isInteger(goal)||goal<1||goal>30){modal.querySelector('.range-error').textContent='하루 분량은 1–30장 사이의 정수로 입력해 주세요.';return;}
  if(isTargetMode&&(!validDay(targetDate)||targetDate<startDate)){modal.querySelector('.range-error').textContent='목표 완료일은 시작일과 같거나 뒤의 날짜로 선택해 주세요.';return;}
  setReadingRange(range,goal);
}
function setReadingRange(range,goal=state.readingGoal) {
  state.readingRange = range;
  state.readingGoal = goal;
  state.readingPlanUpdated = new Date().toISOString();
  modal.close();
  save();
  render();
}
modal.addEventListener('change',event=>{
  updateEditorDate(event.target);
  const field = event.target;
  if (field.name==='compare-edition') {
    pendingComparison = pendingComparison.filter(id=>id!==field.value);
    if (field.checked) pendingComparison.push(field.value);
    for (const choice of modal.querySelectorAll('.compare-choice')) {
      const rank = pendingComparison.indexOf(choice.querySelector('input').value)+1;
      choice.querySelector('.compare-order').textContent = rank || '';
    }
    return;
  }
  const side = field.dataset.rangeBook;
  if (!side) return;
  const chapters = chapterNumbers(field.value);
  modal.querySelector('[data-range-chapter="'+side+'"]').innerHTML =
    options(chapters.map(value=>[value,chapterNumberLabel(field.value,value)]),side==='시작'?chapters[0]:chapters.at(-1));
  modal.querySelector('.range-error').textContent = '';
});
function verseActions() {
  if (!chosen.size) return '';
  const markers = indexVerseMarkers();
  const selected = [...chosen].map(key=>verseMark(markers.get(verseAddress(key))?.mark));

  const quickColors = state.quickMarkers || ['#e6bc43','#7cb668','#dc7d9c'];
  const dots = quickColors.map((color, idx) => {
    const isThisColor = selected.length && selected.every(m => m && m.color?.toLowerCase() === color.toLowerCase());
    return '<button type="button" class="marker-dot-btn '+(isThisColor?'active':'')+'" data-action="apply-dot-marker" data-preset="'+idx+
      '" style="background:'+color+';" aria-label="'+(idx+1)+'번 형광펜 바로 칠하기" title="'+(idx+1)+'번 형광펜"></button>';
  }).join('');

  return '<div class="selection verse-actions" aria-label="선택한 구절 메뉴"><div class="verse-actions-top">'+
    '<span class="compact">'+chosen.size+'절 선택</span><button class="icon-action" data-action="clear" aria-label="선택 해제">'+icon('close')+'</button></div>'+
    '<div class="verse-actions-row verse-actions-main">'+
    '<div class="quick-marker-palette" role="group" aria-label="퀵 형광펜">'+
      dots+
      '<button type="button" class="marker-dot-more" data-action="highlight" aria-haspopup="dialog" aria-label="형광펜 상세 설정">'+icon('down')+'</button>'+
    '</div>'+
    '<button class="btn" data-action="note">메모</button>'+
    '<button type="button" class="btn icon-action" data-action="copy-verses" aria-label="구절 복사" title="구절 복사">'+icon('copy')+'</button>'+
    '<button class="btn primary" data-action="attach">묵상에 담기</button></div>'+
    '<div class="verse-actions-row study-shortcuts"><button type="button" class="btn" data-study-preview="commentary">'+icon('studyComment')+'주석 보기</button>'+
    '<button type="button" class="btn" data-study-preview="original">'+icon('studyAnalysis')+'원전분해 보기</button>'+
    '<button type="button" class="btn" data-action="add-verse-illustration">삽화 추가</button></div></div>';
}
function stepCalendarMonth(delta) {
  if(view!=='calendar')return;
  const nextMonth=new Date(month+'-01T12:00:00');
  nextMonth.setMonth(nextMonth.getMonth()+delta);
  if(nextMonth.getFullYear()<1||nextMonth.getFullYear()>9999)return;
  selectedDay=dateKey(nextMonth);
  month=selectedDay.slice(0,7);
  render();
}
function calendarScreen() {
  const [year,num] = month.split('-').map(Number), today = dateKey();
  const start = new Date(month+'-01T12:00:00'), last = new Date(start);last.setMonth(last.getMonth()+1,0);const end=last.getDate();
  const monthPrefix = month+'-';
  const prayersByDay = new Map(), marksByDay = new Map(), undated = [];
  for (const prayer of state.prayers) {
    if (!prayer.day) { undated.push(prayer); continue; }
    if (!prayer.day.startsWith(monthPrefix)) continue;
    if (!prayersByDay.has(prayer.day)) prayersByDay.set(prayer.day,[]);
    prayersByDay.get(prayer.day).push(prayer);
  }
  for (const record of recordRows()) {
    if (!record.day?.startsWith(monthPrefix)) continue;
    if (!marksByDay.has(record.day)) marksByDay.set(record.day,[]);
    marksByDay.get(record.day).push(record);
  }
  let days = '<span class="dow">일</span><span class="dow">월</span><span class="dow">화</span><span class="dow">수</span><span class="dow">목</span><span class="dow">금</span><span class="dow">토</span>'+'<span></span>'.repeat(start.getDay());
  let recordedDays = 0;
  for (let day=1; day<=end; day++) {
    const key = monthPrefix+String(day).padStart(2,'0'), journal = state.journal[key];
    const hasJournal = journalsOn(key).some(([,entry])=>hasJournalContent(entry));
    const hasDailyNote = Boolean(state.dailyNotes[key]);
    const hasReading = checkedChaptersOn(key).size>0;
    const hasTorah = torahNoteExists(key);
    const showChecks=hasReading||hasTorah;
    const readingPending=showChecks&&!hasReading&&key<=today;
    const torahPending=showChecks&&!hasTorah&&key<=today;
    const items = prayersByDay.get(key) ?? [];
    const thoughtCount = items.filter(item=>item.kind==='thought').length;
    const prayerCount = items.length-thoughtCount;
    const hasMarks = marksByDay.has(key);
    if (hasReading || hasTorah) recordedDays++;
    const hebrewCell = hebrewDayCell(key,day);
    const label = longDate(key)+(hebrewCell.label?' · '+hebrewCell.label:'')+(journal?.done?' QT 완료':hasJournal?' 묵상 노트 있음':'')+
      (hasDailyNote?' 말씀 묵상 있음':'')+(hasTorah?' 토라포션 기록 있음':torahPending?' 토라포션 기록 없음':'')+(hasReading?' 성경 읽기 기록 있음':readingPending?' 성경 읽기 기록 없음':'')+(prayerCount?' 기도 '+prayerCount+'건':'')+
      (thoughtCount?' 생각 노트 '+thoughtCount+'건':'')+(hasMarks?' 구절 메모 또는 표시 있음':'');
    days += '<button class="day" data-day="'+key+'" aria-pressed="'+(key===selectedDay)+'" '+
      (hasReading?'data-qt-record ':'')+(key===today?'aria-current="date" ':'')+'aria-label="'+label+'">'+hebrewCell.markup+
      '<span class="calendar-day-marks" aria-hidden="true">'+(hasReading?'<i class="calendar-mark calendar-mark-reading"></i>':readingPending?'<i class="calendar-mark calendar-mark-pending"></i>':'')+
      (hasTorah?'<i class="calendar-mark calendar-mark-torah"></i>':torahPending?'<i class="calendar-mark calendar-mark-torah calendar-mark-pending"></i>':'')+'</span></button>';
  }
  const shortcuts=[['hebrew-guide','book','유대력'],['torah-schedule','calendar','토라 일정'],['newyear','yearVerse','새해 말씀']];
  return '<nav class="calendar-shortcuts" aria-label="캘린더 바로가기">'+shortcuts.map(([route,glyph,label])=>
      '<button type="button" class="btn calendar-shortcut" data-nav="'+route+'"><span class="calendar-shortcut-icon">'+icon(glyph)+'</span><span>'+label+'</span></button>'
    ).join('')+'</nav>'+
    '<div class="calendar-layout"><section class="card calendar-month"><header class="row calendar-month-header">'+
    '<div><p class="muted">'+year+'년</p><h2>'+num+'월</h2></div><div class="calendar-month-actions">'+
    '<button type="button" class="btn calendar-date-search" data-action="calendar-date-search" aria-label="날짜 검색">'+icon('search')+'</button>'+
    '<div class="calendar-month-stepper" role="group" aria-label="월 이동">'+
    '<button type="button" class="btn" data-month="-1" aria-label="이전 달">'+icon('left')+'</button>'+
    '<button type="button" class="btn" data-action="calendar-today">오늘</button>'+
    '<button type="button" class="btn" data-month="1" aria-label="다음 달">'+icon('right')+'</button></div></div></header>'+
    hebrewOptions()+
    '<div class="calendar'+(hebrewEnabled()?' with-hebrew':'')+'">'+days+'</div><footer class="calendar-legend"><span><i class="calendar-mark calendar-mark-reading"></i> 묵상·읽기</span>'+
    '<span><i class="calendar-mark calendar-mark-torah"></i> 토라포션</span><span>기록 '+recordedDays+'일</span></footer></section>'+
    '<div>'+hebrewDayDetail(selectedDay)+calendarDaySummary(selectedDay)+
    (undated.length?'<details class="undated-prayers"><summary>날짜 미기록 기도·생각 '+undated.length+'건</summary>'+
      undated.map(prayer=>calendarPrayer(prayer)).join('')+'</details>':'')+'</div></div>';
}
function calendarDetail(symbol,label,meta,content) {
  return '<details class="day-detail'+(symbol==='check'?' calendar-chapter-detail':'')+'" open><summary><span class="day-detail-label"><span class="day-detail-icon">'+icon(symbol)+'</span>'+label+'</span>'+
    (meta?'<span class="day-detail-meta">'+esc(meta)+'</span>':'')+'</summary>'+
    '<div class="day-detail-body">'+content+'</div></details>';
}
function calendarText(value) {
  return value?'<div class="day-detail-copy">'+value.split(/\r?\n[ \t]*(?:\r?\n)+/)
    .map(paragraph=>'<p class="day-detail-text">'+esc(paragraph)+'</p>').join('')+'</div>':'';
}
function calendarItemActions(edit,remove) {
  return '<div class="item-actions card-actions">'+(edit?'<button type="button" class="text-action" '+edit+' data-record-icon aria-label="수정" title="수정">'+icon('edit')+'</button>':'')+
    (remove?'<button type="button" class="text-action destructive" '+remove+' data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button>':'')+'</div>';
}
function calendarPrayer(prayer) {
  const thought = prayer.kind==='thought';
  return '<article class="day-detail-item calendar-note-card tappable-card" data-calendar-record="'+(thought?'thought:':'prayer:')+esc(prayer.id)+'">'+cardHit(thought?'생각 기록 열기':'기도 기록 열기','data-nav="prayer/'+prayer.id+'"')+
    (thought?thoughtCopy(prayer):'<strong>'+esc(prayer.title)+'</strong>'+(noteRichBody(prayer.body,prayer.bodyFormat)||calendarText(prayer.body))+
      (prayer.answer?'<span class="muted">응답 기록</span>'+(noteRichBody(prayer.answer,prayer.answerFormat)||calendarText(prayer.answer)):''))+
    calendarItemActions('data-prayer="'+prayer.id+'"','data-delete-prayer="'+prayer.id+'"')+'</article>';
}
function calendarDaySummary(day) {
  const journals=journalsOn(day).some(([,entry])=>hasJournalContent(entry));
  return '<section class="calendar-summaries day-summary" data-date="'+day+'" aria-label="'+longDate(day)+' 기록">'+
    torahCalendarCard(day)+todayRecords(day,true)+
    (!journals?'<button type="button" class="btn calendar-add-journal" data-nav="journal/'+day+'">'+icon('edit')+' 묵상 노트 쓰기</button>':'')+'</section>';
}
const recordFilters = {all:'전체',highlight:'형광펜',note:'메모',journal:'묵상 기록'};
function markKinds(mark) {
  const kinds = [];
  if (mark.color || mark.highlight || mark.underline) kinds.push('highlight');
  if (mark.note) kinds.push('note');
  if (mark.journal) kinds.push('journal');
  return kinds;
}
function compareRecordTime(a,b){return (a.day||'').localeCompare(b.day||'') || (a.recordAt||'').localeCompare(b.recordAt||'');}
function markerRecordDay(){return view==='torah'?(selectedTorahDay||dateKey()):dateKey();}
function activeVerseMarkers(){
 if(view!=='torah')return indexVerseMarkers();
 const day=markerRecordDay(),result=new Map();
 for(const entry of Object.values(state.highlightHistory||migrateMarkerHistory(state.marks))){
  if(entry.day!==day||!validMarkerHistory(entry))continue;
  const appearance=entry.appearance,address=verseAddress(entry.ref);
  const mark={markDay:day,...(appearance.style==='fill'?{highlight:appearance.color}:{underline:appearance})};
  const keys=Object.keys(state.marks).filter(ref=>verseAddress(ref)===address&&state.marks[ref].markDay===day);
  result.set(address,{mark,keys});
 }
 return result;
}
function markerHistoryId(day,ref){return (day||'undated')+'|'+verseAddress(ref);}
function migrateMarkerHistory(marks){const result={};for(const [ref,mark] of Object.entries(marks||{})){if(!validRef(ref)||!verseMark(mark))continue;const id=markerHistoryId(mark.markDay,ref);result[id]={ref,day:mark.markDay||'',appearance:verseMark(mark),group:mark.group||id,at:mark.markAt||''};}return result;}
function validMarkerHistory(item){return isObject(item)&&validRef(item.ref)&&(item.day===''||validDay(item.day))&&isObject(item.appearance)&&validColor(item.appearance.color)&&(item.appearance.style==='fill'||Object.hasOwn(markStyles,item.appearance.style))&&typeof item.group==='string'&&typeof item.at==='string';}
function historyActionKey(row){return row.mark.historyKeys?.length?'history:'+encodeURIComponent(row.mark.historyKeys[0]):row.key;}
function recordRows() {
  const groups = new Map(), rows = new Map();
  const add = (key,verses,day,mark,noteKey,journalDay,recordAt) => {
    const id = [key,verses.join(','),day,mark.journal?'journal/'+journalDay:mark.note?'note/'+noteKey:'mark'].join('/');
    const row = rows.get(id) ?? {key,verses,day,mark:{},recordAt};
    Object.assign(row.mark,mark);
    if (noteKey) row.noteKey = noteKey;
    if (journalDay) row.journalDay = journalDay;
    rows.set(id,row);
  };
  for (const [key,mark] of Object.entries(state.marks)) {
    for(const memo of verseMemoEntries(mark))add(key,noteVerseNumbers(key,memo),memo.noteDay,{note:memo.note,noteFormat:memo.noteFormat},memo.id?key+'|'+memo.id:key,undefined,memo.noteAt);
  }
  for(const [id,item] of Object.entries(state.highlightHistory||migrateMarkerHistory(state.marks))){
    if(!validMarkerHistory(item))continue;
    const group=[item.day,item.group,item.ref.slice(0,item.ref.lastIndexOf('/')),item.appearance.style,item.appearance.color].join('|');
    if(!groups.has(group))groups.set(group,[]);groups.get(group).push([id,item]);
  }
  for(const entries of groups.values()){
    entries.sort((a,b)=>verseNumber(a[1].ref)-verseNumber(b[1].ref));const item=entries[0][1],appearance=item.appearance;
    add(item.ref,entries.map(([,entry])=>verseNumber(entry.ref)),item.day,appearance.style==='fill'?{highlight:appearance.color,historyKeys:entries.map(([id])=>id)}:{underline:appearance,historyKeys:entries.map(([id])=>id)},undefined,undefined,item.at);
  }
  for (const [day, entry, noteId] of allJournalEntries()) {
    if (!hasJournalContent(entry)) continue;
    const validRefs = (entry.verses || []).filter(validRef);

    const chMap = new Map();
    for (const ref of validRefs) {
      const {edition, book, chapter, verse} = readRef(ref);
      const chKey = [edition, book, chapter].join('/');
      if (!chMap.has(chKey)) chMap.set(chKey, []);
      chMap.get(chKey).push(verse);
    }

    const firstRef = validRefs[0] || (state.reader.edition ? state.reader.edition + '/JHN/1/1' : 'krv/JHN/1/1');
    const chSummaries = [...chMap.entries()].map(([chKey, vNums]) => {
      vNums.sort((a,b) => a - b);
      return selectionReference(chKey + '/' + vNums[0], vNums);
    });
    const combinedRefTitle = chSummaries.join(', ');

    add(firstRef, validRefs.map(ref => readRef(ref).verse), day, {
      journal: true,
      journalTitle: entry.title,
      journalReflection: entry.reflection,
      reflectionFormat: entry.reflectionFormat,
      journalDone: entry.done,
      combinedRefTitle,
      allRefs: validRefs
    }, undefined, day+(noteId?'/'+noteId:''),entry.recordAt||entry.created);
  }
  for(const [day,note] of Object.entries(state.torahNotes)){
    if(!torahNoteExists(day))continue;
    const portion=torahDays[day],edition=state.reader.edition;
    const refs=edition?torahAddresses(portion).map(address=>edition+'/'+address).filter(ref=>validRef(ref)&&verseText(ref)):[];
    const first=refs[0]||[edition||'krv','GEN',1,1].join('/');
    add(first,refs.map(ref=>readRef(ref).verse),day,{journal:true,torah:true,journalTitle:portion?.name||'토라포션',journalReflection:note.body,reflectionFormat:note.reflectionFormat,allRefs:refs},undefined,'torah/'+day,note.recordAt||note.updated);
  }
  return [...rows.values()].sort((left,right)=>compareRecordTime(right,left));
}
function highlightDeleteButton(key) {
  return '<button type="button" class="text-action record-color-edit" data-edit-record-color="'+key+'">'+icon('marker')+' 색상 변경</button><button type="button" class="text-action destructive" data-delete-highlight="'+key+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button>';
}
function highlightRecord(key) {
  return recordRows().find(row=>verseMark(row.mark)&&(key.startsWith('history:')?row.mark.historyKeys?.includes(decodeURIComponent(key.slice(8))):row.key===key));
}
function showRecordHighlightColor(key){
  const record=highlightRecord(key);if(!record)return;
  const current=verseMark(record.mark)?.color;if(!validColor(current))return;
  const colors=state.highlightPalette??[...new Set([...(state.quickMarkers||[]),...Object.values(markerColors)].filter(validColor))];
  dialog('형광펜 색상 변경','<p class="record-color-reference">'+esc(selectionReference(record.key,record.verses))+' · '+record.verses.length+'구절</p><div class="record-color-swatches" role="group" aria-label="형광펜 색상">'+colors.map((color,index)=>'<button type="button" data-record-color-swatch="'+color+'" style="--swatch:'+color+'" aria-label="색상 '+(index+1)+'" aria-pressed="'+(color.toLowerCase()===current.toLowerCase())+'">'+icon('check')+'</button>').join('')+'</div><button type="button" class="palette-edit-link" data-edit-highlight-palette="'+key+'">'+icon('edit')+' 색상 편집</button><label class="record-custom-color"><span>직접 색상 선택</span><input type="color" id="record-highlight-color" value="'+current+'"></label><div class="record-color-preview" data-record-color-key="'+key+'" aria-label="색상 미리보기"></div><p class="muted record-color-hint">선택한 묶음의 색상만 바뀌며 표시 방식과 기록 날짜는 유지돼요.</p><footer class="record-color-actions"><button type="button" class="btn" data-action="close-dialog">취소</button><button type="button" class="btn primary" data-save-record-color="'+key+'">색상 적용</button></footer>','record-highlight-color');
  previewRecordHighlightColor();
}
let paletteReturnKey='',paletteDraft=[];
function renderHighlightPalette(){
  dialog('자주 쓰는 형광펜 색상','<p class="muted">색상칸을 눌러 바꾸고 저장하세요. 기존 구절의 색상은 바뀌지 않아요.</p><div class="palette-edit-grid">'+paletteDraft.map((color,index)=>'<div class="palette-edit-cell"><label><input type="color" data-palette-slot="'+index+'" value="'+color+'" aria-label="'+(index+1)+'번 색상 수정"><span>'+(index+1)+'</span></label><button type="button" data-palette-remove="'+index+'" aria-label="색상 삭제">'+icon('close')+'</button></div>').join('')+'</div><div class="palette-editor-footer"><button type="button" class="btn" data-palette-add '+(paletteDraft.length>=12?'disabled':'')+'>색상 추가</button><button type="button" class="btn primary" data-palette-save data-record-icon aria-label="팔레트 저장" title="팔레트 저장">'+icon('check')+'</button></div>','highlight-palette-editor');
}
document.addEventListener('change',event=>{if(event.target.dataset.paletteSlot!==undefined&&validColor(event.target.value))paletteDraft[Number(event.target.dataset.paletteSlot)]=event.target.value;});
document.addEventListener('click',async event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.editHighlightPalette){paletteReturnKey=button.dataset.editHighlightPalette;paletteDraft=[...(state.highlightPalette??[...new Set([...(state.quickMarkers||[]),...Object.values(markerColors)].filter(validColor))])];renderHighlightPalette();}
  if(button.hasAttribute('data-palette-add')){if(paletteDraft.length<12)paletteDraft.push('#c9d9e9');renderHighlightPalette();}
  if(button.dataset.paletteRemove!==undefined){if(!await requestRemoval('팔레트 색상 삭제','이 색상을 자주 쓰는 색상에서 뺄까요? 기존 형광펜 기록은 유지돼요.'))return;paletteDraft.splice(Number(button.dataset.paletteRemove),1);renderHighlightPalette();}
  if(button.hasAttribute('data-palette-save')){const old=state.highlightPalette;state.highlightPalette=[...new Set(paletteDraft.filter(validColor))];button.disabled=true;if(!await save()){state.highlightPalette=old;button.disabled=false;return;}showRecordHighlightColor(paletteReturnKey);notify('형광펜 팔레트를 저장했어요.');}
});
function previewRecordHighlightColor(){
  const field=modal.querySelector('#record-highlight-color'),preview=modal.querySelector('[data-record-color-key]');
  if(!field||!preview||!validColor(field.value))return;
  const record=highlightRecord(preview.dataset.recordColorKey);if(!record)return;
  const appearance=verseMark(record.mark);
  const mark=appearance.style==='fill'?{highlight:field.value}:{underline:{...appearance,color:field.value}};
  preview.innerHTML=recordPassage(record.key,record.verses).map(([verse,body])=>'<p><span>'+verse+'</span><span>'+markedText(body,mark)+'</span></p>').join('')||'<p>'+markedText('선택한 색상이 여기에 미리 보여요.',mark)+'</p>';
  modal.querySelectorAll('[data-record-color-swatch]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.recordColorSwatch.toLowerCase()===field.value.toLowerCase())));
}
async function recolorRecordHighlight(key,color){
  const record=highlightRecord(key);if(!record||!validColor(color))return;
  if(record.mark.historyKeys?.length)return editHistoricalHighlight(record,color);
  const prefix=record.key.slice(0,record.key.lastIndexOf('/'));
  const addresses=new Set(record.verses.map(verse=>verseAddress(prefix+'/'+verse)));
  const previous=Object.entries(state.marks).filter(([ref,mark])=>addresses.has(verseAddress(ref))&&verseMark(mark)).map(([ref,mark])=>[ref,structuredClone(mark)]);
  if(!previous.length)return;
  const button=modal.querySelector('[data-save-record-color]');if(button)button.disabled=true;
  for(const [ref] of previous){
    const mark=state.marks[ref];
    if(mark.underline)mark.underline={...mark.underline,color};
    else {mark.highlight=color;delete mark.color;}
  }
  if(!await save()){for(const [ref,mark] of previous)state.marks[ref]=mark;if(button)button.disabled=false;return;}
  lastMarkerEdit=previous;
  modal.close();render();notify('형광펜 색상을 변경했어요.','되돌리기','undo-marker');
}
async function editHistoricalHighlight(record,color){
 const previousMarks=structuredClone(state.marks),previousHistory=structuredClone(state.highlightHistory||{});
 const ids=record.mark.historyKeys||[];
 for(const id of ids){const entry=state.highlightHistory[id];if(!entry)continue;if(color)entry.appearance={...entry.appearance,color};else delete state.highlightHistory[id];
  for(const [ref,mark] of Object.entries(state.marks)){if(verseAddress(ref)!==verseAddress(entry.ref)||(mark.markDay||'')!==entry.day)continue;if(!color)setVerseMark(ref,undefined);else if(mark.underline)mark.underline={...mark.underline,color};else if(verseMark(mark)){mark.highlight=color;delete mark.color;}}
 }
 if(!await save()){state.marks=previousMarks;state.highlightHistory=previousHistory;return;}
 lastMarkerEdit=Object.entries(previousMarks);lastMarkerHistory=previousHistory;
 modal.close();render();notify(color?'이 날짜의 형광펜 색상을 변경했어요.':'이 날짜의 형광펜 기록을 삭제했어요.');
}
function confirmHighlightRemoval(key) {
  const record = highlightRecord(key);
  if (!record) return;
  dialog('말씀 표시 삭제','<p>'+esc(selectionReference(record.key,record.verses))+'의 형광펜 또는 밑줄을 지울까요?</p>'+
    '<div class="row"><button class="btn" value="cancel">취소</button><button type="button" class="btn danger" data-remove-highlight="'+key+'" data-record-icon aria-label="삭제 확인" title="삭제 확인">'+icon('trash')+'</button></div>');
}
function recordPassage(key,verses) {
  const {edition,book,chapter} = readRef(key);
  const passage = data[edition]?.[book]?.[chapter];
  return verses.filter(verse=>passage?.[verse]).map(verse=>[verse,passage[verse]]);
}
function renderRecordCard(item) {
  const {key,verses,day,mark,noteKey,journalDay} = item;

  const kindClass = mark.torah ? 'torah' : mark.journal ? 'journal' : mark.note ? 'note' : 'highlight';
  const markKind = mark.torah ? '토라포션' : mark.journal ? '묵상 노트' : mark.note ? '메모' : '형광펜';

  let content = '';
  let badgeTitle = '';

  if (mark.journal) {
    const hasRefs = Boolean(mark.allRefs?.length);
    badgeTitle=mark.torah?esc(torahDays[day]?torahRangeLabel(torahDays[day]):mark.journalTitle||'토라포션'):hasRefs?esc(groupedPassageRefs(mark.allRefs).map(group=>passageGroupLabel(group,false)).join(' · ')):esc(mark.journalTitle||'나의 묵상');
    const versesHtml=hasRefs&&!mark.torah?'<div class="record-journal-passages">'+journalPassageMarkup(mark.allRefs)+'</div>':'';

    let reflectionHtml = '';
    if (mark.journalReflection?.trim()) {
      reflectionHtml = '<div class="record-journal-content">'+
        (mark.journalTitle ? '<h4 class="record-journal-title">'+esc(mark.journalTitle)+'</h4>' : '')+
        '<div class="record-journal-text'+(mark.torah?' record-torah-reflection':'')+'">'+(noteRichBody(mark.journalReflection,mark.reflectionFormat)||esc(mark.journalReflection))+'</div>'+
      '</div>';
    } else if (mark.journalTitle) {
      reflectionHtml = '<div class="record-journal-content">'+
        '<h4 class="record-journal-title">'+esc(mark.journalTitle)+'</h4>'+
      '</div>';
    }

    content = versesHtml + reflectionHtml;
    if(mark.torah){
      const portion=torahDays[day];
      const portionName=portion?.name||mark.journalTitle||'토라포션';
      const range=portion?torahRangeLabel(portion):hasRefs?groupedPassageRefs(mark.allRefs).map(group=>passageGroupLabel(group,false)).join(' · '):'';
      badgeTitle=esc(range||'토라포션');
      content='<div class="record-torah-range"><p class="record-torah-portion-name">'+icon('book')+'<span>'+esc(portionName)+' </span>'+'</p></div>'+
        '<section class="record-torah-note"><span>'+icon('edit')+' 나의 묵상</span><div class="record-journal-text">'+(noteRichBody(mark.journalReflection,mark.reflectionFormat)||esc(mark.journalReflection||''))+'</div></section>';
    }
  } else if (mark.note) {
    const passage = recordPassage(key,verses);
    const excerpt = passage.length?passage.map(([number,body])=>
      '<span class="record-verse"><span class="record-verse-number">'+number+'절</span>'+markedText(body,mark)+'</span>').join('')
      : markedText(savedVerseText(key),mark);
    badgeTitle = esc(selectionReference(key,verses))+' · '+esc(editionLabel(readRef(key).edition));
    content = '<blockquote class="calendar-quote-body">'+excerpt+'</blockquote>'+
      '<div class="record-note-content">'+
        '<span class="record-note-label">💬 메모</span>'+
        '<p class="record-note-body">'+esc(mark.note)+'</p>'+
      '</div>';
  } else {
    const passage = recordPassage(key,verses);
    const excerpt = passage.length?passage.map(([number,body])=>
      '<span class="record-verse"><span class="record-verse-number">'+number+'절</span>'+markedText(body,mark)+'</span>').join('')
      : markedText(savedVerseText(key),mark);
    badgeTitle = esc(selectionReference(key,verses))+' · '+esc(editionLabel(readRef(key).edition));
    content = '<blockquote class="calendar-quote-body">'+excerpt+'</blockquote>';
  }

  return '<article class="calendar-mark-card tappable-card '+kindClass+'">'+
    (mark.torah?cardHit('토라포션 본문 읽기','data-nav="torah/'+day+'"'):verseText(key)?cardHit('본문에서 읽기','data-visit="'+key+'"'):'')+
    '<div class="row calendar-mark-header">'+
    '<span class="reading-badge">'+badgeTitle+'</span>'+
    '<div class="row calendar-mark-meta" style="gap:5px; align-items:center; flex-shrink:0; white-space:nowrap;">'+
    (day?'<time class="muted" style="font-size:0.75rem;" datetime="'+day+'">'+shortDate(day)+'</time>':'')+
    '<span class="mark-kind-pill '+kindClass+'">'+markKind+'</span>'+
    '</div></div>'+
    content+
    '<div class="row calendar-mark-footer">'+
    (mark.allRefs?.length ? '<span class="note-link">본문에서 읽기 '+icon('arrow')+'</span>' : '<span></span>')+
    '<div class="item-actions card-actions">'+
    (mark.torah?'<button type="button" class="btn" data-edit-torah-page="'+day+'" data-record-icon aria-label="수정" title="수정">'+icon('edit')+'</button>':journalDay ? '<button type="button" class="btn" data-edit-journal="'+journalDay.split('/')[0]+'" data-journal-note="'+(journalDay.split('/')[1]||'')+'" data-record-icon aria-label="수정" title="수정">'+icon('edit')+'</button>' : '')+
    (mark.torah?'<button type="button" class="text-action destructive" data-delete-torah="'+day+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button>':mark.journal&&journalDay?'<button type="button" class="text-action destructive" data-delete-journal="'+journalDay.split('/')[0]+'" data-journal-note="'+(journalDay.split('/')[1]||'')+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button>':'')+
    (noteKey ? '<button type="button" class="btn" data-edit-verse-note="'+noteKey+'" data-record-icon aria-label="수정" title="수정">'+icon('edit')+'</button><button type="button" class="text-action destructive" data-delete-note="'+noteKey+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button>' : '')+
    (!mark.journal && verseMark(mark) ? highlightDeleteButton(historyActionKey(item)) : '')+
    '</div></div></article>';
}
function recordList(rows = recordRows()) {
  const matching = rows.filter(({key,day,mark}) => {
    const {edition,book} = readRef(key);
    const matchesFilter = filter==='all' || markKinds(mark).includes(filter);
    return matchesFilter &&
      (!recordSelection.edition || edition===recordSelection.edition) &&
      (!recordSelection.book || book===recordSelection.book) &&
      (!recordSelection.year || (day?.slice(0,4) ?? 'undated')===recordSelection.year) &&
      (!recordSelection.month || day?.slice(0,7)===recordSelection.month);
  });
  if (oldestRecordsFirst) matching.sort(compareRecordTime);
  const hasFilter = Object.values(recordSelection).some(Boolean);
  const pageSize=6, pages=Math.max(1,Math.ceil(matching.length/pageSize));
  recordPage=Math.min(recordPage,pages-1);
  const pageRows=matching.slice(recordPage*pageSize,(recordPage+1)*pageSize);

  let groupsHtml = '';
  if (matching.length) {
      const dateGroups = new Map();
      for (const item of pageRows) {
        const d = item.day || 'undated';
        if (!dateGroups.has(d)) dateGroups.set(d, []);
        dateGroups.get(d).push(item);
      }
      const dateKeys = [...dateGroups.keys()].sort((a,b) => oldestRecordsFirst ? a.localeCompare(b) : b.localeCompare(a));
      groupsHtml = dateKeys.map(d => {
        const items = dateGroups.get(d);
        const label = d === 'undated' ? '날짜 미기록' : (d.slice(0,4)+'년 '+Number(d.slice(5,7))+'월 '+Number(d.slice(8,10))+'일 ('+['일','월','화','수','목','금','토'][new Date(d+'T12:00:00').getDay()]+')');
        return '<details class="record-group-accordion" open>'+
          '<summary class="record-group-summary">'+
            '<div class="record-group-info">'+
              '<span class="record-group-title">📅 '+esc(label)+'</span>'+
              '<span class="record-group-badge">'+items.length+'건</span>'+
            '</div>'+
            '<span class="record-group-chevron">'+icon('down')+'</span>'+
          '</summary>'+
          '<div class="record-group-items">'+
            items.map(renderRecordCard).join('')+
          '</div>'+
        '</details>';
      }).join('');

  }

  return (hasFilter?'<div class="record-list-tools"><button type="button" class="text-action filter-reset-text" data-action="clear-record-filters">필터 초기화 '+icon('close')+'</button></div>':'')+
    (matching.length ? groupsHtml+recordPagination(pages,matching.length) : '<p class="empty">조건에 맞는 말씀 기록이 없어요.</p>');
}
function recordPagination(pages,total){
  const start=Math.max(0,Math.min(recordPage-2,pages-5));
  const numbers=Array.from({length:Math.min(5,pages)},(_,i)=>start+i);
  return '<nav class="record-pagination" aria-label="말씀 기록 페이지"><span class="record-page-caption">'+total+'건 · '+(recordPage+1)+' / '+pages+'페이지</span><div class="record-page-controls"><button type="button" data-record-page="'+(recordPage-1)+'" '+(recordPage===0?'disabled':'')+' aria-label="이전 페이지">'+icon('left')+'</button>'+numbers.map(page=>'<button type="button" class="record-page-number" data-record-page="'+page+'" aria-label="'+(page+1)+'페이지" '+(page===recordPage?'aria-current="page"':'')+'>'+(page+1)+'</button>').join('')+'<button type="button" data-record-page="'+(recordPage+1)+'" '+(recordPage===pages-1?'disabled':'')+' aria-label="다음 페이지">'+icon('right')+'</button></div></nav>';
}
function showRecordPeriod(year){
  const rows=recordRows(),years=recordPickerItems('year',rows).map(([id])=>id).filter(id=>id!=='undated').sort().reverse();
  year=year||recordSelection.year||years[0]||String(new Date().getFullYear());
  const months=new Set(rows.filter(row=>row.day?.startsWith(year+'-')).map(row=>row.day.slice(0,7)));
  dialog('기록 기간','<div class="record-period-picker"><p class="muted">연도를 고르고 전체 또는 원하는 월을 선택하세요.</p><div class="record-period-years">'+years.map(id=>'<button type="button" data-record-period-year="'+id+'" aria-pressed="'+(id===year)+'">'+id+'년</button>').join('')+'</div><div class="record-period-months"><button type="button" class="period-year-all" data-record-period-value="'+year+'" aria-pressed="'+(recordSelection.year===year&&!recordSelection.month)+'">'+year+'년 전체</button>'+Array.from({length:12},(_,i)=>{const value=year+'-'+String(i+1).padStart(2,'0');return '<button type="button" data-record-period-value="'+value+'" '+(!months.has(value)?'disabled':'')+' aria-pressed="'+(recordSelection.month===value)+'">'+(i+1)+'월</button>';}).join('')+'</div><button type="button" class="period-all" data-record-period-value="">전체 기간 보기</button></div>');
}
let calendarSearchKey;
function personalSearchEntries(calendar=false) {
  const entries = [];
  const add = (type,day,title,body,attribute,value,year = day?.slice(0,4), searchKey=type+':'+value)=>
    entries.push({type,day,year:year || 'undated',title,body,attribute,value,searchKey});
  const refsText = refs=>refs.map(ref=>reference(ref)+' '+verseText(ref)).join('\n');
  for (const [day,entry,noteId] of allJournalEntries()) {
    if (entry.title?.trim() || entry.reflection?.trim() || entry.verses.length || entry.comments?.length) add('journal',day,entry.title || 'QT 묵상',
      [entry.reflection,refsText(entry.verses),...(entry.comments ?? []).map(comment=>comment.body)].filter(Boolean).join('\n'),
      'data-nav',journalRoute(day,noteId));
  }
  for(const [day,note] of Object.entries(state.torahNotes)){if(torahNoteExists(day))add('torah',day,torahDays[day]?.name||'토라포션',note.body||'','data-nav','torah/'+day,undefined,'torah:'+day);}
  for (const [day,note] of Object.entries(state.dailyNotes)) {
    add('daily',day,reference(note.ref),note.body,'data-edit-daily-note',day);
  }
  for (const item of state.prayers) {
    const type = item.kind==='thought'?'thought':'prayer';
    const title = item.title || personalSearchTypes[type];
    add(type,item.day,title,[item.body,item.answer].filter(Boolean).join('\n'),
      'data-nav','prayer/'+item.id,undefined,type+':'+item.id);
    for (const comment of item.comments ?? []) {
      const created = new Date(comment.created);
      const day = Number.isNaN(created.getTime())?item.day:dateKey(created);
      add(type,day,title,comment.body,'data-search-note-thought',item.id+'/'+comment.id);
    }
  }
  for (const item of state.newYear) {
    add('yearly',item.day,item.title,[item.note,refsText(item.refs)].filter(Boolean).join('\n'),
      'data-year-edit',item.id,String(item.year));
  }
  for (const row of recordRows()) {
    if(calendar&&row.mark.journal)continue;
    add('mark',row.day,selectionReference(row.key,row.verses),
      [row.mark.note,...recordPassage(row.key,row.verses).map(([,body])=>body)].filter(Boolean).join('\n'),
      row.noteKey?'data-edit-verse-note':'data-visit',row.noteKey ?? row.key,undefined,'mark:'+(row.noteKey??historyActionKey(row)));
  }
  for (const bundle of state.verseBundles) {
    add('bundle',bundle.day,reference(bundle.verses[0].ref)+' 외 '+bundle.verses.length+'구절',
      bundle.verses.map(verse=>reference(verse.ref)+' '+verse.body).join('\n'),'data-open-verse-bundle',bundle.id);
  }
  return entries.sort((a,b)=>(b.day ?? '').localeCompare(a.day ?? ''));
}
function personalYearLabel(year) {
  return year==='all'?'모든 연도':year==='undated'?'날짜 미기록':year+'년';
}
function renderPersonalSearch() {
  const currentScopedType = pageSearchType(view);
  const type = currentScopedType !== 'all' ? currentScopedType : personalSearchFilters.type;
  const year = personalSearchFilters.year;
  const query = searchText(readerSearchInput.value);
  const isCalendar = view === 'calendar';
  const entries = personalSearchSubmitted ? personalSearchEntries(isCalendar).filter(item=>{
    if (type !== 'all' && item.type !== type) return false;
    if (year !== 'all' && item.year !== year) return false;
    if (item.attribute==='data-search-note-thought') return Boolean(query && searchText(item.body).includes(query));
    return !query || searchText([item.title,item.body,personalSearchTypes[item.type],item.day ?? '',personalYearLabel(item.year)].join(' ')).includes(query);
  }) : [];
  const rows = entries.map(({type,year,day,title,body,attribute,value,searchKey})=>{
    const isAddedThought = attribute==='data-search-note-thought';
    const excerpt = query && body.split('\n').find(line=>searchText(line).includes(query));
    return '<div class="search-result-row"><button type="button" class="record-open search-result" data-personal-hit '+
    (isCalendar&&!isAddedThought&&(validDay(day)||['thought','prayer'].includes(type))
      ?'data-calendar-search-day="'+esc(day||'')+'" data-calendar-search-key="'+esc(searchKey)+'"'
      :attribute+'="'+esc(value)+'"')+'>'+
    '<small class="muted">'+highlightedSearchText(personalSearchTypes[type]+(isAddedThought?' · 덧붙인 생각':'')+' · '+(day ?? personalYearLabel(year)),query)+'</small>'+
    (!isAddedThought&&title===personalSearchTypes[type]?'':'<strong>'+highlightedSearchText(title,query)+'</strong>')+
    '<span>'+highlightedSearchText(excerpt || body,query,searchText,264)+'</span></button></div>';
  }).join('');
  const filterControls = currentScopedType !== 'all'
    ? searchTool('personal-search-year',personalYearLabel(year),'calendar')
    : searchTool('personal-search-type',personalSearchTypes[type],'filter')+searchTool('personal-search-year',personalYearLabel(year),'calendar');
  readerSearchPanel.innerHTML = '<section class="reader-search-group">'+searchToolbar(pageSearchTitle(view),filterControls)+
    '<div class="reader-search-list">'+(rows ||
    '<p class="muted">'+(personalSearchSubmitted?'조건에 맞는 기록이 없어요.':'검색어를 입력해 주세요.')+'</p>')+'</div></section>';
  readerSearchPanel.hidden = false;
}
function openCalendarSearchResult(day,key) {
  closeReaderSearch(false,false);
  if(validDay(day)){
    selectedDay=day;
    month=day.slice(0,7);
    dailyRecordViews.calendar.day=day;
    dailyRecordViews.calendar.page=0;
  }
  calendarSearchKey=key;
  try { render(); } finally { calendarSearchKey=undefined; }
  const record=[...main.querySelectorAll('[data-calendar-record]')].find(el=>el.dataset.calendarRecord===key);
  const area=record||main.querySelector('.calendar-summaries');
  if(!area)return;
  const details=area.closest('details');
  if(details)details.open=true;
  area.tabIndex=-1;
  area.focus({preventScroll:true});
  area.scrollIntoView({block:'center',behavior:'instant'});
  area.classList.add('search-arrival-row');
  setTimeout(()=>area.classList.remove('search-arrival-row'),2600);
}
function showPersonalSearchFilter(key) {
  const years = key==='year'?[...new Set(personalSearchEntries(view==='calendar').map(item=>item.year))]
    .sort((a,b)=>a==='undated'?1:b==='undated'?-1:b.localeCompare(a)):[];
  const options = key==='type'?Object.entries(personalSearchTypes):['all',...years].map(year=>[year,personalYearLabel(year)]);
  dialog(key==='type'?'기록 종류':'기록 연도',
    pickerOptions(options.map(([id,label])=>[key+':'+id,label]),key+':'+personalSearchFilters[key],'data-personal-filter'),
    'personal-search-filter');
}
function choosePersonalSearchFilter(choice) {
  const [key,value] = choice.split(':');
  personalSearchFilters[key] = value;
  personalSearchSubmitted = true;
  modal.close();
  renderPersonalSearch();
  readerSearchPanel.querySelector('[data-action="personal-search-'+key+'"]')?.focus({preventScroll:true});
}
function recordPickerItems(key,rows) {
  if(key==='month') return [...new Set(rows.filter(({day})=>day&&(!recordSelection.year||day.slice(0,4)===recordSelection.year)).map(({day})=>day.slice(0,7)))].sort().reverse().map(id=>[id,id.slice(0,4)+'년 '+Number(id.slice(5))+'월']);
  if (key==='edition') return [...new Set(rows.map(({key})=>readRef(key).edition))].map(id=>[id,editionLabel(id)]);
  if (key==='book') {
    const savedBooks = new Set(rows.map(({key})=>readRef(key).book));
    return books.filter(([book])=>savedBooks.has(book));
  }
  const years = [...new Set(rows.map(({day})=>day?.slice(0,4) ?? 'undated'))];
  return years.map(year=>[year,year==='undated'?'날짜 미기록':year+'년']);
}
const chapterStatsPeriods={week:'주',month:'월',year:'년'};
const chapterStatsDays=['일','월','화','수','목','금','토'];
let chapterStatsPeriod='week';
let chapterStatsDate;
function chapterStatsRange(anchor=new Date((chapterStatsDate||dateKey())+'T12:00:00')) {
  const start=new Date(anchor);
  start.setHours(12,0,0,0);
  if(chapterStatsPeriod==='week')start.setDate(start.getDate()-start.getDay());
  else if(chapterStatsPeriod==='month')start.setDate(1);
  else start.setMonth(0,1);
  const end=new Date(start);
  if(chapterStatsPeriod==='week')end.setDate(end.getDate()+7);
  else if(chapterStatsPeriod==='month')end.setMonth(end.getMonth()+1);
  else end.setFullYear(end.getFullYear()+1);
  return {start,end};
}
function shiftChapterStats(direction) {
  const {start,end}=chapterStatsRange();
  const anchor=direction>0?end:start;
  if(direction<0)anchor.setDate(anchor.getDate()-1);
  const current=chapterStatsRange(new Date());
  chapterStatsDate=anchor>=current.start&&anchor<current.end?undefined:dateKey(anchor);
}
function chapterStatistics() {
  const {start,end}=chapterStatsRange();
  const today=dateKey();
  const week=chapterStatsPeriod==='week',month=chapterStatsPeriod==='month';
  const firstDay=dateKey(start),year=start.getFullYear();
  const last=new Date(end);
  last.setDate(last.getDate()-1);
  const title=week?shortDate(firstDay)+' – '+shortDate(dateKey(last)):month?year+'년 '+(start.getMonth()+1)+'월':year+'년';
  const counts=[];
  for(const day=new Date(start);day<end;day.setDate(day.getDate()+1)){
    const key=dateKey(day);
    const count=new Set(state.chapterLog[key]||[]).size;
    if(week||month)counts.push({label:week?chapterStatsDays[day.getDay()]:day.getDate(),date:shortDate(key),count,current:key===today});
    else {
      const index=day.getMonth();
      counts[index]??={label:(index+1)+'월',date:(index+1)+'월',count:0};
      counts[index].count+=count;
    }
  }
  const total=counts.reduce((sum,day)=>sum+day.count,0);
  const max=Math.max(4,Math.ceil(Math.max(0,...counts.map(({count})=>count))/4)*4);
  const cells=counts.map(({label,date,count,current})=>{
    const description=date+' '+count+'장';
    const dayAttributes=current?' aria-current="date"':'';
    if(week)return '<li class="chapter-stat-bar" aria-label="'+description+'"'+dayAttributes+'><div class="chapter-stat-bar-track"><div class="chapter-stat-bar-fill" style="--level:'+(count/max)+'"><span>'+count+'</span></div></div><span>'+label+'</span></li>';
    const level=count===0?0:count===1?1:count===2?2:count<=4?3:4;
    return '<li class="chapter-stat-day heat-'+level+'" aria-label="'+description+'"'+dayAttributes+'><span>'+label+'</span>'+(count?'<small class="chapter-day-count">'+count+'장</small>':'')+'</li>';
  }).join('');
  const yearlyMax=Math.max(1,...counts.map(({count})=>count));
  const yearChart='<ul class="chapter-year-horizontal" aria-label="월별 체크 장 수">'+counts.map(({label,count})=>
    '<li class="chapter-year-row"><span>'+label+'</span>'+
    '<progress max="'+yearlyMax+'" value="'+count+'" aria-label="'+label+' 읽은 장 수 · '+count+'장"></progress>'+
    '<strong>'+count.toLocaleString('ko-KR')+'장</strong></li>').join('')+'</ul>';
  const chart=week?'<ul class="chapter-stats-week" aria-label="요일별 체크 장 수">'+cells+'</ul>':
    month?'<div class="chapter-stats-weekdays" aria-hidden="true">'+chapterStatsDays.map(label=>'<span>'+label+'</span>').join('')+'</div>'+
      '<ul class="chapter-stats-month" aria-label="날짜별 체크 장 수" style="--start-column:'+(start.getDay()+1)+'">'+cells+'</ul>'+
      '<div class="chapter-heat-legend" aria-label="읽은 장 수 색상 기준">'+['0','1','2','3–4','5+'].map((label,i)=>'<span><i class="heat-'+i+'"></i>'+label+'</span>').join('')+'<small>장</small></div>':
      yearChart;
  return '<section class="chapter-stats-section" aria-labelledby="chapter-stats-title"><header class="row chapter-stats-top"><h2 id="chapter-stats-title">성경 통독 통계</h2>'+
    '<div class="chapter-stats-periods" role="group" aria-label="통계 기간">'+Object.entries(chapterStatsPeriods).map(([key,label])=>
      '<button type="button" data-chapter-stats-period="'+key+'" aria-pressed="'+(key===chapterStatsPeriod)+'">'+label+'</button>').join('')+'</div></header>'+
    '<div class="card chapter-stats" data-period="'+chapterStatsPeriod+'"><div class="row chapter-stats-range"><button type="button" class="btn" data-chapter-stats-step="-1" aria-label="이전 기간">'+icon('left')+'</button>'+
    '<div aria-live="polite"><span>'+title+'</span><strong>'+total.toLocaleString('ko-KR')+'<small>장</small></strong></div>'+
    '<button type="button" class="btn" data-chapter-stats-step="1" aria-label="다음 기간" '+(dateKey(end)>today?'disabled':'')+'>'+icon('right')+'</button></div>'+
    chart+(total?'':'<p class="chapter-stats-empty muted">이 기간에 체크한 장이 없어요.</p>')+'</div></section>';
}
function recordsScreen() {
  return heading('STATISTICS','통계실','장별 묵상 체크 기록을 주·월·년 단위로 확인해 보세요.')+
    '<div class="record-shortcuts stats-shortcuts">'+[
      ['prayers','prayer','기도 노트'],
      ['thoughts','thoughtBulb','생각 노트'],
      ['reading','check','통독 체크'],
    ].map(([route,symbol,label])=>'<button type="button" class="record-shortcut" data-nav="'+route+'">'+icon(symbol)+'<strong>'+label+'</strong></button>').join('')+'</div>'+
    (state.verseBundles.length?'<div class="section-head"><h2>구절 모음</h2></div>'+state.verseBundles.map(bundle=>
      '<article class="card row"><button type="button" class="record-open" data-open-verse-bundle="'+bundle.id+'">'+
      '<strong>'+esc(reference(bundle.verses[0].ref))+' · '+bundle.verses.length+'구절</strong>'+
      '<span class="muted">'+esc(bundle.day)+'</span></button><button type="button" class="text-action destructive" '+
      'data-remove-verse-bundle="'+bundle.id+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button></article>').join(''):'')+
    chapterStatistics()+bookChecksSection();
}
function settingsScreen() {
  const tabs = Object.entries(settingsSections).map(([id,[label]])=>
    '<button type="button" data-settings-section="'+id+'" aria-pressed="'+(id===settingsSection)+'">'+label+'</button>').join('');
  return heading('MY NOTEBOOK','저장과 설정','묵상 노트는 이 기기에 저장돼요.')+
    '<nav class="settings-tabs" aria-label="설정 분류">'+tabs+'</nav>'+settingsSections[settingsSection][1]();
}
function backupSettings() {
  const ghToken = localStorage.getItem('logbible-gh-token') || '';
  const ghRepo = ghCloudRepo;
  const ghUser = localStorage.getItem('logbible-gh-user') || '';
  const ghAuto = localStorage.getItem('logbible-gh-auto') !== 'false';
  const isConnected = Boolean(ghToken && ghUser && ghAuto);

  return '<div class="section-head"><h2>기록 백업</h2></div><section class="card stack"><p>백업 파일에 묵상, 토라포션 묵상, 날짜별 오늘의 말씀, 말씀 묵상, 기도, 새해 말씀, 구절 표시와 구절 모음, 장별 묵상 체크, 일독 계획, 직접 수정한 직역과 단어 뜻, 화면 설정이 담겨요. 직접 가져온 성경 본문은 별도로 다시 가져와야 해요. 새 기기에서는 같은 웹앱을 열고 이 파일을 가져오세요.</p><p class="muted">마지막 내보내기 · '+(state.backup?esc(new Date(state.backup).toLocaleString('ko-KR')):'아직 내보낸 기록이 없어요')+'</p><button class="btn primary" data-action="export">전체 백업 내보내기</button><button class="btn" data-action="import">백업 파일 가져오기</button><input id="backup-file" type="file" accept=".json,application/json" hidden><p class="muted">백업 파일에는 개인 묵상이 들어 있어요. 나만 접근할 수 있는 곳에 보관해 주세요.</p></section>'+
    '<div class="section-head"><h2>클라우드 자동 동기화</h2></div>'+
    '<section class="gh-card">'+
    '<div class="gh-header"><div><h3>GitHub 비공개 클라우드</h3></div>'+
    '<span class="gh-badge '+(isConnected?'':'off')+'">'+(isConnected?'자동 동기화 켜짐':!ghToken || !ghUser?'연결 설정 필요':'자동 동기화 꺼짐')+'</span></div>'+
    '<div id="gh-device-list" class="gh-device-list" aria-live="polite">'+ghDeviceMarkup()+'</div>'+
    '<div class="field"><span>깃허브 개인 토큰 (PAT)</span><input class="gh-input" id="gh-token-input" type="password" placeholder="ghp_..." value="'+esc(ghToken)+'" autocomplete="off" spellcheck="false"></div>'+
    '<div class="field"><span>사용자 파일명</span><input class="gh-input" id="gh-user-input" type="text" placeholder="사용하실 이름 영문 입력" value="'+esc(ghUser)+'" autocomplete="off" spellcheck="false"><p class="muted">기록 구분을 위한 영문 이름을 입력하세요. 같은 이름을 쓰는 기기끼리 자동으로 이어져요.</p></div>'+
    '<label class="gh-switch"><input type="checkbox" id="gh-auto-toggle" '+(ghAuto?'checked':'')+' data-action="gh-toggle-auto"><span>자동 동기화</span></label>'+
    '<p class="muted" id="gh-sync-status" role="status">'+ghSyncStatus()+'</p>'+
    '<p class="muted" id="gh-literal-count">이 기기의 직역 수정 '+literalEditCount(state.literalEdits)+'개</p>'+
    '<div class="gh-actions">'+
    '<button type="button" class="btn primary" data-action="gh-backup">☁️ 지금 백업</button>'+
    '<button type="button" class="btn" data-action="gh-restore">🔄 지금 동기화</button>'+
    '</div>'+
    '<p class="muted" style="font-size:0.8rem; margin-top:8px;">같은 토큰과 사용자 파일명을 입력하고 자동 동기화를 켜두면 기록을 이어서 사용할 수 있어요. 연결이 끊겨도 작성한 기록은 기기에 남고, 연결 후 다시 동기화해요.</p>'+
    '<p class="muted">오프라인에서도 기록은 기기에 저장돼요. 자동 동기화를 켜두면 앱이 열린 상태에서 인터넷 연결이 돌아올 때 변경한 기록을 동기화해요. 성경 자료는 각 기기에 한 번씩 추가해 주세요.</p>'+
    '<p class="muted">입력한 내용은 기기에 즉시 자동 저장되며, 토큰은 이 기기 브라우저에 저장돼요.</p>'+
    '</section>';
}
function menuOrderItem(route) {
  const item = menuItems.get(route);
  const symbol = item.querySelector('[data-icon]')?.dataset.icon;
  return '<span class="menu-order-icon">'+(symbol?icon(symbol):'')+'</span><span>'+esc(item.textContent.trim())+'</span>';
}
let menuDrag=null;
document.addEventListener('pointerdown',event=>{const handle=event.target.closest('[data-menu-drag]');if(!handle)return;event.preventDefault();const row=handle.closest('[data-menu-drag-row]');menuDrag={handle,row,list:row.parentElement,id:event.pointerId,previous:[...state.menuOrder]};handle.setPointerCapture(event.pointerId);row.classList.add('is-dragging');});
document.addEventListener('pointermove',event=>{if(!menuDrag||event.pointerId!==menuDrag.id)return;event.preventDefault();const {row,list}=menuDrag;const other=[...list.children].find(item=>item!==row&&event.clientY>=item.getBoundingClientRect().top&&event.clientY<=item.getBoundingClientRect().bottom);if(other){const rect=other.getBoundingClientRect();list.insertBefore(row,event.clientY<rect.top+rect.height/2?other:other.nextSibling);}if(event.clientY<90)window.scrollBy(0,-10);if(event.clientY>innerHeight-70)window.scrollBy(0,10);},{passive:false});
async function finishMenuDrag(event){if(!menuDrag||event.pointerId!==menuDrag.id)return;const drag=menuDrag;menuDrag=null;drag.row.classList.remove('is-dragging');if(event.type==='pointercancel'){render();return;}state.menuOrder=[...drag.list.children].map(row=>row.dataset.menuDragRow);if(!await save())state.menuOrder=drag.previous;render();}
document.addEventListener('pointerup',finishMenuDrag);document.addEventListener('pointercancel',finishMenuDrag);
function menuOrderSettings() {
  const order = state.menuOrder.map(route=>'<li data-menu-drag-row="'+route+'">'+menuOrderItem(route)+'<button type="button" class="menu-drag-handle" data-menu-drag="'+route+'" aria-label="드래그해서 메뉴 순서 변경"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 6h10M5 10h10M5 14h10"/></svg></button></li>').join('');
  const first = esc(menuItems.get(state.menuOrder[0]).textContent.trim());
  return '<section class="card menu-order-card" aria-labelledby="menu-order-heading">'+
    '<div class="row menu-order-heading"><div><h2 id="menu-order-heading">메뉴 순서</h2><p class="muted">메뉴바 미리보기</p></div>'+
    '<button type="button" class="menu-order-edit" data-action="choose-menu-order" aria-haspopup="dialog">순서 바꾸기 '+icon('right')+'</button></div>'+
    '<ol class="menu-order-preview" role="list" aria-label="현재 메뉴 순서">'+order+'</ol>'+
    '<p class="menu-order-caption">첫 화면 <strong>'+first+'</strong></p></section>'+
    '<div class="section-head" style="margin-top:20px;"><h2>구절 이동 동작</h2></div><section class="card verse-arrival-settings">'+
    '<label class="verse-arrival-setting"><span><strong id="verse-arrival-label">이동한 구절을 맨 위에 표시</strong>'+
    '<span id="verse-arrival-description" class="muted">성경·주석·원전분해에 적용돼요. 켜면 검색하거나 직접 스크롤할 때 마지막 절도 상단 선택 줄 바로 아래까지 올릴 수 있어요.</span></span>'+
    '<span class="verse-arrival-switch"><input type="checkbox" role="switch" id="align-verse-at-top" aria-labelledby="verse-arrival-label" '+
    'aria-describedby="verse-arrival-description" '+(state.alignVerseAtTop===true?'checked':'')+'><span aria-hidden="true"></span></span></label></section>';
}
function showMenuOrderPicker() {
  pendingMenuOrder = [];
  const choices = state.menuOrder.map(route=>
    '<button type="button" class="menu-order-option" data-menu-choice="'+route+'" aria-pressed="false">'+
    menuOrderItem(route)+'<span class="menu-order-position"></span></button>').join('');
  dialog('메뉴 순서 바꾸기','<p class="muted">원하는 순서대로 누르면 번호가 붙어요. 모두 고르면 자동으로 저장돼요.</p>'+
    '<div class="menu-order-choices" role="group" aria-label="메뉴 순서">'+choices+'</div>');
}
function chooseMenuOrderItem(route) {
  const index = pendingMenuOrder.indexOf(route);
  if (index<0) pendingMenuOrder.push(route);
  else pendingMenuOrder.splice(index,1);
  if (pendingMenuOrder.length===menuItems.size) {
    state.menuOrder = [...pendingMenuOrder];
    modal.close();
    save();
    render();
    main.querySelector('[data-action="choose-menu-order"]')?.focus({preventScroll:true});
    return;
  }
  for (const choice of modal.querySelectorAll('[data-menu-choice]')) {
    const position = pendingMenuOrder.indexOf(choice.dataset.menuChoice)+1;
    choice.setAttribute('aria-pressed',String(Boolean(position)));
    choice.querySelector('.menu-order-position').textContent = position || '';
  }
}
function readingLocation(screen) {
  return screen==='bible'?(state.reader.edition?state.reader:undefined):studySelection[screen]?.location;
}
function readerAddress() {
  const {edition,book,chapter} = state.reader;
  return edition?[edition,book,chapter].join('/'):'';
}
function bibleResumeRef() {
  const address = readerAddress();
  return address && readingBookmark.startsWith(address+'/') && verseText(readingBookmark)?readingBookmark:'';
}
function setReadingBookmark(ref) {
  if (ref===readingBookmark || !verseText(ref)) return;
  readingBookmark = ref;
  try { localStorage.setItem(readingBookmarkKey,ref); } catch { /* Keep this session's place. */ }
}
function flushReadingBookmark() {
  const pending = readingBookmarkTimer!==undefined;
  if (pending) clearTimeout(readingBookmarkTimer);
  readingBookmarkTimer = undefined;
  if (readerSearchLock || view!=='bible' || jumpTo || !renderedBible || renderedBible!==readerAddress()) return;
  const scrollTop = document.scrollingElement.scrollTop;
  if (!pending && scrollTop===lastBibleScrollTop) return;
  lastBibleScrollTop = scrollTop;
  const {verse} = currentReadingPosition() ?? {};
  if (verse!==undefined) setReadingBookmark(renderedBible+'/'+verse);
}
function readingTop(screen) {
  const headerBottom=document.querySelector('.top').getBoundingClientRect().bottom;
  const toolbar=['bible','commentary','original'].includes(screen)?main.querySelector('.reading-toolbar'):null;
  const controls=toolbar ?? (['bible','commentary','original'].includes(screen)?main.querySelector('.reader-controls'):null);
  if(!controls)return headerBottom;
  const style=getComputedStyle(controls),stickyTop=parseFloat(style.top);
  const controlsBottom=style.position==='sticky' && Number.isFinite(stickyTop)?stickyTop+controls.getBoundingClientRect().height:controls.getBoundingClientRect().bottom;
  return Math.max(headerBottom,controlsBottom);
}
function screenSplitPosition(){
  if(view!=='bible'||!splitViews.has('bible'))return;
  const pane=main.querySelector('.reading-split-columns > .bible-passage');
  if(!pane)return;
  const rows=splitVerseRows(pane),top=splitVerseTop(pane);
  const row=rows.find(r=>r.getBoundingClientRect().bottom>top+2);
  return row?Number(splitVerseAddress(row).split('/').at(-1)):undefined;
}
function currentReadingPosition(useSelection = false) {
  const location = readingLocation(view);
  if (!location) return;
  const {book,chapter} = location;
  const selected = useSelection && view==='bible'?chosen.values().next().value:undefined;
  if (selected) return readRef(selected);
  if(screenSplitPosition()){const pos=screenSplitPosition();return {...location,verse:pos};}
  if (arrivedVerse && arrivedVerse.isConnected) {
    const v = Number(arrivedVerse.id.split('-').at(-1));
    if (Number.isFinite(v) && v > 0) return {book,chapter,verse:v};
  }
  if (readingArrival?.book===book && readingArrival.chapter===chapter &&
      Math.abs(readingArrival.scrollTop-document.scrollingElement.scrollTop)<=4) return readingArrival;
  const rows = [...main.querySelectorAll('[data-reading-verse]')];
  const threshold = readingTop(view) + 20;
  const row = rows.find(element=>element.getBoundingClientRect().bottom >= threshold) ?? rows[0];
  return {book,chapter,verse:row?Number(row.dataset.readingVerse):location.verse};
}
function syncBiblePosition({book,chapter,verse}) {
  const choices = new Set([state.reader.edition,...state.comparison,...Object.keys(editions)]);
  const edition = [...choices].find(id=>data[id]?.[book]?.[chapter]);
  if (!edition) return notify('가져온 역본에서 이 장을 찾을 수 없어요.');
  if (edition!==state.reader.edition || book!==state.reader.book || chapter!==state.reader.chapter) {
    setReader([edition,book,chapter,verse].join('/'));
  }
  if (verse===undefined) return;
  if (data[edition][book][chapter][verse]) {
    jumpTo = 'v-'+verse;
    return;
  }
  const comparison = state.comparison.find(id=>data[id]?.[book]?.[chapter]?.[verse]);
  if (comparison) jumpTo = 'compare-v-'+comparison+'-'+verse;
  else notify('가져온 역본에서 해당 절을 찾을 수 없어요.');
}
function rememberReadingArrival(verse) {
  const location = readingLocation(view);
  if (location) {
    const {book,chapter} = location;
    readingArrival = {book,chapter,verse,scrollTop:document.scrollingElement.scrollTop};
    if (view==='bible') {
      lastBibleScrollTop = readingArrival.scrollTop;
      setReadingBookmark(readerAddress()+'/'+verse);
    }
  }
}
function bundlesScreen() {
  const bundles = state.verseBundles || [];
  return heading('VERSE BUNDLES','구절 모음','함께 묵상하고 은혜받았던 구절들을 모아보세요.')+
    (bundles.length ? '<div class="stack" style="gap:10px">'+bundles.map(bundle =>
      '<article class="card stack" style="gap:8px;"><div class="row" style="justify-content:space-between; align-items:center;">'+
      '<div><strong style="font-size:1rem;">'+esc(reference(bundle.verses[0]?.ref || ''))+' 외 '+(bundle.verses.length-1)+'구절</strong>'+
      '<p class="muted" style="margin:2px 0; font-size:0.8125rem;">'+esc(bundle.day || '')+'</p></div>'+
      '<div class="row" style="gap:6px;">'+
      '<button type="button" class="btn small" data-open-verse-bundle="'+bundle.id+'">본문 보기</button>'+
      '<button type="button" class="text-action destructive" data-remove-verse-bundle="'+bundle.id+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button>'+
      '</div></div>'+
      '<div class="post-quote" style="margin:0; font-size:0.875rem;">'+
      bundle.verses.map(v => '<span>'+esc(reference(v.ref))+'</span>').join(' · ')+
      '</div>'+
      '</article>'
    ).join('')+'</div>' : '<p class="empty">아직 저장된 구절 모음이 없어요.<br><small class="muted">성경 본문에서 구절을 선택한 뒤 구절 모음으로 저장할 수 있어요.</small></p>');
}
const apocryphaBooks = new Map([
  ['enoch', {title:'에녹서', description:'에녹 1서', chapters:enochChapters}],
  ['jubilees', {title:'희년서', description:'1–50장', chapters:jubileesChapters}],
  ['jasher', {title:'야살의 책', description:'유대 전승 문헌 · 1–91장', chapters:jasherChapters, relatedLiterature:true}],
]);

function resourceLibrarySection(heading,headingId,books) {
  const cards=books.map(([id,book])=>
    '<button class="study-library-card" type="button" data-nav="'+id+'/1">'+
    '<span class="study-library-art" aria-hidden="true">'+icon('book')+'</span>'+
    '<span class="study-library-copy"><strong>'+esc(book.title)+'</strong><span>'+esc(book.description)+'</span></span>'+
    '<span class="study-library-arrow" aria-hidden="true">'+icon('right')+'</span></button>'
  ).join('');
  return '<section class="apocrypha-library-section" aria-labelledby="'+headingId+'">'+
    '<h2 id="'+headingId+'">'+heading+'</h2><div class="study-library-grid">'+cards+'</div></section>';
}

function resourceLibraryScreen() {
  const books=[...apocryphaBooks];
  return libraryScreen()+
    resourceLibrarySection('위경','apocrypha-heading',books.filter(([,book])=>!book.relatedLiterature))+
    resourceLibrarySection('성경 관련 문헌','related-literature-heading',books.filter(([,book])=>book.relatedLiterature));
}

function apocryphaLocation(route) {
  const [id,chapterId='1',extra]=route.split('/');
  const book=apocryphaBooks.get(id);
  if(!book||extra!==undefined)return;
  const index=book.chapters.findIndex(chapter=>chapter.id===chapterId);
  if(index>=0)return {id,book,index};
}

function apocryphaChapterButton(chapter,direction) {
  const label=direction==='left'?'이전 장':'다음 장';
  return '<button class="btn chapter-arrow" type="button" aria-label="'+label+'" '+
    (chapter?'data-action="open-apocrypha-chapter" data-apocrypha-chapter="'+chapter.id+'"':'disabled')+'>'+
    icon(direction)+'</button>';
}

function apocryphaParagraph(paragraph) {
  if(typeof paragraph==='string')return '<p class="verse apocrypha-paragraph" lang="ko"><span class="verse-content">'+esc(paragraph)+'</span></p>';
  if(paragraph.heading)return '<h2 class="bible-section-heading">'+esc(paragraph.heading)+'</h2>';
  const numberClass=paragraph.number.includes(',')?' apocrypha-combined-number':verseNumberClass(paragraph.number);
  return '<p class="verse'+numberClass+'" lang="ko"><span class="number">'+esc(paragraph.number)+
    '</span><span class="verse-content">'+esc(paragraph.text)+'</span></p>';
}

function apocryphaScreen({id,book,index}) {
  const chapter=book.chapters[index];
  const title=chapter.title?'<h2 class="bible-section-heading">'+esc(chapter.title)+'</h2>':'';
  const pdfDestination='./'+id+'-source.pdf'+(chapter.pdfPage?'#page='+chapter.pdfPage:'');
  const pdfDescription=chapter.pdfPage?'새 탭에서 '+chapter.label+' 열기':'새 탭에서 열기';
  return '<nav class="reading-toolbar apocrypha-toolbar" aria-label="'+esc(book.title)+' 장 이동">'+
    '<div class="reader-controls apocrypha-controls"><span class="reader-picker-trigger apocrypha-book-label">'+
    icon('book')+esc(book.title)+'</span>'+
    readerPickerField('',chapter.label,'pick-apocrypha-chapter','장 선택')+'</div></nav>'+
    '<article class="reading bible-passage apocrypha-passage" aria-labelledby="apocrypha-chapter-title">'+
    '<header class="passage-heading passage-navigation">'+apocryphaChapterButton(book.chapters[index-1],'left')+
    '<h1 id="apocrypha-chapter-title" class="passage-title" tabindex="-1"><strong>'+esc(book.title+' '+chapter.label)+'</strong></h1>'+
    apocryphaChapterButton(book.chapters[index+1],'right')+'</header>'+
    title+chapter.paragraphs.map(apocryphaParagraph).join('')+'</article>'+
    '<footer class="apocrypha-footer"><a class="apocrypha-source" href="'+pdfDestination+'" target="_blank" rel="noopener">'+
    '<span class="apocrypha-source-icon">'+icon('note')+'</span>'+
    '<span class="apocrypha-source-copy"><strong>'+esc(book.title)+' 원본 PDF</strong><small>'+esc(pdfDescription)+'</small></span>'+
    '<span class="apocrypha-source-open">'+icon('external')+'</span></a></footer>';
}

function showApocryphaChapterPicker() {
  const location=apocryphaLocation(activeRoute);
  if(!location)return;
  const {book,index}=location;
  dialog(esc(book.title)+' · 장 선택','<div class="chapter-choice-grid">'+book.chapters.map((chapter,i)=>
    '<button type="button" class="chapter-choice" data-action="open-apocrypha-chapter" data-apocrypha-chapter="'+chapter.id+
    '" aria-pressed="'+(index===i)+'">'+esc(chapter.label)+'</button>').join('')+'</div>','apocrypha-chapter');
  modal.querySelector('.chapter-choice[aria-pressed="true"]')?.focus();
}

function openApocryphaChapter(button) {
  const location=apocryphaLocation(activeRoute);
  const chapterId=button.dataset.apocryphaChapter;
  if(!location?.book.chapters.some(chapter=>chapter.id===chapterId))return;
  if(modal.open)modal.close();
  navigate(location.id+'/'+chapterId);
  main.querySelector('#apocrypha-chapter-title')?.focus({preventScroll:true});
}

function stepApocryphaChapter(direction) {
  const location=apocryphaLocation(activeRoute);
  const chapter=location?.book.chapters[location.index+direction];
  if(chapter)navigate(location.id+'/'+chapter.id);
}

function render(studyFromSelection = false, studyFromFirstVerse = false) {
  clearTorahTapFeedback();
  flushReadingBookmark();
  const screens = {'verse-memo':verseMemoScreen,'verse-illustration':verseIllustrationScreen,'torah-schedule':torahScheduleScreen,torah:torahScreen,'torah-notes':torahNotesScreen,'hebrew-guide':hebrewGuideScreen,atlas:resourceLibraryScreen,'seven-study':sevenStudyScreen,'bible-map':()=>atlasScreen(address=>{const edition=[state.reader.edition,...Object.keys(editions)].find(id=>verseText(id+'/'+address));return edition?verseText(edition+'/'+address):'';}),today:todayScreen,'today-reading':todayReadingScreen,bible:readerScreen,calendar:calendarScreen,thoughts:thoughtsScreen,journals:journalsScreen,records:recordsScreen,bundles:bundlesScreen,settings:settingsScreen,prayers:prayersScreen,newyear:newYearScreen,journal:journalScreen,prayer:prayerScreen,reading:readingScreen,'book-checks':recordsScreen,commentary:()=>studyScreen('commentary'),original:()=>studyScreen('original'),'prayer-edit':prayerEditorScreen};
  if(location.hash==='#bible-background')history.replaceState(history.state,'','#atlas');
  if(location.hash==='#spirit-study'){studyLibraryAction({studySection:'spirits'});history.replaceState(history.state,'','#seven-study');}
  const hash = location.hash==='#search'?'bible':(location.hash.slice(1) || state.menuOrder[0]);
  const apocrypha=apocryphaLocation(hash);
  const illustrationKey=hash.startsWith('verse-illustration/')&&validRef(hash.slice(19))?hash.slice(19):'';
  const memoKey=hash.startsWith('verse-memo/')&&validRef(hash.slice(11))?hash.slice(11):'';
  const torahDate=hash.startsWith('torah/')&&validDay(hash.slice(6))?hash.slice(6):'';
  if(torahDate)selectedTorahDay=torahDate;
  const day = journalDate(hash);
  const noteId=day?hash.split('/')[2] ?? '':'';
  activeJournalId=day && validId(noteId) && state.journal[day]?.notes?.some(note=>note.id===noteId)?noteId:'';
  const prayerId = hash.startsWith('prayer/') && validId(hash.slice(7)) ? hash.slice(7) : '';
  const editorId = hash.startsWith('prayer-edit/') && validId(hash.slice(12)) ? hash.slice(12) : '';
  const next = apocrypha?'apocrypha':illustrationKey?'verse-illustration':memoKey?'verse-memo':torahDate?'torah':day?'journal':prayerId?'prayer':editorId?'prayer-edit':Object.hasOwn(screens,hash) && !['verse-illustration','verse-memo','journal','prayer','prayer-edit'].includes(hash)?hash:'bible';
  const route = apocrypha || illustrationKey || memoKey || torahDate || day || prayerId || editorId?hash:next;
  const changed = activeRoute!==route;
  if(changed&&view==='bible'&&next!=='bible'&&splitStudyOrigin){splitStudyOrigin=undefined;splitViews.delete('bible');}
  if(changed)rememberPagePosition();
  const historyKey=ensurePageHistoryKey(),returnPosition=returningThroughHistory?pageReturnPositions.get(historyKey):undefined;
  returningThroughHistory=false;displayedHistoryKey=historyKey;
  if(changed){flushDevotionEdits();const editor=modal.querySelector('form[name=torah-note-edit]');if(editor&&modal.open){editor.dataset.skipCloseRefresh='true';modal.close();}}
  if(changed && next==='hebrew-guide')prepareHebrewGuide(view==='calendar'?selectedDay:dateKey());
  let studyJump;
  if (changed || studyFromFirstVerse) {
    if (modal.open &&
        ['chapter-jump','apocrypha-chapter'].includes(modal.firstElementChild?.name)) {
      modal.close();
    }
    const isReadingTab = v => v === 'bible' || v === 'commentary' || v === 'original';
    const leavingReadingTab = isReadingTab(view);
    const enteringReadingTab = isReadingTab(next);

    // 떠나기 전에 현재 읽던 위치 저장
    let currentPos = undefined;
    if (leavingReadingTab) {
      currentPos = currentReadingPosition(true);
      if (currentPos && (view === 'commentary' || view === 'original')) {
        studySelection[view].location = {
          book: currentPos.book,
          chapter: currentPos.chapter,
          verse: currentPos.verse
        };
      }
    }

    // 성경 / 주석 / 원전분해 화면으로 진입할 때 상호 위치 동기화
    if (enteringReadingTab) {
      const syncPos = (leavingReadingTab || studyFromSelection) ? currentPos : undefined;

      if (next === 'bible') {
        if (syncPos) syncBiblePosition(syncPos);
      } else if (next === 'commentary' || next === 'original') {
        const selection = studySelection[next];
        if (syncPos) {
          selection.location = {
            book: syncPos.book,
            chapter: syncPos.chapter,
            verse: studyFromFirstVerse ? 1 : syncPos.verse ?? 1
          };
        } else if (!selection.location || studyFromFirstVerse) {
          selection.location = {
            book: state.reader.book,
            chapter: state.reader.chapter,
            verse: 1
          };
        }
        studyJump = selection.location?.verse;
      }
    }
    readingArrival = undefined;
    chosen.clear();journalChosen.clear();journalTextSelection.clear();
  }
  if (day) {
    selectedDay = day;
    month = day.slice(0,7);
  }
  activeRoute = route;
  view = next;
  main.classList.toggle('reader-view',view==='bible'||view==='apocrypha');
  main.classList.toggle('study-view',view==='commentary' || view==='original');
  main.classList.toggle('journal-view',view==='journal');
  main.classList.toggle('today-view',view==='today');
  main.classList.toggle('records-view',view==='records');
  main.classList.toggle('calendar-view',view==='calendar');
  main.classList.toggle('atlas-view',['atlas','bible-map','seven-study','bible-background'].includes(view));
  main.classList.toggle('study-library-view',['seven-study'].includes(view));
  main.classList.toggle('settings-view',view==='settings');
  main.classList.toggle('notebook-view',['journals','newyear','journal','prayers','prayer','prayer-edit','thoughts','reading','book-checks'].includes(view));
  main.classList.toggle('torah-view',view==='torah'||view==='torah-notes'||view==='torah-schedule');
  document.querySelector('.back-button').hidden = view==='today' || (!history.state?.qtPrevious && (view==='bible' || !location.hash));
  const isPersonal = isPageSearchable(view);
  readerSearchForm.hidden = !(isPersonal || view==='original' || (view==='commentary' && studySource(view)) || (['bible','torah'].includes(view) && state.reader.edition));
  if ((changed || readerSearchForm.hidden) && !readerSearchInput.hidden) closeReaderSearch();
  const original = view==='original';
  const searchName = isPersonal ? pageSearchTitle(view) : readerSearchName(view);
  readerSearchForm.setAttribute('aria-label',searchName);
  readerSearchInput.setAttribute('aria-label',searchName);
  readerSearchInput.placeholder = isPersonal ? (
    view==='journals' ? '묵상 제목이나 내용 검색' :
    view==='prayers' ? '기도 제목이나 내용 검색' :
    view==='thoughts' ? '생각 노트 검색' :
    view==='newyear' ? '새해 말씀 검색' :
    view==='calendar' ? '날짜별 말씀이나 기록 검색' : '기록 제목이나 문구'
  ) : original?'원어, 단어 뜻, H559, 창 1:3':view==='commentary'?'주석 내용 또는 장·절 검색':'단어, 창세기, 창 12:3';
  readerSearchClose.setAttribute('aria-label',searchName+' 닫기');
  if (readerSearchInput.hidden) readerSearchButton.setAttribute('aria-label',searchName+' 열기');
  document.querySelector('.bottom').hidden = ['journal','prayer-edit','verse-memo','verse-illustration'].includes(view);
  applyDisplay();
  if (view==='today' || view==='calendar') {
    renderedDailyDate = dateKey();
    if(view==='today')rememberDailyVerse(renderedDailyDate);
  }
  const sameCalendarDay = !changed && view==='calendar' && main.querySelector('.day-summary')?.dataset.date===selectedDay;
  const openSections = sameCalendarDay ? [...main.querySelectorAll('.day-detail[open] > summary')].map(summary=>summary.firstElementChild.textContent) : [];
  const isReading=['bible','commentary','original'].includes(view);
  cancelVerseArrival();
  verseMemosByAddress=indexVerseMemos();
  main.innerHTML=apocrypha?apocryphaScreen(apocrypha):screens[view](illustrationKey || memoKey || prayerId || editorId);
  for(const image of main.querySelectorAll('.hanukkah-menorah > img, .hebrew-festival-art')){
    const illustration=image.closest('.hanukkah-menorah')||image;
    const reveal=()=>illustration.classList.add('is-ready');
    image.decode().then(reveal).catch(()=>{
      if(image.complete&&image.naturalWidth)reveal();
      else illustration.hidden=true;
    });
  }
  const memoForm=main.querySelector('form[data-verse-memo-key]');
  if(memoForm){
    const groups=verseMemoGroups(memoKey);
    const draftKey=groups.length===1?'verse/'+memoKey+'/'+groups[0].verses.join(','):'torah-verses/'+groups.map(group=>group.key).join(',');
    const memoId=history.state?.verseMemoId;
    mountVerseMemoEditor(memoForm,draftKey+'/'+(memoId===null?'new':memoId||'legacy'),groups.length===1?selectedVerseMemo(memoKey)?.noteFormat:undefined);
  }
  if(bibleTextScale!==1) refreshReadingScale();
  main.querySelectorAll('[data-icon]').forEach(el=>{if(icons[el.dataset.icon])el.innerHTML=icon(el.dataset.icon);});
  if(isReading){
    const toolbar=document.createElement('div');toolbar.className='reading-toolbar';
    const controls=main.querySelector(':scope > .reader-controls');
    if(view==='bible'&&splitViews.has(view)){
      controls?.remove();
    }else{
      toolbar.innerHTML=readingModeMenu();
      main.prepend(toolbar);if(controls)toolbar.append(controls);
    }
  }
  if (view==='bible-map') mountAtlas(main,render);
  if (document.getElementById('gh-device-list')) refreshGhDevices();
  renderedBible = view==='bible'?readerAddress():'';
  const thoughtForm = main.querySelector('form[data-thought-editor]');
  const prayerForm = main.querySelector('form[data-prayer-editor]');
  const dailyForm = main.querySelector('form[data-daily-note]');
  const noteForm = thoughtForm || prayerForm;
  const noteFields = noteForm ? [...noteForm.querySelectorAll('[data-reflection-note]')] : [];
  if (noteFields.length) {
    const item = state.prayers.find(entry=>entry.id===(thoughtForm?.dataset.thoughtEditor || prayerForm?.dataset.prayerEditor));
    for (const field of noteFields) {
      const format = item?.[field.name+'Format'];
      if (validReflectionFormat(format,field.value)) field.reflectionFormat = format;
    }
  }
  if (thoughtForm) prepareDraft(thoughtForm,'thought/'+thoughtForm.dataset.thoughtEditor,['day','body']);
  if (prayerForm) prepareDraft(prayerForm,'prayer/'+prayerForm.dataset.prayerEditor,['title','day','body','answer','done']);
  if (dailyForm) prepareDraft(dailyForm,'daily/'+dailyForm.dataset.dailyNote+'/'+dailyForm.dataset.ref,['body']);
  if (openSections.length) {
    for (const summary of main.querySelectorAll('.day-detail > summary')) {
      if (openSections.includes(summary.firstElementChild.textContent)) summary.parentElement.open = true;
    }
  }
  const reflection = main.querySelector('[data-journal-field="reflection"],[data-torah-note]');
  if (reflection) {
    const note = reflection.dataset.torahNote ? state.torahNotes[reflection.dataset.torahNote] : journalEntry(selectedDay);
    mountReflectionEditor(reflection,note?.reflectionFormat,state.quickMarkers || [],notify);
  }
  for (const field of noteFields) mountReflectionEditor(field,field.reflectionFormat,state.quickMarkers || [],notify);
  prepareReflectionPreviews(main);
  renderSplitReader();
  resizeEditorWriting();
  updateVerseScrollRoom();
  const navView = ['apocrypha','bible-map','seven-study','bible-background'].includes(view)?'atlas':['hebrew-guide','torah','torah-schedule','newyear'].includes(view)?'calendar':view==='today-reading'?'today':['commentary','original'].includes(view)?'bible':['journals','torah-notes','prayers','thoughts','reading','book-checks','prayer','prayer-edit','journal'].includes(view)?'records':view;
  state.menuOrder.forEach((route,index)=>{
    const button = menuItems.get(route);
    if (menuBar.children[index]!==button) menuBar.insertBefore(button,menuBar.children[index]);
    if (button.dataset.nav===navView) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });
  let arrival = view==='bible'?jumpTo:undefined;
  if (view==='bible') jumpTo = undefined;
  if (studyJump!==undefined) {
    const id = 'study-v-'+studyJump;
    if (studyJump>0 && studyJump<=500 && document.getElementById(id)) {
      arrival = id;
    } else {
      const avail = [...main.querySelectorAll('[data-reading-verse]')].map(el=>Number(el.dataset.readingVerse));
      const closest = avail.find(v=>v>=studyJump) ?? avail.at(-1);
      if (closest && document.getElementById('study-v-'+closest)) {
        arrival = 'study-v-'+closest;
      }
    }
  }
  if(returnPosition){
    restorePagePosition(returnPosition);
  } else if (arrival) {
    showVerseArrival(arrival);
  } else if (changed || studyFromFirstVerse) {
    window.scrollTo(0,0);
    if (studyJump!==undefined) {
      rememberReadingArrival(studyJump);
      if (studySource(view)) notify('해당 절의 자료가 없어요.');
    }
  }
  if (view==='bible') lastBibleScrollTop = document.scrollingElement.scrollTop;
}
function verseScrollTop(verse) {
  const target = verse.closest('.verse-pair') ?? verse;
  return Math.max(0, Math.round(target.getBoundingClientRect().top + document.scrollingElement.scrollTop - readingTop(view) - 8));
}
function updateVerseScrollRoom() {
  const extended = state.alignVerseAtTop===true && ['bible','commentary','original'].includes(view);
  main.classList.toggle('verse-scroll-extended',extended);
  if (!extended) {
    main.style.removeProperty('--verse-arrival-room');
    void main.offsetHeight;
    return;
  }
  const last = Array.from(main.querySelectorAll('[data-reading-verse]')).at(-1);
  const lastVerse = last && studySelection[view]?document.getElementById('study-v-'+last.dataset.readingVerse) ?? last:last;
  const targetTop = lastVerse ? verseScrollTop(lastVerse) : 0;
  const page = document.scrollingElement;
  const existing = Number.parseFloat(main.style.getPropertyValue('--verse-arrival-room')) || 0;
  const naturalEnd = main.getBoundingClientRect().bottom+page.scrollTop-existing;
  const room = targetTop>0 ? Math.ceil(targetTop+page.clientHeight-naturalEnd + 40) : 0;
  if (room>0) main.style.setProperty('--verse-arrival-room',room+'px');
  else main.style.removeProperty('--verse-arrival-room');
  void main.offsetHeight;
}
function alignVerseArrival(verse) {
  const page = document.scrollingElement;
  updateVerseScrollRoom();
  const top = verseScrollTop(verse);
  const maxScroll = Math.max(0,page.scrollHeight-page.clientHeight);
  window.scrollTo(0,Math.min(top,maxScroll));
  rememberReadingArrival(Number(verse.id.split('-').at(-1)));
}
function refreshVerseScrollLayout() {
  if(arrivedVerse?.isConnected)alignVerseArrival(arrivedVerse);
  else updateVerseScrollRoom();
}
function cancelVerseArrival() {
  verseAlignmentEpoch++;
  clearTimeout(verseArrivalTimer);
  arrivedVerse?.closest('.verse-pair')?.classList.remove('search-arrival-row');arrivedVerse?.classList.remove('verse-arrival','search-arrival-row');
  arrivedVerse=undefined;
}
function showVerseArrival(id) {
  const verse = document.getElementById(id);
  if (!verse) return;
  cancelVerseArrival();
  const epoch=verseAlignmentEpoch;

  alignVerseArrival(verse);
  arrivedVerse = verse;
  verse.classList.add('verse-arrival');verse.classList.add('search-arrival-row');

  const targetEl = verse.closest('.verse-pair') ?? verse;
  const ensureAlignment = () => {
    if (epoch===verseAlignmentEpoch && arrivedVerse===verse && verse.isConnected) {
      const expectedY = readingTop(view) + 8;
      const currentY = Math.round(targetEl.getBoundingClientRect().top);
      if (Math.abs(currentY - expectedY) > 2) {
        alignVerseArrival(verse);
      }
    }
  };
  window.requestAnimationFrame(ensureAlignment);
  setTimeout(ensureAlignment, 50);
  setTimeout(ensureAlignment, 150);

  verseArrivalTimer = setTimeout(()=>{
    if(epoch!==verseAlignmentEpoch)return;
    verse.classList.remove('search-arrival-row');verse.classList.remove('verse-arrival');
    arrivedVerse = undefined;
  },2600);
}

document.addEventListener('click',event=>{
  for(const menu of document.querySelectorAll('.reading-mode-menu[open],.hebrew-scheme-menu[open],.popup-commentary-menu[open]'))if(!menu.contains(event.target))menu.open=false;
});
// A backdrop tap dismisses any dialog. Drags and taps within its padding do not.
let modalBackdropGesture;
function outsideModal(event){
  const rect=modal.getBoundingClientRect();
  return event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom;
}
modal.addEventListener('pointerdown',event=>{
  modalBackdropGesture=modal.open?{id:event.pointerId,x:event.clientX,y:event.clientY,outside:outsideModal(event),releasedOutside:false}:undefined;
});
modal.addEventListener('pointerup',event=>{
  const gesture=modalBackdropGesture;
  if(!gesture||gesture.id!==event.pointerId)return;
  gesture.releasedOutside=outsideModal(event)&&Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<12;
});
modal.addEventListener('pointercancel',()=>{modalBackdropGesture=undefined;});
modal.addEventListener('close',()=>{modalBackdropGesture=undefined;const form=modal.querySelector('form[name=torah-note-edit]');if(form)persistTorahEdit(form).then(saved=>{if(saved&&!modal.open&&form.dataset.skipCloseRefresh!=='true'&&!document.activeElement?.matches('input,textarea'))render();});});
modal.addEventListener('click',event=>{
  const gesture=modalBackdropGesture;
  modalBackdropGesture=undefined;
  if(modal.open&&event.target===modal&&gesture?.outside&&gesture.releasedOutside&&outsideModal(event)){
    event.preventDefault();event.stopPropagation();modal.close();
  }
},true);
function layoutDateSearchDialog(){
 const form=modal.querySelector('form[name=calendar-date-search]');if(!modal.open||!form)return;
 const style=getComputedStyle(modal),viewport=window.visualViewport;
 const height=Math.ceil(form.getBoundingClientRect().height+parseFloat(style.paddingTop)+parseFloat(style.paddingBottom)+parseFloat(style.borderTopWidth)+parseFloat(style.borderBottomWidth));
 const available=viewport?.height||innerHeight,offset=viewport?.offsetTop||0;
 modal.style.setProperty('--date-dialog-height',Math.min(height,available-24)+'px');
 modal.style.setProperty('--date-dialog-top',(offset+Math.max(12,(available-height)/2))+'px');
}
window.visualViewport?.addEventListener('resize',()=>requestAnimationFrame(layoutDateSearchDialog));
window.visualViewport?.addEventListener('scroll',()=>requestAnimationFrame(layoutDateSearchDialog));
function dialog(title,body,formName) {
  modal.classList.toggle('compact-date-dialog',formName==='calendar-date-search');
  if(formName!=='dictionary')dictionaryTrail=[];
  const previousEditor=modal.querySelector('form[name=torah-note-edit]');if(previousEditor)persistTorahEdit(previousEditor);
  const close = formName?'type="button" data-action="close-dialog"':'value="cancel" formnovalidate';
  const titleFocus = ['chapter-jump','calendar-date-search'].includes(formName)?'':' autofocus';
  const removal=/삭제/.test(title)||formName==='journal-verse-removal';modal.classList.toggle('polished-removal',removal);
  modal.innerHTML = '<form method="dialog" class="stack"'+(formName?' name="'+formName+'"':'')+
    '><div class="row"><h2 id="active-dialog-title" tabindex="-1"'+titleFocus+'>'+title+
    '</h2><button class="btn dialog-close" aria-label="닫기" '+close+'>'+(removal?icon('close'):'닫기')+'</button></div>'+body+'</form>';
  if (['verse-note-editor','search-selected','saved-verse-bundle'].includes(formName)) modal.querySelector('.dialog-close').innerHTML=icon('close');
  if (!modal.open) modal.showModal();
  if(formName==='calendar-date-search'){modal.style.removeProperty('--date-dialog-height');requestAnimationFrame(layoutDateSearchDialog);setTimeout(layoutDateSearchDialog,120);}
  if(bibleTextScale!==1) refreshReadingScale();
}
function updateMark(key,property,value) {
  const mark = state.marks[key] ??= {};
  if (value) mark[property] = value;
  else {
    delete mark[property];
    if (property==='note') {
      delete mark.noteAt;
      delete mark.noteDay;
      delete mark.noteEnd;
      delete mark.noteVerses;
      delete mark.noteFormat;
      delete mark.noteAppearance;
    }
  }
  if (!mark.note && !mark.extraMemos?.length && !mark.color && !mark.highlight && !mark.underline) delete state.marks[key];
}
function verseNumber(key) {
  return Number(key.slice(key.lastIndexOf('/')+1));
}
function renderPreservingSplitScroll() {
  const selector='.reading-split-columns > .bible-passage,.reading-split-columns .split-reader-scroll';
  const panes=[...main.querySelectorAll(selector)];
  if(!panes.length)return render();
  const positions=panes.map(p=>p.scrollTop);
  const pageTop=document.scrollingElement.scrollTop;
  render();
  main.querySelectorAll(selector).forEach((pane,i)=>{pane.scrollTop=positions[i]??0;});
  window.scrollTo({top:pageTop,behavior:'instant'});
  if(view==='bible')lastBibleScrollTop=document.scrollingElement.scrollTop;
}
function selectVerse(key) {
  const first = chosen.values().next().value;
  const passage = key.slice(0,key.lastIndexOf('/'));
  if (!first || !first.startsWith(passage+'/')) {
    chosen.clear();
    chosen.add(key);
    pickingIndividualVerses = false;
    return;
  }
  if (chosen.delete(key)) return;
  if (pickingIndividualVerses) {
    const refs = [...chosen,key].sort((a,b)=>verseNumber(a)-verseNumber(b));
    chosen.clear();
    for (const ref of refs) chosen.add(ref);
    return;
  }
  const {edition,book,chapter,verse} = readRef(key);
  const start = Math.min(verse,verseNumber(first)), end = Math.max(verse,verseNumber(first));
  chosen.clear();
  for (const number of Object.keys(data[edition][book][chapter]).map(Number)) {
    if (number>=start && number<=end) chosen.add(passage+'/'+number);
  }
  pickingIndividualVerses = true;
}
function noteVerseNumbers(key,mark) {
  if (mark?.noteVerses) return mark.noteVerses;
  const first = verseNumber(key), last = mark?.noteEnd ?? first;
  return Array.from({length:last-first+1},(_,index)=>first+index);
}
function selectionReference(key,verses) {
  const {book,chapter} = readRef(key);
  const ranges = [];
  let start = verses[0];
  for (let i=0;i<verses.length;i++) {
    const end = verses[i];
    if (verses[i+1]===end+1) continue;
    ranges.push(start===end?String(end):start+'–'+end);
    start = verses[i+1];
  }
  return titles[book]+' '+chapter+':'+ranges.join(', ');
}
function openVerseMemo(groups,id=null) {
  if(!groups.length||!validRef(groups[0].key))return;
  if(modal.open)modal.close();
  const route='verse-memo/'+groups[0].key;
  const context={verseMemoGroups:groups,verseMemoId:id};
  if(location.hash==='#'+route){
    rememberPagePosition();
    history.pushState({pageKey:crypto.randomUUID(),qtPrevious:true,...context},'','#'+route);
  }
  navigate(route,context);
}
function showVerseNote(token) {
  const [key,id='']=token.split('|');
  if(!validRef(key))return;
  const mark=state.marks[key];
  const memo=id?mark?.extraMemos?.find(item=>item.id===id):mark;
  if(memo?.note)openVerseMemo([{key,verses:noteVerseNumbers(key,memo)}],id);
}
function verseMemoGroups(key) {
  const groups=history.state?.verseMemoGroups;
  return Array.isArray(groups)&&groups[0]?.key===key&&groups.every(group=>validRef(group.key)&&Array.isArray(group.verses)&&group.verses.length&&group.verses.every(Number.isInteger))
    ? groups : [{key,verses:noteVerseNumbers(key,state.marks[key])}];
}
function previousVerseMemoList(key,page=0) {
  const groups=verseMemoGroups(key);
  const current=selectedVerseMemo(key);
  const rows=Object.entries(state.marks).flatMap(([ref,mark])=>{
    const chapter=verseAddress(memoChapterKey(ref));
    const ranges=groups.filter(group=>verseAddress(memoChapterKey(group.key))===chapter);
    if(!ranges.length)return [];
    return verseMemoEntries(mark).flatMap(memo=>{
      const verses=noteVerseNumbers(ref,memo);
      return memo!==current&&ranges.some(group=>group.verses.some(verse=>verses.includes(verse)))?[{ref,memo}]:[];
    });
  }).sort((a,b)=>(b.memo.noteAt||b.memo.noteDay||'').localeCompare(a.memo.noteAt||a.memo.noteDay||''));
  if(!rows.length)return '';
  const pageSize=3;
  const pages=Math.ceil(rows.length/pageSize);
  page=Math.max(0,Math.min(page,pages-1));
  const cards=rows.slice(page*pageSize,(page+1)*pageSize).map(({ref,memo})=>{
    const token=esc(memo.id?ref+'|'+memo.id:ref);
    return '<article class="verse-memo-history-card"><header>'+
      (validDay(memo.noteDay)?'<time datetime="'+memo.noteDay+'">'+esc(longDate(memo.noteDay))+'</time>':'')+
      '<div class="verse-memo-actions"><button type="button" class="text-action" data-edit-verse-note="'+token+'" data-record-icon aria-label="수정" title="수정">'+icon('edit')+'</button>'+
      '<button type="button" class="text-action destructive" data-delete-note="'+token+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button></div></header>'+
      (noteRichBody(memo.note,memo.noteFormat,false)||'<p>'+esc(memo.note)+'</p>')+'</article>';
  }).join('');
  return '<div class="verse-memo-history-heading"><h2>이전 메모</h2><span>'+rows.length+'개</span></div>'+cards+
    (pages>1?'<nav class="verse-memo-history-pages" aria-label="이전 메모 페이지">'+
      '<button type="button" class="btn" data-memo-history-page="'+(page-1)+'" aria-label="이전 페이지" '+(page===0?'disabled':'')+'>'+icon('left')+'</button>'+
      '<span role="status" data-memo-current-page="'+page+'">'+(page+1)+' / '+pages+'</span>'+
      '<button type="button" class="btn" data-memo-history-page="'+(page+1)+'" aria-label="다음 페이지" '+(page===pages-1?'disabled':'')+'>'+icon('right')+'</button></nav>':'');
}
function verseIllustrationScreen(key) {
  const saved=state.verseIllustrations[verseAddress(key)];
  return '<section class="verse-illustration-editor"><h1>구절 삽화</h1>'+
    '<div class="verse-illustration-context"><p><strong>'+esc(reference(key))+'</strong><span>'+esc(editionLabel(readRef(key).edition))+'</span></p>'+
    '<blockquote>'+esc(verseText(key))+'</blockquote></div>'+
    '<div class="verse-illustration-media"><img class="verse-illustration-preview" alt="삽화 미리보기"'+(saved?' src="'+esc(saved.src)+'"':' hidden')+'>'+
    '<label class="verse-illustration-picker"><span class="illustration-choose">사진 선택</span><span class="illustration-replace">사진 변경</span><input type="file" accept="image/*" data-illustration-file></label></div>'+
    '<p class="muted" data-illustration-status role="status"></p>'+
    '<footer class="row verse-illustration-actions">'+
    (saved?'<button type="button" class="btn destructive" data-delete-illustration="'+esc(key)+'" aria-label="삽화 삭제" data-record-icon>'+icon('trash')+'</button>':'')+
    '<button type="button" class="btn primary" data-save-illustration="'+esc(key)+'" aria-label="삽화 저장" data-record-icon disabled>'+icon('check')+'</button></footer></section>';
}
function validVerseIllustration(image) {
  return typeof image?.src==='string'&&image.src.length<=2000000&&/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image.src);
}
function readVerseIllustrations(input) {
  return isObject(input)?Object.fromEntries(Object.entries(input).filter(([key,image])=>validRef('local-0000000000000001/'+key)&&validVerseIllustration(image))):{};
}
main.addEventListener('change',async event=>{
  const fileInput=event.target;
  if(!fileInput.matches('[data-illustration-file]')||!fileInput.files[0])return;
  const editor=fileInput.closest('.verse-illustration-editor');
  const status=editor.querySelector('[data-illustration-status]');
  const button=editor.querySelector('[data-save-illustration]');
  button.disabled=true;
  fileInput.disabled=true;
  status.textContent='사진을 준비하고 있어요.';
  try{
    const photo=await compressedPhoto(fileInput.files[0],1800000);
    const preview=editor.querySelector('.verse-illustration-preview');
    preview.src=photo.src;
    preview.hidden=false;
    button.disabled=false;
    status.textContent='';
  }catch{
    status.textContent='사진을 열 수 없어요. 다른 사진을 선택해 주세요.';
    button.disabled=editor.querySelector('.verse-illustration-preview').hidden;
  }finally{
    fileInput.value='';
    fileInput.disabled=false;
  }
});
async function saveVerseIllustration(button,ref,remove=false) {
  if(button.disabled)return;
  const editor=button.closest('.verse-illustration-editor');
  const key=verseAddress(ref),previous=state.verseIllustrations[key];
  const image={src:editor.querySelector('.verse-illustration-preview').src};
  if(!remove&&!validVerseIllustration(image))return;
  if(remove&&!await requestRemoval('삽화를 삭제할까요?','이 구절에 저장한 삽화가 삭제됩니다.'))return;
  if(!editor.isConnected||button.disabled)return;
  button.disabled=true;
  if(remove)delete state.verseIllustrations[key];
  else state.verseIllustrations[key]=image;
  if(!await save()){
    if(previous)state.verseIllustrations[key]=previous;
    else delete state.verseIllustrations[key];
    button.disabled=false;
    return;
  }
  if(editor.isConnected)goBack();
}
function verseMemoScreen(key) {
  const groups=verseMemoGroups(key);
  const mark=groups.length===1?selectedVerseMemo(key):undefined;
  const context=groups.map(({key,verses})=>{
    const lang=localLanguages[readRef(key).edition]||'ko';
    const quote=recordPassage(key,verses).map(([number,body])=>'<p lang="'+lang+'"><span>'+number+'</span><span>'+esc(body)+'</span></p>').join('');
    if(!quote)return '';
    const label=esc(selectionReference(key,verses));
    const edition=esc(editionLabel(readRef(key).edition));
    return '<details class="verse-memo-context" '+(groups.length===1&&verses.length<=3?'open':'')+'><summary>'+icon('book')+
      '<strong>'+label+'</strong><span>'+edition+'</span></summary><div class="verse-memo-quote">'+quote+'</div></details>';
  }).join('');
  return '<section class="card verse-memo-page"><header><span class="verse-memo-page-icon">'+icon('comment')+'</span><h1>구절 메모</h1></header>'+
    context+'<form name="verse-note-editor" class="stack" data-verse-memo-key="'+esc(key)+'">'+
    editorField('메모 내용','note',mark?.note,'textarea','id="verse-note" data-reflection-note aria-label="메모 내용" rows="5" placeholder="마음에 남은 생각을 적어보세요."')+
    draftNotice()+'<footer class="row verse-note-actions">'+
    (mark?.note?'<button type="button" class="text-action destructive" data-delete-note="'+esc(mark.id?key+'|'+mark.id:key)+'" data-record-icon aria-label="메모 삭제" title="메모 삭제">'+icon('trash')+'</button>':'')+
    '<button type="button" class="btn primary" data-action="save-note" data-record-icon aria-label="저장" title="저장">'+icon('check')+'</button></footer></form>'+
    '<section class="verse-memo-history" data-verse-memo-history>'+previousVerseMemoList(key)+'</section></section>';
}
function mountVerseMemoEditor(form,draftKey,format) {
  const field=form.elements.note;
  form.classList.add('note-editor-dialog');
  field.dataset.memoPhotos='';
  field.dataset.reflectionNote='';
  field.reflectionFormat=format;
  prepareDraft(form,draftKey,['note']);
  mountReflectionEditor(field,field.reflectionFormat,state.quickMarkers||[],notify,false);
}
async function saveVerseNote() {
  const form = main.querySelector('form[name=verse-note-editor]');
  if(!form)return;
  const field=form.elements.note;
  const value = field.value;
  const noteFormat = validReflectionFormat(field.reflectionFormat,value) ? field.reflectionFormat : undefined;
  if (!value.trim()) return notify('메모 내용을 입력해 주세요.');
  const button=form.querySelector('[data-action="save-note"]');
  if(button.disabled)return;
  button.disabled=true;
  const draft = draftSnapshot(form);
  const groups=verseMemoGroups(form.dataset.verseMemoKey);
  const previous=groups.map(({key})=>[key,state.marks[key]?structuredClone(state.marks[key]):undefined]);
  const id=history.state?.verseMemoId;
  for(const {key,verses} of groups){
    const old=state.marks[key]||{};
    const extra=old.extraMemos||[];
    const existing=id?extra.find(memo=>memo.id===id):id===null?undefined:old;
    if(id&&!existing)continue;
    const memo={note:value,noteFormat,noteAppearance:existing?.noteAppearance,noteEnd:verses.at(-1),noteVerses:verses,noteAt:existing?.noteAt??new Date().toISOString(),noteDay:existing?.noteDay??dateKey()};
    state.marks[key]=id?{...old,extraMemos:extra.map(item=>item.id===id?{...memo,id}:item)}:
      id===null&&(old.note||extra.length)?{...old,extraMemos:[...extra,{...memo,id:newId()}]}:{...old,...memo};
    expandedVerseMemos.add(verseAddress(key));
  }
  if(!await save()){for(const [key,old] of previous){if(old)state.marks[key]=old;else delete state.marks[key];}button.disabled=false;return;}
  if(lastMarkerEdit?.some(([ref])=>groups.some(group=>group.key===ref)))lastMarkerEdit=undefined;
  finishDraft(form,draft);
  if (form.isConnected) goBack();
  notify('구절 메모를 저장했어요.');
}
function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function validRef(key) {
  if (typeof key !== 'string') return false;
  const {edition,book,chapter,verse} = readRef(key);
  const local = localEditionId(edition);
  return [edition,book,chapter,verse].join('/') === key &&
    (local || Object.hasOwn(retiredEditions,edition)) &&
    validChapter(book+'/'+chapter) && Number.isInteger(verse) && verse>=(local?0:1) && verse<=500;
}
function validatedLocalHighlightRanges(value){if(!isObject(value)||!Object.entries(value).every(([ref,list])=>validRef(ref)&&Array.isArray(list)&&list.every(r=>isObject(r)&&Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>=0&&r.end>r.start&&validColor(r.color))))throw Error('journal highlight ranges');return structuredClone(value);}
function validatedLocalHighlights(value){if(!isObject(value)||!Object.entries(value).every(([ref,color])=>validRef(ref)&&validColor(color)))throw Error('journal highlights');return {...value};}
function validatedJournalNote(note){
  if(!isObject(note)||!validId(note.id)||typeof note.done!=='boolean'||!Array.isArray(note.verses)||!note.verses.every(validRef))throw Error('journal note');
  const result={id:note.id,done:note.done,verses:[...new Set(note.verses)]};
  if(note.localHighlights!==undefined)result.localHighlights=validatedLocalHighlights(note.localHighlights);
  if(note.localHighlightRanges!==undefined)result.localHighlightRanges=validatedLocalHighlightRanges(note.localHighlightRanges);
  for(const field of [...Object.keys(parts),'title','reflection','created','recordAt'])if(note[field]!==undefined){if(typeof note[field]!=='string')throw Error('journal note field');result[field]=note[field];}
  if(validReflectionFormat(note.reflectionFormat,note.reflection))result.reflectionFormat=note.reflectionFormat;
  if(note.comments!==undefined){if(!Array.isArray(note.comments)||!note.comments.every(validComment))throw Error('journal note comments');result.comments=note.comments;}
  return result;
}
function validatedBackup(payload) {
  const input = payload?.data;
  if (payload?.format !== 'meomum-qt' || ![1,2,3].includes(payload.version) ||
      !isObject(input?.journal) || !isObject(input.marks)) throw Error('backup format');
  const result = blank();
  result.verseIllustrations=readVerseIllustrations(input.verseIllustrations);
  result.literalEdits=input.literalEdits;
  result.wordGlossEdits=readWordGlossEdits(input.wordGlossEdits);
  if(input.torahNotes!==undefined){if(!isObject(input.torahNotes))throw Error('torah notes');for(const [day,note] of Object.entries(input.torahNotes)){if(!validDay(day)||!isObject(note)||typeof note.body!=='string'||typeof note.done!=='boolean')throw Error('torah note');result.torahNotes[day]={body:note.body,done:note.done,...(validReflectionFormat(note.reflectionFormat,note.body)?{reflectionFormat:note.reflectionFormat}:{}),...(typeof note.recordAt==='string'?{recordAt:note.recordAt}:{}),...(typeof note.updated==='string'?{updated:note.updated}:{})};}}
  for (const [day,entry] of Object.entries(input.journal)) {
    const dayDate = new Date(day+'T12:00:00');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || dateKey(dayDate)!==day || !isObject(entry) ||
        typeof entry.done!=='boolean' || !Array.isArray(entry.verses) || !entry.verses.every(validRef)) throw Error('journal');
    const safeEntry = {done:entry.done,verses:[...new Set(entry.verses)]};
    if(entry.localHighlights!==undefined)safeEntry.localHighlights=validatedLocalHighlights(entry.localHighlights);
    if(entry.localHighlightRanges!==undefined)safeEntry.localHighlightRanges=validatedLocalHighlightRanges(entry.localHighlightRanges);
    for (const part of [...Object.keys(parts),'reflection','title','recordAt','created']) {
      if (!Object.hasOwn(entry,part)) continue;
      if (typeof entry[part]!=='string') throw Error('journal field');
      safeEntry[part] = entry[part];
    }
    if(validReflectionFormat(entry.reflectionFormat,entry.reflection))safeEntry.reflectionFormat=entry.reflectionFormat;
    if (entry.comments!==undefined) {
      if (!Array.isArray(entry.comments) || !entry.comments.every(validComment) ||
          new Set(entry.comments.map(item=>item.id)).size!==entry.comments.length) throw Error('journal comments');
      safeEntry.comments = entry.comments;
    }
    if(entry.notes!==undefined){if(!Array.isArray(entry.notes)||new Set(entry.notes.map(note=>note.id)).size!==entry.notes.length)throw Error('journal notes');safeEntry.notes=entry.notes.map(validatedJournalNote);}
    result.journal[day] = safeEntry;
  }
  if (input.dailyVerses!==undefined) {
    if (!isObject(input.dailyVerses)) throw Error('daily verses');
    for (const [day,verse] of Object.entries(input.dailyVerses)) {
      if (!validDay(day) || !isObject(verse) || !validRef(verse.ref) ||
          typeof verse.body!=='string' || !verse.body.trim() || verse.body.length>10000 ||
          typeof verse.label!=='string' || verse.label.length>72) throw Error('daily verse');
      result.dailyVerses[day] = {ref:verse.ref,body:verse.body,label:verse.label};
      if (verse.wholeBible===true) result.dailyVerses[day].wholeBible = true;
    }
  }
  if (input.dailyNotes!==undefined) {
    if (!isObject(input.dailyNotes)) throw Error('daily notes');
    for (const [day,note] of Object.entries(input.dailyNotes)) {
      if (!validDay(day) || !isObject(note) || !validRef(note.ref) ||
          typeof note.body!=='string' || !note.body.trim() || note.body.length>dailyNoteLimit) throw Error('daily note');
      result.dailyNotes[day] = {ref:note.ref,body:note.body};
    }
  }
  for (const [key,mark] of Object.entries(input.marks)) {
    if (!validRef(key) || !isObject(mark) || (mark.color!==undefined && !Object.hasOwn(colors,mark.color)) ||
        (mark.note!==undefined && typeof mark.note!=='string')) throw Error('mark');
    if (mark.highlight!==undefined && !validColor(mark.highlight)) throw Error('highlight');
    if (mark.underline!==undefined && (!isObject(mark.underline) || !validColor(mark.underline.color) ||
        (!Object.hasOwn(markStyles,mark.underline.style) && mark.underline.style!=='double') || mark.underline.style==='fill')) throw Error('underline');
    if (mark.noteVerses!==undefined && (!Array.isArray(mark.noteVerses) || !mark.noteVerses.length ||
        mark.noteVerses[0]!==verseNumber(key) || !mark.noteVerses.every((verse,index,list)=>
          Number.isInteger(verse) && verse<=500 && (!index || verse>list[index-1])))) throw Error('note verses');
    const extraMemos=mark.extraMemos;
    if(extraMemos!==undefined&&(!Array.isArray(extraMemos)||new Set(extraMemos.map(memo=>memo?.id)).size!==extraMemos.length||
      !extraMemos.every(memo=>isObject(memo)&&validId(memo.id)&&typeof memo.note==='string'&&memo.note.trim()&&validDay(memo.noteDay)&&
        Array.isArray(memo.noteVerses)&&memo.noteVerses[0]===verseNumber(key)&&memo.noteVerses.every((verse,index,list)=>
          Number.isInteger(verse)&&verse<=500&&(!index||verse>list[index-1])))))throw Error('extra verse memos');
    result.marks[key] = {extraMemos:extraMemos?.map(memo=>({
      id:memo.id,note:memo.note,noteAt:typeof memo.noteAt==='string'?memo.noteAt:undefined,noteDay:memo.noteDay,
      noteVerses:memo.noteVerses,noteFormat:validReflectionFormat(memo.noteFormat,memo.note)?memo.noteFormat:undefined,
      noteAppearance:memoAppearance(memo.noteAppearance)
    })),color:mark.color,note:mark.note,highlight:mark.highlight,underline:mark.underline,
      markAt:typeof mark.markAt==='string'?mark.markAt:undefined,noteAt:typeof mark.noteAt==='string'?mark.noteAt:undefined,group:validId(mark.group)?mark.group:undefined,markDay:validDay(mark.markDay)?mark.markDay:undefined,
      noteDay:validDay(mark.noteDay)?mark.noteDay:undefined,noteVerses:mark.noteVerses,
      noteFormat:validReflectionFormat(mark.noteFormat,mark.note)?mark.noteFormat:undefined,
      noteAppearance:memoAppearance(mark.noteAppearance),
      noteEnd:Number.isInteger(mark.noteEnd) && mark.noteEnd>=readRef(key).verse && mark.noteEnd<=500?mark.noteEnd:undefined};
  }
  if (isObject(input.reader)) {
    const {edition,book,chapter} = input.reader;
    if (Object.hasOwn(editions,edition) && Object.hasOwn(titles,book) && Number.isInteger(chapter) &&
        data[edition]?.[book]?.[chapter]) result.reader = {edition,book,chapter};
  }
  if (typeof input.backup==='string' && Number.isFinite(Date.parse(input.backup))) result.backup = input.backup;
  for (const name of ['prayers','newYear']) {
    if (input[name] === undefined) continue;
    if (!Array.isArray(input[name]) || !input[name].every(name==='prayers'?validPrayer:validYear)) throw Error(name);
    if (new Set(input[name].map(item=>item.id)).size!==input[name].length) throw Error('duplicate id');
    result[name] = input[name];
  }
  if (input.verseBundles!==undefined) {
    if (!Array.isArray(input.verseBundles) || !input.verseBundles.every(validVerseBundle) ||
        new Set(input.verseBundles.map(bundle=>bundle.id)).size!==input.verseBundles.length) throw Error('verse bundles');
    result.verseBundles = input.verseBundles;
  }
  if(input.highlightHistory!==undefined){if(!isObject(input.highlightHistory)||!Object.values(input.highlightHistory).every(validMarkerHistory))throw Error('highlight history');result.highlightHistory=structuredClone(input.highlightHistory);}else result.highlightHistory=migrateMarkerHistory(result.marks);
  if(input.highlightPalette!=null){if(!Array.isArray(input.highlightPalette)||input.highlightPalette.length>12||!input.highlightPalette.every(validColor))throw Error('highlight palette');result.highlightPalette=[...new Set(input.highlightPalette)];}
  if(input.readingExtras!==undefined){if(!isObject(input.readingExtras))throw Error('reading extras');for(const [day,chapters] of Object.entries(input.readingExtras)){if(!validDay(day)||!Array.isArray(chapters)||!chapters.every(validChapter))throw Error('reading extras entry');result.readingExtras[day]=[...new Set(chapters)];}}
  if (input.chapterLog!==undefined) {
    if (!isObject(input.chapterLog)) throw Error('chapter log');
    for (const [day,chapters] of Object.entries(input.chapterLog)) {
      if (!validDay(day) || !Array.isArray(chapters) || !chapters.every(validChapter)) throw Error('chapter log entry');
      result.chapterLog[day] = [...new Set(chapters)];
    }
  }
  if (input.readingRange!=null) {
    if (!isObject(input.readingRange) || !planChapters(canonChapters(),input.readingRange).length) throw Error('reading range');
    result.readingRange = {
      start: input.readingRange.start,
      end: input.readingRange.end,
      startDate: input.readingRange.startDate || '',
      targetDate: input.readingRange.targetDate || ''
    };
  }
  if(typeof input.readingPlanUpdated==='string' && Number.isFinite(Date.parse(input.readingPlanUpdated)))result.readingPlanUpdated=input.readingPlanUpdated;
  if (Array.isArray(input.readingHistory)) {
    result.readingHistory = input.readingHistory;
  }
  if (input.editionLabels!==undefined) {
    if (!isObject(input.editionLabels)) throw Error('edition labels');
    for (const [id,label] of Object.entries(input.editionLabels)) {
      if (!localEditionId(id) || typeof label!=='string' || label.length>72) throw Error('edition label');
      result.editionLabels[id] = label;
    }
  }
  result.quickMarkers = Array.isArray(input.quickMarkers) && input.quickMarkers.length===3 ? input.quickMarkers : ['#e6bc43','#7cb668','#dc7d9c'];
  result.readingGoal = input.readingGoal;
  result.commentaryEdition = input.commentaryEdition;
  result.alignVerseAtTop = input.alignVerseAtTop;
  result.display = input.display;
  result.theme = input.theme;
  result.palette = input.palette;
  result.fontChoice = input.fontChoice;
  result.menuOrder = input.menuOrder;
  result.markerColor = input.markerColor;
  result.markerStyle = input.markerStyle;
  result.comparison = input.comparison;
  result.readingSize = input.readingSize;
  return migrate(result);
}
let pendingImport, pendingComparison = [], pendingMenuOrder = [];
const actions = {
  'pick-apocrypha-chapter':showApocryphaChapterPicker,
  'open-apocrypha-chapter':openApocryphaChapter,
  'torah-edition':showTorahEdition,
  'resume-bible'() {
    const ref = bibleResumeRef();
    if (ref) visit(ref);
    else navigate('bible');
  },
  'close-bible-search'() { closeReaderSearch(true); },
  'pick-search-scope':showSearchScopePicker,
  'personal-search-type'() { showPersonalSearchFilter('type'); },
  'personal-search-year'() { showPersonalSearchFilter('year'); },
  'view-search-selection':showSelectedSearchVerses,
  'choose-menu-order':showMenuOrderPicker,
  'jump-chapter':showChapterJump,
  'pick-edition':showEditionPicker,
  'pick-commentary':() => showCommentaryPicker(),
  'sort-records'() {
    oldestRecordsFirst = !oldestRecordsFirst;
    recordPage = 0;
    render();
    main.querySelector('[data-action="sort-records"]')?.focus({preventScroll:true});
  },
  'clear-record-filters'() {
    for (const key of Object.keys(recordSelection)) recordSelection[key] = '';
    recordPage = 0;
    render();
  },
  'pick-tracker-year'() { showTrackerPicker('year'); },
  'pick-tracker-book'() { showTrackerPicker('book'); },
  'tracker-overview'() {
    const book = trackerBook;
    trackerBook = undefined;
    render();
    (main.querySelector('[data-book-check-detail="'+book+'"]') ??
      main.querySelector('[data-tracker-scope="'+trackerScope+'"]'))?.focus();
  },
  'close-dialog'() { modal.close(); },
  back() { goBack(); },
  'open-today-note'() { showDailyNote(); },
  'open-today-calendar'() {
    selectedDay = dateKey();
    month = selectedDay.slice(0,7);
    navigate('calendar');
  },
  'calendar-date-search'() {
    dialog('날짜로 이동','<div class="date-jump-heading">'+icon('calendar')+'<span>원하는 날의 말씀과 기록을 찾아보세요.</span></div><label class="date-jump-field"><span>연도 · 월 · 일</span><input name="day" type="text" inputmode="numeric" autocomplete="off" enterkeyhint="go" aria-label="이동할 날짜" placeholder="YYYY.MM.DD" value="'+selectedDay.replaceAll('-','.')+'" required><small>숫자 8자리만 입력하세요</small></label><p class="date-jump-error" data-date-error role="alert" hidden></p><footer class="calendar-date-search-actions"><button class="btn" type="button" data-calendar-search-today>오늘로</button><button class="btn primary" type="submit" data-calendar-jump>이 날짜로 이동 '+icon('right')+'</button></footer>','calendar-date-search');
    modal.querySelector('.dialog-close').innerHTML=icon('close');
    requestAnimationFrame(()=>{const input=modal.querySelector('input[name=day]');input.focus({preventScroll:true});input.select();});
  },
  'calendar-today'() {
    selectedDay = dateKey();
    month = selectedDay.slice(0,7);
    render();
    main.querySelector('[data-action="calendar-today"]')?.focus({preventScroll:true});
  },
  'choose-font'() { document.querySelector('#custom-font-file-he')?.click() || document.querySelector('#custom-font-file')?.click(); },
  'choose-font-ko'() { document.querySelector('#custom-font-file-ko').click(); },
  'choose-font-he'() { document.querySelector('#custom-font-file-he').click(); },
  'choose-font-grc'() { document.querySelector('#custom-font-file-grc').click(); },
  'choose-font-en'() { document.querySelector('#custom-font-file-en').click(); },
  'remove-custom-font'(button) { confirmCustomFontRemoval(button.dataset.lang); },
  'confirm-custom-font-removal'(button) { return removeCustomFont(button); },
  'set-lang-font'(btn) {
    const el = btn || event?.target?.closest('[data-lang-font]');
    const lang = el?.dataset.lang;
    const font = el?.dataset.langFont;
    if (lang && font) {
      if (lang === 'ko') state.fontKorean = font;
      else if (lang === 'he') state.fontHebrew = font;
      else if (lang === 'grc') state.fontGreek = font;
      else if (lang === 'en') state.fontEnglish = font;
      applyDisplay();
      save();
      render();
    }
  },
  'choose-bdb'() { if(importingEditions||deletingEdition)return;const input=document.getElementById('bdb-files');input.value='';pickingBibleFiles=true;document.documentElement.dataset.filePickerOpen='true';input.click(); },
  'reset-reading-range'() {
    const canon = canonChapters();
    if (!canon.length) return;
    modal.querySelector('[data-range-book="시작"]').value = canon[0].split('/')[0];
    modal.querySelector('[data-range-chapter="시작"]').value = canon[0].split('/')[1];
    modal.querySelector('[data-range-book="끝"]').value = canon.at(-1).split('/')[0];
    modal.querySelector('[data-range-chapter="끝"]').value = canon.at(-1).split('/')[1];
  },
  'archive-reading-plan'() {
    const range = state.readingRange;
    const scope = planChapters(canonChapters(),range);
    const {counts}=readingProgress([]);
    if (!range || !scope.length || scope.some(key=>!counts.has(key))) {
      return notify('아직 체크하지 않은 장이 있어요. 계획은 잠시 보관할 수 있어요.');
    }
    dialog('완료한 통독 계획 보관',
      '<p>계획 범위의 '+scope.length+'장을 모두 체크했어요. 완료 기록으로 보관할까요?</p>'+
      '<div class="row"><button type="button" class="btn" data-action="close-dialog">취소</button>'+
      '<button type="button" class="btn primary" data-action="confirm-archive-plan">완료 후 보관</button></div>');
  },
  async 'confirm-archive-plan'(button) {
    const range = state.readingRange;
    const scope = planChapters(canonChapters(),range);
    const {counts}=readingProgress([]);
    if (!range || !scope.length || scope.some(key=>!counts.has(key))) return;
    if (button) button.disabled=true;
    const history = state.readingHistory || [];
    const previousUpdated = state.readingPlanUpdated;
    const endDate = dateKey();
    state.readingHistory = [{
      id:'plan-'+newId(),
      title:(history.length+1)+'회차 성경 통독',
      rangeLabel:chapterLabel(range.start)+(range.start===range.end?'':' ~ '+chapterLabel(range.end)),
      startDate:range.startDate || '',
      endDate,completedAt:endDate,status:'completed',
      chaptersCount:scope.length,range:structuredClone(range),goal:state.readingGoal
    },...history];
    state.readingRange = null;
    state.readingPlanUpdated = new Date().toISOString();
    if (!await save()) {
      state.readingHistory=history;
      state.readingRange=range;
      state.readingPlanUpdated=previousUpdated;
      if (button) button.disabled=false;
      return;
    }
    modal.close();
    render();
    notify('완료한 통독을 보관했어요.');
  },
  'set-app-font'(btn) {
    const f = (btn || event?.target?.closest('[data-font]'))?.dataset.font;
    if (f) {
      state.fontChoice = f;
      applyDisplay();
      save();
      render();
    }
  },
  'plan-mode-daily'() {
    modal.querySelectorAll('.plan-mode-tab').forEach(t=>t.classList.toggle('active',t.dataset.action==='plan-mode-daily'));
    const dailyPanel = modal.querySelector('#plan-mode-daily-panel');
    const targetPanel = modal.querySelector('#plan-mode-target-panel');
    if (dailyPanel) dailyPanel.hidden = false;
    if (targetPanel) targetPanel.hidden = true;
  },
  'plan-mode-target'() {
    modal.querySelectorAll('.plan-mode-tab').forEach(t=>t.classList.toggle('active',t.dataset.action==='plan-mode-target'));
    const dailyPanel = modal.querySelector('#plan-mode-daily-panel');
    const targetPanel = modal.querySelector('#plan-mode-target-panel');
    if (dailyPanel) dailyPanel.hidden = true;
    if (targetPanel) targetPanel.hidden = false;
  },
  'edit-reading-range'() { showReadingRange(); },
  'save-reading-range'() { saveReadingRange(); },
  'reset-reading-range'() { setReadingRange(null); },
  highlight() { showMarkDialog(); },
  'quick-marker'() { if (Date.now()>=ignoreMarkerClick) quickMarker(); },
  'apply-dot-marker'(button) {
    const preset = Number(button.dataset.preset);
    const color = (state.quickMarkers || ['#e6bc43','#7cb668','#dc7d9c'])[preset] || '#e6bc43';
    const keys = [...chosen];
    const markers = activeVerseMarkers();
    const allHaveColor = keys.length && keys.every(key => {
      const m = verseMark(markers.get(verseAddress(key))?.mark);
      return m && markers.get(verseAddress(key))?.mark.markDay===markerRecordDay() && m.color?.toLowerCase() === color.toLowerCase();
    });
    if (allHaveColor) {
      applyVerseMarks(keys, undefined, '형광펜을 지웠어요.');
    } else {
      applyVerseMarks(keys, {style: 'fill', color}, (preset + 1) + '번 형광펜을 칠했어요.');
    }
  },
  'save-to-quick'(button) {
    const preset = Number(button.dataset.preset);
    const colorInput = modal.querySelector('#mark-color');
    const color = colorInput?.value;
    if (validColor(color)) {
      if (!Array.isArray(state.quickMarkers)) state.quickMarkers = ['#e6bc43','#7cb668','#dc7d9c'];
      state.quickMarkers[preset] = color;
      save();
      notify((preset + 1) + '번 퀵 형광펜에 지정했어요.');
      render();
    }
  },
  'undo-marker'() {
    if (!lastMarkerEdit) return;
    for (const [key,previous] of lastMarkerEdit) {
      if (previous) state.marks[key] = previous;
      else delete state.marks[key];
    }
    if(lastMarkerHistory){state.highlightHistory=lastMarkerHistory;lastMarkerHistory=undefined;}
    lastMarkerEdit = undefined;
    modal.close();
    save();
    render();
  },
  compare() {
    const address=state.reader;
    const available = Object.entries(editions).filter(([key])=>key!==address.edition);
    pendingComparison = comparisonEditions(state.comparison,address.edition);
    const choices = available.map(([id,label])=>{
      const rank = pendingComparison.indexOf(id)+1;
      return '<label class="compare-choice"><input type="checkbox" name="compare-edition" value="'+esc(id)+'" '+(rank?'checked':'')+'>'+
        esc(label)+'<span class="compare-order">'+(rank || '')+'</span></label>';
    });
    dialog('역본 대조','<p class="muted">함께 볼 번역본을 선택하세요. 선택한 순서대로 표시돼요.</p>'+
      '<div class="stack" role="group" aria-label="함께 볼 번역본">'+choices.join('')+'</div>'+
      '<div class="row"><button class="btn" type="button" data-action="stop-compare" '+(!pendingComparison.length?'disabled':'')+'>대조 끄기</button><button class="btn primary" type="button" data-action="start-compare">적용</button></div>');
  },
  'start-compare'() { setComparison(pendingComparison); },
  'stop-compare'() { setComparison([]); },
  'apply-mark'() { applyMark(); },
  'erase-mark'() { applyMark(true); },
  'add-prayer'() { showPrayerEditor(); },
  'open-today-thoughts'() { todayThoughtsOpen=!todayThoughtsOpen;render();if(todayThoughtsOpen)document.getElementById('today-thoughts')?.scrollIntoView({behavior:'smooth',block:'start'}); },
  'add-thought'() { showThoughtEditor(); },
  'add-year'() { showYearEditor(); },
  'add-verse-illustration'() {
    const refs=[...chosen];
    if(!refs.length)return;
    const key=refs.sort((left,right)=>verseNumber(left)-verseNumber(right))[0];
    navigate('verse-illustration/'+key);
  },
  'add-year-reference'() { addYearReference(modal.querySelector('form[name="year-editor"]')); },
  'delete-item'() { removeItem(); },
  'save-comment'() { saveComment(); },
  'reset-display'() { state.display = {}; save(); render(); },
  note() {
    if(view==='torah')return showTorahSelectionNote();
    const refs = [...chosen];
    if (!refs.length) return;
    const key = refs[0];
    openVerseMemo([{key,verses:refs.map(verseNumber)}]);
  },
  'save-note'() { saveVerseNote(); },
  async 'copy-verses'() {
    const refs=[...chosen].filter(ref=>verseText(ref));
    if(!refs.length)return notify('복사할 구절을 선택해 주세요.');
    const text=groupedPassageRefs(refs).map(group=>passageGroupLabel(group,false)+' · '+editionLabel(group.edition)+'\n'+group.keys.map(ref=>verseNumber(ref)+' '+verseText(ref)).join('\n')).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      notify('선택한 구절을 복사했어요.');
    } catch {
      dialog('구절 복사','<p class="muted">아래 본문을 선택해 복사해 주세요.</p>'+
        editorField('선택한 구절','verses',text,'textarea','readonly rows="6"'));
    }
  },
  attach() {beginJournalAttach();},
  clear() { chosen.clear(); renderPreservingSplitScroll(); },
  export() {
    const timestamp = new Date().toISOString();
    const editionLabels = {...state.editionLabels,...Object.fromEntries(Object.entries(editions).filter(([id])=>localEditionId(id)))};
    const blob = new Blob([JSON.stringify({format:'meomum-qt',version:3,data:{...state,editionLabels,backup:timestamp}},null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'meomum-qt-'+dateKey()+'.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url),30000);
    state.backup = timestamp;
    save();
    render();
  },
  import() { document.querySelector('#backup-file').click(); },
  async restore() {
    if (!pendingImport) return;
    const previous = state;
    state = pendingImport;
    lastMarkerEdit = undefined;
    pendingImport = undefined;
    modal.close();
    if (await save()) notify('백업 기록을 복원했어요.');
    else state = previous;
    render();
  },
  'gh-toggle-auto'() {
    const checked = document.querySelector('#gh-auto-toggle')?.checked ?? true;
    localStorage.setItem('logbible-gh-auto', checked ? 'true' : 'false');
    if (!checked) markGhOffline();
    notify(checked ? '클라우드 자동 동기화를 켰어요.' : '클라우드 자동 동기화를 껐어요.');
    render();
    refreshGhDevices(true);
    if(checked)checkGhAutoSync(true);
  },
  async 'gh-backup'(silent=false,upload=true) {
    const token=document.querySelector('#gh-token-input')?.value.trim();
    const user=document.querySelector('#gh-user-input')?.value.trim();
    if(token)localStorage.setItem('logbible-gh-token',token);
    if(user)localStorage.setItem('logbible-gh-user',user);
    if(upload)triggerGhAutoBackup({schedule:false});
    await checkGhAutoSync(true,true,silent!==true);
  },
  async 'gh-restore'() { await actions['gh-backup'](false,false); },
};
function stepChapter(offset) {
  const reader = state.reader;
  const source = data[reader.edition];
  if (!source) return;
  const chapters = availableChapters(reader.edition);
  const next = chapters[chapters.indexOf(reader.book+'/'+reader.chapter)+offset];
  if (!next) return;
  const [book,chapter] = next.split('/');
  reader.book = book;
  reader.chapter = Number(chapter);
  const first = Object.keys(source[book][chapter]).find(verse=>source[book][chapter][verse]);
  const verse = first ? Number(first) : 1;
  studySelection.commentary.location = {book,chapter:Number(chapter),verse};
  studySelection.original.location = {book,chapter:Number(chapter),verse};
  setReadingBookmark(readerAddress()+'/'+verse);
  chosen.clear();
  save();
  render();
  window.scrollTo(0,0);
}
function bookPickerContext() {
  const {edition,book} = state.reader;
  const selection = studySelection[view];
  return selection
    ? {book:selection.location?.book,source:Object.fromEntries(books.map(([code])=>[code,studyBookChapters(view,code)])),selection}
    : {book,source:data[edition],edition};
}
function pickerOptions(items,active,attribute) {
  return '<div class="reader-picker-options">'+items.map(([id,label])=>
    '<button type="button" class="btn" '+attribute+'="'+esc(id)+'"'+(id===active?' aria-current="true"':'')+
    '>'+esc(label)+'</button>').join('')+'</div>';
}
function showTrackerPicker(kind,testament,page) {
  const isBook = kind==='book';
  const selected = isBook?(trackerBook ?? state.reader.book):selectedTrackerYear();
  const section = testament ?? testamentByBook[selected] ?? 'old';
  const items = isBook?books.filter(([book])=>testamentByBook[book]===section):
    [['','전체 연도'],...trackerYears().map(year=>[year,year+'년'])];
  const pageSize = window.innerHeight<520?6:12;
  const pages = Math.ceil(items.length/pageSize);
  const initial = Math.floor(items.findIndex(([value])=>value===selected)/pageSize);
  const current = Math.max(0,Math.min(page ?? initial,pages-1));
  const tabs = isBook?'<div class="settings-tabs tracker-testaments" role="group" aria-label="구약 또는 신약">'+
    [['old','구약'],['new','신약']].map(([key,label])=>
      '<button type="button" data-tracker-testament="'+key+'" aria-pressed="'+(key===section)+'">'+label+'</button>').join('')+'</div>':'';
  const pager = pages>1?'<nav class="row tracker-picker-pages" aria-label="선택 목록 페이지">'+
    [[current-1,'이전','left'],[current+1,'다음','right']].map(([number,label,glyph])=>
      '<button type="button" class="btn" data-tracker-page="'+number+'" data-tracker-kind="'+kind+'" data-tracker-section="'+section+
      '" aria-label="'+label+' 페이지" '+(number<0 || number>=pages?'disabled':'')+'>'+icon(glyph)+'</button>').join('<span>'+(current+1)+' / '+pages+'</span>')+'</nav>':'';
  dialog(isBook?'성경 선택':'연도 선택',tabs+
    pickerOptions(items.slice(current*pageSize,(current+1)*pageSize),selected,isBook?'data-tracker-book':'data-tracker-year')+pager,'tracker-picker');
  modal.querySelector('#active-dialog-title')?.focus({preventScroll:true});
}
function chooseTrackerValue(kind,value) {
  modal.close();
  if (kind==='book') return showBookChecksDetail(value);
  trackerYear = value;
  render();
  main.querySelector('.stats-year-tile[aria-pressed=true]')?.focus({preventScroll:true});
}
function showBookChecksDetail(book) {
  if (!Object.hasOwn(titles,book)) return;
  trackerBook = book;
  render();
  const heading=main.querySelector('#book-checks-heading');
  heading?.scrollIntoView({block:'nearest'});
  heading?.focus({preventScroll:true});
}
function showEditionPicker() {
  if (view!=='bible' || !state.reader.edition) return;
  dialog('번역본 선택',pickerOptions(Object.entries(editions),state.reader.edition,'data-pick-edition'));
}
function showCommentaryPicker(page) {
  if (view!=='commentary') return;
  const items = Object.values(commentaries).map(({id,label})=>[id,label]);
  const active = studySource('commentary')?.id;
  if (!items.length) return;
  const pageSize = window.innerHeight<520?4:8;
  const pages = Math.ceil(items.length/pageSize);
  const current = Math.max(0,Math.min(page ?? Math.floor(items.findIndex(([id])=>id===active)/pageSize),pages-1));
  const pager = pages>1?'<nav class="row tracker-picker-pages" aria-label="주석 목록 페이지">'+
    '<button type="button" class="btn" data-commentary-page="'+(current-1)+'" aria-label="이전 페이지" '+(current===0?'disabled':'')+'>'+icon('left')+'</button>'+
    '<span>'+(current+1)+' / '+pages+'</span>'+
    '<button type="button" class="btn" data-commentary-page="'+(current+1)+'" aria-label="다음 페이지" '+(current+1===pages?'disabled':'')+'>'+icon('right')+'</button></nav>':'';
  dialog('주석 선택',pickerOptions(items.slice(current*pageSize,(current+1)*pageSize),active,'data-pick-commentary')+pager);
}
function chooseCommentary(id) {
  if (view!=='commentary' || !Object.hasOwn(commentaries,id)) return;
  const position = currentReadingPosition();
  const previous = studySource('commentary')?.id;
  modal.close();
  if (id!==previous) {
    state.commentaryEdition = id;
    studySelection.commentary.location = position;
    readingArrival = undefined;
    save();
    render();
    if (position?.verse && studyChapterVerses('commentary',position.book,position.chapter)[position.verse]) {
      showVerseArrival('study-v-'+position.verse);
    } else window.scrollTo(0,0);
  }
  main.querySelector('[data-action="pick-commentary"]')?.focus({preventScroll:true});
}
function chooseEdition(edition) {
  if (!Object.hasOwn(editions,edition)) return;
  const reader = state.reader;
  modal.close();
  if (reader.edition!==edition) {
    const chapters = data[edition]?.[reader.book];
    const location = chapters
      ? {book:reader.book,chapter:chapters[reader.chapter]?reader.chapter:Object.keys(chapters)[0]}
      : initialReader(edition);
    setReader([edition,location.book,location.chapter,1].join('/'));
    render();
  }
  main.querySelector('[data-action="pick-edition"]')?.focus({preventScroll:true});
}
function bookPickerSections(items,active,attribute) {
  const initial=testamentByBook[active]||(['old','new'].find(scope=>items.some(([code])=>testamentByBook[code]===scope)))||'old';
  return '<div class="book-picker-shell"><div class="book-picker-tabs" role="group" aria-label="구약 신약 선택">'+[['old','구약'],['new','신약']].map(([scope,label])=>'<button type="button" data-book-picker-tab="'+scope+'" aria-pressed="'+(scope===initial)+'">'+label+'</button>').join('')+'</div><div class="book-picker">'+[['old','구약'],['new','신약']].map(([scope,label])=>{const choices=items.filter(([code])=>testamentByBook[code]===scope);return '<section class="book-picker-section" data-book-picker-panel="'+scope+'" '+(scope===initial?'':'hidden')+' aria-label="'+label+'">'+(choices.length?pickerOptions(choices,active,attribute):'<p class="muted">이 자료에는 '+label+' 성경책이 없어요.</p>')+'</section>';}).join('')+'</div></div>';
}
document.addEventListener('click',event=>{const button=event.target.closest('[data-book-picker-tab]');if(!button)return;const shell=button.closest('.book-picker-shell');shell.querySelectorAll('[data-book-picker-tab]').forEach(tab=>tab.setAttribute('aria-pressed',tab===button));shell.querySelectorAll('[data-book-picker-panel]').forEach(panel=>panel.hidden=panel.dataset.bookPickerPanel!==button.dataset.bookPickerTab);});
function showBookPicker() {
  const {book,source} = bookPickerContext();
  if (!source) return;
  dialog('성경책 선택',bookPickerSections(books.filter(([code])=>source[code]),book,'data-pick-book'));
}
function showRecordPicker(key) {
  if (!Object.hasOwn(recordPickerLabels,key)) return;
  const [label,all] = recordPickerLabels[key];
  const items = recordPickerItems(key,recordRows());
  const active = recordSelection[key];
  const attribute = 'data-record-option';
  const choices = key==='book'
    ? pickerOptions([['',all]],active,attribute)+bookPickerSections(items,active,attribute)
    : pickerOptions([['',all],...items],active,attribute);
  dialog(label+' 선택','<div class="stack" data-record-filter="'+key+'">'+choices+'</div>');
}
function chooseRecordOption(button) {
  const {recordFilter:key} = button.closest('[data-record-filter]').dataset;
  recordSelection[key] = button.dataset.recordOption;
  if(key==='year')recordSelection.month='';
  recordPage = 0;
  modal.close();
  render();
  main.querySelector('[data-action="pick-record-'+key+'"]')?.focus({preventScroll:true});
}
function chooseBook(book) {
  const current = bookPickerContext();
  const chapters = current.source?.[book];
  if (!chapters) return;
  modal.close();
  if (current.book!==book) {
    const chapter = Number(Object.keys(chapters)[0]);
    studySelection.commentary.location = {book,chapter,verse:1};
    studySelection.original.location = {book,chapter,verse:1};
    if (current.selection) {
      current.selection.location = {book,chapter,verse:1};
      state.reader.book = book;
      state.reader.chapter = chapter;
    } else {
      setReader([current.edition,book,chapter,1].join('/'));
    }
    render();
  }
  main.querySelector('[data-action="pick-book"]')?.focus({preventScroll:true});
}
document.addEventListener('click',async event => {
  if (!readerSearchInput.hidden && !readerSearchForm.contains(event.target) && !modal.contains(event.target)) closeReaderSearch();
  const button = event.target.closest('button');
  if (!button) return;
  if (event.detail&&Date.now()<ignoreCalendarSwipeClickUntil&&button.closest('.calendar-month'))return;
  if (event.detail && Date.now()<ignoreReaderSwipeClickUntil && button.closest('.bible-passage')) {
    ignoreReaderSwipeClickUntil = 0;
    return;
  }
  const target = button.dataset;
  if (target.literalAction) return changeLiteralEdit(button);
  if (target.wordGlossAction) return changeWordGloss(button);
  if(target.saveIllustration)return saveVerseIllustration(button,target.saveIllustration);
  if(target.deleteIllustration)return saveVerseIllustration(button,target.deleteIllustration,true);
  if(Object.hasOwn(target,'splitLocation'))return showSplitLocation();
  if(target.splitLocationStage)return showSplitLocation(button.form.dataset.splitBook,target.splitLocationStage);
  if(target.splitLocationBook)return showSplitLocation(target.splitLocationBook);
  if(target.splitLocationPage)return showSplitLocation(button.form.dataset.splitBook,'chapter',Number(target.splitLocationPage));
  if(target.splitLocationChapter)return applySplitLocation(button.form.dataset.splitBook,Number(target.splitLocationChapter));
  if(['-1','1'].includes(target.studyVerseStep))return stepStudyVerse(Number(target.studyVerseStep));
  if(['-1','1'].includes(target.splitVerseStep))return stepSplitVerse(Number(target.splitVerseStep));
  if(Object.hasOwn(target,'torahSplitOriginal')&&view==='torah'){
    splitAddresses.get(view).edition=torahOriginalSource;
    renderSplitReader('original',false);
    main.querySelector('[data-torah-split-original]')?.focus({preventScroll:true});
    return;
  }
  if(target.splitField)return showSplitPicker(target.splitField,Object.hasOwn(target,'splitLeft'));
  if(target.splitOption)return selectSplitOption(target.splitOption,event.detail===0);
  if(target.readingGoalStep){
    const field=modal.querySelector('#range-daily-goal');if(!field)return;
    const current=Number(field.value)||1;field.value=Math.max(1,Math.min(30,current+Number(target.readingGoalStep)));
    modal.querySelector('[data-reading-goal-step="-1"]').disabled=Number(field.value)<=1;
    modal.querySelector('[data-reading-goal-step="1"]').disabled=Number(field.value)>=30;
    return;
  }

  if(target.popupCommentaryChoice){if(!commentaries[target.popupCommentaryChoice])return;state.commentaryEdition=target.popupCommentaryChoice;save();return restorePopupCommentary();}
  if(target.todayRecordFilter||'todayRecordPage' in target){
    const section=button.closest('[data-daily-record-view]');
    const recordView=dailyRecordViews[section?.dataset.dailyRecordView];
    if(!recordView)return;
    if(target.todayRecordFilter){recordView.filter=target.todayRecordFilter;recordView.page=0;}
    else recordView.page=Math.max(0,Number(target.todayRecordPage)||0);
    render();return;
  }
  if(target.journalSelect){if(journalTextSelection.size&&window.getSelection()?.toString())return;journalTextSelection.clear();if(journalChosen.has(target.journalSelect))journalChosen.delete(target.journalSelect);else journalChosen.add(target.journalSelect);render();return;}
  if('journalSelectionClear' in target){journalChosen.clear();journalTextSelection.clear();window.getSelection()?.removeAllRanges();render();return;}
  if(target.journalStudy)return showSelectedStudy(target.journalStudy,false,journalChosen);
  if(target.journalHighlight){
   const entry=journalEntry(selectedDay),previous={...(entry.localHighlights||{})},previousRanges=structuredClone(entry.localHighlightRanges||{});entry.localHighlights={...previous};entry.localHighlightRanges=structuredClone(previousRanges);
   for(const ref of journalChosen){if(!entry.verses.includes(ref))continue;const selection=journalTextSelection.get(ref);
    if(selection){const list=entry.localHighlightRanges[ref]||[];if(target.journalHighlight==='erase')entry.localHighlightRanges[ref]=list.flatMap(r=>r.end<=selection.start||r.start>=selection.end?[r]:[...(r.start<selection.start?[{...r,end:selection.start}]:[]),...(r.end>selection.end?[{...r,start:selection.end}]:[])]);else if(validColor(target.journalHighlight))entry.localHighlightRanges[ref]=[...list,{...selection,color:target.journalHighlight}];}
    else if(target.journalHighlight==='erase'){delete entry.localHighlights[ref];delete entry.localHighlightRanges[ref];}else if(validColor(target.journalHighlight))entry.localHighlights[ref]=target.journalHighlight;
   }
   window.getSelection()?.removeAllRanges();journalTextSelection.clear();if(!await save()){entry.localHighlights=previous;entry.localHighlightRanges=previousRanges;}render();return;
  }
  if(target.studyPreview)return showSelectedStudy(target.studyPreview);
  if(target.torahStudyRef){if(target.torahCommentary&&commentaries[target.torahCommentary]){state.commentaryEdition=target.torahCommentary;save();}return showTorahVerse(target.torahStudyRef,target.torahStudyMode);}
  if(spiritStudyAction(target)){render();window.scrollTo({top:0,behavior:'instant'});requestAnimationFrame(()=>{if(view==='seven-study')window.scrollTo({top:0,behavior:'instant'});});return;}
  if(target.ghDeviceRemove){confirmGhDeviceRemoval(target.ghDeviceRemove);return;}
  if(target.ghDeviceConfirm){changeGhDeviceVisibility(target.ghDeviceConfirm,true);return;}
  if(target.ghDeviceRestore){ghDeviceIdentity().then(id=>changeGhDeviceVisibility(id,false));return;}
  if(target.studySection||'studyTribe' in target||target.studyContrast){
    if('studyTribe' in target)studyLibraryAction({studyTribe:target.studyTribe});
    if(target.studySection)studyLibraryAction({studySection:target.studySection});
    if(target.studyContrast)studyLibraryAction({studyContrast:target.studyContrast});
    render();
    const topLevelTab=Boolean(button.closest('.study-section-tabs'));
    const section=topLevelTab?main:target.studyContrast?main.querySelector('.study-comparison-switch'):main.querySelector('.study-full-detail') ?? main.querySelector('.study-reading-content');
    if(section){
      const align=()=>{if(!section.isConnected||view!=='seven-study')return;if(topLevelTab){window.scrollTo({top:0,behavior:'instant'});return;}const header=document.querySelector('.top').getBoundingClientRect().bottom;window.scrollTo({top:Math.max(0,section.getBoundingClientRect().top+window.scrollY-header-10),behavior:'instant'});};
      align();requestAnimationFrame(align);
    }
    return;
  }
  if (atlasAction(target) || hebrewAction(target) || hebrewGuideAction(target) || torahScheduleAction(target)) { render(); return; }
  if (target.atlasRef) {
    const address = target.atlasRef;
    const edition = [state.reader.edition,...Object.keys(editions)].find(id=>verseText(id+'/'+address));
    if (edition) visit(edition+'/'+address);
    else notify('관련 구절을 보려면 해당 성경책이 있는 번역본을 추가해 주세요.');
    return;
  }
  if(target.action==='restore-draft')return restoreDraft(button.form);
  if (target.action==='discard-draft') return discardDraft(button.form);
  if (target.settingsSection && Object.hasOwn(settingsSections,target.settingsSection)) {
    settingsSection = target.settingsSection;
    render();
    main.querySelector('[data-settings-section="'+settingsSection+'"]')?.focus({preventScroll:true});
    return;
  }
  if (target.readingHistoryPage) {
    readingHistoryPage += Number(target.readingHistoryPage);
    render();
    (main.querySelector('[data-reading-history-page="'+target.readingHistoryPage+'"]:enabled') ||
      main.querySelector('[data-reading-history-page]:enabled'))?.focus({preventScroll:true});
    return;
  }
  if (target.personalFilter) return choosePersonalSearchFilter(target.personalFilter);
  if (target.searchNoteThought) {
    const [id,commentId]=target.searchNoteThought.split('/');
    closeReaderSearch(false,false);
    return showNoteDiscussion(id,0,'',commentId);
  }
  if ('calendarSearchKey' in target) return openCalendarSearchResult(target.calendarSearchDay,target.calendarSearchKey);
  if ('personalHit' in target){closeReaderSearch();requestAnimationFrame(()=>{const area=modal.open?modal.querySelector('textarea,.record-text'):main.querySelector('.journal-editor textarea,.torah-note-editor textarea,.record-text,.prayer-record,.post-editor');if(area){area.classList.add('search-arrival-row');setTimeout(()=>area.classList.remove('search-arrival-row'),2600);}});}
  if (target.action==='save-verse-bundle') return saveVerseBundle(button);
  if (target.copyBundle) return copyVerseBundle(target.copyBundle);
  if (target.openVerseBundle) {
    const bundle = state.verseBundles.find(item=>item.id===target.openVerseBundle);
    if (bundle) showVerseBundle(bundle.verses,bundle.id);
    return;
  }
  if (target.removeVerseBundle) return confirmItemRemoval('bundle',target.removeVerseBundle);
  if (target.menuChoice) return chooseMenuOrderItem(target.menuChoice);
  if ('recordOption' in target) return chooseRecordOption(button);
  if ('recordPeriodYear' in target) return showRecordPeriod(target.recordPeriodYear);
  if ('recordPeriodValue' in target) {const value=target.recordPeriodValue;recordSelection.year=value.slice(0,4);recordSelection.month=value.length===7?value:'';recordPage=0;modal.close();render();return;}
  if(target.action==='pick-record-period')return showRecordPeriod();
  if (target.action?.startsWith('pick-record-')) return showRecordPicker(target.action.slice('pick-record-'.length));
  if (target.pickEdition) return chooseEdition(target.pickEdition);
  if (target.pickCommentary) return chooseCommentary(target.pickCommentary);
  if ('commentaryPage' in target) return showCommentaryPicker(Number(target.commentaryPage));
  if (target.pickBook) return chooseBook(target.pickBook);
  if (target.trackerTestament) return showTrackerPicker('book',target.trackerTestament,0);
  if ('trackerPage' in target) return showTrackerPicker(target.trackerKind,target.trackerSection,Number(target.trackerPage));
  if ('trackerBook' in target) return chooseTrackerValue('book',target.trackerBook);
  if ('trackerYear' in target) return chooseTrackerValue('year',target.trackerYear);
  if (target.bookCheckDetail) return showBookChecksDetail(target.bookCheckDetail);
  if (Object.hasOwn(trackerScopes,target.trackerScope)) {
    trackerScope = target.trackerScope;
    render();
    main.querySelector('[data-tracker-scope="'+trackerScope+'"]')?.focus({preventScroll:true});
    return;
  }
  if (target.action==='pick-book') return showBookPicker();
  if (target.strongCode) return showOriginalMeaning(button);
  if (target.studyReturn) return returnToBible(studySelection[view]?.location,Number(target.studyReturn));
  if(target.torahVerse){if(event.detail && Date.now()<ignoreReaderSwipeClickUntil)return;if(!validRef(target.torahVerse))return;if(chosen.has(target.torahVerse))chosen.delete(target.torahVerse);else chosen.add(target.torahVerse);render();return;}
  if(target.torahMarkRef){if(!validRef(target.torahMarkRef))return;if(target.torahMarkErase)return applyVerseMarks([target.torahMarkRef],undefined,'말씀 표시를 지웠어요.');if(validColor(target.torahMarkColor)){state.markerColor=target.torahMarkColor;state.markerStyle='fill';return applyVerseMarks([target.torahMarkRef],{style:'fill',color:target.torahMarkColor},'형광펜을 적용했어요.');}return;}
  if (target.nav) {
    if (modal.contains(button)) modal.close();
    if (target.nav==='settings' && 'importLink' in target) settingsSection = 'library';
    const studyFromSelection = Object.hasOwn(studySelection,target.nav) && button.closest('.study-shortcuts');
    const studyFromFirstVerse = Object.hasOwn(studySelection,target.nav) && button.closest('.reading-mode-options');
    navigate(target.nav,undefined,Boolean(studyFromSelection),Boolean(studyFromFirstVerse));
    if (target.nav==='bible') refreshLocalEditions();
    if ('importLink' in target) {
      const heading = document.getElementById('local-library-heading');
      heading?.focus({preventScroll:true});
      heading?.scrollIntoView({block:'start'});
    }
    if ('dailyLink' in target) {
      const heading = document.querySelector('#daily-note-heading');
      heading?.focus({preventScroll:true});
      heading?.scrollIntoView({block:'start'});
    }
    return;
  }
  if (target.removeEdition) return confirmEditionRemoval(target.removeEdition);
  if (target.confirmEditionRemoval) return removeLocalEdition(target.confirmEditionRemoval,button);
  if (target.readEdition && Object.hasOwn(editions,target.readEdition)) {
    const {book,chapter} = state.reader;
    const edition = target.readEdition;
    const location = data[edition]?.[book]?.[chapter]?{edition,book,chapter}:initialReader(edition);
    setReader([edition,location.book,location.chapter,1].join('/'));
    return navigate('bible');
  }
  if (target.searchVisit || target.searchBookStart) return visitSearchResult(target.searchVisit ?? target.searchBookStart);
  if (target.searchScope) return chooseSearchScope(target.searchScope);
  if ('searchPage' in target) return changeSearchPage(button);
  if (target.visit) return visit(target.visit);
  if (target.action) return actions[target.action]?.(button);
  if(target.todayPlanMode){todayPlanMode=target.todayPlanMode==='due'?'due':'books';render();return;}
  if(target.todayBookPicker){if(!todayBookPicker){const {next}=todayPlan();const book=todayPlanBook||next[0]?.split('/')[0]||state.reader.book;todayBookScope=testamentByBook[book]||'old';}todayBookPicker=!todayBookPicker;render();return;}
  if(target.todayBookScope){todayBookScope=target.todayBookScope==='old'?'old':'new';render();return;}
  if(target.todayPlanBook&&books.some(([book])=>book===target.todayPlanBook)){todayPlanBook=target.todayPlanBook;todayBookPicker=false;render();return;}
  if (target.openChapter) return openChapter(target.openChapter);
  if (target.checkChapter) return toggleChapter(target.checkChapter);
  if (target.displayStep) return stepDisplay(button);
  if(target.toggleChapterMemos){
    const toggles=refreshChapterMemoToggle(target.toggleChapterMemos);
    const open=button.getAttribute('aria-expanded')!=='true';
    toggles.forEach(toggle=>setVerseMemoExpanded(toggle,open));
    refreshChapterMemoToggle(target.toggleChapterMemos);
    return;
  }
  if(target.toggleVerseMemo){
    setVerseMemoExpanded(button,!expandedVerseMemos.has(verseAddress(target.toggleVerseMemo)));
    refreshChapterMemoToggle(memoChapterKey(target.toggleVerseMemo));
    return;
  }
  if (target.memoHistoryPage!==undefined) {
    const list=button.closest('[data-verse-memo-history]');
    const form=main.querySelector('[data-verse-memo-key]');
    if(list&&form){
      list.innerHTML=previousVerseMemoList(form.dataset.verseMemoKey,Number(target.memoHistoryPage));
      const buttons=list.querySelectorAll('[data-memo-history-page]');
      const next=buttons[button.getAttribute('aria-label')==='다음 페이지'?1:0];
      (next?.disabled?list.querySelector('[data-memo-history-page]:enabled'):next)?.focus({preventScroll:true});
    }
    return;
  }
  if (target.editVerseNote) return showVerseNote(target.editVerseNote);
  if (target.deleteNote) return confirmItemRemoval('note',target.deleteNote,undefined,button.closest('[data-verse-memo-history]'));
  if (target.prayerFilter) { prayerFilter = target.prayerFilter; return render(); }
  if(target.commentsKey&&'commentsPage' in target){const page=Number(target.commentsPage);if(Number.isInteger(page)&&page>=0){commentPages.set(target.commentsKey,page);const y=scrollY;render();window.scrollTo({top:y,behavior:'instant'});}return;}
  if(target.attachJournal)return addSelectionToJournal(target.attachJournal);
  if(target.editCompletedJournal){editingCompletedJournals.add(journalEditKey(target.editCompletedJournal));render();return;}
  if(target.editCompletedTorah){editingCompletedTorah.add(target.editCompletedTorah);render();return;}
  if(target.editTorahPage){
    const day=target.editTorahPage;if(!validDay(day)||!state.torahNotes[day])return;
    editingCompletedTorah.add(day);
    navigate('torah/'+day,{torahEditReturnDay:day});
    requestAnimationFrame(() => {
      if (activeRoute !== 'torah/'+day) return;
      main.querySelector('.reflection-editor-body')?.scrollIntoView({block:'center',behavior:'instant'});
    });
    return;
  }
  if(target.editTorahNote)return showTorahNoteEditor(target.editTorahNote);
  if(target.saveTorahEdit)return saveTorahNoteEdit(target.saveTorahEdit,button);
  if (target.editDailyNote) return showDailyNote(target.editDailyNote);
  if(target.editRecordColor)return showRecordHighlightColor(target.editRecordColor);
  if(target.recordColorSwatch){const field=modal.querySelector('#record-highlight-color');if(field&&validColor(target.recordColorSwatch)){field.value=target.recordColorSwatch;previewRecordHighlightColor();}return;}
  if(target.saveRecordColor)return recolorRecordHighlight(target.saveRecordColor,modal.querySelector('#record-highlight-color')?.value);
  if (target.deleteHighlight) return confirmHighlightRemoval(target.deleteHighlight);
  if (target.removeHighlight) {
    const record = highlightRecord(target.removeHighlight);
    if (!record) return modal.close();
    if(record.mark.historyKeys?.length)return editHistoricalHighlight(record);
    const passage = record.key.slice(0,record.key.lastIndexOf('/'));
    return applyVerseMarks(record.verses.map(verse=>passage+'/'+verse),undefined,'말씀 표시를 지웠어요.',true);
  }
  if (target.prayer) return showPrayerEditor(state.prayers.find(item => item.id===target.prayer));
  if (target.yearEdit) return showYearEditor(state.newYear.find(item => item.id===target.yearEdit));
  if (target.removeYearRef) {
    const form=button.form;
    if(!await requestRemoval('담은 말씀을 삭제할까요?',reference(target.removeYearRef)+' 구절을 새해 말씀 목록에서 뺍니다.'))return;
    yearRefs = yearRefs.filter(ref=>ref!==target.removeYearRef);
    renderYearReferences(form);
    form.elements.reference.focus({preventScroll:true});
    return;
  }
  if (target.delete) return confirmItemRemoval(target.delete,editId);
  if (target.deletePrayer) return confirmItemRemoval('prayer',target.deletePrayer);
  if (target.deleteDailyNote) return confirmItemRemoval('dailyNote',target.deleteDailyNote);
  if (target.openYear) {
    navigate('newyear');
    document.getElementById('yearly-group-'+target.openYear)?.scrollIntoView({block:'start'});
    return;
  }
  if (target.addJournal || target.startJournal) {
    startTodayJournal();
    main.querySelector('.reflection-editor-body[contenteditable=true]')?.focus({preventScroll:true});
    return;
  }
  if (target.editJournal) {
    const day = target.editJournal, id = target.journalNote ?? '';
    if (!validDay(day) || !state.journal[day]) return;
    const editKey = journalEditKey(day,id);
    editingCompletedJournals.add(editKey);
    navigate(journalRoute(day,id),view==='calendar'?{calendarJournalEditKey:editKey}:undefined);
    main.querySelector('.reflection-editor-body[contenteditable=true]')?.focus({preventScroll:true});
    return;
  }
  if(target.deleteTorah)return confirmItemRemoval('torah',target.deleteTorah);
  if(target.torahEdition)return chooseEdition(target.torahEdition);
  if(target.torahDone){const day=target.torahDone;
    if(history.state?.torahEditReturnDay===day){
      const button=event.target.closest('button'),field=main.querySelector('[data-torah-note]'),previous=state.torahNotes[day];
      if(button?.disabled)return;if(button)button.disabled=true;
      state.torahNotes[day]={...previous,body:field?.value??previous?.body??'',done:true,updated:new Date().toISOString()};
      if(!await save()){state.torahNotes[day]=previous;if(button)button.disabled=false;return;}
      editingCompletedTorah.delete(day);goBack();return;
    }
    editingCompletedTorah.delete(day);state.torahNotes[day]={...state.torahNotes[day],body:state.torahNotes[day]?.body||'',done:true,updated:new Date().toISOString()};save();render();return;
  }
  if (target.deleteJournal){const id=target.journalNote || (view==='journal'?activeJournalId:'');return id?confirmItemRemoval('journal-note',id,target.deleteJournal):confirmItemRemoval('journal',target.deleteJournal);}
  if (target.deleteComment) return confirmItemRemoval('comment',target.deleteComment,target.date);
  if (target.commentDay) return showCommentEditor(target.commentDay,target.commentId);
  if (target.verse) {
    const key = target.verse;
    selectVerse(key);
    renderPreservingSplitScroll();
    if (event.detail===0) document.getElementById(button.id)?.focus({preventScroll:true});
    return;
  }
  if (target.day && view==='calendar' && validDay(target.day)) {
    selectedDay = target.day;
    render();
    if (event.detail===0) main.querySelector('[data-day="'+selectedDay+'"]')?.focus({preventScroll:true});
    return;
  }
  if (target.month==='-1'||target.month==='1')return stepCalendarMonth(Number(target.month));
  if ('recordPage' in target) {
    const page = Number(target.recordPage);
    if (!Number.isInteger(page) || page<0) return;
    recordPage = page;
    render();
    const summary = main.querySelector('#record-list .record-group-summary');
    summary?.focus({preventScroll:true});
    summary?.scrollIntoView({block:'start'});
    return;
  }
  if(target.chapterStatsPeriod&&Object.hasOwn(chapterStatsPeriods,target.chapterStatsPeriod)){
    chapterStatsPeriod=target.chapterStatsPeriod;
    render();
    main.querySelector('[data-chapter-stats-period="'+chapterStatsPeriod+'"]')?.focus({preventScroll:true});
    return;
  }
  if(['-1','1'].includes(target.chapterStatsStep)){
    shiftChapterStats(Number(target.chapterStatsStep));
    render();
    main.querySelector('[data-chapter-stats-step="'+target.chapterStatsStep+'"]:enabled')?.focus({preventScroll:true});
    return;
  }
  if (target.filter) { filter = target.filter; recordPage = 0; }
  if (target.step) return stepChapter(Number(target.step));
  if (target.done) {
    const entry = journalEntry(target.done);
    const editKey = journalEditKey(target.done);
    if (history.state?.calendarJournalEditKey === editKey) {
      const pageKey = history.state.pageKey;
      const previousDone = entry.done;
      button.disabled = true;
      entry.done = true;
      const saved = await save();
      if (!saved) {
        entry.done = previousDone;
        button.disabled = false;
        return;
      }
      editingCompletedJournals.delete(editKey);
      if (history.state?.pageKey === pageKey) goBack();
      return;
    }
    entry.done = true;
    editingCompletedJournals.delete(editKey);
    save().then(saved => { if (saved && entry.done) notify('달력에 QT 완료를 표시했어요.'); });
  }
  if (target.remove) return confirmJournalVerseRemoval(target.remove,target.date);
  if (target.confirmJournalRemove) return removeJournalVerse(target.confirmJournalRemove,target.date,target.noteId||'');
  if (target.filter || target.done) render();
});
function cancelMarkerHold() {
  clearTimeout(markerHold);
  markerPointer = undefined;
}
main.addEventListener('pointerdown',event => {
  if (event.isPrimary){
    ignoreReaderSwipeClickUntil=0;
    ignoreCalendarSwipeClickUntil=0;
  }
  if(event.pointerType==='touch'){
    calendarSwipe=undefined;
    if(view==='calendar'&&event.isPrimary&&event.clientX>22&&event.clientX<window.innerWidth-22&&event.target.closest('.calendar-month .calendar')){
      calendarSwipe={id:event.pointerId,x:event.clientX,y:event.clientY};
    }
  }
  if (event.pointerType==='touch') {
    readerSwipe = undefined;
    if (event.isPrimary && event.clientX>22 && event.clientX<window.innerWidth-22) {
      const inBible=view==='bible' && event.target.closest('.bible-passage') &&
        !event.target.closest('.passage-heading, .verse-memo-toggle, .verse-memo-preview');
      const inApocrypha=view==='apocrypha' && event.target.closest('.apocrypha-passage');
      if(inBible||inApocrypha)readerSwipe={id:event.pointerId,x:event.clientX,y:event.clientY,route:activeRoute};
    }
  }
  if (event.button!==0 || !event.target.closest('[data-action="quick-marker"]')) return;
  markerPointer = {id:event.pointerId,x:event.clientX,y:event.clientY};
  markerHold = setTimeout(() => {
    ignoreMarkerClick = Date.now()+800;
    cancelMarkerHold();
    if (chosen.size) showMarkDialog();
  },480);
});
main.addEventListener('pointermove',event => {
  if (markerPointer?.id===event.pointerId &&
      Math.hypot(event.clientX-markerPointer.x,event.clientY-markerPointer.y)>10) cancelMarkerHold();
});
document.addEventListener('pointerup',event=>{
  cancelMarkerHold();
  if(calendarSwipe?.id===event.pointerId){
    const {x,y}=calendarSwipe;
    calendarSwipe=undefined;
    const horizontal=event.clientX-x,vertical=event.clientY-y;
    if(Math.abs(horizontal)>=48&&Math.abs(horizontal)>=Math.abs(vertical)*1.4){
      ignoreCalendarSwipeClickUntil=Date.now()+350;
      stepCalendarMonth(horizontal<0?1:-1);
    }
    return;
  }
  if (!readerSwipe || readerSwipe.id!==event.pointerId) return;
  const {x,y,route} = readerSwipe;
  readerSwipe = undefined;
  const horizontal = event.clientX-x, vertical = event.clientY-y;
  if (activeRoute!==route || Math.abs(horizontal)<65 || Math.abs(horizontal)<Math.abs(vertical)*1.4) return;
  ignoreReaderSwipeClickUntil = Date.now()+350;
  const direction=horizontal<0?1:-1;
  if(view==='bible')stepChapter(direction);
  if(view==='apocrypha')stepApocryphaChapter(direction);
});
document.addEventListener('pointercancel',event=>{
  cancelMarkerHold();
  if (readerSwipe?.id===event.pointerId) readerSwipe = undefined;
  if(calendarSwipe?.id===event.pointerId)calendarSwipe=undefined;
});
main.addEventListener('contextmenu',event => {
  if (event.target.closest('[data-action="quick-marker"]')) event.preventDefault();
});
let writingCaretTimer;
let writingSettleTimers=[];
function scheduleWritingCaret(field){
  clearTimeout(writingCaretTimer);writingSettleTimers.forEach(clearTimeout);
  writingSettleTimers=[60,220,480].map(delay=>setTimeout(()=>keepWritingCaretVisible(field),delay));
}
function writingMirror(field,text,caret=false){
  const style=getComputedStyle(field),mirror=document.createElement('div');
  mirror.style.cssText='position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none;height:auto;min-height:0;max-height:none;white-space:pre-wrap;overflow-wrap:break-word;box-sizing:border-box;';
  for(const key of ['fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','wordSpacing','paddingTop','paddingBottom','paddingLeft','paddingRight','borderTopWidth','borderBottomWidth','borderLeftWidth','borderRightWidth','borderStyle','wordBreak','tabSize'])mirror.style[key]=style[key];
  mirror.style.width=field.getBoundingClientRect().width+'px';mirror.textContent=text;
  if(caret){const marker=document.createElement('span');marker.textContent='\u200b';mirror.append(marker);}
  else mirror.append(document.createTextNode('\u200b'));
  document.body.append(mirror);return mirror;
}
function isWritingField(field){if(field===readerSearchInput||['calendar-date-search','prayer-answer'].includes(field?.form?.name))return false;return field?.matches?.('textarea:not([readonly]),input:not([readonly]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=color]):not([type=range]):not([type=file])');}
function reflectionEditorFocused(){
  return document.activeElement?.matches('.reflection-editor-body[contenteditable="true"]');
}
const androidKeyboard = /Android/i.test(navigator.userAgent);
function updateWritingViewport(){
  const field=document.activeElement,active=!!isWritingField(field),viewport=window.visualViewport;
  document.documentElement.classList.toggle('writing-focused',active);
  document.documentElement.classList.toggle('android-reflection-focused',
    androidKeyboard && !!field?.matches('.keyboard-sensitive-editor .reflection-editor-body[contenteditable="true"]'));
  const inset=active?Math.max(0,innerHeight-(viewport?.height||innerHeight)-(viewport?.offsetTop||0)):0;
  document.documentElement.style.setProperty('--keyboard-inset',inset+'px');
  if(modal.open&&modal.querySelector('form[name="year-editor"]')){
    modal.style.setProperty('--year-visible-height',(viewport?.height||innerHeight)+'px');
    modal.style.setProperty('--year-visible-top',(viewport?.offsetTop||0)+'px');
  }
  if(active)scheduleWritingCaret(field);
}
function keepWritingCaretVisible(field){
  if(document.activeElement!==field||!isWritingField(field)||field.form?.name==='year-editor')return;
  const line=parseFloat(getComputedStyle(field).lineHeight)||20;
  let top=field.getBoundingClientRect().top;
  if(field.tagName==='TEXTAREA'){
    const mirror=writingMirror(field,field.value.slice(0,field.selectionEnd??field.value.length),true),marker=mirror.lastElementChild;
    top+=marker.getBoundingClientRect().top-mirror.getBoundingClientRect().top-field.scrollTop;mirror.remove();
  }
  const viewport=window.visualViewport,offset=viewport?.offsetTop||0;
  // Keep the caret clear of the keyboard accessory bar as well as the keyboard.
  const bounds=field.getBoundingClientRect();
  const card=field.closest('.post-editor,.torah-note-editor,dialog')||field.form;
  const footer=card?.querySelector('.post-actions,.torah-reflection-footer,.year-editor-actions,.verse-note-actions,.torah-edit-actions,footer');
  const tail=footer?Math.max(0,footer.getBoundingClientRect().bottom-bounds.bottom):0;
  const touchKeyboard=!!viewport&&innerHeight-viewport.height>100;
  // Leave the editor's real footer below the current line, rather than merely exposing the caret.
  const footerRoom=Math.min(240,Math.max(150,tail+24));
  const bottom=offset+(viewport?.height||innerHeight)-(touchKeyboard?62:26)-footerRoom;
  const header=document.querySelector('.top')?.getBoundingClientRect();
  const upper=Math.min(bottom-line,Math.max(offset+14,header&&header.bottom<bottom?header.bottom+10:offset+14));
  const delta=top+line>bottom?top+line-bottom:top<upper?top-upper:0;
  if(Math.abs(delta)<=3)return;
  let remaining=delta,parent=field.parentElement;
  while(parent&&parent!==document.body){const style=getComputedStyle(parent);if(/auto|scroll/.test(style.overflowY)&&parent.scrollHeight>parent.clientHeight+2){const before=parent.scrollTop;parent.scrollTop+=remaining;remaining-=parent.scrollTop-before;if(Math.abs(remaining)<=3)return;}parent=parent.parentElement;}
  window.scrollBy({top:remaining,behavior:'instant'});
}

function resizeWriting(field){
  if(!field?.isConnected||field.tagName!=='TEXTAREA'||!field.getBoundingClientRect().width)return;
  const mirror=writingMirror(field,field.value||field.placeholder||'');
  const height=Math.ceil(mirror.getBoundingClientRect().height);mirror.remove();
  const minimum=parseFloat(getComputedStyle(field).minHeight)||0;
  const next=Math.max(height,minimum);if(Math.abs(field.getBoundingClientRect().height-next)>1)field.style.height=next+'px';
  if(document.activeElement===field)scheduleWritingCaret(field);
}
document.addEventListener('input',event=>{if(event.target.tagName==='TEXTAREA')resizeWriting(event.target);});
document.addEventListener('compositionend',event=>{if(event.target.tagName==='TEXTAREA')resizeWriting(event.target);});
document.addEventListener('focusin',updateWritingViewport);
document.addEventListener('focusout',()=>setTimeout(updateWritingViewport,0));
window.visualViewport?.addEventListener('resize',updateWritingViewport);
window.visualViewport?.addEventListener('scroll',()=>{if(document.activeElement?.form?.name==='year-editor')updateWritingViewport();});
// Visual viewport scroll is also caused by our own caret correction; do not restart it.
document.addEventListener('selectionchange',()=>{const field=document.activeElement;if(isWritingField(field))scheduleWritingCaret(field);});
document.addEventListener('input',event=>{if(isWritingField(event.target)&&event.target.tagName!=='TEXTAREA')updateWritingViewport();});
function resizeEditorWriting() {
  main.querySelectorAll('[data-torah-note], [data-journal-field="reflection"], [data-thought-editor] textarea, [data-prayer-editor] textarea')
    .forEach(resizeWriting);
}
modal.addEventListener('input',event=>{
  const field = event.target;
  if(field.form?.name==='calendar-date-search'&&field.name==='day'){
    const before=field.value.slice(0,field.selectionStart??field.value.length).replace(/\D/g,'').length;
    const digits=field.value.replace(/\D/g,'').slice(0,8);
    field.value=digits.slice(0,4)+(digits.length>4?'.'+digits.slice(4,6):'')+(digits.length>6?'.'+digits.slice(6,8):'');
    let position=0,count=0;while(position<field.value.length&&count<before){if(/\d/.test(field.value[position]))count++;position++;}field.setSelectionRange(position,position);
    field.form.querySelector('[data-date-error]').hidden=true;return;
  }
  if(field.id==='record-highlight-color')previewRecordHighlightColor();
  if(field.form?.name==='torah-note-edit'&&field.name==='body')persistTorahEdit(field.form);
  updateDraft(field.form);
  if (field.tagName==='TEXTAREA' && (field.form?.name==='year-editor' || field.form?.classList?.contains('note-editor-dialog'))) resizeWriting(field);
  if (field.name==='reference' && field.form?.name==='year-editor') field.form.querySelector('[data-year-ref-status]').textContent = '';
  updateEditorDate(field);
});
modal.addEventListener('keydown',event=>{
  const field = event.target;
  if (event.key!=='Enter' || event.isComposing || field.name!=='reference' || field.form?.name!=='year-editor') return;
  event.preventDefault();
  field.form.requestSubmit();
});
let journalSaveTimer;
main.addEventListener('input',event => {
  const field = event.target;
  updateDraft(field.form);
  updateEditorDate(field);
  if(field.form?.dataset.commentForm)commentDrafts.set(journalEditKey(field.form.dataset.commentForm),field.value);
  if(field.dataset.torahNote){const day=field.dataset.torahNote;state.torahNotes[day]={...state.torahNotes[day],body:field.value,...(field.reflectionFormat?{reflectionFormat:field.reflectionFormat}:{}),recordAt:state.torahNotes[day]?.recordAt||new Date().toISOString(),done:state.torahNotes[day]?.done||false,updated:new Date().toISOString()};resizeWriting(field);const del=main.querySelector('[data-delete-torah]');if(del)del.hidden=!torahNoteExists(day);save();return;}
  if (field.tagName==='TEXTAREA' && (field.form?.dataset.thoughtEditor || field.form?.dataset.prayerEditor)) resizeWriting(field);
  if (field.dataset.journalField) {
    if(field.readOnly)return;
    const entry = journalEntry(selectedDay);
    if(field.value.trim())entry.recordAt ??= new Date().toISOString();
    entry[field.dataset.journalField] = field.value;
    if (field.reflectionFormat) entry.reflectionFormat = field.reflectionFormat;
    const delBtn = main.querySelector('[data-delete-journal]');
    if (delBtn) delBtn.hidden = !hasJournalContent(entry);
    if (field.tagName==='TEXTAREA') resizeWriting(field);
    clearTimeout(journalSaveTimer);
    journalSaveTimer = setTimeout(() => {
      save();
    }, 600);
  }
  if (field.id==='reading-goal') {
    document.getElementById('reading-goal-value').textContent = field.value+'장';
    field.setAttribute('aria-valuetext',field.value+'장');
  }
});
main.addEventListener('focusout', event => {
  if (event.target.dataset?.journalField) {
    clearTimeout(journalSaveTimer);
    save();
  }
});
main.addEventListener('toggle',event=>{
  if (event.target.open && event.target.matches('[data-prayer-editor] .post-response')) {
    event.target.querySelectorAll('textarea').forEach(resizeWriting);
  }
},true);
readerSearchInput.addEventListener('input',()=>{
  if (isPageSearchable(view)) {
    personalSearchSubmitted = true;
    renderPersonalSearch();
  } else clearReaderSearchResults();
});
readerSearchPanel.addEventListener('change',event=>{
  const field = event.target;
  const key = field.dataset.searchSelect;
  if (!key) return;
  if (field.checked) selectedSearchVerses.add(key);
  else selectedSearchVerses.delete(key);
  const button = readerSearchPanel.querySelector('[data-action="view-search-selection"]');
  button.disabled = !selectedSearchVerses.size;
  button.querySelector('.search-tool-pill > span').textContent = selectedSearchVerses.size?'모아 보기 ('+selectedSearchVerses.size+')':'모아 보기';
});
readerSearchForm.addEventListener('submit',event=>{
  event.preventDefault();
  if (readerSearchInput.hidden) return showReaderSearch();
  readerSearchInput.blur();
  if (isPageSearchable(view)) {
    personalSearchSubmitted = true;
    return renderPersonalSearch();
  }
  submitReaderSearch();
});
window.addEventListener('resize',()=>{
  resizeEditorWriting();
  if(!reflectionEditorFocused()&&!document.activeElement?.matches('input,textarea'))refreshVerseScrollLayout();
  if (modal.open) modal.querySelectorAll('form[name="year-editor"] textarea, .note-editor-dialog textarea').forEach(resizeWriting);
  if (!bibleSearchResults) return;
  const firstVisible = bibleSearchPage*bibleSearchPageSize;
  bibleSearchPageSize = fitReaderSearchPage();
  updateReaderSearch(Math.floor(firstVisible/bibleSearchPageSize));
});
window.addEventListener('scroll',()=>{
  if(readerSearchLock)return;
  const isReading = view==='bible' || view==='commentary' || view==='original';
  if (!isReading) return;
  if (view==='bible' && renderedBible) {
    const scrollTop = document.scrollingElement.scrollTop;
    if (scrollTop===lastBibleScrollTop) return;
    lastBibleScrollTop = scrollTop;
    if (readingBookmarkTimer===undefined) readingBookmarkTimer = setTimeout(flushReadingBookmark,160);
  }
  if (arrivedVerse) return;
  const pos = currentReadingPosition();
  if (pos && pos.book && pos.chapter) {
    studySelection.commentary.location = {book:pos.book, chapter:pos.chapter, verse:pos.verse ?? 1};
    studySelection.original.location = {book:pos.book, chapter:pos.chapter, verse:pos.verse ?? 1};
    if (view!=='bible') {
      state.reader.book = pos.book;
      state.reader.chapter = pos.chapter;
    }
  }
},{passive:true});
for(const type of ['pointerdown','touchstart','wheel','keydown'])window.addEventListener(type,()=>{if(arrivedVerse)cancelVerseArrival();},{passive:true,capture:true});
window.addEventListener('pagehide',()=>{flushDevotionEdits();flushReadingBookmark();});
document.fonts?.addEventListener('loadingdone',refreshVerseScrollLayout);
function keepScrollInOverlay(event,delta) {
  const overlay = modal.open ? modal : readerSearchPanel.hidden ? null : readerSearchPanel;
  if (!overlay || !event.cancelable) return;
  for (let node = event.target; overlay.contains(node); node = node.parentElement) {
    const remaining = node.scrollHeight-node.clientHeight-node.scrollTop;
    if (((delta<0 && node.scrollTop>0) || (delta>0 && remaining>1)) &&
        /^(auto|scroll)$/.test(getComputedStyle(node).overflowY)) return;
    if (node===overlay) break;
  }
  event.preventDefault();
}
let overlayTouchY;
let bibleTextScale = 1;
const readingScaleSelector='.bible-passage,.commentary-page,.study-selection-popup,.torah-verse-popup';
let biblePinch;
const bibleFontSizes = [
  ['reading-size','fontSize'], ['font-size-ko','fontSize'],
  ['font-size-en','fontSizeEn'], ['font-size-he','fontSizeHe'], ['font-size-grc','fontSizeGrc']
];
function applyBibleTextScale(passage) {
  if (!passage) return;
  for (const [property,key] of bibleFontSizes) {
    const size = displayValue(key,state.display[key]);
    passage.style.setProperty('--'+property,displayValue(key,Math.round(size*bibleTextScale))+'px');
  }
}
function refreshReadingScale() {
  document.querySelectorAll(readingScaleSelector).forEach(applyBibleTextScale);
}
function pinchDistance(touches) {
  return Math.hypot(touches[0].clientX-touches[1].clientX,touches[0].clientY-touches[1].clientY);
}

function preventPageZoom(event) {
  if (event.cancelable) event.preventDefault();
}
document.addEventListener('gesturestart',preventPageZoom,{passive:false});
document.addEventListener('gesturechange',preventPageZoom,{passive:false});
document.addEventListener('wheel',event=>{
  if (event.ctrlKey) return preventPageZoom(event);
  if (event.cancelable && !modal.open && readerSearchPanel.hidden &&
      Math.abs(event.deltaY)>Math.abs(event.deltaX)) {
    const pane=event.target.closest?.('.reading-split-columns > .bible-passage,.reading-split-columns .split-reader-scroll');
    if(pane){
      const unit=event.deltaMode===1?16:event.deltaMode===2?pane.clientHeight:1;
      const delta=event.deltaY*unit;
      const end=Math.max(0,pane.scrollHeight-pane.clientHeight);
      const current=Math.max(0,Math.min(end,pane.scrollTop));
      const next=Math.max(0,Math.min(end,current+delta));
      if(view==='torah'){
        // Finish this wheel movement inside the pane before scrolling the page.
        event.preventDefault();
        if(delta>0?end-current>0.5:current>0.5)pane.scrollTop=next;
        else window.scrollBy({top:delta,behavior:'instant'});
        return;
      }
      const remaining=delta-(next-current);
      if(Math.abs(remaining)>0.5){
        event.preventDefault();
        pane.scrollTop=next;
        window.scrollBy({top:remaining,behavior:'instant'});
      }
      return;
    }
  }
  keepScrollInOverlay(event,event.deltaY);
},{passive:false});
document.addEventListener('touchstart',event=>{
  overlayTouchY = event.touches[0]?.clientY;
  if (event.touches.length < 2) return;
  readerSwipe = undefined;
  calendarSwipe=undefined;
  const passage = event.touches[0].target.closest?.(readingScaleSelector);
  if (event.touches.length===2 &&
      passage && passage.contains(event.touches[1].target)) {
    biblePinch = {passage,distance:Math.max(1,pinchDistance(event.touches)),scale:bibleTextScale};
  } else {
    biblePinch = undefined;
  }
},{passive:true});
document.addEventListener('touchmove',event=>{
  if (event.target.closest?.('.atlas-map')) return;
  if (event.touches.length>1) {
    preventPageZoom(event);
    if (biblePinch?.passage.isConnected && event.touches.length===2) {
      bibleTextScale = Math.min(3,Math.max(.25,biblePinch.scale*pinchDistance(event.touches)/biblePinch.distance));
      refreshReadingScale();
      ignoreReaderSwipeClickUntil = Date.now()+350;
    }
    return;
  }
  if (event.touches.length!==1) return;
  const y = event.touches[0].clientY;
  const delta = (overlayTouchY ?? y)-y;
  overlayTouchY = y;
  if (delta) keepScrollInOverlay(event,delta);
},{passive:false});
function endBiblePinch(event) {
  if (!biblePinch) return;
  biblePinch = undefined;
  overlayTouchY = event.touches[0]?.clientY;
  ignoreReaderSwipeClickUntil = Date.now()+350;
}
document.addEventListener('touchend',endBiblePinch,{passive:true});
document.addEventListener('touchcancel',endBiblePinch,{passive:true});
document.addEventListener('keydown',event=>{
  if (event.key!=='Escape' || readerSearchInput.hidden || modal.open) return;
  event.preventDefault();
  closeReaderSearch(true);
});
modal.addEventListener('submit',event => {
  const form = event.target;
  if (event.submitter?.value==='cancel') return;
  if(form.name==='year-editor'){event.preventDefault();return saveYear(form);}
  if(form.name==='calendar-date-search'){
    event.preventDefault();const raw=form.elements.day.value.trim();
    const parts=raw.match(/^(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*[.일]?$/)||raw.match(/^(\d{4})(\d{2})(\d{2})$/);
    const key=parts?parts[1]+'-'+parts[2].padStart(2,'0')+'-'+parts[3].padStart(2,'0'):'';
    if(!key||!validDay(key)||+parts[1]<1){const error=form.querySelector('[data-date-error]');error.hidden=false;error.textContent='올바른 날짜를 입력해 주세요. 예: 2025. 11. 23.';return;}
    selectedDay=key;month=key.slice(0,7);modal.close();render();return;
  }
  if (form.name==='chapter-jump') {
    event.preventDefault();
    if(event.submitter?.dataset.pickChapter)form.elements.chapter.value=event.submitter.dataset.pickChapter;
    return jumpToChapter(form);
  }
  if (form.dataset.dailyNote) {
    event.preventDefault();
    return saveDailyNote(form);
  }
});
main.addEventListener('submit',async event => {
  const form = event.target;
  if (form.dataset.thoughtEditor) {
    event.preventDefault();
    return saveThought(form);
  }
  if (form.dataset.dailyNote) {
    event.preventDefault();
    return saveDailyNote(form);
  }
  if (form.matches('[data-prayer-editor]')) {
    event.preventDefault();
    return savePrayer(form);
  }
  const day = form.dataset.commentForm;
  if (!day) return;
  event.preventDefault();
  if (!journalEntry(day).done) return;
  const body = new FormData(form).get('comment').trim();
  if (!body) return notify('댓글 내용을 입력해 주세요.');
  const entry = journalEntry(day);
  const commentKey=journalEditKey(day);
  const previous=[...(entry.comments||[])];
  (entry.comments ??= []).push({id:newId(),body,created:new Date().toISOString()});
  const submit=form.querySelector('[type=submit]');if(submit)submit.disabled=true;
  if(!await save()){entry.comments=previous;if(submit)submit.disabled=false;return;}
  commentDrafts.delete(commentKey);commentPages.set('journal/'+commentKey,0);
  render();
});
main.addEventListener('change',async event => {
  const field = event.target;
  updateDraft(field.form);
  updateEditorDate(field);
  if (field.dataset.action === 'set-quick-color') {
    const preset = Number(field.dataset.preset);
    if (!Array.isArray(state.quickMarkers)) state.quickMarkers = ['#e6bc43','#7cb668','#dc7d9c'];
    state.quickMarkers[preset] = field.value;
    save();
    return render();
  }
  if (field.id==='align-verse-at-top') {
    state.alignVerseAtTop = field.checked;
    cancelVerseArrival();
    updateVerseScrollRoom();
    return save();
  }
  if (field.id==='reading-goal') {
    state.readingGoal = Number(field.value);
    state.readingPlanUpdated = new Date().toISOString();
    const focused = document.activeElement===field;
    save();
    render();
    if (focused) document.getElementById('reading-goal')?.focus({preventScroll:true});
  }
  const displayPreference = field.name==='palette'?'palette':{appearance:'theme','font-choice':'fontChoice'}[field.id];
  if (displayPreference) {
    state[displayPreference] = field.value;
    applyDisplay();
    save();
  }
  if (field.id==='custom-font-file-ko' && field.files[0]) return importCustomFont(field.files[0], 'ko');
  if (field.id==='custom-font-file-he' && field.files[0]) return importCustomFont(field.files[0], 'he');
  if (field.id==='custom-font-file-grc' && field.files[0]) return importCustomFont(field.files[0], 'grc');
  if (field.id==='custom-font-file-en' && field.files[0]) return importCustomFont(field.files[0], 'en');
  if (field.id==='custom-font-file' && field.files[0]) return importCustomFont(field.files[0], 'he');
  if (field.id==='backup-file' && field.files[0]) {
    try {
      pendingImport = validatedBackup(JSON.parse(await field.files[0].text()));
      dialog('백업 기록 가져오기','<p>이 기기의 현재 기록을 백업 파일의 내용으로 바꿔요. 현재 기록을 보관하려면 먼저 내보내세요.</p><button class="btn primary block" type="button" data-action="restore">백업으로 복원</button>');
    } catch {
      notify('이 파일을 읽을 수 없어요. 로그바이블에서 내보낸 백업인지 확인해 주세요.');
    }
    field.value = '';
  }
});
function stepDisplay(button) {
  const key = button.dataset.displayStep;
  const setting = settings[key];
  const current = displayValue(key,state.display[key]);
  const value = displayValue(key,Number((current+Number(button.dataset.direction)*setting.step).toFixed(2)));
  if (current===value) return;
  state.display[key] = value;
  const group = button.closest('.reading-stepper');
  group.querySelector('output').textContent = value+' '+setting.unit;
  group.querySelector('[data-direction="-1"]').disabled = value<=setting.min;
  group.querySelector('[data-direction="1"]').disabled = value>=setting.max;
  applyDisplay();
  save();
}
function displayValue(key,value) {
  const setting = settings[key];
  const number = value === '' || value == null ? NaN : Number(value);
  return Number.isFinite(number) ? Math.max(setting.min,Math.min(setting.max,number)) : setting.initial;
}
function migrate(input) {
  const result = {...blank(),...input};
  result.literalEdits=readLiteralEdits(input.literalEdits);
  result.wordGlossEdits=readWordGlossEdits(input.wordGlossEdits);
  result.verseIllustrations=readVerseIllustrations(input.verseIllustrations);
  result.torahNotes=isObject(input.torahNotes)?input.torahNotes:{};
  result.highlightHistory=isObject(input.highlightHistory)?Object.fromEntries(Object.entries(input.highlightHistory).filter(([,entry])=>validMarkerHistory(entry))):migrateMarkerHistory(input.marks);
  result.highlightPalette=Array.isArray(input.highlightPalette)?[...new Set(input.highlightPalette.filter(validColor))].slice(0,12):null;
  result.readingExtras=isObject(input.readingExtras)?Object.fromEntries(Object.entries(input.readingExtras).filter(([day,chapters])=>validDay(day)&&Array.isArray(chapters)&&chapters.every(validChapter))):{};
  result.commentaryEdition = localEditionId(input.commentaryEdition)?input.commentaryEdition:'';
  result.alignVerseAtTop = input.alignVerseAtTop!==false;
  const oldSize = {regular:17,large:20,largest:23};
  const oldFont = Object.hasOwn(oldSize,input.readingSize) ? oldSize[input.readingSize] : undefined;
  result.display = {};
  for (const key of Object.keys(settings)) {
    let value = input.display?.[key];
    if (value == null || value === '' || !Number.isFinite(Number(value))) {
      if (key === 'fontSize') value = oldFont;
      else if (key === 'fontSizeEn') value = input.display?.fontSize ?? 15;
      else if (key === 'fontSizeHe') value = input.display?.originalFontSize ?? 22;
      else if (key === 'fontSizeGrc') value = input.display?.originalFontSize ?? 20;
    }
    result.display[key] = displayValue(key,value);
  }
  result.theme = Object.hasOwn(themes,input.theme)?input.theme:'system';
  const legacyPalettes = {rose:'lavender',coral:'oat',linen:'oat',sage:'gray',navy:'slate'};
  result.palette = Object.hasOwn(palettes,input.palette)?input.palette:
    Object.hasOwn(legacyPalettes,input.palette)?legacyPalettes[input.palette]:'gray';
  result.fontChoice = Object.hasOwn(fontChoices,input.fontChoice)?input.fontChoice:'pretendard';
  const koreanFont = input.fontKorean ?? input.fontChoice;
  result.fontKorean = koreanFont === 'custom' && !customFonts.ko ? 'pretendard' : (koreanFont ?? 'pretendard');
  result.fontEnglish = (input.fontEnglish === 'custom' && customFonts.en) ? 'custom' : 'system';
  result.fontHebrew = (input.fontHebrew === 'custom' && customFonts.he) ? 'custom' : (input.fontHebrew === 'ezra' ? 'ezra' : 'system');
  result.fontGreek = (input.fontGreek === 'custom' && customFonts.grc) ? 'custom' : 'system';
  result.quickMarkers = Array.isArray(input.quickMarkers) && input.quickMarkers.length===3 ? input.quickMarkers : ['#e6bc43','#7cb668','#dc7d9c'];
  const menuOrder = Array.isArray(input.menuOrder) ? input.menuOrder.map(route=>({commentary:'calendar',original:'atlas'}[route] ?? route)).filter(route=>menuItems.has(route)) : [];
  result.menuOrder = [...new Set([...menuOrder,...menuItems.keys()])];
  if (!Object.hasOwn(editions,result.reader.edition)) result.reader.edition = Object.keys(editions)[0] ?? '';
  const {edition,book,chapter} = result.reader;
  if (edition && !data[edition]?.[book]?.[chapter]) result.reader = initialReader(edition);
  result.readingGoal = Number.isInteger(input.readingGoal) && input.readingGoal>=1 && input.readingGoal<=30?input.readingGoal:3;
  result.markerColor = validColor(input.markerColor)?input.markerColor:markerColors.gold;
  result.markerStyle = input.markerStyle==='double'?'solid':Object.hasOwn(markStyles,input.markerStyle)?input.markerStyle:'fill';
  for (const mark of Object.values(result.marks)) {
    if (!mark.underline) continue;
    if (mark.underline.style==='double') mark.underline = {...mark.underline,style:'solid'};
    delete mark.color;
    delete mark.highlight;
  }
  delete result.showCommentary;
  result.comparison = comparisonEditions(input.comparison,result.reader.edition);
  delete result.readingSize;
  for (const entry of Object.values(result.journal).flatMap(entry=>[entry,...(entry.notes ?? [])])) {
    if (typeof entry.reflection!=='string') {
      entry.reflection = Object.entries(parts)
        .filter(([key])=>entry[key]?.trim())
        .map(([key,label])=>label+'\n'+entry[key]).join('\n\n');
    }
    for (const key of Object.keys(parts)) delete entry[key];
  }
  return result;
}
const customFonts = { ko: null, he: null, grc: null, en: null };
const customFontPreference = {ko:'fontKorean',he:'fontHebrew',grc:'fontGreek',en:'fontEnglish'};
function legacyFontLanguage(name = '') {
  const lower = name.toLowerCase();
  return /ezra|sil|heb/.test(lower) ? 'he' : /greek|grc/.test(lower) ? 'grc' : 'ko';
}
function customFontRemoveButton(lang) {
  return customFonts[lang] ? '<button type="button" class="btn small" data-action="remove-custom-font" data-lang="'+lang+'"'+
    (importingFont?' disabled':'')+'>가져온 글꼴 삭제</button>' : '';
}
function confirmCustomFontRemoval(lang) {
  if (importingFont || !Object.hasOwn(customFonts,lang) || !customFonts[lang]) return;
  dialog('가져온 글꼴 삭제','<p><strong>'+esc(customFonts[lang].name)+'</strong> 글꼴을 이 기기의 앱에서 삭제할까요?</p>'+
    '<div class="row"><button class="btn" value="cancel">취소</button>'+
    '<button class="btn danger" type="button" data-action="confirm-custom-font-removal" data-lang="'+lang+'">삭제</button></div>');
}
async function removeCustomFont(button) {
  const lang = button.dataset.lang;
  if (importingFont || !Object.hasOwn(customFonts,lang) || !customFonts[lang]) return;
  importingFont = true;
  button.disabled = true;
  try {
    await new Promise((resolve,reject)=>{
      const transaction = db.transaction('local','readwrite');
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
      const store = transaction.objectStore('local');
      store.delete('custom-font-'+lang);
      const legacy = store.get('custom-font');
      legacy.onsuccess = () => {
        if (legacy.result && legacyFontLanguage(legacy.result.name)===lang) store.delete('custom-font');
      };
    });
    document.fonts.delete(customFonts[lang].face);
    customFonts[lang] = null;
    const preference = customFontPreference[lang];
    if (state[preference]==='custom') state[preference] = lang==='ko' ? 'pretendard' : 'system';
    if (modal.contains(button)) modal.close();
    if (await save()) notify('가져온 글꼴을 삭제했어요.');
  } catch {
    notify('글꼴을 삭제하지 못했어요. 다시 시도해 주세요.');
    button.disabled = false;
  } finally {
    importingFont = false;
    render();
  }
}
function activateCustomFont(lang, name, family, face) {
  if (customFonts[lang]?.face) document.fonts.delete(customFonts[lang].face);
  document.fonts.add(face);
  customFonts[lang] = { name, family, face };
}
async function importCustomFont(file, lang = 'he') {
  if (importingFont) return;
  if (!/\.(ttf|otf|woff2?)$/i.test(file.name) || !file.size || file.size>24*1024*1024) {
    notify('24MB 이하의 TTF, OTF, WOFF 또는 WOFF2 글꼴 파일을 선택해 주세요.');
    return;
  }
  importingFont = true;
  render();
  try {
    const bytes = await file.arrayBuffer();
    const family = 'CustomFont_' + lang;
    const face = await new FontFace(family, bytes).load();
    const name = file.name.normalize('NFC').slice(0,100);
    await storeLocal('custom-font-' + lang, { name, bytes });
    activateCustomFont(lang, name, family, face);
    if (lang === 'ko') state.fontKorean = 'custom';
    else if (lang === 'he') state.fontHebrew = 'custom';
    else if (lang === 'grc') state.fontGreek = 'custom';
    else if (lang === 'en') state.fontEnglish = 'custom';
    if (await save()) {
      const labels = { ko: '한글 본문', he: '히브리어', grc: '헬라어', en: '영어' };
      notify((labels[lang] || '성경') + ' 글꼴로 [' + name + ']을(를) 적용했어요!');
    }
  } catch {
    notify('글꼴을 가져오지 못했어요. 파일 형식과 저장 공간을 확인해 주세요.');
  } finally {
    importingFont = false;
    applyDisplay();
    render();
  }
}

function applyDisplay() {
  const root = document.documentElement;
  const sizeKo = displayValue('fontSize',state.display.fontSize);
  const sizeEn = displayValue('fontSizeEn',state.display.fontSizeEn ?? sizeKo);
  const sizeHe = displayValue('fontSizeHe',state.display.fontSizeHe ?? state.display.originalFontSize ?? 22);
  const sizeGrc = displayValue('fontSizeGrc',state.display.fontSizeGrc ?? state.display.originalFontSize ?? 20);

  root.style.setProperty('--reading-size',sizeKo+'px');
  root.style.setProperty('--font-size-ko',sizeKo+'px');
  root.style.setProperty('--font-size-en',sizeEn+'px');
  root.style.setProperty('--font-size-he',sizeHe+'px');
  root.style.setProperty('--font-size-grc',sizeGrc+'px');
  root.style.setProperty('--original-reading-size',sizeHe+'px');
  const uiSize = Math.max(14,Math.min(24,16+(sizeKo-settings.fontSize.initial)*0.6));
  root.style.fontSize = uiSize+'px';
  root.style.setProperty('--ui-size-offset',(uiSize-16)+'px');
  root.dataset.palette = state.palette;

  const fontFamilies = {
    ko: {
      pretendard: 'Pretendard, -apple-system, sans-serif',
      paperlogy: 'Paperlogy, serif',
      notosanskr: 'NotoSansKR, sans-serif',
      system: '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif',
      custom: customFonts.ko ? `"${customFonts.ko.family}", Pretendard, sans-serif` : 'Pretendard, sans-serif'
    },
    he: {
      ezra: '"LogBible Ezra SIL", "Ezra SIL", serif',
      custom: customFonts.he ? `"${customFonts.he.family}", "LogBible Ezra SIL", serif` : '"LogBible Ezra SIL", serif'
    },
    grc: {
      system: 'system-ui, serif',
      custom: customFonts.grc ? `"${customFonts.grc.family}", serif` : 'system-ui, serif'
    },
    en: {
      system: '-apple-system, BlinkMacSystemFont, serif',
      custom: customFonts.en ? `"${customFonts.en.family}", serif` : '-apple-system, BlinkMacSystemFont, serif'
    }
  };

  const koFont = (state.fontKorean === 'custom' && customFonts.ko)
    ? fontFamilies.ko.custom
    : (fontFamilies.ko[state.fontKorean] || fontFamilies.ko.pretendard);

  const enFont = (state.fontEnglish === 'custom' && customFonts.en)
    ? fontFamilies.en.custom
    : koFont;

  const heFont = (state.fontHebrew === 'custom' && customFonts.he)
    ? fontFamilies.he.custom
    : (state.fontHebrew === 'ezra')
      ? fontFamilies.he.ezra
      : `${koFont}, system-ui, serif`;

  const grcFont = (state.fontGreek === 'custom' && customFonts.grc)
    ? fontFamilies.grc.custom
    : `${koFont}, system-ui, serif`;

  root.style.setProperty('--font-ko', koFont);
  root.style.setProperty('--sans', koFont);
  root.style.setProperty('--font-en', enFont);
  root.style.setProperty('--font-he', heFont);
  root.style.setProperty('--font-grc', grcFont);
  root.style.setProperty('--preferred-font', koFont);
  root.style.fontFamily = koFont;

  root.style.setProperty('--reading-leading',displayValue('lineHeight',state.display.lineHeight));
  root.style.setProperty('--verse-gap',displayValue('verseGap',state.display.verseGap)+'px');
  root.style.setProperty('--reading-tracking',displayValue('letterSpace',state.display.letterSpace)+'px');
  if(bibleTextScale!==1) refreshReadingScale();
  const dark = state.theme==='dark' || (state.theme==='system' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.appearance = dark?'dark':'light';
  root.style.colorScheme=dark?'dark':'only light';
  root.style.backgroundColor=getComputedStyle(root).getPropertyValue('--paper').trim();
  try{localStorage.setItem('logbible-launch-palette',state.palette);localStorage.setItem('logbible-launch-mode',state.theme);localStorage.setItem('logbible-launch-paper',getComputedStyle(root).getPropertyValue('--paper').trim());localStorage.setItem('logbible-launch-ink',getComputedStyle(root).getPropertyValue('--muted').trim());}catch{}
  document.querySelector('meta[name=color-scheme]').content = dark?'dark':'only light';
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--paper').trim();
}
function displayFields() {
  return '<div class="reading-steppers">'+Object.entries(settings).map(([key,setting])=>{
    const value = displayValue(key,state.display[key]);
    return '<div class="reading-stepper" role="group" aria-label="'+setting.label+'"><strong>'+setting.label+'</strong><div class="stepper-controls">'+
      '<button class="step-button" type="button" data-display-step="'+key+'" data-direction="-1" aria-label="'+setting.label+' 줄이기" '+(value<=setting.min?'disabled':'')+'>−</button>'+
      '<output aria-label="'+setting.label+' 현재 값">'+value+' '+setting.unit+'</output>'+
      '<button class="step-button" type="button" data-display-step="'+key+'" data-direction="1" aria-label="'+setting.label+' 늘리기" '+(value>=setting.max?'disabled':'')+'>+</button></div></div>';
  }).join('')+'</div>';
}
function readingPreview() {
  return '<section class="reading-example"><div class="row"><h3>4개 언어 실시간 미리보기</h3><span class="live-chip">실시간 적용</span></div>'+
    '<div class="bible-passage preview-passage">'+
      '<div class="preview-lang-box">'+
        '<div class="row preview-lang-header"><span class="kicker">🇰🇷 한글</span><span class="muted" style="font-size:0.75rem;">시 23:1</span></div>'+
        '<p class="verse-copy" style="font-family:var(--font-ko); font-size:var(--font-size-ko, 15px); margin:2px 0;">여호와는 나의 목자시니 내게 부족함이 없으리로다</p>'+
      '</div>'+
      '<div class="preview-lang-box" style="margin-top:8px;">'+
        '<div class="row preview-lang-header"><span class="kicker">📜 히브리어 (구약 원어)</span><span class="muted" style="font-size:0.75rem;">시 23:1</span></div>'+
        '<p class="verse-copy" lang="he" dir="rtl" style="font-family:var(--font-he); font-size:var(--font-size-he, 22px); margin:2px 0;">יְהוָ֥ה רֹ֝עִ֗י לֹ֣א אֶחְסָֽר׃</p>'+
      '</div>'+
      '<div class="preview-lang-box" style="margin-top:8px;">'+
        '<div class="row preview-lang-header"><span class="kicker">🏛️ 헬라어 (신약 원어)</span><span class="muted" style="font-size:0.75rem;">요 1:1</span></div>'+
        '<p class="verse-copy" lang="grc" style="font-family:var(--font-grc); font-size:var(--font-size-grc, 20px); margin:2px 0;">Ἐν ἀρχῇ ἦν ὁ λόγος, καὶ ὁ λόγος ἦν πρὸς τὸν θεόν</p>'+
      '</div>'+
      '<div class="preview-lang-box" style="margin-top:8px;">'+
        '<div class="row preview-lang-header"><span class="kicker">📖 영어</span><span class="muted" style="font-size:0.75rem;">Ps 23:1</span></div>'+
        '<p class="verse-copy" lang="en" style="font-family:var(--font-en); font-size:var(--font-size-en, 15px); margin:2px 0;">The LORD is my shepherd; I shall not want.</p>'+
      '</div>'+
    '</div></section>';
}
const screenAwakeKey='logbible-screen-awake';
let screenAwakeEnabled=localStorage.getItem(screenAwakeKey)==='true';
let screenWakeLock,screenWakeRequestPending;
function screenAwakeStatus() {
  if(!navigator.wakeLock)return '이 브라우저에서는 화면 꺼짐 방지를 지원하지 않아요.';
  if(!screenAwakeEnabled)return '로그바이블을 보고 있는 동안 기기가 화면을 자동으로 끄지 않도록 해요.';
  if(screenWakeRequestPending)return '화면 꺼짐 방지를 요청하고 있어요.';
  return screenWakeLock&&!screenWakeLock.released?'화면 꺼짐 방지가 켜져 있어요.':'지금은 기기에서 화면 꺼짐 방지를 사용할 수 없어요.';
}
function updateScreenAwakeStatus() {
  const status=document.getElementById('screen-awake-status');
  if(status)status.textContent=screenAwakeStatus();
}
async function syncScreenAwake() {
  if(!screenAwakeEnabled||document.hidden){
    const lock=screenWakeLock;
    screenWakeLock=undefined;
    if(lock&&!lock.released)await lock.release().catch(()=>{});
    updateScreenAwakeStatus();
    return;
  }
  if(!navigator.wakeLock||screenWakeRequestPending||(screenWakeLock&&!screenWakeLock.released))return;
  screenWakeRequestPending=true;
  updateScreenAwakeStatus();
  try{
    const lock=await navigator.wakeLock.request('screen');
    if(!screenAwakeEnabled||document.hidden)await lock.release();
    else{
      screenWakeLock=lock;
      lock.addEventListener('release',updateScreenAwakeStatus,{once:true});
    }
  }catch{}finally{
    screenWakeRequestPending=false;
    updateScreenAwakeStatus();
  }
}
document.addEventListener('visibilitychange',syncScreenAwake);
window.addEventListener('pageshow',syncScreenAwake);
main.addEventListener('change',event=>{
  if(event.target.id!=='screen-awake-toggle')return;
  screenAwakeEnabled=event.target.checked;
  localStorage.setItem(screenAwakeKey,String(screenAwakeEnabled));
  syncScreenAwake();
});
function displaySettings() {
  const swatches = Object.entries(palettes).map(([id,label])=>
    '<label class="palette-option"><input type="radio" name="palette" value="'+id+'" '+(state.palette===id?'checked':'')+'>'+
    '<span class="palette-swatch" data-swatch="'+id+'" aria-hidden="true"></span><span>'+label+'</span></label>').join('');

  const koChips = [
    ['pretendard', '프리텐다드'],
    ['paperlogy', '페이퍼로지'],
    ['notosanskr', '노토 산스'],
    ['system', '기기 기본'],
    ...(customFonts.ko ? [['custom', customFonts.ko.name]] : [])
  ];
  const heChips = [
    ...(customFonts.he ? [['custom', customFonts.he.name]] : []),
    ['ezra', '에즈라 SIL'],
    ['system', '기기 기본']
  ];
  const grcChips = [
    ...(customFonts.grc ? [['custom', customFonts.grc.name]] : []),
    ['system', '기기 기본']
  ];
  const enChips = [
    ...(customFonts.en ? [['custom', customFonts.en.name]] : []),
    ['system', '기기 기본 (한글 글꼴과 동일)']
  ];

  const curKo = state.fontKorean || 'pretendard';
  const curHe = (state.fontHebrew === 'custom' && customFonts.he) ? 'custom' : (state.fontHebrew === 'ezra' ? 'ezra' : 'system');
  const curGrc = (state.fontGreek === 'custom' && customFonts.grc) ? 'custom' : 'system';
  const curEn = (state.fontEnglish === 'custom' && customFonts.en) ? 'custom' : 'system';

  const curKoLabel = koChips.find(([val]) => val === curKo)?.[1] || curKo;
  const curHeLabel = heChips.find(([val]) => val === curHe)?.[1] || curHe;
  const curGrcLabel = grcChips.find(([val]) => val === curGrc)?.[1] || curGrc;
  const curEnLabel = enChips.find(([val]) => val === curEn)?.[1] || curEn;


  return '<div class="section-head"><h2>화면 테마</h2></div><section class="card stack appearance-settings">'+
    '<fieldset class="palette-field"><legend>색상 테마</legend><div class="palette-grid">'+swatches+'</div></fieldset>'+
    '<label class="field">화면 모드<select id="appearance">'+options(Object.entries(themes),state.theme)+'</select></label></section>'+

    '<section class="card screen-awake-setting"><label class="screen-awake-row" for="screen-awake-toggle">'+
    '<span class="screen-awake-icon" aria-hidden="true">'+icon('sun')+'</span><span class="screen-awake-copy">'+
    '<strong>화면 꺼짐 방지</strong><span id="screen-awake-status" role="status">'+screenAwakeStatus()+'</span></span>'+
    '<input type="checkbox" id="screen-awake-toggle" role="switch" aria-label="화면 꺼짐 방지" aria-describedby="screen-awake-status"'+
    (screenAwakeEnabled?' checked':'')+(navigator.wakeLock?'':' disabled')+'></label></section>'+
    '<div class="section-head"><h2>성경 및 언어별 글꼴</h2></div><section class="card stack reading-settings">'+

    '<div class="font-group-block">'+
      '<div class="row font-group-header">'+
        '<span class="font-group-label">🇰🇷 한글 본문 글꼴</span>'+
        '<span class="font-group-current">'+esc(curKoLabel)+'</span>'+
      '</div>'+
      '<div class="font-chip-grid">'+
        koChips.map(([val, label]) =>
          '<button type="button" class="font-chip '+(curKo===val?'active':'')+'" data-action="set-lang-font" data-lang="ko" data-lang-font="'+val+'">'+
          esc(label)+'</button>').join('')+
      '</div>'+
      '<div class="row" style="margin-top:4px;">'+
        '<button type="button" class="btn small" data-action="choose-font-ko">'+(customFonts.ko ? '한글 글꼴 변경' : '+ 한글 글꼴 파일 가져오기')+'</button>'+
        customFontRemoveButton('ko')+
        '<input id="custom-font-file-ko" type="file" accept=".ttf,.otf,.woff,.woff2" hidden>'+
      '</div>'+
    '</div>'+

    '<div class="font-group-block">'+
      '<div class="row font-group-header">'+
        '<span class="font-group-label">📜 히브리어 (구약 원어) 글꼴</span>'+
        '<span class="font-group-current">'+esc(curHeLabel)+'</span>'+
      '</div>'+
      '<div class="font-chip-grid">'+
        heChips.map(([val, label]) =>
          '<button type="button" class="font-chip '+(curHe===val?'active':'')+'" data-action="set-lang-font" data-lang="he" data-lang-font="'+val+'">'+
          esc(label)+'</button>').join('')+
      '</div>'+
      '<div class="row" style="margin-top:4px;">'+
        '<button type="button" class="btn small" data-action="choose-font-he">'+(customFonts.he ? '히브리어 글꼴 변경 (' + esc(customFonts.he.name) + ')' : '+ 히브리어 글꼴 파일(.ttf/.otf) 가져오기')+'</button>'+
        customFontRemoveButton('he')+
        '<input id="custom-font-file-he" type="file" accept=".ttf,.otf,.woff,.woff2" hidden>'+
      '</div>'+
    '</div>'+

    '<div class="font-group-block">'+
      '<div class="row font-group-header">'+
        '<span class="font-group-label">🏛️ 헬라어 (신약 원어) 글꼴</span>'+
        '<span class="font-group-current">'+esc(curGrcLabel)+'</span>'+
      '</div>'+
      '<div class="font-chip-grid">'+
        grcChips.map(([val, label]) =>
          '<button type="button" class="font-chip '+(curGrc===val?'active':'')+'" data-action="set-lang-font" data-lang="grc" data-lang-font="'+val+'">'+
          esc(label)+'</button>').join('')+
      '</div>'+
      '<div class="row" style="margin-top:4px;">'+
        '<button type="button" class="btn small" data-action="choose-font-grc">'+(customFonts.grc ? '헬라어 글꼴 변경 (' + esc(customFonts.grc.name) + ')' : '+ 헬라어 글꼴 파일(.ttf/.otf) 가져오기')+'</button>'+
        customFontRemoveButton('grc')+
        '<input id="custom-font-file-grc" type="file" accept=".ttf,.otf,.woff,.woff2" hidden>'+
      '</div>'+
    '</div>'+

    '<div class="font-group-block">'+
      '<div class="row font-group-header">'+
        '<span class="font-group-label">📖 영어 성경 글꼴</span>'+
        '<span class="font-group-current">'+esc(curEnLabel)+'</span>'+
      '</div>'+
      '<div class="font-chip-grid">'+
        enChips.map(([val, label]) =>
          '<button type="button" class="font-chip '+(curEn===val?'active':'')+'" data-action="set-lang-font" data-lang="en" data-lang-font="'+val+'">'+
          esc(label)+'</button>').join('')+
      '</div>'+
      '<div class="row" style="margin-top:4px;">'+
        '<button type="button" class="btn small" data-action="choose-font-en">'+(customFonts.en ? '영문 글꼴 변경 (' + esc(customFonts.en.name) + ')' : '+ 영문 글꼴 파일(.ttf/.otf) 가져오기')+'</button>'+
        customFontRemoveButton('en')+
        '<input id="custom-font-file-en" type="file" accept=".ttf,.otf,.woff,.woff2" hidden>'+
      '</div>'+
    '</div>'+

    '<p class="muted" style="margin-top:14px;">글자 크기, 줄 간격, 구절 간격을 조정하고 아래 실시간 미리보기에서 확인해 보세요.</p>'+
    displayFields()+readingPreview()+
    '<button class="text-action reset-reading" data-action="reset-display">본문 설정 초기화</button></section>';
}
function validColor(color) {
  return typeof color==='string' && /^#[a-f0-9]{6}$/i.test(color);
}
function verseMark(mark) {
  if (mark?.underline) return mark.underline;
  const color = mark?.highlight ?? markerColors[mark?.color];
  return color?{style:'fill',color}:undefined;
}
function verseAddress(key) {
  return key.slice(key.indexOf('/')+1);
}
function indexVerseMarkers() {
  const index = new Map();
  for (const [key,mark] of Object.entries(state.marks)) {
    if (!verseMark(mark)) continue;
    const address = verseAddress(key);
    const entry = index.get(address);
    if (!entry) index.set(address,{mark,keys:[key]});
    else {
      entry.keys.push(key);
      if ((mark.markDay ?? '')>=(entry.mark.markDay ?? '')) entry.mark = mark;
    }
  }
  return index;
}
function markedText(content,mark) {
  const appearance = verseMark(mark);
  let decoration = '', fill = '';
  if (appearance && validColor(appearance.color)) {
    if (appearance.style==='fill') {
      fill = ' marked-fill';
      decoration = '--verse-highlight-color:'+appearance.color+';';
    }
    else if (Object.hasOwn(markStyles,appearance.style)) decoration =
      'text-decoration-line:underline;text-decoration-style:'+appearance.style+';text-decoration-color:'+appearance.color+';';
  }
  return '<span class="verse-copy"><span class="marked'+fill+'" style="'+decoration+'">'+esc(content)+'</span></span>';
}
function setVerseMark(key,appearance) {
  const mark = state.marks[key];
  if (mark) {
    delete mark.color;
    delete mark.highlight;
    delete mark.underline;
    delete mark.group;
    delete mark.markDay;
    delete mark.markAt;
  }
  if (appearance?.style==='fill') updateMark(key,'highlight',appearance.color);
  else updateMark(key,'underline',appearance);
}
async function applyVerseMarks(keys,appearance,message,confirmed=false) {
  if (!keys.length) return;
  if(!appearance&&!confirmed&&!await requestRemoval('말씀 표시를 삭제할까요?','선택한 구절의 형광펜 또는 밑줄만 지워집니다. 구절 메모와 묵상은 그대로 남아요.'))return;
  const markers = activeVerseMarkers();
  const selection = new Map(keys.map(key=>[verseAddress(key),key]));
  const affected = new Set();
  for (const [address,key] of selection) {
    affected.add(key);
    for (const existing of markers.get(address)?.keys ?? []) affected.add(existing);
  }
  lastMarkerEdit = [...affected].map(key=>[key,state.marks[key]?{...state.marks[key]}:undefined]);
  lastMarkerHistory=structuredClone(state.highlightHistory||migrateMarkerHistory(state.marks));state.highlightHistory??=structuredClone(lastMarkerHistory);
  const group = newId(), markDay = markerRecordDay();
  for (const [address,key] of selection) {
    const existing = markers.get(address);
    for (const duplicate of existing?.keys ?? []) setVerseMark(duplicate,undefined);
    if (appearance) {
      const at=new Date().toISOString();
      if(view!=='torah'||!(state.marks[key]?.markDay>markDay)){setVerseMark(key,appearance);Object.assign(state.marks[key],{group,markDay,markAt:at});}
      state.highlightHistory[markerHistoryId(markDay,key)]={ref:key,day:markDay,appearance:{...appearance},group,at};
    }else delete state.highlightHistory[markerHistoryId(markDay,key)];
  }
  chosen.clear();
  modal.close();
  save().then(saved=>{if(saved)notify(message,'되돌리기','undo-marker');else{for(const [key,old] of lastMarkerEdit||[]){if(old)state.marks[key]=old;else delete state.marks[key];}state.highlightHistory=lastMarkerHistory;render();}});
  render();
}
function quickMarker() {
  const keys = [...chosen];
  const markers = activeVerseMarkers();
  if (keys.every(key=>markers.get(verseAddress(key))?.mark.markDay===markerRecordDay())) applyVerseMarks(keys,undefined,'말씀 표시를 지웠어요.');
  else applyVerseMarks(keys,{style:state.markerStyle,color:state.markerColor},'말씀 표시를 적용했어요.');
}
function setComparison(ids) {
  state.comparison = comparisonEditions(ids,state.reader.edition);
  chosen.clear();
  modal.close();
  save();
  render();
}
function showMarkDialog() {
  const first = chosen.values().next().value;
  const appearance = first && verseMark(activeVerseMarkers().get(verseAddress(first))?.mark);
  const initial = appearance?.color ?? state.markerColor;
  const quickColors = state.quickMarkers || ['#e6bc43','#7cb668','#dc7d9c'];
  dialog('말씀 표시','<p class="marker-intro">선택한 '+chosen.size+'절의 표시를 꾸며보세요.</p>'+
    '<div class="marker-settings"><label class="field">표시 방식<select id="mark-style">'+options(Object.entries(markStyles),appearance?.style ?? state.markerStyle)+'</select></label>'+
    '<label class="field marker-color-field">표시 색상<input type="color" id="mark-color" value="'+initial+'"></label></div>'+
    '<section class="quick-assign-block"><div class="quick-assign-heading"><span>빠른 색상에 저장</span><small>선택한 색상을 기억해요</small></div><div class="quick-assign-grid">'+
    quickColors.map((c,i)=>'<button type="button" class="btn" data-action="save-to-quick" data-preset="'+i+'"><span class="quick-assign-dot" style="background:'+c+'"></span><span>'+(i+1)+'번 지정</span></button>').join('')+'</div></section>'+
    '<footer class="marker-dialog-actions"><button type="button" class="btn destructive" data-action="erase-mark">표시 지우기</button><button type="button" class="btn primary" data-action="apply-mark">적용하기</button></footer>','marker-editor');
}
function applyMark(erase = false) {
  if (erase) return applyVerseMarks([...chosen],undefined,'말씀 표시를 지웠어요.');
  const style = modal.querySelector('#mark-style').value;
  const color = modal.querySelector('#mark-color').value;
  state.markerStyle = style;
  state.markerColor = color;
  applyVerseMarks([...chosen],{style,color},'말씀 표시를 적용했어요.');
}
function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
}
function validId(id) {
  return typeof id==='string' && /^[a-zA-Z0-9-]{1,80}$/.test(id);
}
function validVerseBundle(bundle) {
  return isObject(bundle) && validId(bundle.id) && validDay(bundle.day) &&
    Array.isArray(bundle.verses) && bundle.verses.length>0 && bundle.verses.every(verse=>
      isObject(verse) && validRef(verse.ref) && typeof verse.label==='string' && verse.label.length<=72 &&
      typeof verse.body==='string' && verse.body.length>0 && verse.body.length<=10000);
}
function validPrayer(item) {
  return isObject(item) && validId(item.id) && typeof item.title==='string' &&
    typeof item.body==='string' && typeof item.answer==='string' && typeof item.done==='boolean' && (item.day===undefined || validDay(item.day)) && (item.kind===undefined || item.kind==='thought')&&(item.comments===undefined||(Array.isArray(item.comments)&&item.comments.every(validComment)));
}
function sortedNoteThoughts(item) {
  return [...(item.comments ?? [])].sort((a,b)=>b.created.localeCompare(a.created));
}
function noteDiscussionPreview(item) {
  const comments=sortedNoteThoughts(item);
  const latest=comments[0];
  if (item.kind==='thought') {
    return '<section class="note-discussion-preview"><button type="button" data-note-discussion="'+item.id+'">'+icon('comment')+
      '<span>덧붙인 생각</span><small>'+comments.length+'</small>'+icon('right')+'</button>'+
      (latest?'<p>'+esc(latest.body)+'</p>':'')+'</section>';
  }
  const date=latest && new Date(latest.created);
  return '<section class="note-discussion-preview prayer-discussion-preview"><button type="button" data-note-discussion="'+item.id+'">'+
    '<span class="prayer-discussion-icon">'+icon('comment')+'</span><span class="prayer-discussion-copy">'+
    '<span class="prayer-discussion-label">덧붙인 생각 <small>'+comments.length+'</small></span>'+
    (latest?'<span class="prayer-discussion-excerpt">'+esc(latest.body)+'</span>':'')+'</span>'+
    (latest?'<time datetime="'+esc(latest.created)+'">'+esc(date.toLocaleDateString('ko-KR',{month:'long',day:'numeric'}))+'</time>':'')+
    icon('right')+'</button></section>';
}
let noteThreadId='',noteThreadPage=0,noteCommentEdit='';
const prayerThoughtDate = new Intl.DateTimeFormat('ko-KR',{
  year:'numeric',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'
});
const noteThreadPageSize=5;
function showNoteDiscussion(id,page=0,edit='',selected='') {
  const item=state.prayers.find(item=>item.id===id);
  if (!item) return;
  const comments=sortedNoteThoughts(item);
  const selectionIndex=comments.findIndex(comment=>comment.id===selected);
  const pages=Math.max(1,Math.ceil(comments.length/noteThreadPageSize));
  noteThreadId=id;
  noteCommentEdit=edit;
  noteThreadPage=selectionIndex>=0?Math.floor(selectionIndex/noteThreadPageSize):Math.max(0,Math.min(page,pages-1));
  const editing=comments.find(comment=>comment.id===edit);
  const prayerDiscussion=item.kind!=='thought';
  const formName=prayerDiscussion?'prayer-discussion':'note-discussion';
  const start=noteThreadPage*noteThreadPageSize;
  const rows=comments.slice(start,start+noteThreadPageSize).map(comment=>
    '<article data-note-thought-id="'+esc(comment.id)+'" tabindex="-1"><header><time datetime="'+esc(comment.created)+'">'+
    esc(prayerDiscussion && Number.isFinite(Date.parse(comment.created))
      ? prayerThoughtDate.format(new Date(comment.created))
      : new Date(comment.created).toLocaleString('ko-KR'))+'</time><div class="item-actions">'+
    '<button type="button" class="text-action" data-note-comment-edit="'+esc(comment.id)+'" data-record-icon aria-label="수정" title="수정">'+icon('edit')+'</button>'+
    '<button type="button" class="text-action destructive" data-note-comment-delete="'+esc(comment.id)+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button>'+
    '</div></header><p>'+esc(comment.body)+'</p></article>').join('');
  const body=(selectionIndex>=0 || (prayerDiscussion && item.title)?'<p class="note-thread-context">'+esc(item.title || personalSearchTypes[prayerDiscussion?'prayer':'thought'])+'</p>':'')+
    '<div class="note-thread-compose">'+editorField(editing?'생각 수정':'새 생각 쓰기','body',editing?.body||'','textarea','rows="3" placeholder="이후에 떠오른 생각을 적어보세요."')+
    '<div><button type="button" class="btn primary" data-note-comment-save'+(editing?' data-record-icon aria-label="수정 저장" title="수정 저장"':'')+'>'+
    (editing?icon('check'):'등록')+'</button></div></div>'+
    (rows?'<section class="note-thread-saved"><h3 class="note-thread-heading">'+
      (prayerDiscussion?'기록 '+comments.length+'개':'덧붙인 생각')+'</h3><div class="note-thread-list">'+rows+'</div></section>':'')+
    (pages>1?'<nav class="note-thread-pages" aria-label="덧붙인 생각 페이지">'+
      '<button type="button" class="btn" data-note-thread-page="'+(noteThreadPage-1)+'" aria-label="이전 페이지" '+(!noteThreadPage?'disabled':'')+'>'+icon('left')+'</button>'+
      '<span>'+(noteThreadPage+1)+' / '+pages+'</span>'+
      '<button type="button" class="btn" data-note-thread-page="'+(noteThreadPage+1)+'" aria-label="다음 페이지" '+(noteThreadPage===pages-1?'disabled':'')+'>'+icon('right')+'</button></nav>':'');
  const existing=modal.querySelector('form[name=prayer-discussion]');
  if (prayerDiscussion && modal.open && existing) {
    existing.innerHTML=existing.firstElementChild.outerHTML+body;
  } else {
    dialog(prayerDiscussion?'덧붙인 생각':'생각에 덧붙이기',body,formName);
  }
  resizeWriting(modal.querySelector('textarea'));
  if (selectionIndex>=0) {
    const row=[...modal.querySelectorAll('[data-note-thought-id]')].find(row=>row.dataset.noteThoughtId===selected);
    row?.classList.add('note-thread-match');
    row?.focus({preventScroll:true});
    row?.scrollIntoView({block:'nearest'});
  }
}
async function saveNoteComment(button){if(button.disabled)return;const item=state.prayers.find(item=>item.id===noteThreadId);if(!item)return;const previous=structuredClone(item.comments||[]);if(button.dataset.noteCommentDelete){if(!await requestRemoval('덧붙인 생각 삭제','이 글을 삭제할까요?'))return;item.comments=(item.comments||[]).filter(c=>c.id!==button.dataset.noteCommentDelete);}else{const body=modal.querySelector('textarea').value.trim();if(!body)return notify('내용을 입력해 주세요.');if(noteCommentEdit)item.comments=item.comments.map(c=>c.id===noteCommentEdit?{...c,body}:c);else(item.comments??=[]).push({id:newId(),body,created:new Date().toISOString()});}button.disabled=true;if(!await save()){item.comments=previous;button.disabled=false;return;}render();showNoteDiscussion(item.id,0);}
let prayerCommentPointerAt=0;
modal.addEventListener('pointerdown',event=>{const button=event.target.closest('form[name=prayer-discussion] [data-note-comment-save]');if(!button||event.button>0)return;event.preventDefault();prayerCommentPointerAt=Date.now();saveNoteComment(button);});
modal.addEventListener('click',event=>{if(event.target.closest('form[name=prayer-discussion] [data-note-comment-save]')&&event.detail>0&&Date.now()-prayerCommentPointerAt<800){event.preventDefault();event.stopPropagation();}},true);
document.addEventListener('click',async event=>{
 const button=event.target.closest('button');if(!button)return;
 if(button.dataset.noteDiscussion)showNoteDiscussion(button.dataset.noteDiscussion);
 if(button.dataset.noteThreadPage!==undefined)showNoteDiscussion(noteThreadId,Number(button.dataset.noteThreadPage));
 if(button.dataset.noteCommentEdit)showNoteDiscussion(noteThreadId,noteThreadPage,button.dataset.noteCommentEdit);
 if(button.hasAttribute('data-note-comment-save')||button.dataset.noteCommentDelete)return saveNoteComment(button);
 if(button.dataset.answerPrayer)return showPrayerAnswer(button.dataset.answerPrayer);
 if(button.dataset.savePrayerAnswer)return savePrayerAnswer(button);
});
function showPrayerAnswer(id) {
  const item = state.prayers.find(prayer => prayer.id === id);
  if (!item) return;
  dialog('응답 기록', '<p class="note-answer-title">'+esc(item.title)+'</p>'+
    editorField('응답 내용','answer',item.answer||'','textarea','rows="3" placeholder="어떻게 응답받았는지 남겨보세요."')+
    '<footer class="row"><button type="button" class="btn primary" data-save-prayer-answer="'+item.id+'" data-record-icon aria-label="응답받음으로 저장" title="응답받음으로 저장">'+icon('check')+'</button></footer>',
    'prayer-answer');
  layoutPrayerAnswer();
}

function layoutPrayerAnswer() {
  if (!modal.open || modal.firstElementChild?.name !== 'prayer-answer') return;
  const viewport = window.visualViewport;
  const height = viewport?.height || innerHeight;
  modal.style.setProperty('--prayer-answer-available', height+'px');
  modal.style.setProperty('--prayer-answer-center', ((viewport?.offsetTop || 0) + height / 2)+'px');
}
for (const event of ['resize','scroll']) {
  window.visualViewport?.addEventListener(event, layoutPrayerAnswer);
}

async function savePrayerAnswer(button) {
  const form = button.form;
  if (button.disabled || !modal.open || form?.name !== 'prayer-answer' || modal.firstElementChild !== form) return;
  const item = state.prayers.find(prayer => prayer.id === button.dataset.savePrayerAnswer);
  if (!item) return;
  const field = form.elements.answer;
  if (!field.value.trim()) return notify('응답 내용을 입력해 주세요.');
  button.disabled = true;
  field.blur();
  const previous = {answer:item.answer, done:item.done};
  item.answer = field.value.trim();
  item.done = true;
  if (!await save()) {
    Object.assign(item, previous);
    button.disabled = false;
    return;
  }
  prayerFilter = 'answered';
  if (modal.firstElementChild === form) modal.close();
  render();
  notify('응답받음으로 옮겼어요.');
}

// Keep the keyboard from moving the dialog between press and release.
modal.addEventListener('pointerdown', event => {
  const button = event.target.closest('[data-save-prayer-answer]');
  if (button && event.button === 0) event.preventDefault();
});
modal.addEventListener('pointerup', event => {
  const button = event.target.closest('[data-save-prayer-answer]');
  if (!button || event.pointerType !== 'touch' || !event.isPrimary) return;
  const bounds = button.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) return;
  savePrayerAnswer(button);
});

function validYear(item) {
  return isObject(item) && validId(item.id) && Number.isInteger(item.year) && item.year>=1900 && item.year<=9999 &&
    typeof item.title==='string' && typeof item.note==='string' && Array.isArray(item.refs) && item.refs.every(validRef) && (item.day===undefined || validDay(item.day));
}
function thoughtsScreen() {
  const items = state.prayers.filter(item=>item.kind==='thought')
    .sort((a,b)=>(b.day ?? '').localeCompare(a.day ?? ''));
  const groups = new Map();
  for (const item of items) {
    const year=item.day||'';
    if(!groups.has(year))groups.set(year,[]);
    groups.get(year).push(item);
  }
  const list = [...groups].map(([year,notes])=>'<section class="thought-group"><header class="thought-group-header">'+
    '<h2>'+icon('calendar')+(year?esc(longDate(year)):'날짜 미기록')+'</h2><span>'+notes.length+'건</span></header>'+
    notes.map(note=>thoughtCard(note,true)).join('')+'</section>').join('');
  return '<section class="thought-page"><header class="page-heading thought-page-heading"><p class="eyebrow">THOUGHT NOTES</p><div class="thought-title-row"><h1>생각 노트</h1><button type="button" class="btn primary thought-add record-create-button" data-action="add-thought">'+recordCreateGlyph()+'<span>생각 노트 추가</span></button></div><p class="lead">어떤 생각이든 자유롭게 적어보세요.</p></header><div class="devotion-total thought-total"><span>'+icon('thoughtBulb')+' 남긴 생각</span><strong>'+items.length+'<small>건</small></strong></div><div class="thought-list">'+
    (list || '<p class="empty">아직 남긴 생각이 없어요.</p>')+'</div></section>';
}
function prayersScreen() {
  const groups = {open:[],answered:[]};
  for (const item of state.prayers) if (item.kind!=='thought') groups[item.done?'answered':'open'].push(item);
  const labels = {open:'기도 중',answered:'응답받음'};
  const current = groups[prayerFilter].sort((a,b)=>(b.day ?? '').localeCompare(a.day ?? ''));
  return heading('PRAYER JOURNAL','기도 노트','기도 제목과 응답을 남겨보세요.')+
    '<div class="prayer-overview" role="group" aria-label="기도 상태">'+Object.entries(labels).map(([key,label])=>
      '<button type="button" data-prayer-filter="'+key+'" aria-pressed="'+(prayerFilter===key)+'">'+
      '<span class="prayer-status-icon">'+icon(key==='open'?'prayer':'check')+'</span><span>'+label+'</span><strong>'+groups[key].length+'건</strong></button>').join('')+'</div>'+
    '<div class="row prayer-list-header"><h2>기도 목록</h2><button class="btn primary record-create-button" data-action="add-prayer">'+recordCreateGlyph()+'<span>기도제목 추가</span></button></div>'+
    '<div class="prayer-list">'+(current.map(prayerCard).join('') || '<p class="empty">이곳에 남긴 기록이 아직 없어요.</p>')+'</div>';
}
function prayerCard(item) {
  if (item.kind==='thought') return thoughtCard(item);
  return '<article class="card prayer-record">'+noteEntryHeader('prayer',item.title,item.day)+
    (item.body?'<section class="note-entry-copy"><span class="note-entry-caption">'+icon('note')+' 기도 내용</span>'+(noteRichBody(item.body,item.bodyFormat)||'<p class="record-text">'+esc(item.body)+'</p>')+'</section>':'')+
    (item.answer?'<div class="answer"><strong>응답 기록</strong>'+(noteRichBody(item.answer,item.answerFormat)||'<p class="record-text">'+esc(item.answer)+'</p>')+'</div>':'')+
    noteDiscussionPreview(item)+'<footer class="note-record-actions">'+(!item.done?'<button type="button" class="btn note-answer-trigger" data-answer-prayer="'+item.id+'">'+icon('check')+' 응답받았어요</button>':'')+calendarItemActions('data-prayer="'+item.id+'"','data-delete-prayer="'+item.id+'"')+'</footer></article>';
}
function prayerScreen(id) {
  const item = state.prayers.find(prayer=>prayer.id===id);
  const thought = item?.kind==='thought';
  return heading(thought?'THOUGHT NOTES':'PRAYER JOURNAL',thought?'생각 기록':'기도 기록',
    thought?'남겨둔 생각을 다시 읽어보세요.':item?.done?'응답받음':'기도제목을 살펴봐요.')+
    '<div class="spaced">'+(item?prayerCard(item):'<p class="empty">이 기도제목을 찾을 수 없어요.</p>')+'</div>';
}
function editorField(label,name,value='',type='text',extra='') {
  const field = type==='textarea'
    ? '<textarea name="'+name+'" '+extra+'>'+esc(value)+'</textarea>'
    : '<input type="'+type+'" name="'+name+'" value="'+esc(value)+'" '+extra+'>';
  const wrapper = type==='textarea' && (name==='reflection' || extra.includes('data-reflection-note')) ? 'div' : 'label';
  const symbol={title:'edit',reflection:'edit',body:'note',answer:'check',comment:'comment'}[name];
  return '<'+wrapper+' class="field"><span class="field-caption">'+(symbol?icon(symbol):'')+label+'</span>'+field+'</'+wrapper+'>';
}
function draftNotice() {
  return '<div class="draft-notice" hidden><span data-draft-status role="status"></span>'+
    '<div class="draft-actions"><button type="button" class="text-action" data-action="restore-draft" hidden>불러오기</button><button type="button" class="text-action destructive" data-action="discard-draft">'+icon('trash')+' 임시 글 지우기</button></div></div>';
}
function readDraft(key) {
  if (sessionDrafts.has(key)) return sessionDrafts.get(key);
  try { return localStorage.getItem(key); } catch { return null; }
}
function storeDraft(key,value) {
  try {
    if (value===null) localStorage.removeItem(key);
    else localStorage.setItem(key,value);
    sessionDrafts.delete(key);
    return true;
  } catch {
    sessionDrafts.set(key,value);
    return false;
  }
}
function draftSnapshot(form) {
  const editor = draftEditors.get(form);
  return editor?JSON.stringify(editor.fields.map(field=>{
    if (field.type==='checkbox') return field.checked;
    if (field.hasAttribute('data-reflection-note') && validReflectionFormat(field.reflectionFormat,field.value)) {
      const {text,html} = field.reflectionFormat;
      return {text,html};
    }
    return field.value;
  })):null;
}
function applyDraftValues(editor,values) {
  editor.fields.forEach((field,index)=>{
    const value = values[index];
    if (field.type==='checkbox' && typeof value==='boolean') field.checked = value;
    else if (field.hasAttribute('data-reflection-note')) {
      const format = value && typeof value.text==='string' && validReflectionFormat(value,value.text) ? value : null;
      if (format || typeof value==='string') {
        field.value = format?.text ?? value;
        field.reflectionFormat = format;
        field.resetReflectionEditor?.();
      }
    } else if (typeof value==='string') field.value = value;
    updateEditorDate(field);
    if (field.tagName==='TEXTAREA') resizeWriting(field);
  });
}
function showDraftStatus(editor,message) {
  if (!editor.status) return;
  if(message==='기기에 임시 저장됨'){editor.status.textContent='';editor.status.hidden=true;return;}
  editor.status.hidden=false;
  editor.status.parentElement.hidden = !message;
  if (editor.status.textContent!==message) editor.status.textContent = message;
}
function prepareDraft(form,key,names) {
  const editor = {key:'로그바이블-draft/'+key,fields:names.map(name=>form.elements[name]).filter(Boolean),
    status:form.querySelector('[data-draft-status]')};
  draftEditors.set(form,editor);
  editor.baseline = draftSnapshot(form);
  const saved = editor.lastDraft = readDraft(editor.key);
  if (!saved) return;
  if(['new','thought'].includes(form.dataset.prayerEditor||form.dataset.thoughtEditor)){editor.pendingRestore=true;showDraftStatus(editor,'저장해 둔 임시 글이 있어요');const restore=form.querySelector('[data-action=restore-draft]');if(restore)restore.hidden=false;return;}
  try {
    const values = JSON.parse(saved);
    if (!Array.isArray(values) || values.length!==editor.fields.length) return;
    applyDraftValues(editor,values);
    const answer = form.elements.answer;
    if (answer && (answer.value || form.elements.done.checked)) {
      form.querySelector('.post-response').open = true;
      resizeWriting(answer);
    }
    showDraftStatus(editor,sessionDrafts.has(editor.key)?'앱을 닫기 전까지만 임시 보관 중':'임시 글을 불러왔어요');
  } catch { /* Ignore a damaged draft. */ }
}
function restoreDraft(form){
  const editor=draftEditors.get(form);if(!editor)return;
  try{const values=JSON.parse(readDraft(editor.key)||'null');if(!Array.isArray(values)||values.length!==editor.fields.length)return;editor.pendingRestore=false;applyDraftValues(editor,values);if(form.elements.answer&&(form.elements.answer.value||form.elements.done.checked))form.querySelector('.post-response').open=true;const button=form.querySelector('[data-action=restore-draft]');if(button)button.hidden=true;showDraftStatus(editor,'임시 글을 불러왔어요');}catch{notify('임시 글을 불러오지 못했어요.');}
}
function updateDraft(form) {
  const editor = draftEditors.get(form);
  if (!editor) return;
  const value = draftSnapshot(form);
  if (value===editor.baseline) {
    if(editor.pendingRestore)return;
    if (readDraft(editor.key)===editor.lastDraft) storeDraft(editor.key,null);
    editor.lastDraft = null;
    showDraftStatus(editor,'');
  } else {
    editor.pendingRestore=false;const restore=form.querySelector('[data-action=restore-draft]');if(restore)restore.hidden=true;
    editor.lastDraft = value;
    showDraftStatus(editor,storeDraft(editor.key,value)?'기기에 임시 저장됨':'앱을 닫기 전까지만 임시 보관 중');
  }
}
async function discardDraft(form) {
  const editor = draftEditors.get(form);
  if (!editor) return;
  if(!await requestRemoval('임시 글을 삭제할까요?','아직 저장하지 않은 입력 내용을 지우고 이전에 저장한 내용으로 돌아갑니다.'))return;
  applyDraftValues(editor,JSON.parse(editor.baseline));
  if (readDraft(editor.key)===editor.lastDraft) storeDraft(editor.key,null);
  editor.lastDraft = null;editor.pendingRestore=false;const restore=form.querySelector('[data-action=restore-draft]');if(restore)restore.hidden=true;
  showDraftStatus(editor,'');
  editor.fields[0]?.focus({preventScroll:true});
}
function finishDraft(form,snapshot) {
  const editor = draftEditors.get(form);
  if (editor && readDraft(editor.key)===snapshot) storeDraft(editor.key,null);
}
function editorActions(kind,item) {
  return '<div class="row">'+(item?'<button type="button" class="btn destructive" data-delete="'+kind+'" data-record-icon aria-label="삭제" title="삭제">'+icon('trash')+'</button>':'')+
    '<button class="btn primary" '+(kind==='year'?'type="submit"':'type="button" data-action="save-'+kind+'"')+' data-record-icon aria-label="저장" title="저장">'+icon('check')+'</button></div>';
}
function thoughtText(item) {
  return [item.title,item.body,item.answer].filter(Boolean).join('\n\n');
}
function noteRichBody(text,format,markerStrokes=true) {
  return validReflectionFormat(format,text) ? '<div class="reflection-editor-body reflection-record-body'+(markerStrokes?' reflection-marker-strokes':'')+'">'+cleanReflectionHtml(format.html,true)+'</div>' : '';
}
function thoughtCopy(item){
  const text = thoughtText(item);
  return '<div class="thought-copy">'+(noteRichBody(text,item.bodyFormat)||'<p>'+esc(text)+'</p>')+'</div>';
}
function noteEntryHeader(symbol,title,day){return '<header class="note-entry-header"><h3>'+icon(symbol)+'<span>'+esc(title)+'</span></h3>'+(day?'<time datetime="'+day+'" title="'+esc(longDate(day))+'">'+shortDate(day)+'</time>':'')+'</header>';}
function thoughtCard(item,inList=false){
  return '<article class="card thought-card">'+noteEntryHeader('thoughtBulb','생각 노트',item.day)+'<section class="note-entry-copy">'+thoughtCopy(item)+'</section>'+noteDiscussionPreview(item)+'<footer class="thought-card-footer">'+calendarItemActions('data-prayer="'+item.id+'"','data-delete-prayer="'+item.id+'"')+'</footer></article>';
}
function showThoughtEditor(item) {
  navigate('prayer-edit/'+(item?.id ?? 'thought'));
}
function openSavedList(route){
  document.activeElement?.blur();
  navigate(route);
  const top=()=>{if(location.hash==='#'+route)window.scrollTo({top:0,behavior:'instant'});};
  top();setTimeout(top,100);setTimeout(top,350);
}
async function saveThought(form) {
  const field = form.elements.body, body = field.value.trim();
  if (!body) return notify('생각을 적어 주세요.');
  const previous = state.prayers;
  const id = form.dataset.thoughtEditor;
  const existing = previous.find(item=>item.id===id && item.kind==='thought');
  if (id!=='thought' && !existing) return;
  const draft = draftSnapshot(form);
  const item = {...existing,id:existing?.id ?? newId(),kind:'thought',title:'',body,answer:'',done:false};
  saveNoteBodyFormat(item,field);
  const day = form.elements.day.value;
  if (validDay(day)) item.day = day;
  state.prayers = existing?previous.map(entry=>entry===existing?item:entry):[item,...previous];
  const button = form.querySelector('.primary');
  button.disabled = true;
  field.readOnly = true;
  const richBody = form.querySelector('.reflection-editor-body');
  if (richBody) richBody.contentEditable = 'false';
  if (!await save()) {
    state.prayers = previous;
    button.disabled = false;
    field.readOnly = false;
    if (richBody) richBody.contentEditable = 'true';
    return;
  }
  finishDraft(form,draft);
  if(form.isConnected)openSavedList('thoughts');
  notify('생각 노트에 저장했어요.');
}
function showPrayerEditor(item) {
  if (item?.kind==='thought') return showThoughtEditor(item);
  navigate('prayer-edit/'+(item?.id ?? 'new'),view==='calendar'?{returnFromEditor:true}:undefined);
}
function prayerEditorScreen(id) {
  const item = state.prayers.find(prayer=>prayer.id===id);
  if (!item && !['new','thought'].includes(id)) return '<p class="empty">이 기록을 찾을 수 없어요.</p>';
  if (id==='thought' || item?.kind==='thought') {
    return '<div class="post-editor thought-editor">'+writingHeader('thoughtBulb','생각 노트',item?'생각 노트 편집':'새 생각 노트')+
      '<form data-thought-editor="'+id+'"><div class="writing-panel">'+
      editorDateField(item?item.day ?? '':dateKey())+
      editorField('생각','body',item?thoughtText(item):'','textarea','data-reflection-note aria-label="생각" rows="5" placeholder="지금 떠오른 생각을 적어보세요."')+
      '</div>'+draftNotice()+'<footer><button class="btn" type="button" data-action="back">나가기</button><button class="btn primary" type="submit" data-record-icon aria-label="저장" title="저장">'+icon('check')+'</button></footer></form></div>';
  }
  return '<div class="post-editor prayer-editor">'+writingHeader('prayer','기도 노트',item?'기도와 응답 기록':'새 기도제목')+
    '<form data-prayer-editor="'+id+'"><div class="writing-panel">'+
    editorField('제목','title',item?.title,'text','required maxlength="150" placeholder="제목을 입력하세요"')+
    editorDateField(item?item.day ?? '':dateKey())+
    editorField('기도 내용','body',item?.body,'textarea','data-reflection-note aria-label="기도 내용" rows="5" placeholder="편하게 적어보세요."')+
    '</div><details class="post-response" '+(item?'open':'')+'><summary><span>'+icon('check')+'응답 기록</span>'+icon('down')+'</summary>'+
      '<div class="response-fields"><label class="response-state"><span>응답받았어요</span><input name="done" type="checkbox" role="switch" '+(item?.done?'checked':'')+'></label>'+
      editorField('응답 내용','answer',item?.answer,'textarea','data-reflection-note aria-label="응답 내용" rows="3" placeholder="응답받은 이야기를 남겨보세요."')+'</div></details>'+
    draftNotice()+'<footer><button class="btn" type="button" data-action="back">나가기</button><button class="btn primary" type="submit" data-record-icon aria-label="저장" title="저장">'+icon('check')+'</button></footer></form></div>';
}
function saveNoteBodyFormat(item,field) {
  const key = field.name+'Format';
  const format = field.reflectionFormat;
  if (validReflectionFormat(format,field.value) && item[field.name] === field.value.trim()) {
    item[key] = {text:item[field.name],html:format.html};
  } else if (!validReflectionFormat(item[key],item[field.name])) delete item[key];
}
async function savePrayer(form) {
  const values = new FormData(form);
  const title = values.get('title').trim();
  if (!title) return notify('제목을 입력해 주세요.');
  const draft = draftSnapshot(form);
  const id = form.dataset.prayerEditor;
  const item = {...state.prayers.find(entry=>entry.id===id),id:id==='new'?newId():id,title,body:values.get('body').trim(),answer:values.get('answer').trim(),done:values.has('done')};
  saveNoteBodyFormat(item,form.elements.body);
  saveNoteBodyFormat(item,form.elements.answer);
  const day = values.get('day');
  if (validDay(day)) item.day = day;
  const original = state.prayers;
  state.prayers = original.some(existing=>existing.id===item.id) ? original.map(existing=>existing.id===item.id?item:existing) : [item,...original];
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  if (!await save()) {
    state.prayers = original;
    button.disabled = false;
    return;
  }
  finishDraft(form,draft);
  prayerFilter = item.done?'answered':'open';
  if(form.isConnected)openSavedList('prayers');
  notify('기록을 저장했어요.');
}
function newYearScreen() {
  const years = [...new Set(state.newYear.map(item=>item.year))].sort((a,b)=>b-a);
  return '<div class="yearly-page">'+devotionHeading('newyear')+
    '<div class="yearly-list">'+(years.map(year=>{
      const items = state.newYear.filter(item=>item.year===year).sort((a,b)=>(b.day||String(b.year)+'-01-01').localeCompare(a.day||String(a.year)+'-01-01'));
      return '<section class="yearly-group" id="yearly-group-'+year+'"><header class="yearly-group-header row"><h2>'+year+'년</h2><span>'+items.length+
        '건</span></header>'+items.map(newYearCard).join('')+'</section>';
    }).join('') || '<p class="empty">구절 주소를 입력하거나 성경에서 구절을 골라 담아보세요.</p>')+'</div></div>';
}
function yearVerseGroups(refs) {
  const groups=[];
  for(const ref of refs){
    const shown=yearDisplayReference(ref),position=readRef(shown.key),last=groups.at(-1);
    if(last && last.edition===position.edition && last.book===position.book && last.chapter===position.chapter && last.end+1===position.verse){
      last.end=position.verse;last.verses.push(shown);
    }else groups.push({...position,key:shown.key,end:position.verse,verses:[shown]});
  }
  return groups;
}
function yearVerseGroupMarkup(group) {
  const first=group.verses[0],label=reference(group.key)+(group.end!==group.verse?'-'+group.end:'');
  return '<figure class="year-verse"><blockquote class="record-text" lang="'+(localLanguages[group.edition] ?? 'ko')+'">'+
    group.verses.map(shown=>'<span class="year-group-line"><span class="year-group-number" aria-label="'+readRef(shown.key).verse+'절">'+readRef(shown.key).verse+'</span><span class="year-group-body">'+esc(shown.body)+'</span></span>').join('')+'</blockquote>'+
    '<figcaption><button type="button" class="note-link" data-visit="'+group.key+'" '+(!first.available?'disabled':'')+'><span>'+esc(label)+'</span>'+
    '<small>'+esc(first.label)+'</small>'+icon('arrow')+'</button></figcaption></figure>';
}
function newYearCard(item) {
  return '<article class="card yearly-record"><header class="row yearly-card-top"><div>'+
    (item.day?'<time class="muted" datetime="'+item.day+'">'+
      (Number(item.day.slice(0,4))===item.year?'':item.day.slice(0,4)+'년 ')+shortDate(item.day)+'</time>':'')+
    (item.title && (!item.refs.length || item.title!==reference(item.refs[0]))?'<h3 class="item-title">'+esc(item.title)+'</h3>':'')+'</div>'+
    '<button type="button" class="icon-action" data-year-edit="'+item.id+'" aria-label="새해 말씀 편집" title="새해 말씀 편집">'+icon('edit')+'</button></header>'+
    yearVerseGroups(item.refs).map(yearVerseGroupMarkup).join('')+
    (item.note?'<div class="yearly-note"><span>메모</span>'+
      '<p class="record-text">'+esc(item.note)+'</p></div>':'')+'</article>';
}
let yearRefs = [];
function yearVerseKeys(query) {
  const range = query.normalize('NFKC').match(/^(.*?)\s*[-–~]\s*(\d+)\s*절?$/);
  const position = parseBibleReference(range?.[1] ?? query);
  const edition = state.reader.edition;
  if (!edition || !position?.book || !position.verse) return [];
  const {book,chapter,verse} = position;
  const last = range?Number(range[2]):verse;
  if (!validChapter(book+'/'+chapter) || last<verse || last>500) return [];
  const refs = Array.from({length:last-verse+1},(_,index)=>[edition,book,chapter,verse+index].join('/'));
  return refs.every(ref=>verseText(ref).trim())?refs:[];
}
function yearReferencePreview(item) {
  if (!yearRefs.length) return item?.title && !item.refs.length?
    '<p class="year-ref-legacy">'+esc(item.title)+'</p>':'';
  return yearRefs.map(ref=>{const shown=yearDisplayReference(ref);return '<article class="year-ref-preview"><div class="row"><span>'+
    esc(reference(shown.key))+' · '+esc(shown.label)+'</span>'+
    '<button type="button" class="text-action" data-remove-year-ref="'+ref+'" aria-label="'+
    esc(reference(ref))+' 제거">빼기</button></div><blockquote lang="'+(localLanguages[shown.edition] ?? 'ko')+'">'+esc(shown.body)+'</blockquote></article>';}).join('');
}
function renderYearReferences(form) {
  const item = state.newYear.find(entry=>entry.id===editId);
  form.querySelector('[data-year-ref-preview]').innerHTML = yearReferencePreview(item);
}
function addYearReference(form) {
  if (!form) return false;
  const field = form.elements.reference;
  const status = form.querySelector('[data-year-ref-status]');
  const refs = yearVerseKeys(field.value.trim());
  if (!refs.length) {
    status.textContent = state.reader.edition?'현재 번역본에서 찾을 수 있는 구절 주소를 입력해 주세요. 예: 시편 65:13':'먼저 성경 번역본을 추가해 주세요.';
    field.focus();
    return false;
  }
  yearRefs = [...new Set([...yearRefs,...refs])];
  field.value = '';
  status.textContent = '';
  renderYearReferences(form);
  return true;
}
function editorDateLabel(day) {
  if (!day) return '날짜 선택';
  const [year,month,number] = day.split('-').map(Number);
  return year+'. '+month+'. '+number+'.';
}
function editorDateField(day) {
  return '<label class="field">기록 날짜<span class="editor-date-control">'+
    '<span data-editor-date-value aria-hidden="true">'+editorDateLabel(day)+'</span>'+icon('calendar')+
    '<input type="date" name="day" value="'+esc(day)+'"></span></label>';
}
function updateEditorDate(field) {
  if (field.name!=='day') return;
  const label = field.parentElement?.querySelector('[data-editor-date-value]');
  if (label) label.textContent = editorDateLabel(field.value);
}
function showYearEditor(item,refs = []) {
  editId = item?.id;
  yearRefs = item?(item.refs.length?[...item.refs]:yearVerseKeys(item.title.split(/[|｜]/,1)[0].trim())):[...refs];
  const day = item?item.day ?? '':dateKey();
  dialog(item?'새해 말씀 편집':'새해 말씀 추가',
    '<div class="year-editor-dates">'+
    editorField('연도','year',item?.year ?? new Date().getFullYear(),'number','min="1900" max="9999" required')+
    editorDateField(day)+'</div>'+
    '<div class="year-ref-fields"><div class="year-ref-input">'+
    editorField('말씀 구절','reference','','text','maxlength="120" autocomplete="off" enterkeyhint="done" placeholder="예: 시편 65:13"')+
    '<button type="button" class="btn" data-action="add-year-reference">불러오기</button></div>'+
    '<p class="muted year-ref-status" data-year-ref-status role="status"></p>'+
    '<div class="year-ref-list" data-year-ref-preview>'+yearReferencePreview(item)+'</div></div>'+
    editorField('메모','note',item?.note,'textarea','rows="3" placeholder="기억하고 싶은 내용을 남겨보세요."')+
    '<footer class="year-editor-actions">'+editorActions('year',item)+'</footer>','year-editor');
  modal.querySelectorAll('form[name="year-editor"] textarea').forEach(resizeWriting);
}
async function saveYear(form) {
  const button=form.querySelector('button[type="submit"]');
  if(button.disabled)return;
  if (!form.reportValidity()) return;
  if (form.elements.reference.value.trim() && !addYearReference(form)) return;
  const values = new FormData(form);
  const existing = state.newYear.find(item=>item.id===editId);
  if (!yearRefs.length && (!existing || existing.refs.length)) return notify('말씀 구절을 한 개 이상 골라 주세요.');
  const title = yearRefs.length?
    (existing?.refs.length && existing.title!==reference(existing.refs[0])?existing.title:reference(yearRefs[0])):existing.title;
  const item={id:editId ?? newId(),year:Number(values.get('year')),title,note:values.get('note').trim(),refs:[...yearRefs],day:validDay(values.get('day'))?values.get('day'):undefined};
  const previous=state.newYear;
  state.newYear=existing?previous.map(entry=>entry.id===item.id?item:entry):[item,...previous];
  button.disabled=true;
  if(!await save()){
    state.newYear=previous;
    button.disabled=false;
    return;
  }
  if(!form.isConnected)return;
  modal.close();
  render();
}
function validComment(item) {
  return isObject(item) && validId(item.id) && typeof item.body==='string' &&
    typeof item.created==='string' && Number.isFinite(Date.parse(item.created));
}
let commentTarget;
function showCommentEditor(day,id) {
  const comment = journalEntry(day).comments?.find(item=>item.id===id);
  if (id && !comment) return;
  commentTarget = {day,comment};
  dialog(comment?'댓글 편집':'댓글 추가',
    editorField('댓글','comment',comment?.body,'textarea','required')+
    '<button type="button" class="btn primary" data-action="save-comment" data-record-icon aria-label="댓글 저장" title="댓글 저장">'+icon('check')+'</button>');
}
function saveComment() {
  const {day,comment} = commentTarget;
  const form = modal.querySelector('form');
  if (!form.reportValidity()) return;
  const body = new FormData(form).get('comment').trim();
  if (!body) return notify('코멘트를 입력해 주세요.');
  const entry = journalEntry(day);
  const comments = entry.comments ??= [];
  if (comment) {
    const index = comments.findIndex(item=>item.id===comment.id);
    if (index===-1) return;
    comments[index] = {...comment,body};
  } else comments.push({id:newId(),body,created:new Date().toISOString()});
  modal.close();
  save();
  render();
}
let pendingRemoval;
function confirmItemRemoval(kind,id,day,memoHistory) {
  const labels = {torah:'토라포션 묵상','journal-note':'묵상',journal:'묵상',prayer:state.prayers.some(item=>item.id===id && item.kind==='thought')?'생각 기록':'기도제목',comment:'댓글',year:'새해 말씀',note:'구절 메모',dailyNote:'말씀 묵상',bundle:'구절 모음'};
  const label = labels[kind];
  const details = kind==='journal'?'이 묵상의 내용, 댓글, 담아둔 구절과 QT 체크가 삭제돼요. 같은 날의 다른 묵상은 유지돼요.':
    kind==='torah'?'이 날짜의 토라포션 묵상 내용과 완료 표시가 삭제돼요. 성경 본문과 다른 날짜의 묵상은 유지돼요.':kind==='journal-note'?'선택한 묵상의 내용과 담아둔 구절이 삭제돼요. 같은 날의 다른 묵상은 유지돼요.':kind==='prayer'?'이 게시글의 내용이 함께 삭제돼요.':kind==='note'?reference(id.split('|')[0])+'에 남긴 메모를 삭제할까요?':'이 기록을 삭제할까요?';
  pendingRemoval = {kind,id,day,label,noteId:activeJournalId,memoHistory};
  dialog(label+' 삭제','<p>'+details+'</p><div class="row"><button class="btn" value="cancel">취소</button><button type="button" class="btn danger" data-action="delete-item" data-record-icon aria-label="삭제 확인" title="삭제 확인">'+icon('trash')+'</button></div>');
}
async function removeItem() {
  if (!pendingRemoval) return;
  const {kind,id,day,label,noteId,memoHistory} = pendingRemoval;
  const [ref,memoId]=kind==='note'?id.split('|'):[];
  const [container,key] = kind==='torah'?[state.torahNotes,id]:kind==='journal'?[state.journal,id]:kind==='journal-note'?[state.journal[day],'notes']:
    kind==='dailyNote'?[state.dailyNotes,id]:kind==='comment'?[journalEntry(day,noteId),'comments']:kind==='note'?[state.marks,ref]:
    [state,kind==='prayer'?'prayers':kind==='bundle'?'verseBundles':'newYear'];
  const previous = container?.[key];
  if (!previous) { modal.close(); return; }
  if (kind==='journal' && previous.notes?.length)container[key]={done:false,verses:[],notes:previous.notes};
  else if (kind==='journal' || kind==='dailyNote' || kind==='torah') delete container[key];
  else if (kind==='note') {
    container[key] = {...previous};
    if(memoId){
      container[key].extraMemos=previous.extraMemos.filter(memo=>memo.id!==memoId);
      updateMark(ref,'extraMemos',container[key].extraMemos.length?container[key].extraMemos:undefined);
    }else updateMark(ref,'note','');
    if (lastMarkerEdit?.some(([key])=>key===ref)) lastMarkerEdit = undefined;
  } else container[key] = previous.filter(item=>item.id!==id);
  const confirm = modal.querySelector('[data-action="delete-item"]');
  confirm.disabled = true;
  if (await save()) {
    pendingRemoval = undefined;
    modal.close();
    if (view==='prayer' && kind==='prayer' && previous.some(item=>item.id===id && item.kind==='thought')) {
      if (history.state?.qtPrevious) history.back();
      else navigate('thoughts');
    } else if(view==='journal'&&(kind==='journal'||kind==='journal-note'))openSavedList(history.state?.editorOrigin||'today');
    else if(view==='verse-memo'&&kind==='note'){
      const form=main.querySelector('form[data-verse-memo-key]');
      if(memoHistory?.isConnected&&form){
        const page=Number(memoHistory.querySelector('[data-memo-current-page]')?.dataset.memoCurrentPage||0);
        memoHistory.innerHTML=previousVerseMemoList(form.dataset.verseMemoKey,page);
      }else{
        finishDraft(form,draftSnapshot(form));
        goBack();
      }
    } else render();
    notify(label+'을 삭제했어요.');
  } else {
    container[key] = previous;
    confirm.disabled = false;
    modal.querySelector('p').textContent = '기기에 저장하지 못해 삭제를 취소했어요. 다시 시도해 주세요.';
  }
}

function resetRestoredAndroidSettings() {
  if (location.hash==='#settings' && /Android/i.test(navigator.userAgent) && matchMedia('(display-mode: standalone)').matches) {
    history.replaceState(null,'',location.pathname+location.search);
  }
}

matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyDisplay);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden){flushDevotionEdits();return flushReadingBookmark();}
  if ((view==='today' || view==='calendar') && renderedDailyDate!==dateKey()) render();
  refreshLocalEditions();
});
document.querySelector('.brand').addEventListener('click',event => {
  event.preventDefault();
  navigate('today');
});
window.addEventListener('hashchange',() => {
  if (activeRoute!==location.hash.slice(1)) render();
});
window.addEventListener('popstate',() => {
  rememberPagePosition();returningThroughHistory=true;render();
});
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
try { readingBookmark = localStorage.getItem(readingBookmarkKey) ?? ''; } catch { /* Use the current chapter. */ }
try {
  db = await openDB();
  const [saved,imported,fontLegacy,fontKo,fontHe,fontGrc,fontEn] = await Promise.all([
    loadLocal('journal'),readLocalEditions().catch(()=>({added:[]})),
    loadLocal('custom-font').catch(()=>null),
    loadLocal('custom-font-ko').catch(()=>null),
    loadLocal('custom-font-he').catch(()=>null),
    loadLocal('custom-font-grc').catch(()=>null),
    loadLocal('custom-font-en').catch(()=>null),
  ]);
  for (const edition of imported.added) registerLocalEdition(edition);
  if (fontKo) {
    try {
      const face = await new FontFace('CustomFont_ko', fontKo.bytes).load();
      activateCustomFont('ko', fontKo.name, 'CustomFont_ko', face);
    } catch {}
  }
  if (fontHe) {
    try {
      const face = await new FontFace('CustomFont_he', fontHe.bytes).load();
      activateCustomFont('he', fontHe.name, 'CustomFont_he', face);
    } catch {}
  }
  if (fontGrc) {
    try {
      const face = await new FontFace('CustomFont_grc', fontGrc.bytes).load();
      activateCustomFont('grc', fontGrc.name, 'CustomFont_grc', face);
    } catch {}
  }
  if (fontEn) {
    try {
      const face = await new FontFace('CustomFont_en', fontEn.bytes).load();
      activateCustomFont('en', fontEn.name, 'CustomFont_en', face);
    } catch {}
  }
  state = migrate(saved ?? blank());
  await migrateLocalLiteralEdits().catch(()=>{});
  if (fontLegacy && !fontHe && !fontKo) {
    try {
      const targetLang = legacyFontLanguage(fontLegacy.name);
      const family = 'CustomFont_' + targetLang;
      const face = await new FontFace(family, fontLegacy.bytes).load();
      activateCustomFont(targetLang, fontLegacy.name, family, face);
      if (targetLang === 'he') state.fontHebrew = 'custom';
      else if (targetLang === 'grc') state.fontGreek = 'custom';
      else state.fontKorean = 'custom';
    } catch {}
  }
} catch {
  writeError = true;
}
resetRestoredAndroidSettings();
try {
  render();
} finally {
  document.documentElement.removeAttribute('data-starting');
}
startAppUpdates();
async function installBundledOriginal() {
  if(originals[bundledOriginalId])return;
  try {
    const response=await fetch(new URL('./original-analysis.sdb',import.meta.url));
    if(!response.ok)throw Error('original source unavailable');
    const edition=await readBdb(new Uint8Array(await response.arrayBuffer()),'원전분해.sdb',chapterCounts);
    if(edition.id!==bundledOriginalId||edition.kind!=='original')throw Error('unexpected original source');
    if(db)try{await storeLocal('bible:'+edition.id,edition);}catch(error){console.warn('Original source cache unavailable',error);}
    registerLocalEdition(edition);
    if(['bible','torah','original','settings'].includes(view))renderPreservingSplitScroll();
  }catch(error){console.warn('Original source unavailable',error);}
}
void installBundledOriginal();
syncScreenAwake();
queueMicrotask(()=>checkGhAutoSync(true));

let lastGhCheckTime = 0;
let ghPollTimer;
const ghPollInterval=2500;
function ghSyncEditorFocused() {
  return reflectionEditorFocused()||document.activeElement?.matches('textarea:not(.original-literal-input),input:not([id^="gh-"])');
}
function scheduleGhPoll() {
  clearTimeout(ghPollTimer);
  if(document.hidden||ghPageLeaving)return;
  const wait=Math.max(ghPollInterval,ghSyncRetryAt-Date.now());
  ghPollTimer=setTimeout(async()=>{
    if(!document.hidden)await checkGhAutoSync(true);
    scheduleGhPoll();
  },wait);
}
function checkGhOnReturn() {
  if(!document.hidden&&Date.now()-lastGhCheckTime>=1000)checkGhAutoSync(true);
}
function validGhFileSha(sha) {
  return typeof sha==='string'&&/^[a-f0-9]{40}$/i.test(sha);
}
async function fetchGhSync(url,options) {
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),30000);
  try {
    const response=await fetch(url,{...options,signal:controller.signal});
    const body=response.ok&&options.method!=='PUT'?await response.json():null;
    return {status:response.status,ok:response.ok,body,etag:response.headers.get('ETag')};
  }finally{clearTimeout(timeout);}
}
async function readGhSyncFile(url,headers,etag){
  const response=await fetchGhSync(url,{headers:{...headers,Accept:'application/vnd.github.object+json',...(etag?{'If-None-Match':etag}:{})},cache:'no-store'});
  if(response.status===304&&etag)return {unchanged:true};
  if(response.status===404)return {file:null,remote:null};
  if(!response.ok)throw Error('백업 읽기 응답 '+response.status);
  const file=response.body;
  if(!validGhFileSha(file?.sha))throw Error('백업 파일을 확인할 수 없어요.');
  let payload;
  if(file.encoding==='none'){
    const blob=await fetchGhSync('https://api.github.com/repos/'+ghCloudRepo+'/git/blobs/'+file.sha,{headers:{...headers,Accept:'application/vnd.github.raw+json'},cache:'no-store'});
    if(!blob.ok)throw Error('큰 백업 읽기 응답 '+blob.status);
    payload=blob.body;
  }else{
    if(typeof file.content!=='string'||!file.content)throw Error('백업 파일 내용이 비어 있어요.');
    payload=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\s/g,'')),c=>c.charCodeAt(0))));
  }
  return {file,remote:validatedBackup(payload),etag:response.etag};
}
function checkGhAutoSync(force=false,manual=false,announce=false) {
  if(ghSyncTask){
    return manual?ghSyncTask.then(()=>checkGhAutoSync(force,manual,announce)):ghSyncTask;
  }
  ghSyncTask=runGhSync(force,manual,announce).finally(()=>{ghSyncTask=undefined;});
  return ghSyncTask;
}
async function runGhSync(force,manual,announce) {
  if(pickingBibleFiles||importingEditions){
    if(announce)notify('성경 파일을 가져온 뒤 다시 동기화해 주세요.');
    return;
  }
  const token=localStorage.getItem('logbible-gh-token')?.trim().replace(/[^\x21-\x7E]/g,'');
  const user=localStorage.getItem('logbible-gh-user')?.replace(/\.json$/i,'').trim();
  if(!token||!user){if(announce)notify('토큰과 사용자 파일명을 먼저 입력해 주세요.');return;}
  if(!manual&&localStorage.getItem('logbible-gh-auto')==='false')return;
  if(navigator.onLine===false){updateGhSyncStatus();if(announce)notify('기기에 저장했어요. 인터넷에 연결되면 동기화돼요.');return;}
  if(!manual&&Date.now()<ghSyncRetryAt)return;
  if(!force&&Date.now()-lastGhCheckTime<ghPollInterval)return;
  // Do not replace an editor while someone is typing; saves queue another pass.
  if(!manual&&ghSyncEditorFocused())return;
  lastGhCheckTime=Date.now();
  const key=ghQueueKey(),baseKey='gh-sync-base/'+user;
  const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json'};
  const url='https://api.github.com/repos/'+ghCloudRepo+'/contents/'+encodeURIComponent(user+'.json');
  const connectionUnchanged=()=>ghQueueKey()===key&&ghDeviceConnection()?.headers.Authorization===headers.Authorization;
  try{
    if(manual)await migrateLocalLiteralEdits();
    let base;
    for(let attempt=0;attempt<3;attempt++){
      const known=!manual&&attempt===0&&ghRemoteCheck?.url===url&&ghRemoteCheck.authorization===headers.Authorization
        ? ghRemoteCheck:undefined;
      const pending=localStorage.getItem(key);
      let result=await readGhSyncFile(url,headers,pending?undefined:known?.etag);
      if(!connectionUnchanged())return;
      if(result.unchanged){
        if(!localStorage.getItem(key)){
          ghSyncFailure=undefined;
          ghSyncRetryAt=0;
          return;
        }
        result=await readGhSyncFile(url,headers);
      }
      if(!connectionUnchanged()||(!manual&&ghSyncEditorFocused()))return;
      const {file,remote}=result;
      if(attempt===0){
        base=await loadLocal(baseKey);
        if(!connectionUnchanged()||(!manual&&ghSyncEditorFocused()))return;
        if(!base&&!localStorage.getItem(key)&&(Object.keys(state.journal).length||Object.keys(state.marks).length||Object.keys(state.verseIllustrations).length||
          state.prayers.length||state.newYear.length||Object.keys(state.torahNotes).length||Object.keys(state.chapterLog||{}).length||
          Object.keys(state.readingExtras||{}).length||Object.keys(state.dailyVerses||{}).length||Object.keys(state.dailyNotes||{}).length||
          state.verseBundles?.length||Object.keys(state.highlightHistory||{}).length||state.readingRange||state.readingPlanUpdated||
          state.readingHistory?.length||Object.keys(state.literalEdits).length||Object.keys(state.wordGlossEdits).length||
          state.readingGoal!==3))localStorage.setItem(key,crypto.randomUUID());
      }
      const revision=localStorage.getItem(key);
      const snapshot=structuredClone(state);
      const combined=remote?mergeSync(base,snapshot,remote):snapshot;
      let merged=mergeReadingPlan(base,snapshot,remote||snapshot,combined);
      const planDiffers=remote&&['readingRange','readingGoal','readingPlanUpdated'].some(field=>JSON.stringify(merged[field])!==JSON.stringify(remote[field]));
      const literalEdits=mergeTextEdits(snapshot.literalEdits,remote?.literalEdits);
      const wordGlossEdits=mergeTextEdits(snapshot.wordGlossEdits,remote?.wordGlossEdits);
      const shouldUpload=Boolean(revision)||!file||Boolean(planDiffers)||
        textEditsDiffer(literalEdits,remote?.literalEdits)||textEditsDiffer(wordGlossEdits,remote?.wordGlossEdits);
      // A first connection may download records, but never discard the local plan.
      if(!shouldUpload)merged=mergeReadingPlan(base,snapshot,remote,remote);
      merged={...merged,literalEdits,wordGlossEdits};
      if(snapshot.readingRange){
        const recoveryKey='gh-reading-plan-recovery/'+user;
        const previous=await loadLocal(recoveryKey).catch(()=>null);
        if(JSON.stringify(previous?.readingRange)!==JSON.stringify(snapshot.readingRange)||previous?.readingGoal!==snapshot.readingGoal)
          await storeLocal(recoveryKey,{readingRange:structuredClone(snapshot.readingRange),readingGoal:snapshot.readingGoal,savedAt:new Date().toISOString()});
      }
      if(shouldUpload){
        ghRemoteCheck=undefined;
        merged={...merged,backup:new Date().toISOString(),editionLabels:{...merged.editionLabels,...Object.fromEntries(Object.entries(editions).filter(([id])=>localEditionId(id)))}};
        const bytes=new TextEncoder().encode(JSON.stringify({format:'meomum-qt',version:3,data:merged}));
        let binary='';
        for(let offset=0;offset<bytes.length;offset+=32768)binary+=String.fromCharCode(...bytes.subarray(offset,offset+32768));
        const content=btoa(binary);
        const put=await fetchGhSync(url,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({message:'Sync records · '+user,content,...(file?{sha:file.sha}:{})})});
        if(put.status===409||put.status===422){if(attempt<2)continue;}
        if(!put.ok)throw Error('업로드 응답 '+put.status);
      }
      if(!connectionUnchanged())return;
      // Keep edits made during the request, as well as this device's reading/display.
      const preferences={reader:state.reader,comparison:state.comparison,display:state.display,palette:state.palette,theme:state.theme,fontChoice:state.fontChoice,fontKorean:state.fontKorean,fontHebrew:state.fontHebrew,fontGreek:state.fontGreek,fontEnglish:state.fontEnglish};
      const next=mergeReadingPlan(snapshot,structuredClone(state),merged,mergeSync(snapshot,structuredClone(state),merged));
      const calendarBeforeSync=view==='calendar'?calendarScreen():null;
      const previousLiteralEdits=state.literalEdits;
      const previousWordGlossEdits=state.wordGlossEdits;
      state={...next,...preferences,literalEdits:mergeTextEdits(previousLiteralEdits,literalEdits),
        wordGlossEdits:mergeTextEdits(previousWordGlossEdits,wordGlossEdits)};
      const calendarChanged=view==='calendar' && calendarScreen()!==calendarBeforeSync;
      await storeLocal('journal',state);
      await storeLocal(baseKey,merged);
      if(!connectionUnchanged())return;
      ghRemoteCheck={url,key,authorization:headers.Authorization,etag:shouldUpload?undefined:result.etag,
        literalCount:literalEditCount(merged.literalEdits)};
      if(localStorage.getItem(key)===revision)localStorage.removeItem(key);
      const lastSync=new Date().toLocaleString('ko-KR');
      localStorage.setItem('logbible-gh-last-sync/'+key,lastSync);
      ghSyncFailure=undefined;
      ghSyncRetryAt=0;
      applyDisplay();updateGhSyncStatus();
      refreshLiteralCards(previousLiteralEdits);
      refreshWordGlosses(previousWordGlossEdits);
      if((view!=='calendar'||calendarChanged)&&!pickingBibleFiles&&!importingEditions&&!['bible','commentary','original','verse-illustration'].includes(view)&&!reflectionEditorFocused()&&!document.activeElement?.matches('input,textarea')&&!main.querySelector('[data-torah-note],[data-thought-editor],[data-prayer-editor],[data-journal-field]'))render();
      if(announce)notify('기록을 안전하게 동기화했어요.');
      break;
    }
  }catch(error){
    const message=error.name==='AbortError'?'서버 응답 시간이 초과됐어요.':error.message;
    ghSyncFailure={key,message};
    ghSyncRetryAt=Date.now()+30000;
    if(announce)notify('기록은 기기에 보관 중이에요. 동기화 실패: '+message);
  }
  finally{
    updateGhSyncStatus();
    if(!ghSyncRetryAt&&connectionUnchanged()&&localStorage.getItem(key))scheduleGhAutoBackup();
  }
}
window.addEventListener('online',()=>{lastGhCheckTime=0;ghSyncRetryAt=0;checkGhAutoSync(true);scheduleGhPoll();refreshGhDevices(true);updateGhSyncStatus();});
window.addEventListener('offline',updateGhSyncStatus);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) markGhOffline();
  else { ghPageLeaving=false; checkGhOnReturn(); refreshGhDevices(); }
  scheduleGhPoll();
});
window.addEventListener('pagehide',()=>{ ghPageLeaving=true; clearTimeout(ghPollTimer); markGhOffline(); });
window.addEventListener('pageshow',()=>{ ghPageLeaving=false; checkGhOnReturn(); scheduleGhPoll(); refreshGhDevices(); });
window.addEventListener('focus',checkGhOnReturn);
document.addEventListener('focusout',event=>{
  if(event.target.matches?.('textarea,input,[contenteditable]'))setTimeout(checkGhOnReturn,0);
});
setInterval(() => {
  const devicePanel = document.getElementById('gh-device-list');
  if (!document.hidden) {
    if(devicePanel)devicePanel.innerHTML=ghDeviceMarkup();
    refreshGhDevices();
  }
}, 5000);
scheduleGhPoll();

main.addEventListener('input', event => {
  const target = event.target;
  if (target.id === 'gh-token-input' || target.id === 'gh-user-input') {
    clearTimeout(ghDeviceInputTimer);
    ghDeviceInputTimer = setTimeout(() => refreshGhDevices(true), 700);
  }
  if (target.id === 'gh-token-input') localStorage.setItem('logbible-gh-token', target.value.trim().replace(/[^\x21-\x7E]/g, ''));
  if (target.id === 'gh-user-input') localStorage.setItem('logbible-gh-user', target.value.trim().replace(/\.json$/i, '').trim());
});

// Shared edit/delete affordances for pages and dialogs, including dynamically opened cards.
function standardizeRecordActions(){
  document.querySelectorAll('button').forEach(button=>{
    const label=button.textContent.trim();
    const kind=/^(?:삭제|묵상 삭제|표시 삭제)$/.test(label)?'delete':/^(?:수정|수정하기)$/.test(label)?'edit':null;
    if(kind){button.classList.add('record-action-'+kind);if(!button.querySelector('svg'))button.insertAdjacentHTML('afterbegin',icon(kind==='delete'?'trash':'edit')+' ');}
    if(/^(?:본문에서 읽기|본문 읽기|본문읽기)/.test(label))button.classList.add('record-action-read');
  });
}
let recordActionsQueued=false;
new MutationObserver(()=>{if(recordActionsQueued)return;recordActionsQueued=true;queueMicrotask(()=>{recordActionsQueued=false;standardizeRecordActions();});}).observe(document.body,{childList:true,subtree:true});
standardizeRecordActions();

document.addEventListener('click',event=>{if(event.target.closest('[data-calendar-search-today]')){modal.querySelector('input[name=day]').value=dateKey();modal.querySelector('form').requestSubmit();}});

modal.addEventListener('pointerdown',event=>{
 const button=event.target.closest('[data-calendar-jump],[data-calendar-search-today]');
 if(!button||event.button!==0)return;
 event.preventDefault();event.stopPropagation();
 const form=button.form;if(button.hasAttribute('data-calendar-search-today'))form.elements.day.value=dateKey();
 form.requestSubmit(form.querySelector('[data-calendar-jump]'));
},true);

main.addEventListener('pointerdown',event=>{if(event.target.closest('[data-journal-highlight]'))event.preventDefault();},true);

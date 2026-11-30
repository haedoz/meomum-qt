// Prepare the current shell before revealing the application; no visible reload cycle.
const build=new URL(import.meta.url).searchParams.get('v')||'385';
try{
 const stylesheet=document.querySelector('link[data-app-style]');
 const loaded=stylesheet.sheet?Promise.resolve():new Promise((resolve,reject)=>{stylesheet.addEventListener('load',resolve,{once:true});stylesheet.addEventListener('error',()=>reject(Error('화면 스타일을 불러오지 못했어요.')),{once:true});});
 await loaded;
 await import('./app.js?v='+build);
}catch(error){
 const main=document.getElementById('main');main.replaceChildren();const p=document.createElement('p');p.textContent='앱을 여는 중 연결이 끊겼어요. 다시 시도해 주세요.';const button=document.createElement('button');button.type='button';button.className='btn';button.textContent='다시 열기';button.onclick=()=>location.reload();main.append(p,button);
}finally{document.documentElement.classList.remove('app-booting');}

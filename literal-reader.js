// Open Word Bible's CC0 chapter previews contain a separate Korean literal level.
const chapters = new Map();
async function loadChapter(book, chapter) {
  try {
    const local=await fetch('./literal-data/'+book+'/'+chapter+'.json');
    if(local.ok){const data=await local.json();if(data.v)return data.v;}
  } catch { /* Fall back to the publisher's chapter preview. */ }
  const url = 'https://openwordbible.org/verses/'+book+'/'+chapter+'.json';
  const response = await fetch(url, {credentials:'omit', referrerPolicy:'no-referrer'});
  if (!response.ok) throw Error('Chapter unavailable');
  return (await response.json()).v;
}
async function fill(section) {
  if (section.dataset.loading) return;
  section.dataset.loading='true';
  const {owbBook:book,owbChapter:chapter,owbVerse:verse}=section.dataset;
  const key=book+'/'+chapter;
  const output=section.querySelector('p');
  try {
    if (!chapters.has(key)) chapters.set(key,loadChapter(book,chapter));
    const records=await chapters.get(key);
    const literal=records?.[verse]?.ko?.L;
    if (typeof literal!=='string' || !literal.trim()) throw Error('Missing verse');
    output.textContent=literal.replace(/\{\{[^:}]+:([^|}]+)(?:\|[^}]*)?\}\}/g,'$1');
  } catch {
    chapters.delete(key);
    const link=document.createElement('a');
    link.href='https://openwordbible.org/ko/'+book.toLowerCase()+'/'+chapter+'/';
    link.textContent='직역 본문을 불러오지 못했어요 · 원문 사이트에서 이 장 열기';
    link.target='_blank';link.rel='noopener noreferrer';
    output.replaceChildren(link);
  }
}
function scan(root) {
  if(root.nodeType!==1)return;
  if(root.matches('[data-owb-verse]'))fill(root);
  root.querySelectorAll('[data-owb-verse]').forEach(fill);
}
new MutationObserver(changes=>changes.forEach(change=>change.addedNodes.forEach(scan))).observe(document.body,{childList:true,subtree:true});
scan(document.body);

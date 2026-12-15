const tags = new Set('div p br h2 h3 blockquote b strong i em u s strike span font mark hr a img'.split(' '));
const photoWidths = ['25','50','75','100'];
const quoteStyles = ['line','card','mark'];
const raster = /^data:image\/(?:jpeg|png);base64,[a-z0-9+/=]+$/i;
const photoDataLimit = 6_000_000;
export const reflectionFormatLimit = 24_000_000;
const paletteKey = 'logbible-reflection-highlight-colors';
const hex = /^#[a-f0-9]{6}$/i;
const selectionTrackers = new WeakMap();
document.addEventListener('selectionchange', () => {
  const selection = window.getSelection();
  const node = selection?.anchorNode;
  const editor = (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('.reflection-editor-body');
  if (editor === document.activeElement) selectionTrackers.get(editor)?.();
});

const safeColor = /^(#[a-f0-9]{3,8}|rgba?\([\d.,%\s]+\))$/i;

function webUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function cleanReflectionBody(html) {
  const source = document.createElement('template');
  source.innerHTML = html;
  const output = document.createElement('div');
  const pending = Array.from(source.content.childNodes).reverse().map(node => [node, output]);
  while (pending.length) {
    const [node, parent] = pending.pop();
    if (node.nodeType === Node.TEXT_NODE) {
      parent.append(document.createTextNode(node.data));
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const tag = node.localName;
    if (node.classList.contains('reflection-video-surface')) continue;
    if (['script','style','iframe','object','embed','svg','math','template','button'].includes(tag)) continue;
    let target = parent;
    if (tags.has(tag)) {
      const href = tag === 'a' ? webUrl(node.getAttribute('href')) : null;
      const src = tag === 'img' ? node.getAttribute('src') || '' : '';
      const thumbnail = tag === 'img' && node.classList.contains('reflection-link-thumbnail') &&
        parent.matches('a.reflection-link-preview') && canPreview(webUrl(src));
      if (tag === 'img' && !thumbnail && (src.length > photoDataLimit || !raster.test(src))) continue;
      if (tag !== 'a' || href) {
        target = document.createElement(tag);
        if (href) {
          target.href = href.href;
          target.target = '_blank';
          target.rel = 'noopener noreferrer';
          if (node.classList.contains('reflection-link-preview')) target.className = 'reflection-link-preview';
        }
        if (tag === 'img') {
          if (thumbnail) {
            target.className = 'reflection-link-thumbnail';
            target.referrerPolicy = 'no-referrer';
            target.loading = 'lazy';
            target.alt = '';
          } else {
            target.alt = node.getAttribute('alt')?.slice(0,150) || '첨부 이미지';
            const width = node.dataset.photoWidth;
            if (photoWidths.includes(width)) target.dataset.photoWidth = width;
          }
          target.src = src;
        }
        if (tag === 'div' && node.classList.contains('reflection-image-row')) target.className = 'reflection-image-row';
        if (tag === 'span' && node.classList.contains('reflection-photo') && parent.matches('.reflection-image-row')) target.className = 'reflection-photo';
        if (tag === 'span' && node.classList.contains('reflection-link-item')) target.className = 'reflection-link-item';
        if (tag === 'span' && parent.matches('a.reflection-link-preview')) {
          if (node.classList.contains('reflection-link-title')) target.className = 'reflection-link-title';
          if (node.classList.contains('reflection-link-site')) target.className = 'reflection-link-site';
        }
        if (tag === 'blockquote' && quoteStyles.includes(node.dataset.quoteStyle)) target.dataset.quoteStyle = node.dataset.quoteStyle;
        for (const property of ['color','backgroundColor']) {
          const value = node.style[property];
          if (safeColor.test(value)) target.style[property] = value;
        }
        if (/^(?:xx-small|x-small|small|medium|large|x-large|xx-large|(?:1[0-9]|2[0-9]|3[0-2])px)$/.test(node.style.fontSize)) target.style.fontSize = node.style.fontSize;
        if (tag === 'font') {
          const size = node.getAttribute('size'), color = node.getAttribute('color') || '';
          if (/^[1-7]$/.test(size)) target.setAttribute('size',size);
          if (safeColor.test(color)) target.setAttribute('color',color);
        }
        parent.append(target);
      }
    }
    for (let child = node.lastChild; child; child = child.previousSibling) pending.push([child,target]);
  }
  return output;
}

export function cleanReflectionHtml(html, trimEnd = false) {
  const body = cleanReflectionBody(html);
  if (trimEnd) trimTrailingReflectionLines(body);
  return body.innerHTML;
}

function trimTrailingReflectionLines(root) {
  let parent = root;
  while (true) {
    const last = parent.lastChild;
    if (!last) {
      if (parent === root) return;
      const empty = parent;
      parent = empty.parentNode;
      empty.remove();
    } else if (last.nodeType === Node.TEXT_NODE) {
      if (last.data.replace(/\u200b/g,'').trim()) return;
      last.remove();
    } else if (last.matches('img,hr,a')) {
      return;
    } else if (last.matches('br')) {
      last.remove();
    } else {
      parent = last;
    }
  }
}

export function validReflectionFormat(format, text) {
  return format && format.text === text && typeof format.html === 'string' && format.html.length <= reflectionFormatLimit;
}

function make(tag, attrs = {}, text = '') {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key,value);
  node.textContent = text;
  return node;
}

function readColors(defaults) {
  let saved = [];
  try {
    const colors = JSON.parse(localStorage.getItem(paletteKey) || '[]');
    if (Array.isArray(colors)) saved = colors.filter(color => hex.test(color));
  } catch {}
  return [...saved,...defaults.filter(color => hex.test(color)),'#ffe598','#bce9cb','#fac0d8'].slice(0,3);
}

function youtubeId(url) {
  if (!url || url.port) return null;
  const path = url.pathname.split('/').filter(Boolean);
  let id;
  if (url.hostname === 'youtu.be') id = path[0];
  else if (['www.youtube.com','youtube.com','m.youtube.com'].includes(url.hostname)) {
    if (path[0] === 'watch') id = url.searchParams.get('v');
    else if (['shorts','live','embed'].includes(path[0])) id = path[1];
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? id : null;
}

async function youtubeMetadata(id) {
  const endpoint = new URL('https://www.youtube.com/oembed');
  endpoint.searchParams.set('url','https://www.youtube.com/watch?v='+id);
  endpoint.searchParams.set('format','json');
  try {
    const response = await fetch(endpoint,{credentials:'omit',signal:AbortSignal.timeout(3500)});
    if (response.ok) {
      const data = await response.json();
      return typeof data.title === 'string' ? data.title.trim().slice(0,160) : '';
    }
  } catch {}
  return '';
}

function setLinkThumbnail(preview,source) {
  if (!source || preview.querySelector('.reflection-link-thumbnail')) return;
  const image = make('img',{class:'reflection-link-thumbnail',alt:'',referrerpolicy:'no-referrer',loading:'lazy'});
  image.src = source.href;
  preview.prepend(image);
}

function decorateLinkCards(editor,editable) {
  for (const preview of editor.querySelectorAll('a.reflection-link-preview')) {
    const url = webUrl(preview.href);
    if (!url) continue;
    const id = youtubeId(url);
    let item = preview.parentElement;
    if (!item.matches('.reflection-link-item')) {
      item = make('span',{class:'reflection-link-item'});
      preview.before(item);
      item.append(preview);
    }
    if (editable && !item.querySelector('.reflection-link-delete')) {
      item.append(make('button',{
        class:'reflection-link-delete',type:'button',contenteditable:'false',
        'aria-label':'링크 삭제: '+url.hostname,title:'링크 삭제'
      }));
    }
    let title = preview.querySelector('.reflection-link-title');
    if (!title) {
      const text = preview.textContent.trim();
      for (const child of [...preview.childNodes]) {
        if (child.nodeType === Node.TEXT_NODE) child.remove();
      }
      title = make('span',{class:'reflection-link-title'},text || url.hostname);
      preview.append(title);
    }
    let site = preview.querySelector('.reflection-link-site');
    if (!site) {
      site = make('span',{class:'reflection-link-site'});
      preview.append(site);
    }
    if (site.textContent !== url.href) site.textContent = url.href;
    if (!id || item.querySelector('.reflection-video-surface')) continue;
    if ([url.hostname,url.hostname+url.pathname,url.href].includes(title.textContent)) title.textContent = 'YouTube 영상';
    if (!editable && title.textContent === 'YouTube 영상') {
      void youtubeMetadata(id).then(value => { if (value && title.isConnected) title.textContent = value; });
    }
    setLinkThumbnail(preview,new URL('https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'));
    const surface = make('span',{class:'reflection-video-surface',contenteditable:'false'});
    const play = make('button',{type:'button',class:'reflection-video-play','aria-label':'YouTube 영상 재생',title:'YouTube 영상 재생'});
    play.addEventListener('click',() => {
      const src = new URL('https://www.youtube-nocookie.com/embed/'+id);
      src.searchParams.set('playsinline','1');
      src.searchParams.set('autoplay','1');
      const frame = make('iframe',{src:src.href,
        title:title?.textContent || 'YouTube 영상',allow:'autoplay; encrypted-media; picture-in-picture',
        allowfullscreen:'',referrerpolicy:'strict-origin-when-cross-origin'});
      const close = make('button',{type:'button',class:'reflection-video-close','aria-label':'영상 닫기'});
      close.addEventListener('click',() => {
        surface.replaceChildren(play);
        play.focus({preventScroll:true});
      });
      surface.replaceChildren(frame,close);
    });
    surface.append(play);
    item.append(surface);
  }
}

function canPreview(url) {
  return url?.protocol === 'https:' && !url.port && /^[a-z][a-z0-9.-]*\.[a-z]{2,}$/i.test(url.hostname) &&
    !/\.(local|internal|localhost|test)$/i.test(url.hostname);
}

async function linkMetadata(url) {
  if (!canPreview(url)) return {};
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(),3500);
  try {
    const response = await fetch(url,{
      credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal
    });
    if (!response.ok || !response.body || !response.headers.get('Content-Type')?.includes('text/html')) return {};
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let html = '';
    while (html.length < 100_000 && !/<\/head\s*>/i.test(html)) {
      const {value,done} = await reader.read();
      if (done) break;
      html += decoder.decode(value,{stream:true});
    }
    void reader.cancel().catch(() => {});
    const head = document.createElement('template');
    head.innerHTML = html.slice(0,100_000);
    const title = (head.content.querySelector('meta[property="og:title"]')?.content ||
      head.content.querySelector('title')?.textContent || '').trim().slice(0,160);
    const src = head.content.querySelector('meta[property="og:image"],meta[name="twitter:image"]')?.content;
    const image = src ? webUrl(new URL(src,url).href) : null;
    return {title,image:canPreview(image) ? image : null};
  } catch {
    return {};
  } finally {
    clearTimeout(timeout);
  }
}

function toolbarIcon(outline) {
  const ns = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(ns,'svg');
  icon.setAttribute('viewBox','0 0 24 24');
  icon.setAttribute('aria-hidden','true');
  const path = document.createElementNS(ns,'path');
  path.setAttribute('d',outline);
  icon.append(path);
  return icon;
}

const paletteOutline = 'M12 3a9 9 0 1 0 0 18h1.2a1.8 1.8 0 0 0 1.3-3.05 1.2 1.2 0 0 1 .88-2.02h1.55A4.1 4.1 0 0 0 21 11.8 8.85 8.85 0 0 0 12 3ZM7.5 12h.01M9.5 7.8h.01M14 7.5h.01M17.4 11h.01';
const photoOutline = 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 16l4.8-4.8 4.4 4.4L16 12l5 5M15.5 8h.01';
const linkOutline = 'M10 13.8l4-4m-6 6.1-1 .9a3.5 3.5 0 0 1-5-4.95l4.2-4.2a3.5 3.5 0 0 1 4.9 0m4.9.45 1-.9a3.5 3.5 0 0 1 5 4.95l-4.2 4.2a3.5 3.5 0 0 1-4.9 0';

export async function compressedPhoto(file, budget) {
  if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|gif|heic|heif|avif|bmp|tiff?)$/i.test(file.name)) throw Error();
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (/^image\/(jpeg|png)$/.test(file.type) && Math.ceil(file.size/3)*4+32 <= budget) {
      const source=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(reader.error);
        reader.readAsDataURL(file);
      });
      return make('img',{src:source,alt:file.name || '첨부 이미지'});
    }
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    let scale = Math.min(1, 3200 / Math.max(image.naturalWidth,image.naturalHeight));
    let src;
    do {
      canvas.width = Math.max(1,Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1,Math.round(image.naturalHeight * scale));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      src = canvas.toDataURL('image/jpeg',.94);
      scale *= .82;
    } while (src.length > budget && Math.max(canvas.width,canvas.height) > 96);
    if (src.length > budget) throw Error();
    return make('img',{src,alt:file.name || '첨부 이미지'});
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The native editing color stays in the inline style for toggling and export.
function paintReflectionHighlights(editor) {
  if (!editor.classList.contains('reflection-marker-strokes')) return;
  for (const element of editor.querySelectorAll(':is(span,font,b,strong,i,em,u,s,strike,mark,a)[style*="background-color"]')) {
    const color=element.style.backgroundColor;
    if (safeColor.test(color) && element.style.getPropertyValue('--editor-marker')!==color) {
      element.style.setProperty('--editor-marker',color);
    }
  }
}

function restoreReflectionBody(editor,text,format) {
  editor.replaceChildren();
  if (validReflectionFormat(format,text)) {
    editor.innerHTML = cleanReflectionHtml(format.html,true);
  } else if (text) {
    for (const line of text.split('\n')) {
      const block = make('div',{},line);
      if (!line) block.append(make('br'));
      editor.append(block);
    }
  }
  paintReflectionHighlights(editor);
}

function discardBrokenThumbnail(event) {
  if (event.target.matches?.('.reflection-link-thumbnail')) event.target.remove();
}

function markEmptyQuotes(editor) {
  for (const quote of editor.querySelectorAll('blockquote[data-quote-style=mark],blockquote.reflection-empty-quote')) {
    quote.classList.toggle('reflection-empty-quote',quote.dataset.quoteStyle === 'mark' && !quote.textContent.trim());
  }
}

export function prepareReflectionPreviews(root) {
  for (const editor of root.querySelectorAll('.reflection-record-body')) {
    paintReflectionHighlights(editor);
    editor.addEventListener('error',discardBrokenThumbnail,true);
    decorateLinkCards(editor,false);
    markEmptyQuotes(editor);
    editor.addEventListener('click',event=>{
      const image=event.target.closest('img:not(.reflection-link-thumbnail)');
      if(image){event.stopPropagation();openReflectionPhoto(image);}
    });
  }
}

export function openReflectionPhoto(photo) {
  const preview=make('dialog',{class:'reflection-photo-preview','aria-label':'첨부 이미지'});
  const image=make('img',{src:photo.src,alt:photo.alt});
  const close=make('button',{type:'button',class:'reflection-preview-close','aria-label':'사진 닫기'},'×');
  close.addEventListener('click',()=>preview.close());
  preview.addEventListener('click',event=>{if(event.target===preview)preview.close();});
  preview.addEventListener('close',()=>preview.remove(),{once:true});
  preview.append(close,image);
  document.body.append(preview);
  preview.showModal();
}

export function mountReflectionEditor(field, format, defaultColors, notify, markerStrokes = true) {
  if (!field || field.hidden) return;
  const shell = make('div',{class:'reflection-editor'});
  if ('memoPhotos' in field.dataset) shell.classList.add('verse-memo-editor');
  if (field.matches('[data-torah-note],[data-memo-photos]')) shell.classList.add('keyboard-sensitive-editor');
  const editor = make('div',{
    class:markerStrokes?'reflection-editor-body reflection-marker-strokes':'reflection-editor-body',
    role:'textbox','aria-multiline':'true','aria-label':field.getAttribute('aria-label') || '묵상 내용',
    'data-placeholder':field.placeholder,
    contenteditable:String(!field.readOnly)
  });
  editor.addEventListener('error',discardBrokenThumbnail,true);
  restoreReflectionBody(editor,field.value,format);
  field.classList.add('reflection-source');
  field.hidden = true;
  shell.append(editor);
  field.after(shell);
  if (field.readOnly) {
    decorateLinkCards(editor,false);
    markEmptyQuotes(editor);
    editor.setAttribute('aria-readonly','true');
    editor.addEventListener('click',event=>{
      const image=event.target.closest('img:not(.reflection-link-thumbnail)');
      if(image)openReflectionPhoto(image);
    });
    return;
  }

  const toolbar = make('div',{class:'reflection-toolbar',role:'group','aria-label':'묵상 편집 도구'});
  const dock = make('div',{class:'reflection-toolbar-dock'});
  const dockSlot = make('div',{class:'reflection-toolbar-slot'});
  dock.append(toolbar);
  dockSlot.append(dock);
  shell.prepend(dockSlot);
  const androidTouch = /Android/i.test(navigator.userAgent);
  let range, lastSelectedRange, toolRange, toolTouch, formattingSelection, revealGeneration = 0, historyIndex = 0;
  const history = [editor.innerHTML];
  const remember = () => {
    const selection = window.getSelection();
    if (selection?.rangeCount && editor.contains(selection.getRangeAt(0).commonAncestorContainer)) {
      const live=selection.getRangeAt(0);
      if(formattingSelection&&live.collapsed)return;
      range = live.cloneRange();
      if (!range.collapsed) lastSelectedRange = range.cloneRange();
    }
  };
  selectionTrackers.set(editor,remember);
  const restore = () => {
    const saved = (toolRange||formattingSelection||range)?.cloneRange();
    toolRange = undefined;
    lastSelectedRange = undefined;
    if(document.activeElement!==editor)editor.focus({preventScroll:true});
    const selection = window.getSelection();
    const target = saved && editor.contains(saved.commonAncestorContainer) ? saved : document.createRange();
    if (target !== saved) {
      target.selectNodeContents(editor);
      target.collapse(false);
    }
    selection.removeAllRanges();
    selection.addRange(target);
  };
  function preserveToolSelection(event) {
    const button=event.target.closest('button');
    if(!button&&!event.target.closest('input[type=color],.reflection-color-picker'))return;
    revealGeneration++;
    if(!toolRange){
      remember();
      const candidate=formattingSelection||(androidTouch&&range?.collapsed&&lastSelectedRange?lastSelectedRange:range);
      if(candidate&&editor.contains(candidate.commonAncestorContainer))toolRange=candidate.cloneRange();
    }
    if(button&&event.button===0)event.preventDefault();
  }

  function bindToolTouch(container) {
    if (!androidTouch) return;
    container.addEventListener('touchstart',event=>{
      toolTouch=undefined;
      if(event.touches.length!==1)return;
      preserveToolSelection(event);
      const button=event.target.closest('button:not(:disabled)');
      if(!button)return;
      const touch=event.changedTouches[0];
      if(touch)toolTouch={button,id:touch.identifier,x:touch.clientX,y:touch.clientY};
    },{passive:true});
    container.addEventListener('touchmove',event=>{
      if(!toolTouch)return;
      const touch=[...event.changedTouches].find(item=>item.identifier===toolTouch.id);
      if(touch&&Math.hypot(touch.clientX-toolTouch.x,touch.clientY-toolTouch.y)>10){
        toolTouch=undefined;
        toolRange=undefined;
      }
    },{passive:true});
    container.addEventListener('touchcancel',()=>{toolTouch=undefined;toolRange=undefined;},{passive:true});
    container.addEventListener('touchend',event=>{
      const tap=toolTouch;
      if(!tap||![...event.changedTouches].some(touch=>touch.identifier===tap.id))return;
      toolTouch=undefined;
      if(!event.cancelable||!tap.button.isConnected||tap.button.disabled)return;
      const touch=[...event.changedTouches].find(item=>item.identifier===tap.id);
      if(Math.hypot(touch.clientX-tap.x,touch.clientY-tap.y)>10){toolRange=undefined;return;}
      // Run the action in the tap itself so Android cannot focus the button and move the viewport first.
      event.preventDefault();
      tap.button.click();
    },{passive:false});
  }

  function revealFormattedSelection() {
    const selection=window.getSelection();
    if(!selection?.rangeCount)return;
    const applied=selection.getRangeAt(0).cloneRange();
    if(!editor.contains(applied.commonAncestorContainer))return;
    applied.collapse(true);
    const generation=++revealGeneration;
    const reveal=()=>{
      if(generation!==revealGeneration||!editor.isConnected||document.activeElement!==editor||
         !editor.contains(applied.startContainer))return;
      const bounds=()=>{
        const box=applied.getClientRects()[0];
        const node=applied.startContainer;
        return box?.height?box:(node.nodeType===Node.ELEMENT_NODE?node:node.parentElement)?.getBoundingClientRect();
      };
      const viewport=window.visualViewport;
      const top=viewport?.offsetTop||0;
      const bottom=top+(viewport?.height||window.innerHeight);
      const header=document.querySelector('.top')?.getBoundingClientRect();
      const headerBottom=header&&header.bottom<bottom?header.bottom:top;
      const dockBounds=dockSlot.hidden?null:dockSlot.getBoundingClientRect();
      const stickyBottom=dockBounds&&dockBounds.top<=headerBottom+12&&dockBounds.bottom<bottom?dockBounds.bottom:top;
      const upper=Math.max(top,headerBottom,stickyBottom)+12;
      const lower=bottom-20;
      const delta=(box,start,end)=>{
        if(box.top<start)return box.top-start;
        if(box.bottom>end)return Math.min(box.bottom-end,box.top-start);
        return 0;
      };
      for(let parent=editor;parent&&parent!==document.scrollingElement;parent=parent.parentElement){
        if(!/auto|scroll/.test(getComputedStyle(parent).overflowY)||parent.scrollHeight<=parent.clientHeight)continue;
        const box=bounds(), frame=parent.getBoundingClientRect();
        if(!box)break;
        const start=Math.max(upper,frame.top+parent.clientTop),end=Math.min(lower,frame.top+parent.clientTop+parent.clientHeight);
        if(start<end)parent.scrollTop+=delta(box,start,end);
      }
      const box=bounds();
      if(box&&upper<lower){
        const offset=delta(box,upper,lower);
        if(Math.abs(offset)>1)window.scrollBy({top:offset,behavior:'instant'});
      }
    };
    requestAnimationFrame(()=>requestAnimationFrame(reveal));
    // Android can resize the visual viewport after focus returns to the selection.
    setTimeout(reveal,280);
  }

  const sync = (recordHistory = true) => {
    markEmptyQuotes(editor);
    const cleanBody = cleanReflectionBody(editor.innerHTML);
    const editorHtml = cleanBody.innerHTML;
    if (editorHtml.length > reflectionFormatLimit) {
      editor.innerHTML = history[historyIndex];
      decorateAttachments();
      range = undefined;
      return notify('본문과 이미지 용량이 너무 커요. 이미지를 줄여 주세요.');
    }
    paintReflectionHighlights(editor);
    if (recordHistory && editorHtml !== history[historyIndex]) {
      history.splice(historyIndex + 1);
      history.push(editorHtml);
      while (history.length > 1 && (history.length > 40 || history.reduce((sum,item) => sum + item.length,0) > 5_000_000)) history.shift();
      historyIndex = history.length - 1;
    }
    updateHistoryTools();
    trimTrailingReflectionLines(cleanBody);
    const typedText = editor.innerText.replace(/\r\n/g,'\n').trimEnd();
    const hasPhoto = Boolean(cleanBody.querySelector('img:not(.reflection-link-thumbnail)'));
    const text = typedText.replace(/\u200b/g,'').trim() ? typedText : (hasPhoto ? '첨부 이미지' : '');
    const html = cleanBody.innerHTML;
    if(field.value===text && field.reflectionFormat?.html===html){remember();return;}
    field.value = text;
    field.reflectionFormat = {text,html};
    field.dispatchEvent(new Event('input',{bubbles:true}));
    remember();
  };
  // Text offsets survive browser formatting commands that replace text nodes or collapse selection.
  function selectedOffsets() {
    const sel=window.getSelection();
    if(!sel?.rangeCount)return;
    const r=sel.getRangeAt(0);
    if(r.collapsed||!editor.contains(r.commonAncestorContainer))return;
    const prefix=document.createRange();prefix.selectNodeContents(editor);
    prefix.setEnd(r.startContainer,r.startOffset);
    const start=prefix.toString().length;
    return [start,start+r.toString().length];
  }
  function textSegments(offsets) {
    const walker=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);
    const segments=[];let at=0,node;
    while((node=walker.nextNode())){
      const end=at+node.length;
      const from=Math.max(0,offsets[0]-at),to=Math.min(node.length,offsets[1]-at);
      if(to>from)segments.push({node,from,to});
      at=end;
    }
    return segments;
  }
  function restoreOffsets(offsets) {
    if(!offsets)return;
    const segments=textSegments(offsets);
    if(!segments.length)return;
    const first=segments[0],last=segments.at(-1),r=document.createRange();
    r.setStart(first.node,first.from);r.setEnd(last.node,last.to);
    const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);
    formattingSelection=r.cloneRange();range=r.cloneRange();lastSelectedRange=r.cloneRange();
  }
  function finishFormat(offsets) {
    restoreOffsets(offsets);
    sync();
    restoreOffsets(offsets);
    revealFormattedSelection();
  }
  const command = (name,value = null) => {
    restore();
    const offsets=name==='insertText'?undefined:selectedOffsets();
    document.execCommand(name,false,value);
    if(name==='insertText'){formattingSelection=undefined;sync();}
    else finishFormat(offsets);
  };
  function normalizeColor(color) {
    const sample=document.createElement('span');sample.style.color=color||'';
    return sample.style.color;
  }
  function inlineHighlight(node) {
    for(let el=node.parentElement;el&&el!==editor;el=el.parentElement){
      const color=normalizeColor(el.style.backgroundColor);
      if(color&&color!=='transparent'&&color!=='rgba(0, 0, 0, 0)')return el;
    }
  }
  // Isolate the selected text in its inline ancestors before clearing background.
  // Unselected siblings retain their original formatting.
  function isolateChild(parent,child) {
    const before=parent.cloneNode(false),after=parent.cloneNode(false);
    while(parent.firstChild!==child)before.append(parent.firstChild);
    while(child.nextSibling)after.append(child.nextSibling);
    if(before.hasChildNodes())parent.before(before);
    if(after.hasChildNodes())parent.after(after);
  }
  function clearHighlight(segments) {
    for(const {node,from,to} of segments){
      if(!node.isConnected)continue;
      if(to<node.length)node.splitText(to);
      const selected=from?node.splitText(from):node;
      let child=selected;
      for(let el=child.parentElement;el&&el!==editor;el=child.parentElement){
        if(!inlineHighlight(selected))break;
        if(!el.matches('span,font,b,strong,i,em,u,s,strike,mark,a'))break;
        isolateChild(el,child);
        if(el.style.backgroundColor)el.style.removeProperty('background-color');
        child=el;
      }
    }
  }
  function toggleValue(name,value,reset) {
    restore();
    const offsets=selectedOffsets();
    if(name==='hiliteColor'&&offsets){
      const segments=textSegments(offsets);
      const same=segments.length&&segments.every(({node})=>normalizeColor(inlineHighlight(node)?.style.backgroundColor)===normalizeColor(value));
      if(same)clearHighlight(segments);
      else {
        // Remove previous inline highlight on the selected range before applying the new color.
        clearHighlight(segments);
        restoreOffsets(offsets);
        document.execCommand(name,false,value);
      }
      finishFormat(offsets);
      return;
    }
    const current=document.queryCommandValue(name);
    const same=name==='formatBlock'?String(current).toLowerCase()===value:normalizeColor(current)===normalizeColor(value);
    document.execCommand(name,false,same?reset:value);
    finishFormat(offsets);
  }
  const stepHistory = direction => {
    const next = historyIndex + direction;
    if (composing || next < 0 || next >= history.length) return;
    closePanel();
    revealGeneration++;
    historyIndex = next;
    formattingSelection = undefined;
    toolRange = undefined;
    editor.innerHTML = history[next];
    decorateAttachments();
    editor.focus({preventScroll:true});
    range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    restore();
    sync(false);
  };
  function handleQuoteEnter(event) {
    const selection = window.getSelection();
    if (!selection?.rangeCount) return;
    const position = selection.getRangeAt(0);
    const quoteAt = node => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest('blockquote');
    const quote = quoteAt(position.startContainer);
    if (!quote || !editor.contains(quote) || quoteAt(position.endContainer) !== quote) return;

    event.preventDefault();
    const wasCollapsed = position.collapsed;
    position.deleteContents();
    position.collapse(true);

    let line = position.startContainer;
    while (line !== quote && line.parentNode !== quote) line = line.parentNode;
    const isBlock = node => node?.matches?.('div,p,h2,h3,blockquote,hr');
    const hasContent = node => Boolean(node.textContent.trim() || node.querySelector('img,hr,.reflection-link-preview'));
    const next = make('div');

    if (line === quote || !isBlock(line)) {
      const children = [...quote.childNodes];
      let start = line === quote ? position.startOffset : children.indexOf(line);
      let end = start;
      while (start > 0 && !isBlock(children[start-1])) start--;
      while (end < children.length && !isBlock(children[end])) end++;

      const before = position.cloneRange(), after = position.cloneRange();
      before.setStart(quote,start);
      after.setEnd(quote,end);
      next.append(after.extractContents());
      line = make('div');
      line.append(before.extractContents());
      const boundary = children[end] || null;
      let remainder = start ? children[start-1].nextSibling : quote.firstChild;
      while (remainder && remainder !== boundary) {
        const following = remainder.nextSibling;
        remainder.remove();
        remainder = following;
      }
      quote.insertBefore(line,boundary);
    } else {
      const after = position.cloneRange();
      after.setEnd(line,line.childNodes.length);
      next.append(after.extractContents());
    }

    if (wasCollapsed && !hasContent(line) && !hasContent(next)) {
      const following = quote.cloneNode(false);
      while (line.nextSibling) following.append(line.nextSibling);
      line.remove();
      next.replaceChildren(make('br'));
      quote.after(next);
      if (hasContent(following)) next.after(following);
      if (!hasContent(quote)) quote.remove();
    } else {
      if (!hasContent(line) && !line.querySelector('br')) line.append(make('br'));
      if (!hasContent(next) && !next.querySelector('br')) next.append(make('br'));
      line.after(next);
    }

    selection.collapse(next,0);
    sync();
  }

  function deletionTouchesPhoto(position,backward) {
    if (!position || !editor.contains(position.commonAncestorContainer)) return false;
    const rows = [...editor.querySelectorAll('.reflection-image-row')];
    if (!position.collapsed) return rows.some(row => position.intersectsNode(row));
    const node = position.startContainer;
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (element?.closest('.reflection-image-row')) return true;
    if (backward) rows.reverse();
    for (const row of rows) {
      const parent = row.parentNode;
      const offset = [...parent.childNodes].indexOf(row) + (backward ? 1 : 0);
      const side = position.comparePoint(parent,offset);
      if (backward ? side > 0 : side < 0) continue;
      const gap = position.cloneRange();
      if (backward) gap.setStart(parent,offset);
      else gap.setEnd(parent,offset);
      const content = gap.cloneContents();
      return !content.textContent.replace(/\u200b/g,'') && !content.querySelector('img,hr,.reflection-link-preview');
    }
    return false;
  }

  function protectPhotoDeletion(event,backward) {
    const selection = window.getSelection();
    const position = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const targets = event.getTargetRanges?.() || [];
    const touchesPhoto = targets.some(target => {
      const range = document.createRange();
      range.setStart(target.startContainer,target.startOffset);
      range.setEnd(target.endContainer,target.endOffset);
      return deletionTouchesPhoto(range,backward);
    }) || deletionTouchesPhoto(position,backward);
    if (!touchesPhoto) return;
    if (event.cancelable) event.preventDefault();
    else restoreAfterDeletion = true;
  }

  let restoreAfterDeletion = false;
  let composing = false;
  editor.addEventListener('compositionstart',() => { composing = true; });
  editor.addEventListener('compositionend',() => {
    if (!composing) return;
    composing = false;
    sync();
  });
  editor.addEventListener('beforeinput',event => {
    restoreAfterDeletion = false;
    if (event.inputType.startsWith('delete') && !composing && !event.isComposing) {
      protectPhotoDeletion(event,!event.inputType.endsWith('Forward'));
    }
    if (['insertParagraph','insertLineBreak'].includes(event.inputType) && event.cancelable && !composing && !event.isComposing) handleQuoteEnter(event);
  });
  editor.addEventListener('beforeinput',()=>{formattingSelection=undefined;});
  editor.addEventListener('input',event => {
    if (restoreAfterDeletion) {
      restoreAfterDeletion = false;
      editor.innerHTML = history[historyIndex];
      decorateAttachments();
      range = undefined;
      restore();
      return;
    }
    if (!composing && !event.isComposing) sync();
  });
  editor.addEventListener('keydown',event => {
    if ((event.key === 'Backspace' || event.key === 'Delete') && !composing && !event.isComposing && event.keyCode !== 229) {
      protectPhotoDeletion(event,event.key === 'Backspace');
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey && !event.altKey && !event.metaKey &&
        !event.ctrlKey && !composing && !event.isComposing && event.keyCode !== 229) {
      handleQuoteEnter(event);
      return;
    }
    if (!(event.metaKey || event.ctrlKey) || event.altKey || composing || event.isComposing) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    stepHistory(key === 'y' || event.shiftKey ? 1 : -1);
  });
  editor.addEventListener('keyup',remember);
  editor.addEventListener('pointerup',remember);
  editor.addEventListener('focusout',remember);
  toolbar.addEventListener('pointerdown',preserveToolSelection);
  toolbar.addEventListener('mousedown',preserveToolSelection);
  bindToolTouch(toolbar);
  editor.addEventListener('pointerdown',()=>{toolRange=undefined;lastSelectedRange=undefined;formattingSelection=undefined;revealGeneration++;});
  editor.addEventListener('keydown',()=>{toolRange=undefined;lastSelectedRange=undefined;formattingSelection=undefined;revealGeneration++;});
  function insertAttachment(attachment) {
    const last = attachment.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? attachment.lastElementChild : attachment;
    restore();
    const position = window.getSelection().getRangeAt(0).cloneRange();
    position.collapse(false);
    let block = position.startContainer;
    while (block !== editor && block.parentNode !== editor) block = block.parentNode;
    let following = make('div');

    if (block === editor) {
      editor.insertBefore(attachment,editor.childNodes[position.startOffset] || null);
    } else if (block.nodeType === Node.TEXT_NODE) {
      const tail = block.splitText(position.startOffset);
      tail.before(attachment);
      if (tail.length) following.append(tail);
      else tail.remove();
    } else {
      if (block.matches('div,p,h2,h3,blockquote') &&
          !block.matches('.reflection-image-row') && !block.querySelector('.reflection-link-preview,.reflection-image-row')) {
        const tail = position.cloneRange();
        tail.setEnd(block,block.childNodes.length);
        const remainder = tail.extractContents();
        if (remainder.textContent || remainder.querySelector('img,br')) {
          following = block.cloneNode(false);
          following.append(remainder);
        }
      }
      block.after(attachment);
      if (block.matches('div,p,h2,h3,blockquote') && !block.textContent && !block.querySelector('img,br,hr')) block.remove();
    }
    if (!following.hasChildNodes()) following.append(make('br'));
    last.after(following);
    range = document.createRange();
    range.selectNodeContents(following);
    range.collapse(true);
    restore();
    decorateAttachments();
    sync();
    revealFormattedSelection();
  }

  editor.addEventListener('paste',event => {
    event.preventDefault();
    remember();
    const text = event.clipboardData?.getData('text/plain') || '';
    const url = webUrl(text.trim());
    if (url && !/\s/.test(text.trim())) insertLink(url);
    else command('insertText',text);
  });

  const panel = make('div',{class:'reflection-tool-panel',hidden:''});
  dock.append(panel);
  panel.addEventListener('pointerdown',preserveToolSelection);
  panel.addEventListener('mousedown',preserveToolSelection);
  bindToolTouch(panel);
  toolbar.addEventListener('scroll',() => {
    if (activeTool) closePanel();
  });
  let activeTool;
  function closePanel() {
    activeTool?.setAttribute('aria-expanded','false');
    activeTool = undefined;
    panel.hidden = true;
    panel.classList.remove('reflection-photo-panel','reflection-option-menu');
    panel.style.removeProperty('--reflection-panel-top');
    panel.style.removeProperty('--reflection-panel-left');
    panel.replaceChildren();
  }
  function showPanel(contents,trigger,menu = false) {
    if (trigger && activeTool === trigger) return closePanel();
    closePanel();
    activeTool = trigger;
    activeTool?.setAttribute('aria-expanded','true');
    (trigger ? dock : shell).append(panel);
    panel.classList.toggle('reflection-option-menu',menu);
    panel.replaceChildren(...contents);
    panel.hidden = false;
    if (trigger) {
      const offset = trigger.getBoundingClientRect().left - dock.getBoundingClientRect().left;
      const left = Math.max(0,Math.min(offset,dock.clientWidth-panel.offsetWidth));
      panel.style.setProperty('--reflection-panel-left',left+'px');
    }
  }
  function action(label,onClick) {
    const control = make('button',{type:'button'},label);
    control.addEventListener('click',onClick);
    return control;
  }
  function tool(label,display,onClick,style = '') {
    const control = action(typeof display === 'string' ? display : '',() => onClick(control));
    if (typeof display !== 'string') control.append(display);
    control.title = label;
    control.setAttribute('aria-label',label);
    control.className = style;
    toolbar.append(control);
    return control;
  }
  const undoTool = tool('실행 취소',toolbarIcon('M9 14 4 9l5-5M4 9h10a5 5 0 0 1 0 10h-2'),() => stepHistory(-1),'reflection-icon-tool');
  const redoTool = tool('다시 실행',toolbarIcon('m15 14 5-5-5-5m5 5H10a5 5 0 0 0 0 10h2'),() => stepHistory(1),'reflection-icon-tool');
  function updateHistoryTools() {
    undoTool.disabled = historyIndex === 0;
    redoTool.disabled = historyIndex === history.length - 1;
  }
  updateHistoryTools();
  function menu(label,display,options,select,style = '',toggle) {
    const trigger = tool(label,display,button => {
      if (toggle?.()) return;
      showPanel(options.map(([value,text,preview]) => {
      const item = action(text,() => {
        closePanel();
        select(value);
      });
      item.className = 'reflection-menu-choice';
      if (preview) {
        item.prepend(make('span',{class:'reflection-choice-preview','data-preview':preview,'aria-hidden':'true'}));
      }
      return item;
    }),button,true);
    },style);
    trigger.setAttribute('aria-expanded','false');
  }
  function closePanelWithEscape(event) {
    if (event.key !== 'Escape' || panel.hidden) return;
    event.stopPropagation();
    closePanel();
    restore();
  }
  shell.addEventListener('keydown',closePanelWithEscape);

  function selectionEndpoints(range) {
    const {startContainer,endContainer,startOffset,endOffset,collapsed}=range;
    return {startContainer,endContainer,startOffset,endOffset,collapsed};
  }

  function restoreBlockSelection(selected, replacements, fallback) {
    const selection=window.getSelection();
    const start=replacements.get(selected.startContainer)||selected.startContainer;
    const end=replacements.get(selected.endContainer)||selected.endContainer;
    const position=document.createRange();
    if(start!==editor&&end!==editor&&editor.contains(start)&&editor.contains(end)){
      position.setStart(start,Math.min(selected.startOffset,start.length??start.childNodes.length));
      position.setEnd(end,Math.min(selected.endOffset,end.length??end.childNodes.length));
    }else if(fallback){
      position.selectNodeContents(fallback);
      if(selected.collapsed)position.collapse(true);
    }else return;
    selection.removeAllRanges();
    selection.addRange(position);
  }

  function setParagraphType(type) {
    restore();
    const selected=window.getSelection().getRangeAt(0).cloneRange();
    const quote=[...editor.querySelectorAll('blockquote')].find(block=>block.contains(selected.commonAncestorContainer));
    if(!quote){toggleValue('formatBlock',type,'p');return;}
    const endpoints=selectionEndpoints(selected);
    if(![...quote.children].some(node=>node.matches('div,p,h2,h3'))){
      const paragraph=make(type);
      paragraph.append(...quote.childNodes);
      quote.append(paragraph);
      restoreBlockSelection(endpoints,new Map([[quote,paragraph]]),paragraph);
    }else{
      const replacements=new Map();
      const blocks=[...quote.children].filter(block=>block.matches('div,p,h2,h3')&&selected.intersectsNode(block));
      for(const block of blocks){
        const paragraph=make(type);
        paragraph.append(...block.childNodes);
        block.replaceWith(paragraph);
        replacements.set(block,paragraph);
      }
      restoreBlockSelection(endpoints,replacements,quote);
    }
    sync();
    revealFormattedSelection();
  }

  function applyQuoteStyle(style) {
    restore();
    const selected=window.getSelection().getRangeAt(0).cloneRange();
    const quote=[...editor.querySelectorAll('blockquote')].find(block=>block.contains(selected.commonAncestorContainer));
    const endpoints=selectionEndpoints(selected);
    if(quote){
      if(style==='none'){
        const nodes=[...quote.childNodes];
        const wrapper=make('div');
        if(quote.querySelector('div,p,h2,h3'))quote.replaceWith(...nodes);
        else{wrapper.append(...nodes);quote.replaceWith(wrapper);}
        restoreBlockSelection(endpoints,new Map([[quote,wrapper]]),wrapper.isConnected?wrapper:nodes.find(node=>node.nodeType===Node.ELEMENT_NODE));
      }else quote.dataset.quoteStyle=style;
    }else if(style!=='none'){
      const nodes=[...editor.childNodes].filter(node=>selected.intersectsNode(node));
      let block;
      let first;
      for(const node of nodes){
        if(node.matches?.('blockquote,.reflection-image-row,hr')){
          if(node.matches('blockquote'))node.dataset.quoteStyle=style;
          block=undefined;
          continue;
        }
        if(!block){
          block=make('blockquote',{'data-quote-style':style});
          node.before(block);
          first ||= block;
        }
        block.append(node);
      }
      if(!nodes.length){
        document.execCommand('formatBlock',false,'blockquote');
        const base=window.getSelection().anchorNode;
        (base?.parentElement?.closest('blockquote'))?.setAttribute('data-quote-style',style);
      }else restoreBlockSelection(endpoints,new Map(),first||nodes[0]);
    }
    sync();
    revealFormattedSelection();
  }

  {
    menu('제목과 본문','Aa',[['h2','제목','type-title'],['h3','소제목','type-heading'],['p','본문','type-body']],setParagraphType,'reflection-tool-section');
    menu('인용 스타일','인용',[['line','세로선','quote-line'],['card','배경 카드','quote-card'],['mark','따옴표','quote-mark'],['none','인용 해제']],applyQuoteStyle);
    tool('굵게','B',() => { closePanel(); command('bold'); },'reflection-tool-symbol reflection-tool-bold reflection-tool-section');
    tool('밑줄','U',() => { closePanel(); command('underline'); },'reflection-tool-symbol reflection-tool-underline');
    tool('구분선','—',() => { closePanel(); insertAttachment(make('hr')); },'reflection-tool-symbol');

    function colorPicker(label,value,apply,icon) {
      const wrapper = make('label',{class:'reflection-color-picker',title:label},icon ? '' : label);
      const input = make('input',{type:'color','aria-label':label,value});
      if (icon) {
        wrapper.classList.add('reflection-text-color');
        wrapper.style.setProperty('--reflection-text-swatch',value);
        wrapper.append(icon);
        input.addEventListener('input',() => wrapper.style.setProperty('--reflection-text-swatch',input.value));
      }
      input.addEventListener('change',() => {
        if (icon) wrapper.style.setProperty('--reflection-text-swatch',input.value);
        apply(input.value);
      });
      wrapper.append(input);
      return wrapper;
    }
    toolbar.append(colorPicker('글자색','#333333',value => toggleValue('foreColor',value,getComputedStyle(editor).color),toolbarIcon('m6 16 6-12 6 12M8 12h8')));
    const colors = readColors(defaultColors);
    const swatchGroup = make('div',{class:'reflection-swatches',role:'group','aria-label':'형광펜'});
    const swatches = colors.map((color,index) => {
      const swatch = action('',() => { closePanel(); toggleValue('hiliteColor',colors[index],'transparent'); });
      const label = '형광펜 '+(index+1);
      swatch.title = label;
      swatch.setAttribute('aria-label',label);
      swatch.style.setProperty('--reflection-swatch',color);
      swatchGroup.append(swatch);
      return swatch;
    });
    toolbar.append(swatchGroup);
    const palette = tool('형광펜 색상 변경',toolbarIcon(paletteOutline),trigger => {
      showPanel(colors.map((color,index) => colorPicker((index+1)+'번 색상',color,value => {
        colors[index] = value;
        swatches[index].style.setProperty('--reflection-swatch',value);
        try { localStorage.setItem(paletteKey,JSON.stringify(colors)); } catch {}
      })),trigger);
    },'reflection-icon-tool');
    palette.setAttribute('aria-expanded','false');
  }

  const photo = make('input',{type:'file',accept:'image/*',multiple:'',hidden:''});
  shell.append(photo);
  let pendingPhotoRange;
  tool('이미지 첨부',toolbarIcon(photoOutline),() => {
    closePanel();
    pendingPhotoRange = (toolRange||range)?.cloneRange();
    toolRange = undefined;
    photo.click();
  },'reflection-tool-section reflection-icon-tool');
  photo.addEventListener('change',() => {
    const files = Array.from(photo.files);
    photo.value = '';
    if (files.length) void insertPhotos(files,pendingPhotoRange || range?.cloneRange());
  });

  async function insertPhotos(files,insertion,targetRow) {
    try {
      const budget = Math.min(photoDataLimit,Math.floor((reflectionFormatLimit - cleanReflectionHtml(editor.innerHTML).length - 512) / files.length) - 512);
      if (budget < 1500) throw Error();
      const items = [];
      for (const file of files) {
        const image = await compressedPhoto(file,budget).catch(()=>null);
        if (!image) continue;
        const item = make('span',{class:'reflection-photo'});
        item.append(image);
        items.push(item);
      }
      if (!editor.isConnected) return;
      if (!items.length) throw Error();
      const skipped = files.length - items.length;

      const destination = editor.contains(targetRow) ? targetRow : null;
      const memo = 'memoPhotos' in field.dataset;
      const together = destination ? items.splice(0,Math.max(0,3 - destination.childElementCount)) : [];
      const rows = document.createDocumentFragment();
      const groupSize = memo ? 3 : !destination && items.length <= 3 ? 3 : 1;
      while (items.length) {
        const row = make('div',{class:'reflection-image-row'});
        row.append(...items.splice(0,groupSize));
        rows.append(row);
      }
      const markupSize = [...together,...rows.children].reduce((total,node) => total + node.outerHTML.length,0);
      if (cleanReflectionHtml(editor.innerHTML).length + markupSize + 64 > reflectionFormatLimit) throw Error();
      if (destination) {
        destination.append(...together);
        destination.after(rows);
        decorateAttachments();
        sync();
      } else {
        range = insertion;
        insertAttachment(rows);
      }
      if (skipped) notify(skipped+'장의 사진을 읽을 수 없어 건너뛰었어요. 나머지 사진은 첨부했어요.');
    } catch {
      notify('사진을 추가하지 못했어요. 파일 형식과 메모의 남은 용량을 확인해 주세요.');
    }
  }

  const attachedPhoto = 'img:not(.reflection-link-thumbnail)';
  function photoItem(image) {
    const item = image.closest('.reflection-photo');
    if (item) return item;
    const row = make('div',{class:'reflection-image-row'});
    const wrapped = make('span',{class:'reflection-photo'});
    image.before(row);
    wrapped.append(image);
    row.append(wrapped);
    return wrapped;
  }
  function ensurePhotoTypingLine() {
    const last = editor.lastElementChild;
    if (!last?.matches('.reflection-image-row') || (editor.lastChild !== last && editor.lastChild.textContent.trim())) return;
    const line = make('div',{'data-photo-typing-line':''});
    line.append(make('br'));
    editor.append(line);
  }
  function decorateAttachments() {
    paintReflectionHighlights(editor);
    markEmptyQuotes(editor);
    for (const image of editor.querySelectorAll(attachedPhoto)) {
      image.draggable = true;
      const item = photoItem(image);
      item.parentElement.setAttribute('contenteditable','false');
      if (item.querySelector('.reflection-photo-delete')) continue;
      const remove = make('button',{
        class:'reflection-photo-delete',type:'button',contenteditable:'false',
        'aria-label':'이미지 삭제: '+image.alt,title:'이미지 삭제'
      });
      item.append(remove);
      item.append(make('button',{class:'reflection-photo-settings',type:'button',contenteditable:'false',
        'aria-label':'사진 배치',title:'사진 배치'}));
    }
    decorateLinkCards(editor,true);
    ensurePhotoTypingLine();
  }
  function movePhoto(image,target,after,separate = false) {
    if (!image.isConnected || image === target) return;
    const from = image.closest('.reflection-image-row');
    const destination = photoItem(target);
    const row = destination.parentElement;
    if (!separate && from !== row && row.childElementCount >= 3) return notify('한 줄에는 이미지를 최대 3장까지 넣을 수 있어요.');
    const item = photoItem(image), source = item.parentElement;
    if (separate) {
      const newRow = make('div',{class:'reflection-image-row'});
      if (after) row.after(newRow);
      else row.before(newRow);
      newRow.append(item);
    } else if (after) destination.after(item);
    else destination.before(item);
    if (!source.childElementCount) source.remove();
    decorateAttachments();
    sync();
  }
  function adjacentPhoto(row,direction) {
    let sibling = direction < 0 ? row.previousSibling : row.nextSibling;
    while (sibling && !sibling.textContent.trim()) {
      if (sibling.nodeType === Node.ELEMENT_NODE) {
        const images = sibling.matches(attachedPhoto) ? [sibling] : sibling.querySelectorAll(attachedPhoto);
        if (images.length) return direction < 0 ? images[images.length-1] : images[0];
        if (sibling.matches('hr') || sibling.querySelector('hr')) break;
      }
      sibling = direction < 0 ? sibling.previousSibling : sibling.nextSibling;
    }
    return null;
  }
  decorateAttachments();
  history[0] = cleanReflectionHtml(editor.innerHTML);
  field.resetReflectionEditor = () => {
    closePanel();
    restoreReflectionBody(editor,field.value,field.reflectionFormat);
    decorateAttachments();
    history.splice(0,history.length,cleanReflectionHtml(editor.innerHTML));
    historyIndex = 0;
    updateHistoryTools();
    range = undefined;
    toolRange = undefined;
    lastSelectedRange = undefined;
    formattingSelection = undefined;
    revealGeneration++;
  };
  editor.addEventListener('pointerdown',event => {
    if (!event.target.closest('.reflection-photo, img')) closePanel();
  });
  editor.addEventListener('click',event => {
    const typingLine = editor.lastElementChild;
    if (typingLine?.hasAttribute('data-photo-typing-line') && !typingLine.textContent.trim() &&
        (typingLine.contains(event.target) ||
          (event.target === editor && event.clientY >= typingLine.getBoundingClientRect().top))) {
      editor.focus({preventScroll:true});
      window.getSelection()?.collapse(typingLine,0);
      remember();
      return;
    }
    const deleteLink = event.target.closest('.reflection-link-delete');
    if (deleteLink) {
      const item = deleteLink.closest('.reflection-link-item');
      const parent = item.parentElement;
      if (parent !== editor && parent.matches('div') && parent.childNodes.length === 1) parent.remove();
      else item.remove();
      closePanel();
      sync();
      return;
    }
    const link = event.target.closest('a');
    if (link) {
      event.preventDefault();
      if (link.matches('.reflection-link-preview') && event.target.closest('.reflection-link-site')) {
        window.open(link.href,'_blank','noopener,noreferrer');
      }
      return;
    }
    const remove = event.target.closest('.reflection-photo-delete');
    if (remove) {
      const item = remove.closest('.reflection-photo'), row = item.parentElement;
      item.remove();
      if (!row.childElementCount) row.remove();
      closePanel();
      sync();
      return;
    }
    const settings=event.target.closest('.reflection-photo-settings');
    const image=settings?settings.parentElement.querySelector(attachedPhoto):event.target.closest(attachedPhoto);
    if (!image) return;
    if (!settings) { closePanel(); openReflectionPhoto(image); return; }
    const item = photoItem(image);
    decorateAttachments();
    const row = item.parentElement;
    const sizeOptions = photoWidths.map(width => {
      const choice = action(width+'%',() => {
        image.dataset.photoWidth = width;
        for (const button of sizeOptions) button.setAttribute('aria-pressed',String(button === choice));
        sync();
      });
      choice.setAttribute('aria-pressed',String((image.dataset.photoWidth || '100') === width));
      return choice;
    });
    const previous = adjacentPhoto(row,-1), next = adjacentPhoto(row,1);
    const controls = 'memoPhotos' in field.dataset?[make('span',{class:'reflection-tool-label'},'이미지 배치')]:[make('span',{class:'reflection-tool-label'},'이미지 크기'),...sizeOptions];
    if (previous) controls.push(action('이전 이미지와 나란히',() => { movePhoto(image,previous,true); closePanel(); }));
    if (next) controls.push(action('다음 이미지와 나란히',() => { movePhoto(image,next,false); closePanel(); }));
    if (row.childElementCount > 1) controls.push(action('별도 줄로',() => {
      const separate = make('div',{class:'reflection-image-row'});
      row.after(separate);
      separate.append(item);
      closePanel();
      sync();
    }));
    showPanel(controls);
    panel.classList.add('reflection-photo-panel');
    const bounds = item.getBoundingClientRect(), editorTop = shell.getBoundingClientRect().top;
    const edge = bounds.top > panel.offsetHeight + 72 ? bounds.top - panel.offsetHeight - 6 : bounds.top + 30;
    panel.style.setProperty('--reflection-panel-top',Math.max(0,edge-editorTop)+'px');
  });

  let draggedPhoto, dropTarget;
  function clearDropTarget() {
    dropTarget?.classList.remove('reflection-drop-target');
    dropTarget = undefined;
  }
  editor.addEventListener('dragstart',event => {
    draggedPhoto = event.target.closest(attachedPhoto);
    if (!draggedPhoto) return;
    event.dataTransfer.setData('text/plain','이미지 이동');
    event.dataTransfer.effectAllowed = 'move';
    closePanel();
  });
  editor.addEventListener('dragend',() => {
    draggedPhoto = undefined;
    clearDropTarget();
  });
  editor.addEventListener('dragleave',event => {
    if (!editor.contains(event.relatedTarget)) clearDropTarget();
  });
  editor.addEventListener('dragover',event => {
    event.preventDefault();
    const files = Array.from(event.dataTransfer.types).includes('Files');
    if (!draggedPhoto && !files) return;
    event.dataTransfer.dropEffect = draggedPhoto ? 'move' : 'copy';
    clearDropTarget();
    const image = event.target.closest(attachedPhoto);
    if (image && image !== draggedPhoto) {
      dropTarget = image;
      image.classList.add('reflection-drop-target');
    }
  });
  editor.addEventListener('drop',event => {
    event.preventDefault();
    clearDropTarget();
    const target = event.target.closest(attachedPhoto);
    if (draggedPhoto && target) {
      const box = target.getBoundingClientRect();
      const vertical = (event.clientY - box.top) / box.height;
      if (vertical < .15 || vertical > .85) movePhoto(draggedPhoto,target,vertical > .5,true);
      else movePhoto(draggedPhoto,target,event.clientX >= box.left + box.width/2);
    } else if (event.dataTransfer.files.length) {
      const position = document.caretPositionFromPoint?.(event.clientX,event.clientY);
      const insertion = position ? document.createRange() : document.caretRangeFromPoint?.(event.clientX,event.clientY);
      if (position) {
        insertion.setStart(position.offsetNode,position.offset);
        insertion.collapse(true);
      }
      const row = target && photoItem(target).parentElement;
      void insertPhotos(Array.from(event.dataTransfer.files),insertion && editor.contains(insertion.commonAncestorContainer) ? insertion : range,row);
    }
    draggedPhoto = undefined;
  });

  async function hydrateLink(preview,url) {
    const id = youtubeId(url);
    const {title,image} = id ? {title:await youtubeMetadata(id)} : await linkMetadata(url);
    if (!preview.isConnected || (!title && !image)) return;
    if (title) preview.querySelector('.reflection-link-title').textContent = title;
    setLinkThumbnail(preview,image);
    if (history[historyIndex]) history[historyIndex] = cleanReflectionHtml(editor.innerHTML);
    sync(false);
  }

  for (const preview of editor.querySelectorAll('a.reflection-link-preview')) {
    const url = webUrl(preview.href);
    if (youtubeId(url) && preview.querySelector('.reflection-link-title')?.textContent === 'YouTube 영상') {
      void hydrateLink(preview,url);
    }
  }

  function insertLink(url) {
    const preview = make('a',{href:url.href,class:'reflection-link-preview',target:'_blank',rel:'noopener noreferrer'});
    preview.append(make('span',{class:'reflection-link-title'},youtubeId(url) ? 'YouTube 영상' : url.hostname),
      make('span',{class:'reflection-link-site'},url.href));
    const block = make('div');
    block.append(preview);
    insertAttachment(block);
    void hydrateLink(preview,url);
  }

  const linkTool = tool('링크 첨부',toolbarIcon(linkOutline),trigger => {
    if (activeTool === trigger) return closePanel();
    const input = make('input',{type:'url',placeholder:'https://…','aria-label':'링크 주소'});
    function attach(value) {
      const url = webUrl(value.trim());
      if (!url) return notify('http 또는 https로 시작하는 주소를 넣어 주세요.');
      closePanel();
      void insertLink(url);
    }
    input.addEventListener('paste',event => {
      const text = event.clipboardData?.getData('text/plain') || '';
      if (!webUrl(text.trim()) || /\s/.test(text.trim())) return;
      event.preventDefault();
      attach(text);
    });
    input.addEventListener('keydown',event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      attach(input.value);
    });
    showPanel([input,action('첨부',() => attach(input.value))],trigger);
    input.focus({preventScroll:true});
  },'reflection-icon-tool');
  linkTool.setAttribute('aria-expanded','false');
}

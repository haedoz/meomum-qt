const tags = new Set('div p br h2 h3 b strong i em u s strike span font mark hr a img'.split(' '));
const raster = /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i;
export const reflectionFormatLimit = 1_200_000;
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

export function cleanReflectionHtml(html) {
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
    if (['script','style','iframe','object','embed','svg','math','template'].includes(tag)) continue;
    let target = parent;
    if (tags.has(tag)) {
      const href = tag === 'a' ? webUrl(node.getAttribute('href')) : null;
      const src = tag === 'img' ? node.getAttribute('src') || '' : '';
      if (tag === 'img' && (src.length > 420_000 || !raster.test(src))) continue;
      if (tag !== 'a' || href) {
        target = document.createElement(tag);
        if (href) {
          target.href = href.href;
          target.target = '_blank';
          target.rel = 'noopener noreferrer';
          if (node.classList.contains('reflection-link-preview')) target.className = 'reflection-link-preview';
        }
        if (tag === 'img') {
          target.src = src;
          target.alt = node.getAttribute('alt')?.slice(0,150) || '첨부 이미지';
        }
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
  return output.innerHTML;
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
  try {
    const saved = JSON.parse(localStorage.getItem(paletteKey) || '[]');
    if (Array.isArray(saved)) return [...new Set([...saved,...defaults])].filter(color => hex.test(color)).slice(0,8);
  } catch {}
  return defaults.filter(color => hex.test(color));
}

async function compressedPhoto(file) {
  if (!/^image\/(jpeg|png|webp|gif|heic|heif|avif)$/i.test(file.type) || file.size > 12_000_000) throw Error();
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1100 / Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width = Math.max(1,Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1,Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const src = canvas.toDataURL('image/jpeg',.75);
    if (src.length > 420_000) throw Error();
    return make('img',{src,alt:file.name || '첨부 이미지'});
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function mountReflectionEditor(field, format, defaultColors, notify) {
  if (!field || field.hidden) return;
  const shell = make('div',{class:'reflection-editor'});
  const editor = make('div',{
    class:'reflection-editor-body',
    role:'textbox','aria-multiline':'true','aria-label':field.getAttribute('aria-label') || '묵상 내용',
    'data-placeholder':field.placeholder,
    contenteditable:String(!field.readOnly)
  });
  if (validReflectionFormat(format,field.value)) editor.innerHTML = cleanReflectionHtml(format.html);
  else editor.textContent = field.value;
  field.classList.add('reflection-source');
  field.hidden = true;
  shell.append(editor);
  field.after(shell);
  if (field.readOnly) {
    editor.setAttribute('aria-readonly','true');
    return;
  }

  const toolbar = make('div',{class:'reflection-toolbar',role:'group','aria-label':'묵상 편집 도구'});
  shell.prepend(toolbar);
  let range, colors = readColors(defaultColors), historyIndex = 0;
  const history = [editor.innerHTML];
  const remember = () => {
    const selection = window.getSelection();
    if (selection?.rangeCount && editor.contains(selection.getRangeAt(0).commonAncestorContainer)) {
      range = selection.getRangeAt(0).cloneRange();
    }
  };
  selectionTrackers.set(editor,remember);
  const restore = () => {
    const saved = range?.cloneRange();
    editor.focus({preventScroll:true});
    const selection = window.getSelection();
    if (saved && editor.contains(saved.commonAncestorContainer)) {
      selection.removeAllRanges();
      selection.addRange(saved);
    }
  };
  const sync = (recordHistory = true) => {
    const html = cleanReflectionHtml(editor.innerHTML);
    if (html.length > reflectionFormatLimit) {
      editor.innerHTML = history[historyIndex];
      range = undefined;
      return notify('본문과 이미지 용량이 너무 커요. 이미지를 줄여 주세요.');
    }
    if (recordHistory && html !== history[historyIndex]) {
      history.splice(historyIndex + 1);
      history.push(html);
      while (history.length > 40 || history.reduce((sum,item) => sum + item.length,0) > 5_000_000) history.shift();
      historyIndex = history.length - 1;
    }
    const text = editor.innerText.replace(/\r\n/g,'\n').replace(/\n+$/,'') || (editor.querySelector('img') ? '첨부 이미지' : '');
    field.value = text;
    field.reflectionFormat = {text,html};
    field.dispatchEvent(new Event('input',{bubbles:true}));
    remember();
  };
  const command = (name,value = null) => {
    restore();
    document.execCommand(name,false,value);
    sync();
  };
  const stepHistory = direction => {
    const next = historyIndex + direction;
    if (next < 0 || next >= history.length) return;
    historyIndex = next;
    editor.innerHTML = history[next];
    editor.focus({preventScroll:true});
    range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    restore();
    sync(false);
  };
  editor.addEventListener('input',() => sync());
  editor.addEventListener('keydown',event => {
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.isComposing) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    stepHistory(key === 'y' || event.shiftKey ? 1 : -1);
  });
  editor.addEventListener('keyup',remember);
  editor.addEventListener('pointerup',remember);
  editor.addEventListener('focusout',remember);
  toolbar.addEventListener('pointerdown',remember);
  toolbar.addEventListener('mousedown',event => {
    if (event.target.closest('button')) event.preventDefault();
  });
  editor.addEventListener('paste',event => {
    event.preventDefault();
    remember();
    command('insertText',event.clipboardData?.getData('text/plain') || '');
  });
  editor.addEventListener('drop',event => event.preventDefault());
  editor.addEventListener('click',event => {
    if (event.target.closest('a')) event.preventDefault();
  });
  const button = (label,text,onClick,style = '') => {
    const control = make('button',{type:'button',title:label,'aria-label':label,class:style},text);
    control.addEventListener('click',onClick);
    toolbar.append(control);
  };
  const select = (label,options,onChange) => {
    const control = make('select',{class:'reflection-tool-select','aria-label':label,title:label});
    for (const [value,text] of [['',label],...options]) control.append(make('option',{value},text));
    control.addEventListener('change',() => {
      if (control.value) onChange(control.value);
      control.value = '';
    });
    toolbar.append(control);
    return control;
  };
  button('되돌리기','↶',() => stepHistory(-1),'reflection-tool-symbol');
  button('다시 실행','↷',() => stepHistory(1),'reflection-tool-symbol');
  select('문단',[['p','본문'],['h2','소제목'],['h3','작은 소제목']],value => command('formatBlock',value)).classList.add('reflection-tool-section');
  select('크기',[['2','작게'],['3','보통'],['4','크게'],['5','더 크게']],value => command('fontSize',value));
  button('밑줄','U',() => command('underline'),'reflection-tool-symbol reflection-tool-underline reflection-tool-section');
  button('구분선','—',() => command('insertHorizontalRule'),'reflection-tool-symbol');

  const colorPicker = (label,value,apply) => {
    const wrapper = make('label',{class:'reflection-color-picker'},label);
    const input = make('input',{type:'color','aria-label':label,value});
    input.addEventListener('change',() => apply(input.value));
    wrapper.append(input);
    toolbar.append(wrapper);
  };
  colorPicker('글자색','#333333',value => command('foreColor',value));
  const savedColors = select('형광펜',[],value => command('hiliteColor',value));
  const refreshColors = () => {
    savedColors.replaceChildren(make('option',{value:''},'형광펜'),...colors.map(color => make('option',{value:color,style:'background-color:'+color+';color:#161616'},color)));
  };
  refreshColors();
  colorPicker('색 추가',colors[0] || '#e6bc43',value => {
    colors = [value,...colors.filter(color => color !== value)].slice(0,8);
    try { localStorage.setItem(paletteKey,JSON.stringify(colors)); } catch {}
    refreshColors();
    command('hiliteColor',value);
  });

  const photo = make('input',{type:'file',accept:'image/*',hidden:''});
  shell.append(photo);
  button('이미지 첨부','이미지',() => photo.click(),'reflection-tool-section');
  photo.addEventListener('change',async () => {
    const file = photo.files[0];
    photo.value = '';
    if (!file) return;
    const insertion = range?.cloneRange();
    try {
      const img = await compressedPhoto(file);
      if (!editor.isConnected) return;
      if (editor.innerHTML.length + img.outerHTML.length > reflectionFormatLimit) throw Error();
      range = insertion;
      command('insertHTML',img.outerHTML+'<br>');
    } catch {
      notify('이미지를 추가하지 못했어요. 더 작은 이미지 파일을 선택해 주세요.');
    }
  });

  const linkBox = make('div',{class:'reflection-link-form',hidden:''});
  const urlInput = make('input',{type:'url',placeholder:'https://…','aria-label':'링크 주소'});
  const attach = make('button',{type:'button'},'첨부');
  const cancel = make('button',{type:'button'},'취소');
  linkBox.append(urlInput,attach,cancel);
  toolbar.after(linkBox);
  button('링크 첨부','링크',() => { linkBox.hidden = false; urlInput.focus({preventScroll:true}); });
  cancel.addEventListener('click',() => { linkBox.hidden = true; restore(); });
  attach.addEventListener('click',() => {
    const url = webUrl(urlInput.value.trim());
    if (!url) return notify('http 또는 https로 시작하는 주소를 넣어 주세요.');
    const preview = make('a',{href:url.href,class:'reflection-link-preview',target:'_blank',rel:'noopener noreferrer'},url.hostname+url.pathname);
    linkBox.hidden = true;
    urlInput.value = '';
    command('insertHTML','<div>'+preview.outerHTML+'</div><div><br></div>');
  });
}

(function(){
 'use strict';
 if (!document.querySelector('.song-dock')) return;
 const button=document.createElement('button');
 button.type='button';button.className='song-to-top';button.hidden=true;
 button.setAttribute('aria-label','回到页首');button.title='回到页首';
 button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 10l6-6 6 6M12 4v16"/></svg>';
 document.body.appendChild(button);
 const update=()=>{button.hidden=window.scrollY<Math.min(480,window.innerHeight*.7);};
 window.addEventListener('scroll',update,{passive:true});update();
 const dock=document.querySelector('.song-dock');
 const place=()=>{if(dock)document.documentElement.style.setProperty('--song-dock-height',Math.ceil(dock.getBoundingClientRect().height)+'px');};
 if(dock&&typeof ResizeObserver==='function')new ResizeObserver(place).observe(dock);
 window.addEventListener('resize',place,{passive:true});place();
 button.addEventListener('click',()=>{
  window.dispatchEvent(new Event('song-study:top'));
  window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 });
})();

/* Local song vocabulary. State is scoped to this browser and language. */
(function () {
  'use strict';
  const lang = document.body.dataset.studyLang;
  const language = {ko:'韩语',th:'泰语',en:'英语',ja:'日语'}[lang];
  if (!language) return;
  const $$ = (s,root=document)=>Array.from(root.querySelectorAll(s));
  const label = (el,selector)=>el.querySelector(selector)?.textContent.trim() || '';
  const key = 'song-vocabulary:v1:'+lang, pref = 'song-mask:v1:'+lang;
  const selector = '.ln button.w, #freq button.fw';
  const cards = $$(selector);
  if (!cards.length) return;
  const first = document.querySelector('details.vocab,#lyric-study,#lyrics-study,.linking-guide,#main') || cards[0].closest('.ln');
  const node = (tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls) el.className=cls;
    if(text!=null) el.textContent=text;
    return el;
  };
  const button=(text,cls,handler)=>{
    const el=node('button',cls,text); el.type='button';el.addEventListener('click',handler);return el;
  };
  const get = k=>{try{return localStorage.getItem(k);}catch{return null;}};
  const load=()=>{
    const entries=new Map();
    try {
      const list=JSON.parse(get(key));
      if(Array.isArray(list)) for(const entry of list) {
        if(!entry || typeof entry.word!=='string' || typeof entry.meaning!=='string' ||
           typeof entry.roman!=='string' || !entry.word || !entry.meaning) continue;
        entries.set(entry.word,entry);
      }
    }catch{}
    return entries;
  };
  let saved=load(), collecting=false, masked=get(pref)==='on', timer;
  const words=new Map();
  for(const card of cards) {
    const word=label(card,'.w-jp,.w-th,b');
    if(!word)continue;
    const data={word,roman:label(card,'.w-rom') || (lang==='ko'?label(card,'i'):''),
      meaning:label(card,'.w-zh,s'),label:card.getAttribute('aria-label')||'朗读 '+word};
    if(lang==='ko' && (word.length>=6 || data.roman.length>16)) card.classList.add('long-word');
    words.set(card,data);
  }
  const dock=node('div','study-actions');
  dock.setAttribute('role','group');dock.setAttribute('aria-label','词卡练习');
  const toast=node('div','study-feedback');toast.setAttribute('role','status');toast.hidden=true;
  function notify(text){
    clearTimeout(timer);toast.textContent=text;toast.hidden=false;
    timer=setTimeout(()=>{toast.hidden=true;},1550);
  }
  function write(){
    try{localStorage.setItem(key,JSON.stringify(Array.from(saved.values())));return true;}
    catch{saved=load();notify('无法保存，请检查浏览器的本地存储空间。');return false;}
  }
  const mask=button('隐藏释义','',()=>{
    masked=!masked;
    try{localStorage.setItem(pref,masked?'on':'off');}catch{}
    maskState();
  });
  const star=button('收藏词卡','',()=>select(!collecting));
  const review=button('生词本','',openBook);
  dock.append(mask,star,review);first.before(dock);
  const finish=button('完成收藏','study-finish',()=>select(false));
  finish.hidden=true;
  document.body.append(toast,finish);
  const translations=$$('.ln .zh-line,#song-current-zh');
  const stage=document.querySelector('#song-current-zh');
  if(stage)new MutationObserver(()=>{
    if(!masked)return;
    stage.classList.remove('study-shown');stage.setAttribute('aria-label','查看整句翻译');
  }).observe(stage,{childList:true});
  function maskState(){
    document.body.classList.toggle('study-masked',masked);
    mask.setAttribute('aria-pressed',String(masked));
    mask.textContent=masked?'显示释义':'隐藏释义';
    $$('.study-shown').forEach(el=>el.classList.remove('study-shown'));
    translations.forEach(el=>{
      if(masked){
        el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label','查看整句翻译');
      } else { for(const a of ['tabindex','role','aria-label'])el.removeAttribute(a); }
    });
  }
  function toggleLine(el){
    if(!masked)return;
    el.setAttribute('aria-label',el.classList.toggle('study-shown')?el.textContent.trim()+'，收起翻译':'查看整句翻译');
  }
  translations.forEach(el=>{
    el.addEventListener('click',()=>toggleLine(el));
    el.addEventListener('keydown',e=>{if(masked&&['Enter',' '].includes(e.key)){e.preventDefault();toggleLine(el);}});
  });
  function render(){
    review.textContent='生词本 '+saved.size;
    for (const [card,data] of words) {
      const has=saved.has(data.word);
      card.classList.toggle('study-saved',has);
      card.setAttribute('aria-label',collecting?(has?'取消收藏 ':'收藏 ')+data.word:
        (has?'已收藏，':'')+data.label);
    }
  }
  function select(on){
    collecting=on;star.setAttribute('aria-pressed',String(on));
    star.textContent=on?'完成收藏':'收藏词卡';
    document.body.classList.toggle('study-picking',on);
    finish.hidden=!on;render();
  }
  // Capturing avoids playing the original word when the intention is to bookmark it.
  document.addEventListener('click',event=>{
    const card=event.target.closest(selector),data=words.get(card);
    if(!data)return;
    if(!collecting){if(masked)card.classList.toggle('study-shown');return;}
    event.preventDefault();event.stopImmediatePropagation();
    if(!data.meaning){notify('此词暂缺释义');return;}
    const has=saved.has(data.word);
    if(has)saved.delete(data.word);
    else saved.set(data.word,{word:data.word,roman:data.roman,meaning:data.meaning,score:0,last:0});
    if(write())notify((has?'已移除 · ':'已收藏 · ')+data.word);
    render();
  },true);
  const book=node('dialog','study-vocab');
  const header=node('div','study-book-head');
  const title=node('strong','',language+'生词本');
  const close=button('关闭','',()=>book.close());
  const content=node('div','study-book-list');
  book.setAttribute('aria-label',language+'生词本');
  header.append(title,close);book.append(header,content);document.body.append(book);
  document.addEventListener('keydown',e=>{if(!book.open&&e.key==='Escape'&&collecting)select(false);});
  window.addEventListener('storage',e=>{
    if(e.key===key||e.key===null){saved=load();render();if(book.open)list();}
    if(e.key===pref||e.key===null){masked=get(pref)==='on';maskState();}
  });
  function openBook(){
    if(collecting)select(false);
    toast.hidden=true;list();book.showModal();
  }
  function list(){
    content.replaceChildren();title.textContent=language+'生词本 · '+saved.size;
    if(!saved.size){content.append(node('p','','点「收藏词卡」，再选择想复习的词。'));return;}
    const start=button('开始抽认','study-primary',quiz);
    content.append(start);
    for(const item of [...saved.values()].reverse()){
      const row=node('div','study-book-row'),left=node('div');
      const term=node('b','',item.word);term.lang=lang;left.append(term);
      if(item.roman)left.append(node('small','',item.roman));
      left.append(node('div','',item.meaning));
      const remove=button('移除','',()=>{
        saved.delete(item.word);write();render();list();
      });
      remove.setAttribute('aria-label','移除 '+item.word);
      row.append(left,remove);content.append(row);
    }
  }
  function quiz(){
    const q=Array.from(saved.values()).sort((a,b)=>a.score-b.score||a.last-b.last).slice(0,10);
    let i=0,ok=0;
    function round(){
      content.replaceChildren();
      if(i===q.length){
        title.textContent='复习完成';
        content.append(node('p','','本轮认识 '+ok+' / '+q.length+' 个词'),button('返回生词本','study-primary',list));
        content.querySelector('button').focus();return;
      }
      const item=q[i], term=node('strong','study-test-word',item.word);
      title.textContent='看词回忆 · '+(i+1)+' / '+q.length;
      const answer=button('查看释义','study-primary',()=>{
        answer.remove();
        content.append(node('p','study-meaning',item.meaning));
        const group=node('div','study-grade');
        for(const [grade,name] of ['不认识','模糊','认识'].entries()) {
          group.append(button(name,grade===2?'study-primary':'',()=>{
            item.score=grade===2?Math.min(5,(Number(item.score)||0)+1):grade-1;
            item.last=Date.now();if(grade===2)ok++;
            if(!write()){list();return;}
            i++;round();
          }));
        }
        content.append(group);group.querySelector('button').focus();
      });
      content.append(term);
      if(item.roman)content.append(node('div','study-roman',item.roman));
      content.append(answer);answer.focus();
    }
    round();
  }
  // Wait for per-song playback controls and the site's icon pass.
  function moveReaders(){
    for (const line of $$('.ln.song-lyric-line')) {
      const reader=line.querySelector('.lyric-controls :is([data-say],[data-speak])');
      const tools=line.closest('.song-sync-cue')?.querySelector('.line-song-tools');
      if(!reader || !tools)continue;
      reader.classList.add('song-read','study-slow');
      const cue=line.closest('.song-sync-cue');
      const multiple=cue.querySelectorAll('.song-lyric-line').length>1;
      if(multiple)line.querySelector('.th-line').after(reader);
      else tools.querySelector('.line-loop').after(reader);
    }
  }
  maskState();select(false);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',moveReaders,{once:true});
  else moveReaders();
})();

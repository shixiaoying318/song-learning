/* Shared outline glyphs. All SVG paths are constants, never user or catalog data. */
(function(){
  "use strict";
  const root = document.documentElement;
  const type = document.currentScript?.dataset.page || "study";
  const path = location.pathname;
  const folder = path.match(/\/apps\/([a-z-]+)\//i)?.[1];
  const area = type === "thai" ? "thai" : type === "portal" ? "portal" :
    type === "shared" ? (/admin\.html$/i.test(path) ? "admin" : "login") :
    type === "song-admin" ? type :
    folder || (type.startsWith("song") ? (/\/(?:index\.html)?$/i.test(path) ? "song-list" : "song") : type);
  root.dataset.uiArea = area;
  const paths = {
    auto:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 3v18m0-14 2.8-2.8M12 12l5.9-5.9M12 17l8.2-8.2M13 21l7.9-7.9",
    moon:"M20.6 14.4a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z",
    sun:"M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5",
    volume:"M4 9h3l5-4v14l-5-4H4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Zm11.5-.7a5.6 5.6 0 0 1 0 7.4M18.5 5a10 10 0 0 1 0 14",
    play:"M7 4.9c0-.8.9-1.2 1.5-.8l11.1 7.1c.6.4.6 1.2 0 1.6L8.5 19.9c-.6.4-1.5 0-1.5-.8Z",
    pause:"M6 5h3v14H6zM15 5h3v14h-3z",stop:"M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z",
    prev:"M5 5v14M18 5 8 12l10 7z",next:"M19 5v14M6 5l10 7-10 7z",
    chevron:"m9 5 7 7-7 7",down:"m5 9 7 7 7-7",back:"m14.5 5-7 7 7 7",up:"M12 20V4m-7 7 7-7 7 7",arrow:"M4 12h16m-7-7 7 7-7 7",close:"M6 6l12 12M6 18 18 6",plus:"M5 12h14M12 5v14",minus:"M5 12h14",check:"m4 12 5 5L20 6",
    repeat:"M4 12V9a3 3 0 0 1 3-3h13l-3-3m0 6 3-3m0 6v3a3 3 0 0 1-3 3H4l3 3m0-6-3 3",refresh:"M20 5v5h-5M20 10a8 8 0 1 0-.3 5",
    search:"M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",more:"M5 12h.1M12 12h.1M19 12h.1",
    sliders:"M4 7h3m4 0h9M4 17h9m4 0h3M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
    lock:"M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
    mic:"M9 5a3 3 0 1 1 6 0v7a3 3 0 1 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3",
    music:"M9 17V6l11-2v11M9 17.5a3.2 2.6 0 1 1-6.4 0 3.2 2.6 0 1 1 6.4 0Zm11-2a3.2 2.6 0 1 1-6.4 0 3.2 2.6 0 1 1 6.4 0Z",
    headphones:"M3 14v-2a9 9 0 0 1 18 0v2M3 14a2 2 0 0 1 2-2h2v8H5a2 2 0 0 1-2-2Zm18 0a2 2 0 0 0-2-2h-2v8h2a2 2 0 0 0 2-2Z",
    book:"M12 6C9 4 5 4 2.5 5v14c3-1 6.5-1 9.5 1 3-2 6.5-2 9.5-1V5C19 4 15 4 12 6Zm0 0v14",
    globe:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18Z",
    home:"M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10",grid:"M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    code:"M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16",layers:"M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4",
    compass:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16 8l-2 6-6 2 2-6Z",
    eye:"M2 12Q12-3 22 12 12 27 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",hide:"M3 3l18 18M5 8Q3 10 2 12q6 9 14 6M9 5.6Q16 4 22 12l-2.7 3.6M10 10a3 3 0 0 0 4 4",
    clock:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
    calendar:"M5 5h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM8 3v4m8-4v4M3 10h18M8 15h2",
    star:"m12 3 2.8 5.8 6.4.9-4.6 4.5 1 6.3-5.6-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9Z",
    heart:"M12 20 4 12C-2 5 8 1 12 7c4-6 14-2 8 5Z",
    trash:"M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
    upload:"M4 14v6h16v-6M12 15V3M7 8l5-5 5 5",download:"M4 15v5h16v-5M12 3v12M7 10l5 5 5-5",
    copy:"M9 9h11v12H9zM5 16H3V3h12v2",edit:"M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4",file:"M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4"
  };
  paths.light=paths.sun; paths.dark=paths.moon;
  paths.loop=paths.repeat; paths.share=paths.upload; paths.settings=paths.sliders;
  paths.unlock=paths.lock.replace('1 8 0v3','1 8 0');
  const icons=Object.create(null);
  for(const [key,d] of Object.entries(paths)){
    icons[key]='<svg class="ui-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="'+(['pause','stop','play'].includes(key)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(key==='more'?4:1.85)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
  }
  const icon = key => icons[key] || icons.book;
  const segmentKeys = (container, selector, activate=true) => {
    if (!container || container.hasAttribute('data-ui-keys')) return;
    container.setAttribute('data-ui-keys','');
    container.addEventListener('keydown',event => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return;
      const buttons = () => Array.from(container.querySelectorAll(selector)).filter(el => !el.disabled && el.getClientRects().length);
      const items = buttons(), i = items.indexOf(event.target), n = items.length;
      if (i < 0) return;
      const id = {ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[event.key];
      if (!Number.isInteger(id)) return;
      event.preventDefault();
      if (activate && items[id].getAttribute('aria-pressed')!=='true') items[id].click();
      // The directory redraws its buttons when the selected category changes.
      buttons()[id]?.focus({preventScroll:activate});
    });
  };
  function searchControl(box) {
    const input = box.querySelector('input[type=search]');
    if (!input || box.querySelector('.ui-clear')) return;
    box.setAttribute('role','search');
    const clear = document.createElement('button');
    clear.type='button';
    clear.className='ui-clear';
    clear.setAttribute('aria-label','清空搜索');
    clear.innerHTML=icon('close');
    input.after(clear);
    const refresh = () => { clear.hidden = !input.value; };
    function reset() {
      input.value='';
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.focus({preventScroll:true});
    }
    clear.addEventListener('click',reset);
    input.addEventListener('input',refresh);
    input.addEventListener('keydown',e=>{
      if (e.key==='Escape' && !e.isComposing && input.value) { e.preventDefault(); reset(); }
    });
    refresh();
  }
  function addScrollTop() {
    const one=selector=>document.querySelector(selector);
    // The original-track player owns its own scroll listener, follow state and dock offset.
    if (one('.song-to-top')) return;
    const up=document.createElement('button');
    up.type='button';
    up.className='ui-to-top';
    up.hidden=true;
    up.setAttribute('aria-label','回到页首');
    up.title='回到页首';
    up.innerHTML=icon('up');
    document.body.append(up);
    const update=()=>{
      const hide=window.scrollY<Math.min(480,window.innerHeight*.7);
      if (hide!==up.hidden) up.hidden=hide;
    };
    up.addEventListener('click',()=>{
      const keyboard=up.matches(':focus-visible');
      if (keyboard) (one('a.ui-home') || one('#site-theme-toggle'))?.focus({preventScroll:true});
      window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
    });
    window.addEventListener('scroll',update,{passive:true});
    window.addEventListener('pageshow',update);
    update();
  }
  window.StudyUI=Object.freeze({icon,area,segmentKeys,searchControl,addScrollTop});
  document.addEventListener('DOMContentLoaded',()=>{
    document.querySelectorAll('a[href]').forEach(link=>{
      if(!/^(?:←\s*)?(?:回首页|返回首页|返回目录|云深不知处(?:\s*\/\s*项目展示)?|返回 Near|返回歌单|回到首页)$/.test(link.textContent.trim()) || link.querySelector('svg'))return;
      const label=link.textContent.trim().replace(/^←\s*/,'');
      link.classList.add('ui-home');
      link.textContent=label;
      link.insertAdjacentHTML('afterbegin',icon('back'));
    });
  },{once:true});
})();

/* 全站昼夜设置。先于页面正文加载，避免打开下一页时闪回旧主题。
   SiteTheme.mode = "auto" | "light" | "dark"；SiteTheme.resolved 是当前实际主题。 */
(function () {
  "use strict";
  if (window.SiteTheme) return;
  const KEY = "studyWorkspace.theme.v1";
  const order = ["auto", "light", "dark"];
  const names = { auto: "跟随系统", light: "白天", dark: "黑夜" };
  const root = document.documentElement;
  const script = document.currentScript;
  root.dataset.sitePage = script && script.dataset.page || "study";
  const system = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function valid(value) { return order.indexOf(value) !== -1; }
  function read(fallback) {
    try {
      const stored = localStorage.getItem(KEY);
      if (valid(stored)) return stored;
      // 一次继承泰语页的旧选择，不修改任何学习记录。
      const old = JSON.parse(localStorage.getItem("thaiStudyV1") || "null");
      if (old && valid(old.theme)) return old.theme;
    } catch (_) { /* 禁用存储时仍可在当前页使用 */ }
    return fallback || "auto";
  }
  let mode = read();
  let button;
  function resolved() { return mode === "auto" ? (system && system.matches ? "dark" : "light") : mode; }
  function refresh() {
    const actual = resolved();
    root.dataset.siteTheme = actual;
    root.dataset.siteThemeMode = mode;
    if (document.body) document.body.classList.toggle("light", actual === "light");
    if (button) {
      const label = "全站主题：" + names[mode] + (mode === "auto" ? "（当前" + names[actual] + "）" : "");
      const next = names[order[(order.indexOf(mode) + 1) % order.length]];
      button.innerHTML = window.StudyUI.icon(mode);
      button.title = label + "；点击切换为" + next;
      button.setAttribute("aria-label", button.title);
      button.dataset.mode = mode;
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const thai = root.dataset.sitePage === "thai";
      meta.content = actual === "light" ? (thai ? "#f5eddd" : "#f6f5f0") : (thai ? "#1d1109" : "#141923");
    }
    window.dispatchEvent(new CustomEvent("site-theme-change", { detail: { mode: mode, resolved: actual } }));
  }
  function setMode(value) {
    if (!valid(value)) return false;
    mode = value;
    try { localStorage.setItem(KEY, mode); } catch (_) { /* 内存中继续生效 */ }
    refresh();
    return true;
  }
  window.SiteTheme = {
    get mode() { return mode; },
    set mode(value) { setMode(value); },
    get resolved() { return resolved(); },
    storageKey: KEY,
    setMode: setMode,
    refresh: refresh,
    cycle: function () { setMode(order[(order.indexOf(mode) + 1) % order.length]); }
  };
  // 继承的旧偏好落到全站键，之后其他页面不再各自保存主题。
  try { if (localStorage.getItem(KEY) === null) localStorage.setItem(KEY, mode); } catch (_) {}
  refresh();
  function mount() {
    button = document.getElementById("site-theme-toggle");
    if (!button) {
      button = document.createElement("button");
      button.id = "site-theme-toggle";
      button.type = "button";
      button.addEventListener("click", window.SiteTheme.cycle);
      const area = window.StudyUI.area;
      let container;
      if (["korean","english","tibetan","japanese"].includes(area)) {
        container=document.querySelector(".progress-strip,.topline");
        container?.classList.add("ui-has-toggle");
        button.classList.add("ui-inbar");
      } else if (["portal","admin","login"].includes(area)) container=document.querySelector(".topbar");
      (container || document.body).appendChild(button);
    }
    refresh();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
  if (system) {
    const changed = function () { if (mode === "auto") refresh(); };
    if (system.addEventListener) system.addEventListener("change", changed);
    else if (system.addListener) system.addListener(changed);
  }
  window.addEventListener("storage", function (event) {
    if (event.key === KEY || event.key === null) { mode = read(event.key === null ? "auto" : mode); refresh(); }
  });
  window.addEventListener("pageshow", function () { mode = read(mode); refresh(); });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) { mode = read(mode); refresh(); }
  });
})();

;(function () {
  'use strict';
  function enhanceSongs() {
    const area = document.documentElement.dataset.uiArea;
    if (!['song','song-list'].includes(area) || !window.StudyUI?.icon) return;
    const all = selector => document.querySelectorAll(selector);
    const icons = new Map();
    function glyph(name) {
      if (!icons.has(name)) {
        const template = document.createElement('template');
        template.innerHTML = window.StudyUI.icon(name);
        const svg = template.content.querySelector('svg');
        svg.setAttribute('aria-hidden','true');
        svg.classList.add('song-glyph');
        icons.set(name,svg);
      }
      return icons.get(name).cloneNode(true);
    }
    if (area === 'song-list' || document.querySelector('.groups .group-head')) {
      all('.group-head .arrow').forEach(node => node.replaceChildren(glyph('down')));
      all('.group-body .card').forEach((card,i) => {
        const num = document.createElement('span');
        num.className = 'song-number';
        num.setAttribute('aria-hidden','true');
        num.textContent = String(i+1).padStart(2,'0');
        card.prepend(num);
        card.querySelector('.go')?.replaceChildren('开始学习',glyph('chevron'));
      });
      all('.kicker').forEach(node => node.replaceChildren(glyph('music'),'歌曲学习'));
      return;
    }
    // Update only the nodes the original players re-label. Leave their time
    // elements, accessible names, playback handlers and timing data intact.
    function decorate(el) {
      if (el.querySelector('.song-glyph')) return;
      let label = el.textContent.trim(), icon;
      const action = el.dataset.trackAction;
      if (action === 'play') {
        const paused = /暂停|Ⅱ/.test(label);
        icon = /选择|＋/.test(label) ? 'plus' : /待补/.test(label) ? 'music' : paused ? 'pause' : 'play';
        label = el.classList.contains('dock-play') ? '' : label.replace(/^[Ⅱ▶]\s*/,'');
      } else if (action === 'loop') {
        icon = 'loop';
      } else if (el.hasAttribute('data-line-done')) {
        icon = 'check'; label = label.replace(/^✓\s*/,'');
      } else return;
      el.replaceChildren(glyph(icon),label);
    }
    const labels = new MutationObserver(records => {
      for (const record of records) decorate(record.target);
    });
    all('[data-track-action="play"],#song-loop,[data-line-done]').forEach(el => {
      decorate(el);
      labels.observe(el,{childList:true});
    });
    const names = {previous:'prev',next:'next',locate:'up',first:'play','reset-offset':'refresh'};
    all('[data-track-action]').forEach(el => {
      const action = el.dataset.trackAction;
      if (!Object.hasOwn(names,action)) return;
      const label = {locate:'定位歌词',first:'从第一句开始','reset-offset':'重置'}[action];
      el.replaceChildren(glyph(names[action]),label || '');
    });
    all('.line-song-tools > button').forEach(el => {
      const time = el.querySelector('time');
      if (time) el.replaceChildren(glyph('play'),'原唱',time);
      else if (el.classList.contains('line-loop')) el.replaceChildren(glyph('loop'),'循环这句');
    });
    all('.cue-time-actions button').forEach(el => {
      const label = el.textContent.trim();
      if (label==='试听循环' || label==='连下一句循环') el.prepend(glyph(label==='试听循环'?'play':'loop'));
    });
    all('button.say,.lyric-controls button[data-say],.lyric-controls button[data-speak],button.speak:not(.w)').forEach(el => {
      const label = el.textContent.replace(/🔊/g,'').trim() || '整句';
      el.classList.add('song-read');
      el.replaceChildren(glyph('volume'),label);
    });
    all('.legend p,.song-tap-guide').forEach(p => {
      const walker = document.createTreeWalker(p,NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) if (/[🔊▶]/u.test(walker.currentNode.data)) nodes.push(walker.currentNode);
      for (const n of nodes) n.replaceWith(...n.data.split(/(🔊|▶)/u).map(s => s==='🔊'?glyph('volume'):s==='▶'?glyph('play'):s));
    });
    // Until You announces its local speech state through a live region.
    const speech = document.querySelector('#audio-status');
    if (speech && document.querySelector('button[data-speak]')) {
      let reader;
      document.addEventListener('click',event => {
        const target = event.target.closest('button[data-speak]');
        if (target) {
          reader?.setAttribute('aria-pressed','false');
          reader = target;
        }
      },true);
      new MutationObserver(() => {
        reader?.setAttribute('aria-pressed',String(speech.textContent.startsWith('正在朗读')));
      }).observe(speech,{childList:true});
    }
    const dock = document.querySelector('.song-dock');
    if (!dock) return;
    document.body.classList.add('song-has-dock');
    const range = dock.querySelector('#song-seek');
    const audio = document.querySelector('audio#original-track,audio[id$="-song"]');
    if (range && audio) {
      const fill = () => {
        const percent = Math.min(100,100*range.valueAsNumber / (Number(range.max) || 1));
        range.style.setProperty('--song-percent',percent.toFixed(2)+'%');
      };
      ['timeupdate','loadedmetadata','seeked','durationchange'].forEach(k=>audio.addEventListener(k,fill));
      range.addEventListener('input', fill);
      fill();
    }
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',enhanceSongs,{once:true});
  else enhanceSongs();
})();

/* Navigation, search and account controls outside the directory. */
;(function () {
  'use strict';
  const {area, icon, segmentKeys, searchControl, addScrollTop} = window.StudyUI;
  function init() {
    const one = selector=>document.querySelector(selector);
    if (area==='login') {
      const bar=one('.authbox .topbar');
      if (bar) {
        const back=document.createElement('a');
        back.className='ui-return';
        back.href='index.html';
        back.title='回首页';
        back.setAttribute('aria-label','回首页');
        back.innerHTML=icon('back');
        bar.prepend(back);
      }
      const group=one('.tabs');
      if (!group) return;
      group.setAttribute('role','tablist');
      group.setAttribute('aria-label','账号操作');
      const tabs = [...group.querySelectorAll('button')];
      const sync=()=>tabs.forEach(button=>{
        const on=button.classList.contains('on');
        button.setAttribute('aria-selected',String(on));
        button.tabIndex=on?0:-1;
      });
      const observer=new MutationObserver(sync);
      tabs.forEach(button=>{
        const panel=document.getElementById(button.id.replace('tab','pane'));
        if (!panel) return;
        button.setAttribute('role','tab');
        button.setAttribute('aria-controls',panel.id);
        panel.setAttribute('role','tabpanel');
        panel.setAttribute('aria-labelledby',button.id);
        observer.observe(button,{attributes:true,attributeFilter:['class']});
      });
      sync();
      segmentKeys(group,'button');
      return;
    }
    if (area==='song-list') {
      const search=one('#song-search');
      if (search) {
        const box=document.createElement('div');
        box.className='ui-search';
        box.innerHTML=icon('search');
        search.before(box);
        box.append(search);
        searchControl(box);
      }
      segmentKeys(one('.languages'),'a');
    }
    if (area==='admin') {
      const logo=one('.logo');
      if (logo && logo.firstChild.nodeType===3) {
        logo.firstChild.textContent=' 管理台';
        logo.insertAdjacentHTML('afterbegin',icon('sliders'));
      }
      for (const [selector,key] of [['copyUid','copy'],['addPage','plus'],['syncSeed','refresh'],['genCode','plus']]) {
        const b=one('button[onclick="'+selector+'()"]');
        if (b && !b.querySelector('svg')) b.insertAdjacentHTML('afterbegin',icon(key));
      }
    }
    if (area==='song-admin') one('#auto-git')?.setAttribute('role','switch');
    const content=['song','song-admin','travel','tools','projects','csharp','hobby'].includes(area);
    if (content) {
      const home=one('a.ui-home'), toggle=one('#site-theme-toggle');
      if (home && toggle) {
        let row=home.parentElement;
        if (row===document.body || row.tagName==='MAIN') {
          row=document.createElement('div');
          home.before(row);
          row.append(home);
          if (area!=='song-admin') row.classList.add('ui-over-cover');
        }
        const localList=area==='song' && /^\.?\/?index\.html(?:[?#]|$)/.test(home.getAttribute('href'));
        const label=localList?'返回歌单':area==='song-admin'?'返回 Near':'回首页';
        home.replaceChildren();
        home.insertAdjacentHTML('afterbegin',icon('back'));
        home.append(label);
        row.classList.add('ui-page-tools');
        row.append(toggle);
      }
    }
    if (content || area==='song-list' || area==='admin') addScrollTop();
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();

/* Unified song practice. The player owns audio and timing. Reflect only its active line. */
;(function () {
  'use strict';
  if (document.documentElement.dataset.uiArea !== 'song') return;
  function init() {
    const nav = document.querySelector('.song-chapters');
    if (!nav) return;
    const chapters = [...nav.querySelectorAll('button[data-track-line]')];
    if (!chapters.length) return;
    document.getElementById('song-follow')?.setAttribute('role','switch');
    // Focus a section without starting playback. Enter and Space keep native button behaviour.
    window.StudyUI.segmentKeys(nav,"button[data-track-line]",false);
    // Korean tracks already set their chapter from the section name.
    if (document.querySelector('script[src*="korean-sing.js"]')) return;
    const rows = [...document.querySelectorAll('.line-song-tools')].map(el => el.parentElement);
    function reflect() {
      const i = rows.findIndex(row => row.getAttribute('aria-current') === 'true');
      let current = null;
      for (const button of chapters) if (Number(button.dataset.trackLine) <= i) current = button;
      const active = nav.querySelector('[aria-current="true"]');
      if (active === current) return;
      active?.removeAttribute('aria-current');
      current?.setAttribute('aria-current','true');
    }
    const watcher = new MutationObserver(reflect);
    for (const row of rows) watcher.observe(row,{attributeFilter:['aria-current']});
    reflect();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();

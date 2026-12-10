(function(){
 'use strict';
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

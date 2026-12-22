/* BIGBANG：共用泰语跟唱页的相邻句校准规则。 */
(function(root){
 'use strict';
 const parse=value=>{
  if(typeof value==='number')return Number.isFinite(value)?value:NaN;
  const parts=String(value).trim().split(':');
  if(parts.length>3||parts.some(part=>!/^\d+(?:\.\d+)?$/.test(part)))return NaN;
  if(parts.length>1&&parts.slice(1).some(part=>Number(part)>=60))return NaN;
  return parts.reduce((total,part)=>total*60+Number(part),0);
 };
 const format=value=>{const centiseconds=Math.round(Math.max(0,value)*100);return String(Math.floor(centiseconds/6000)).padStart(2,'0')+':'+String(Math.floor(centiseconds%6000/100)).padStart(2,'0')+'.'+String(centiseconds%100).padStart(2,'0');};
 const valid=(start,end,limit)=>Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&end-start>=.15-.000001&&end<=limit+.001;
 const latest=(count,time,startOf,endOf)=>{let result=-1,latestStart=-Infinity;for(let i=0;i<count;i++){const start=startOf(i);if(time>=start&&time<endOf(i)&&start>=latestStart){latestStart=start;result=i;}}return result;};
 const rangeEnd=(first,last,endOf)=>{let end=-Infinity;for(let i=first;i<=last;i++)end=Math.max(end,endOf(i));return end;};
 const timelineIssue=(cues,limit)=>{
  if(!Array.isArray(cues)||!cues.length)return '没有可用的歌词时间。';
  for(let i=0;i<cues.length;i++){
   if(!valid(cues[i]?.start,cues[i]?.end,limit))return '第 '+(i+1)+' 句起止无效，需在音频内保留至少 0.15 秒。';
   if(i&&cues[i].start<cues[i-1].end-.000001)return '第 '+i+'、'+(i+1)+' 句时间重叠，请先校准相邻边界。';
  }
  return '';
 };
 const linkedBounds=(cues,index,start,end,limit,reference=cues)=>{
  // A real interlude separates two independent vocal passages.
  const gapBefore=i=>i>0&&i<reference.length&&reference[i].start>reference[i-1].end+.001;
  if(!Number.isInteger(index)||index<0||index>=cues.length)throw new Error('无效的歌词序号。');
  const round=value=>Math.round(value*1000)/1000;
  start=round(start);end=round(end);
  if(!valid(start,end,limit))throw new Error('终点需晚于起点至少 0.15 秒，且起止必须位于音频内。');
  const changes=[{index,start,end}];
  if(gapBefore(index)){
   if(start<cues[index-1].end-.000001)throw new Error('起点不能早于间奏前一句的终点。');
  }else if(index>0){
   const previousStart=round(cues[index-1].start);
   if(!valid(previousStart,start,limit))throw new Error('起点太早：上一句（第 '+index+' 句）需保留至少 0.15 秒。');
   changes.unshift({index:index-1,start:previousStart,end:start});
  }
  if(gapBefore(index+1)){
   if(end>cues[index+1].start+.000001)throw new Error('终点不能晚于间奏后一句的起点。');
  }else if(index+1<cues.length){
   const nextEnd=round(cues[index+1].end);
   if(!valid(end,nextEnd,limit))throw new Error('终点太晚：下一句（第 '+(index+2)+' 句）需保留至少 0.15 秒；可先调整下一句终点。');
   changes.push({index:index+1,start:end,end:nextEnd});
  }
  return changes;
 };
 const api={parse,format,valid,latest,rangeEnd,timelineIssue,linkedBounds};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.SongCueTiming=api;
})(typeof window==='object'?window:this);
(function(){
 'use strict';
 const audio=document.getElementById('original-track');
 const trackTitle=audio.dataset.title;
 const duration=Number(audio.dataset.seconds);
 const timeline=SECTIONS.flatMap(s=>s.items.map(item=>({start:item.start,end:item.end,section:s.title})));
 const preferencesKey='ko-sing:'+audio.dataset.song+':v1';
 const rows=[...document.querySelectorAll('#main .ln')];
 if(!rows.length||rows.length!==timeline.length)throw Error('歌词与时间轴数量不一致');
 const seek=document.getElementById('song-seek');
 const rate=document.getElementById('song-rate');
 const follow=document.getElementById('song-follow');
 const status=document.getElementById('track-status');
 const ko=document.getElementById('song-current-ko');
 const rom=document.getElementById('song-current-rom');
 const zh=document.getElementById('song-current-zh');
 const part=document.getElementById('song-part');
 const dockLine=document.getElementById('dock-line');
 const dockLabel=document.getElementById('dock-label');
 const loopButton=document.getElementById('song-loop');
 let loopLast=-1,loopBoundaryTimer=0;
 let saved={};try{saved=JSON.parse(localStorage.getItem(preferencesKey)||'{}')||{};}catch(_){}
 let cueBounds={};
 if(saved.cueBounds&&typeof saved.cueBounds==='object')for(const [key,value] of Object.entries(saved.cueBounds)){if(/^\d+$/.test(key)&&Number(key)<rows.length&&value&&Number.isFinite(value.start)&&Number.isFinite(value.end)&&value.end-value.start>=.15-.000001)cueBounds[key]={start:value.start,end:value.end};}
 let offset=typeof saved.offset==='number'&&Number.isFinite(saved.offset)?Math.max(-30,Math.min(30,saved.offset)):0;
 if(['0.65','0.75','0.85','1','1.15'].includes(String(saved.rate)))rate.value=String(saved.rate);
 if(typeof saved.follow==='boolean')follow.checked=saved.follow;
 audio.playbackRate=Number(rate.value);if('preservesPitch' in audio)audio.preservesPitch=true;
 let active=-2,activeKey='',selected=0,loopIndex=-1,token=0,frame=0,scrubbing=false,suspendFollowUntil=0;
 let playingRequested=false, pendingSeek=null;
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const lines=rows.map((row,i)=>{
  const source=row.querySelector('.jp-line');
  const clone=source.cloneNode(true);clone.querySelectorAll('button').forEach(button=>button.remove());
  return {...timeline[i],row,ko:clone.textContent.trim(),rom:row.querySelector('.rom-line').textContent.trim(),zh:row.querySelector('.zh-line').textContent.trim()};
 });
 const format=time=>{const total=Math.max(0,Math.floor(Number(time)||0));return String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0');};
 const referenceBounds=index=>lines[index];
 const rawBounds=index=>cueBounds[index]||referenceBounds(index);
 const offsetIssue=value=>SongCueTiming.timelineIssue(lines.map((_,i)=>{
   const range=rawBounds(i);
   return {start:Math.max(0,range.start+value), end:Math.min(duration,range.end+value)};
 }),duration);
 if(offsetIssue(offset)){offset=0;cueBounds={};}
 const startOf=index=>Math.max(0,rawBounds(index).start+offset);
 const endOf=index=>Math.min(Number.isFinite(audio.duration)?audio.duration:duration,Math.max(Math.round((startOf(index)+.15)*1000)/1000,rawBounds(index).end+offset));
 const findLine=time=>SongCueTiming.latest(lines.length,time,startOf,endOf);

 function message(text){status.textContent=text;}
 function save(){try{localStorage.setItem(preferencesKey,JSON.stringify({offset,rate:Number(rate.value),follow:follow.checked,cueBounds}));}catch(_){}}
 function refreshOffset(){document.getElementById('song-offset').textContent=(offset>0?'+':'')+offset.toFixed(1)+' 秒';}
 function reveal(index,scroll){
  if(index<0||!lines[index])return;
  const row=lines[index].row;let parent=row.parentElement;
  while(parent&&parent!==document.body){if(parent.tagName==='DETAILS')parent.open=true;parent=parent.parentElement;}
  if(!scroll)return;
  const dock=document.querySelector('.song-dock').getBoundingClientRect();
  const box=row.getBoundingClientRect();
  const free=Math.max(0,dock.top-box.height);
  const shift=box.top-Math.max(12,free*.44);
  if(Math.abs(shift)>8)window.scrollBy({top:shift,behavior:reducedMotion?'auto':'smooth'});
 }
 function renderActive(index,force=false){
  const gapNext=index<0?lines.findIndex((_,i)=>startOf(i)>audio.currentTime):-1;
  const nextKey=index<0?'gap-'+gapNext:String(index)+':'+(loopIndex>=0?loopLast:index);
  if(nextKey===activeKey&&!force)return;
  activeKey=nextKey;
  rows.forEach(row=>{row.classList.remove('is-current','is-range');row.removeAttribute('aria-current');});
  active=index;
  const chapter=lines[index]?.section;
  document.querySelectorAll('.song-chapters button').forEach(el=>{
    if(chapter&&lines[Number(el.dataset.trackLine)].section===chapter)el.setAttribute('aria-current','true');
    else el.removeAttribute('aria-current');
  });
  if(index>=0){
   selected=index;
   const last=loopIndex>=0?Math.max(index,loopLast):index;
   const selectedLines=lines.slice(index,last+1);
   for(let j=index;j<=last;j++){lines[j].row.classList.add('is-current');if(last>index)lines[j].row.classList.add('is-range');reveal(j,false);}
   lines[index].row.setAttribute('aria-current','true');
   const rangeTitle=String(index+1)+(last>index?'–'+(last+1):'');
   ko.textContent=selectedLines.map(line=>line.ko).join(' ');
   rom.textContent=selectedLines.map(line=>line.rom).filter(Boolean).join(' ');
   zh.textContent=selectedLines.map(line=>line.zh).join('　');
   part.textContent=lines[index].section+' · 第 '+rangeTitle+' / '+lines.length+' 句';
   dockLine.textContent=selectedLines.map(line=>line.ko).join(' ');dockLabel.textContent=loopIndex>=0?'循环 · '+rangeTitle:'原曲 · 第 '+(index+1)+' 句';
   reveal(index,!audio.paused&&follow.checked&&performance.now()>suspendFollowUntil);
  }else{
   const time=audio.currentTime;
   const next=gapNext;
   selected=next<0?lines.length-1:next;
   const label=time<startOf(0)?'前奏':next===-1?'尾奏':'间奏';
   part.textContent=next>=0?label+' · 下一句 '+format(startOf(next)):label+' · 共 '+lines.length+' 句';
   ko.textContent=next>=0?lines[next].ko:trackTitle;
   rom.textContent=next>=0?lines[next].rom:'';
   zh.textContent=next>=0?lines[next].zh:'BIGBANG';
   dockLabel.textContent=label;dockLine.textContent=next>=0?'下一句：'+lines[next].ko:trackTitle;
  }
 }
 function updateLoop(){
  loopButton.setAttribute('aria-pressed',String(loopIndex>=0));
  loopButton.textContent=loopIndex>=0?'循环第 '+(loopIndex+1)+(loopLast>loopIndex?'–'+(loopLast+1):'')+' 句':'单句循环';
  rows.forEach((row,i)=>row.querySelector('.line-loop').setAttribute('aria-pressed',String(loopIndex>=0&&i>=loopIndex&&i<=loopLast)));
  if(active>=0)dockLabel.textContent=loopIndex>=0?'循环 · '+(loopIndex+1)+(loopLast>loopIndex?'–'+(loopLast+1):''):'原曲 · 第 '+(active+1)+' 句';
  activeKey='';paint();scheduleLoopBoundary();
 }
 function updateTransport(){
  document.querySelector('.kr-vinyl').classList.toggle('playing',!audio.paused);
  document.querySelectorAll('.line-now').forEach(node=>node.textContent=audio.paused?'当前练习':'♪ 正在唱');
  document.querySelectorAll('[data-track-action="play"]').forEach(button=>{
   const playing=!audio.paused;
   button.setAttribute('aria-label',playing?'暂停原曲':'播放原曲');
   button.textContent=button.classList.contains('dock-play')?(playing?'Ⅱ':'▶'):(playing?'Ⅱ 暂停原曲':'▶ 播放原曲');
  });
 }
 function paint(){
  const totalDuration=Number.isFinite(audio.duration)?audio.duration:duration;
  const time=pendingSeek??audio.currentTime??0;
  if(!scrubbing){seek.max=String(totalDuration);seek.value=String(time);}
  const stamp=format(scrubbing?seek.value:time),total=format(totalDuration);
  const at=document.getElementById('song-time'),end=document.getElementById('song-duration');
  if(at.textContent!==stamp||end.textContent!==total){
   at.textContent=stamp;end.textContent=total;
   seek.setAttribute('aria-valuetext',stamp+' / '+total);
  }
  renderActive(loopIndex>=0&&audio.getAttribute('src')?loopIndex:findLine(time));
 }
 function tick(){
  enforceLoopBoundary();
  paint();
  if(!audio.paused)frame=requestAnimationFrame(tick);
 }
 const loopEnd=()=>SongCueTiming.rangeEnd(loopIndex,Math.max(loopIndex,loopLast),endOf);
 function enforceLoopBoundary(){
  if(loopIndex>=0&&!audio.paused&&!audio.seeking&&audio.currentTime>=loopEnd()-.008){audio.currentTime=startOf(loopIndex);scheduleLoopBoundary();}
 }
 function scheduleLoopBoundary(){
  clearTimeout(loopBoundaryTimer);
  if(loopIndex<0||audio.paused)return;
  const remaining=(loopEnd()-audio.currentTime)/audio.playbackRate;
  loopBoundaryTimer=setTimeout(()=>{enforceLoopBoundary();scheduleLoopBoundary();},Math.max(20,remaining*1000));
 }
 function seekTo(at){
  // iOS 可能在首个播放手势之后才提供媒体时长。
  at=Math.max(0,Math.min(at,trackLimit()-.05));
  pendingSeek=audio.readyState?null:at;
  if(audio.readyState)audio.currentTime=at;
  else if(audio.paused)audio.load();
 }
 async function play(at){
  const attempt=++token;playingRequested=true;message('正在载入原曲…');
  document.dispatchEvent(new CustomEvent('kr:songplay'));
  try{
   if(audio.error)audio.load();
   if(typeof at==='number')seekTo(at);
   if(audio.ended&&typeof at!=='number')audio.currentTime=0;
   await audio.play();if(attempt!==token)return;
   message('');
  }catch(_){if(attempt===token){playingRequested=false;message('原曲暂时无法播放，请重试。');updateTransport();}}
 }
 function pause(){++token;playingRequested=false;clearTimeout(loopBoundaryTimer);audio.pause();updateTransport();}
 function choose(index,makeLoop=false){
  index=Math.max(0,Math.min(lines.length-1,index));selected=index;
  if(makeLoop||loopIndex>=0){loopIndex=index;loopLast=index;}
  updateLoop();reveal(index,true);renderActive(index,true);
  play(Math.max(0,startOf(index)));
 }
 function act(action){
  if(action==='play'){
   if(!audio.paused||playingRequested)pause();
   else play(loopIndex>=0&&(audio.currentTime<startOf(loopIndex)||audio.currentTime>=loopEnd())?startOf(loopIndex):undefined);
  }
  if(action==='first')choose(0);
  if(action==='previous')choose((active>=0?active:selected)-1);
  if(action==='next')choose(active>=0?active+1:selected);
  if(action==='locate'){reveal(active>=0?active:selected,true);}
  if(action==='loop'){
   if(loopIndex>=0){loopIndex=-1;loopLast=-1;clearTimeout(loopBoundaryTimer);updateLoop();message('已退出单句循环。');}
   else{choose(active>=0?active:selected,true);}
  }
  if(['earlier','later','reset-offset'].includes(action)){
   const target=action==='reset-offset'?0:Math.round(Math.max(-30,Math.min(30,offset+(action==='earlier'?-.2:.2)))*10)/10;
   if(offsetIssue(target)){message('偏移超出原曲范围，请先调整首句或末句。');return;}
   offset=target;
   refreshOffset();refreshBoundaryEditors();save();activeKey='';paint();scheduleLoopBoundary();message('歌词对齐已调整 '+(offset>0?'+':'')+offset.toFixed(1)+' 秒。');
  }
 }
 rows.forEach((row,i)=>{
  const source=row.querySelector('.jp-line');
  const jump=document.createElement('button');jump.type='button';jump.className='lyric-text-jump';jump.textContent=lines[i].ko;jump.setAttribute('aria-label','播放第 '+(i+1)+' 句原曲歌词');
  const slowRead=[...source.querySelectorAll('button')];source.replaceChildren(jump,...slowRead);
  jump.addEventListener('click',()=>choose(i));
  const tools=document.createElement('div');tools.className='line-song-tools';
  const playButton=document.createElement('button');playButton.type='button';playButton.setAttribute('aria-label','播放第 '+(i+1)+' 句原曲');
  const time=document.createElement('time');time.dateTime='PT'+lines[i].start+'S';time.textContent=format(lines[i].start);playButton.append('▶ 原曲 ',time);playButton.addEventListener('click',()=>choose(i));
  const loop=document.createElement('button');loop.type='button';loop.className='line-loop';loop.textContent='↻ 循环这句';loop.setAttribute('aria-pressed','false');loop.setAttribute('aria-label','循环第 '+(i+1)+' 句原曲');
  loop.addEventListener('click',()=>{if(loopIndex===i){loopIndex=-1;loopLast=-1;clearTimeout(loopBoundaryTimer);updateLoop();message('已退出单句循环。');}else choose(i,true);});
  const now=document.createElement('span');now.className='line-now';now.textContent='♪ 正在唱';tools.append(playButton,loop,now);row.insertBefore(tools,source);
 });
 document.addEventListener('click',event=>{
  const action=event.target.closest('[data-track-action]');if(action)act(action.dataset.trackAction);
  const chapter=event.target.closest('[data-track-line]');if(chapter)choose(Number(chapter.dataset.trackLine));
 });
 document.addEventListener('kr:wordplay',()=>{pause();message('');});
 audio.addEventListener('play',()=>{playingRequested=false;updateTransport();cancelAnimationFrame(frame);tick();scheduleLoopBoundary();});
 audio.addEventListener('pause',()=>{playingRequested=false;cancelAnimationFrame(frame);clearTimeout(loopBoundaryTimer);paint();updateTransport();});
 audio.addEventListener('timeupdate',()=>{enforceLoopBoundary();paint();});
 audio.addEventListener('seeked',()=>{paint();scheduleLoopBoundary();});
 audio.addEventListener('loadedmetadata',()=>{
  if(pendingSeek!==null){const at=pendingSeek;pendingSeek=null;audio.currentTime=Math.min(at,trackLimit()-.05);}
  paint();refreshBoundaryEditors();
 });
 audio.addEventListener('ended',()=>{if(loopIndex>=0){play(startOf(loopIndex));return;}paint();updateTransport();message('这一遍唱完了。选一句，再练一次。');});
 audio.addEventListener('error',()=>{playingRequested=false;message('音频暂时无法载入，请重试。');updateTransport();});
 seek.addEventListener('input',()=>{scrubbing=true;document.getElementById('song-time').textContent=format(seek.value);seek.setAttribute('aria-valuetext',format(seek.value)+' / '+format(seek.max));});
 seek.addEventListener('change',async()=>{
  const at=Number(seek.value),wasPlaying=!audio.paused;loopIndex=-1;loopLast=-1;clearTimeout(loopBoundaryTimer);updateLoop();
  try{if(audio.error)audio.load();seekTo(at);if(wasPlaying)await audio.play();}catch(_){message('音频尚未载入，请点播放后再定位。');}finally{scrubbing=false;paint();}
 });
 rate.addEventListener('change',()=>{audio.playbackRate=Number(rate.value);scheduleLoopBoundary();save();message('播放速度 '+rate.value+'×，保持原调。');});
 follow.addEventListener('change',()=>{suspendFollowUntil=0;save();if(follow.checked)reveal(active,true);});
 const holdFollow=()=>{suspendFollowUntil=performance.now()+6500;};
 window.addEventListener('wheel',holdFollow,{passive:true});window.addEventListener('touchmove',holdFollow,{passive:true});window.addEventListener('song-study:top',holdFollow);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!audio.paused){cancelAnimationFrame(frame);tick();}});
  const boundaryEditors=[];
 const trackLimit=()=>Number.isFinite(audio.duration)?audio.duration:duration;
 function refreshBoundaryEditors(){
  document.querySelectorAll('.song-chapters [data-track-line]').forEach(button=>{
   button.querySelector('span').textContent=format(startOf(Number(button.dataset.trackLine)));
  });
  rows.forEach((row,i)=>{
   const editor=boundaryEditors[i];
   if(editor){editor.start.value=SongCueTiming.format(startOf(i));editor.end.value=SongCueTiming.format(endOf(i));editor.length.textContent=(endOf(i)-startOf(i)).toFixed(2)+' 秒';editor.hint.textContent=(i>0&&startOf(i)<endOf(i-1)-.000001||i+1<lines.length&&endOf(i)>startOf(i+1)+.000001)?'相邻句存在重叠，保存时会对齐共用边界。':'连续的两句共用边界，间奏两端可以分开调整。';editor.start.title='最早 '+SongCueTiming.format(i?(lines[i].start>lines[i-1].end?endOf(i-1):startOf(i-1)+.15):0);editor.end.title='最晚 '+SongCueTiming.format(i+1<lines.length?(lines[i+1].start>lines[i].end?startOf(i+1):endOf(i+1)-.15):trackLimit());}
   const stamp=row.querySelector('.line-song-tools time');if(stamp&&audio.getAttribute('src'))stamp.textContent=format(startOf(i));
  });
 }
 function storeBounds(index,start,end){
  try{
   const cues=lines.map((_,i)=>({start:startOf(i),end:endOf(i)}));
   const changes=SongCueTiming.linkedBounds(cues,index,start,end,trackLimit(),timeline);
   const next={...cueBounds};
   for(const cue of changes)next[cue.index]={start:Math.round((cue.start-offset)*1000)/1000,end:Math.round((cue.end-offset)*1000)/1000};
   cueBounds=next;save();refreshBoundaryEditors();activeKey='';paint();scheduleLoopBoundary();
   message('已保存第 '+(index+1)+' 句，并对齐相邻句的共用边界。');return true;
  }catch(error){message(error.message);return false;}
 }
 function restoreBounds(index){
  const original=referenceBounds(index),start=Math.max(0,original.start+offset),end=Math.min(trackLimit(),Math.max(start+.15,original.end+offset));
  if(storeBounds(index,start,end))message('已恢复第 '+(index+1)+' 句参考时间，并对齐相邻边界。');
 }
 function button(text,label,handler){const node=document.createElement('button');node.type='button';node.textContent=text;if(label)node.setAttribute('aria-label',label);node.addEventListener('click',handler);return node;}
 function extendLoop(index){
  
  loopLast=loopIndex===index&&loopLast>index?Math.min(lines.length-1,loopLast+1):Math.min(lines.length-1,index+1);
  loopIndex=index;selected=index;updateLoop();renderActive(index,true);reveal(index,true);play(startOf(index));
 }
 rows.forEach((row,index)=>{
  const details=document.createElement('details');details.className='cue-timing-editor';
  details.addEventListener('toggle',()=>{ if(details.open)holdFollow(); });
  const summary=document.createElement('summary');summary.textContent='校准这句';details.appendChild(summary);
  const panel=document.createElement('div');panel.className='cue-timing-panel';
  const hint=document.createElement('p');hint.textContent='连续的两句共用边界，间奏两端可以分开调整。';panel.appendChild(hint);
  const labelRow=document.createElement('div');labelRow.className='cue-time-inputs';
  const start=document.createElement('input'),end=document.createElement('input');
  for(const [input,label] of [[start,'起点'],[end,'终点']]){
   const wrapper=document.createElement('label');wrapper.textContent=label+' ';input.type='text';input.inputMode='decimal';input.maxLength=16;input.setAttribute('aria-label','第 '+(index+1)+' 句'+label);wrapper.appendChild(input);labelRow.appendChild(wrapper);
  }
  const length=document.createElement('output');length.className='cue-length';labelRow.appendChild(length);panel.appendChild(labelRow);
  const nudges=document.createElement('div');nudges.className='cue-time-actions';
  for(const [kind,title] of [['start','起点'],['end','终点']])for(const [delta,text] of [[-.1,'−0.1'],[.1,'+0.1']]){
   nudges.appendChild(button(title+' '+text,'第 '+(index+1)+' 句'+title+(delta<0?'提前':'延后')+' 0.1 秒',()=>storeBounds(index,startOf(index)+(kind==='start'?delta:0),endOf(index)+(kind==='end'?delta:0))));
  }
  panel.appendChild(nudges);
  const tapActions=document.createElement('div');tapActions.className='cue-time-actions';
  tapActions.append(button('当前播放 → 起点','用当前播放设置第 '+(index+1)+' 句起点',()=>{if(!audio.readyState){message('先播放原曲，在起唱处再点这里。');return;}storeBounds(index,audio.currentTime,endOf(index));}),button('当前播放 → 终点','用当前播放设置第 '+(index+1)+' 句终点',()=>{if(!audio.readyState){message('先播放原曲，在唱完时再点这里。');return;}storeBounds(index,startOf(index),audio.currentTime);}));
  panel.appendChild(tapActions);
  const actions=document.createElement('div');actions.className='cue-time-actions';
  actions.append(button('保存起止','保存第 '+(index+1)+' 句起止',()=>storeBounds(index,SongCueTiming.parse(start.value),SongCueTiming.parse(end.value))),button('试听循环','试听循环第 '+(index+1)+' 句',()=>{if(storeBounds(index,SongCueTiming.parse(start.value),SongCueTiming.parse(end.value)))choose(index,true);}),button('连下一句循环','从第 '+(index+1)+' 句连下一句循环',()=>extendLoop(index)),button('恢复这句','恢复第 '+(index+1)+' 句原始时间',()=>restoreBounds(index)));
  if(index===rows.length-1)actions.children[2].remove();panel.appendChild(actions);details.appendChild(panel);row.querySelector('.line-song-tools').appendChild(details);
  boundaryEditors[index]={start,end,length,hint};
 });
 const adjustment=document.querySelector('.timing-adjust');
 if(adjustment){
  const transfer=document.createElement('div');transfer.className='cue-transfer';
  transfer.appendChild(button('导出逐句校准','导出逐句校准',()=>{
   const payload={version:1,song:preferencesKey,count:lines.length,offset,cueBounds};
   const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=preferencesKey+'-timing.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }));
  adjustment.appendChild(transfer);
 }
 refreshBoundaryEditors();

 window.addEventListener('pagehide',()=>{pause();cancelAnimationFrame(frame);});
 refreshOffset();paint();updateTransport();
})();

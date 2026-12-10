(function(root){
 'use strict';
 const CLOUD_ORIGIN='https://shixiaoying-d9gpsj0060bfc9322-1479575080.tcloudbaseapp.com';
 const STORAGE_ROOT='https://shixiaoying-d9gpsj0060bfc9322.api.tcloudbasegateway.com/v1/storages/object/public/song-publications/';
 const MAX_BYTES=30*1024*1024,COUNT=30;
 const DEFAULT_CUES=[{"start":30.058,"end":37.225},{"start":37.225,"end":43.823},{"start":43.823,"end":51.916},{"start":51.916,"end":58.608},{"start":58.608,"end":62.571},{"start":62.571,"end":66.744},{"start":66.744,"end":70.062},{"start":70.062,"end":74.107},{"start":74.107,"end":80.951},{"start":80.951,"end":86.723},{"start":86.723,"end":91.8},{"start":103.256,"end":110.904},{"start":110.904,"end":117.63900000000001},{"start":117.63900000000001,"end":121.601},{"start":121.601,"end":125.80799999999999},{"start":125.80799999999999,"end":129.248},{"start":129.248,"end":133.202},{"start":133.202,"end":140.065},{"start":140.065,"end":145.802},{"start":145.802,"end":150.8},{"start":162.85399999999998,"end":170.20600000000002},{"start":170.20600000000002,"end":180},{"start":195.191,"end":199.144},{"start":199.144,"end":203.303},{"start":203.303,"end":206.72},{"start":206.72,"end":210.68},{"start":210.68,"end":217.618},{"start":217.618,"end":223.29},{"start":223.29,"end":230.2},{"start":239.748,"end":246}];
 const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
 const mimeFor=extension=>({mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav'})[extension];
 function validCues(cues,duration){
  return Array.isArray(cues)&&cues.length===COUNT&&Number.isFinite(duration)&&duration>0&&duration<=1800&&cues.every(cue=>cue&&Number.isFinite(cue.start)&&Number.isFinite(cue.end)&&cue.start>=0&&cue.end-cue.start>=.15-.000001&&cue.end<=duration+.001);
 }
 function timelineIssue(cues,duration){
  if(!validCues(cues,duration))return '歌词起止无效，需在音频内保留每句至少 0.15 秒。';
  for(let i=1;i<cues.length;i++)if(cues[i].start<cues[i-1].end-.000001)return '第 '+i+'、'+(i+1)+' 句时间重叠，请先校准相邻边界。';
  return '';
 }
 function calibrationCues(data,duration){
  if(!data||data.version!==1||data.song!=='nearListeningV1'||data.count!==COUNT||!Number.isFinite(data.offset)||Math.abs(data.offset)>30)throw new Error('请选择 Near 的逐句校准文件。');
  const overrides=data.cueBounds||{};
  if(!overrides||typeof overrides!=='object'||Array.isArray(overrides))throw new Error('校准数据格式无效。');
  for(const [key,cue] of Object.entries(overrides))if(!/^\d+$/.test(key)||Number(key)>=COUNT||!cue||!Number.isFinite(cue.start)||!Number.isFinite(cue.end))throw new Error('校准数据包含无效的句子。');
  const cues=DEFAULT_CUES.map((base,i)=>{const cue=overrides[i]||base;return {start:Math.max(0,cue.start+data.offset),end:cue.end+data.offset};});
  if(!validCues(cues,duration))throw new Error('校准时间超出所选音频，或句子终点早于起点。');
  const issue=timelineIssue(cues,duration);if(issue)throw new Error(issue);
  return cues;
 }
 function validManifest(value){
  if(!value||value.version!==1||value.song!=='near'||value.count!==COUNT||!uuid(value.revision)||value.previous!==null&&!uuid(value.previous)||!Number.isFinite(Date.parse(value.publishedAt)))return false;
  const audio=value.audio;
  return !!(audio&&typeof audio.sha256==='string'&&/^[0-9a-f]{64}$/.test(audio.sha256)&&mimeFor(audio.extension)&&audio.key==='near/audio/'+audio.sha256+'.'+audio.extension&&audio.mime===mimeFor(audio.extension)&&Number.isInteger(audio.bytes)&&audio.bytes>0&&audio.bytes<=MAX_BYTES&&validCues(value.cues,audio.duration));
 }
 function publicUrl(key){
  if(typeof key!=='string'||!/^near\/(?:current\.json|releases\/[0-9a-f-]+\.json|audio\/[0-9a-f]{64}\.(?:mp3|m4a|wav))$/.test(key))throw new Error('无效的歌曲资源路径。');
  return STORAGE_ROOT+key;
 }
 async function readManifest(url,fetcher){
  const response=await (fetcher||fetch)(url,{cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error('暂时无法读取已发布版本（'+response.status+'）');
  const text=await response.text();if(text.length>65536)throw new Error('发布数据过大。');
  const manifest=JSON.parse(text);if(!validManifest(manifest))throw new Error('已发布原唱数据无效。');
  return manifest;
 }
 const REPOSITORY_ROOT='https://raw.githubusercontent.com/shixiaoying318/song-learning/main/';
 function repositoryUrl(key){
  if(key!=='near-publication.json'&&!/^published\/near\/audio\/[0-9a-f]{64}\.(?:mp3|m4a|wav)$/.test(key))throw new Error('无效的仓库资源路径。');
  return REPOSITORY_ROOT+key;
 }
 function audioUrl(manifest,repository,baseUrl,liveRepository=false){
  if(!validManifest(manifest))throw new Error('已发布原唱数据无效。');
  if(repository&&liveRepository)return repositoryUrl('published/'+manifest.audio.key);
  return repository?new URL('near-song.'+manifest.audio.extension+'?v='+manifest.audio.sha256,baseUrl).href:publicUrl(manifest.audio.key);
 }
 function needsPublishedTiming(preferences,manifest,repository){
  return preferences.publicationRevision?preferences.publicationRevision!==manifest.revision:!!repository;
 }
 const api={CLOUD_ORIGIN,STORAGE_ROOT,MAX_BYTES,COUNT,DEFAULT_CUES,uuid,mimeFor,validCues,timelineIssue,calibrationCues,validManifest,publicUrl,readManifest,audioUrl,needsPublishedTiming,repositoryUrl};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.SongPublication=api;
})(typeof window==='object'?window:this);

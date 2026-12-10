'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFileSync}=require('child_process');
const root=path.resolve(__dirname,'../..'),Core=require(path.join(root,'song-publication-core.js'));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']});
async function readJson(key,missingOk=false){
 const response=await fetch(Core.publicUrl(key)+'?git='+Date.now(),{signal:AbortSignal.timeout(20000)});
 if(response.status===404&&missingOk)return null;
 if(!response.ok)throw new Error('Published JSON is unavailable: '+response.status);
 const text=await response.text();if(Buffer.byteLength(text)>65536)throw new Error('Oversized publication');
 const value=JSON.parse(text);if(!Core.validManifest(value))throw new Error('Invalid publication');return value;
}
async function readAudio(audio){
 const response=await fetch(Core.publicUrl(audio.key),{signal:AbortSignal.timeout(90000)});
 if(!response.ok)throw new Error('Audio unavailable: '+response.status);
 const chunks=[];let bytes=0;
 for await(const part of response.body){bytes+=part.length;if(bytes>Core.MAX_BYTES)throw new Error('Audio exceeds size limit');chunks.push(part);}
 const body=Buffer.concat(chunks);
 if(bytes!==audio.bytes||crypto.createHash('sha256').update(body).digest('hex')!==audio.sha256)throw new Error('Audio checksum mismatch');return body;
}
function withBundledPublication(html,publication){
 const pattern=/<script id="near-bundled-publication" type="application\/json">[\s\S]*?<\/script>/;
 if(!pattern.test(html))throw new Error('Missing standalone publication snapshot');
 const json=JSON.stringify(publication).replace(/</g,'\\u003c');
 return html.replace(pattern,()=>'<script id="near-bundled-publication" type="application/json">'+json+'</script>');
}
async function main(){
 const current=await readJson('near/current.json',true);if(!current){console.log('No Near publication yet; nothing to sync.');return;}
 const localPath=path.join(root,'near-publication.json');
 const local=fs.existsSync(localPath)?JSON.parse(fs.readFileSync(localPath,'utf8')):null;
 if(local&&!Core.validManifest(local))throw new Error('Invalid local publication');
 const stop=local?.revision||null,pending=[],seen=new Set();let next=current;
 while(next&&next.revision!==stop){
  if(seen.has(next.revision)||pending.length>=1000)throw new Error('Invalid or excessive publication history');seen.add(next.revision);pending.push(next);
  if(!next.previous){next=null;break;}
  const previous=await readJson('near/releases/'+next.previous+'.json');if(previous.revision!==next.previous)throw new Error('Revision mismatch');next=previous;
 }
 if(stop&&(!next||next.revision!==stop))throw new Error('Remote publication history diverges from Git; manual review required');
 if(!pending.length){console.log('Publication already synchronized.');return;}
 git('config','user.name','github-actions[bot]');git('config','user.email','41898282+github-actions[bot]@users.noreply.github.com');
 for(const publication of pending.reverse()){
  const audioName='near-song.'+publication.audio.extension,audioPath=path.join(root,audioName);
  let same=false;if(fs.existsSync(audioPath)){const data=fs.readFileSync(audioPath);same=data.length===publication.audio.bytes&&crypto.createHash('sha256').update(data).digest('hex')===publication.audio.sha256;}
  if(!same)fs.writeFileSync(audioPath,await readAudio(publication.audio));
  const immutableAudio='published/'+publication.audio.key,immutablePath=path.join(root,immutableAudio);
  fs.mkdirSync(path.dirname(immutablePath),{recursive:true});fs.copyFileSync(audioPath,immutablePath);
  const serialized=JSON.stringify(publication,null,2)+'\n',releasePath='published/near/'+publication.revision+'.json';
  fs.mkdirSync(path.dirname(path.join(root,releasePath)),{recursive:true});fs.writeFileSync(path.join(root,releasePath),serialized);fs.writeFileSync(localPath,serialized);
  const htmlPath=path.join(root,'near.html');fs.writeFileSync(htmlPath,withBundledPublication(fs.readFileSync(htmlPath,'utf8'),publication));
  git('add','--',audioName,immutableAudio,'near-publication.json',releasePath,'near.html');
  git('commit','-m','chore: sync Near publication '+publication.revision);
 }
 for(let attempt=0;attempt<3;attempt++){
  try{git('push','origin','HEAD:main');break;}
  catch(error){if(attempt===2)throw error;git('fetch','origin','main');git('rebase','origin/main');}
 }
 console.log('Synced '+pending.length+' publication(s).');
}
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={main,readJson,readAudio,withBundledPublication};

/* Upload controls are closed until the server confirms administrator access.
   RLS and the cloud function remain the security boundary. No polling. */
(function(root){
 'use strict';
 function parseJsonText(text){
  let nodes=0;
  const value=JSON.parse(text,(key,value)=>{
   if(['__proto__','prototype','constructor'].includes(key))throw new Error('备份含不支持的字段。');
   if(++nodes>100000)throw new Error('备份内容过多。');
   if(typeof value==='string'&&(value.length>20000||/<\/?[a-z][^>]*>|javascript\s*:|data:text\/html/i.test(value)))throw new Error('备份含不支持的文本内容。');
   return value;
  });
  function depth(item,level){if(level>30)throw new Error('备份层级过深。');if(item&&typeof item==='object')Object.values(item).forEach(child=>depth(child,level+1));}
  depth(value,0);return value;
 }
 function validateAudio(file){
  const ext=file?.name?.split('.').pop().toLowerCase();
  const types={mp3:['audio/mpeg','audio/mp3'],m4a:['audio/mp4','audio/x-m4a'],wav:['audio/wav','audio/x-wav','audio/wave']};
  if(!types[ext]||!file.size||file.size>30*1024*1024||(file.type&&!types[ext].includes(file.type)))throw new Error('请选择 30 MB 以内的 MP3、M4A 或 WAV 文件。');
  return ext;
 }
 if(typeof module==='object'&&module.exports)module.exports={parseJsonText,validateAudio};
 if(!root.document)return;
 const doc=root.document,base=new URL('.',doc.currentScript.src),cloudOrigin='https://shixiaoying-d9gpsj0060bfc9322-1479575080.tcloudbaseapp.com';
 const style=doc.createElement('style');style.textContent='html:not([data-site-upload-role="admin"]) [data-admin-upload],html:not([data-site-upload-role="admin"]) input[type="file"]{display:none!important}';doc.head.appendChild(style);
 let allowed=false,task=null,epoch=0;
 const disabledByGuard=new WeakSet();
 function controls(){doc.querySelectorAll('input[type="file"],[data-admin-upload]').forEach(node=>{if(!('disabled'in node))return;if(!allowed&&!node.disabled){node.disabled=true;disabledByGuard.add(node);}else if(allowed&&disabledByGuard.has(node)){node.disabled=false;disabledByGuard.delete(node);}});}
 function apply(value){allowed=value===true;doc.documentElement.setAttribute('data-site-upload-role',allowed?'admin':'visitor');controls();doc.dispatchEvent(new CustomEvent('site:upload-access',{detail:{allowed}}));return allowed;}
 function loadScript(name){return new Promise((resolve,reject)=>{const script=doc.createElement('script');script.src=new URL(name,base).href;script.onload=resolve;script.onerror=()=>reject(new Error('权限服务暂不可用。'));doc.head.appendChild(script);});}
 async function check(){
  if(task)return task;
  const at=epoch;
  task=(async()=>{try{
   // Standalone and offline copies have no shared administrator session.
   if(location.origin!==cloudOrigin&&!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(location.origin))return false;
   if(!root.Site){if(!root.SITE_CONFIG)await loadScript('config.js');await loadScript('common.js?v=20261209-admin-uploads');}
   return await root.Site.canAdminUpload();
  }catch(_){return false;}})().then(value=>at===epoch?apply(value):false).finally(()=>{task=null;});return task;
 }
 async function requireAccess(){if(!await check())throw new Error('仅管理员可导入、上传或发布文件。');return true;}
 async function readJson(file,maxBytes=65536){await requireAccess();if(!file||!file.name.toLowerCase().endsWith('.json')||file.size<=0||file.size>maxBytes||(file.type&&!['application/json','text/json','text/plain'].includes(file.type)))throw new Error('请选择大小合适的 JSON 备份文件。');return parseJsonText(await file.text());}
 async function readAudio(file){await requireAccess();const ext=validateAudio(file),bytes=new Uint8Array(await file.slice(0,64).arrayBuffer()),tag=(at,text)=>[...text].every((ch,i)=>bytes[at+i]===ch.charCodeAt(0));if(!(ext==='mp3'&&(tag(0,'ID3')||bytes[0]===255&&(bytes[1]&224)===224)||ext==='wav'&&tag(0,'RIFF')&&tag(8,'WAVE')||ext==='m4a'&&tag(4,'ftyp')))throw new Error('文件内容与音频格式不符。');return ext;}
 root.AdminUploads={allowed:()=>allowed,check,require:requireAccess,readJson,readAudio,validateAudio};
 doc.addEventListener('click',event=>{const target=event.target.closest?.('[data-admin-upload],input[type="file"]');if(target&&!allowed){event.preventDefault();event.stopImmediatePropagation();}},true);
 doc.addEventListener('change',event=>{if(event.target.matches?.('input[type="file"]')&&!allowed){event.target.value='';event.stopImmediatePropagation();}},true);
 new MutationObserver(controls).observe(doc.documentElement,{childList:true,subtree:true});
 function refresh(event){epoch++;if(event.type==='storage')apply(false);const pending=task;if(pending)pending.finally(check);else check();}
 root.addEventListener('storage',refresh);root.addEventListener('focus',refresh);root.addEventListener('pageshow',refresh);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',()=>{controls();check();},{once:true});else{controls();check();}
})(typeof window==='object'?window:globalThis);

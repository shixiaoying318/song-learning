'use strict';
const Core=require('./song-publication-core.js');
const ENV_ID='shixiaoying-d9gpsj0060bfc9322';
const WORKFLOW='https://api.github.com/repos/shixiaoying318/song-learning/actions/workflows/sync-song-publications.yml/dispatches';
function createHandler(deps){
 return async(event,context)=>{
  try{
   if(!await deps.checkAdmin(event,context))return {ok:false,code:'FORBIDDEN',message:'仅管理员可同步歌曲版本。'};
   if(!deps.configured())return {ok:false,code:'NOT_CONFIGURED',message:'服务端尚未配置 GitHub 同步授权。'};
   if(event.action==='status')return {ok:true,configured:true};
   if(event.action!=='dispatch'||!Core.uuid(event.revision))return {ok:false,code:'INVALID_REQUEST',message:'无效的歌曲发布版本。'};
   // The workflow reads and verifies the publication chain and audio checksum.
   // Keep this event handler short enough for the environment's three-second limit.
   await deps.dispatch(event.revision);
   return {ok:true,revision:event.revision};
  }catch(_){return {ok:false,code:'SYNC_FAILED',message:'GitHub 同步暂时未能触发，请检查服务端授权后重试。'};}
 };
}
exports.createHandler=createHandler;
exports.main=createHandler({
 checkAdmin:async(event,context)=>{
  const cloudbase=require('@cloudbase/js-sdk');
  // Always use the verified caller. Missing user context must never fall back to server privileges.
  const app=cloudbase.init({env:ENV_ID,user:{event,context}});
  const result=await app.rdb().rpc('is_admin');
  return !result.error&&result.data===true;
 },
 configured:()=>!!process.env.GITHUB_SYNC_TOKEN,
 dispatch:async revision=>{
  const response=await fetch(WORKFLOW,{method:'POST',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+process.env.GITHUB_SYNC_TOKEN,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'song-publication-git-sync','Content-Type':'application/json'},body:JSON.stringify({ref:'main',inputs:{revision}}),signal:AbortSignal.timeout(1600)});
  if(response.status!==204)throw new Error('github-dispatch-failed');
 }
});

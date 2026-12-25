# 歌曲学习笔记 · Song Notes

手帐风歌词学习页：逐句讲解、点击词卡听发音、整句跟读。发音包随页面离线携带，**断网也能点读**。

## 在线访问

GitHub Pages：https://shixiaoying318.github.io/song-learning/

## 已收录

| 歌曲 | 文件 | 说明 |
| --- | --- | --- |
| สักวันหนึ่ง（有一天／会有那么一天） | `sakwan.html` | 电影《初恋这件小事》插曲 · BOYd feat. Marisa |
| ไม่ต่างกัน（我们都一样） | `maithangkan.html` | 25 hours · 电影《教师日记》OST |
| ใกล้（Near） | `near.html` | Scrubb · 声调听辨，发音内嵌页面 |
| เธอทำให้รู้（Until You） | `until-you.html` | CHEAR NATHAPHON · PAYBACK 原声带，朗读用系统泰语语音 |
| พูดจริง（我是认真的） | `phut-ching.html` | MEYOU |
| พี่ชอบหนูที่สุดเลย（我最喜欢你了） | `i-like-you-the-most.html` | PONCHET feat. VARINZ |
| โต๊ะริม（Melt） | `melt.html` | sarah salola × DoubleBam × JIXGO 翻唱版 |
| ไม่เคย（从来没有） | `mai-khoei.html` | 25 HOURS · 《我的学弟男友2》插曲 · 20 句跟唱与逐词点读 |
| อาจจะมีสักวัน（也许有一天） | `aat-ja-mee-sak-wan.html` | แนน วาทิยา (Nan Vatiya) · 《妒海》原声带 · 23 句原唱跟唱、整句慢听、词卡点读和原唱切片 |
| แค่เธอ（Why Don't You Stay） | `why-dont-you-stay.html` | Jeff Satur · 《黑帮少爷爱上我》原声带 · 48 句泰英跟唱、整句慢听与逐词点读 |
| ผ่าน（走过） | `phaan.html` | Gunsmile Chanagun · 33 句泰语教学朗读、逐词点读与单句循环 |

## 使用方式

- **在线**：直接打开 Pages 地址，首次加载后 Service Worker 会缓存页面和发音包。
- **离线**：下载 `song-desktop.zip`，解压后双击 `index.html`，无需联网。
- 点词卡听单词发音；点 🔊 听整句；返回列表时分类展开状态会保留。

### Near 线上原唱与校准

上传、选择本机音频、导入校准和发布入口仅在腾讯云学习站经服务端确认管理员身份后显示。普通成员和游客不可导入或上传；GitHub Pages 与离线副本没有主站管理员会话，默认关闭这些入口。云存储另有全站管理员写入限制；普通账号不能修改自己的管理员角色。源站权限迁移见 `cloudbase/restrict-uploads.sql`，门户和项目页的相关部署源文件备份见 `cloudbase/site-security/`。正常点读、播放及个人学习记录不受影响。

在 Near 选择本机歌曲并校准起止后，展开「线上原唱与发布」，点击「管理员发布当前版本」。发布页会带入所选音频和完整的 30 句起止时间，也支持另选 MP3／M4A／WAV（最大 30 MB）及导入 Near 的 JSON 校准文件。学习站管理员才能发布，其他访客只能读取已发布版本。

「发布后自动同步到 GitHub」开关保存在当前浏览器。关闭时仅发布云端；打开时发布完成后触发一次 GitHub Actions。**没有 schedule／cron，也没有 5 分钟或每小时轮询。** 云端发布与 Git 同步状态分别显示，Git 同步失败可重试，不会撤销已发布的云端版本。

音频与校准先组成同一发布版本，音频校验完成后才切换线上版本。主站读取云存储；独立歌曲站优先从 GitHub 公开仓库实时读取 `near-publication.json`，音频读取 `published/near/audio/<SHA256>.<扩展名>`，无需等待 Pages 重新构建，也不依赖腾讯云跨域读取。音频使用不可变文件名，避免旧缓存与新版校准混用。网络不可用时回退独立站同目录的 JSON 与音频，以及 HTML 的离线校准快照。每版另存到 `published/near/<版本>.json` 并生成独立提交。同步脚本校验版本链、路径、大小和音频 SHA256，重复触发不会重复提交，工作流保持原有 `contents: write` 权限。

新版发布时间轴优先于旧版本的本机调整；切换前保存本机草稿，展开「版本与校准」可恢复。当前发布版本内的新调整仍会在本机保留。Near 的导出文件包含完整 30 句校准，跨设备导入时不会漏掉已发布的参考时间。Service Worker 对发布 JSON 使用网络优先，离线时回退已缓存的版本；不清空原有音频缓存。

管理员发布页在腾讯云学习站，不在 GitHub Pages 登录。部署源码位于 `cloudbase/`：执行 `setup-publications.sql` 创建独立公开资源桶；部署 `song-publication-git-sync` 普通 Node.js 函数；为函数环境变量 `GITHUB_SYNC_TOKEN` 配置仅能访问本仓库、具有 **Actions: Read and write** 的 GitHub fine-grained token。令牌只在云函数环境中保存。函数按网站已有管理员身份校验调用者，不给普通成员发布或触发权限。

腾讯云路径：`cloudbase/common.js` → `/common.js`；`cloudbase/publish.html` → `/apps/song/publish.html`；根目录 `song-publication-core.js` → `/apps/song/song-publication-core.js`；歌曲页使用源站版本的首页和主题路径。`cloudbase/` 是部署源码备份，访客入口仍为根目录的 `near.html`。

工作流为 `.github/workflows/sync-song-publications.yml`，只响应发布事件和人工触发；首次部署同步代码时也会运行一次自检。GitHub 的内置令牌用于创建版本提交。手动重试可在仓库 Actions 中运行「Sync published song audio」。

## 目录结构

```
index.html              歌曲列表（分类可折叠，状态本地记忆）
sakwan.html             歌页：สักวันหนึ่ง（有一天）
sakwan-audio.js         离线发音包（单词/整句 base64 音频）
sakwan-song.mp3         原唱音频（跟唱/时间轴）
maithangkan.html        歌页：ไม่ต่างกัน（我们都一样）
maithangkan-audio.js    离线发音包
maithangkan-song.mp3    原唱音频
near.html               歌页：ใกล้ (Near)，发音内嵌
near-song.mp3           管理员已发布的原唱（实际扩展名随上传音频）
near-publication.json   当前发布版本和完整 30 句校准
song-study.css / .js    模板式歌词布局与回到页首箭头
until-you.html          歌页：เธอทำให้รู้ (Until You)，系统朗读
until-you-song.mp3      原唱音频
theme.css / theme.js    全站昼夜主题
fx.js                   鼠标跟随等轻交互
sw.js                   离线缓存（导航网络优先，静态资源缓存优先）
manifest.webmanifest    PWA 清单
favicon.svg / icon-512.png  图标
```

## 更新流程

这个仓库是 `E:\StudyWorkSpace\site\apps\song` 的独立发布副本，**不要直接在这里改歌页**。

```powershell
# 1. 在站点源目录改歌页 / 发音包
#    E:\StudyWorkSpace\site\apps\song\sakwan.html

# 2. 一键同步 + 提交 + 推送 + 重打桌面离线包
powershell -File E:\StudyWorkSpace\tools\song\publish-all.ps1
```

只同步不推送：加 `-SkipPush`；不动桌面 zip：加 `-SkipDesktop`。

### 新增一首歌

1. 在 `tools\github\sync-song-repo.ps1` 的 `$songs` 白名单里加上 slug（如 `loveback`）。
2. 在 `index.html` 的 `SONGS` 卡片区加一条链接。
3. 把歌页和发音包加入 `sw.js` 的 `CORE` 列表，并升级 `CACHE` 版本号。
4. 重跑 `publish-all.ps1`。

## 说明

歌词与讲解仅用于个人语言学习，版权归原词曲作者及演唱者所有。

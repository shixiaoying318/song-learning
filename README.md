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

## 使用方式

- **在线**：直接打开 Pages 地址，首次加载后 Service Worker 会缓存页面和发音包。
- **离线**：下载 `song-desktop.zip`，解压后双击 `index.html`，无需联网。
- 点词卡听单词发音；点 🔊 听整句；返回列表时分类展开状态会保留。

## 目录结构

```
index.html              歌曲列表（分类可折叠，状态本地记忆）
sakwan.html             歌页：สักวันหนึ่ง（有一天）
sakwan-audio.js         离线发音包（单词/整句 base64 音频）
sakwan-song.mp3         原唱音频（跟唱/时间轴）
maithangkan.html        歌页：ไม่ต่างกัน（我们都一样）
maithangkan-audio.js    离线发音包
maithangkan-song.mp3    原唱音频
near.html               歌页：ใกล้ (Near)，发音内嵌，无原唱文件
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

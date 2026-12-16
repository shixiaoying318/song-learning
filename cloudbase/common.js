/* ============================================================
   common.js — CloudBase 新版 SDK（PostgreSQL 环境）封装 + 门户共享逻辑
   依赖：config.js（先加载，含 envId 与 accessKey）。
   SDK 未配置/加载失败时自动降级为「离线模式」，页面照常可用，
   只是没有登录与云同步。
   注意：全部 rdb 链式语法收敛在本文件，页面一律通过 Site.* 调用。
   ============================================================ */
(function () {
  const CFG = window.SITE_CONFIG || { envId: "", accessKey: "" };
  // 注意：官方文档示例的 3.0.1 已在 CDN 下架（404），2026-09 实测可用版本为 3.8.2
  const SDK_URL = "https://static.cloudbase.net/cloudbase-js-sdk/3.8.2/cloudbase.full.js";

  let app = null, auth = null, db = null, ready = false, initing = null;
  // 短时合并同页重复请求；只存在内存，不把账号资料或云端学习数据另存浏览器缓存。
  const USER_TTL = 30000, CATALOG_TTL = 30000;
  let userMemo = null, userTask = null, authEpoch = 0;
  let catalogMemo = null, catalogTask = null, catalogRevision = 0;
  const learningMemo = new Map(), learningWrites = new Map();
  function cloneJson(value) { return JSON.parse(JSON.stringify(value)); }
  function invalidateCatalog() { catalogMemo = null; catalogTask = null; catalogRevision++; }
  function resetSessionMemo() {
    authEpoch++; userMemo = null; userTask = null;
    invalidateCatalog(); learningMemo.clear();
    // 在途写入仍保留串行链；清账号缓存不能让后来的新请求越过旧请求。
  }
  // 其他标签页登录/退出，以及重新回到本页时，不沿用旧账号的缓存。
  window.addEventListener("storage", resetSessionMemo);
  window.addEventListener("focus", resetSessionMemo);

  /* ---------- 基础 ---------- */
  function sdkLoaded() { return typeof window.cloudbase !== "undefined"; }
  function configured() {
    return !!(CFG.envId && CFG.envId.indexOf("YOUR_ENV_ID") !== 0 &&
      CFG.accessKey && CFG.accessKey.indexOf("YOUR_PUBLISHABLE_KEY") !== 0);
  }

  function init() {
    if (ready) return Promise.resolve(true);
    if (initing) return initing;
    initing = doInit().finally(function () { initing = null; });
    return initing;
  }

  async function doInit() {
    if (!configured()) return false;
    if (!sdkLoaded()) {
      await new Promise(function (res) {
        const s = document.createElement("script");
        s.src = SDK_URL;
        s.onload = res;
        s.onerror = res;
        document.head.appendChild(s);
        setTimeout(res, 12000); // 超时兜底
      });
    }
    if (!sdkLoaded()) return false;
    try {
      app = window.cloudbase.init({ env: CFG.envId, accessKey: CFG.accessKey });
      // 新版文档 auth 是属性，旧写法是方法，两种都兼容；
      // 注意：3.8.x 的 auth 是可调用 Proxy 对象，没有 .call 方法，必须用 Reflect.apply 绑 this
      const a = app.auth;
      auth = (typeof a === "function") ? Reflect.apply(a, app, []) : a;
      if (typeof app.rdb !== "function") {
        console.warn("当前 SDK 不含 rdb（PostgreSQL）模块");
        return false;
      }
      db = app.rdb();
      ready = true;
      return true;
    } catch (e) { console.warn("CloudBase 初始化失败", e); return false; }
  }

  function isReady() { return ready; }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function safePagePath(value) {
    return typeof value === 'string' && /^apps\/[a-zA-Z0-9/_-]+\.html(?:\?[a-zA-Z0-9_=&%.-]+)?$/.test(value) ? value : '';
  }

  /* ---------- 返回形态兼容 & 归一化 ---------- */
  /* 兼容 {data, error} 与裸对象两种返回，统一取出负载 */
  function unwrap(r) {
    if (!r) return r;
    return r.data !== undefined ? r.data : r;
  }
  /* 取错误对象，无错误返回 null */
  function asError(r) { return (r && r.error) ? r.error : null; }
  /* 有错误则抛错，否则返回负载 */
  function req(r) {
    const err = asError(r);
    if (err) throw (err instanceof Error) ? err : new Error(err.message || err.code || String(err));
    return unwrap(r);
  }
  /* 把查询结果统一成行数组 */
  function toRows(r) {
    const d = req(r);
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.docs)) return d.docs;
    if (d && Array.isArray(d.data)) return d.data;
    return d ? [d] : [];
  }
  /* jsonb 列读回来可能是对象也可能是 JSON 字符串 */
  function parseJson(v, fb) {
    if (v == null) return fb;
    if (typeof v === "string") { try { return JSON.parse(v); } catch (e) { return fb; } }
    return v;
  }

  /* snake_case 行 → 页面熟悉的字段名（页面契约保持不变） */
  function mapPageRow(r) {
    const v = parseJson(r.visibility, { mode: "all" }) || { mode: "all" };
    return Object.assign({}, r, {
      _id: String(r.id),
      desc: r.description != null ? r.description : (r.desc || ""),
      order: r.sort_order != null ? r.sort_order : (r.order || 0),
      visibility: { mode: v.mode || "all", uids: (v.uids || []).map(String) }
    });
  }
  function mapCodeRow(r) {
    return Object.assign({}, r, {
      _id: String(r.id),
      usedBy: r.used_by != null ? r.used_by : (r.usedBy || ""),
      usedAt: r.used_at != null ? r.used_at : r.usedAt,
      createdAt: r.created_at != null ? r.created_at : r.createdAt
    });
  }
  function mapUserRow(r) {
    return Object.assign({}, r, { createdAt: r.created_at != null ? r.created_at : r.createdAt });
  }
  function mapLearningRow(r) {
    return Object.assign({}, r, {
      _id: String(r.id),
      updatedAt: r.updated_at != null ? r.updated_at : r.updatedAt,
      data: parseJson(r.data, {})
    });
  }
  /* 页面字段 → 表列名（desc/order 是 SQL 保留字，表里用 description/sort_order） */
  function pageToRow(p) {
    return {
      category: p.category || "",
      sub: p.sub || "",
      title: p.title,
      description: p.desc != null ? p.desc : (p.description || ""),
      path: p.path || "",
      visibility: p.visibility || { mode: "all", uids: [] },
      sort_order: p.order != null ? p.order : (p.sort_order || 0)
    };
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function withRetry(fn, times, gap) {
    let last;
    for (let i = 0; i < times; i++) {
      try { return await fn(); } catch (e) { last = e; if (i < times - 1) await sleep(gap); }
    }
    throw last;
  }
  function isDupErr(e) { return /duplicate|unique/i.test((e && (e.message || e.code)) || ""); }

  /* ---------- 登录态 ---------- */
  async function readCurrentUser() {
    if (!ready) return null;
    try {
      const s = await auth.getSession();
      const session = (s && s.data && s.data.session) || (s && s.session) || null;
      if (!session) return null;
      const u = await auth.getUser();
      const user = (u && u.data && u.data.user) || (u && u.user) || u || null;
      if (!user || !user.id) return null;
      const uid = user.id;
      let role = "member", nickname = "";
      try {
        const rows = toRows(await db.from("users").select("*").eq("uid", uid).limit(1));
        if (rows.length) { role = rows[0].role || "member"; nickname = rows[0].nickname || ""; }
      } catch (e) { /* users 行缺失时按普通成员处理 */ }
      const meta = user.user_metadata || {};
      return {
        uid,
        email: user.email || "",
        nickname: nickname || meta.name || meta.nickName || (user.email || "").split("@")[0],
        role
      };
    } catch (e) { return null; }
  }

  async function currentUser() {
    if (!ready) return null;
    const requestEpoch = authEpoch;
    if (userMemo && Date.now() - userMemo.at < USER_TTL) return cloneJson(userMemo.value);
    if (!userTask) {
      const epoch = authEpoch;
      const task = readCurrentUser().then(function (user) {
        // 失败/会话尚未就绪时不缓存，注册重试仍能立即发现新会话。
        if (user && epoch === authEpoch) userMemo = { at: Date.now(), value: user };
        return user;
      });
      userTask = task;
      task.finally(function () { if (userTask === task) userTask = null; });
    }
    const user = await userTask;
    if (requestEpoch !== authEpoch) return null;
    return user ? cloneJson(user) : null;
  }

  async function signInWithEmail(email, password) {
    resetSessionMemo();
    const fn = auth.signInWithPassword || auth.signIn;
    const result = req(await Reflect.apply(fn, auth, [{ username: email, password }]));
    resetSessionMemo();
    return result;
  }

  async function canAdminUpload() {
    if (!await init()) return false;
    try { return req(await db.rpc('is_admin')) === true; }
    catch (_) { return false; }
  }

  async function requireAdminUpload() {
    if (!await canAdminUpload()) throw new Error('仅管理员可上传或发布文件。');
  }

  async function signOut() {
    resetSessionMemo();
    if (!ready) return;
    try { await auth.signOut(); } catch (e) { console.warn(e); }
    finally { resetSessionMemo(); }
  }

  /* ---------- 忘记密码重置（邮箱验证码通道，SDK 原生能力） ----------
     resetPasswordForEmail 内部发验证码（限定已注册邮箱），返回带 updateUser 的句柄；
     校验验证码 + 设新密码后 SDK 自动用新密码登录——全程前端完成，不需要服务端密钥。 */
  async function requestPasswordReset(email) {
    const r = await auth.resetPasswordForEmail(email);
    // SDK 失败不抛异常而是回 {data:{updateUser:null}, error}；typeof null === "object"，
    // 不显式检查会把「邮箱未注册」误报成「验证码已发送」
    if (r && r.error) throw r.error;
    const d = (r && r.data) || r;
    if (!d || typeof d.updateUser !== "function") throw new Error("重置通道不可用，稍后再试");
    return d;
  }

  /* 密码强度：≥8 位且字母+数字都要有。注册与重置共用，弱密码当场拦 */
  function pwdPolicyOk(p) {
    return !!p && p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);
  }

  /* 登录失败文案：后端对「未注册 / 密码错」本就统一回 invalid_username_or_password
     （防止拿邮箱逐个试探哪些注册过），前端照做不区分，只单独认限流与网络两类 */
  function loginErrText(e) {
    const s = ((e && e.code) || "") + " " + ((e && e.message) || "");
    if (/rate|limit|too many|frequent|频繁|captcha/i.test(s)) return "尝试太频繁，被限流了，稍等一会再试";
    if (/network|fetch|timeout|网络|超时/i.test(s)) return "网络连接不稳，检查下网络再试";
    if (/invalid_username_or_password|用户名或密码不正确/i.test(s)) return "邮箱或密码不对";
    return (e && (e.message || e.code)) || "登录失败，稍后再试";
  }

  /* ---------- 注册流（邮箱验证码 + 邀请码） ---------- */
  async function requestEmailCode(email) {
    const d = req(await auth.getVerification({ email }));
    return { verificationId: d.verification_id, isUser: !!d.is_user };
  }

  async function checkInviteCode(code) {
    const rows = toRows(await db.from("invite_codes").select("*").eq("code", code).limit(1));
    return rows.length ? mapCodeRow(rows[0]) : null;
  }

  async function completeSignUp(opts) {
    resetSessionMemo();
    // opts: {email, nickname, password, inviteDocId, verificationId, verificationCode}
    const vt = await auth.verify({
      verification_id: opts.verificationId,
      verification_code: opts.verificationCode
    });
    const vtd = (vt && vt.data) || vt || {};
    req(await auth.signUp({
      email: opts.email,
      verification_code: opts.verificationCode,
      verification_token: vtd.verification_token,
      name: opts.nickname,
      password: opts.password
    }));
    // signUp 成功即自动登录；写 users 档案。
    // 会话落盘可能异步，重试 3 次兜底；唯一键冲突（重复注册/重试）按成功处理。
    let me = null;
    try {
      me = await withRetry(async function () {
        const m = await currentUser();
        if (!m) throw new Error("session 未就绪");
        try {
          req(await db.from("users").insert({
            uid: m.uid, email: m.email, nickname: opts.nickname,
            role: "member", created_at: Date.now()
          }));
        } catch (e) {
          if (!isDupErr(e)) throw e;
        }
        return m;
      }, 3, 600);
    } catch (e) { console.warn("users 写入失败（可稍后在控制台补）", e); }
    // 邀请码标记已用
    if (me && opts.inviteDocId) {
      try {
        req(await db.from("invite_codes")
          .update({ used_by: me.uid, used_at: Date.now() })
          .eq("id", Number(opts.inviteDocId)));
      } catch (e) { console.warn("邀请码标记失败", e); }
    }
    resetSessionMemo();
    return me;
  }

  /* ---------- 内容页可见性 ---------- */
  function pageVisible(p, user) {
    const v = (p && p.visibility) || { mode: "all" };
    if (v.mode === "all") return true;
    if (!user) return false;
    if (user.role === "admin") return true;
    if (v.mode === "members") return true;
    if (v.mode === "uids") return (v.uids || []).indexOf(user.uid) >= 0;
    return false;
  }

  async function fetchPages(options) {
    if (!ready) return null;
    const requestEpoch = authEpoch;
    const fresh = options && options.fresh;
    if (!fresh && catalogMemo && Date.now() - catalogMemo.at < CATALOG_TTL) return cloneJson(catalogMemo.rows);
    if (!catalogTask || fresh) {
      const revision = catalogRevision;
      const task = (async function () {
        try {
          const rows = toRows(await db.from("pages").select("*").limit(100))
            .map(mapPageRow).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
          if (revision === catalogRevision) catalogMemo = { at: Date.now(), rows: rows };
          return rows;
        } catch (e) { console.warn("pages 读取失败", e); return null; }
      })();
      catalogTask = task;
      task.finally(function () { if (catalogTask === task) catalogTask = null; });
    }
    const rows = await catalogTask;
    if (requestEpoch !== authEpoch) return null;
    return rows ? cloneJson(rows) : null;
  }

  /* ---------- 学习数据云同步 ---------- */
  function learningKey(uid, appName) { return JSON.stringify([uid, appName]); }
  function learningSignature(data) {
    // 更新时间与选中页签不是学习增量；仅它们变化时无需重写整份存档。
    const content = Object.assign({}, data);
    delete content.updatedAt; delete content.activeTab;
    return JSON.stringify(content);
  }
  async function loadCloudState(appName) {
    if (!ready) return null;
    const me = await currentUser();
    if (!me) return null;
    try {
      const rows = toRows(await db.from("learning_data").select("*")
        .eq("owner_id", me.uid).eq("app", appName).limit(1));
      const doc = rows.length ? mapLearningRow(rows[0]) : null;
      learningMemo.set(learningKey(me.uid, appName), doc
        ? { id: doc.id, signature: learningSignature(doc.data) } : { id: null, signature: null });
      return doc;
    } catch (e) { return null; }
  }

  async function saveCloudState(appName, state) {
    if (!ready) return false;
    let snapshot;
    try { snapshot = cloneJson(state); } catch (e) { return false; }
    const me = await currentUser();
    if (!me) return false;
    const key = learningKey(me.uid, appName), epoch = authEpoch;
    // 同一份存档串行写入，避免并行的旧请求比新请求更晚落库。
    const prior = learningWrites.get(key) || Promise.resolve();
    const task = prior.catch(function () {}).then(async function () {
      if (epoch !== authEpoch) return false;
      try {
        let memo = learningMemo.get(key);
        if (!memo) {
          const rows = toRows(await db.from("learning_data").select("*")
            .eq("owner_id", me.uid).eq("app", appName).limit(1));
          const doc = rows.length ? mapLearningRow(rows[0]) : null;
          memo = doc ? { id: doc.id, signature: learningSignature(doc.data) } : { id: null, signature: null };
        }
        if (epoch !== authEpoch) return false;
        learningMemo.set(key, memo);
        const signature = learningSignature(snapshot);
        if (memo.signature === signature) return true;
        let r;
        if (memo.id != null) {
          r = await db.from("learning_data")
            .update({ data: snapshot, updated_at: Date.now() })
            .eq("id", Number(memo.id)).eq("owner_id", me.uid).eq("app", appName);
        } else {
          r = await db.from("learning_data").insert({
            owner_id: me.uid, app: appName, data: snapshot, updated_at: Date.now()
          });
        }
        // 成功判定只看 error，不看返回行数
        if (asError(r)) { learningMemo.delete(key); console.warn("云同步失败", asError(r)); return false; }
        // 插入未返回 id 的 SDK 版本不猜测行号：下次再定位一次，然后长期复用。
        if (memo.id != null && epoch === authEpoch) learningMemo.set(key, { id: memo.id, signature: signature });
        else learningMemo.delete(key);
        return true;
      } catch (e) { learningMemo.delete(key); console.warn("云同步失败", e); return false; }
    });
    learningWrites.set(key, task);
    task.finally(function () { if (learningWrites.get(key) === task) learningWrites.delete(key); });
    return task;
  }

  /* ---------- 管理台辅助（rdb 语法不出 common.js） ---------- */
  async function listUsers(limit) {
    const rows = toRows(await db.from("users").select("*").limit(limit || 100));
    return rows.map(mapUserRow).sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
  }
  /* 管理台进度面板用：读全部学习数据（需 learning_data_admin_read 策略，仅 admin 可读） */
  async function listAllLearningData() {
    const rows = toRows(await db.from("learning_data").select("*").limit(500));
    return rows.map(mapLearningRow);
  }
  async function setPageVisibility(pageId, visibility) {
    req(await db.from("pages").update({ visibility: visibility }).eq("id", Number(pageId)));
    invalidateCatalog();
  }
  async function deletePage(pageId) {
    req(await db.from("pages").delete().eq("id", Number(pageId)));
    invalidateCatalog();
  }
  async function seedPages() {
    const existing = await fetchPages({ fresh: true });
    if (existing && existing.length) return 0;
    let ok = 0;
    for (const p of SEED_PAGES) {
      try { req(await db.from("pages").insert(pageToRow(p))); ok++; } catch (e) { break; }
    }
    invalidateCatalog();
    return ok;
  }
  async function addPage(p) {
    req(await db.from("pages").insert(pageToRow(p)));
    invalidateCatalog();
  }
  /* ---------- 同步本地目录：SEED 中云端缺失的条目批量补写 ----------
     新内容加入 SEED_PAGES 后，管理台点一下按钮即入库，免手填表单/免粘 SQL。
     按 path||title 判重，可重复点击（幂等）。 */
  async function syncSeedPages() {
    const existing = await fetchPages({ fresh: true });
    if (!existing) throw new Error("读云端 pages 表失败，检查网络后重试");
    const keys = existing.map(function (p) { return p.path || p.title; });
    const added = [];
    for (const p of SEED_PAGES) {
      const k = p.path || p.title;
      if (keys.indexOf(k) >= 0) continue;
      try { req(await db.from("pages").insert(pageToRow(p))); added.push(p.title); keys.push(k); }
      catch (e) { console.warn("同步写入失败:", p.title, e); }
    }
    invalidateCatalog();
    return added;
  }
  async function addInviteCode(code) {
    req(await db.from("invite_codes").insert({ code: code, used_by: "", created_at: Date.now() }));
  }
  async function listInviteCodes(limit) {
    const rows = toRows(await db.from("invite_codes").select("*").limit(limit || 50));
    return rows.map(mapCodeRow).sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }
  async function revokeInviteCode(id) {
    req(await db.from("invite_codes").delete().eq("id", Number(id)));
  }

  /* ---------- 种子数据（管理台一键初始化） ---------- */
  const SEED_PAGES = [
    { category: "语言学习", sub: "泰语", title: "泰语学习面板", desc: "路线 · 打卡 · 词库 · 字母表，发音离线可用", path: "apps/thai/index.html", visibility: { mode: "members" }, order: 1 },
    { category: "语言学习", sub: "韩语", title: "韩语学习面板", desc: "路线 · 打卡 · 词库 · 谚文表，浏览器 TTS 发音", path: "apps/korean/index.html", visibility: { mode: "members" }, order: 2 },
    { category: "语言学习", sub: "日语", title: "日语学习面板", desc: "路线 · 打卡 · 词库(N5先行) · 假名表，浏览器 TTS 发音", path: "apps/japanese/index.html", visibility: { mode: "admin" }, order: 3 },
    { category: "语言学习", sub: "英语", title: "英语学习面板", desc: "雅思核心词 · 词源拆词 · 打卡，英英释义+例句", path: "apps/english/index.html", visibility: { mode: "admin" }, order: 4 },
    { category: "语言学习", sub: "藏语", title: "藏语学习面板", desc: "学习路线 · 30 辅音与元音拼合 · 常用词句 · 学习打卡，藏文字体离线可用", path: "apps/tibetan/index.html", visibility: { mode: "members" }, order: 5 },
    { category: "语言学习", sub: "西班牙语", title: "西班牙语（筹备中）", desc: "即将上线", path: "", visibility: { mode: "all" }, order: 2 },
    { category: "歌曲教学", sub: "英语歌", title: "Love Back 歌词连读笔记", desc: "手帐风歌词连读笔记", path: "apps/song/loveback.html", visibility: { mode: "all" }, order: 3 },
    { category: "歌曲教学", sub: "英语歌", title: "Come Around Me 歌词连读笔记", desc: "午夜星夜风歌词连读笔记", path: "apps/song/comearoundme.html", visibility: { mode: "admin" }, order: 4 },
    { category: "歌曲教学", sub: "泰语歌", title: "สักวันหนึ่ง（有一天／会有那么一天）· 初恋这件小事", desc: "电影《初恋这件小事》插曲 · BOYd feat. Marisa · 逐句讲解、词卡点读与整句跟读", path: "apps/song/sakwan.html", visibility: { mode: "all" }, order: 5 },
    { category: "歌曲教学", sub: "日语歌", title: "マリーゴールド (金盏花)", desc: "あいみょん · 汉字标假名+罗马音分拍+逐词拆卡释义，点击听音跟唱", path: "apps/song/marigold.html", visibility: { mode: "all" }, order: 6 },
    { category: "歌曲教学", sub: "韩语歌", title: "FANTASTIC BABY", desc: "BIGBANG 20周年歌单 1/10 · 罗马音按实际发音+逐词拆卡+语法注，点击听音跟唱", path: "apps/song/fantasticbaby.html", visibility: { mode: "all" }, order: 7 },
    { category: "歌曲教学", sub: "韩语歌", title: "BANG BANG BANG (뱅뱅뱅)", desc: "BIGBANG 20周年歌单 2/10 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/bangbangbang.html", visibility: { mode: "all" }, order: 8 },
    { category: "歌曲教学", sub: "韩语歌", title: "LOSER", desc: "BIGBANG 20周年歌单 3/10 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/loser.html", visibility: { mode: "all" }, order: 9 },
    { category: "歌曲教学", sub: "韩语歌", title: "BAE BAE", desc: "BIGBANG 20周年歌单 4/10 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/baebae.html", visibility: { mode: "all" }, order: 10 },
    { category: "歌曲教学", sub: "韩语歌", title: "IF YOU", desc: "BIGBANG 20周年歌单 5/10 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/ifyou.html", visibility: { mode: "all" }, order: 11 },
    { category: "歌曲教学", sub: "韩语歌", title: "하루하루 (一天一天)", desc: "BIGBANG 20周年歌单 6/10 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/haruharu.html", visibility: { mode: "all" }, order: 12 },
    { category: "歌曲教学", sub: "韩语歌", title: "거짓말 (谎言)", desc: "BIGBANG 20周年歌单 7/10 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/lies.html", visibility: { mode: "all" }, order: 13 },
    { category: "歌曲教学", sub: "韩语歌", title: "BLUE (忧郁蓝调)", desc: "BIGBANG 20周年歌单 8/10 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/blue.html", visibility: { mode: "all" }, order: 14 },
    { category: "歌曲教学", sub: "韩语歌", title: "BAD BOY (坏男人)", desc: "BIGBANG 20周年歌单 9/10 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/badboy.html", visibility: { mode: "all" }, order: 15 },
    { category: "歌曲教学", sub: "韩语歌", title: "SOBER (清醒好痛苦)", desc: "BIGBANG 20周年歌单 10/10 完结 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/sober.html", visibility: { mode: "all" }, order: 16 },
    { category: "歌曲教学", sub: "韩语歌", title: "LAST DANCE (最后一支舞)", desc: "BIGBANG 歌单加更篇 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/lastdance.html", visibility: { mode: "all" }, order: 17 },
    { category: "歌曲教学", sub: "韩语歌", title: "TONIGHT (今夜)", desc: "BIGBANG 歌单加更篇 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/tonight.html", visibility: { mode: "all" }, order: 18 },
    { category: "歌曲教学", sub: "韩语歌", title: "삐딱하게 (Crooked 歪着来)", desc: "G-DRAGON Solo 批量加更篇 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/crooked.html", visibility: { mode: "all" }, order: 19 },
    { category: "歌曲教学", sub: "韩语歌", title: "WE LIKE 2 PARTY (我们爱派对)", desc: "BIGBANG 歌单批量加更篇 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/wl2p.html", visibility: { mode: "all" }, order: 20 },
    { category: "歌曲教学", sub: "韩语歌", title: "붉은 노을 (红霞)", desc: "BIGBANG 翻唱李文世名曲 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/redsunset.html", visibility: { mode: "all" }, order: 21 },
    { category: "歌曲教学", sub: "韩语歌", title: "마지막 인사 (最后的问候)", desc: "BIGBANG 2007《Hot Issue》主打 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/insa.html", visibility: { mode: "all" }, order: 22 },
    { category: "歌曲教学", sub: "韩语歌", title: "꽃 길 (花路)", desc: "BIGBANG 入伍前赠 VIP 曲 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/kkotgil.html", visibility: { mode: "all" }, order: 23 },
    { category: "歌曲教学", sub: "韩语歌", title: "링가 링가 (Ringa Linga)", desc: "TAEYANG Solo 批量加更篇 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/ringa.html", visibility: { mode: "all" }, order: 24 },
    { category: "歌曲教学", sub: "韩语歌", title: "크레용 (Crayon 蜡笔)", desc: "G-DRAGON Solo 批量加更篇 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/crayon.html", visibility: { mode: "all" }, order: 25 },
    { category: "歌曲教学", sub: "韩语歌", title: "HANDS UP (双手举高)", desc: "BIGBANG 2011《TONIGHT》派对电舞 · 罗马音按实际发音+逐词拆卡+语法注，同域发音包离线可听", path: "apps/song/handsup.html", visibility: { mode: "all" }, order: 26 },
    { category: "歌曲教学", sub: "泰语歌", title: "ไม่ต่างกัน (我们都一样)", desc: "25 hours · 电影《教师日记》OST · 泰文拼读+逐词拆卡+语法注，点读泰语发音", path: "apps/song/maithangkan.html", visibility: { mode: "all" }, order: 27 },
    { category: "歌曲教学", sub: "泰语歌", title: "ใกล้ (Near)", desc: "Scrubb · 近与远的声调听辨、离线词卡、泰语句型练习", path: "apps/song/near.html", visibility: { mode: "all" }, order: 28 },
    { category: "歌曲教学", sub: "泰语歌", title: "เธอทำให้รู้ (Until You)", desc: "CHEAR NATHAPHON · PAYBACK 原声带 · 歌名拆词、发音与跟唱手账", path: "apps/song/until-you.html", visibility: { mode: "all" }, order: 29 },
    { category: "歌曲教学", sub: "泰语歌", title: "พูดจริง（我是认真的）· MEYOU", desc: "用 จริง 表达认真与强调，跟唱副歌并练习问句。", path: "apps/song/phut-ching.html", visibility: { mode: "all" }, order: 30 },
    { category: "歌曲教学", sub: "泰语歌", title: "พี่ชอบหนูที่สุดเลย（我最喜欢你了）· PONCHET feat. VARINZ", desc: "听懂 พี่ 和 หนู 的亲昵称呼，跟读泰英交替的告白。", path: "apps/song/i-like-you-the-most.html", visibility: { mode: "all" }, order: 31 },
    { category: "歌曲教学", sub: "泰语歌", title: "โต๊ะริม（Melt）· sarah salola × DoubleBam × JIXGO", desc: "三人翻唱版 · 逐句听辨相遇和心动的表达。", path: "apps/song/melt.html", visibility: { mode: "all" }, order: 32 },
    { category: "歌曲教学", sub: "泰语歌", title: "ไม่เคย（从来没有）· 25 HOURS", desc: "《我的学弟男友2》插曲 · 跟唱两遍主副歌，练习用 ไม่เคย 和 คิดถึง 表达回忆与思念。", path: "apps/song/mai-khoei.html", visibility: { mode: "all" }, order: 33 },
    { category: "程序语言学习", sub: "C#", title: "C# 学习计划", desc: "第一阶段计划与进度表", path: "apps/csharp/plan.html", visibility: { mode: "members" }, order: 4 },
    { category: "兴趣爱好", sub: "练习打卡", title: "网球 · 练习日历", desc: "日历打卡记录每次练习", path: "apps/hobby/index.html?h=tennis", visibility: { mode: "members" }, order: 8 },
    { category: "兴趣爱好", sub: "练习打卡", title: "电吉他 · 练习日历", desc: "日历打卡记录每次练习", path: "apps/hobby/index.html?h=guitar", visibility: { mode: "members" }, order: 9 },
    { category: "项目展示", sub: "服装开发", title: "藏服开发工作台 · 学习与落地路线", desc: "面向四川的僧人活动服装与日常／游客藏服：学习、设计、打样、生产、沟通、销售及成本测算", path: "apps/projects/tibetan-clothing.html", visibility: { mode: "all" }, order: 4 },
    { category: "项目展示", sub: "相机遥控", title: "相机遥控 App · UI 概念稿", desc: "两台手机直连遥控拍照的设计稿", path: "apps/camremote/ui.html", visibility: { mode: "admin" }, order: 5 },
    { category: "项目展示", sub: "相机遥控", title: "相机遥控 App · 图标设计", desc: "App 图标方形/圆形两版", path: "apps/camremote/icon.html", visibility: { mode: "admin" }, order: 6 },
    { category: "旅游攻略", sub: "泰国", title: "曼谷三日 · 追光行程簿", desc: "曼谷三日追光行程：路线 · 酒店 · 美食", path: "apps/travel/bangkok.html", visibility: { mode: "all" }, order: 7 },
    { category: "旅游攻略", sub: "泰国", title: "清迈一日游 · 双方案合集", desc: "寺庙拍照版 / 粘粘瀑布版，14 小时行程 · 8 个出片机位 · 全程 Grab", path: "apps/travel/chiangmai.html", visibility: { mode: "all" }, order: 8 },
    { category: "工具", sub: "泰语", title: "泰语键盘 · 听音 + 查词", desc: "点键帽听字母发音 · 打字查词（702 词本地库，带音标和例句）", path: "apps/tools/thai-keyboard.html", visibility: { mode: "all" }, order: 10 }
  ];

  /* ---------- 通用 ---------- */
  function toast(msg, ok) {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
    t.style.borderColor = ok ? "var(--jade)" : "var(--crimson)";
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.classList.remove("show"); }, 3500);
  }

  window.Site = {
    CFG, init, isReady, configured,
    escapeHtml, safePagePath,
    currentUser, signInWithEmail, signOut,
    canAdminUpload, requireAdminUpload,
    requestPasswordReset, pwdPolicyOk, loginErrText,
    requestEmailCode, checkInviteCode, completeSignUp,
    pageVisible, fetchPages, SEED_PAGES,
    loadCloudState, saveCloudState,
    songPublicationStorage: function () { return app ? app.storage.from('song-publications') : null; },
    requestSongGitSync: async function (data) {
      if (!ready) throw new Error('云服务尚未连接');
      await requireAdminUpload();
      const result = req(await app.callFunction({ name: 'song-publication-git-sync', data }));
      const payload = result && result.result !== undefined ? result.result : result;
      return typeof payload === 'string' ? JSON.parse(payload) : payload;
    },
    listUsers, setPageVisibility, deletePage, seedPages, addPage, syncSeedPages,
    addInviteCode, listInviteCodes, revokeInviteCode, listAllLearningData,
    db: function () { return db; }, // 仅供控制台排障，页面禁止直接调用
    toast
  };
})();

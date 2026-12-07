/* ============ 云深不知处 · 全站鼠标跟随交互 ============
   四种效果（只在真鼠标设备生效，触屏 / 系统「减弱动态效果」自动整体关闭）：
   🌟 光标聚光灯 —— 双层光斑（内核快跟随 + 光晕慢跟随拖尾）；与星轨/涟漪同画一张全屏 canvas，
                    垫在内容层之下（z-index:-1），每帧按画布自身 rect 自校准时标，永不与光标错位
   🎈 视差漂移   —— 维护 CSS 变量 --par-x / --par-y（-0.5~0.5），需要的页面自行在自己的 CSS 里组 transform
   ✨ 星轨星座   —— 全页星点底纹 + 光标向半径内星点拉连线（参照 ai-mana 手感）；
                    墨水色按页面背景亮度自适应：浅底深墨、深底亮墨，任何主题都看得清
   🃏 卡片 3D 倾斜 —— 光标下的卡片轻微透视倾斜（≤8°）
   🧲 磁性按钮   —— 光标进入按钮时被轻微吸引（位移夹紧 ±7px，离开复位）

   接入：页面 </body> 前加一行
     <script src="../fx.js" data-tilt=".card" data-mag=".btn"></script>
   data 属性（都可省略）：
     data-tilt  倾斜目标选择器；默认 ".card"；传空串 "" 关闭
     data-mag   磁性目标选择器；默认 ".btn"；传空串 "" 关闭
     data-glow  聚光灯 RGB 三元组（如 "242,169,59"）；缺省自动取页面主题色 --gold，再缺省用站点青绿
     data-glow-a 光晕透明度（如 ".06"）；默认 .09，内核自动 = 光晕×1.8（上限 .22）

   性能纪律：单一 rAF 驱动（CSS 变量 + 一张全屏 canvas 星座，半径内网格点 ~百次距离计算/帧）；
   不读布局（hover 元素 rect 缓存、滚动时刷新）；命中判定用原始光标坐标，第一帧就准。
   2026-10-28 从泰语面板内联实现抽出，全站共用。 */
(function () {
  if (!(window.matchMedia && matchMedia("(pointer:fine)").matches)) return; // 触屏不注册任何监听
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var cur = document.currentScript;
  function attr(name, dflt) {
    return cur && cur.hasAttribute(name) ? cur.getAttribute(name) : dflt;
  }
  var TILT = attr("data-tilt", ".card");
  var MAG = attr("data-mag", ".btn");
  /* 双层光斑：内核跟得快、光晕拖得慢，两者拉开距离就是「动态感」的来源；
     都垫在内容层之下（z-index:-1），只从卡片缝隙里透出来——作用于背景板，不糊 UI */
  var glowHalo = parseFloat(attr("data-glow-a", ".09")) || .09;
  var glowCore = Math.min(.22, glowHalo * 1.8);

  /* 聚光灯颜色：显式配置 > 页面主题色 --gold > 站点默认青绿 */
  function toRgb(v) {
    v = (v || "").trim();
    if (/^\d+\s*,\s*\d+\s*,\s*\d+$/.test(v)) return v.replace(/\s+/g, "");
    if (v[0] === "#") v = v.slice(1);
    if (v.length === 3) v = v[0] + v[0] + v[1] + v[1] + v[2] + v[2];
    var n = parseInt(v, 16);
    return isNaN(n) ? null : ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255);
  }
  var glow = toRgb(attr("data-glow", "")) ||
    toRgb(getComputedStyle(document.body).getPropertyValue("--gold")) ||   // 从 body 读：body.light 等主题覆盖才生效
    toRgb(getComputedStyle(document.documentElement).getPropertyValue("--gold")) ||
    "23,168,146";

  /* ---- 主题对比度自适应（2026-10-28 用户反馈：浅色底上交互"看不太出来"） ----
     参考站是深底亮星点才醒目；我们不能把全站改成深色，所以让交互层自己换墨水：
     浅色页面 → 星点/星轨用主题色压暗的深墨；深色页面 → 提亮。
     再铺一层均匀星点底纹 + 光标星座连线，任何底色下移动都有清晰反馈。 */
  function bgLum() {
    var css = getComputedStyle(document.body).backgroundColor;
    if (css === "rgba(0, 0, 0, 0)") css = getComputedStyle(document.documentElement).backgroundColor;
    var m = css.match(/(\d+)[ ,]+(\d+)[ ,]+(\d+)/);
    if (!m) return 1; // 取不到就当浅色（站点默认薄荷白）
    return (.2126 * m[1] + .7152 * m[2] + .0722 * m[3]) / 255;
  }
  var LIGHT = bgLum() > .55;
  var g3 = glow.split(",").map(Number);
  var INK = (LIGHT ? g3.map(c => Math.round(c * .42)) : g3.map(c => Math.round(c + (255 - c) * .55))).join(",");
  var GLOWBOOST = LIGHT ? 1.5 : 1; // 浅底光斑提权（只作用于背景层，不糊 UI）
  var GRID = 26, LINKR = 150;

  // 昼夜设置在同页切换时，星点也即时换墨水，无需刷新。
  window.addEventListener("site-theme-change", function () {
    glow = toRgb(attr("data-glow", "")) || toRgb(getComputedStyle(document.body).getPropertyValue("--gold")) || "23,168,146";
    LIGHT = bgLum() > .55;
    g3 = glow.split(",").map(Number);
    INK = (LIGHT ? g3.map(c => Math.round(c * .42)) : g3.map(c => Math.round(c + (255 - c) * .55))).join(",");
    GLOWBOOST = LIGHT ? 1.5 : 1;
    document.documentElement.style.setProperty("--fx-glow", glow);
  });

  var st = document.createElement("style");
  st.textContent =
    ':root{--fx-glow:' + glow + '}' +
    '.fx-tilt{transition:transform .08s linear;will-change:transform}' +
    '.fx-mag{transition:transform .12s ease-out;will-change:transform}';
  document.head.appendChild(st);

  /* ---- 单一画布承载全部光效（2026-10-29 用户反馈"鼠标和动画中心对不上"） ----
     原先光斑走 body::after、星点底纹走独立 div、星轨走 canvas——三个 fixed 层一旦遇到
     浏览器缩放/祖先变换/环境差异，各自偏移量不同就会和光标"分家"。
     现在光斑/涟漪/星轨全画进同一张 canvas，且每帧用画布自身 getBoundingClientRect 反解
     光标坐标（calS/calL）：无论画布被什么变换挪动缩放，绘制点永远落在 OS 光标正下方。
     星点底纹做成画布元素自己的 CSS 背景——周期图案，与逻辑坐标同空间，天然对齐。 */
  var cv = document.createElement("canvas");
  cv.style.cssText = "position:fixed;inset:0;z-index:-1;pointer-events:none;" +
    "background-image:radial-gradient(rgba(" + INK + "," + (LIGHT ? ".14" : ".10") + ") 1px,transparent 1.3px);" +
    "background-size:" + GRID + "px " + GRID + "px";
  document.body.appendChild(cv);
  var ctx = cv.getContext("2d");
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  var calS = 1, calLX = 0, calLY = 0; // 光标视口坐标 → 画布逻辑坐标 的缩放/平移
  function calibrate() {
    var r = cv.getBoundingClientRect();
    var cssW = cv.width / dpr || innerWidth;
    calS = r.width > 0 ? cssW / r.width : 1;
    calLX = r.left; calLY = r.top;
  }
  function sizeCv() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    calibrate();
  }
  sizeCv();
  addEventListener("resize", sizeCv);
  setInterval(calibrate, 500); // 环境变化（缩放/外接屏/祖先变换）最多半秒自愈
  function mapX(x) { return (x - calLX) * calS; }
  function mapY(y) { return (y - calLY) * calS; }

  var root = document.documentElement;
  var t0 = performance.now();
  /* mx/my=内核（快跟随）；hx/hy=光晕（慢跟随），两条插值速度差制造拖尾 */
  var tx = innerWidth / 2, ty = innerHeight / 2, mx = tx, my = ty, hx = tx, hy = ty, raf = 0;
  var pmx = tx, pmy = ty, va = .45; // 上一帧内核位置 + 亮度呼吸系数
  var parts = new Map();            // 星轨粒子：key="家坐标"，value={h0,h1 原位; x,y 现位; vx,vy 速度}
  var tiltEl = null, tiltRect = null, magEl = null, magRect = null;

  function clearOne(el, cls) { if (el) { el.classList.remove(cls); el.style.transform = ""; } }
  function clearFx(cls) { document.querySelectorAll("." + cls).forEach(function (el) { el.classList.remove(cls); el.style.transform = ""; }); }

  function fx() {
    raf = 0;
    var t = (performance.now() - t0) / 1000;
    mx += (tx - mx) * .5; my += (ty - my) * .5;   // 内核：几乎贴着光标（光斑与星轨同源，不再"分家"）
    hx += (tx - hx) * .1; hy += (ty - hy) * .1;   // 光晕：短拖尾（彗尾感，不脱节）
    /* 水面感：亮度呼吸 breathe + 光晕微漂 swx/swy（幅度收敛，避免静止时像第二团光） */
    var breathe = .7 + .45 * Math.sin(t * 2.0);
    var swx = Math.sin(t * .8) * 10, swy = Math.cos(t * .62) * 8;
    var v = Math.hypot(mx - pmx, my - pmy); pmx = mx; pmy = my;
    var vaT = .4 + Math.min(1.2, v / 20);   // 速度→亮度：区间加宽，动/静对比更强
    va += (vaT - va) * .12;
    /* 光标视口坐标 → 画布逻辑坐标（自校准）；光斑/涟漪/星轨全部画在 lx,ly 上 */
    var lx = mapX(tx), ly = mapY(ty);
    var hlx = mapX(hx + swx), hly = mapY(hy + swy);
    var ac = glowCore * GLOWBOOST * va * breathe;
    var ah = glowHalo * GLOWBOOST * va * (.8 + .3 * Math.sin(t * 2.0 + 1.2));
    /* 视差变量叠一层慢正弦：接入视差的页面（泰语水印/统计卡）静止时也有轻微水波抖动 */
    root.style.setProperty("--par-x", (mx / innerWidth - .5 + Math.sin(t * .7) * .035).toFixed(4));
    root.style.setProperty("--par-y", (my / innerHeight - .5 + Math.cos(t * .55) * .03).toFixed(4));
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    /* 🌟 光斑（画布内）：内核 320 贴光标 + 光晕 820 短彗尾 */
    var g1 = ctx.createRadialGradient(lx, ly, 0, lx, ly, 320);
    g1.addColorStop(0, "rgba(" + glow + "," + ac.toFixed(3) + ")");
    g1.addColorStop(1, "rgba(" + glow + ",0)");
    ctx.fillStyle = g1; ctx.fillRect(lx - 320, ly - 320, 640, 640);
    var g2 = ctx.createRadialGradient(hlx, hly, 0, hlx, hly, 820);
    g2.addColorStop(0, "rgba(" + glow + "," + ah.toFixed(3) + ")");
    g2.addColorStop(1, "rgba(" + glow + ",0)");
    ctx.fillStyle = g2; ctx.fillRect(hlx - 820, hly - 820, 1640, 1640);
    /* 💧 涟漪圈（画布内）：0.95s 扩散淡出 */
    for (var ri = rips.length - 1; ri >= 0; ri--) {
      var rp = rips[ri], age = (performance.now() - rp.t0) / 950;
      if (age >= 1) { rips.splice(ri, 1); continue; }
      var ease = 1 - Math.pow(1 - age, 3);
      ctx.globalAlpha = (1 - age) * .16;   // 涟漪要若隐若现：太实会抢星轨的戏（2026-10-29 用户要求再淡一点）
      ctx.strokeStyle = "rgb(" + INK + ")";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(rp.x, rp.y, 13 + ease * 107, 0, 6.283); ctx.stroke();
    }
    /* 星轨粒子场（2026-10-28 v3：用户反馈"线条没有拉扯感、没有重力感"）——
       半径内的网格星点是带物理量的粒子：受光标「重力」吸向光标 + 弹簧拉回原位 + 阻尼惯性。
       光标靠近=星点被吸过来、线被绷紧（拉伸越大线越亮越粗）；光标划走=星点甩出去再弹回原位。
       锚点用校准后的 (lx,ly)，与光斑内核同一点。 */
    ctx.strokeStyle = "rgb(" + INK + ")";
    ctx.fillStyle = "rgb(" + INK + ")";
    ctx.lineCap = "round";
    var gx0 = Math.floor((lx - LINKR * 1.4) / GRID) * GRID, gy0 = Math.floor((ly - LINKR * 1.4) / GRID) * GRID;
    for (var gx = gx0; gx <= lx + LINKR * 1.4; gx += GRID) {
      for (var gy = gy0; gy <= ly + LINKR * 1.4; gy += GRID) {
        var key = gx + "," + gy;
        if (!parts.has(key) && parts.size < 240) parts.set(key, { h0: gx, h1: gy, x: gx, y: gy, vx: 0, vy: 0 });
      }
    }
    parts.forEach(function (p, key) {
      var dh = Math.hypot(p.h0 - lx, p.h1 - ly);       // 原位到光标的距离（决定受不受重力）
      var stretch, ax = 0, ay = 0;
      if (dh < LINKR) {                                  // 重力：吸向光标，越近越强（平方衰减）
        var d = Math.hypot(p.x - lx, p.y - ly) || 1;
        var fall = 1 - dh / LINKR;
        var g = 1.5 * fall * fall;
        ax += (lx - p.x) / d * g; ay += (ly - p.y) / d * g;
      }
      ax += (p.h0 - p.x) * .05; ay += (p.h1 - p.y) * .05; // 弹簧回原位
      p.vx = (p.vx + ax) * .86; p.vy = (p.vy + ay) * .86; // 阻尼
      p.x += p.vx; p.y += p.vy;
      stretch = Math.hypot(p.x - p.h0, p.y - p.h1);       // 被拉扯的位移 = 线条张力
      if (dh > LINKR * 1.4 && stretch < .5 && Math.hypot(p.vx, p.vy) < .3) { parts.delete(key); return; }
      var base = Math.max(0, 1 - dh / (LINKR * 1.4));
      var tension = Math.min(1, stretch / 22);            // 绷得越紧越显眼
      var la = base * ((LIGHT ? .22 : .3) + tension * (LIGHT ? .4 : .5));
      if (la > .02) {
        ctx.globalAlpha = la;
        ctx.lineWidth = 1 + tension * 1.3;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo((lx + p.x) / 2 + p.vy * 1.4, (ly + p.y) / 2 - p.vx * 1.4, p.x, p.y); // 速度方向微弯=鞭梢
        ctx.stroke();
      }
      ctx.globalAlpha = base * ((LIGHT ? .4 : .5) + tension * .4);
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.5 + tension * 1.4, 0, 6.283); ctx.fill();
    });
    ctx.globalAlpha = .9;
    ctx.beginPath(); ctx.arc(lx, ly, 2.4, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    if (tiltEl && tiltRect && document.contains(tiltEl)) {
      var inside = tx >= tiltRect.left && tx <= tiltRect.right && ty >= tiltRect.top && ty <= tiltRect.bottom;
      if (!inside) clearOne(tiltEl, "fx-tilt");
      else {
        var rx = ((ty - tiltRect.top) / Math.max(1, tiltRect.height) - .5) * -8;
        var ry = ((tx - tiltRect.left) / Math.max(1, tiltRect.width) - .5) * 10;
        tiltEl.classList.add("fx-tilt");
        tiltEl.style.transform = "perspective(700px) rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg)";
      }
    }
    if (magEl && magRect && document.contains(magEl)) {
      /* 双保险：光标必须真的在按钮矩形内才吸（rect 过期/滚动错位都不会误拖），且位移夹紧 ±7px */
      var inX = tx >= magRect.left - 4 && tx <= magRect.right + 4,
        inY = ty >= magRect.top - 4 && ty <= magRect.bottom + 4;
      if (!inX || !inY) clearOne(magEl, "fx-mag");
      else {
        var cx = magRect.left + magRect.width / 2, cy = magRect.top + magRect.height / 2;
        var dx = Math.max(-7, Math.min(7, (mx - cx) * .16));
        var dy = Math.max(-7, Math.min(7, (my - cy) * .26));
        magEl.classList.add("fx-mag");
        magEl.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)";
      }
    }
    /* 呼吸/摇摆是持续动画：循环一旦启动就常开（后台标签 rAF 自动暂停，不耗电费） */
    raf = requestAnimationFrame(fx);
  }

  /* 涟漪圈（画布内）：移动每 120px 泛一圈，坐标在生成时即校准 */
  var rips = [], lastRx = -1e4, lastRy = -1e4;
  function ripple(x, y) {
    if (rips.length > 8) return;
    rips.push({ x: mapX(x), y: mapY(y), t0: performance.now() });
  }

  addEventListener("mousemove", function (e) {
    tx = e.clientX; ty = e.clientY;
    if (Math.hypot(tx - lastRx, ty - lastRy) > 120) { lastRx = tx; lastRy = ty; ripple(tx, ty); } // 水波涟漪
    /* e.target 可能不是元素（派发到 window/document 的事件）——用 elementFromPoint 兜底取真实目标 */
    var tgt = e.target;
    if (!tgt || !tgt.closest) tgt = document.elementFromPoint(tx, ty) || document.body;
    if (TILT) {
      var t = tgt.closest(TILT);
      if (t !== tiltEl) { clearOne(tiltEl, "fx-tilt"); tiltEl = t; tiltRect = t ? t.getBoundingClientRect() : null; }
    }
    if (MAG) {
      var m = tgt.closest(MAG);
      if (m !== magEl) { clearOne(magEl, "fx-mag"); magEl = m; magRect = m ? m.getBoundingClientRect() : null; }
    }
    if (!raf) raf = requestAnimationFrame(fx);
  }, { passive: true });

  addEventListener("scroll", function () { // 滚动后缓存的 rect 失效，hover 中的元素重新量一次
    if (tiltEl) tiltRect = tiltEl.getBoundingClientRect();
    if (magEl) magRect = magEl.getBoundingClientRect();
  }, { passive: true });

  document.addEventListener("mouseleave", function () { // 光标移出窗口：全部复位
    clearFx("fx-tilt"); clearFx("fx-mag");
    tiltEl = magEl = null;
  });
})();

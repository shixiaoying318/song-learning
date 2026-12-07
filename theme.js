/* 全站昼夜设置。先于页面正文加载，避免打开下一页时闪回旧主题。
   SiteTheme.mode = "auto" | "light" | "dark"；SiteTheme.resolved 是当前实际主题。 */
(function () {
  "use strict";
  if (window.SiteTheme) return;
  const KEY = "studyWorkspace.theme.v1";
  const order = ["auto", "light", "dark"];
  const names = { auto: "跟随系统", light: "白天", dark: "黑夜" };
  const icons = { auto: "🌓", light: "☀️", dark: "🌙" };
  const root = document.documentElement;
  const script = document.currentScript;
  root.dataset.sitePage = script && script.dataset.page || "study";
  const system = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function valid(value) { return order.indexOf(value) !== -1; }
  function read(fallback) {
    try {
      const stored = localStorage.getItem(KEY);
      if (valid(stored)) return stored;
      // 一次继承泰语页的旧选择，不修改任何学习记录。
      const old = JSON.parse(localStorage.getItem("thaiStudyV1") || "null");
      if (old && valid(old.theme)) return old.theme;
    } catch (_) { /* 禁用存储时仍可在当前页使用 */ }
    return fallback || "auto";
  }
  let mode = read();
  let button;
  function resolved() { return mode === "auto" ? (system && system.matches ? "dark" : "light") : mode; }
  function refresh() {
    const actual = resolved();
    root.dataset.siteTheme = actual;
    root.dataset.siteThemeMode = mode;
    if (document.body) document.body.classList.toggle("light", actual === "light");
    if (button) {
      const label = "全站主题：" + names[mode] + (mode === "auto" ? "（当前" + names[actual] + "）" : "");
      const next = names[order[(order.indexOf(mode) + 1) % order.length]];
      button.textContent = icons[mode];
      button.title = label + "；点击切换为" + next;
      button.setAttribute("aria-label", button.title);
      button.dataset.mode = mode;
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const thai = root.dataset.sitePage === "thai";
      meta.content = actual === "light" ? (thai ? "#f5eddd" : "#f6f5f0") : (thai ? "#1d1109" : "#141923");
    }
    window.dispatchEvent(new CustomEvent("site-theme-change", { detail: { mode: mode, resolved: actual } }));
  }
  function setMode(value) {
    if (!valid(value)) return false;
    mode = value;
    try { localStorage.setItem(KEY, mode); } catch (_) { /* 内存中继续生效 */ }
    refresh();
    return true;
  }
  window.SiteTheme = {
    get mode() { return mode; },
    set mode(value) { setMode(value); },
    get resolved() { return resolved(); },
    storageKey: KEY,
    setMode: setMode,
    refresh: refresh,
    cycle: function () { setMode(order[(order.indexOf(mode) + 1) % order.length]); }
  };
  // 继承的旧偏好落到全站键，之后其他页面不再各自保存主题。
  try { if (localStorage.getItem(KEY) === null) localStorage.setItem(KEY, mode); } catch (_) {}
  refresh();
  function mount() {
    button = document.getElementById("site-theme-toggle");
    if (!button) {
      button = document.createElement("button");
      button.id = "site-theme-toggle";
      button.type = "button";
      button.addEventListener("click", window.SiteTheme.cycle);
      document.body.appendChild(button);
    }
    refresh();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
  if (system) {
    const changed = function () { if (mode === "auto") refresh(); };
    if (system.addEventListener) system.addEventListener("change", changed);
    else if (system.addListener) system.addListener(changed);
  }
  window.addEventListener("storage", function (event) {
    if (event.key === KEY || event.key === null) { mode = read(event.key === null ? "auto" : mode); refresh(); }
  });
  window.addEventListener("pageshow", function () { mode = read(mode); refresh(); });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) { mode = read(mode); refresh(); }
  });
})();

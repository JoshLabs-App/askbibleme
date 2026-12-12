(function () {
  // 每款应用的固定信息：网址、下载、主色（光晕与选中圈用）
  var APPS = {
    xd: { accent: "#e0a23a", web: "https://xd.askbible.me/web", intro: "https://xd.askbible.me/", ios: "https://apps.apple.com/app/id6771996188", android: "https://play.google.com/store/apps/details?id=me.askbible" },
    td: { accent: "#7a4a2e", web: "https://td.askbible.me/web/", intro: "https://td.askbible.me/", ios: "https://apps.apple.com/app/id6812104595", android: "https://td.askbible.me/download" },
    cd: { accent: "#b0472f", web: "https://cd.askbible.me/web/", intro: "https://cd.askbible.me/", ios: "https://apps.apple.com/app/id6815240486", android: "https://cd.askbible.me/download" },
    kd: { accent: "#3c7f86", web: "https://kd.askbible.me/web", intro: "https://kd.askbible.me/", ios: "", android: "https://kd.askbible.me/download" },
    sg: { accent: "#4a3fb0", web: "https://sg.askbible.me/web/", intro: "https://sg.askbible.me/", ios: "", android: "https://sg.askbible.me/download" },
  };

  var COPY = {
    "zh-CN": {
      brand: "AskBible 信仰平台",
      eyebrow: "ASKBIBLE.ME · 圣经与信仰应用矩阵",
      title: "安静地，回到圣经。",
      sub: "五款围绕圣经的纯净应用，免费、零广告，一个通行证全部互通。",
      enterIntro: "项目说明",
      web: "网页版",
      ios: "iPhone 下载",
      android: "Android 下载",
      passportBody: "一个邮箱登录，五款应用的读经计划与进度自动互通；不登录也能使用全部公开内容。",
      privacy: "隐私政策",
      contact: "联系我们",
      apps: {
        xd: { short: "寻到", name: "寻到 · AskBible", tag: "安静读经、章节朗读、读经计划、人物馆与救赎全景。提供网页版、iPhone、iPad 与 Android。" },
        td: { short: "听到", name: "听到 · Tingdao", tag: "按圣经书卷编排的中文查经与主日讲道，可边听边看文字稿，支持后台与锁屏连播。" },
        cd: { short: "查到", name: "查到 · ChaDao", tag: "给小组长与个人使用的归纳法查经工具，一章一课：观察、解释、神学综合与应用。" },
        kd: { short: "看到", name: "看到 · SeeBible", tag: "真实 3D 圣地高程、全圣经 32 条历史路线与 7 大时代微缩实景，跟着经文走进现场。" },
        sg: { short: "诗歌", name: "诗歌 · TovCore", tag: "像电影评级一样看一首诗歌的神学；精选电台、歌谱、专辑与主日诗歌推荐（兼容 tovcore.com）。" },
      },
    },
    "zh-TW": {
      brand: "AskBible 信仰平台",
      eyebrow: "ASKBIBLE.ME · 聖經與信仰應用矩陣",
      title: "安靜地，回到聖經。",
      sub: "五款圍繞聖經的純淨應用，免費、零廣告，一個通行證全部互通。",
      enterIntro: "項目說明",
      web: "網頁版",
      ios: "iPhone 下載",
      android: "Android 下載",
      passportBody: "一個信箱登入，五款應用的讀經計畫與進度自動互通；不登入也能使用全部公開內容。",
      privacy: "隱私政策",
      contact: "聯繫我們",
      apps: {
        xd: { short: "尋到", name: "尋到 · AskBible", tag: "安靜讀經、章節朗讀、讀經計畫、人物館與救贖全景。提供網頁版、iPhone、iPad 與 Android。" },
        td: { short: "聽到", name: "聽到 · Tingdao", tag: "按聖經書卷編排的中文查經與主日講道，可邊聽邊看文字稿，支援背景與鎖屏連播。" },
        cd: { short: "查到", name: "查到 · ChaDao", tag: "給小組長與個人使用的歸納法查經工具，一章一課：觀察、解釋、神學綜合與應用。" },
        kd: { short: "看到", name: "看到 · SeeBible", tag: "真實 3D 聖地高程、全聖經 32 條歷史路線與 7 大時代微縮實景，跟著經文走進現場。" },
        sg: { short: "詩歌", name: "詩歌 · TovCore", tag: "像電影評級一樣看一首詩歌的神學；精選電台、歌譜、專輯與主日詩歌推薦（相容 tovcore.com）。" },
      },
    },
    en: {
      brand: "AskBible Platform",
      eyebrow: "ASKBIBLE.ME · QUIET SCRIPTURE SUITE",
      title: "Quietly, back to Scripture.",
      sub: "Five focused apps built around the Bible. Free, ad-free, and connected by one account.",
      enterIntro: "Overview",
      web: "Web App",
      ios: "iPhone",
      android: "Android",
      passportBody: "Sign in once with your email to share reading plans and progress across all five apps. Public content stays open without signing in.",
      privacy: "Privacy",
      contact: "Contact",
      apps: {
        xd: { short: "AskBible", name: "AskBible · Quiet Scripture", tag: "Quiet Bible reading, chapter audio, reading plans, biblical figures, and panorama across Web, iOS, and Android." },
        td: { short: "Tingdao", name: "Tingdao · Chinese Sermons", tag: "Chinese Bible studies and Sunday sermons organized by book, with synchronized transcripts and background audio." },
        cd: { short: "Chadao", name: "Chadao · Group Bible Study", tag: "Inductive Bible study guides chapter by chapter: observation, interpretation, theology, and application." },
        kd: { short: "SeeBible", name: "SeeBible · 3D Bible Atlas", tag: "Real 3D biblical terrain, 32 historical routes, and miniature dioramas across 7 eras of Scripture." },
        sg: { short: "TovCore", name: "TovCore · Worship Theology", tag: "Worship songs reviewed for theological soundness, with radio, chords, and curated playlists (also at tovcore.com)." },
      },
    },
  };

  var ICON = {
    web: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>',
    ios: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.5 1.3 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.5 1-1.4 1.3-2.7 1.4-2.8-.1 0-2.4-.9-2.4-4.2zM14 5.3c.7-.8 1.2-2 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4z"/></svg>',
    android: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.6 9.5l1.8-3.1c.1-.2 0-.4-.2-.5-.2-.1-.4 0-.5.2l-1.8 3.2C15.6 8.7 13.9 8.3 12 8.3s-3.6.4-4.9 1L5.3 6.1c-.1-.2-.3-.3-.5-.2-.2.1-.3.3-.2.5l1.8 3.1C3.4 11.1 1.5 14 1.3 17.4h21.4c-.2-3.4-2.1-6.3-5.1-7.9zM7 14.7c-.5 0-.9-.4-.9-.9s.4-.9.9-.9.9.4.9.9-.4.9-.9.9zm10 0c-.5 0-.9-.4-.9-.9s.4-.9.9-.9.9.4.9.9-.4.9-.9.9z"/></svg>',
  };

  var ua = navigator.userAgent;
  var platform = /iPhone|iPad|iPod/.test(ua) ? "ios" : /Android/.test(ua) ? "android" : "web";
  var locale = "zh-CN";
  var current = "xd";

  var screen = document.getElementById("hub-screen");
  var poster = document.getElementById("hub-poster");
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var frame = null;
  var revealTimer = 0;

  function detectLocale() {
    try {
      var qs = new URLSearchParams(location.search).get("lang");
      if (qs && COPY[qs]) return qs;
      var saved = localStorage.getItem("askbible-hub-locale");
      if (saved && COPY[saved]) return saved;
    } catch (e) {}
    var nav = (navigator.language || "zh-CN").toLowerCase();
    if (nav.indexOf("tw") >= 0 || nav.indexOf("hant") >= 0 || nav.indexOf("hk") >= 0) return "zh-TW";
    if (nav.indexOf("en") === 0) return "en";
    return "zh-CN";
  }

  function fit() {
    if (frame && screen) frame.style.transform = "scale(" + screen.clientWidth / 390 + ")";
  }

  // 手机框里放选中那款的真网页版（390×844 排版再缩进来，只看不能点，点屏幕进网页版）
  function mountLive(url) {
    if (!screen || saveData) return;
    clearTimeout(revealTimer);
    if (frame) frame.remove();
    poster.style.opacity = "1";
    frame = document.createElement("iframe");
    frame.src = url;
    frame.width = "390";
    frame.height = "844";
    frame.tabIndex = -1;
    frame.setAttribute("aria-hidden", "true");
    var mine = frame;
    frame.addEventListener("load", function () {
      revealTimer = setTimeout(function () {
        if (mine !== frame) return;
        mine.setAttribute("data-ready", "1");
        poster.style.opacity = "0";
      }, 1200);
    });
    screen.appendChild(frame);
    fit();
  }

  // 下载按钮：访客自己的设备排第一个，并用深色
  function renderActions() {
    var a = APPS[current];
    var d = COPY[locale];
    var items = [{ k: "web", href: a.web }];
    if (a.ios) items.push({ k: "ios", href: a.ios });
    if (a.android) items.push({ k: "android", href: a.android });
    items.sort(function (x, y) {
      return (y.k === platform) - (x.k === platform);
    });
    document.getElementById("hub-actions").innerHTML = items
      .map(function (it, i) {
        return '<a class="' + (i === 0 ? "hub-btn-primary" : "hub-btn-secondary") + '" href="' + it.href + '">' + ICON[it.k] + "<span>" + d[it.k] + "</span></a>";
      })
      .join("");
  }

  function renderCurrent() {
    if (!screen) return;
    renderActions();
  }

  function select(id, live) {
    current = id;
    var a = APPS[id];
    document.querySelectorAll(".hub-pick, .hub-item").forEach(function (b) {
      b.setAttribute("aria-current", b.getAttribute("data-app") === id ? "true" : "false");
    });
    document.documentElement.style.setProperty("--hub-app-accent", a.accent);
    screen.href = a.web;
    poster.src = "/hub-assets/screen-" + id + ".webp";
    renderCurrent();
    if (live) mountLive(a.web);
  }

  function applyLocale(next) {
    locale = COPY[next] ? next : "zh-CN";
    var d = COPY[locale];
    document.documentElement.lang = locale;
    try {
      localStorage.setItem("askbible-hub-locale", locale);
    } catch (e) {}
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      if (d[key]) el.textContent = d[key];
    });
    document.querySelectorAll("[data-app-field]").forEach(function (el) {
      var t = d.apps[el.getAttribute("data-app-id")];
      var v = t && t[el.getAttribute("data-app-field")];
      if (v) el.textContent = v;
    });
    document.querySelectorAll(".hub-lang").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-lang") === locale ? "true" : "false");
    });
    renderCurrent();
  }

  applyLocale(detectLocale());
  if (screen) select("xd", false);

  document.querySelectorAll(".hub-lang").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyLocale(btn.getAttribute("data-lang"));
    });
  });

  document.querySelectorAll(".hub-pick").forEach(function (b) {
    b.addEventListener("click", function () {
      var id = b.getAttribute("data-app");
      if (id !== current) select(id, true);
    });
  });

  document.querySelectorAll(".hub-item").forEach(function (item) {
    item.querySelector(".hub-item-pick").addEventListener("click", function () {
      var id = item.getAttribute("data-app");
      if (id !== current) select(id, true);
      // 手机宽时列表在手机框下面，点了把手机框滚回视野
      if (window.innerWidth < 900) screen.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });

  if (screen) {
    if (window.ResizeObserver) new ResizeObserver(fit).observe(screen);
    // 等总站自己画完再加载网页版，不抢首屏带宽
    setTimeout(function () {
      mountLive(APPS[current].web);
    }, 600);
  }
})();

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
        xd: { short: "寻到", tag: "安静读经与朗读" },
        td: { short: "听到", tag: "按书卷听中文讲道" },
        cd: { short: "查到", tag: "一章一课的小组查经" },
        kd: { short: "看到", tag: "3D 圣地与历史路线" },
        sg: { short: "诗歌", tag: "看一首诗歌的神学" },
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
        xd: { short: "尋到", tag: "安靜讀經與朗讀" },
        td: { short: "聽到", tag: "按書卷聽中文講道" },
        cd: { short: "查到", tag: "一章一課的小組查經" },
        kd: { short: "看到", tag: "3D 聖地與歷史路線" },
        sg: { short: "詩歌", tag: "看一首詩歌的神學" },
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
        xd: { short: "AskBible", tag: "Quiet Bible reading & audio" },
        td: { short: "Tingdao", tag: "Chinese sermons by book" },
        cd: { short: "Chadao", tag: "Chapter-by-chapter group study" },
        kd: { short: "SeeBible", tag: "3D Holy Land & routes" },
        sg: { short: "TovCore", tag: "Theology of worship songs" },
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
    var t = COPY[locale].apps[current];
    document.getElementById("hub-cur-name").textContent = t.short;
    document.getElementById("hub-cur-tag").textContent = t.tag;
    document.getElementById("hub-cur-intro").href = APPS[current].intro;
    renderActions();
  }

  function select(id, live) {
    current = id;
    var a = APPS[id];
    document.querySelectorAll(".hub-pick").forEach(function (b) {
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

  if (screen) {
    if (window.ResizeObserver) new ResizeObserver(fit).observe(screen);
    // 等总站自己画完再加载网页版，不抢首屏带宽
    setTimeout(function () {
      mountLive(APPS[current].web);
    }, 600);
  }
})();

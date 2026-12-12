(function () {
  var COPY = {
    "zh-CN": {
      brand: "AskBible 信仰平台",
      eyebrow: "ASKBIBLE.ME · 圣经与信仰应用矩阵",
      title: "安静地，回到圣经。",
      sub: "五款围绕圣经的纯净应用：读经、听道、查经、3D 圣地与诗歌。免费、零广告，一个通行证全部互通。",
      enterIntro: "项目说明",
      enterWeb: "网页版直接使用",
      passportTitle: "一个通行证，五款应用互通",
      passportBody: "使用同一个邮箱登录，即可在「寻到」「听到」「查到」「看到」「诗歌」之间自动共享读经计划、今日打卡与收藏进度。不登录也能完整使用所有公开内容。",
      privacy: "隐私政策",
      contact: "联系我们",
      apps: {
        xd: { name: "寻到 · AskBible", desc: "安静读经、章节朗读、读经计划、人物馆与救赎全景。提供网页版、iPhone、iPad 与 Android。" },
        td: { name: "听到 · Tingdao", desc: "按圣经书卷编排的中文查经与主日讲道，可边听边看文字稿，支持后台与锁屏连播。" },
        cd: { name: "查到 · ChaDao", desc: "给小组长与个人使用的归纳法查经工具，一章一课：观察、解释、神学综合与应用。" },
        kd: { name: "看到 · SeeBible", desc: "真实 3D 圣地高程、全圣经 32 条历史路线与 7 大时代微缩实景，跟着经文走进现场。" },
        sg: { name: "诗歌 · TovCore", desc: "像电影评级一样看一首诗歌的神学；精选电台、歌谱、专辑与主日诗歌推荐（兼容 tovcore.com）。" },
      },
    },
    "zh-TW": {
      brand: "AskBible 信仰平台",
      eyebrow: "ASKBIBLE.ME · 聖經與信仰應用矩陣",
      title: "安靜地，回到聖經。",
      sub: "五款圍繞聖經的純淨應用：讀經、聽道、查經、3D 聖地與詩歌。免費、零廣告，一個通行證全部互通。",
      enterIntro: "項目說明",
      enterWeb: "網頁版直接使用",
      passportTitle: "一個通行證，五款應用互通",
      passportBody: "使用同一個信箱登入，即可在「尋到」「聽到」「查到」「看到」「詩歌」之間自動共享讀經計畫、今日打卡與收藏進度。不登入也能完整使用所有公開內容。",
      privacy: "隱私政策",
      contact: "聯繫我們",
      apps: {
        xd: { name: "尋到 · AskBible", desc: "安靜讀經、章節朗讀、讀經計畫、人物館與救贖全景。提供網頁版、iPhone、iPad 與 Android。" },
        td: { name: "聽到 · Tingdao", desc: "按聖經書卷編排的中文查經與主日講道，可邊聽邊看文字稿，支援背景與鎖屏連播。" },
        cd: { name: "查到 · ChaDao", desc: "給小組長與個人使用的歸納法查經工具，一章一課：觀察、解釋、神學綜合與應用。" },
        kd: { name: "看到 · SeeBible", desc: "真實 3D 聖地高程、全聖經 32 條歷史路線與 7 大時代微縮實景，跟著經文走進現場。" },
        sg: { name: "詩歌 · TovCore", desc: "像電影評級一樣看一首詩歌的神學；精選電台、歌譜、專輯與主日詩歌推薦（相容 tovcore.com）。" },
      },
    },
    en: {
      brand: "AskBible Platform",
      eyebrow: "ASKBIBLE.ME · QUIET SCRIPTURE SUITE",
      title: "Quietly, back to Scripture.",
      sub: "Five focused apps built around the Bible: reading, sermons, group study, 3D biblical atlas, and worship theology. Free, ad-free, and connected by one account.",
      enterIntro: "Overview",
      enterWeb: "Open Web App",
      passportTitle: "One passport across all five apps",
      passportBody: "Sign in once with your email to share daily reading plans and progress across AskBible, Tingdao, Chadao, SeeBible, and TovCore. All public content remains open without signing in.",
      privacy: "Privacy",
      contact: "Contact",
      apps: {
        xd: { name: "AskBible · Quiet Scripture", desc: "Quiet Bible reading, chapter audio, reading plans, biblical figures, and panorama across Web, iOS, and Android." },
        td: { name: "Tingdao · Chinese Sermons", desc: "Chinese Bible studies and Sunday sermons organized by book, with synchronized transcripts and background audio." },
        cd: { name: "Chadao · Group Bible Study", desc: "Inductive Bible study guides chapter by chapter: observation, interpretation, theology, and application." },
        kd: { name: "SeeBible · 3D Bible Atlas", desc: "Real 3D biblical terrain, 32 historical routes, and miniature dioramas across 7 eras of Scripture." },
        sg: { name: "TovCore · Worship Theology", desc: "Worship songs reviewed for theological soundness, with radio, chords, and curated playlists (also at tovcore.com)." },
      },
    },
  };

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

  function applyLocale(locale) {
    var d = COPY[locale] || COPY["zh-CN"];
    document.documentElement.lang = locale;
    try {
      localStorage.setItem("askbible-hub-locale", locale);
    } catch (e) {}
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      if (d[key]) el.textContent = d[key];
    });
    document.querySelectorAll("[data-app-field]").forEach(function (el) {
      var id = el.getAttribute("data-app-id");
      var field = el.getAttribute("data-app-field");
      if (d.apps[id] && d.apps[id][field]) el.textContent = d.apps[id][field];
    });
    document.querySelectorAll(".hub-lang").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-lang") === locale ? "true" : "false");
    });
  }

  var initial = detectLocale();
  applyLocale(initial);
  document.querySelectorAll(".hub-lang").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyLocale(btn.getAttribute("data-lang"));
    });
  });
  // 手机框：显示选中那款的真网页版（390×844 排版再缩进框里，只看不能点，点屏幕进网页版）
  var screen = document.getElementById("hub-screen");
  var poster = document.getElementById("hub-poster");
  var openWeb = document.getElementById("hub-open-web");
  var openIntro = document.getElementById("hub-open-intro");
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var frame = null;
  var revealTimer = 0;

  function fit() {
    if (frame && screen) frame.style.transform = "scale(" + screen.clientWidth / 390 + ")";
  }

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
    frame.setAttribute("loading", "lazy");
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

  function select(row) {
    document.querySelectorAll(".hub-app").forEach(function (r) {
      r.setAttribute("aria-current", r === row ? "true" : "false");
    });
    var id = row.getAttribute("data-app");
    var web = row.getAttribute("data-web");
    screen.href = web;
    openWeb.href = web;
    openIntro.href = row.getAttribute("data-intro");
    poster.src = "/hub-assets/screen-" + id + ".webp";
    mountLive(web);
  }

  document.querySelectorAll(".hub-app").forEach(function (row) {
    row.querySelector(".hub-app-pick").addEventListener("click", function () {
      if (row.getAttribute("aria-current") !== "true") select(row);
      // 手机上列表在手机框下面，点了把框滚回视野
      if (window.innerWidth < 900) screen.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });

  if (screen) {
    if (window.ResizeObserver) new ResizeObserver(fit).observe(screen);
    setTimeout(function () {
      var cur = document.querySelector('.hub-app[aria-current="true"]');
      if (cur) mountLive(cur.getAttribute("data-web"));
    }, 600);
  }
})();

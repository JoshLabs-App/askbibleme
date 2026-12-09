// D-305 冷开首屏快照：把发布时预渲染的真实 DOM（tools/prerender-snapshots.mjs → /_snap/*.json）写进 HTML，
// 章页按地址填本章经文。快照放在 #root 前、盖在最上层；真实页面出现同一元素后撤掉（最长 15 秒）。
// 用户选了别的语言 / 译本、或在原生壳里时，内联脚本当场撤掉快照，不会闪错内容。
import { resolveBook } from "../../../lib/ai/askbible-ai-catalog.mjs";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function pickSnapshot(pathname) {
  const clean = (pathname || "/").replace(/^\/web(?=\/|$)/, "") || "/";
  if (pathname === "/") return { key: "home" };
  if (clean === "/explore/figures" || clean === "/explore/figures/") return { key: "figures" };
  const m = /^\/read\/([A-Za-z0-9]{3})\/(\d+)\/?$/.exec(clean);
  if (m) {
    const book = resolveBook(m[1]);
    const ch = Number(m[2]);
    if (book && ch >= 1 && ch <= book.chapters) return { key: "read", book, ch };
  }
  return null;
}

async function loadJson(env, origin, path) {
  const res = await env.ASSETS.fetch(new Request(`${origin}${path}`));
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

function versesHtml(raw) {
  const spans = raw.map((e, i) => {
    const t = Array.isArray(e) ? e[1] : typeof e === "object" && e ? e.t ?? e.text : e;
    const n = Array.isArray(e) ? e[0] : (e && (e.v ?? e.verse)) || i + 1;
    return `<span data-verse="${n}" class="read-chapter-verse-inline-chunk"><sup class="read-chapter-verse-inline-num">${n}</sup><span>${esc(t || "")}</span> </span>`;
  });
  return `<p class="read-chapter-verse-paragraph-flow">${spans.join("")}</p>`;
}

export async function injectFirstPaintSnapshot(html, pathname, env, origin) {
  try {
    const pick = pickSnapshot(pathname);
    if (!pick || !html.includes('<div id="root"></div>')) return html;
    const [snap, doc] = await Promise.all([
      loadJson(env, origin, `/_snap/${pick.key}.json`),
      pick.key === "read" ? loadJson(env, origin, `/scripture/cuv-simp/${pick.book.id}.json`) : Promise.resolve(null),
    ]);
    if (!snap?.html) return html;
    let body = snap.html;
    let guard = "";
    if (pick.key === "read") {
      const raw = doc?.c?.[String(pick.ch)];
      if (!Array.isArray(raw) || !raw.length) return html;
      body = body
        .replace("@@VERSES@@", versesHtml(raw))
        .replaceAll("@@BOOK@@", esc(pick.book.zh))
        .replaceAll("@@BID@@", pick.book.id)
        .replaceAll("@@CH@@", String(pick.ch));
      guard = '||(T&&!/cuv-simp/.test(T))';
    }
    const links =
      (snap.inlineCss ? `<style id="ab-snap-css">${snap.inlineCss.replace(/<\/style/gi, "")}</style>` : "") +
      (snap.css || []).map((h) => `<link rel="stylesheet" href="${esc(h)}">`).join("");
    const ready = JSON.stringify(`#root ${snap.ready}`);
    const script = `<script>(function(){var s=document.getElementById("ab-snap");if(!s)return;function off(){if(s&&s.parentNode){s.parentNode.removeChild(s);s=null;var c=document.getElementById("ab-snap-css");c&&c.parentNode.removeChild(c)}}try{var L=localStorage.getItem("selah-locale-v1"),T=localStorage.getItem("selah_read_bible_translation_v1");if(("AskBibleBridge" in window)||(L&&!/zh-CN/.test(L))${guard}){off();return}}catch(e){}var k=setInterval(function(){if(!s||(document.querySelector(${ready})&&!document.querySelector('link[media="print"][href^="/assets/index-"]'))){clearInterval(k);requestAnimationFrame(off)}},50);setTimeout(function(){clearInterval(k);off()},15000)})();</script>`;
    const wrap = `<div id="ab-snap" class="${esc(snap.bodyClass || "")}" style="position:fixed;inset:0;z-index:2147483000;overflow:auto;background:#ECD9B9">${body}</div>${script}`;
    // 快照自带用到的样式：主样式表改为不挡首屏（下完再生效，外壳代码比它晚到很多）
    html = html.replace(/<link rel="stylesheet" crossorigin href="(\/assets\/index-[\w-]+\.css)">/, '<link rel="stylesheet" crossorigin href="$1" media="print" onload="this.media=\'all\'">');
    return html.replace("</head>", `${links}</head>`).replace('<div id="root"></div>', `${wrap}<div id="root"></div>`);
  } catch {
    return html;
  }
}

// D-304 地图页首次来访：index.html 会先起「看到」地图 iframe。外壳代码（约 230KB）改为等地图舞台就绪
// （iframe 上 data-loaded，由 kandao:stage-tone 消息置位）再下载，不和地图抢 4G 带宽；最多等 3.5 秒。
// 回访（无先起 iframe）立即照常加载。
export function deferShellForEarlyMap(html, pathname) {
  if (pathname !== "/panorama" && pathname !== "/web/panorama") return html;
  const mod = /<script type="module" crossorigin src="(\/assets\/index-[\w-]+\.js)"><\/script>/.exec(html);
  if (!mod) return html;
  const pre = [...html.matchAll(/<link rel="modulepreload" crossorigin href="(\/assets\/[\w.-]+\.js)">/g)].map((m) => m[1]);
  let out = html.replace(mod[0], "");
  // 主样式表会挡住 body 里起地图 iframe 的内联脚本（脚本要等前面的样式表）：地图页改为不挡，外壳执行前早已下完
  out = out.replace(/<link rel="stylesheet" crossorigin href="(\/assets\/index-[\w-]+\.css)">/, '<link rel="stylesheet" crossorigin href="$1" media="print" onload="this.media=\'all\'">');
  for (const h of pre) out = out.replace(`<link rel="modulepreload" crossorigin href="${h}">`, "");
  // 按地址预拉路由代码块的脚本（routePreloadPlugin）也挪到地图就绪后再跑
  const rp = /<script>(\(function\(\)\{try\{if\("AskBibleBridge" in window\)return;var t=\[\["\^[\s\S]*?)<\/script>/.exec(out);
  const routePreload = rp ? rp[1] : "";
  if (rp) out = out.replace(rp[0], "");
  const loader = `<script>(function(){var M=${JSON.stringify(mod[1])},P=${JSON.stringify(pre)},R=${JSON.stringify(routePreload).replace(/</g, "\\u003c")},done=0;function boot(){if(done)return;done=1;if(R){var r=document.createElement("script");r.textContent=R;document.head.appendChild(r)}P.forEach(function(h){var l=document.createElement("link");l.rel="modulepreload";l.crossOrigin="";l.href=h;document.head.appendChild(l)});var s=document.createElement("script");s.type="module";s.crossOrigin="";s.src=M;document.head.appendChild(s)}var f=document.getElementById("ab-kd-early");if(!f||f.hasAttribute("data-loaded"))return boot();f.addEventListener("ab-ready",boot);setTimeout(boot,3500)})();</script>`;
  return out.replace("</body>", `${loader}</body>`);
}
